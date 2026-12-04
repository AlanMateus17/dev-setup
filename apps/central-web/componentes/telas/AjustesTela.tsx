"use client";
// Ajustes (canvas aprovado de 03/12). N5 parte 1: perfis, conforto e sair; cada mudança é gravada na hora.
// Aparência, silêncio, aparelhos, conta e pessoas chegam na parte 2.
import { useState, useTransition } from "react";
import type { Resultado } from "@/app/acoes";
import { type Eu, type MudarEu, PERFIS, type Perfil } from "@/lib/contratos";
import { INFO_PERFIS } from "@/lib/linguagem";
import { CartaoEmBreve } from "../EmBreve";
import { Interruptor } from "../Interruptor";

type Props = { inicial: Eu; salvar: (m: MudarEu) => Promise<Resultado>; sair: () => Promise<void> };

const PAPEL: Record<Eu["papel"], string> = {
  dono: "Dono: pode fazer tudo e aprovar os pedidos de quem usa com você.",
  leitor: "Pode ver e pedir tarefas simples. O que precisa de ok vai para o dono aprovar.",
  bot: "Assistente automático: só faz o que foi combinado.",
};

export function AjustesTela({ inicial, salvar, sair }: Props) {
  const [eu, setEu] = useState(inicial);
  const [aviso, setAviso] = useState<Resultado | null>(null);
  const [enviando, iniciar] = useTransition();

  const mudar = (m: MudarEu, local: Partial<Eu>, classe?: [string, boolean]) => {
    const antes = eu;
    setEu({ ...eu, ...local });
    if (classe) document.documentElement.classList.toggle(classe[0], classe[1]);
    iniciar(async () => {
      const r = await salvar(m);
      setAviso(r);
      if (!r.ok) {
        setEu(antes);
        if (classe) document.documentElement.classList.toggle(classe[0], !classe[1]);
      }
    });
  };

  const alternarPerfil = (p: Perfil) => {
    const novos = eu.perfis.includes(p) ? eu.perfis.filter((x) => x !== p) : PERFIS.filter((x) => x === p || eu.perfis.includes(x));
    if (novos.length === 0) {
      setAviso({ ok: false, mensagem: "Deixe pelo menos uma opção escolhida: a tela inicial precisa de alguma área." });
      return;
    }
    mudar({ perfis: novos }, { perfis: novos });
  };

  return (
    <div className="flex max-w-[760px] flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="font-titulo text-[1.7em] font-bold leading-tight md:text-[1.9em]">Ajustes</h1>
        <p className="text-texto-2">Deixe a Minha AMtech do seu jeito. Vale em qualquer aparelho.</p>
      </header>

      <section aria-labelledby="a-perfis" className="cartao flex flex-col gap-2.5 rounded-xl border border-borda bg-superficie p-4">
        <h2 id="a-perfis" className="font-titulo text-[1.15em] font-semibold">
          Para que você usa a Minha AMtech?
        </h2>
        <p className="text-[.93em] text-texto-2">Escolha um ou mais. A tela inicial mostra só o que você escolher.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {PERFIS.map((p) => {
            const ligado = eu.perfis.includes(p);
            return (
              <button
                key={p}
                type="button"
                aria-pressed={ligado}
                disabled={enviando}
                onClick={() => alternarPerfil(p)}
                className={`flex min-h-12 items-center justify-between rounded-[10px] border-2 px-4 text-left font-medium ${
                  ligado ? "border-acao bg-acento-suave text-link" : "border-borda bg-superficie text-texto-2"
                }`}
              >
                <span>{INFO_PERFIS[p].nome}</span>
                <span aria-hidden="true">{ligado ? "✓" : "+"}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="a-conforto" className="cartao flex flex-col rounded-xl border border-borda bg-superficie p-4">
        <h2 id="a-conforto" className="mb-1.5 font-titulo text-[1.15em] font-semibold">
          Conforto para ler e usar
        </h2>
        <Interruptor
          nome="Modo simples"
          texto="Só o essencial em cada tela."
          ligado={eu.modo_simples}
          desativado={enviando}
          aoMudar={(v) => mudar({ modo_simples: v }, { modo_simples: v })}
        />
        <Interruptor
          nome="Texto maior"
          texto="Letras maiores em tudo."
          ligado={eu.texto_maior}
          desativado={enviando}
          aoMudar={(v) => mudar({ texto_maior: v }, { texto_maior: v }, ["texto-maior", v])}
        />
        <Interruptor
          nome="Alto contraste"
          texto="Preto no branco, bordas fortes."
          ligado={eu.alto_contraste}
          desativado={enviando}
          aoMudar={(v) => mudar({ alto_contraste: v }, { alto_contraste: v }, ["alto-contraste", v])}
        />
      </section>

      {aviso ? (
        <p role={aviso.ok ? "status" : "alert"} className={`rounded-[10px] px-3 py-2.5 ${aviso.ok ? "bg-sucesso-suave text-sucesso" : "bg-erro-suave text-erro"}`}>
          {aviso.mensagem}
        </p>
      ) : null}

      <CartaoEmBreve
        idTitulo="a-mais"
        rotulo="Mais ajustes"
        titulo="Aparência, silêncio, aparelhos e pessoas"
        texto="Claro ou escuro, horário sem avisos, os aparelhos conectados, trocar a senha e convidar quem usa com você."
      />

      <section aria-labelledby="a-conta" className="cartao flex flex-col gap-3 rounded-xl border border-borda bg-superficie p-4">
        <h2 id="a-conta" className="font-titulo text-[1.15em] font-semibold">
          Sua conta
        </h2>
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="grid size-11 flex-none place-items-center rounded-full bg-acento-suave font-semibold uppercase text-link">
            {eu.usuario.slice(0, 2)}
          </span>
          <div className="flex flex-col">
            <span className="font-semibold">{eu.usuario}</span>
            <span className="text-[.9em] text-texto-2">{PAPEL[eu.papel]}</span>
          </div>
        </div>
        <form action={sair}>
          <button type="submit" className="min-h-12 w-full rounded-[10px] border border-erro bg-superficie font-medium text-erro">
            Sair
          </button>
        </form>
      </section>
    </div>
  );
}
