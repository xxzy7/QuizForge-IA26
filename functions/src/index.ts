import { onCall, HttpsError } from "firebase-functions/v2/https";
import { setGlobalOptions } from "firebase-functions/v2";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { routeAiTask } from "./ai/router.js";
import { generateQuizInputSchema } from "./ai/tasks/generateQuiz.js";

initializeApp();
setGlobalOptions({ region: "europe-west1", maxInstances: 10 });

export const health = onCall(() => ({
  ok: true,
  service: "quizforge-functions",
  version: 1
}));

export const generateQuiz = onCall(
  { enforceAppCheck: false, timeoutSeconds: 120, memory: "512MiB" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Sign in before generating a quiz.");
    }

    // Resolve user token server-side; never trust a user ID sent in payload.
    await getAuth().getUser(request.auth.uid);

    const parsed = generateQuizInputSchema.safeParse(request.data);
    if (!parsed.success) {
      throw new HttpsError("invalid-argument", "Invalid quiz generation request.", parsed.error.flatten());
    }

    try {
      return await routeAiTask({
        task: "generateQuiz",
        uid: request.auth.uid,
        input: parsed.data
      });
    } catch (error) {
      console.error("generateQuiz failed", {
        uid: request.auth.uid,
        message: error instanceof Error ? error.message : "unknown error"
      });
      throw new HttpsError("internal", "Quiz generation failed. Please try again.");
    }
  }
);
