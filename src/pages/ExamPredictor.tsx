import { useState, useRef } from 'react';
import {
  ArrowLeft, Upload, Plus, Trash2, Sparkles, Brain, Wand2, Loader2,
  AlertCircle, Lock, Crown, FileText, Flame, Target, CheckCircle2,
  Image as ImageIcon, ChevronDown, ChevronUp, FileCheck2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle, LangToggle } from '../components/Brand';
import { extractDocument } from '../lib/extract';
import { generateQuizWithCloudflare } from '../lib/cloudflare';
import { predictExam, type ExamPredictionResult } from '../lib/mlApi';
import { defaultSettings, type Quiz, type Language } from '../types';

interface Props {
  onBack: () => void;
  onGenerated: (quiz: Quiz) => void;
}

interface ChapterDraft {
  id: string;
  title: string;
  content: string;
  sourceType: 'file' | 'image' | 'manual';
  expanded?: boolean;
}

const ACCEPTED_FILES = '.pdf,.docx,.txt,.png,.jpg,.jpeg,.webp';

const textMap: Record<
  Language,
  {
    title: string;
    subtitle: string;
    chaptersTitle: string;
    dropChapters: string;
    dropHint: string;
    addManualChapter: string;
    chapterTitlePh: string;
    chapterContentPh: string;
    tdTitle: string;
    tdDrop: string;
    solTitle: string;
    solDrop: string;
    pastTitle: string;
    pastDrop: string;
    showText: string;
    hideText: string;
    extractingFile: string;
    ocrProgress: string;
    analyzeBtn: string;
    analyzing: string;
    resultsTitle: string;
    styleTitle: string;
    practical: string;
    theory: string;
    focusTerms: string;
    matchedEx: string;
    genExamBtn: string;
    generatingExam: string;
    qCount: string;
    proTitle: string;
    proDesc: string;
    proPerks: Array<{ title: string; desc: string }>;
    upgradeBtn: string;
    errNeedChapter: string;
    errEmptyExtract: string;
    errOffline: string;
    filesUploaded: string;
    clear: string;
    styles: Record<string, string>;
    depths: Record<string, string>;
  }
