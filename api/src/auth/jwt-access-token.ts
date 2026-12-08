import { jwtVerify, SignJWT } from "jose";

import type { AccessTokenIssuer } from "./access-token.ts";
import { AccessTokenError } from "./access-token.error.ts";

export class JwtAccessToken implements AccessTokenIssuer {
  private readonly secret: Uint8Array;
  private readonly expiresIn: string;

  constructor(secret: string, expiresIn: string) {
    this.secret = new TextEncoder().encode(secret);
    this.expiresIn = expiresIn;
  }

  async issue(subject: string): Promise<string> {
    return await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(subject)
      .setIssuedAt()
      .setExpirationTime(this.expiresIn)
      .sign(this.secret);
  }

  async verify(token: string): Promise<string> {
    try {
      const { payload } = await jwtVerify(token, this.secret, {
        algorithms: ["HS256"],
      });
      if (typeof payload.sub !== "string" || payload.sub.trim() === "") {
        throw new AccessTokenError();
      }
      return payload.sub;
    } catch (error) {
      if (error instanceof AccessTokenError) {
        throw error;
      }
      throw new AccessTokenError();
    }
  }
}
