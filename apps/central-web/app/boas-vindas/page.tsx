import { redirect } from "next/navigation";
import { BoasVindasTela } from "@/componentes/telas/BoasVindasTela";
import { lerEu } from "@/lib/api";
import { salvarEu } from "../acoes";

export const metadata = { title: "Boas-vindas · Minha AMtech" };

export default async function BoasVindas() {
  const eu = await lerEu();
  if (!eu) redirect("/entrar");
  return <BoasVindasTela inicial={eu} salvar={salvarEu} />;
}