> = {
  en: {
    title: 'AI Exam Predictor (ML + LLM)',
    subtitle: 'Drop your course files or photos (PDF, Word, Images) along with TD exercises & solutions to predict exam topics.',
    chaptersTitle: '1. Course Chapters (Cours)',
    dropChapters: 'Drop or click to upload chapters (PDF, DOCX, TXT, Images)',
    dropHint: 'Select multiple files at once — each file becomes a chapter automatically',
    addManualChapter: 'Write / Paste manually',
    chapterTitlePh: 'Chapter title (e.g., Chapter 1: Thermodynamics)',
    chapterContentPh: 'Extracted text appears here (you can edit or paste)...',
    tdTitle: '2. Teacher Exercises / TD',
    tdDrop: 'Upload TD files or photos (PDF, DOCX, Images)',
    solTitle: '3. Solutions / Corrigé (Optional)',
    solDrop: 'Upload solution files or photos',
    pastTitle: '4. Past Exams (Optional — High Weight)',
    pastDrop: 'Upload past exam files or photos',
    showText: 'View / Edit text',
    hideText: 'Hide text',
    extractingFile: 'Extracting text from file...',
    ocrProgress: 'Reading image text (OCR)...',
    analyzeBtn: 'Analyze & Predict Exam (ML)',
    analyzing: 'Analyzing chapters & teacher style...',
    resultsTitle: 'Predicted Exam Heatmap',
    styleTitle: 'Teacher Style Profile',
    practical: 'Practical / Calculation',
    theory: 'Conceptual / Theory',
    focusTerms: 'Recurring Focus Concepts',
    matchedEx: 'matched exercises',
    genExamBtn: 'Generate Predicted Exam (AI)',
    generatingExam: 'Generating predicted exam...',
    qCount: 'Questions',
    proTitle: 'Unlock AI Exam Predictor',
    proDesc: 'Upgrade to Max to upload course materials, predict high-probability chapters, and generate exams in your teacher’s style.',
    proPerks: [
      { title: 'Topic Probability', desc: 'Ranks chapters by likelihood of appearing in your exam.' },
      { title: 'TD & Solutions Match', desc: 'Cross-analyzes course notes with TD sheets & past papers.' },
      { title: 'Professor’s Style', desc: 'Generates realistic mock exams matching your teacher’s pattern.' },
    ],
    upgradeBtn: 'Upgrade to Max',
    errNeedChapter: 'Please upload at least one chapter file/image (or paste text).',
    errEmptyExtract: 'Could not read enough text from:',
    errOffline: 'ML Engine is offline. Make sure uvicorn is running on port 8000.',
    filesUploaded: 'files loaded',
    clear: 'Clear',
    styles: {
      applied_calculation: 'Applied & Calculation-Heavy',
      analytical_proof: 'Analytical & Proofs',
      conceptual_theory: 'Conceptual & Theoretical',
    },
    depths: {
      detailed_step_by_step: 'Detailed Step-by-Step',
      concise_direct: 'Concise & Direct',
      not_provided: 'Not Provided',
    },
  },
  fr: {
    title: 'Prédicteur d’Examen IA (ML + LLM)',
    subtitle: 'Déposez vos cours, TD et corrigés (PDF, Word, Images) pour prédire les sujets probables et générer l’examen.',
    chaptersTitle: '1. Chapitres du Cours',
    dropChapters: 'Glissez ou cliquez pour importer vos chapitres (PDF, DOCX, TXT, Images)',
    dropHint: 'Vous pouvez sélectionner plusieurs fichiers à la fois — chaque fichier devient un chapitre',
    addManualChapter: 'Écrire / Coller manuellement',
    chapterTitlePh: 'Titre (ex: Chapitre 1 : Thermodynamique)',
    chapterContentPh: 'Le texte extrait s’affiche ici (modifiable)...',
    tdTitle: '2. Exercices du Professeur (TD)',
    tdDrop: 'Importer fichiers ou photos de TD (PDF, DOCX, Images)',
    solTitle: '3. Corrigés (Optionnel)',
    solDrop: 'Importer corrigés ou photos',
    pastTitle: '4. Anciens Examens (Optionnel)',
    pastDrop: 'Importer sujets ou photos',
    showText: 'Voir / Modifier le texte',
    hideText: 'Masquer le texte',
    extractingFile: 'Extraction du texte en cours...',
    ocrProgress: 'Lecture de l’image (OCR)...',
    analyzeBtn: 'Analyser & Prédire l’Examen (ML)',
    analyzing: 'Analyse ML des chapitres et du style...',
    resultsTitle: 'Probabilités par Chapitre',
    styleTitle: 'Empreinte du Professeur',
    practical: 'Pratique / Calcul',
    theory: 'Théorie / Concepts',
    focusTerms: 'Concepts récurrents',
    matchedEx: 'exercices liés',
    genExamBtn: 'Générer l’Examen Prédit (IA)',
    generatingExam: 'Génération de l’examen prédit...',
    qCount: 'Questions',
    proTitle: 'Débloquez le Prédicteur d’Examen IA',
    proDesc: 'Passez à Max pour importer vos fichiers et générer un examen dans le style exact de votre professeur.',
    proPerks: [
      { title: 'Probabilité des Sujets', desc: 'Classe les chapitres selon leur chance de tomber à l’examen.' },
      { title: 'Corrélation TD & Cours', desc: 'Croise vos cours avec les fiches de TD et anciens sujets.' },
      { title: 'Style du Professeur', desc: 'Génère un examen blanc fidèle aux habitudes de votre prof.' },
    ],
    upgradeBtn: 'Passer à Max',
    errNeedChapter: 'Veuillez importer au moins un chapitre (fichier ou image).',
    errEmptyExtract: 'Impossible d’extraire suffisamment de texte depuis :',
    errOffline: 'Moteur ML hors ligne. Vérifiez que uvicorn tourne sur le port 8000.',
    filesUploaded: 'fichiers chargés',
    clear: 'Effacer',
    styles: {
      applied_calculation: 'Calculs & Applications',
      analytical_proof: 'Analyse & Démonstrations',
      conceptual_theory: 'Théorique & Conceptuel',
    },
    depths: {
      detailed_step_by_step: 'Détaillé étape par étape',
      concise_direct: 'Concis et direct',
      not_provided: 'Non fourni',
    },
  },
  ar: {
    title: 'المتنبئ بالامتحان الذكي (ML + AI)',
    subtitle: 'ارفع ملفات أو صور دروسك (PDF، Word، صور) مع تمارين الأستاذ والحلول ليستخرج النص تلقائياً ويتوقّع الامتحان.',
    chaptersTitle: '1. فصول الدرس (Cours)',
    dropChapters: 'اسحب الملفات أو اضغط لرفع الفصول (PDF، DOCX، TXT، صور)',
    dropHint: 'يمكنك اختيار عدة ملفات أو صور دفعة واحدة — كل ملف يُضاف تلقائياً كفصل مستقل',
    addManualChapter: 'أو أضف نصاً يدوياً',
    chapterTitlePh: 'عنوان الفصل (مثلاً: الفصل 1 - الديناميكا الحرارية)',
    chapterContentPh: 'سيظهر النص المستخرج هنا تلقائياً (يمكنك تعديله)...',
    tdTitle: '2. تمارين الأستاذ (TD / Exercices)',
    tdDrop: 'ارفع ملفات أو صور التمارين (PDF، Word، صور)',
    solTitle: '3. الحلول النموذجية (اختياري)',
    solDrop: 'ارفع ملفات أو صور الحلول',
    pastTitle: '4. امتحانات سابقة (اختياري — وزن أعلى)',
    pastDrop: 'ارفع ملفات أو صور الامتحانات السابقة',
    showText: 'عرض / تعديل النص المستخرج',
    hideText: 'إخفاء النص',
    extractingFile: 'جارٍ استخراج النص من الملف...',
    ocrProgress: 'جارٍ قراءة النص من الصورة (OCR)...',
    analyzeBtn: 'تحليل وتوقّع الامتحان (ML)',
    analyzing: 'جارٍ تحليل الفصول وبصمة الأستاذ...',
    resultsTitle: 'خريطة احتمالات الفصول في الامتحان',
    styleTitle: 'بصمة أسلوب الأستاذ وطريقة حله',
    practical: 'تطبيقي / حسابي',
    theory: 'نظري / مفاهيمي',
    focusTerms: 'أكثر المفاهيم تكراراً وتركيزاً',
    matchedEx: 'تمرين مرتبط',
    genExamBtn: 'ولّد الامتحان المتوقع (AI)',
    generatingExam: 'جارٍ توليد الامتحان المتوقع بنفس أسلوب الأستاذ...',
    qCount: 'عدد الأسئلة',
    proTitle: 'افتح ميزة المتنبئ بالامتحان الذكي',
    proDesc: 'قم بالترقية إلى Max لرفع الدروس والصور والتمارين وتوليد امتحان متوقع بنفس أسلوب الأستاذ.',
    proPerks: [
      { title: 'احتمالات الفصول', desc: 'يرتّب فصول المنهج حسب نسبة ورودها في الامتحان.' },
      { title: 'مطابقة التمارين والحلول', desc: 'يربط الدروس مع سلاسل TD والامتحانات السابقة.' },
      { title: 'بصمة أسلوب الأستاذ', desc: 'يولّد امتحاناً تجريبياً يحاكي طريقة أستاذك بدقة.' },
    ],
    upgradeBtn: 'الترقية إلى Max',
    errNeedChapter: 'يرجى رفع ملف أو صورة لفصل واحد على الأقل.',
    errEmptyExtract: 'لم نتمكن من قراءة نص كافٍ من الملف:',
    errOffline: 'محرك الـ ML غير متصل حالياً. تأكد من تشغيل الخادم والنفق.',
    filesUploaded: 'ملفات مرفوعة',
    clear: 'مسح',
    styles: {
      applied_calculation: 'تطبيقي وحسابي',
      analytical_proof: 'تحليلي وبراهين',
      conceptual_theory: 'نظري ومفاهيمي',
    },
    depths: {
      detailed_step_by_step: 'مفصّل خطوة بخطوة',
      concise_direct: 'مختصر ومباشر',
      not_provided: 'لم تُرفع حلول',
    },
  },
};

