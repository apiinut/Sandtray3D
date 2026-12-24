import { useState } from 'react';
import { Loader2, Lock, ShieldCheck, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface AdminAuthModalProps {
  onAuthenticated: (password: string) => void;
  onClose: () => void;
}

export function AdminAuthModal({ onAuthenticated, onClose }: AdminAuthModalProps) {
  const { t } = useLanguage();
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = password.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        if (res.status === 401) {
          setError(t.adminInvalidPassword);
        } else if (res.status === 503) {
          setError(t.adminNotConfigured);
        } else {
          setError(data.error || t.adminAuthFailed);
        }
        return;
      }
      onAuthenticated(trimmed);
    } catch {
      setError(t.adminAuthFailed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-stone-300/90 bg-white/95 shadow-2xl ring-1 ring-black/5 backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-stone-200/70 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-800">{t.adminModeTitle}</h2>
              <p className="text-[11px] text-stone-500">{t.adminModeSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 p-5">
          <label className="flex flex-col gap-1.5 text-xs font-medium text-stone-700">
            <span>{t.adminPasswordLabel}</span>
            <div className="relative flex items-center">
              <Lock className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-stone-400" />
              <input
                type="password"
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.adminPasswordPlaceholder}
                className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-xs text-stone-800 outline-none transition-colors focus:border-amber-500 focus:bg-white"
              />
            </div>
          </label>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={loading || !password.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{t.adminUnlock}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
