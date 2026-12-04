import {
  defaultSettings,
  type AIProfile,
  type GenerationSettings,
  type PlanTier,
  type Question,
  type Language,
  type StudySummary,
} from '../types';
import {
  classifyQuestions,
  type BloomClassificationItem,
  type BloomLevel6,
} from './mlApi';

interface WorkerQuestion {
  question: string;
  options?: string[];
  correctAnswer?: string;
  correctAnswers?: string[];
  answer?: string;
  explanation?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  type?: 'mcq' | 'truefalse' | 'multiselect' | 'fillblank';
}

interface WorkerResponse {
  questions?: WorkerQuestion[];
  count?: number;
  requestedCount?: number;
  language?: string;
  providerId?: string;
  provider?: string;
  model?: string;
  fallbackAttempts?: number;
  studySummary?: StudySummary;
  studyPack?: StudySummary;
  error?: string;
}

export interface ImageAttachment {
  base64: string;
  mimeType: string;
}

export interface ExamBlueprint {
  appliedCount: number;
  theoryCount: number;
  appliedRatio: number;
  dominantStyle?: string;
  solutionDepth?: string;
  focusTerms?: string[];
  chaptersRanking?: Array<{
    title: string;
    probability: number;
    allocatedQuestions?: number;
    keyConcepts?: string[];
  }>;
}

export interface CloudflareGenerateOptions {
  image?: ImageAttachment;
  preferredProviderId?: string;
  aiProfile?: AIProfile;
  tier?: PlanTier;
  includeSummary?: boolean;
  examBlueprint?: ExamBlueprint;
}

export interface ActiveProviderInfo {
  id: string;
  name: string;
  model: string;
  supportsVision: boolean;
}

export interface WorkerStatusResponse {
  service: string;
  status: string;
  totalConfiguredProviders: number;
  activeProviders: ActiveProviderInfo[];
}

export interface TutorExplanation {
  explanation: string;
  example?: string;
  whyOthersWrong?: string;
}

export interface CalibrationSlotTarget {
  slotIndex: number;
  sourceQuestion: Question;
  targetBloom: BloomLevel6;
  targetDifficulty: 'easy' | 'medium' | 'hard';
  sourceContent?: string;
  sourceImage?: { base64: string; mimeType: string };
}

const WORKER_URL = import.meta.env.VITE_CLOUDFLARE_WORKER_URL as
  | string
  | undefined;

const PINNED_LAST_OPTION_RE =
  /^(all of the above|none of the above|both a and b|toutes ces réponses|aucune de ces réponses|جميع ما سبق|كل ما سبق|لا شيء مما سبق|كل الإجابات صحيحة|لا توجد إجابة صحيحة)$/i;

function cleanOptionLabel(text: string): string {
  return text.replace(/^\s*(?:[A-Ea-e]|[أ-هـ1-5])\s*[\)\.\-\:]\s+/, '').trim();
}

function balanceShuffleFrontendQuestions(questions: Question[]): Question[] {
  const singleChoiceIndices: number[] = [];
  questions.forEach((q, idx) => {
    if (
      (q.type === 'mcq' || q.type === 'fillblank') &&
      q.options.length >= 2
    ) {
      singleChoiceIndices.push(idx);
    }
  });

  // بناء جدول مواضع مستهدفة متوازن (0, 1, 2, 3...) ومخلوط دون تكرار متتالي
  const targetSlots: number[] = [];
  let lastSlot = -1;
  while (targetSlots.length < singleChoiceIndices.length) {
    const bucket = [0, 1, 2, 3];
    for (let i = bucket.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bucket[i], bucket[j]] = [bucket[j], bucket[i]];
    }
    if (bucket[0] === lastSlot && bucket.length > 1) {
      [bucket[0], bucket[1]] = [bucket[1], bucket[0]];
    }
    for (const s of bucket) {
      if (targetSlots.length < singleChoiceIndices.length) {
        targetSlots.push(s);
        lastSlot = s;
      }
    }
  }

  let cursor = 0;

  return questions.map((q, qIdx) => {
    if (q.type === 'truefalse' || q.options.length < 2) {
      return q;
    }

    const pinnedLast: typeof q.options = [];
    const movable: typeof q.options = [];

    for (const opt of q.options) {
      const cleaned = { ...opt, text: cleanOptionLabel(opt.text) };
      if (PINNED_LAST_OPTION_RE.test(cleaned.text)) {
        pinnedLast.push(cleaned);
      } else {
        movable.push(cleaned);
      }
    }

    // خلط الخيارات القابلة للتحريك (Fisher-Yates)
    for (let i = movable.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [movable[i], movable[j]] = [movable[j], movable[i]];
    }

    // في حالة MCQ و Fill-in-the-Blank: وضع الإجابة الصحيحة في الموضع المتوازن المستهدف
    if ((q.type === 'mcq' || q.type === 'fillblank') && movable.length >= 2) {
      const targetSlot = targetSlots[cursor++] % movable.length;
      const correctIdx = movable.findIndex((o) => o.correct);
      if (correctIdx !== -1 && correctIdx !== targetSlot) {
        [movable[correctIdx], movable[targetSlot]] = [
          movable[targetSlot],
          movable[correctIdx],
        ];
      }
    }

    const finalOptions = [...movable, ...pinnedLast].map((opt, optIdx) => ({
      ...opt,
      id: `${qIdx + 1}-${optIdx + 1}`,
    }));

    return {
      ...q,
      options: finalOptions,
    };
  });
}

