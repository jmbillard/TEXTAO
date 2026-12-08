import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useAbaDaAgenda } from '../src/ui/useAbaDaAgenda';

/* A aba da Agenda da Fila (#510): o critério ou, para quem vê o banco de atrações, o banco, lembrada no navegador. O
   "banco" lembrado de quem não vê o banco é a exibição de verdade: as abas dele não têm o banco, e trocar de critério
   não limpa a lupa (a busca só troca de lugar entre o banco e a agenda). */

let raiz: Root;
let aba: ReturnType<typeof useAbaDaAgenda>;
const limpar = vi.fn();
function Tela({ verBanco }: { verBanco: boolean }) {
  aba = useAbaDaAgenda(verBanco, limpar);
  return null;
}
const montar = (verBanco: boolean) => act(() => raiz.render(createElement(Tela, { verBanco })));

beforeEach(() => {
  limpar.mockClear();
  localStorage.clear();
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(() => act(() => raiz.unmount()));

describe('a aba da Agenda (#510)', () => {
  it('o banco lembrado, sem a permissão, é a exibição: sem o banco nas abas, e trocar de critério não limpa a lupa', () => {
    localStorage.setItem('promeiro:criterio', 'banco');
    montar(false);
    expect(aba.atual).toBe('exibicao');
    expect(aba.opcoes).toEqual(['exibicao', 'entrada', 'entrega']);
    act(() => aba.mudar('exibicao'));
    act(() => aba.mudar('entrada'));
    expect(aba.atual).toBe('entrada');
    expect(limpar).not.toHaveBeenCalled();
  });

  it('com a permissão, o banco lembrado volta; ir e vir do banco limpa a lupa, entre critérios não', () => {
    localStorage.setItem('promeiro:criterio', 'banco');
    montar(true);
    expect(aba.atual).toBe('banco');
    expect(aba.opcoes).toEqual(['exibicao', 'entrada', 'entrega', 'banco']);
    act(() => aba.mudar('entrega'));
    expect(limpar).toHaveBeenCalledTimes(1);
    act(() => aba.mudar('entrada'));
    expect(limpar).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('promeiro:criterio')).toBe('entrada');
  });

  it('a permissão que sai com o banco aberto (o perfil trocado): a aba vale como a exibição', () => {
    montar(true);
    act(() => aba.mudar('banco'));
    montar(false);
    expect(aba.atual).toBe('exibicao');
    act(() => aba.mudar('exibicao'));
    expect(limpar).toHaveBeenCalledTimes(1);
  });
});
