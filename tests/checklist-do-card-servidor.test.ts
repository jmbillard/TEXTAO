// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes } from '../servidor/producoes.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarChecklistDoCard } from '../servidor/checklist-do-card.mjs';

/* #255: a leitura do checklist do card com as Produções de verdade (SQLite em memória) e o Trello de mentira: a
   primeira leitura, a seguinte (só o que mudou no Trello), a marca do Padeiro que o Trello não tem e o conflito (vale a
   ação mais recente, pela hora da ação no Trello). */

type Item = { id: string; nome: string; feito: boolean };
const CARD = 'c0ffee000000000000000255';

function montado(itens: Item[]) {
  const db = abrirBanco(':memory:');
  const producoes = criarProducoes(db);
  const id = producoes.criarDoPedido({ claquete: 'Encontro 30/11', praca: 'RJ', artes: ['ON SECADA', 'MARINA ELALI'], cardId: CARD, classificacao: 'arte-nova', quem: { email: 'ana@empresa.com', nome: 'Ana' } });
  const estado = { itens, acoes: [] as { date: string; data: { checkItem: { id: string } } }[], lidas: 0 };
  const trello = {
    config: { chave: 'k', token: 't' },
    itensDoCard: async () => {
      estado.lidas++;
      return estado.itens.map((i) => ({ lista: 'l', ...i }));
    },
    ler: async () => estado.acoes,
  };
  let agora = new Date('2026-11-29T10:00:00.000Z');
  const checklist = criarChecklistDoCard({ producoes, trello: () => trello, relogio: () => agora });
  const andar = (iso: string) => (agora = new Date(iso));
  const artes = () => producoes.naJanela(id).artes.map((a: { nome: string; feita: boolean }) => [a.nome, a.feita]);
  return { producoes, id, estado, checklist, andar, artes };
}

describe('o checklist do card nas Produções (#255)', () => {
  it('a primeira leitura traz o nome e as marcas; a releitura da produção da arte não desfaz o nome', async () => {
    const { checklist, id, artes, producoes } = montado([
      { id: 'i1', nome: 'JON SECADA', feito: true },
      { id: 'i2', nome: 'MARINA ELALI', feito: true },
    ]);
    expect(await checklist.sincronizar(id)).toBe(3);
    expect(artes()).toEqual([
      ['JON SECADA', true],
      ['MARINA ELALI', true],
    ]);
    const tempo = producoes.linhaDoTempo({ producao: id }).eventos.filter((e: { origem?: string }) => e.origem === 'Trello');
    expect(tempo.map((e: { tipo: string; antes: string | null; depois: string | null; quem: string }) => [e.tipo, e.antes, e.depois, e.quem])).toEqual([
      ['arte-renomeada', 'ON SECADA', 'JON SECADA', 'Trello'],
      ['arte-marcada', null, 'JON SECADA', 'Trello'],
      ['arte-marcada', null, 'MARINA ELALI', 'Trello'],
    ]);
  });

  it('abrir de novo logo depois não lê o Trello outra vez; a releitura periódica lê', async () => {
    const { checklist, id, estado, andar } = montado([{ id: 'i1', nome: 'ON SECADA', feito: false }]);
    await checklist.sincronizar(id);
    await checklist.sincronizar(id);
    expect(estado.lidas).toBe(1);
    andar('2026-11-29T10:01:00.000Z');
    await checklist.sincronizar(id);
    expect(estado.lidas).toBe(2);
    expect(await checklist.releitura()).toEqual({ lidas: 1, mudancas: 0 });
    expect(estado.lidas).toBe(3);
  });

  it('a seguinte só traz o que mudou no Trello: a marca do Padeiro, que o Trello não tem, fica', async () => {
    const { checklist, id, producoes, estado, andar, artes } = montado([
      { id: 'i1', nome: 'ON SECADA', feito: false },
      { id: 'i2', nome: 'MARINA ELALI', feito: false },
    ]);
    await checklist.sincronizar(id);
    producoes.arteDoPadeiro(id, 'MARINA ELALI', true, { id: 'k', nome: 'Duda' }, '2026-11-29T10:05:00.000Z');
    estado.itens = [
      { id: 'i1', nome: 'JON SECADA', feito: true },
      { id: 'i2', nome: 'MARINA ELALI', feito: false },
    ];
    andar('2026-11-29T10:10:00.000Z');
    await checklist.sincronizar(id);
    expect(artes()).toEqual([
      ['JON SECADA', true],
      ['MARINA ELALI', true],
    ]);
  });

  it('os dois lados mudaram a mesma arte: vale a ação mais recente, pela hora da ação no Trello', async () => {
    const { checklist, id, producoes, estado, andar, artes } = montado([
      { id: 'i1', nome: 'ON SECADA', feito: false },
      { id: 'i2', nome: 'MARINA ELALI', feito: true },
    ]);
    await checklist.sincronizar(id);
    // no Trello, desmarcada às 10:02; no Padeiro, marcada de novo às 10:05: fica marcada
    producoes.arteDoPadeiro(id, 'MARINA ELALI', false, { id: 'k', nome: 'Duda' }, '2026-11-29T10:01:00.000Z');
    producoes.arteDoPadeiro(id, 'MARINA ELALI', true, { id: 'k', nome: 'Duda' }, '2026-11-29T10:05:00.000Z');
    estado.itens = [
      { id: 'i1', nome: 'ON SECADA', feito: false },
      { id: 'i2', nome: 'MARINA ELALI', feito: false },
    ];
    estado.acoes = [{ date: '2026-11-29T10:02:00.000Z', data: { checkItem: { id: 'i2' } } }];
    andar('2026-11-29T10:10:00.000Z');
    await checklist.sincronizar(id);
    expect(artes()).toEqual([
      ['ON SECADA', false],
      ['MARINA ELALI', true],
    ]);
    // e o contrário: marcada no Trello depois da desmarcada no Padeiro
    producoes.arteDoPadeiro(id, 'ON SECADA', true, { id: 'k', nome: 'Duda' }, '2026-11-29T10:11:00.000Z');
    producoes.arteDoPadeiro(id, 'ON SECADA', false, { id: 'k', nome: 'Duda' }, '2026-11-29T10:12:00.000Z');
    estado.itens = [
      { id: 'i1', nome: 'ON SECADA', feito: true },
      { id: 'i2', nome: 'MARINA ELALI', feito: false },
    ];
    estado.acoes = [{ date: '2026-11-29T10:14:00.000Z', data: { checkItem: { id: 'i1' } } }];
    andar('2026-11-29T10:20:00.000Z');
    await checklist.sincronizar(id);
    expect(artes()).toEqual([
      ['ON SECADA', true],
      ['MARINA ELALI', true],
    ]);
  });

  it('o Trello fora não muda nada e não guarda o visto', async () => {
    const { checklist, id, producoes } = montado([]);
    const fora = criarChecklistDoCard({ producoes, trello: () => ({ config: { chave: 'k', token: 't' }, itensDoCard: async () => Promise.reject(new Error('fora')) }) });
    expect(await fora.sincronizar(id)).toBeNull();
    expect(await checklist.sincronizar(id)).toBe(0);
    expect(producoes.checklistVisto(id)).toBeNull();
  });
});
