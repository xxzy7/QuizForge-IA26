import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  ArrowLeft, Brain, BarChart3, Settings, Crown, LogOut, Check, Loader2,
  GraduationCap, Flame, Trophy, Target, Clock, AlertTriangle, Sparkles,
  User as UserIcon, Wand2, Lock, RefreshCw, FolderOpen, Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { ThemeToggle, LangToggle } from '../components/Brand';
import { getSaasT } from '../lib/saasI18n';
import { generateQuizWithCloudflare } from '../lib/cloudflare';
import { predictReadiness, type ReadinessPrediction } from '../lib/mlApi';
import {
  subscribeClassroomScoresForQuizzes,
  type ClassroomProfileScore,
} from '../lib/classroom';
import {
  defaultSettings,
  type AIProfile,
  type DefaultQuizPrefs,
  type Language,
  type Quiz,
} from '../types';

interface Props {
  onBack: () => void;
  onOpenQuiz: (id: string) => void;
  onQuizCreated?: (quiz: Quiz) => void;
}

const UNCATEGORIZED_FOLDER = '__uncategorized__';

function isClassroomAttempt(att: unknown): boolean {
  if (!att || typeof att !== 'object') return false;
  const record = att as Record<string, unknown>;
  if (
    record.source === 'classroom' ||
    record.origin === 'classroom' ||
    record.isClassroom === true ||
    record.isStudentAttempt === true ||
    Boolean(record.classroomId) ||
    Boolean(record.classroomCode) ||
    Boolean(record.roomCode) ||
    Boolean(record.studentName)
  ) {
    return true;
  }
  const title = String(record.quizTitle ?? '').toLowerCase();
  return title.includes('[classroom]') || title.includes('(classroom)') || title.includes('رابط الصف');
}

const pageText: Record<
  Language,
  {
    back: string;
    tabAI: string;
    tabStats: string;
    tabAccount: string;
    completion: string;
    defaultsTitle: string;
    defaultsSub: string;
    saveAll: string;
    avgScore: string;
    completed: string;
    streak: string;
    days: string;
    bestScore: string;
    historyTitle: string;
    noAttempts: string;
    noAttemptsInFolder: string;
    classroomTitle: string;
    classroomSub: string;
    noClassroomScores: string;
    reviewTitle: string;
    reviewSub: string;
    noMistakes: string;
    generateReviewBtn: string;
    reviewQuizTitle: string;
    reviewFolderName: string;
    openQuiz: string;
    accountTitle: string;
    displayName: string;
    saveName: string;
    nameSaved: string;
    planCardTitle: string;
    subjectFilterLabel: string;
    uncategorized: string;
    coverageLabel: (practiced: number, total: number) => string;
    mlTitle: string;
    mlSub: string;
    mlPredictedGrade: string;
    mlReadiness: string;
    mlRecDiff: string;
    mlLoading: string;
    mlOffline: string;
    mlRetry: string;
    mlNeedAttempt: string;
    mlProLock: string;
    mlLevels: Record<'ready' | 'almost_ready' | 'needs_practice', string>;
    mlDiffs: Record<'easy' | 'medium' | 'hard', string>;
  }
