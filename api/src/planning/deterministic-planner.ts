import type { PlanAction, Planner } from "./planner.ts";

export class DeterministicPlanner implements Planner {
  async plan(url: string): Promise<readonly PlanAction[]> {
    return [
      { type: "navigate", url },
      { type: "capture" },
    ];
  }
}
