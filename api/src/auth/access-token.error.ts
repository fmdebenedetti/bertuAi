export class AccessTokenError extends Error {
  constructor() {
    super("Invalid access token");
    this.name = "AccessTokenError";
  }
}
