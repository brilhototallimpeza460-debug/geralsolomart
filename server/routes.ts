import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type Request, type Response } from 'express';
import multer from 'multer';
import type {
  AdminModuleKey,
  DocumentCategory,
  EmployeeStatus,
  ProjectStatus,
  QuoteStatus,
  UserRole,
  UserStatus,
} from '../src/types.ts';
import {
  ALL_ADMIN_MODULES,
  createSessionForUser,
  generateRecoveryCode,
  hasPrimaryAdmin,
  hashPassword,
  logActivity,
  requireAuth,
  requireModule,
  requirePrimaryAdmin,
  resolveAllowedModules,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  BACKUPS_DIR,
  DB_PATH,
  getDb,
  reopenDb,
  UPLOADS_PRIVATE_DIR,
  UPLOADS_PUBLIC_DIR,
} from './db.ts';

const PUBLIC_MEDIA_EXTS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.svg',
  '.mp4',
  '.webm',
]);

const PRIVATE_DOC_EXTS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.csv',
  '.txt',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
]);

const QUOTE_STATUSES: QuoteStatus[] = [
  'Novo',
  'Em análise',
  'Orçamento enviado',
  'Aprovado',
  'Em execução',
  'Concluído',
  'Cancelado',
];

const PROJECT_STATUSES: ProjectStatus[] = ['Planeado', 'Em andamento', 'Concluído', 'Suspenso'];

const EMPLOYEE_STATUSES: EmployeeStatus[] = ['Ativo', 'Férias', 'Licença', 'Inativo'];

const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'Contratos',
  'Propostas comerciais',
  'Orçamentos',
  'Relatórios',
  'Documentos empresariais',
  'Documentos de projetos',
];

function createMulterStorage(targetDir: string) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeId = crypto.randomBytes(12).toString('hex');
      cb(null, `${Date.now()}_${safeId}${ext}`);
    },
  });
}

const uploadPublicMedia = multer({
  storage: createMulterStorage(UPLOADS_PUBLIC_DIR),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!PUBLIC_MEDIA_EXTS.has(ext)) {
      cb(new Error('Formato de ficheiro não suportado. Utilize JPG, PNG, WebP, SVG, MP4 ou WebM.'));
      return;
    }
    cb(null, true);
  },
});

const uploadPrivateFile = multer({
  storage: createMulterStorage(UPLOADS_PRIVATE_DIR),
  limits: { fileSize: 30 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!PRIVATE_DOC_EXTS.has(ext)) {
      cb(new Error('Formato de documento não permitido.'));
      return;
    }
    cb(null, true);
  },
});

