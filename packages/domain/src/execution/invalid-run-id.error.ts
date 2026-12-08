export class InvalidRunIdError extends Error {
  readonly value: string;

  constructor(value: string) {
    super("Run id must be a non-empty string");
    this.name = "InvalidRunIdError";
    this.value = value;
  }
}
