import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  FolderPlus,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  CompanySettings,
  GalleryCategory,
  GalleryItem,
  ServiceItem,
} from '../../types.ts';
import { apiRequest } from '../../utils/api.ts';
import { SafeImage } from '../BrandMark.tsx';

/* ============================================================================
   15. GESTÃO DE SERVIÇOS
   ============================================================================ */
export function ServicesView({ token }: { token: string }) {
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [categories, setCategories] = useState<string[]>([
    'Construção Civil',
    'Transporte',
    'Fornecimento',
    'Serviços Hidráulicos',
  ]);
  const [newCat, setNewCat] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [form, setForm] = useState({
    title: '',
    category: 'Construção Civil',
    short_description: '',
    full_description: '',
    image_url: '',
    is_published: true,
    sort_order: 10,
  });

  const loadServices = async () => {
    const rows = await apiRequest<ServiceItem[]>('/api/admin/services', {}, token);
    setServices(rows);
    const dynamicCats = Array.from(
      new Set([...categories, ...rows.map((r) => r.category).filter(Boolean)])
    );
    setCategories(dynamicCats);
  };

  useEffect(() => {
    void loadServices();
  }, [token]);

  const openCreate = () => {
    setEditing(null);
    setError('');
    setForm({
      title: '',
      category: categories[0] || 'Construção Civil',
      short_description: '',
      full_description: '',
      image_url: '',
      is_published: true,
      sort_order: services.length + 1,
    });
    setFormOpen(true);
  };

  const openEdit = (s: ServiceItem) => {
    setEditing(s);
    setError('');
    setForm({
      title: s.title,
      category: s.category,
      short_description: s.short_description,
      full_description: s.full_description,
      image_url: s.image_url,
      is_published: Boolean(s.is_published),
      sort_order: s.sort_order,
    });
    setFormOpen(true);
  };

  const handleUploadImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar imagem do serviço.');
    } finally {
      setUploading(false);
    }
  };

  const handleAddCategory = () => {
    const clean = newCat.trim();
    if (!clean) return;
    if (!categories.includes(clean)) {
      setCategories((prev) => [...prev, clean]);
    }
    setForm((prev) => ({ ...prev, category: clean }));
    setNewCat('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    setSaving(true);
    try {
      if (editing) {
        await apiRequest(
          `/api/admin/services/${editing.id}`,
          { method: 'PATCH', body: JSON.stringify(form) },
          token
        );
      } else {
        await apiRequest('/api/admin/services', { method: 'POST', body: JSON.stringify(form) }, token);
      }
      setFormOpen(false);
      setSavedMsg('Serviço guardado e publicado no website público.');
      await loadServices();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar serviço.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (s: ServiceItem) => {
    const updated = await apiRequest<ServiceItem>(
      `/api/admin/services/${s.id}`,
      { method: 'PATCH', body: JSON.stringify({ is_published: !s.is_published }) },
      token
    );
    setServices((prev) => prev.map((item) => (item.id === s.id ? updated : item)));
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/api/admin/services/${id}`, { method: 'DELETE' }, token);
    setServices((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Gestão de Serviços</h2>
          <p className="text-xs text-slate-500">
            Crie, edite, oculte ou publique serviços — as alterações atualizam o website público de imediato.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Criar Serviço
        </button>
      </div>

      {savedMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {services.map((s) => (
          <div
            key={s.id}
            className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col sm:flex-row"
          >
            <div className="sm:w-44 h-44 sm:h-auto bg-slate-100 shrink-0">
              <SafeImage
                src={s.image_url}
                alt={s.title}
                fallbackTitle={s.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs mb-1">
                  <span className="text-slate-500 font-medium">{s.category}</span>
                  <span
                    className={`font-semibold ${
                      s.is_published ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {s.is_published ? 'Publicado' : 'Oculto'}
                  </span>
                </div>
                <h3 className="font-display text-base font-bold text-[#0B1F3A]">{s.title}</h3>
                <p className="text-xs text-slate-600 mt-1 line-clamp-3">{s.short_description}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => void handleTogglePublish(s)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1F3A] hover:underline"
                >
                  {s.is_published ? (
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
                    onClick={() => openEdit(s)}
                    className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                    aria-label="Editar serviço"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(s.id)}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                    aria-label="Eliminar serviço"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl border border-slate-200 max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                {editing ? 'Editar Serviço' : 'Criar Novo Serviço'}
              </h3>
              <button type="button" onClick={() => setFormOpen(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nome do serviço *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Ex: MANUTENÇÃO INDUSTRIAL"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Categoria *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Criar nova categoria
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    placeholder="Nova categoria"
                    className="flex-1 px-2.5 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-xs font-semibold rounded-lg"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Descrição principal *
              </label>
              <textarea
                rows={2}
                required
                value={form.short_description}
                onChange={(e) => setForm({ ...form, short_description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Descrição técnica complementar
              </label>
              <textarea
                rows={2}
                value={form.full_description}
                onChange={(e) => setForm({ ...form, full_description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fotografia do serviço
              </label>
              {form.image_url && (
                <div className="mb-2 aspect-[16/9] max-h-40 rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                  <SafeImage
                    src={form.image_url}
                    alt={form.title || 'Pré-visualização'}
                    fallbackTitle={form.title || 'Serviço'}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadImage}
                className="text-xs text-slate-600"
              />
              {uploading && <p className="text-xs text-[#EA580C] mt-1">A carregar imagem...</p>}
              <input
                type="text"
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                placeholder="Ou URL da imagem"
                className="mt-2 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                  className="rounded"
                />
                Publicar no website público
              </label>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ordem no início (1 = primeiro)
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.sort_order}
                  onChange={(e) =>
                    setForm({ ...form, sort_order: Number(e.target.value) || 1 })
                  }
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-lg">
                {error}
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
                disabled={uploading || saving}
                className="px-5 py-2 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
              >
                {saving ? 'A guardar...' : 'Guardar Serviço'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   16. GESTÃO DA GALERIA
   ============================================================================ */
export function GalleryView({ token }: { token: string }) {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [categories, setCategories] = useState<GalleryCategory[]>([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    title: '',
    category: 'Construção Civil',
    media_type: 'image' as 'image' | 'video',
    media_url: '',
    caption: '',
    is_published: true,
  });

  const loadGallery = async () => {
    const res = await apiRequest<{ items: GalleryItem[]; categories: GalleryCategory[] }>(
      '/api/admin/gallery',
      {},
      token
    );
    setItems(res.items);
    setCategories(res.categories);
  };

  useEffect(() => {
    void loadGallery();
  }, [token]);

  const openCreate = () => {
    setEditing(null);
    setError('');
    setForm({
      title: '',
      category: categories[0]?.name || 'Construção Civil',
      media_type: 'image',
      media_url: '',
      caption: '',
      is_published: true,
    });
    setFormOpen(true);
  };

  const openEdit = (item: GalleryItem) => {
    setEditing(item);
    setError('');
    setForm({
      title: item.title,
      category: item.category,
      media_type: item.media_type,
      media_url: item.media_url,
      caption: item.caption,
      is_published: Boolean(item.is_published),
    });
    setFormOpen(true);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest<{ url: string; mediaType: 'image' | 'video' }>(
        '/api/admin/upload/public',
        { method: 'POST', body: fd },
        token
      );
      setForm((prev) => ({
        ...prev,
        media_url: res.url,
        media_type: res.mediaType,
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro no upload do ficheiro.');
    } finally {
      setUploading(false);
    }
  };

  const handleCreateCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    try {
      const created = await apiRequest<GalleryCategory>(
        '/api/admin/gallery/categories',
        { method: 'POST', body: JSON.stringify({ name }) },
        token
      );
      setCategories((prev) => [...prev, created]);
      setForm((prev) => ({ ...prev, category: created.name }));
      setNewCategoryName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar categoria.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.title.trim() || !form.category.trim() || !form.media_url.trim()) {
      setError('Preencha Título, Categoria e selecione um ficheiro ou indique uma URL.');
      return;
    }

    try {
      if (editing) {
        await apiRequest(
          `/api/admin/gallery/${editing.id}`,
          { method: 'PATCH', body: JSON.stringify(form) },
          token
        );
      } else {
        await apiRequest('/api/admin/gallery', { method: 'POST', body: JSON.stringify(form) }, token);
      }
      setFormOpen(false);
      await loadGallery();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar publicação.');
    }
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/api/admin/gallery/${id}`, { method: 'DELETE' }, token);
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Gestão da Galeria</h2>
          <p className="text-xs text-slate-500">
            Adicione fotografias ou vídeos (MP4/WebM), edite legendas e controle a visibilidade pública.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Adicionar Foto / Vídeo
        </button>
      </div>

      {/* Category Manager Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span className="font-semibold text-[#0B1F3A]">Categorias ativas:</span>
          {categories.map((c) => (
            <span key={c.id} className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded">
              {c.name}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="Nova categoria..."
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
          />
          <button
            type="button"
            onClick={() => void handleCreateCategory()}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0B1F3A] text-white text-xs font-semibold rounded-lg"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            Criar
          </button>
        </div>
      </div>

      {/* Gallery Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.map((item) => (
          <div
            key={item.id}
            className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
          >
            <div className="aspect-[4/3] bg-slate-900 overflow-hidden">
              {item.media_type === 'video' ? (
                <video src={item.media_url} controls className="w-full h-full object-cover" />
              ) : (
                <SafeImage
                  src={item.media_url}
                  alt={item.title}
                  fallbackTitle={item.title}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 font-medium">{item.category}</span>
                  <span
                    className={`font-semibold ${
                      item.is_published ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {item.is_published ? 'Publicado no site' : 'Oculto'}
                  </span>
                </div>
                <h3 className="font-display text-sm font-bold text-[#0B1F3A]">{item.title}</h3>
                <p className="text-xs text-slate-600">{item.caption || 'Sem legenda.'}</p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] border border-slate-200 hover:bg-slate-50 rounded-lg"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Editar Legenda
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(item.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Eliminar
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Gallery Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                {editing ? 'Editar Publicação da Galeria' : 'Adicionar Foto / Vídeo'}
              </h3>
              <button type="button" onClick={() => setFormOpen(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Título obrigatório *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Ex: Montagem de Rede Hidráulica Industrial"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Categoria obrigatória *
              </label>
              <select
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Selecionar ficheiro (Imagens ou Vídeos MP4/WebM)
              </label>
              {form.media_url && (
                <div className="mb-2 aspect-[16/9] max-h-44 rounded-lg overflow-hidden border border-slate-200 bg-slate-900">
                  {form.media_type === 'video' ? (
                    <video src={form.media_url} controls className="w-full h-full object-contain" />
                  ) : (
                    <SafeImage
                      src={form.media_url}
                      alt={form.title || 'Pré-visualização'}
                      fallbackTitle={form.title || 'Galeria'}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              )}
              <label className="flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-xs text-slate-700">
                <Upload className="w-4 h-4 text-[#EA580C]" />
                <span>{uploading ? 'A carregar ficheiro...' : 'Escolher imagem ou vídeo (MP4/WebM)'}</span>
                <input
                  type="file"
                  accept="image/*,video/mp4,video/webm"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ou indicar URL do ficheiro
              </label>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={form.media_url}
                  onChange={(e) => setForm({ ...form, media_url: e.target.value })}
                  placeholder="https://... ou /uploads/public/..."
                  className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
                <select
                  value={form.media_type}
                  onChange={(e) =>
                    setForm({ ...form, media_type: e.target.value as 'image' | 'video' })
                  }
                  className="px-2 py-2 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="image">Imagem</option>
                  <option value="video">Vídeo</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Legenda descritiva
              </label>
              <textarea
                rows={3}
                value={form.caption}
                onChange={(e) => setForm({ ...form, caption: e.target.value })}
                placeholder="Descreva os trabalhos realizados nesta fotografia ou vídeo..."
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
              Visível na galeria do website público
            </label>

            {error && (
              <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-lg">
                {error}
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
                disabled={uploading}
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
   17. GESTÃO DA EMPRESA
   ============================================================================ */
export function CompanyView({
  token,
  onCompanyUpdated,
}: {
  token: string;
  onCompanyUpdated: (c: CompanySettings) => void;
}) {
  const [form, setForm] = useState<CompanySettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    apiRequest<CompanySettings>('/api/admin/company', {}, token).then(setForm);
  }, [token]);

  const handleUploadField = async (
    field: 'logo_url' | 'hero_image_url' | 'institutional_image_url',
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !form) return;
    setSaveError('');
    setSavedMsg('');
    setUploadingField(field);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest<{ url: string }>(
        '/api/admin/upload/public',
        { method: 'POST', body: fd },
        token
      );
      const nextForm = { ...form, [field]: res.url };
      const updated = await apiRequest<CompanySettings>(
        '/api/admin/company',
        { method: 'PATCH', body: JSON.stringify(nextForm) },
        token
      );
      setForm(updated);
      onCompanyUpdated(updated);
      setSavedMsg('Imagem carregada e publicada automaticamente no website público.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Erro ao carregar e guardar imagem.');
    } finally {
      setUploadingField(null);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setSavedMsg('');
    setSaveError('');
    try {
      const updated = await apiRequest<CompanySettings>(
        '/api/admin/company',
        { method: 'PATCH', body: JSON.stringify(form) },
        token
      );
      setForm(updated);
      onCompanyUpdated(updated);
      setSavedMsg('Informações da empresa guardadas e publicadas no website público.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Erro ao guardar informações.');
    } finally {
      setSaving(false);
    }
  };

  if (!form) {
    return <div className="text-xs text-slate-500 p-6">A carregar configurações da empresa...</div>;
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Gestão da Empresa</h2>
          <p className="text-xs text-slate-500">
            Atualize identidade, logótipo, missão, contactos oficiais e localização no Google Maps.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving || Boolean(uploadingField)}
          className="px-5 py-2.5 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
        >
          {saving ? 'A guardar...' : 'Guardar Alterações'}
        </button>
      </div>

      {saveError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
          {saveError}
        </div>
      )}

      {savedMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          {savedMsg}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-sm font-bold text-[#0B1F3A]">Identidade & Imagens</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nome empresarial
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Logótipo oficial</label>
            <div className="flex items-center gap-2">
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handleUploadField('logo_url', e)}
                className="text-xs"
              />
            </div>
            <input
              type="text"
              value={form.logo_url}
              onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
              placeholder="URL do logótipo (opcional — usa emblema oficial por defeito)"
              className="mt-1.5 w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Slogan</label>
          <input
            type="text"
            value={form.slogan}
            onChange={(e) => setForm({ ...form, slogan: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Descrição da página inicial
          </label>
          <textarea
            rows={2}
            value={form.hero_description}
            onChange={(e) => setForm({ ...form, hero_description: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Fotografia principal da equipa (Início)
            </label>
            {form.hero_image_url && (
              <div className="mb-2 h-28 rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                <SafeImage
                  src={form.hero_image_url}
                  alt="Fotografia principal"
                  fallbackTitle={form.name}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => void handleUploadField('hero_image_url', e)}
              className="text-xs mb-1"
            />
            {uploadingField === 'hero_image_url' && (
              <p className="text-[11px] text-[#EA580C] font-medium">A carregar e publicar...</p>
            )}
            <input
              type="text"
              value={form.hero_image_url}
              onChange={(e) => setForm({ ...form, hero_image_url: e.target.value })}
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Fotografia institucional
            </label>
            {form.institutional_image_url && (
              <div className="mb-2 h-28 rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                <SafeImage
                  src={form.institutional_image_url}
                  alt="Fotografia institucional"
                  fallbackTitle={form.name}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => void handleUploadField('institutional_image_url', e)}
              className="text-xs mb-1"
            />
            {uploadingField === 'institutional_image_url' && (
              <p className="text-[11px] text-[#EA580C] font-medium">A carregar e publicar...</p>
            )}
            <input
              type="text"
              value={form.institutional_image_url}
              onChange={(e) => setForm({ ...form, institutional_image_url: e.target.value })}
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-sm font-bold text-[#0B1F3A]">
          Apresentação Institucional, Missão, Visão e Valores
        </h3>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Título da secção institucional
          </label>
          <input
            type="text"
            value={form.institutional_title}
            onChange={(e) => setForm({ ...form, institutional_title: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Texto de apresentação institucional
          </label>
          <textarea
            rows={3}
            value={form.institutional_text}
            onChange={(e) => setForm({ ...form, institutional_text: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Missão</label>
            <textarea
              rows={3}
              value={form.mission}
              onChange={(e) => setForm({ ...form, mission: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Visão</label>
            <textarea
              rows={3}
              value={form.vision}
              onChange={(e) => setForm({ ...form, vision: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Valores</label>
            <textarea
              rows={3}
              value={form.values_text}
              onChange={(e) => setForm({ ...form, values_text: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-sm font-bold text-[#0B1F3A]">
          Contactos Oficiais, Google Maps e Redes Sociais
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Telefone oficial</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Telefone adicional (chamadas)
            </label>
            <input
              type="text"
              value={form.secondary_phone}
              onChange={(e) => setForm({ ...form, secondary_phone: e.target.value })}
              placeholder="+244 9XX XXX XXX"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp</label>
            <input
              type="text"
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
            <label className="flex items-center gap-1.5 text-[11px] text-slate-600 mt-1.5">
              <input
                type="checkbox"
                checked={Boolean(form.whatsapp_confirmed)}
                onChange={(e) =>
                  setForm({ ...form, whatsapp_confirmed: e.target.checked ? 1 : 0 })
                }
              />
              WhatsApp oficial confirmado pela empresa
            </label>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              E-mail comercial
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Endereço completo</label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Link Google Maps
            </label>
            <input
              type="text"
              value={form.google_maps_url}
              onChange={(e) => setForm({ ...form, google_maps_url: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              URL de incorporação (Google Maps Embed)
            </label>
            <input
              type="text"
              value={form.google_maps_embed}
              onChange={(e) => setForm({ ...form, google_maps_embed: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Facebook</label>
            <input
              type="text"
              value={form.facebook_url}
              onChange={(e) => setForm({ ...form, facebook_url: e.target.value })}
              placeholder="https://facebook.com/..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Instagram</label>
            <input
              type="text"
              value={form.instagram_url}
              onChange={(e) => setForm({ ...form, instagram_url: e.target.value })}
              placeholder="https://instagram.com/..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">LinkedIn</label>
            <input
              type="text"
              value={form.linkedin_url}
              onChange={(e) => setForm({ ...form, linkedin_url: e.target.value })}
              placeholder="https://linkedin.com/..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving || Boolean(uploadingField)}
          className="px-6 py-2.5 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg"
        >
          {saving ? 'A guardar...' : 'Guardar Alterações'}
        </button>
      </div>
    </form>
  );
}
