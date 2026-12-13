/* A etiqueta "demonstração" do topo troca de pessoa (#577): na demonstração, com alguém dentro, ela é o botão que abre a
   lista das pessoas (a mesma da tela "Quem você vai ser?"), e um clique numa pessoa troca para ela. Na tela de entrar,
   a etiqueta só diz que é uma demonstração; fora da demonstração, não aparece. Pessoas inventadas. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EtiquetaDaDemo } from '../src/ui/pecas';
import { registrarDemonstracao } from '../src/dados/demonstracao';
import { usarNomesNeutros } from '../src/modelo/tipos';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PESSOAS = [
  { email: 'ana.exemplo@exemplo.com', nome: 'Ana Exemplo', papel: 'Redator', faz: 'escreve os roteiros' },
  { email: 'beto.exemplo@exemplo.com', nome: 'Beto Exemplo', papel: 'Designer', faz: 'faz as artes' },
];

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  registrarDemonstracao(null);
  usarNomesNeutros(false);
});

const montar = (props: Parameters<typeof EtiquetaDaDemo>[0] = {}) => act(() => raiz.render(createElement(EtiquetaDaDemo, props)));
const etiqueta = () => caixa.querySelector<HTMLElement>('.etiqueta-da-demo');

describe('a etiqueta "demonstração" troca de pessoa (#577)', () => {
  it('fora da demonstração, não desenha nada', () => {
    montar();
    expect(caixa.innerHTML).toBe('');
  });

  it('com alguém dentro, é um botão com nome acessível que ainda diz "demonstração"', () => {
    registrarDemonstracao({ passou: true, pessoas: PESSOAS });
    montar();
    const b = etiqueta();
    expect(b?.tagName).toBe('BUTTON');
    expect(b?.textContent).toMatch(/demonstração/);
    expect(b?.getAttribute('aria-label')).toMatch(/demonstração/i);
    expect(b?.getAttribute('aria-label')).toMatch(/trocar de pessoa/i);
    expect(b?.getAttribute('aria-expanded')).toBe('false');
  });

  it('o clique abre a lista das pessoas, a mesma da entrada, com a pessoa de agora marcada', () => {
    registrarDemonstracao({ passou: true, pessoas: PESSOAS });
    montar({ atual: 'beto.exemplo@exemplo.com' });
    act(() => etiqueta()!.click());
    expect(etiqueta()?.getAttribute('aria-expanded')).toBe('true');
    const botoes = [...document.querySelectorAll<HTMLButtonElement>('.espera-pessoas .espera-pessoa')];
    expect(botoes.map((b) => b.querySelector('strong')?.textContent)).toEqual(['Ana Exemplo', 'Beto Exemplo']);
    expect(botoes[0].textContent).toMatch(/Redator · escreve os roteiros/);
    expect(botoes[1].getAttribute('aria-current')).toBe('true');
    expect(botoes[0].getAttribute('aria-current')).toBeNull();
  });

  it('um clique numa pessoa troca para ela e leva ao Hoje', async () => {
    registrarDemonstracao({ passou: true, pessoas: PESSOAS });
    const trocar = vi.fn(async () => {});
    montar({ trocar });
    act(() => etiqueta()!.click());
    await act(async () => document.querySelector<HTMLButtonElement>('.espera-pessoa')!.click());
    expect(trocar).toHaveBeenCalledWith('ana.exemplo@exemplo.com', '#/');
  });

  it('o Esc fecha a lista e devolve o foco que estava nela à etiqueta', () => {
    registrarDemonstracao({ passou: true, pessoas: PESSOAS });
    montar();
    act(() => etiqueta()!.click());
    document.querySelector<HTMLButtonElement>('.espera-pessoa')!.focus();
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(document.querySelector('.espera-pessoa')).toBeNull();
    expect(document.activeElement).toBe(etiqueta());
  });

  it('na tela de entrar (sem a troca), só diz que é uma demonstração', () => {
    registrarDemonstracao({ passou: true, pessoas: PESSOAS });
    montar({ comTroca: false });
    expect(etiqueta()?.tagName).toBe('SPAN');
    expect(etiqueta()?.textContent).toMatch(/demonstração/);
  });
});
