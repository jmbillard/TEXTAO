/* Card aberto sem evento: a linha do tempo fica sem texto à vista, e só o leitor de tela ouve que não há. */
// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { LinhaDoTempoDoCard, TempoNoPe } from '../src/ui/LinhaDoTempoDoCard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const comum = { id: 'tempo', itens: [], alternar: () => {}, pessoa: (nome: string) => ({ nome }) as never };

describe.each([
  ['o pé do card', () => createElement(TempoNoPe, { ...comum, aberta: false })],
  ['a caixa aberta', () => createElement(LinhaDoTempoDoCard, { ...comum, aberta: true, naCaixa: true })],
  ['a seção aberta', () => createElement(LinhaDoTempoDoCard, { ...comum, aberta: true })],
  ['a seção recolhida', () => createElement(LinhaDoTempoDoCard, { ...comum, aberta: false })],
])('a linha do tempo sem evento: %s', (_, peca) => {
  it('não escreve "nada ainda"', async () => {
    const caixa = document.body.appendChild(document.createElement('div'));
    const raiz = createRoot(caixa);
    await act(async () => raiz.render(peca()));
    expect(caixa.textContent).not.toContain('nada ainda');
    expect(caixa.querySelector('.lt-leitor')?.textContent).toBe('nenhum evento');
    act(() => raiz.unmount());
    caixa.remove();
  });
});