> = {
  en: {
    back: 'Back to Dashboard',
    tabAI: 'AI Profile & Defaults',
    tabStats: 'Performance & History',
    tabAccount: 'Account & Plan',
    completion: 'Profile completeness',
    defaultsTitle: 'Default Quiz Generation Preferences',
    defaultsSub: 'Pre-filled automatically whenever you create a new quiz.',
    saveAll: 'Save AI Profile & Preferences',
    avgScore: 'Average Score',
    completed: 'Quizzes Taken',
    streak: 'Study Streak',
    days: 'days',
    bestScore: 'Best Score',
    historyTitle: 'Recent Quiz Attempts',
    noAttempts: 'No completed quiz attempts yet. Take any quiz to track your progress here.',
    noAttemptsInFolder: 'No attempts in this subject folder yet. Take a quiz from this folder to predict your grade.',
    classroomTitle: 'Student Scores (Classroom Link)',
    classroomSub: 'Scores submitted by students via classroom links — separated from your personal attempts and mistakes.',
    noClassroomScores: 'No student scores from classroom links recorded in this folder yet.',
    reviewTitle: 'Questions to Review (Recent Mistakes)',
    reviewSub: 'Your own missed questions — separated from classroom student scores.',
    noMistakes: 'Great job! No personal missed questions recorded in this folder.',
    generateReviewBtn: 'Generate Reinforcement Quiz',
    reviewQuizTitle: 'Mistake Reinforcement Quiz',
    reviewFolderName: 'Review',
    openQuiz: 'Open Quiz',
    accountTitle: 'Account Information',
    displayName: 'Display Name',
    saveName: 'Update Name',
    nameSaved: 'Updated!',
    planCardTitle: 'Subscription & Monthly Usage',
    subjectFilterLabel: 'Select Subject (Folder):',
    uncategorized: 'Uncategorized',
    coverageLabel: (p, tot) => `${p}/${tot} quizzes covered`,
    mlTitle: 'ML Exam Readiness & Grade Predictor',
    mlSub: 'Predicted by our 5-Fold Stacking model based on your personal scores, speed, trend, and streak.',
    mlPredictedGrade: 'Predicted Exam Grade',
    mlReadiness: 'Exam Readiness',
    mlRecDiff: 'Recommended Next Difficulty',
    mlLoading: 'Calculating predicted grade...',
    mlOffline: 'ML Engine is offline. Start uvicorn & cloudflared to see predictions.',
    mlRetry: 'Retry',
    mlNeedAttempt: 'Complete at least one quiz in this subject to unlock your ML predicted grade (/20).',
    mlProLock: 'Upgrade to Max to unlock ML Exam Readiness & Predicted Grade (/20).',
    mlLevels: {
      ready: 'Exam Ready',
      almost_ready: 'Almost Ready',
      needs_practice: 'Needs More Practice',
    },
    mlDiffs: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
  },
  fr: {
    back: 'Retour au tableau de bord',
    tabAI: 'Profil IA & Préférences',
    tabStats: 'Statistiques & Historique',
    tabAccount: 'Compte & Abonnement',
    completion: 'Profil complété',
    defaultsTitle: 'Préférences de génération par défaut',
    defaultsSub: 'Pré-remplies automatiquement à chaque création de quiz.',
    saveAll: 'Enregistrer le profil IA et préférences',
    avgScore: 'Score moyen',
    completed: 'Quiz terminés',
    streak: 'Série d’étude',
    days: 'jours',
    bestScore: 'Meilleur score',
    historyTitle: 'Tentatives récentes',
    noAttempts: 'Aucune tentative enregistrée. Passez un quiz pour suivre votre progression ici.',
    noAttemptsInFolder: 'Aucune tentative dans cette matière. Passez un quiz de ce dossier pour estimer votre note.',
    classroomTitle: 'Notes des élèves (Lien de classe)',
    classroomSub: 'Résultats des élèves via le lien de classe — distincts de vos erreurs et tentatives personnelles.',
    noClassroomScores: 'Aucune note d’élève via lien de classe dans ce dossier.',
    reviewTitle: 'Questions à réviser (Vos erreurs)',
    reviewSub: 'Vos propres erreurs — séparées des scores des élèves via le lien de classe.',
    noMistakes: 'Bravo ! Aucune erreur personnelle enregistrée dans ce dossier.',
    generateReviewBtn: 'Générer un quiz de renforcement',
    reviewQuizTitle: 'Quiz de renforcement',
    reviewFolderName: 'Révision',
    openQuiz: 'Ouvrir',
    accountTitle: 'Informations du compte',
    displayName: 'Nom affiché',
    saveName: 'Mettre à jour',
    nameSaved: 'Mis à jour !',
    planCardTitle: 'Abonnement et utilisation mensuelle',
    subjectFilterLabel: 'Choisir une matière (dossier) :',
    uncategorized: 'Sans dossier',
    coverageLabel: (p, tot) => `${p}/${tot} quiz couverts`,
    mlTitle: 'Prédiction de Note & Préparation (ML)',
    mlSub: 'Estimé par notre modèle Stacking 5-Fold selon vos scores personnels, vitesse, tendance et régularité.',
    mlPredictedGrade: 'Note estimée à l’examen',
    mlReadiness: 'Niveau de préparation',
    mlRecDiff: 'Difficulté recommandée',
    mlLoading: 'Calcul de la note prédite...',
    mlOffline: 'Moteur ML hors ligne. Vérifiez uvicorn et cloudflared.',
    mlRetry: 'Réessayer',
    mlNeedAttempt: 'Terminez au moins un quiz dans cette matière pour débloquer votre note (/20).',
    mlProLock: 'Passez à Max pour débloquer la prédiction de note (/20) par ML.',
    mlLevels: {
      ready: 'Prêt pour l’examen',
      almost_ready: 'Presque prêt',
      needs_practice: 'Besoin d’entraînement',
    },
    mlDiffs: { easy: 'Facile', medium: 'Moyen', hard: 'Difficile' },
  },
  ar: {
    back: 'العودة إلى لوحة التحكم',
    tabAI: 'البروفايل الذكي والتفضيلات',
    tabStats: 'الإحصائيات والسجل',
    tabAccount: 'الحساب والاشتراك',
    completion: 'اكتمال البروفايل',
    defaultsTitle: 'الإعدادات الافتراضية لتوليد الاختبارات',
    defaultsSub: 'تُعبّأ تلقائياً في كل مرة تنشئ فيها اختباراً جديداً.',
    saveAll: 'حفظ البروفايل والإعدادات',
    avgScore: 'متوسط الدرجات',
    completed: 'الاختبارات المنجزة',
    streak: 'سلسلة الدراسة',
    days: 'أيام',
    bestScore: 'أفضل نتيجة',
    historyTitle: 'سجل محاولاتك الأخيرة',
    noAttempts: 'لم تُنهِ أي اختبار بعد. قم بحل أي اختبار لتظهر إحصائياتك وتقدمك هنا.',
    noAttemptsInFolder: 'لا توجد محاولات لك في هذه المادة بعد. حلّ اختباراً من هذا المجلد لتوقّع علامتك.',
    classroomTitle: 'نقاط التلاميذ (من رابط الصف)',
    classroomSub: 'نتائج التلاميذ القادمة من رابط الصف — مفصولة تماماً عن محاولاتك وأخطائك الشخصية.',
    noClassroomScores: 'لا توجد نقاط تلاميذ مسجلة من رابط الصف في هذا المجلد حالياً.',
    reviewTitle: 'أسئلة تحتاج مراجعة (أخطاؤك الشخصية)',
    reviewSub: 'أخطاؤك أنت في الاختبارات — مفصولة عن نقاط التلاميذ من رابط الصف.',
    noMistakes: 'ممتاز! لا توجد أخطاء شخصية مسجلة في هذا المجلد.',
    generateReviewBtn: 'ولّد اختبار تقوية من أخطائي',
    reviewQuizTitle: 'اختبار تقوية من الأخطاء',
    reviewFolderName: 'المراجعة والأخطاء',
    openQuiz: 'فتح الاختبار',
    accountTitle: 'بيانات الحساب',
    displayName: 'الاسم الظاهر',
    saveName: 'تحديث الاسم',
    nameSaved: 'تم التحديث!',
    planCardTitle: 'الاشتراك والاستهلاك الشهري',
    subjectFilterLabel: 'اختر المادة (المجلد):',
    uncategorized: 'بدون مجلد',
    coverageLabel: (p, tot) => `تغطية ${p} من ${tot} اختبارات`,
    mlTitle: 'توقّع الجاهزية والعلامة في الامتحان (ML)',
    mlSub: 'محسوب عبر نموذج 5-Fold Stacking بناءً على درجاتك الشخصية وسرعتك وتطوّرك في المادة المختارة.',
    mlPredictedGrade: 'العلامة المتوقعة',
    mlReadiness: 'نسبة الجاهزية',
    mlRecDiff: 'الصعوبة المقترحة للاختبار القادم',
    mlLoading: 'جارٍ حساب العلامة المتوقعة...',
    mlOffline: 'محرك الـ ML غير متصل حالياً. تأكد من تشغيل الخادم والنفق.',
    mlRetry: 'إعادة المحاولة',
    mlNeedAttempt: 'أنهِ اختباراً واحداً على الأقل في هذه المادة ليتوقّع النموذج علامتك (/20).',
    mlProLock: 'قم بالترقية إلى Max لتفعيل توقّع الجاهزية والعلامة (/20) بالذكاء الاصطناعي.',
    mlLevels: {
      ready: 'جاهز للامتحان',
      almost_ready: 'قريب من الجاهزية',
      needs_practice: 'يحتاج تدريباً إضافياً',
    },
    mlDiffs: { easy: 'سهل', medium: 'متوسط', hard: 'صعب' },
  },
};

