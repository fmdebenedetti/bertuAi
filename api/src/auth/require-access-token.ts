import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";

import type { AccessTokenIssuer } from "./access-token.ts";
import { ACCESS_TOKENS } from "./tokens.ts";

interface RequestWithAuthorization {
  headers: { authorization?: string };
}

@Injectable()
export class RequireAccessToken implements CanActivate {
  private readonly tokens: AccessTokenIssuer;

  constructor(@Inject(ACCESS_TOKENS) tokens: AccessTokenIssuer) {
    this.tokens = tokens;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithAuthorization>();
    const token = bearer(request.headers.authorization);
    if (!token) {
      throw new UnauthorizedException("Bearer token is required");
    }

    try {
      await this.tokens.verify(token);
      return true;
    } catch {
      throw new UnauthorizedException("Invalid token");
    }
  }
}

function bearer(header: string | undefined): string | null {
  if (!header) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match?.[1] ?? null;
}
