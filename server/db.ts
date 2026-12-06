import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const DB_PATH = path.join(DATA_DIR, 'solomart.db');
export const UPLOADS_PUBLIC_DIR = path.join(DATA_DIR, 'uploads', 'public');
export const UPLOADS_PRIVATE_DIR = path.join(DATA_DIR, 'uploads', 'private');
export const BACKUPS_DIR = path.join(DATA_DIR, 'backups');

export function ensureStorageDirectories(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_PUBLIC_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_PRIVATE_DIR, { recursive: true });
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}

ensureStorageDirectories();

let dbInstance: DatabaseSync = new DatabaseSync(DB_PATH);

export function getDb(): DatabaseSync {
  return dbInstance;
}

export function reopenDb(): void {
  try {
    dbInstance.close();
  } catch {
    // Ignore if already closed
  }
  dbInstance = new DatabaseSync(DB_PATH);
  dbInstance.exec('PRAGMA foreign_keys = ON;');
  dbInstance.exec('PRAGMA journal_mode = WAL;');
}

export function initDatabase(): void {
  const db = getDb();
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS company_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL,
      logo_url TEXT NOT NULL DEFAULT '',
      slogan TEXT NOT NULL,
      hero_description TEXT NOT NULL,
      hero_image_url TEXT NOT NULL,
      institutional_title TEXT NOT NULL,
      institutional_text TEXT NOT NULL,
      institutional_image_url TEXT NOT NULL,
      mission TEXT NOT NULL,
      vision TEXT NOT NULL,
      values_text TEXT NOT NULL,
      phone TEXT NOT NULL,
      secondary_phone TEXT NOT NULL DEFAULT '',
      whatsapp TEXT NOT NULL,
      whatsapp_confirmed INTEGER NOT NULL DEFAULT 0,
      email TEXT NOT NULL,
      address TEXT NOT NULL,
      google_maps_url TEXT NOT NULL DEFAULT '',
      google_maps_embed TEXT NOT NULL DEFAULT '',
      facebook_url TEXT NOT NULL DEFAULT '',
      instagram_url TEXT NOT NULL DEFAULT '',
      linkedin_url TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      short_description TEXT NOT NULL,
      full_description TEXT NOT NULL,
      image_url TEXT NOT NULL DEFAULT '',
      is_published INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gallery_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gallery_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video')) DEFAULT 'image',
      media_url TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      company TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      logo_url TEXT NOT NULL DEFAULT '',
      show_on_site INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
      full_name TEXT NOT NULL,
      company_name TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      service_name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      additional_message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Novo' CHECK (status IN ('Novo', 'Em análise', 'Orçamento enviado', 'Aprovado', 'Em execução', 'Concluído', 'Cancelado')),
      admin_notes TEXT NOT NULL DEFAULT '',
      admin_response TEXT NOT NULL DEFAULT '',
      responded_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Construção Civil',
      client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
      client_name TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      start_date TEXT NOT NULL DEFAULT '',
      end_date TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Planeado' CHECK (status IN ('Planeado', 'Em andamento', 'Concluído', 'Suspenso')),
      image_url TEXT NOT NULL DEFAULT '',
      is_published INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      role_title TEXT NOT NULL,
      department TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Ativo' CHECK (status IN ('Ativo', 'Férias', 'Licença', 'Inativo')),
      photo_path TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('Contratos', 'Propostas comerciais', 'Orçamentos', 'Relatórios', 'Documentos empresariais', 'Documentos de projetos')),
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      storage_path TEXT NOT NULL,
      uploaded_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      is_archived INTEGER NOT NULL DEFAULT 0,
      reply_text TEXT NOT NULL DEFAULT '',
      replied_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('ADMINISTRADOR_PRINCIPAL', 'GESTOR', 'FUNCIONARIO')),
      allowed_modules TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'Ativo' CHECK (status IN ('Ativo', 'Suspenso', 'Revogado')),
      recovery_code_hash TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      device_info TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_active_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL,
      revoked INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      user_name TEXT NOT NULL,
      action TEXT NOT NULL,
      module TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const companyCols = db
    .prepare('PRAGMA table_info(company_settings)')
    .all() as Array<{ name: string }>;
  if (!companyCols.some((c) => c.name === 'secondary_phone')) {
    db.exec("ALTER TABLE company_settings ADD COLUMN secondary_phone TEXT NOT NULL DEFAULT ''");
  }

  const clientCols = db
    .prepare('PRAGMA table_info(clients)')
    .all() as Array<{ name: string }>;
  if (!clientCols.some((c) => c.name === 'logo_url')) {
    db.exec("ALTER TABLE clients ADD COLUMN logo_url TEXT NOT NULL DEFAULT ''");
  }
  if (!clientCols.some((c) => c.name === 'show_on_site')) {
    db.exec('ALTER TABLE clients ADD COLUMN show_on_site INTEGER NOT NULL DEFAULT 0');
  }

  seedInitialPublicCatalog(db);
}

