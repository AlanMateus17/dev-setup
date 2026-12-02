// Cria um usuário (ou troca a senha) no Postgres da Central, pelo motor NestJS (ADR 0031, N3).
// Quem chama é o just central-api usuario NOME: ele pede a senha sem mostrar e manda por stdin, em JSON.
// A senha nunca passa por argumento (apareceria na lista de processos) nem vai para log.
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { z } from "zod";
import { AppModule } from "../app.module.js";
import { AuditoriaService } from "../seguranca/auditoria.service.js";
import { PAPEIS, UsuariosService } from "../seguranca/usuarios.service.js";

const Pedido = z.object({ nome: z.string().min(1).max(60), senha: z.string().max(200), papel: z.enum(PAPEIS) }).strict();

async function lerEntrada(): Promise<string> {
  const partes: Buffer[] = [];
  for await (const p of process.stdin) partes.push(p as Buffer);
  return Buffer.concat(partes).toString("utf8");
}

const dados = Pedido.safeParse(JSON.parse((await lerEntrada()) || "{}"));
if (!dados.success) {
  console.error("Pedido inválido: mande nome, senha e papel (dono, leitor ou bot).");
  process.exit(2);
}
const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
try {
  const usuarios = app.get(UsuariosService);
  const id = await usuarios.salvar(dados.data.nome, dados.data.senha, dados.data.papel);
  await app.get(AuditoriaService).auditar("usuario.salvo", {
    origem: "terminal",
    organizacao_id: await usuarios.orgPadrao(),
    usuario_id: id,
    alvo: dados.data.nome,
    resultado: dados.data.papel,
  });
  console.log(`Usuário ${dados.data.nome} (${dados.data.papel}) salvo no Postgres da Central. Sessões antigas dele foram encerradas.`);
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
} finally {
  await app.close();
}
