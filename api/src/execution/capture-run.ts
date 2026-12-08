import { Run, RunUrl, Screenshot } from "@bertuai/domain";

import type { Browser } from "../browser/browser.ts";
import type { PageStep, Planner } from "../planning/planner.ts";
import { insertSteps, parseSteps } from "../planning/steps.ts";
import { CaptureFailedError } from "./capture-failed.error.ts";
import type { RunIdGenerator } from "./run-id-generator.ts";
import type { RunRepository } from "./run-repository.ts";

export class CaptureRun {
  private readonly ids: RunIdGenerator;
  private readonly runs: RunRepository;
  private readonly browser: Browser;
  private readonly planner: Planner;

  constructor(
    ids: RunIdGenerator,
    runs: RunRepository,
    browser: Browser,
    planner: Planner,
  ) {
    this.ids = ids;
    this.runs = runs;
    this.browser = browser;
    this.planner = planner;
  }

  async execute(url: string, steps?: unknown): Promise<Run> {
    const runUrl = RunUrl.parse(url);
    const pageSteps = parseSteps(steps);
    const run = Run.queue(this.ids.next(), runUrl);
    run.start();

    try {
      const screenshot = await this.capturePlannedPage(run.url.value, pageSteps);
      run.attachScreenshot(Screenshot.png(screenshot));
      run.succeed();
    } catch (error) {
      run.fail();
      throw new CaptureFailedError(run, error);
    } finally {
      await this.runs.save(run);
    }

    return run;
  }

  private async capturePlannedPage(
    url: string,
    steps: readonly PageStep[],
  ): Promise<Uint8Array> {
    const actions = insertSteps(await this.planner.plan(url), steps);
    if (!actions.some((action) => action.type === "capture")) {
      throw new Error("Plan did not capture a screenshot");
    }

    const capture = await this.browser.perform(actions);
    return capture.screenshot;
  }
}
