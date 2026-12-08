import { Run, RunUrl } from "@bertuai/domain";

import type { RunIdGenerator } from "./run-id-generator.ts";
import type { RunRepository } from "./run-repository.ts";

export class QueueRun {
  private readonly ids: RunIdGenerator;
  private readonly runs: RunRepository;

  constructor(ids: RunIdGenerator, runs: RunRepository) {
    this.ids = ids;
    this.runs = runs;
  }

  async execute(url: string): Promise<Run> {
    const run = Run.queue(this.ids.next(), RunUrl.parse(url));
    await this.runs.save(run);
    return run;
  }
}
