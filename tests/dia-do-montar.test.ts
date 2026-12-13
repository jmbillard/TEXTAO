import { describe, expect, it } from 'vitest';
import type { LinhaDaPauta } from '../src/modelo/pauta';
import { diaDoMontar, noRascunhoPorDia } from '../src/modelo/pautaNaSanfona';

/* #589: o Montar a pauta aberto pela Pauta abre no dia em que a pessoa mexeu. O "para escalar" leva a claquete ao
   rascunho de um dia publicado; o Montar sem dia abre em amanhã, e quem escalou hoje publicava o dia errado. Claquetes
   fictícias; 12/12/2026 é um sábado. */

const HOJE = '2026-12-12';
let n = 0;
const linha = (dia: string, texto: string, noRascunho = false): LinhaDaPauta => ({ id: `l${++n}`, dia, editor: 'Fulano', tipo: 'claquete', texto, turno: null, versoes: [], semVersao: texto, chave: texto, producoes: [], ...(noRascunho ? { noRascunho: true as const } : {}) });

describe('o dia em que o Montar abre pela Pauta (#589)', () => {
  it('sem nada no rascunho, abre no de sempre (amanhã, o dia vazio)', () => {
    expect(diaDoMontar([linha(HOJE, 'SHOW 12/12')], HOJE, HOJE)).toBe('');
  });
  it('o dia aberto com claquete no rascunho é o dia do Montar', () => {
    expect(diaDoMontar([linha(HOJE, 'SHOW 12/12', true)], HOJE, HOJE)).toBe(HOJE);
  });
  it('com o rascunho noutro dia, abre nele, o mais perto de hoje em diante', () => {
    const linhas = [linha('2026-12-15', 'FESTA 15/12', true), linha('2026-12-14', 'FEIRA 14/12', true), linha('2026-12-10', 'VELHO 10/12', true)];
    expect(diaDoMontar(linhas, HOJE, HOJE)).toBe('2026-12-14');
  });
  it('o dia aberto no passado, com rascunho, também vale: a pessoa está olhando para ele', () => {
    expect(diaDoMontar([linha('2026-12-10', 'VELHO 10/12', true)], '2026-12-10', HOJE)).toBe('2026-12-10');
  });
});

describe('o que espera publicar, por dia (#585)', () => {
  it('junta as claquetes no rascunho por dia, de hoje em diante, sem repetir', () => {
    const linhas = [linha(HOJE, 'SHOW 12/12', true), linha(HOJE, 'SHOW 12/12', true), linha('2026-12-13', 'FEIRA 13/12', true), linha(HOJE, 'PUBLICADA 12/12'), linha('2026-12-10', 'VELHO 10/12', true)];
    expect(noRascunhoPorDia(linhas, HOJE)).toEqual([
      { dia: HOJE, claquetes: ['SHOW 12/12'] },
      { dia: '2026-12-13', claquetes: ['FEIRA 13/12'] },
    ]);
  });
});
