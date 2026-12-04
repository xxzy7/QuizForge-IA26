interface Env {
  // 1. المزود الأساسي (Groq)
  GROQ_API_KEY?: string;

  // 2. مفاتيح Coarena الثلاثة المنفصلة (كل مفتاح لنموذج مستقل)
  COARENA_KEY_1?: string; // key1 -> gemini-3-8-flash
  COARENA_KEY_2?: string; // key2 -> gpt-6-luna
  COARENA_KEY_3?: string; // key3 -> deepseek-v4-1-flash-1017

  // 3. الخانات المتبقية لإكمال 10 APIs مستقبلاً
  API_KEY_5?: string;
  API_KEY_6?: string;
  API_KEY_7?: string;
  API_KEY_8?: string;
  API_KEY_9?: string;
  API_KEY_10?: string;
}

type QuestionType = "mcq" | "truefalse" | "multiselect" | "fillblank";

interface AIProfile {
  role?: "student" | "teacher" | "self_learner";
  educationLevel?: string;
  fieldOfStudy?: string;
  learningGoal?: string;
  weakAreas?: string;
}

interface Question {
  question: string;
  options?: string[];
  correctAnswer?: string;
  correctAnswers?: string[];
  answer?: string;
  explanation?: string;
  difficulty?: "easy" | "medium" | "hard";
  type?: QuestionType;
}

interface StudySummary {
  overview: string;
  keyPoints: string[];
  terms?: Array<{ term: string; definition: string }>;
}

interface ExamBlueprint {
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

interface QuizRequest {
  action?: "generate" | "tutor" | "ocr";
  ocrDraftText?: string;
  // حقول التوليد وحزمة المراجعة
  text?: string;
  imageBase64?: string;
  mimeType?: string;
  count?: number;
  language?: string;
  difficulty?: string;
  type?: string;
  optionsCount?: number;
  audience?: string;
  style?: string;
  explanations?: string;
  showAnswers?: string;
  coverage?: string;
  preferredProviderId?: string;
  aiProfile?: AIProfile;
  tier?: "guest" | "free" | "pro";
  includeSummary?: boolean;
  // حقل بصمة الأستاذ وتوزيع المسائل الحسابية/النظرية (Exam Predictor)
  examBlueprint?: ExamBlueprint;
  // حقول المعلم الذكي (AI Tutor)
  question?: string;
  options?: string[];
  correctAnswer?: string;
  userAnswer?: string;
}

interface ProviderConfig {
  id: string;
  name: string;
  endpoint: string;
  apiKey?: string;
  model: string;
  supportsVision: boolean;
  supportsJsonMode: boolean;
}

interface AIProviderResponse {
  questions?: Question[];
  language?: string;
  providerId: string;
  providerName: string;
  modelUsed: string;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const PINNED_LAST_REGEX =
  /^(all of the above|none of the above|both a and b|toutes ces réponses|aucune de ces réponses|جميع ما سبق|كل ما سبق|لا شيء مما سبق|كل الإجابات صحيحة|لا توجد إجابة صحيحة)$/i;

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: corsHeaders,
  });
}

function normalize(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function stripOptionPrefix(opt: string): string {
  return opt.replace(/^\s*(?:[A-Ea-e]|[أ-هـ1-5])\s*[\)\.\-\:]\s+/, "").trim();
}

function applySmartBalancedShuffle(questions: Question[]): Question[] {
  const singleChoiceIndices: number[] = [];
  questions.forEach((q, idx) => {
    if (
      (q.type === "mcq" || q.type === "fillblank") &&
      Array.isArray(q.options) &&
      q.options.length >= 2
    ) {
      singleChoiceIndices.push(idx);
    }
  });

  // بناء جدول مواضع مستهدفة متوازن (0, 1, 2, 3...) ومخلوط دون تكرار متتالي ممل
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

  return questions.map((q) => {
    if (q.type === "truefalse" || !q.options || q.options.length < 2) {
      return q;
    }

    // فصل الخيارات المثبتة في الأخير (مثل "جميع ما سبق") عن الخيارات القابلة للخلط
    const pinnedLast: string[] = [];
    const movable: string[] = [];
    for (const opt of q.options) {
      if (PINNED_LAST_REGEX.test(opt.trim())) {
        pinnedLast.push(opt);
      } else {
        movable.push(opt);
      }
    }

    // خلط الخيارات القابلة للتحريك (Fisher-Yates)
    for (let i = movable.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [movable[i], movable[j]] = [movable[j], movable[i]];
    }

    // في حالة MCQ و Fill-in-the-Blank: وضع الإجابة الصحيحة في الموضع المتوازن المستهدف
    if (
      (q.type === "mcq" || q.type === "fillblank") &&
      q.correctAnswer &&
      movable.length >= 2
    ) {
      const targetSlot = targetSlots[cursor++] % movable.length;
      const currentCorrectIdx = movable.findIndex(
        (opt) => normalize(opt) === normalize(q.correctAnswer!),
      );
      if (currentCorrectIdx !== -1 && currentCorrectIdx !== targetSlot) {
        [movable[currentCorrectIdx], movable[targetSlot]] = [
          movable[targetSlot],
          movable[currentCorrectIdx],
        ];
      }
    }

    return {
      ...q,
      options: [...movable, ...pinnedLast],
    };
  });
}

