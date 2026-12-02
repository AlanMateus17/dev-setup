// Conferência da corrente de auditoria (a mesma regra do verificar_auditoria do Python), sem banco nem arquivo:
// quem chama passa as linhas e o que achou da chave e da âncora. Assim o teste cruzado usa a função de verdade.
import { CAMPOS_AUDITORIA, type CamposAuditoria, hashAuditoria, INICIO_CORRENTE } from "./cripto.js";
import type { Ancora } from "./segredos.js";

export type LinhaAuditoria = CamposAuditoria & { id: number; hash_anterior: string; hash: string; assinatura: number };

export type Contexto = {
  /** A chave existe na pasta de segredos (sem ela, só uma corrente 100% v1 do primeiro uso passa). */
  chave: Buffer | null;
  /** A âncora assinada (null se apagada, falsificada ou nunca gravada). */
  ancora: Ancora | null;
  /** Valor de central_config.auditoria_assinada_desde (prova de que a corrente já foi assinada um dia). */
  assinadaDesde: number | null;
};

/** [íntegra, id da primeira linha com problema]. As mesmas regras e as mesmas respostas do Python. */
export function verificarCorrente(linhas: LinhaAuditoria[], ctx: Contexto): [boolean, number | null] {
  const campos = (l: LinhaAuditoria): CamposAuditoria =>
    Object.fromEntries(CAMPOS_AUDITORIA.map((c) => [c, l[c]])) as CamposAuditoria;

  if (!ctx.chave && ctx.assinadaDesde !== null) return [false, ctx.assinadaDesde]; // já foi assinada e a chave sumiu
  if (!ctx.chave) {
    let anterior = INICIO_CORRENTE;
    for (const l of linhas) {
      if (l.assinatura !== 1 || l.hash_anterior !== anterior || l.hash !== hashAuditoria(anterior, campos(l), 1)) return [false, l.id];
      anterior = l.hash;
    }
    return [true, null];
  }
  if (!ctx.ancora) return [false, linhas.length ? linhas[0].id : 0]; // âncora apagada ou falsificada
  const { ultimo, hash: hashUltimo, primeiro } = ctx.ancora;
  let anterior = INICIO_CORRENTE;
  for (const l of linhas) {
    const esperada = l.id >= primeiro ? 2 : 1;
    if (l.assinatura !== esperada || l.hash_anterior !== anterior || l.hash !== hashAuditoria(anterior, campos(l), esperada, ctx.chave)) {
      return [false, l.id];
    }
    anterior = l.hash;
  }
  const fim = linhas.at(-1);
  if (!fim || fim.id !== ultimo || anterior !== hashUltimo) return [false, fim ? fim.id + 1 : ultimo];
  return [true, null];
}
