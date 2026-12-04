// Casca das áreas (ADR 0031): trilho no computador, barra no celular. Sem sessão vai para Entrar; sem Boas-vindas, para lá.
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Barra, Trilho } from "@/componentes/Navegacao";
import { lerEu } from "@/lib/api";

export default async function Casca({ children }: { children: ReactNode }) {
  const eu = await lerEu();
  if (!eu) redirect("/entrar");
  if (!eu.boas_vindas_feitas) redirect("/boas-vindas");
  return (
    <div className="flex min-h-dvh">
      <Trilho />
      <main id="conteudo" className="min-w-0 flex-1 px-4 pb-28 pt-5 md:p-8">
        {children}
      </main>
      <Barra />
    </div>
  );
}