// مصفوفة الـ 10 APIs: كل مزود معزول بمفتاحه الخاص تماماً
function getProvidersPool(env: Env): ProviderConfig[] {
  const allProviders: ProviderConfig[] = [
    {
      id: "api_1",
      name: "Groq Primary",
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
      apiKey: env.GROQ_API_KEY,
      model: "openai/gpt-oss-120b",
      supportsVision: false,
      supportsJsonMode: true,
    },
    {
      id: "api_2",
      name: "Coarena Key1 - Gemini 3.8 Flash",
      endpoint: "https://coarena.ai/api/v1/chat/completions",
      apiKey: env.COARENA_KEY_1,
      model: "gemini-3-8-flash",
      supportsVision: true,
      supportsJsonMode: false,
    },
    {
      id: "api_3",
      name: "Coarena Key2 - GPT-6 Luna",
      endpoint: "https://coarena.ai/api/v1/chat/completions",
      apiKey: env.COARENA_KEY_2,
      model: "gpt-6-luna",
      supportsVision: true,
      supportsJsonMode: false,
    },
    {
      id: "api_4",
      name: "Coarena Key3 - DeepSeek V4.1 Flash",
      endpoint: "https://coarena.ai/api/v1/chat/completions",
      apiKey: env.COARENA_KEY_3,
      model: "deepseek-v4-1-flash-1017",
      supportsVision: true,
      supportsJsonMode: false,
    },
    {
      id: "api_5",
      name: "Groq Backup (Llama 3.3 70B)",
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
      apiKey: env.API_KEY_5,
      model: "llama-3.3-70b-versatile",
      supportsVision: false,
      supportsJsonMode: true,
    },
    {
      id: "api_6",
      name: "OpenRouter",
      endpoint: "https://openrouter.ai/api/v1/chat/completions",
      apiKey: env.API_KEY_6,
      model: "google/gemini-2.5-flash",
      supportsVision: true,
      supportsJsonMode: true,
    },
    {
      id: "api_7",
      name: "Together AI",
      endpoint: "https://api.together.xyz/v1/chat/completions",
      apiKey: env.API_KEY_7,
      model: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
      supportsVision: false,
      supportsJsonMode: true,
    },
    {
      id: "api_8",
      name: "Mistral AI",
      endpoint: "https://api.mistral.ai/v1/chat/completions",
      apiKey: env.API_KEY_8,
      model: "pixtral-12b-2409",
      supportsVision: true,
      supportsJsonMode: true,
    },
    {
      id: "api_9",
      name: "Cerebras",
      endpoint: "https://api.cerebras.ai/v1/chat/completions",
      apiKey: env.API_KEY_9,
      model: "llama-3.3-70b",
      supportsVision: false,
      supportsJsonMode: true,
    },
    {
      id: "api_10",
      name: "OpenAI / Custom Provider 10",
      endpoint: "https://api.openai.com/v1/chat/completions",
      apiKey: env.API_KEY_10,
      model: "gpt-4o-mini",
      supportsVision: true,
      supportsJsonMode: true,
    },
  ];

  return allProviders.filter((p) => Boolean(p.apiKey && p.apiKey.trim().length > 0));
}

function formatProfileSection(aiProfile?: AIProfile): string {
  const profileLines: string[] = [];
  if (aiProfile) {
    if (aiProfile.role) profileLines.push(`- Role: ${aiProfile.role}`);
    if (aiProfile.educationLevel) profileLines.push(`- Education level: ${aiProfile.educationLevel}`);
    if (aiProfile.fieldOfStudy) profileLines.push(`- Field / Major: ${aiProfile.fieldOfStudy}`);
    if (aiProfile.learningGoal) profileLines.push(`- Learning goal: ${aiProfile.learningGoal}`);
    if (aiProfile.weakAreas) profileLines.push(`- Focus / Weak areas to emphasize: ${aiProfile.weakAreas}`);
  }
  return profileLines.length
    ? `\nPERSONALIZED LEARNER PROFILE (adapt depth, terminology, and focus specifically to this learner):\n${profileLines.join("\n")}\n`
    : "";
}

