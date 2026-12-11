import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Fogo, IconeDaIa } from '../src/ui/fogo';

/* #443: um desenho por nível, uma peça por ícone, com o nível como opção. O fogo: a chama da vela (sem a base), o fogo
   de agora e o fogo grande com as brasas; os dois primeiros parados, no grande só as brasas e o brilho se mexem. A IA: a
   estrelinha neutra, o brilho de agora e a estrela grande com as estrelinhas em volta. */

const html = (el: ReturnType<typeof createElement>) => {
  const d = document.createElement('div');
  d.innerHTML = renderToStaticMarkup(el);
  return d.firstElementChild as SVGSVGElement;
};

describe('o fogo em três níveis', () => {
  it('nível 1: só a chama da vela, sem o pavio nem a base, e parada', () => {
    const s = html(createElement(Fogo, { n: 1 }));
    expect(s.classList.contains('n1')).toBe(true);
    expect(s.querySelectorAll('path')).toHaveLength(1);
    expect(s.querySelector('.brasas')).toBeNull();
  });
  it('nível 2: o fogo de agora, parado (sem as brasas)', () => {
    const s = html(createElement(Fogo, { n: 2 }));
    expect(s.querySelector('.chama')?.querySelectorAll('path').length).toBeGreaterThanOrEqual(1);
    expect(s.querySelector('.brasas')).toBeNull();
  });
  it('nível 3: o fogo grande, com a língua de dentro e três brasas (o que se mexe)', () => {
    const s = html(createElement(Fogo, { n: 3 }));
    expect(s.querySelector('.chama')?.querySelectorAll('path')).toHaveLength(2);
    expect(s.querySelectorAll('.brasas .brasa')).toHaveLength(3);
    expect(s.querySelector('.hachura')).toBeNull();
  });
  it('o desenho inteiro cresce com a escala', () => {
    const s = html(createElement(Fogo, { n: 1, escala: 2 }));
    expect(s.getAttribute('height')).toBe('48');
  });
});

describe('a IA em quatro níveis e o sem IA (#548)', () => {
  it('sem IA: o brilho apagado (a estrela grande e a pequena), sem estrelinhas', () => {
    const s = html(createElement(IconeDaIa, { n: 0 }));
    expect(s.classList.contains('n0')).toBe(true);
    expect(s.querySelectorAll('path')).toHaveLength(2);
    expect(s.querySelector('.estrelinhas')).toBeNull();
  });
  it('nível 1: a estrelinha, uma só', () => {
    const s = html(createElement(IconeDaIa, { n: 1 }));
    expect(s.classList.contains('ia')).toBe(true);
    expect(s.classList.contains('n1')).toBe(true);
    expect(s.querySelectorAll('path')).toHaveLength(1);
    expect(s.querySelector('.estrelinhas')).toBeNull();
  });
  it('nível 2: o brilho de agora', () => {
    const s = html(createElement(IconeDaIa, { n: 2 }));
    expect(s.classList.contains('n2')).toBe(true);
    expect(s.querySelector('.estrelinhas')).toBeNull();
  });
  it('nível 3: a estrela grande e três estrelinhas em volta (as que piscam)', () => {
    const s = html(createElement(IconeDaIa, { n: 3 }));
    expect(s.querySelectorAll('.estrelinhas path')).toHaveLength(3);
  });
  it('nível 4: a estrela grande cheia e uma estrelinha em cada canto', () => {
    const s = html(createElement(IconeDaIa, { n: 4 }));
    expect(s.querySelectorAll('.cheia')).toHaveLength(1);
    expect(s.querySelectorAll('.estrelinhas path')).toHaveLength(4);
  });
  it('no tamanho pedido', () => {
    expect(html(createElement(IconeDaIa, { n: 2, tam: 13 })).getAttribute('width')).toBe('13');
  });
});
