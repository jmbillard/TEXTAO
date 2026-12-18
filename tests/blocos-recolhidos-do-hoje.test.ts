/* Os blocos do Hoje que recolhem (#333): todos, em todos os papéis; a escolha de cada bloco lembrada por pessoa neste
   navegador. O Resto do ciclo começa recolhido (#273); os outros, abertos. E-mails inventados. */
import { describe, expect, it } from "vitest";
import {
  alternarBlocoRecolhido,
  blocoRecolhido,
  deFolgaHoje,
  recolheNaFolga,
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
      "pendencias",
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

  it("o bloco Pendências guardado com o id de antes do #604 (precisa) vale como o de agora; o novo vence", () => {
    expect(lerBlocosRecolhidos('{"precisa":true}')).toEqual({ pendencias: true });
    expect(lerBlocosRecolhidos('{"precisa":true,"pendencias":false}')).toEqual({ pendencias: false });
  });
});

/* #570: no dia de folga (pela escala da arte), o Chegou começa recolhido, seja qual for a escolha guardada; abrir vale
   só naquele dia. No plantão (um dia trabalhado), o de sempre. */
describe("o Chegou no dia de folga", () => {
  const dia = (estado: "folga" | "trabalha" | "ausente", plantao = false) =>
    estado === "trabalha"
      ? { dia: "2026-12-13", estado, turno: "Manhã", inicio: "07:00", fim: "16:00", ilha: "", marca: "", plantao }
      : { dia: "2026-12-13", estado, motivo: "" };
  const escala = (equipe: "arte" | "edicao", d: ReturnType<typeof dia>) => [{ equipe, dias: [d] }];

  it("de folga hoje na escala da arte; no plantão, nas férias, sem escala ou de folga noutro dia, não", () => {
    expect(deFolgaHoje(escala("arte", dia("folga")), "2026-12-13")).toBe(true);
    expect(deFolgaHoje(escala("arte", dia("trabalha", true)), "2026-12-13")).toBe(false);
    expect(deFolgaHoje(escala("arte", dia("trabalha")), "2026-12-13")).toBe(false);
    expect(deFolgaHoje(escala("arte", dia("ausente")), "2026-12-13")).toBe(false);
    expect(deFolgaHoje(escala("arte", dia("folga")), "2026-12-14")).toBe(false);
    expect(deFolgaHoje(escala("edicao", dia("folga")), "2026-12-13")).toBe(false);
    expect(deFolgaHoje(undefined, "2026-12-13")).toBe(false);
  });

  it("de folga, o Chegou começa recolhido, mesmo aberto na escolha guardada; os outros seguem a escolha", () => {
    const folga = { deFolga: true, doDia: {} };
    expect(blocoRecolhido({}, "chegou", folga)).toBe(true);
    expect(blocoRecolhido({ chegou: false }, "chegou", folga)).toBe(true);
    expect(blocoRecolhido({}, "meus", folga)).toBe(false);
    expect(blocoRecolhido({ meus: true }, "meus", folga)).toBe(true);
  });

  it("de folga, abrir o Chegou vale no dia, sem mexer na escolha guardada", () => {
    expect(recolheNaFolga("chegou")).toBe(true);
    expect(recolheNaFolga("meus")).toBe(false);
    expect(blocoRecolhido({}, "chegou", { deFolga: true, doDia: { chegou: false } })).toBe(false);
  });

  it("em dia de trabalho, o Chegou segue a escolha guardada (aberto, de início)", () => {
    expect(blocoRecolhido({}, "chegou", { deFolga: false, doDia: { chegou: true } })).toBe(false);
    expect(blocoRecolhido({ chegou: true }, "chegou", { deFolga: false, doDia: {} })).toBe(true);
  });
});
