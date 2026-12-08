import "reflect-metadata";

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";

import { RunId } from "@bertuai/domain";

import { AuthController } from "../../src/auth/auth.controller.ts";
import { EnvCredentialChecker } from "../../src/auth/env-credential-checker.ts";
import { JwtAccessToken } from "../../src/auth/jwt-access-token.ts";
import { Login } from "../../src/auth/login.ts";
import { RequireAccessToken } from "../../src/auth/require-access-token.ts";
import { ACCESS_TOKENS } from "../../src/auth/tokens.ts";
import type { Browser, PageCapture } from "../../src/browser/browser.ts";
import { CaptureRun } from "../../src/execution/capture-run.ts";
import { HealthController } from "../../src/execution/health.controller.ts";
import { InMemoryRunRepository } from "../../src/execution/in-memory-run-repository.ts";
import type { RunIdGenerator } from "../../src/execution/run-id-generator.ts";
import { RunsController } from "../../src/execution/runs.controller.ts";
import { RUN_REPOSITORY } from "../../src/execution/tokens.ts";
import { DeterministicPlanner } from "../../src/planning/deterministic-planner.ts";
import type { PlanAction } from "../../src/planning/planner.ts";

const PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const USER = "operator";
const PASSWORD = "secret";
const SECRET = "0123456789abcdef0123456789abcdef";

class FixedRunIds implements RunIdGenerator {
  next(): RunId {
    return RunId.from("run-1");
  }
}

class FakeBrowser implements Browser {
  readonly performed: PlanAction[][] = [];
  private readonly screenshot: Uint8Array | Error;

  constructor(screenshot: Uint8Array | Error) {
    this.screenshot = screenshot;
  }

  async perform(actions: readonly PlanAction[]): Promise<PageCapture> {
    this.performed.push([...actions]);
    if (this.screenshot instanceof Error) {
      throw this.screenshot;
    }
    return { url: "https://example.com/form", screenshot: this.screenshot };
  }
}

async function createApp(browser: Browser): Promise<INestApplication> {
  const runs = new InMemoryRunRepository();
  const captureRun = new CaptureRun(
    new FixedRunIds(),
    runs,
    browser,
    new DeterministicPlanner(),
  );
  const tokens = new JwtAccessToken(SECRET, "1h");
  const login = new Login(new EnvCredentialChecker(USER, PASSWORD), tokens);
  const moduleRef = await Test.createTestingModule({
    controllers: [HealthController, AuthController, RunsController],
    providers: [
      { provide: CaptureRun, useValue: captureRun },
      { provide: RUN_REPOSITORY, useValue: runs },
      { provide: ACCESS_TOKENS, useValue: tokens },
      { provide: Login, useValue: login },
      RequireAccessToken,
    ],
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

async function signIn(app: INestApplication): Promise<string> {
  const response = await request(app.getHttpServer())
    .post("/auth/login")
    .send({ username: USER, password: PASSWORD })
    .expect(200);
  assert.equal(typeof response.body.token, "string");
  return response.body.token as string;
}

describe("runs http", () => {
  let app: INestApplication;
  let browser: FakeBrowser;
  let token: string;

  before(async () => {
    browser = new FakeBrowser(PNG);
    app = await createApp(browser);
    token = await signIn(app);
  });

  after(async () => {
    await app.close();
  });

  it("reports health", async () => {
    const response = await request(app.getHttpServer()).get("/health").expect(200);

    assert.deepEqual(response.body, { status: "ok" });
  });

  it("creates a run and reads it back with the screenshot", async () => {
    const created = await request(app.getHttpServer())
      .post("/runs")
      .set("authorization", `Bearer ${token}`)
      .send({ url: "https://example.com/form" })
      .expect(201);

    assert.equal(created.body.id, "run-1");
    assert.equal(created.body.status, "succeeded");
    assert.equal(created.body.url, "https://example.com/form");
    assert.equal(created.body.screenshot, Buffer.from(PNG).toString("base64"));

    const fetched = await request(app.getHttpServer())
      .get("/runs/run-1")
      .set("authorization", `Bearer ${token}`)
      .expect(200);
    assert.equal(fetched.body.screenshot, created.body.screenshot);
  });

  it("runs operator steps before the capture", async () => {
    await request(app.getHttpServer())
      .post("/runs")
      .set("authorization", `Bearer ${token}`)
      .send({
        url: "https://example.com/other",
        steps: [
          { type: "fill", selector: "#name", value: "Ada" },
          { type: "click", selector: "#go" },
        ],
      })
      .expect(201);

    assert.deepEqual(browser.performed.at(-1), [
      { type: "navigate", url: "https://example.com/other" },
      { type: "fill", selector: "#name", value: "Ada" },
      { type: "click", selector: "#go" },
      { type: "capture" },
    ]);
  });

  it("rejects a step without a selector", async () => {
    const response = await request(app.getHttpServer())
      .post("/runs")
      .set("authorization", `Bearer ${token}`)
      .send({ url: "https://example.com/form", steps: [{ type: "click", selector: "" }] })
      .expect(400);

    assert.match(response.body.message, /selector/);
    const fetched = await request(app.getHttpServer())
      .get("/runs/run-1")
      .set("authorization", `Bearer ${token}`)
      .expect(200);
    assert.equal(fetched.body.status, "succeeded");
  });

  it("rejects a missing url", async () => {
    const response = await request(app.getHttpServer())
      .post("/runs")
      .set("authorization", `Bearer ${token}`)
      .send({})
      .expect(400);

    assert.match(response.body.message, /url is required/);
  });

  it("rejects an invalid url", async () => {
    const response = await request(app.getHttpServer())
      .post("/runs")
      .set("authorization", `Bearer ${token}`)
      .send({ url: "not a url" })
      .expect(400);

    assert.match(response.body.message, /http/);
  });

  it("returns 404 for an unknown run", async () => {
    await request(app.getHttpServer())
      .get("/runs/missing")
      .set("authorization", `Bearer ${token}`)
      .expect(404);
  });
});

describe("runs http auth", () => {
  let app: INestApplication;

  before(async () => {
    app = await createApp(new FakeBrowser(PNG));
  });

  after(async () => {
    await app.close();
  });

  it("rejects a wrong password", async () => {
    const response = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ username: USER, password: "nope" })
      .expect(401);

    assert.equal(response.body.message, "Invalid credentials");
  });

  it("rejects a login without a password", async () => {
    const response = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ username: USER })
      .expect(400);

    assert.match(response.body.message, /password/);
  });

  it("rejects an anonymous run", async () => {
    await request(app.getHttpServer())
      .post("/runs")
      .send({ url: "https://example.com/form" })
      .expect(401);
  });

  it("rejects a run with a forged token", async () => {
    await request(app.getHttpServer())
      .post("/runs")
      .set("authorization", "Bearer not-a-token")
      .send({ url: "https://example.com/form" })
      .expect(401);
  });

  it("rejects an anonymous read", async () => {
    await request(app.getHttpServer()).get("/runs/run-1").expect(401);
  });
});

describe("runs http capture failure", () => {
  it("returns the failed run when the browser throws", async () => {
    const app = await createApp(new FakeBrowser(new Error("browser down")));
    const token = await signIn(app);

    try {
      const response = await request(app.getHttpServer())
        .post("/runs")
        .set("authorization", `Bearer ${token}`)
        .send({ url: "https://example.com/form" })
        .expect(422);

      assert.equal(response.body.status, "failed");
      assert.equal(response.body.screenshot, null);
      assert.equal(response.body.id, "run-1");
    } finally {
      await app.close();
    }
  });
});
