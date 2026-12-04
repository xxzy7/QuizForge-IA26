import { useState } from 'react';
import { X, Brain, Crown, LogOut, Check, Loader2, GraduationCap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { getSaasT } from '../lib/saasI18n';
import type { AIProfile } from '../types';

interface Props {
  onClose: () => void;
  onOpenPricing: () => void;
}

export function ProfileModal({ onClose, onOpenPricing }: Props) {
  const { user, profile, tier, limits, generationsUsed, updateAIProfile, logout } = useAuth();
  const { lang } = useApp();
  const tr = getSaasT(lang).profile;
  const unlimitedLabel = getSaasT(lang).dashboard.unlimited;

  const [form, setForm] = useState<AIProfile>({
    role: profile?.aiProfile?.role ?? 'student',
    educationLevel: profile?.aiProfile?.educationLevel ?? '',
    fieldOfStudy: profile?.aiProfile?.fieldOfStudy ?? '',
    learningGoal: profile?.aiProfile?.learningGoal ?? '',
    weakAreas: profile?.aiProfile?.weakAreas ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateAIProfile(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const pct =
    limits.maxGenerationsPerMonth === Infinity
      ? 0
      : Math.min(100, Math.round((generationsUsed / limits.maxGenerationsPerMonth) * 100));

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 backdrop-blur-sm p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="card max-w-lg w-full max-h-[90vh] overflow-y-auto animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-600 to-violet-600 text-white grid place-items-center font-bold shrink-0">
              {(user?.displayName || user?.email || 'U')[0].toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-slate-900 dark:text-white leading-tight truncate">
                {user?.displayName || tr.myProfile}
              </h2>
              <p className="text-xs text-slate-500 truncate" dir="ltr">
                {user?.email}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn-ghost w-8 h-8 !p-0 shrink-0">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Plan & Quota Card */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span
                className={`text-xs font-bold uppercase px-2.5 py-1 rounded-full ${
                  tier === 'pro'
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    : 'bg-primary-500/15 text-primary-600 dark:text-primary-400'
                }`}
              >
                {tier === 'pro' ? tr.planPro : tr.planFree}
              </span>
              {tier !== 'pro' && (
                <button
                  onClick={() => {
                    onClose();
                    onOpenPricing();
                  }}
                  className="btn-primary h-8 px-3 text-xs"
                >
                  <Crown size={13} /> {tr.upgradeToPro}
                </button>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 mt-3">
              <span>{tr.monthlyQuota}</span>
              <span className="font-bold" dir="ltr">
                {limits.maxGenerationsPerMonth === Infinity
                  ? `${generationsUsed} / ${unlimitedLabel}`
                  : `${generationsUsed} / ${limits.maxGenerationsPerMonth}`}
              </span>
            </div>

            {limits.maxGenerationsPerMonth !== Infinity && (
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden mt-1.5">
                <div
                  className="h-full bg-primary-600 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            )}

            <p className="text-[11px] text-slate-400 mt-2">
              {tr.maxQuestionsNote(limits.maxQuestionsPerRequest)}
            </p>
          </div>

          {/* AI Personalization Profile */}
          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Brain size={16} className="text-primary-600 shrink-0" />
              <span>{tr.aiSectionTitle}</span>
            </div>

            <div>
              <label className="label text-xs">{tr.iAmA}</label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['student', tr.roleStudent],
                    ['teacher', tr.roleTeacher],
                    ['self_learner', tr.roleSelf],
                  ] as const
                ).map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setForm({ ...form, role: val })}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                      form.role === val
                        ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/30 text-primary-600'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="label text-xs">
                  <GraduationCap size={12} className="inline me-1" />
                  {tr.educationLevel}
                </label>
                <input
                  value={form.educationLevel}
                  onChange={(e) => setForm({ ...form, educationLevel: e.target.value })}
                  placeholder={tr.educationPlaceholder}
                  className="input h-9 text-xs"
                />
              </div>
              <div>
                <label className="label text-xs">{tr.fieldOfStudy}</label>
                <input
                  value={form.fieldOfStudy}
                  onChange={(e) => setForm({ ...form, fieldOfStudy: e.target.value })}
                  placeholder={tr.fieldPlaceholder}
                  className="input h-9 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="label text-xs">{tr.mainGoal}</label>
              <input
                value={form.learningGoal}
                onChange={(e) => setForm({ ...form, learningGoal: e.target.value })}
                placeholder={tr.goalPlaceholder}
                className="input h-9 text-xs"
              />
            </div>

            <div>
              <label className="label text-xs">{tr.weakAreas}</label>
              <textarea
                value={form.weakAreas}
                onChange={(e) => setForm({ ...form, weakAreas: e.target.value })}
                placeholder={tr.weakAreasPlaceholder}
                className="input min-h-[70px] text-xs"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  onClose();
                }}
                className="btn-ghost h-9 px-3 text-xs text-error-500 hover:bg-error-500/10"
              >
                <LogOut size={14} /> {tr.signOut}
              </button>

              <button type="submit" disabled={saving} className="btn-primary h-9 px-5 text-xs">
                {saving ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : saved ? (
                  <>
                    <Check size={14} /> {tr.saved}
                  </>
                ) : (
                  tr.saveProfile
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}