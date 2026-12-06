import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  History,
  Plus,
  Search,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  ClientItem,
  ProjectItem,
  ProjectStatus,
  QuoteItem,
  QuoteStatus,
  ServiceItem,
} from '../../types.ts';
import { apiRequest, formatDatePt, formatDateTimePt } from '../../utils/api.ts';
import { exportQuotesToExcel, exportQuotesToPdf } from '../../utils/export.ts';
import { SafeImage } from '../BrandMark.tsx';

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

function statusTone(status: string): string {
  switch (status) {
    case 'Aprovado':
    case 'Concluído':
    case 'Ativo':
      return 'text-emerald-800 bg-emerald-50 border-emerald-200';
    case 'Novo':
    case 'Em execução':
    case 'Em andamento':
      return 'text-orange-800 bg-orange-50 border-orange-200';
    case 'Em análise':
    case 'Orçamento enviado':
    case 'Planeado':
      return 'text-[#0B1F3A] bg-slate-100 border-slate-300';
    case 'Cancelado':
    case 'Suspenso':
      return 'text-red-800 bg-red-50 border-red-200';
    default:
      return 'text-slate-700 bg-slate-50 border-slate-200';
  }
}

/* ============================================================================
   12. GESTÃO DE ORÇAMENTOS
   ============================================================================ */