function getLanguage(language: GenerationSettings['language']): string {
  switch (language) {
    case 'ar':
      return 'Arabic';
    case 'fr':
      return 'French';
    case 'en':
      return 'English';
    case 'auto':
      return 'Auto Detect';
  }
}

function getResultLanguage(
  selected: GenerationSettings['language'],
  returned?: string,
): Language {
  if (selected !== 'auto') return selected;

  const value = (returned ?? '').toLowerCase();

  if (value.includes('arab') || value.includes('العربية')) return 'ar';
  if (value.includes('french') || value.includes('français')) return 'fr';

  return 'en';
}

export async function getWorkerProvidersStatus(): Promise<WorkerStatusResponse> {
  if (!WORKER_URL) {
    throw new Error(
      'Cloudflare Worker URL is missing. Configure VITE_CLOUDFLARE_WORKER_URL.',
    );
  }

  const response = await fetch(WORKER_URL, { method: 'GET' });
  if (!response.ok) {
    throw new Error(`Failed to fetch Worker status (${response.status}).`);
  }

  return (await response.json()) as WorkerStatusResponse;
}

export async function generateQuizWithCloudflare(
  text: string,
  settings: GenerationSettings,
  extraOptions?: CloudflareGenerateOptions,
): Promise<{
  questions: Question[];
  language: Language;
  providerId?: string;
  provider?: string;
  model?: string;
  fallbackAttempts?: number;
  studySummary?: StudySummary;
  studyPack?: StudySummary;
}> {
  if (!WORKER_URL) {
    throw new Error(
      'Cloudflare Worker URL is missing. Configure VITE_CLOUDFLARE_WORKER_URL.',
    );
  }

  const trimmedText = text.trim();
  const hasImage = Boolean(extraOptions?.image?.base64);

  if (!trimmedText && !hasImage) {
    throw new Error('Please provide text or an image before generating the quiz.');
  }

  if (settings.count < 1 || settings.count > 100) {
    throw new Error('Choose between 1 and 100 questions per request.');
  }

  const response = await fetch(WORKER_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text: trimmedText,
      ...(hasImage && extraOptions?.image
        ? {
            imageBase64: extraOptions.image.base64,
            mimeType: extraOptions.image.mimeType,
          }
        : {}),
      ...(extraOptions?.preferredProviderId
        ? { preferredProviderId: extraOptions.preferredProviderId }
        : {}),
      ...(extraOptions?.aiProfile
        ? { aiProfile: extraOptions.aiProfile }
        : {}),
      ...(extraOptions?.includeSummary ? { includeSummary: true } : {}),
      ...(extraOptions?.examBlueprint
        ? { examBlueprint: extraOptions.examBlueprint }
        : {}),
      tier: extraOptions?.tier ?? 'guest',
      count: settings.count,
      language: getLanguage(settings.language),
      difficulty: settings.difficulty,
      type: settings.type,
      optionsCount: settings.optionsCount,
      audience: settings.audience,
      style: settings.style,
      explanations: settings.explanations,
      showAnswers: settings.showAnswers,
      coverage: settings.coverage,
    }),
  });

  let data: WorkerResponse;

  try {
    data = (await response.json()) as WorkerResponse;
  } catch {
    throw new Error('The Worker returned an invalid response.');
  }

  if (!response.ok) {
    throw new Error(data.error || `Generation failed (${response.status}).`);
  }

  if (!Array.isArray(data.questions) || data.questions.length === 0) {
    throw new Error(
      'No questions were generated. Check the Worker configuration.',
    );
  }

  const rawQuestionsList = data.questions;

  const questions: Question[] = rawQuestionsList.map((item, index) => {
    const questionType =
      item.type ?? (settings.type === 'mixed' ? 'mcq' : settings.type);

    const options = item.options ?? [];
    const correctAnswers =
      item.correctAnswers ??
      (item.correctAnswer !== undefined ? [item.correctAnswer] : []);

    if (!item.question?.trim()) {
      throw new Error(`Question ${index + 1} has no text.`);
    }

    if (questionType === 'mcq' || questionType === 'multiselect') {
      if (options.length < 2) {
        throw new Error(
          `Question ${index + 1} needs at least two answer options.`,
        );
      }

      if (correctAnswers.length === 0) {
        throw new Error(`Question ${index + 1} has no correct answer.`);
      }

      const normalizedCorrect = new Set(
        correctAnswers.map((answer) => cleanOptionLabel(answer).toLowerCase()),
      );

      for (const answer of correctAnswers) {
        if (
          !options.some(
            (option) =>
              cleanOptionLabel(option).toLowerCase() ===
              cleanOptionLabel(answer).toLowerCase(),
          )
        ) {
          throw new Error(
            `Question ${index + 1} contains a correct answer that is not in its options.`,
          );
        }
      }

      return {
        id: crypto.randomUUID(),
        text: item.question.trim(),
        options: options.map((option, optionIndex) => {
          const cleaned = cleanOptionLabel(option);
          return {
            id: `${index + 1}-${optionIndex + 1}`,
            text: cleaned,
            correct: normalizedCorrect.has(cleaned.toLowerCase()),
          };
        }),
        explanation:
          settings.explanations === 'none'
            ? undefined
            : item.explanation?.trim() || undefined,
        source: undefined,
        difficulty:
          item.difficulty ??
          (settings.difficulty === 'mixed' ? 'medium' : settings.difficulty),
        type: questionType,
      };
    }

    if (questionType === 'truefalse') {
      const rawAnswer = (
        item.answer ??
        item.correctAnswer ??
        correctAnswers[0] ??
        ''
      )
        .trim()
        .toLowerCase();

      if (
        options.length === 2 &&
        options.some((opt) => opt.trim().toLowerCase() === rawAnswer)
      ) {
        return {
          id: crypto.randomUUID(),
          text: item.question.trim(),
          options: options.map((opt, optIdx) => ({
            id: `${index + 1}-${optIdx + 1}`,
            text: opt.trim(),
            correct: opt.trim().toLowerCase() === rawAnswer,
          })),
          explanation:
            settings.explanations === 'none'
              ? undefined
              : item.explanation?.trim() || undefined,
          source: undefined,
          difficulty:
            item.difficulty ??
            (settings.difficulty === 'mixed' ? 'medium' : settings.difficulty),
          type: 'truefalse',
        };
      }

      const trueValues = [
        'true',
        'true.',
        'vrai',
        'verdadero',
        'صح',
        'صحيح',
        'صحيحة',
        'صواب',
      ];
      const falseValues = [
        'false',
        'false.',
        'faux',
        'falso',
        'خطأ',
        'خطا',
        'خاطئ',
        'خاطئة',
      ];

      const isTrue = trueValues.includes(rawAnswer);
      const isFalse = falseValues.includes(rawAnswer);

      if (!isTrue && !isFalse) {
        throw new Error(
          `Question ${index + 1} needs a valid true/false answer.`,
        );
      }

      return {
        id: crypto.randomUUID(),
        text: item.question.trim(),
        options: [
          { id: `${index + 1}-1`, text: 'True', correct: isTrue },
          { id: `${index + 1}-2`, text: 'False', correct: isFalse },
        ],
        explanation:
          settings.explanations === 'none'
            ? undefined
            : item.explanation?.trim() || undefined,
        source: undefined,
        difficulty:
          item.difficulty ??
          (settings.difficulty === 'mixed' ? 'medium' : settings.difficulty),
        type: 'truefalse',
      };
    }

    if (questionType === 'fillblank') {
      const answer = item.correctAnswer ?? item.answer ?? correctAnswers[0];

      if (!answer?.trim()) {
        throw new Error(
          `Question ${index + 1} needs a correct fill-in-the-blank answer.`,
        );
      }

      const cleanAns = cleanOptionLabel(answer);
      const targetOptionsCount = Math.max(2, Number(settings.optionsCount) || 4);

      if (options.length >= 2) {
        const normalizedCorrect = cleanAns.toLowerCase();
        const mappedOptions = options.map((option, optionIndex) => {
          const cleaned = cleanOptionLabel(option);
          return {
            id: `${index + 1}-${optionIndex + 1}`,
            text: cleaned,
            correct: cleaned.toLowerCase() === normalizedCorrect,
          };
        });

        if (!mappedOptions.some((o) => o.correct)) {
          mappedOptions[0] = {
            ...mappedOptions[0],
            text: cleanAns,
            correct: true,
          };
        }

        return {
          id: crypto.randomUUID(),
          text: item.question.trim(),
          options: mappedOptions,
          explanation:
            settings.explanations === 'none'
              ? undefined
              : item.explanation?.trim() || undefined,
          source: undefined,
          difficulty:
            item.difficulty ??
            (settings.difficulty === 'mixed' ? 'medium' : settings.difficulty),
          type: 'fillblank',
        };
      }

      // احتياطي: إذا أعاد الـ Worker إجابة واحدة فقط، نكمل بقية الخيارات من إجابات الأسئلة الأخرى في نفس الدفعة
      const siblingAnswers = rawQuestionsList
        .map((qItem, qIdx) =>
          qIdx !== index
            ? cleanOptionLabel(
                qItem.correctAnswer ??
                  qItem.answer ??
                  qItem.correctAnswers?.[0] ??
                  '',
              )
            : '',
        )
        .filter(
          (txt) =>
            txt.length > 0 && txt.toLowerCase() !== cleanAns.toLowerCase(),
        );

      const uniqueDistractors = Array.from(new Set(siblingAnswers));
      const fallbackOptions = [
        {
          id: `${index + 1}-1`,
          text: cleanAns,
          correct: true,
        },
        ...uniqueDistractors
          .slice(0, targetOptionsCount - 1)
          .map((distText, dIdx) => ({
            id: `${index + 1}-${dIdx + 2}`,
            text: distText,
            correct: false,
          })),
      ];

      return {
        id: crypto.randomUUID(),
        text: item.question.trim(),
        options: fallbackOptions,
        explanation:
          settings.explanations === 'none'
            ? undefined
            : item.explanation?.trim() || undefined,
        source: undefined,
        difficulty:
          item.difficulty ??
          (settings.difficulty === 'mixed' ? 'medium' : settings.difficulty),
        type: 'fillblank',
      };
    }

    throw new Error(
      `Question ${index + 1} has an unsupported question type.`,
    );
  });

  const balancedQuestions = balanceShuffleFrontendQuestions(questions);
  const resolvedStudySummary = data.studySummary ?? data.studyPack;

  return {
    questions: balancedQuestions,
    language: getResultLanguage(settings.language, data.language),
    providerId: data.providerId,
    provider: data.provider,
    model: data.model,
    fallbackAttempts: data.fallbackAttempts,
    studySummary: resolvedStudySummary,
    studyPack: resolvedStudySummary,
  };
}

