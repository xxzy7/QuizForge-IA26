import type { AiTaskContext } from "./provider.interface.js";

/**
 * Central AI routing entry point.
 * Provider selection, cost controls, retries and telemetry belong here.
 * This starter deliberately fails closed until a real provider is configured.
 */
export async function routeAiTask(_context: AiTaskContext): Promise<never> {
  // Next implementation step: register provider adapters and select by task,
  // language, quality policy, budget and availability.
  throw new Error("No AI provider is configured yet.");
}
