/* O gesto de lado que passa a semana (#230): dois dedos no trackpad (o `wheel` com `deltaX`) ou o dedo na tela. Um
   gesto passa uma semana só, por mais longo que seja e por mais inércia que tenha; o vertical e o diagonal quase
   vertical não contam; onde um contêiner rola para o lado, a rolagem é dele. */
import { createElement, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONTINUA_MS, INTERVALO_DO_GESTO_MS, LIMIAR_DO_GESTO, LIMIAR_DO_DEDO, PAUSA_DO_GESTO_MS, useGestoDaSemana } from '../src/ui/gestoDaSemana';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
let passos: number[];
let ligado = true;

function Agenda() {
  const el = useRef<HTMLDivElement>(null);
  useGestoDaSemana(el, (s) => passos.push(s), { ligado, sinal: '.card' });
  return createElement(
    'div',
    { ref: el, className: 'agenda' },
    createElement('div', { className: 'fora' }, 'o topo'),
    createElement('div', { className: 'card' }, 'um card'),
    createElement('div', { className: 'rola', style: { overflowX: 'auto' } }, createElement('div', { className: 'dentro' }, 'as raias')),
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  passos = [];
  ligado = true;
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
  act(() => raiz.render(createElement(Agenda)));
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.useRealTimers();
});

const $ = (s: string) => caixa.querySelector<HTMLElement>(s)!;
/** Um evento da roda no alvo; devolve se a página ficou com ele (preventDefault). */
function roda(alvo: string, deltaX: number, deltaY = 0, deltaMode = 0): boolean {
  const e = new WheelEvent('wheel', { deltaX, deltaY, deltaMode, bubbles: true, cancelable: true });
  act(() => void $(alvo).dispatchEvent(e));
  return e.defaultPrevented;
}
/** Um gesto do trackpad: os deltas, um a cada quadro (16 ms). */
function gesto(alvo: string, deltas: [number, number][]) {
  for (const [x, y] of deltas) {
    roda(alvo, x, y);
    act(() => void vi.advanceTimersByTime(16));
  }
}
/** O gesto terminou (a pausa sem eventos) e o intervalo até o próximo passou. */
const esperar = (ms = Math.max(PAUSA_DO_GESTO_MS, INTERVALO_DO_GESTO_MS, CONTINUA_MS) + 20) => act(() => void vi.advanceTimersByTime(ms));
/** Um arrasto longo e a inércia que o trackpad manda depois, decaindo devagar. */
const comInercia = (sentido: 1 | -1): [number, number][] => [
  ...[3, 6, 12, 20, 28, 30, 30, 26].map((x): [number, number] => [x * sentido, 1]),
  ...Array.from({ length: 90 }, (_, i): [number, number] => [Math.max(1, Math.round(24 * 0.96 ** i)) * sentido, 0]),
];
/** O contêiner `.rola` com `largura` de conteúdo, `visivel` à vista e a rolagem em `esquerda`. */
function medir(largura: number, visivel: number, esquerda: number) {
  const r = $('.rola');
  Object.defineProperty(r, 'scrollWidth', { configurable: true, value: largura });
  Object.defineProperty(r, 'clientWidth', { configurable: true, value: visivel });
  r.scrollLeft = esquerda;
  Object.defineProperty(r, 'scrollLeft', { configurable: true, value: esquerda, writable: true });
}

