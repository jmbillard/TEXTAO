/* As claquetes que mudaram de um dia para o outro (#212): é por elas que o servidor confere a praça de quem mexe. A
   que entrou, saiu, mudou de posição ou teve as infos mudadas; a ordem e a escala da posição não contam. */
import { describe, expect, it } from 'vitest';
import { claquetesMexidas } from '../src/modelo/distribuir';
import type { PosicaoDaEscala } from '../src/modelo/escala';

const pos = (id: string, demandas: [string, string][], extra: Partial<PosicaoDaEscala> = {}): PosicaoDaEscala => ({ id, turno: 'manha', editor: 'Rui', ilha: '', horario: '6h às 15h', demandas: demandas.map(([i, texto]) => ({ id: i, texto })), avisos: [], ...extra });
const ANTES = [pos('p1', [['a', 'Noite de Gala 27/11'], ['ai', 'OBS: áudio novo'], ['b', 'Mundo Animal 30/11']]), pos('p2', [])];
const ids = (antes: PosicaoDaEscala[], depois: PosicaoDaEscala[]) => claquetesMexidas(antes, depois).map((c) => c.id);

describe('as claquetes mexidas (#212)', () => {
  it('nada muda: a ordem, o editor, o horário e os avisos não contam', () => {
    expect(ids(ANTES, ANTES)).toEqual([]);
    const outraOrdem = [pos('p1', [['b', 'Mundo Animal 30/11'], ['a', 'Noite de Gala 27/11'], ['ai', 'OBS: áudio novo']], { editor: 'Elis', horario: '7h às 15h', avisos: [{ id: 'v', texto: 'cedo' }] }), pos('p2', [])];
    expect(ids(ANTES, outraOrdem)).toEqual([]);
  });
  it('a que saiu, a que entrou, a que mudou de posição e a que teve a info mudada', () => {
    expect(ids(ANTES, [pos('p1', [['b', 'Mundo Animal 30/11']]), pos('p2', [])])).toEqual(['a']);
    expect(ids(ANTES, [ANTES[0], pos('p2', [['c', 'Terra Viva 29/11']])])).toEqual(['c']);
    expect(ids(ANTES, [pos('p1', [['b', 'Mundo Animal 30/11']]), pos('p2', [['a', 'Noite de Gala 27/11'], ['ai', 'OBS: áudio novo']])])).toEqual(['a']);
    expect(ids(ANTES, [pos('p1', [['a', 'Noite de Gala 27/11'], ['ai', 'OBS: outro áudio'], ['b', 'Mundo Animal 30/11']]), pos('p2', [])])).toEqual(['a']);
    // a info nova depois da b é só da b; pôr a b entre a e a info dela muda as duas
    expect(ids(ANTES, [pos('p1', [...ANTES[0].demandas.map((d) => [d.id, d.texto] as [string, string]), ['bi', 'OBS: versão curta']]), pos('p2', [])])).toEqual(['b']);
    expect(ids(ANTES, [pos('p1', [['a', 'Noite de Gala 27/11'], ['b', 'Mundo Animal 30/11'], ['ai', 'OBS: áudio novo']]), pos('p2', [])]).sort()).toEqual(['a', 'b']);
  });
});
