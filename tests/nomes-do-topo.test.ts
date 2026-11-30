/* O menu do topo (#305): todos os nomes quando cabem; só o da tela ativa quando não cabem. A decisão é pela medida real
   do espaço e tem uma margem (histerese) para não piscar perto do limite. */
import { describe, expect, it } from 'vitest';
import { MARGEM_DOS_NOMES, nomesDoTopo } from '../src/modelo/nomesDoTopo';

describe('os nomes do menu do topo', () => {
  it('com espaço para todos os nomes, mostra todos', () => {
    expect(nomesDoTopo({ disponivel: 1200, comTodos: 900, atual: 'ativo' })).toBe('todos');
    expect(nomesDoTopo({ disponivel: 1200, comTodos: 900, atual: 'todos' })).toBe('todos');
  });

  it('sem espaço para todos, só o ativo mostra o nome', () => {
    expect(nomesDoTopo({ disponivel: 700, comTodos: 900, atual: 'todos' })).toBe('ativo');
    expect(nomesDoTopo({ disponivel: 700, comTodos: 900, atual: 'ativo' })).toBe('ativo');
  });

  it('mostrando todos, fica com todos enquanto couberem, até o último pixel', () => {
    expect(nomesDoTopo({ disponivel: 900, comTodos: 900, atual: 'todos' })).toBe('todos');
    expect(nomesDoTopo({ disponivel: 899, comTodos: 900, atual: 'todos' })).toBe('ativo');
  });

  it('só com o ativo, volta a mostrar todos só depois da margem: perto do limite, não oscila', () => {
    expect(MARGEM_DOS_NOMES).toBe(24);
    expect(nomesDoTopo({ disponivel: 900, comTodos: 900, atual: 'ativo' })).toBe('ativo');
    expect(nomesDoTopo({ disponivel: 923, comTodos: 900, atual: 'ativo' })).toBe('ativo');
    expect(nomesDoTopo({ disponivel: 924, comTodos: 900, atual: 'ativo' })).toBe('todos');
  });

  it('redimensionando devagar perto do limite, troca uma vez em cada sentido', () => {
    let estado: 'todos' | 'ativo' = 'todos';
    const trocas: number[] = [];
    // estreitando de 1000 a 880 e alargando de volta, de 1 em 1 px
    const larguras = [...Array.from({ length: 121 }, (_, i) => 1000 - i), ...Array.from({ length: 121 }, (_, i) => 880 + i)];
    for (const disponivel of larguras) {
      const novo = nomesDoTopo({ disponivel, comTodos: 900, atual: estado });
      if (novo !== estado) trocas.push(disponivel);
      estado = novo;
    }
    expect(trocas).toEqual([899, 924]);
  });
});
