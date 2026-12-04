import { z } from "zod";

export const generateQuizInputSchema = z.object({
  sourceText: z.string().trim().min(20).max(120_000),
  count: z.number().int().min(1).max(100).default(10),
  difficulty: z.enum(["easy", "medium", "hard", "mixed"]).default("medium"),
  type: z.enum(["mcq", "truefalse", "multiselect", "mixed"]).default("mcq"),
  optionsCount: z.union([z.literal(3), z.literal(4), z.literal(5)]).default(4),
  language: z.enum(["auto", "en", "fr", "ar"]).default("auto"),
  audience: z.string().trim().min(1).max(80).default("university"),
  style: z.string().trim().min(1).max(80).default("mixed"),
  explanations: z.enum(["none", "brief", "detailed"]).default("brief"),
  coverage: z.enum(["concepts", "distribute", "sections"]).default("concepts")
});

export type GenerateQuizInput = z.infer<typeof generateQuizInputSchema>;
