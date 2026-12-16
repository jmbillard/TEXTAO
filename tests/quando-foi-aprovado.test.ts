import { describe, expect, it } from 'vitest';
import { quandoFoiAprovado } from '../src/ui/util';

/* #460: a linha da edição diz quando o último aprovado foi para a fila, na hora de São Paulo. */
describe('quandoFoiAprovado', () => {
  const agora = new Date('2026-12-16T18:00:00-03:00');
  it('hoje e ontem pelo nome, com a hora', () => {
    expect(quandoFoiAprovado('2026-12-16T14:20:00-03:00', agora)).toBe('de hoje às 14:20');
    expect(quandoFoiAprovado('2026-12-15T09:05:00-03:00', agora)).toBe('de ontem às 09:05');
  });
  it('antes disso, o dia por extenso', () => {
    expect(quandoFoiAprovado('2026-12-11T18:00:00-03:00', agora)).toMatch(/^de sex\w*, 11 de dezembro às 18:00$/);
  });
});
