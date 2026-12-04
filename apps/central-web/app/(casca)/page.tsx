import type { Decisao } from "@/componentes/telas/Decisoes";
import { InicioTela } from "@/componentes/telas/InicioTela";
import { lerAprovacoes, lerEu } from "@/lib/api";
import { hora, textoSimples } from "@/lib/linguagem";
import { decidirAcao } from "../acoes";

export default async function Inicio() {
  const eu = await lerEu();
  if (!eu) return null; // a casca já levou para Entrar
  let decisoes: Decisao[] | null = null;
  try {
    const a = await lerAprovacoes();
    decisoes = a.pendentes.map((p) => ({
      id: p.id,
      titulo: textoSimples(p.descricao),
      detalhe: `Pedido às ${hora(p.criado)} · vale até ${hora(p.expira)}`,
    }));
  } catch {
    decisoes = null;
  }
  return <InicioTela eu={eu} decisoes={decisoes} agora={new Date()} decidir={decidirAcao} />;
}
