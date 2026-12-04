// Início (canvas aprovado de 03/12, computador e celular). Só as áreas dos perfis escolhidos (ADR 0031, item 1).
// N5 parte 1: pedido e "Precisa da sua resposta" com dado real; os cartões das áreas ganham dado na parte 3.
import type { Resultado } from "@/app/acoes";
import type { Eu, Perfil } from "@/lib/contratos";
import { dataPorExtenso, saudacao } from "@/lib/linguagem";
import { CartaoEmBreve } from "../EmBreve";
import { type Decisao, Decisoes } from "./Decisoes";
import { PedidoCaixa } from "./PedidoCaixa";

const SUGESTOES: Record<Perfil, string[]> = {
  estudar: ["Continuar minha aula"],
  ensinar: ["Preparar a aula de amanhã"],
  negocio: ["Ver as vendas de hoje"],
  vida: ["Lembrar de algo", "Achar um arquivo"],
};

const CARTOES: Record<Perfil, { rotulo: string; titulo: string; texto: string }> = {
  estudar: { rotulo: "Estudar", titulo: "Continuar de onde parou", texto: "A sua próxima aula e o seu progresso aparecem aqui." },
  ensinar: { rotulo: "Ensinar", titulo: "Próxima aula para dar", texto: "A próxima aula da turma e o que falta preparar aparecem aqui." },
  negocio: { rotulo: "Cuidar de um negócio", titulo: "Seu negócio hoje", texto: "Vendas, clientes e contas aparecem aqui quando a área Meu negócio ficar pronta." },
  vida: { rotulo: "Organizar a vida", titulo: "Para hoje", texto: "As suas tarefas e lembretes do dia aparecem aqui." },
};

type Props = {
  eu: Eu;
  decisoes: Decisao[] | null;
  agora: Date;
  decidir: (id: string, acao: "aprovar" | "recusar") => Promise<Resultado>;
};

export function InicioTela({ eu, decisoes, agora, decidir }: Props) {
  const sugestoes = eu.perfis.flatMap((p) => SUGESTOES[p]).slice(0, 4);
  return (
    <div className="flex max-w-[980px] flex-col gap-4 md:gap-5">
      <header className="flex flex-col gap-0.5">
        <span className="text-texto-2">{dataPorExtenso(agora)}</span>
        <h1 className="font-titulo text-[1.6em] font-bold leading-tight md:text-[1.9em]">{saudacao(eu.usuario, agora)}</h1>
      </header>

      <PedidoCaixa sugestoes={sugestoes.length ? sugestoes : ["Lembrar de algo"]} />

      {decisoes === null ? (
        <p role="alert" className="cartao rounded-[14px] border border-borda bg-superficie p-4 text-texto-2">
          Não deu para ver os pedidos que esperam a sua resposta agora. Tente de novo em instantes.
        </p>
      ) : (
        <Decisoes podeAprovar={eu.pode_aprovar} decisoes={decisoes} decidir={decidir} />
      )}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-4 md:gap-5">
        {eu.perfis.map((p) => (
          <CartaoEmBreve key={p} idTitulo={`t-${p}`} {...CARTOES[p]} />
        ))}
        {eu.modo_simples ? null : (
          <CartaoEmBreve
            idTitulo="t-fora"
            rotulo="Enquanto você estava fora"
            titulo="O que aconteceu"
            texto="A cópia de segurança da noite e o que o assistente terminou aparecem aqui."
          />
        )}
      </div>
    </div>
  );
}
