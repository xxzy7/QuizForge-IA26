import { useState, useMemo, useCallback } from 'react';
import {
  ArrowLeft, Plus, Copy, Trash2, Pencil, Check, X, GripVertical,
  Download, Play, Save, BookOpen, BarChart3, ChevronUp, ChevronDown,
  RotateCcw, Eye, CheckCircle2, XCircle, Users, Brain, Sparkles,
  Loader2, Lock, AlertCircle, Wand2, SlidersHorizontal, Gauge,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle, LangToggle } from '../components/Brand';
import {
  DIFFICULTY_LABELS,
  TYPE_LABELS,
  type Quiz,
  type Question,
  type Difficulty,
  type QuestionType,
  type Language,
} from '../types';
import { ExportModal } from '../components/ExportModal';
import { ClassroomModal } from '../components/ClassroomModal';
import {
  calibrateQuizWithMlAndAi,
  type CalibrationSlotTarget,
} from '../lib/cloudflare';
import {
  classifyQuestions,
  type BloomClassificationResult,
  type BloomClassificationItem,
} from '../lib/mlApi';

interface Props {
  quiz: Quiz;
  onBack: () => void;
  onTakeQuiz: (quiz: Quiz) => void;
}

interface ReviewState {
  selected: string[];
  revealed: boolean;
}

type BloomKey = 'remember' | 'understand' | 'apply' | 'analyze' | 'evaluate' | 'create';
type TargetDifficulty = 'easy' | 'medium' | 'hard' | 'mixed';

const ALL_BLOOM_KEYS: BloomKey[] = [
  'remember',
  'understand',
  'apply',
  'analyze',
  'evaluate',
  'create',
];

const bloomUi: Record<
  Language,
  {
    title: string;
    analyzeBtn: string;
    reanalyze: string;
    analyzing: string;
    bloomDist: string;
    mlDiffDist: string;
    applyDiffBtn: string;
    appliedMsg: string;
    offline: string;
    calibrateTitle: string;
    diffControlLabel: string;
    bloomControlLabel: string;
    presetBalanced: string;
    presetPractical: string;
    presetTheory: string;
    rewriteBtn: string;
    rewriting: string;
    addMissingBtn: string;
    addingMissing: string;
    calibratedOk: string;
    studyPackTitle: string;
    studyPackKeyPoints: string;
    studyPackTerms: string;
    blooms: Record<BloomKey, string>;
    diffs: Record<TargetDifficulty, string>;
  }
> = {
  en: {
    title: 'Bloom-6 & Difficulty ML Studio',
    analyzeBtn: 'Analyze Exam Balance (ML)',
    reanalyze: 'Re-analyze Questions',
    analyzing: 'Classifying questions...',
    bloomDist: "Bloom's Taxonomy (6 Levels)",
    mlDiffDist: 'ML Predicted Difficulty',
    applyDiffBtn: 'Sync ML Difficulty Tags',
    appliedMsg: 'Tags updated!',
    offline: 'ML Engine is offline. Start uvicorn on port 8000.',
    calibrateTitle: 'Calibrate & Rebalance Exam (AI)',
    diffControlLabel: 'Target Difficulty (Rewrites Questions)',
    bloomControlLabel: 'Target Cognitive Mix (Bloom-6)',
    presetBalanced: 'Auto-Balance',
    presetPractical: 'Applied',
    presetTheory: 'Higher-Order',
    rewriteBtn: 'Transform Quiz to Target',
    rewriting: 'Calibrating & verifying with ML...',
    addMissingBtn: 'Add Missing Levels (+4 Qs)',
    addingMissing: 'Generating & verifying...',
    calibratedOk: 'Exam calibrated & re-verified!',
    studyPackTitle: 'Study Pack (Lesson Summary)',
    studyPackKeyPoints: 'Key Takeaways',
    studyPackTerms: 'Key Terms & Definitions',
    blooms: {
      remember: 'Remember',
      understand: 'Understand',
      apply: 'Apply',
      analyze: 'Analyze',
      evaluate: 'Evaluate',
      create: 'Create',
    },
    diffs: { easy: 'Easier', medium: 'Medium', hard: 'Harder', mixed: 'Mixed' },
  },
  fr: {
    title: 'Studio Bloom-6 & Difficulté (ML)',
    analyzeBtn: 'Analyser l’équilibre (ML)',
    reanalyze: 'Réanalyser les questions',
    analyzing: 'Classification en cours...',
    bloomDist: 'Taxonomie de Bloom (6 Niveaux)',
    mlDiffDist: 'Difficulté prédite (ML)',
    applyDiffBtn: 'Appliquer les niveaux ML',
    appliedMsg: 'Niveaux mis à jour !',
    offline: 'Moteur ML hors ligne. Vérifiez uvicorn sur le port 8000.',
    calibrateTitle: 'Rééquilibrer & Ajuster (IA)',
    diffControlLabel: 'Difficulté cible (Réécrit les questions)',
    bloomControlLabel: 'Répartition cognitive cible (Bloom-6)',
    presetBalanced: 'Équilibré',
    presetPractical: 'Pratique',
    presetTheory: 'Analyse/Créa',
    rewriteBtn: 'Transformer le quiz',
    rewriting: 'Calibrage & vérification ML...',
    addMissingBtn: 'Compléter les niveaux (+4 Q)',
    addingMissing: 'Génération & vérification...',
    calibratedOk: 'Examen ajusté et revérifié !',
    studyPackTitle: 'Study Pack (Fiche de révision)',
    studyPackKeyPoints: 'Points clés',
    studyPackTerms: 'Termes & Définitions',
    blooms: {
      remember: 'Mémoriser',
      understand: 'Comprendre',
      apply: 'Appliquer',
      analyze: 'Analyser',
      evaluate: 'Évaluer',
      create: 'Créer',
    },
    diffs: { easy: 'Plus facile', medium: 'Moyen', hard: 'Plus difficile', mixed: 'Mixte' },
  },
  ar: {
    title: 'تحليل وموازنة هرم بلوم السداسي (ML + AI)',
    analyzeBtn: 'تحليل توازن الأسئلة (ML)',
    reanalyze: 'إعادة التحليل',
    analyzing: 'جارٍ تصنيف الأسئلة...',
    bloomDist: 'توزيع هرم بلوم (6 مستويات)',
    mlDiffDist: 'الصعوبة المتوقعة (ML)',
    applyDiffBtn: 'تحديث وسوم الصعوبة من الـ ML',
    appliedMsg: 'تم تحديث الوسوم!',
    offline: 'محرك الـ ML غير متصل حالياً. تأكد من تشغيل uvicorn.',
    calibrateTitle: 'التحكم في الصعوبة والموازنة (AI)',
    diffControlLabel: 'تعديل مستوى الصعوبة (يغيّر صياغة الأسئلة)',
    bloomControlLabel: 'التحكم في نسب مستويات بلوم الستة',
    presetBalanced: 'موازنة مثالية',
    presetPractical: 'تطبيقي',
    presetTheory: 'تفكير عالٍ',
    rewriteBtn: 'إعادة صياغة الامتحان بهذا المستوى',
    rewriting: 'جارٍ المعايرة والتحقق عبر الـ ML...',
    addMissingBtn: 'موازنة بإضافة أسئلة ناقصة (+4)',
    addingMissing: 'جارٍ التوليد والتحقق عبر الـ ML...',
    calibratedOk: 'تم تعديل الامتحان وإعادة فحصه!',
    studyPackTitle: 'حزمة المراجعة (Study Pack)',
    studyPackKeyPoints: 'النقاط الأساسية',
    studyPackTerms: 'المصطلحات والتعاريف',
    blooms: {
      remember: 'تذكّر',
      understand: 'فهم',
      apply: 'تطبيق',
      analyze: 'تحليل',
      evaluate: 'تقييم',
      create: 'ابتكار',
    },
    diffs: { easy: 'تسهيل', medium: 'توسيط', hard: 'تصعيب', mixed: 'متدرج' },
  },
};

