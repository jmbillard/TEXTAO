// @vitest-environment node
/* O subtítulo útil das listas da lateral (19/12/2026): o que ainda pede algo de quem escreve, senão o resumo. */
import { describe, expect, it } from 'vitest';
import { estadoDaDecupagem, estadoDasArtes, estadoDosArquivos } from '../src/modelo/estadoDasListas';

describe('o subtítulo das artes', () => {
  it('as sem tipo primeiro', () => {
    expect(estadoDasArtes([{ subtipo: '', vezes: 1 }, { subtipo: 'gc', vezes: 1 }, { subtipo: '', vezes: 2 }])).toBe('2 artes ainda sem tipo');
    expect(estadoDasArtes([{ subtipo: '', vezes: 1 }])).toBe('ainda sem tipo');
  });
  it('todas com tipo, e as repetidas', () => {
    expect(estadoDasArtes([{ subtipo: 'gc', vezes: 1 }, { subtipo: 'lettering', vezes: 1 }])).toBe('todas com tipo');
    expect(estadoDasArtes([{ subtipo: 'gc', vezes: 3 }, { subtipo: 'gc', vezes: 1 }])).toBe('todas com tipo · 1 repetida no texto');
  });
  it('sem artes', () => expect(estadoDasArtes([])).toBe('nenhuma no texto'));
});

describe('o subtítulo dos arquivos', () => {
  const a = (caminho: string, extra: Partial<{ aConfirmar: boolean; semPasta: boolean }> = {}) => ({ caminho, nome: caminho.split('\\').pop() ?? caminho, aConfirmar: false, semPasta: false, ...extra });
  it('os a confirmar e os sem pasta primeiro', () => {
    expect(estadoDosArquivos([a('\\\\srv\\a\\x.mxf', { aConfirmar: true }), a('\\\\srv\\a\\y.mxf')])).toBe('1 caminho a confirmar');
    expect(estadoDosArquivos([a('x.mxf', { semPasta: true }), a('y.mxf', { semPasta: true })])).toBe('2 arquivos sem pasta');
  });
  it('em quantas pastas, e os citados mais de uma vez', () => {
    expect(estadoDosArquivos([a('\\\\srv\\a\\x.mxf'), a('\\\\srv\\b\\y.mxf')])).toBe('em 2 pastas');
    expect(estadoDosArquivos([a('\\\\srv\\a\\x.mxf'), a('\\\\SRV\\A\\X.MXF')])).toBe('em 1 pasta · 1 citado mais de uma vez');
  });
  it('sem arquivos', () => expect(estadoDosArquivos([])).toBe('nenhum citado'));
});

describe('o subtítulo da decupagem', () => {
  it('os TCs fora do texto', () => {
    expect(estadoDaDecupagem([{ vezes: 0 }, { vezes: 2 }, { vezes: 0 }])).toBe('2 TCs ainda fora do texto');
    expect(estadoDaDecupagem([{ vezes: 0 }])).toBe('ainda fora do texto');
  });
  it('todos usados', () => expect(estadoDaDecupagem([{ vezes: 1 }, { vezes: 1 }])).toBe('todos no roteiro'));
  it('sem TCs', () => expect(estadoDaDecupagem([])).toBe('nenhum TC ainda'));
});
