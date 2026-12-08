import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpException,
  Inject,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import {
  InvalidRunIdError,
  InvalidRunUrlError,
  RunId,
} from "@bertuai/domain";

import { RequireAccessToken } from "../auth/require-access-token.ts";
import { InvalidPlanError } from "../planning/invalid-plan.error.ts";
import { CaptureFailedError } from "./capture-failed.error.ts";
import { CaptureRun } from "./capture-run.ts";
import { toRunResponse } from "./run-response.ts";
import type { RunRepository } from "./run-repository.ts";
import { RUN_REPOSITORY } from "./tokens.ts";

@UseGuards(RequireAccessToken)
@Controller("runs")
export class RunsController {
  private readonly captureRun: CaptureRun;
  private readonly runs: RunRepository;

  constructor(
    @Inject(CaptureRun) captureRun: CaptureRun,
    @Inject(RUN_REPOSITORY) runs: RunRepository,
  ) {
    this.captureRun = captureRun;
    this.runs = runs;
  }

  @Post()
  async create(@Body() body: { url?: unknown; steps?: unknown }) {
    if (typeof body?.url !== "string" || body.url.trim() === "") {
      throw new BadRequestException("url is required");
    }

    try {
      const run = await this.captureRun.execute(body.url, body.steps);
      return toRunResponse(run);
    } catch (error) {
      if (error instanceof InvalidRunUrlError || error instanceof InvalidPlanError) {
        throw new BadRequestException(error.message);
      }
      if (error instanceof CaptureFailedError) {
        throw new HttpException(toRunResponse(error.run), 422);
      }
      throw error;
    }
  }

  @Get(":id")
  async get(@Param("id") id: string) {
    let runId: RunId;
    try {
      runId = RunId.from(id);
    } catch (error) {
      if (error instanceof InvalidRunIdError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    const run = await this.runs.findById(runId);
    if (!run) {
      throw new NotFoundException(`Run ${id} not found`);
    }

    return toRunResponse(run);
  }
}
