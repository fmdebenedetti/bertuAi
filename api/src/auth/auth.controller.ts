import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Inject,
  Post,
  UnauthorizedException,
} from "@nestjs/common";

import { InvalidCredentialsError } from "./invalid-credentials.error.ts";
import { Login } from "./login.ts";

@Controller("auth")
export class AuthController {
  private readonly login: Login;

  constructor(@Inject(Login) login: Login) {
    this.login = login;
  }

  @Post("login")
  @HttpCode(200)
  async signIn(@Body() body: { username?: unknown; password?: unknown }) {
    if (typeof body?.username !== "string" || typeof body?.password !== "string") {
      throw new BadRequestException("username and password are required");
    }

    try {
      const token = await this.login.execute(body.username, body.password);
      return { token };
    } catch (error) {
      if (error instanceof InvalidCredentialsError) {
        throw new UnauthorizedException(error.message);
      }
      throw error;
    }
  }
}
