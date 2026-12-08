import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DeterministicPlanner } from "../src/planning/deterministic-planner.ts";
import { InvalidPlanError } from "../src/planning/invalid-plan.error.ts";
import {
  ModelPlanner,
  parsePlan,
  type ModelCompletion,
} from "../src/planning/model-planner.ts";
import { parseSteps } from "../src/planning/steps.ts";

describe("DeterministicPlanner", () => {
  it("navigates to the requested url and then captures", async () => {
    const actions = await new DeterministicPlanner().plan(
      "https://example.com/form",
    );

    assert.deepEqual(actions, [
      { type: "navigate", url: "https://example.com/form" },
      { type: "capture" },
    ]);
  });
});

describe("ModelPlanner", () => {
  it("parses actions returned by the completion port", async () => {
    const completion: ModelCompletion = {
      async complete(prompt: string): Promise<string> {
        assert.match(prompt, /https:\/\/example.com\/form/);
        return JSON.stringify({
          actions: [
            { type: "navigate", url: "https://planned.example/page" },
            { type: "capture" },
          ],
        });
      },
    };

    const actions = await new ModelPlanner(completion).plan(
      "https://example.com/form",
    );

    assert.deepEqual(actions, [
      { type: "navigate", url: "https://planned.example/page" },
      { type: "capture" },
    ]);
  });

  it("rejects a plan that is not the action json", () => {
    assert.throws(() => parsePlan("open the page"), InvalidPlanError);
    assert.throws(
      () => parsePlan(JSON.stringify({ actions: [{ type: "navigate" }] })),
      InvalidPlanError,
    );
    assert.throws(
      () => parsePlan(JSON.stringify({ actions: [{ type: "scroll" }] })),
      InvalidPlanError,
    );
  });

  it("parses click and fill actions", () => {
    assert.deepEqual(
      parsePlan(
        JSON.stringify({
          actions: [
            { type: "click", selector: " #go " },
            { type: "fill", selector: "#name", value: "Ada" },
          ],
        }),
      ),
      [
        { type: "click", selector: "#go" },
        { type: "fill", selector: "#name", value: "Ada" },
      ],
    );
  });
});

describe("parseSteps", () => {
  it("accepts click and fill steps", () => {
    assert.deepEqual(parseSteps([{ type: "click", selector: "#go" }]), [
      { type: "click", selector: "#go" },
    ]);
  });

  it("rejects a navigate step and a missing list", () => {
    assert.throws(() => parseSteps({ type: "click" }), InvalidPlanError);
    assert.throws(
      () => parseSteps([{ type: "navigate", url: "https://example.com" }]),
      /click or fill/,
    );
  });
});
