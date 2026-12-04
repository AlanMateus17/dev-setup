"use server";
// Ações da tela (ADR 0031, N5). Rodam no servidor: o Next confere a origem de cada envio, e o motor confere sessão e CSRF.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { decidir, entrar, ErroMotor, mudarEu, sair } from "@/lib/api";
import { type MudarEu, MudarEuSchema } from "@/lib/contratos";

export type Resultado = { ok: boolean; mensagem: string };

function mensagem(e: unknown, padrao: string): string {
  return e instanceof ErroMotor ? e.message : padrao;
}

export async function entrarAcao(_antes: Resultado | null, dados: FormData): Promise<Resultado> {
  const usuario = String(dados.get("usuario") ?? "").trim();
  const senha = String(dados.get("senha") ?? "");
  if (!usuario || !senha) return { ok: false, mensagem: "Escreva o seu nome de usuário e a senha." };
  try {
    await entrar(usuario, senha);
  } catch (e) {
    return { ok: false, mensagem: mensagem(e, "Não deu para entrar agora. Tente de novo.") };
  }
  redirect("/");
}

/** Grava perfis e conforto; com depois, vai para outra tela (ex.: o Início, ao terminar as Boas-vindas). */
export async function salvarEu(m: MudarEu, depois?: "/"): Promise<Resultado> {
  const dados = MudarEuSchema.safeParse(m);
  if (!dados.success) return { ok: false, mensagem: "Escolha pelo menos uma opção." };
  try {
    await mudarEu(dados.data);
  } catch (e) {
    return { ok: false, mensagem: mensagem(e, "Não deu para guardar agora. Tente de novo.") };
  }
  revalidatePath("/", "layout");
  if (depois) redirect(depois);
  return { ok: true, mensagem: "Guardado." };
}

export async function decidirAcao(id: string, acao: "aprovar" | "recusar"): Promise<Resultado> {
  try {
    await decidir(id, acao);
  } catch (e) {
    return { ok: false, mensagem: mensagem(e, "Não deu para responder agora. Tente de novo.") };
  }
  revalidatePath("/");
  return { ok: true, mensagem: acao === "aprovar" ? "Combinado: vai começar. Avisamos quando terminar." : "Tudo bem, ficou para depois." };
}

export async function sairAcao(): Promise<void> {
  try {
    await sair();
  } catch {
    // Sem sessão no motor, o cookie já foi apagado no finally do sair(): basta voltar para a entrada.
  }
  redirect("/entrar");
}
