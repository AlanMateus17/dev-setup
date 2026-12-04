// Telas da N5 (canvas aprovado de 03/12): comportamento e linguagem do dia a dia (ADR 0031, item 3).
// O teste de linguagem lê os termos proibidos de data/coerencia.json e procura em todo texto visível, rótulo e placeholder.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PaginaEmBreve } from "@/componentes/EmBreve";
import { Barra, Trilho } from "@/componentes/Navegacao";
import { AjustesTela } from "@/componentes/telas/AjustesTela";
import { BoasVindasTela } from "@/componentes/telas/BoasVindasTela";
import { Decisoes } from "@/componentes/telas/Decisoes";
import { EntrarTela } from "@/componentes/telas/EntrarTela";
import { InicioTela } from "@/componentes/telas/InicioTela";
import type { Eu } from "@/lib/contratos";
import { TERMOS_PROIBIDOS } from "@/lib/linguagem";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

afterEach(() => {
  cleanup();
  document.documentElement.className = "";
});

const ALAN: Eu = {
  usuario: "alan",
  papel: "dono",
  pode_aprovar: true,
  perfis: ["estudar", "ensinar"],
  modo_simples: true,
  texto_maior: false,
  alto_contraste: false,
  boas_vindas_feitas: true,
};
const MARIA: Eu = { ...ALAN, usuario: "maria", papel: "leitor", pode_aprovar: false, perfis: ["vida"] };
const ok = vi.fn(async () => ({ ok: true, mensagem: "Guardado." }));
const AGORA = new Date("2026-12-03T17:00:00Z");
const DECISOES = [{ id: "a1", titulo: "Backup agora", detalhe: "Pedido às 13:50 · vale até 14:20" }];

/** Todo texto que a pessoa vê ou ouve (leitor de tela): conteúdo, aria-label, placeholder e title. */
function textoVisivel(el: HTMLElement): string {
  const atributos = [...el.querySelectorAll("[aria-label],[placeholder],[title]")].flatMap((n) =>
    ["aria-label", "placeholder", "title"].map((a) => n.getAttribute(a) ?? ""),
  );
  return [el.textContent ?? "", ...atributos].join("\n");
}

const TELAS: [string, () => ReactElement][] = [
  ["Entrar", () => <EntrarTela acao={ok} />],
  ["Boas-vindas", () => <BoasVindasTela inicial={{ ...ALAN, perfis: [], boas_vindas_feitas: false }} salvar={ok} />],
  ["Início (dono)", () => <InicioTela eu={{ ...ALAN, modo_simples: false, perfis: ["estudar", "ensinar", "negocio", "vida"] }} decisoes={DECISOES} agora={AGORA} decidir={ok} />],
  ["Início (pessoa comum)", () => <InicioTela eu={MARIA} decisoes={DECISOES} agora={AGORA} decidir={ok} />],
  ["Início (sem resposta do motor)", () => <InicioTela eu={ALAN} decisoes={null} agora={AGORA} decidir={ok} />],
  ["Ajustes", () => <AjustesTela inicial={ALAN} salvar={ok} sair={async () => {}} />],
  ["Menu", () => (
    <>
      <Trilho />
      <Barra />
    </>
  )],
  ["Área em breve", () => <PaginaEmBreve titulo="Aprender" texto="Aulas, exercícios e o seu progresso." />],
];

describe("linguagem do dia a dia: nenhum termo proibido nas telas comuns", () => {
  it.each(TELAS)("%s", (_nome, tela) => {
    const { container } = render(tela());
    const texto = textoVisivel(container).toLowerCase();
    for (const termo of TERMOS_PROIBIDOS) expect(texto, `"${termo}"`).not.toContain(termo.toLowerCase());
  });
});

describe("Boas-vindas", () => {
  it("sem nenhuma opção, não deixa começar e diz o porquê", () => {
    render(<BoasVindasTela inicial={{ ...ALAN, perfis: [], boas_vindas_feitas: false }} salvar={ok} />);
    fireEvent.click(screen.getByRole("button", { name: /Estudar/ })); // vem marcado: desmarca
    expect(screen.queryByRole("button", { name: "Começar" })).toBeNull();
    expect(screen.getByRole("status").textContent).toMatch(/pelo menos uma opção/);
  });

  it("Começar grava perfis na ordem da tela, o conforto e as Boas-vindas, e vai para o Início", async () => {
    const salvar = vi.fn(async () => ({ ok: true, mensagem: "" }));
    render(<BoasVindasTela inicial={{ ...ALAN, perfis: [], boas_vindas_feitas: false }} salvar={salvar} />);
    fireEvent.click(screen.getByRole("button", { name: /Organizar a vida/ }));
    fireEvent.click(screen.getByRole("button", { name: "Texto maior" }));
    expect(document.documentElement.classList.contains("texto-maior")).toBe(true); // vale na hora
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Começar" })));
    expect(salvar).toHaveBeenCalledWith({ perfis: ["estudar", "vida"], texto_maior: true, alto_contraste: false, boas_vindas_feitas: true }, "/");
  });
});

