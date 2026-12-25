import { describe, expect, it } from 'vitest';
import { codigoDoCard, duplicadasDaProducao, type LinhaDaProducao } from '../src/modelo/duplicadas';

/* Os casos fictícios das claquetes duplicadas: a função pura que agrupa as linhas da produção da arte (ARTE_producao)
   (#604: a sugestão de quem sai foi com a tela antiga). Nada do Trello (#65; ADR 0006): só a produção. */

let n = 0;
const BASE = Date.UTC(2026, 10, 10, 12);
const DESDE = BASE - 90 * 86_400_000;
/** Uma linha fictícia: com card, de roteiro (sem filme), aberta, em produção, com designer, a não ser que se diga outra coisa. */
const linha = (claquete: string, o: Partial<LinhaDaProducao> = {}): LinhaDaProducao => ({
  registro: `rec${++n}`,
  card: `card${n}`,
  claquete,
  praca: '',
  entrada: new Date(BASE + n * 60_000).toISOString(),
  arquivado: false,
  filme: false,
  status: ['PRODUZINDO'],
  designers: ['Designer Um'],
  entregue: false,
  ...o,
});
const casos = (linhas: LinhaDaProducao[]) => duplicadasDaProducao(linhas, { desde: DESDE });
const grupos = (linhas: LinhaDaProducao[]) => casos(linhas).map((c) => c.cards.map((id) => linhas.find((x) => x.card === id)!.claquete));

