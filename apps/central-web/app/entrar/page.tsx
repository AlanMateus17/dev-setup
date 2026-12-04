import { redirect } from "next/navigation";
import { EntrarTela } from "@/componentes/telas/EntrarTela";
import { lerSessao } from "@/lib/api";
import { entrarAcao } from "../acoes";

export const metadata = { title: "Entrar · Minha AMtech" };

export default async function Entrar() {
  if (await lerSessao().catch(() => null)) redirect("/");
  return <EntrarTela acao={entrarAcao} />;
}
