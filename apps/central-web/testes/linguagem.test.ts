// ADR 0031, item 3: textos simples, saudação e data no fuso de Brasília.
import { describe, expect, it } from "vitest";
import { dataPorExtenso, hora, saudacao, TERMOS_PROIBIDOS, temTermoProibido, textoSimples } from "@/lib/linguagem";

describe("termos proibidos", () => {
  it("vêm de data/coerencia.json (telas_comuns), a mesma lista do teste das telas", () => {
    expect(TERMOS_PROIBIDOS.length).toBeGreaterThan(0);
    expect(TERMOS_PROIBIDOS).toContain("just ");
  });

  it("acha termo técnico em qualquer caixa", () => {
    expect(temTermoProibido("Rode JUST backup")).toBe("just ");
    expect(temTermoProibido("Fazer a cópia de segurança")).toBeNull();
  });
});

describe("textoSimples", () => {
  it("fica com a primeira frase, sem parênteses nem o que vem depois de dois-pontos", () => {
    expect(textoSimples("Backup agora (o mesmo do agendamento das 22h30)")).toBe("Backup agora");
    expect(textoSimples("atualizar a Central: baixa a versão nova")).toBe("Atualizar a Central");
  });

  it("com termo técnico ou vazio, vira o texto genérico", () => {
    expect(textoSimples("Roda just validar no PC")).toBe("Um pedido espera a sua resposta");
    expect(textoSimples("Lê data/central.json")).toBe("Um pedido espera a sua resposta");
    expect(textoSimples("")).toBe("Um pedido espera a sua resposta");
  });
});

describe("saudação e datas (fuso de Brasília)", () => {
  it("bom dia, boa tarde e boa noite pela hora de Brasília", () => {
    expect(saudacao("alan", new Date("2026-12-04T11:00:00Z"))).toBe("Bom dia, Alan"); // 8h em Brasília
    expect(saudacao("alan", new Date("2026-12-04T17:00:00Z"))).toBe("Boa tarde, Alan"); // 14h
    expect(saudacao("maria", new Date("2026-12-04T23:30:00Z"))).toBe("Boa noite, Maria"); // 20h30
  });

  it("data por extenso com a primeira letra maiúscula e hora em 24 h", () => {
    expect(dataPorExtenso(new Date("2026-12-03T15:00:00Z"))).toBe("Quinta-feira, 3 de dezembro");
    expect(hora("2026-12-04T13:05:00.000Z")).toBe("10:05");
  });
});
