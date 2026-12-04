"use client";
// Entrar (ADR 0031): usuário e senha, com o erro dito em português e o que fazer.
import { useActionState } from "react";
import type { Resultado } from "@/app/acoes";
import { Marca } from "../Marca";

type Props = { acao: (antes: Resultado | null, dados: FormData) => Promise<Resultado> };

export function EntrarTela({ acao }: Props) {
  const [estado, enviar, enviando] = useActionState(acao, null);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col justify-center gap-6 px-5 py-8">
      <Marca />
      <div className="flex flex-col gap-1.5">
        <h1 className="font-titulo text-[1.75em] font-bold leading-tight">Entrar na Minha AMtech</h1>
        <p className="text-texto-2">Use o nome e a senha que você recebeu.</p>
      </div>
      <form action={enviar} className="cartao flex flex-col gap-4 rounded-xl border border-borda bg-superficie p-5">
        <label className="flex flex-col gap-1 font-medium">
          Nome de usuário
          <input
            name="usuario"
            autoComplete="username"
            required
            className="min-h-12 rounded-[10px] border border-borda-campo bg-superficie px-3 font-normal text-texto"
          />
        </label>
        <label className="flex flex-col gap-1 font-medium">
          Senha
          <input
            name="senha"
            type="password"
            autoComplete="current-password"
            required
            className="min-h-12 rounded-[10px] border border-borda-campo bg-superficie px-3 font-normal text-texto"
          />
        </label>
        {estado && !estado.ok ? (
          <p role="alert" className="rounded-[10px] bg-erro-suave px-3 py-2.5 text-erro">
            {estado.mensagem}
          </p>
        ) : null}
        <button type="submit" disabled={enviando} className="min-h-[52px] rounded-xl bg-acao font-semibold text-branco disabled:opacity-60">
          {enviando ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}
