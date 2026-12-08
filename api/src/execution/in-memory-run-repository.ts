import type { Run, RunId } from "@bertuai/domain";

import type { RunRepository } from "./run-repository.ts";

export class InMemoryRunRepository implements RunRepository {
  private readonly runs = new Map<string, Run>();

  async save(run: Run): Promise<void> {
    this.runs.set(run.id.value, run);
  }

  async findById(id: RunId): Promise<Run | null> {
    return this.runs.get(id.value) ?? null;
  }
}
