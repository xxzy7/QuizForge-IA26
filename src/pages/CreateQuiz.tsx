import { useState, useRef, useCallback, useEffect } from 'react';
import {
  ArrowLeft, ArrowRight, Clipboard, FileText, Upload, X, Loader2, Wand2,
  CheckCircle2, AlertCircle, FileCode2, Image as ImageIcon, FileType2,
  Lock, Crown, Brain, BookOpen, Files,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle, LangToggle } from '../components/Brand';
import { validateFile, extractDocument, countWords, ExtractionError } from '../lib/extract';
import { estimateQuestionCapacity } from '../lib/generate';
import { generateQuizWithCloudflare } from '../lib/cloudflare';
import { getSaasT } from '../lib/saasI18n';
import type { GenerationSettings, Quiz, ExtractedDocument, Language, StudySummary } from '../types';
import { defaultSettings } from '../types';

interface Props {
  onBack: () => void;
  onGenerated: (quiz: Quiz) => void;
}

type Stage = 'idle' | 'uploading' | 'extracting' | 'analyzing' | 'generating' | 'done' | 'error';

const extraText: Record<
  Language,
  {
    multiFileHintPro: string;
    multiFileHintFree: string;
    filesAdded: (n: number) => string;
    addMoreFiles: string;
    unlockMultiFile: string;
    maxFilesNotice: string;
    studyPackTitle: string;
    studyPackDesc: string;
  }
> = {
  en: {
    multiFileHintPro: 'Upload 1 or up to 5 files (PDF, DOCX, TXT) to merge into a comprehensive exam, or an image.',
    multiFileHintFree: 'Upload a file (PDF, DOCX, TXT, or Image). Upgrade to Max to merge up to 5 files.',
    filesAdded: (n) => `${n} file${n > 1 ? 's' : ''} ready`,
    addMoreFiles: 'Add more files (up to 5)',
    unlockMultiFile: 'Merge up to 5 files into one exam (Max)',
    maxFilesNotice: 'Maximum 5 files per combined exam.',
    studyPackTitle: 'Include Study Pack (Lesson Summary + Key Points + Terms)',
    studyPackDesc: 'Generates an organized revision summary alongside your quiz & flashcards.',
  },
  fr: {
    multiFileHintPro: 'Importez 1 à 5 fichiers (PDF, DOCX, TXT) pour un examen complet, ou une image.',
    multiFileHintFree: 'Importez un fichier (PDF, DOCX, TXT ou Image). Passez à Max pour fusionner jusqu’à 5 fichiers.',
    filesAdded: (n) => `${n} fichier${n > 1 ? 's' : ''} prêt${n > 1 ? 's' : ''}`,
    addMoreFiles: 'Ajouter d’autres fichiers (max 5)',
    unlockMultiFile: 'Fusionner jusqu’à 5 fichiers en un examen (Max)',
    maxFilesNotice: 'Maximum 5 fichiers par examen combiné.',
    studyPackTitle: 'Inclure le Study Pack (Résumé + Points clés + Glossaire)',
    studyPackDesc: 'Génère une fiche de révision structurée en plus de votre quiz et cartes mémoire.',
  },
  ar: {
    multiFileHintPro: 'ارفع ملفاً واحداً أو حتى 5 ملفات (PDF، DOCX، TXT) لدمجها في اختبار فصلي شامل، أو ارفع صورة.',
    multiFileHintFree: 'ارفع ملفاً (PDF أو Word أو نص أو صورة). قم بالترقية إلى Max لدمج حتى 5 ملفات معاً.',
    filesAdded: (n) => `${n} ملفات جاهزة`,
    addMoreFiles: 'إضافة ملفات أخرى (حتى 5 ملفات)',
    unlockMultiFile: 'دمج حتى 5 ملفات في اختبار شامل (Max)',
    maxFilesNotice: 'الحد الأقصى هو 5 ملفات في الاختبار الشامل الواحد.',
    studyPackTitle: 'تضمين حزمة المراجعة (Study Pack: ملخص الدرس + النقاط الأساسية + المصطلحات)',
    studyPackDesc: 'يولّد لك ملخصاً منظماً للمراجعة إلى جانب الاختبار والبطاقات التعليمية دفعة واحدة.',
  },
};