export function ExamPredictor({ onBack, onGenerated }: Props) {
  const { t, lang, persistQuiz, openPricingModal } = useApp();
  const { tier } = useAuth();
  const isPro = tier === 'pro';
  const u = textMap[lang] ?? textMap.en;

  const [chapters, setChapters] = useState<ChapterDraft[]>([]);
  const [exercisesText, setExercisesText] = useState('');
  const [exercisesFiles, setExercisesFiles] = useState<string[]>([]);
  const [showTdText, setShowTdText] = useState(false);

  const [solutionsText, setSolutionsText] = useState('');
  const [solutionsFiles, setSolutionsFiles] = useState<string[]>([]);
  const [showSolText, setShowSolText] = useState(false);

  const [pastExamsText, setPastExamsText] = useState('');
  const [pastExamsFiles, setPastExamsFiles] = useState<string[]>([]);
  const [showPastText, setShowPastText] = useState(false);

  const [questionCount, setQuestionCount] = useState(12);
  const [extractStatus, setExtractStatus] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExamPredictionResult | null>(null);

  const chapterFileRef = useRef<HTMLInputElement>(null);
  const tdFileRef = useRef<HTMLInputElement>(null);
  const solFileRef = useRef<HTMLInputElement>(null);
  const pastFileRef = useRef<HTMLInputElement>(null);

  const extractSmartText = async (
    file: File,
  ): Promise<{ text: string; isImage: boolean }> => {
    setExtractStatus(`${u.extractingFile} (${file.name})`);
    const doc = await extractDocument(file);

    if (doc.text && doc.text.trim().length >= 15) {
      return { text: doc.text.trim(), isImage: false };
    }

    if (doc.imageBase64) {
      setExtractStatus(`${u.ocrProgress} (${file.name})`);
      const Tesseract = await import('tesseract.js');
      const dataUrl = `data:${doc.mimeType || 'image/jpeg'};base64,${doc.imageBase64}`;
      const { data } = await Tesseract.recognize(dataUrl, 'ara+fra+eng', {
        logger: (m: { status?: string; progress?: number }) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            setExtractStatus(
              `${u.ocrProgress} ${Math.round(m.progress * 100)}% (${file.name})`,
            );
          }
        },
      });
      const ocrText = (data.text || '').trim();
      if (ocrText.length < 10) {
        throw new Error(`${u.errEmptyExtract} ${file.name}`);
      }
      return { text: ocrText, isImage: true };
    }

    throw new Error(`${u.errEmptyExtract} ${file.name}`);
  };

  const handleUploadChapters = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    try {
      const added: ChapterDraft[] = [];
      for (const file of Array.from(files)) {
        const { text, isImage } = await extractSmartText(file);
        added.push({
          id: `ch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: file.name.replace(/\.[^.]+$/, ''),
          content: text,
          sourceType: isImage ? 'image' : 'file',
          expanded: false,
        });
      }
      if (added.length > 0) {
        setChapters((prev) => [...prev, ...added]);
      }
    } catch (e) {
      setError((e as Error).message || t.common.error);
    } finally {
      setExtractStatus(null);
      if (chapterFileRef.current) chapterFileRef.current.value = '';
    }
  };

  const handleUploadTargetFiles = async (
    files: FileList | null,
    setText: React.Dispatch<React.SetStateAction<string>>,
    setFileNames: React.Dispatch<React.SetStateAction<string[]>>,
    inputRef: React.RefObject<HTMLInputElement>,
  ) => {
    if (!files || files.length === 0) return;
    setError(null);
    try {
      const extractedParts: string[] = [];
      const names: string[] = [];
      for (const file of Array.from(files)) {
        const { text } = await extractSmartText(file);
        extractedParts.push(`--- ${file.name} ---\n${text}`);
        names.push(file.name);
      }
      if (extractedParts.length > 0) {
        setText((prev) => (prev ? `${prev}\n\n${extractedParts.join('\n\n')}` : extractedParts.join('\n\n')));
        setFileNames((prev) => [...prev, ...names]);
      }
    } catch (e) {
      setError((e as Error).message || t.common.error);
    } finally {
      setExtractStatus(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handlePredict = async () => {
    const validChapters = chapters.filter((c) => c.content.trim().length > 10);
    if (validChapters.length === 0) {
      setError(u.errNeedChapter);
      return;
    }
    setAnalyzing(true);
    setError(null);
    try {
      const res = await predictExam({
        chapters: validChapters.map((c) => ({ title: c.title || 'Chapter', content: c.content })),
        exercises_text: exercisesText,
        solutions_text: solutionsText,
        past_exams_text: pastExamsText,
      });
      setResult(res);
    } catch {
      setError(u.errOffline);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGeneratePredictedExam = async () => {
    if (!result) return;
    setGenerating(true);
    setError(null);
    try {
      const practicalRatio = Number(result.teacher_style.practical_ratio ?? 50);
      const exactPracticalCount = Math.round((practicalRatio / 100) * questionCount);
      const exactTheoryCount = Math.max(0, questionCount - exactPracticalCount);

      const rankingWithQuota = result.chapters_ranking.slice(0, 4).map((c) => ({
        ...c,
        allocatedQuestions: Math.max(
          1,
          Math.round(
            (c.probability /
              Math.max(
                1,
                result.chapters_ranking
                  .slice(0, 4)
                  .reduce((sum, item) => sum + item.probability, 0),
              )) *
              questionCount,
          ),
        ),
      }));

      const topTitles = new Set(rankingWithQuota.map((c) => c.title));
      const focusedChapters = chapters
        .filter((c) => topTitles.has(c.title) || chapters.length <= 3)
        .map((c) => {
          const rankInfo = rankingWithQuota.find((r) => r.title === c.title);
          const probTag = rankInfo
            ? ` (Exam Probability: ${rankInfo.probability}% — Target ~${rankInfo.allocatedQuestions} questions)`
            : '';
          return `### ${c.title}${probTag}\n${c.content.slice(0, 3500)}`;
        })
        .join('\n\n');

      const strictBlueprintDirective = [
        '=== MANDATORY PROFESSOR EXAM SIMULATION BLUEPRINT ===',
        `TOTAL QUESTIONS TO GENERATE: ${questionCount}`,
        `1. STRICT COMPUTATIONAL / APPLIED QUOTA: EXACTLY ${exactPracticalCount} out of ${questionCount} questions (${practicalRatio}%).`,
        '   - Every single question in this computational quota MUST require concrete numerical calculation, formula substitution, step-by-step problem solving, or quantitative evaluation (e.g., computing Precision/Recall/F1 from TP/FP/FN numbers, calculating neuron weighted sums & activation outputs, gradient/loss step calculations, or solving numerical TD-style problems).',
        '   - FORBIDDEN in this quota: Pure definition questions ("What is...", "Define...", "Which statement describes..."). Give specific numbers/parameters and ask for the calculated result, showing full step-by-step math in the explanation.',
        `2. STRICT CONCEPTUAL / THEORETICAL QUOTA: EXACTLY ${exactTheoryCount} out of ${questionCount} questions (${100 - practicalRatio}%).`,
        '   - Focus on deep conceptual distinctions and analytical traps matching the professor’s style.',
        `3. CHAPTER WEIGHTING & FOCUS CONCEPTS:`,
        ...rankingWithQuota.map(
          (c) =>
            `   - ${c.title}: ${c.probability}% exam probability | Key concepts: ${c.key_concepts.slice(0, 6).join(', ')}`,
        ),
        result.teacher_style.top_focus_terms.length > 0
          ? `4. HIGH-FREQUENCY PROFESSOR TERMS TO INTEGRATE: ${result.teacher_style.top_focus_terms.slice(0, 10).join(', ')}`
          : '',
        '5. MIMICRY RULE: Replicate the exact mathematical notation, variable names, question phrasing, and numerical difficulty found in the Professor TD Exercises and Past Exams below, applied to the highest-probability chapters.',
      ]
        .filter(Boolean)
        .join('\n');

      const combinedPrompt = [
        strictBlueprintDirective,
        '\n--- ML ENGINE STYLE CONTEXT ---\n',
        result.llm_prompt_context,
        pastExamsText
          ? `\n--- PAST EXAMS (HIGHEST STYLE & DIFFICULTY WEIGHT) ---\n${pastExamsText.slice(0, 3500)}`
          : '',
        exercisesText
          ? `\n--- TEACHER EXERCISES (TD — MIMIC PROBLEM FORMAT) ---\n${exercisesText.slice(0, 3500)}`
          : '',
        solutionsText
          ? `\n--- TEACHER MODEL SOLUTIONS (MIMIC STEP-BY-STEP EXPLANATIONS) ---\n${solutionsText.slice(0, 2200)}`
          : '',
        '\n--- HIGH-PROBABILITY COURSE CHAPTERS (SOURCE THEORY & FORMULAS) ---\n',
        focusedChapters,
      ]
        .filter(Boolean)
        .join('\n');

      const genRes = await generateQuizWithCloudflare(
        combinedPrompt,
        {
          ...defaultSettings,
          count: questionCount,
          difficulty: 'mixed',
          style: 'exam',
          explanations: 'detailed',
          language: lang,
        },
        {
          tier: isPro ? 'pro' : 'free',
          examBlueprint: {
            appliedCount: exactPracticalCount,
            theoryCount: exactTheoryCount,
            appliedRatio: practicalRatio,
            dominantStyle: result.teacher_style.dominant_style,
            solutionDepth: result.teacher_style.solution_depth,
            focusTerms: result.teacher_style.top_focus_terms.slice(0, 10),
            chaptersRanking: rankingWithQuota.map((c) => ({
              title: c.title,
              probability: c.probability,
              allocatedQuestions: c.allocatedQuestions,
              keyConcepts: c.key_concepts.slice(0, 6),
            })),
          },
        },
      );

      const quiz: Quiz = {
        id: Math.random().toString(36).slice(2, 12),
        title:
          lang === 'ar'
            ? `الامتحان المتوقع — ${result.chapters_ranking[0]?.title || 'QuizForge'}`
            : lang === 'fr'
              ? `Examen Prédit — ${result.chapters_ranking[0]?.title || 'QuizForge'}`
              : `Predicted Exam — ${result.chapters_ranking[0]?.title || 'QuizForge'}`,
        questions: genRes.questions,
        studySummary: genRes.studySummary,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        sourceName: 'Exam Predictor ML',
        sourceType: 'file',
        sourceContent: combinedPrompt.slice(0, 14000),
        language: genRes.language,
      };

      persistQuiz(quiz);
      onGenerated(quiz);
    } catch (e) {
      setError((e as Error).message || t.common.error);
    } finally {
      setGenerating(false);
    }
  };

  const isBusy = Boolean(extractStatus);
  const perkIcons = [Sparkles, FileText, Crown];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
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

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-600 dark:text-violet-400 text-xs font-bold mb-2">
              <Brain size={13} /> Deep ML + OCR + Transformer Engine
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {u.title}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">{u.subtitle}</p>
          </div>
        </div>

        {/* شريط حالة استخراج الملفات والـ OCR */}
        {extractStatus && (
          <div className="p-3.5 rounded-xl bg-primary-500/10 border border-primary-500/30 text-sm text-primary-700 dark:text-primary-300 flex items-center gap-2.5 animate-fade-in">
            <Loader2 size={18} className="animate-spin shrink-0" />
            <span className="font-semibold">{extractStatus}</span>
          </div>
        )}

        {!isPro ? (
          <div className="mx-auto pt-4 max-w-2xl">
            <div className="relative overflow-hidden rounded-3xl border border-primary-200/80 dark:border-violet-500/25 bg-gradient-to-b from-primary-50/70 via-white to-violet-50/50 dark:from-primary-950/30 dark:via-slate-900 dark:to-violet-950/25 p-8 sm:p-10 text-center shadow-xl shadow-primary-500/5">
              <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full bg-violet-500/10 blur-3xl" />

              {/* أيقونة القفل + شارة MAX */}
              <div className="relative mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-600 to-violet-600 text-white shadow-lg shadow-primary-600/25 ring-4 ring-primary-100 dark:ring-violet-500/20">
                <Lock size={26} />
                <span className="absolute -bottom-2 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950 shadow-sm">
                  MAX
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {u.proTitle}
              </h2>
              <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {u.proDesc}
              </p>

              {/* بطاقات المزايا الثلاث */}
              <div className="mt-7 grid grid-cols-1 gap-3 text-start sm:grid-cols-3">
                {u.proPerks.map((perk, idx) => {
                  const Icon = perkIcons[idx] || Sparkles;
                  return (
                    <div
                      key={perk.title}
                      className="rounded-2xl border border-primary-100/90 dark:border-slate-800 bg-white/85 dark:bg-slate-800/60 p-3.5 shadow-sm"
                    >
                      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-primary-600 dark:text-violet-400">
                        <Icon size={14} className="shrink-0" />
                        <span>{perk.title}</span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {perk.desc}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* زر الترقية الرئيسي */}
              <div className="mt-8 flex justify-center">
                <button
                  onClick={openPricingModal}
                  className="btn-primary h-11 px-7 text-sm font-bold shadow-lg shadow-primary-600/25 hover:shadow-primary-600/40"
                >
                  <Crown size={16} className="text-amber-300" />
                  <span>{u.upgradeBtn}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* العمود الأول: رفع الملفات والصور */}
            <div className="lg:col-span-7 space-y-5">
              {/* 1. فصول الدرس */}
              <div className="card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <FileText size={18} className="text-primary-600" /> {u.chaptersTitle}
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setChapters((prev) => [
                        ...prev,
                        {
                          id: `ch-${Date.now()}`,
                          title: `${lang === 'ar' ? 'الفصل' : lang === 'fr' ? 'Chapitre' : 'Chapter'} ${prev.length + 1}`,
                          content: '',
                          sourceType: 'manual',
                          expanded: true,
                        },
                      ])
                    }
                    className="btn-ghost h-8 px-2.5 text-xs text-primary-600"
                  >
                    <Plus size={14} /> {u.addManualChapter}
                  </button>
                </div>

                {/* منطقة السحب والإفلات الرئيسية للفصول */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragTarget('chapters');
                  }}
                  onDragLeave={() => setDragTarget(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragTarget(null);
                    handleUploadChapters(e.dataTransfer.files);
                  }}
                  onClick={() => !isBusy && chapterFileRef.current?.click()}
                  className={`rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-all ${
                    dragTarget === 'chapters'
                      ? 'border-primary-500 bg-primary-50/60 dark:bg-primary-900/20'
                      : 'border-slate-300 dark:border-slate-700 hover:border-primary-400 bg-slate-50/50 dark:bg-slate-900/40'
                  }`}
                >
                  <input
                    ref={chapterFileRef}
                    type="file"
                    multiple
                    accept={ACCEPTED_FILES}
                    className="hidden"
                    onChange={(e) => handleUploadChapters(e.target.files)}
                  />
                  <div className="w-11 h-11 mx-auto rounded-xl bg-primary-500/10 text-primary-600 grid place-items-center mb-2.5">
                    <Upload size={22} />
                  </div>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{u.dropChapters}</p>
                  <p className="text-xs text-slate-500 mt-1">{u.dropHint}</p>
                </div>

                {/* قائمة الفصول المستخرجة */}
                {chapters.length > 0 && (
                  <div className="space-y-2.5">
                    {chapters.map((ch, idx) => (
                      <div
                        key={ch.id}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-primary-500/10 text-primary-600 grid place-items-center shrink-0">
                            {ch.sourceType === 'image' ? <ImageIcon size={16} /> : <FileCheck2 size={16} />}
                          </div>
                          <input
                            value={ch.title}
                            onChange={(e) =>
                              setChapters((prev) =>
                                prev.map((c) => (c.id === ch.id ? { ...c, title: e.target.value } : c)),
                              )
                            }
                            placeholder={u.chapterTitlePh}
                            className="input h-8 text-sm font-semibold flex-1"
                          />
                          <span className="text-[11px] font-semibold text-success-600 shrink-0" dir="ltr">
                            {ch.content.length} chars
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setChapters((prev) =>
                                prev.map((c) => (c.id === ch.id ? { ...c, expanded: !c.expanded } : c)),
                              )
                            }
                            className="btn-ghost h-8 w-8 !p-0"
                            title={ch.expanded ? u.hideText : u.showText}
                          >
                            {ch.expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => setChapters((prev) => prev.filter((c) => c.id !== ch.id))}
                            className="btn-ghost h-8 w-8 !p-0 text-error-600"
                            title="Remove"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>

                        {ch.expanded && (
                          <textarea
                            value={ch.content}
                            onChange={(e) =>
                              setChapters((prev) =>
                                prev.map((c) => (c.id === ch.id ? { ...c, content: e.target.value } : c)),
                              )
                            }
                            placeholder={u.chapterContentPh}
                            className="input min-h-[110px] text-xs leading-relaxed resize-y"
                          />
                        )}
                        <div className="text-[11px] text-slate-400">
                          #{idx + 1} · {ch.content ? `${ch.content.slice(0, 95).replace(/\s+/g, ' ')}…` : '—'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. تمارين الأستاذ TD */}
              <div className="card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold text-slate-900 dark:text-white text-sm">{u.tdTitle}</h2>
                  <div className="flex items-center gap-2">
                    {exercisesText && (
                      <button
                        type="button"
                        onClick={() => {
                          setExercisesText('');
                          setExercisesFiles([]);
                        }}
                        className="btn-ghost h-7 px-2 text-xs text-error-600"
                      >
                        {u.clear}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowTdText((v) => !v)}
                      className="btn-ghost h-7 px-2 text-xs text-primary-600"
                    >
                      {showTdText ? u.hideText : u.showText}
                    </button>
                  </div>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragTarget('td');
                  }}
                  onDragLeave={() => setDragTarget(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragTarget(null);
                    handleUploadTargetFiles(e.dataTransfer.files, setExercisesText, setExercisesFiles, tdFileRef);
                  }}
                  onClick={() => !isBusy && tdFileRef.current?.click()}
                  className={`rounded-xl border-2 border-dashed p-4 text-center cursor-pointer transition-all ${
                    dragTarget === 'td'
                      ? 'border-primary-500 bg-primary-50/60 dark:bg-primary-900/20'
                      : 'border-slate-300 dark:border-slate-700 hover:border-primary-400'
                  }`}
                >
                  <input
                    ref={tdFileRef}
                    type="file"
                    multiple
                    accept={ACCEPTED_FILES}
                    className="hidden"
                    onChange={(e) =>
                      handleUploadTargetFiles(e.target.files, setExercisesText, setExercisesFiles, tdFileRef)
                    }
                  />
                  <div className="flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200">
                    <Upload size={16} className="text-primary-600" />
                    <span>{u.tdDrop}</span>
                  </div>
                </div>

                {exercisesFiles.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {exercisesFiles.map((name, i) => (
                      <span
                        key={`${name}-${i}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-success-500/10 text-success-700 dark:text-success-400 text-xs font-medium"
                      >
                        <CheckCircle2 size={12} /> {name}
                      </span>
                    ))}
                    <span className="text-[11px] text-slate-400 ms-auto" dir="ltr">
                      {exercisesText.length} chars
                    </span>
                  </div>
                )}

                {showTdText && (
                  <textarea
                    value={exercisesText}
                    onChange={(e) => setExercisesText(e.target.value)}
                    placeholder={u.tdDrop}
                    className="input min-h-[110px] text-xs leading-relaxed resize-y"
                  />
                )}
              </div>

              {/* 3. الحلول + 4. الامتحانات السابقة */}
              <div className="grid sm:grid-cols-2 gap-4">
                {/* الحلول */}
                <div className="card p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-xs text-slate-900 dark:text-white">{u.solTitle}</h3>
                    <button
                      type="button"
                      onClick={() => setShowSolText((v) => !v)}
                      className="btn-ghost h-6 px-2 text-[11px] text-primary-600"
                    >
                      {showSolText ? u.hideText : u.showText}
                    </button>
                  </div>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragTarget('sol');
                    }}
                    onDragLeave={() => setDragTarget(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragTarget(null);
                      handleUploadTargetFiles(e.dataTransfer.files, setSolutionsText, setSolutionsFiles, solFileRef);
                    }}
                    onClick={() => !isBusy && solFileRef.current?.click()}
                    className={`rounded-xl border-2 border-dashed p-3.5 text-center cursor-pointer transition-all ${
                      dragTarget === 'sol'
                        ? 'border-primary-500 bg-primary-50/60 dark:bg-primary-900/20'
                        : 'border-slate-300 dark:border-slate-700 hover:border-primary-400'
                    }`}
                  >
                    <input
                      ref={solFileRef}
                      type="file"
                      multiple
                      accept={ACCEPTED_FILES}
                      className="hidden"
                      onChange={(e) =>
                        handleUploadTargetFiles(e.target.files, setSolutionsText, setSolutionsFiles, solFileRef)
                      }
                    />
                    <Upload size={16} className="mx-auto text-slate-400 mb-1" />
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{u.solDrop}</p>
                  </div>
                  {solutionsFiles.length > 0 && (
                    <div className="text-[11px] text-success-600 font-semibold flex items-center justify-between">
                      <span>✓ {solutionsFiles.length} {u.filesUploaded}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSolutionsText('');
                          setSolutionsFiles([]);
                        }}
                        className="text-error-500 hover:underline"
                      >
                        {u.clear}
                      </button>
                    </div>
                  )}
                  {showSolText && (
                    <textarea
                      value={solutionsText}
                      onChange={(e) => setSolutionsText(e.target.value)}
                      className="input min-h-[85px] text-xs resize-y"
                    />
                  )}
                </div>

                {/* الامتحانات السابقة */}
                <div className="card p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-xs text-slate-900 dark:text-white">{u.pastTitle}</h3>
                    <button
                      type="button"
                      onClick={() => setShowPastText((v) => !v)}
                      className="btn-ghost h-6 px-2 text-[11px] text-primary-600"
                    >
                      {showPastText ? u.hideText : u.showText}
                    </button>
                  </div>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragTarget('past');
                    }}
                    onDragLeave={() => setDragTarget(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragTarget(null);
                      handleUploadTargetFiles(e.dataTransfer.files, setPastExamsText, setPastExamsFiles, pastFileRef);
                    }}
                    onClick={() => !isBusy && pastFileRef.current?.click()}
                    className={`rounded-xl border-2 border-dashed p-3.5 text-center cursor-pointer transition-all ${
                      dragTarget === 'past'
                        ? 'border-primary-500 bg-primary-50/60 dark:bg-primary-900/20'
                        : 'border-slate-300 dark:border-slate-700 hover:border-primary-400'
                    }`}
                  >
                    <input
                      ref={pastFileRef}
                      type="file"
                      multiple
                      accept={ACCEPTED_FILES}
                      className="hidden"
                      onChange={(e) =>
                        handleUploadTargetFiles(e.target.files, setPastExamsText, setPastExamsFiles, pastFileRef)
                      }
                    />
                    <Upload size={16} className="mx-auto text-slate-400 mb-1" />
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{u.pastDrop}</p>
                  </div>
                  {pastExamsFiles.length > 0 && (
                    <div className="text-[11px] text-success-600 font-semibold flex items-center justify-between">
                      <span>✓ {pastExamsFiles.length} {u.filesUploaded}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setPastExamsText('');
                          setPastExamsFiles([]);
                        }}
                        className="text-error-500 hover:underline"
                      >
                        {u.clear}
                      </button>
                    </div>
                  )}
                  {showPastText && (
                    <textarea
                      value={pastExamsText}
                      onChange={(e) => setPastExamsText(e.target.value)}
                      className="input min-h-[85px] text-xs resize-y"
                    />
                  )}
                </div>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-error-500/10 border border-error-500/20 text-xs sm:text-sm text-error-600 flex items-center gap-2">
                  <AlertCircle size={16} className="shrink-0" /> <span>{error}</span>
                </div>
              )}

              <button
                type="button"
                disabled={analyzing || isBusy}
                onClick={handlePredict}
                className="btn-primary w-full h-12 text-sm sm:text-base justify-center"
              >
                {analyzing ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                <span>{analyzing ? u.analyzing : u.analyzeBtn}</span>
              </button>
            </div>

            {/* العمود الثاني: نتائج التنبؤ والخريطة الحرارية + زر التوليد */}
            <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
              {!result ? (
                <div className="card p-8 text-center border-dashed">
                  <Target size={36} className="mx-auto text-slate-300 dark:text-slate-700 mb-3" />
                  <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">{u.resultsTitle}</p>
                  <p className="text-xs text-slate-400 mt-1">{u.subtitle}</p>
                </div>
              ) : (
                <div className="space-y-4 animate-fade-up">
                  {/* خريطة احتمالات الفصول */}
                  <div className="card p-5 space-y-4">
                    <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
                      <Flame size={18} className="text-amber-500" /> {u.resultsTitle}
                    </h3>

                    <div className="space-y-3.5">
                      {result.chapters_ranking.map((ch, idx) => {
                        const barColor =
                          ch.priority === 'high'
                            ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                            : ch.priority === 'medium'
                              ? 'bg-primary-500'
                              : 'bg-slate-400';
                        return (
                          <div key={idx} className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                              <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                                {idx + 1}. {ch.title}
                              </span>
                              <span className="font-extrabold text-primary-600 dark:text-primary-400 shrink-0" dir="ltr">
                                {ch.probability}%
                              </span>
                            </div>
                            <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div className={`h-full rounded-full ${barColor}`} style={{ width: `${ch.probability}%` }} />
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
                              <span className="truncate">{ch.key_concepts.slice(0, 4).join(' · ')}</span>
                              {ch.matched_exercises_count > 0 && (
                                <span className="text-success-600 font-semibold shrink-0">
                                  {ch.matched_exercises_count} {u.matchedEx}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* بصمة أسلوب الأستاذ */}
                  <div className="card p-5 space-y-3">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      <CheckCircle2 size={16} className="text-violet-600" /> {u.styleTitle}
                    </h3>
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <div className="text-slate-400">{u.practical}</div>
                        <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5" dir="ltr">
                          {result.teacher_style.practical_ratio}%
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <div className="text-slate-400">{u.theory}</div>
                        <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5" dir="ltr">
                          {result.teacher_style.theory_ratio}%
                        </div>
                      </div>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                      <div>
                        <strong>{u.styles[result.teacher_style.dominant_style] || result.teacher_style.dominant_style}</strong>
                      </div>
                      <div>
                        {u.depths[result.teacher_style.solution_depth] || result.teacher_style.solution_depth}
                      </div>
                    </div>
                    {result.teacher_style.top_focus_terms.length > 0 && (
                      <div className="pt-1">
                        <div className="text-[11px] text-slate-400 mb-1.5">{u.focusTerms}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {result.teacher_style.top_focus_terms.slice(0, 8).map((term) => (
                            <span
                              key={term}
                              className="px-2 py-0.5 rounded-md bg-violet-500/10 text-violet-700 dark:text-violet-300 text-[11px] font-medium"
                            >
                              {term}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* توليد الامتحان المتوقع عبر Cloudflare Worker */}
                  <div className="card p-5 border-primary-500/30 bg-gradient-to-br from-primary-500/10 to-violet-500/10 space-y-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <span>{u.qCount}</span>
                      <div className="flex gap-1.5">
                        {[8, 12, 16, 20].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setQuestionCount(n)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                              questionCount === n
                                ? 'bg-primary-600 text-white'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={generating}
                      onClick={handleGeneratePredictedExam}
                      className="btn-primary w-full h-11 justify-center text-sm"
                    >
                      {generating ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}
                      <span>{generating ? u.generatingExam : u.genExamBtn}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}