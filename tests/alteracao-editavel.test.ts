/* A alteração se edita no próprio item, como o nome da arte (#605): o clique no texto abre o campo com o texto sem o
   prefixo, na caixa em que foi escrito; o Enter guarda o texto novo com o prefixo de volta, sem virar maiúsculas; quem
   não muda vê o texto parado. Nomes inventados. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArteDoCard } from '../src/dados/armazenamento';
import { ListaDeAlteracoes } from '../src/ui/pecasDoCard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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
});

const alteracao = (nome: string, feita = false): ArteDoCard => ({ nome, itens: [nome], feita, fogo: 2, ia: 1 });
const mostrar = (alteracoes: ArteDoCard[], renomear?: (a: ArteDoCard, nome: string) => void) =>
  act(() => raiz.render(createElement(ListaDeAlteracoes, { alteracoes, antes: 2, desde: new Map(), fogo: true, notas: {}, renomear, avisar: () => undefined })));
const campo = () => caixa.querySelector<HTMLInputElement>('input.pa-arte-campo');
const textoDoItem = (n: number) => caixa.querySelector<HTMLButtonElement>(`button.txt[aria-label^="Mudar o texto da alteração ${n}"]`);
function escrever(texto: string) {
  const c = campo()!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(c, texto);
    c.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const enter = () => act(() => void campo()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })));

describe('a alteração se edita no item, como a arte (#605)', () => {
  it('o texto aparece como foi escrito, e o clique abre o campo com ele, sem o prefixo', () => {
    mostrar([alteracao('ALTERAÇÃO: trocar o selo da Globo')], vi.fn());
    expect(caixa.querySelector('li.alteracao .txt b')!.textContent).toBe('trocar o selo da Globo');
    act(() => textoDoItem(3)!.click());
    expect(campo()!.value).toBe('trocar o selo da Globo');
    expect(campo()!.getAttribute('aria-label')).toBe('Texto da alteração 3');
    expect(campo()!.maxLength).toBe(100);
  });

  it('o Enter guarda o texto novo com o prefixo, na caixa em que foi escrito; a feita também se edita', () => {
    const renomear = vi.fn();
    const feita = alteracao('ALTERAÇÃO: sorteio dia 13', true);
    mostrar([feita], renomear);
    act(() => textoDoItem(3)!.click());
    escrever('  sorteio   dia 12 de Dezembro ');
    expect(campo()!.value).toBe('  sorteio   dia 12 de Dezembro ');
    enter();
    expect(renomear.mock.calls).toEqual([[feita, 'ALTERAÇÃO: sorteio dia 12 de Dezembro']]);
    expect(campo()).toBeNull();
  });

  it('o mesmo texto (ou vazio) não guarda nada', () => {
    const renomear = vi.fn();
    mostrar([alteracao('ALTERAÇÃO: selo')], renomear);
    act(() => textoDoItem(3)!.click());
    enter();
    act(() => textoDoItem(3)!.click());
    escrever('   ');
    enter();
    expect(renomear).not.toHaveBeenCalled();
  });

  it('quem não muda vê o texto parado, sem o campo', () => {
    mostrar([alteracao('ALTERAÇÃO: selo')]);
    expect(caixa.querySelector('li.alteracao button.txt')).toBeNull();
    expect(caixa.querySelector('li.alteracao span.txt b')!.textContent).toBe('selo');
  });
});
