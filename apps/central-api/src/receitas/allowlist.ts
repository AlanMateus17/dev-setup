// Allowlist da Central (ADR 0023, mantida na ADR 0031, N4): o que pode rodar, com que argumentos e em que nível.
// Fonte única: data/central.json. Mesmas regras do tools/central/allowlist.py (o teste cruzado compara as duas respostas).
// A conferência do arquivo inteiro (--check, receita do justfile sem classificação etc.) continua no Python, no just check.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const NIVEIS_EXECUTAVEIS = ["automatico", "avisa", "pede-ok"] as const;
export type Nivel = (typeof NIVEIS_EXECUTAVEIS)[number];
const MAX_VALOR = 1000;

export type Arg = { nome: string; padrao?: string; tipo?: string; max?: number; obrigatorio?: boolean; repetir?: boolean; flag?: string };
export type Receita = {
  area: string;
  nivel: string;
  descricao?: string;
  motivo?: string;
  celular?: boolean;
  args?: Arg[];
  subcomandos?: Record<string, string[]>;
  subcomandos_pede_ok?: string[];
  subcomandos_avisa?: string[];
  opcoes?: string[];
  opcoes_pede_ok?: string[];
  opcoes_so_leitura?: string[];
  confirmacao_dupla?: boolean;
  timeout?: number;
  python?: string;
};
export type Allowlist = {
  padroes: Record<string, string>;
  areas: Record<string, unknown>;
  aprovacao?: { validade_min?: number };
  receitas: Record<string, Receita>;
};
export type Pedido = { receita: string; campos?: Record<string, unknown>; opcoes?: string[]; subcomando?: string | null };

export class ErroAllowlist extends Error {}

/**
 * Sobe a partir de `inicio` até a pasta que tem `data/central.json` e `justfile` (a raiz do dev-setup); null se não achar.
 * Contar níveis ("../../../../") quebrava no build: em src/receitas/ chegava à raiz, mas em dist/src/receitas/ parava em apps/
 * e o /api/rodar respondia 500 (v2.87.1).
 */
export function acharRaiz(inicio: string): string | null {
  let pasta = inicio;
  for (;;) {
    if (existsSync(join(pasta, "data", "central.json")) && existsSync(join(pasta, "justfile"))) return pasta;
    const acima = dirname(pasta);
    if (acima === pasta) return null;
    pasta = acima;
  }
}

let raizAchada: string | null = null;

export function raizDoRepositorio(): string {
  if (process.env.AMTECH_RAIZ) return process.env.AMTECH_RAIZ;
  raizAchada ??= acharRaiz(dirname(fileURLToPath(import.meta.url)));
  if (!raizAchada) throw new Error("Não achei a pasta do dev-setup (data/central.json) acima do motor. Defina AMTECH_RAIZ com o caminho dela.");
  return raizAchada;
}

export function carregar(raiz = raizDoRepositorio()): Allowlist {
  return JSON.parse(readFileSync(join(raiz, "data", "central.json"), "utf8")) as Allowlist;
}

/** Número de caracteres como o len() do Python (pontos de código, não unidades UTF-16). */
const tamanho = (s: string) => Array.from(s).length;
// Espaço em branco do Python (str.isspace): difere do \s do JavaScript em \x1c-\x1f, \x85 (só Python) e \ufeff (só JS).
const ESPACO = "\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
const PONTAS = new RegExp(`^[${ESPACO}]+|[${ESPACO}]+$`, "gu");
const SEPARADOR = new RegExp(`[${ESPACO}]+`, "u");
/** str.strip() do Python. */
const strip = (s: string) => s.replace(PONTAS, "");

function padrao(dados: Allowlist, ref: string): RegExp | null {
  if (ref.startsWith("texto:")) return null;
  const texto = dados.padroes[ref] ?? ref;
  // fullmatch do Python: o padrão inteiro precisa casar com o valor inteiro.
  return new RegExp(`^(?:${texto})$`, "u");
}

function limpar(valor: unknown, nome: string, textoMax: number | null): string {
  if (typeof valor !== "string") throw new ErroAllowlist(`'${nome}' precisa ser texto`);
  let v = strip(valor);
  if (textoMax !== null) {
    v = strip(v.replaceAll("\r", "\n").split("\n").join(" "));
    if (tamanho(v) > textoMax) throw new ErroAllowlist(`'${nome}' passa de ${textoMax} caracteres`);
  } else if (tamanho(v) > MAX_VALOR) {
    throw new ErroAllowlist(`'${nome}' grande demais`);
  }
  if (v.includes("\x00")) throw new ErroAllowlist(`'${nome}' tem caractere proibido`);
  if (v.startsWith("-")) throw new ErroAllowlist(`'${nome}' não pode começar com '-'`);
  return v;
}

