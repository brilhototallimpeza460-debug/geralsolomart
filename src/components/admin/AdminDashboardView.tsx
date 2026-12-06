import { useEffect, useState } from 'react';
import {
  Bell,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Clock,
  FolderKanban,
  Globe,
  Mail,
  RefreshCw,
  Users,
} from 'lucide-react';
import type { AdminModuleKey, DashboardData } from '../../types.ts';
import { apiRequest, formatDateTimePt } from '../../utils/api.ts';

interface AdminDashboardViewProps {
  token: string;
  onNavigateModule: (mod: AdminModuleKey) => void;
}

export function AdminDashboardView({ token, onNavigateModule }: AdminDashboardViewProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      const res = await apiRequest<DashboardData>('/api/admin/dashboard', {}, token);
      setData(res);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar indicadores.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [token]);

  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-24 rounded-xl bg-white border border-slate-200 animate-pulse" />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 text-sm text-red-700">
        {error || 'Erro ao carregar dashboard.'}
      </div>
    );
  }

  const { metrics, quotesByMonth, quotesByService, recentActivities, notifications } = data;
  const maxMonthVal = Math.max(1, ...quotesByMonth.map((m) => m.total));
  const maxServiceVal = Math.max(1, ...quotesByService.map((s) => s.total));

  const kpis = [
    {
      label: 'Pedidos Novos',
      value: metrics.newQuotes,
      icon: ClipboardList,
      accent: 'text-[#EA580C]',
      mod: 'quotes' as AdminModuleKey,
    },
    {
      label: 'Orçamentos Aprovados',
      value: metrics.approvedQuotes,
      icon: CheckCircle2,
      accent: 'text-emerald-700',
      mod: 'quotes' as AdminModuleKey,
    },
    {
      label: 'Projetos em Andamento',
      value: metrics.inProgressProjects,
      icon: Clock,
      accent: 'text-[#0B1F3A]',
      mod: 'projects' as AdminModuleKey,
    },
    {
      label: 'Projetos Concluídos',
      value: metrics.completedProjects,
      icon: FolderKanban,
      accent: 'text-emerald-700',
      mod: 'projects' as AdminModuleKey,
    },
    {
      label: 'Total de Clientes',
      value: metrics.totalClients,
      icon: Users,
      accent: 'text-[#0B1F3A]',
      mod: 'clients' as AdminModuleKey,
    },
    {
      label: 'Total de Funcionários',
      value: metrics.totalEmployees,
      icon: Briefcase,
      accent: 'text-[#0B1F3A]',
      mod: 'employees' as AdminModuleKey,
    },
    {
      label: 'Mensagens Recebidas',
      value: metrics.totalMessages,
      sub: `${metrics.unreadMessages} por ler`,
      icon: Mail,
      accent: 'text-[#EA580C]',
      mod: 'messages' as AdminModuleKey,
    },
    {
      label: 'Projetos Publicados',
      value: metrics.publishedProjects,
      sub: `${metrics.publishedServices} serviços · ${metrics.publishedGallery} galeria`,
      icon: Globe,
      accent: 'text-[#0B1F3A]',
      mod: 'projects' as AdminModuleKey,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Dashboard Principal</h2>
          <p className="text-xs text-slate-500">
            Indicadores operacionais atualizados diretamente a partir da base de dados.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Atualizar
        </button>
      </div>

      {/* 8 Real KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => onNavigateModule(kpi.mod)}
              className="text-left bg-white border border-slate-200 hover:border-[#0B1F3A]/40 rounded-xl p-5 transition-colors"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                <Icon className={`w-4 h-4 ${kpi.accent}`} />
              </div>
              <p className="font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums">
                {kpi.value}
              </p>
              {kpi.sub && <p className="text-[11px] text-slate-500 mt-1">{kpi.sub}</p>}
            </button>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-1">
            Pedidos de Orçamento por Mês
          </h3>
          <p className="text-xs text-slate-500 mb-6">
            Registo real mensal de pedidos recebidos e aprovados.
          </p>

          {quotesByMonth.length === 0 ? (
            <div className="h-44 flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-xs text-slate-500">
              Ainda não existem pedidos de orçamento registados.
            </div>
          ) : (
            <div className="flex items-end gap-4 h-48 pt-4 border-b border-slate-200">
              {quotesByMonth.map((m) => (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full max-w-[44px] flex items-end gap-1 h-36">
                    <div
                      title={`Total: ${m.total}`}
                      style={{ height: `${Math.max(8, (m.total / maxMonthVal) * 100)}%` }}
                      className="flex-1 bg-[#0B1F3A] rounded-t"
                    />
                    <div
                      title={`Aprovados: ${m.approved}`}
                      style={{ height: `${m.approved > 0 ? Math.max(8, (m.approved / maxMonthVal) * 100) : 0}%` }}
                      className="flex-1 bg-[#EA580C] rounded-t"
                    />
                  </div>
                  <div className="text-center pb-2">
                    <p className="font-mono text-[11px] font-semibold text-[#0B1F3A] tabular-nums">
                      {m.total}
                    </p>
                    <p className="font-mono text-[10px] text-slate-500">{m.month}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-1">
            Serviços Mais Solicitados
          </h3>
          <p className="text-xs text-slate-500 mb-5">Distribuição dos orçamentos por área.</p>

          {quotesByService.length === 0 ? (
            <div className="h-44 flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-xs text-slate-500">
              Os gráficos serão preenchidos automaticamente quando chegarem pedidos.
            </div>
          ) : (
            <div className="space-y-4">
              {quotesByService.map((srv) => (
                <div key={srv.service_name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 truncate pr-2">
                      {srv.service_name}
                    </span>
                    <span className="font-mono font-bold text-[#0B1F3A] tabular-nums">
                      {srv.total}
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${Math.max(6, (srv.total / maxServiceVal) * 100)}%` }}
                      className="h-full bg-[#EA580C] rounded-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Notifications & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="w-4 h-4 text-[#EA580C]" />
            <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Notificações Pendentes</h3>
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Sem novos pedidos ou mensagens pendentes.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {notifications.map((n) => (
                <li key={n.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0B1F3A] truncate">{n.title}</p>
                    <p className="text-xs text-slate-500 truncate">{n.subtitle}</p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0">
                    {formatDateTimePt(n.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-4">
            Atividades Recentes do Sistema
          </h3>
          {recentActivities.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Nenhuma atividade registada até ao momento.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                    <th className="py-2 pr-3">Ação</th>
                    <th className="py-2 pr-3">Módulo</th>
                    <th className="py-2 pr-3">Origem</th>
                    <th className="py-2 text-right">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {recentActivities.map((act) => (
                    <tr key={act.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 font-medium text-slate-800">{act.action}</td>
                      <td className="py-2.5 pr-3 text-slate-500">{act.module}</td>
                      <td className="py-2.5 pr-3 text-slate-600">{act.user_name}</td>
                      <td className="py-2.5 text-right font-mono text-[11px] text-slate-400 whitespace-nowrap">
                        {formatDateTimePt(act.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
