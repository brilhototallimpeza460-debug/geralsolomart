export type UserRole = 'ADMINISTRADOR_PRINCIPAL' | 'GESTOR' | 'FUNCIONARIO';

export type UserStatus = 'Ativo' | 'Suspenso' | 'Revogado';

export type AdminModuleKey =
  | 'dashboard'
  | 'quotes'
  | 'clients'
  | 'projects'
  | 'services'
  | 'gallery'
  | 'company'
  | 'employees'
  | 'documents'
  | 'messages'
  | 'reports'
  | 'users'
  | 'settings';

export type QuoteStatus =
  | 'Novo'
  | 'Em análise'
  | 'Orçamento enviado'
  | 'Aprovado'
  | 'Em execução'
  | 'Concluído'
  | 'Cancelado';

export type ProjectStatus = 'Planeado' | 'Em andamento' | 'Concluído' | 'Suspenso';

export type EmployeeStatus = 'Ativo' | 'Férias' | 'Licença' | 'Inativo';

export type DocumentCategory =
  | 'Contratos'
  | 'Propostas comerciais'
  | 'Orçamentos'
  | 'Relatórios'
  | 'Documentos empresariais'
  | 'Documentos de projetos';

export interface CompanySettings {
  id: number;
  name: string;
  logo_url: string;
  slogan: string;
  hero_description: string;
  hero_image_url: string;
  institutional_title: string;
  institutional_text: string;
  institutional_image_url: string;
  mission: string;
  vision: string;
  values_text: string;
  phone: string;
  secondary_phone: string;
  whatsapp: string;
  whatsapp_confirmed: number;
  email: string;
  address: string;
  google_maps_url: string;
  google_maps_embed: string;
  facebook_url: string;
  instagram_url: string;
  linkedin_url: string;
  updated_at: string;
}

export interface ServiceItem {
  id: number;
  title: string;
  category: string;
  short_description: string;
  full_description: string;
  image_url: string;
  is_published: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface GalleryCategory {
  id: number;
  name: string;
  slug: string;
  created_at: string;
}

export interface GalleryItem {
  id: number;
  title: string;
  category: string;
  media_type: 'image' | 'video';
  media_url: string;
  caption: string;
  is_published: number;
  created_at: string;
  updated_at: string;
}

export interface ClientItem {
  id: number;
  name: string;
  company: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  logo_url: string;
  show_on_site: number;
  created_at: string;
  updated_at: string;
  quote_count?: number;
}

export interface PublicClientLogo {
  id: number;
  name: string;
  company: string;
  logo_url: string;
}

export interface QuoteItem {
  id: number;
  client_id: number | null;
  full_name: string;
  company_name: string;
  phone: string;
  email: string;
  service_name: string;
  description: string;
  location: string;
  additional_message: string;
  status: QuoteStatus;
  admin_notes: string;
  admin_response: string;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectItem {
  id: number;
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
  created_at: string;
  updated_at: string;
}

export interface EmployeeItem {
  id: number;
  full_name: string;
  role_title: string;
  department: string;
  phone: string;
  email: string;
  status: EmployeeStatus;
  has_photo: boolean;
  created_at: string;
  updated_at: string;
}

export interface DocumentItem {
  id: number;
  title: string;
  category: DocumentCategory;
  file_name: string;
  mime_type: string;
  file_size: number;
  uploaded_by: string;
  created_at: string;
}

export interface MessageItem {
  id: number;
  sender_name: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
  is_read: number;
  is_archived: number;
  reply_text: string;
  replied_at: string | null;
  created_at: string;
}

export interface UserItem {
  id: number;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  allowed_modules: AdminModuleKey[];
  status: UserStatus;
  created_at: string;
  updated_at: string;
}

export interface SessionItem {
  id: number;
  user_id: number;
  user_name?: string;
  user_email?: string;
  device_info: string;
  created_at: string;
  last_active_at: string;
  expires_at: string;
  revoked: number;
  is_current?: boolean;
}

export interface ActivityLogItem {
  id: number;
  user_id: number | null;
  user_name: string;
  action: string;
  module: string;
  details: string;
  created_at: string;
}

export interface BackupItem {
  id: number;
  filename: string;
  file_size: number;
  created_by: string;
  notes: string;
  created_at: string;
}

export interface PublicBootstrapData {
  company: CompanySettings;
  services: ServiceItem[];
  galleryCategories: GalleryCategory[];
  gallery: GalleryItem[];
  projects: ProjectItem[];
  publicClients: PublicClientLogo[];
}

export interface DashboardData {
  metrics: {
    newQuotes: number;
    approvedQuotes: number;
    inProgressProjects: number;
    completedProjects: number;
    totalClients: number;
    totalEmployees: number;
    totalMessages: number;
    unreadMessages: number;
    publishedProjects: number;
    totalQuotes: number;
    publishedServices: number;
    publishedGallery: number;
  };
  quotesByMonth: Array<{ month: string; total: number; approved: number }>;
  quotesByService: Array<{ service_name: string; total: number }>;
  recentActivities: ActivityLogItem[];
  notifications: Array<{
    id: string;
    type: 'quote' | 'message';
    title: string;
    subtitle: string;
    created_at: string;
  }>;
}
