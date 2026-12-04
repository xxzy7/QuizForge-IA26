import { useState, useEffect, useRef, useCallback } from 'react';
import {
  CheckCircle2, XCircle, Clock, Timer, Award, ChevronLeft, ChevronRight,
  BookOpen, User, GraduationCap, Play, Loader2, AlertTriangle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Logo, ThemeToggle, LangToggle } from '../components/Brand';
import {
  getPublicQuiz,
  submitStudentAttempt,
  type PublicQuizDoc,
} from '../lib/classroom';
import { DIFFICULTY_LABELS, TYPE_LABELS, type Language } from '../types';

interface Props {
  publicQuizId: string;
  onGoHome: () => void;
}

const uiText: Record<
  Language,
  {
    loading: string;
    notFoundTitle: string;
    notFoundDesc: string;
    goHome: string;
    byTeacher: string;
    questionsCount: string;
    timeLimit: string;
    minutes: string;
    nameLabel: string;
    namePh: string;
    classLabel: string;
    classPh: string;
    startBtn: string;
    fillPlaceholder: string;
    submitting: string;
    submittedOk: string;
    timeUp: string;
    scoreOutOf20: string;
    reviewAnswers: string;
    hideReview: string;
    yourAnswer: string;
    correctAnswer: string;
    createOwn: string;
  }
> = {
  en: {
    loading: 'Loading classroom quiz…',
    notFoundTitle: 'Quiz Not Found or Closed',
    notFoundDesc: 'This quiz link may have expired or been closed by the teacher.',
    goHome: 'Go to QuizForge',
    byTeacher: 'Prepared by',
    questionsCount: 'questions',
    timeLimit: 'Time limit',
    minutes: 'min',
    nameLabel: 'Full Name *',
    namePh: 'Enter your full name',
    classLabel: 'Class / Group (Optional)',
    classPh: 'e.g., Group 2 / 3AS',
    startBtn: 'Start Quiz',
    fillPlaceholder: 'Type your answer here…',
    submitting: 'Submitting your answers…',
    submittedOk: 'Your result has been sent to your teacher!',
    timeUp: 'Time is up! Your answers were submitted automatically.',
    scoreOutOf20: 'Grade (/20)',
    reviewAnswers: 'Review Answers',
    hideReview: 'Hide Review',
    yourAnswer: 'Your answer',
    correctAnswer: 'Correct answer',
    createOwn: 'Create Your Own Quiz on QuizForge',
  },
  fr: {
    loading: 'Chargement du quiz…',
    notFoundTitle: 'Quiz introuvable ou fermé',
    notFoundDesc: 'Ce lien a peut-être expiré ou été fermé par l’enseignant.',
    goHome: 'Aller sur QuizForge',
    byTeacher: 'Préparé par',
    questionsCount: 'questions',
    timeLimit: 'Durée limite',
    minutes: 'min',
    nameLabel: 'Nom et Prénom *',
    namePh: 'Entrez votre nom complet',
    classLabel: 'Classe / Groupe (Optionnel)',
    classPh: 'ex. Groupe 2 / Terminale',
    startBtn: 'Commencer le quiz',
    fillPlaceholder: 'Tapez votre réponse ici…',
    submitting: 'Envoi de vos réponses…',
    submittedOk: 'Votre résultat a été transmis à votre enseignant !',
    timeUp: 'Temps écoulé ! Vos réponses ont été envoyées automatiquement.',
    scoreOutOf20: 'Note (/20)',
    reviewAnswers: 'Revoir les réponses',
    hideReview: 'Masquer la correction',
    yourAnswer: 'Votre réponse',
    correctAnswer: 'Bonne réponse',
    createOwn: 'Créer votre propre quiz sur QuizForge',
  },
  ar: {
    loading: 'جاري تحميل الاختبار…',
    notFoundTitle: 'الاختبار غير موجود أو مغلق',
    notFoundDesc: 'ربما تم إغلاق هذا الرابط من طرف الأستاذ أو أنه غير صحيح.',
    goHome: 'الذهاب إلى كويز فورج',
    byTeacher: 'إعداد الأستاذ',
    questionsCount: 'سؤال',
    timeLimit: 'المدة المحددة',
    minutes: 'دقيقة',
    nameLabel: 'الاسم واللقب *',
    namePh: 'أدخل اسمك الكامل',
    classLabel: 'القسم / الفوج (اختياري)',
    classPh: 'مثال: الفوج 2 / 3 ثانوي',
    startBtn: 'ابدأ الاختبار الآن',
    fillPlaceholder: 'اكتب إجابتك هنا…',
    submitting: 'جاري إرسال نتيجتك للأستاذ…',
    submittedOk: 'تم إرسال نتيجتك إلى الأستاذ بنجاح!',
    timeUp: 'انتهى الوقت! تم تسليم إجاباتك تلقائياً.',
    scoreOutOf20: 'العلامة (/20)',
    reviewAnswers: 'مراجعة الإجابات',
    hideReview: 'إخفاء المراجعة',
    yourAnswer: 'إجابتك',
    correctAnswer: 'الإجابة الصحيحة',
    createOwn: 'أنشئ اختبارك الخاص عبر كويز فورج',
  },
};

