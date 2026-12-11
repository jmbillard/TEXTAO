import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const { variantes, temasDaRodada, esquemasDaRodada, paresDaRodada, modo, ESTILOS } = createRequire(import.meta.url)('./e2e/variantes.cjs');

const pedido = { temas: ['claro', 'escuro'], aparelhos: ['computador', 'celular'], estilos: ESTILOS };

describe('variantes das baterias e2e (#553)', () => {
  it('na conferência: o claro, o Clássico e o primeiro aparelho', () => {
    expect(variantes(pedido, {})).toEqual([{ tema: 'claro', aparelho: 'computador', estilo: 'classico' }]);
  });

  it('na conferência, o `sempre` escolhe o aparelho que fica', () => {
    expect(variantes({ ...pedido, sempre: { aparelhos: ['celular'] } }, {})).toEqual([{ tema: 'claro', aparelho: 'celular', estilo: 'classico' }]);
    expect(variantes({ ...pedido, sempre: { aparelhos: ['computador', 'celular'] } }, {}).map((v: { aparelho: string }) => v.aparelho)).toEqual(['computador', 'celular']);
  });

  it('sem o claro na lista, fica o primeiro tema', () => {
    expect(variantes({ temas: ['escuro'] }, {})).toEqual([{ tema: 'escuro', aparelho: 'computador', estilo: 'classico' }]);
  });

  it('no visual: todas as combinações, estilo por fora, tema no meio, aparelho por dentro', () => {
    const todas = variantes(pedido, { E2E_MODO: 'visual' });
    expect(todas).toHaveLength(5 * 2 * 2);
    expect(todas[0]).toEqual({ tema: 'claro', aparelho: 'computador', estilo: 'classico' });
    expect(todas[1]).toEqual({ tema: 'claro', aparelho: 'celular', estilo: 'classico' });
    expect(todas[2].tema).toBe('escuro');
  });

  it('CAPTURAS liga o visual, e E2E_MODO=conferencia o desliga', () => {
    expect(modo({ CAPTURAS: 'pasta' })).toBe('visual');
    expect(modo({ E2E_MODO: 'visual' })).toBe('visual');
    expect(modo({ E2E_MODO: 'conferencia', CAPTURAS: 'pasta' })).toBe('conferencia');
    expect(modo({})).toBe('conferencia');
    expect(() => modo({ E2E_MODO: 'rapido' })).toThrow(/E2E_MODO=rapido/);
  });

  it('as listas só de tema: o claro na conferência, os dois no visual', () => {
    expect(temasDaRodada({})).toEqual(['claro']);
    expect(esquemasDaRodada({})).toEqual(['light']);
    expect(temasDaRodada({ E2E_MODO: 'visual' })).toEqual(['claro', 'escuro']);
    expect(esquemasDaRodada({ CAPTURAS: 'pasta' })).toEqual(['light', 'dark']);
    expect(paresDaRodada({})).toEqual([['light', 'claro']]);
    expect(paresDaRodada({ E2E_MODO: 'visual' })).toEqual([['light', 'claro'], ['dark', 'escuro']]);
  });
});
