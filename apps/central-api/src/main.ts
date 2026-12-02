// Motor da Central em NestJS (ADR 0031, N2). Escuta só em 127.0.0.1; na N8 assume a porta 8700 no lugar do FastAPI.
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";

export const HOST = "127.0.0.1";
const porta = Number(process.env.CENTRAL_API_PORTA ?? 8701);

const app = await NestFactory.create<NestExpressApplication>(AppModule);
app.disable("x-powered-by");
app.enableShutdownHooks();
await app.listen(porta, HOST);
console.log(`Motor da Central em http://${HOST}:${porta}/api/saude (Ctrl+C para parar)`);
