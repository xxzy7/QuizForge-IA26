import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  X, Users, Copy, Check, Download, Globe, Loader2, Trophy,
  AlertTriangle, Trash2, ExternalLink, Timer, Crown, Lock, CheckCircle2,
  ShieldCheck, ShieldAlert, RefreshCw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import {
  buildShareUrl,
  publishQuizToClassroom,
  unpublishQuizFromClassroom,
  getPublicQuiz,
  subscribeToSubmissions,
  exportClassroomResultsCsv,
  type StudentSubmission,
} from '../lib/classroom';
import {
  detectClassroomAnomalies,
  type AnomalyItemResult,
} from '../lib/mlApi';
import type { Language, Quiz } from '../types';

interface Props {
  quiz: Quiz;
  onClose: () => void;
}

const uiText: Record<
  Language,
  {
    title: string;
    subtitle: string;
    signInNeeded: string;
    signInBtn: string;
    proGateTitle: string;
    proGateDesc: string;
    proFeatures: string[];
    upgradeBtn: string;
    timeLimitLabel: string;
    noLimit: string;
    minutes: string;
    publishBtn: string;
    updateBtn: string;
    unpublishBtn: string;
    shareLinkLabel: string;
    copyLink: string;
    copied: string;
    preview: string;
    liveResults: string;
    studentsCount: string;
    classAvg: string;
    topScore: string;
    hardestQuestion: string;
    missedBy: (n: number, total: number) => string;
    exportCsv: string;
    noSubmissions: string;
    studentCol: string;
    scoreCol: string;
    grade20Col: string;
    timeCol: string;
    integrityCol: string;
    suspicious: string;
    trusted: string;
    secPerQ: string;
    tabsShort: string;
    shotsShort: string;
    mlChecking: string;
    mlOffline: string;
    mlFlaggedBanner: (n: number) => string;
    mlAllClear: string;
    mlRecheck: string;
    reasons: Record<string, string>;
  }
