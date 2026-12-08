import { Controller, Get } from "@nestjs/common";

@Controller()
export class HealthController {
  @Get("health")
  status(): { status: "ok" } {
    return { status: "ok" };
  }
}
