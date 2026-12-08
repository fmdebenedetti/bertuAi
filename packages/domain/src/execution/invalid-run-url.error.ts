export class InvalidRunUrlError extends Error {
  readonly value: string;

  constructor(value: string) {
    super("Run URL must be an absolute http(s) URL");
    this.name = "InvalidRunUrlError";
    this.value = value;
  }
}
