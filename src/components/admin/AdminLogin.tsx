import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { AdminModuleKey, UserRole } from '../../types.ts';
import { apiRequest } from '../../utils/api.ts';
import { BrandMark } from '../BrandMark.tsx';

export interface LoggedInUser {
  id: number;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  allowedModules: AdminModuleKey[];
}

interface AdminLoginProps {
  companyName: string;
  logoUrl?: string;
  onAuthenticated: (token: string, user: LoggedInUser, oneTimeRecoveryCode?: string) => void;
  onBackPublic: () => void;
}

export function AdminLogin({
  companyName,
  logoUrl,
  onAuthenticated,
  onBackPublic,
}: AdminLoginProps) {
  const [mode, setMode] = useState<'loading' | 'setup' | 'login' | 'recover'>('loading');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Setup fields (First-run Admin Principal)
  const [setupName, setSetupName] = useState('');
  const [setupUsername, setSetupUsername] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');

  // Recover fields
  const [recoverIdentifier, setRecoverIdentifier] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRecoveryOut, setNewRecoveryOut] = useState('');

  useEffect(() => {
    apiRequest<{ needsSetup: boolean }>('/api/auth/status')
      .then((res) => {
        setMode(res.needsSetup ? 'setup' : 'login');
      })
      .catch(() => {
        setMode('login');
      });
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    try {
      setSubmitting(true);
      const res = await apiRequest<{ token: string; user: LoggedInUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao iniciar sessão.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (setupPassword.length < 8) {
      setError('A palavra-passe deve ter pelo menos 8 caracteres.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setError('As palavras-passe não coincidem.');
      return;
    }
    try {
      setSubmitting(true);
      const res = await apiRequest<{
        token: string;
        recoveryCode: string;
        user: LoggedInUser;
      }>('/api/auth/setup', {
        method: 'POST',
        body: JSON.stringify({
          name: setupName,
          username: setupUsername,
          email: setupEmail,
          password: setupPassword,
        }),
      });
      onAuthenticated(res.token, res.user, res.recoveryCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro na configuração inicial.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecover = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setNewRecoveryOut('');
    try {
      setSubmitting(true);
      const res = await apiRequest<{ message: string; newRecoveryCode: string }>(
        '/api/auth/recover',
        {
          method: 'POST',
          body: JSON.stringify({
            identifier: recoverIdentifier,
            recoveryCode,
            newPassword,
          }),
        }
      );
      setInfo(res.message);
      setNewRecoveryOut(res.newRecoveryCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao recuperar acesso.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1F3A] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="px-6 sm:px-8 pt-8 pb-6 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-3 mb-4">
            <BrandMark logoUrl={logoUrl} size="md" />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#0B1F3A] truncate">
                {companyName}
              </p>
              <p className="text-xs text-[#EA580C] font-semibold">
                Área Administrativa Protegida
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-600">
            {mode === 'setup'
              ? 'Primeiro acesso: configure a conta de Administrador Principal.'
              : mode === 'recover'
              ? 'Redefinição segura de palavra-passe com código de recuperação.'
              : 'Acesso restrito a utilizadores autorizados.'}
          </p>
        </div>

        <div className="p-6 sm:p-8">
          {mode === 'loading' && (
            <div className="py-10 text-center text-sm text-slate-600">
              A verificar estado de segurança...
            </div>
          )}

          {mode === 'setup' && (
            <form onSubmit={handleSetup} className="space-y-4">
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  Este formulário é único e será bloqueado permanentemente após criar o Administrador
                  Principal.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nome completo *
                </label>
                <input
                  type="text"
                  required
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  placeholder="Ex: Direção SOLOMART"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Utilizador *
                  </label>
                  <input
                    type="text"
                    required
                    value={setupUsername}
                    onChange={(e) => setSetupUsername(e.target.value)}
                    placeholder="admin.solomart"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail *</label>
                  <input
                    type="email"
                    required
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    placeholder="admin@solomart.ao"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Palavra-passe (mín. 8 caracteres) *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={setupPassword}
                  onChange={(e) => setSetupPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirmar palavra-passe *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={setupConfirm}
                  onChange={(e) => setSetupConfirm(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
                />
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                {submitting ? 'A configurar...' : 'Criar Administrador e Entrar'}
              </button>
            </form>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  E-mail ou nome de utilizador
                </label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="utilizador@solomart.ao"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Palavra-passe
                </label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
                />
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-[#0B1F3A] hover:bg-[#132F54] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                {submitting ? 'A validar sessão...' : 'Iniciar Sessão'}
              </button>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('recover');
                  }}
                  className="text-xs font-semibold text-[#EA580C] hover:underline"
                >
                  Recuperar palavra-passe
                </button>
              </div>
            </form>
          )}

          {mode === 'recover' && (
            <form onSubmit={handleRecover} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  E-mail ou utilizador
                </label>
                <input
                  type="text"
                  required
                  value={recoverIdentifier}
                  onChange={(e) => setRecoverIdentifier(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Código de recuperação pessoal
                </label>
                <input
                  type="text"
                  required
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  placeholder="XXXX-XXXX-XXXX"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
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
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
                />
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                  {error}
                </div>
              )}

              {info && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1">
                  <p className="font-semibold">{info}</p>
                  {newRecoveryOut && (
                    <p className="font-mono font-bold text-[#0B1F3A]">
                      Novo código: {newRecoveryOut}
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                {submitting ? 'A redefinir...' : 'Redefinir Palavra-passe'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setError('');
                  setInfo('');
                  setMode('login');
                }}
                className="w-full text-center text-xs font-semibold text-slate-600 hover:text-[#0B1F3A]"
              >
                Voltar ao login
              </button>
            </form>
          )}
        </div>

        <div className="px-6 sm:px-8 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={onBackPublic}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B1F3A]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar ao Website Público
          </button>
          <span className="text-[11px] text-slate-400">Sessão Protegida</span>
        </div>
      </div>
    </div>
  );
}
