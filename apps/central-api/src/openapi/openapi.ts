// OpenAPI 3.1 gerado dos contratos em Zod (ADR 0031): o esquema nunca é escrito à mão.
import { Controller, Get } from "@nestjs/common";
import { z } from "zod";
// Importado para registrar o contrato no z.globalRegistry antes de gerar o documento.
import "../saude/saude.schema.js";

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
  const saude = { "application/json": { schema: { $ref: "#/components/schemas/Saude" } } };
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
      "/api/openapi.json": {
        get: { summary: "Este documento", responses: { "200": { description: "OpenAPI 3.1" } } },
      },
    },
    components: { schemas: esquemas() },
  };
}

@Controller("api")
export class OpenApiController {
  @Get("openapi.json")
  ver() {
    return documentoOpenApi();
  }
}
