import { useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Briefcase,
  Building2,
  ClipboardList,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { AdminModuleKey, CompanySettings } from '../../types.ts';
import { BrandMark } from '../BrandMark.tsx';
import { GalleryView, ServicesView, CompanyView } from './AdminContentViews.tsx';
import { AdminDashboardView } from './AdminDashboardView.tsx';
import {
  DocumentsView,
  EmployeesView,
  MessagesView,
  ReportsView,
  SettingsView,
  UsersView,
} from './AdminEnterpriseViews.tsx';
import type { LoggedInUser } from './AdminLogin.tsx';
import { ClientsView, ProjectsView, QuotesView } from './AdminOperationsViews.tsx';

interface AdminLayoutProps {
  token: string;
  user: LoggedInUser;
  company: CompanySettings;
  initialRecoveryCode?: string;
  onCompanyUpdated: (c: CompanySettings) => void;
  onLogout: () => void;
  onBackPublic: () => void;
}

const MENU_ITEMS: Array<{
  key: AdminModuleKey;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { key: 'dashboard', label: 'Dashboard Principal', icon: LayoutDashboard },
  { key: 'quotes', label: 'Orçamentos', icon: ClipboardList },
  { key: 'clients', label: 'Clientes', icon: Users },
  { key: 'projects', label: 'Projetos e Obras', icon: FolderKanban },
  { key: 'services', label: 'Serviços', icon: Wrench },
  { key: 'gallery', label: 'Galeria', icon: ImageIcon },
  { key: 'company', label: 'Gestão da Empresa', icon: Building2 },
  { key: 'employees', label: 'Funcionários', icon: Briefcase },
  { key: 'documents', label: 'Documentos', icon: FileText },
  { key: 'messages', label: 'Mensagens', icon: Mail },
  { key: 'reports', label: 'Relatórios', icon: BarChart3 },
  { key: 'users', label: 'Utilizadores e Permissões', icon: ShieldCheck },
  { key: 'settings', label: 'Definições', icon: Settings },
];

export function AdminLayout({
  token,
  user,
  company,
  initialRecoveryCode,
  onCompanyUpdated,
  onLogout,
  onBackPublic,
}: AdminLayoutProps) {
  const isPrimaryAdmin = user.role === 'ADMINISTRADOR_PRINCIPAL';

  const visibleMenu = MENU_ITEMS.filter((item) => {
    if (isPrimaryAdmin) return true;
    if (item.key === 'settings') return true; // All users can change own password & view own sessions
    return user.allowedModules.includes(item.key);
  });

  const defaultModule: AdminModuleKey = visibleMenu[0]?.key || 'settings';
  const [activeModule, setActiveModule] = useState<AdminModuleKey>(defaultModule);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const activeLabel =
    MENU_ITEMS.find((m) => m.key === activeModule)?.label || 'Área Administrativa';

  const roleLabel =
    user.role === 'ADMINISTRADOR_PRINCIPAL'
      ? 'Administrador Principal'
      : user.role === 'GESTOR'
      ? 'Gestor'
      : 'Funcionário';

  const selectModule = (key: AdminModuleKey) => {
    setActiveModule(key);
    setMobileDrawerOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0B1F3A] text-white">
      <div className="p-5 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <BrandMark logoUrl={company.logo_url} size="sm" darkBg />
          <div className="min-w-0">
            <p className="font-display text-xs font-bold text-white truncate">{company.name}</p>
            <p className="text-[11px] text-orange-400 font-medium truncate">Painel de Gestão</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(false)}
          className="lg:hidden p-1.5 text-slate-300 hover:text-white"
          aria-label="Fechar menu lateral"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {visibleMenu.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => selectModule(item.key)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left ${
                active
                  ? 'bg-[#EA580C] text-white font-semibold'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium text-red-300 hover:bg-red-500/15 hover:text-red-200 transition-colors text-left mt-2"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Sair</span>
        </button>
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3">
        <button
          type="button"
          onClick={onBackPublic}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Voltar ao Website Público
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full">{renderSidebarContent()}</div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setMobileDrawerOpen(false)}
          />
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-[#0B1F3A]"
              aria-label="Abrir menu lateral"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500 truncate">
                Administração / <span className="text-[#0B1F3A] font-semibold">{activeLabel}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-[#0B1F3A]">{user.name}</p>
              <p className="text-[11px] text-[#EA580C] font-medium">{roleLabel}</p>
            </div>
            <button
              type="button"
              onClick={onBackPublic}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#0B1F3A] rounded-lg whitespace-nowrap"
            >
              Website Público
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeModule === 'dashboard' && (
            <AdminDashboardView token={token} onNavigateModule={selectModule} />
          )}
          {activeModule === 'quotes' && (
            <QuotesView token={token} companyName={company.name} />
          )}
          {activeModule === 'clients' && <ClientsView token={token} />}
          {activeModule === 'projects' && <ProjectsView token={token} />}
          {activeModule === 'services' && <ServicesView token={token} />}
          {activeModule === 'gallery' && <GalleryView token={token} />}
          {activeModule === 'company' && (
            <CompanyView token={token} onCompanyUpdated={onCompanyUpdated} />
          )}
          {activeModule === 'employees' && <EmployeesView token={token} />}
          {activeModule === 'documents' && <DocumentsView token={token} />}
          {activeModule === 'messages' && <MessagesView token={token} />}
          {activeModule === 'reports' && (
            <ReportsView token={token} companyName={company.name} />
          )}
          {activeModule === 'users' && (
            <UsersView token={token} currentUserId={user.id} />
          )}
          {activeModule === 'settings' && (
            <SettingsView
              token={token}
              user={user}
              initialRecoveryCode={initialRecoveryCode}
            />
          )}
        </main>
      </div>
    </div>
  );
}
