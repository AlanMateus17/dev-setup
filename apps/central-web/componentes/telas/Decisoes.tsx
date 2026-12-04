"use client";
// "Precisa da sua resposta" (canvas): cada pedido que espera um ok, com "Agora não" e "Pode fazer".
// Quem não pode aprovar vê "Esperando o dono aprovar", sem botões.
import { useState, useTransition } from "react";
import type { Resultado } from "@/app/acoes";

export type Decisao = { id: string; titulo: string; detalhe: string };

type Props = { podeAprovar: boolean; decisoes: Decisao[]; decidir: (id: string, acao: "aprovar" | "recusar") => Promise<Resultado> };

export function Decisoes({ podeAprovar, decisoes, decidir }: Props) {
  const [aviso, setAviso] = useState<Resultado | null>(null);
  const [respondidas, setRespondidas] = useState<string[]>([]);
  const [enviando, iniciar] = useTransition();
  const lista = decisoes.filter((d) => !respondidas.includes(d.id));

  const responder = (id: string, acao: "aprovar" | "recusar") =>
    iniciar(async () => {
      const r = await decidir(id, acao);
      setAviso(r);
      if (r.ok) setRespondidas((l) => [...l, id]);
    });

  if (!podeAprovar) {
    return (
      <section aria-labelledby="t-espera" className="cartao flex flex-col gap-1.5 rounded-[14px] border border-borda bg-superficie p-4 md:p-5">
        <h2 id="t-espera" className="font-titulo text-[1.1em] font-semibold md:text-[1.2em]">
          Esperando o dono aprovar
        </h2>
        {lista.length ? (
          lista.map((d) => (
            <p key={d.id}>
              <strong>{d.titulo}</strong>
              <br />
              <span className="text-[.93em] text-texto-2">{d.detalhe}</span>
            </p>
          ))
        ) : (
          <p className="text-texto-2">Nada esperando agora.</p>
        )}
      </section>
    );
  }

  return (
    <section aria-labelledby="t-decidir" className="cartao flex flex-col rounded-[14px] border-2 border-acao bg-superficie p-4 md:p-5">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 id="t-decidir" className="font-titulo text-[1.1em] font-semibold md:text-[1.2em]">
          Precisa da sua resposta
        </h2>
        <span className="rounded-full bg-acao px-2.5 py-0.5 text-[.85em] font-semibold text-branco">{lista.length}</span>
      </div>
      {lista.map((d) => (
        <div key={d.id} className="flex flex-wrap items-center gap-3 border-t border-borda-suave py-3.5">
          <div className="flex min-w-0 flex-[1_1_260px] flex-col">
            <span className="font-semibold">{d.titulo}</span>
            <span className="text-[.93em] text-texto-2">{d.detalhe}</span>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <button
              type="button"
              disabled={enviando}
              onClick={() => responder(d.id, "recusar")}
              className="min-h-11 rounded-[10px] border border-borda bg-superficie px-4 font-medium text-texto disabled:opacity-60"
            >
              Agora não
            </button>
            <button
              type="button"
              disabled={enviando}
              onClick={() => responder(d.id, "aprovar")}
              className="min-h-11 rounded-[10px] border border-acao bg-acao px-4 font-semibold text-branco disabled:opacity-60"
            >
              Pode fazer
            </button>
          </div>
        </div>
      ))}
      {lista.length === 0 ? <p className="mt-2 font-medium text-sucesso">Tudo respondido. Nada esperando por você.</p> : null}
      {aviso ? (
        <p role={aviso.ok ? "status" : "alert"} className={`mt-2 rounded-[10px] px-3 py-2.5 ${aviso.ok ? "bg-sucesso-suave text-sucesso" : "bg-erro-suave text-erro"}`}>
          {aviso.mensagem}
        </p>
      ) : null}
    </section>
  );
}
