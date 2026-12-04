// Linguagem do dia a dia nas telas comuns (ADR 0031, item 3). A lista de termos proibidos é a de data/coerencia.json
// (telas_comuns), a mesma que o teste de linguagem lê: uma fonte só.
import coerencia from "../../../data/coerencia.json";
import type { Perfil } from "./contratos";

export const TERMOS_PROIBIDOS: readonly string[] = coerencia.telas_comuns.termos_proibidos;

export function temTermoProibido(texto: string): string | null {
  const baixo = texto.toLowerCase();
  return TERMOS_PROIBIDOS.find((t) => baixo.includes(t.toLowerCase())) ?? null;
}

/**
 * A primeira frase de uma descrição técnica, sem o que vem entre parênteses ou depois de dois-pontos.
 * Se ainda sobrar termo técnico, vira um texto genérico: a pessoa nunca vê comando, arquivo ou sigla.
 */
export function textoSimples(descricao: string, padrao = "Um pedido espera a sua resposta"): string {
  const curto = descricao
    .replace(/\([^)]*\)/g, "")
    .split(/[:;·]/)[0]
    .replace(/\s+/g, " ")
    .trim();
  if (!curto || temTermoProibido(curto)) return padrao;
  return curto.charAt(0).toUpperCase() + curto.slice(1);
}

export const INFO_PERFIS: Record<Perfil, { nome: string; texto: string; letra: string }> = {
  estudar: { nome: "Estudar", texto: "Aulas, exercícios e o seu progresso", letra: "E" },
  ensinar: { nome: "Ensinar", texto: "Preparar aulas e materiais para a turma", letra: "A" },
  negocio: { nome: "Cuidar de um negócio", texto: "Vendas, clientes, contas e divulgação", letra: "N" },
  vida: { nome: "Organizar a vida", texto: "Tarefas, lembretes, arquivos e senhas", letra: "V" },
};

export const FUSO = "America/Sao_Paulo";

export function saudacao(nome: string, agora: Date = new Date()): string {
  const hora = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hourCycle: "h23", timeZone: FUSO }).format(agora));
  const parte = hora < 5 ? "Boa noite" : hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  return `${parte}, ${nome.charAt(0).toUpperCase()}${nome.slice(1)}`;
}

export function dataPorExtenso(agora: Date = new Date()): string {
  const t = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: FUSO }).format(agora);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function hora(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: FUSO }).format(new Date(iso));
}
