// @vitest-environment jsdom
/* A armadilha do Tab (#640), uma só para a janela de diálogo, o card aberto, a imagem em tela cheia, o balão e os
   atalhos: do último volta ao primeiro, do primeiro (ou do começo) vai ao último; no meio, o navegador anda. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prenderOTab } from '../src/ui/prenderOTab';

const el = (id: string) => document.getElementById(id)!;
const tab = (caixa: string, opcoes?: Parameters<typeof prenderOTab>[2], shiftKey = false) => {
  const preventDefault = vi.fn();
  const levou = prenderOTab({ shiftKey, preventDefault }, el(caixa), opcoes);
  expect(preventDefault).toHaveBeenCalledTimes(levou ? 1 : 0);
  return levou ? document.activeElement!.id : null;
};

beforeEach(() => {
  document.body.innerHTML = `
    <button id="fora"></button>
    <div id="caixa" tabindex="-1"><button disabled></button><button id="a"></button><input id="b"><button tabindex="-1"></button><div aria-hidden="true"><button></button></div><a id="c" href="#x"></a></div>
    <div id="vazia" tabindex="-1"></div>`;
});

describe('o Tab preso na caixa', () => {
  it('dá a volta nas pontas, sem contar o desligado, o fora do Tab e o escondido', () => {
    el('c').focus();
    expect(tab('caixa')).toBe('a');
    expect(tab('caixa', undefined, true)).toBe('c');
  });
  it('o aria-hidden e o tabIndex negativo numa ponta não contam como a ponta', () => {
    document.body.innerHTML = `<div id="caixa" tabindex="-1"><button id="fora-do-tab" tabindex="-1"></button><button id="a"></button><button id="b"></button><div aria-hidden="true"><button id="escondido"></button></div></div>`;
    el('b').focus();
    expect(tab('caixa')).toBe('a');
    expect(tab('caixa', undefined, true)).toBe('b');
    document.body.innerHTML = `<div id="caixa" tabindex="-1"><div aria-hidden="true"><button id="escondido"></button></div><button id="a"></button><button id="b"></button><button id="fora-do-tab" tabindex="-1"></button></div>`;
    el('b').focus();
    expect(tab('caixa')).toBe('a');
    expect(tab('caixa', undefined, true)).toBe('b');
  });
  it('no meio, o navegador anda sozinho', () => {
    el('b').focus();
    expect(tab('caixa')).toBeNull();
    expect(tab('caixa', undefined, true)).toBeNull();
  });
  it('da própria caixa (ou do começo), o Shift+Tab vai ao último e o Tab segue com o navegador', () => {
    el('caixa').focus();
    expect(tab('caixa')).toBeNull();
    expect(tab('caixa', undefined, true)).toBe('c');
    el('a').focus();
    expect(tab('caixa', { comeco: el('a') }, true)).toBe('c');
  });
  it('de fora, só traz o foco quando pedido', () => {
    el('fora').focus();
    expect(tab('caixa')).toBeNull();
    expect(tab('caixa', { trazer: true })).toBe('a');
    el('fora').focus();
    expect(tab('caixa', { trazer: true }, true)).toBe('c');
  });
  it('sem nada que receba o foco, ele fica no começo', () => {
    el('vazia').focus();
    expect(tab('vazia')).toBe('vazia');
  });
});