export async function askAITutor(params: {
  question: string;
  options: string[];
  correctAnswer: string;
  userAnswer?: string;
  language: Language;
  aiProfile?: AIProfile;
}): Promise<TutorExplanation> {
  if (!WORKER_URL) {
    throw new Error('Cloudflare Worker URL is missing.');
  }

  const langMap: Record<Language, string> = {
    ar: 'Arabic',
    fr: 'French',
    en: 'English',
  };

  const response = await fetch(WORKER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'tutor',
      question: params.question,
      options: params.options,
      correctAnswer: params.correctAnswer,
      userAnswer: params.userAnswer,
      language: langMap[params.language] ?? 'English',
      ...(params.aiProfile ? { aiProfile: params.aiProfile } : {}),
    }),
  });

  const data = (await response.json()) as TutorExplanation & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `AI Tutor failed (${response.status}).`);
  }
  return data;
}

export async function extractTextWithVisionApi(params: {
  base64: string;
  mimeType: string;
  ocrDraftText?: string;
  language?: string;
}): Promise<{ text: string; provider?: string; model?: string }> {
  if (!WORKER_URL) {
    throw new Error('Cloudflare Worker URL is missing.');
  }
  const response = await fetch(WORKER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'ocr',
      imageBase64: params.base64,
      mimeType: params.mimeType,
      ...(params.ocrDraftText ? { ocrDraftText: params.ocrDraftText } : {}),
      ...(params.language ? { language: params.language } : {}),
    }),
  });

  const data = (await response.json()) as {
    text?: string;
    provider?: string;
    model?: string;
    error?: string;
  };
  if (!response.ok || !data.text?.trim()) {
    throw new Error(data.error || `Vision OCR failed (${response.status}).`);
  }
  return {
    text: data.text.trim(),
    provider: data.provider,
    model: data.model,
  };
}

