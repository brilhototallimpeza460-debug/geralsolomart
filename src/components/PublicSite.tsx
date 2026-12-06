import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  Mail,
  MapPin,
  Maximize2,
  Menu,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { GalleryItem, PublicBootstrapData } from '../types.ts';
import { apiRequest } from '../utils/api.ts';
import { BrandMark, SafeImage } from './BrandMark.tsx';

interface PublicSiteProps {
  onNavigateAdmin: () => void;
}

const DIFFERENTIALS = [
  {
    num: '01.',
    title: 'Experiência e conhecimento técnico',
    text: 'Equipa multidisciplinar qualificada em engenharia civil, logística pesada, aprovisionamento técnico e sistemas hidráulicos.',
  },
  {
    num: '02.',
    title: 'Capacidade de resposta operacional',
    text: 'Mobilização ágil de meios humanos, equipamentos e frota para responder a solicitações urgentes e contratos contínuos.',
  },
  {
    num: '03.',
    title: 'Compromisso com os clientes',
    text: 'Acompanhamento próximo desde o levantamento inicial até à entrega final, com comunicação transparente.',
  },
  {
    num: '04.',
    title: 'Qualidade técnica dos materiais e equipamentos',
    text: 'Seleção rigorosa de fornecedores certificados, materiais estruturais e componentes hidráulicos de longa durabilidade.',
  },
  {
    num: '05.',
    title: 'Segurança e responsabilidade',
    text: 'Cumprimento estrito das normas de segurança em obra, transporte rodoviário controlado e proteção operacional.',
  },
  {
    num: '06.',
    title: 'Cumprimento dos prazos',
    text: 'Planeamento detalhado de cronogramas e rotas para assegurar entregas pontuais sem comprometer a qualidade.',
  },
];