function formatBlueprintSection(blueprint?: ExamBlueprint, batchCount?: number): string {
  if (!blueprint) return "";

  const totalOrig = Math.max(1, blueprint.appliedCount + blueprint.theoryCount);
  const ratio = blueprint.appliedRatio / 100;
  const targetCount = batchCount ?? totalOrig;
  const appliedQuota = Math.round(targetCount * ratio);
  const theoryQuota = Math.max(0, targetCount - appliedQuota);

  const chapterLines =
    blueprint.chaptersRanking && blueprint.chaptersRanking.length > 0
      ? blueprint.chaptersRanking
          .map(
            (c) =>
              `  * ${c.title}: ${c.probability}% exam probability${
                c.allocatedQuestions ? ` (~${c.allocatedQuestions} Qs)` : ""
              }${c.keyConcepts?.length ? ` | Focus: ${c.keyConcepts.slice(0, 5).join(", ")}` : ""}`,
          )
          .join("\n")
      : "";

  return `
=== PROFESSOR EXAM SIMULATION BLUEPRINT (MANDATORY OVERRIDE) ===
You are simulating a real university exam written by this specific professor.
1. STRICT QUOTA FOR THIS BATCH (${targetCount} QUESTIONS TOTAL):
   - COMPUTATIONAL / APPLIED PROBLEM-SOLVING: EXACTLY ${appliedQuota} questions (${blueprint.appliedRatio}%).
   - CONCEPTUAL / THEORETICAL: EXACTLY ${theoryQuota} questions (${100 - blueprint.appliedRatio}%).
2. RULES FOR THE ${appliedQuota} COMPUTATIONAL / APPLIED QUESTIONS:
   - EVERY question in this quota MUST require concrete numerical calculation, formula application, matrix/neuron output calculation, confusion-matrix metrics (Precision, Recall, F1, Accuracy from TP/FP/FN/TN), loss/gradient update, or quantitative TD-style problem solving.
   - Give concrete numerical inputs/parameters (like the TD exercises and past exams in the source) and ask for the exact calculated result.
   - DO NOT write "What is...", "Define...", or pure theory questions inside this ${appliedQuota}-question quota!
   - In "explanation", write the full step-by-step mathematical derivation and final numerical calculation.
3. RULES FOR THE ${theoryQuota} THEORETICAL QUESTIONS:
   - Focus on analytical distinctions, edge cases, and conceptual traps matching the professor's past exams.
4. PROFESSOR STYLE & FOCUS:
   - Dominant style: ${blueprint.dominantStyle || "applied_calculation"}
   - Solution depth: ${blueprint.solutionDepth || "detailed_step_by_step"}
   ${blueprint.focusTerms?.length ? `- Key recurring terms: ${blueprint.focusTerms.join(", ")}` : ""}
${chapterLines ? `5. CHAPTER PROBABILITY WEIGHTING:\n${chapterLines}` : ""}
=================================================================
`;
}

