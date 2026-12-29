import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Dock, useDock, type OpcoesDaDock } from '../src/ui/Dock';

/* A Dock comum (#612): a mesma casca nas Produções e no editor. Aberta ou recolhida fica lembrada no aparelho, pela
   chave de cada tela; sem espaço ao lado, o abrir põe a Dock por cima, e o Esc a fecha sem mudar o que ficou lembrado. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  document.body.innerHTML = '';
  localStorage.clear();
});

function NaTela(opcoes: OpcoesDaDock) {
  const dock = useDock(opcoes);
  return createElement(Dock, { dock, rotulo: 'Ver', secoes: [{ id: 'a', rotulo: 'Layout', conteudo: createElement('span', null, 'A') }, { id: 'b', rotulo: 'Mostrar', junto: true, conteudo: createElement('span', null, 'B') }] });
}
const montar = (opcoes: OpcoesDaDock) => {
  act(() => raiz?.unmount());
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => raiz!.render(createElement(NaTela, opcoes)));
};
const forma = () => document.querySelector('aside')?.getAttribute('data-forma') ?? (document.querySelector('.dock-faixa') ? 'faixa' : null);
const clicar = (rotulo: string) => act(() => document.querySelector<HTMLButtonElement>(`button[aria-label="${rotulo}"]`)!.click());

describe('a Dock comum', () => {
  it('recolher e abrir pelo teclado deixam o foco no botão da forma nova; sem o foco na Dock, ele não se mexe', () => {
    const focado = () => document.activeElement?.getAttribute('aria-label');
    const botao = (rotulo: string) => document.querySelector<HTMLButtonElement>(`button[aria-label="${rotulo}"]`)!;
    montar({ chave: 'tela.foco', faixa: false });
    botao('Recolher a Dock').focus();
    clicar('Recolher a Dock');
    expect(focado()).toBe('Abrir a Dock');
    clicar('Abrir a Dock');
    expect(focado()).toBe('Recolher a Dock');
    botao('Recolher a Dock').blur();
    clicar('Recolher a Dock');
    expect(document.activeElement).toBe(document.body);
  });

  it('lembra a recolhida e a aberta, cada tela na chave dela', () => {
    montar({ chave: 'tela.um', faixa: false });
    expect(forma()).toBe('aberta');
    clicar('Recolher a Dock');
    expect(forma()).toBe('recolhida');
    montar({ chave: 'tela.um', faixa: false });
    expect(forma()).toBe('recolhida');
    montar({ chave: 'tela.dois', faixa: false });
    expect(forma()).toBe('aberta');
    montar({ chave: 'tela.um', faixa: false });
    clicar('Abrir a Dock');
    montar({ chave: 'tela.um', faixa: false });
    expect(forma()).toBe('aberta');
  });

  it('na recolhida, um fio entre as seções; o curto na que anda junto', () => {
    montar({ chave: 'tela.um', faixa: false, comeca: 'recolhida' });
    expect([...document.querySelectorAll('.dock-fio')].map((f) => f.className)).toEqual(['dock-fio', 'dock-fio dock-fio-curto']);
  });

  it('sem espaço ao lado, o abrir põe a Dock por cima, e o Esc a fecha sem gravar', () => {
    montar({ chave: 'tela.um', faixa: false, cabe: false });
    expect(forma()).toBe('recolhida');
    clicar('Abrir a Dock');
    expect(forma()).toBe('aberta');
    expect(document.querySelector('aside')?.hasAttribute('data-sobreposta')).toBe(true);
    act(() => void dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(forma()).toBe('recolhida');
    expect(localStorage.getItem('tela.um')).toBeNull();
  });

  it('no celular em pé, a faixa', () => {
    montar({ chave: 'tela.um', faixa: true });
    expect(forma()).toBe('faixa');
    expect(document.querySelector('.dock-faixa')?.getAttribute('aria-label')).toBe('Ver');
  });

  it('a faixa do celular tem os quatro cantos redondos parada e perde os de cima só presa ao topo', () => {
    let avisar: (e: Partial<IntersectionObserverEntry>[]) => void = () => {};
    vi.stubGlobal('IntersectionObserver', class {
      constructor(f: typeof avisar) { avisar = f; }
      observe() {}
      disconnect() {}
    });
    montar({ chave: 'tela.um', faixa: true });
    const presa = () => document.querySelector('.dock-faixa-caixa')!.hasAttribute('data-presa');
    const em = (intersectionRatio: number, top: number) => act(() => avisar([{ intersectionRatio, boundingClientRect: { top } as DOMRect }]));
    expect(presa()).toBe(false);
    em(0.98, 0);
    expect(presa()).toBe(true);
    em(1, 74);
    expect(presa()).toBe(false);
    // embaixo da tela, fora da vista: não está presa ao topo
    em(0, 900);
    expect(presa()).toBe(false);
    vi.unstubAllGlobals();
  });
});
