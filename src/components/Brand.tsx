import { useEffect, useState } from 'react';
import { BookOpenCheck, Sun, Moon } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const { t } = useApp();
  const dim = size === 'sm' ? 28 : size === 'lg' ? 44 : 36;
  const text = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';
  return (
    <div className="flex items-center gap-2.5">
      <div
        className="relative grid place-items-center rounded-xl bg-gradient-to-br from-primary-600 to-violet-600 text-white shadow-glow"
        style={{ width: dim, height: dim }}
      >
        <BookOpenCheck size={dim * 0.55} strokeWidth={2.5} />
      </div>
      <span className={`font-extrabold tracking-tight ${text} text-slate-900 dark:text-white`}>{t.appName}</span>
    </div>
  );
}

export function ThemeToggle() {
  const { theme, toggleTheme } = useApp();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="w-9 h-9" />;
  const isDark = theme === 'dark';
  return (
    <button
      onClick={toggleTheme}
      aria-label="Toggle theme"
      className="btn-ghost w-9 h-9 !p-0 rounded-lg border border-slate-200 dark:border-slate-700"
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export function LangToggle() {
  const { lang, setLang } = useApp();
  const order: Array<'en' | 'fr' | 'ar'> = ['en', 'fr', 'ar'];
  const next = () => {
    const i = order.indexOf(lang);
    setLang(order[(i + 1) % order.length]);
  };
  return (
    <button onClick={next} aria-label="Switch language" className="btn-ghost h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold uppercase">
      {lang}
    </button>
  );
}