const BLOOM_BADGE_STYLES: Record<BloomKey, string> = {
  remember: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  understand: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  apply: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  analyze: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  evaluate: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  create: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
};

export function QuizEditor({ quiz: initialQuiz, onBack, onTakeQuiz }: Props) {
  const { t, lang, persistQuiz, openPricingModal } = useApp();
  const { tier, profile, limits, canGenerate, recordGenerationUsage } = useAuth();
  const isPro = tier === 'pro';
  const bu = bloomUi[lang] ?? bloomUi.en;

  const [quiz, setQuiz] = useState<Quiz>(initialQuiz);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showExport, setShowExport] = useState(false);
  const [showClassroom, setShowClassroom] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [reviewStates, setReviewStates] = useState<Record<string, ReviewState>>({});
  const [studyPackOpen, setStudyPackOpen] = useState(false);

  // حالة مصنّف هرم بلوم والصعوبة (ML)
  const [bloomResult, setBloomResult] = useState<BloomClassificationResult | null>(null);
  const [bloomById, setBloomById] = useState<Record<string, BloomClassificationItem>>({});
  const [bloomLoading, setBloomLoading] = useState(false);
  const [bloomError, setBloomError] = useState<string | null>(null);
  const [appliedDiffFlash, setAppliedDiffFlash] = useState(false);

  // حالة التحكم في الصعوبة وموازنة هرم بلوم السداسي (AI Calibration)
  const [targetDifficulty, setTargetDifficulty] = useState<TargetDifficulty>('mixed');
  const [bloomWeights, setBloomWeights] = useState<Record<BloomKey, number>>({
    remember: 15,
    understand: 25,
    apply: 25,
    analyze: 15,
    evaluate: 10,
    create: 10,
  });
  const [calibratingMode, setCalibratingMode] = useState<'rewrite' | 'add' | null>(null);
  const [calibrateFlash, setCalibrateFlash] = useState(false);

  const normalizedBloomPct = useMemo(() => {
    const sum = ALL_BLOOM_KEYS.reduce((acc, k) => acc + (bloomWeights[k] || 0), 0);
    if (sum <= 0) {
      return { remember: 17, understand: 17, apply: 17, analyze: 17, evaluate: 16, create: 16 };
    }
    const out = {} as Record<BloomKey, number>;
    for (const k of ALL_BLOOM_KEYS) {
      out[k] = Math.round(((bloomWeights[k] || 0) / sum) * 100);
    }
    return out;
  }, [bloomWeights]);

  const classroomLabel =
    lang === 'ar' ? 'غرفة الصف' : lang === 'fr' ? 'Classe Live' : 'Live Classroom';

  const resetReview = useCallback((qid: string) => {
    setReviewStates((prev) => {
      const next = { ...prev };
      delete next[qid];
      return next;
    });
  }, []);

  const setReview = useCallback((qid: string, patch: Partial<ReviewState>) => {
    setReviewStates((prev) => {
      const existing = prev[qid] ?? { selected: [], revealed: false };
      return {
        ...prev,
        [qid]: { selected: existing.selected, revealed: existing.revealed, ...patch },
      };
    });
  }, []);

  const summary = useMemo(() => {
    const types = new Map<string, number>();
    const diffs = new Map<string, number>();
    let withExpl = 0;
    for (const q of quiz.questions) {
      types.set(q.type, (types.get(q.type) ?? 0) + 1);
      diffs.set(q.difficulty, (diffs.get(q.difficulty) ?? 0) + 1);
      if (q.explanation) withExpl++;
    }
    return { types, diffs, withExpl };
  }, [quiz]);

  const update = (next: Quiz) => setQuiz(next);

  const save = () => {
    persistQuiz(quiz);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  const runBloomClassification = useCallback(
    async (targetQuestions: Question[], silentError = false) => {
      const validQuestions = targetQuestions.filter((q) => q.text.trim().length > 0);
      if (validQuestions.length === 0) return;

      setBloomLoading(true);
      if (!silentError) setBloomError(null);
      try {
        const res = await classifyQuestions(validQuestions.map((q) => q.text));
        setBloomResult(res);
        const map: Record<string, BloomClassificationItem> = {};
        res.items.forEach((item, idx) => {
          const target = validQuestions[idx];
          if (target) map[target.id] = item;
        });
        setBloomById(map);
      } catch {
        if (!silentError) setBloomError(bu.offline);
      } finally {
        setBloomLoading(false);
      }
    },
    [bu.offline],
  );

  const handleAnalyzeBloom = async () => {
    if (!isPro) {
      openPricingModal();
      return;
    }
    await runBloomClassification(quiz.questions, false);
  };

  const handleApplyMlDifficulties = () => {
    if (Object.keys(bloomById).length === 0) return;
    const nextQuestions = quiz.questions.map((q) => {
      const pred = bloomById[q.id];
      return pred ? { ...q, difficulty: pred.difficulty as Difficulty } : q;
    });
    const nextQuiz: Quiz = { ...quiz, questions: nextQuestions, updatedAt: Date.now() };
    update(nextQuiz);
    persistQuiz(nextQuiz);
    setAppliedDiffFlash(true);
    setTimeout(() => setAppliedDiffFlash(false), 2000);
  };

  /** توليد أسئلة جديدة كلياً من النص/الملف الأصلي حسب نسب بلوم والصعوبة + التحقق عبر الـ ML */
  const handleCalibrateQuiz = async (mode: 'rewrite' | 'add') => {
    if (!isPro || !canGenerate) {
      openPricingModal();
      return;
    }
    if (quiz.questions.length === 0) return;

    setCalibratingMode(mode);
    setBloomError(null);

    try {
      const buildTargetSequence = (totalCount: number): BloomKey[] => {
        const rawCounts = ALL_BLOOM_KEYS.map((k) => ({
          key: k,
          exact: (normalizedBloomPct[k] / 100) * totalCount,
        }));
        const floors = rawCounts.map((r) => ({
          key: r.key,
          count: Math.floor(r.exact),
          rem: r.exact - Math.floor(r.exact),
        }));
        let assigned = floors.reduce((s, f) => s + f.count, 0);
        floors
          .slice()
          .sort((a, b) => b.rem - a.rem)
          .forEach((f) => {
            if (assigned < totalCount) {
              const target = floors.find((x) => x.key === f.key)!;
              target.count++;
              assigned++;
            }
          });
        const seq: BloomKey[] = [];
        for (const f of floors) {
          for (let i = 0; i < f.count; i++) seq.push(f.key);
        }
        return seq.slice(0, totalCount);
      };

      const buildDiffSequence = (
        totalCount: number,
      ): Array<'easy' | 'medium' | 'hard'> => {
        if (targetDifficulty !== 'mixed') {
          return Array(totalCount).fill(targetDifficulty);
        }
        const pattern: Array<'easy' | 'medium' | 'hard'> = [
          'easy',
          'medium',
          'medium',
          'hard',
        ];
        return Array.from(
          { length: totalCount },
          (_, idx) => pattern[idx % pattern.length],
        );
      };

      if (mode === 'rewrite') {
        const totalCount = quiz.questions.length;
        const targetBlooms = buildTargetSequence(totalCount);
        const targetDiffs = buildDiffSequence(totalCount);

        const slots: CalibrationSlotTarget[] = quiz.questions.map((q, idx) => ({
          slotIndex: idx,
          sourceQuestion: q,
          targetBloom: targetBlooms[idx] ?? 'understand',
          targetDifficulty: targetDiffs[idx] ?? 'medium',
          sourceContent: quiz.sourceContent,
          sourceImage: quiz.sourceImage,
        }));

        const { calibratedBySlot } = await calibrateQuizWithMlAndAi({
          slots,
          language: quiz.language || lang,
          aiProfile: limits.canUseAIProfile ? profile?.aiProfile : undefined,
          tier,
        });

        await recordGenerationUsage();

        const nextQuestions = quiz.questions.map(
          (q, idx) => calibratedBySlot[idx] ?? q,
        );

        const nextQuiz: Quiz = {
          ...quiz,
          questions: nextQuestions,
          updatedAt: Date.now(),
        };

        update(nextQuiz);
        persistQuiz(nextQuiz);
        setReviewStates({});
        setEditingId(null);
        setCalibrateFlash(true);
        setTimeout(() => setCalibrateFlash(false), 2500);

        await runBloomClassification(nextQuestions, true);
      } else {
        const addCount = Math.min(4, limits.maxQuestionsPerRequest);
        let focusLevels: BloomKey[] = ['apply', 'analyze'];
        if (bloomResult && bloomResult.total > 0) {
          const sorted = [...ALL_BLOOM_KEYS].sort(
            (a, b) =>
              (bloomResult.bloom_distribution[a] ?? 0) -
              (bloomResult.bloom_distribution[b] ?? 0),
          );
          focusLevels = sorted.slice(0, 2);
        } else {
          const sorted = [...ALL_BLOOM_KEYS].sort(
            (a, b) => normalizedBloomPct[b] - normalizedBloomPct[a],
          );
          focusLevels = sorted.slice(0, 2);
        }
        const targetDiffs = buildDiffSequence(addCount);

        const slots: CalibrationSlotTarget[] = Array.from(
          { length: addCount },
          (_, idx) => ({
            slotIndex: idx,
            sourceQuestion: quiz.questions[idx % quiz.questions.length],
            targetBloom: focusLevels[idx % focusLevels.length],
            targetDifficulty: targetDiffs[idx] ?? 'medium',
            sourceContent: quiz.sourceContent,
            sourceImage: quiz.sourceImage,
          }),
        );

        const { calibratedBySlot } = await calibrateQuizWithMlAndAi({
          slots,
          language: quiz.language || lang,
          aiProfile: limits.canUseAIProfile ? profile?.aiProfile : undefined,
          tier,
        });

        await recordGenerationUsage();

        const addedQuestions = slots
          .map((_, idx) => calibratedBySlot[idx])
          .filter(Boolean);
        const nextQuestions = [...quiz.questions, ...addedQuestions];

        const nextQuiz: Quiz = {
          ...quiz,
          questions: nextQuestions,
          updatedAt: Date.now(),
        };

        update(nextQuiz);
        persistQuiz(nextQuiz);
        setReviewStates({});
        setEditingId(null);
        setCalibrateFlash(true);
        setTimeout(() => setCalibrateFlash(false), 2500);

        await runBloomClassification(nextQuestions, true);
      }
    } catch (e) {
      setBloomError((e as Error).message || t.common.error);
    } finally {
      setCalibratingMode(null);
    }
  };

  const addQuestion = () => {
    const q: Question = {
      id: Math.random().toString(36).slice(2, 10),
      text: t.editor.newQuestion,
      type: 'mcq',
      difficulty: 'medium',
      options: [
        { id: Math.random().toString(36).slice(2, 8), text: t.editor.newOption, correct: true },
        { id: Math.random().toString(36).slice(2, 8), text: t.editor.newOption, correct: false },
      ],
    };
    update({ ...quiz, questions: [...quiz.questions, q] });
    setEditingId(q.id);
  };

  const duplicate = (id: string) => {
    const q = quiz.questions.find((x) => x.id === id);
    if (!q) return;
    const copy: Question = {
      ...q,
      id: Math.random().toString(36).slice(2, 10),
      options: q.options.map((o) => ({ ...o, id: Math.random().toString(36).slice(2, 8) })),
    };
    const idx = quiz.questions.findIndex((x) => x.id === id);
    const next = [...quiz.questions];
    next.splice(idx + 1, 0, copy);
    update({ ...quiz, questions: next });
  };

  const remove = (id: string) => {
    update({ ...quiz, questions: quiz.questions.filter((q) => q.id !== id) });
    resetReview(id);
  };

  const move = (id: string, dir: -1 | 1) => {
    const idx = quiz.questions.findIndex((q) => q.id === id);
    const next = [...quiz.questions];
    const j = idx + dir;
    if (j < 0 || j >= next.length) return;
    [next[idx], next[j]] = [next[j], next[idx]];
    update({ ...quiz, questions: next });
  };

  const editQuestion = (id: string, patch: Partial<Question>) => {
    update({ ...quiz, questions: quiz.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) });
    if (patch.options || patch.text) resetReview(id);
  };

  const editOption = (qid: string, oid: string, patch: Partial<{ text: string; correct: boolean }>) => {
    update({
      ...quiz,
      questions: quiz.questions.map((q) =>
        q.id === qid
          ? { ...q, options: q.options.map((o) => (o.id === oid ? { ...o, ...patch } : o)) }
          : q,
      ),
    });
    resetReview(qid);
  };

  const addOption = (qid: string) => {
    update({
      ...quiz,
      questions: quiz.questions.map((q) =>
        q.id === qid
          ? {
              ...q,
              options: [
                ...q.options,
                { id: Math.random().toString(36).slice(2, 8), text: t.editor.newOption, correct: false },
              ],
            }
          : q,
      ),
    });
    resetReview(qid);
  };

  const removeOption = (qid: string, oid: string) => {
    update({
      ...quiz,
      questions: quiz.questions.map((q) =>
        q.id === qid ? { ...q, options: q.options.filter((o) => o.id !== oid) } : q,
      ),
    });
    resetReview(qid);
  };

  const regenerate = (id: string) => {
    const q = quiz.questions.find((x) => x.id === id);
    if (!q) return;
    const shuffled = [...q.options].sort(() => Math.random() - 0.5);
    editQuestion(id, {
      options: shuffled.map((o) => ({ ...o, id: Math.random().toString(36).slice(2, 8) })),
    });
    resetReview(id);
  };

  const bloomBars: Array<{ key: BloomKey; color: string }> = [
    { key: 'remember', color: 'bg-sky-500' },
    { key: 'understand', color: 'bg-indigo-500' },
    { key: 'apply', color: 'bg-amber-500' },
    { key: 'analyze', color: 'bg-violet-600' },
    { key: 'evaluate', color: 'bg-rose-500' },
    { key: 'create', color: 'bg-emerald-500' },
  ];

  const diffBars: Array<{ key: 'easy' | 'medium' | 'hard'; color: string }> = [
    { key: 'easy', color: 'bg-emerald-500' },
    { key: 'medium', color: 'bg-amber-500' },
    { key: 'hard', color: 'bg-rose-500' },
  ];

  const isBusy = bloomLoading || calibratingMode !== null;
  const activeStudyPack =
    quiz.studySummary ?? (quiz as Quiz & { studyPack?: Quiz['studySummary'] }).studyPack;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 overflow-x-hidden">
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-white/80 dark:bg-slate-950/80 border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button onClick={onBack} className="btn-ghost h-9 px-3 text-sm">
            <ArrowLeft size={16} /> {t.dashboard.backToDashboard}
          </button>
          <div className="flex items-center gap-2">
            <LangToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex-1 min-w-0">
            <input
              value={quiz.title}
              onChange={(e) => update({ ...quiz, title: e.target.value })}
              className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white bg-transparent border-none focus:outline-none focus:ring-0 w-full max-w-xl"
            />
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t.editor.subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={save} className="btn-secondary h-10 px-4 text-sm">
              {savedFlash ? (
                <>
                  <Check size={16} className="text-success-500" /> {t.editor.saved}
                </>
              ) : (
                <>
                  <Save size={16} /> {t.editor.save}
                </>
              )}
            </button>
            <button
              onClick={() => {
                persistQuiz(quiz);
                setShowClassroom(true);
              }}
              className="btn-secondary h-10 px-4 text-sm text-primary-600 dark:text-primary-400 border-primary-300 dark:border-primary-700/60"
            >
              <Users size={16} /> {classroomLabel}
            </button>
            <button onClick={() => onTakeQuiz(quiz)} className="btn-secondary h-10 px-4 text-sm">
              <Play size={16} /> {t.editor.takeQuiz}
            </button>
            <button onClick={() => setShowExport(true)} className="btn-primary h-10 px-4 text-sm">
              <Download size={16} /> {t.editor.export}
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-[1fr_320px] gap-6">
          {/* Study Pack + Questions list */}
          <div className="space-y-4">
            {activeStudyPack && (
              <div className="card p-5 border-primary-300/70 dark:border-violet-700/60 bg-gradient-to-br from-primary-50/40 via-white to-violet-50/40 dark:from-primary-950/20 dark:via-slate-900 dark:to-violet-950/20 animate-fade-up">
                <button
                  type="button"
                  onClick={() => setStudyPackOpen((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 text-start"
                >
                  <div className="flex items-center gap-2 font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                    <span className="w-8 h-8 rounded-lg bg-primary-600/15 text-primary-600 dark:text-violet-400 grid place-items-center shrink-0">
                      <BookOpen size={16} />
                    </span>
                    <span>{bu.studyPackTitle}</span>
                  </div>
                  <span className="btn-ghost h-8 w-8 !p-0 shrink-0">
                    {studyPackOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </span>
                </button>

                {studyPackOpen && (
                  <div dir="auto" className="mt-4 space-y-4 text-start animate-fade-in">
                    {activeStudyPack.overview && (
                      <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                        {activeStudyPack.overview}
                      </p>
                    )}

                    {activeStudyPack.keyPoints?.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-bold uppercase tracking-wide text-primary-600 dark:text-violet-400">
                          {bu.studyPackKeyPoints}
                        </div>
                        <ul className="list-disc ps-5 space-y-1 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                          {activeStudyPack.keyPoints.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {activeStudyPack.terms && activeStudyPack.terms.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-xs font-bold uppercase tracking-wide text-primary-600 dark:text-violet-400">
                          {bu.studyPackTerms}
                        </div>
                        <div className="grid sm:grid-cols-2 gap-2">
                          {activeStudyPack.terms.map((item, i) => (
                            <div
                              key={i}
                              className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 text-xs"
                            >
                              <span className="font-bold text-primary-600 dark:text-violet-400">
                                {item.term}:{' '}
                              </span>
                              <span className="text-slate-600 dark:text-slate-300">
                                {item.definition}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {quiz.questions.length === 0 ? (
              <div className="card p-12 text-center">
                <p className="text-slate-500 dark:text-slate-400">{t.editor.empty}</p>
                <button onClick={addQuestion} className="btn-primary mt-4 h-10 px-4 text-sm">
                  <Plus size={16} /> {t.editor.addQuestion}
                </button>
              </div>
            ) : (
              quiz.questions.map((q, i) => (
                <QuestionCard
                  key={q.id}
                  index={i}
                  question={q}
                  editing={editingId === q.id}
                  mlAnalysis={bloomById[q.id]}
                  bloomLabels={bu.blooms}
                  diffLabels={bu.diffs}
                  review={reviewStates[q.id] ?? { selected: [], revealed: false }}
                  onToggleSelect={(oid) => {
                    const cur = reviewStates[q.id]?.selected ?? [];
                    const multi = q.type === 'multiselect';
                    const nextSel = multi
                      ? cur.includes(oid)
                        ? cur.filter((x) => x !== oid)
                        : [...cur, oid]
                      : [oid];
                    setReview(q.id, { selected: nextSel });
                  }}
                  onReveal={() => setReview(q.id, { revealed: true })}
                  onEdit={() => setEditingId(q.id)}
                  onSave={() => setEditingId(null)}
                  onCancel={() => setEditingId(null)}
                  onDelete={() => remove(q.id)}
                  onDuplicate={() => duplicate(q.id)}
                  onMoveUp={() => move(q.id, -1)}
                  onMoveDown={() => move(q.id, 1)}
                  onRegenerate={() => regenerate(q.id)}
                  onChange={(patch) => editQuestion(q.id, patch)}
                  onOptionChange={(oid, patch) => editOption(q.id, oid, patch)}
                  onAddOption={() => addOption(q.id)}
                  onRemoveOption={(oid) => removeOption(q.id, oid)}
                />
              ))
            )}
            {quiz.questions.length > 0 && (
              <button onClick={addQuestion} className="btn-secondary w-full h-11 text-sm border-dashed">
                <Plus size={16} /> {t.editor.addQuestion}
              </button>
            )}
          </div>

          {/* Summary + Bloom ML & AI Calibration Sidebar */}
          <aside className="lg:sticky lg:top-24 self-start space-y-4">
            <div className="card p-5">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 size={18} className="text-primary-600" />
                <h3 className="font-bold text-slate-900 dark:text-white">{t.editor.summary}</h3>
              </div>
              <SummaryRow label={t.editor.totalQuestions} value={quiz.questions.length} />
              <div className="mt-4">
                <div className="text-xs text-slate-500 mb-2">{t.editor.typesDist}</div>
                <div className="flex flex-wrap gap-1.5">
                  {[...summary.types.entries()].map(([k, v]) => (
                    <span key={k} className="chip-slate">
                      {TYPE_LABELS[k as QuestionType]}: {v}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mt-4">
                <div className="text-xs text-slate-500 mb-2">{t.editor.difficultyDist}</div>
                <div className="flex flex-wrap gap-1.5">
                  {[...summary.diffs.entries()].map(([k, v]) => (
                    <span key={k} className="chip-slate">
                      {DIFFICULTY_LABELS[k as Difficulty]}: {v}
                    </span>
                  ))}
                </div>
              </div>
              <SummaryRow label={t.editor.withExplanations} value={summary.withExpl} />
              {quiz.sourceName && (
                <div className="mt-4 text-xs text-slate-400 truncate flex items-center gap-1.5">
                  <BookOpen size={12} /> {quiz.sourceName}
                </div>
              )}
            </div>

            {/* ML Bloom-6 & Difficulty Analyzer + AI Calibration Studio */}
            <div className="card p-5 space-y-4 border-violet-300/60 dark:border-violet-800/60">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Brain size={17} className="text-violet-600 dark:text-violet-400 shrink-0" />
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">{bu.title}</h3>
                </div>
                {!isPro && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-primary-600 to-violet-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm shrink-0">
                    <Lock size={10} className="text-amber-300" />
                    MAX
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleAnalyzeBloom}
                disabled={isBusy || quiz.questions.length === 0}
                className="btn-secondary w-full h-9 text-xs justify-center"
              >
                {bloomLoading ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : !isPro ? (
                  <Lock size={13} className="text-primary-500 dark:text-violet-400" />
                ) : (
                  <Sparkles size={13} className="text-violet-600 dark:text-violet-400" />
                )}
                <span>
                  {bloomLoading ? bu.analyzing : bloomResult ? bu.reanalyze : bu.analyzeBtn}
                </span>
              </button>

              {bloomError && (
                <div className="text-xs text-error-600 flex items-center gap-1.5">
                  <AlertCircle size={13} className="shrink-0" /> <span>{bloomError}</span>
                </div>
              )}

              {calibrateFlash && (
                <div className="p-2.5 rounded-xl bg-success-500/10 border border-success-500/25 text-xs font-semibold text-success-700 dark:text-success-400 flex items-center gap-1.5 animate-fade-in">
                  <CheckCircle2 size={14} className="shrink-0" />
                  <span>{bu.calibratedOk}</span>
                </div>
              )}

              {bloomResult && (
                <div className="space-y-3.5 pt-1 animate-fade-in">
                  {/* توزيع هرم بلوم السداسي */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                      {bu.bloomDist}
                    </div>
                    {bloomBars.map((b) => {
                      const count = bloomResult.bloom_distribution[b.key] ?? 0;
                      const pct = bloomResult.total > 0 ? Math.round((count / bloomResult.total) * 100) : 0;
                      return (
                        <div key={b.key} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-600 dark:text-slate-300 font-medium">
                              {bu.blooms[b.key]}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white" dir="ltr">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${b.color} transition-all`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* توزيع الصعوبة المتوقعة من الـ ML */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                      {bu.mlDiffDist}
                    </div>
                    {diffBars.map((d) => {
                      const count = bloomResult.difficulty_distribution[d.key] ?? 0;
                      const pct = bloomResult.total > 0 ? Math.round((count / bloomResult.total) * 100) : 0;
                      return (
                        <div key={d.key} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-600 dark:text-slate-300 font-medium">
                              {bu.diffs[d.key]}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white" dir="ltr">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${d.color} transition-all`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={handleApplyMlDifficulties}
                    className="btn-ghost w-full h-8 text-xs justify-center border border-slate-200 dark:border-slate-800"
                  >
                    {appliedDiffFlash ? (
                      <>
                        <Check size={13} className="text-success-500" /> {bu.appliedMsg}
                      </>
                    ) : (
                      <>
                        <Check size={13} /> {bu.applyDiffBtn}
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* قسم التحكم في الصعوبة وموازنة هرم بلوم السداسي (AI Calibration) */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
                  <SlidersHorizontal size={14} className="text-primary-600 shrink-0" />
                  <span>{bu.calibrateTitle}</span>
                </div>

                {/* 1. التحكم في مستوى الصعوبة */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                    <Gauge size={12} /> {bu.diffControlLabel}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['easy', 'medium', 'hard', 'mixed'] as TargetDifficulty[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setTargetDifficulty(d)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold border transition-all ${
                          targetDifficulty === d
                            ? d === 'hard'
                              ? 'bg-rose-600 text-white border-rose-600'
                              : d === 'easy'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : d === 'medium'
                                  ? 'bg-amber-500 text-white border-amber-500'
                                  : 'bg-primary-600 text-white border-primary-600'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-primary-400'
                        }`}
                      >
                        {bu.diffs[d]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. التحكم في نسب هرم بلوم السداسي */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-slate-500">{bu.bloomControlLabel}</span>
                  </div>

                  {/* قوالب سريعة */}
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setBloomWeights({
                          remember: 15,
                          understand: 25,
                          apply: 25,
                          analyze: 15,
                          evaluate: 10,
                          create: 10,
                        })
                      }
                      className="px-2 py-1 rounded-md text-[10px] font-bold bg-violet-500/10 text-violet-700 dark:text-violet-300 hover:bg-violet-500/20"
                    >
                      {bu.presetBalanced}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBloomWeights({
                          remember: 5,
                          understand: 15,
                          apply: 45,
                          analyze: 20,
                          evaluate: 10,
                          create: 5,
                        })
                      }
                      className="px-2 py-1 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
                    >
                      {bu.presetPractical}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBloomWeights({
                          remember: 5,
                          understand: 10,
                          apply: 15,
                          analyze: 30,
                          evaluate: 20,
                          create: 20,
                        })
                      }
                      className="px-2 py-1 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                    >
                      {bu.presetTheory}
                    </button>
                  </div>

                  {/* أشرطة التمرير لمستويات بلوم الستة */}
                  <div className="space-y-2 pt-1">
                    {ALL_BLOOM_KEYS.map((k) => (
                      <div key={k} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-600 dark:text-slate-300 font-medium">
                            {bu.blooms[k]}
                          </span>
                          <span className="font-bold text-primary-600 dark:text-primary-400" dir="ltr">
                            {normalizedBloomPct[k]}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={bloomWeights[k]}
                          onChange={(e) =>
                            setBloomWeights((prev) => ({ ...prev, [k]: Number(e.target.value) }))
                          }
                          className="w-full h-1.5 accent-primary-600 cursor-pointer"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* أزرار التنفيذ */}
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    disabled={isBusy || quiz.questions.length === 0}
                    onClick={() => handleCalibrateQuiz('rewrite')}
                    className="btn-primary w-full h-9 text-xs justify-center"
                  >
                    {calibratingMode === 'rewrite' ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Wand2 size={14} />
                    )}
                    <span>{calibratingMode === 'rewrite' ? bu.rewriting : bu.rewriteBtn}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy || quiz.questions.length === 0}
                    onClick={() => handleCalibrateQuiz('add')}
                    className="btn-secondary w-full h-9 text-xs justify-center"
                  >
                    {calibratingMode === 'add' ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Plus size={14} />
                    )}
                    <span>{calibratingMode === 'add' ? bu.addingMissing : bu.addMissingBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {showExport && <ExportModal quiz={quiz} onClose={() => setShowExport(false)} />}
      {showClassroom && <ClassroomModal quiz={quiz} onClose={() => setShowClassroom(false)} />}
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
      <span className="text-sm text-slate-500 dark:text-slate-400">{label}</span>
      <span className="text-sm font-bold text-slate-900 dark:text-white">{value}</span>
    </div>
  );
}

interface CardProps {
  index: number;
  question: Question;
  editing: boolean;
  mlAnalysis?: BloomClassificationItem;
  bloomLabels: Record<BloomKey, string>;
  diffLabels: Record<TargetDifficulty, string>;
  review: ReviewState;
  onToggleSelect: (oid: string) => void;
  onReveal: () => void;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRegenerate: () => void;
  onChange: (patch: Partial<Question>) => void;
  onOptionChange: (oid: string, patch: Partial<{ text: string; correct: boolean }>) => void;
  onAddOption: () => void;
  onRemoveOption: (oid: string) => void;
}

function QuestionCard(p: CardProps) {
  const { t } = useApp();
  const q = p.question;
  const { selected, revealed } = p.review;

  const correctIds = useMemo(
    () => new Set(q.options.filter((o) => o.correct).map((o) => o.id)),
    [q.options],
  );

  const isOptionCorrect = (oid: string) => correctIds.has(oid);
  const isOptionSelected = (oid: string) => selected.includes(oid);

  return (
    <div className="card p-5 animate-fade-up">
      <div className="flex items-start gap-3">
        <div className="flex flex-col items-center gap-1 pt-1">
          <GripVertical size={16} className="text-slate-300 dark:text-slate-600" />
          <span className="text-xs font-bold text-primary-600 dark:text-primary-400">{p.index + 1}</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="chip-primary">{TYPE_LABELS[q.type]}</span>
            <span className="chip-slate">{DIFFICULTY_LABELS[q.difficulty]}</span>
            {p.mlAnalysis && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  BLOOM_BADGE_STYLES[p.mlAnalysis.bloom as BloomKey] ??
                  'bg-violet-500/15 text-violet-700 dark:text-violet-300'
                }`}
              >
                <Brain size={11} />
                {p.bloomLabels[p.mlAnalysis.bloom as BloomKey] ?? p.mlAnalysis.bloom} ·{' '}
                {p.diffLabels[p.mlAnalysis.difficulty as TargetDifficulty] ?? p.mlAnalysis.difficulty} (
                {Math.round(p.mlAnalysis.confidence)}%)
              </span>
            )}
          </div>

          {p.editing ? (
            <textarea
              value={q.text}
              onChange={(e) => p.onChange({ text: e.target.value })}
              className="input min-h-[80px] text-sm font-semibold"
            />
          ) : (
            <p className="font-semibold text-slate-900 dark:text-white text-sm leading-relaxed">{q.text}</p>
          )}

          <div className="mt-3 space-y-1.5">
            {q.options.map((opt, oi) => {
              if (p.editing) {
                return (
                  <div key={opt.id} className="flex items-center gap-2">
                    <span
                      className={`w-6 h-6 rounded-full grid place-items-center text-[10px] font-bold shrink-0 ${
                        opt.correct ? 'bg-success-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {String.fromCharCode(65 + oi)}
                    </span>
                    <input
                      value={opt.text}
                      onChange={(e) => p.onOptionChange(opt.id, { text: e.target.value })}
                      className="input h-8 text-sm flex-1"
                    />
                    <button
                      onClick={() => p.onOptionChange(opt.id, { correct: !opt.correct })}
                      className={`btn h-8 w-8 !p-0 ${
                        opt.correct ? 'bg-success-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      <Check size={14} />
                    </button>
                    {q.options.length > 2 && (
                      <button onClick={() => p.onRemoveOption(opt.id)} className="btn-ghost h-8 w-8 !p-0">
                        <X size={14} />
                      </button>
                    )}
                  </div>
                );
              }

              const isSelected = isOptionSelected(opt.id);
              const isCorrect = isOptionCorrect(opt.id);

              let stateClasses: string;
              let icon: React.ReactNode = null;
              if (revealed) {
                if (isCorrect) {
                  stateClasses = 'border-success-500 bg-success-500/10 text-success-700 dark:text-success-300';
                  icon = <CheckCircle2 size={16} className="text-success-500 shrink-0" />;
                } else if (isSelected) {
                  stateClasses = 'border-error-500 bg-error-500/10 text-error-700 dark:text-error-300';
                  icon = <XCircle size={16} className="text-error-500 shrink-0" />;
                } else {
                  stateClasses = 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400';
                }
              } else {
                stateClasses = isSelected
                  ? 'border-primary-500 bg-primary-50/60 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300'
                  : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-primary-300';
              }

              return (
                <button
                  key={opt.id}
                  onClick={() => p.onToggleSelect(opt.id)}
                  disabled={revealed}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 text-start transition-all ${stateClasses} ${
                    revealed ? 'cursor-default' : 'cursor-pointer'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full grid place-items-center text-[10px] font-bold shrink-0 ${
                      isSelected || (revealed && isCorrect)
                        ? 'bg-current/20'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {String.fromCharCode(65 + oi)}
                  </span>
                  <span className="text-sm flex-1">{opt.text}</span>
                  {icon}
                </button>
              );
            })}
            {p.editing && q.options.length < 6 && (
              <button onClick={p.onAddOption} className="btn-ghost h-8 px-3 text-xs">
                <Plus size={13} /> {t.editor.addOption}
              </button>
            )}
          </div>

          {p.editing && (
            <div className="mt-3 flex gap-2">
              <select
                value={q.type}
                onChange={(e) => p.onChange({ type: e.target.value as QuestionType })}
                className="input h-8 text-xs !w-auto flex-1"
              >
                {(['mcq', 'truefalse', 'multiselect', 'fillblank'] as const).map((tp) => (
                  <option key={tp} value={tp}>
                    {TYPE_LABELS[tp]}
                  </option>
                ))}
              </select>
              <select
                value={q.difficulty}
                onChange={(e) => p.onChange({ difficulty: e.target.value as Difficulty })}
                className="input h-8 text-xs !w-auto flex-1"
              >
                {(['easy', 'medium', 'hard'] as const).map((d) => (
                  <option key={d} value={d}>
                    {DIFFICULTY_LABELS[d]}
                  </option>
                ))}
              </select>
            </div>
          )}

          {p.editing && (
            <div className="mt-3">
              <label className="label text-xs">{t.editor.explanation}</label>
              <textarea
                value={q.explanation ?? ''}
                onChange={(e) => p.onChange({ explanation: e.target.value || undefined })}
                className="input min-h-[50px] text-xs"
              />
            </div>
          )}

          {!p.editing && revealed && q.explanation && (
            <div className="mt-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-600 dark:text-slate-400 leading-relaxed animate-fade-in">
              <span className="font-semibold">{t.editor.explanation}: </span>
              {q.explanation}
            </div>
          )}

          {!p.editing && (
            <div className="mt-3">
              {revealed ? (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                  <CheckCircle2 size={14} className="text-success-500" /> {t.editor.answerRevealed}
                </div>
              ) : (
                <button onClick={p.onReveal} className="btn-secondary h-8 px-3 text-xs">
                  <Eye size={14} /> {t.editor.showAnswer}
                </button>
              )}
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-1.5">
            {p.editing ? (
              <>
                <button onClick={p.onSave} className="btn-primary h-8 px-3 text-xs">
                  <Check size={13} /> {t.editor.save}
                </button>
                <button onClick={p.onCancel} className="btn-secondary h-8 px-3 text-xs">
                  <X size={13} /> {t.editor.cancel}
                </button>
              </>
            ) : (
              <>
                <button onClick={p.onEdit} className="btn-secondary h-8 px-3 text-xs">
                  <Pencil size={13} /> {t.editor.edit}
                </button>
                <button onClick={p.onDuplicate} className="btn-ghost h-8 px-3 text-xs">
                  <Copy size={13} /> {t.editor.duplicate}
                </button>
                <button onClick={p.onRegenerate} className="btn-ghost h-8 px-3 text-xs">
                  <RotateCcw size={13} /> {t.editor.regenerate}
                </button>
                <button onClick={p.onDelete} className="btn-ghost h-8 px-3 text-xs text-error-500 hover:bg-error-500/10">
                  <Trash2 size={13} /> {t.editor.delete}
                </button>
                <div className="flex-1" />
                <button onClick={p.onMoveUp} className="btn-ghost h-8 w-8 !p-0">
                  <ChevronUp size={14} />
                </button>
                <button onClick={p.onMoveDown} className="btn-ghost h-8 w-8 !p-0">
                  <ChevronDown size={14} />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}