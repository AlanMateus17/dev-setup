"use client";
// "O que você quer fazer hoje?" (ADR 0031, item 5). O assistente que entende o pedido chega na N7; até lá a caixa diz isso,
// sem fingir que fez algo.
import { useState } from "react";

const AINDA_NAO = "O assistente que entende pedidos chega numa próxima versão da Minha AMtech. Por enquanto, guarde a ideia e peça depois.";

export function PedidoCaixa({ sugestoes }: { sugestoes: string[] }) {
  const [pedido, setPedido] = useState("");
  const [resposta, setResposta] = useState("");
  const pedir = () => setResposta(pedido.trim() ? AINDA_NAO : "Escreva o que você quer fazer, ou toque numa sugestão.");
  return (
    <section aria-labelledby="t-pedido" className="flex flex-col gap-3.5 rounded-2xl bg-primaria p-[18px] text-branco md:p-6">
      <label id="t-pedido" htmlFor="pedido" className="font-titulo text-[1.2em] font-semibold leading-snug md:text-[1.35em]">
        O que você quer fazer hoje?
      </label>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          pedir();
        }}
      >
        <input
          id="pedido"
          value={pedido}
          onChange={(e) => setPedido(e.target.value)}
          placeholder="Escreva do seu jeito, como numa conversa"
          className="min-h-[52px] min-w-0 flex-[1_1_240px] rounded-xl border-0 bg-superficie px-4 text-[1.05em] text-texto"
        />
        <button type="submit" className="min-h-[52px] rounded-xl bg-acao px-6 font-semibold text-branco">
          Pedir
        </button>
      </form>
      <div className="flex flex-wrap gap-2" aria-label="Sugestões">
        {sugestoes.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setPedido(s);
              setResposta("");
            }}
            className="min-h-10 rounded-full border border-branco-18 bg-branco-08 px-3.5 text-[.93em] text-branco"
          >
            {s}
          </button>
        ))}
      </div>
      {resposta ? (
        <p role="status" className="rounded-[10px] bg-branco-14 px-3.5 py-3">
          {resposta}
        </p>
      ) : null}
    </section>
  );
}
