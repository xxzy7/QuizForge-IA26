export type QuizId = string;
export type QuestionId = string;

export type Difficulty = 'easy' | 'medium' | 'hard';
export type QuestionType = 'mcq' | 'truefalse' | 'multiselect' | 'fillblank';
export type Language = 'en' | 'fr' | 'ar';

export interface AnswerOption {
  id: string;
  text: string;
  correct: boolean;
}

export interface Question {
  id: QuestionId;
  text: string;
  options: AnswerOption[];
  explanation?: string;
  source?: string;
  difficulty: Difficulty;
  type: QuestionType;
}

export interface Quiz {
  id: QuizId;
  title: string;
  questions: Question[];
  createdAt: number;
  updatedAt: number;
  sourceName?: string;
  sourceType?: 'text' | 'file';
  language: Language;
  folder?: string;
  pinned?: boolean;
  studySummary?: StudySummary;
  sourceContent?: string;
sourceImage?: { base64: string; mimeType: string };
}
export interface StudySummary {
  overview: string;
  keyPoints: string[];
  terms?: Array<{ term: string; definition: string }>;
}

export interface GenerationSettings {
  count: number;
  difficulty: Difficulty | 'mixed';
  type: QuestionType | 'mixed';
  optionsCount: 3 | 4 | 5;
  language: Language | 'auto';
  audience: string;
  style: string;
  explanations: 'none' | 'brief' | 'detailed';
  showAnswers: 'immediate' | 'end';
  coverage: 'concepts' | 'distribute' | 'sections';
}

export const defaultSettings: GenerationSettings = {
  count: 10,
  difficulty: 'medium',
  type: 'mcq',
  optionsCount: 4,
  language: 'auto',
  audience: 'university',
  style: 'mixed',
  explanations: 'brief',
  showAnswers: 'end',
  coverage: 'concepts',
};

export interface ExtractedDocument {
  name: string;
  type: string;
  size: number;
  text: string;
  pageCount?: number;
  method: 'text' | 'pdf' | 'docx' | 'ocr';
  imageBase64?: string;
  mimeType?: string;
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

export const TYPE_LABELS: Record<QuestionType, string> = {
  mcq: 'Multiple Choice',
  truefalse: 'True / False',
  multiselect: 'Multiple Select',
  fillblank: 'Fill in the Blank',
};
// --- SaaS Plans, User Profile & AI Personalization ---

export type PlanTier = 'guest' | 'free' | 'pro';

export interface AIProfile {
  role: 'student' | 'teacher' | 'self_learner';
  educationLevel: string; // مثال: بكالوريا، سنة ثانية طب، ثانوي...
  fieldOfStudy: string;   // مثال: علوم تجريبية، إعلام آلي، حقوق...
  learningGoal: string;   // مثال: التحضير للامتحانات النهائية، الفهم العميق...
  weakAreas?: string;     // نقاط الضعف أو المواضيع التي يريد التركيز عليها
}

export interface DefaultQuizPrefs {
  language?: Language | 'auto';
  difficulty?: Difficulty | 'mixed';
  type?: QuestionType | 'mixed';
  explanations?: 'none' | 'brief' | 'detailed';
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  score: number;
  total: number;
  percentage: number;
  durationSeconds: number;
  wrongQuestions?: string[];
  completedAt: number;
}

export interface UserProfileDoc {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  plan: 'free' | 'pro';
  usageMonth: string; // صيغة YYYY-MM لتصفير العداد تلقائياً كل شهر
  monthlyGenerations: number;
  aiProfile?: AIProfile;
  defaultPrefs?: DefaultQuizPrefs;
  recentAttempts?: QuizAttempt[];
  createdAt: number;
  updatedAt: number;
}

export interface PlanLimits {
  maxQuestionsPerRequest: number;
  maxGenerationsPerMonth: number; // Infinity للمشتركين
  maxSavedQuizzes: number;        // Infinity للمشتركين
  canUseAIProfile: boolean;
  canSyncCloud: boolean;
  canExportDocx: boolean;
  canSharePublicLink: boolean;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  guest: {
    maxQuestionsPerRequest: 10,
    maxGenerationsPerMonth: 5,
    maxSavedQuizzes: 5,
    canUseAIProfile: false,
    canSyncCloud: false,
    canExportDocx: false,
    canSharePublicLink: false,
  },
  free: {
    maxQuestionsPerRequest: 20,
    maxGenerationsPerMonth: 25,
    maxSavedQuizzes: 50,
    canUseAIProfile: true,
    canSyncCloud: true,
    canExportDocx: true,
    canSharePublicLink: false,
  },
  pro: {
    maxQuestionsPerRequest: 100,
    maxGenerationsPerMonth: Infinity,
    maxSavedQuizzes: Infinity,
    canUseAIProfile: true,
    canSyncCloud: true,
    canExportDocx: true,
    canSharePublicLink: true,
  },
};