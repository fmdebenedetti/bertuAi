import type { RunId } from "@bertuai/domain";

export interface RunIdGenerator {
  next(): RunId;
}
