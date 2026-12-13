import { describe, expect, it } from 'vitest';
import { diasDaEscalaDesde, segundasDosDias, semanaVizinha } from '../src/modelo/pauta';

/* #574: a Escala da arte e a Escala da equipe abrem de hoje em diante, como a Sua semana do designer. */
describe('a escala abre de hoje em diante', () => {
  it('num sábado: o sábado primeiro, e as duas semanas que os dias tocam', () => {
    const dias = diasDaEscalaDesde('2026-12-12');
    expect(dias[0]).toBe('2026-12-12');
    expect(dias[6]).toBe('2026-12-18');
    expect(segundasDosDias(dias)).toEqual(['2026-12-07', '2026-12-14']);
  });
  it('num domingo: o domingo primeiro, depois a semana toda', () => {
    const dias = diasDaEscalaDesde('2026-12-13');
    expect(dias[0]).toBe('2026-12-13');
    expect(dias[1]).toBe('2026-12-14');
    expect(segundasDosDias(dias)).toEqual(['2026-12-07', '2026-12-14']);
  });
  it('numa segunda: a semana de segunda a domingo, uma leitura só', () => {
    const dias = diasDaEscalaDesde('2026-12-14');
    expect(dias[0]).toBe('2026-12-14');
    expect(dias[6]).toBe('2026-12-20');
    expect(segundasDosDias(dias)).toEqual(['2026-12-14']);
  });
  it('as setas andam de sete em sete dias, para trás também', () => {
    expect(diasDaEscalaDesde(semanaVizinha('2026-12-12', -1))[0]).toBe('2026-12-05');
    expect(diasDaEscalaDesde(semanaVizinha('2026-12-12', 1))[0]).toBe('2026-12-19');
  });
});
