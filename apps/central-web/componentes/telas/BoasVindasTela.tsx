"use client";
// Boas-vindas (canvas aprovado de 03/12, celular): escolher para que vai usar e o conforto de leitura.
// O conforto vale na hora, para a pessoa ver como fica; tudo é gravado ao tocar em Começar.
import { useState, useTransition } from "react";
import type { Resultado } from "@/app/acoes";
import { type Eu, type MudarEu, PERFIS, type Perfil } from "@/lib/contratos";
import { INFO_PERFIS } from "@/lib/linguagem";
import { Interruptor } from "../Interruptor";
import { Marca } from "../Marca";

type Props = { inicial: Eu; salvar: (m: MudarEu, depois?: "/") => Promise<Resultado> };

function aplicarNaPagina(classe: string, ligado: boolean) {
  document.documentElement.classList.toggle(classe, ligado);
}

export function BoasVindasTela({ inicial, salvar }: Props) {
  const [perfis, setPerfis] = useState<Perfil[]>(inicial.perfis.length ? inicial.perfis : ["estudar"]);
  const [maior, setMaior] = useState(inicial.texto_maior);
  const [contraste, setContraste] = useState(inicial.alto_contraste);
  const [erro, setErro] = useState("");
  const [enviando, iniciar] = useTransition();
  const algum = perfis.length > 0;

  const alternar = (p: Perfil) => setPerfis((l) => (l.includes(p) ? l.filter((x) => x !== p) : PERFIS.filter((x) => x === p || l.includes(x))));

  const comecar = () =>
    iniciar(async () => {
      const r = await salvar({ perfis, texto_maior: maior, alto_contraste: contraste, boas_vindas_feitas: true }, "/");
      if (r && !r.ok) setErro(r.mensagem);
    });

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-5 px-5 pb-8 pt-7">
      <Marca />
      <header className="flex flex-col gap-1.5">
        <h1 className="font-titulo text-[1.75em] font-bold leading-tight">Olá! Que bom ter você aqui.</h1>
        <p className="text-texto-2">Para que você vai usar a Minha AMtech? Escolha um ou mais. A tela inicial mostra só o que você escolher.</p>
      </header>

      <div role="group" aria-label="Para que você vai usar" className="flex flex-col gap-2.5">
        {PERFIS.map((p) => {
          const ligado = perfis.includes(p);
          const info = INFO_PERFIS[p];
          return (
            <button
              key={p}
              type="button"
              aria-pressed={ligado}
              onClick={() => alternar(p)}
              className={`cartao flex min-h-16 items-center gap-3 rounded-xl border-2 px-3.5 py-3 text-left ${
                ligado ? "border-acao bg-acento-suave text-link" : "border-borda bg-superficie text-texto"
              }`}
            >
              <span
                aria-hidden="true"
                className={`grid size-10 flex-none place-items-center rounded-[10px] font-titulo text-lg font-bold ${ligado ? "bg-acao text-branco" : "bg-borda-suave text-texto"}`}
              >
                {info.letra}
              </span>
              <span className="flex flex-1 flex-col">
                <span className="font-semibold">{info.nome}</span>
                <span className="text-[.9em] text-texto-2">{info.texto}</span>
              </span>
              <span aria-hidden="true" className="font-bold">
                {ligado ? "✓" : ""}
              </span>
            </button>
          );
        })}
      </div>

      <section aria-label="Conforto" className="cartao flex flex-col rounded-xl border border-borda bg-superficie px-4 py-1">
        <Interruptor
          nome="Texto maior"
          texto="Letras maiores em tudo."
          ligado={maior}
          aoMudar={(v) => {
            setMaior(v);
            aplicarNaPagina("texto-maior", v);
          }}
        />
        <Interruptor
          nome="Alto contraste"
          texto="Preto no branco, bordas fortes."
          ligado={contraste}
          aoMudar={(v) => {
            setContraste(v);
            aplicarNaPagina("alto-contraste", v);
          }}
        />
      </section>

      <div className="mt-auto flex flex-col gap-2">
        {algum ? (
          <button type="button" onClick={comecar} disabled={enviando} className="min-h-[52px] rounded-xl bg-acao font-semibold text-branco disabled:opacity-60">
            {enviando ? "Guardando…" : "Começar"}
          </button>
        ) : (
          <p role="status" className="rounded-xl bg-alerta-suave p-3.5 text-center text-alerta-texto">
            Escolha pelo menos uma opção para começar.
          </p>
        )}
        {erro ? (
          <p role="alert" className="rounded-[10px] bg-erro-suave px-3 py-2.5 text-erro">
            {erro}
          </p>
        ) : null}
        <p className="text-center text-[.9em] text-texto-2">Você muda tudo isso depois, em Ajustes.</p>
      </div>
    </main>
  );
}
