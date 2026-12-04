// OpenAPI 3.1 gerado dos contratos em Zod (ADR 0031): o esquema nunca é escrito à mão.
import { Controller, Get } from "@nestjs/common";
import { z } from "zod";
// Importado para registrar o contrato no z.globalRegistry antes de gerar o documento.
import "../saude/saude.schema.js";
import "../seguranca/seguranca.schema.js";
import "../receitas/receitas.schema.js";
import "../cofre/cofre.controller.js";
import "../eu/eu.schema.js";
import { Publico } from "../seguranca/guarda.js";

/** Todo contrato com .meta({ id }) vira um esquema em components/schemas, com $ref no formato do OpenAPI. */
function esquemas(): Record<string, unknown> {
  const { schemas } = z.toJSONSchema(z.globalRegistry, { io: "output", uri: (id) => `#/components/schemas/${id}` });
  return Object.fromEntries(
    Object.entries(schemas).map(([id, s]) => {
      const { $schema: _ignorado, $id: _id, ...resto } = s as Record<string, unknown>;
      return [id, resto];
    }),
  );
}

export function documentoOpenApi() {
  const json = (id: string) => ({ "application/json": { schema: { $ref: `#/components/schemas/${id}` } } });
  const saude = json("Saude");
  const erro = (description: string) => ({ description, content: json("Erro") });
  const csrf = [{ name: "X-CSRF-Token", in: "header", required: true, schema: { type: "string" } }];
  return {
    openapi: "3.1.0",
    info: { title: "Motor da Central AMtech", version: "0.1.0", description: "API da Central (NestJS). Só em 127.0.0.1." },
    paths: {
      "/api/saude": {
        get: {
          summary: "Saúde do motor e do banco",
          responses: {
            "200": { description: "Motor e banco no ar", content: saude },
            "503": { description: "O banco não respondeu", content: saude },
          },
        },
      },
      "/api/login": {
        post: {
          summary: "Entrar com usuário e senha (abre a sessão no cookie central_sessao, HttpOnly e SameSite=Strict)",
          requestBody: { required: true, content: json("Login") },
          responses: {
            "200": { description: "Entrou; traz o código CSRF", content: json("Sessao") },
            "400": erro("Faltou usuário ou senha"),
            "401": erro("Usuário ou senha incorretos, ou bloqueado por 15 min"),
          },
        },
      },
      "/api/eu": {
        get: {
          summary: "Quem sou eu: papel, perfis escolhidos e conforto (Modo simples, Texto maior, Alto contraste)",
          responses: { "200": { description: "Perfis e conforto", content: json("Eu") }, "401": erro("Sem sessão") },
        },
        put: {
          summary: "Mudar perfis e conforto (só os campos mandados)",
          parameters: csrf,
          requestBody: { required: true, content: json("MudarEu") },
          responses: {
            "200": { description: "Gravado; devolve tudo como ficou", content: json("Eu") },
            "400": erro("Campo a mais, perfil desconhecido ou nenhuma área escolhida"),
            "401": erro("Sem sessão"),
            "403": erro("Sem o código CSRF"),
          },
        },
      },
      "/api/sessao": {
        get: {
          summary: "Quem está na sessão e o código CSRF",
          responses: { "200": { description: "Sessão ativa", content: json("Sessao") }, "401": erro("Sem sessão") },
        },
      },
      "/api/sair": {
        post: {
          summary: "Sair (apaga a sessão)",
          parameters: csrf,
          responses: { "200": { description: "Saiu" }, "401": erro("Sem sessão"), "403": erro("CSRF ausente ou errado") },
        },
      },
      "/api/auditoria": {
        get: {
          summary: "Corrente de auditoria e últimas 50 linhas (só o papel dono)",
          responses: {
            "200": { description: "Conferência e linhas", content: json("Auditoria") },
            "401": erro("Sem sessão"),
            "403": erro("Papel sem permissão"),
          },
        },
      },
      "/api/receitas": { get: { summary: "Receitas que aparecem, por área (as proibidas nunca), e se o seu papel pode pedir", responses: { "200": { description: "Receitas por área" }, "401": erro("Sem sessão") } } },
      "/api/rodar": {
        post: {
          summary: "Pedir uma receita da allowlist (automático e avisa rodam; pede-ok vira aprovação)",
          parameters: csrf,
          requestBody: { required: true, content: json("PedidoReceita") },
          responses: {
            "201": { description: "Começou", content: json("Rodar") },
            "202": { description: "Esperando aprovação", content: json("Rodar") },
            "400": erro("Fora da allowlist"),
            "403": erro("Papel sem permissão ou CSRF"),
            "409": erro("Sem vaga ou a mesma receita já rodando"),
          },
        },
      },
      "/api/aprovacoes": { get: { summary: "Aprovações pendentes da organização", responses: { "200": { description: "Pendentes" } } } },
      "/api/aprovacoes/{id}": {
        post: {
          summary: "Aprovar ou recusar (uso único, dentro da validade; a allowlist é conferida de novo)",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, ...csrf],
          requestBody: { required: true, content: json("Decisao") },
          responses: { "200": { description: "Decidida" }, "400": erro("Confirmação não bate"), "403": erro("Papel não aprova"), "404": erro("Não existe"), "409": erro("Já decidida, expirada, sem vaga ou allowlist mudou") },
        },
      },
      "/api/execucoes/{id}": {
        get: {
          summary: "Saída de uma execução, a partir da posição desde",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, { name: "desde", in: "query", schema: { type: "integer" } }],
          responses: { "200": { description: "Linhas novas", content: json("Execucao") }, "404": erro("Não existe") },
        },
      },
      "/api/cofre": { get: { summary: "Estado do cofre nesta sessão (só o dono)", responses: { "200": { description: "Estado" }, "403": erro("Só o dono") } } },
      "/api/cofre/abrir": { post: { summary: "Desbloquear por 5, 15, 30 ou 60 min", parameters: csrf, requestBody: { required: true, content: json("AbrirCofre") }, responses: { "200": { description: "Aberto" }, "401": erro("Senha mestra errada ou bloqueado") } } },
      "/api/cofre/trancar": { post: { summary: "Trancar agora", parameters: csrf, responses: { "200": { description: "Trancado" } } } },
      "/api/cofre/entradas": { get: { summary: "Nomes das entradas (com busca sem acento)", responses: { "200": { description: "Lista" }, "401": erro("Trancado") } } },
      "/api/cofre/entrada": { get: { summary: "Usuário, URL e se tem notas ou TOTP (sem a senha)", responses: { "200": { description: "Detalhe" }, "404": erro("Não existe") } } },
      "/api/cofre/segredo": { post: { summary: "Ler senha, TOTP ou notas (pelo celular, pede a senha mestra de novo)", parameters: csrf, requestBody: { required: true, content: json("PedirSegredo") }, responses: { "200": { description: "Valor" }, "403": erro("Confirmação do celular falhou"), "404": erro("Não existe") } } },
      "/api/cofre/o-que-guardar": { get: { summary: "Inventário do setup (docs/senhas.md) e onde está no cofre", responses: { "200": { description: "Itens" } } } },
      "/api/openapi.json": {
        get: { summary: "Este documento", responses: { "200": { description: "OpenAPI 3.1" } } },
      },
    },
    components: { schemas: esquemas() },
  };
}

@Publico()
@Controller("api")
export class OpenApiController {
  @Get("openapi.json")
  ver() {
    return documentoOpenApi();
  }
}
