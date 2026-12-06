import { describe, expect, it } from 'vitest';
import { checklistComAsAcoes, leituraMostraAsAcoes, type ItemDoChecklist } from '../src/modelo/checklistDoCard';

/* #499: a ação do aviso do Trello no item do checklist (o novo, o renomeado, o marcado, o apagado) já traz o item: o
   checklist visto, com a ação aplicada, vira o checklist de agora, sem ler o card no Trello. A leitura do card que vem
   depois confere: a que ainda não mostra as ações é velha. */

const visto: ItemDoChecklist[] = [
  { id: 'i1', nome: 'GC SHOW', feito: false },
  { id: 'i2', nome: 'LETTERING', feito: true },
];
let n = 0;
const acao = (type: string, checkItem: Record<string, unknown>, date = `2026-12-06T12:00:0${n++ % 10}.000Z`) => ({ id: `a${n}`, type, date, data: { checkItem, checklist: { id: 'ck1' }, card: { id: 'c1' } } });

describe('checklistComAsAcoes: o checklist visto com as ações do aviso (#499)', () => {
  it('o item novo entra no fim, com o nome limpo e a marca', () => {
    expect(checklistComAsAcoes(visto, [acao('createCheckItem', { id: 'n1', name: '  TÍTULO ', state: 'incomplete' }), acao('createCheckItem', { id: 'n2', name: 'CHAMADA', state: 'complete' })])).toEqual([
      ...visto,
      { id: 'n1', nome: 'TÍTULO', feito: false },
      { id: 'n2', nome: 'CHAMADA', feito: true },
    ]);
  });

  it('o renomeado, o marcado e o apagado; o visto não muda', () => {
    const antes = structuredClone(visto);
    expect(checklistComAsAcoes(visto, [acao('updateCheckItem', { id: 'i1', name: 'GC DO SHOW', state: 'incomplete' }), acao('updateCheckItemStateOnCard', { id: 'i1', name: 'GC DO SHOW', state: 'complete' }), acao('deleteCheckItem', { id: 'i2', name: 'LETTERING', state: 'complete' })])).toEqual([{ id: 'i1', nome: 'GC DO SHOW', feito: true }]);
    expect(visto).toEqual(antes);
  });

  it('vale a ordem das ações pela data, não pela chegada', () => {
    const tarde = acao('updateCheckItem', { id: 'i1', name: 'DEPOIS', state: 'incomplete' }, '2026-12-06T12:00:09.000Z');
    const cedo = acao('updateCheckItem', { id: 'i1', name: 'ANTES', state: 'incomplete' }, '2026-12-06T12:00:01.000Z');
    expect(checklistComAsAcoes(visto, [tarde, cedo])?.[0].nome).toBe('DEPOIS');
  });

  it('o item novo que já está no visto (o aviso repetido) não entra duas vezes', () => {
    expect(checklistComAsAcoes(visto, [acao('createCheckItem', { id: 'i1', name: 'GC SHOW', state: 'incomplete' })])).toEqual(visto);
  });

  it('o que a ação não diz direito fica para a leitura do card (null): o item mudado que o visto não tem, o sem nome, outro tipo', () => {
    expect(checklistComAsAcoes(visto, [acao('updateCheckItem', { id: 'x9', name: 'NOVO', state: 'incomplete' })])).toBeNull();
    expect(checklistComAsAcoes(visto, [acao('createCheckItem', { id: 'n1', name: '  ', state: 'incomplete' })])).toBeNull();
    expect(checklistComAsAcoes(visto, [acao('createCheckItem', { name: 'SEM ID', state: 'incomplete' })])).toBeNull();
    expect(checklistComAsAcoes(visto, [{ id: 'a', type: 'addChecklistToCard', date: '2026-12-06T12:00:00.000Z', data: {} }])).toBeNull();
    expect(checklistComAsAcoes(visto, [])).toBeNull();
  });

  it('o item apagado que o visto não tem não muda nada', () => {
    expect(checklistComAsAcoes(visto, [acao('deleteCheckItem', { id: 'x9', name: 'X', state: 'incomplete' })])).toEqual(visto);
  });
});

describe('leituraMostraAsAcoes: a leitura do card confere com as ações (#499)', () => {
  const lido = (...itens: ItemDoChecklist[]) => itens;
  it('a leitura com o item novo, o nome novo e sem o apagado está em dia', () => {
    const acoes = [acao('createCheckItem', { id: 'n1', name: 'TÍTULO', state: 'incomplete' }), acao('updateCheckItem', { id: 'i1', name: 'GC DO SHOW', state: 'incomplete' }), acao('deleteCheckItem', { id: 'i2', name: 'LETTERING', state: 'complete' })];
    expect(leituraMostraAsAcoes(lido({ id: 'i1', nome: 'GC DO SHOW', feito: false }, { id: 'n1', nome: 'TÍTULO', feito: false }), acoes)).toBe(true);
  });

  it('a leitura sem o item novo, com o nome velho, com o apagado ou com a marca velha é velha', () => {
    expect(leituraMostraAsAcoes(lido(...visto), [acao('createCheckItem', { id: 'n1', name: 'TÍTULO', state: 'incomplete' })])).toBe(false);
    expect(leituraMostraAsAcoes(lido(...visto), [acao('updateCheckItem', { id: 'i1', name: 'GC DO SHOW', state: 'incomplete' })])).toBe(false);
    expect(leituraMostraAsAcoes(lido(...visto), [acao('deleteCheckItem', { id: 'i2', name: 'LETTERING', state: 'complete' })])).toBe(false);
    expect(leituraMostraAsAcoes(lido(...visto), [acao('updateCheckItemStateOnCard', { id: 'i1', name: 'GC SHOW', state: 'complete' })])).toBe(false);
  });

  it('vale a última ação de cada item: o criado e apagado logo depois não falta na leitura', () => {
    const acoes = [acao('createCheckItem', { id: 'n1', name: 'TÍTULO', state: 'incomplete' }, '2026-12-06T12:00:01.000Z'), acao('deleteCheckItem', { id: 'n1', name: 'TÍTULO', state: 'incomplete' }, '2026-12-06T12:00:02.000Z')];
    expect(leituraMostraAsAcoes(lido(...visto), acoes)).toBe(true);
  });

  it('sem ações, qualquer leitura vale', () => {
    expect(leituraMostraAsAcoes(lido(), [])).toBe(true);
  });
});
