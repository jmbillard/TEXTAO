// @vitest-environment node
/* Devolver uma posição tirada (o Desfazer do Montar): as claquetes que nesse meio-tempo foram para outro lugar do dia ficam
   de fora, com as infos delas. Nomes e claquetes fictícios. */
import { describe, expect, it } from 'vitest';
import { semAsClaquetes } from '../src/modelo/distribuir';
import type { PosicaoDaEscala } from '../src/modelo/escala';

const tirada: PosicaoDaEscala = { id: 'a', turno: 'manha', editor: 'Rui', ilha: '', horario: '', avisos: [], demandas: [['a1', 'Terra Viva 27/11'], ['a2', 'OBS: com a trilha nova'], ['a3', 'Mundo Animal 27/11'], ['a4', 'OBS: sem a assinatura']].map(([id, texto]) => ({ id, texto })) };
const ids = (p: PosicaoDaEscala) => p.demandas.map((d) => d.id);

describe('a posição devolvida sem as claquetes que já estão no dia', () => {
  it('a claquete sai com as infos dela; as outras ficam', () => expect(ids(semAsClaquetes(tirada, (t) => t.startsWith('Terra Viva')))).toEqual(['a3', 'a4']));
  it('sem nenhuma no dia, volta inteira', () => expect(semAsClaquetes(tirada, () => false)).toBe(tirada));
  it('uma info com o mesmo texto não conta: só a claquete', () => expect(ids(semAsClaquetes(tirada, (t) => t.startsWith('OBS')))).toEqual(['a1', 'a2', 'a3', 'a4']));
});
