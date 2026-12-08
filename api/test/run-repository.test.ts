import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { Run, RunId, RunStatus, RunUrl, Screenshot } from "@bertuai/domain";

import { InMemoryRunRepository } from "../src/execution/in-memory-run-repository.ts";
import { createRunRepository } from "../src/execution/run-repository.factory.ts";
import {
  fromRow,
  SupabaseRunRepository,
  toRow,
  type RunRow,
  type RunsTable,
} from "../src/execution/supabase-run-repository.ts";

const PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

function succeededRun(): Run {
  const run = Run.queue(RunId.from("run-1"), RunUrl.parse("https://example.com/form"));
  run.start();
  run.attachScreenshot(Screenshot.png(PNG));
  run.succeed();
  return run;
}

describe("InMemoryRunRepository", () => {
  it("returns the saved run by id", async () => {
    const repository = new InMemoryRunRepository();
    const run = succeededRun();

    await repository.save(run);

    assert.equal(await repository.findById(run.id), run);
    assert.equal(await repository.findById(RunId.from("missing")), null);
  });
});

describe("SupabaseRunRepository", () => {
  it("roundtrips a run through a row", () => {
    const run = succeededRun();
    const restored = fromRow(toRow(run));

    assert.equal(restored.id.value, run.id.value);
    assert.equal(restored.url.value, run.url.value);
    assert.equal(restored.status, RunStatus.Succeeded);
    assert.deepEqual(
      Array.from(restored.screenshot?.bytes ?? []),
      Array.from(PNG),
    );
  });

  it("saves and loads through the table port", async () => {
    const rows = new Map<string, RunRow>();
    const table: RunsTable = {
      async upsert(row) {
        rows.set(row.id, row);
      },
      async findById(id) {
        return rows.get(id) ?? null;
      },
    };
    const repository = new SupabaseRunRepository(table);
    const run = succeededRun();

    await repository.save(run);
    const loaded = await repository.findById(run.id);

    assert.equal(loaded?.status, RunStatus.Succeeded);
    assert.deepEqual(Array.from(loaded?.screenshot?.bytes ?? []), Array.from(PNG));
  });
});

describe("createRunRepository", () => {
  it("uses memory when supabase is not configured", () => {
    const repository = createRunRepository({});

    assert.ok(repository instanceof InMemoryRunRepository);
  });

  it("uses supabase when both credentials are present", () => {
    const repository = createRunRepository({
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
    });

    assert.ok(repository instanceof SupabaseRunRepository);
  });
});
