import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { SignJWT } from "jose";

import { AccessTokenError } from "../src/auth/access-token.error.ts";
import { JwtAccessToken } from "../src/auth/jwt-access-token.ts";

const SECRET = "0123456789abcdef0123456789abcdef";

describe("jwt access token", () => {
  const tokens = new JwtAccessToken(SECRET, "1h");

  it("round-trips the subject and keeps the password out of the token", async () => {
    const token = await tokens.issue("operator");
    const [header, payload] = token.split(".");
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
      sub?: string;
      password?: string;
    };
    const protectedHeader = JSON.parse(Buffer.from(header, "base64url").toString()) as {
      alg?: string;
    };

    assert.equal(await tokens.verify(token), "operator");
    assert.equal(claims.sub, "operator");
    assert.equal(claims.password, undefined);
    assert.equal(protectedHeader.alg, "HS256");
  });

  it("rejects a token signed with another secret", async () => {
    const other = new JwtAccessToken(`${SECRET}-other-secret-value`, "1h");
    const token = await other.issue("operator");

    await assert.rejects(() => tokens.verify(token), AccessTokenError);
  });

  it("rejects an expired token", async () => {
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("operator")
      .setExpirationTime(Math.floor(Date.now() / 1000) - 10)
      .sign(new TextEncoder().encode(SECRET));

    await assert.rejects(() => tokens.verify(token), AccessTokenError);
  });

  it("rejects an unsigned token", async () => {
    const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString(
      "base64url",
    );
    const payload = Buffer.from(
      JSON.stringify({ sub: "operator", exp: Math.floor(Date.now() / 1000) + 60 }),
    ).toString("base64url");

    await assert.rejects(() => tokens.verify(`${header}.${payload}.`), AccessTokenError);
  });

  it("rejects a token whose payload was edited", async () => {
    const token = await tokens.issue("operator");
    const [header, , signature] = token.split(".");
    const payload = Buffer.from(JSON.stringify({ sub: "someone-else" })).toString("base64url");

    await assert.rejects(
      () => tokens.verify(`${header}.${payload}.${signature}`),
      AccessTokenError,
    );
  });
});