export function PublicQuizPage({ publicQuizId, onGoHome }: Props) {
  const { t, lang, rtl } = useApp();
  const u = uiText[lang] ?? uiText.en;

  const [quizDoc, setQuizDoc] = useState<PublicQuizDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [studentName, setStudentName] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [started, setStarted] = useState(false);

  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [fillAnswers, setFillAnswers] = useState<Record<string, string>>({});
  const answersRef = useRef<Record<string, string[]>>({});
  const fillAnswersRef = useRef<Record<string, string>>({});

  const [submitted, setSubmitted] = useState(false);
  const submittedRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [autoByTimer, setAutoByTimer] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [result, setResult] = useState<{ score: number; total: number; pct: number } | null>(null);

  const startTime = useRef(Date.now());
  const [elapsed, setElapsed] = useState(0);

  // مراقبة سلوك الاختبار لكاشف الغش (Proctoring Telemetry)
  const telemetryRef = useRef({
    tabSwitches: 0,
    awaySeconds: 0,
    screenshotAttempts: 0,
    copyAttempts: 0,
    leftAt: null as number | null,
    lastShotAt: 0,
  });

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    fillAnswersRef.current = fillAnswers;
  }, [fillAnswers]);

  // تتبع تبديل التبويبات والنوافذ ولقطات الشاشة والنسخ أثناء حل الاختبار فقط
  useEffect(() => {
    if (!started || submitted) return;

    const markLeft = () => {
      if (telemetryRef.current.leftAt === null) {
        telemetryRef.current.tabSwitches += 1;
        telemetryRef.current.leftAt = Date.now();
      }
    };

    const markReturned = () => {
      if (telemetryRef.current.leftAt !== null) {
        const diffSec = Math.round((Date.now() - telemetryRef.current.leftAt) / 1000);
        telemetryRef.current.awaySeconds += Math.max(1, diffSec);
        telemetryRef.current.leftAt = null;
      }
    };

    const onVisibility = () => {
      if (document.hidden) markLeft();
      else markReturned();
    };

    const recordScreenshot = () => {
      const now = Date.now();
      if (now - telemetryRef.current.lastShotAt > 1000) {
        telemetryRef.current.screenshotAttempts += 1;
        telemetryRef.current.lastShotAt = now;
      }
    };

    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (
        e.key === 'PrintScreen' ||
        (e.shiftKey && (e.metaKey || e.ctrlKey) && ['s', '3', '4', '5'].includes(k))
      ) {
        recordScreenshot();
      }
    };

    const onCopy = () => {
      telemetryRef.current.copyAttempts += 1;
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', markLeft);
    window.addEventListener('focus', markReturned);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    document.addEventListener('copy', onCopy);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', markLeft);
      window.removeEventListener('focus', markReturned);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      document.removeEventListener('copy', onCopy);
    };
  }, [started, submitted]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getPublicQuiz(publicQuizId)
      .then((doc) => {
        if (active) setQuizDoc(doc && doc.isActive ? doc : null);
      })
      .catch(() => {
        if (active) setQuizDoc(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [publicQuizId]);

  const timeLimitSec = quizDoc?.timeLimitMinutes ? quizDoc.timeLimitMinutes * 60 : 0;
  const remainingSec = timeLimitSec > 0 ? Math.max(0, timeLimitSec - elapsed) : 0;

  const handleSubmit = useCallback(
    async (fromTimer = false) => {
      if (!quizDoc || submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      if (fromTimer) setAutoByTimer(true);

      // إغلاق حساب مدة الغياب إذا كان الطالب خارج النافذة لحظة التسليم التلقائي
      if (telemetryRef.current.leftAt !== null) {
        const diffSec = Math.round((Date.now() - telemetryRef.current.leftAt) / 1000);
        telemetryRef.current.awaySeconds += Math.max(1, diffSec);
        telemetryRef.current.leftAt = null;
      }

      const durationSeconds = Math.max(1, Math.floor((Date.now() - startTime.current) / 1000));
      setElapsed(durationSeconds);

      let correct = 0;
      const wrongQuestionIds: string[] = [];

      for (const question of quizDoc.questions) {
        let isRight = false;
        if (question.type === 'fillblank') {
          const expected = (question.options[0]?.text ?? '').trim().toLowerCase();
          const given = (fillAnswersRef.current[question.id] ?? '').trim().toLowerCase();
          isRight = Boolean(expected && given && given === expected);
        } else {
          const picked = answersRef.current[question.id] ?? [];
          const correctIds = question.options.filter((o) => o.correct).map((o) => o.id);
          isRight =
            question.type === 'multiselect'
              ? correctIds.length > 0 &&
                correctIds.every((id) => picked.includes(id)) &&
                picked.every((id) => correctIds.includes(id))
              : picked.length === 1 && correctIds.includes(picked[0]);
        }

        if (isRight) correct++;
        else wrongQuestionIds.push(question.id);
      }

      const total = quizDoc.questions.length;
      const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
      setResult({ score: correct, total, pct });

      try {
        await submitStudentAttempt(quizDoc.id, {
          studentName: studentName.trim(),
          ...(studentClass.trim() ? { studentClass: studentClass.trim() } : {}),
          score: correct,
          total,
          percentage: pct,
          durationSeconds,
          wrongQuestionIds,
          tabSwitches: telemetryRef.current.tabSwitches,
          awaySeconds: telemetryRef.current.awaySeconds,
          screenshotAttempts: telemetryRef.current.screenshotAttempts,
          copyAttempts: telemetryRef.current.copyAttempts,
        });
      } catch (err) {
        console.error('Failed to submit student attempt:', err);
      } finally {
        setSubmitting(false);
        setSubmitted(true);
      }
    },
    [quizDoc, studentName, studentClass],
  );

  useEffect(() => {
    if (!started || submitted || !quizDoc) return;
    const id = setInterval(() => {
      const secs = Math.floor((Date.now() - startTime.current) / 1000);
      setElapsed(secs);
      if (timeLimitSec > 0 && secs >= timeLimitSec) {
        clearInterval(id);
        handleSubmit(true);
      }
    }, 500);
    return () => clearInterval(id);
  }, [started, submitted, quizDoc, timeLimitSec, handleSubmit]);

  const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 dark:bg-slate-950 p-4">
        <div className="text-center space-y-3">
          <Loader2 size={36} className="mx-auto text-primary-600 animate-spin" />
          <p className="text-sm font-medium text-slate-500">{u.loading}</p>
        </div>
      </div>
    );
  }

  if (!quizDoc) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 dark:bg-slate-950 p-4">
        <div className="card p-8 max-w-md w-full text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 text-amber-600 grid place-items-center">
            <AlertTriangle size={28} />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">{u.notFoundTitle}</h1>
          <p className="text-sm text-slate-500">{u.notFoundDesc}</p>
          <button onClick={onGoHome} className="btn-primary h-10 px-5 text-sm">
            {u.goHome}
          </button>
        </div>
      </div>
    );
  }

  const total = quizDoc.questions.length;
  const q = quizDoc.questions[current];

  const selectOption = (qid: string, oid: string, multi: boolean) => {
    if (submitted) return;
    setAnswers((prev) => {
      if (multi) {
        const cur = prev[qid] ?? [];
        return { ...prev, [qid]: cur.includes(oid) ? cur.filter((x) => x !== oid) : [...cur, oid] };
      }
      return { ...prev, [qid]: [oid] };
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 overflow-x-hidden">
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-white/80 dark:bg-slate-950/80 border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <button onClick={onGoHome} className="shrink-0 text-start">
            <Logo />
          </button>
          <div className="flex items-center gap-2 shrink-0">
            {started && !submitted && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                  timeLimitSec > 0 && remainingSec <= 60
                    ? 'bg-error-500/15 text-error-600 animate-pulse'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
                dir="ltr"
              >
                {timeLimitSec > 0 ? <Timer size={13} /> : <Clock size={13} />}
                {timeLimitSec > 0 ? fmtTime(remainingSec) : fmtTime(elapsed)}
              </span>
            )}
            <LangToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {!started ? (
          /* Student Entry Form */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!studentName.trim()) return;
              startTime.current = Date.now();
              telemetryRef.current = {
                tabSwitches: 0,
                awaySeconds: 0,
                screenshotAttempts: 0,
                copyAttempts: 0,
                leftAt: null,
                lastShotAt: 0,
              };
              setStarted(true);
            }}
            className="card max-w-lg mx-auto p-6 sm:p-8 space-y-5 animate-fade-up"
          >
            <div className="text-center space-y-2">
              <span className="chip-primary text-xs">
                {u.byTeacher}: {quizDoc.ownerName}
              </span>
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                {quizDoc.title}
              </h1>
              <div className="flex items-center justify-center gap-3 text-xs text-slate-500">
                <span>
                  {total} {u.questionsCount}
                </span>
                {quizDoc.timeLimitMinutes && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                      <Timer size={13} /> {u.timeLimit}: {quizDoc.timeLimitMinutes} {u.minutes}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-3.5 pt-2">
              <div>
                <label className="label text-xs">
                  <User size={12} className="inline me-1" /> {u.nameLabel}
                </label>
                <input
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder={u.namePh}
                  className="input h-11 text-sm"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="label text-xs">
                  <GraduationCap size={13} className="inline me-1" /> {u.classLabel}
                </label>
                <input
                  value={studentClass}
                  onChange={(e) => setStudentClass(e.target.value)}
                  placeholder={u.classPh}
                  className="input h-11 text-sm"
                />
              </div>
            </div>

            <button type="submit" className="btn-primary w-full h-12 text-sm sm:text-base">
              <Play size={17} /> {u.startBtn}
            </button>
          </form>
        ) : submitting ? (
          <div className="card max-w-md mx-auto p-10 text-center space-y-3">
            <Loader2 size={36} className="mx-auto text-primary-600 animate-spin" />
            <p className="font-semibold text-slate-900 dark:text-white">{u.submitting}</p>
          </div>
        ) : !submitted ? (
          <>
            {/* Progress */}
            <div className="mb-5">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="font-semibold text-slate-900 dark:text-white">
                  {t.quiz.question} {current + 1} {t.quiz.of} {total}
                </span>
                <span className="text-xs text-slate-500 truncate max-w-[180px]">{studentName}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-primary-600 to-violet-600 transition-all duration-300"
                  style={{ width: `${((current + 1) / total) * 100}%` }}
                />
              </div>
            </div>

            {/* Question Card */}
            <div className="card p-5 sm:p-6 animate-fade-up" key={q.id}>
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <span className="chip-primary">{t.settings[q.type] ?? TYPE_LABELS[q.type]}</span>
                <span className="chip-slate">{t.settings[q.difficulty] ?? DIFFICULTY_LABELS[q.difficulty]}</span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-relaxed">
                {q.text}
              </h2>

              {q.type === 'fillblank' ? (
                <div className="mt-5">
                  <input
                    value={fillAnswers[q.id] ?? ''}
                    onChange={(e) => setFillAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder={u.fillPlaceholder}
                    className="input h-12 text-sm"
                  />
                </div>
              ) : (
                <div className="mt-5 space-y-2">
                  {q.options.map((opt, oi) => {
                    const picked = (answers[q.id] ?? []).includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => selectOption(q.id, opt.id, q.type === 'multiselect')}
                        className={`w-full flex items-center gap-3 p-3.5 sm:p-4 rounded-xl border-2 text-start transition-all ${
                          picked
                            ? 'border-primary-500 bg-primary-50/50 dark:bg-primary-900/20'
                            : 'border-slate-200 dark:border-slate-800 hover:border-primary-300'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-full grid place-items-center text-xs font-bold shrink-0 ${
                            picked
                              ? 'bg-primary-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {String.fromCharCode(65 + oi)}
                        </span>
                        <span className="text-sm text-slate-800 dark:text-slate-200">{opt.text}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Navigation */}
            <div className="mt-6 flex items-center justify-between gap-2">
              <button
                onClick={() => setCurrent((c) => Math.max(0, c - 1))}
                disabled={current === 0}
                className="btn-secondary h-11 px-4 sm:px-5"
              >
                {rtl ? <ChevronRight size={18} /> : <ChevronLeft size={18} />} {t.quiz.previous}
              </button>
              {current < total - 1 ? (
                <button
                  onClick={() => setCurrent((c) => Math.min(total - 1, c + 1))}
                  className="btn-primary h-11 px-4 sm:px-5"
                >
                  {t.quiz.next} {rtl ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
                </button>
              ) : (
                <button
                  onClick={() => handleSubmit(false)}
                  className="btn-primary h-11 px-6 bg-success-500 hover:bg-success-600"
                >
                  <CheckCircle2 size={18} /> {t.quiz.submit}
                </button>
              )}
            </div>
          </>
        ) : (
          /* Result Screen */
          <div className="animate-fade-up space-y-5">
            {autoByTimer && (
              <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs sm:text-sm font-semibold text-center">
                {u.timeUp}
              </div>
            )}

            <div className="card p-6 sm:p-8 text-center">
              <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-primary-600 to-violet-600 grid place-items-center text-white shadow-glow mb-4">
                <Award size={36} />
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-500/15 text-success-600 text-xs font-bold mb-2">
                <CheckCircle2 size={13} /> {u.submittedOk}
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">{studentName}</h1>
              <p className="text-xs text-slate-500 mt-0.5">{quizDoc.title}</p>

              <div className="mt-5 flex flex-col items-center">
                <span className="text-5xl font-extrabold text-primary-600 dark:text-primary-400" dir="ltr">
                  {result?.pct ?? 0}%
                </span>
                <span className="text-sm font-bold text-slate-600 dark:text-slate-300 mt-1" dir="ltr">
                  {u.scoreOutOf20}: {result && result.total > 0 ? ((result.score / result.total) * 20).toFixed(1) : '0.0'} / 20
                </span>
              </div>

              <div className="mt-4 flex flex-wrap justify-center gap-2 text-sm">
                <span className="chip-success">
                  <CheckCircle2 size={14} /> {result?.score ?? 0} / {result?.total ?? 0}
                </span>
                <span className="chip-slate" dir="ltr">
                  <Clock size={14} /> {fmtTime(elapsed)}
                </span>
              </div>

              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <button
                  onClick={() => setShowReview((v) => !v)}
                  className="btn-secondary h-10 px-4 text-sm"
                >
                  <BookOpen size={15} /> {showReview ? u.hideReview : u.reviewAnswers}
                </button>
                <button onClick={onGoHome} className="btn-primary h-10 px-5 text-sm">
                  {u.createOwn}
                </button>
              </div>
            </div>

            {showReview && (
              <div className="space-y-3 animate-fade-in">
                {quizDoc.questions.map((question, idx) => {
                  const isFill = question.type === 'fillblank';
                  const pickedIds = answers[question.id] ?? [];
                  const correctIds = question.options.filter((o) => o.correct).map((o) => o.id);
                  const isRight = isFill
                    ? (fillAnswers[question.id] ?? '').trim().toLowerCase() ===
                      (question.options[0]?.text ?? '').trim().toLowerCase()
                    : question.type === 'multiselect'
                      ? correctIds.length > 0 &&
                        correctIds.every((id) => pickedIds.includes(id)) &&
                        pickedIds.every((id) => correctIds.includes(id))
                      : pickedIds.length === 1 && correctIds.includes(pickedIds[0]);

                  return (
                    <div
                      key={question.id}
                      className={`card p-4 ${isRight ? 'border-success-500/40' : 'border-error-500/40'}`}
                    >
                      <div className="flex items-start gap-2.5">
                        {isRight ? (
                          <CheckCircle2 size={18} className="text-success-500 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle size={18} className="text-error-500 shrink-0 mt-0.5" />
                        )}
                        <div className="flex-1 text-sm space-y-1">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {idx + 1}. {question.text}
                          </p>
                          <p className="text-xs text-success-600 font-medium">
                            {u.correctAnswer}:{' '}
                            {question.options.filter((o) => o.correct).map((o) => o.text).join(', ')}
                          </p>
                          {question.explanation && (
                            <p className="text-xs text-slate-500">{question.explanation}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}