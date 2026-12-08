export class InvalidScreenshotError extends Error {
  constructor() {
    super("Screenshot must be a PNG");
    this.name = "InvalidScreenshotError";
  }
}
