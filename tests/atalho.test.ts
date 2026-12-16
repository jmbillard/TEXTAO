import { describe, expect, it } from 'vitest';
import { atalho } from '../src/ui/util';

/* Os atalhos na escrita de cada sistema (#460): o Mac com ⌘ ⌥ ⇧ ⌃ e ↩; os outros com Ctrl, Alt, Shift e Enter. */
describe('atalho', () => {
  it('no Mac: os símbolos, o ↩ no lugar do Enter e a letra em caixa alta', () => {
    expect(atalho('Mod-u', true)).toBe('⌘U');
    expect(atalho('Mod-Shift-Enter', true)).toBe('⌘⇧↩');
    expect(atalho('Mod-Enter', true)).toBe('⌘↩');
    expect(atalho('Ctrl-Alt-m', true)).toBe('⌃⌥M');
    expect(atalho('Shift-Tab', true)).toBe('⇧Tab');
    expect(atalho('Alt-clique', true)).toBe('⌥+clique');
  });
  it('nos outros: os nomes, ligados pelo +', () => {
    expect(atalho('Mod-u', false)).toBe('Ctrl+U');
    expect(atalho('Mod-Shift-Enter', false)).toBe('Ctrl+Shift+Enter');
    expect(atalho('Ctrl-Alt-m', false)).toBe('Ctrl+Alt+M');
    expect(atalho('Shift-clique', false)).toBe('Shift+clique');
    expect(atalho('Alt-clique', false)).toBe('Alt+clique');
  });
});
