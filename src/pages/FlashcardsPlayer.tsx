import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowLeft, RotateCw, ChevronLeft, ChevronRight, Shuffle,
  CheckCircle2, RotateCcw, Layers, Sparkles, CalendarClock, Lock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle, LangToggle } from '../components/Brand';
import type { Language, Question, Quiz } from '../types';

interface Props {
  quiz: Quiz;
  onExit: () => void;
}

interface SRSItem {
  intervalDays: number;
  nextReviewAt: number;
  rating: 'hard' | 'medium' | 'easy';
}

type SRSMap = Record<string, SRSItem>;

const DAY_MS = 24 * 60 * 60 * 1000;

function loadSRS(quizId: string): SRSMap {
  try {
    const raw = localStorage.getItem(`quizforge:srs:${quizId}`);
    return raw ? (JSON.parse(raw) as SRSMap) : {};
  } catch {
    return {};
  }
}

function saveSRS(quizId: string, map: SRSMap) {
  try {
    localStorage.setItem(`quizforge:srs:${quizId}`, JSON.stringify(map));
  } catch {
    /* ignore quota errors */
  }
}

const fcText: Record<
  Language,
  {
    back: string;
    card: string;
    of: string;
    questionSide: string;
    answerSide: string;
    tapToFlip: string;
    flip: string;
    hard: string;
    hardSub: string;
    medium: string;
    easy: string;
    dayShort: string;
    shuffle: string;
    reset: string;
    dueOnly: string;
    allCards: string;
    mastered: string;
    doneTitle: string;
    doneSub: string;
    restart: string;
    explanation: string;
  }
> = {
  en: {
    back: 'Back',
    card: 'Card',
    of: 'of',
    questionSide: 'Question',
    answerSide: 'Answer',
    tapToFlip: 'Click card or press Space to flip',
    flip: 'Flip',
    hard: 'Hard',
    hardSub: 'Repeat now',
    medium: 'Medium',
    easy: 'Easy',
    dayShort: 'd',
    shuffle: 'Shuffle',
    reset: 'Reset SRS',
    dueOnly: 'Due Now',
    allCards: 'All Cards',
    mastered: 'mastered',
    doneTitle: 'Great Study Session!',
    doneSub: 'All due cards are scheduled based on your memory strength.',
    restart: 'Study All Cards',
    explanation: 'Explanation',
  },
  fr: {
    back: 'Retour',
    card: 'Carte',
    of: 'sur',
    questionSide: 'Question',
    answerSide: 'Réponse',
    tapToFlip: 'Cliquez ou appuyez sur Espace pour retourner',
    flip: 'Retourner',
    hard: 'Difficile',
    hardSub: 'Revoir vite',
    medium: 'Moyen',
    easy: 'Facile',
    dayShort: 'j',
    shuffle: 'Mélanger',
    reset: 'Réinitialiser',
    dueOnly: 'À réviser',
    allCards: 'Toutes',
    mastered: 'maîtrisées',
    doneTitle: 'Session terminée !',
    doneSub: 'Vos cartes ont été planifiées selon la répétition espacée.',
    restart: 'Réviser toutes les cartes',
    explanation: 'Explication',
  },
  ar: {
    back: 'رجوع',
    card: 'بطاقة',
    of: 'من',
    questionSide: 'السؤال',
    answerSide: 'الإجابة الصحيحة',
    tapToFlip: 'انقر على البطاقة أو اضغط Space لقلبها',
    flip: 'اقلب',
    hard: 'صعب',
    hardSub: 'أعدها الآن',
    medium: 'متوسط',
    easy: 'سهل',
    dayShort: 'يوم',
    shuffle: 'خلط',
    reset: 'تصفير الجدولة',
    dueOnly: 'المستحقة الآن',
    allCards: 'الكل',
    mastered: 'متقنة',
    doneTitle: 'أحسنت! انتهت جلسة المراجعة',
    doneSub: 'تم جدولة مواعيد المراجعة القادمة تلقائياً حسب مستوى حفظك لكل بطاقة.',
    restart: 'مراجعة كل البطاقات',
    explanation: 'الشرح',
  },
};