export function QuotesView({ token, companyName }: { token: string; companyName: string }) {
  const [quotes, setQuotes] = useState<QuoteItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState<QuoteItem | null>(null);
  const [editStatus, setEditStatus] = useState<QuoteStatus>('Novo');
  const [editNotes, setEditNotes] = useState('');
  const [editResponse, setEditResponse] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (serviceFilter) params.set('service', serviceFilter);
      if (statusFilter) params.set('status', statusFilter);

      const [qRows, sRows] = await Promise.all([
        apiRequest<QuoteItem[]>(`/api/admin/quotes?${params.toString()}`, {}, token),
        apiRequest<ServiceItem[]>('/api/public/bootstrap').then(
          (b: unknown) => ((b as { services?: ServiceItem[] }).services || [])
        ),
      ]);
      setQuotes(qRows);
      setServices(sRows);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [token, serviceFilter, statusFilter]);

  const openDetails = (q: QuoteItem) => {
    setSelected(q);
    setEditStatus(q.status);
    setEditNotes(q.admin_notes || '');
    setEditResponse(q.admin_response || '');
    setFeedback('');
  };

  const handleSaveQuote = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const updated = await apiRequest<QuoteItem>(
      `/api/admin/quotes/${selected.id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          status: editStatus,
          admin_notes: editNotes,
          admin_response: editResponse,
        }),
      },
      token
    );
    setSelected(updated);
    setQuotes((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
    setFeedback('Orçamento atualizado na base de dados.');
  };

  const handleConvertClient = async (q: QuoteItem) => {
    await apiRequest(`/api/admin/quotes/${q.id}/convert-client`, { method: 'POST' }, token);
    setFeedback('Cliente registado e associado a este orçamento.');
    await loadData();
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/api/admin/quotes/${id}`, { method: 'DELETE' }, token);
    setQuotes((prev) => prev.filter((q) => q.id !== id));
    if (selected?.id === id) setSelected(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Gestão de Orçamentos</h2>
          <p className="text-xs text-slate-500">
            Consulte, analise, responda e exporte todos os pedidos enviados pelo website.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportQuotesToExcel(quotes, companyName)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            Exportar Excel
          </button>
          <button
            type="button"
            onClick={() => exportQuotesToPdf(quotes, companyName)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132F54] rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar PDF
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-2 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void loadData()}
              placeholder="Pesquisar por cliente, empresa ou telefone..."
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-3.5 py-2 bg-[#0B1F3A] text-white text-xs font-semibold rounded-lg"
          >
            Filtrar
          </button>
        </div>

        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
        >
          <option value="">Todos os serviços</option>
          {services.map((s) => (
            <option key={s.id} value={s.title}>
              {s.title}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
        >
          <option value="">Todos os estados</option>
          {QUOTE_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">A carregar pedidos...</div>
        ) : quotes.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Nenhum pedido de orçamento encontrado com os filtros atuais.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Ref</th>
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-4">Telefone</th>
                  <th className="py-3 px-4">Serviço</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4">Data</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {quotes.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-semibold text-[#0B1F3A]">#{q.id}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{q.full_name}</p>
                      {q.company_name && <p className="text-[11px] text-slate-500">{q.company_name}</p>}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">{q.phone}</td>
                    <td className="py-3 px-4 text-slate-700">{q.service_name}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 border rounded text-[11px] font-semibold ${statusTone(
                          q.status
                        )}`}
                      >
                        {q.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {formatDatePt(q.created_at)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => openDetails(q)}
                        className="px-2.5 py-1.5 text-xs font-semibold text-[#0B1F3A] border border-slate-200 hover:bg-slate-100 rounded"
                      >
                        Gerir
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(q.id)}
                        aria-label={`Eliminar pedido #${q.id}`}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quote Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="font-mono text-xs text-[#EA580C] font-semibold">
                  Pedido de Orçamento #{selected.id}
                </p>
                <h3 className="font-display text-lg font-bold text-[#0B1F3A]">
                  {selected.full_name}
                </h3>
                <p className="text-xs text-slate-500">
                  {selected.company_name || 'Cliente Particular'} · {formatDateTimePt(selected.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-lg border border-slate-200">
              <div>
                <span className="text-slate-500">Telefone:</span>{' '}
                <strong className="font-mono text-slate-900">{selected.phone}</strong>
              </div>
              <div>
                <span className="text-slate-500">E-mail:</span>{' '}
                <strong className="text-slate-900">{selected.email || '—'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Serviço:</span>{' '}
                <strong className="text-slate-900">{selected.service_name}</strong>
              </div>
              <div>
                <span className="text-slate-500">Localização:</span>{' '}
                <strong className="text-slate-900">{selected.location || '—'}</strong>
              </div>
              <div className="sm:col-span-2 pt-2 border-t border-slate-200">
                <p className="text-slate-500 mb-1">Descrição do pedido:</p>
                <p className="text-slate-800">{selected.description || 'Sem descrição adicional.'}</p>
              </div>
              {selected.additional_message && (
                <div className="sm:col-span-2">
                  <p className="text-slate-500 mb-1">Mensagem adicional:</p>
                  <p className="text-slate-800">{selected.additional_message}</p>
                </div>
              )}
            </div>

            <form onSubmit={handleSaveQuote} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Atualizar Estado
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as QuoteStatus)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {QUOTE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observações internas
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="Notas técnicas ou comerciais internas..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Resposta / Proposta ao cliente
                </label>
                <textarea
                  rows={3}
                  value={editResponse}
                  onChange={(e) => setEditResponse(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="Registe a resposta comercial enviada ao cliente..."
                />
              </div>

              {feedback && (
                <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 p-2.5 rounded-lg">
                  {feedback}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => void handleConvertClient(selected)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] border border-slate-300 hover:bg-slate-50 rounded-lg"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {selected.client_id ? 'Cliente Associado' : 'Converter em Cliente'}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Fechar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
                  >
                    Guardar Alterações
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   13. GESTÃO DE CLIENTES
   ============================================================================ */
export function ClientsView({ token }: { token: string }) {
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [search, setSearch] = useState('');
  const [hasQuotes, setHasQuotes] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ClientItem | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [clientError, setClientError] = useState('');
  const [form, setForm] = useState({
    name: '',
    company: '',
    phone: '',
    email: '',
    address: '',
    notes: '',
    logo_url: '',
    show_on_site: false,
  });
  const [historyModal, setHistoryModal] = useState<{
    client: ClientItem;
    quotes: QuoteItem[];
    projects: ProjectItem[];
  } | null>(null);

  const loadClients = async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (hasQuotes) params.set('hasQuotes', hasQuotes);
    const rows = await apiRequest<ClientItem[]>(`/api/admin/clients?${params.toString()}`, {}, token);
    setClients(rows);
  };

  useEffect(() => {
    void loadClients();
  }, [token, hasQuotes]);

  const openCreate = () => {
    setEditing(null);
    setClientError('');
    setForm({
      name: '',
      company: '',
      phone: '',
      email: '',
      address: '',
      notes: '',
      logo_url: '',
      show_on_site: false,
    });
    setFormOpen(true);
  };

  const openEdit = (c: ClientItem) => {
    setEditing(c);
    setClientError('');
    setForm({
      name: c.name,
      company: c.company,
      phone: c.phone,
      email: c.email,
      address: c.address,
      notes: c.notes,
      logo_url: c.logo_url || '',
      show_on_site: Boolean(c.show_on_site),
    });
    setFormOpen(true);
  };

  const handleUploadLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setClientError('');
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest<{ url: string }>(
        '/api/admin/upload/public',
        { method: 'POST', body: fd },
        token
      );
      setForm((prev) => ({ ...prev, logo_url: res.url }));
    } catch (err) {
      setClientError(err instanceof Error ? err.message : 'Erro ao carregar logótipo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setClientError('');
    try {
      if (editing) {
        await apiRequest(
          `/api/admin/clients/${editing.id}`,
          { method: 'PATCH', body: JSON.stringify(form) },
          token
        );
      } else {
        await apiRequest('/api/admin/clients', { method: 'POST', body: JSON.stringify(form) }, token);
      }
      setFormOpen(false);
      await loadClients();
    } catch (err) {
      setClientError(err instanceof Error ? err.message : 'Erro ao guardar cliente.');
    }
  };

  const openHistory = async (id: number) => {
    const res = await apiRequest<{
      client: ClientItem;
      quotes: QuoteItem[];
      projects: ProjectItem[];
    }>(`/api/admin/clients/${id}`, {}, token);
    setHistoryModal(res);
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/api/admin/clients/${id}`, { method: 'DELETE' }, token);
    setClients((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Gestão de Clientes</h2>
          <p className="text-xs text-slate-500">
            Registe clientes e consulte todo o histórico de pedidos e obras associadas.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Registar Cliente
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void loadClients()}
            placeholder="Pesquisar nome, empresa, telefone ou e-mail..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs"
          />
        </div>
        <button
          type="button"
          onClick={() => void loadClients()}
          className="px-3.5 py-2 bg-[#0B1F3A] text-white text-xs font-semibold rounded-lg"
        >
          Pesquisar
        </button>
        <select
          value={hasQuotes}
          onChange={(e) => setHasQuotes(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
        >
          <option value="">Todos os clientes</option>
          <option value="with">Com histórico de pedidos</option>
          <option value="without">Sem pedidos</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {clients.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Nenhum cliente registado até ao momento. Clique em "Registar Cliente" para começar.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-4">Empresa</th>
                  <th className="py-3 px-4">Contactos</th>
                  <th className="py-3 px-4">Pedidos</th>
                  <th className="py-3 px-4">Registo</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {clients.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {c.logo_url && (
                          <img
                            src={c.logo_url}
                            alt={c.name}
                            className="w-10 h-10 object-contain rounded border border-slate-200 bg-white p-0.5 shrink-0"
                          />
                        )}
                        <div>
                          <p className="font-semibold text-[#0B1F3A]">{c.name}</p>
                          {Boolean(c.show_on_site) && (
                            <span className="text-[10px] font-semibold text-emerald-700">
                              Publicado no site
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{c.company || 'Particular'}</td>
                    <td className="py-3 px-4">
                      <p className="font-mono text-slate-800">{c.phone || '—'}</p>
                      {c.email && <p className="text-[11px] text-slate-500">{c.email}</p>}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-[#0B1F3A]">
                      {c.quote_count ?? 0}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                      {formatDatePt(c.created_at)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => void openHistory(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0B1F3A] border border-slate-200 hover:bg-slate-100 rounded"
                      >
                        <History className="w-3.5 h-3.5" />
                        Histórico
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                        aria-label="Editar cliente"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(c.id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                        aria-label="Eliminar cliente"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create/Edit Client Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                {editing ? 'Editar Cliente' : 'Registar Novo Cliente'}
              </h3>
              <button type="button" onClick={() => setFormOpen(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nome *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Empresa</label>
                <input
                  type="text"
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Telefone {form.show_on_site ? '(opcional)' : '*'}
                </label>
                <input
                  type="tel"
                  required={!form.show_on_site}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Endereço</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Logótipo da empresa (para exibir como cliente no site)
              </label>
              {form.logo_url && (
                <div className="mb-2 h-20 w-36 rounded-lg border border-slate-200 bg-white p-2 flex items-center justify-center">
                  <img
                    src={form.logo_url}
                    alt={form.name || 'Logótipo'}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 rounded-lg cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#EA580C]" />
                  {uploadingLogo ? 'A carregar...' : 'Carregar logótipo'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleUploadLogo(e)}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={form.logo_url}
                  onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
                  placeholder="Ou URL do logótipo"
                  className="flex-1 min-w-[160px] px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 mt-2">
                <input
                  type="checkbox"
                  checked={form.show_on_site}
                  onChange={(e) => setForm({ ...form, show_on_site: e.target.checked })}
                  className="rounded"
                />
                Apresentar logótipo na secção de clientes do website público
              </label>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Observações</label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            {clientError && (
              <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-lg">
                {clientError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 rounded-lg hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={uploadingLogo}
                className="px-5 py-2 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
              >
                Guardar Cliente
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Client History Modal */}
      {historyModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0B1F3A]">
                  {historyModal.client.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {historyModal.client.company || 'Particular'} · {historyModal.client.phone} ·{' '}
                  {historyModal.client.address || 'Sem endereço'}
                </p>
              </div>
              <button type="button" onClick={() => setHistoryModal(null)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            {historyModal.client.notes && (
              <p className="text-xs bg-slate-50 border border-slate-200 p-3 rounded-lg text-slate-700">
                <strong>Observações:</strong> {historyModal.client.notes}
              </p>
            )}

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#0B1F3A]">
                Histórico de Pedidos de Orçamento ({historyModal.quotes.length})
              </h4>
              {historyModal.quotes.length === 0 ? (
                <p className="text-xs text-slate-500">Sem pedidos registados.</p>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {historyModal.quotes.map((q) => (
                    <li key={q.id} className="p-3 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-[#0B1F3A]">
                          #{q.id} · {q.service_name}
                        </p>
                        <p className="text-slate-500">{q.description || q.location || '—'}</p>
                      </div>
                      <span className={`px-2 py-0.5 border rounded text-[11px] font-semibold ${statusTone(q.status)}`}>
                        {q.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#0B1F3A]">
                Projetos e Obras Associadas ({historyModal.projects.length})
              </h4>
              {historyModal.projects.length === 0 ? (
                <p className="text-xs text-slate-500">Nenhum projeto associado.</p>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {historyModal.projects.map((p) => (
                    <li key={p.id} className="p-3 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-[#0B1F3A]">{p.title}</p>
                        <p className="text-slate-500">{p.location || p.category}</p>
                      </div>
                      <span className={`px-2 py-0.5 border rounded text-[11px] font-semibold ${statusTone(p.status)}`}>
                        {p.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   14. GESTÃO DE PROJETOS E OBRAS
   ============================================================================ */
export function ProjectsView({ token }: { token: string }) {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Construção Civil',
    client_id: '',
    client_name: '',
    location: '',
    description: '',
    start_date: '',
    end_date: '',
    status: 'Planeado' as ProjectStatus,
    image_url: '',
    is_published: true,
  });

  const loadData = async () => {
    const [pRows, cRows] = await Promise.all([
      apiRequest<ProjectItem[]>('/api/admin/projects', {}, token),
      apiRequest<ClientItem[]>('/api/admin/clients', {}, token).catch(() => []),
    ]);
    setProjects(pRows);
    setClients(cRows);
  };

  useEffect(() => {
    void loadData();
  }, [token]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      category: 'Construção Civil',
      client_id: '',
      client_name: '',
      location: '',
      description: '',
      start_date: '',
      end_date: '',
      status: 'Planeado',
      image_url: '',
      is_published: true,
    });
    setFormOpen(true);
  };

  const openEdit = (p: ProjectItem) => {
    setEditing(p);
    setForm({
      title: p.title,
      category: p.category,
      client_id: p.client_id ? String(p.client_id) : '',
      client_name: p.client_name,
      location: p.location,
      description: p.description,
      start_date: p.start_date,
      end_date: p.end_date,
      status: p.status,
      image_url: p.image_url,
      is_published: Boolean(p.is_published),
    });
    setFormOpen(true);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest<{ url: string }>(
        '/api/admin/upload/public',
        { method: 'POST', body: fd },
        token
      );
      setForm((prev) => ({ ...prev, image_url: res.url }));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      client_id: form.client_id ? Number(form.client_id) : null,
    };
    if (editing) {
      await apiRequest(
        `/api/admin/projects/${editing.id}`,
        { method: 'PATCH', body: JSON.stringify(payload) },
        token
      );
    } else {
      await apiRequest('/api/admin/projects', { method: 'POST', body: JSON.stringify(payload) }, token);
    }
    setFormOpen(false);
    await loadData();
  };

  const handleQuickStatus = async (p: ProjectItem, status: ProjectStatus) => {
    const updated = await apiRequest<ProjectItem>(
      `/api/admin/projects/${p.id}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token
    );
    setProjects((prev) => prev.map((item) => (item.id === p.id ? updated : item)));
  };

  const handleTogglePublish = async (p: ProjectItem) => {
    const updated = await apiRequest<ProjectItem>(
      `/api/admin/projects/${p.id}`,
      { method: 'PATCH', body: JSON.stringify({ is_published: !p.is_published }) },
      token
    );
    setProjects((prev) => prev.map((item) => (item.id === p.id ? updated : item)));
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/api/admin/projects/${id}`, { method: 'DELETE' }, token);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Projetos e Obras</h2>
          <p className="text-xs text-slate-500">
            Crie, atualize o estado e publique obras concluídas ou em execução no website público.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Novo Projeto / Obra
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <p className="text-sm text-slate-600">Ainda não existem projetos ou obras registados.</p>
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 bg-[#0B1F3A] text-white text-xs font-semibold rounded-lg"
          >
            Criar Primeiro Projeto
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/10] bg-slate-100">
                <SafeImage
                  src={p.image_url}
                  alt={p.title}
                  fallbackTitle={p.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">{p.category}</span>
                    <span className="text-[11px] font-semibold text-slate-600">
                      {p.is_published ? 'Publicado no site' : 'Oculto'}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#0B1F3A]">{p.title}</h3>
                  {p.location && <p className="text-xs text-slate-500">{p.location}</p>}
                  {p.description && (
                    <p className="text-xs text-slate-600 line-clamp-2">{p.description}</p>
                  )}
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <select
                    value={p.status}
                    onChange={(e) => void handleQuickStatus(p, e.target.value as ProjectStatus)}
                    className={`w-full px-2.5 py-1.5 border rounded-lg text-xs font-semibold ${statusTone(
                      p.status
                    )}`}
                  >
                    {PROJECT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTogglePublish(p)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1F3A] hover:underline"
                    >
                      {p.is_published ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" /> Ocultar
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" /> Publicar
                        </>
                      )}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                        aria-label="Editar projeto"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(p.id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                        aria-label="Eliminar projeto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl border border-slate-200 max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                {editing ? 'Editar Projeto' : 'Novo Projeto / Obra'}
              </h3>
              <button type="button" onClick={() => setFormOpen(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Título do projeto *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Categoria</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="Construção Civil">Construção Civil</option>
                  <option value="Transporte">Transporte</option>
                  <option value="Fornecimento">Fornecimento</option>
                  <option value="Serviços Hidráulicos">Serviços Hidráulicos</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Estado</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {PROJECT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cliente associado (opcional)
                </label>
                <select
                  value={form.client_id}
                  onChange={(e) => {
                    const cid = e.target.value;
                    const found = clients.find((c) => String(c.id) === cid);
                    setForm({
                      ...form,
                      client_id: cid,
                      client_name: found ? found.name : form.client_name,
                    });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="">Sem vínculo direto</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.company ? `(${c.company})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Localização</label>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Luanda / Talatona"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Data de início</label>
                <input
                  type="date"
                  value={form.start_date}
                  onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Data prevista / conclusão</label>
                <input
                  type="date"
                  value={form.end_date}
                  onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fotografia da obra</label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="text-xs text-slate-600"
                />
                {uploading && <span className="text-xs text-[#EA580C]">A carregar...</span>}
              </div>
              <input
                type="text"
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                placeholder="Ou indique URL da imagem"
                className="mt-2 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Descrição</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                className="rounded"
              />
              Publicar este projeto no website público
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 rounded-lg hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
              >
                Guardar Projeto
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
