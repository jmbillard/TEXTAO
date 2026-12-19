// @vitest-environment node
/* O menu de contexto abre do lado com espaço (19/12/2026): embaixo quando cabe; em cima quando só ali cabe; sem caber,
   do lado maior, rolando por dentro, sem cobrir o ponto do clique nem passar da janela. */
import { describe, expect, it } from 'vitest';
import { ladoDoMenu } from '../src/ui/MenuDeContexto';

describe('o lado do menu de contexto', () => {
  it('cabe embaixo: abre embaixo', () => {
    expect(ladoDoMenu({ y: 100, natural: 300, pe: 800, folga: 8 })).toEqual({ top: 100, height: 300 });
  });
  it('só cabe em cima: abre em cima', () => {
    expect(ladoDoMenu({ y: 700, natural: 300, pe: 800, folga: 8 })).toEqual({ top: 400, height: 300 });
  });
  it('não cabe: embaixo, que tem mais espaço, rolando', () => {
    expect(ladoDoMenu({ y: 300, natural: 700, pe: 800, folga: 8 })).toEqual({ top: 300, height: 492 });
  });
  it('não cabe: em cima, que tem mais espaço, sem passar do alto', () => {
    expect(ladoDoMenu({ y: 600, natural: 700, pe: 800, folga: 8 })).toEqual({ top: 8, height: 592 });
  });
  it('o que sobe (a barra da seleção): em cima quando cabe', () => {
    expect(ladoDoMenu({ y: 500, natural: 300, pe: 800, folga: 8, prefere: 'cima', yEmbaixo: 560 })).toEqual({ top: 200, height: 300 });
  });
  it('o que sobe, sem lugar em cima: desce a partir do pé da barra, sem cobri-la', () => {
    expect(ladoDoMenu({ y: 120, natural: 400, pe: 800, folga: 8, prefere: 'cima', yEmbaixo: 170 })).toEqual({ top: 170, height: 400 });
  });
});