// =========================================================================
// محرك توليد أسئلة جديدة كلياً من النص أو الملف المرسل حسب هرم بلوم والصعوبة
// =========================================================================

const ML_BLOOM_SOURCE_DIRECTIVES: Record<BloomLevel6, string> = {
  remember: [
    'BLOOM LEVEL = REMEMBER (Direct Factual Recall from Source):',
    '- Invent a brand-new recall question directly from the source text/file testing a core term, definition, rule, or fact.',
    '- Begin with a recall cue such as: "ما هو...", "عرف...", "حدد...", "اذكر..." (or "What is...", "Define...", "Identify...", "Which...").',
  ].join('\n'),
  understand: [
    'BLOOM LEVEL = UNDERSTAND (Conceptual Mechanism from Source):',
    '- Invent a brand-new conceptual question from the source text/file asking WHY a mechanism works, HOW two concepts differ, or WHAT happens conceptually.',
    '- Begin with a comprehension cue such as: "اشرح لماذا...", "وضح كيف...", "فسر...", "ميز بين..." (or "Explain why...", "Why does...", "Clarify how...", "Distinguish between...").',
  ].join('\n'),
  apply: [
    'BLOOM LEVEL = APPLY (Practical Scenario / Problem from Source):',
    '- Invent a brand-new practical scenario, calculation, or case application grounded in the source text/file where the student applies a rule/procedure to reach the result.',
    '- Use an action cue such as: "احسب...", "طبق...", "حل...", "اوجد..." (or "Calculate...", "Solve...", "Apply...", "Compute...").',
  ].join('\n'),
  analyze: [
    'BLOOM LEVEL = ANALYZE (Diagnosis / Comparison / Breakdown from Source):',
    '- Invent a brand-new diagnostic case, anomaly, or comparison grounded in the source text/file requiring component breakdown, root-cause identification, or structural analysis.',
    '- Use an analytical cue such as: "حلل...", "قارن...", "استنتج...", "ادرس..." (or "Analyze why...", "Compare...", "Differentiate...", "Examine...").',
  ].join('\n'),
  evaluate: [
    'BLOOM LEVEL = EVALUATE (Judgment / Trade-offs / Justification from Source):',
    '- Invent a brand-new evaluation question grounded in the source text/file asking to judge validity, weigh trade-offs, critique an approach, or justify the best choice.',
    '- Use an evaluative cue such as: "قيم...", "برر...", "انقد...", "احكم..." (or "Evaluate whether...", "Justify why...", "Critique...", "Assess...").',
  ].join('\n'),
  create: [
    'BLOOM LEVEL = CREATE (Design / Synthesis / Formulation from Source):',
    '- Invent a brand-new design or synthesis question grounded in the source text/file asking to design a structure, propose a solution, or combine ideas under constraints.',
    '- Use a creation cue such as: "صمم...", "اقترح...", "ابتكر...", "طور..." (or "Design a...", "Formulate a...", "Propose a...", "Develop a...").',
  ].join('\n'),
};

