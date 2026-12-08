import "reflect-metadata";

import { NestFactory } from "@nestjs/core";

import { AppModule } from "./app.module.ts";

const app = await NestFactory.create(AppModule);
const origin = process.env.CORS_ORIGIN;
app.enableCors({
  origin: origin ? origin.split(",") : true,
  allowedHeaders: ["content-type", "authorization"],
});
await app.listen(process.env.PORT ?? 3000);