function isSafeUrlOrPath(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return true;
  if (
    trimmed.startsWith('/uploads/public/') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/assets/')
  ) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function resolveConfinedPath(baseDir: string, storedName: string): string | null {
  const cleanName = path.basename(storedName);
  const resolved = path.resolve(baseDir, cleanName);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function sanitizeText(val: unknown, maxLen = 4000): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function registerRoutes(app: Express): void {
  app.use(
    '/uploads/public',
    express.static(UPLOADS_PUBLIC_DIR, {
      fallthrough: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  // =========================================================================
  // PUBLIC API (Strictly non-sensitive public institutional data)
  // =========================================================================

  app.get('/api/public/bootstrap', (_req: Request, res: Response) => {
    const db = getDb();
    const company = db.prepare('SELECT * FROM company_settings WHERE id = 1').get();
    const services = db
      .prepare('SELECT * FROM services WHERE is_published = 1 ORDER BY sort_order ASC, id ASC')
      .all();
    const galleryCategories = db.prepare('SELECT * FROM gallery_categories ORDER BY id ASC').all();
    const gallery = db
      .prepare('SELECT * FROM gallery_items WHERE is_published = 1 ORDER BY id DESC')
      .all();
    const projects = db
      .prepare('SELECT * FROM projects WHERE is_published = 1 ORDER BY id DESC')
      .all();
    const publicClients = db
      .prepare(
        `SELECT id, name, company, logo_url
         FROM clients
         WHERE show_on_site = 1 AND logo_url != ''
         ORDER BY id ASC`
      )
      .all();

    res.json({
      company,
      services,
      galleryCategories,
      gallery,
      projects,
      publicClients,
    });
  });

  app.post('/api/public/quotes', (req: Request, res: Response) => {
    const fullName = sanitizeText(req.body?.full_name, 160);
    const companyName = sanitizeText(req.body?.company_name, 160);
    const phone = sanitizeText(req.body?.phone, 60);
    const email = sanitizeText(req.body?.email, 160);
    const serviceName = sanitizeText(req.body?.service_name, 160);
    const description = sanitizeText(req.body?.description, 3000);
    const location = sanitizeText(req.body?.location, 240);
    const additionalMessage = sanitizeText(req.body?.additional_message, 2000);

    if (!fullName || !phone || !serviceName) {
      res.status(400).json({
        error: 'Preencha os campos obrigatórios: Nome completo, Telefone e Serviço pretendido.',
      });
      return;
    }
    if (email && !isValidEmail(email)) {
      res.status(400).json({ error: 'O endereço de e-mail indicado não é válido.' });
      return;
    }

    const db = getDb();
    const existingClient = db
      .prepare("SELECT id FROM clients WHERE phone = ? OR (? != '' AND email = ?) LIMIT 1")
      .get(phone, email, email) as { id: number } | undefined;

    const result = db
      .prepare(
        `INSERT INTO quotes (
          client_id, full_name, company_name, phone, email, service_name,
          description, location, additional_message, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Novo')`
      )
      .run(
        existingClient?.id ?? null,
        fullName,
        companyName,
        phone,
        email,
        serviceName,
        description,
        location,
        additionalMessage
      );

    const quoteId = Number(result.lastInsertRowid);
    logActivity(
      null,
      'Website Público',
      'Novo pedido de orçamento',
      'Orçamentos',
      `Pedido #${quoteId} de ${fullName} (${serviceName})`
    );

    res.status(201).json({
      id: quoteId,
      message: 'Pedido de orçamento registado com sucesso.',
    });
  });

  app.post('/api/public/messages', (req: Request, res: Response) => {
    const senderName = sanitizeText(req.body?.sender_name, 160);
    const phone = sanitizeText(req.body?.phone, 60);
    const email = sanitizeText(req.body?.email, 160);
    const subject = sanitizeText(req.body?.subject, 200);
    const message = sanitizeText(req.body?.message, 3000);

    if (!senderName || !message) {
      res.status(400).json({ error: 'Indique o seu nome e a mensagem.' });
      return;
    }
    if (email && !isValidEmail(email)) {
      res.status(400).json({ error: 'E-mail inválido.' });
      return;
    }

    const db = getDb();
    const result = db
      .prepare(
        `INSERT INTO messages (sender_name, phone, email, subject, message) VALUES (?, ?, ?, ?, ?)`
      )
      .run(senderName, phone, email, subject || 'Contacto via Website', message);

    logActivity(
      null,
      'Website Público',
      'Nova mensagem de contacto',
      'Mensagens',
      `Mensagem #${Number(result.lastInsertRowid)} de ${senderName}`
    );

    res.status(201).json({
      id: Number(result.lastInsertRowid),
      message: 'Mensagem enviada com sucesso.',
    });
  });

  // =========================================================================
  // AUTHENTICATION API
  // =========================================================================

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const hasAdmin = hasPrimaryAdmin();
    const envConfigured = Boolean(process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim());
    res.json({
      needsSetup: !hasAdmin && !envConfigured,
    });
  });

  app.post('/api/auth/setup', (req: Request, res: Response) => {
    if (hasPrimaryAdmin() || process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim()) {
      res.status(409).json({
        error: 'O administrador principal já se encontra configurado. Utilize o login habitual.',
      });
      return;
    }

    const name = sanitizeText(req.body?.name, 120);
    const username = sanitizeText(req.body?.username, 80).toLowerCase();
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || !username || !email || !isValidEmail(email)) {
      res.status(400).json({ error: 'Preencha nome, utilizador e e-mail válido.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'A palavra-passe deve ter pelo menos 8 caracteres.' });
      return;
    }

    const db = getDb();
    const passwordHash = hashPassword(password);
    const recoveryCode = generateRecoveryCode();
    const recoveryCodeHash = hashPassword(recoveryCode);

    const result = db
      .prepare(
        `INSERT INTO users (name, username, email, password_hash, role, allowed_modules, status, recovery_code_hash)
         VALUES (?, ?, ?, ?, 'ADMINISTRADOR_PRINCIPAL', ?, 'Ativo', ?)`
      )
      .run(
        name,
        username,
        email,
        passwordHash,
        JSON.stringify(ALL_ADMIN_MODULES),
        recoveryCodeHash
      );

    const userId = Number(result.lastInsertRowid);
    const deviceInfo = sanitizeText(req.headers['user-agent'] || 'Navegador Web', 180);
    const { token } = createSessionForUser(userId, deviceInfo);

    logActivity(userId, name, 'Configuração inicial de Administrador Principal', 'Segurança', email);

    res.status(201).json({
      token,
      recoveryCode,
      user: {
        id: userId,
        name,
        username,
        email,
        role: 'ADMINISTRADOR_PRINCIPAL' as UserRole,
        allowedModules: ALL_ADMIN_MODULES,
      },
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const identifier = sanitizeText(req.body?.identifier, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!identifier || !password) {
      res.status(400).json({ error: 'Informe o e-mail ou nome de utilizador e a palavra-passe.' });
      return;
    }

    const db = getDb();
    const user = db
      .prepare('SELECT * FROM users WHERE lower(email) = ? OR lower(username) = ? LIMIT 1')
      .get(identifier, identifier) as
      | {
          id: number;
          name: string;
          username: string;
          email: string;
          password_hash: string;
          role: UserRole;
          allowed_modules: string;
          status: UserStatus;
        }
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Credenciais inválidas.' });
      return;
    }

    if (user.status !== 'Ativo') {
      res.status(403).json({
        error: `Acesso bloqueado (${user.status}). Contacte o Administrador Principal.`,
      });
      return;
    }

    const deviceInfo = sanitizeText(req.headers['user-agent'] || 'Navegador Web', 180);
    const { token } = createSessionForUser(user.id, deviceInfo);
    const allowedModules = resolveAllowedModules(user.role, user.allowed_modules);

    logActivity(user.id, user.name, 'Início de sessão administrativo', 'Segurança', user.email);

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role,
        allowedModules,
      },
    });
  });

  app.post('/api/auth/recover', (req: Request, res: Response) => {
    const identifier = sanitizeText(req.body?.identifier, 160).toLowerCase();
    const recoveryCode = sanitizeText(req.body?.recoveryCode, 60).toUpperCase();
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!identifier || !recoveryCode || newPassword.length < 8) {
      res.status(400).json({
        error: 'Informe o utilizador/e-mail, código de recuperação e nova palavra-passe (mín. 8 caracteres).',
      });
      return;
    }

    const db = getDb();
    const user = db
      .prepare('SELECT * FROM users WHERE lower(email) = ? OR lower(username) = ? LIMIT 1')
      .get(identifier, identifier) as
      | {
          id: number;
          name: string;
          status: UserStatus;
          recovery_code_hash: string;
        }
      | undefined;

    if (!user || !user.recovery_code_hash || !verifyPassword(recoveryCode, user.recovery_code_hash)) {
      res.status(401).json({ error: 'Código de recuperação inválido ou utilizador não encontrado.' });
      return;
    }

    if (user.status !== 'Ativo') {
      res.status(403).json({ error: 'Conta inativa ou revogada.' });
      return;
    }

    const newPasswordHash = hashPassword(newPassword);
    const nextRecoveryCode = generateRecoveryCode();
    const nextRecoveryHash = hashPassword(nextRecoveryCode);

    db.prepare(
      `UPDATE users SET password_hash = ?, recovery_code_hash = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(newPasswordHash, nextRecoveryHash, user.id);
    db.prepare(`UPDATE sessions SET revoked = 1 WHERE user_id = ?`).run(user.id);

    logActivity(user.id, user.name, 'Recuperação de acesso executada', 'Segurança');

    res.json({
      message: 'Palavra-passe redefinida com sucesso. Guarde o novo código de recuperação.',
      newRecoveryCode: nextRecoveryCode,
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    if (req.sessionId) {
      db.prepare('UPDATE sessions SET revoked = 1 WHERE id = ?').run(req.sessionId);
    }
    if (req.authUser) {
      logActivity(req.authUser.id, req.authUser.name, 'Sessão encerrada', 'Segurança');
    }
    res.json({ message: 'Sessão encerrada com segurança.' });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.authUser });
  });

  // =========================================================================
  // ADMIN: DASHBOARD
  // =========================================================================

  app.get(
    '/api/admin/dashboard',
    requireAuth,
    requireModule('dashboard'),
    (_req: AuthenticatedRequest, res: Response) => {
      const db = getDb();

      const newQuotes = (
        db.prepare(`SELECT COUNT(*) as c FROM quotes WHERE status = 'Novo'`).get() as { c: number }
      ).c;
      const approvedQuotes = (
        db.prepare(`SELECT COUNT(*) as c FROM quotes WHERE status = 'Aprovado'`).get() as { c: number }
      ).c;
      const totalQuotes = (db.prepare(`SELECT COUNT(*) as c FROM quotes`).get() as { c: number }).c;
      const inProgressProjects = (
        db.prepare(`SELECT COUNT(*) as c FROM projects WHERE status = 'Em andamento'`).get() as {
          c: number;
        }
      ).c;
      const completedProjects = (
        db.prepare(`SELECT COUNT(*) as c FROM projects WHERE status = 'Concluído'`).get() as {
          c: number;
        }
      ).c;
      const publishedProjects = (
        db.prepare(`SELECT COUNT(*) as c FROM projects WHERE is_published = 1`).get() as { c: number }
      ).c;
      const totalClients = (db.prepare(`SELECT COUNT(*) as c FROM clients`).get() as { c: number }).c;
      const totalEmployees = (db.prepare(`SELECT COUNT(*) as c FROM employees`).get() as { c: number })
        .c;
      const totalMessages = (db.prepare(`SELECT COUNT(*) as c FROM messages`).get() as { c: number })
        .c;
      const unreadMessages = (
        db.prepare(`SELECT COUNT(*) as c FROM messages WHERE is_read = 0 AND is_archived = 0`).get() as {
          c: number;
        }
      ).c;
      const publishedServices = (
        db.prepare(`SELECT COUNT(*) as c FROM services WHERE is_published = 1`).get() as { c: number }
      ).c;
      const publishedGallery = (
        db.prepare(`SELECT COUNT(*) as c FROM gallery_items WHERE is_published = 1`).get() as {
          c: number;
        }
      ).c;

      const quotesByMonth = db
        .prepare(
          `SELECT strftime('%Y-%m', created_at) as month,
                  COUNT(*) as total,
                  SUM(CASE WHEN status = 'Aprovado' THEN 1 ELSE 0 END) as approved
           FROM quotes
           GROUP BY strftime('%Y-%m', created_at)
           ORDER BY month DESC
           LIMIT 6`
        )
        .all()
        .reverse();

      const quotesByService = db
        .prepare(
          `SELECT service_name, COUNT(*) as total
           FROM quotes
           GROUP BY service_name
           ORDER BY total DESC`
        )
        .all();

      const recentActivities = db
        .prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 12')
        .all();

      const recentQuotesNotif = db
        .prepare(
          `SELECT id, full_name, service_name, created_at FROM quotes WHERE status = 'Novo' ORDER BY id DESC LIMIT 5`
        )
        .all() as Array<{ id: number; full_name: string; service_name: string; created_at: string }>;

      const recentMsgNotif = db
        .prepare(
          `SELECT id, sender_name, subject, created_at FROM messages WHERE is_read = 0 AND is_archived = 0 ORDER BY id DESC LIMIT 5`
        )
        .all() as Array<{ id: number; sender_name: string; subject: string; created_at: string }>;

      const notifications = [
        ...recentQuotesNotif.map((q) => ({
          id: `quote-${q.id}`,
          type: 'quote' as const,
          title: `Novo pedido de orçamento: ${q.full_name}`,
          subtitle: q.service_name,
          created_at: q.created_at,
        })),
        ...recentMsgNotif.map((m) => ({
          id: `msg-${m.id}`,
          type: 'message' as const,
          title: `Mensagem de ${m.sender_name}`,
          subtitle: m.subject,
          created_at: m.created_at,
        })),
      ]
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
        .slice(0, 8);

      res.json({
        metrics: {
          newQuotes,
          approvedQuotes,
          inProgressProjects,
          completedProjects,
          totalClients,
          totalEmployees,
          totalMessages,
          unreadMessages,
          publishedProjects,
          totalQuotes,
          publishedServices,
          publishedGallery,
        },
        quotesByMonth,
        quotesByService,
        recentActivities,
        notifications,
      });
    }
  );

  // =========================================================================
  // ADMIN: PUBLIC MEDIA UPLOAD HELPER (Images & Videos MP4/WebM)
  // =========================================================================

  app.post(
    '/api/admin/upload/public',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      uploadPublicMedia.single('file')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err.message || 'Erro ao carregar ficheiro.' });
          return;
        }
        if (!req.file) {
          res.status(400).json({ error: 'Nenhum ficheiro selecionado.' });
          return;
        }
        const ext = path.extname(req.file.filename).toLowerCase();
        const mediaType = ext === '.mp4' || ext === '.webm' ? 'video' : 'image';
        res.status(201).json({
          url: `/uploads/public/${req.file.filename}`,
          mediaType,
          originalName: req.file.originalname,
          size: req.file.size,
        });
      });
    }
  );

  // =========================================================================
  // ADMIN: QUOTES (ORÇAMENTOS)
  // =========================================================================

  app.get(
    '/api/admin/quotes',
    requireAuth,
    requireModule('quotes'),
    (req: AuthenticatedRequest, res: Response) => {
      const search = sanitizeText(req.query.search, 120);
      const service = sanitizeText(req.query.service, 120);
      const status = sanitizeText(req.query.status, 60);

      const db = getDb();
      let sql = 'SELECT * FROM quotes WHERE 1=1';
      const params: Array<string> = [];

      if (search) {
        sql += ' AND (full_name LIKE ? OR company_name LIKE ? OR phone LIKE ? OR email LIKE ?)';
        const like = `%${search}%`;
        params.push(like, like, like, like);
      }
      if (service) {
        sql += ' AND service_name = ?';
        params.push(service);
      }
      if (status) {
        sql += ' AND status = ?';
        params.push(status);
      }

      sql += ' ORDER BY id DESC';
      const rows = db.prepare(sql).all(...params);
      res.json(rows);
    }
  );

  app.patch(
    '/api/admin/quotes/:id',
    requireAuth,
    requireModule('quotes'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID inválido.' });
        return;
      }

      const db = getDb();
      const existing = db.prepare('SELECT * FROM quotes WHERE id = ?').get(id) as
        | { id: number; status: QuoteStatus; admin_notes: string; admin_response: string; client_id: number | null; full_name: string }
        | undefined;

      if (!existing) {
        res.status(404).json({ error: 'Pedido de orçamento não encontrado.' });
        return;
      }

      const nextStatus = req.body?.status
        ? (sanitizeText(req.body.status, 60) as QuoteStatus)
        : existing.status;

      if (!QUOTE_STATUSES.includes(nextStatus)) {
        res.status(400).json({ error: 'Estado de orçamento inválido.' });
        return;
      }

      const adminNotes =
        req.body?.admin_notes !== undefined
          ? sanitizeText(req.body.admin_notes, 3000)
          : existing.admin_notes;

      const adminResponse =
        req.body?.admin_response !== undefined
          ? sanitizeText(req.body.admin_response, 3000)
          : existing.admin_response;

      const respondedAt =
        req.body?.admin_response && req.body.admin_response !== existing.admin_response
          ? new Date().toISOString()
          : null;

      db.prepare(
        `UPDATE quotes
         SET status = ?, admin_notes = ?, admin_response = ?,
             responded_at = COALESCE(?, responded_at),
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(nextStatus, adminNotes, adminResponse, respondedAt, id);

      if (req.authUser) {
        logActivity(
          req.authUser.id,
          req.authUser.name,
          `Atualizou orçamento #${id} (${nextStatus})`,
          'Orçamentos',
          existing.full_name
        );
      }

      const updated = db.prepare('SELECT * FROM quotes WHERE id = ?').get(id);
      res.json(updated);
    }
  );

  app.post(
    '/api/admin/quotes/:id/convert-client',
    requireAuth,
    requireModule('quotes'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const quote = db.prepare('SELECT * FROM quotes WHERE id = ?').get(id) as
        | {
            id: number;
            client_id: number | null;
            full_name: string;
            company_name: string;
            phone: string;
            email: string;
            location: string;
          }
        | undefined;

      if (!quote) {
        res.status(404).json({ error: 'Pedido não encontrado.' });
        return;
      }

      if (quote.client_id) {
        const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(quote.client_id);
        if (client) {
          res.json({ client });
          return;
        }
      }

      const existing = db
        .prepare('SELECT * FROM clients WHERE phone = ? LIMIT 1')
        .get(quote.phone) as { id: number } | undefined;

      let clientId = existing?.id;
      if (!clientId) {
        const created = db
          .prepare(
            `INSERT INTO clients (name, company, phone, email, address, notes)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .run(
            quote.full_name,
            quote.company_name,
            quote.phone,
            quote.email,
            quote.location,
            `Cliente criado a partir do pedido de orçamento #${quote.id}`
          );
        clientId = Number(created.lastInsertRowid);
      }

      db.prepare('UPDATE quotes SET client_id = ? WHERE id = ?').run(clientId, quote.id);
      if (req.authUser) {
        logActivity(
          req.authUser.id,
          req.authUser.name,
          `Associou pedido #${quote.id} ao cliente #${clientId}`,
          'Orçamentos'
        );
      }
      const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(clientId);
      res.json({ client });
    }
  );

  app.delete(
    '/api/admin/quotes/:id',
    requireAuth,
    requireModule('quotes'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      db.prepare('DELETE FROM quotes WHERE id = ?').run(id);
      if (req.authUser) {
        logActivity(req.authUser.id, req.authUser.name, `Eliminou orçamento #${id}`, 'Orçamentos');
      }
      res.json({ deleted: true });
    }
  );

  // =========================================================================
  // ADMIN: CLIENTS (CLIENTES)
  // =========================================================================

  app.get(
    '/api/admin/clients',
    requireAuth,
    requireModule('clients'),
    (req: AuthenticatedRequest, res: Response) => {
      const search = sanitizeText(req.query.search, 120);
      const hasQuotes = sanitizeText(req.query.hasQuotes, 20);
      const db = getDb();

      let sql = `
        SELECT c.*,
               (SELECT COUNT(*) FROM quotes q WHERE q.client_id = c.id OR (q.phone != '' AND q.phone = c.phone)) as quote_count
        FROM clients c
        WHERE 1=1
      `;
      const params: Array<string> = [];
      if (search) {
        sql += ' AND (c.name LIKE ? OR c.company LIKE ? OR c.phone LIKE ? OR c.email LIKE ?)';
        const like = `%${search}%`;
        params.push(like, like, like, like);
      }
      sql += ' ORDER BY c.id DESC';

      let rows = db.prepare(sql).all(...params) as Array<{ quote_count: number }>;
      if (hasQuotes === 'with') {
        rows = rows.filter((r) => r.quote_count > 0);
      } else if (hasQuotes === 'without') {
        rows = rows.filter((r) => r.quote_count === 0);
      }

      res.json(rows);
    }
  );

  app.get(
    '/api/admin/clients/:id',
    requireAuth,
    requireModule('clients'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(id) as
        | { id: number; phone: string }
        | undefined;
      if (!client) {
        res.status(404).json({ error: 'Cliente não encontrado.' });
        return;
      }

      const quotes = db
        .prepare(
          `SELECT * FROM quotes WHERE client_id = ? OR (phone != '' AND phone = ?) ORDER BY id DESC`
        )
        .all(id, client.phone);
      const projects = db
        .prepare(`SELECT * FROM projects WHERE client_id = ? ORDER BY id DESC`)
        .all(id);

      res.json({ client, quotes, projects });
    }
  );

  app.post(
    '/api/admin/clients',
    requireAuth,
    requireModule('clients'),
    (req: AuthenticatedRequest, res: Response) => {
      const name = sanitizeText(req.body?.name, 160);
      const company = sanitizeText(req.body?.company, 160);
      const phone = sanitizeText(req.body?.phone, 60);
      const email = sanitizeText(req.body?.email, 160);
      const address = sanitizeText(req.body?.address, 300);
      const notes = sanitizeText(req.body?.notes, 2000);
      const logoUrl = sanitizeText(req.body?.logo_url, 500);
      const showOnSite = req.body?.show_on_site ? 1 : 0;

      if (!name || (!phone && !showOnSite)) {
        res.status(400).json({ error: 'Nome e telefone do cliente são obrigatórios.' });
        return;
      }
      if (email && !isValidEmail(email)) {
        res.status(400).json({ error: 'E-mail inválido.' });
        return;
      }
      if (!isSafeUrlOrPath(logoUrl)) {
        res.status(400).json({ error: 'URL de logótipo inválida.' });
        return;
      }

      const db = getDb();
      const result = db
        .prepare(
          `INSERT INTO clients (name, company, phone, email, address, notes, logo_url, show_on_site)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(name, company, phone, email, address, notes, logoUrl, showOnSite);

      const newId = Number(result.lastInsertRowid);
      if (phone) {
        db.prepare(`UPDATE quotes SET client_id = ? WHERE client_id IS NULL AND phone = ?`).run(
          newId,
          phone
        );
      }

      if (req.authUser) {
        logActivity(req.authUser.id, req.authUser.name, `Registou cliente: ${name}`, 'Clientes');
      }
      res.status(201).json(db.prepare('SELECT * FROM clients WHERE id = ?').get(newId));
    }
  );

  app.patch(
    '/api/admin/clients/:id',
    requireAuth,
    requireModule('clients'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const existing = db.prepare('SELECT * FROM clients WHERE id = ?').get(id) as
        | {
            name: string;
            company: string;
            phone: string;
            email: string;
            address: string;
            notes: string;
            logo_url: string;
            show_on_site: number;
          }
        | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Cliente não encontrado.' });
        return;
      }

      const name = req.body?.name !== undefined ? sanitizeText(req.body.name, 160) : existing.name;
      const company =
        req.body?.company !== undefined ? sanitizeText(req.body.company, 160) : existing.company;
      const phone = req.body?.phone !== undefined ? sanitizeText(req.body.phone, 60) : existing.phone;
      const email = req.body?.email !== undefined ? sanitizeText(req.body.email, 160) : existing.email;
      const address =
        req.body?.address !== undefined ? sanitizeText(req.body.address, 300) : existing.address;
      const notes = req.body?.notes !== undefined ? sanitizeText(req.body.notes, 2000) : existing.notes;
      const logoUrl =
        req.body?.logo_url !== undefined ? sanitizeText(req.body.logo_url, 500) : existing.logo_url;
      const showOnSite =
        req.body?.show_on_site !== undefined
          ? req.body.show_on_site
            ? 1
            : 0
          : existing.show_on_site;

      if (!name || (!phone && !showOnSite)) {
        res.status(400).json({ error: 'Nome e telefone são obrigatórios.' });
        return;
      }
      if (email && !isValidEmail(email)) {
        res.status(400).json({ error: 'E-mail inválido.' });
        return;
      }
      if (!isSafeUrlOrPath(logoUrl)) {
        res.status(400).json({ error: 'URL de logótipo inválida.' });
        return;
      }

      db.prepare(
        `UPDATE clients
         SET name = ?, company = ?, phone = ?, email = ?, address = ?, notes = ?, logo_url = ?, show_on_site = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(name, company, phone, email, address, notes, logoUrl, showOnSite, id);

      if (req.authUser) {
        logActivity(req.authUser.id, req.authUser.name, `Atualizou cliente: ${name}`, 'Clientes');
      }
      res.json(db.prepare('SELECT * FROM clients WHERE id = ?').get(id));
    }
  );

  app.delete(
    '/api/admin/clients/:id',
    requireAuth,
    requireModule('clients'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      db.prepare('DELETE FROM clients WHERE id = ?').run(id);
      if (req.authUser) {
        logActivity(req.authUser.id, req.authUser.name, `Eliminou cliente #${id}`, 'Clientes');
      }
      res.json({ deleted: true });
    }
  );

  // =========================================================================
  // ADMIN: PROJECTS (PROJETOS E OBRAS)
  // =========================================================================

  app.get(
    '/api/admin/projects',
    requireAuth,
    requireModule('projects'),
    (_req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      res.json(db.prepare('SELECT * FROM projects ORDER BY id DESC').all());
    }
  );

  app.post(
    '/api/admin/projects',
    requireAuth,
    requireModule('projects'),
    (req: AuthenticatedRequest, res: Response) => {
      const title = sanitizeText(req.body?.title, 200);
      const category = sanitizeText(req.body?.category, 100) || 'Construção Civil';
      const clientId = req.body?.client_id ? Number(req.body.client_id) : null;
      const clientName = sanitizeText(req.body?.client_name, 160);
      const location = sanitizeText(req.body?.location, 240);
      const description = sanitizeText(req.body?.description, 3000);
      const startDate = sanitizeText(req.body?.start_date, 30);
      const endDate = sanitizeText(req.body?.end_date, 30);
      const status = (sanitizeText(req.body?.status, 40) || 'Planeado') as ProjectStatus;
      const imageUrl = sanitizeText(req.body?.image_url, 500);
      const isPublished = req.body?.is_published ? 1 : 0;

      if (!title) {
        res.status(400).json({ error: 'O título do projeto é obrigatório.' });
        return;
      }
      if (!PROJECT_STATUSES.includes(status)) {
        res.status(400).json({ error: 'Estado do projeto inválido.' });
        return;
      }
      if (!isSafeUrlOrPath(imageUrl)) {
        res.status(400).json({ error: 'URL de imagem inválida.' });
        return;
      }

      const db = getDb();
      const result = db
        .prepare(
          `INSERT INTO projects (title, category, client_id, client_name, location, description, start_date, end_date, status, image_url, is_published)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          title,
          category,
          clientId,
          clientName,
          location,
          description,
          startDate,
          endDate,
          status,
          imageUrl,
          isPublished
        );

      const id = Number(result.lastInsertRowid);
      if (req.authUser) {
        logActivity(
          req.authUser.id,
          req.authUser.name,
          `Criou projeto: ${title} (${status})`,
          'Projetos e Obras'
        );
      }
      res.status(201).json(db.prepare('SELECT * FROM projects WHERE id = ?').get(id));
    }
  );

  app.patch(
    '/api/admin/projects/:id',
    requireAuth,
    requireModule('projects'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as
        | {
            title: string;
            category: string;
            client_id: number | null;
            client_name: string;
            location: string;
            description: string;
            start_date: string;
            end_date: string;
            status: ProjectStatus;
            image_url: string;
            is_published: number;
          }
        | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Projeto não encontrado.' });
        return;
      }

      const title = req.body?.title !== undefined ? sanitizeText(req.body.title, 200) : existing.title;
      const category =
        req.body?.category !== undefined ? sanitizeText(req.body.category, 100) : existing.category;
      const clientId =
        req.body?.client_id !== undefined
          ? req.body.client_id
            ? Number(req.body.client_id)
            : null
          : existing.client_id;
      const clientName =
        req.body?.client_name !== undefined
          ? sanitizeText(req.body.client_name, 160)
          : existing.client_name;
      const location =
        req.body?.location !== undefined ? sanitizeText(req.body.location, 240) : existing.location;
      const description =
        req.body?.description !== undefined
          ? sanitizeText(req.body.description, 3000)
          : existing.description;
      const startDate =
        req.body?.start_date !== undefined
          ? sanitizeText(req.body.start_date, 30)
          : existing.start_date;
      const endDate =
        req.body?.end_date !== undefined ? sanitizeText(req.body.end_date, 30) : existing.end_date;
      const status = (
        req.body?.status !== undefined ? sanitizeText(req.body.status, 40) : existing.status
      ) as ProjectStatus;
      const imageUrl =
        req.body?.image_url !== undefined ? sanitizeText(req.body.image_url, 500) : existing.image_url;
      const isPublished =
        req.body?.is_published !== undefined ? (req.body.is_published ? 1 : 0) : existing.is_published;

      if (!title || !PROJECT_STATUSES.includes(status) || !isSafeUrlOrPath(imageUrl)) {
        res.status(400).json({ error: 'Dados do projeto inválidos.' });
        return;
      }

      db.prepare(
        `UPDATE projects
         SET title = ?, category = ?, client_id = ?, client_name = ?, location = ?,
             description = ?, start_date = ?, end_date = ?, status = ?, image_url = ?,
             is_published = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        title,
        category,
        clientId,
        clientName,
        location,
        description,
        startDate,
        endDate,
        status,
        imageUrl,
        isPublished,
        id
      );

      if (req.authUser) {
        logActivity(
          req.authUser.id,
          req.authUser.name,
          `Atualizou projeto #${id}: ${title} (${status})`,
          'Projetos e Obras'
        );
      }
      res.json(db.prepare('SELECT * FROM projects WHERE id = ?').get(id));
    }
  );

  app.delete(
    '/api/admin/projects/:id',
    requireAuth,
    requireModule('projects'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      db.prepare('DELETE FROM projects WHERE id = ?').run(id);
      if (req.authUser) {
        logActivity(req.authUser.id, req.authUser.name, `Eliminou projeto #${id}`, 'Projetos e Obras');
      }
      res.json({ deleted: true });
    }
  );

  // =========================================================================
  // ADMIN: SERVICES (GESTÃO DE SERVIÇOS)
  // =========================================================================

  app.get(
    '/api/admin/services',
    requireAuth,
    requireModule('services'),
    (_req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      res.json(db.prepare('SELECT * FROM services ORDER BY sort_order ASC, id ASC').all());
    }
  );

  app.post(
    '/api/admin/services',
    requireAuth,
    requireModule('services'),
    (req: AuthenticatedRequest, res: Response) => {
      const title = sanitizeText(req.body?.title, 160);
      const category = sanitizeText(req.body?.category, 100) || 'Geral';
      const shortDescription = sanitizeText(req.body?.short_description, 600);
      const fullDescription = sanitizeText(req.body?.full_description, 3000) || shortDescription;
      const imageUrl = sanitizeText(req.body?.image_url, 500);
      const isPublished = req.body?.is_published === false || req.body?.is_published === 0 ? 0 : 1;
      const sortOrder = Number(req.body?.sort_order) || 10;

      if (!title || !shortDescription) {
        res.status(400).json({ error: 'Título e descrição do serviço são obrigatórios.' });
        return;
      }
      if (!isSafeUrlOrPath(imageUrl)) {
        res.status(400).json({ error: 'URL de imagem inválida.' });
        return;
      }

      const db = getDb();
      const result = db
        .prepare(
          `INSERT INTO services (title, category, short_description, full_description, image_url, is_published, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(title, category, shortDescription, fullDescription, imageUrl, isPublished, sortOrder);

      const id = Number(result.lastInsertRowid);
      if (req.authUser) {
        logActivity(req.authUser.id, req.authUser.name, `Criou serviço: ${title}`, 'Serviços');
      }
      res.status(201).json(db.prepare('SELECT * FROM services WHERE id = ?').get(id));
    }
  );

  app.patch(
    '/api/admin/services/:id',
    requireAuth,
    requireModule('services'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const existing = db.prepare('SELECT * FROM services WHERE id = ?').get(id) as
        | {
            title: string;
            category: string;
            short_description: string;
            full_description: string;
            image_url: string;
            is_published: number;
            sort_order: number;
          }
        | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Serviço não encontrado.' });
        return;
      }

      const title = req.body?.title !== undefined ? sanitizeText(req.body.title, 160) : existing.title;
      const category =
        req.body?.category !== undefined ? sanitizeText(req.body.category, 100) : existing.category;
      const shortDescription =
        req.body?.short_description !== undefined
          ? sanitizeText(req.body.short_description, 600)
          : existing.short_description;
      const fullDescription =
        req.body?.full_description !== undefined
          ? sanitizeText(req.body.full_description, 3000)
          : existing.full_description;
      const imageUrl =
        req.body?.image_url !== undefined ? sanitizeText(req.body.image_url, 500) : existing.image_url;
      const isPublished =
        req.body?.is_published !== undefined ? (req.body.is_published ? 1 : 0) : existing.is_published;
      const sortOrder =
        req.body?.sort_order !== undefined ? Number(req.body.sort_order) : existing.sort_order;

      if (!title || !shortDescription || !isSafeUrlOrPath(imageUrl)) {
        res.status(400).json({ error: 'Dados do serviço inválidos.' });
        return;
      }

      db.prepare(
        `UPDATE services
         SET title = ?, category = ?, short_description = ?, full_description = ?,
             image_url = ?, is_published = ?, sort_order = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(title, category, shortDescription, fullDescription, imageUrl, isPublished, sortOrder, id);

      if (req.authUser) {
        logActivity(req.authUser.id, req.authUser.name, `Atualizou serviço: ${title}`, 'Serviços');
      }
      res.json(db.prepare('SELECT * FROM services WHERE id = ?').get(id));
    }
  );

  app.delete(
    '/api/admin/services/:id',
    requireAuth,
    requireModule('services'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      db.prepare('DELETE FROM services WHERE id = ?').run(id);
      if (req.authUser) {
        logActivity(req.authUser.id, req.authUser.name, `Eliminou serviço #${id}`, 'Serviços');
      }
      res.json({ deleted: true });
    }
  );

  // =========================================================================
  // ADMIN: GALLERY (GESTÃO DA GALERIA)
  // =========================================================================

  app.get(
    '/api/admin/gallery',
    requireAuth,
    requireModule('gallery'),
    (_req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const items = db.prepare('SELECT * FROM gallery_items ORDER BY id DESC').all();
      const categories = db.prepare('SELECT * FROM gallery_categories ORDER BY id ASC').all();
      res.json({ items, categories });
    }
  );

  app.post(
    '/api/admin/gallery/categories',
    requireAuth,
    requireModule('gallery'),
    (req: AuthenticatedRequest, res: Response) => {
      const name = sanitizeText(req.body?.name, 100);
      if (!name) {
        res.status(400).json({ error: 'Nome da categoria é obrigatório.' });
        return;
      }
      const slug = slugify(name);
      if (!slug) {
        res.status(400).json({ error: 'Nome de categoria inválido.' });
        return;
      }
      const db = getDb();
      try {
        const result = db
          .prepare('INSERT INTO gallery_categories (name, slug) VALUES (?, ?)')
          .run(name, slug);
        const cat = db
          .prepare('SELECT * FROM gallery_categories WHERE id = ?')
          .get(Number(result.lastInsertRowid));
        if (req.authUser) {
          logActivity(req.authUser.id, req.authUser.name, `Criou categoria na galeria: ${name}`, 'Galeria');
        }
        res.status(201).json(cat);
      } catch {
        res.status(409).json({ error: 'Esta categoria já existe.' });
      }
    }
  );

  app.post(
    '/api/admin/gallery',
    requireAuth,
    requireModule('gallery'),
    (req: AuthenticatedRequest, res: Response) => {
      const title = sanitizeText(req.body?.title, 200);
      const category = sanitizeText(req.body?.category, 100);
      const mediaType = req.body?.media_type === 'video' ? 'video' : 'image';
      const mediaUrl = sanitizeText(req.body?.media_url, 600);
      const caption = sanitizeText(req.body?.caption, 1000);
      const isPublished = req.body?.is_published === false || req.body?.is_published === 0 ? 0 : 1;

      if (!title || !category || !mediaUrl) {
        res.status(400).json({ error: 'Título, categoria e ficheiro/URL são obrigatórios.' });
        return;
      }
      if (!isSafeUrlOrPath(mediaUrl)) {
        res.status(400).json({ error: 'URL de média inválida.' });
        return;
      }

      const db = getDb();
      const result = db
        .prepare(
          `INSERT INTO gallery_items (title, category, media_type, media_url, caption, is_published)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(title, category, mediaType, mediaUrl, caption, isPublished);

      const id = Number(result.lastInsertRowid);
      if (req.authUser) {
        logActivity(req.authUser.id, req.authUser.name, `Publicou na galeria: ${title}`, 'Galeria');
      }
      res.status(201).json(db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(id));
    }
  );

  app.patch(
    '/api/admin/gallery/:id',
    requireAuth,
    requireModule('gallery'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const existing = db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(id) as
        | {
            title: string;
            category: string;
            media_type: string;
            media_url: string;
            caption: string;
            is_published: number;
          }
        | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Publicação não encontrada.' });
        return;
      }

      const title = req.body?.title !== undefined ? sanitizeText(req.body.title, 200) : existing.title;
      const category =
        req.body?.category !== undefined ? sanitizeText(req.body.category, 100) : existing.category;
      const caption =
        req.body?.caption !== undefined ? sanitizeText(req.body.caption, 1000) : existing.caption;
      const isPublished =
        req.body?.is_published !== undefined ? (req.body.is_published ? 1 : 0) : existing.is_published;
      const mediaUrl =
        req.body?.media_url !== undefined ? sanitizeText(req.body.media_url, 600) : existing.media_url;
      const mediaType =
        req.body?.media_type !== undefined
          ? req.body.media_type === 'video'
            ? 'video'
            : 'image'
          : existing.media_type;

      if (!title || !category || !isSafeUrlOrPath(mediaUrl)) {
        res.status(400).json({ error: 'Dados da publicação inválidos.' });
        return;
      }

      db.prepare(
        `UPDATE gallery_items
         SET title = ?, category = ?, media_type = ?, media_url = ?, caption = ?, is_published = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(title, category, mediaType, mediaUrl, caption, isPublished, id);

      if (req.authUser) {
        logActivity(req.authUser.id, req.authUser.name, `Editou publicação da galeria: ${title}`, 'Galeria');
      }
      res.json(db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(id));
    }
  );

  app.delete(
    '/api/admin/gallery/:id',
    requireAuth,
    requireModule('gallery'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const item = db.prepare('SELECT title FROM gallery_items WHERE id = ?').get(id) as
        | { title: string }
        | undefined;
      db.prepare('DELETE FROM gallery_items WHERE id = ?').run(id);
      if (req.authUser) {
        logActivity(
          req.authUser.id,
          req.authUser.name,
          `Eliminou da galeria: ${item?.title || `#${id}`}`,
          'Galeria'
        );
      }
      res.json({ deleted: true });
    }
  );

  // =========================================================================
  // ADMIN: COMPANY SETTINGS (GESTÃO DA EMPRESA)
  // =========================================================================

  app.get(
    '/api/admin/company',
    requireAuth,
    requireModule('company'),
    (_req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      res.json(db.prepare('SELECT * FROM company_settings WHERE id = 1').get());
    }
  );

  app.patch(
    '/api/admin/company',
    requireAuth,
    requireModule('company'),
    (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const current = db.prepare('SELECT * FROM company_settings WHERE id = 1').get() as Record<
        string,
        string | number
      >;

      const fields = [
        'name',
        'logo_url',
        'slogan',
        'hero_description',
        'hero_image_url',
        'institutional_title',
        'institutional_text',
        'institutional_image_url',
        'mission',
        'vision',
        'values_text',
        'phone',
        'secondary_phone',
        'whatsapp',
        'email',
        'address',
        'google_maps_url',
        'google_maps_embed',
        'facebook_url',
        'instagram_url',
        'linkedin_url',
      ];

      const urlFields = new Set([
        'logo_url',
        'hero_image_url',
        'institutional_image_url',
        'google_maps_url',
        'google_maps_embed',
        'facebook_url',
        'instagram_url',
        'linkedin_url',
      ]);

      const nextValues: Record<string, string | number> = { ...current };
      for (const field of fields) {
        if (req.body?.[field] !== undefined) {
          const val = sanitizeText(req.body[field], 3000);
          if (urlFields.has(field) && !isSafeUrlOrPath(val)) {
            res.status(400).json({ error: `URL inválida no campo ${field}.` });
            return;
          }
          nextValues[field] = val;
        }
      }

      if (req.body?.whatsapp_confirmed !== undefined) {
        nextValues.whatsapp_confirmed = req.body.whatsapp_confirmed ? 1 : 0;
      }

      db.prepare(
        `UPDATE company_settings SET
          name = ?, logo_url = ?, slogan = ?, hero_description = ?, hero_image_url = ?,
          institutional_title = ?, institutional_text = ?, institutional_image_url = ?,
          mission = ?, vision = ?, values_text = ?,
          phone = ?, secondary_phone = ?, whatsapp = ?, whatsapp_confirmed = ?, email = ?, address = ?,
          google_maps_url = ?, google_maps_embed = ?,
          facebook_url = ?, instagram_url = ?, linkedin_url = ?,
          updated_at = datetime('now')
         WHERE id = 1`
      ).run(
        nextValues.name,
        nextValues.logo_url,
        nextValues.slogan,
        nextValues.hero_description,
        nextValues.hero_image_url,
        nextValues.institutional_title,
        nextValues.institutional_text,
        nextValues.institutional_image_url,
        nextValues.mission,
        nextValues.vision,
        nextValues.values_text,
        nextValues.phone,
        nextValues.secondary_phone,
        nextValues.whatsapp,
        nextValues.whatsapp_confirmed,
        nextValues.email,
        nextValues.address,
        nextValues.google_maps_url,
        nextValues.google_maps_embed,
        nextValues.facebook_url,
        nextValues.instagram_url,
        nextValues.linkedin_url
      );

      if (req.authUser) {
        logActivity(
          req.authUser.id,
          req.authUser.name,
          'Atualizou informações institucionais da empresa',
          'Gestão da Empresa'
        );
      }
      res.json(db.prepare('SELECT * FROM company_settings WHERE id = 1').get());
    }
  );

  // =========================================================================
  // ADMIN: EMPLOYEES (FUNCIONÁRIOS — dados pessoais protegidos)
  // =========================================================================

  app.get(
    '/api/admin/employees',
    requireAuth,
    requireModule('employees'),
    (_req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const rows = db.prepare('SELECT * FROM employees ORDER BY id DESC').all() as Array<{
        id: number;
        full_name: string;
        role_title: string;
        department: string;
        phone: string;
        email: string;
        status: EmployeeStatus;
        photo_path: string;
        created_at: string;
        updated_at: string;
      }>;
      res.json(
        rows.map((r) => ({
          id: r.id,
          full_name: r.full_name,
          role_title: r.role_title,
          department: r.department,
          phone: r.phone,
          email: r.email,
          status: r.status,
          has_photo: Boolean(r.photo_path),
          created_at: r.created_at,
          updated_at: r.updated_at,
        }))
      );
    }
  );

  app.get(
    '/api/admin/employees/:id/photo',
    requireAuth,
    requireModule('employees'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const emp = db.prepare('SELECT photo_path FROM employees WHERE id = ?').get(id) as
        | { photo_path: string }
        | undefined;
      if (!emp || !emp.photo_path) {
        res.status(404).json({ error: 'Fotografia não encontrada.' });
        return;
      }
      const safePath = resolveConfinedPath(UPLOADS_PRIVATE_DIR, emp.photo_path);
      if (!safePath || !fs.existsSync(safePath)) {
        res.status(404).json({ error: 'Ficheiro não encontrado.' });
        return;
      }
      res.sendFile(safePath);
    }
  );

  app.post(
    '/api/admin/employees',
    requireAuth,
    requireModule('employees'),
    (req: AuthenticatedRequest, res: Response) => {
      uploadPrivateFile.single('photo')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err.message || 'Erro no upload da fotografia.' });
          return;
        }
        const fullName = sanitizeText(req.body?.full_name, 160);
        const roleTitle = sanitizeText(req.body?.role_title, 120);
        const department = sanitizeText(req.body?.department, 120);
        const phone = sanitizeText(req.body?.phone, 60);
        const email = sanitizeText(req.body?.email, 160);
        const status = (sanitizeText(req.body?.status, 40) || 'Ativo') as EmployeeStatus;

        if (!fullName || !roleTitle || !department) {
          res.status(400).json({ error: 'Nome, cargo e departamento são obrigatórios.' });
          return;
        }
        if (!EMPLOYEE_STATUSES.includes(status)) {
          res.status(400).json({ error: 'Estado do colaborador inválido.' });
          return;
        }
        if (email && !isValidEmail(email)) {
          res.status(400).json({ error: 'E-mail inválido.' });
          return;
        }

        const photoPath = req.file ? req.file.filename : '';
        const db = getDb();
        const result = db
          .prepare(
            `INSERT INTO employees (full_name, role_title, department, phone, email, status, photo_path)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .run(fullName, roleTitle, department, phone, email, status, photoPath);

        const id = Number(result.lastInsertRowid);
        if (req.authUser) {
          logActivity(
            req.authUser.id,
            req.authUser.name,
            `Registou colaborador: ${fullName}`,
            'Funcionários'
          );
        }
        res.status(201).json({
          id,
          full_name: fullName,
          role_title: roleTitle,
          department,
          phone,
          email,
          status,
          has_photo: Boolean(photoPath),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      });
    }
  );

  app.patch(
    '/api/admin/employees/:id',
    requireAuth,
    requireModule('employees'),
    (req: AuthenticatedRequest, res: Response) => {
      uploadPrivateFile.single('photo')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err.message || 'Erro no upload.' });
          return;
        }
        const id = Number(req.params.id);
        const db = getDb();
        const existing = db.prepare('SELECT * FROM employees WHERE id = ?').get(id) as
          | {
              full_name: string;
              role_title: string;
              department: string;
              phone: string;
              email: string;
              status: EmployeeStatus;
              photo_path: string;
            }
          | undefined;
        if (!existing) {
          res.status(404).json({ error: 'Funcionário não encontrado.' });
          return;
        }

        const fullName =
          req.body?.full_name !== undefined
            ? sanitizeText(req.body.full_name, 160)
            : existing.full_name;
        const roleTitle =
          req.body?.role_title !== undefined
            ? sanitizeText(req.body.role_title, 120)
            : existing.role_title;
        const department =
          req.body?.department !== undefined
            ? sanitizeText(req.body.department, 120)
            : existing.department;
        const phone =
          req.body?.phone !== undefined ? sanitizeText(req.body.phone, 60) : existing.phone;
        const email =
          req.body?.email !== undefined ? sanitizeText(req.body.email, 160) : existing.email;
        const status = (
          req.body?.status !== undefined ? sanitizeText(req.body.status, 40) : existing.status
        ) as EmployeeStatus;

        if (!fullName || !roleTitle || !department || !EMPLOYEE_STATUSES.includes(status)) {
          res.status(400).json({ error: 'Dados do colaborador inválidos.' });
          return;
        }
        if (email && !isValidEmail(email)) {
          res.status(400).json({ error: 'E-mail inválido.' });
          return;
        }

        const photoPath = req.file ? req.file.filename : existing.photo_path;
        db.prepare(
          `UPDATE employees
           SET full_name = ?, role_title = ?, department = ?, phone = ?, email = ?, status = ?, photo_path = ?, updated_at = datetime('now')
           WHERE id = ?`
        ).run(fullName, roleTitle, department, phone, email, status, photoPath, id);

        if (req.authUser) {
          logActivity(
            req.authUser.id,
            req.authUser.name,
            `Atualizou colaborador: ${fullName}`,
            'Funcionários'
          );
        }

        res.json({
          id,
          full_name: fullName,
          role_title: roleTitle,
          department,
          phone,
          email,
          status,
          has_photo: Boolean(photoPath),
        });
      });
    }
  );

  app.delete(
    '/api/admin/employees/:id',
    requireAuth,
    requireModule('employees'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const emp = db.prepare('SELECT photo_path, full_name FROM employees WHERE id = ?').get(id) as
        | { photo_path: string; full_name: string }
        | undefined;
      if (emp?.photo_path) {
        const safePath = resolveConfinedPath(UPLOADS_PRIVATE_DIR, emp.photo_path);
        if (safePath && fs.existsSync(safePath)) {
          fs.unlinkSync(safePath);
        }
      }
      db.prepare('DELETE FROM employees WHERE id = ?').run(id);
      if (req.authUser) {
        logActivity(
          req.authUser.id,
          req.authUser.name,
          `Eliminou colaborador: ${emp?.full_name || `#${id}`}`,
          'Funcionários'
        );
      }
      res.json({ deleted: true });
    }
  );

  // =========================================================================
  // ADMIN: DOCUMENTS (GESTÃO DE DOCUMENTOS PRIVADOS)
  // =========================================================================

  app.get(
    '/api/admin/documents',
    requireAuth,
    requireModule('documents'),
    (req: AuthenticatedRequest, res: Response) => {
      const search = sanitizeText(req.query.search, 120);
      const category = sanitizeText(req.query.category, 80);
      const db = getDb();

      let sql =
        'SELECT id, title, category, file_name, mime_type, file_size, uploaded_by, created_at FROM documents WHERE 1=1';
      const params: Array<string> = [];
      if (search) {
        sql += ' AND (title LIKE ? OR file_name LIKE ?)';
        params.push(`%${search}%`, `%${search}%`);
      }
      if (category) {
        sql += ' AND category = ?';
        params.push(category);
      }
      sql += ' ORDER BY id DESC';
      res.json(db.prepare(sql).all(...params));
    }
  );

  app.post(
    '/api/admin/documents',
    requireAuth,
    requireModule('documents'),
    (req: AuthenticatedRequest, res: Response) => {
      uploadPrivateFile.single('file')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err.message || 'Erro ao carregar documento.' });
          return;
        }
        if (!req.file) {
          res.status(400).json({ error: 'Selecione um ficheiro para carregar.' });
          return;
        }
        const title = sanitizeText(req.body?.title, 200) || req.file.originalname;
        const category = sanitizeText(req.body?.category, 80) as DocumentCategory;
        if (!DOCUMENT_CATEGORIES.includes(category)) {
          res.status(400).json({ error: 'Categoria documental inválida.' });
          return;
        }

        const db = getDb();
        const result = db
          .prepare(
            `INSERT INTO documents (title, category, file_name, mime_type, file_size, storage_path, uploaded_by)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            title,
            category,
            req.file.originalname,
            req.file.mimetype,
            req.file.size,
            req.file.filename,
            req.authUser?.name || 'Sistema'
          );

        const id = Number(result.lastInsertRowid);
        if (req.authUser) {
          logActivity(
            req.authUser.id,
            req.authUser.name,
            `Carregou documento privado: ${title}`,
            'Documentos'
          );
        }
        res.status(201).json(
          db
            .prepare(
              'SELECT id, title, category, file_name, mime_type, file_size, uploaded_by, created_at FROM documents WHERE id = ?'
            )
            .get(id)
        );
      });
    }
  );

  app.get(
    '/api/admin/documents/:id/download',
    requireAuth,
    requireModule('documents'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(id) as
        | { file_name: string; mime_type: string; storage_path: string }
        | undefined;
      if (!doc) {
        res.status(404).json({ error: 'Documento não encontrado.' });
        return;
      }

      const safePath = resolveConfinedPath(UPLOADS_PRIVATE_DIR, doc.storage_path);
      if (!safePath || !fs.existsSync(safePath)) {
        res.status(404).json({ error: 'Ficheiro não encontrado no servidor.' });
        return;
      }

      res.setHeader('Content-Type', doc.mime_type || 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${doc.file_name.replace(/"/g, '')}"`
      );
      res.sendFile(safePath);
    }
  );

  app.delete(
    '/api/admin/documents/:id',
    requireAuth,
    requireModule('documents'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const doc = db.prepare('SELECT title, storage_path FROM documents WHERE id = ?').get(id) as
        | { title: string; storage_path: string }
        | undefined;
      if (doc?.storage_path) {
        const safePath = resolveConfinedPath(UPLOADS_PRIVATE_DIR, doc.storage_path);
        if (safePath && fs.existsSync(safePath)) {
          fs.unlinkSync(safePath);
        }
      }
      db.prepare('DELETE FROM documents WHERE id = ?').run(id);
      if (req.authUser) {
        logActivity(
          req.authUser.id,
          req.authUser.name,
          `Eliminou documento: ${doc?.title || `#${id}`}`,
          'Documentos'
        );
      }
      res.json({ deleted: true });
    }
  );

  // =========================================================================
  // ADMIN: MESSAGES (MENSAGENS)
  // =========================================================================

  app.get(
    '/api/admin/messages',
    requireAuth,
    requireModule('messages'),
    (_req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      res.json(db.prepare('SELECT * FROM messages ORDER BY id DESC').all());
    }
  );

  app.patch(
    '/api/admin/messages/:id',
    requireAuth,
    requireModule('messages'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const existing = db.prepare('SELECT * FROM messages WHERE id = ?').get(id) as
        | { is_read: number; is_archived: number; reply_text: string }
        | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Mensagem não encontrada.' });
        return;
      }

      const isRead = req.body?.is_read !== undefined ? (req.body.is_read ? 1 : 0) : existing.is_read;
      const isArchived =
        req.body?.is_archived !== undefined ? (req.body.is_archived ? 1 : 0) : existing.is_archived;
      const replyText =
        req.body?.reply_text !== undefined
          ? sanitizeText(req.body.reply_text, 3000)
          : existing.reply_text;
      const repliedAt =
        req.body?.reply_text && req.body.reply_text !== existing.reply_text
          ? new Date().toISOString()
          : null;

      db.prepare(
        `UPDATE messages
         SET is_read = ?, is_archived = ?, reply_text = ?, replied_at = COALESCE(?, replied_at)
         WHERE id = ?`
      ).run(isRead, isArchived, replyText, repliedAt, id);

      if (req.authUser && repliedAt) {
        logActivity(req.authUser.id, req.authUser.name, `Respondeu à mensagem #${id}`, 'Mensagens');
      }
      res.json(db.prepare('SELECT * FROM messages WHERE id = ?').get(id));
    }
  );

  app.delete(
    '/api/admin/messages/:id',
    requireAuth,
    requireModule('messages'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      db.prepare('DELETE FROM messages WHERE id = ?').run(id);
      if (req.authUser) {
        logActivity(req.authUser.id, req.authUser.name, `Eliminou mensagem #${id}`, 'Mensagens');
      }
      res.json({ deleted: true });
    }
  );

  // =========================================================================
  // ADMIN: REPORTS (RELATÓRIOS)
  // =========================================================================

  app.get(
    '/api/admin/reports',
    requireAuth,
    requireModule('reports'),
    (_req: AuthenticatedRequest, res: Response) => {
      const db = getDb();

      const quotesByMonth = db
        .prepare(
          `SELECT strftime('%Y-%m', created_at) as month,
                  COUNT(*) as total,
                  SUM(CASE WHEN status = 'Aprovado' THEN 1 ELSE 0 END) as approved,
                  SUM(CASE WHEN status = 'Concluído' THEN 1 ELSE 0 END) as completed
           FROM quotes
           GROUP BY strftime('%Y-%m', created_at)
           ORDER BY month DESC
           LIMIT 12`
        )
        .all();

      const topServices = db
        .prepare(
          `SELECT service_name, COUNT(*) as total,
                  SUM(CASE WHEN status = 'Aprovado' THEN 1 ELSE 0 END) as approved
           FROM quotes
           GROUP BY service_name
           ORDER BY total DESC`
        )
        .all();

      const projectsSummary = db
        .prepare(`SELECT status, COUNT(*) as total FROM projects GROUP BY status`)
        .all();

      const clientsTotal = (db.prepare(`SELECT COUNT(*) as c FROM clients`).get() as { c: number }).c;
      const quotesApprovedTotal = (
        db.prepare(`SELECT COUNT(*) as c FROM quotes WHERE status = 'Aprovado'`).get() as { c: number }
      ).c;
      const projectsCompleted = (
        db.prepare(`SELECT COUNT(*) as c FROM projects WHERE status = 'Concluído'`).get() as {
          c: number;
        }
      ).c;
      const projectsInProgress = (
        db.prepare(`SELECT COUNT(*) as c FROM projects WHERE status = 'Em andamento'`).get() as {
          c: number;
        }
      ).c;

      const activities = db.prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 40').all();

      res.json({
        summary: {
          clientsTotal,
          quotesApprovedTotal,
          projectsCompleted,
          projectsInProgress,
        },
        quotesByMonth,
        topServices,
        projectsSummary,
        activities,
      });
    }
  );

  // =========================================================================
  // ADMIN: USERS & PERMISSIONS (UTILIZADORES E PERMISSÕES)
  // =========================================================================

  app.get(
    '/api/admin/users',
    requireAuth,
    requireModule('users'),
    requirePrimaryAdmin,
    (_req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const rows = db
        .prepare(
          'SELECT id, name, username, email, role, allowed_modules, status, created_at, updated_at FROM users ORDER BY id ASC'
        )
        .all() as Array<{
        id: number;
        name: string;
        username: string;
        email: string;
        role: UserRole;
        allowed_modules: string;
        status: UserStatus;
        created_at: string;
        updated_at: string;
      }>;

      res.json(
        rows.map((u) => ({
          ...u,
          allowed_modules: resolveAllowedModules(u.role, u.allowed_modules),
        }))
      );
    }
  );

  app.post(
    '/api/admin/users',
    requireAuth,
    requireModule('users'),
    requirePrimaryAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const name = sanitizeText(req.body?.name, 120);
      const username = sanitizeText(req.body?.username, 80).toLowerCase();
      const email = sanitizeText(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const role = sanitizeText(req.body?.role, 40) as UserRole;
      const rawModules = Array.isArray(req.body?.allowed_modules) ? req.body.allowed_modules : [];

      if (!name || !username || !email || !isValidEmail(email)) {
        res.status(400).json({ error: 'Nome, nome de utilizador e e-mail válido são obrigatórios.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'A palavra-passe inicial deve ter pelo menos 8 caracteres.' });
        return;
      }
      if (!['ADMINISTRADOR_PRINCIPAL', 'GESTOR', 'FUNCIONARIO'].includes(role)) {
        res.status(400).json({ error: 'Nível de permissão inválido.' });
        return;
      }

      const validModules: AdminModuleKey[] = rawModules.filter(
        (m: unknown): m is AdminModuleKey =>
          typeof m === 'string' && (ALL_ADMIN_MODULES as string[]).includes(m) && m !== 'users'
      );

      const db = getDb();
      const passwordHash = hashPassword(password);
      const recoveryCode = generateRecoveryCode();
      const recoveryCodeHash = hashPassword(recoveryCode);

      try {
        const result = db
          .prepare(
            `INSERT INTO users (name, username, email, password_hash, role, allowed_modules, status, recovery_code_hash)
             VALUES (?, ?, ?, ?, ?, ?, 'Ativo', ?)`
          )
          .run(
            name,
            username,
            email,
            passwordHash,
            role,
            JSON.stringify(validModules),
            recoveryCodeHash
          );

        const newId = Number(result.lastInsertRowid);
        if (req.authUser) {
          logActivity(
            req.authUser.id,
            req.authUser.name,
            `Criou conta de utilizador: ${name} (${role})`,
            'Utilizadores e Permissões'
          );
        }

        res.status(201).json({
          user: {
            id: newId,
            name,
            username,
            email,
            role,
            allowed_modules: resolveAllowedModules(role, JSON.stringify(validModules)),
            status: 'Ativo',
          },
          recoveryCode,
        });
      } catch {
        res.status(409).json({ error: 'Já existe um utilizador com esse e-mail ou username.' });
      }
    }
  );

  app.patch(
    '/api/admin/users/:id',
    requireAuth,
    requireModule('users'),
    requirePrimaryAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as
        | {
            id: number;
            name: string;
            username: string;
            email: string;
            role: UserRole;
            allowed_modules: string;
            status: UserStatus;
          }
        | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Utilizador não encontrado.' });
        return;
      }

      const name = req.body?.name !== undefined ? sanitizeText(req.body.name, 120) : existing.name;
      const role = (
        req.body?.role !== undefined ? sanitizeText(req.body.role, 40) : existing.role
      ) as UserRole;
      const status = (
        req.body?.status !== undefined ? sanitizeText(req.body.status, 40) : existing.status
      ) as UserStatus;

      if (!['ADMINISTRADOR_PRINCIPAL', 'GESTOR', 'FUNCIONARIO'].includes(role)) {
        res.status(400).json({ error: 'Nível de permissão inválido.' });
        return;
      }
      if (!['Ativo', 'Suspenso', 'Revogado'].includes(status)) {
        res.status(400).json({ error: 'Estado de conta inválido.' });
        return;
      }

      if (req.authUser?.id === id && status !== 'Ativo') {
        res.status(400).json({ error: 'Não pode suspender ou revogar a sua própria conta ativa.' });
        return;
      }

      const rawModules = Array.isArray(req.body?.allowed_modules)
        ? req.body.allowed_modules
        : JSON.parse(existing.allowed_modules || '[]');
      const validModules: AdminModuleKey[] = rawModules.filter(
        (m: unknown): m is AdminModuleKey =>
          typeof m === 'string' && (ALL_ADMIN_MODULES as string[]).includes(m) && m !== 'users'
      );

      db.prepare(
        `UPDATE users SET name = ?, role = ?, allowed_modules = ?, status = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(name, role, JSON.stringify(validModules), status, id);

      let generatedRecoveryCode: string | undefined;
      if (req.body?.regenerateRecoveryCode) {
        generatedRecoveryCode = generateRecoveryCode();
        db.prepare('UPDATE users SET recovery_code_hash = ? WHERE id = ?').run(
          hashPassword(generatedRecoveryCode),
          id
        );
      }

      if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length >= 8) {
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
          hashPassword(req.body.newPassword),
          id
        );
      }

      if (status !== 'Ativo') {
        db.prepare('UPDATE sessions SET revoked = 1 WHERE user_id = ?').run(id);
      }

      if (req.authUser) {
        logActivity(
          req.authUser.id,
          req.authUser.name,
          `Atualizou permissões/estado de ${name} (${role}, ${status})`,
          'Utilizadores e Permissões'
        );
      }

      res.json({
        user: {
          id,
          name,
          username: existing.username,
          email: existing.email,
          role,
          allowed_modules: resolveAllowedModules(role, JSON.stringify(validModules)),
          status,
        },
        recoveryCode: generatedRecoveryCode,
      });
    }
  );

  app.delete(
    '/api/admin/users/:id',
    requireAuth,
    requireModule('users'),
    requirePrimaryAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      if (req.authUser?.id === id) {
        res.status(400).json({ error: 'Não é possível eliminar a conta com sessão iniciada.' });
        return;
      }
      const db = getDb();
      const target = db.prepare('SELECT role, name FROM users WHERE id = ?').get(id) as
        | { role: UserRole; name: string }
        | undefined;
      if (!target) {
        res.status(404).json({ error: 'Utilizador não encontrado.' });
        return;
      }
      if (target.role === 'ADMINISTRADOR_PRINCIPAL') {
        const count = (
          db
            .prepare(
              `SELECT COUNT(*) as c FROM users WHERE role = 'ADMINISTRADOR_PRINCIPAL' AND status = 'Ativo'`
            )
            .get() as { c: number }
        ).c;
        if (count <= 1) {
          res.status(400).json({ error: 'Deve existir pelo menos um Administrador Principal ativo.' });
          return;
        }
      }

      db.prepare('DELETE FROM users WHERE id = ?').run(id);
      if (req.authUser) {
        logActivity(
          req.authUser.id,
          req.authUser.name,
          `Eliminou utilizador: ${target.name}`,
          'Utilizadores e Permissões'
        );
      }
      res.json({ deleted: true });
    }
  );

  // =========================================================================
  // ADMIN: SETTINGS, SECURITY, SESSIONS, LOGS & BACKUPS
  // =========================================================================

  app.post('/api/admin/settings/password', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!currentPassword || newPassword.length < 8) {
      res.status(400).json({
        error: 'Informe a palavra-passe atual e uma nova palavra-passe (mínimo 8 caracteres).',
      });
      return;
    }

    const db = getDb();
    const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.authUser!.id) as
      | { password_hash: string }
      | undefined;

    if (!user || !verifyPassword(currentPassword, user.password_hash)) {
      res.status(401).json({ error: 'Palavra-passe atual incorreta.' });
      return;
    }

    db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
      hashPassword(newPassword),
      req.authUser!.id
    );
    logActivity(req.authUser!.id, req.authUser!.name, 'Alterou palavra-passe pessoal', 'Definições');
    res.json({ message: 'Palavra-passe atualizada com sucesso.' });
  });

  app.post('/api/admin/settings/recovery-code', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const recoveryCode = generateRecoveryCode();
    const db = getDb();
    db.prepare(`UPDATE users SET recovery_code_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
      hashPassword(recoveryCode),
      req.authUser!.id
    );
    logActivity(req.authUser!.id, req.authUser!.name, 'Gerou novo código de recuperação', 'Segurança');
    res.json({ recoveryCode });
  });

  app.get('/api/admin/settings/sessions', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const isAdmin = req.authUser!.role === 'ADMINISTRADOR_PRINCIPAL';
    const sql = isAdmin
      ? `SELECT s.id, s.user_id, u.name as user_name, u.email as user_email, s.device_info, s.created_at, s.last_active_at, s.expires_at, s.revoked
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.revoked = 0 ORDER BY s.last_active_at DESC`
      : `SELECT s.id, s.user_id, u.name as user_name, u.email as user_email, s.device_info, s.created_at, s.last_active_at, s.expires_at, s.revoked
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.user_id = ? AND s.revoked = 0 ORDER BY s.last_active_at DESC`;

    const rows = (isAdmin ? db.prepare(sql).all() : db.prepare(sql).all(req.authUser!.id)) as Array<{
      id: number;
    }>;

    res.json(rows.map((r) => ({ ...r, is_current: r.id === req.sessionId })));
  });

  app.delete('/api/admin/settings/sessions/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const sessionId = Number(req.params.id);
    const db = getDb();
    const session = db.prepare('SELECT user_id FROM sessions WHERE id = ?').get(sessionId) as
      | { user_id: number }
      | undefined;

    if (!session) {
      res.status(404).json({ error: 'Sessão não encontrada.' });
      return;
    }
    if (session.user_id !== req.authUser!.id && req.authUser!.role !== 'ADMINISTRADOR_PRINCIPAL') {
      res.status(403).json({ error: 'Sem permissão para revogar esta sessão.' });
      return;
    }

    db.prepare('UPDATE sessions SET revoked = 1 WHERE id = ?').run(sessionId);
    logActivity(req.authUser!.id, req.authUser!.name, `Revogou sessão #${sessionId}`, 'Segurança');
    res.json({ revoked: true });
  });

  app.get(
    '/api/admin/settings/logs',
    requireAuth,
    requirePrimaryAdmin,
    (_req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      res.json(db.prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 120').all());
    }
  );

  app.get(
    '/api/admin/settings/backups',
    requireAuth,
    requirePrimaryAdmin,
    (_req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      res.json(db.prepare('SELECT * FROM backups ORDER BY id DESC').all());
    }
  );

  app.post(
    '/api/admin/settings/backups',
    requireAuth,
    requirePrimaryAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const notes = sanitizeText(req.body?.notes, 240);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `solomart-backup-${stamp}.db`;
      const targetPath = resolveConfinedPath(BACKUPS_DIR, filename);
      if (!targetPath) {
        res.status(500).json({ error: 'Caminho de backup inválido.' });
        return;
      }

      const db = getDb();
      db.exec(`VACUUM INTO '${targetPath.replace(/'/g, "''")}'`);
      const stats = fs.statSync(targetPath);

      const result = db
        .prepare(`INSERT INTO backups (filename, file_size, created_by, notes) VALUES (?, ?, ?, ?)`)
        .run(filename, stats.size, req.authUser!.name, notes || 'Cópia de segurança manual');

      logActivity(
        req.authUser!.id,
        req.authUser!.name,
        `Criou cópia de segurança: ${filename}`,
        'Definições'
      );

      res.status(201).json(
        db.prepare('SELECT * FROM backups WHERE id = ?').get(Number(result.lastInsertRowid))
      );
    }
  );

  app.get(
    '/api/admin/settings/backups/:id/download',
    requireAuth,
    requirePrimaryAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const backup = db.prepare('SELECT filename FROM backups WHERE id = ?').get(id) as
        | { filename: string }
        | undefined;
      if (!backup) {
        res.status(404).json({ error: 'Backup não encontrado.' });
        return;
      }
      const safePath = resolveConfinedPath(BACKUPS_DIR, backup.filename);
      if (!safePath || !fs.existsSync(safePath)) {
        res.status(404).json({ error: 'Ficheiro de backup não encontrado.' });
        return;
      }
      res.download(safePath, backup.filename);
    }
  );

  app.post(
    '/api/admin/settings/backups/:id/restore',
    requireAuth,
    requirePrimaryAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const db = getDb();
      const backup = db.prepare('SELECT filename FROM backups WHERE id = ?').get(id) as
        | { filename: string }
        | undefined;
      if (!backup) {
        res.status(404).json({ error: 'Backup não encontrado.' });
        return;
      }
      const safePath = resolveConfinedPath(BACKUPS_DIR, backup.filename);
      if (!safePath || !fs.existsSync(safePath)) {
        res.status(404).json({ error: 'Ficheiro de backup em falta no disco.' });
        return;
      }

      // Close DB, restore snapshot cleanly, remove stale WAL/SHM, reopen
      try {
        db.close();
      } catch {
        // ignore
      }
      for (const suffix of ['-wal', '-shm']) {
        if (fs.existsSync(DB_PATH + suffix)) {
          fs.unlinkSync(DB_PATH + suffix);
        }
      }
      fs.copyFileSync(safePath, DB_PATH);
      reopenDb();

      logActivity(
        req.authUser!.id,
        req.authUser!.name,
        `Restaurou base de dados a partir de: ${backup.filename}`,
        'Definições'
      );

      res.json({ message: 'Base de dados restaurada com sucesso a partir da cópia de segurança.' });
    }
  );

  app.use('/api', (err: Error, _req: Request, res: Response, _next: express.NextFunction) => {
    console.error('API Error:', err);
    res.status(500).json({ error: 'Erro interno ao processar o pedido.' });
  });
}
