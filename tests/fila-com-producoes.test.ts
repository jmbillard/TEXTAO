import { describe, expect, it } from 'vitest';
import type { Andamento, Resumo } from '../src/dados/armazenamento';
import { nomeComAPraca, partesDoNome } from '../src/modelo/agendaNaSanfona';
import { comAsProducoes, ehSoProducao, montarSemana } from '../src/ui/fila';

/* A Agenda da Fila junta, aos cards dos roteiros enviados, todas as outras Produções, sem repetir. */

const roteiro = (id: string, dataExibicao: string) => ({ id, meta: { claquete: `Show ${id}`, praca: 'RJ', dataExibicao, revisar: [] }, trello: { estado: 'enviado', em: '2026-12-01T12:00:00Z' } }) as unknown as Resumo;
const andamento = (producao: string, extra: Partial<Andamento> = {}) =>
  ({ status: [], designers: [], entregue: false, entrega: null, producao, card: { id: producao, claquete: `Show ${producao}`, praca: 'SP', exibe: '2026-12-09', designers: [], artes: { aProduzir: 2, entregues: 0 } }, ...extra }) as unknown as Andamento;

describe('comAsProducoes', () => {
  it('o card que nasceu no PROMeiro não repete como Produção', () => {
    const r = comAsProducoes([roteiro('rot1', '2026-12-09')], { rot1: andamento('p1') }, [
      { roteiro: 'rot1', andamento: andamento('p1') },
      { roteiro: null, andamento: andamento('p2', { designers: ['Designer Um'], status: ['PRODUZINDO'] }) },
    ]);
    expect(r.lista.map((x) => x.id)).toEqual(['rot1', 'producao:p2']);
    expect(r.lista.map(ehSoProducao)).toEqual([false, true]);
    const s = montarSemana(r.lista, r.andamento, new Date(2026, 11, 8), 0);
    const cards = s.dias.find((d) => d.iso === '2026-12-09')!.cards;
    expect(cards.map((c) => [c.r.id, c.r.meta.praca, c.etapa])).toEqual([['producao:p2', 'SP', 'produzindo'], ['rot1', 'RJ', null]]);
  });

  it('sem o andamento, o roteiro ligado diz que o card já está lá', () => {
    const r = comAsProducoes([{ ...roteiro('rot1', '2026-12-09'), meta: { ...roteiro('rot1', '2026-12-09').meta, praca: 'SP' } }], {}, [{ roteiro: 'rot1', andamento: andamento('p1') }]);
    expect(r.lista.map((x) => x.id)).toEqual(['rot1']);
  });

  it('a mesma Produção em outra praça continua sendo outro card', () => {
    const r = comAsProducoes([roteiro('rot1', '2026-12-09')], { rot1: andamento('p1') }, [{ roteiro: 'rot1', andamento: andamento('p-sp') }]);
    expect(r.lista.map((x) => x.id)).toEqual(['rot1', 'producao:p-sp']);
  });
});

describe('partesDoNome', () => {
  it('a data e o que vem depois ficam sempre à vista; sem data, o código ou a letra do fim', () => {
    expect(partesDoNome('Novela das Nove 25/12 (NAH)')).toEqual({ cabeca: 'Novela das Nove ', fim: '25/12 (NAH)' });
    expect(partesDoNome('Jornal da Manhã 26/12 MNT').fim).toBe('26/12 MNT');
    expect(partesDoNome('VT_EVENTO_AH').fim).toBe('AH');
    expect(partesDoNome('VT Institucional')).toEqual({ cabeca: 'VT Institucional', fim: '' });
  });
});

describe('uma claquete em duas praças são dois cards', () => {
  const duas = (roteiro_: string | null) => [
    { roteiro: roteiro_, andamento: andamento('p-g5', { card: { id: 'p-g5', claquete: 'Show 9/12', praca: 'G5', exibe: '2026-12-09', designers: [], artes: { aProduzir: 1, entregues: 0 } } as never }) },
    { roteiro: roteiro_, andamento: andamento('p-sp', { card: { id: 'p-sp', claquete: 'Show 9/12', praca: 'SP', exibe: '2026-12-09', designers: [], artes: { aProduzir: 1, entregues: 0 } } as never }) },
  ];

  it('a do G5 e a de SP não se juntam, nem quando o andamento falha', () => {
    expect(comAsProducoes([], {}, duas(null)).lista.map((x) => x.id)).toEqual(['producao:p-g5', 'producao:p-sp']);
  });

  it('sem o andamento, o roteiro esconde a Produção da praça dele, venha em que ordem vier', () => {
    // o roteiro() é do RJ; aqui, do G5
    const doG5 = { ...roteiro('rot1', '2026-12-09'), meta: { ...roteiro('rot1', '2026-12-09').meta, praca: 'G5' } };
    for (const ordem of [duas('rot1'), duas('rot1').reverse()]) expect(comAsProducoes([doG5], {}, ordem).lista.map((x) => x.id)).toEqual(['rot1', 'producao:p-sp']);
    // sem praça no roteiro, a primeira
    const semPraca = { ...doG5, meta: { ...doG5.meta, praca: '' } };
    expect(comAsProducoes([semPraca], {}, duas('rot1')).lista.map((x) => x.id)).toEqual(['rot1', 'producao:p-sp']);
  });

  it('o nome segue a regra da praça, sem dobrar: " SP" no fim, "RIO " na frente; o do G5 não leva nada', () => {
    expect(nomeComAPraca('Show 9/12', 'SP')).toBe('Show 9/12 SP');
    expect(nomeComAPraca('Show 9/12 SP', 'SP')).toBe('Show 9/12 SP');
    expect(nomeComAPraca('Show 9/12', 'RJ')).toBe('RIO Show 9/12');
    expect(nomeComAPraca('RIO Show 9/12', 'RJ')).toBe('RIO Show 9/12');
    expect(nomeComAPraca('Show 9/12', 'G5')).toBe('Show 9/12');
    expect(nomeComAPraca('Show 9/12', '')).toBe('Show 9/12');
  });
});
