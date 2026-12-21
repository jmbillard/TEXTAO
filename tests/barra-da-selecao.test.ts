import { afterEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { BarraDaSelecao, ondeFicaABarra } from '../src/ui/folha/BarraDaSelecao';
import type { FolhaAberta } from '../src/ui/folha/folhaAberta';
import { editorDeMentira, naFolha } from './folhaDeTeste';

/* A barra da seleção (#612): aparece com um trecho selecionado no texto que se escreve; sai quando a barra do polegar
   está montada (o celular) ou com o menu da folha aberto, e só nesses casos (um diálogo de outra parte da tela não a
   esconde). Nomes inventados. */

const caixa = (top: number, left = 0, width = 600, height = 20) => ({ top, bottom: top + height, left, right: left + width, width, height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
Range.prototype.getBoundingClientRect = () => caixa(100, 40, 80);

let raiz: Root | null = null;
afterEach(() => {
  act(() => raiz?.unmount());
  document.body.innerHTML = '';
});

function montar(folha: Partial<FolhaAberta> = {}) {
  const artigo = document.body.appendChild(document.createElement('article'));
  artigo.innerHTML = '<div class="texto-escrita" contenteditable="true"><p>NESTE SÁBADO, A BRASA DECIDE.</p></div>';
  artigo.getBoundingClientRect = () => caixa(0, 0, 800, 700);
  const texto = artigo.querySelector<HTMLElement>('.texto-escrita')!;
  const editor = editorDeMentira(texto);
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => raiz!.render(naFolha({ editor, artigo, ...folha }, createElement(BarraDaSelecao))));
  return texto;
}

/** Seleciona o começo do texto e espera a barra medir (no quadro seguinte). */
async function selecionar(texto: HTMLElement) {
  const r = document.createRange();
  r.setStart(texto.querySelector('p')!.firstChild!, 0);
  r.setEnd(texto.querySelector('p')!.firstChild!, 11);
  getSelection()!.removeAllRanges();
  getSelection()!.addRange(r);
  await act(async () => {
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise((ok) => requestAnimationFrame(() => ok(null)));
  });
}
const barra = () => document.querySelector<HTMLElement>('[role="toolbar"][aria-label="O trecho selecionado"]')!;

describe('a barra da seleção', () => {
  it('aparece com o trecho selecionado', async () => {
    await selecionar(montar());
    expect(barra().hasAttribute('data-visivel')).toBe(true);
  });

  it('no celular sem a barra do polegar (a leitura do aprovado, o modo Folha), ela aparece', async () => {
    await selecionar(montar({ celular: true, polegar: false }));
    expect(barra().hasAttribute('data-visivel')).toBe(true);
  });

  it('com a barra do polegar montada, sai', async () => {
    await selecionar(montar({ celular: true, polegar: true }));
    expect(barra().hasAttribute('data-visivel')).toBe(false);
  });

  it('um diálogo de outra parte da tela não a esconde', async () => {
    const dialogo = document.body.appendChild(document.createElement('div'));
    dialogo.setAttribute('role', 'dialog');
    dialogo.getClientRects = () => [caixa(0)] as unknown as DOMRectList;
    await selecionar(montar());
    expect(barra().hasAttribute('data-visivel')).toBe(true);
  });

  it('com o menu da folha aberto, sai', async () => {
    await selecionar(montar({ menu: { lugar: { x: 10, y: 10, toque: false }, abrir: () => {}, fechar: () => {} } }));
    expect(barra().hasAttribute('data-visivel')).toBe(false);
  });
});

describe('onde fica a barra', () => {
  const janela = { largura: 1440, altura: 900 };
  it('presa no pé da parte visível da folha, no meio dela', () => {
    expect(ondeFicaABarra(caixa(100, 200, 800, 2000), caixa(300, 400, 80), 40, 34, janela)).toEqual({ x: 600, y: 900 - 34 - 12, embaixo: false, noPe: true });
  });
  it('com a seleção lá embaixo, sobe para o alto da parte visível', () => {
    expect(ondeFicaABarra(caixa(-500, 200, 800, 2000), caixa(840, 400, 80), 40, 34, janela)).toEqual({ x: 600, y: 12, embaixo: true });
  });
  it('não sai da janela pelos lados', () => {
    expect(ondeFicaABarra(caixa(0, 0, 200, 900), caixa(300, 10, 80), 40, 0, janela).x).toBe(180);
  });
});
