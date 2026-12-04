import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  ArrowLeft, CheckCircle2, XCircle, Clock, Award, RefreshCw,
  ChevronLeft, ChevronRight, BookOpen, ShieldAlert, Timer, Play,
  MinusCircle, Sparkles, Loader2, Lock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle, LangToggle } from '../components/Brand';
import { askAITutor, type TutorExplanation } from '../lib/cloudflare';
import { DIFFICULTY_LABELS, TYPE_LABELS, type Quiz, type Question, type Language } from '../types';

type PlayMode = 'practice' | 'exam';

const examText: Record<
  Language,
  {
    setupTitle: string;
    setupSub: string;
    practiceTitle: string;
    practiceDesc: string;
    examTitle: string;
    examDesc: string;
    durationLabel: string;
    minutes: string;
    negativeLabel: string;
    noPenalty: string;
    penaltyHint: string;
    startBtn: string;
    timeUp: string;
    netScore: string;
    deducted: string;
    examBadge: string;
    studyPackTitle: string;
  }
> = {
  en: {
    setupTitle: 'Choose Quiz Mode',
    setupSub: 'Practice freely or simulate real exam conditions with strict timing and negative marking.',
    practiceTitle: 'Practice Mode',
    practiceDesc: 'No time limit, no score penalties. Ideal for learning.',
    examTitle: 'Real Exam Mode',
    examDesc: 'Strict countdown timer with auto-submit & optional negative marking.',
    durationLabel: 'Exam Duration (Minutes)',
    minutes: 'min',
    negativeLabel: 'Negative Marking (per wrong answer)',
    noPenalty: 'None (0)',
    penaltyHint: 'Unanswered questions are never penalized.',
    startBtn: 'Start Now',
    timeUp: 'Time is up! Your exam was submitted automatically.',
    netScore: 'Net Score',
    deducted: 'penalty deducted',
    examBadge: 'EXAM MODE',
    studyPackTitle: 'Lesson Summary (Study Pack)',
  },
  fr: {
    setupTitle: 'Choisissez le mode de quiz',
    setupSub: 'Entraînez-vous librement ou simulez un vrai examen avec compte à rebours et points négatifs.',
    practiceTitle: 'Mode Entraînement',
    practiceDesc: 'Sans limite de temps ni pénalité. Idéal pour réviser.',
    examTitle: 'Mode Examen Réel',
    examDesc: 'Compte à rebours strict avec soumission auto et barème négatif.',
    durationLabel: 'Durée de l’examen (Minutes)',
    minutes: 'min',
    negativeLabel: 'Points négatifs (par mauvaise réponse)',
    noPenalty: 'Aucun (0)',
    penaltyHint: 'Les questions sans réponse ne sont pas pénalisées.',
    startBtn: 'Commencer',
    timeUp: 'Temps écoulé ! Votre examen a été soumis automatiquement.',
    netScore: 'Note nette',
    deducted: 'pénalité déduite',
    examBadge: 'MODE EXAMEN',
    studyPackTitle: 'Fiche de révision (Study Pack)',
  },
  ar: {
    setupTitle: 'اختر وضع أداء الاختبار',
    setupSub: 'تدرّب بحرية أو حاكِ ظروف الامتحان الحقيقي بمؤقت تنازلي ونظام التصحيح بالسالب.',
    practiceTitle: 'وضع التدريب العادي',
    practiceDesc: 'بدون وقت محدد وبدون خصم نقاط. مثالي للفهم والمراجعة.',
    examTitle: 'وضع الامتحان الحقيقي',
    examDesc: 'مؤقت تنازلي يُنهي الامتحان تلقائياً + خيار التصحيح بالسالب (QCM).',
    durationLabel: 'مدة الامتحان (بالدقائق)',
    minutes: 'دقيقة',
    negativeLabel: 'التصحيح بالسالب (لكل إجابة خاطئة)',
    noPenalty: 'بدون خصم (0)',
    penaltyHint: 'الأسئلة المتروكة بدون إجابة لا يُخصم عليها شيء.',
    startBtn: 'ابدأ الاختبار الآن',
    timeUp: 'انتهى الوقت! تم تسليم الامتحان تلقائياً.',
    netScore: 'العلامة الصافية',
    deducted: 'خصم أخطاء',
    examBadge: 'وضع الامتحان',
    studyPackTitle: 'ملخص الدرس (Study Pack)',
  },
};