function buildPrompt(
  request: Required<
    Pick<
      QuizRequest,
      | "count"
      | "language"
      | "difficulty"
      | "type"
      | "optionsCount"
      | "audience"
      | "style"
      | "explanations"
      | "coverage"
    >
  >,
  text: string,
  hasImage: boolean,
  aiProfile?: AIProfile,
  batchNote?: string,
  examBlueprint?: ExamBlueprint,
): string {
  const typeInstructions: Record<string, string> = {
    mcq: `Create multiple-choice questions. Each question must have exactly ${request.optionsCount} distinct options, and exactly one correct answer. Return options, correctAnswer, and type="mcq".`,
    truefalse: `Create true/false questions. Use exactly two options in the selected language, representing True and False. Set correctAnswer to exactly one of those options. Return type="truefalse".`,
    multiselect: `Create multiple-select questions. Each question must have exactly ${request.optionsCount} distinct options and at least two correct options when the source supports this. Return correctAnswers as an array containing the exact correct option texts, and type="multiselect".`,
    fillblank: `Create fill-in-the-blank multiple-choice questions. Write a complete sentence with a meaningful blank represented by "____", and provide exactly ${request.optionsCount} distinct options (1 correct term/value that fits the blank and ${request.optionsCount - 1} plausible distractors). Return options (array of ${request.optionsCount} strings), correctAnswer (exact matching string from options), answer (same string), and type="fillblank".`,
    mixed: `Create a varied mixture of MCQ, true/false, multiple-select, and fill-in-the-blank questions. For fill-in-the-blank questions, include "____" in the sentence AND provide ${request.optionsCount} distinct options with correctAnswer. Respect the rules for each type. Include the actual type for every question.`,
  };

  const difficulty =
    request.difficulty === "mixed"
      ? "Mix easy, medium, and hard questions. Include the difficulty field for each question."
      : `All questions should be ${request.difficulty}.`;

  const explanationInstructions =
    request.explanations === "none"
      ? "Set explanation to an empty string."
      : request.explanations === "detailed"
        ? "Provide a detailed step-by-step explanation supported by the source formulas and concepts."
        : "Provide a brief explanation supported by the source.";

  const coverageInstructions: Record<string, string> = {
    concepts: "Prioritize the key concepts and most important information.",
    distribute: "Distribute questions as evenly as possible across the source text.",
    sections: "Cover the different sections and topics in the source as evenly as possible.",
  };

  const blueprintSection = formatBlueprintSection(examBlueprint, request.count);
  const groundingRule = examBlueprint
    ? `- Base all formulas, concepts, and problem templates on the provided ${hasImage ? "image and text" : "source text"} (Course chapters, TD exercises, and Past Exams). For computational questions, you may create fresh numerical values following the exact formulas and problem patterns found in the TD/Past Exams.`
    : `- Use only facts supported by the provided ${hasImage ? "image and text" : "source text"}.`;

  return `
You are QuizForge, an expert educational assessment generator.
${formatProfileSection(aiProfile)}
${blueprintSection}
SOURCE LANGUAGE / OUTPUT LANGUAGE:
${
  request.language === "Auto Detect"
    ? "Detect the source language and generate every question, option, answer, and explanation in that same language."
    : `Generate EVERYTHING in ${request.language}. This instruction is mandatory, even if the source text is written in another language.`
}

NUMBER OF QUESTIONS:
Generate exactly ${request.count} distinct questions if the source contains enough information. Do not stop early merely because a few questions are easier to create. If the source genuinely cannot support the requested number without repetition or inventing facts, return as many valid questions as it supports.
${batchNote ? `\nBATCH INSTRUCTIONS:\n${batchNote}\n` : ""}
QUESTION TYPE:
${typeInstructions[request.type] ?? typeInstructions.mcq}

DIFFICULTY:
${difficulty}

TARGET AUDIENCE:
Adapt vocabulary, complexity, and depth for: ${request.audience}.

QUESTION STYLE:
${request.style}. Follow this style while keeping questions clear and educational.

EXPLANATIONS:
${explanationInstructions}

SOURCE COVERAGE:
${coverageInstructions[request.coverage] ?? coverageInstructions.concepts}

GENERAL RULES:
${groundingRule}
- Every question must be complete, clear, and meaningful.
- Never invent unsupported theories or duplicate questions.
- Use the requested output language consistently.
- Randomize the position of the correct answer across options A, B, C, and D so it is not always the first option.
- Do NOT include letter prefixes like "A)" or "B)" inside option strings.
- Correct answers must match the answer data exactly.
- Include a difficulty field with "easy", "medium", or "hard".
- Include the actual question type in the type field.
- For MCQ, return ${request.optionsCount} options and correctAnswer.
- For true/false, return two localized options and correctAnswer.
- For multiple-select, return ${request.optionsCount} options and correctAnswers.
- For fill-in-the-blank, return a sentence with ____, ${request.optionsCount} distinct options, and correctAnswer (plus answer).
- Return valid JSON only, with no Markdown code blocks or additional text.

Required JSON structure:
{
  "language": "the output language",
  "questions": [
    {
      "question": "Complete question",
      "type": "mcq",
      "difficulty": "easy",
      "options": ["Option 1", "Option 2", "Option 3", "Option 4"],
      "correctAnswer": "Option 2",
      "correctAnswers": [],
      "answer": "",
      "explanation": "Step-by-step explanation supported by the source"
    }
  ]
}

${
  text
    ? `SOURCE TEXT:\n${text}`
    : "Analyze the attached image carefully to extract all educational concepts and generate questions."
}
`;
}

function buildSummaryPrompt(
  text: string,
  language: string,
  hasImage: boolean,
  aiProfile?: AIProfile,
): string {
  return `You are QuizForge Study Pack creator.
${formatProfileSection(aiProfile)}
OUTPUT LANGUAGE: ${
    language === "Auto Detect"
      ? "Detect and match the source language."
      : `Generate EVERYTHING in ${language}.`
  }

Create a structured, high-clarity study summary from the provided ${hasImage ? "image and text" : "source text"}.
Return valid JSON ONLY with no Markdown code blocks:
{
  "overview": "A concise 2-3 sentence executive summary of the material.",
  "keyPoints": ["Key takeaway 1", "Key takeaway 2", "Key takeaway 3", "Key takeaway 4", "Key takeaway 5"],
  "terms": [
    {"term": "Key Term 1", "definition": "Clear definition"},
    {"term": "Key Term 2", "definition": "Clear definition"}
  ]
}

${text ? `SOURCE TEXT:\n${text.slice(0, 18000)}` : "Analyze the attached image carefully."}`;
}