describe("Início", () => {
  it("mostra só as áreas dos perfis escolhidos", () => {
    render(<InicioTela eu={ALAN} decisoes={[]} agora={AGORA} decidir={ok} />);
    expect(screen.getByRole("heading", { name: "Continuar de onde parou" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Próxima aula para dar" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Seu negócio hoje" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Para hoje" })).toBeNull();
  });

  it("no Modo simples, sem o cartão do que aconteceu enquanto estava fora", () => {
    const { rerender } = render(<InicioTela eu={ALAN} decisoes={[]} agora={AGORA} decidir={ok} />);
    expect(screen.queryByText("Enquanto você estava fora")).toBeNull();
    rerender(<InicioTela eu={{ ...ALAN, modo_simples: false }} decisoes={[]} agora={AGORA} decidir={ok} />);
    expect(screen.getByText("Enquanto você estava fora")).toBeTruthy();
  });

  it("saúda pelo nome, na hora de Brasília", () => {
    render(<InicioTela eu={ALAN} decisoes={[]} agora={AGORA} decidir={ok} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Boa tarde, Alan");
  });

  it("o pedido não finge que fez algo: diz que o assistente ainda vai chegar", () => {
    render(<InicioTela eu={ALAN} decisoes={[]} agora={AGORA} decidir={ok} />);
    fireEvent.click(screen.getByRole("button", { name: "Continuar minha aula" }));
    fireEvent.click(screen.getByRole("button", { name: "Pedir" }));
    expect(screen.getByRole("status").textContent).toMatch(/próxima versão/);
  });
});

describe("Precisa da sua resposta", () => {
  it("Pode fazer chama a aprovação e tira o pedido da lista", async () => {
    const decidir = vi.fn(async () => ({ ok: true, mensagem: "Combinado: vai começar. Avisamos quando terminar." }));
    render(<Decisoes podeAprovar decisoes={DECISOES} decidir={decidir} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Pode fazer" })));
    expect(decidir).toHaveBeenCalledWith("a1", "aprovar");
    expect(screen.getByText("Tudo respondido. Nada esperando por você.")).toBeTruthy();
  });

  it("se o motor recusar, o pedido fica e o erro aparece", async () => {
    const decidir = vi.fn(async () => ({ ok: false, mensagem: "Essa aprovação já foi decidida ou expirou. Peça de novo." }));
    render(<Decisoes podeAprovar decisoes={DECISOES} decidir={decidir} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Agora não" })));
    expect(screen.getByRole("alert").textContent).toMatch(/expirou/);
    expect(screen.getByText("Backup agora")).toBeTruthy();
  });

  it("quem não pode aprovar vê a espera, sem botões", () => {
    render(<Decisoes podeAprovar={false} decisoes={DECISOES} decidir={ok} />);
    expect(screen.getByRole("heading", { name: "Esperando o dono aprovar" })).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("Ajustes", () => {
  it("não deixa tirar a última área escolhida", () => {
    const salvar = vi.fn(ok);
    render(<AjustesTela inicial={{ ...ALAN, perfis: ["estudar"] }} salvar={salvar} sair={async () => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Estudar/ }));
    expect(salvar).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toMatch(/pelo menos uma opção/);
  });

  it("Alto contraste vale na hora e é gravado", async () => {
    const salvar = vi.fn(ok);
    render(<AjustesTela inicial={ALAN} salvar={salvar} sair={async () => {}} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Alto contraste" })));
    expect(document.documentElement.classList.contains("alto-contraste")).toBe(true);
    expect(salvar).toHaveBeenCalledWith({ alto_contraste: true });
  });

  it("se não der para gravar, volta como estava", async () => {
    const salvar = vi.fn(async () => ({ ok: false, mensagem: "Não deu para guardar agora. Tente de novo." }));
    render(<AjustesTela inicial={ALAN} salvar={salvar} sair={async () => {}} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Texto maior" })));
    expect(screen.getByRole("button", { name: "Texto maior" }).getAttribute("aria-pressed")).toBe("false");
    expect(document.documentElement.classList.contains("texto-maior")).toBe(false);
  });

  it("explica o papel de quem entrou em palavras simples", () => {
    render(<AjustesTela inicial={MARIA} salvar={ok} sair={async () => {}} />);
    expect(screen.getByText(/O que precisa de ok vai para o dono aprovar/)).toBeTruthy();
  });
});

describe("menu", () => {
  it("6 áreas no computador e 5 no celular, com a atual marcada", () => {
    render(
      <>
        <Trilho />
        <Barra />
      </>,
    );
    const [computador, celular] = screen.getAllByRole("navigation");
    expect(computador.querySelectorAll("a")).toHaveLength(6);
    expect(celular.querySelectorAll("a")).toHaveLength(5);
    expect(computador.querySelector("[aria-current=page]")?.textContent).toBe("Início");
  });
});