function seedInitialPublicCatalog(db: DatabaseSync): void {
  const companyRow = db.prepare('SELECT id FROM company_settings WHERE id = 1').get();
  if (!companyRow) {
    db.prepare(`
      INSERT INTO company_settings (
        id, name, logo_url, slogan, hero_description, hero_image_url,
        institutional_title, institutional_text, institutional_image_url,
        mission, vision, values_text,
        phone, secondary_phone, whatsapp, whatsapp_confirmed, email, address,
        google_maps_url, google_maps_embed,
        facebook_url, instagram_url, linkedin_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      1,
      'SOLOMART COMERCIAL (SU), LDA',
      '/assets/aistudio/IMG-20261204-WA0002_0b050d1e.jpg',
      'Construímos soluções, transportamos oportunidades e fornecemos qualidade.',
      'Somos uma empresa dedicada a oferecer soluções integradas em construção civil, transporte de cargas, fornecimento de materiais e serviços na área hidráulica. Trabalhamos com responsabilidade, qualidade e compromisso para atender às necessidades dos nossos clientes.',
      '/assets/aistudio/IMG-20261205-WA0000_c4f0ec83.jpg',
      'Capacidade Empresarial — Apresentação Institucional da SOLOMART COMERCIAL (SU), LDA',
      'A SOLOMART COMERCIAL (SU), LDA é uma organização preparada para atender clientes particulares, empresas privadas e instituições públicas, com equipas multidisciplinares, frota própria e cadeia de abastecimento fiável para projetos de pequena, média e grande dimensão.',
      '/src/assets/images/institutional_capacity_1796558295182.jpg',
      'Executar obras, operações logísticas, fornecimentos técnicos e sistemas hidráulicos com rigor construtivo, cumprimento de prazos e segurança operacional.',
      'Ser referência nacional em soluções integradas de engenharia, logística e abastecimento comercial para os sectores privado e público.',
      'Responsabilidade · Qualidade Técnica · Compromisso com o Cliente · Segurança Operacional · Transparência.',
      '+244 956 475 088',
      '+244 956 473 262',
      '+244 956 475 088',
      0,
      'echloenathan@outlook.com',
      'Luanda, Angola',
      'https://maps.google.com/?q=Luanda,Angola',
      'https://www.google.com/maps?q=Luanda,Angola&output=embed',
      '',
      '',
      ''
    );
  } else {
    db.prepare(
      "UPDATE company_settings SET logo_url = ? WHERE id = 1 AND (logo_url IS NULL OR logo_url = '')"
    ).run('/assets/aistudio/IMG-20261204-WA0002_0b050d1e.jpg');
    db.prepare(
      'UPDATE company_settings SET hero_image_url = ? WHERE id = 1 AND hero_image_url = ?'
    ).run(
      '/assets/aistudio/IMG-20261205-WA0000_c4f0ec83.jpg',
      '/src/assets/images/solomart_team_hero_1796558292749.jpg'
    );
    db.prepare(
      'UPDATE gallery_items SET media_url = ? WHERE media_url = ?'
    ).run(
      '/assets/aistudio/IMG-20261205-WA0000_c4f0ec83.jpg',
      '/src/assets/images/solomart_team_hero_1796558292749.jpg'
    );
    db.prepare(
      'UPDATE company_settings SET email = ? WHERE id = 1 AND email = ?'
    ).run('echloenathan@outlook.com', 'comercial@solomart.ao');
    db.prepare(
      "UPDATE company_settings SET secondary_phone = ? WHERE id = 1 AND (secondary_phone IS NULL OR secondary_phone = '')"
    ).run('+244 956 473 262');
    db.prepare(
      'UPDATE company_settings SET address = ? WHERE id = 1 AND address = ?'
    ).run('Luanda, Angola', 'Luanda, Angola (Atualizar endereço oficial em Gestão da Empresa)');
  }

  const servicesCount = db.prepare('SELECT COUNT(*) as total FROM services').get() as { total: number };
  if (servicesCount.total === 0) {
    const insertService = db.prepare(`
      INSERT INTO services (title, category, short_description, full_description, image_url, is_published, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertService.run(
      'CONSTRUÇÃO CIVIL',
      'Construção Civil',
      'Obras, remodelações, execução de projetos e soluções para projetos residenciais, comerciais e industriais.',
      'Execução integral de empreitadas de construção civil, estruturas em betão armado, acabamentos, remodelações corporativas e infraestruturas comerciais e industriais com controlo de qualidade em todas as etapas.',
      '/src/assets/images/service_construcao_civil_1796558293538.jpg',
      1,
      1
    );
    insertService.run(
      'TRANSPORTE DE CARGAS',
      'Transporte',
      'Movimentação logística de mercadorias, equipamentos e cargas industriais, com segurança operacional, pontualidade nas rotas e controlo contínuo.',
      'Operações de transporte rodoviário de mercadorias gerais, maquinaria pesada, contentores e cargas técnicas com planeamento de rotas, rastreio operacional e cumprimento rigoroso dos prazos de entrega.',
      '/src/assets/images/service_transporte_cargas_1796558294044.jpg',
      1,
      2
    );
    insertService.run(
      'FORNECIMENTO DE MATERIAIS',
      'Fornecimento',
      'Abastecimento de materiais de construção, equipamentos técnicos e produtos industriais selecionados para assegurar continuidade, qualidade e economia nas operações.',
      'Fornecimento regular e sob encomenda de aço estrutural, cimento, agregados, ferramentas industriais, equipamentos de proteção e consumíveis técnicos com entrega direta em obra ou armazém.',
      '/src/assets/images/service_fornecimento_materiais_1796558294467.jpg',
      1,
      3
    );
    insertService.run(
      'SERVIÇOS HIDRÁULICOS',
      'Serviços Hidráulicos',
      'Fornecimento especializado de equipamentos, tubagens e execução de sistemas hidráulicos e afins, oferecendo soluções técnicas duradouras para redes prediais e industriais.',
      'Dimensionamento, fornecimento e montagem de redes de abastecimento de água, estações de bombagem, tubagens industriais de alta pressão, válvulas, coletores e manutenção preventiva de sistemas hidráulicos.',
      '/src/assets/images/service_hidraulicos_1796558294889.jpg',
      1,
      4
    );
  }

  const catCount = db.prepare('SELECT COUNT(*) as total FROM gallery_categories').get() as { total: number };
  if (catCount.total === 0) {
    const insertCat = db.prepare('INSERT INTO gallery_categories (name, slug) VALUES (?, ?)');
    insertCat.run('Construção Civil', 'construcao-civil');
    insertCat.run('Transporte', 'transporte');
    insertCat.run('Fornecimento', 'fornecimento');
    insertCat.run('Serviços Hidráulicos', 'servicos-hidraulicos');
    insertCat.run('Equipa e atividades empresariais', 'equipa-e-atividades-empresariais');
  }

  const galleryCount = db.prepare('SELECT COUNT(*) as total FROM gallery_items').get() as { total: number };
  if (galleryCount.total === 0) {
    const insertGallery = db.prepare(`
      INSERT INTO gallery_items (title, category, media_type, media_url, caption, is_published)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insertGallery.run(
      'Equipa Oficial SOLOMART COMERCIAL (SU), LDA',
      'Equipa e atividades empresariais',
      'image',
      '/assets/aistudio/IMG-20261205-WA0000_c4f0ec83.jpg',
      'Equipa operacional da SOLOMART COMERCIAL (SU), LDA preparada para execução integrada em construção, transporte, logística e fornecimento.',
      1
    );
    insertGallery.run(
      'Estrutura Comercial e Revisão de Projeto em Obra',
      'Construção Civil',
      'image',
      '/src/assets/images/service_construcao_civil_1796558293538.jpg',
      'Acompanhamento de engenharia estrutural e execução de edifício comercial em betão armado.',
      1
    );
    insertGallery.run(
      'Transporte Pesado de Equipamento Industrial',
      'Transporte',
      'image',
      '/src/assets/images/service_transporte_cargas_1796558294044.jpg',
      'Movimentação logística de maquinaria pesada e cargas industriais com segurança e pontualidade.',
      1
    );
    insertGallery.run(
      'Armazém e Abastecimento de Materiais Técnicos',
      'Fornecimento',
      'image',
      '/src/assets/images/service_fornecimento_materiais_1796558294467.jpg',
      'Stock organizado de perfis metálicos, cimento, conexões e equipamentos industriais prontos para expedição.',
      1
    );
    insertGallery.run(
      'Montagem de Central de Bombagem e Rede Hidráulica',
      'Serviços Hidráulicos',
      'image',
      '/src/assets/images/service_hidraulicos_1796558294889.jpg',
      'Instalação de coletores DN150, válvulas industriais e manómetros para rede predial e industrial.',
      1
    );
    insertGallery.run(
      'Planeamento Técnico e Coordenação Institucional',
      'Equipa e atividades empresariais',
      'image',
      '/src/assets/images/institutional_capacity_1796558295182.jpg',
      'Reunião de coordenação técnica e controlo de prazos para clientes empresariais e institucionais.',
      1
    );
  }

  const clientsCount = db.prepare('SELECT COUNT(*) as total FROM clients').get() as { total: number };
  if (clientsCount.total === 0) {
    const insertClient = db.prepare(`
      INSERT INTO clients (name, company, phone, email, address, notes, logo_url, show_on_site)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertClient.run(
      'Atlas Copco',
      'Atlas Copco',
      '',
      '',
      'Luanda, Angola',
      'Cliente corporativo — Equipamentos e soluções industriais.',
      '/assets/aistudio/IMG-20261205-WA0064_dd4ab510.jpg',
      1
    );
    insertClient.run(
      'Nova Sotecma',
      'Nova Sotecma',
      '',
      '',
      'Luanda, Angola',
      'Cliente corporativo — A Marca da Indústria Angolana.',
      '/assets/aistudio/IMG-20261205-WA0065_f42e879c.jpg',
      1
    );
    insertClient.run(
      'Clínica Girassol',
      'Clínica Girassol',
      '',
      '',
      'Luanda, Angola',
      'Cliente institucional — Saúde, Conforto e Compromisso.',
      '/assets/aistudio/IMG-20261205-WA0063_3efe6403.jpg',
      1
    );
    insertClient.run(
      'FERRUM',
      'FERRUM',
      '',
      '',
      'Luanda, Angola',
      'Cliente corporativo — Estruturas metálicas e indústria.',
      '/assets/aistudio/IMG-20261205-WA0062_f7cf2a43.jpg',
      1
    );
  }
}