const ML_DIFFICULTY_SOURCE_DIRECTIVES: Record<'easy' | 'medium' | 'hard', string> = {
  easy: [
    'DIFFICULTY = EASY:',
    '- Concise, clear question (8–14 words), single direct step grounded in the source, ending with "?" or "؟".',
  ].join('\n'),
  medium: [
    'DIFFICULTY = MEDIUM:',
    '- Standard academic question (16–24 words) grounded in the source with plausible distractors, ending with "?" or "؟".',
  ].join('\n'),
  hard: [
    'DIFFICULTY = HARD:',
    '- Deep multi-step or complex scenario question (26–42 words) grounded in the source with subtle, realistic distractors, ending with "?" or "؟".',
  ].join('\n'),
};

function detectEffectiveLanguage(
  selectedLang: Language,
  sourceText: string,
  fallbackQuestionsText: string,
): Language {
  const sample = `${sourceText.slice(0, 1200)} ${fallbackQuestionsText.slice(0, 600)}`;
  const arabicChars = (sample.match(/[\u0600-\u06FF]/g) ?? []).length;
  const latinChars = (sample.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;

  if (arabicChars >= 15 && arabicChars >= latinChars * 0.4) {
    return 'ar';
  }
  return selectedLang;
}

function hasArabicScript(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

function tokenOverlapRatio(a: string, b: string): number {
  const clean = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2),
    );
  const setA = clean(a);
  const setB = clean(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const w of setA) {
    if (setB.has(w)) shared++;
  }
  return shared / Math.min(setA.size, setB.size);
}

