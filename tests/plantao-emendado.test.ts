// @vitest-environment node
/* O plantão emendado (#396): dias de plantão seguidos (um feriado colado no fim de semana) vão num card só, mandado na
   véspera do primeiro dia. As regras sem rede: qual plantão emendado começa num dia, o quando ("25 a 27/12"), o
   retrato juntado (com a supervisão de cada parte, quando ela muda) e o card. Nomes e e-mails inventados. */
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { cartaoDoPlantao, juntarRetratos, oQueMudouNoPlantao, plantaoEmendado, plantaoQueComecaEm, quandoDoPlantao, retratoComparavel } from '../servidor/cartao-do-plantao.mjs';

const ANA = { email: 'ana.lima@empresa.com', nome: 'Ana Lima' };
const BIA = { email: 'bia.souza@empresa.com', nome: 'Bia Souza' };
// sexta 25/12/2026 (Natal), sábado 26 e domingo 27; segunda 1/2/2027 (um feriado depois do fim de semana)
const textos = (c: unknown): string[] => (Array.isArray(c) ? c.flatMap(textos) : c && typeof c === 'object' ? [...('text' in c ? [String((c as { text: unknown }).text)] : []), ...Object.entries(c).filter(([k]) => k !== 'text').flatMap(([, v]) => textos(v))] : []);

describe('o plantão emendado (#396)', () => {
  const feriados = [{ dia: '2026-12-25' }, { dia: '2026-12-24' }, { dia: '2027-02-01' }];
  const de = (dia: string) => plantaoQueComecaEm(dia, feriados);

  it('o feriado colado no fim de semana começa um plantão só, com os dias seguidos; o fim de semana colado não começa outro', () => {
    // a véspera de Natal e o Natal (dois feriados) e o fim de semana: um plantão de 24 a 27/12
    expect(plantaoEmendado('2026-12-24', de)).toEqual({ chave: '2026-12-24', dias: ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'], partes: [{ chave: '2026-12-24', dias: ['2026-12-24'] }, { chave: '2026-12-25', dias: ['2026-12-25'] }, { chave: '2026-12-26', dias: ['2026-12-26', '2026-12-27'] }] });
    expect(plantaoEmendado('2026-12-25', de)).toBeNull();
    expect(plantaoEmendado('2026-12-26', de)).toBeNull();
    // o fim de semana com a segunda de feriado: o plantão começa no sábado e vai até a segunda
    expect(plantaoEmendado('2027-01-30', de)).toMatchObject({ chave: '2027-01-30', dias: ['2027-01-30', '2027-01-31', '2027-02-01'] });
    expect(plantaoEmendado('2027-02-01', de)).toBeNull();
    // o fim de semana sozinho continua como era
    expect(plantaoEmendado('2026-12-05', de)).toEqual({ chave: '2026-12-05', dias: ['2026-12-05', '2026-12-06'], partes: [{ chave: '2026-12-05', dias: ['2026-12-05', '2026-12-06'] }] });
    expect(plantaoEmendado('2026-12-04', de)).toBeNull();
  });

  it('o quando de mais de dois dias: "24 a 27/12"; na virada do mês, "30/1 a 1/2"', () => {
    expect(quandoDoPlantao({ dias: ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'] })).toBe('24 a 27/12');
    expect(quandoDoPlantao({ dias: ['2027-01-30', '2027-01-31', '2027-02-01'] })).toBe('30/1 a 1/2');
    // o retrato guardado (só o primeiro e o último dia) também
    expect(quandoDoPlantao({ dias: ['2026-12-25', '2026-12-27'] })).toBe('25 a 27/12');
    expect(quandoDoPlantao({ dias: ['2026-12-05', '2026-12-06'] })).toBe('5 e 6/12');
  });

  const natal = { supervisor: ANA, dias: [{ dia: '2026-12-25', pessoas: [{ ...ANA, horario: 'De 8h às 17h' }] }] };
  const fds = { supervisor: BIA, dias: [{ dia: '2026-12-26', pessoas: [{ ...BIA, horario: 'De 8h às 17h' }] }, { dia: '2026-12-27', pessoas: [] }] };
  const partes = [
    { plantao: { chave: '2026-12-25', dias: ['2026-12-25'] }, retrato: natal },
    { plantao: { chave: '2026-12-26', dias: ['2026-12-26', '2026-12-27'] }, retrato: fds },
  ];

  it('o retrato juntado: os dias seguidos e a supervisão de cada parte, quando ela muda; a mesma pessoa, uma linha só', () => {
    const r = juntarRetratos(partes);
    expect(r.dias.map((d: { dia: string }) => d.dia)).toEqual(['2026-12-25', '2026-12-26', '2026-12-27']);
    expect(r.supervisor).toBeNull();
    expect(r.supervisores).toEqual([
      { quando: '25/12', supervisor: ANA },
      { quando: '26 e 27/12', supervisor: BIA },
    ]);
    const igual = juntarRetratos([partes[0], { ...partes[1], retrato: { ...fds, supervisor: ANA } }]);
    expect(igual.supervisor).toEqual(ANA);
    expect(igual.supervisores).toBeUndefined();
    // uma parte só: o retrato dela, igual
    expect(juntarRetratos([partes[1]])).toEqual(fds);
  });

  it('o card: "PLANTÃO - 25 A 27/12", a supervisão de cada parte e os três dias', () => {
    const r = juntarRetratos(partes);
    const c = cartaoDoPlantao(r, { plantao: { chave: '2026-12-25', dias: ['2026-12-25', '2026-12-26', '2026-12-27'] } });
    expect(textos(c)).toEqual(['🗓️', 'PLANTÃO - 25 A 27/12', 'Supervisão: Ana Lima (25/12) · Bia Souza (26 e 27/12)', 'SEXTA 25/12', 'De 8h às 17h – Ana Lima', 'SÁBADO 26/12', 'De 8h às 17h – Bia Souza', 'DOMINGO 27/12', 'ninguém no plantão']);
  });

  it('o que mudou na supervisão de uma parte; a supervisão conta na comparação', () => {
    const antes = juntarRetratos(partes);
    const depois = juntarRetratos([{ ...partes[0], retrato: { ...natal, supervisor: BIA } }, partes[1]]);
    expect(retratoComparavel(antes)).not.toBe(retratoComparavel(depois));
    expect(oQueMudouNoPlantao(antes, depois)).toEqual(['Supervisão: Ana Lima (25/12) · Bia Souza (26 e 27/12) → Bia Souza']);
  });
});
