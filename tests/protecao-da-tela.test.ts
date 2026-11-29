/* A proteção de erro por tela (#266): um dado inesperado (o editor que chegou como objeto, no levantamento) derruba só a
   tela em que estava, com a barra do topo e o aviso no lugar; a tela que muda (outra chave) tenta de novo. E o texto()
   que lê o nome de quem veio do Teable como texto ou como {id, title}. */
import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtecaoDaTela } from '../src/ui/ProtecaoDaTela';
import { texto } from '../src/modelo/texto';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.restoreAllMocks();
});

const Torta = ({ dado }: { dado: unknown }) => createElement('p', { className: 'tela' }, dado as string);
const montar = (chave: string, dado: unknown) =>
  act(() => raiz.render(createElement(ProtecaoDaTela, { chave, topo: createElement('header', { className: 'barra-topo' }, 'topo'), children: createElement(Torta, { dado }) })));

describe('a proteção de erro por tela (#266)', () => {
  it('o dado torto derruba só a tela: o topo fica, com o aviso e o "Tentar de novo"', () => {
    montar('fila', { id: 'rec1', title: 'Bruno' });
    expect(caixa.querySelector('.barra-topo')?.textContent).toBe('topo');
    expect(caixa.querySelector('.tela')).toBeNull();
    expect(caixa.querySelector('[role="alert"]')?.textContent).toMatch(/não abriu/);
    expect(caixa.querySelector('button')?.textContent).toBe('Tentar de novo');
  });

  it('outra tela (outra chave) tenta de novo; o "Tentar de novo" também', () => {
    montar('fila', { id: 'rec1', title: 'Bruno' });
    montar('pauta', 'tudo certo');
    expect(caixa.querySelector('.tela')?.textContent).toBe('tudo certo');
    montar('pauta', { torto: true });
    expect(caixa.querySelector('.tela')).toBeNull();
    // o dado foi consertado (a releitura): tentar de novo mostra a tela
    act(() => raiz.render(createElement(ProtecaoDaTela, { chave: 'pauta', topo: null, children: createElement(Torta, { dado: 'consertado' }) })));
    act(() => (caixa.querySelector('button') as HTMLButtonElement).click());
    expect(caixa.querySelector('.tela')?.textContent).toBe('consertado');
  });
});

describe('texto(): o nome que vem do Teable (#266)', () => {
  it('o texto fica; o {id, title} vira o title; o resto vira vazio', () => {
    expect(texto('Bruno Teixeira')).toBe('Bruno Teixeira');
    expect(texto({ id: 'recX', title: 'Bruno Teixeira' })).toBe('Bruno Teixeira');
    expect(texto([{ id: 'recX', title: 'Ana' }])).toBe('Ana');
    expect(texto(null)).toBe('');
    expect(texto(42)).toBe('42');
    expect(texto({ outra: 1 })).toBe('');
  });
});
