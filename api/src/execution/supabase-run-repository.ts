import {
  Run,
  RunId,
  RunStatus,
  RunUrl,
  Screenshot,
  type RunStatus as RunStatusName,
} from "@bertuai/domain";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { RunRepository } from "./run-repository.ts";

export interface RunRow {
  id: string;
  url: string;
  status: string;
  screenshot: string | null;
}

export interface RunsTable {
  upsert(row: RunRow): Promise<void>;
  findById(id: string): Promise<RunRow | null>;
}

export class SupabaseRunRepository implements RunRepository {
  private readonly table: RunsTable;

  constructor(table: RunsTable) {
    this.table = table;
  }

  async save(run: Run): Promise<void> {
    await this.table.upsert(toRow(run));
  }

  async findById(id: RunId): Promise<Run | null> {
    const row = await this.table.findById(id.value);
    return row ? fromRow(row) : null;
  }
}

export function toRow(run: Run): RunRow {
  return {
    id: run.id.value,
    url: run.url.value,
    status: run.status,
    screenshot: run.screenshot
      ? Buffer.from(run.screenshot.bytes).toString("base64")
      : null,
  };
}

export function fromRow(row: RunRow): Run {
  if (!isRunStatus(row.status)) {
    throw new Error(`Unknown run status ${row.status}`);
  }

  return Run.restore({
    id: RunId.from(row.id),
    url: RunUrl.parse(row.url),
    status: row.status,
    screenshot: row.screenshot
      ? Screenshot.png(new Uint8Array(Buffer.from(row.screenshot, "base64")))
      : null,
  });
}

export function createSupabaseRunsTable(client: SupabaseClient): RunsTable {
  return {
    async upsert(row) {
      const { error } = await client.from("runs").upsert(row);
      if (error) {
        throw new Error(error.message);
      }
    },
    async findById(id) {
      const { data, error } = await client
        .from("runs")
        .select("id, url, status, screenshot")
        .eq("id", id)
        .maybeSingle();
      if (error) {
        throw new Error(error.message);
      }
      if (!data) {
        return null;
      }
      if (!isRunRow(data)) {
        throw new Error("Run row is invalid");
      }
      return data;
    },
  };
}

function isRunStatus(value: string): value is RunStatusName {
  return Object.values(RunStatus).some((status) => status === value);
}

function isRunRow(value: unknown): value is RunRow {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.url === "string" &&
    typeof row.status === "string" &&
    (row.screenshot === null || typeof row.screenshot === "string")
  );
}
