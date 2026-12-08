import { Module } from "@nestjs/common";

import { loadAuthConfig } from "./auth/auth-config.ts";
import { AuthController } from "./auth/auth.controller.ts";
import type { AccessTokenIssuer } from "./auth/access-token.ts";
import type { CredentialChecker } from "./auth/credential-checker.ts";
import { EnvCredentialChecker } from "./auth/env-credential-checker.ts";
import { JwtAccessToken } from "./auth/jwt-access-token.ts";
import { Login } from "./auth/login.ts";
import { RequireAccessToken } from "./auth/require-access-token.ts";
import { ACCESS_TOKENS, CREDENTIALS } from "./auth/tokens.ts";
import { PlaywrightBrowser } from "./browser/playwright-browser.ts";
import type { Browser } from "./browser/browser.ts";
import { DeterministicPlanner } from "./planning/deterministic-planner.ts";
import type { Planner } from "./planning/planner.ts";
import { CaptureRun } from "./execution/capture-run.ts";
import { HealthController } from "./execution/health.controller.ts";
import type { RunIdGenerator } from "./execution/run-id-generator.ts";
import { createRunRepository } from "./execution/run-repository.factory.ts";
import type { RunRepository } from "./execution/run-repository.ts";
import { RandomRunIds } from "./execution/random-run-ids.ts";
import { RunsController } from "./execution/runs.controller.ts";
import { BROWSER, PLANNER, RUN_IDS, RUN_REPOSITORY } from "./execution/tokens.ts";

@Module({
  controllers: [HealthController, AuthController, RunsController],
  providers: [
    {
      provide: CREDENTIALS,
      useFactory: () => {
        const config = loadAuthConfig();
        return new EnvCredentialChecker(config.username, config.password);
      },
    },
    {
      provide: ACCESS_TOKENS,
      useFactory: () => {
        const config = loadAuthConfig();
        return new JwtAccessToken(config.secret, config.expiresIn);
      },
    },
    {
      provide: Login,
      inject: [CREDENTIALS, ACCESS_TOKENS],
      useFactory: (credentials: CredentialChecker, tokens: AccessTokenIssuer) =>
        new Login(credentials, tokens),
    },
    RequireAccessToken,
    { provide: RUN_IDS, useClass: RandomRunIds },
    { provide: RUN_REPOSITORY, useFactory: () => createRunRepository() },
    { provide: BROWSER, useClass: PlaywrightBrowser },
    { provide: PLANNER, useClass: DeterministicPlanner },
    {
      provide: CaptureRun,
      inject: [RUN_IDS, RUN_REPOSITORY, BROWSER, PLANNER],
      useFactory: (
        ids: RunIdGenerator,
        runs: RunRepository,
        browser: Browser,
        planner: Planner,
      ) => new CaptureRun(ids, runs, browser, planner),
    },
  ],
})
export class AppModule {}
