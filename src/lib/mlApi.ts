const ML_API_URL = (
  (import.meta.env.VITE_ML_API_URL as string | undefined) ||
  'http://127.0.0.1:8000'
).replace(/\/+$/, '');

export interface ReadinessInput {
  attempts_count: number;
  avg_score: number;
  best_score: number;
  recent_trend: number;
  avg_sec_per_q: number;
  streak_days: number;
  mistakes_ratio: number;
  hard_q_ratio: number;
}

export interface ReadinessPrediction {
  readiness_pct: number;
  predicted_grade_20: number;
  confidence_range_20?: [number, number]; // مضاف من Engine 2 V18
  level: 'ready' | 'almost_ready' | 'needs_practice';
  recommended_difficulty: 'easy' | 'medium' | 'hard';
}

export type BloomLevel6 =
  | 'remember'
  | 'understand'
  | 'apply'
  | 'analyze'
  | 'evaluate'
  | 'create';

export interface BloomClassificationItem {
  index: number;
  bloom: BloomLevel6;
  difficulty: 'easy' | 'medium' | 'hard';
  confidence: number;
}

export interface BloomClassificationResult {
  total: number;
  bloom_distribution: Record<BloomLevel6, number>;
  difficulty_distribution: Record<'easy' | 'medium' | 'hard', number>;
  items: BloomClassificationItem[];
}

export interface LessonMatchResult {
  match_probability: number;
  match_percentage: number;
  is_matched: boolean;
}

export interface AnomalySubmissionInput {
  id: string;
  student_name: string;
  total_questions: number;
  percentage: number;
  duration_seconds: number;
  tab_switches?: number;
  away_seconds?: number;
  screenshot_attempts?: number;
  copy_attempts?: number;
}

export interface AnomalyItemResult {
  id: string;
  student_name: string;
  is_suspicious: boolean;
  reason: string;
  sec_per_question: number;
  trust_score: number;
}

export interface AnomalyDetectionResult {
  results: AnomalyItemResult[];
  flagged_count: number;
}

export interface ChapterMaterial {
  title: string;
  content: string;
}

export interface ChapterProbability {
  title: string;
  probability: number;
  priority: 'high' | 'medium' | 'low';
  matched_exercises_count: number;
  key_concepts: string[];
}

export interface TeacherStyleProfile {
  dominant_style: 'applied_calculation' | 'analytical_proof' | 'conceptual_theory';
  practical_ratio: number;
  theory_ratio: number;
  solution_depth: 'detailed_step_by_step' | 'concise_direct' | 'not_provided';
  avg_solution_words: number;
  top_focus_terms: string[];
}

export interface ExamPredictionResult {
  engine_used?: string;
  chapters_ranking: ChapterProbability[];
  teacher_style: TeacherStyleProfile;
  total_exercises_analyzed: number;
  total_solutions_analyzed: number;
  llm_prompt_context: string;
}

async function postML<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${ML_API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    let detail = `ML API error (${res.status})`;
    try {
      const errJson = (await res.json()) as { detail?: string };
      if (errJson.detail) detail = errJson.detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }

  return (await res.json()) as T;
}

// Engine 1: مطابقة السؤال بالدرس
export function matchLessonQuestion(
  lessonText: string,
  questionText: string,
): Promise<LessonMatchResult> {
  return postML<LessonMatchResult>('/match-lesson-question', {
    lesson_text: lessonText,
    question_text: questionText,
  });
}

// Engine 2 (V18): التنبؤ بالجاهزية والنقطة من 20
export function predictReadiness(input: ReadinessInput): Promise<ReadinessPrediction> {
  return postML<ReadinessPrediction>('/predict-readiness', input);
}

// Engine 4 (V18): تصنيف الأسئلة (Bloom-6 & Difficulty-3)
export function classifyQuestions(questions: string[]): Promise<BloomClassificationResult> {
  return postML<BloomClassificationResult>('/classify-questions', { questions });
}

// Engine 3 (ResVAE V11): كشف الغش والسلوك الشاذ
export function detectClassroomAnomalies(
  submissions: AnomalySubmissionInput[],
): Promise<AnomalyDetectionResult> {
  return postML<AnomalyDetectionResult>('/detect-anomalies', { submissions });
}

// تحليل المادة وتوقع الامتحان
export function predictExam(params: {
  chapters: ChapterMaterial[];
  exercises_text: string;
  solutions_text?: string;
  past_exams_text?: string;
}): Promise<ExamPredictionResult> {
  return postML<ExamPredictionResult>('/predict-exam', {
    chapters: params.chapters,
    exercises_text: params.exercises_text,
    solutions_text: params.solutions_text ?? '',
    past_exams_text: params.past_exams_text ?? '',
  });
}

export interface LocalOcrResult {
  text: string;
  page_count: number;
  method: string;
  confidence: number;
  low_confidence_pages: number[];
  needs_vision_verify: boolean;
}

export interface VerifyOcrResult {
  verified_text: string;
  agreement_pct: number;
  ocr_quality?: number;
  vision_quality?: number;
  winner: 'vision_api' | 'local_ocr' | 'none';
  status: string;
}

export async function extractWithLocalOcr(
  file: File,
  langHint = 'ara+fra+eng',
  timeoutMs = 25000,
): Promise<LocalOcrResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const form = new FormData();
    form.append('file', file);
    form.append('lang_hint', langHint);

    const res = await fetch(`${ML_API_URL}/extract-ocr`, {
      method: 'POST',
      body: form,
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Local OCR HTTP ${res.status}`);
    return (await res.json()) as LocalOcrResult;
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyOcrTexts(params: {
  ocr_text: string;
  vision_text: string;
  ocr_confidence?: number;
}): Promise<VerifyOcrResult> {
  return postML<VerifyOcrResult>('/verify-ocr', {
    ocr_text: params.ocr_text,
    vision_text: params.vision_text,
    ocr_confidence: params.ocr_confidence ?? 0,
  });
}