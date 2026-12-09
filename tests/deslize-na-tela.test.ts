/* O deslize das Produções (#535): só o que passa pela tela anima; o que fica fora troca direto. */
import { act, createElement, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { passaPelaTela, useDeslize } from '../src/ui/movimentoDasProducoes';

const caixa = (left: number, top: number, w = 100, h = 60) => ({ left, top, right: left + w, bottom: top + h });
const tela = { largura: 390, altura: 844 };

describe('o que passa pela tela', () => {
  it('o card que fica na tela, ou só entra nela ou só sai dela, passa', () => {
    expect(passaPelaTela(caixa(10, 100), caixa(10, 300), tela)).toBe(true);
    expect(passaPelaTela(caixa(10, 3000), caixa(10, 300), tela)).toBe(true);
    expect(passaPelaTela(caixa(10, 300), caixa(10, 3000), tela)).toBe(true);
  });

  it('o card que vai de baixo da tela para cima dela atravessa a tela: passa', () => {
    expect(passaPelaTela(caixa(10, 3000), caixa(10, -900), tela)).toBe(true);
  });

  it('o card que fica longe da tela, embaixo ou ao lado, não passa', () => {
    expect(passaPelaTela(caixa(10, 2000), caixa(10, 3000), tela)).toBe(false);
    expect(passaPelaTela(caixa(700, 100), caixa(900, 300), tela)).toBe(false);
    expect(passaPelaTela(caixa(10, -1000), caixa(10, -900), tela)).toBe(false);
  });

  it('a meia tela da borda ainda passa: a medida pode vir com o deslize de quem está por fora (o bloco que chega encolhido)', () => {
    expect(passaPelaTela(caixa(10, 16000), caixa(10, 900), tela)).toBe(true);
    expect(passaPelaTela(caixa(10, 1200), caixa(10, 1250), tela)).toBe(true);
    expect(passaPelaTela(caixa(500, 100), caixa(560, 300), tela)).toBe(true);
  });

  it('sem a posição de antes (o que chegou agora), vale onde ele está', () => {
    expect(passaPelaTela(undefined, caixa(10, 300), tela)).toBe(true);
    expect(passaPelaTela(undefined, caixa(10, 1400), tela)).toBe(false);
  });
});

/* O useDeslize de verdade, no jsdom: a posição de cada item vem do data-y (o jsdom não tem layout) e o animate é anotado. */
describe('o useDeslize na troca', () => {
  type Item = { id: string; y: number };
  const animados: { id: string; quadros: Keyframe[]; animacao: { onfinish: (() => void) | null; oncancel: (() => void) | null; cancel: () => void } }[] = [];

  beforeEach(() => {
    animados.length = 0;
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(844);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const y = Number(this.dataset.y ?? 0);
      return { left: 10, top: y, right: 110, bottom: y + 60, x: 10, y, width: 100, height: 60, toJSON: () => ({}) } as DOMRect;
    });
    HTMLElement.prototype.animate = function (this: HTMLElement, quadros: Keyframe[]) {
      const animacao = { onfinish: null, oncancel: null, cancel: () => animacao.oncancel?.() } as (typeof animados)[number]['animacao'];
      animados.push({ id: this.dataset.id ?? '', quadros, animacao });
      return animacao as unknown as Animation;
    } as HTMLElement['animate'];
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function montar() {
    const no = document.createElement('div');
    document.body.append(no);
    const raiz = createRoot(no);
    function Lista({ itens }: { itens: Item[] }) {
      const ref = useRef<HTMLDivElement>(null);
      useDeslize(ref, '.item', 'data-id', itens.map((i) => i.id).join(','), { maximo: Infinity, semCorte: '.coluna' });
      return createElement('div', { ref }, createElement('div', { className: 'coluna' }, itens.map((i) => createElement('div', { key: i.id, className: 'item', 'data-id': i.id, 'data-y': i.y }))));
    }
    return {
      mostrar: (itens: Item[]) => act(() => raiz.render(createElement(Lista, { itens }))),
      coluna: () => no.querySelector('.coluna')!,
    };
  }

  it('o que fica fora da tela troca direto; o que passa por ela desliza', () => {
    const t = montar();
    t.mostrar([{ id: 'a', y: 100 }, { id: 'b', y: 2000 }, { id: 'c', y: 3000 }]);
    t.mostrar([{ id: 'c', y: 200 }, { id: 'b', y: 2500 }, { id: 'a', y: 400 }]);
    expect(animados.map((x) => x.id).sort()).toEqual(['a', 'c']);
    expect(animados.find((x) => x.id === 'c')!.quadros[0]).toEqual({ transform: 'translate(0px, 2800px)' });
  });

  it('enquanto um item desliza, o ancestral do semCorte deixa de cortar; quando o último acaba, volta a cortar', () => {
    const t = montar();
    t.mostrar([{ id: 'a', y: 100 }, { id: 'b', y: 200 }]);
    t.mostrar([{ id: 'b', y: 100 }, { id: 'a', y: 200 }]);
    expect(t.coluna().classList.contains('sem-corte')).toBe(true);
    animados[0].animacao.onfinish?.();
    expect(t.coluna().classList.contains('sem-corte')).toBe(true);
    animados[1].animacao.onfinish?.();
    expect(t.coluna().classList.contains('sem-corte')).toBe(false);
  });
});
