export type AiTaskName = "generateQuiz" | "validateQuestions" | "explainAnswers";

export interface AiTaskContext {
  uid: string;
  task: AiTaskName;
  input: unknown;
}

export interface AiProvider {
  readonly id: string;
  generate(context: AiTaskContext): Promise<unknown>;
}

export interface ProviderHealth {
  available: boolean;
  estimatedCostUsd?: number;
  qualityTier?: "standard" | "high";
}
