import { randomUUID } from "node:crypto";

import { RunId } from "@bertuai/domain";

import type { RunIdGenerator } from "./run-id-generator.ts";

export class RandomRunIds implements RunIdGenerator {
  next(): RunId {
    return RunId.from(randomUUID());
  }
}
