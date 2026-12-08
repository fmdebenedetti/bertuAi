import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  InvalidRunIdError,
  InvalidRunTransitionError,
  InvalidRunUrlError,
  Run,
  RunId,
  RunStatus,
  RunUrl,
} from "../src/index.ts";

function queuedRun(): Run {
  return Run.queue(RunId.from("run-1"), RunUrl.parse("https://example.com/form"));
}

describe("Run state machine", () => {
  it("follows the path from queued to succeeded", () => {
    const run = queuedRun();

    run.start();
    const running: RunStatus = run.status;
    assert.equal(running, RunStatus.Running);
    run.succeed();
    assert.equal(run.status, RunStatus.Succeeded);
  });

  it("fails a running run", () => {
    const run = queuedRun();

    run.start();
    run.fail();

    assert.equal(run.status, RunStatus.Failed);
  });

  it("cancels a queued run", () => {
    const run = queuedRun();

    run.cancel();

    assert.equal(run.status, RunStatus.Cancelled);
  });

  it("cancels a running run", () => {
    const run = queuedRun();

    run.start();
    run.cancel();

    assert.equal(run.status, RunStatus.Cancelled);
  });

  it("pauses for a human and resumes", () => {
    const run = queuedRun();

    run.start();
    run.waitForHuman();
    assert.equal(run.status, RunStatus.WaitingForHuman);
    run.start();
    assert.equal(run.status, RunStatus.Running);
  });

  it("fails or cancels while waiting for a human", () => {
    const failed = queuedRun();
    failed.start();
    failed.waitForHuman();
    failed.fail();
    assert.equal(failed.status, RunStatus.Failed);

    const cancelled = queuedRun();
    cancelled.start();
    cancelled.waitForHuman();
    cancelled.cancel();
    assert.equal(cancelled.status, RunStatus.Cancelled);
  });

  it("rejects succeeding from the queue and keeps the run queued", () => {
    const run = queuedRun();

    assert.throws(() => run.succeed(), InvalidRunTransitionError);
    assert.equal(run.status, RunStatus.Queued);
  });

  it("rejects failing or pausing a run that has not started", () => {
    const failed = queuedRun();
    assert.throws(() => failed.fail(), InvalidRunTransitionError);
    assert.equal(failed.status, RunStatus.Queued);

    const paused = queuedRun();
    assert.throws(() => paused.waitForHuman(), InvalidRunTransitionError);
    assert.equal(paused.status, RunStatus.Queued);
  });

  it("rejects leaving a terminal status", () => {
    const succeeded = queuedRun();
    succeeded.start();
    succeeded.succeed();
    assert.throws(() => succeeded.start(), InvalidRunTransitionError);
    assert.equal(succeeded.status, RunStatus.Succeeded);

    const failed = queuedRun();
    failed.start();
    failed.fail();
    assert.throws(() => failed.start(), InvalidRunTransitionError);
    assert.equal(failed.status, RunStatus.Failed);

    const cancelled = queuedRun();
    cancelled.cancel();
    assert.throws(() => cancelled.start(), InvalidRunTransitionError);
    assert.equal(cancelled.status, RunStatus.Cancelled);
  });

  it("rejects succeeding while waiting for a human", () => {
    const run = queuedRun();
    run.start();
    run.waitForHuman();

    assert.throws(() => run.succeed(), InvalidRunTransitionError);
    assert.equal(run.status, RunStatus.WaitingForHuman);
  });
});

describe("Run identity", () => {
  it("rejects an empty id", () => {
    assert.throws(() => RunId.from("   "), InvalidRunIdError);
  });

  it("rejects a url that is not absolute http(s)", () => {
    assert.throws(() => RunUrl.parse("ftp://example.com/form"), InvalidRunUrlError);
    assert.throws(() => RunUrl.parse("not a url"), InvalidRunUrlError);
  });
});