function validar(dados: Allowlist, ref: string, valor: unknown, nome: string): string {
  if (ref.startsWith("texto:")) {
    const v = limpar(valor, nome, Number(ref.split(":", 2)[1]));
    if (!v) throw new ErroAllowlist(`'${nome}' está vazio`);
    return v;
  }
  const v = limpar(valor, nome, null);
  if (!padrao(dados, ref)!.test(v)) throw new ErroAllowlist(`'${nome}' = '${v}' fora do formato permitido`);
  return v;
}

export function nivelMaior(a: Nivel, b: Nivel): Nivel {
  return NIVEIS_EXECUTAVEIS.indexOf(a) >= NIVEIS_EXECUTAVEIS.indexOf(b) ? a : b;
}

const vazio = (v: unknown) => v === undefined || v === null || (typeof v === "string" && !strip(v));

/** Valida o pedido e devolve [argumentos depois do nome da receita, nível efetivo]. Erro se não puder rodar. */
export function montar(dados: Allowlist, p: Pedido): [string[], Nivel] {
  const campos: Record<string, unknown> = { ...(p.campos ?? {}) };
  const opcoes = [...(p.opcoes ?? [])];
  const r = Object.hasOwn(dados.receitas, p.receita) ? dados.receitas[p.receita] : undefined;
  if (!r) throw new ErroAllowlist(`receita '${p.receita}' não existe na allowlist`);
  if (!(NIVEIS_EXECUTAVEIS as readonly string[]).includes(r.nivel)) {
    throw new ErroAllowlist(`'${p.receita}' só roda no terminal: ${r.motivo ?? r.nivel}`);
  }
  let nivel = r.nivel as Nivel;
  const args: string[] = [];
  const sub = p.subcomando || null;
  if (r.subcomandos && Object.keys(r.subcomandos).length) {
    if (sub === null || !Object.hasOwn(r.subcomandos, sub)) throw new ErroAllowlist(`subcomando '${sub}' não permitido em '${p.receita}'`);
    args.push(sub);
    r.subcomandos[sub].forEach((ref, i) => args.push(validar(dados, ref, campos[`sub_${i + 1}`] ?? "", `${sub} #${i + 1}`)));
    if (r.subcomandos_pede_ok?.includes(sub)) nivel = nivelMaior(nivel, "pede-ok");
    else if (r.subcomandos_avisa?.includes(sub)) nivel = nivelMaior(nivel, "avisa");
  } else if (sub) {
    throw new ErroAllowlist(`'${p.receita}' não tem subcomandos`);
  }
  for (const a of r.args ?? []) {
    const valor = campos[a.nome] ?? "";
    if (vazio(valor)) {
      if (a.obrigatorio ?? true) throw new ErroAllowlist(`falta '${a.nome}'`);
      continue;
    }
    const ref = a.tipo === "texto" ? `texto:${a.max}` : a.padrao!;
    const partes = a.repetir
      ? limpar(valor, a.nome, null).split(SEPARADOR).filter(Boolean).map((parte) => validar(dados, ref, parte, a.nome))
      : [validar(dados, ref, valor, a.nome)];
    for (const parte of partes) args.push(...(a.flag ? [a.flag, parte] : [parte]));
  }
  const conhecidos = new Set([...(r.args ?? []).map((a) => a.nome), "sub_1", "sub_2", "sub_3"]);
  const extras = Object.keys(campos).filter((c) => !conhecidos.has(c)).sort();
  if (extras.length) throw new ErroAllowlist(`campos desconhecidos: ${extras.join(", ")}`);
  const permitidas = new Set([...(r.opcoes ?? []), ...(r.opcoes_pede_ok ?? [])]);
  for (const o of opcoes) {
    if (!permitidas.has(o)) throw new ErroAllowlist(`opção '${o}' não permitida em '${p.receita}'`);
    if (r.opcoes_pede_ok?.includes(o)) nivel = nivelMaior(nivel, "pede-ok");
    if (!args.includes(o)) args.push(o);
  }
  const soLeitura = new Set(r.opcoes_so_leitura ?? []);
  // só baixa se nada (subcomando, opção) subiu o nível: ex.: site --checar só confere; sem ele, recria o site
  if (soLeitura.size && opcoes.some((o) => soLeitura.has(o)) && nivel === r.nivel) nivel = "automatico";
  return [args, nivel];
}

/** Receitas que aparecem para alguém, por área (as proibidas nunca aparecem). */
export function visiveis(dados: Allowlist): Record<string, { nome: string; receita: Receita }[]> {
  const porArea: Record<string, { nome: string; receita: Receita }[]> = {};
  for (const [nome, r] of Object.entries(dados.receitas)) {
    if (r.nivel !== "proibido") (porArea[r.area] ??= []).push({ nome, receita: r });
  }
  return porArea;
}