> = {
  en: {
    title: 'Live Classroom & Student Results',
    subtitle: 'Share a public link — students enter their name without an account, and scores appear live here.',
    signInNeeded: 'Sign in to publish live classroom links and collect student scores.',
    signInBtn: 'Sign In',
    proGateTitle: 'Live Classroom is a Max Feature',
    proGateDesc: 'Upgrade to Max to host live quizzes for your students and track their results in real time.',
    proFeatures: [
      'Public share link — students join with their name, no account needed',
      'Live Leaderboard with scores & /20 grades updated instantly',
      'Automatic ML Cheat & Anomaly Detection for every student',
      'One-click Excel / CSV export of all student grades',
    ],
    upgradeBtn: 'Upgrade to Max to Unlock',
    timeLimitLabel: 'Optional Time Limit (minutes, 0 = no limit)',
    noLimit: 'No limit',
    minutes: 'min',
    publishBtn: 'Publish & Get Share Link',
    updateBtn: 'Update Live Quiz',
    unpublishBtn: 'Close Link',
    shareLinkLabel: 'Student Share Link',
    copyLink: 'Copy Link',
    copied: 'Copied!',
    preview: 'Open',
    liveResults: 'Live Leaderboard',
    studentsCount: 'Participants',
    classAvg: 'Class Average',
    topScore: 'Highest Score',
    hardestQuestion: 'Most Missed Question',
    missedBy: (n, total) => `Missed by ${n} of ${total} students`,
    exportCsv: 'Export Excel / CSV',
    noSubmissions: 'Waiting for students… Share the link above and results will appear here live.',
    studentCol: 'Student',
    scoreCol: 'Score',
    grade20Col: '/20',
    timeCol: 'Time',
    integrityCol: 'ML Integrity',
    suspicious: 'Suspicious',
    trusted: 'Trusted',
    secPerQ: 's/Q',
    tabsShort: 'tabs',
    shotsShort: 'shots',
    mlChecking: 'Scanning for anomalies...',
    mlOffline: 'ML Cheat Detector offline',
    mlFlaggedBanner: (n) =>
      `ML Anomaly Detector flagged ${n} suspicious ${n === 1 ? 'attempt' : 'attempts'}`,
    mlAllClear: 'ML Integrity Check: All submissions look normal',
    mlRecheck: 'Re-scan',
    reasons: {
      screenshot_or_copy_detected: 'Screenshot / Copy detected',
      excessive_tab_switching: 'Frequent tab/window switching',
      impossibly_fast_high_score: 'Impossibly fast high score',
      rapid_random_guessing: 'Rapid random guessing',
      anomalous_speed_score_pattern: 'Unusual speed/score pattern',
      normal: 'Normal pace',
    },
  },
  fr: {
    title: 'Classe en direct & Résultats',
    subtitle: 'Partagez un lien public — les élèves participent sans compte et leurs notes apparaissent en direct.',
    signInNeeded: 'Connectez-vous pour publier un lien de classe et recueillir les résultats.',
    signInBtn: 'Se connecter',
    proGateTitle: 'La Classe en direct est réservée au plan Max',
    proGateDesc: 'Passez au plan Max pour partager vos quiz en direct et suivre les notes de vos élèves.',
    proFeatures: [
      'Lien public — les élèves participent sans créer de compte',
      'Classement en direct avec notes sur 20 mises à jour instantanément',
      'Détection automatique de triche et anomalies (ML) par élève',
      'Export Excel / CSV des résultats en un clic',
    ],
    upgradeBtn: 'Passer à Max pour débloquer',
    timeLimitLabel: 'Durée limite optionnelle (minutes, 0 = sans limite)',
    noLimit: 'Sans limite',
    minutes: 'min',
    publishBtn: 'Publier et obtenir le lien',
    updateBtn: 'Mettre à jour',
    unpublishBtn: 'Fermer le lien',
    shareLinkLabel: 'Lien à partager aux élèves',
    copyLink: 'Copier',
    copied: 'Copié !',
    preview: 'Ouvrir',
    liveResults: 'Classement en direct',
    studentsCount: 'Participants',
    classAvg: 'Moyenne',
    topScore: 'Meilleure note',
    hardestQuestion: 'Question la plus ratée',
    missedBy: (n, total) => `Ratée par ${n} élèves sur ${total}`,
    exportCsv: 'Exporter Excel / CSV',
    noSubmissions: 'En attente des élèves… Partagez le lien ci-dessus pour voir les notes en direct.',
    studentCol: 'Élève',
    scoreCol: 'Score',
    grade20Col: '/20',
    timeCol: 'Temps',
    integrityCol: 'Intégrité ML',
    suspicious: 'Suspect',
    trusted: 'Fiable',
    secPerQ: 's/Q',
    tabsShort: 'onglets',
    shotsShort: 'captures',
    mlChecking: 'Analyse anti-triche...',
    mlOffline: 'Détecteur ML hors ligne',
    mlFlaggedBanner: (n) =>
      `Le détecteur ML a signalé ${n} tentative${n > 1 ? 's' : ''} suspecte${n > 1 ? 's' : ''}`,
    mlAllClear: 'Contrôle ML : Toutes les copies semblent normales',
    mlRecheck: 'Analyser',
    reasons: {
      screenshot_or_copy_detected: 'Capture d’écran / Copie détectée',
      excessive_tab_switching: 'Changements d’onglet fréquents',
      impossibly_fast_high_score: 'Score élevé anormalement rapide',
      rapid_random_guessing: 'Réponses au hasard très rapides',
      anomalous_speed_score_pattern: 'Profil vitesse/score inhabituel',
      normal: 'Rythme normal',
    },
  },
  ar: {
    title: 'غرفة الصف المباشرة ونتائج الطلاب',
    subtitle: 'شارك رابطاً عاماً مع طلابك ليحلّوه بأسمائهم دون حساب، وتظهر نتائجهم وترتيبهم هنا لحظياً.',
    signInNeeded: 'يرجى تسجيل الدخول لنشر رابط غرفة الصف واستقبال نتائج الطلاب.',
    signInBtn: 'تسجيل الدخول',
    proGateTitle: 'غرفة الصف المباشرة ميزة حصرية لخطة Max',
    proGateDesc: 'قم بالترقية إلى خطة Max لمشاركة اختباراتك مع طلابك ومتابعة نتائجهم وترتيبهم لحظياً.',
    proFeatures: [
      'رابط عام للطلاب — يشاركون بأسمائهم دون الحاجة لإنشاء حساب',
      'لوحة ترتيب مباشرة (Leaderboard) مع حساب العلامة على 20 تلقائياً',
      'كاشف غش وشذوذ تلقائي (ML) يحلّل سرعة ودرجة كل طالب',
      'تصدير جدول نقاط القسم بالكامل إلى ملف Excel / CSV بضغطة زر',
    ],
    upgradeBtn: 'الترقية إلى Max لفتح الميزة',
    timeLimitLabel: 'مدة محددة للاختبار اختيارياً (بالدقائق، 0 = بدون حد)',
    noLimit: 'بدون حد',
    minutes: 'دقيقة',
    publishBtn: 'نشر الاختبار وتوليد الرابط',
    updateBtn: 'تحديث الأسئلة والوقت',
    unpublishBtn: 'إغلاق الرابط',
    shareLinkLabel: 'رابط الطلاب العام',
    copyLink: 'نسخ الرابط',
    copied: 'تم النسخ!',
    preview: 'فتح',
    liveResults: 'ترتيب الطلاب المباشر',
    studentsCount: 'المشاركون',
    classAvg: 'متوسط القسم',
    topScore: 'أعلى علامة',
    hardestQuestion: 'أكثر سؤال أخطأ فيه الطلاب',
    missedBy: (n, total) => `أخطأ فيه ${n} من أصل ${total} طالب`,
    exportCsv: 'تصدير النقاط Excel / CSV',
    noSubmissions: 'في انتظار إجابات الطلاب… انسخ الرابط أعلاه وأرسله لهم وستظهر النتائج هنا مباشرة.',
    studentCol: 'الطالب',
    scoreCol: 'النتيجة',
    grade20Col: 'على 20',
    timeCol: 'الوقت',
    integrityCol: 'النزاهة (ML)',
    suspicious: 'مشبوه',
    trusted: 'موثوق',
    secPerQ: 'ث/س',
    tabsShort: 'تبديل',
    shotsShort: 'لقطات',
    mlChecking: 'جارٍ فحص الغش والشذوذ...',
    mlOffline: 'كاشف الغش (ML) غير متصل',
    mlFlaggedBanner: (n) =>
      `كاشف الغش (ML) رصد ${n} ${n === 1 ? 'محاولة مشبوهة' : 'محاولات مشبوهة'}`,
    mlAllClear: 'فحص النزاهة (ML): جميع إجابات الطلاب تبدو طبيعية',
    mlRecheck: 'إعادة الفحص',
    reasons: {
      screenshot_or_copy_detected: 'تم رصد لقطة شاشة أو نسخ',
      excessive_tab_switching: 'تبديل متكرر للنوافذ والتبويبات',
      impossibly_fast_high_score: 'درجة مرتفعة بسرعة غير طبيعية',
      rapid_random_guessing: 'تخمين عشوائي سريع جداً',
      anomalous_speed_score_pattern: 'نمط غير طبيعي بين السرعة والنتيجة',
      normal: 'وتيرة طبيعية',
    },
  },
};