export async function calibrateQuizWithMlAndAi(params: {
  slots: CalibrationSlotTarget[];
  language: Language;
  aiProfile?: AIProfile;
  tier?: PlanTier;
  onPhaseChange?: (phase: 'generating' | 'verifying' | 'refining') => void;
}): Promise<{
  calibratedBySlot: Record<number, Question>;
  mlResultsByQuestionId: Record<string, BloomClassificationItem>;
}> {
  const { slots, language, aiProfile, tier, onPhaseChange } = params;
  if (slots.length === 0) {
    return { calibratedBySlot: {}, mlResultsByQuestionId: {} };
  }

  const calibratedBySlot: Record<number, Question> = {};
  const mlResultsByQuestionId: Record<string, BloomClassificationItem> = {};
  const bestFallbackBySlot: Record<
    number,
    { question: Question; ml: BloomClassificationItem; score: number }
  > = {};
  const feedbackBySlot: Record<number, string> = {};
  const acceptedTexts: string[] = [];

  const primarySourceText = slots[0]?.sourceContent?.trim() ?? '';
  const primarySourceImage = slots[0]?.sourceImage;
  const existingQuestionsSample = slots
    .map((s) => s.sourceQuestion.text)
    .join(' ');
  const effectiveLang = detectEffectiveLanguage(
    language,
    primarySourceText,
    existingQuestionsSample,
  );

  const languageRule =
    effectiveLang === 'ar'
      ? 'CRITICAL LANGUAGE RULE: Write EVERY question text, EVERY option, and EVERY explanation strictly in clear Arabic (العربية). Do NOT translate into English.'
      : effectiveLang === 'fr'
        ? 'CRITICAL LANGUAGE RULE: Write EVERY question text, EVERY option, and EVERY explanation strictly in French (Français).'
        : 'CRITICAL LANGUAGE RULE: Write EVERY question text, EVERY option, and EVERY explanation strictly in English.';

  const maxPasses = 4;

  for (let pass = 1; pass <= maxPasses; pass++) {
    const pendingSlots = slots.filter(
      (s) => calibratedBySlot[s.slotIndex] === undefined,
    );
    if (pendingSlots.length === 0) break;

    onPhaseChange?.(pass === 1 ? 'generating' : 'refining');

    const slotSpecs = pendingSlots
      .map((s, idx) => {
        const fb = feedbackBySlot[s.slotIndex]
          ? `\n   ⚠️ REJECTION FEEDBACK: ${feedbackBySlot[s.slotIndex]}`
          : '';
        return [
          `QUESTION ${idx + 1} (Invent a brand-new question directly from the source text/file):`,
          `   - ${ML_BLOOM_SOURCE_DIRECTIVES[s.targetBloom]}`,
          `   - ${ML_DIFFICULTY_SOURCE_DIRECTIVES[s.targetDifficulty]}${fb}`,
        ].join('\n');
      })
      .join('\n\n');

    const sourceBlock = primarySourceText
      ? `--- SOURCE TEXT / EXTRACTED FILE CONTENT ---\n${primarySourceText.slice(0, 18000)}`
      : primarySourceImage
        ? '--- SOURCE MATERIAL: Use the attached image/file as the source of truth ---'
        : `--- FALLBACK TOPICS ---\n${pendingSlots
            .map((s, i) => `${i + 1}. ${s.sourceQuestion.text}`)
            .join('\n')}`;

    const promptText = [
      languageRule,
      `Generate ${pendingSlots.length} BRAND-NEW, ORIGINAL multiple-choice questions directly from the source material below.`,
      `MANDATORY RULES:`,
      `1. ${languageRule}`,
      `2. Build completely fresh questions from the source text/file—DO NOT merely rephrase or copy old questions.`,
      `3. Every question must test a distinct part/idea from the source with zero duplicates.`,
      `4. Output EXACTLY ${pendingSlots.length} questions in exact order (1..${pendingSlots.length}), each with 4 options and a brief explanation.`,
      `\n${slotSpecs}\n\n${sourceBlock}`,
    ].join('\n');

    const genRes = await generateQuizWithCloudflare(
      promptText,
      {
        ...defaultSettings,
        count: pendingSlots.length,
        language: effectiveLang,
        difficulty: pendingSlots.every(
          (s) => s.targetDifficulty === pendingSlots[0].targetDifficulty,
        )
          ? pendingSlots[0].targetDifficulty
          : 'mixed',
        type: 'mcq',
        optionsCount: 4,
        audience: 'university',
        style: 'exam',
        explanations: 'brief',
      },
      {
        ...(primarySourceImage ? { image: primarySourceImage } : {}),
        aiProfile,
        tier,
      },
    );

    if (!genRes.questions.length) continue;

    onPhaseChange?.('verifying');

    const mlBatch = await classifyQuestions(
      genRes.questions.map((q) => q.text),
    );

    pendingSlots.forEach((slot, idx) => {
      const candidate = genRes.questions[idx];
      const ml = mlBatch.items[idx];
      if (!candidate || !ml) return;

      if (effectiveLang === 'ar' && !hasArabicScript(candidate.text)) {
        feedbackBySlot[slot.slotIndex] =
          'Wrong language! The question and options MUST be written in Arabic (العربية), not English.';
        return;
      }

      const isDup = acceptedTexts.some(
        (t) => tokenOverlapRatio(t, candidate.text) >= 0.65,
      );
      if (isDup) {
        feedbackBySlot[slot.slotIndex] =
          'This question duplicated another generated question. Pick another concept or detail from the source material.';
        return;
      }

      const bloomOk = ml.bloom === slot.targetBloom;
      const diffOk = ml.difficulty === slot.targetDifficulty;
      const score = (bloomOk ? 2 : 0) + (diffOk ? 1 : 0);

      if (bloomOk && diffOk) {
        calibratedBySlot[slot.slotIndex] = {
          ...candidate,
          difficulty: slot.targetDifficulty,
        };
        mlResultsByQuestionId[candidate.id] = ml;
        acceptedTexts.push(candidate.text);
      } else {
        feedbackBySlot[slot.slotIndex] =
          `ML classified it as [Bloom: ${ml.bloom}, Difficulty: ${ml.difficulty}], expected [Bloom: ${slot.targetBloom}, Difficulty: ${slot.targetDifficulty}]. Keep the question in ${effectiveLang === 'ar' ? 'Arabic' : effectiveLang} and adjust its depth/structure from the source.`;

        const prevBest = bestFallbackBySlot[slot.slotIndex];
        if (!prevBest || score > prevBest.score) {
          bestFallbackBySlot[slot.slotIndex] = { question: candidate, ml, score };
        }
      }
    });
  }

  for (const slot of slots) {
    if (!calibratedBySlot[slot.slotIndex]) {
      const best = bestFallbackBySlot[slot.slotIndex];
      if (
        best &&
        (effectiveLang !== 'ar' || hasArabicScript(best.question.text)) &&
        !acceptedTexts.some(
          (t) => tokenOverlapRatio(t, best.question.text) >= 0.65,
        )
      ) {
        calibratedBySlot[slot.slotIndex] = {
          ...best.question,
          difficulty:
            (best.ml.difficulty as 'easy' | 'medium' | 'hard') ??
            slot.targetDifficulty,
        };
        mlResultsByQuestionId[best.question.id] = best.ml;
        acceptedTexts.push(best.question.text);
      } else {
        calibratedBySlot[slot.slotIndex] = {
          ...slot.sourceQuestion,
          difficulty: slot.targetDifficulty,
        };
      }
    }
  }

  return { calibratedBySlot, mlResultsByQuestionId };
}