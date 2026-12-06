import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Archive,
  CheckCircle2,
  DatabaseBackup,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  KeyRound,
  MailOpen,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  ActivityLogItem,
  AdminModuleKey,
  BackupItem,
  DocumentCategory,
  DocumentItem,
  EmployeeItem,
  EmployeeStatus,
  MessageItem,
  SessionItem,
  UserItem,
  UserRole,
  UserStatus,
} from '../../types.ts';
import {
  apiRequest,
  fetchProtectedBlob,
  formatBytes,
  formatDateTimePt,
} from '../../utils/api.ts';
import { exportFullReportToExcel, exportFullReportToPdf } from '../../utils/export.ts';
import type { LoggedInUser } from './AdminLogin.tsx';

const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'Contratos',
  'Propostas comerciais',
  'Orçamentos',
  'Relatórios',
  'Documentos empresariais',
  'Documentos de projetos',
];

const EMPLOYEE_STATUSES: EmployeeStatus[] = ['Ativo', 'Férias', 'Licença', 'Inativo'];

const MODULE_LABELS: Array<{ key: AdminModuleKey; label: string }> = [
  { key: 'dashboard', label: 'Dashboard Principal' },
  { key: 'quotes', label: 'Orçamentos' },
  { key: 'clients', label: 'Clientes' },
  { key: 'projects', label: 'Projetos e Obras' },
  { key: 'services', label: 'Serviços' },
  { key: 'gallery', label: 'Galeria' },
  { key: 'company', label: 'Gestão da Empresa' },
  { key: 'employees', label: 'Funcionários' },
  { key: 'documents', label: 'Documentos' },
  { key: 'messages', label: 'Mensagens' },
  { key: 'reports', label: 'Relatórios' },
  { key: 'settings', label: 'Definições' },
];

