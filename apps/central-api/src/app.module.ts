import { type MiddlewareConsumer, Module, type NestModule } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { OpenApiController } from "./openapi/openapi.js";
import { PrismaService } from "./prisma/prisma.service.js";
import { SaudeController } from "./saude/saude.controller.js";
import { SaudeService } from "./saude/saude.service.js";
import { AuditoriaController } from "./seguranca/auditoria.controller.js";
import { AuditoriaService } from "./seguranca/auditoria.service.js";
import { SegurancaGuard } from "./seguranca/guarda.js";
import { ProtecaoMiddleware } from "./seguranca/protecao.middleware.js";
import { SessaoController } from "./seguranca/sessao.controller.js";
import { SessoesService } from "./seguranca/sessoes.service.js";
import { UsuariosService } from "./seguranca/usuarios.service.js";

@Module({
  controllers: [SaudeController, OpenApiController, SessaoController, AuditoriaController],
  providers: [
    PrismaService,
    SaudeService,
    UsuariosService,
    SessoesService,
    AuditoriaService,
    // Toda rota exige sessão (e CSRF quando muda algo), menos as marcadas com @Publico() (ADR 0031, N3).
    { provide: APP_GUARD, useClass: SegurancaGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(ProtecaoMiddleware).forRoutes("*");
  }
}
