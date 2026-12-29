import { describe, expect, it } from 'vitest';
import { CHAVE_DA_VISAO, VISAO_DE_FABRICA, cargaDosCards, recusaDaVisao, todosOsCards, visaoDe } from '../src/modelo/visoesDasProducoes.ts';
import { blocosDasProducoes, type CardDaProducao } from '../src/modelo/producoesPorPraca.ts';
import { PRACAS_DE_FABRICA } from '../src/modelo/pracas.ts';

/* #223: a visão das Produções. As regras são puras: a escolha guardada por pessoa, os cards da tela e a carga de uma lista. */

const card = (id: string, over: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id, claquete: id, atracao: '', praca: 'G5', etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: null, entregues: 0 }, alta: false, prazo: null, semCard: false, entregaEm: null, ...over,
});
const AGORA = Date.parse('2026-11-29T15:00:00Z');

describe('a escolha da visão, guardada por pessoa (#239: a visualização e o agrupamento, independentes)', () => {
  it('sem escolha, o Kanban por praça (a tela de sempre)', () => {
    expect(visaoDe(undefined)).toEqual(VISAO_DE_FABRICA);
    expect(VISAO_DE_FABRICA).toEqual({ visualizacao: 'kanban', agrupamento: 'praca' });
    expect(visaoDe({ [CHAVE_DA_VISAO]: { visualizacao: 'lista', agrupamento: 'designer' } })).toEqual({ visualizacao: 'lista', agrupamento: 'designer' });
  });

  it('as 6 combinações valem', () => {
    for (const visualizacao of ['lista', 'kanban']) for (const agrupamento of ['praca', 'designer', 'atracao']) {
      expect(recusaDaVisao({ visualizacao, agrupamento })).toBe('');
      expect(visaoDe({ [CHAVE_DA_VISAO]: { visualizacao, agrupamento } })).toEqual({ visualizacao, agrupamento });
    }
  });

  it('a escolha antiga do #223 vira a nova: a Lista de antes era o Kanban por praça; o empilhado, a Lista; as raias, o Kanban', () => {
    const de = (visao: string, layout: string) => visaoDe({ [CHAVE_DA_VISAO]: { visao, layout } });
    expect(de('lista', 'empilhado')).toEqual({ visualizacao: 'kanban', agrupamento: 'praca' });
    expect(de('lista', 'raias')).toEqual({ visualizacao: 'kanban', agrupamento: 'praca' });
    expect(de('designer', 'empilhado')).toEqual({ visualizacao: 'lista', agrupamento: 'designer' });
    expect(de('atracao', 'raias')).toEqual({ visualizacao: 'kanban', agrupamento: 'atracao' });
  });

  it('a lembrada que não vale conta como nenhuma; a recusa diz o que mandar (a antiga não se grava mais)', () => {
    for (const ruim of [null, 'designer', { visualizacao: 'lista' }, { visualizacao: 'quadro', agrupamento: 'praca' }, { visualizacao: 'lista', agrupamento: 'pessoa' }, { visualizacao: 'lista', agrupamento: 'praca', mais: 1 }, [], { visao: 'pessoa', layout: 'raias' }]) {
      expect(visaoDe({ [CHAVE_DA_VISAO]: ruim }), JSON.stringify(ruim)).toEqual(VISAO_DE_FABRICA);
      expect(recusaDaVisao(ruim), JSON.stringify(ruim)).not.toBe('');
    }
    expect(recusaDaVisao({ visao: 'designer', layout: 'raias' })).not.toBe('');
  });
});

describe('todos os cards da tela', () => {
  it('de todos os blocos e colunas, cada um uma vez só', () => {
    const tela = { entregueDias: 3, voce: { designer: null }, blocos: blocosDasProducoes([card('a'), card('b', { etapa: 'entregue' }), card('vt', { claquete: 'VT Festa' }), card('f', { daPrevia: true })], PRACAS_DE_FABRICA) };
    expect(todosOsCards(tela).map((c) => c.id).sort()).toEqual(['a', 'b', 'f', 'vt']);
  });
});

describe('a carga de uma lista de cards', () => {
  it('as em andamento, as atrasadas (só pelo prazo) e as partes da barrinha', () => {
    const carga = cargaDosCards(
      [
        card('a', { designers: ['Dora Lima'], prazo: '2026-11-28T15:00:00.000Z' }),
        card('b', { designers: ['Dora Lima'], etapa: 'produzindo', prazo: '2026-11-29T12:00:00.000Z' }),
        card('c', { designers: ['Dora Lima'], etapa: 'produzindo' }),
        card('d', { designers: ['Dora Lima'] }),
        card('e', { designers: ['Dora Lima'], etapa: 'entregue', prazo: '2026-11-20T12:00:00.000Z' }),
      ],
      AGORA,
    );
    expect(carga).toEqual({ andamento: 4, atrasadas: 2, produzindo: 1, entrada: 1 });
  });
});

describe('o filme sem sessão não tem atração à vista', () => {
});