describe('agrupar as linhas da produção da arte', () => {
  it('junta pela chave da claquete: sem acento, caixa e pontuação', () => {
    const linhas = [linha('Festa na Praça 19/11'), linha('FESTA NA PRACA_19_11'), linha('Festa na Praça 20/11')];
    expect(grupos(linhas)).toEqual([['Festa na Praça 19/11', 'FESTA NA PRACA_19_11']]);
  });

  it('só as linhas com card e que não são de filme', () => {
    const linhas = [linha('Dia 24'), linha('DIA 24', { card: '' }), linha('Terra 20/11'), linha('TERRA 20/11', { filme: true }), linha('Mar 21/11'), linha('Mar 21/11')];
    expect(grupos(linhas)).toEqual([['Mar 21/11', 'Mar 21/11']]);
  });

  it('o período é o da entrada da linha; a linha sem entrada fica de fora', () => {
    const antes = new Date(DESDE - 60_000).toISOString();
    const linhas = [linha('Velha 1/08', { entrada: antes }), linha('Velha 1/08'), linha('Sem Data 2/08', { entrada: null }), linha('Sem Data 2/08')];
    expect(grupos(linhas)).toEqual([]);
    expect(duplicadasDaProducao(linhas, { desde: DESDE - 120_000 }).map((c) => c.chave)).toEqual(['VELHA 1 08']);
  });

  it('a linha do card que não existe mais no Trello sai: a dupla deixa de ser duplicada', () => {
    const linhas = [linha('Virada na Avenida 31/12', { arquivado: true }), linha('Virada na Avenida 31/12', { cardApagadoNoTrello: true }), linha('Luzes 30/12'), linha('Luzes 30/12'), linha('Luzes 30/12', { cardApagadoNoTrello: true })];
    expect(grupos(linhas)).toEqual([['Luzes 30/12', 'Luzes 30/12']]);
  });

  it('a mesma linha (o mesmo card) duas vezes não vira caso', () => {
    const a = linha('Eco 3/11');
    expect(grupos([a, { ...a, registro: 'outra' }])).toEqual([]);
  });

  it('a praça vem da coluna da linha; sem ela, a que a claquete indica', () => {
    const linhas = [
      linha('Show da Noite 20/11', { praca: 'SP' }),
      linha('Show da Noite 20/11 SP'),
      linha('Show da Noite 20/11'),
      linha('Show da Noite 20/11 REDE'),
      linha('Rio Arena 09/11'),
      linha('Arena 09/11', { praca: 'RJ' }),
    ];
    // os casos na ordem da leitura; no caso, as linhas da que entrou primeiro à mais nova
    expect(grupos(linhas)).toEqual([
      ['Show da Noite 20/11', 'Show da Noite 20/11 SP'],
      ['Show da Noite 20/11', 'Show da Noite 20/11 REDE'],
      ['Rio Arena 09/11', 'Arena 09/11'],
    ]);
    expect(casos(linhas).map((c) => c.praca)).toEqual(['SP', 'G5', 'RJ']);
  });

  it('versões diferentes não contam como duplicadas; a mesma versão escrita de outro jeito conta', () => {
    const linhas = [
      linha('Terra 20/11'),
      linha('Terra 20/11-2'),
      linha('Terra 20/11 V2'),
      linha('Terra 20/11 2'),
      linha('Terra 20/11 B'),
      linha('Terra 20/11 C'),
      linha('Terra Opção 2 20/11'),
      linha('Terra 20/11 (AH)'),
    ];
    expect(grupos(linhas)).toEqual([
      ['Terra 20/11', 'Terra 20/11 (AH)'],
      ['Terra 20/11-2', 'Terra 20/11 V2', 'Terra 20/11 2'],
    ]);
  });

  it('o "-V2" colado na data é a versão 2: a primeira e a segunda da chamada não são duplicadas', () => {
    const linhas = [linha('Praia Viva 5/12'), linha('Praia Viva 5/12-V2'), linha('Coral Cena 13/12'), linha('Coral Cena 13/12-V2'), linha('Mata 9/12'), linha('MATA 9/12-v2')];
    expect(grupos(linhas)).toEqual([]);
  });

  it('o "-V2" colado na data é a mesma versão de "V2" e "-2"; e o V no meio da palavra não é versão', () => {
    const linhas = [linha('Praia Viva 5/12-V2'), linha('Praia Viva 5/12 V2'), linha('Praia Viva 5/12-2'), linha('Nova 5/12'), linha('Nova 5/12 SUV2')];
    expect(grupos(linhas)).toEqual([['Praia Viva 5/12-V2', 'Praia Viva 5/12 V2', 'Praia Viva 5/12-2']]);
  });

  it('a manutenção ("Manut" ou "MNT") não é duplicada da primeira', () => {
    expect(grupos([linha('Praia Viva 5/12'), linha('Praia Viva 5/12 MNT')])).toEqual([]);
    expect(grupos([linha('Praia Viva 5/12'), linha('Praia Viva 5/12 Manut'), linha('Praia Viva 5/12 MNT')])).toEqual([['Praia Viva 5/12 Manut', 'Praia Viva 5/12 MNT']]);
  });

  it('o mesmo nome e a mesma praça, sem versão, continuam duplicados', () => {
    expect(grupos([linha('Praia Viva 5/12'), linha('PRAIA VIVA 5/12')])).toEqual([['Praia Viva 5/12', 'PRAIA VIVA 5/12']]);
  });

  it('a praça escrita no nome separa o caso, mesmo com a mesma praça na coluna', () => {
    const linhas = [
      linha('Briga 19/12', { praca: 'G5' }),
      linha('Rio Briga 19/12', { praca: 'G5' }),
      linha('Vert(Quem Ama-Fulano)8/10 Rede', { praca: 'G5' }),
      linha('Vert(Quem Ama-Fulano)8/10 Sp', { praca: 'G5' }),
      linha('Rio Silva(Curta)19/12', { praca: 'G5' }),
      linha('Silva(Curta)19/12', { praca: 'G5' }),
    ];
    expect(grupos(linhas)).toEqual([]);
  });

  it('a praça escrita no nome vale sobre a coluna; a coluna vale quando o nome não diz nada', () => {
    const linhas = [linha('Briga 19/12 SP', { praca: 'G5' }), linha('Briga 19/12 SP', { praca: 'SP' }), linha('Mar 3/12', { praca: 'SP' }), linha('Mar 3/12 SP')];
    expect(casos(linhas).map((c) => [c.chave, c.praca, c.cards.length])).toEqual([['BRIGA 19 12', 'SP', 2], ['MAR 3 12', 'SP', 2]]);
  });

  it('o caso traz as linhas dos cards, da que entrou primeiro à mais nova, abertas e arquivadas', () => {
    const nova = linha('Um 1/11');
    const velha = linha('Um 1/11', { arquivado: true, entrada: new Date(BASE).toISOString() });
    const [caso] = casos([nova, velha]);
    expect(caso.cards).toEqual([velha.card, nova.card]);
    expect(caso.linhas).toEqual([velha, nova]);
  });
});

describe('o código do card (#67)', () => {
  it('é o fim do card_ID, em minúsculas', () => {
    expect(codigoDoCard('6B0095840000000000000A9F')).toBe('0a9f');
  });
});
