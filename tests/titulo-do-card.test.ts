import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { TituloDoCard } from '../src/ui/pecasDoCard';

/* O título do card aberto editado ali mesmo: sair do campo guarda, como o Enter. Só o foco que o card dá a si mesmo ao
   abrir (marcado no focus()) não é sair. Títulos inventados. */

let raiz: Root;
let caixa: HTMLDivElement;
let card: HTMLElement;
const mudar = vi.fn(async () => {});

beforeEach(() => {
  mudar.mockClear();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  caixa = document.body.appendChild(document.createElement('div'));
  card = caixa.appendChild(document.createElement('section'));
  card.className = 'card-aberto';
  card.tabIndex = -1;
  const dentro = card.appendChild(document.createElement('div'));
  raiz = createRoot(dentro);
  act(() => raiz.render(createElement(TituloDoCard, { claquete: 'Festa Fictícia', apelido: '', podeMudar: true, versaoDoRoteiro: '', editar: true, mudar, rotulo: 'Título', children: 'Festa Fictícia' })));
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.unstubAllGlobals();
});

const campo = () => caixa.querySelector<HTMLInputElement>('input.cu-titulo-campo');
const escrever = (texto: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(campo()!, texto);
    campo()!.dispatchEvent(new Event('input', { bubbles: true }));
  });

describe('o título do card aberto', () => {
  it('o foco que vai ao card sem ser a abertura (um clique num canto, o teclado) é sair: guarda', () => {
    campo()!.focus();
    escrever('Festa Renomeada');
    act(() => card.focus());
    expect(mudar).toHaveBeenCalledWith('Festa Renomeada');
    expect(campo()).toBeNull();
  });

  it('o foco que o card dá a si mesmo ao abrir não é sair: o campo fica', () => {
    campo()!.focus();
    act(() => {
      card.setAttribute('data-foco-ao-abrir', '');
      card.focus();
      card.removeAttribute('data-foco-ao-abrir');
    });
    expect(mudar).not.toHaveBeenCalled();
    expect(campo()).not.toBeNull();
  });
});
