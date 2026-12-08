export type PlanAction =
  | { type: "navigate"; url: string }
  | { type: "click"; selector: string }
  | { type: "fill"; selector: string; value: string }
  | { type: "capture" };

export type PageStep = Extract<PlanAction, { type: "click" | "fill" }>;

export interface Planner {
  plan(url: string): Promise<readonly PlanAction[]>;
}