export function PublicSite({ onNavigateAdmin }: PublicSiteProps) {
  const [data, setData] = useState<PublicBootstrapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Gallery filter & lightbox
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);

  // Quote Form State
  const [quoteForm, setQuoteForm] = useState({
    full_name: '',
    company_name: '',
    phone: '',
    email: '',
    service_name: '',
    description: '',
    location: '',
    additional_message: '',
  });
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [quoteSuccessId, setQuoteSuccessId] = useState<number | null>(null);

  const loadPublicData = async () => {
    try {
      setLoading(true);
      const res = await apiRequest<PublicBootstrapData>('/api/public/bootstrap');
      setData(res);
      if (res.services.length > 0 && !quoteForm.service_name) {
        setQuoteForm((prev) => ({ ...prev, service_name: res.services[0].title }));
      }
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Não foi possível carregar os dados.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPublicData();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxItem(null);
        setMobileMenuOpen(false);
        setQuoteModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filteredGallery = useMemo(() => {
    if (!data) return [];
    if (selectedCategory === 'Todos') return data.gallery;
    return data.gallery.filter((item) => item.category === selectedCategory);
  }, [data, selectedCategory]);

  const handleRequestQuoteForService = (serviceHint?: string) => {
    let resolvedService =
      data?.services[0]?.title || 'Solução Integrada / Outro';

    if (serviceHint && data?.services.length) {
      const normalized = serviceHint.trim().toLowerCase();
      const matched = data.services.find((s) => {
        const titleLower = s.title.toLowerCase();
        const catLower = s.category.toLowerCase();
        return (
          titleLower === normalized ||
          catLower === normalized ||
          titleLower.includes(normalized) ||
          normalized.includes(catLower)
        );
      });
      resolvedService = matched ? matched.title : 'Solução Integrada / Outro';
    } else if (quoteForm.service_name) {
      resolvedService = quoteForm.service_name;
    }

    setQuoteForm((prev) => ({
      ...prev,
      service_name: resolvedService,
    }));
    setQuoteError('');
    setQuoteSuccessId(null);
    setLightboxItem(null);
    setMobileMenuOpen(false);
    setQuoteModalOpen(true);
  };

  const handleQuoteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setQuoteError('');
    setQuoteSuccessId(null);

    if (!quoteForm.full_name.trim() || !quoteForm.phone.trim() || !quoteForm.service_name.trim()) {
      setQuoteError('Preencha Nome completo, Telefone e Serviço pretendido.');
      return;
    }

    try {
      setQuoteSubmitting(true);
      const res = await apiRequest<{ id: number }>('/api/public/quotes', {
        method: 'POST',
        body: JSON.stringify(quoteForm),
      });
      setQuoteSuccessId(res.id);
    } catch (err) {
      setQuoteError(err instanceof Error ? err.message : 'Erro ao enviar pedido de orçamento.');
    } finally {
      setQuoteSubmitting(false);
    }
  };

  const buildWhatsAppLink = () => {
    const rawNum = (data?.company.whatsapp || '+244956475088').replace(/\D/g, '');
    const lines = [
      `Olá ${data?.company.name || 'SOLOMART COMERCIAL (SU), LDA'}, gostaria de solicitar um orçamento:`,
      `• Nome: ${quoteForm.full_name || 'Não indicado'}`,
      quoteForm.company_name ? `• Empresa: ${quoteForm.company_name}` : '',
      `• Telefone: ${quoteForm.phone || 'Não indicado'}`,
      quoteForm.email ? `• E-mail: ${quoteForm.email}` : '',
      `• Serviço: ${quoteForm.service_name || 'Geral'}`,
      quoteForm.location ? `• Localização: ${quoteForm.location}` : '',
      quoteForm.description ? `• Descrição: ${quoteForm.description}` : '',
      quoteForm.additional_message ? `• Observações: ${quoteForm.additional_message}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    return `https://wa.me/${rawNum}?text=${encodeURIComponent(lines)}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-[#0B1F3A] border-t-[#EA580C] rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-600 font-medium">A carregar SOLOMART COMERCIAL...</p>
        </div>
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <p className="text-base font-semibold text-slate-900">Ligação indisponível</p>
          <p className="text-sm text-slate-600">{loadError || 'Erro ao carregar conteúdo.'}</p>
          <button
            onClick={() => void loadPublicData()}
            className="px-5 py-2.5 bg-[#0B1F3A] text-white text-sm font-medium rounded-lg hover:bg-[#132F54] transition-colors"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  const { company, services, galleryCategories, projects } = data;
  const whatsappClean = (company.whatsapp || '+244956475088').replace(/\D/g, '');

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* =====================================================================
          1. CABEÇALHO (3-Zone Top Bar Contract, single-row, responsive drawer)
         ===================================================================== */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Logo + Single-line Wordmark */}
          <a
            href="#inicio"
            className="flex items-center gap-3 min-w-0 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] rounded-lg"
          >
            <BrandMark logoUrl={company.logo_url} size="sm" />
            <span className="font-display text-base font-extrabold tracking-tight text-[#0B1F3A] sm:hidden">
              SOLOMART
            </span>
            <span className="hidden sm:inline font-display text-sm lg:text-base font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap">
              {company.name}
            </span>
          </a>

          {/* Zone 2: Desktop Navigation Links */}
          <nav
            aria-label="Navegação principal"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-700"
          >
            <a
              href="#inicio"
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Início
            </a>
            <a
              href="#sobre-nos"
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Sobre Nós
            </a>
            <a
              href="#servicos"
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Serviços
            </a>
            <a
              href="#galeria"
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Galeria
            </a>
            <a
              href="#contactos"
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Contactos
            </a>
          </nav>

          {/* Zone 3: Single Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleRequestQuoteForService()}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1F3A]"
            >
              Solicitar Orçamento
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 text-[#0B1F3A] hover:bg-slate-50 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-1">
            {[
              { label: 'Início', href: '#inicio' },
              { label: 'Sobre Nós', href: '#sobre-nos' },
              { label: 'Serviços', href: '#servicos' },
              { label: 'Galeria', href: '#galeria' },
              { label: 'Contactos', href: '#contactos' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-3 text-base font-medium text-slate-800 hover:bg-slate-50 rounded-lg"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => handleRequestQuoteForService()}
              className="mt-2 block w-full text-center px-4 py-3 text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg"
            >
              Solicitar Orçamento
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* ===================================================================
            2. PÁGINA INICIAL (HERO SECTION — FULL-BLEED TEAM PHOTO + NAVY SCRIM)
           =================================================================== */}
        <section id="inicio" className="bg-[#0B1F3A] text-white overflow-hidden">
          <div className="relative overflow-hidden">
            <SafeImage
              src={company.hero_image_url}
              alt={`Equipa oficial da ${company.name}`}
              fallbackTitle={company.name}
              className="absolute inset-0 w-full h-full object-cover object-top"
            />
            <div
              className="absolute inset-0 bg-gradient-to-b from-[#0B1F3A]/75 via-[#0B1F3A]/80 to-[#0B1F3A]/95"
              aria-hidden="true"
            />

            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 lg:py-20">
              <div className="max-w-3xl space-y-5">
                <p className="text-xs sm:text-sm font-semibold text-amber-400">
                  Luanda, Angola · Particulares, Empresas e Instituições
                </p>

                <h1 className="font-display text-[clamp(2.15rem,4.2vw,3.6rem)] font-extrabold tracking-tight leading-[1.08] text-white [text-wrap:balance]">
                  {company.name}
                </h1>

                <div className="w-24 h-1 bg-[#F59E0B] rounded-full" aria-hidden="true" />

                <p className="text-lg sm:text-2xl font-bold text-white leading-snug max-w-2xl">
                  {company.slogan}
                </p>

                <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
                  {company.hero_description}
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <a
                    href="#servicos"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-bold text-[#0B1F3A] bg-[#F59E0B] hover:bg-[#D97706] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Conheça os nossos serviços
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleRequestQuoteForService()}
                    className="inline-flex items-center justify-center px-6 py-3.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/30 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Solicite um orçamento
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 lg:pb-20">
            {/* Serviços e Fotos em Destaque logo no Início */}
            <div className="pt-8 border-t border-white/15 space-y-8">
              <div>
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div>
                    <p className="text-xs font-semibold text-amber-400">Os Nossos Serviços</p>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                      Áreas de Atuação SOLOMART
                    </h2>
                  </div>
                  <a
                    href="#servicos"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap"
                  >
                    Ver todos os serviços
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {services.slice(0, 4).map((srv, idx) => (
                    <div
                      key={srv.id}
                      className="group rounded-xl overflow-hidden bg-[#0F294D]/90 border border-white/15 flex flex-col justify-between transition-colors hover:border-amber-400/60"
                    >
                      <a href="#servicos" className="block">
                        <div className="aspect-[16/10] w-full bg-[#071529] overflow-hidden">
                          <SafeImage
                            src={srv.image_url}
                            alt={srv.title}
                            fallbackTitle={srv.title}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        </div>
                        <div className="p-4 space-y-1.5">
                          <p className="text-[11px] font-mono text-amber-400">
                            {String(idx + 1).padStart(2, '0')}. · {srv.category}
                          </p>
                          <p className="font-display text-sm font-bold text-white group-hover:text-amber-300 transition-colors">
                            {srv.title}
                          </p>
                          <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                            {srv.short_description}
                          </p>
                        </div>
                      </a>
                      <div className="px-4 pb-4">
                        <button
                          type="button"
                          onClick={() => handleRequestQuoteForService(srv.title)}
                          className="w-full py-2 px-3 bg-white/10 hover:bg-[#EA580C] text-white text-xs font-semibold rounded-lg transition-colors"
                        >
                          Solicitar Orçamento
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {data.gallery.length > 0 && (
                <div className="pt-6 border-t border-white/15">
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <div>
                      <p className="text-xs font-semibold text-amber-400">Registo Recente</p>
                      <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                        Fotografias e Trabalhos Publicados
                      </h2>
                    </div>
                    <a
                      href="#galeria"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap"
                    >
                      Ver galeria
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    {data.gallery.slice(0, 4).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setLightboxItem(item)}
                        className="group text-left rounded-xl overflow-hidden bg-[#0F294D]/80 border border-white/15 hover:border-amber-400/60 transition-colors flex flex-col"
                      >
                        <div className="aspect-[16/10] w-full bg-slate-900 overflow-hidden relative">
                          {item.media_type === 'video' ? (
                            <video
                              src={item.media_url}
                              muted
                              preload="metadata"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <SafeImage
                              src={item.media_url}
                              alt={item.title}
                              fallbackTitle={item.title}
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                            />
                          )}
                        </div>
                        <div className="p-3 space-y-0.5">
                          <p className="text-[11px] text-amber-400 font-medium truncate">
                            {item.category}
                          </p>
                          <p className="text-xs font-semibold text-white line-clamp-1">
                            {item.title}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ===================================================================
            3. ÁREAS DE ATUAÇÃO (SERVIÇOS DINÂMICOS DA BASE DE DADOS)
           =================================================================== */}
        <section id="servicos" className="py-16 lg:py-24 bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <p className="text-sm font-semibold text-[#EA580C] mb-2">Áreas de Atuação</p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#0B1F3A] [text-wrap:balance]">
                Soluções técnicas e operacionais para cada fase do seu projeto
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {services.map((service, index) => (
                <article
                  key={service.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                    <SafeImage
                      src={service.image_url}
                      alt={service.title}
                      fallbackTitle={service.title}
                      className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-5">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                        <span className="font-mono text-[#EA580C]">
                          {String(index + 1).padStart(2, '0')}.
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{service.category}</span>
                      </div>
                      <h3 className="font-display text-xl font-bold text-[#0B1F3A]">
                        {service.title}
                      </h3>
                      <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                        {service.short_description}
                      </p>
                      {service.full_description &&
                        service.full_description !== service.short_description && (
                          <p className="text-sm text-slate-500 leading-relaxed">
                            {service.full_description}
                          </p>
                        )}
                    </div>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => handleRequestQuoteForService(service.title)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#EA580C] rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Solicitar Orçamento
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ===================================================================
            4. APRESENTAÇÃO INSTITUCIONAL & PROJETOS PUBLICADOS
           =================================================================== */}
        <section id="sobre-nos" className="py-16 lg:py-24 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex">
                <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[280px]">
                  <SafeImage
                    src={company.institutional_image_url}
                    alt={company.institutional_title}
                    fallbackTitle={company.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                <p className="text-sm font-semibold text-[#EA580C]">Apresentação Institucional</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A] [text-wrap:balance]">
                  {company.institutional_title}
                </h2>
                <p className="text-base text-slate-700 leading-relaxed">
                  {company.institutional_text}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200">
                  <div className="pt-3">
                    <p className="text-xs font-semibold text-[#0B1F3A] mb-1">Clientes Particulares</p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Obras residenciais, remodelações e fornecimentos com acompanhamento direto.
                    </p>
                  </div>
                  <div className="pt-3">
                    <p className="text-xs font-semibold text-[#0B1F3A] mb-1">Empresas Privadas</p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Infraestruturas comerciais, transporte de cargas e abastecimento contínuo.
                    </p>
                  </div>
                  <div className="pt-3">
                    <p className="text-xs font-semibold text-[#0B1F3A] mb-1">Instituições Públicas</p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Capacidade técnica, conformidade documental e rigor nos prazos contratuais.
                    </p>
                  </div>
                </div>

                {/* Missão, Visão, Valores */}
                <div className="grid grid-cols-1 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-5">
                  <div>
                    <h3 className="text-xs font-bold text-[#0B1F3A] mb-1">Missão</h3>
                    <p className="text-sm text-slate-600">{company.mission}</p>
                  </div>
                  <div className="border-t border-slate-200 pt-3">
                    <h3 className="text-xs font-bold text-[#0B1F3A] mb-1">Visão</h3>
                    <p className="text-sm text-slate-600">{company.vision}</p>
                  </div>
                  <div className="border-t border-slate-200 pt-3">
                    <h3 className="text-xs font-bold text-[#0B1F3A] mb-1">Valores</h3>
                    <p className="text-sm text-slate-600">{company.values_text}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Projetos e Obras Publicados pelo Administrador */}
            {projects.length > 0 && (
              <div className="pt-12 border-t border-slate-200">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                  <div>
                    <p className="text-sm font-semibold text-[#EA580C] mb-1">Portefólio Operacional</p>
                    <h3 className="font-display text-2xl font-bold text-[#0B1F3A]">
                      Projetos e Obras em Destaque
                    </h3>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {projects.map((proj) => (
                    <article
                      key={proj.id}
                      className="border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col"
                    >
                      <div className="aspect-[4/3] bg-slate-100">
                        <SafeImage
                          src={proj.image_url}
                          alt={proj.title}
                          fallbackTitle={proj.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span>{proj.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#0B1F3A]">{proj.status}</span>
                          </div>
                          <h4 className="font-display text-base font-bold text-[#0B1F3A]">
                            {proj.title}
                          </h4>
                          {proj.location && (
                            <p className="text-xs text-slate-500 flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                              {proj.location}
                            </p>
                          )}
                          {proj.description && (
                            <p className="text-sm text-slate-600 line-clamp-3">{proj.description}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRequestQuoteForService(proj.category || 'Construção Civil')}
                          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C] hover:text-[#C2410C]"
                        >
                          Solicitar projeto semelhante
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
            {/* Empresas Clientes da SOLOMART */}
            {data.publicClients && data.publicClients.length > 0 && (
              <div className="pt-12 border-t border-slate-200">
                <div className="max-w-2xl mb-8">
                  <p className="text-sm font-semibold text-[#EA580C] mb-1">
                    Empresas Clientes
                  </p>
                  <h3 className="font-display text-2xl font-bold text-[#0B1F3A]">
                    Organizações que confiam nos serviços da {company.name}
                  </h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
                  {data.publicClients.map((client) => (
                    <div
                      key={client.id}
                      className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col items-center justify-between gap-3 hover:border-slate-300 transition-colors"
                    >
                      <div className="h-24 w-full flex items-center justify-center rounded-lg overflow-hidden bg-white p-2">
                        <SafeImage
                          src={client.logo_url}
                          alt={client.company || client.name}
                          fallbackTitle={client.company || client.name}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <p className="text-xs sm:text-sm font-bold text-[#0B1F3A] text-center">
                        {client.company || client.name}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ===================================================================
            5. DIFERENCIAIS EMPRESARIAIS
           =================================================================== */}
        <section className="py-16 lg:py-20 bg-[#0B1F3A] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <p className="text-sm font-semibold text-orange-400 mb-2">Diferenciais Empresariais</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                Por que empresas e instituições confiam na {company.name}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {DIFFERENTIALS.map((item) => (
                <div
                  key={item.num}
                  className="p-6 rounded-xl bg-white/5 border border-white/10 space-y-2.5"
                >
                  <p className="font-mono text-sm font-semibold text-orange-400">{item.num}</p>
                  <h3 className="font-display text-lg font-bold text-white">{item.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ===================================================================
            6. GALERIA PÚBLICA (FOTOS & VÍDEOS POR CATEGORIA + ECRÃ COMPLETO)
           =================================================================== */}
        <section id="galeria" className="py-16 lg:py-24 bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
              <div>
                <p className="text-sm font-semibold text-[#EA580C] mb-2">Galeria de Trabalhos</p>
                <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#0B1F3A]">
                  Registo de Projetos e Operações
                </h2>
              </div>

              {/* Segmented Category Filter Controls */}
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white border border-slate-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('Todos')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategory === 'Todos'
                      ? 'bg-[#0B1F3A] text-white'
                      : 'text-slate-600 hover:text-[#0B1F3A]'
                  }`}
                >
                  Todos
                </button>
                {galleryCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.name)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      selectedCategory === cat.name
                        ? 'bg-[#0B1F3A] text-white'
                        : 'text-slate-600 hover:text-[#0B1F3A]'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {filteredGallery.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                <p className="text-sm text-slate-600">
                  Nenhuma publicação disponível nesta categoria no momento.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredGallery.map((item) => (
                  <article
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-[4/3] bg-slate-900 overflow-hidden group">
                      {item.media_type === 'video' ? (
                        <video
                          src={item.media_url}
                          controls
                          preload="metadata"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <SafeImage
                          src={item.media_url}
                          alt={item.title}
                          fallbackTitle={item.title}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setLightboxItem(item)}
                        aria-label={`Visualizar ${item.title} em ecrã completo`}
                        className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0B1F3A]/85 hover:bg-[#EA580C] text-white text-xs font-medium rounded-md transition-colors"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        Ecrã completo
                      </button>
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-1.5">
                        <p className="text-xs text-slate-500 font-medium">{item.category}</p>
                        <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                          {item.title}
                        </h3>
                        {item.caption && (
                          <p className="text-sm text-slate-600 leading-relaxed">{item.caption}</p>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => setLightboxItem(item)}
                          className="text-xs font-semibold text-[#0B1F3A] hover:underline whitespace-nowrap"
                        >
                          Ver detalhes
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRequestQuoteForService(item.category)}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          Solicitar Orçamento
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ===================================================================
            7. CHAMADA PARA SOLICITAÇÃO DE ORÇAMENTO (ABRE FORMULÁRIO AO CLICAR)
           =================================================================== */}
        <section id="orcamento" className="py-14 lg:py-16 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-[#0B1F3A] text-white rounded-xl p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-2xl space-y-3">
                <p className="text-xs sm:text-sm font-semibold text-amber-400">
                  Orçamentos & Propostas Técnicas
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                  Precisa de executar uma obra, transportar cargas ou adquirir materiais?
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  Selecione o trabalho ou serviço pretendido para abrir o formulário de solicitação e
                  receber acompanhamento direto da equipa {company.name}.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => handleRequestQuoteForService()}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" />
                  Solicitar Trabalho / Serviço
                </button>
                <a
                  href={`https://wa.me/${whatsappClean}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-white/10 hover:bg-white/20 border border-white/25 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageSquare className="w-4 h-4" />
                  WhatsApp Direto
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ===================================================================
            8. CONTACTOS OFICIAIS E LOCALIZAÇÃO
           =================================================================== */}
        <section id="contactos" className="py-16 lg:py-20 bg-slate-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#EA580C] mb-2">Contactos Oficiais</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F3A] [text-wrap:balance]">
                Fale diretamente com a {company.name}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-2">
                Canais diretos de atendimento para obras, transporte de cargas, fornecimento de
                materiais e serviços hidráulicos.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {/* Card 1: Chamadas */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-lg bg-orange-50 text-[#EA580C] flex items-center justify-center">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Telefones para Chamada</p>
                    <div className="flex flex-col gap-1.5 mt-1.5">
                      <a
                        href={`tel:${company.phone.replace(/\s+/g, '')}`}
                        className="text-sm font-bold text-[#0B1F3A] hover:text-[#EA580C] transition-colors font-mono"
                      >
                        {company.phone}
                      </a>
                      {company.secondary_phone &&
                        company.secondary_phone.trim() !== company.phone.trim() && (
                          <a
                            href={`tel:${company.secondary_phone.replace(/\s+/g, '')}`}
                            className="text-sm font-bold text-[#0B1F3A] hover:text-[#EA580C] transition-colors font-mono"
                          >
                            {company.secondary_phone}
                          </a>
                        )}
                    </div>
                  </div>
                </div>
                <a
                  href={`tel:${company.phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C] hover:underline"
                >
                  Ligar agora
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>

              {/* Card 2: WhatsApp */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">WhatsApp Comercial</p>
                    <a
                      href={`https://wa.me/${whatsappClean}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 block text-sm font-bold text-[#0B1F3A] hover:text-emerald-700 transition-colors font-mono"
                    >
                      {company.whatsapp}
                    </a>
                  </div>
                </div>
                <a
                  href={`https://wa.me/${whatsappClean}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Conversar no WhatsApp
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              {/* Card 3: E-mail Comercial */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-lg bg-slate-100 text-[#0B1F3A] flex items-center justify-center">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">E-mail Comercial</p>
                    <a
                      href={`mailto:${company.email}`}
                      className="mt-1.5 block text-sm font-bold text-[#0B1F3A] hover:text-[#EA580C] transition-colors break-all"
                    >
                      {company.email}
                    </a>
                  </div>
                </div>
                <a
                  href={`mailto:${company.email}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1F3A] hover:underline"
                >
                  Enviar e-mail
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>

              {/* Card 4: Endereço & Redes */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-lg bg-orange-50 text-[#EA580C] flex items-center justify-center">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Localização</p>
                    <p className="mt-1.5 text-sm font-bold text-[#0B1F3A] leading-snug">
                      {company.address}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                  {company.google_maps_url && (
                    <a
                      href={company.google_maps_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#EA580C] hover:underline"
                    >
                      Google Maps
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {company.facebook_url && (
                    <a
                      href={company.facebook_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-600 hover:text-[#0B1F3A]"
                    >
                      Facebook
                    </a>
                  )}
                  {company.instagram_url && (
                    <a
                      href={company.instagram_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-600 hover:text-[#0B1F3A]"
                    >
                      Instagram
                    </a>
                  )}
                  {company.linkedin_url && (
                    <a
                      href={company.linkedin_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-600 hover:text-[#0B1F3A]"
                    >
                      LinkedIn
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Integrated Location & Map Card */}
            {company.google_maps_embed && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-4 bg-[#0B1F3A] text-white p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-amber-400">Presença Operacional</p>
                    <h3 className="font-display text-xl font-bold text-white">
                      {company.address}
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Atendemos clientes particulares, empresas privadas e instituições públicas com
                      equipas prontas para mobilização.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleRequestQuoteForService()}
                      className="px-4 py-2.5 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                    >
                      Solicitar Orçamento
                    </button>
                    {company.google_maps_url && (
                      <a
                        href={company.google_maps_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
                      >
                        Abrir Mapa
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
                <div className="lg:col-span-8 h-64 sm:h-72 lg:h-80 bg-slate-100">
                  <iframe
                    title={`Localização ${company.name}`}
                    src={company.google_maps_embed}
                    className="w-full h-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="bg-[#0B1F3A] text-slate-300 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <BrandMark logoUrl={company.logo_url} size="sm" darkBg />
            <div>
              <p className="font-display text-sm font-bold text-white">{company.name}</p>
              <p className="text-xs text-slate-400">
                © {new Date().getFullYear()} {company.name}. Todos os direitos reservados.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
            <a href="#inicio" className="hover:text-white transition-colors">
              Início
            </a>
            <a href="#sobre-nos" className="hover:text-white transition-colors">
              Sobre Nós
            </a>
            <a href="#servicos" className="hover:text-white transition-colors">
              Serviços
            </a>
            <a href="#galeria" className="hover:text-white transition-colors">
              Galeria
            </a>
            <button
              type="button"
              onClick={() => handleRequestQuoteForService()}
              className="hover:text-white transition-colors"
            >
              Orçamentos
            </button>
            <button
              type="button"
              onClick={onNavigateAdmin}
              className="inline-flex items-center gap-1.5 text-orange-400 hover:text-orange-300 font-semibold transition-colors"
            >
              <Building2 className="w-3.5 h-3.5" />
              Área Administrativa
            </button>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Quick-Contact Button */}
      <a
        href={`https://wa.me/${whatsappClean}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Falar pelo WhatsApp"
        title={`WhatsApp: ${company.whatsapp}`}
        className="fixed bottom-5 right-5 z-30 w-13 h-13 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white border-2 border-white shadow-lg flex items-center justify-center transition-transform hover:scale-105"
      >
        <MessageSquare className="w-6 h-6" />
      </a>

      {/* Lightbox Modal (Ecrã Completo) */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="max-w-5xl w-full bg-[#0B1F3A] border border-white/15 rounded-xl overflow-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <div className="min-w-0">
                <p className="text-xs text-orange-400 font-medium">{lightboxItem.category}</p>
                <h3 className="font-display text-base font-bold text-white truncate">
                  {lightboxItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="Fechar visualização"
                className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 bg-black flex items-center justify-center overflow-hidden min-h-[260px]">
              {lightboxItem.media_type === 'video' ? (
                <video
                  src={lightboxItem.media_url}
                  controls
                  autoPlay
                  className="max-h-[65vh] w-full object-contain"
                />
              ) : (
                <img
                  src={lightboxItem.media_url}
                  alt={lightboxItem.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[65vh] w-full object-contain"
                />
              )}
            </div>
            <div className="px-5 py-4 bg-[#0B1F3A] flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/10">
              <p className="text-sm text-slate-200">{lightboxItem.caption}</p>
              <button
                type="button"
                onClick={() => handleRequestQuoteForService(lightboxItem.category)}
                className="px-5 py-2.5 bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                Solicitar Orçamento
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Solicitação de Orçamento (Abre ao solicitar trabalho ou serviço) */}
      {quoteModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Solicitar Orçamento"
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          onClick={() => setQuoteModalOpen(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 bg-[#0B1F3A] text-white px-6 py-4 flex items-center justify-between gap-4 border-b border-white/10">
              <div>
                <p className="text-xs font-semibold text-amber-400">Solicitação de Trabalho / Serviço</p>
                <h3 className="font-display text-lg font-bold text-white">
                  Preencha os seus dados para orçamento
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQuoteModalOpen(false)}
                aria-label="Fechar formulário de orçamento"
                className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleQuoteSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nome completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={quoteForm.full_name}
                    onChange={(e) => setQuoteForm({ ...quoteForm, full_name: e.target.value })}
                    placeholder="Ex: António Manuel"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nome da empresa (opcional)
                  </label>
                  <input
                    type="text"
                    value={quoteForm.company_name}
                    onChange={(e) => setQuoteForm({ ...quoteForm, company_name: e.target.value })}
                    placeholder="Ex: Construtora Atlântico, Lda"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Número de telefone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={quoteForm.phone}
                    onChange={(e) => setQuoteForm({ ...quoteForm, phone: e.target.value })}
                    placeholder="+244 9XX XXX XXX"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    E-mail (opcional)
                  </label>
                  <input
                    type="email"
                    value={quoteForm.email}
                    onChange={(e) => setQuoteForm({ ...quoteForm, email: e.target.value })}
                    placeholder="nome@empresa.ao"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Serviço pretendido *
                  </label>
                  <select
                    required
                    value={quoteForm.service_name}
                    onChange={(e) => setQuoteForm({ ...quoteForm, service_name: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                  >
                    <option value="">Selecione um serviço</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.title}>
                        {s.title}
                      </option>
                    ))}
                    <option value="Solução Integrada / Outro">Solução Integrada / Outro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Localização do serviço
                  </label>
                  <input
                    type="text"
                    value={quoteForm.location}
                    onChange={(e) => setQuoteForm({ ...quoteForm, location: e.target.value })}
                    placeholder="Província / Município / Endereço"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Descrição do pedido
                </label>
                <textarea
                  rows={3}
                  value={quoteForm.description}
                  onChange={(e) => setQuoteForm({ ...quoteForm, description: e.target.value })}
                  placeholder="Descreva a obra, carga a transportar, materiais necessários ou sistema hidráulico..."
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mensagem adicional
                </label>
                <input
                  type="text"
                  value={quoteForm.additional_message}
                  onChange={(e) =>
                    setQuoteForm({ ...quoteForm, additional_message: e.target.value })
                  }
                  placeholder="Prazo pretendido, horário preferencial de contacto, etc."
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                />
              </div>

              <div className="flex items-start gap-2.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                <ShieldCheck className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
                <span>
                  O pedido é registado diretamente na administração da {company.name} e pode também
                  ser encaminhado de imediato pelo WhatsApp.
                </span>
              </div>

              {quoteError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                  {quoteError}
                </div>
              )}

              {quoteSuccessId !== null && (
                <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="text-xs text-emerald-900 space-y-1">
                    <p className="font-bold">
                      Pedido registado com sucesso — Referência #{quoteSuccessId}
                    </p>
                    <p>
                      Os dados foram encaminhados para a administração da {company.name}. Pode
                      também enviar o resumo imediato por WhatsApp.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setQuoteModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Fechar
                </button>
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={buildWhatsAppLink()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0B1F3A] hover:bg-[#132F54] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Encaminhar pelo WhatsApp
                  </a>
                  <button
                    type="submit"
                    disabled={quoteSubmitting}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    {quoteSubmitting ? 'A enviar pedido...' : 'Enviar Pedido de Orçamento'}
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
