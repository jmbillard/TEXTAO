/* Card aberto sem evento: a linha do tempo fica sem texto à vista, e só o leitor de tela ouve que não há. */
// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { LinhaDoTempoDoCard, TempoNoPe } from '../src/ui/LinhaDoTempoDoCard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const comum = { id: 'tempo', itens: [], alternar: () => {}, pessoa: (nome: string) => ({ nome }) as never };

async function desenhar(peca: () => ReturnType<typeof createElement>, ver: (caixa: HTMLElement) => void) {
  const caixa = document.body.appendChild(document.createElement('div'));
  const raiz = createRoot(caixa);
  await act(async () => raiz.render(peca()));
  ver(caixa);
  act(() => raiz.unmount());
  caixa.remove();
}

describe('a linha do tempo sem evento', () => {
  it('no pé do card, só o rótulo: sem botão, sem seta e sem "nada ainda"', () =>
    desenhar(() => createElement(TempoNoPe, { ...comum, aberta: false }), (caixa) => {
      expect(caixa.querySelectorAll('button')).toHaveLength(0);
      expect(caixa.querySelectorAll('svg')).toHaveLength(1);
      expect(caixa.textContent).toBe('Linha do temponenhum evento');
    }));

  it('não há caixa a abrir', () =>
    desenhar(() => createElement(LinhaDoTempoDoCard, { ...comum, aberta: true, naCaixa: true }), (caixa) => expect(caixa.innerHTML).toBe('')));

  it.each([true, false])('a seção (aberta: %s) não escreve "nada ainda"', (aberta) =>
    desenhar(() => createElement(LinhaDoTempoDoCard, { ...comum, aberta }), (caixa) => expect(caixa.textContent).not.toContain('nada ainda')));
});