describe('o gesto do trackpad', () => {
  it('abaixo do limiar não passa; ao chegar no limiar, passa uma semana no sentido do gesto', () => {
    gesto('.fora', [[LIMIAR_DO_GESTO / 2 - 1, 0], [LIMIAR_DO_GESTO / 2 - 1, 0]]);
    expect(passos).toEqual([]);
    gesto('.fora', [[4, 0]]);
    expect(passos).toEqual([1]);
    esperar();
    gesto('.fora', [[-LIMIAR_DO_GESTO - 5, 0]]);
    expect(passos).toEqual([1, -1]);
  });

  it('um gesto longo, com a inércia, passa uma semana só', () => {
    gesto('.fora', comInercia(1));
    expect(passos).toEqual([1]);
    esperar();
    gesto('.fora', comInercia(-1));
    expect(passos).toEqual([1, -1]);
  });

  it('o gesto novo logo depois de passar espera o intervalo', () => {
    gesto('.fora', [[LIMIAR_DO_GESTO + 1, 0], [1, 0]]);
    act(() => void vi.advanceTimersByTime(PAUSA_DO_GESTO_MS + 5));
    gesto('.fora', [[3, 0], [LIMIAR_DO_GESTO + 1, 0]]);
    expect(passos).toEqual([1]);
    esperar();
    gesto('.fora', [[3, 0], [LIMIAR_DO_GESTO + 1, 0]]);
    expect(passos).toEqual([1, 1]);
  });

  it('a inércia que volta depois de um soluço (a página ocupada) ainda é do gesto que passou', () => {
    const g = comInercia(1);
    gesto('.fora', g.slice(0, 30));
    act(() => void vi.advanceTimersByTime(600));
    gesto('.fora', g.slice(30));
    expect(passos).toEqual([1]);
  });

  it('a mão que volta a empurrar no meio da inércia começa outro gesto', () => {
    gesto('.fora', comInercia(1).slice(0, 40));
    gesto('.fora', comInercia(1));
    expect(passos).toEqual([1, 1]);
  });

  it('o arrasto que acelera devagar continua um gesto só', () => {
    gesto('.fora', Array.from({ length: 60 }, (_, i): [number, number] => [2 + i, 0]));
    expect(passos).toEqual([1]);
  });

  it('o vertical e o diagonal quase vertical não passam; o diagonal quase de lado passa', () => {
    gesto('.fora', Array.from({ length: 30 }, (): [number, number] => [0, 20]));
    esperar();
    gesto('.fora', Array.from({ length: 30 }, (): [number, number] => [12, 20]));
    expect(passos).toEqual([]);
    esperar();
    gesto('.fora', Array.from({ length: 10 }, (): [number, number] => [20, 12]));
    expect(passos).toEqual([1]);
  });

  it('o gesto de lado fica com a página (sem o voltar do navegador); o vertical, não', () => {
    expect(roda('.fora', 0, 30)).toBe(false);
    esperar();
    expect(roda('.fora', 10, 0)).toBe(true);
  });

  it('as linhas da roda (deltaMode 1) contam como pixels', () => {
    roda('.fora', Math.ceil(LIMIAR_DO_GESTO / 16), 0, 1);
    expect(passos).toEqual([1]);
  });

  it('no contêiner que rola para o lado, a rolagem é dele; no fim, na direção do gesto, passa', () => {
    medir(1000, 400, 100);
    expect(roda('.dentro', 30)).toBe(false);
    gesto('.dentro', comInercia(1));
    expect(passos).toEqual([]);
    esperar();
    gesto('.dentro', comInercia(-1));
    expect(passos).toEqual([]);
    esperar();
    // no fim da direita: o gesto para a direita passa, o para a esquerda ainda rola
    medir(1000, 400, 600);
    gesto('.dentro', comInercia(-1));
    expect(passos).toEqual([]);
    esperar();
    medir(1000, 400, 600);
    gesto('.dentro', comInercia(1));
    expect(passos).toEqual([1]);
    esperar();
    // no começo, o gesto para a esquerda passa
    medir(1000, 400, 0);
    gesto('.dentro', comInercia(-1));
    expect(passos).toEqual([1, -1]);
  });

  it('o gesto que começou rolando o contêiner continua dele, mesmo quando o contêiner chega ao fim', () => {
    medir(1000, 400, 590);
    roda('.dentro', 8);
    medir(1000, 400, 600);
    gesto('.dentro', comInercia(1));
    expect(passos).toEqual([]);
  });

  it('o contêiner que não rola (cabe inteiro) não segura o gesto', () => {
    medir(400, 400, 0);
    gesto('.dentro', comInercia(1));
    expect(passos).toEqual([1]);
  });

  it('desligado, não passa', () => {
    ligado = false;
    act(() => raiz.render(createElement(Agenda)));
    gesto('.fora', comInercia(1));
    expect(passos).toEqual([]);
  });

  it('o gesto dentro de um diálogo (o card aberto) não passa a semana', () => {
    const d = document.createElement('div');
    d.setAttribute('role', 'dialog');
    $('.fora').append(d);
    const e = new WheelEvent('wheel', { deltaX: LIMIAR_DO_GESTO * 3, bubbles: true, cancelable: true });
    act(() => void d.dispatchEvent(e));
    expect(passos).toEqual([]);
  });

  it('a semana dá o sinal acompanhando o gesto e volta quando ele para antes do limiar', () => {
    gesto('.fora', [[LIMIAR_DO_GESTO / 2, 0]]);
    const puxado = $('.card').style.translate;
    expect(puxado).toMatch(/^-\d/);
    esperar();
    expect($('.card').style.translate).toBe('');
  });

  it('com o movimento reduzido, passa sem o sinal', () => {
    const antes = globalThis.matchMedia;
    globalThis.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof matchMedia;
    try {
      gesto('.fora', [[LIMIAR_DO_GESTO / 2, 0]]);
      expect($('.card').style.translate).toBe('');
      gesto('.fora', [[LIMIAR_DO_GESTO, 0]]);
      expect(passos).toEqual([1]);
    } finally {
      globalThis.matchMedia = antes;
    }
  });
});

