import { InvalidRunIdError } from "./invalid-run-id.error.ts";

export class RunId {
  readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static from(value: string): RunId {
    const normalized = value.trim();
    if (normalized === "") {
      throw new InvalidRunIdError(value);
    }

    return new RunId(normalized);
  }
}
