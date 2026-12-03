import { describe, expect, it } from 'vitest';
import { bateNoCard, palavrasDaBusca, temAsPalavras } from '../src/modelo/buscaDoCard.ts';
import type { CardDaProducao } from '../src/modelo/producoesPorPraca.ts';

/* #458: a busca do card é uma regra só: o nome (a claquete e o apelido), a atração e as keys dela, as pessoas, as
   campanhas e os caminhos, sem caixa nem acento. */

const card = (campos: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id: 'p1',
  claquete: 'BBB 26 CHAMADA VOTE 11/12',
  atracao: 'Big Brother Brasil',
  praca: 'SP',
  etapa: 'entrada',
  marcador: '',
  designers: ['Lia Moraes'],
  artes: { aProduzir: null, entregues: 0 },
  alta: false,
  prazo: null,
  semCard: false,
  entregaEm: null,
  caminhos: ['\\\\servidor\\volume\\ATRACOES\\BBB\\2026\\SAIDA', '/Volumes/volume/PROJETOS/BBB/2026'],
  ...campos,
});

describe('a busca do card (#458)', () => {
  it('acha pela claquete do roteiro, sem caixa e sem acento', () => {
    const c = card({ claquete: 'FESTA NA PRAÇA 04/12' });
    expect(bateNoCard(c, 'praca')).toBe(true);
    expect(bateNoCard(c, 'PRAÇA festa')).toBe(true);
    expect(bateNoCard(c, 'zeca')).toBe(false);
  });

  it('acha pelo apelido da Produção', () => {
    expect(bateNoCard(card(), 'votação final')).toBe(false);
    expect(bateNoCard(card(), 'votacao final', { apelido: 'Votação final' })).toBe(true);
  });

  it('acha pela atração e pelas keys dela', () => {
    expect(bateNoCard(card(), 'brother')).toBe(true);
    expect(bateNoCard(card({ claquete: 'CHAMADA VOTE 11/12' }), 'bbb')).toBe(true); // pelo pedaço do caminho
    expect(bateNoCard(card({ claquete: 'CHAMADA 11/12', caminhos: undefined }), 'bbb')).toBe(false);
    expect(bateNoCard(card({ claquete: 'CHAMADA 11/12', caminhos: undefined }), 'bbb', { keys: ['BBB', 'REI DO PEDACO'] })).toBe(true);
    expect(bateNoCard(card({ claquete: 'CHAMADA 11/12', caminhos: undefined }), 'rei do pedaço', { keys: ['BBB', 'REI DO PEDACO'] })).toBe(true);
  });

  it('acha pelos caminhos: um pedaço de cada um, no Windows ou no Mac', () => {
    const c = card({ claquete: 'CHAMADA 11/12', atracao: '' });
    expect(bateNoCard(c, 'servidor volume')).toBe(true);
    expect(bateNoCard(c, 'ATRACOES BBB 2026')).toBe(true);
    expect(bateNoCard(c, 'racoes')).toBe(true);
    expect(bateNoCard(c, 'projetos')).toBe(true);
    expect(bateNoCard(c, 'inexistente')).toBe(false);
  });

  it('as pessoas e as campanhas continuam valendo', () => {
    const c = card({ redator: 'Dora Lins', editor: 'Edu Lopes', campanhas: [{ id: 'k', nome: 'Verão' }] });
    for (const t of ['lia', 'dora', 'edu', 'verao']) expect(bateNoCard(c, t), t).toBe(true);
    expect(bateNoCard(c, 'lia zeca')).toBe(false);
  });

  it('a busca vazia não acha nada; o nome vale pelo começo da palavra, não pelo meio', () => {
    expect(bateNoCard(card(), '   ')).toBe(false);
    expect(bateNoCard(card({ claquete: 'FESTA', atracao: '', designers: [], caminhos: undefined }), 'esta')).toBe(false);
  });

  it('a regra das palavras', () => {
    expect(temAsPalavras(palavrasDaBusca('FESTA praca'), ['Festa na Praça 04/12'])).toBe(true);
    expect(temAsPalavras(palavrasDaBusca('esta'), ['Festa na Praça'])).toBe(false);
  });
});
