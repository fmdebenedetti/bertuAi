import { InvalidPlanError } from "./invalid-plan.error.ts";
import type { PageStep, PlanAction } from "./planner.ts";

export function parseSteps(value: unknown): PageStep[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new InvalidPlanError("Steps must be a list");
  }

  return value.map((step) => {
    const action = parseAction(step);
    if (action.type !== "click" && action.type !== "fill") {
      throw new InvalidPlanError("Steps can click or fill");
    }
    return action;
  });
}

export function parseAction(value: unknown): PlanAction {
  if (!isRecord(value) || typeof value.type !== "string") {
    throw new InvalidPlanError("Action type is missing");
  }

  if (value.type === "navigate") {
    if (typeof value.url !== "string" || value.url.trim() === "") {
      throw new InvalidPlanError("Navigate action requires a url");
    }
    return { type: "navigate", url: value.url };
  }

  if (value.type === "click") {
    return { type: "click", selector: requiredSelector(value.selector, "Click") };
  }

  if (value.type === "fill") {
    if (typeof value.value !== "string") {
      throw new InvalidPlanError("Fill action requires a value");
    }
    return {
      type: "fill",
      selector: requiredSelector(value.selector, "Fill"),
      value: value.value,
    };
  }

  if (value.type === "capture") {
    return { type: "capture" };
  }

  throw new InvalidPlanError(`Unknown action ${value.type}`);
}

export function insertSteps(
  actions: readonly PlanAction[],
  steps: readonly PageStep[],
): PlanAction[] {
  const captureAt = actions.findIndex((action) => action.type === "capture");
  if (captureAt === -1) {
    return [...actions, ...steps];
  }
  return [...actions.slice(0, captureAt), ...steps, ...actions.slice(captureAt)];
}

function requiredSelector(value: unknown, action: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new InvalidPlanError(`${action} action requires a selector`);
  }
  return value.trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
