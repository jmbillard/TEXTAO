import { describe, expect, it } from 'vitest';
import { cabeADock, gradeDaFolha } from '../src/ui/folha/gradeDaFolha';

/* A grade da folha de escrita com a Dock (#612): as colunas vêm medidas no estilo do main, e o CSS só põe cada filho
   na coluna dele, sem !important. */

const larga = { vw: 1440, naFolha: false, semLado: false, mapa: true, celular: false, gaveta: false } as const;

describe('a grade da folha', () => {
  it('no computador: a Dock, a folha (com o mapa no começo) e as listas', () => {
    const g = gradeDaFolha({ ...larga, forma: 'aberta' });
    expect(g.grade).toBe('larga');
    expect(g.estilo.gridTemplateColumns).toMatch(/^248px minmax\(0, \d+px\) 340px$/);
    expect(g.dados['data-pr-dock']).toBe('aberta');
    expect(g.dados['data-pr-sem-lado']).toBeUndefined();
    expect((g.estilo as Record<string, unknown>)['--pr-recuo-mapa']).toBe('104px');
  });

  it('a folha não estreita quando a Dock recolhe; sem as listas, a coluna delas fecha', () => {
    const folha = (g: ReturnType<typeof gradeDaFolha>) => Number(/minmax\(0, (\d+(?:\.\d+)?)px\)/.exec(String(g.estilo.gridTemplateColumns))![1]);
    const aberta = gradeDaFolha({ ...larga, forma: 'aberta' });
    const recolhida = gradeDaFolha({ ...larga, forma: 'recolhida' });
    expect(folha(recolhida)).toBeGreaterThanOrEqual(folha(aberta));
    const sem = gradeDaFolha({ ...larga, forma: 'aberta', semLado: true });
    expect(String(sem.estilo.gridTemplateColumns)).toMatch(/ 0px$/);
    expect(sem.dados['data-pr-sem-lado']).toBe('');
  });

  it('a grade média, o modo Folha e a faixa do celular', () => {
    expect(gradeDaFolha({ ...larga, vw: 1100, forma: 'recolhida', gaveta: true })).toMatchObject({ grade: 'media', estilo: { gridTemplateColumns: '52px minmax(0, 1fr)' }, dados: { 'data-pr-gaveta': '' } });
    expect(gradeDaFolha({ ...larga, naFolha: true, forma: 'aberta' })).toMatchObject({ grade: 'folha', estilo: { gridTemplateColumns: '248px minmax(0, 794px) 248px' } });
    expect(gradeDaFolha({ ...larga, vw: 390, celular: true, forma: 'faixa' })).toMatchObject({ grade: 'faixa', estilo: {} });
  });

  it('a Dock aberta só cabe com espaço ao lado da folha', () => {
    expect(cabeADock({ vw: 1700, naFolha: false, semLado: false, mapa: true })).toBe(true);
    expect(cabeADock({ vw: 1440, naFolha: false, semLado: false, mapa: true })).toBe(false);
    expect(cabeADock({ vw: 1180, naFolha: false, semLado: false, mapa: true })).toBe(false);
    expect(cabeADock({ vw: 1440, naFolha: true, semLado: false, mapa: true })).toBe(true);
    expect(cabeADock({ vw: 1300, naFolha: true, semLado: false, mapa: true })).toBe(false);
  });
});
