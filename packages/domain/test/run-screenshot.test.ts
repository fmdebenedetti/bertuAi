import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  InvalidScreenshotError,
  Run,
  RunId,
  RunStatus,
  RunUrl,
  Screenshot,
  ScreenshotNotAllowedError,
} from "../src/index.ts";

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function pngBytes(): Uint8Array {
  return Uint8Array.from(PNG_SIGNATURE);
}

function runningRun(): Run {
  const run = Run.queue(
    RunId.from("run-1"),
    RunUrl.parse("https://example.com/form"),
  );
  run.start();
  return run;
}

describe("Run screenshot", () => {
  it("keeps a png copy while the run is running", () => {
    const run = runningRun();
    const bytes = pngBytes();

    run.attachScreenshot(Screenshot.png(bytes));
    bytes[0] = 0;

    assert.deepEqual(Array.from(run.screenshot?.bytes ?? []), PNG_SIGNATURE);
    run.succeed();
    assert.equal(run.status, RunStatus.Succeeded);
    assert.deepEqual(Array.from(run.screenshot?.bytes ?? []), PNG_SIGNATURE);
  });

  it("rejects bytes that are not a png", () => {
    assert.throws(
      () => Screenshot.png(Uint8Array.from([1, 2, 3, 4])),
      InvalidScreenshotError,
    );
  });

  it("rejects a screenshot before the run is running", () => {
    const run = Run.queue(
      RunId.from("run-1"),
      RunUrl.parse("https://example.com/form"),
    );

    assert.throws(
      () => run.attachScreenshot(Screenshot.png(pngBytes())),
      ScreenshotNotAllowedError,
    );
    assert.equal(run.status, RunStatus.Queued);
    assert.equal(run.screenshot, null);
  });

  it("restores a succeeded run with its screenshot", () => {
    const run = Run.restore({
      id: RunId.from("run-1"),
      url: RunUrl.parse("https://example.com/form"),
      status: RunStatus.Succeeded,
      screenshot: Screenshot.png(pngBytes()),
    });

    assert.equal(run.status, RunStatus.Succeeded);
    assert.deepEqual(Array.from(run.screenshot?.bytes ?? []), PNG_SIGNATURE);
  });

  it("rejects a queued run restored with a screenshot", () => {
    assert.throws(
      () =>
        Run.restore({
          id: RunId.from("run-1"),
          url: RunUrl.parse("https://example.com/form"),
          status: RunStatus.Queued,
          screenshot: Screenshot.png(pngBytes()),
        }),
      ScreenshotNotAllowedError,
    );
  });

  it("rejects a second screenshot and stays running", () => {
    const run = runningRun();
    run.attachScreenshot(Screenshot.png(pngBytes()));

    assert.throws(
      () => run.attachScreenshot(Screenshot.png(pngBytes())),
      ScreenshotNotAllowedError,
    );
    assert.equal(run.status, RunStatus.Running);
    assert.deepEqual(Array.from(run.screenshot?.bytes ?? []), PNG_SIGNATURE);
  });
});