export function ClassroomModal({ quiz, onClose }: Props) {
  const { lang, openAuthModal, openPricingModal } = useApp();
  const { user, tier } = useAuth();
  const u = uiText[lang] ?? uiText.en;
  const isPro = tier === 'pro';

  const publicId = user ? `${user.uid.slice(0, 6)}_${quiz.id}` : '';
  const [isPublished, setIsPublished] = useState(false);
  const [checking, setChecking] = useState(Boolean(user && isPro));
  const [publishing, setPublishing] = useState(false);
  const [timeLimit, setTimeLimit] = useState(0);
  const [copied, setCopied] = useState(false);
  const [submissions, setSubmissions] = useState<StudentSubmission[]>([]);
  const [error, setError] = useState<string | null>(null);

  // ML Anomaly / Cheat Detector state
  const [anomalyMap, setAnomalyMap] = useState<Record<string, AnomalyItemResult>>({});
  const [flaggedCount, setFlaggedCount] = useState(0);
  const [mlScanning, setMlScanning] = useState(false);
  const [mlOffline, setMlOffline] = useState(false);

  useEffect(() => {
    if (!user || !isPro || !publicId) {
      setChecking(false);
      return;
    }
    let active = true;
    getPublicQuiz(publicId)
      .then((doc) => {
        if (!active) return;
        if (doc) {
          setIsPublished(true);
          if (doc.timeLimitMinutes) setTimeLimit(doc.timeLimitMinutes);
        }
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [user, isPro, publicId]);

  useEffect(() => {
    if (!user || !isPro || !isPublished || !publicId) return;
    const unsub = subscribeToSubmissions(
      publicId,
      (list) => setSubmissions(list),
      (err) => setError(err.message),
    );
    return () => unsub();
  }, [user, isPro, isPublished, publicId]);

  const runAnomalyScan = useCallback(async () => {
    if (!isPro || !isPublished || submissions.length === 0) {
      setAnomalyMap({});
      setFlaggedCount(0);
      setMlOffline(false);
      return;
    }
    setMlScanning(true);
    setMlOffline(false);
    try {
      const res = await detectClassroomAnomalies(
        submissions.map((s) => ({
          id: s.id,
          student_name: s.studentName,
          total_questions: Math.max(1, s.total),
          percentage: s.percentage,
          duration_seconds: Math.max(1, s.durationSeconds),
          tab_switches: s.tabSwitches ?? 0,
          away_seconds: s.awaySeconds ?? 0,
          screenshot_attempts: s.screenshotAttempts ?? 0,
          copy_attempts: s.copyAttempts ?? 0,
        })),
      );
      const map: Record<string, AnomalyItemResult> = {};
      for (const item of res.results) {
        map[item.id] = item;
      }
      setAnomalyMap(map);
      setFlaggedCount(res.flagged_count);
    } catch {
      setMlOffline(true);
    } finally {
      setMlScanning(false);
    }
  }, [isPro, isPublished, submissions]);

  useEffect(() => {
    runAnomalyScan();
  }, [runAnomalyScan]);

  const shareUrl = publicId ? buildShareUrl(publicId) : '';

  const handlePublish = async () => {
    if (!user || !isPro) return;
    setPublishing(true);
    setError(null);
    try {
      await publishQuizToClassroom({
        quiz,
        ownerId: user.uid,
        ownerName: user.displayName || user.email?.split('@')[0] || 'Teacher',
        timeLimitMinutes: timeLimit > 0 ? timeLimit : undefined,
      });
      setIsPublished(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    if (!publicId || !isPro) return;
    setPublishing(true);
    try {
      await unpublishQuizFromClassroom(publicId);
      setIsPublished(false);
      setSubmissions([]);
      setAnomalyMap({});
      setFlaggedCount(0);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPublishing(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard denied */
    }
  };

  const ranked = useMemo(
    () =>
      [...submissions].sort(
        (a, b) => b.percentage - a.percentage || a.durationSeconds - b.durationSeconds,
      ),
    [submissions],
  );

  const analytics = useMemo(() => {
    if (submissions.length === 0) {
      return { avg: 0, top: 0, hardest: null as { text: string; misses: number } | null };
    }
    const avg = Math.round(submissions.reduce((s, x) => s + x.percentage, 0) / submissions.length);
    const top = Math.max(...submissions.map((x) => x.percentage));

    const missCounts = new Map<string, number>();
    for (const sub of submissions) {
      for (const qid of sub.wrongQuestionIds ?? []) {
        missCounts.set(qid, (missCounts.get(qid) ?? 0) + 1);
      }
    }

    let hardestId = '';
    let maxMisses = 0;
    for (const [qid, cnt] of missCounts.entries()) {
      if (cnt > maxMisses) {
        maxMisses = cnt;
        hardestId = qid;
      }
    }

    const qObj = quiz.questions.find((q) => q.id === hardestId);
    return {
      avg,
      top,
      hardest: qObj && maxMisses > 0 ? { text: qObj.text, misses: maxMisses } : null,
    };
  }, [submissions, quiz.questions]);

  const hasScanResults = Object.keys(anomalyMap).length > 0;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 backdrop-blur-sm p-3 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="card max-w-3xl w-full max-h-[90vh] overflow-y-auto animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Users size={18} className="text-primary-600 shrink-0" />
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                {u.title}
              </h2>
              {!isPro && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-primary-600 to-violet-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                  <Lock size={10} className="text-amber-300" />
                  MAX
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{u.subtitle}</p>
          </div>
          <button onClick={onClose} className="btn-ghost w-8 h-8 !p-0 shrink-0">
            <X size={18} />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-5">
          {!isPro ? (
            /* Max Paywall Gate */
            <div className="relative overflow-hidden rounded-2xl border border-primary-200/80 dark:border-violet-500/25 bg-gradient-to-b from-primary-50/70 via-white to-violet-50/50 dark:from-primary-950/30 dark:via-slate-900 dark:to-violet-950/25 p-6 sm:p-8 text-center shadow-lg shadow-primary-500/5">
              <div className="pointer-events-none absolute -top-20 left-1/2 h-40 w-80 -translate-x-1/2 rounded-full bg-violet-500/10 blur-3xl" />

              <div className="relative mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-600 to-violet-600 text-white shadow-lg shadow-primary-600/25 ring-4 ring-primary-100 dark:ring-violet-500/20">
                <Lock size={24} />
                <span className="absolute -bottom-2 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950 shadow-sm">
                  MAX
                </span>
              </div>

              <div>
                <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {u.proGateTitle}
                </h3>
                <p className="mx-auto mt-2 max-w-md text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {u.proGateDesc}
                </p>
              </div>

              <div className="mx-auto mt-6 grid max-w-2xl grid-cols-1 gap-2.5 text-start sm:grid-cols-2">
                {u.proFeatures.map((feat, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 rounded-xl border border-primary-100/90 dark:border-slate-800 bg-white/85 dark:bg-slate-800/60 p-3 shadow-sm"
                  >
                    <CheckCircle2
                      size={16}
                      className="mt-0.5 shrink-0 text-primary-600 dark:text-violet-400"
                    />
                    <span className="text-xs font-medium leading-relaxed text-slate-700 dark:text-slate-200">
                      {feat}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-7 flex justify-center">
                <button
                  onClick={() => {
                    onClose();
                    openPricingModal();
                  }}
                  className="btn-primary h-11 px-7 text-sm font-bold shadow-lg shadow-primary-600/25 hover:shadow-primary-600/40"
                >
                  <Crown size={16} className="text-amber-300" />
                  <span>{u.upgradeBtn}</span>
                </button>
              </div>
            </div>
          ) : !user ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-300">{u.signInNeeded}</p>
              <button
                onClick={() => {
                  onClose();
                  openAuthModal();
                }}
                className="btn-primary h-10 px-5 text-sm"
              >
                {u.signInBtn}
              </button>
            </div>
          ) : checking ? (
            <div className="py-10 text-center">
              <Loader2 size={28} className="mx-auto text-primary-600 animate-spin" />
            </div>
          ) : (
            <>
              {/* Publish / Settings Card */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3">
                <div>
                  <label className="label text-xs flex items-center gap-1.5">
                    <Timer size={13} className="text-primary-600" /> {u.timeLimitLabel}
                  </label>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {[0, 5, 10, 15, 30, 45].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setTimeLimit(m)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                          timeLimit === m
                            ? 'bg-primary-600 text-white'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {m === 0 ? u.noLimit : `${m} ${u.minutes}`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    onClick={handlePublish}
                    disabled={publishing}
                    className="btn-primary h-10 px-4 text-xs sm:text-sm"
                  >
                    {publishing ? <Loader2 size={14} className="animate-spin" /> : <Globe size={15} />}
                    {isPublished ? u.updateBtn : u.publishBtn}
                  </button>
                  {isPublished && (
                    <button
                      onClick={handleUnpublish}
                      disabled={publishing}
                      className="btn-ghost h-10 px-3 text-xs text-error-500 hover:bg-error-500/10"
                    >
                      <Trash2 size={14} /> {u.unpublishBtn}
                    </button>
                  )}
                </div>

                {isPublished && (
                  <div className="pt-2 space-y-1.5 animate-fade-in">
                    <label className="text-[11px] font-bold text-slate-500">{u.shareLinkLabel}</label>
                    <div className="flex gap-2">
                      <input
                        readOnly
                        value={shareUrl}
                        dir="ltr"
                        className="input h-9 text-xs font-mono flex-1 bg-white dark:bg-slate-900"
                      />
                      <button onClick={handleCopy} className="btn-secondary h-9 px-3 text-xs shrink-0">
                        {copied ? <Check size={14} className="text-success-500" /> : <Copy size={14} />}
                        {copied ? u.copied : u.copyLink}
                      </button>
                      <a
                        href={shareUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-secondary h-9 px-3 text-xs shrink-0"
                        title={u.preview}
                      >
                        <ExternalLink size={14} />
                      </a>
                    </div>
                  </div>
                )}

                {error && <p className="text-xs text-error-600">{error}</p>}
              </div>

              {/* Live Analytics & Leaderboard */}
              {isPublished && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-3 rounded-xl bg-primary-500/10 text-center">
                      <div className="text-xl font-extrabold text-primary-600" dir="ltr">
                        {submissions.length}
                      </div>
                      <div className="text-[11px] text-slate-500">{u.studentsCount}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-violet-500/10 text-center">
                      <div className="text-xl font-extrabold text-violet-600" dir="ltr">
                        {analytics.avg}%
                      </div>
                      <div className="text-[11px] text-slate-500">{u.classAvg}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-success-500/10 text-center">
                      <div className="text-xl font-extrabold text-success-600" dir="ltr">
                        {analytics.top}%
                      </div>
                      <div className="text-[11px] text-slate-500">{u.topScore}</div>
                    </div>
                  </div>

                  {/* ML Cheat / Anomaly Detection Summary Banner */}
                  {submissions.length > 0 && (
                    <div
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                        mlOffline
                          ? 'bg-slate-500/10 border-slate-500/20 text-slate-500'
                          : flaggedCount > 0
                            ? 'bg-error-500/10 border-error-500/25 text-error-600 dark:text-error-400'
                            : 'bg-success-500/10 border-success-500/25 text-success-700 dark:text-success-400'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        {mlScanning ? (
                          <>
                            <Loader2 size={14} className="animate-spin shrink-0" />
                            <span>{u.mlChecking}</span>
                          </>
                        ) : mlOffline ? (
                          <>
                            <ShieldAlert size={14} className="shrink-0" />
                            <span>{u.mlOffline}</span>
                          </>
                        ) : flaggedCount > 0 ? (
                          <>
                            <ShieldAlert size={15} className="shrink-0" />
                            <span>{u.mlFlaggedBanner(flaggedCount)}</span>
                          </>
                        ) : hasScanResults ? (
                          <>
                            <ShieldCheck size={15} className="shrink-0" />
                            <span>{u.mlAllClear}</span>
                          </>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={runAnomalyScan}
                        disabled={mlScanning}
                        className="btn-ghost h-7 px-2 text-[11px] shrink-0"
                        title={u.mlRecheck}
                      >
                        <RefreshCw size={12} className={mlScanning ? 'animate-spin' : ''} />
                        <span>{u.mlRecheck}</span>
                      </button>
                    </div>
                  )}

                  {analytics.hardest && (
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-700 dark:text-amber-400">
                        <span className="inline-flex items-center gap-1.5">
                          <AlertTriangle size={14} /> {u.hardestQuestion}
                        </span>
                        <span>{u.missedBy(analytics.hardest.misses, submissions.length)}</span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200">{analytics.hardest.text}</p>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Trophy size={15} className="text-amber-500" /> {u.liveResults}
                    </h3>
                    {submissions.length > 0 && (
                      <button
                        onClick={() => exportClassroomResultsCsv(quiz.title, submissions)}
                        className="btn-secondary h-8 px-3 text-xs text-emerald-600 dark:text-emerald-400"
                      >
                        <Download size={13} /> {u.exportCsv}
                      </button>
                    )}
                  </div>

                  {ranked.length === 0 ? (
                    <p className="text-xs sm:text-sm text-slate-500 text-center py-6 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                      {u.noSubmissions}
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                      <table className="w-full text-xs sm:text-sm text-start">
                        <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 text-[11px]">
                          <tr>
                            <th className="p-2.5 text-start">#</th>
                            <th className="p-2.5 text-start">{u.studentCol}</th>
                            <th className="p-2.5 text-center">{u.scoreCol}</th>
                            <th className="p-2.5 text-center">{u.grade20Col}</th>
                            <th className="p-2.5 text-center">{u.timeCol}</th>
                            <th className="p-2.5 text-center">{u.integrityCol}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {ranked.map((s, idx) => {
                            const anom = anomalyMap[s.id];
                            const telemetryBits: string[] = [];
                            if ((s.tabSwitches ?? 0) > 0) telemetryBits.push(`${s.tabSwitches} ${u.tabsShort}`);
                            if ((s.screenshotAttempts ?? 0) > 0) telemetryBits.push(`${s.screenshotAttempts} ${u.shotsShort}`);

                            return (
                              <tr
                                key={s.id}
                                className={
                                  anom?.is_suspicious
                                    ? 'bg-error-500/5 dark:bg-error-950/20'
                                    : 'bg-white dark:bg-slate-900'
                                }
                              >
                                <td className="p-2.5 font-bold text-slate-400">{idx + 1}</td>
                                <td className="p-2.5">
                                  <div className="font-semibold text-slate-900 dark:text-white">
                                    {s.studentName}
                                  </div>
                                  {s.studentClass && (
                                    <div className="text-[11px] text-slate-400">{s.studentClass}</div>
                                  )}
                                </td>
                                <td className="p-2.5 text-center font-bold" dir="ltr">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-xs ${
                                      s.percentage >= 75
                                        ? 'bg-success-500/15 text-success-600'
                                        : s.percentage >= 50
                                          ? 'bg-amber-500/15 text-amber-600'
                                          : 'bg-error-500/15 text-error-600'
                                    }`}
                                  >
                                    {s.score}/{s.total} ({s.percentage}%)
                                  </span>
                                </td>
                                <td className="p-2.5 text-center font-bold text-primary-600" dir="ltr">
                                  {s.total > 0 ? ((s.score / s.total) * 20).toFixed(1) : '0.0'}
                                </td>
                                <td className="p-2.5 text-center text-slate-500" dir="ltr">
                                  {Math.floor(s.durationSeconds / 60)}:
                                  {String(s.durationSeconds % 60).padStart(2, '0')}
                                </td>
                                <td className="p-2.5 text-center">
                                  {mlScanning && !anom ? (
                                    <Loader2 size={14} className="mx-auto animate-spin text-slate-400" />
                                  ) : anom?.is_suspicious ? (
                                    <div className="inline-flex flex-col items-center gap-0.5">
                                      <span
                                        title={u.reasons[anom.reason] || anom.reason}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-error-500/15 text-error-600 dark:text-error-400 text-[10px] font-bold"
                                      >
                                        <ShieldAlert size={11} />
                                        {u.suspicious} ({anom.trust_score}%)
                                      </span>
                                      <span className="text-[10px] text-error-500/90 leading-tight max-w-[155px]">
                                        {u.reasons[anom.reason] || anom.reason} · {anom.sec_per_question}
                                        {u.secPerQ}
                                      </span>
                                      {telemetryBits.length > 0 && (
                                        <span className="text-[10px] text-slate-400">
                                          {telemetryBits.join(' · ')}
                                        </span>
                                      )}
                                    </div>
                                  ) : anom ? (
                                    <div className="inline-flex flex-col items-center gap-0.5">
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success-500/15 text-success-700 dark:text-success-400 text-[10px] font-bold">
                                        <ShieldCheck size={11} />
                                        {anom.trust_score}%
                                      </span>
                                      <span className="text-[10px] text-slate-400" dir="ltr">
                                        {anom.sec_per_question}
                                        {u.secPerQ}
                                      </span>
                                      {telemetryBits.length > 0 && (
                                        <span className="text-[10px] text-amber-500/90">
                                          {telemetryBits.join(' · ')}
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-xs text-slate-400">—</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}