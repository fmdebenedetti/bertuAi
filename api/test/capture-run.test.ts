import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  InvalidRunUrlError,
  RunId,
  RunStatus,
  type Run,
} from "@bertuai/domain";

import type { Browser, PageCapture } from "../src/browser/browser.ts";
import { CaptureRun } from "../src/execution/capture-run.ts";
import { DeterministicPlanner } from "../src/planning/deterministic-planner.ts";
import { InvalidPlanError } from "../src/planning/invalid-plan.error.ts";
import type { PlanAction, Planner } from "../src/planning/planner.ts";
import type { RunIdGenerator } from "../src/execution/run-id-generator.ts";
import type { RunRepository } from "../src/execution/run-repository.ts";

const PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

class FixedRunIds implements RunIdGenerator {
  next(): RunId {
    return RunId.from("run-1");
  }
}

class FakeRunRepository implements RunRepository {
  readonly saved: Run[] = [];

  async save(run: Run): Promise<void> {
    this.saved.push(run);
  }

  async findById(id: RunId): Promise<Run | null> {
    return this.saved.find((run) => run.id.value === id.value) ?? null;
  }
}

class FakeBrowser implements Browser {
  readonly performed: PlanAction[][] = [];
  private readonly screenshot: Uint8Array | Error;

  constructor(screenshot: Uint8Array | Error) {
    this.screenshot = screenshot;
  }

  async perform(actions: readonly PlanAction[]): Promise<PageCapture> {
    this.performed.push([...actions]);
    if (this.screenshot instanceof Error) {
      throw this.screenshot;
    }

    const opened = actions.find((action) => action.type === "navigate");
    const url = opened?.type === "navigate" ? opened.url : "about:blank";
    return { url, screenshot: this.screenshot };
  }
}

describe("CaptureRun", () => {
  it("stores the captured png on a succeeded run", async () => {
    const runs = new FakeRunRepository();
    const browser = new FakeBrowser(PNG);
    const captureRun = new CaptureRun(new FixedRunIds(), runs, browser, new DeterministicPlanner());

    const run = await captureRun.execute("https://example.com/form");

    assert.equal(run.status, RunStatus.Succeeded);
    assert.deepEqual(Array.from(run.screenshot?.bytes ?? []), Array.from(PNG));
    assert.deepEqual(browser.performed, [
      [
        { type: "navigate", url: "https://example.com/form" },
        { type: "capture" },
      ],
    ]);
    assert.equal(runs.saved.length, 1);
    assert.equal(runs.saved[0], run);
  });

  it("saves a failed run when the browser cannot capture", async () => {
    const runs = new FakeRunRepository();
    const browser = new FakeBrowser(new Error("browser down"));
    const captureRun = new CaptureRun(new FixedRunIds(), runs, browser, new DeterministicPlanner());

    await assert.rejects(
      () => captureRun.execute("https://example.com/form"),
      /browser down/,
    );
    assert.equal(runs.saved.length, 1);
    assert.equal(runs.saved[0]?.status, RunStatus.Failed);
    assert.equal(runs.saved[0]?.screenshot, null);
  });

  it("does not store a run when the url is invalid", async () => {
    const runs = new FakeRunRepository();
    const browser = new FakeBrowser(PNG);
    const captureRun = new CaptureRun(new FixedRunIds(), runs, browser, new DeterministicPlanner());

    await assert.rejects(
      () => captureRun.execute("not a url"),
      InvalidRunUrlError,
    );
    assert.equal(runs.saved.length, 0);
    assert.deepEqual(browser.performed, []);
  });

  it("captures the url chosen by the planner", async () => {
    const runs = new FakeRunRepository();
    const browser = new FakeBrowser(PNG);
    const planner: Planner = {
      async plan(): Promise<readonly PlanAction[]> {
        return [
          { type: "navigate", url: "https://planned.example/page" },
          { type: "capture" },
        ];
      },
    };
    const captureRun = new CaptureRun(new FixedRunIds(), runs, browser, planner);

    const run = await captureRun.execute("https://example.com/form");

    assert.equal(run.url.value, "https://example.com/form");
    assert.deepEqual(browser.performed[0], [
      { type: "navigate", url: "https://planned.example/page" },
      { type: "capture" },
    ]);
    assert.equal(run.status, RunStatus.Succeeded);
  });

  it("saves a failed run when the plan does not capture", async () => {
    const runs = new FakeRunRepository();
    const browser = new FakeBrowser(PNG);
    const planner: Planner = {
      async plan(): Promise<readonly PlanAction[]> {
        return [];
      },
    };
    const captureRun = new CaptureRun(new FixedRunIds(), runs, browser, planner);

    await assert.rejects(
      () => captureRun.execute("https://example.com/form"),
      /Plan did not capture a screenshot/,
    );
    assert.equal(runs.saved[0]?.status, RunStatus.Failed);
    assert.equal(browser.performed.length, 0);
  });

  it("runs operator steps between navigate and capture", async () => {
    const runs = new FakeRunRepository();
    const browser = new FakeBrowser(PNG);
    const captureRun = new CaptureRun(new FixedRunIds(), runs, browser, new DeterministicPlanner());

    const run = await captureRun.execute("https://example.com/form", [
      { type: "fill", selector: "#name", value: "Ada" },
      { type: "click", selector: "#go" },
    ]);

    assert.equal(run.status, RunStatus.Succeeded);
    assert.deepEqual(browser.performed[0], [
      { type: "navigate", url: "https://example.com/form" },
      { type: "fill", selector: "#name", value: "Ada" },
      { type: "click", selector: "#go" },
      { type: "capture" },
    ]);
  });

  it("does not store a run when a step has no selector", async () => {
    const runs = new FakeRunRepository();
    const browser = new FakeBrowser(PNG);
    const captureRun = new CaptureRun(new FixedRunIds(), runs, browser, new DeterministicPlanner());

    await assert.rejects(
      () => captureRun.execute("https://example.com/form", [{ type: "click", selector: " " }]),
      InvalidPlanError,
    );
    assert.equal(runs.saved.length, 0);
    assert.equal(browser.performed.length, 0);
  });
});
