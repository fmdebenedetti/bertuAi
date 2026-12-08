import type { PlanAction } from "../planning/planner.ts";

export interface PageCapture {
  readonly url: string;
  readonly screenshot: Uint8Array;
}

export interface Browser {
  perform(actions: readonly PlanAction[]): Promise<PageCapture>;
}
