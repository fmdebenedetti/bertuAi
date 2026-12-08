import type { AccessTokenIssuer } from "./access-token.ts";
import type { CredentialChecker } from "./credential-checker.ts";
import { InvalidCredentialsError } from "./invalid-credentials.error.ts";

export class Login {
  private readonly credentials: CredentialChecker;
  private readonly tokens: AccessTokenIssuer;

  constructor(credentials: CredentialChecker, tokens: AccessTokenIssuer) {
    this.credentials = credentials;
    this.tokens = tokens;
  }

  async execute(username: string, password: string): Promise<string> {
    const subject = username.trim();
    if (subject === "" || !this.credentials.matches(subject, password)) {
      throw new InvalidCredentialsError();
    }
    return await this.tokens.issue(subject);
  }
}
