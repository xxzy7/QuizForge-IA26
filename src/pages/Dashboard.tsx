import { useState, useMemo } from 'react';
import {
  Plus, Search, FileText, HelpCircle, FileStack, Clock, Trash2, ArrowRight,
  Sparkles, Download, Play, Crown, Brain, Cloud, LogIn, User as UserIcon,
  Loader2, Layers, Pin, Folder, FolderPlus, X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { Logo, ThemeToggle, LangToggle } from '../components/Brand';
import { DIFFICULTY_LABELS, TYPE_LABELS, type Language, type Quiz } from '../types';
import { getSaasT } from '../lib/saasI18n';

const folderUiText: Record<
  Language,
  {
    all: string;
    pinned: string;
    pinQuiz: string;
    unpinQuiz: string;
    moveToFolder: string;
    folderModalTitle: string;
    folderPlaceholder: string;
    existingFolders: string;
    removeFolder: string;
    save: string;
    flashcards: string;
    examPredictor: string;
    examPredictorDesc: string;
  }
> = {
  en: {
    all: 'All',
    pinned: 'Pinned',
    pinQuiz: 'Pin quiz',
    unpinQuiz: 'Unpin quiz',
    moveToFolder: 'Assign folder',
    folderModalTitle: 'Organize in Folder',
    folderPlaceholder: 'e.g., Algorithms, Physics, BAC 2026',
    existingFolders: 'Your folders',
    removeFolder: 'Remove from folder',
    save: 'Save',
    flashcards: 'Flashcards',
    examPredictor: 'Exam Predictor (ML)',
    examPredictorDesc: 'Predict exam topics from chapters & TD exercises',
  },
  fr: {
    all: 'Tous',
    pinned: 'Épinglés',
    pinQuiz: 'Épingler',
    unpinQuiz: 'Désépingler',
    moveToFolder: 'Classer dans un dossier',
    folderModalTitle: 'Organiser dans un dossier',
    folderPlaceholder: 'ex. Algorithmes, Physique, BAC 2026',
    existingFolders: 'Vos dossiers',
    removeFolder: 'Retirer du dossier',
    save: 'Enregistrer',
    flashcards: 'Cartes mémoire',
    examPredictor: 'Prédire l’examen (ML)',
    examPredictorDesc: 'Prédisez les sujets probables depuis vos cours & TD',
  },
  ar: {
    all: 'الكل',
    pinned: 'المثبتة',
    pinQuiz: 'تثبيت الاختبار',
    unpinQuiz: 'إلغاء التثبيت',
    moveToFolder: 'تصنيف في مجلد',
    folderModalTitle: 'تنظيم في مجلد / مادة',
    folderPlaceholder: 'مثال: خوارزميات، فيزياء، بكالوريا',
    existingFolders: 'مجلداتك الحالية',
    removeFolder: 'إزالة من المجلد',
    save: 'حفظ',
    flashcards: 'البطاقات التعليمية',
    examPredictor: 'توقّع الامتحان (ML)',
    examPredictorDesc: 'توقّع فصول الامتحان من الدروس وتمارين الأستاذ وحلوله',
  },
};

export function Dashboard({
  onCreate,
  onOpenQuiz,
  onOpenFlashcards,
  onOpenExamPredictor,
}: {
  onCreate: () => void;
  onOpenQuiz: (id: string) => void;
  onOpenFlashcards?: (id: string) => void;
  onOpenExamPredictor?: () => void;
}) {
  const {
    t,
    lang,
    quizzes,
    persistQuiz,
    removeQuiz,
    syncingQuizzes,
    openAuthModal,
    openProfileModal,
    openPricingModal,
  } = useApp();
  const { user, profile, tier, limits, generationsUsed } = useAuth();
  const st = getSaasT(lang).dashboard;
  const authT = getSaasT(lang).auth;
  const ft = folderUiText[lang] ?? folderUiText.en;

  const [query, setQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<'__all__' | '__pinned__' | string>('__all__');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [folderModalQuiz, setFolderModalQuiz] = useState<Quiz | null>(null);
  const [folderInput, setFolderInput] = useState('');

  const folders = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of quizzes) {
      const f = q.folder?.trim();
      if (f) map.set(f, (map.get(f) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [quizzes]);

  const pinnedCount = useMemo(() => quizzes.filter((q) => q.pinned).length, [quizzes]);

  const filtered = useMemo(() => {
    return quizzes
      .filter((q) => {
        if (selectedFolder === '__pinned__' && !q.pinned) return false;
        if (
          selectedFolder !== '__all__' &&
          selectedFolder !== '__pinned__' &&
          q.folder?.trim() !== selectedFolder
        ) {
          return false;
        }
        const term = query.trim().toLowerCase();
        if (!term) return true;
        return (
          q.title.toLowerCase().includes(term) ||
          (q.folder ?? '').toLowerCase().includes(term) ||
          (q.sourceName ?? '').toLowerCase().includes(term)
        );
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [quizzes, query, selectedFolder]);

  const togglePin = (quiz: Quiz) => {
    persistQuiz({ ...quiz, pinned: !quiz.pinned });
  };

  const openFolderModal = (quiz: Quiz) => {
    setFolderModalQuiz(quiz);
    setFolderInput(quiz.folder ?? '');
  };

  const saveFolderAssignment = (folderName: string) => {
    if (!folderModalQuiz) return;
    const clean = folderName.trim();
    const updated: Quiz = { ...folderModalQuiz };
    if (clean) updated.folder = clean;
    else delete updated.folder;
    persistQuiz(updated);
    setFolderModalQuiz(null);
    setFolderInput('');
  };

  const totalQuestions = quizzes.reduce((s, q) => s + q.questions.length, 0);
  const hasAIProfile = Boolean(profile?.aiProfile?.educationLevel || profile?.aiProfile?.fieldOfStudy);

  const usagePct =
    limits.maxGenerationsPerMonth === Infinity
      ? 0
      : Math.min(100, Math.round((generationsUsed / limits.maxGenerationsPerMonth) * 100));

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 overflow-x-hidden">
      <Header onCreate={onCreate} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Welcome */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
              {user?.displayName ? `${t.dashboard.welcome}, ${user.displayName.split(' ')[0]}` : t.dashboard.welcome}
            </h1>
            <p className="mt-1 text-sm sm:text-base text-slate-600 dark:text-slate-400">{t.dashboard.welcomeSub}</p>
          </div>
          <div className="grid grid-cols-2 sm:flex gap-2 w-full sm:w-auto">
            {tier !== 'pro' && (
              <button
                onClick={openPricingModal}
                className="btn-secondary h-11 px-3 sm:px-4 text-xs sm:text-sm text-amber-600 dark:text-amber-400 border-amber-300 dark:border-amber-700/60 justify-center"
              >
                <Crown size={15} className="shrink-0" />
                <span className="truncate">{st.upgradeToPro}</span>
              </button>
            )}
            {onOpenExamPredictor && (
              <button
                onClick={onOpenExamPredictor}
                className="btn-secondary h-11 px-3 sm:px-4 text-xs sm:text-sm text-violet-600 dark:text-violet-400 border-violet-300 dark:border-violet-700/60 justify-center"
              >
                <Brain size={15} className="shrink-0" />
                <span className="truncate">{ft.examPredictor}</span>
              </button>
            )}
            <button
              onClick={onCreate}
              className={`btn-primary h-11 px-3 sm:px-5 text-xs sm:text-sm justify-center ${
                tier !== 'pro' && onOpenExamPredictor ? 'col-span-2 sm:col-span-1' : ''
              }`}
            >
              <Plus size={16} className="shrink-0" />
              <span className="truncate">{t.dashboard.createNew}</span>
            </button>
          </div>
        </div>

        {/* Account / Quota / AI Profile Banner */}
        <div className="grid md:grid-cols-2 gap-3 sm:gap-4 mb-6 sm:mb-8">
          {/* Quota Card */}
          <div className="card p-4 sm:p-5 min-w-0">
            <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                  tier === 'pro'
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    : tier === 'free'
                      ? 'bg-primary-500/15 text-primary-600 dark:text-primary-400'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}>
                  {tier === 'pro' ? st.tierPro : tier === 'free' ? st.tierFree : st.tierGuest}
                </span>
                <span className="text-xs text-slate-400">
                  {st.maxQsPerReq(limits.maxQuestionsPerRequest)}
                </span>
              </div>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1">
                <span dir="ltr">
                  {limits.maxGenerationsPerMonth === Infinity
                    ? `${generationsUsed} / ∞`
                    : `${generationsUsed} / ${limits.maxGenerationsPerMonth}`}
                </span>
                <span>{limits.maxGenerationsPerMonth === Infinity ? st.unlimited : st.used}</span>
              </span>
            </div>

            {limits.maxGenerationsPerMonth !== Infinity && (
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mt-2">
                <div
                  className={`h-full transition-all ${usagePct >= 90 ? 'bg-error-500' : 'bg-primary-600'}`}
                  style={{ width: `${usagePct}%` }}
                />
              </div>
            )}

            <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
              {tier === 'guest' ? (
                <>
                  <span className="leading-relaxed">{st.guestBanner}</span>
                  <button onClick={openAuthModal} className="text-primary-600 font-semibold hover:underline shrink-0 self-start sm:self-auto">
                    {st.signInFree}
                  </button>
                </>
              ) : tier === 'free' ? (
                <>
                  <span className="leading-relaxed">{st.freeBanner}</span>
                  <button onClick={openPricingModal} className="text-amber-600 font-semibold hover:underline shrink-0 self-start sm:self-auto">
                    {st.goPro}
                  </button>
                </>
              ) : (
                <span className="leading-relaxed">{st.proBanner}</span>
              )}
            </div>
          </div>

          {/* AI Learning Profile Card */}
          <div className="card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 min-w-0">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400 grid place-items-center shrink-0">
                <Brain size={20} />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-slate-900 dark:text-white text-sm">
                  {st.aiProfileTitle}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {!user
                    ? st.aiProfileGuestDesc
                    : hasAIProfile
                      ? `${profile?.aiProfile?.educationLevel || ''} ${profile?.aiProfile?.fieldOfStudy ? `· ${profile.aiProfile.fieldOfStudy}` : ''}`
                      : st.aiProfileEmptyDesc}
                </p>
              </div>
            </div>
            <button
              onClick={user ? openProfileModal : openAuthModal}
              className="btn-secondary h-9 px-3.5 text-xs shrink-0 w-full sm:w-auto justify-center"
            >
              {!user ? authT.signIn : hasAIProfile ? st.editProfile : st.setupAI}
            </button>
          </div>
        </div>

        {/* Stats — 3 compact columns on mobile */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 mb-6 sm:mb-8">
          <StatCard icon={FileStack} label={t.dashboard.totalQuizzes} value={quizzes.length} color="primary" />
          <StatCard icon={HelpCircle} label={t.dashboard.totalQuestions} value={totalQuestions} color="violet" />
          <StatCard icon={FileText} label={t.dashboard.totalDocuments} value={new Set(quizzes.map((q) => q.sourceName).filter(Boolean)).size} color="emerald" />
        </div>

        {/* Quick actions */}
        <div className={`grid sm:grid-cols-2 ${onOpenExamPredictor ? 'lg:grid-cols-3' : ''} gap-3 sm:gap-4 mb-6 sm:mb-8`}>
          <button onClick={onCreate} className="card-hover p-4 sm:p-5 text-start group min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 grid place-items-center shrink-0">
                <Sparkles size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">{t.dashboard.createNew}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{t.create.subtitle}</div>
              </div>
              <ArrowRight size={18} className="text-slate-400 group-hover:text-primary-600 transition-colors shrink-0" />
            </div>
          </button>

          {onOpenExamPredictor && (
            <button onClick={onOpenExamPredictor} className="card-hover p-4 sm:p-5 text-start group min-w-0 border-violet-200/80 dark:border-violet-800/60">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400 grid place-items-center shrink-0">
                  <Brain size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">{ft.examPredictor}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{ft.examPredictorDesc}</div>
                </div>
                <ArrowRight size={18} className="text-slate-400 group-hover:text-violet-600 transition-colors shrink-0" />
              </div>
            </button>
          )}

          <button onClick={user ? openProfileModal : openAuthModal} className="card-hover p-4 sm:p-5 text-start group min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 grid place-items-center shrink-0">
                <Cloud size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                  {user ? st.cloudArchiveActive : st.syncArchiveToCloud}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {user ? st.cloudActiveDesc : st.cloudGuestDesc}
                </div>
              </div>
              <ArrowRight size={18} className="text-slate-400 group-hover:text-emerald-600 transition-colors shrink-0" />
            </div>
          </button>
        </div>

        {/* Recent quizzes header + search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t.dashboard.recentQuizzes}</h2>
            {syncingQuizzes && (
              <span className="chip-slate text-xs">
                <Loader2 size={12} className="animate-spin" /> {st.syncing}
              </span>
            )}
          </div>
          <div className="relative w-full sm:max-w-xs">
            <Search size={16} className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.dashboard.search} className="input ps-9 text-sm w-full" />
          </div>
        </div>

        {/* Folder & Pinned Filter Bar */}
        {quizzes.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-4">
            <button
              onClick={() => setSelectedFolder('__all__')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-all ${
                selectedFolder === '__all__'
                  ? 'bg-primary-600 text-white shadow-soft'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {ft.all} ({quizzes.length})
            </button>

            {pinnedCount > 0 && (
              <button
                onClick={() => setSelectedFolder('__pinned__')}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-all ${
                  selectedFolder === '__pinned__'
                    ? 'bg-amber-500 text-white shadow-soft'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Pin size={12} /> {ft.pinned} ({pinnedCount})
              </button>
            )}

            {folders.map(([name, count]) => (
              <button
                key={name}
                onClick={() => setSelectedFolder(name)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-all ${
                  selectedFolder === name
                    ? 'bg-violet-600 text-white shadow-soft'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Folder size={12} /> {name} ({count})
              </button>
            ))}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="card p-10 sm:p-12 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 grid place-items-center text-slate-400 mb-4"><FileText size={26} /></div>
            <p className="text-slate-500 dark:text-slate-400">{query || selectedFolder !== '__all__' ? t.dashboard.noQuizzes : t.dashboard.viewAll}</p>
            {!query && selectedFolder === '__all__' && (
              <button onClick={onCreate} className="btn-primary mt-4 h-10 px-4 text-sm">
                <Plus size={16} /> {t.dashboard.createNew}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {filtered.map((quiz) => {
              const qType = quiz.questions[0]?.type ?? 'mcq';
              const qDiff = quiz.questions[0]?.difficulty ?? 'medium';
              return (
                <div
                  key={quiz.id}
                  className={`card-hover p-4 sm:p-5 group min-w-0 overflow-hidden ${
                    quiz.pinned ? 'border-amber-300/80 dark:border-amber-700/60' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-3 min-w-0">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-slate-900 dark:text-white truncate">{quiz.title}</h3>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-1">
                        <Clock size={12} className="shrink-0" /> {new Date(quiz.updatedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() => togglePin(quiz)}
                        className={`p-1.5 rounded-lg transition-colors ${
                          quiz.pinned
                            ? 'text-amber-500 bg-amber-500/10'
                            : 'text-slate-300 hover:text-amber-500 dark:text-slate-600'
                        }`}
                        title={quiz.pinned ? ft.unpinQuiz : ft.pinQuiz}
                        aria-label={quiz.pinned ? ft.unpinQuiz : ft.pinQuiz}
                      >
                        <Pin size={14} className={quiz.pinned ? 'fill-current' : ''} />
                      </button>
                      <button
                        onClick={() => openFolderModal(quiz)}
                        className={`p-1.5 rounded-lg transition-colors ${
                          quiz.folder
                            ? 'text-violet-600 dark:text-violet-400 bg-violet-500/10'
                            : 'text-slate-300 hover:text-violet-500 dark:text-slate-600'
                        }`}
                        title={ft.moveToFolder}
                        aria-label={ft.moveToFolder}
                      >
                        <FolderPlus size={14} />
                      </button>
                      <button
                        onClick={() => setConfirmId(quiz.id)}
                        className="text-slate-300 hover:text-error-500 dark:text-slate-600 dark:hover:text-error-500 transition-colors p-1.5"
                        aria-label={t.common.delete}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mb-4">
                    <span className="chip-primary">{quiz.questions.length} {t.editor.questionNum}</span>
                    <span className="chip-slate">{t.settings[qType] ?? TYPE_LABELS[qType]}</span>
                    <span className="chip-slate">{t.settings[qDiff] ?? DIFFICULTY_LABELS[qDiff]}</span>
                    {quiz.folder && (
                      <button
                        onClick={() => setSelectedFolder(quiz.folder!)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-violet-500/10 text-violet-600 dark:text-violet-400"
                      >
                        <Folder size={10} /> {quiz.folder}
                      </button>
                    )}
                  </div>

                  {quiz.sourceName && (
                    <div className="text-xs text-slate-400 mb-3 flex items-center gap-1.5 min-w-0">
                      <FileText size={12} className="shrink-0" />
                      <span className="truncate">{quiz.sourceName}</span>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button onClick={() => onOpenQuiz(quiz.id)} className="btn-secondary h-9 px-3 text-xs flex-1 justify-center">
                      <Play size={14} /> {t.editor.takeQuiz}
                    </button>
                    {onOpenFlashcards && (
                      <button
                        onClick={() => onOpenFlashcards(quiz.id)}
                        className="btn-secondary h-9 px-3 text-xs text-violet-600 dark:text-violet-400"
                        title={ft.flashcards}
                        aria-label={ft.flashcards}
                      >
                        <Layers size={14} />
                      </button>
                    )}
                    <button onClick={() => onOpenQuiz(quiz.id)} className="btn-secondary h-9 px-3 text-xs">
                      <Download size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Folder Assignment Modal */}
      {folderModalQuiz && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 backdrop-blur-sm p-4 animate-fade-in"
          onClick={() => setFolderModalQuiz(null)}
        >
          <div className="card p-5 max-w-sm w-full animate-fade-up" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                <Folder size={16} className="text-violet-600" /> {ft.folderModalTitle}
              </h3>
              <button onClick={() => setFolderModalQuiz(null)} className="btn-ghost w-7 h-7 !p-0">
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-slate-500 truncate mb-3">{folderModalQuiz.title}</p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveFolderAssignment(folderInput);
              }}
              className="space-y-3"
            >
              <input
                value={folderInput}
                onChange={(e) => setFolderInput(e.target.value)}
                placeholder={ft.folderPlaceholder}
                className="input h-10 text-sm w-full"
                autoFocus
              />

              {folders.length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold text-slate-400 mb-1.5">{ft.existingFolders}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {folders.map(([name]) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setFolderInput(name)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                          folderInput === name
                            ? 'bg-violet-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2">
                {folderModalQuiz.folder ? (
                  <button
                    type="button"
                    onClick={() => saveFolderAssignment('')}
                    className="btn-ghost h-9 px-3 text-xs text-error-500"
                  >
                    {ft.removeFolder}
                  </button>
                ) : (
                  <span />
                )}
                <button type="submit" className="btn-primary h-9 px-5 text-xs">
                  {ft.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmId && (
        <ConfirmDialog
          message={t.dashboard.deleted}
          confirmLabel={t.common.delete}
          cancelLabel={st.cancel}
          onConfirm={() => { removeQuiz(confirmId); setConfirmId(null); }}
          onCancel={() => setConfirmId(null)}
        />
      )}
    </div>
  );
}

function Header({ onCreate }: { onCreate: () => void }) {
  const { t, lang, openAuthModal, openProfileModal, openPricingModal } = useApp();
  const { user, tier } = useAuth();
  const st = getSaasT(lang).dashboard;
  const authT = getSaasT(lang).auth;

  return (
    <header className="sticky top-0 z-40 backdrop-blur-xl bg-white/80 dark:bg-slate-950/80 border-b border-slate-200/70 dark:border-slate-800/70">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
        <div className="shrink-0">
          <Logo />
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <LangToggle />
          <ThemeToggle />
          {tier !== 'pro' && (
            <button onClick={openPricingModal} className="btn-ghost h-9 px-2.5 sm:px-3 text-xs font-semibold text-amber-600 dark:text-amber-400 hidden sm:inline-flex">
              <Crown size={15} /> {st.pro}
            </button>
          )}
          {user ? (
            <button
              onClick={openProfileModal}
              className="btn-secondary h-9 px-2.5 sm:px-3 text-xs font-semibold"
              title={st.myProfileTooltip}
              aria-label={st.myProfileTooltip}
            >
              <UserIcon size={15} />
              <span className="hidden sm:inline max-w-[110px] truncate">
                {user.displayName || user.email?.split('@')[0]}
              </span>
            </button>
          ) : (
            <button
              onClick={openAuthModal}
              className="btn-secondary h-9 px-2.5 sm:px-3.5 text-xs font-semibold"
              title={authT.signIn}
              aria-label={authT.signIn}
            >
              <LogIn size={15} />
              <span className="hidden sm:inline">{authT.signIn}</span>
            </button>
          )}
          <button onClick={onCreate} className="btn-primary h-9 px-2.5 sm:px-4 text-sm" aria-label={t.dashboard.createNew}>
            <Plus size={16} /> <span className="hidden sm:inline">{t.dashboard.createNew}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

function StatCard({ icon: Icon, label, value, color }: { icon: any; label: string; value: number; color: 'primary' | 'violet' | 'emerald' }) {
  const colors = {
    primary: 'bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400',
    violet: 'bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400',
    emerald: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400',
  };
  return (
    <div className="card p-3 sm:p-5 flex flex-col sm:flex-row items-center text-center sm:text-start gap-2 sm:gap-4 min-w-0">
      <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl grid place-items-center shrink-0 ${colors[color]}`}>
        <Icon size={20} />
      </div>
      <div className="min-w-0 w-full">
        <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-tight">{value}</div>
        <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">{label}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ message, confirmLabel, cancelLabel = 'Cancel', onConfirm, onCancel }: { message: string; confirmLabel: string; cancelLabel?: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 backdrop-blur-sm p-4 animate-fade-in" onClick={onCancel}>
      <div className="card p-6 max-w-sm w-full animate-fade-up" onClick={(e) => e.stopPropagation()}>
        <p className="text-slate-900 dark:text-white font-medium mb-5">{message}</p>
        <div className="flex gap-2 justify-end">
          <button onClick={onCancel} className="btn-secondary h-10 px-4 text-sm">{cancelLabel}</button>
          <button onClick={onConfirm} className="btn-danger h-10 px-4 text-sm">{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}