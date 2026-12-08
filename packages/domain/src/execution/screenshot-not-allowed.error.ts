import type { RunStatus } from "./run-status.ts";

export class ScreenshotNotAllowedError extends Error {
  readonly status: RunStatus;

  constructor(status: RunStatus) {
    super(`Cannot attach a screenshot while the run is ${status}`);
    this.name = "ScreenshotNotAllowedError";
    this.status = status;
  }
}
