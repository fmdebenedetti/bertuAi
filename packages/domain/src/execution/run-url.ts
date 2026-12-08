import { InvalidRunUrlError } from "./invalid-run-url.error.ts";

export class RunUrl {
  readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static parse(input: string): RunUrl {
    let parsed: URL;
    try {
      parsed = new URL(input);
    } catch {
      throw new InvalidRunUrlError(input);
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new InvalidRunUrlError(input);
    }

    return new RunUrl(parsed.href);
  }
}
