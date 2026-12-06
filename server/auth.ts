import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AdminModuleKey, UserRole } from '../src/types.ts';
import { getDb } from './db.ts';

export const ALL_ADMIN_MODULES: AdminModuleKey[] = [
  'dashboard',
  'quotes',
  'clients',
  'projects',
  'services',
  'gallery',
  'company',
  'employees',
  'documents',
  'messages',
  'reports',
  'users',
  'settings',
];

export const GESTOR_MODULES: AdminModuleKey[] = [
  'dashboard',
  'quotes',
  'clients',
  'projects',
  'services',
  'gallery',
  'messages',
  'reports',
];

export interface AuthContextUser {
  id: number;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  allowedModules: AdminModuleKey[];
  status: string;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthContextUser;
  sessionId?: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function generateRecoveryCode(): string {
  const raw = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export function resolveAllowedModules(role: UserRole, rawAllowedModules: string): AdminModuleKey[] {
  if (role === 'ADMINISTRADOR_PRINCIPAL') {
    return [...ALL_ADMIN_MODULES];
  }
  if (role === 'GESTOR') {
    return [...GESTOR_MODULES];
  }
  try {
    const parsed = JSON.parse(rawAllowedModules);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (mod): mod is AdminModuleKey =>
        typeof mod === 'string' &&
        (ALL_ADMIN_MODULES as string[]).includes(mod) &&
        mod !== 'users'
    );
  } catch {
    return [];
  }
}

export function logActivity(
  userId: number | null,
  userName: string,
  action: string,
  module: string,
  details = ''
): void {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO activity_logs (user_id, user_name, action, module, details) VALUES (?, ?, ?, ?, ?)`
    ).run(userId, userName, action, module, details);
  } catch {
    // Do not interrupt primary action if audit logging fails
  }
}

export function hasPrimaryAdmin(): boolean {
  const db = getDb();
  const row = db
    .prepare(`SELECT COUNT(*) as total FROM users WHERE role = 'ADMINISTRADOR_PRINCIPAL'`)
    .get() as { total: number };
  return row.total > 0;
}

export function seedEnvBootstrapAdminIfNeeded(): void {
  const envPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim();
  if (!envPassword) return;
  if (hasPrimaryAdmin()) return;

  const db = getDb();
  const passwordHash = hashPassword(envPassword);
  const recoveryHash = hashPassword(generateRecoveryCode());
  db.prepare(
    `INSERT INTO users (name, username, email, password_hash, role, allowed_modules, status, recovery_code_hash)
     VALUES (?, ?, ?, ?, 'ADMINISTRADOR_PRINCIPAL', ?, 'Ativo', ?)`
  ).run(
    'Administrador Principal',
    'admin',
    'admin@solomart.ao',
    passwordHash,
    JSON.stringify(ALL_ADMIN_MODULES),
    recoveryHash
  );
}

export function createSessionForUser(userId: number, deviceInfo: string): { token: string; sessionId: number } {
  const db = getDb();
  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const result = db
    .prepare(
      `INSERT INTO sessions (user_id, token_hash, device_info, expires_at) VALUES (?, ?, ?, ?)`
    )
    .run(userId, tokenHash, deviceInfo.slice(0, 180), expiresAt);
  return { token, sessionId: Number(result.lastInsertRowid) };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sessão não autenticada. Inicie sessão para continuar.' });
    return;
  }

  const token = header.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Token de sessão inválido.' });
    return;
  }

  const db = getDb();
  const tokenHash = hashToken(token);
  const row = db
    .prepare(
      `SELECT s.id as session_id, s.expires_at, s.revoked,
              u.id as user_id, u.name, u.username, u.email, u.role, u.allowed_modules, u.status
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | {
        session_id: number;
        expires_at: string;
        revoked: number;
        user_id: number;
        name: string;
        username: string;
        email: string;
        role: UserRole;
        allowed_modules: string;
        status: string;
      }
    | undefined;

  if (!row || row.revoked === 1) {
    res.status(401).json({ error: 'Sessão expirada ou revogada.' });
    return;
  }

  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare(`UPDATE sessions SET revoked = 1 WHERE id = ?`).run(row.session_id);
    res.status(401).json({ error: 'Sessão expirada. Inicie sessão novamente.' });
    return;
  }

  if (row.status !== 'Ativo') {
    res.status(403).json({ error: 'Conta suspensa ou revogada. Contacte o Administrador Principal.' });
    return;
  }

  db.prepare(`UPDATE sessions SET last_active_at = datetime('now') WHERE id = ?`).run(row.session_id);

  req.sessionId = row.session_id;
  req.authUser = {
    id: row.user_id,
    name: row.name,
    username: row.username,
    email: row.email,
    role: row.role,
    allowedModules: resolveAllowedModules(row.role, row.allowed_modules),
    status: row.status,
  };
  next();
}

export function requireModule(moduleKey: AdminModuleKey) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const user = req.authUser;
    if (!user) {
      res.status(401).json({ error: 'Autenticação obrigatória.' });
      return;
    }
    if (user.role === 'ADMINISTRADOR_PRINCIPAL') {
      next();
      return;
    }
    if (!user.allowedModules.includes(moduleKey)) {
      res.status(403).json({ error: 'Sem permissão para aceder a este módulo.' });
      return;
    }
    next();
  };
}

export function requirePrimaryAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = req.authUser;
  if (!user || user.role !== 'ADMINISTRADOR_PRINCIPAL') {
    res.status(403).json({ error: 'Apenas o Administrador Principal tem acesso a esta operação.' });
    return;
  }
  next();
}
