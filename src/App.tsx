import { useEffect, useState } from 'react';
import { AdminLayout } from './components/admin/AdminLayout.tsx';
import { AdminLogin, type LoggedInUser } from './components/admin/AdminLogin.tsx';
import { PublicSite } from './components/PublicSite.tsx';
import type { CompanySettings, PublicBootstrapData } from './types.ts';
import { apiRequest } from './utils/api.ts';

export default function App() {
  const [route, setRoute] = useState<'public' | 'admin'>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'public'
  );

  // Session token kept strictly in React memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<LoggedInUser | null>(null);
  const [initialRecoveryCode, setInitialRecoveryCode] = useState<string | undefined>(undefined);
  const [companyMeta, setCompanyMeta] = useState<CompanySettings | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(window.location.pathname.startsWith('/admin') ? 'admin' : 'public');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    apiRequest<PublicBootstrapData>('/api/public/bootstrap')
      .then((res) => setCompanyMeta(res.company))
      .catch(() => {});
  }, [route]);

  const navigateTo = (target: 'public' | 'admin') => {
    const nextPath = target === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleAuthenticated = (
    token: string,
    user: LoggedInUser,
    oneTimeRecoveryCode?: string
  ) => {
    setAuthToken(token);
    setAuthUser(user);
    setInitialRecoveryCode(oneTimeRecoveryCode);
  };

  const handleLogout = async () => {
    if (authToken) {
      try {
        await apiRequest('/api/auth/logout', { method: 'POST' }, authToken);
      } catch {
        // ignore network errors on logout
      }
    }
    setAuthToken(null);
    setAuthUser(null);
    setInitialRecoveryCode(undefined);
  };

  if (route === 'admin') {
    if (!authToken || !authUser) {
      return (
        <AdminLogin
          companyName={companyMeta?.name || 'SOLOMART COMERCIAL (SU), LDA'}
          logoUrl={companyMeta?.logo_url || '/assets/aistudio/IMG-20261204-WA0002_0b050d1e.jpg'}
          onAuthenticated={handleAuthenticated}
          onBackPublic={() => navigateTo('public')}
        />
      );
    }

    const fallbackCompany: CompanySettings = companyMeta || {
      id: 1,
      name: 'SOLOMART COMERCIAL (SU), LDA',
      logo_url: '/assets/aistudio/IMG-20261204-WA0002_0b050d1e.jpg',
      slogan: 'Construímos soluções, transportamos oportunidades e fornecemos qualidade.',
      hero_description: '',
      hero_image_url: '/assets/aistudio/IMG-20261205-WA0000_c4f0ec83.jpg',
      institutional_title: '',
      institutional_text: '',
      institutional_image_url: '',
      mission: '',
      vision: '',
      values_text: '',
      phone: '+244 956 475 088',
      secondary_phone: '+244 956 473 262',
      whatsapp: '+244 956 475 088',
      whatsapp_confirmed: 0,
      email: 'echloenathan@outlook.com',
      address: 'Luanda, Angola',
      google_maps_url: '',
      google_maps_embed: '',
      facebook_url: '',
      instagram_url: '',
      linkedin_url: '',
      updated_at: '',
    };

    return (
      <AdminLayout
        token={authToken}
        user={authUser}
        company={fallbackCompany}
        initialRecoveryCode={initialRecoveryCode}
        onCompanyUpdated={(updated) => setCompanyMeta(updated)}
        onLogout={() => void handleLogout()}
        onBackPublic={() => navigateTo('public')}
      />
    );
  }

  return <PublicSite onNavigateAdmin={() => navigateTo('admin')} />;
}
