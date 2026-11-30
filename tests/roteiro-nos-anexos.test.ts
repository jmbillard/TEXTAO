/* O roteiro como o primeiro dos Anexos do card (#252): a mesma miniatura dos documentos, com o nome do roteiro, a data
   e o redator; o clique leva à tela do roteiro (o link, não um arquivo); sem o ×, mesmo para quem tira anexos. Sem o
   roteiro ligado, nada. Nomes e datas inventados. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnexosDoCard } from '../src/ui/AnexosDoCard';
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
const ROTEIRO = { nome: 'Roteiro · Festa na Praça 28/11 SP · V2', quem: 'Rui Prado', em: '2026-11-27T13:00:00.000Z', href: '#/editor/r/rot-1' };
const nada = () => {};

describe('o roteiro nos Anexos do card (#252)', () => {
  it('vem antes dos outros, com o nome, a data e o redator, e abre a tela do roteiro, sem o ×', () => {
    act(() => raiz.render(createElement(AnexosDoCard, { anexos: [PDF], subindo: [], roteiro: ROTEIRO, anexar: nada, tirar: nada })));
    const anexos = [...caixa.querySelectorAll<HTMLElement>('.cu-anexo')];
    expect(anexos.map((a) => a.dataset.anexo)).toEqual([ROTEIRO.nome, 'regulamento.pdf']);
    const rot = anexos[0];
    expect(rot.classList.contains('roteiro')).toBe(true);
    const link = rot.querySelector('a')!;
    expect(link.getAttribute('href')).toBe('#/editor/r/rot-1');
    expect(link.hasAttribute('target')).toBe(false);
    expect(link.hasAttribute('download')).toBe(false);
    expect(rot.querySelector('.cu-anexo-miniatura.roteiro')).not.toBeNull();
    expect(rot.querySelector('.cu-anexo-legenda')!.textContent).toBe(`${ROTEIRO.nome}Rui Prado · 27/11 10:00`);
    expect(rot.querySelector('.cu-anexo-tirar')).toBeNull();
    // o PDF continua com o ×
    expect(anexos[1].querySelector('.cu-anexo-tirar')).not.toBeNull();
  });

  it('só o roteiro, sem anexos: aparece (no lugar do "nenhum anexo")', () => {
    act(() => raiz.render(createElement(AnexosDoCard, { anexos: [], subindo: [], roteiro: ROTEIRO })));
    expect(caixa.querySelectorAll('.cu-anexo.roteiro')).toHaveLength(1);
    expect(caixa.textContent).not.toContain('nenhum anexo');
  });

  it('sem o roteiro ligado, nada dele', () => {
    act(() => raiz.render(createElement(AnexosDoCard, { anexos: [PDF], subindo: [], roteiro: null })));
    expect(caixa.querySelectorAll('.cu-anexo.roteiro')).toHaveLength(0);
    expect(caixa.querySelectorAll('.cu-anexo')).toHaveLength(1);
  });

  it('#260: a zona de soltar é só o ícone de mais, com o convite no aria-label e só o nome da ação no title (#290; nenhum texto à vista)', () => {
    act(() => raiz.render(createElement(AnexosDoCard, { anexos: [PDF], subindo: [], roteiro: ROTEIRO, anexar: nada })));
    const soltar = caixa.querySelector<HTMLButtonElement>('.cu-soltar')!;
    expect(soltar.textContent).toBe('');
    expect(soltar.querySelector('svg')).not.toBeNull();
    expect(soltar.getAttribute('aria-label')).toMatch(/Cole uma imagem|Escolher um arquivo/);
    expect(soltar.title).toBe('Anexar');
  });

  it('#260: em lista (a coluna estreita), uma linha por anexo, o roteiro primeiro e a zona de soltar no fim', () => {
    act(() => raiz.render(createElement(AnexosDoCard, { anexos: [PDF], subindo: [], roteiro: ROTEIRO, anexar: nada, tirar: nada, lista: true })));
    const lista = caixa.querySelector('.cu-anexos')!;
    expect(lista.classList.contains('lista')).toBe(true);
    expect([...lista.children].map((e) => (e.classList.contains('cu-soltar') ? 'soltar' : (e as HTMLElement).dataset.anexo ?? e.querySelector<HTMLElement>('[data-anexo]')?.dataset.anexo))).toEqual([ROTEIRO.nome, 'regulamento.pdf', 'soltar']);
  });
});
