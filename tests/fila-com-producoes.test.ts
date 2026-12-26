import { describe, expect, it } from 'vitest';
import type { Andamento, Resumo } from '../src/dados/armazenamento';
import { linhasDoTexto, nomeEncurtado, nomeQueCabe, partesDoNome } from '../src/modelo/agendaNaSanfona';
import { comAPraca } from '../src/modelo/pracas';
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
  it('separa a data e as marcas do fim, que não encurtam, do texto antes e depois', () => {
    expect(partesDoNome('Novela das Nove 25/12 (NAH)')).toEqual({ antes: 'Novela das Nove ', data: '25/12', depois: '', fim: ' (NAH)' });
    expect(partesDoNome('Jornal da Manhã 26/12 MNT').fim).toBe(' MNT');
    expect(partesDoNome('26/12 Especial da Virada SP')).toEqual({ antes: '', data: '26/12', depois: ' Especial da Virada', fim: ' SP' });
    expect(partesDoNome('VT_EVENTO_AH')).toEqual({ antes: 'VT_EVENTO', data: '', depois: '', fim: '_AH' });
    expect(partesDoNome('VT Institucional')).toEqual({ antes: 'VT Institucional', data: '', depois: '', fim: '' });
  });

  it('o parêntese comprido é texto: encurta no lugar do nome', () => {
    expect(partesDoNome('Fant 26/12 (Nome Comprido)')).toMatchObject({ depois: ' (Nome Comprido)', fim: '' });
  });
});

describe('o nome em até três linhas', () => {
  // cada letra mede 1: a largura é a conta de letras
  const medir = (t: string) => t.length;
  const escrito = (nome: string, largura: number, soltos: number[] = []) => {
    const n = nomeQueCabe(partesDoNome(nome), 3, largura, medir, soltos);
    return n.antes + n.data + n.depois + n.fim;
  };

  it.each([
    ['começa pela data', '26/12 Especial da Virada do Ano com nome longo depois da data inteira'],
    ['texto longo depois da data', 'Festa 26/12 com um complemento bem comprido depois da data (AH)'],
    ['texto longo antes da data', 'CHAMADA_COMPRIDA_DO_ESPECIAL_DE_FIM_DE_ANO_26/12 SP'],
    ['uma palavra só, sem espaço', 'Superincrivelmentecompridasemnenhumespaconomeio 26/12 SP'],
  ])('%s: cabe, com a data e o fim à vista', (_, nome) => {
    for (const largura of [12, 13, 16, 20]) {
      const curto = escrito(nome, largura);
      expect(linhasDoTexto(curto, largura, medir), `${largura}: ${curto}`).toBeLessThanOrEqual(3);
      expect(curto).toContain('26/12');
      expect(curto.endsWith(partesDoNome(nome).fim)).toBe(true);
      expect(curto).toContain('…');
    }
  });

  it('o "…" fica só onde houve corte', () => {
    expect(escrito('Festa 26/12 com um complemento bem comprido depois da data', 16)).toMatch(/^Festa 26\/12 com .*…$/);
    expect(escrito('26/12 Especial da Virada do Ano com nome longo', 16)).toMatch(/^26\/12 Especial.*…$/);
    const inteiro = partesDoNome('Festa 26/12 na Praça SP');
    expect(nomeEncurtado(inteiro, 40)).toEqual(inteiro);
  });

  it('conta o que vem depois do nome e as letras inteiras de cada linha', () => {
    expect(linhasDoTexto('Festa 26/12', 11, medir)).toBe(1);
    expect(linhasDoTexto('Festa 26/12', 11, medir, [4])).toBe(2);
    // 10,5 de largura: dez letras por linha, e a que sobra ocupa a dela
    expect(linhasDoTexto('abcdefghijk 123456789', 10.5, medir)).toBe(3);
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
    expect(comAPraca('Show 9/12', 'SP')).toBe('Show 9/12 SP');
    expect(comAPraca('Show 9/12 SP', 'SP')).toBe('Show 9/12 SP');
    expect(comAPraca('Show 9/12', 'RJ')).toBe('RIO Show 9/12');
    expect(comAPraca('RIO Show 9/12', 'RJ')).toBe('RIO Show 9/12');
    // o "RJ" do nome é texto: fica
    expect(comAPraca('Show 9/12 RJ', 'RJ')).toBe('RIO Show 9/12 RJ');
    expect(comAPraca('Show 9/12', 'G5')).toBe('Show 9/12');
    expect(comAPraca('Show 9/12', '')).toBe('Show 9/12');
  });
});