function buildTutorPrompt(body: QuizRequest): string {
  return `You are QuizForge AI Tutor, a patient and brilliant teacher.
${formatProfileSection(body.aiProfile)}
OUTPUT LANGUAGE: ${body.language || "Match the language of the question."}

QUESTION: ${body.question}
OPTIONS: ${(body.options ?? []).join(" | ")}
CORRECT ANSWER: ${body.correctAnswer || ""}
${body.userAnswer ? `STUDENT'S ANSWER: ${body.userAnswer}` : ""}

Explain this question clearly so the student deeply understands the concept.
Return valid JSON ONLY with no Markdown code blocks:
{
  "explanation": "Clear step-by-step explanation of why the correct answer is right.",
  "example": "A simple real-world or practical example to make the concept stick.",
  "whyOthersWrong": "Brief explanation of why the incorrect options (or student's mistake) are wrong."
}`;
}

function buildOcrPrompt(ocrDraftText?: string, language?: string): string {
  const hasDraft = Boolean(ocrDraftText && ocrDraftText.trim().length > 0);
  return `You are an ultra-accurate multilingual OCR and document transcription engine (Arabic, French, English, Math formulas, Tables).
${language && language !== "Auto Detect" ? `Expected primary language: ${language}.` : "Preserve the exact original language(s) in the image."}

TASK:
- Transcribe ALL readable text, headings, bullet points, tables, and mathematical formulas from the attached image with 100% fidelity.
- Do NOT summarize, translate, or omit anything.
${
  hasDraft
    ? `- Cross-verify against the local OCR draft below: fix broken Arabic/French letters, garbled formulas, or missing lines while keeping any text the draft captured accurately.\n\nLOCAL OCR DRAFT:\n${ocrDraftText!.slice(0, 6000)}`
    : ""
}

Return valid JSON ONLY without markdown blocks:
{"text":"full accurately transcribed text here"}`;
}

function validateQuestions(input: unknown): Question[] {
  if (!Array.isArray(input)) return [];

  const seen = new Set<string>();
  const result: Question[] = [];

  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;

    const item = raw as Question;
    const type = item.type ?? "mcq";

    if (typeof item.question !== "string" || !item.question.trim()) continue;

    const key = normalize(item.question);
    if (!key || seen.has(key)) continue;

    const options = Array.isArray(item.options)
      ? item.options
          .filter(
            (option): option is string =>
              typeof option === "string" && option.trim().length > 0,
          )
          .map((option) => stripOptionPrefix(option))
      : [];

    const normalizedOptions = options.map(normalize);

    if (new Set(normalizedOptions).size !== options.length) continue;

    if (type === "mcq" || type === "truefalse" || type === "multiselect") {
      if (options.length < 2) continue;
      if (type === "truefalse" && options.length !== 2) continue;

      if (
        type === "mcq" &&
        (typeof item.correctAnswer !== "string" ||
          !normalizedOptions.includes(
            normalize(stripOptionPrefix(item.correctAnswer)),
          ))
      )
        continue;

      if (type === "multiselect") {
        if (
          !Array.isArray(item.correctAnswers) ||
          item.correctAnswers.length === 0 ||
          !item.correctAnswers.every(
            (answer) =>
              typeof answer === "string" &&
              normalizedOptions.includes(normalize(stripOptionPrefix(answer))),
          )
        )
          continue;
      }

      if (
        type === "truefalse" &&
        (typeof item.correctAnswer !== "string" ||
          !normalizedOptions.includes(
            normalize(stripOptionPrefix(item.correctAnswer)),
          ))
      )
        continue;

      seen.add(key);

      result.push({
        question: item.question.trim(),
        type,
        difficulty: ["easy", "medium", "hard"].includes(item.difficulty ?? "")
          ? item.difficulty
          : "medium",
        options,
        ...(type === "multiselect"
          ? {
              correctAnswers: item.correctAnswers!.map(
                (answer) =>
                  options[
                    normalizedOptions.indexOf(
                      normalize(stripOptionPrefix(answer)),
                    )
                  ],
              ),
            }
          : {
              correctAnswer:
                options[
                  normalizedOptions.indexOf(
                    normalize(stripOptionPrefix(item.correctAnswer!)),
                  )
                ],
            }),
        explanation:
          typeof item.explanation === "string" ? item.explanation.trim() : "",
      });
    } else if (type === "fillblank") {
      const rawCorrect =
        typeof item.correctAnswer === "string" && item.correctAnswer.trim()
          ? item.correctAnswer
          : typeof item.answer === "string" && item.answer.trim()
            ? item.answer
            : "";

      if (!rawCorrect.trim()) continue;

      if (options.length >= 2) {
        const idx = normalizedOptions.indexOf(
          normalize(stripOptionPrefix(rawCorrect)),
        );
        if (idx === -1) continue;

        seen.add(key);
        result.push({
          question: item.question.trim(),
          type: "fillblank",
          difficulty: ["easy", "medium", "hard"].includes(item.difficulty ?? "")
            ? item.difficulty
            : "medium",
          options,
          correctAnswer: options[idx],
          answer: options[idx],
          explanation:
            typeof item.explanation === "string" ? item.explanation.trim() : "",
        });
      } else {
        seen.add(key);
        const cleanAns = stripOptionPrefix(rawCorrect);
        result.push({
          question: item.question.trim(),
          type: "fillblank",
          difficulty: ["easy", "medium", "hard"].includes(item.difficulty ?? "")
            ? item.difficulty
            : "medium",
          answer: cleanAns,
          correctAnswer: cleanAns,
          explanation:
            typeof item.explanation === "string" ? item.explanation.trim() : "",
        });
      }
    }
  }

  return applySmartBalancedShuffle(result);
}

function extractCleanJson<T = { questions?: Question[]; language?: string }>(
  rawOutput: string,
): T {
  const cleaned = rawOutput
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error("Invalid JSON output from model");
  }
}

async function callProviderJson<T>(
  provider: ProviderConfig,
  prompt: string,
  image?: { base64: string; mimeType: string },
  maxTokens = 7000,
): Promise<T> {
  const userContent: unknown = image
    ? [
        { type: "text", text: prompt },
        {
          type: "image_url",
          image_url: {
            url: image.base64.startsWith("data:")
              ? image.base64
              : `data:${image.mimeType};base64,${image.base64}`,
          },
        },
      ]
    : prompt;

  const payload: Record<string, unknown> = {
    model: provider.model,
    temperature: 0.25,
    max_tokens: maxTokens,
    messages: [
      {
        role: "system",
        content:
          "You generate accurate educational content and quantitative university exam problems. Follow the requested language and question quotas strictly. Return valid JSON only without markdown blocks.",
      },
      {
        role: "user",
        content: userContent,
      },
    ],
  };

  if (provider.supportsJsonMode) {
    payload.response_format = { type: "json_object" };
  }

  const response = await fetch(provider.endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${provider.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(
      `[${provider.name}] HTTP ${response.status}: ${details.slice(0, 200)}`,
    );
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };

  const output = data.choices?.[0]?.message?.content;
  if (!output) {
    throw new Error(`[${provider.name}] Empty response.`);
  }

  return extractCleanJson<T>(output);
}

async function runJsonWithFallback<T>(
  candidateProviders: ProviderConfig[],
  startIndex: number,
  prompt: string,
  imagePayload?: { base64: string; mimeType: string },
  maxTokens = 2000,
): Promise<{ data: T; provider: ProviderConfig }> {
  let lastError: unknown;
  for (let i = 0; i < candidateProviders.length; i++) {
    const provider =
      candidateProviders[(startIndex + i) % candidateProviders.length];
    try {
      const data = await callProviderJson<T>(
        provider,
        prompt,
        imagePayload,
        maxTokens,
      );
      return { data, provider };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("All AI providers failed.");
}

async function runBatchWithFallback(
  candidateProviders: ProviderConfig[],
  startIndex: number,
  prompt: string,
  imagePayload?: { base64: string; mimeType: string },
): Promise<{ result: AIProviderResponse; attempts: number; errors: string[] }> {
  const errors: string[] = [];

  for (let i = 0; i < candidateProviders.length; i++) {
    const provider =
      candidateProviders[(startIndex + i) % candidateProviders.length];

    try {
      const parsed = await callProviderJson<{
        questions?: Question[];
        language?: string;
      }>(provider, prompt, imagePayload, 7000);
      const valid = validateQuestions(parsed.questions);
      if (valid.length === 0) {
        throw new Error(
          `[${provider.name}] Generated 0 valid questions after validation.`,
        );
      }
      return {
        result: {
          ...parsed,
          questions: valid,
          providerId: provider.id,
          providerName: provider.name,
          modelUsed: provider.model,
        },
        attempts: i,
        errors,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Provider ${provider.id} (${provider.name}) failed:`, msg);
      errors.push(msg);
    }
  }

  throw new Error(errors.join(" | ") || "All providers failed for this batch.");
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const activeProviders = getProvidersPool(env);

    if (request.method === "GET") {
      return json({
        service: "QuizForge AI Multi-API Engine",
        status: "running",
        totalConfiguredProviders: activeProviders.length,
        activeProviders: activeProviders.map((p) => ({
          id: p.id,
          name: p.name,
          model: p.model,
          supportsVision: p.supportsVision,
        })),
      });
    }

    if (request.method !== "POST") {
      return json({ error: "Use POST to generate questions." }, 405);
    }

    if (activeProviders.length === 0) {
      return json(
        {
          error:
            "No API keys configured. Please set GROQ_API_KEY, COARENA_KEY_1..3, or API_KEY_5..10.",
        },
        500,
      );
    }

    let body: QuizRequest;
    try {
      body = (await request.json()) as QuizRequest;
    } catch {
      return json({ error: "Invalid JSON request." }, 400);
    }

    // 1. مسار المعلم الذكي (AI Tutor)
    if (body.action === "tutor") {
      if (!body.question?.trim()) {
        return json({ error: "Question text is required." }, 400);
      }
      try {
        const prompt = buildTutorPrompt(body);
        const { data, provider } = await runJsonWithFallback<{
          explanation: string;
          example?: string;
          whyOthersWrong?: string;
        }>(activeProviders, 0, prompt, undefined, 1500);

        return json({
          explanation: data.explanation || "",
          example: data.example || "",
          whyOthersWrong: data.whyOthersWrong || "",
          provider: provider.name,
        });
      } catch (err) {
        return json(
          { error: err instanceof Error ? err.message : "AI Tutor failed." },
          502,
        );
      }
    }

    // 1.5 مسار القراءة البصرية والتحقق المتبادل (Vision OCR + Cross-Verification)
    if (body.action === "ocr") {
      if (!body.imageBase64) {
        return json({ error: "imageBase64 is required for OCR." }, 400);
      }
      let visionProviders = activeProviders.filter((p) => p.supportsVision);
      if (visionProviders.length === 0) {
        return json(
          { error: "No vision-capable API provider is configured." },
          400,
        );
      }
      if (body.preferredProviderId) {
        const pref = visionProviders.find((p) => p.id === body.preferredProviderId);
        if (pref) {
          visionProviders = [
            pref,
            ...visionProviders.filter((p) => p.id !== body.preferredProviderId),
          ];
        }
      }
      try {
        const prompt = buildOcrPrompt(body.ocrDraftText, body.language);
        const { data, provider } = await runJsonWithFallback<{ text: string }>(
          visionProviders,
          0,
          prompt,
          { base64: body.imageBase64, mimeType: body.mimeType || "image/jpeg" },
          4000,
        );
        return json({
          text: (data.text || "").trim(),
          provider: provider.name,
          model: provider.model,
        });
      } catch (err) {
        return json(
          { error: err instanceof Error ? err.message : "Vision OCR failed." },
          502,
        );
      }
    }

    // 2. مسار توليد الاختبارات (+ حزمة المراجعة Study Pack + بصمة الأستاذ examBlueprint)
    const text = body.text?.trim() || "";
    const hasImage = Boolean(body.imageBase64);
    const count = Math.floor(Number(body.count) || 5);
    const optionsCount = Number(body.optionsCount) || 4;

    if (!hasImage && text.length < 20) {
      return json(
        {
          error:
            "Please provide source text of at least 20 characters or attach an image.",
        },
        400,
      );
    }

    if (text.length > 80000) {
      return json(
        { error: "Source text is too long. Maximum is 80,000 characters." },
        400,
      );
    }

    if (count < 1 || count > 100) {
      return json(
        { error: "Choose between 1 and 100 questions per request." },
        400,
      );
    }

    if (![3, 4, 5].includes(optionsCount)) {
      return json({ error: "Answer options must be 3, 4, or 5." }, 400);
    }

    const allowedTypes = [
      "mcq",
      "truefalse",
      "multiselect",
      "fillblank",
      "mixed",
    ];
    const type = allowedTypes.includes(body.type ?? "") ? body.type! : "mcq";

    const baseSettings = {
      language: body.language?.trim() || "Auto Detect",
      difficulty: ["easy", "medium", "hard", "mixed"].includes(
        body.difficulty ?? "",
      )
        ? body.difficulty!
        : "medium",
      type,
      optionsCount,
      audience: body.audience?.trim() || "General",
      style: body.style?.trim() || "Clear and direct",
      explanations: ["none", "brief", "detailed"].includes(
        body.explanations ?? "",
      )
        ? body.explanations!
        : "brief",
      coverage: ["concepts", "distribute", "sections"].includes(
        body.coverage ?? "",
      )
        ? body.coverage!
        : "concepts",
    };

    const imagePayload = hasImage
      ? {
          base64: body.imageBase64!,
          mimeType: body.mimeType || "image/jpeg",
        }
      : undefined;

    let candidateProviders = hasImage
      ? activeProviders.filter((p) => p.supportsVision)
      : activeProviders;

    let useImageForGeneration = hasImage;
    if (candidateProviders.length === 0) {
      if (text.length >= 20) {
        candidateProviders = activeProviders;
        useImageForGeneration = false;
      } else {
        return json(
          {
            error:
              "No vision-capable API key is configured to process images (please add COARENA_KEY_1, COARENA_KEY_2, or COARENA_KEY_3).",
          },
          400,
        );
      }
    }

    if (body.preferredProviderId) {
      const preferred = candidateProviders.find(
        (p) => p.id === body.preferredProviderId,
      );
      if (preferred) {
        candidateProviders = [
          preferred,
          ...candidateProviders.filter((p) => p.id !== body.preferredProviderId),
        ];
      }
    }

    const runGenerationPass = async (
      providersToUse: ProviderConfig[],
      passImage?: { base64: string; mimeType: string },
    ) => {
      const batchSize = 20;
      const numBatches = Math.ceil(count / batchSize);
      const batchPromises = [];

      for (let b = 0; b < numBatches; b++) {
        const remaining = count - b * batchSize;
        const batchCount = Math.min(batchSize, remaining);

        let batchText = text;
        let batchNote: string | undefined;

        if (numBatches > 1) {
          if (text.length > 2500) {
            const chunkLen = Math.ceil(text.length / numBatches);
            const start = Math.max(0, b * chunkLen - 200);
            const end = Math.min(text.length, (b + 1) * chunkLen + 200);
            batchText = text.slice(start, end);
          }
          batchNote = `Batch ${b + 1} of ${numBatches}: Focus on unique facts, details, and angles distinct from other batches to avoid repeating questions.`;
        }

        const prompt = buildPrompt(
          { ...baseSettings, count: batchCount },
          batchText,
          Boolean(passImage),
          body.aiProfile,
          batchNote,
          body.examBlueprint,
        );

        batchPromises.push(
          runBatchWithFallback(providersToUse, b, prompt, passImage),
        );
      }

      const summaryPromise = body.includeSummary
        ? runJsonWithFallback<StudySummary>(
            providersToUse,
            numBatches % providersToUse.length,
            buildSummaryPrompt(
              text,
              baseSettings.language,
              Boolean(passImage),
              body.aiProfile,
            ),
            passImage,
            2000,
          ).catch(() => null)
        : Promise.resolve(null);

      const [settled, summaryRes] = await Promise.all([
        Promise.allSettled(batchPromises),
        summaryPromise,
      ]);

      const combinedQuestions: Question[] = [];
      const errorsLog: string[] = [];
      let primaryResult: AIProviderResponse | null = null;
      let totalAttempts = 0;

      for (const item of settled) {
        if (item.status === "fulfilled") {
          if (item.value.result.questions) {
            combinedQuestions.push(...item.value.result.questions);
          }
          if (!primaryResult) {
            primaryResult = item.value.result;
          }
          totalAttempts += item.value.attempts;
          errorsLog.push(...item.value.errors);
        } else {
          errorsLog.push(
            item.reason instanceof Error
              ? item.reason.message
              : String(item.reason),
          );
        }
      }

      return {
        validQuestions: validateQuestions(combinedQuestions).slice(0, count),
        primaryResult,
        totalAttempts,
        errorsLog,
        summaryRes,
      };
    };

    let pass = await runGenerationPass(
      candidateProviders,
      useImageForGeneration ? imagePayload : undefined,
    );

    if (
      (pass.validQuestions.length === 0 || !pass.primaryResult) &&
      useImageForGeneration &&
      text.length >= 20
    ) {
      const textFallbackProviders = activeProviders.filter(
        (p) => !candidateProviders.some((c) => c.id === p.id),
      );
      const fallbackPool =
        textFallbackProviders.length > 0 ? textFallbackProviders : activeProviders;
      const fallbackPass = await runGenerationPass(fallbackPool, undefined);
      if (fallbackPass.validQuestions.length > 0 && fallbackPass.primaryResult) {
        pass = {
          ...fallbackPass,
          totalAttempts: pass.totalAttempts + fallbackPass.totalAttempts + 1,
          errorsLog: [...pass.errorsLog, ...fallbackPass.errorsLog],
        };
      } else {
        pass.errorsLog.push(...fallbackPass.errorsLog);
      }
    }

    if (pass.validQuestions.length === 0 || !pass.primaryResult) {
      return json(
        {
          error:
            "All configured API providers failed or reached their rate limits.",
          failedProvidersCount: pass.errorsLog.length,
          details: pass.errorsLog,
        },
        502,
      );
    }

    const studySummary: StudySummary | undefined =
      pass.summaryRes?.data && typeof pass.summaryRes.data.overview === "string"
        ? {
            overview: pass.summaryRes.data.overview.trim(),
            keyPoints: Array.isArray(pass.summaryRes.data.keyPoints)
              ? pass.summaryRes.data.keyPoints.filter(
                  (x): x is string => typeof x === "string" && x.trim().length > 0,
                )
              : [],
            terms: Array.isArray(pass.summaryRes.data.terms)
              ? pass.summaryRes.data.terms.filter(
                  (t): t is { term: string; definition: string } =>
                    Boolean(
                      t &&
                        typeof t.term === "string" &&
                        typeof t.definition === "string",
                    ),
                )
              : [],
          }
        : undefined;

    return json({
      questions: pass.validQuestions,
      count: pass.validQuestions.length,
      requestedCount: count,
      language: pass.primaryResult.language ?? baseSettings.language,
      providerId: pass.primaryResult.providerId,
      provider: pass.primaryResult.providerName,
      model: pass.primaryResult.modelUsed,
      fallbackAttempts: pass.totalAttempts,
      ...(studySummary ? { studySummary } : {}),
    });
  },
} satisfies ExportedHandler<Env>;