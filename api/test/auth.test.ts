import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { AccessTokenIssuer } from "../src/auth/access-token.ts";
import { loadAuthConfig } from "../src/auth/auth-config.ts";
import type { CredentialChecker } from "../src/auth/credential-checker.ts";
import { EnvCredentialChecker } from "../src/auth/env-credential-checker.ts";
import { InvalidCredentialsError } from "../src/auth/invalid-credentials.error.ts";
import { Login } from "../src/auth/login.ts";

class RecordingCredentials implements CredentialChecker {
  calls = 0;

  matches(username: string, password: string): boolean {
    this.calls += 1;
    return username === "operator" && password === "secret";
  }
}

class RecordingTokens implements AccessTokenIssuer {
  subjects: string[] = [];

  async issue(subject: string): Promise<string> {
    this.subjects.push(subject);
    return `token:${subject}`;
  }

  async verify(token: string): Promise<string> {
    return token;
  }
}

describe("login", () => {
  it("issues a token for the operator", async () => {
    const tokens = new RecordingTokens();
    const login = new Login(new RecordingCredentials(), tokens);

    const token = await login.execute("  operator  ", "secret");

    assert.equal(token, "token:operator");
    assert.deepEqual(tokens.subjects, ["operator"]);
  });

  it("rejects a wrong password and does not issue a token", async () => {
    const tokens = new RecordingTokens();
    const login = new Login(new RecordingCredentials(), tokens);

    await assert.rejects(() => login.execute("operator", "nope"), InvalidCredentialsError);
    assert.deepEqual(tokens.subjects, []);
  });

  it("rejects an empty username without checking credentials", async () => {
    const credentials = new RecordingCredentials();
    const login = new Login(credentials, new RecordingTokens());

    await assert.rejects(() => login.execute("   ", "secret"), InvalidCredentialsError);
    assert.equal(credentials.calls, 0);
  });
});

describe("env credentials", () => {
  const checker = new EnvCredentialChecker("operator", "secret");

  it("accepts the configured operator", () => {
    assert.equal(checker.matches("operator", "secret"), true);
  });

  it("rejects a different password of another length", () => {
    assert.equal(checker.matches("operator", "secret-and-more"), false);
  });

  it("rejects a different username", () => {
    assert.equal(checker.matches("someone", "secret"), false);
  });
});

describe("auth config", () => {
  it("reads the operator and a default lifetime", () => {
    const config = loadAuthConfig({
      AUTH_USERNAME: "  operator  ",
      AUTH_PASSWORD: " secret ",
      JWT_SECRET: "0123456789abcdef0123456789abcdef",
    });

    assert.equal(config.username, "operator");
    assert.equal(config.password, " secret ");
    assert.equal(config.expiresIn, "8h");
  });

  it("refuses a short signing secret", () => {
    assert.throws(
      () =>
        loadAuthConfig({
          AUTH_USERNAME: "operator",
          AUTH_PASSWORD: "secret",
          JWT_SECRET: "too-short",
        }),
      /JWT_SECRET/,
    );
  });
});
