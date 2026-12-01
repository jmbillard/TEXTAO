// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { posicaoEmSegundo } from '../servidor/trello.mjs';

/* #348: o Entregar põe o card em 2º na lista de destino, como a equipe faz à mão: a pos fica entre a do 1º e a do 2º
   card da lista. Lista vazia ou com um card só: o fim. */
describe('posicaoEmSegundo', () => {
  it('a lista vazia (ou a resposta que não é lista): o fim', () => {
    expect(posicaoEmSegundo([], 'meu')).toBe('bottom');
    expect(posicaoEmSegundo({}, 'meu')).toBe('bottom');
    expect(posicaoEmSegundo(null, 'meu')).toBe('bottom');
  });

  it('a lista com um card só: o fim', () => {
    expect(posicaoEmSegundo([{ id: 'a', pos: 65535 }], 'meu')).toBe('bottom');
  });

  it('a lista com vários: entre o 1º e o 2º, na ordem das pos (a resposta pode vir fora de ordem)', () => {
    expect(posicaoEmSegundo([{ id: 'c', pos: 300 }, { id: 'a', pos: 100 }, { id: 'b', pos: 200 }], 'meu')).toBe(150);
    expect(posicaoEmSegundo([{ id: 'a', pos: 16384 }, { id: 'b', pos: 16385 }], 'meu')).toBe(16384.5);
  });

  it('o próprio card, se já está na lista, não conta', () => {
    expect(posicaoEmSegundo([{ id: 'meu', pos: 50 }, { id: 'a', pos: 100 }], 'meu')).toBe('bottom');
    expect(posicaoEmSegundo([{ id: 'meu', pos: 50 }, { id: 'a', pos: 100 }, { id: 'b', pos: 300 }], 'meu')).toBe(200);
  });

  it('pos que não é número fica de fora', () => {
    expect(posicaoEmSegundo([{ id: 'a', pos: 'x' }, { id: 'b', pos: 100 }], 'meu')).toBe('bottom');
  });
});
