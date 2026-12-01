/* Os blocos do Hoje que recolhem (#333): todos, em todos os papéis; a escolha de cada bloco lembrada por pessoa neste
   navegador. O Resto do ciclo começa recolhido (#273); os outros, abertos. E-mails inventados. */
import { describe, expect, it } from "vitest";
import {
  alternarBlocoRecolhido,
  blocoRecolhido,
  chaveDosBlocosRecolhidos,
  lerBlocosRecolhidos,
} from "../src/modelo/hoje";

describe("os blocos recolhidos do Hoje", () => {
  it("de início, só O resto do ciclo vem recolhido", () => {
    expect(blocoRecolhido({}, "ciclo")).toBe(true);
    for (const id of [
      "meus",
      "chegou",
      "avisos",
      "precisa",
      "fila",
      "escala",
      "panorama",
    ] as const)
      expect(blocoRecolhido({}, id)).toBe(false);
  });

  it("alternar guarda a escolha do bloco, sem mexer nos outros", () => {
    const um = alternarBlocoRecolhido({}, "meus");
    expect(um).toEqual({ meus: true });
    expect(blocoRecolhido(um, "meus")).toBe(true);
    const dois = alternarBlocoRecolhido(um, "ciclo");
    expect(dois).toEqual({ meus: true, ciclo: false });
    expect(blocoRecolhido(dois, "ciclo")).toBe(false);
    expect(blocoRecolhido(alternarBlocoRecolhido(dois, "meus"), "meus")).toBe(
      false,
    );
  });

  it("a chave é por pessoa (o e-mail em minúsculas); sem e-mail, a do navegador", () => {
    expect(chaveDosBlocosRecolhidos("Lia.Moraes@Exemplo.com ")).toBe(
      "promeiro.hoje.recolhidos:lia.moraes@exemplo.com",
    );
    expect(chaveDosBlocosRecolhidos("")).toBe("promeiro.hoje.recolhidos");
  });

  it("o guardado estragado ou de outro formato vira nada guardado; só valem os blocos conhecidos e os sim/não", () => {
    expect(lerBlocosRecolhidos(null)).toEqual({});
    expect(lerBlocosRecolhidos("{quebrado")).toEqual({});
    expect(lerBlocosRecolhidos("[1,2]")).toEqual({});
    expect(
      lerBlocosRecolhidos(
        '{"meus":true,"ciclo":false,"outro":true,"fila":"sim"}',
      ),
    ).toEqual({ meus: true, ciclo: false });
  });
});
