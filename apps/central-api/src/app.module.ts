import { Module } from "@nestjs/common";
import { OpenApiController } from "./openapi/openapi.js";
import { PrismaService } from "./prisma/prisma.service.js";
import { SaudeController } from "./saude/saude.controller.js";
import { SaudeService } from "./saude/saude.service.js";

@Module({
  controllers: [SaudeController, OpenApiController],
  providers: [PrismaService, SaudeService],
})
export class AppModule {}
