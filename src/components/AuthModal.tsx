import { useState } from 'react';
import { X, Mail, Lock, User as UserIcon, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { getSaasT } from '../lib/saasI18n';

interface Props {
  onClose: () => void;
  defaultMode?: 'login' | 'signup';
}

export function AuthModal({ onClose, defaultMode = 'login' }: Props) {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail } = useAuth();
  const { lang } = useApp();
  const tr = getSaasT(lang).auth;

  const [mode, setMode] = useState<'login' | 'signup'>(defaultMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email.trim(), password);
      } else {
        if (password.length < 6) {
          throw new Error(tr.passwordMinError);
        }
        await signUpWithEmail(name.trim(), email.trim(), password);
      }
      onClose();
    } catch (err) {
      setError((err as Error).message || tr.authFailed);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      onClose();
    } catch (err) {
      setError((err as Error).message || tr.googleFailed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 backdrop-blur-sm p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="card max-w-md w-full animate-fade-up overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-primary-600/10 text-primary-600 grid place-items-center">
              <Sparkles size={16} />
            </span>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {mode === 'login' ? tr.signIn : tr.createFreeAccount}
            </h2>
          </div>
          <button onClick={onClose} className="btn-ghost w-8 h-8 !p-0">
            <X size={18} />
          </button>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
            {tr.subtitle}
          </p>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="btn-secondary w-full h-11 text-sm font-semibold mb-4"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : tr.continueGoogle}
          </button>

          <div className="relative my-4 text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200 dark:border-slate-800" />
            </div>
            <span className="relative px-3 bg-white dark:bg-slate-900 text-xs text-slate-400">
              {tr.orEmail}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'signup' && (
              <div>
                <label className="label text-xs">{tr.fullName}</label>
                <div className="relative">
                  <UserIcon size={15} className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={tr.namePlaceholder}
                    className="input ps-9 h-10 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="label text-xs">{tr.email}</label>
              <div className="relative">
                <Mail size={15} className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="input ps-9 h-10 text-sm"
                  dir="ltr"
                />
              </div>
            </div>

            <div>
              <label className="label text-xs">{tr.password}</label>
              <div className="relative">
                <Lock size={15} className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input ps-9 h-10 text-sm"
                  dir="ltr"
                />
              </div>
            </div>

            {error && (
              <div className="p-2.5 rounded-lg bg-error-500/10 border border-error-500/20 text-xs text-error-600 flex items-start gap-2">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full h-11 text-sm">
              {loading ? <Loader2 size={16} className="animate-spin" /> : mode === 'login' ? tr.signIn : tr.createAccountBtn}
            </button>
          </form>

          <div className="mt-4 text-center text-xs text-slate-500">
            {mode === 'login' ? (
              <>
                {tr.noAccount}{' '}
                <button
                  type="button"
                  onClick={() => { setMode('signup'); setError(null); }}
                  className="text-primary-600 font-semibold hover:underline"
                >
                  {tr.signUpFree}
                </button>
              </>
            ) : (
              <>
                {tr.haveAccount}{' '}
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(null); }}
                  className="text-primary-600 font-semibold hover:underline"
                >
                  {tr.signIn}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}