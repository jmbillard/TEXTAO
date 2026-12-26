/* O período da Agenda na virada do ano, com dois cliques seguidos: o segundo, com os meses ainda apagando, parte dos
   dias à vista, e não de dias que a tela nunca mostrou (antes, "30 – 5 jan"). */
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { eixoDaSemana } from '../src/ui/fila';
import { PeriodoQueConta } from '../src/ui/topoDaAgenda';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// o relógio da contagem, andado à mão
let ms = 0;
let quadros: FrameRequestCallback[] = [];
beforeEach(() => {
  vi.stubGlobal('KeyframeEffect', class {});
  vi.stubGlobal('Animation', class {
    playState = 'running';
    private de = 0;
    play() { this.de = ms; }
    cancel() {}
    get currentTime() { return ms - this.de; }
  });
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => quadros.push(f));
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => void vi.unstubAllGlobals());

it('o segundo clique, com os meses apagando, continua dos dias à vista', () => {
  const caixa = document.body.appendChild(document.createElement('div'));
  const raiz = createRoot(caixa);
  // 26/12/2026: as posições contam dos dias, e 6 é a semana de 1 a 7 de janeiro
  const eixo = eixoDaSemana(new Date(2026, 11, 26, 12));
  const mostrar = (inicio: number) => act(() => raiz.render(createElement(PeriodoQueConta, { eixo, inicio })));
  const passar = (t: number) => act(() => {
    ms += t;
    quadros.splice(0).forEach((f) => f(ms));
  });
  const periodo = () => caixa.querySelector('b')!.textContent;
  mostrar(6);
  expect(periodo()).toBe('1 – 7 jan');
  mostrar(-1);
  passar(30);
  expect(periodo()).toBe('1 – 7 jan');
  mostrar(-8);
  expect(periodo()).toBe('1 – 7 jan');
  passar(1000);
  expect(periodo()).toBe('18 – 24 dez');
  act(() => raiz.unmount());
  caixa.remove();
});
