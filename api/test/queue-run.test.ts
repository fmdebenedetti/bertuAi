import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  InvalidRunUrlError,
  RunId,
  RunStatus,
  type Run,
} from "@bertuai/domain";

import { QueueRun } from "../src/execution/queue-run.ts";
import type { RunIdGenerator } from "../src/execution/run-id-generator.ts";
import type { RunRepository } from "../src/execution/run-repository.ts";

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

describe("QueueRun", () => {
  it("stores a queued run for an absolute http(s) url", async () => {
    const runs = new FakeRunRepository();
    const queueRun = new QueueRun(new FixedRunIds(), runs);

    const run = await queueRun.execute("https://example.com/form");

    assert.equal(run.id.value, "run-1");
    assert.equal(run.status, RunStatus.Queued);
    assert.equal(runs.saved.length, 1);
    assert.equal(runs.saved[0], run);
    assert.equal(runs.saved[0]?.url.value, "https://example.com/form");
  });

  it("does not store a run when the url is invalid", async () => {
    const runs = new FakeRunRepository();
    const queueRun = new QueueRun(new FixedRunIds(), runs);

    await assert.rejects(
      () => queueRun.execute("not a url"),
      InvalidRunUrlError,
    );
    assert.equal(runs.saved.length, 0);
  });
});
