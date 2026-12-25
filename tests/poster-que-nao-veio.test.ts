import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PosterDoFilme } from '../src/ui/pecasDoCard';

/* O pôster que falhou: ao montar de novo (a volta da revisão), o card já nasce sem o lugar da imagem, para não encolher
   depois de a página rolar. O pôster que passa a existir aparece na montagem seguinte. */

let raiz: Root;
let caixa: HTMLElement;
let pedidos: HTMLImageElement[];
/** O `new Image()` da pergunta por trás, guardado para responder na hora certa do teste. */
function ImagemAnotada() {
  const img = document.createElement('img');
  pedidos.push(img);
  return img;
}
const montar = (reserva = false) => {
  act(() => raiz.render(null));
  act(() => raiz.render(createElement(PosterDoFilme, { src: '/poster-ficticio', reserva })));
};
const falhar = () => act(() => void caixa.querySelector('img')!.dispatchEvent(new Event('error')));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  pedidos = [];
  vi.stubGlobal('Image', ImagemAnotada);
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.unstubAllGlobals();
});

it('nasce sem o lugar da imagem depois que ela falhou, e volta quando a imagem existe', () => {
  montar();
  expect(caixa.querySelector('.prod-poster')).not.toBeNull();
  falhar();
  expect(caixa.innerHTML).toBe('');
  montar();
  expect(caixa.innerHTML).toBe('');
  // a pergunta de novo, por trás: a imagem veio, e o card à vista não se mexe
  act(() => void pedidos.at(-1)!.dispatchEvent(new Event('load')));
  expect(caixa.innerHTML).toBe('');
  montar();
  expect(caixa.querySelector('img.prod-poster')?.getAttribute('src')).toBe('/poster-ficticio');
  // apagado do servidor depois: falha e sai de novo
  falhar();
  montar(true);
  expect(caixa.querySelector('img')).toBeNull();
  expect(caixa.innerHTML).not.toBe('');
});
