import { InvalidPlanError } from "./invalid-plan.error.ts";
import type { PlanAction, Planner } from "./planner.ts";
import { parseAction } from "./steps.ts";

export interface ModelCompletion {
  complete(prompt: string): Promise<string>;
}

export class ModelPlanner implements Planner {
  private readonly completion: ModelCompletion;

  constructor(completion: ModelCompletion) {
    this.completion = completion;
  }

  async plan(url: string): Promise<readonly PlanAction[]> {
    const raw = await this.completion.complete(
      `Plan browser actions for ${url}. Reply with JSON {"actions":[{"type":"navigate","url":"..."},{"type":"click","selector":"..."},{"type":"fill","selector":"...","value":"..."},{"type":"capture"}]}`,
    );
    return parsePlan(raw);
  }
}

export function parsePlan(raw: string): PlanAction[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new InvalidPlanError("Plan must be JSON");
  }

  if (!isRecord(parsed) || !Array.isArray(parsed.actions)) {
    throw new InvalidPlanError("Plan must include actions");
  }

  return parsed.actions.map(parseAction);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
