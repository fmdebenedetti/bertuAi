import { InvalidRunTransitionError } from "./invalid-run-transition.error.ts";
import { RunId } from "./run-id.ts";
import { RunStatus } from "./run-status.ts";
import { RunUrl } from "./run-url.ts";
import { Screenshot } from "./screenshot.ts";
import { ScreenshotNotAllowedError } from "./screenshot-not-allowed.error.ts";

const LegalTransitions: Record<RunStatus, readonly RunStatus[]> = {
  [RunStatus.Queued]: [RunStatus.Running, RunStatus.Cancelled],
  [RunStatus.Running]: [
    RunStatus.WaitingForHuman,
    RunStatus.Succeeded,
    RunStatus.Failed,
    RunStatus.Cancelled,
  ],
  [RunStatus.WaitingForHuman]: [
    RunStatus.Running,
    RunStatus.Failed,
    RunStatus.Cancelled,
  ],
  [RunStatus.Succeeded]: [],
  [RunStatus.Failed]: [],
  [RunStatus.Cancelled]: [],
};

export class Run {
  readonly id: RunId;
  readonly url: RunUrl;
  private _status: RunStatus;
  private _screenshot: Screenshot | null;

  private constructor(id: RunId, url: RunUrl, status: RunStatus) {
    this.id = id;
    this.url = url;
    this._status = status;
    this._screenshot = null;
  }

  static queue(id: RunId, url: RunUrl): Run {
    return new Run(id, url, RunStatus.Queued);
  }

  static restore(input: {
    id: RunId;
    url: RunUrl;
    status: RunStatus;
    screenshot: Screenshot | null;
  }): Run {
    if (input.screenshot && input.status === RunStatus.Queued) {
      throw new ScreenshotNotAllowedError(input.status);
    }

    const run = new Run(input.id, input.url, input.status);
    run._screenshot = input.screenshot;
    return run;
  }

  get status(): RunStatus {
    return this._status;
  }

  get screenshot(): Screenshot | null {
    return this._screenshot;
  }

  attachScreenshot(screenshot: Screenshot): void {
    if (this._status !== RunStatus.Running || this._screenshot !== null) {
      throw new ScreenshotNotAllowedError(this._status);
    }

    this._screenshot = screenshot;
  }

  start(): void {
    this.moveTo(RunStatus.Running);
  }

  waitForHuman(): void {
    this.moveTo(RunStatus.WaitingForHuman);
  }

  succeed(): void {
    this.moveTo(RunStatus.Succeeded);
  }

  fail(): void {
    this.moveTo(RunStatus.Failed);
  }

  cancel(): void {
    this.moveTo(RunStatus.Cancelled);
  }

  private moveTo(next: RunStatus): void {
    const allowed = LegalTransitions[this._status];
    if (!allowed.includes(next)) {
      throw new InvalidRunTransitionError(this._status, next);
    }

    this._status = next;
  }
}