describe('o dedo na tela', () => {
  function toque(tipo: 'touchstart' | 'touchmove' | 'touchend', alvo: string, x: number, y: number) {
    const e = new Event(tipo, { bubbles: true, cancelable: true });
    Object.defineProperty(e, 'touches', { value: tipo === 'touchend' ? [] : [{ clientX: x, clientY: y }] });
    act(() => void $(alvo).dispatchEvent(e));
  }
  function arrastar(alvo: string, dx: number, dy: number, passosDoDedo = 12) {
    toque('touchstart', alvo, 200, 200);
    for (let i = 1; i <= passosDoDedo; i++) {
      act(() => void vi.advanceTimersByTime(16));
      toque('touchmove', alvo, 200 + (dx * i) / passosDoDedo, 200 + (dy * i) / passosDoDedo);
    }
    toque('touchend', alvo, 0, 0);
  }

  it('o dedo para a esquerda vai para a próxima; para a direita, para a anterior; uma semana por arrasto', () => {
    arrastar('.fora', -LIMIAR_DO_DEDO * 4, 4);
    expect(passos).toEqual([1]);
    esperar();
    arrastar('.fora', LIMIAR_DO_DEDO * 4, -4);
    expect(passos).toEqual([1, -1]);
  });

  it('curto, ou de cima para baixo, não passa', () => {
    arrastar('.fora', -LIMIAR_DO_DEDO / 2, 0);
    esperar();
    arrastar('.fora', -LIMIAR_DO_DEDO * 2, -LIMIAR_DO_DEDO * 4);
    expect(passos).toEqual([]);
  });

  it('o dedo que começa na alça do arrasto (touch-action: none) arrasta a peça, não a semana', () => {
    $('.card').style.touchAction = 'none';
    arrastar('.card', -LIMIAR_DO_DEDO * 4, 0);
    expect(passos).toEqual([]);
  });

  it('no contêiner que rola para o lado, o arrasto é dele', () => {
    medir(1000, 400, 100);
    arrastar('.dentro', -LIMIAR_DO_DEDO * 4, 0);
    expect(passos).toEqual([]);
  });
});
