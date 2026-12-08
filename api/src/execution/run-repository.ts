import type { Run, RunId } from "@bertuai/domain";

export interface RunRepository {
  save(run: Run): Promise<void>;
  findById(id: RunId): Promise<Run | null>;
}
