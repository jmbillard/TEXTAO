import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardAberto, FecharOCardAberto } from '../src/ui/CardAberto';

/* #645: no celular, o voltar do aparelho fecha o card aberto em vez de sair da tela. O histórico é o do jsdom. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let celular = true;
let raiz: Root;
const trocouDeTela = vi.fn();
const visivel = Element.prototype.getClientRects;
const marcas = () => Number((history.state as { marcaDoCard?: number } | null)?.marcaDoCard ?? 0);
const passo = () => act(() => new Promise((r) => setTimeout(r, 0)));
/** O histórico assentou: com card aberto, a tela está numa marca; sem card, em nenhuma. Duas voltas do relógio seguidas,
    para o acerto que vem depois do gesto. */
const espera = async () => {
  for (let certas = 0, n = 0; certas < 3 && n < 500; n++) {
    await passo();
    certas = !!card() === marcas() > 0 || (!celular && !marcas()) ? certas + 1 : 0;
  }
};
/** o gesto de voltar (ou o de avançar): o histórico anda e as telas ouvem */
const andar = async (gesto: () => void) => {
  const antes = `${location.href} ${marcas()}`;
  gesto();
  await vi.waitFor(() => expect(`${location.href} ${marcas()}`).not.toBe(antes));
  await espera();
};
const voltar = () => andar(() => history.back());

const fechou = vi.fn();
function Card({ nome, dentro }: { nome: string; dentro?: React.ReactNode }) {
  return createElement(CardAberto, { origem: null, titulo: nome, fechar: () => (fechou(nome), pintar(null)), children: [createElement(FecharOCardAberto, { key: 'x' }), dentro] });
}
const pintar = (el: React.ReactNode) => act(() => raiz.render(el));
const abrir = async (nome: string, dentro?: React.ReactNode) => {
  pintar(createElement(Card, { key: nome, nome, dentro }));
  await espera();
};
const card = () => document.querySelector('.card-aberto');

beforeEach(async () => {
  celular = true;
  window.matchMedia = ((q: string) => ({ matches: celular && /max-width/.test(q), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  Element.prototype.getClientRects = () => [new DOMRect(0, 0, 10, 10)] as unknown as DOMRectList;
  history.pushState(null, '', `#/hoje-${Math.random()}`);
  history.pushState(null, '', '#/designer/producoes');
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
  trocouDeTela.mockClear();
  fechou.mockClear();
  window.addEventListener('popstate', trocouDeTela);
});
afterEach(async () => {
  pintar(null);
  await espera();
  act(() => raiz.unmount());
  window.removeEventListener('popstate', trocouDeTela);
  document.body.innerHTML = '';
  Element.prototype.getClientRects = visivel;
});

describe('o voltar no celular', () => {
  it('fecha o card e fica na tela; o seguinte sai dela', async () => {
    await abrir('um');
    await voltar();
    expect(card()).toBeNull();
    expect(fechou).toHaveBeenCalledTimes(1);
    expect(location.hash).toBe('#/designer/producoes');
    expect(trocouDeTela).not.toHaveBeenCalled();
    await voltar();
    expect(location.hash).toMatch(/^#\/hoje-/);
    expect(trocouDeTela).toHaveBeenCalledTimes(1);
  });

  it('fechado pelo ×, não sobra entrada: o voltar sai da tela', async () => {
    await abrir('um');
    act(() => document.querySelector<HTMLElement>('.card-aberto-fechar')!.click());
    await espera();
    expect(card()).toBeNull();
    await voltar();
    expect(location.hash).toMatch(/^#\/hoje-/);
  });

  it('fechado pelo Esc, também não sobra', async () => {
    await abrir('um');
    act(() => void document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
    await espera();
    await voltar();
    expect(location.hash).toMatch(/^#\/hoje-/);
  });

  it('de um card para outro, um gesto fecha só o que está aberto', async () => {
    await abrir('um');
    await abrir('dois');
    await voltar();
    expect(card()).toBeNull();
    expect(fechou.mock.calls).toEqual([['dois']]);
    await voltar();
    expect(location.hash).toMatch(/^#\/hoje-/);
  });

  it('o que está por cima fecha primeiro, um por gesto', async () => {
    const fecharOBalao = vi.fn();
    const Balao = () => createElement('div', { role: 'dialog', id: 'balao', onKeyDown: (e: React.KeyboardEvent) => e.key === 'Escape' && (e.preventDefault(), e.stopPropagation(), fecharOBalao(), document.getElementById('balao')!.classList.add('fora'), abrir('um')) });
    await abrir('um', createElement(Balao, { key: 'b' }));
    await voltar();
    await espera();
    expect(fecharOBalao).toHaveBeenCalledTimes(1);
    expect(card()).not.toBeNull();
    await voltar();
    expect(card()).toBeNull();
  });

  it('o balão que não responde não prende a pessoa: o segundo gesto fecha o card', async () => {
    await abrir('um', createElement('div', { key: 'b', role: 'dialog', onKeyDown: (e: React.KeyboardEvent) => e.preventDefault() }));
    await voltar();
    expect(card()).not.toBeNull();
    await voltar();
    expect(card()).toBeNull();
  });

  it('o que se fechou com o gesto e a pessoa reabriu fecha de novo com o gesto, e o card fica', async () => {
    const Linha = () => createElement('div', { role: 'dialog', id: 'linha', onKeyDown: (e: React.KeyboardEvent) => e.key === 'Escape' && (e.stopPropagation(), document.getElementById('linha')!.setAttribute('role', 'none')) });
    await abrir('um', createElement(Linha, { key: 'l' }));
    const linha = document.getElementById('linha')!;
    for (let vez = 0; vez < 3; vez++) {
      act(() => linha.click());
      linha.setAttribute('role', 'dialog');
      await voltar();
      expect(linha.getAttribute('role')).toBe('none');
      expect(card()).not.toBeNull();
    }
    await voltar();
    expect(card()).toBeNull();
  });

  it('a marca nasce dentro do toque que abriu o card', () => {
    Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { isActive: true } });
    try {
      pintar(createElement(Card, { nome: 'um' }));
      expect(marcas()).toBeGreaterThan(0);
    } finally {
      Object.defineProperty(navigator, 'userActivation', { configurable: true, value: undefined });
    }
  });

  it('o avançar depois de fechar não abre nada nem deixa sobra', async () => {
    await abrir('um');
    await voltar();
    await andar(() => history.forward()).catch(() => {});
    expect(card()).toBeNull();
    expect(location.hash).toBe('#/designer/producoes');
    await voltar();
    expect(location.hash).toMatch(/^#\/hoje-/);
  });

  it('do card para outra tela: o voltar volta à tela do card, e o seguinte sai dela', async () => {
    await abrir('um');
    act(() => history.pushState(null, '', '#/r/abc'));
    pintar(null);
    await espera();
    await voltar();
    expect(location.hash).toBe('#/designer/producoes');
    expect(trocouDeTela).toHaveBeenCalled();
    await voltar();
    expect(location.hash).toMatch(/^#\/hoje-/);
  });
});

describe('o voltar no computador', () => {
  it('segue trocando de tela, sem entradas a mais', async () => {
    celular = false;
    const antes = history.length;
    await abrir('um');
    expect(history.length).toBe(antes);
    await voltar();
    expect(location.hash).toMatch(/^#\/hoje-/);
    expect(trocouDeTela).toHaveBeenCalledTimes(1);
  });
});
