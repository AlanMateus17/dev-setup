import { AjustesTela } from "@/componentes/telas/AjustesTela";
import { lerEu } from "@/lib/api";
import { sairAcao, salvarEu } from "../../acoes";

export const metadata = { title: "Ajustes · Minha AMtech" };

export default async function Ajustes() {
  const eu = await lerEu();
  if (!eu) return null;
  return <AjustesTela inicial={eu} salvar={salvarEu} sair={sairAcao} />;
}
