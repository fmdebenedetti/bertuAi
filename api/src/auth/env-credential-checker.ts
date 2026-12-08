import { createHash, timingSafeEqual } from "node:crypto";

import type { CredentialChecker } from "./credential-checker.ts";

export class EnvCredentialChecker implements CredentialChecker {
  private readonly username: string;
  private readonly password: string;

  constructor(username: string, password: string) {
    this.username = username;
    this.password = password;
  }

  matches(username: string, password: string): boolean {
    return same(username, this.username) && same(password, this.password);
  }
}

function same(left: string, right: string): boolean {
  return timingSafeEqual(
    createHash("sha256").update(left).digest(),
    createHash("sha256").update(right).digest(),
  );
}