export function QuizPlayer({ quiz, onExit }: { quiz: Quiz; onExit: () => void }) {
  const { t, lang, rtl, openPricingModal } = useApp();
  const { recordQuizAttempt, tier } = useAuth();
  const isPro = tier === 'pro';
  const et = examText[lang] ?? examText.en;

  const total = quiz.questions.length;
  const [started, setStarted] = useState(false);
  const [mode, setMode] = useState<PlayMode>('practice');
  const [examMinutes, setExamMinutes] = useState(() => Math.max(5, Math.min(60, total)));
  const [penalty, setPenalty] = useState<0 | 0.25 | 0.5 | 1>(0);

  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const answersRef = useRef<Record<string, string[]>>({});
  const [submitted, setSubmitted] = useState(false);
  const submittedRef = useRef(false);
  const [autoSubmittedByTimer, setAutoSubmittedByTimer] = useState(false);
  const [showExplanations, setShowExplanations] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const startTime = useRef(Date.now());
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    submittedRef.current = submitted;
  }, [submitted]);

  const examTotalSeconds = examMinutes * 60;
  const remainingSeconds = Math.max(0, examTotalSeconds - elapsed);

  const evaluateAnswers = useCallback(
    (ansMap: Record<string, string[]>) => {
      let correct = 0;
      let partial = 0;
      let wrongAttempted = 0;
      const wrongQuestions: string[] = [];

      for (const question of quiz.questions) {
        const picked = ansMap[question.id] ?? [];
        const correctIds = question.options.filter((o) => o.correct).map((o) => o.id);

        if (question.type === 'multiselect') {
          const allCorrect =
            correctIds.length > 0 &&
            correctIds.every((id) => picked.includes(id)) &&
            picked.every((id) => correctIds.includes(id));
          if (allCorrect) {
            correct++;
          } else {
            if (picked.some((id) => correctIds.includes(id))) partial++;
            if (picked.length > 0) wrongAttempted++;
            wrongQuestions.push(question.text);
          }
        } else {
          if (picked.length === 1 && correctIds.includes(picked[0])) {
            correct++;
          } else {
            if (picked.length > 0) wrongAttempted++;
            wrongQuestions.push(question.text);
          }
        }
      }

      const appliedPenalty = mode === 'exam' ? Number((wrongAttempted * penalty).toFixed(2)) : 0;
      const netScore = Number(Math.max(0, correct - appliedPenalty).toFixed(2));
      const pct = total > 0 ? Math.round((netScore / total) * 100) : 0;

      return { correct, partial, wrongAttempted, appliedPenalty, netScore, pct, wrongQuestions };
    },
    [quiz.questions, mode, penalty, total],
  );

  const handleSubmit = useCallback(
    (fromTimer = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      const durationSeconds = Math.max(1, Math.floor((Date.now() - startTime.current) / 1000));
      setElapsed(durationSeconds);
      if (fromTimer) setAutoSubmittedByTimer(true);
      setSubmitted(true);

      const res = evaluateAnswers(answersRef.current);

      recordQuizAttempt({
        quizId: quiz.id,
        quizTitle: quiz.title,
        score: res.netScore,
        total,
        percentage: res.pct,
        durationSeconds,
        wrongQuestions: res.wrongQuestions,
      }).catch((err) => console.error('Failed to record quiz attempt:', err));
    },
    [evaluateAnswers, quiz.id, quiz.title, recordQuizAttempt, total],
  );

  useEffect(() => {
    if (!started || submitted) return;
    const id = setInterval(() => {
      const secs = Math.floor((Date.now() - startTime.current) / 1000);
      setElapsed(secs);
      if (mode === 'exam' && secs >= examTotalSeconds) {
        clearInterval(id);
        handleSubmit(true);
      }
    }, 500);
    return () => clearInterval(id);
  }, [started, submitted, resetKey, mode, examTotalSeconds, handleSubmit]);

  const q = quiz.questions[current];
  const answeredCount = Object.keys(answers).length;

  const selectAnswer = (qid: string, oid: string, multi: boolean) => {
    if (submitted) return;
    setAnswers((prev) => {
      if (multi) {
        const cur = prev[qid] ?? [];
        return { ...prev, [qid]: cur.includes(oid) ? cur.filter((x) => x !== oid) : [...cur, oid] };
      }
      return { ...prev, [qid]: [oid] };
    });
  };

  const score = useMemo(() => {
    if (!submitted) return null;
    return evaluateAnswers(answers);
  }, [submitted, answers, evaluateAnswers]);

  const startQuiz = () => {
    startTime.current = Date.now();
    setElapsed(0);
    setAutoSubmittedByTimer(false);
    setStarted(true);
  };

  const retake = () => {
    setAnswers({});
    answersRef.current = {};
    setSubmitted(false);
    submittedRef.current = false;
    setAutoSubmittedByTimer(false);
    setCurrent(0);
    setShowExplanations(false);
    startTime.current = Date.now();
    setElapsed(0);
    setResetKey((k) => k + 1);
  };

  const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  if (total === 0) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 dark:bg-slate-950">
        <div className="card p-8 text-center">
          <p className="text-slate-500">{t.editor.empty}</p>
          <button onClick={onExit} className="btn-primary mt-4 h-10 px-4">
            {t.quiz.exit}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 overflow-x-hidden">
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-white/80 dark:bg-slate-950/80 border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button onClick={onExit} className="btn-ghost h-9 px-3 text-sm shrink-0">
              <ArrowLeft size={16} /> {t.quiz.exit}
            </button>
            {started && mode === 'exam' && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-600 dark:text-violet-400 text-[11px] font-bold">
                <ShieldAlert size={12} /> {et.examBadge}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {started && !submitted && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                  mode === 'exam' && remainingSeconds <= 60
                    ? 'bg-error-500/15 text-error-600 animate-pulse'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
                dir="ltr"
              >
                {mode === 'exam' ? <Timer size={13} /> : <Clock size={13} />}
                {mode === 'exam' ? fmtTime(remainingSeconds) : fmtTime(elapsed)}
              </span>
            )}
            <LangToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {!started ? (
          /* Pre-start Mode Setup + Study Pack Summary */
          <div className="max-w-2xl mx-auto animate-fade-up">
            <div className="card p-6 sm:p-8 space-y-6">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                  {et.setupTitle}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {et.setupSub}
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setMode('practice')}
                  className={`p-4 rounded-2xl border-2 text-start transition-all ${
                    mode === 'practice'
                      ? 'border-primary-600 bg-primary-50/50 dark:bg-primary-900/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-primary-300'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-primary-500/15 text-primary-600 dark:text-primary-400 grid place-items-center mb-3">
                    <BookOpen size={20} />
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white text-sm">
                    {et.practiceTitle}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {et.practiceDesc}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!isPro) {
                      openPricingModal();
                      return;
                    }
                    setMode('exam');
                  }}
                  className={`p-4 rounded-2xl border-2 text-start transition-all relative ${
                    mode === 'exam' && isPro
                      ? 'border-violet-600 bg-violet-50/60 dark:bg-violet-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:border-violet-400/70'
                  }`}
                >
                  {!isPro && (
                    <span className="absolute top-3 end-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-primary-600 to-violet-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                      <Lock size={10} className="text-amber-300" />
                      MAX
                    </span>
                  )}
                  <div className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400 grid place-items-center mb-3">
                    <ShieldAlert size={20} />
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white text-sm">
                    {et.examTitle}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {et.examDesc}
                  </p>
                </button>
              </div>

              {mode === 'exam' && isPro && (
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-4 animate-fade-in">
                  <div>
                    <label className="label text-xs flex items-center gap-1.5">
                      <Timer size={13} className="text-violet-500" /> {et.durationLabel}
                    </label>
                    <div className="flex flex-wrap gap-2 mt-1.5">
                      {[5, 10, 15, 30, 45, 60].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setExamMinutes(m)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                            examMinutes === m
                              ? 'bg-violet-600 text-white shadow-soft'
                              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {m} {et.minutes}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={examMinutes}
                        onChange={(e) => setExamMinutes(Math.max(1, Math.min(180, +e.target.value || 1)))}
                        className="input !w-20 h-8 text-xs text-center"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="label text-xs flex items-center gap-1.5">
                      <MinusCircle size={13} className="text-error-500" /> {et.negativeLabel}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-1.5">
                      {([0, 0.25, 0.5, 1] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPenalty(p)}
                          className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all ${
                            penalty === p
                              ? 'border-error-500 bg-error-500/10 text-error-600'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                          dir="ltr"
                        >
                          {p === 0 ? et.noPenalty : `-${p}`}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5">{et.penaltyHint}</p>
                  </div>
                </div>
              )}

              <button onClick={startQuiz} className="btn-primary w-full h-12 text-sm sm:text-base">
                <Play size={17} /> {et.startBtn} ({total} {t.editor.questionNum})
              </button>
            </div>

            {quiz.studySummary && (
              <div className="card p-5 sm:p-6 mt-5 space-y-3 text-start">
                <div className="font-bold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <BookOpen size={16} className="text-primary-600 shrink-0" />
                  <span>{et.studyPackTitle}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {quiz.studySummary.overview}
                </p>
                {quiz.studySummary.keyPoints.length > 0 && (
                  <ul className="list-disc ps-5 space-y-1 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    {quiz.studySummary.keyPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                )}
                {quiz.studySummary.terms && quiz.studySummary.terms.length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-2 pt-2">
                    {quiz.studySummary.terms.map((item, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                      >
                        <span className="font-bold text-primary-600 dark:text-primary-400">
                          {item.term}:{' '}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300">{item.definition}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : !submitted ? (
          <>
            {/* Progress */}
            <div className="mb-6">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="font-semibold text-slate-900 dark:text-white">
                  {t.quiz.question} {current + 1} {t.quiz.of} {total}
                </span>
                <span className="text-slate-500" dir="ltr">
                  {Math.round((answeredCount / total) * 100)}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-primary-600 to-violet-600 transition-all duration-300"
                  style={{ width: `${((current + 1) / total) * 100}%` }}
                />
              </div>
            </div>

            {/* Question nav dots */}
            <div className="flex flex-wrap gap-1.5 mb-6">
              {quiz.questions.map((qq, i) => (
                <button
                  key={qq.id}
                  onClick={() => setCurrent(i)}
                  className={`w-8 h-8 rounded-lg text-xs font-semibold transition-all ${
                    i === current
                      ? 'bg-primary-600 text-white'
                      : answers[qq.id]
                        ? 'bg-success-500/20 text-success-600'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>

            {/* Question card */}
            <div className="card p-5 sm:p-6 animate-fade-up" key={q.id}>
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <span className="chip-primary">{t.settings[q.type] ?? TYPE_LABELS[q.type]}</span>
                <span className="chip-slate">{t.settings[q.difficulty] ?? DIFFICULTY_LABELS[q.difficulty]}</span>
                {q.type === 'multiselect' && <span className="chip-warning">{t.quiz.partial}</span>}
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-relaxed">
                {q.text}
              </h2>

              <div className="mt-5 space-y-2">
                {q.options.map((opt, oi) => {
                  const picked = (answers[q.id] ?? []).includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      onClick={() => selectAnswer(q.id, opt.id, q.type === 'multiselect')}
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
                      <span
                        className={`text-sm ${
                          picked
                            ? 'font-semibold text-slate-900 dark:text-white'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt.text}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Nav buttons */}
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
                  className="btn-primary h-11 px-5 sm:px-6 bg-success-500 hover:bg-success-600"
                >
                  <CheckCircle2 size={18} /> {t.quiz.submit}
                </button>
              )}
            </div>
          </>
        ) : (
          /* Results */
          <div className="animate-fade-up">
            {autoSubmittedByTimer && (
              <div className="mb-4 p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs sm:text-sm font-semibold text-center">
                {et.timeUp}
              </div>
            )}

            <div className="card p-6 sm:p-8 text-center mb-6">
              <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-primary-600 to-violet-600 grid place-items-center text-white shadow-glow mb-4">
                <Award size={36} />
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                {t.quiz.resultTitle}
              </h1>
              <p className="text-slate-500 mt-1">{t.quiz.resultMsg}</p>
              <div className="mt-6 inline-flex flex-col items-center">
                <span className="text-5xl font-extrabold text-primary-600 dark:text-primary-400" dir="ltr">
                  {score?.pct ?? 0}%
                </span>
                <span className="text-xs font-semibold text-slate-500 mt-1" dir="ltr">
                  {et.netScore}: {score?.netScore ?? 0} / {total}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap justify-center gap-2 sm:gap-3 text-sm">
                <span className="chip-success">
                  <CheckCircle2 size={14} /> {score?.correct ?? 0} {t.quiz.correct}
                </span>
                {score && score.partial > 0 && (
                  <span className="chip-warning">
                    {score.partial} {t.quiz.partial}
                  </span>
                )}
                <span className="chip-error">
                  <XCircle size={14} /> {total - (score?.correct ?? 0) - (score?.partial ?? 0)}{' '}
                  {t.quiz.incorrect}
                </span>
                {score && score.appliedPenalty > 0 && (
                  <span className="chip-error" dir="ltr">
                    -{score.appliedPenalty} {et.deducted}
                  </span>
                )}
                <span className="chip-slate" dir="ltr">
                  <Clock size={14} /> {fmtTime(elapsed)}
                </span>
              </div>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <button
                  onClick={() => setShowExplanations((v) => !v)}
                  className="btn-secondary h-10 px-4 text-sm"
                >
                  <BookOpen size={16} />{' '}
                  {showExplanations ? t.quiz.hideAnswers : t.quiz.showAnswers}
                </button>
                <button onClick={retake} className="btn-secondary h-10 px-4 text-sm">
                  <RefreshCw size={16} /> {t.quiz.retake}
                </button>
                <button onClick={onExit} className="btn-primary h-10 px-4 text-sm">
                  {t.quiz.exit}
                </button>
              </div>
            </div>

            {showExplanations && (
              <div className="space-y-3 animate-fade-in">
                {quiz.questions.map((question, i) => (
                  <ReviewCard
                    key={question.id}
                    index={i}
                    question={question}
                    picked={answers[question.id] ?? []}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function ReviewCard({
  index,
  question,
  picked,
}: {
  index: number;
  question: Question;
  picked: string[];
}) {
  const { t, lang, openPricingModal } = useApp();
  const { profile, tier } = useAuth();
  const isPro = tier === 'pro';

  const [tutor, setTutor] = useState<TutorExplanation | null>(null);
  const [loadingTutor, setLoadingTutor] = useState(false);
  const [tutorError, setTutorError] = useState<string | null>(null);

  const correctIds = question.options.filter((o) => o.correct).map((o) => o.id);
  const isCorrect =
    question.type === 'multiselect'
      ? correctIds.length > 0 &&
        correctIds.every((id) => picked.includes(id)) &&
        picked.every((id) => correctIds.includes(id))
      : picked.length === 1 && correctIds.includes(picked[0]);
  const isUnanswered = picked.length === 0;

  const handleAskTutor = async () => {
    if (!isPro) {
      openPricingModal();
      return;
    }
    if (tutor || loadingTutor) return;
    setLoadingTutor(true);
    setTutorError(null);
    try {
      const correctText = question.options
        .filter((o) => o.correct)
        .map((o) => o.text)
        .join(', ');
      const userText = question.options
        .filter((o) => picked.includes(o.id))
        .map((o) => o.text)
        .join(', ');

      const res = await askAITutor({
        question: question.text,
        options: question.options.map((o) => o.text),
        correctAnswer: correctText,
        userAnswer: userText || undefined,
        language: lang,
        aiProfile: profile?.aiProfile,
      });
      setTutor(res);
    } catch (err) {
      setTutorError((err as Error).message || t.common.error);
    } finally {
      setLoadingTutor(false);
    }
  };

  const tutorBtnLabel =
    lang === 'ar'
      ? 'اشرح لي أكثر (المعلم الذكي)'
      : lang === 'fr'
        ? 'Expliquer plus (Tuteur IA)'
        : 'Explain More (AI Tutor)';

  return (
    <div
      className={`card p-5 ${
        isCorrect
          ? 'border-success-500/40'
          : isUnanswered
            ? 'border-slate-200'
            : 'border-error-500/40'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-7 h-7 rounded-full grid place-items-center shrink-0 ${
            isCorrect
              ? 'bg-success-500 text-white'
              : isUnanswered
                ? 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                : 'bg-error-500 text-white'
          }`}
        >
          {isCorrect ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-slate-900 dark:text-white text-sm">
            {index + 1}. {question.text}
          </p>
          <div className="mt-2 space-y-1">
            {question.options.map((opt, oi) => {
              const isPicked = picked.includes(opt.id);
              const isRight = opt.correct;
              return (
                <div
                  key={opt.id}
                  className={`flex items-center gap-2 text-xs px-2 py-1.5 rounded-lg ${
                    isRight
                      ? 'bg-success-500/10 text-success-600 font-medium'
                      : isPicked
                        ? 'bg-error-500/10 text-error-600'
                        : 'text-slate-500'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white dark:bg-slate-900 grid place-items-center text-[10px] font-bold border border-current shrink-0">
                    {String.fromCharCode(65 + oi)}
                  </span>
                  <span>{opt.text}</span>
                  {isRight && <CheckCircle2 size={12} className="shrink-0" />}
                  {isPicked && !isRight && <XCircle size={12} className="shrink-0" />}
                </div>
              );
            })}
          </div>
          {isUnanswered && <p className="text-xs text-slate-400 mt-2">{t.quiz.unanswered}</p>}
          {question.explanation && (
            <p className="text-xs text-slate-500 mt-2 p-2 rounded bg-slate-50 dark:bg-slate-800/50">
              <b>{t.editor.explanation}: </b>
              {question.explanation}
            </p>
          )}

          {/* AI Tutor Trigger (MAX ONLY) */}
          <div className="mt-3">
            {!tutor && (
              <button
                type="button"
                onClick={handleAskTutor}
                disabled={loadingTutor}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-violet-500/10 text-violet-600 dark:text-violet-400 hover:bg-violet-500/20 transition-all"
              >
                {loadingTutor ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : isPro ? (
                  <Sparkles size={13} />
                ) : (
                  <Lock size={12} className="text-primary-500 dark:text-violet-400" />
                )}
                <span>{tutorBtnLabel}</span>
                {!isPro && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-primary-600 to-violet-600 text-white text-[9px] font-extrabold uppercase tracking-wider">
                    MAX
                  </span>
                )}
              </button>
            )}
            {tutorError && <p className="text-xs text-error-600 mt-2">{tutorError}</p>}
            {tutor && (
              <div className="mt-2 p-3.5 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800/60 space-y-2 text-xs text-slate-700 dark:text-slate-200 animate-fade-in">
                <div className="font-bold text-violet-700 dark:text-violet-300 flex items-center gap-1.5">
                  <Sparkles size={13} /> AI Tutor
                </div>
                <p className="leading-relaxed">{tutor.explanation}</p>
                {tutor.example && (
                  <p className="leading-relaxed">
                    <b>{lang === 'ar' ? 'مثال: ' : lang === 'fr' ? 'Exemple : ' : 'Example: '}</b>
                    {tutor.example}
                  </p>
                )}
                {tutor.whyOthersWrong && (
                  <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                    <b>
                      {lang === 'ar'
                        ? 'لماذا الخيارات الأخرى خاطئة: '
                        : lang === 'fr'
                          ? 'Pourquoi les autres choix sont faux : '
                          : 'Why other options are wrong: '}
                    </b>
                    {tutor.whyOthersWrong}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}