export function CreateQuiz({ onBack, onGenerated }: Props) {
  const { t, lang, persistQuiz, openAuthModal, openPricingModal } = useApp();
  const { tier, limits, canGenerate, remainingGenerations, profile, recordGenerationUsage } = useAuth();
  const ct = getSaasT(lang).create;
  const ex = extraText[lang] ?? extraText.en;
  const isPro = tier === 'pro';

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [tab, setTab] = useState<'text' | 'upload'>('text');
  const [text, setText] = useState('');
  const [docs, setDocs] = useState<ExtractedDocument[]>([]);
  const [includeSummary, setIncludeSummary] = useState(isPro);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>('idle');
  const [settings, setSettings] = useState<GenerationSettings>(defaultSettings);
  const [warning, setWarning] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    setIncludeSummary(isPro);
  }, [isPro]);

  useEffect(() => {
    if (!profile?.defaultPrefs) return;
    setSettings((prev) => ({
      ...prev,
      ...(profile.defaultPrefs?.language ? { language: profile.defaultPrefs.language } : {}),
      ...(profile.defaultPrefs?.difficulty ? { difficulty: profile.defaultPrefs.difficulty } : {}),
      ...(profile.defaultPrefs?.type ? { type: profile.defaultPrefs.type } : {}),
      ...(profile.defaultPrefs?.explanations ? { explanations: profile.defaultPrefs.explanations } : {}),
    }));
  }, [profile?.defaultPrefs]);

  const imageDoc = docs.find((d) => Boolean(d.imageBase64));
  const hasImagePayload = tab === 'upload' && Boolean(imageDoc?.imageBase64);
  const combinedFileText = docs
    .filter((d) => d.text.trim().length > 0)
    .map((d) => (docs.length > 1 ? `--- ${d.name} ---\n${d.text}` : d.text))
    .join('\n\n');

  const content = tab === 'text' ? text : combinedFileText;
  const wordCount = countWords(content);

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      setError(null);

      const incoming = Array.from(files);
      const maxAllowed = isPro ? 5 : 1;

      if (!isPro && (docs.length >= 1 || incoming.length > 1)) {
        openPricingModal();
        if (docs.length >= 1) return;
      }

      const remainingSlots = Math.max(0, maxAllowed - docs.length);
      if (remainingSlots === 0) {
        if (isPro) setError(ex.maxFilesNotice);
        else openPricingModal();
        return;
      }

      const toProcess = incoming.slice(0, remainingSlots);
      setStage('extracting');

      const extractedList: ExtractedDocument[] = [];
      try {
        for (const file of toProcess) {
          const v = validateFile(file);
          if (!v.ok) {
            throw new ExtractionError(v.error ?? t.common.error);
          }
          const extracted = await extractDocument(file);
          extractedList.push(extracted);
        }
        setDocs((prev) => [...prev, ...extractedList]);
        setStage('done');
      } catch (e) {
        const msg = e instanceof ExtractionError ? e.message : (e as Error).message || t.common.error;
        setError(msg);
        setStage('error');
      }
    },
    [docs.length, ex.maxFilesNotice, isPro, openPricingModal, t.common.error],
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles],
  );

  const removeDocAt = (idx: number) => {
    setDocs((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (next.length === 0) setStage('idle');
      return next;
    });
  };

  const pasteFromClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) setText(clip);
    } catch {
      /* permission denied */
    }
  };

  const canProceed = tab === 'text' ? text.trim().length >= 20 : docs.length > 0;
  const capacity = content ? estimateQuestionCapacity(content) : hasImagePayload ? 15 : 0;

  const updateSettings = (patch: Partial<GenerationSettings>) => {
    setSettings((s) => ({ ...s, ...patch }));
    if (patch.count && capacity && patch.count > capacity) {
      setWarning(`${t.create.tooManyQuestions} ${t.create.suggestedCount} ${capacity}.`);
    } else {
      setWarning(null);
    }
  };

  const handleGenerate = async () => {
    if (!canGenerate) {
      setError(tier === 'guest' ? ct.guestLimitError : ct.freeLimitError);
      return;
    }

    if (!hasImagePayload && wordCount < 5 && content.trim().length < 20) {
      setError(t.create.contentTooShort);
      return;
    }

    const safeCount = Math.min(settings.count, limits.maxQuestionsPerRequest);
    const shouldIncludeStudyPack = isPro && includeSummary;
    setStage('generating');
    setError(null);

    try {
      const result = await generateQuizWithCloudflare(
        content,
        { ...settings, count: safeCount },
        {
          ...(hasImagePayload && imageDoc?.imageBase64
            ? {
                image: {
                  base64: imageDoc.imageBase64,
                  mimeType: imageDoc.mimeType || 'image/jpeg',
                },
              }
            : {}),
          aiProfile: limits.canUseAIProfile ? profile?.aiProfile : undefined,
          tier,
          includeSummary: shouldIncludeStudyPack,
        },
      );

      if (result.questions.length === 0) {
        setError(t.create.contentTooShort);
        setStage('error');
        return;
      }

      await recordGenerationUsage();

      const primaryTitle =
        docs.length === 1
          ? docs[0].name.replace(/\.[^.]+$/, '')
          : docs.length > 1
            ? `${docs[0].name.replace(/\.[^.]+$/, '')} (+${docs.length - 1})`
            : 'Generated Quiz';

      const generatedPack: StudySummary | undefined =
        result.studySummary ?? (result as { studyPack?: StudySummary }).studyPack;

      const quiz: Quiz & { studyPack?: StudySummary } = {
        id: Math.random().toString(36).slice(2, 12),
        title: primaryTitle,
        questions: result.questions,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        sourceName: docs.map((d) => d.name).join(', ') || undefined,
        sourceType: tab === 'text' ? 'text' : 'file',
        sourceContent: content.trim() ? content.slice(0, 24000) : undefined,
        sourceImage:
          hasImagePayload && imageDoc?.imageBase64
            ? {
                base64: imageDoc.imageBase64,
                mimeType: imageDoc.mimeType || 'image/jpeg',
              }
            : undefined,
        language: result.language,
        ...(shouldIncludeStudyPack && generatedPack
          ? {
              studySummary: generatedPack,
              studyPack: generatedPack,
            }
          : {}),
      };

      persistQuiz(quiz);
      setStage('done');
      onGenerated(quiz);
    } catch (e) {
      setError((e as Error).message || t.common.error);
      setStage('error');
    }
  };

  const hasActiveAIProfile = Boolean(
    limits.canUseAIProfile &&
      (profile?.aiProfile?.educationLevel || profile?.aiProfile?.fieldOfStudy),
  );

  const studyPackChecked = isPro && includeSummary;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 overflow-x-hidden">
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-white/80 dark:bg-slate-950/80 border-b border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button onClick={onBack} className="btn-ghost h-9 px-3 text-sm">
            <ArrowLeft size={16} /> {t.dashboard.backToDashboard}
          </button>
          <div className="flex items-center gap-2">
            <span className="chip-slate text-xs hidden sm:inline-flex">
              {remainingGenerations === Infinity ? ct.unlimited : ct.left(remainingGenerations)}
            </span>
            <LangToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <Stepper step={step} />

        {step === 1 && (
          <div className="mt-8 animate-fade-up">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">{t.create.title}</h1>
            <p className="mt-1 text-slate-600 dark:text-slate-400">{t.create.step1Desc}</p>

            {/* Tabs */}
            <div className="mt-6 inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                onClick={() => setTab('text')}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                  tab === 'text'
                    ? 'bg-white dark:bg-slate-900 text-primary-600 dark:text-primary-400 shadow-soft'
                    : 'text-slate-500'
                }`}
              >
                <FileText size={15} className="inline -mt-0.5 me-1.5" /> {t.create.textTab}
              </button>
              <button
                onClick={() => setTab('upload')}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                  tab === 'upload'
                    ? 'bg-white dark:bg-slate-900 text-primary-600 dark:text-primary-400 shadow-soft'
                    : 'text-slate-500'
                }`}
              >
                <Files size={15} className="inline -mt-0.5 me-1.5" /> {t.create.uploadTab}
              </button>
            </div>

            <div className="mt-5">
              {tab === 'text' ? (
                <div className="card p-4">
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={t.create.pasteHere}
                    className="input min-h-[260px] resize-y !text-sm leading-relaxed font-mono"
                  />
                  <div className="flex items-center justify-between mt-3">
                    <div className="flex gap-2">
                      <button onClick={pasteFromClipboard} className="btn-secondary h-9 px-3 text-xs">
                        <Clipboard size={14} /> {t.create.pasteFromClipboard}
                      </button>
                      <button onClick={() => setText('')} className="btn-ghost h-9 px-3 text-xs">
                        <X size={14} /> {t.create.clearText}
                      </button>
                    </div>
                    <div className="text-xs text-slate-400">
                      {wordCount} {t.create.wordCount} · {text.length} {t.create.charCount}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="card p-4">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={onDrop}
                    onClick={() => {
                      if (!isPro && docs.length >= 1) {
                        openPricingModal();
                        return;
                      }
                      fileInputRef.current?.click();
                    }}
                    className={`rounded-xl border-2 border-dashed p-8 sm:p-10 text-center cursor-pointer transition-all ${
                      dragOver
                        ? 'border-primary-500 bg-primary-50/50 dark:bg-primary-900/20'
                        : 'border-slate-300 dark:border-slate-700 hover:border-primary-400'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple={isPro}
                      accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
                      className="hidden"
                      onChange={(e) => {
                        handleFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    {stage === 'extracting' ? (
                      <ProcessingStage />
                    ) : (
                      <>
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 grid place-items-center mb-4">
                          <Upload size={26} />
                        </div>
                        <p className="font-semibold text-slate-900 dark:text-white">{t.create.dropHere}</p>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto">
                          {isPro ? ex.multiFileHintPro : ex.multiFileHintFree}
                        </p>
                        <button className="btn-primary mt-4 h-9 px-4 text-sm pointer-events-none">
                          {docs.length > 0
                            ? isPro
                              ? ex.addMoreFiles
                              : (
                                  <>
                                    <Lock size={13} /> {ex.unlockMultiFile}
                                  </>
                                )
                            : t.create.browse}
                        </button>
                        <div className="mt-4 flex items-center justify-center gap-3 text-xs text-slate-400">
                          <span>{t.create.supportedFormats}</span>
                          <span>·</span>
                          <span>{t.create.maxFileSize}</span>
                        </div>
                      </>
                    )}
                  </div>

                  {docs.length > 0 && (
                    <div className="mt-4 space-y-2.5 animate-fade-up">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span>{ex.filesAdded(docs.length)}</span>
                        {wordCount > 0 && (
                          <span>
                            {wordCount} {t.create.wordCount}
                          </span>
                        )}
                      </div>

                      {docs.map((d, idx) => (
                        <div
                          key={`${d.name}-${idx}`}
                          className="flex items-center justify-between gap-2 p-3 rounded-xl bg-success-500/10 border border-success-500/20"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <FileIcon name={d.name} />
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{d.name}</div>
                              <div className="text-xs text-slate-500">
                                {(d.size / 1024).toFixed(0)} KB · {d.imageBase64 ? 'AI VISION' : d.method.toUpperCase()}
                                {d.pageCount ? ` · ${d.pageCount}p` : ''}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="chip-success">
                              <CheckCircle2 size={12} />{' '}
                              {d.imageBase64 ? ct.visionReady : `${d.text.length} ${t.create.chars}`}
                            </span>
                            <button
                              onClick={() => removeDocAt(idx)}
                              className="btn-ghost h-8 w-8 !p-0"
                            >
                              <X size={15} />
                            </button>
                          </div>
                        </div>
                      ))}

                      {imageDoc?.imageBase64 && (
                        <div className="mt-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-900/50 flex justify-center">
                          <img
                            src={`data:${imageDoc.mimeType || 'image/jpeg'};base64,${imageDoc.imageBase64}`}
                            alt={imageDoc.name}
                            className="max-h-60 rounded-lg object-contain"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {error && (
                    <div className="mt-4 p-3 rounded-xl bg-error-500/10 border border-error-500/20 text-sm text-error-600 dark:text-error-400 flex items-start gap-2 animate-fade-in">
                      <AlertCircle size={16} className="mt-0.5 shrink-0" /> <span>{error}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button onClick={() => setStep(2)} disabled={!canProceed} className="btn-primary h-11 px-6">
                {t.create.next} <ArrowRight size={18} />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-8 animate-fade-up">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">{t.create.settings}</h1>
            <p className="mt-1 text-slate-600 dark:text-slate-400">{t.create.settingsHint}</p>

            <div className="mt-6 card p-6">
              <SettingsPanel settings={settings} onChange={updateSettings} capacity={capacity} warning={warning} />
            </div>

            <div className="mt-6 flex justify-between">
              <button onClick={() => setStep(1)} className="btn-secondary h-11 px-5">
                <ArrowLeft size={18} /> {t.create.back}
              </button>
              <button onClick={() => setStep(3)} className="btn-primary h-11 px-6">
                {t.create.next} <ArrowRight size={18} />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-8 animate-fade-up">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">{t.create.step3}</h1>
            <p className="mt-1 text-slate-600 dark:text-slate-400">{t.create.step3Desc}</p>

            <div className="mt-6 card p-6 sm:p-8 text-center">
              {stage === 'generating' ? (
                <div className="animate-fade-in">
                  <Loader2 size={40} className="mx-auto text-primary-600 animate-spin" />
                  <p className="mt-4 font-semibold text-slate-900 dark:text-white">{t.create.generating}</p>
                  <p className="text-sm text-slate-500 mt-1">
                    {Math.min(settings.count, limits.maxQuestionsPerRequest)} {t.create.count.toLowerCase()} · {settings.difficulty}
                  </p>
                </div>
              ) : (
                <>
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-primary-600 to-violet-600 text-white grid place-items-center shadow-glow mb-4">
                    <Wand2 size={28} />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.create.generate}</h2>
                  <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                    {hasImagePayload ? `${imageDoc?.name} (AI Vision)` : `${wordCount} ${t.create.wordCount}`} ·{' '}
                    {Math.min(settings.count, limits.maxQuestionsPerRequest)} {t.create.count.toLowerCase()}
                  </p>

                  {hasActiveAIProfile && (
                    <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400 text-xs font-semibold">
                      <Brain size={13} />
                      {ct.personalizedFor} {profile?.aiProfile?.educationLevel || profile?.aiProfile?.fieldOfStudy}
                    </div>
                  )}

                  {/* Study Pack Toggle (MAX badge shown only to non-Max users) */}
                  <div className="mt-6 max-w-xl mx-auto">
                    <label
                      onClick={(e) => {
                        if (!isPro) {
                          e.preventDefault();
                          openPricingModal();
                        }
                      }}
                      className={`group relative flex items-start gap-3.5 p-4 rounded-2xl border transition-all cursor-pointer text-start ${
                        studyPackChecked
                          ? 'border-primary-500 bg-primary-50/75 shadow-sm dark:border-violet-500/60 dark:bg-primary-950/30'
                          : 'border-primary-200/80 bg-gradient-to-r from-primary-50/60 via-white to-violet-50/60 hover:border-primary-400/70 dark:border-violet-500/25 dark:from-primary-950/25 dark:via-slate-900 dark:to-violet-950/25'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={studyPackChecked}
                        onChange={(e) => {
                          if (!isPro) {
                            openPricingModal();
                            return;
                          }
                          setIncludeSummary(e.target.checked);
                        }}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500 dark:border-slate-700"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                          <BookOpen size={15} className="text-primary-600 dark:text-violet-400 shrink-0" />
                          <span>{ex.studyPackTitle}</span>
                          {!isPro && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-primary-600 to-violet-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                              <Lock size={10} className="text-amber-300" />
                              MAX
                            </span>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {ex.studyPackDesc}
                        </p>
                      </div>
                    </label>
                  </div>

                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    {canGenerate ? (
                      <button onClick={handleGenerate} className="btn-primary h-12 px-8 text-base">
                        <Wand2 size={18} /> {t.create.generate}
                      </button>
                    ) : tier === 'guest' ? (
                      <button onClick={openAuthModal} className="btn-primary h-12 px-8 text-base">
                        {ct.signInFreeCta}
                      </button>
                    ) : (
                      <button onClick={openPricingModal} className="btn-primary h-12 px-8 text-base">
                        <Crown size={18} className="text-amber-300" /> {ct.upgradeProCta}
                      </button>
                    )}
                  </div>

                  {error && (
                    <div className="mt-4 p-3 rounded-xl bg-error-500/10 border border-error-500/20 text-sm text-error-600 flex items-center justify-center gap-2">
                      <AlertCircle size={16} /> {error}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="mt-6 flex justify-between">
              <button
                onClick={() => setStep(2)}
                className="btn-secondary h-11 px-5"
                disabled={stage === 'generating'}
              >
                <ArrowLeft size={18} /> {t.create.back}
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function Stepper({ step }: { step: 1 | 2 | 3 }) {
  const { t } = useApp();
  const labels = [t.create.step1, t.create.step2, t.create.step3];
  return (
    <div className="flex items-center gap-2 sm:gap-4">
      {labels.map((label, i) => {
        const n = i + 1;
        const active = step === n;
        const done = step > n;
        return (
          <div key={i} className="flex items-center gap-2 sm:gap-4 flex-1">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-full grid place-items-center text-sm font-bold transition-all ${
                  done
                    ? 'bg-success-500 text-white'
                    : active
                      ? 'bg-primary-600 text-white shadow-glow'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                }`}
              >
                {done ? <CheckCircle2 size={16} /> : n}
              </div>
              <span
                className={`text-sm font-semibold hidden sm:block ${
                  active || done ? 'text-slate-900 dark:text-white' : 'text-slate-400'
                }`}
              >
                {label}
              </span>
            </div>
            {i < 2 && <div className={`flex-1 h-0.5 rounded ${done ? 'bg-success-500' : 'bg-slate-200 dark:bg-slate-800'}`} />}
          </div>
        );
      })}
    </div>
  );
}

function ProcessingStage() {
  const { t } = useApp();
  return (
    <div className="py-2">
      <Loader2 size={36} className="mx-auto text-primary-600 animate-spin" />
      <p className="mt-3 font-semibold text-slate-900 dark:text-white">{t.create.extracting}</p>
      <p className="text-sm text-slate-500 mt-1">{t.create.extractingHint}</p>
    </div>
  );
}

function FileIcon({ name }: { name: string }) {
  const ext = name.split('.').pop()?.toLowerCase();
  if (ext === 'pdf') return <div className="w-10 h-10 rounded-lg bg-error-500/10 text-error-600 grid place-items-center"><FileType2 size={20} /></div>;
  if (ext === 'docx') return <div className="w-10 h-10 rounded-lg bg-primary-500/10 text-primary-600 grid place-items-center"><FileText size={20} /></div>;
  if (ext === 'txt') return <div className="w-10 h-10 rounded-lg bg-slate-500/10 text-slate-600 grid place-items-center"><FileCode2 size={20} /></div>;
  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext || '')) return <div className="w-10 h-10 rounded-lg bg-violet-500/10 text-violet-600 grid place-items-center"><ImageIcon size={20} /></div>;
  return <div className="w-10 h-10 rounded-lg bg-slate-500/10 text-slate-600 grid place-items-center"><FileText size={20} /></div>;
}

function SettingsPanel({
  settings,
  onChange,
  capacity,
  warning,
}: {
  settings: GenerationSettings;
  onChange: (p: Partial<GenerationSettings>) => void;
  capacity: number;
  warning: string | null;
}) {
  const { t, lang, openAuthModal, openPricingModal } = useApp();
  const { tier, limits } = useAuth();
  const ct = getSaasT(lang).create;
  const s = t.settings;

  return (
    <div className="grid sm:grid-cols-2 gap-5">
      <Field label={`${t.create.count} (${ct.maxLabel(limits.maxQuestionsPerRequest)})`}>
        <div className="flex flex-wrap gap-1.5">
          {[5, 10, 15, 20, 50, 100].map((n) => {
            const locked = n > limits.maxQuestionsPerRequest;
            return (
              <Chip
                key={n}
                active={!locked && settings.count === n}
                onClick={() => {
                  if (locked) {
                    if (tier === 'guest' && n <= 20) openAuthModal();
                    else openPricingModal();
                    return;
                  }
                  onChange({ count: n });
                }}
              >
                <span className="inline-flex items-center gap-1">
                  {n}
                  {locked && <Lock size={11} className="opacity-70" />}
                </span>
              </Chip>
            );
          })}
          <input
            type="number"
            min={1}
            max={limits.maxQuestionsPerRequest}
            value={Math.min(settings.count, limits.maxQuestionsPerRequest)}
            onChange={(e) =>
              onChange({
                count: Math.max(1, Math.min(limits.maxQuestionsPerRequest, +e.target.value)),
              })
            }
            className="input !w-20 h-9 text-sm text-center"
          />
        </div>
        {capacity > 0 && <p className="text-xs text-slate-400 mt-2">~{capacity} unique questions supported.</p>}
      </Field>

      <Field label={t.create.difficulty}>
        <div className="flex flex-wrap gap-1.5">
          {(['easy', 'medium', 'hard', 'mixed'] as const).map((d) => (
            <Chip key={d} active={settings.difficulty === d} onClick={() => onChange({ difficulty: d })}>
              {s[d]}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label={t.create.type}>
        <div className="flex flex-wrap gap-1.5">
          {(['mcq', 'truefalse', 'multiselect', 'fillblank', 'mixed'] as const).map((tp) => (
            <Chip key={tp} active={settings.type === tp} onClick={() => onChange({ type: tp })}>
              {s[tp]}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label={t.create.optionsCount}>
        <div className="flex gap-1.5">
          {[3, 4, 5].map((n) => (
            <Chip key={n} active={settings.optionsCount === n} onClick={() => onChange({ optionsCount: n as 3 | 4 | 5 })}>
              {n}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label={t.create.language}>
        <div className="flex flex-wrap gap-1.5">
          {(['auto', 'en', 'fr', 'ar'] as const).map((l) => (
            <Chip key={l} active={settings.language === l} onClick={() => onChange({ language: l })}>
              {l === 'auto' ? s.auto : l === 'en' ? s.english : l === 'fr' ? s.french : s.arabic}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label={t.create.audience}>
        <select value={settings.audience} onChange={(e) => onChange({ audience: e.target.value })} className="input h-10 text-sm">
          <option value="middleschool">{s.middleSchool}</option>
          <option value="highschool">{s.highSchool}</option>
          <option value="university">{s.university}</option>
          <option value="professional">{s.professional}</option>
          <option value="custom">{s.custom}</option>
        </select>
      </Field>

      <Field label={t.create.style}>
        <select value={settings.style} onChange={(e) => onChange({ style: e.target.value })} className="input h-10 text-sm">
          <option value="definition">{s.definition}</option>
          <option value="conceptual">{s.conceptual}</option>
          <option value="analytical">{s.analytical}</option>
          <option value="application">{s.application}</option>
          <option value="exam">{s.exam}</option>
          <option value="mixed">{s.mixed}</option>
        </select>
      </Field>

      <Field label={t.create.explanations}>
        <div className="flex gap-1.5">
          {(['none', 'brief', 'detailed'] as const).map((e) => (
            <Chip key={e} active={settings.explanations === e} onClick={() => onChange({ explanations: e })}>
              {s[e]}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label={t.create.answerDisplay}>
        <div className="flex gap-1.5">
          <Chip active={settings.showAnswers === 'immediate'} onClick={() => onChange({ showAnswers: 'immediate' })}>
            {s.immediate}
          </Chip>
          <Chip active={settings.showAnswers === 'end'} onClick={() => onChange({ showAnswers: 'end' })}>
            {s.end}
          </Chip>
        </div>
      </Field>

      <Field label={t.create.coverage}>
        <div className="flex gap-1.5">
          {(['concepts', 'distribute', 'sections'] as const).map((c) => (
            <Chip key={c} active={settings.coverage === c} onClick={() => onChange({ coverage: c })}>
              {s[c]}
            </Chip>
          ))}
        </div>
      </Field>

      {warning && (
        <div className="sm:col-span-2 p-3 rounded-xl bg-warning-500/10 border border-warning-500/20 text-sm text-warning-600 flex items-start gap-2">
          <AlertCircle size={16} className="mt-0.5 shrink-0" /> <span>{warning}</span>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
        active
          ? 'bg-primary-600 text-white shadow-soft'
          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
      }`}
    >
      {children}
    </button>
  );
}