function computeStudyStreak(timestamps: number[]): number {
  if (timestamps.length === 0) return 0;
  const days = Array.from(
    new Set(
      timestamps.map((ts) => {
        const d = new Date(ts);
        return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      }),
    ),
  );
  const today = new Date();
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (days.includes(key)) {
      streak++;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }
  return streak;
}

export function ProfilePage({ onBack, onOpenQuiz, onQuizCreated }: Props) {
  const {
    user,
    profile,
    tier,
    limits,
    generationsUsed,
    canGenerate,
    attempts,
    updateAIProfile,
    updateDefaultPrefs,
    updateAccountName,
    recordGenerationUsage,
    logout,
  } = useAuth();
  const { lang, t, quizzes, persistQuiz, openPricingModal } = useApp();
  const tr = getSaasT(lang).profile;
  const unlimitedLabel = getSaasT(lang).dashboard.unlimited;
  const pt = pageText[lang] ?? pageText.en;

  const [activeTab, setActiveTab] = useState<'ai' | 'stats' | 'account'>('ai');
  const [classroomScores, setClassroomScores] = useState<ClassroomProfileScore[]>([]);

  useEffect(() => {
    if (!user?.uid) {
      setClassroomScores([]);
      return;
    }
    return subscribeClassroomScoresForQuizzes({
      ownerId: user.uid,
      quizzes,
      onChange: setClassroomScores,
    });
  }, [user?.uid, quizzes]);

  const quizById = useMemo(() => {
    const map = new Map<string, Quiz>();
    for (const q of quizzes) map.set(q.id, q);
    return map;
  }, [quizzes]);

  const getAttemptFolder = useCallback(
    (quizId: string) => {
      const q = quizById.get(quizId);
      const clean = q?.folder?.trim();
      return clean ? clean : UNCATEGORIZED_FOLDER;
    },
    [quizById],
  );

  // محاولات المستخدم الشخصية فقط (استبعاد أي محاولة مصنفة كصف)
  const personalAttempts = useMemo(() => {
    return attempts.filter((a) => !isClassroomAttempt(a));
  }, [attempts]);

  // المواد / الفولدرات فقط (بدون "جميع الاختبارات")
  const folderOptions = useMemo(() => {
    const folderMap = new Map<string, number>();
    for (const q of quizzes) {
      const f = q.folder?.trim();
      if (f && !folderMap.has(f)) {
        folderMap.set(f, 0);
      }
    }
    let uncategorizedCount = 0;
    for (const a of personalAttempts) {
      const f = getAttemptFolder(a.quizId);
      if (f === UNCATEGORIZED_FOLDER) {
        uncategorizedCount++;
      } else {
        folderMap.set(f, (folderMap.get(f) || 0) + 1);
      }
    }

    const list = Array.from(folderMap.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ id: name, label: name, count }));

    if (uncategorizedCount > 0 || list.length === 0) {
      list.push({ id: UNCATEGORIZED_FOLDER, label: pt.uncategorized, count: uncategorizedCount });
    }
    return list;
  }, [quizzes, personalAttempts, getAttemptFolder, pt.uncategorized]);

  const [selectedFolder, setSelectedFolder] = useState<string>(UNCATEGORIZED_FOLDER);

  useEffect(() => {
    if (folderOptions.length === 0) return;
    if (!folderOptions.some((f) => f.id === selectedFolder)) {
      setSelectedFolder(folderOptions[0].id);
    }
  }, [folderOptions, selectedFolder]);

  const [aiForm, setAiForm] = useState<AIProfile>({
    role: profile?.aiProfile?.role ?? 'student',
    educationLevel: profile?.aiProfile?.educationLevel ?? '',
    fieldOfStudy: profile?.aiProfile?.fieldOfStudy ?? '',
    learningGoal: profile?.aiProfile?.learningGoal ?? '',
    weakAreas: profile?.aiProfile?.weakAreas ?? '',
  });

  const [prefsForm, setPrefsForm] = useState<DefaultQuizPrefs>({
    language: profile?.defaultPrefs?.language ?? 'auto',
    difficulty: profile?.defaultPrefs?.difficulty ?? 'medium',
    type: profile?.defaultPrefs?.type ?? 'mcq',
    explanations: profile?.defaultPrefs?.explanations ?? 'brief',
  });

  const [displayName, setDisplayName] = useState(user?.displayName || profile?.displayName || '');
  const [savingAI, setSavingAI] = useState(false);
  const [savedAI, setSavedAI] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [savedName, setSavedName] = useState(false);
  const [generatingReview, setGeneratingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const [readiness, setReadiness] = useState<ReadinessPrediction | null>(null);
  const [mlLoading, setMlLoading] = useState(false);
  const [mlError, setMlError] = useState<string | null>(null);

  const completionPct = useMemo(() => {
    const checks = [
      Boolean(aiForm.role),
      Boolean(aiForm.educationLevel.trim()),
      Boolean(aiForm.fieldOfStudy.trim()),
      Boolean(aiForm.learningGoal.trim()),
      Boolean(aiForm.weakAreas?.trim()),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [aiForm]);

  const filteredAttempts = useMemo(() => {
    return personalAttempts.filter((a) => getAttemptFolder(a.quizId) === selectedFolder);
  }, [personalAttempts, selectedFolder, getAttemptFolder]);

  const filteredClassroomScores = useMemo(() => {
    return classroomScores.filter((s) => s.folder === selectedFolder);
  }, [classroomScores, selectedFolder]);

  const folderCoverage = useMemo(() => {
    const folderQuizzes = quizzes.filter(
      (q) => (q.folder?.trim() || UNCATEGORIZED_FOLDER) === selectedFolder,
    );
    const practicedIds = new Set(filteredAttempts.map((a) => a.quizId));
    const practicedCount = folderQuizzes.filter((q) => practicedIds.has(q.id)).length;
    return { practiced: practicedCount, total: folderQuizzes.length };
  }, [quizzes, filteredAttempts, selectedFolder]);

  const stats = useMemo(() => {
    if (filteredAttempts.length === 0) {
      return {
        avg: 0,
        best: 0,
        streak: 0,
        recentTrend: 0,
        avgSecPerQ: 20,
        mistakesRatio: 0,
        hardQRatio: 0.3,
        recentMistakes: [] as string[],
      };
    }

    const avg = Math.round(
      filteredAttempts.reduce((s, a) => s + a.percentage, 0) / filteredAttempts.length,
    );
    const best = Math.max(...filteredAttempts.map((a) => a.percentage));
    const streak = computeStudyStreak(filteredAttempts.map((a) => a.completedAt));

    const chrono = [...filteredAttempts].sort((a, b) => a.completedAt - b.completedAt);
    let recentTrend = 0;
    if (chrono.length >= 2) {
      const mid = Math.floor(chrono.length / 2);
      const olderAvg = chrono.slice(0, mid).reduce((s, a) => s + a.percentage, 0) / mid;
      const newerAvg =
        chrono.slice(mid).reduce((s, a) => s + a.percentage, 0) / (chrono.length - mid);
      recentTrend = Number((newerAvg - olderAvg).toFixed(1));
    }

    const totalDur = filteredAttempts.reduce((s, a) => s + (a.durationSeconds || 0), 0);
    const totalQs = filteredAttempts.reduce((s, a) => s + Math.max(1, a.total || 1), 0);
    const totalScore = filteredAttempts.reduce((s, a) => s + (a.score || 0), 0);
    const avgSecPerQ = Number(Math.max(2, Math.min(180, totalDur / Math.max(1, totalQs))).toFixed(1));
    const mistakesRatio = Number(
      Math.max(0, Math.min(1, (totalQs - totalScore) / Math.max(1, totalQs))).toFixed(3),
    );

    let hardCount = 0;
    let labeledCount = 0;
    const seenQuizIds = new Set(filteredAttempts.map((a) => a.quizId));
    for (const qId of seenQuizIds) {
      const qObj = quizById.get(qId);
      if (!qObj) continue;
      for (const item of qObj.questions) {
        const diff = (item as { difficulty?: string }).difficulty;
        if (diff) {
          labeledCount++;
          if (diff === 'hard') hardCount++;
        }
      }
    }
    const fallbackHard =
      profile?.defaultPrefs?.difficulty === 'hard'
        ? 0.6
        : profile?.defaultPrefs?.difficulty === 'easy'
          ? 0.15
          : 0.3;
    const hardQRatio =
      labeledCount > 0 ? Number((hardCount / labeledCount).toFixed(2)) : fallbackHard;

    const mistakesSet = new Set<string>();
    for (const a of filteredAttempts) {
      for (const w of a.wrongQuestions ?? []) {
        if (mistakesSet.size < 12) mistakesSet.add(w);
      }
    }

    return {
      avg,
      best,
      streak,
      recentTrend,
      avgSecPerQ,
      mistakesRatio,
      hardQRatio,
      recentMistakes: Array.from(mistakesSet),
    };
  }, [filteredAttempts, quizById, profile?.defaultPrefs?.difficulty]);

  const fetchReadiness = useCallback(async () => {
    if (tier !== 'pro') return;
    if (filteredAttempts.length === 0) {
      setReadiness(null);
      setMlError(null);
      return;
    }
    setMlLoading(true);
    setMlError(null);
    try {
      const res = await predictReadiness({
        attempts_count: filteredAttempts.length,
        avg_score: stats.avg,
        best_score: stats.best,
        recent_trend: stats.recentTrend,
        avg_sec_per_q: stats.avgSecPerQ,
        streak_days: stats.streak,
        mistakes_ratio: stats.mistakesRatio,
        hard_q_ratio: stats.hardQRatio,
      });
      setReadiness(res);
    } catch {
      setMlError(pt.mlOffline);
    } finally {
      setMlLoading(false);
    }
  }, [
    tier,
    filteredAttempts.length,
    stats.avg,
    stats.best,
    stats.recentTrend,
    stats.avgSecPerQ,
    stats.streak,
    stats.mistakesRatio,
    stats.hardQRatio,
    pt.mlOffline,
  ]);

  useEffect(() => {
    if (activeTab === 'stats' && tier === 'pro') {
      fetchReadiness();
    }
  }, [activeTab, tier, selectedFolder, fetchReadiness]);

  const usagePct =
    limits.maxGenerationsPerMonth === Infinity
      ? 0
      : Math.min(100, Math.round((generationsUsed / limits.maxGenerationsPerMonth) * 100));

  const handleSaveAI = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAI(true);
    try {
      await updateAIProfile(aiForm);
      await updateDefaultPrefs(prefsForm);
      setSavedAI(true);
      setTimeout(() => setSavedAI(false), 2000);
    } finally {
      setSavingAI(false);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSavingName(true);
    try {
      await updateAccountName(displayName);
      setSavedName(true);
      setTimeout(() => setSavedName(false), 2000);
    } finally {
      setSavingName(false);
    }
  };

  const handleGenerateReviewQuiz = async () => {
    if (stats.recentMistakes.length === 0) return;
    if (!canGenerate) {
      openPricingModal();
      return;
    }

    setGeneratingReview(true);
    setReviewError(null);

    try {
      const count = Math.min(
        Math.max(5, stats.recentMistakes.length),
        limits.maxQuestionsPerRequest,
        15,
      );
      const subjectName = selectedFolder !== UNCATEGORIZED_FOLDER ? selectedFolder : '';
      const sourceText =
        `Create a reinforcement practice quiz${subjectName ? ` for the subject "${subjectName}"` : ''} targeting the concepts from these previously missed questions. Rephrase and test understanding deeply with clear explanations:\n` +
        stats.recentMistakes.map((q, i) => `${i + 1}. ${q}`).join('\n');

      const result = await generateQuizWithCloudflare(
        sourceText,
        {
          ...defaultSettings,
          count,
          language: profile?.defaultPrefs?.language ?? 'auto',
          difficulty: readiness?.recommended_difficulty ?? profile?.defaultPrefs?.difficulty ?? 'medium',
          explanations: 'detailed',
        },
        {
          aiProfile: limits.canUseAIProfile ? profile?.aiProfile : undefined,
          tier,
        },
      );

      await recordGenerationUsage();

      const quiz: Quiz = {
        id: Math.random().toString(36).slice(2, 12),
        title: subjectName
          ? `${pt.reviewQuizTitle} — ${subjectName}`
          : `${pt.reviewQuizTitle} (${new Date().toLocaleDateString()})`,
        questions: result.questions,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        sourceType: 'text',
        language: result.language,
        folder: subjectName || pt.reviewFolderName,
      };

      persistQuiz(quiz);
      if (onQuizCreated) onQuizCreated(quiz);
      else onOpenQuiz(quiz.id);
    } catch (err) {
      setReviewError((err as Error).message || t.common.error);
    } finally {
      setGeneratingReview(false);
    }
  };

  const quizIdsSet = useMemo(() => new Set(quizzes.map((q) => q.id)), [quizzes]);

  const activeSubjectLabel =
    selectedFolder === UNCATEGORIZED_FOLDER ? pt.uncategorized : selectedFolder;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 overflow-x-hidden">
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-white/80 dark:bg-slate-950/80 border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <button onClick={onBack} className="btn-ghost h-9 px-3 text-sm">
            <ArrowLeft size={16} /> <span className="truncate">{pt.back}</span>
          </button>
          <div className="flex items-center gap-2 shrink-0">
            <LangToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Hero Profile Banner */}
        <div className="card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Avatar'}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-primary-500/30 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-primary-600 to-violet-600 text-white grid place-items-center text-xl font-extrabold shrink-0">
                {(user?.displayName || user?.email || 'U')[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white truncate">
                  {user?.displayName || tr.myProfile}
                </h1>
                <span
                  className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                    tier === 'pro'
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      : 'bg-primary-500/15 text-primary-600 dark:text-primary-400'
                  }`}
                >
                  {tier === 'pro' ? tr.planPro : tr.planFree}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 truncate mt-0.5" dir="ltr">
                {user?.email}
              </p>
              <div className="mt-2.5 flex items-center gap-2.5">
                <span className="text-[11px] font-medium text-slate-500">{pt.completion}:</span>
                <div className="w-28 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary-600 to-violet-600 transition-all"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>
                <span className="text-xs font-bold text-primary-600" dir="ltr">
                  {completionPct}%
                </span>
              </div>
            </div>
          </div>

          {tier !== 'pro' && (
            <button onClick={openPricingModal} className="btn-primary h-10 px-4 text-xs sm:text-sm shrink-0">
              <Crown size={15} /> {tr.upgradeToPro}
            </button>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          {(
            [
              ['ai', pt.tabAI, Brain],
              ['stats', pt.tabStats, BarChart3],
              ['account', pt.tabAccount, Settings],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`py-2.5 px-2 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all ${
                activeTab === id
                  ? 'bg-white dark:bg-slate-800 text-primary-600 dark:text-primary-400 shadow-soft'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon size={15} className="shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: AI Profile & Defaults */}
        {activeTab === 'ai' && (
          <form onSubmit={handleSaveAI} className="space-y-5 animate-fade-up">
            <div className="card p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Brain size={18} className="text-primary-600 shrink-0" />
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
                      onClick={() => setAiForm({ ...aiForm, role: val })}
                      className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${
                        aiForm.role === val
                          ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/30 text-primary-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label text-xs">
                    <GraduationCap size={13} className="inline me-1" />
                    {tr.educationLevel}
                  </label>
                  <input
                    value={aiForm.educationLevel}
                    onChange={(e) => setAiForm({ ...aiForm, educationLevel: e.target.value })}
                    placeholder={tr.educationPlaceholder}
                    className="input h-10 text-sm"
                  />
                </div>
                <div>
                  <label className="label text-xs">{tr.fieldOfStudy}</label>
                  <input
                    value={aiForm.fieldOfStudy}
                    onChange={(e) => setAiForm({ ...aiForm, fieldOfStudy: e.target.value })}
                    placeholder={tr.fieldPlaceholder}
                    className="input h-10 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="label text-xs">{tr.mainGoal}</label>
                <input
                  value={aiForm.learningGoal}
                  onChange={(e) => setAiForm({ ...aiForm, learningGoal: e.target.value })}
                  placeholder={tr.goalPlaceholder}
                  className="input h-10 text-sm"
                />
              </div>

              <div>
                <label className="label text-xs">{tr.weakAreas}</label>
                <textarea
                  value={aiForm.weakAreas}
                  onChange={(e) => setAiForm({ ...aiForm, weakAreas: e.target.value })}
                  placeholder={tr.weakAreasPlaceholder}
                  className="input min-h-[85px] text-sm"
                />
              </div>
            </div>

            <div className="card p-5 sm:p-6 space-y-4">
              <div>
                <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                  <Sparkles size={18} className="text-violet-600 shrink-0" />
                  <span>{pt.defaultsTitle}</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{pt.defaultsSub}</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label text-xs">{t.create.language}</label>
                  <select
                    value={prefsForm.language}
                    onChange={(e) =>
                      setPrefsForm({
                        ...prefsForm,
                        language: e.target.value as DefaultQuizPrefs['language'],
                      })
                    }
                    className="input h-10 text-sm"
                  >
                    <option value="auto">{t.settings.auto}</option>
                    <option value="ar">{t.settings.arabic}</option>
                    <option value="fr">{t.settings.french}</option>
                    <option value="en">{t.settings.english}</option>
                  </select>
                </div>

                <div>
                  <label className="label text-xs">{t.create.difficulty}</label>
                  <select
                    value={prefsForm.difficulty}
                    onChange={(e) =>
                      setPrefsForm({
                        ...prefsForm,
                        difficulty: e.target.value as DefaultQuizPrefs['difficulty'],
                      })
                    }
                    className="input h-10 text-sm"
                  >
                    <option value="easy">{t.settings.easy}</option>
                    <option value="medium">{t.settings.medium}</option>
                    <option value="hard">{t.settings.hard}</option>
                    <option value="mixed">{t.settings.mixed}</option>
                  </select>
                </div>

                <div>
                  <label className="label text-xs">{t.create.type}</label>
                  <select
                    value={prefsForm.type}
                    onChange={(e) =>
                      setPrefsForm({
                        ...prefsForm,
                        type: e.target.value as DefaultQuizPrefs['type'],
                      })
                    }
                    className="input h-10 text-sm"
                  >
                    <option value="mcq">{t.settings.mcq}</option>
                    <option value="truefalse">{t.settings.truefalse}</option>
                    <option value="multiselect">{t.settings.multiselect}</option>
                    <option value="fillblank">{t.settings.fillblank}</option>
                    <option value="mixed">{t.settings.mixed}</option>
                  </select>
                </div>

                <div>
                  <label className="label text-xs">{t.create.explanations}</label>
                  <select
                    value={prefsForm.explanations}
                    onChange={(e) =>
                      setPrefsForm({
                        ...prefsForm,
                        explanations: e.target.value as DefaultQuizPrefs['explanations'],
                      })
                    }
                    className="input h-10 text-sm"
                  >
                    <option value="none">{t.settings.none}</option>
                    <option value="brief">{t.settings.brief}</option>
                    <option value="detailed">{t.settings.detailed}</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button type="submit" disabled={savingAI} className="btn-primary h-10 px-6 text-sm">
                  {savingAI ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : savedAI ? (
                    <>
                      <Check size={15} /> {tr.saved}
                    </>
                  ) : (
                    pt.saveAll
                  )}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* TAB 2: Analytics & History (Per-Folder / Subject) */}
        {activeTab === 'stats' && (
          <div className="space-y-5 animate-fade-up">
            <div className="card p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                <FolderOpen size={15} className="text-primary-600 shrink-0" />
                <span>{pt.subjectFilterLabel}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {folderOptions.map((f) => {
                  const active = selectedFolder === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFolder(f.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                        active
                          ? 'bg-primary-600 text-white border-primary-600 shadow-soft'
                          : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-primary-400'
                      }`}
                    >
                      <FolderOpen size={13} />
                      <span>{f.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                        dir="ltr"
                      >
                        {f.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <MetricCard icon={Target} label={pt.avgScore} value={`${stats.avg}%`} color="primary" />
              <MetricCard icon={BarChart3} label={pt.completed} value={String(filteredAttempts.length)} color="violet" />
              <MetricCard icon={Flame} label={pt.streak} value={`${stats.streak} ${pt.days}`} color="amber" />
              <MetricCard icon={Trophy} label={pt.bestScore} value={`${stats.best}%`} color="emerald" />
            </div>

            {/* ML Readiness & Predicted Grade (/20) Card */}
            <div className="card p-5 sm:p-6 border-violet-300/60 dark:border-violet-700/50 bg-gradient-to-br from-violet-500/5 via-white to-primary-500/5 dark:from-violet-950/30 dark:via-slate-900 dark:to-primary-950/20">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap text-base font-bold text-slate-900 dark:text-white">
                    <Brain size={18} className="text-violet-600 dark:text-violet-400 shrink-0" />
                    <span>{pt.mlTitle}</span>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300">
                      {activeSubjectLabel}
                    </span>
                    {folderCoverage.total > 0 && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {pt.coverageLabel(folderCoverage.practiced, folderCoverage.total)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{pt.mlSub}</p>
                </div>
                {tier === 'pro' && filteredAttempts.length > 0 && (
                  <button
                    type="button"
                    onClick={fetchReadiness}
                    disabled={mlLoading}
                    className="btn-ghost h-8 px-2.5 text-xs shrink-0"
                    title={pt.mlRetry}
                  >
                    <RefreshCw size={14} className={mlLoading ? 'animate-spin' : ''} />
                  </button>
                )}
              </div>

              {tier !== 'pro' ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
                  <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    <Lock size={16} className="text-amber-600 shrink-0" />
                    <span>{pt.mlProLock}</span>
                  </div>
                  <button onClick={openPricingModal} className="btn-primary h-9 px-4 text-xs shrink-0">
                    <Crown size={14} /> {tr.upgradeToPro}
                  </button>
                </div>
              ) : filteredAttempts.length === 0 ? (
                <p className="text-xs sm:text-sm text-slate-500 py-2">{pt.mlNeedAttempt}</p>
              ) : mlLoading ? (
                <div className="flex items-center gap-2.5 text-sm text-slate-500 py-4">
                  <Loader2 size={18} className="animate-spin text-violet-600" />
                  <span>{pt.mlLoading}</span>
                </div>
              ) : mlError ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-error-500/10 border border-error-500/20 text-xs text-error-600">
                  <span>{mlError}</span>
                  <button onClick={fetchReadiness} className="btn-secondary h-8 px-3 text-xs shrink-0">
                    {pt.mlRetry}
                  </button>
                </div>
              ) : readiness ? (
                <div className="grid sm:grid-cols-3 gap-4 items-center">
                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/80 border border-violet-200/70 dark:border-violet-800/60 text-center">
                    <div className="text-xs font-medium text-slate-500">{pt.mlPredictedGrade}</div>
                    <div className="text-3xl font-black text-violet-600 dark:text-violet-400 mt-1" dir="ltr">
                      {readiness.predicted_grade_20.toFixed(1)}
                      <span className="text-base font-bold text-slate-400"> / 20</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-600 dark:text-slate-300">{pt.mlReadiness}</span>
                      <span className="text-primary-600 dark:text-primary-400 font-bold" dir="ltr">
                        {Math.round(readiness.readiness_pct)}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          readiness.level === 'ready'
                            ? 'bg-emerald-500'
                            : readiness.level === 'almost_ready'
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, readiness.readiness_pct))}%` }}
                      />
                    </div>
                    <span
                      className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        readiness.level === 'ready'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : readiness.level === 'almost_ready'
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {pt.mlLevels[readiness.level]}
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 text-center">
                    <div className="text-xs font-medium text-slate-500">{pt.mlRecDiff}</div>
                    <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                      {pt.mlDiffs[readiness.recommended_difficulty]}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Personal Attempt History */}
            <div className="card p-5 sm:p-6">
              <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
                {pt.historyTitle} — <span className="text-primary-600">{activeSubjectLabel}</span>
              </h2>
              {filteredAttempts.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  {personalAttempts.length === 0 ? pt.noAttempts : pt.noAttemptsInFolder}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {filteredAttempts.slice(0, 15).map((att) => (
                    <div
                      key={att.id}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {att.quizTitle}
                        </div>
                        <div className="text-xs text-slate-400 flex items-center gap-3 mt-0.5">
                          <span className="inline-flex items-center gap-1">
                            <Clock size={12} /> {Math.floor(att.durationSeconds / 60)}m {att.durationSeconds % 60}s
                          </span>
                          <span>{new Date(att.completedAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                            att.percentage >= 75
                              ? 'bg-success-500/15 text-success-600'
                              : att.percentage >= 50
                                ? 'bg-amber-500/15 text-amber-600'
                                : 'bg-error-500/15 text-error-600'
                          }`}
                          dir="ltr"
                        >
                          {att.score}/{att.total} ({att.percentage}%)
                        </span>
                        {quizIdsSet.has(att.quizId) && (
                          <button
                            onClick={() => onOpenQuiz(att.quizId)}
                            className="btn-secondary h-8 px-3 text-xs"
                          >
                            {pt.openQuiz}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Personal Mistakes to Review */}
            <div className="card p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                    <AlertTriangle size={17} className="text-amber-500 shrink-0" />
                    <span>{pt.reviewTitle}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{pt.reviewSub}</p>
                </div>
                {stats.recentMistakes.length > 0 && (
                  <button
                    onClick={handleGenerateReviewQuiz}
                    disabled={generatingReview}
                    className="btn-primary h-9 px-4 text-xs shrink-0"
                  >
                    {generatingReview ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Wand2 size={14} />
                    )}
                    {pt.generateReviewBtn}
                  </button>
                )}
              </div>

              {reviewError && <p className="text-xs text-error-600 mb-3">{reviewError}</p>}

              {stats.recentMistakes.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">{pt.noMistakes}</p>
              ) : (
                <ul className="space-y-2">
                  {stats.recentMistakes.map((qText, i) => (
                    <li
                      key={i}
                      className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 text-xs sm:text-sm text-slate-700 dark:text-slate-200"
                    >
                      {qText}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Classroom Student Scores Section */}
            <div className="card p-5 sm:p-6 border-sky-300/60 dark:border-sky-800/60">
              <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Users size={17} className="text-sky-600 dark:text-sky-400 shrink-0" />
                <span>{pt.classroomTitle}</span>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300">
                  {activeSubjectLabel}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 mb-4">{pt.classroomSub}</p>

              {filteredClassroomScores.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">{pt.noClassroomScores}</p>
              ) : (
                <div className="space-y-3">
                  {filteredClassroomScores.slice(0, 15).map((item) => {
                    const tabSwitches = item.tabSwitches ?? 0;
                    const awaySeconds = item.awaySeconds ?? 0;
                    const screenshotAttempts = item.screenshotAttempts ?? 0;
                    const copyAttempts = item.copyAttempts ?? 0;
                    const hasCheatingFlag =
                      tabSwitches > 0 ||
                      awaySeconds > 0 ||
                      screenshotAttempts > 0 ||
                      copyAttempts > 0;

                    const grade20 =
                      item.total > 0 ? ((item.score / item.total) * 20).toFixed(1) : '0.0';
                    const mins = Math.floor((item.durationSeconds ?? 0) / 60);
                    const secs = (item.durationSeconds ?? 0) % 60;

                    return (
                      <div
                        key={item.id}
                        className="p-4 rounded-xl bg-sky-500/5 border border-sky-500/20 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                {item.studentName || item.quizTitle}
                              </span>
                              <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                  hasCheatingFlag
                                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {hasCheatingFlag ? 'تنبيه غش / نشاط مشبوه' : 'سليم'}
                              </span>
                            </div>
                            <div className="text-xs text-slate-400 flex items-center gap-3 flex-wrap mt-1">
                              <span>{item.quizTitle}</span>
                              {item.studentClass && <span>• الفوج: {item.studentClass}</span>}
                              <span className="inline-flex items-center gap-1" dir="ltr">
                                <Clock size={12} /> {mins}:{String(secs).padStart(2, '0')}
                              </span>
                              <span>{new Date(item.submittedAt).toLocaleDateString()}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                            <span
                              className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300"
                              dir="ltr"
                            >
                              {grade20} / 20
                            </span>
                            <span
                              className="text-xs font-bold px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300"
                              dir="ltr"
                            >
                              {item.score}/{item.total} ({item.percentage}%)
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-xs">
                          <div
                            className={`px-2.5 py-1.5 rounded-lg flex items-center justify-between ${
                              tabSwitches > 0
                                ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 font-bold'
                                : 'bg-slate-100/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <span>تبديل التبويب</span>
                            <span dir="ltr">{tabSwitches}</span>
                          </div>

                          <div
                            className={`px-2.5 py-1.5 rounded-lg flex items-center justify-between ${
                              awaySeconds > 0
                                ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 font-bold'
                                : 'bg-slate-100/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <span>مدة الغياب</span>
                            <span dir="ltr">{awaySeconds}s</span>
                          </div>

                          <div
                            className={`px-2.5 py-1.5 rounded-lg flex items-center justify-between ${
                              screenshotAttempts > 0
                                ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 font-bold'
                                : 'bg-slate-100/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <span>لقطات الشاشة</span>
                            <span dir="ltr">{screenshotAttempts}</span>
                          </div>

                          <div
                            className={`px-2.5 py-1.5 rounded-lg flex items-center justify-between ${
                              copyAttempts > 0
                                ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 font-bold'
                                : 'bg-slate-100/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <span>محاولات النسخ</span>
                            <span dir="ltr">{copyAttempts}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Account & Subscription */}
        {activeTab === 'account' && (
          <div className="grid md:grid-cols-2 gap-5 animate-fade-up">
            <form onSubmit={handleSaveName} className="card p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <UserIcon size={18} className="text-primary-600" />
                <span>{pt.accountTitle}</span>
              </div>

              <div>
                <label className="label text-xs">{pt.displayName}</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="input h-10 text-sm"
                  required
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    onBack();
                  }}
                  className="btn-ghost h-9 px-3 text-xs text-error-500 hover:bg-error-500/10"
                >
                  <LogOut size={14} /> {tr.signOut}
                </button>

                <button type="submit" disabled={savingName} className="btn-primary h-9 px-4 text-xs">
                  {savingName ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : savedName ? (
                    <>
                      <Check size={14} /> {pt.nameSaved}
                    </>
                  ) : (
                    pt.saveName
                  )}
                </button>
              </div>
            </form>

            <div className="card p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-slate-900 dark:text-white">{pt.planCardTitle}</span>
                <span
                  className={`text-xs font-bold uppercase px-2.5 py-1 rounded-full ${
                    tier === 'pro'
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      : 'bg-primary-500/15 text-primary-600 dark:text-primary-400'
                  }`}
                >
                  {tier === 'pro' ? tr.planPro : tr.planFree}
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>{tr.monthlyQuota}</span>
                  <span className="font-bold" dir="ltr">
                    {limits.maxGenerationsPerMonth === Infinity
                      ? `${generationsUsed} / ${unlimitedLabel}`
                      : `${generationsUsed} / ${limits.maxGenerationsPerMonth}`}
                  </span>
                </div>
                {limits.maxGenerationsPerMonth !== Infinity && (
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden mt-2">
                    <div className="h-full bg-primary-600 transition-all" style={{ width: `${usagePct}%` }} />
                  </div>
                )}
                <p className="text-xs text-slate-400 mt-2">
                  {tr.maxQuestionsNote(limits.maxQuestionsPerRequest)}
                </p>
              </div>

              {tier !== 'pro' && (
                <button onClick={openPricingModal} className="btn-primary w-full h-10 text-xs">
                  <Crown size={14} /> {tr.upgradeToPro}
                </button>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: any;
  label: string;
  value: string;
  color: 'primary' | 'violet' | 'amber' | 'emerald';
}) {
  const colors = {
    primary: 'bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400',
    violet: 'bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400',
    amber: 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400',
    emerald: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400',
  };
  return (
    <div className="card p-4 flex flex-col items-center text-center gap-2">
      <div className={`w-10 h-10 rounded-xl grid place-items-center ${colors[color]}`}>
        <Icon size={19} />
      </div>
      <div className="text-xl font-extrabold text-slate-900 dark:text-white" dir="ltr">
        {value}
      </div>
      <div className="text-[11px] text-slate-500 dark:text-slate-400">{label}</div>
    </div>
  );
}