function ProtectedEmployeePhoto({
  empId,
  hasPhoto,
  token,
  name,
}: {
  empId: number;
  hasPhoto: boolean;
  token: string;
  name: string;
}) {
  const [src, setSrc] = useState<string>('');

  useEffect(() => {
    if (!hasPhoto) return;
    let active = true;
    let objectUrl = '';
    fetchProtectedBlob(`/api/admin/employees/${empId}/photo`, token)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [empId, hasPhoto, token]);

  if (!hasPhoto || !src) {
    const initials = name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
    return (
      <div className="w-11 h-11 rounded-lg bg-[#0B1F3A] text-white flex items-center justify-center text-xs font-bold shrink-0">
        {initials || 'SL'}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
    />
  );
}

/* ============================================================================
   18. GESTÃO DE FUNCIONÁRIOS
   ============================================================================ */
export function EmployeesView({ token }: { token: string }) {
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeItem | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    full_name: '',
    role_title: '',
    department: '',
    phone: '',
    email: '',
    status: 'Ativo' as EmployeeStatus,
  });

  const loadEmployees = async () => {
    const rows = await apiRequest<EmployeeItem[]>('/api/admin/employees', {}, token);
    setEmployees(rows);
  };

  useEffect(() => {
    void loadEmployees();
  }, [token]);

  const openCreate = () => {
    setEditing(null);
    setPhotoFile(null);
    setForm({
      full_name: '',
      role_title: '',
      department: '',
      phone: '',
      email: '',
      status: 'Ativo',
    });
    setFormOpen(true);
  };

  const openEdit = (emp: EmployeeItem) => {
    setEditing(emp);
    setPhotoFile(null);
    setForm({
      full_name: emp.full_name,
      role_title: emp.role_title,
      department: emp.department,
      phone: emp.phone,
      email: emp.email,
      status: emp.status,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append('full_name', form.full_name);
    fd.append('role_title', form.role_title);
    fd.append('department', form.department);
    fd.append('phone', form.phone);
    fd.append('email', form.email);
    fd.append('status', form.status);
    if (photoFile) {
      fd.append('photo', photoFile);
    }

    if (editing) {
      await apiRequest(`/api/admin/employees/${editing.id}`, { method: 'PATCH', body: fd }, token);
    } else {
      await apiRequest('/api/admin/employees', { method: 'POST', body: fd }, token);
    }
    setFormOpen(false);
    await loadEmployees();
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/api/admin/employees/${id}`, { method: 'DELETE' }, token);
    setEmployees((prev) => prev.filter((emp) => emp.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Gestão de Funcionários</h2>
          <p className="text-xs text-slate-500">
            Registo interno com proteção dos dados pessoais e fotografias em armazenamento privado.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Registar Funcionário
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {employees.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Nenhum colaborador registado. Clique em "Registar Funcionário" para adicionar.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Colaborador</th>
                  <th className="py-3 px-4">Cargo</th>
                  <th className="py-3 px-4">Departamento</th>
                  <th className="py-3 px-4">Contactos</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <ProtectedEmployeePhoto
                          empId={emp.id}
                          hasPhoto={emp.has_photo}
                          token={token}
                          name={emp.full_name}
                        />
                        <span className="font-semibold text-[#0B1F3A]">{emp.full_name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{emp.role_title}</td>
                    <td className="py-3 px-4 text-slate-600">{emp.department}</td>
                    <td className="py-3 px-4">
                      <p className="font-mono text-slate-700">{emp.phone || '—'}</p>
                      <p className="text-[11px] text-slate-500">{emp.email || '—'}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${
                          emp.status === 'Ativo'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {emp.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => openEdit(emp)}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                        aria-label="Editar colaborador"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(emp.id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                        aria-label="Eliminar colaborador"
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

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                {editing ? 'Editar Colaborador' : 'Registar Colaborador'}
              </h3>
              <button type="button" onClick={() => setFormOpen(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nome completo *
              </label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Cargo *</label>
                <input
                  type="text"
                  required
                  value={form.role_title}
                  onChange={(e) => setForm({ ...form, role_title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Departamento *
                </label>
                <input
                  type="text"
                  required
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Telefone</label>
                <input
                  type="tel"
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Estado</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as EmployeeStatus })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {EMPLOYEE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fotografia (privada)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                  className="text-xs"
                />
              </div>
            </div>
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
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   19. GESTÃO DE DOCUMENTOS (ESPAÇO PRIVADO)
   ============================================================================ */
export function DocumentsView({ token }: { token: string }) {
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState<DocumentCategory>('Contratos');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadDocs = async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (categoryFilter) params.set('category', categoryFilter);
    const rows = await apiRequest<DocumentItem[]>(
      `/api/admin/documents?${params.toString()}`,
      {},
      token
    );
    setDocs(rows);
  };

  useEffect(() => {
    void loadDocs();
  }, [token, categoryFilter]);

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('title', uploadTitle.trim() || uploadFile.name);
      fd.append('category', uploadCategory);
      fd.append('file', uploadFile);
      await apiRequest('/api/admin/documents', { method: 'POST', body: fd }, token);
      setUploadTitle('');
      setUploadFile(null);
      await loadDocs();
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc: DocumentItem) => {
    const blob = await fetchProtectedBlob(`/api/admin/documents/${doc.id}/download`, token);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.file_name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/api/admin/documents/${id}`, { method: 'DELETE' }, token);
    setDocs((prev) => prev.filter((d) => d.id !== id));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Gestão de Documentos</h2>
        <p className="text-xs text-slate-500">
          Repositório privado protegido por autenticação para contratos, propostas, relatórios e obras.
        </p>
      </div>

      {/* Upload Form */}
      <form
        onSubmit={handleUpload}
        className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Título do documento
          </label>
          <input
            type="text"
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
            placeholder="Ex: Contrato Obra Talatona"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Categoria</label>
          <select
            value={uploadCategory}
            onChange={(e) => setUploadCategory(e.target.value as DocumentCategory)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
          >
            {DOCUMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Ficheiro *</label>
          <input
            type="file"
            required
            onChange={(e: ChangeEvent<HTMLInputElement>) =>
              setUploadFile(e.target.files?.[0] || null)
            }
            className="w-full text-xs text-slate-600"
          />
        </div>
        <button
          type="submit"
          disabled={uploading || !uploadFile}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-50 text-white text-xs font-semibold rounded-lg"
        >
          <Upload className="w-3.5 h-3.5" />
          {uploading ? 'A carregar...' : 'Carregar Documento'}
        </button>
      </form>

      {/* Search & Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void loadDocs()}
            placeholder="Pesquisar documentos..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs"
          />
        </div>
        <button
          type="button"
          onClick={() => void loadDocs()}
          className="px-3.5 py-2 bg-[#0B1F3A] text-white text-xs font-semibold rounded-lg"
        >
          Pesquisar
        </button>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
        >
          <option value="">Todas as categorias</option>
          {DOCUMENT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {docs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Nenhum documento carregado nesta categoria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Documento</th>
                  <th className="py-3 px-4">Categoria</th>
                  <th className="py-3 px-4">Tamanho</th>
                  <th className="py-3 px-4">Carregado por</th>
                  <th className="py-3 px-4">Data</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {docs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#EA580C] shrink-0" />
                        <div>
                          <p className="font-semibold text-[#0B1F3A]">{doc.title}</p>
                          <p className="text-[11px] text-slate-500">{doc.file_name}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{doc.category}</td>
                    <td className="py-3 px-4 font-mono text-slate-600">
                      {formatBytes(doc.file_size)}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{doc.uploaded_by}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                      {formatDateTimePt(doc.created_at)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => void handleDownload(doc)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0B1F3A] border border-slate-200 hover:bg-slate-100 rounded"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Descarregar
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(doc.id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                        aria-label="Eliminar documento"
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
    </div>
  );
}

/* ============================================================================
   20. GESTÃO DE MENSAGENS
   ============================================================================ */
export function MessagesView({ token }: { token: string }) {
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [filter, setFilter] = useState<'inbox' | 'archived'>('inbox');
  const [activeMsg, setActiveMsg] = useState<MessageItem | null>(null);
  const [replyText, setReplyText] = useState('');

  const loadMessages = async () => {
    const rows = await apiRequest<MessageItem[]>('/api/admin/messages', {}, token);
    setMessages(rows);
  };

  useEffect(() => {
    void loadMessages();
  }, [token]);

  const openMsg = async (m: MessageItem) => {
    setActiveMsg(m);
    setReplyText(m.reply_text || '');
    if (!m.is_read) {
      const updated = await apiRequest<MessageItem>(
        `/api/admin/messages/${m.id}`,
        { method: 'PATCH', body: JSON.stringify({ is_read: true }) },
        token
      );
      setMessages((prev) => prev.map((x) => (x.id === m.id ? updated : x)));
      setActiveMsg(updated);
    }
  };

  const handleSaveReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeMsg) return;
    const updated = await apiRequest<MessageItem>(
      `/api/admin/messages/${activeMsg.id}`,
      { method: 'PATCH', body: JSON.stringify({ reply_text: replyText, is_read: true }) },
      token
    );
    setMessages((prev) => prev.map((x) => (x.id === activeMsg.id ? updated : x)));
    setActiveMsg(updated);
  };

  const handleToggleArchive = async (m: MessageItem) => {
    const updated = await apiRequest<MessageItem>(
      `/api/admin/messages/${m.id}`,
      { method: 'PATCH', body: JSON.stringify({ is_archived: !m.is_archived }) },
      token
    );
    setMessages((prev) => prev.map((x) => (x.id === m.id ? updated : x)));
    if (activeMsg?.id === m.id) setActiveMsg(updated);
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/api/admin/messages/${id}`, { method: 'DELETE' }, token);
    setMessages((prev) => prev.filter((x) => x.id !== id));
    if (activeMsg?.id === id) setActiveMsg(null);
  };

  const visible = messages.filter((m) =>
    filter === 'archived' ? Boolean(m.is_archived) : !m.is_archived
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Caixa de Mensagens</h2>
          <p className="text-xs text-slate-500">
            Mensagens enviadas pelo formulário de contactos do website público.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
          <button
            type="button"
            onClick={() => setFilter('inbox')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              filter === 'inbox' ? 'bg-[#0B1F3A] text-white' : 'text-slate-600'
            }`}
          >
            Caixa de Entrada
          </button>
          <button
            type="button"
            onClick={() => setFilter('archived')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              filter === 'archived' ? 'bg-[#0B1F3A] text-white' : 'text-slate-600'
            }`}
          >
            Arquivadas
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
          {visible.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">
              Sem mensagens nesta pasta.
            </p>
          ) : (
            visible.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => void openMsg(m)}
                className={`w-full text-left p-4 hover:bg-slate-50 transition-colors ${
                  activeMsg?.id === m.id ? 'bg-slate-50' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span
                    className={`text-xs ${
                      m.is_read ? 'font-medium text-slate-700' : 'font-bold text-[#0B1F3A]'
                    }`}
                  >
                    {m.sender_name}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {formatDateTimePt(m.created_at)}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-800 truncate">{m.subject}</p>
                <p className="text-xs text-slate-500 truncate mt-0.5">{m.message}</p>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          {!activeMsg ? (
            <div className="h-64 flex flex-col items-center justify-center text-slate-400 text-xs">
              <MailOpen className="w-8 h-8 mb-2" />
              Selecione uma mensagem para ler ou responder.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                    {activeMsg.subject}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    <strong>{activeMsg.sender_name}</strong> · {activeMsg.phone || 'Sem telefone'} ·{' '}
                    {activeMsg.email || 'Sem e-mail'}
                  </p>
                  <p className="font-mono text-[11px] text-slate-400 mt-0.5">
                    {formatDateTimePt(activeMsg.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleToggleArchive(activeMsg)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-slate-50"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    {activeMsg.is_archived ? 'Desarquivar' : 'Arquivar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(activeMsg.id)}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                    aria-label="Eliminar mensagem"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 whitespace-pre-wrap">
                {activeMsg.message}
              </div>

              <form onSubmit={handleSaveReply} className="space-y-3 pt-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Registo de resposta ao remetente
                </label>
                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Escreva a resposta enviada ao cliente..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <div className="flex items-center justify-between">
                  {activeMsg.replied_at ? (
                    <span className="text-[11px] text-emerald-700 font-medium">
                      Respondido em {formatDateTimePt(activeMsg.replied_at)}
                    </span>
                  ) : (
                    <span />
                  )}
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
                  >
                    Guardar Resposta
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   21. RELATÓRIOS (EXPORTAÇÃO PDF E EXCEL)
   ============================================================================ */
interface ReportsResponse {
  summary: {
    clientsTotal: number;
    quotesApprovedTotal: number;
    projectsCompleted: number;
    projectsInProgress: number;
  };
  quotesByMonth: Array<{ month: string; total: number; approved: number; completed: number }>;
  topServices: Array<{ service_name: string; total: number; approved: number }>;
  projectsSummary: Array<{ status: string; total: number }>;
  activities: ActivityLogItem[];
}

export function ReportsView({ token, companyName }: { token: string; companyName: string }) {
  const [report, setReport] = useState<ReportsResponse | null>(null);

  useEffect(() => {
    apiRequest<ReportsResponse>('/api/admin/reports', {}, token).then(setReport);
  }, [token]);

  if (!report) {
    return <div className="text-xs text-slate-500 p-6">A compilar relatórios reais...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Relatórios Gerenciais</h2>
          <p className="text-xs text-slate-500">
            Dados consolidados diretamente da base de dados com exportação oficial em PDF e Excel.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportFullReportToExcel({ companyName, ...report })}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0B1F3A] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            Exportar Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => exportFullReportToPdf({ companyName, ...report })}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg"
          >
            <Download className="w-4 h-4" />
            Exportar PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Clientes Registados</p>
          <p className="font-mono text-2xl font-bold text-[#0B1F3A] mt-1">
            {report.summary.clientsTotal}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Orçamentos Aprovados</p>
          <p className="font-mono text-2xl font-bold text-emerald-700 mt-1">
            {report.summary.quotesApprovedTotal}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Projetos em Andamento</p>
          <p className="font-mono text-2xl font-bold text-[#EA580C] mt-1">
            {report.summary.projectsInProgress}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Projetos Concluídos</p>
          <p className="font-mono text-2xl font-bold text-[#0B1F3A] mt-1">
            {report.summary.projectsCompleted}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-3">
            Pedidos de Orçamento por Mês
          </h3>
          {report.quotesByMonth.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">Sem dados mensais registados.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Mês</th>
                  <th className="py-2 text-right">Total</th>
                  <th className="py-2 text-right">Aprovados</th>
                  <th className="py-2 text-right">Concluídos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {report.quotesByMonth.map((m) => (
                  <tr key={m.month}>
                    <td className="py-2">{m.month}</td>
                    <td className="py-2 text-right font-bold">{m.total}</td>
                    <td className="py-2 text-right text-emerald-700">{m.approved}</td>
                    <td className="py-2 text-right">{m.completed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-3">
            Serviços Mais Solicitados
          </h3>
          {report.topServices.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">Sem pedidos registados.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Serviço</th>
                  <th className="py-2 text-right">Pedidos</th>
                  <th className="py-2 text-right">Aprovados</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.topServices.map((s) => (
                  <tr key={s.service_name}>
                    <td className="py-2 font-medium">{s.service_name}</td>
                    <td className="py-2 text-right font-mono font-bold">{s.total}</td>
                    <td className="py-2 text-right font-mono text-emerald-700">{s.approved}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="font-display text-sm font-bold text-[#0B1F3A] mb-3">
          Registo de Atividades da Empresa
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4">Utilizador</th>
                <th className="py-2 pr-4">Ação</th>
                <th className="py-2 pr-4">Módulo</th>
                <th className="py-2 text-right">Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.activities.map((a) => (
                <tr key={a.id}>
                  <td className="py-2 pr-4 font-semibold text-[#0B1F3A]">{a.user_name}</td>
                  <td className="py-2 pr-4">{a.action}</td>
                  <td className="py-2 pr-4 text-slate-500">{a.module}</td>
                  <td className="py-2 text-right font-mono text-[11px] text-slate-400">
                    {formatDateTimePt(a.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   22. UTILIZADORES E PERMISSÕES (RBAC)
   ============================================================================ */
export function UsersView({
  token,
  currentUserId,
}: {
  token: string;
  currentUserId: number;
}) {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<UserItem | null>(null);
  const [generatedRecovery, setGeneratedRecovery] = useState<{ name: string; code: string } | null>(
    null
  );
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    role: 'GESTOR' as UserRole,
    status: 'Ativo' as UserStatus,
    allowed_modules: ['dashboard', 'quotes', 'clients'] as AdminModuleKey[],
  });

  const loadUsers = async () => {
    const rows = await apiRequest<UserItem[]>('/api/admin/users', {}, token);
    setUsers(rows);
  };

  useEffect(() => {
    void loadUsers();
  }, [token]);

  const openCreate = () => {
    setEditing(null);
    setError('');
    setForm({
      name: '',
      username: '',
      email: '',
      password: '',
      role: 'GESTOR',
      status: 'Ativo',
      allowed_modules: ['dashboard', 'quotes', 'clients'],
    });
    setFormOpen(true);
  };

  const openEdit = (u: UserItem) => {
    setEditing(u);
    setError('');
    setForm({
      name: u.name,
      username: u.username,
      email: u.email,
      password: '',
      role: u.role,
      status: u.status,
      allowed_modules: u.allowed_modules,
    });
    setFormOpen(true);
  };

  const toggleModule = (mod: AdminModuleKey) => {
    setForm((prev) => ({
      ...prev,
      allowed_modules: prev.allowed_modules.includes(mod)
        ? prev.allowed_modules.filter((m) => m !== mod)
        : [...prev.allowed_modules, mod],
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        const res = await apiRequest<{ user: UserItem; recoveryCode?: string }>(
          `/api/admin/users/${editing.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              name: form.name,
              role: form.role,
              status: form.status,
              allowed_modules: form.allowed_modules,
              ...(form.password ? { newPassword: form.password } : {}),
            }),
          },
          token
        );
        if (res.recoveryCode) {
          setGeneratedRecovery({ name: res.user.name, code: res.recoveryCode });
        }
      } else {
        const res = await apiRequest<{ user: UserItem; recoveryCode: string }>(
          '/api/admin/users',
          { method: 'POST', body: JSON.stringify(form) },
          token
        );
        setGeneratedRecovery({ name: res.user.name, code: res.recoveryCode });
      }
      setFormOpen(false);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar utilizador.');
    }
  };

  const handleRegenerateCode = async (u: UserItem) => {
    const res = await apiRequest<{ recoveryCode: string }>(
      `/api/admin/users/${u.id}`,
      { method: 'PATCH', body: JSON.stringify({ regenerateRecoveryCode: true }) },
      token
    );
    if (res.recoveryCode) {
      setGeneratedRecovery({ name: u.name, code: res.recoveryCode });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/admin/users/${id}`, { method: 'DELETE' }, token);
      setUsers((prev) => prev.filter((u) => u.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível eliminar conta.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
            Utilizadores e Permissões
          </h2>
          <p className="text-xs text-slate-500">
            Crie, edite, suspenda ou revogue contas com controlo de acesso no servidor.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Novo Utilizador
        </button>
      </div>

      {generatedRecovery && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-4">
          <div className="text-xs text-amber-900">
            <p className="font-bold">
              Código de recuperação gerado para {generatedRecovery.name} (guarde em local seguro):
            </p>
            <p className="font-mono text-sm font-bold text-[#0B1F3A] mt-1">
              {generatedRecovery.code}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setGeneratedRecovery(null)}
            className="text-xs font-semibold text-amber-900 underline"
          >
            Fechar
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Utilizador</th>
                <th className="py-3 px-4">Nível de Acesso</th>
                <th className="py-3 px-4">Módulos Autorizados</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#0B1F3A]">{u.name}</p>
                    <p className="text-[11px] text-slate-500">
                      @{u.username} · {u.email}
                    </p>
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-700">
                    {u.role === 'ADMINISTRADOR_PRINCIPAL'
                      ? 'Administrador Principal'
                      : u.role === 'GESTOR'
                      ? 'Gestor'
                      : 'Funcionário'}
                  </td>
                  <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                    {u.role === 'ADMINISTRADOR_PRINCIPAL'
                      ? 'Acesso Total'
                      : u.allowed_modules.join(', ') || 'Sem módulos'}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 border rounded text-[11px] font-semibold ${
                        u.status === 'Ativo'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-red-50 text-red-800 border-red-200'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() => void handleRegenerateCode(u)}
                      title="Gerar código de recuperação"
                      className="p-1.5 text-amber-700 hover:bg-amber-50 rounded"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(u)}
                      className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                      aria-label="Editar utilizador"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {u.id !== currentUserId && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(u.id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                        aria-label="Eliminar utilizador"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                {editing ? `Editar Conta: ${editing.name}` : 'Criar Nova Conta'}
              </h3>
              <button type="button" onClick={() => setFormOpen(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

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

            {!editing && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Username *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    E-mail *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {editing ? 'Nova palavra-passe (deixe vazio para manter)' : 'Palavra-passe inicial *'}
              </label>
              <input
                type="password"
                required={!editing}
                minLength={editing ? undefined : 8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nível de Permissão
                </label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="ADMINISTRADOR_PRINCIPAL">Administrador Principal</option>
                  <option value="GESTOR">Gestor</option>
                  <option value="FUNCIONARIO">Funcionário</option>
                </select>
              </div>
              {editing && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Estado</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as UserStatus })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="Ativo">Ativo</option>
                    <option value="Suspenso">Suspenso</option>
                    <option value="Revogado">Revogado</option>
                  </select>
                </div>
              )}
            </div>

            {form.role === 'FUNCIONARIO' && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                <p className="text-xs font-bold text-[#0B1F3A]">
                  Módulos autorizados para este Funcionário:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {MODULE_LABELS.map((m) => (
                    <label key={m.key} className="flex items-center gap-2 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={form.allowed_modules.includes(m.key)}
                        onChange={() => toggleModule(m.key)}
                      />
                      {m.label}
                    </label>
                  ))}
                </div>
              </div>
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
                className="px-5 py-2 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
              >
                Guardar Utilizador
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   23. DEFINIÇÕES, SEGURANÇA, SESSÕES, LOGS E CÓPIAS DE SEGURANÇA
   ============================================================================ */
export function SettingsView({
  token,
  user,
  initialRecoveryCode,
}: {
  token: string;
  user: LoggedInUser;
  initialRecoveryCode?: string;
}) {
  const isPrimaryAdmin = user.role === 'ADMINISTRADOR_PRINCIPAL';
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  const [recoveryCode, setRecoveryCode] = useState(initialRecoveryCode || '');
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [backupNote, setBackupNote] = useState('');
  const [backupMsg, setBackupMsg] = useState('');

  const loadSecurityData = async () => {
    const sessRows = await apiRequest<SessionItem[]>('/api/admin/settings/sessions', {}, token);
    setSessions(sessRows);
    if (isPrimaryAdmin) {
      const [logRows, bkpRows] = await Promise.all([
        apiRequest<ActivityLogItem[]>('/api/admin/settings/logs', {}, token),
        apiRequest<BackupItem[]>('/api/admin/settings/backups', {}, token),
      ]);
      setLogs(logRows);
      setBackups(bkpRows);
    }
  };

  useEffect(() => {
    void loadSecurityData();
  }, [token, isPrimaryAdmin]);

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setPwdMsg('');
    setPwdErr('');
    try {
      const res = await apiRequest<{ message: string }>(
        '/api/admin/settings/password',
        {
          method: 'POST',
          body: JSON.stringify({ currentPassword, newPassword }),
        },
        token
      );
      setPwdMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwdErr(err instanceof Error ? err.message : 'Erro ao alterar palavra-passe.');
    }
  };

  const handleRegenerateRecovery = async () => {
    const res = await apiRequest<{ recoveryCode: string }>(
      '/api/admin/settings/recovery-code',
      { method: 'POST' },
      token
    );
    setRecoveryCode(res.recoveryCode);
  };

  const handleRevokeSession = async (id: number) => {
    await apiRequest(`/api/admin/settings/sessions/${id}`, { method: 'DELETE' }, token);
    setSessions((prev) => prev.filter((s) => s.id !== id));
  };

  const handleCreateBackup = async () => {
    setBackupMsg('');
    const created = await apiRequest<BackupItem>(
      '/api/admin/settings/backups',
      { method: 'POST', body: JSON.stringify({ notes: backupNote }) },
      token
    );
    setBackups((prev) => [created, ...prev]);
    setBackupNote('');
    setBackupMsg(`Cópia de segurança criada: ${created.filename}`);
  };

  const handleDownloadBackup = async (b: BackupItem) => {
    const blob = await fetchProtectedBlob(`/api/admin/settings/backups/${b.id}/download`, token);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = b.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleRestoreBackup = async (b: BackupItem) => {
    const res = await apiRequest<{ message: string }>(
      `/api/admin/settings/backups/${b.id}/restore`,
      { method: 'POST' },
      token
    );
    setBackupMsg(res.message);
    await loadSecurityData();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Definições e Segurança</h2>
        <p className="text-xs text-slate-500">
          Gestão de palavra-passe, recuperação de acesso, sessões ativas, auditoria e cópias de segurança.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Password Change */}
        <form
          onSubmit={handlePasswordChange}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#EA580C]" />
            <h3 className="font-display text-sm font-bold text-[#0B1F3A]">
              Alterar Palavra-passe Pessoal
            </h3>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Palavra-passe atual
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nova palavra-passe (mín. 8 caracteres)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          {pwdErr && <p className="text-xs text-red-700 font-medium">{pwdErr}</p>}
          {pwdMsg && <p className="text-xs text-emerald-700 font-medium">{pwdMsg}</p>}
          <button
            type="submit"
            className="px-4 py-2 bg-[#0B1F3A] hover:bg-[#132F54] text-white text-xs font-semibold rounded-lg"
          >
            Atualizar Palavra-passe
          </button>
        </form>

        {/* Recovery Code */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#EA580C]" />
            <h3 className="font-display text-sm font-bold text-[#0B1F3A]">
              Código de Recuperação de Acesso
            </h3>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Gere e guarde um código de recuperação pessoal fora do navegador. Este código permite
            redefinir a palavra-passe na página de login caso perca o acesso.
          </p>
          {recoveryCode && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
              <p className="text-[11px] font-semibold text-amber-900">Código ativo (uso único):</p>
              <p className="font-mono text-base font-bold text-[#0B1F3A] mt-0.5">{recoveryCode}</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleRegenerateRecovery()}
            className="px-4 py-2 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
          >
            Gerar Novo Código de Recuperação
          </button>
        </div>
      </div>

      {/* Active Sessions */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-[#0B1F3A]" />
          <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Gestão de Sessões Ativas</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4">Utilizador</th>
                <th className="py-2 pr-4">Dispositivo</th>
                <th className="py-2 pr-4">Última Atividade</th>
                <th className="py-2 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sessions.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-4 font-semibold text-[#0B1F3A]">
                    {s.user_name} {s.is_current ? '(Sessão Atual)' : ''}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600 max-w-xs truncate">{s.device_info}</td>
                  <td className="py-2.5 pr-4 font-mono text-[11px] text-slate-500">
                    {formatDateTimePt(s.last_active_at)}
                  </td>
                  <td className="py-2.5 text-right">
                    {!s.is_current && (
                      <button
                        type="button"
                        onClick={() => void handleRevokeSession(s.id)}
                        className="text-xs font-semibold text-red-700 hover:underline"
                      >
                        Encerrar sessão
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Backups (Primary Admin only) */}
      {isPrimaryAdmin && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <DatabaseBackup className="w-4 h-4 text-[#EA580C]" />
              <div>
                <h3 className="font-display text-sm font-bold text-[#0B1F3A]">
                  Cópias de Segurança Recuperáveis (Base de Dados)
                </h3>
                <p className="text-xs text-slate-500">
                  Snapshots íntegros do SQLite prontos para transferência ou restauro imediato.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={backupNote}
                onChange={(e) => setBackupNote(e.target.value)}
                placeholder="Nota da cópia (opcional)"
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
              <button
                type="button"
                onClick={() => void handleCreateBackup()}
                className="px-4 py-2 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg whitespace-nowrap"
              >
                Criar Cópia de Segurança
              </button>
            </div>
          </div>

          {backupMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              {backupMsg}
            </div>
          )}

          {backups.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              Ainda não criou cópias de segurança. Clique em "Criar Cópia de Segurança" para gerar o primeiro snapshot.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4">Ficheiro</th>
                    <th className="py-2 pr-4">Nota</th>
                    <th className="py-2 pr-4">Tamanho</th>
                    <th className="py-2 pr-4">Data</th>
                    <th className="py-2 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {backups.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 pr-4 font-mono font-semibold text-[#0B1F3A]">
                        {b.filename}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600">{b.notes}</td>
                      <td className="py-2.5 pr-4 font-mono">{formatBytes(b.file_size)}</td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-slate-500">
                        {formatDateTimePt(b.created_at)}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => void handleDownloadBackup(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-200 rounded text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50"
                        >
                          <Download className="w-3.5 h-3.5" /> Descarregar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRestoreBackup(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-amber-300 bg-amber-50 rounded text-xs font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Restaurar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Activity Audit Logs (Primary Admin only) */}
      {isPrimaryAdmin && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="font-display text-sm font-bold text-[#0B1F3A]">
            Histórico Completo de Atividades
          </h3>
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Utilizador</th>
                  <th className="py-2 pr-4">Ação</th>
                  <th className="py-2 pr-4">Módulo</th>
                  <th className="py-2 text-right">Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 pr-4 font-semibold text-[#0B1F3A]">{l.user_name}</td>
                    <td className="py-2 pr-4">
                      {l.action} {l.details ? `(${l.details})` : ''}
                    </td>
                    <td className="py-2 pr-4 text-slate-500">{l.module}</td>
                    <td className="py-2 text-right font-mono text-[11px] text-slate-400">
                      {formatDateTimePt(l.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
