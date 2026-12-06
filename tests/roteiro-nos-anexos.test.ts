/* Os Anexos do card (#252, #260): desde o #349 o roteiro ligado não entra nos anexos (ele abre pelo "Ver" da seção
   Roteiro, uma vez só no card); os anexos são só os arquivos. Nomes e datas inventados. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnexosDoCard } from '../src/ui/AnexosDoCard';
import { dicaDe } from '../src/ui/Dica';
import type { AnexoDoCard } from '../src/dados/armazenamento';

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

const PDF = { id: 'a1', nome: 'regulamento.pdf', caminho: '/api/anexos/a1', quem: 'Lia Moraes', em: '2026-11-28T14:05:00.000Z' } as AnexoDoCard;
const nada = () => {};

describe('os Anexos do card', () => {
  it('#349: só os arquivos, sem o roteiro (nenhuma linha "roteiro" nos anexos)', () => {
    act(() => raiz.render(createElement(AnexosDoCard, { anexos: [PDF], subindo: [], anexar: nada, tirar: nada })));
    const anexos = [...caixa.querySelectorAll<HTMLElement>('.cu-anexo')];
    expect(anexos.map((a) => a.dataset.anexo)).toEqual(['regulamento.pdf']);
    expect(caixa.querySelector('.cu-anexo.roteiro, .cu-anexo-miniatura.roteiro')).toBeNull();
    expect(anexos[0].querySelector('.cu-anexo-tirar')).not.toBeNull();
  });

  it('#260: a zona de soltar é só o ícone de mais, com o convite no aria-label e só o nome da ação no title (#290; nenhum texto à vista)', () => {
    act(() => raiz.render(createElement(AnexosDoCard, { anexos: [PDF], subindo: [], anexar: nada })));
    const soltar = caixa.querySelector<HTMLButtonElement>('.cu-soltar')!;
    expect(soltar.textContent).toBe('');
    expect(soltar.querySelector('svg')).not.toBeNull();
    expect(soltar.getAttribute('aria-label')).toMatch(/Cole uma imagem|Escolher um arquivo/);
    expect(dicaDe(soltar)).toBe('Anexar');
  });

  it('#260: em lista (a coluna estreita), uma linha por anexo e a zona de soltar no fim', () => {
    act(() => raiz.render(createElement(AnexosDoCard, { anexos: [PDF], subindo: [], anexar: nada, tirar: nada, lista: true })));
    const lista = caixa.querySelector('.cu-anexos')!;
    expect(lista.classList.contains('lista')).toBe(true);
    expect([...lista.children].map((e) => (e.classList.contains('cu-soltar') ? 'soltar' : (e as HTMLElement).dataset.anexo ?? e.querySelector<HTMLElement>('[data-anexo]')?.dataset.anexo))).toEqual(['regulamento.pdf', 'soltar']);
  });
});