function getCorrectAnswersText(q: Question): string[] {
  const correct = q.options.filter((o) => o.correct).map((o) => o.text);
  if (correct.length > 0) return correct;
  return q.options[0]?.text ? [q.options[0].text] : [];
}

export function FlashcardsPlayer({ quiz, onExit }: Props) {
  const { lang, rtl, openPricingModal } = useApp();
  const { tier } = useAuth();
  const isPro = tier === 'pro';
  const tr = fcText[lang] ?? fcText.en;

  const [srs, setSrs] = useState<SRSMap>(() => loadSRS(quiz.id));
  const [filterMode, setFilterMode] = useState<'due' | 'all'>(isPro ? 'due' : 'all');

  const dueQuestions = useMemo(() => {
    const now = Date.now();
    return quiz.questions.filter((q) => {
      const rec = srs[q.id];
      return !rec || rec.nextReviewAt <= now;
    });
  }, [quiz.questions, srs]);

  const [deck, setDeck] = useState<Question[]>(() =>
    isPro && dueQuestions.length > 0 ? dueQuestions : quiz.questions,
  );
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [finished, setFinished] = useState(false);

  const current = deck[index];

  const masteredCount = useMemo(() => {
    const now = Date.now();
    return quiz.questions.filter((q) => srs[q.id] && srs[q.id].nextReviewAt > now).length;
  }, [quiz.questions, srs]);

  const switchFilter = (nextMode: 'due' | 'all') => {
    if (nextMode === 'due' && !isPro) {
      openPricingModal();
      return;
    }
    setFilterMode(nextMode);
    const list = nextMode === 'due' ? dueQuestions : quiz.questions;
    setDeck(list);
    setIndex(0);
    setFlipped(false);
    setFinished(list.length === 0);
  };

  const getNextInterval = (qid: string, rating: 'hard' | 'medium' | 'easy'): number => {
    const prev = srs[qid]?.intervalDays ?? 0;
    if (rating === 'hard') return 0;
    if (rating === 'medium') return prev <= 0 ? 1 : Math.max(2, Math.round(prev * 1.5));
    return prev <= 0 ? 4 : Math.max(4, Math.round(prev * 2.5));
  };

  const rateCard = useCallback(
    (rating: 'hard' | 'medium' | 'easy') => {
      if (!isPro) {
        openPricingModal();
        return;
      }
      if (!current) return;
      const intervalDays = getNextInterval(current.id, rating);
      const nextReviewAt = intervalDays === 0 ? Date.now() : Date.now() + intervalDays * DAY_MS;

      const updatedMap: SRSMap = {
        ...srs,
        [current.id]: { intervalDays, nextReviewAt, rating },
      };
      setSrs(updatedMap);
      saveSRS(quiz.id, updatedMap);

      setFlipped(false);

      if (rating === 'hard') {
        setDeck((prev) => [...prev, current]);
        setIndex((i) => i + 1);
      } else if (index + 1 < deck.length) {
        setIndex((i) => i + 1);
      } else {
        setFinished(true);
      }
    },
    [isPro, openPricingModal, current, srs, quiz.id, index, deck.length],
  );

  const goNext = useCallback(() => {
    setFlipped(false);
    if (index + 1 < deck.length) setIndex((i) => i + 1);
    else setFinished(true);
  }, [index, deck.length]);

  const goPrev = useCallback(() => {
    setFlipped(false);
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  const handleShuffle = () => {
    setDeck((prev) => [...prev].sort(() => Math.random() - 0.5));
    setIndex(0);
    setFlipped(false);
    setFinished(false);
  };

  const handleResetAll = () => {
    if (!isPro) {
      openPricingModal();
      return;
    }
    const empty: SRSMap = {};
    setSrs(empty);
    saveSRS(quiz.id, empty);
    setFilterMode('all');
    setDeck(quiz.questions);
    setIndex(0);
    setFlipped(false);
    setFinished(false);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === '1' && flipped && isPro) {
        rateCard('hard');
      } else if (e.key === '2' && flipped && isPro) {
        rateCard('medium');
      } else if (e.key === '3' && flipped && isPro) {
        rateCard('easy');
      } else if (e.key === 'ArrowRight') {
        rtl ? goPrev() : goNext();
      } else if (e.key === 'ArrowLeft') {
        rtl ? goNext() : goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finished, flipped, isPro, rateCard, goNext, goPrev, rtl]);

  const progressPct = deck.length ? Math.round(((index + 1) / deck.length) * 100) : 100;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 overflow-x-hidden">
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-white/80 dark:bg-slate-950/80 border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <button onClick={onExit} className="btn-ghost h-9 px-3 text-sm shrink-0">
            <ArrowLeft size={16} /> {tr.back}
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <Layers size={16} className="text-primary-600 shrink-0" />
            <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
              {quiz.title}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <LangToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {/* Top Bar: SRS Filter + Stats + Controls */}
        <div className="flex items-center justify-between gap-2 flex-wrap mb-4">
          <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 text-xs font-semibold">
            <button
              onClick={() => switchFilter('due')}
              className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition-all ${
                filterMode === 'due' && isPro
                  ? 'bg-white dark:bg-slate-800 text-primary-600 shadow-soft'
                  : 'text-slate-500'
              }`}
            >
              {isPro ? <CalendarClock size={13} /> : <Lock size={11} className="text-amber-500" />}
              {tr.dueOnly} ({dueQuestions.length})
            </button>
            <button
              onClick={() => switchFilter('all')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                filterMode === 'all' || !isPro
                  ? 'bg-white dark:bg-slate-800 text-primary-600 shadow-soft'
                  : 'text-slate-500'
              }`}
            >
              {tr.allCards} ({quiz.questions.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            {isPro && (
              <span className="chip-success text-xs" dir="ltr">
                {masteredCount}/{quiz.questions.length} {tr.mastered}
              </span>
            )}
            <button onClick={handleShuffle} className="btn-secondary h-8 px-2.5 text-xs">
              <Shuffle size={13} /> <span className="hidden sm:inline">{tr.shuffle}</span>
            </button>
            {isPro && (
              <button onClick={handleResetAll} className="btn-ghost h-8 px-2.5 text-xs">
                <RotateCcw size={13} /> <span className="hidden sm:inline">{tr.reset}</span>
              </button>
            )}
          </div>
        </div>

        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden mb-6">
          <div
            className="h-full bg-gradient-to-r from-primary-600 to-violet-600 transition-all duration-300"
            style={{ width: `${finished ? 100 : progressPct}%` }}
          />
        </div>

        {finished || !current ? (
          <div className="card p-8 sm:p-12 text-center animate-fade-up">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-success-500/15 text-success-600 grid place-items-center mb-4">
              <Sparkles size={30} />
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {tr.doneTitle}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{tr.doneSub}</p>
            {isPro && (
              <div
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 font-bold text-sm"
                dir="ltr"
              >
                <CheckCircle2 size={16} />
                {masteredCount} / {quiz.questions.length} {tr.mastered}
              </div>
            )}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button onClick={() => switchFilter('all')} className="btn-primary h-11 px-6 text-sm">
                <RotateCcw size={15} /> {tr.restart}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Interactive Flip Card */}
            <div
              onClick={() => setFlipped((f) => !f)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setFlipped((f) => !f);
              }}
              className={`card p-6 sm:p-10 min-h-[300px] sm:min-h-[340px] flex flex-col justify-between cursor-pointer select-none transition-all duration-300 border-2 ${
                flipped
                  ? 'border-primary-500 bg-primary-50/30 dark:bg-primary-950/30'
                  : 'border-slate-200 dark:border-slate-800 hover:border-primary-300 dark:hover:border-primary-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-bold uppercase px-2.5 py-1 rounded-full ${
                    flipped
                      ? 'bg-success-500/15 text-success-600'
                      : 'bg-primary-500/15 text-primary-600 dark:text-primary-400'
                  }`}
                >
                  {flipped ? tr.answerSide : tr.questionSide} ({index + 1}/{deck.length})
                </span>
                <span className="text-xs text-slate-400 inline-flex items-center gap-1">
                  <RotateCw size={12} /> {tr.flip}
                </span>
              </div>

              <div className="my-6 text-center space-y-4">
                {!flipped ? (
                  <p className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-white leading-relaxed">
                    {current.text}
                  </p>
                ) : (
                  <>
                    <div className="space-y-2">
                      {getCorrectAnswersText(current).map((ans, idx) => (
                        <div
                          key={idx}
                          className="text-lg sm:text-2xl font-extrabold text-success-600 dark:text-success-400 leading-relaxed"
                        >
                          {ans}
                        </div>
                      ))}
                    </div>
                    {current.explanation && (
                      <div className="mt-4 p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed text-start">
                        <span className="font-bold text-slate-800 dark:text-white me-1.5">
                          {tr.explanation}:
                        </span>
                        {current.explanation}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="text-center text-xs text-slate-400">{tr.tapToFlip}</div>
            </div>

            {/* Spaced Repetition Rating Buttons (MAX ONLY) */}
            <div className="mt-6 flex items-center justify-between gap-2 sm:gap-3">
              <button
                onClick={goPrev}
                disabled={index === 0}
                className="btn-secondary h-12 px-3 sm:px-4 text-sm disabled:opacity-40"
              >
                {rtl ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
              </button>

              <div className="grid grid-cols-3 gap-2 flex-1">
                <button
                  onClick={() => rateCard('hard')}
                  className="py-2 px-2 rounded-xl border-2 border-error-500/30 bg-error-500/10 text-error-600 hover:bg-error-500/20 transition-all flex flex-col items-center"
                >
                  <span className="text-xs sm:text-sm font-bold inline-flex items-center gap-1">
                    {!isPro && <Lock size={10} />} {tr.hard}
                  </span>
                  <span className="text-[10px] opacity-80">{isPro ? tr.hardSub : 'MAX'}</span>
                </button>

                <button
                  onClick={() => rateCard('medium')}
                  className="py-2 px-2 rounded-xl border-2 border-amber-500/30 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 transition-all flex flex-col items-center"
                >
                  <span className="text-xs sm:text-sm font-bold inline-flex items-center gap-1">
                    {!isPro && <Lock size={10} />} {tr.medium}
                  </span>
                  <span className="text-[10px] opacity-80" dir="ltr">
                    {isPro ? `+${getNextInterval(current.id, 'medium')} ${tr.dayShort}` : 'MAX'}
                  </span>
                </button>

                <button
                  onClick={() => rateCard('easy')}
                  className="py-2 px-2 rounded-xl border-2 border-success-500/30 bg-success-500/10 text-success-600 hover:bg-success-500/20 transition-all flex flex-col items-center"
                >
                  <span className="text-xs sm:text-sm font-bold inline-flex items-center gap-1">
                    {!isPro && <Lock size={10} />} {tr.easy}
                  </span>
                  <span className="text-[10px] opacity-80" dir="ltr">
                    {isPro ? `+${getNextInterval(current.id, 'easy')} ${tr.dayShort}` : 'MAX'}
                  </span>
                </button>
              </div>

              <button onClick={goNext} className="btn-secondary h-12 px-3 sm:px-4 text-sm">
                {rtl ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}