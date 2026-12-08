export const RunStatus = {
  Queued: "queued",
  Running: "running",
  WaitingForHuman: "waiting_for_human",
  Succeeded: "succeeded",
  Failed: "failed",
  Cancelled: "cancelled",
} as const;

export type RunStatus = (typeof RunStatus)[keyof typeof RunStatus];
