// Ajuda dos testes do cofre: um keepassxc-cli falso que confere a senha mestra pela entrada padrão (como o CliFalso do Python).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { CofreService, type RodarCli } from "../src/cofre/cofre.service.js";

export const MESTRE = "mestre-de-teste";
const ENTRADAS: Record<string, [string, string, string, string]> = {
  "06 Código e nuvem/github.com": ["alan", "https://github.com", "códigos de recuperação: 1111", "s3nh@-github"],
  "01 Bancos e dinheiro/Nubank": ["alan@x", "", "", "s3nh@-nubank"],
};

/** Imita o keepassxc-cli: confere a senha mestra que chega pela entrada padrão. */
export function cliFalso(chamadas: string[][] = []): RodarCli {
  return async (_cli, args, entrada) => {
    chamadas.push(args);
    if (entrada !== `${MESTRE}\n`) return { codigo: 1, saida: "" };
    const [sub] = args, nome = args.at(-1)!;
    if (sub === "ls") return { codigo: 0, saida: Object.keys(ENTRADAS).map((n) => `${n}\n`).join("") };
    if (!Object.hasOwn(ENTRADAS, nome)) return { codigo: 1, saida: "" };
    const [u, url, notas, senha] = ENTRADAS[nome];
    if (args.includes("--totp")) return { codigo: 1, saida: "" };
    if (args.includes("Password")) return { codigo: 0, saida: `${senha}\n` };
    if (args.includes("Notes")) return { codigo: 0, saida: `${notas}\n` };
    return { codigo: 0, saida: `${u}\n${url}\n` };
  };
}

export function cofreDeTeste(pasta: string, chamadas: string[][] = []) {
  const cf = new CofreService();
  const arq = join(pasta, "c.kdbx");
  writeFileSync(arq, "x");
  const relogio = { t: 1000 };
  Object.assign(cf, { caminhoFixo: arq, cliFixo: "/bin/true", rodar: cliFalso(chamadas), agora: () => relogio.t });
  return { cf, relogio };
}

