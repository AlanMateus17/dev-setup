"use client";
// Menu da Minha AMtech (ADR 0031, item 3): trilho com as 6 áreas no computador e barra com 5 no celular, como no canvas.
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Simbolo } from "./Marca";

type Area = { href: string; nome: string; curto: string; icone: ReactNode; noCelular: boolean };

const traco = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const AREAS: Area[] = [
  { href: "/", nome: "Início", curto: "Início", noCelular: true, icone: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /> },
  {
    href: "/aprender",
    nome: "Aprender",
    curto: "Aprender",
    noCelular: true,
    icone: <path d="M2 6h7a3 3 0 0 1 3 3v11a2 2 0 0 0-2-2H2zM22 6h-7a3 3 0 0 0-3 3v11a2 2 0 0 1 2-2h8z" />,
  },
  {
    href: "/negocio",
    nome: "Meu negócio",
    curto: "Negócio",
    noCelular: false,
    icone: <path d="M3 7h18v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />,
  },
  { href: "/assistente", nome: "Assistente", curto: "Assistente", noCelular: true, icone: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /> },
  {
    href: "/arquivos",
    nome: "Meus arquivos",
    curto: "Arquivos",
    noCelular: true,
    icone: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  },
  {
    href: "/ajustes",
    nome: "Ajustes",
    curto: "Ajustes",
    noCelular: true,
    icone: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
      </>
    ),
  },
];

function ativa(caminho: string, href: string): boolean {
  return href === "/" ? caminho === "/" : caminho === href || caminho.startsWith(`${href}/`);
}

export function Trilho() {
  const caminho = usePathname();
  return (
    <nav aria-label="Menu principal" className="sticky top-0 hidden h-dvh w-[248px] flex-none flex-col gap-1 bg-primaria px-3 py-4 text-branco md:flex">
      <div className="flex items-center gap-3 px-2 pb-5 pt-2">
        <Simbolo className="h-[31px] w-[30px]" />
        <div className="flex flex-col">
          <span className="font-titulo text-xl font-bold leading-none tracking-[.08em]">AMTECH</span>
          <span className="mt-1 text-xs text-texto-escuro-2">Minha AMtech</span>
        </div>
      </div>
      {AREAS.map((a) => {
        const aqui = ativa(caminho, a.href);
        return (
          <Link
            key={a.href}
            href={a.href}
            aria-current={aqui ? "page" : undefined}
            className={`flex min-h-11 items-center rounded-[10px] px-3 no-underline ${aqui ? "bg-acao font-semibold text-branco" : "text-branco hover:bg-branco-08"}`}
          >
            {a.nome}
          </Link>
        );
      })}
    </nav>
  );
}

export function Barra() {
  const caminho = usePathname();
  return (
    <nav
      aria-label="Menu do celular"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-borda bg-superficie px-1 pt-1.5 pb-[calc(10px+env(safe-area-inset-bottom))] md:hidden"
    >
      {AREAS.filter((a) => a.noCelular).map((a) => {
        const aqui = ativa(caminho, a.href);
        return (
          <Link
            key={a.href}
            href={a.href}
            aria-current={aqui ? "page" : undefined}
            className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 text-[11px] no-underline ${aqui ? "font-semibold text-link" : "text-texto-2"}`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[22px]" {...traco}>
              {a.icone}
            </svg>
            {a.curto}
          </Link>
        );
      })}
    </nav>
  );
}
