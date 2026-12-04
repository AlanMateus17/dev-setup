import { type MiddlewareConsumer, Module, type NestModule } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { CofreController } from "./cofre/cofre.controller.js";
import { CofreService } from "./cofre/cofre.service.js";
import { EuController } from "./eu/eu.controller.js";
import { EuService } from "./eu/eu.service.js";
import { OpenApiController } from "./openapi/openapi.js";
import { PrismaService } from "./prisma/prisma.service.js";
import { AprovacoesService } from "./receitas/aprovacoes.service.js";
import { ExecutorService } from "./receitas/executor.service.js";
import { ReceitasController } from "./receitas/receitas.controller.js";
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
  controllers: [SaudeController, OpenApiController, SessaoController, AuditoriaController, ReceitasController, CofreController, EuController],
  providers: [
    PrismaService,
    SaudeService,
    UsuariosService,
    SessoesService,
    AuditoriaService,
    ExecutorService,
    AprovacoesService,
    CofreService,
    EuService,
    // Toda rota exige sessão (e CSRF quando muda algo), menos as marcadas com @Publico() (ADR 0031, N3).
    { provide: APP_GUARD, useClass: SegurancaGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(ProtecaoMiddleware).forRoutes("*");
  }
}
