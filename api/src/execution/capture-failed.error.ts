import type { Run } from "@bertuai/domain";

export class CaptureFailedError extends Error {
  readonly run: Run;

  constructor(run: Run, cause: unknown) {
    super(cause instanceof Error ? cause.message : "Capture failed");
    this.name = "CaptureFailedError";
    this.run = run;
  }
}
