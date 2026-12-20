import { afterEach, describe, expect, it, vi } from 'vitest';
import { guardarFavoritos } from '../src/ui/folha/BarraDaSelecao';

/* As favoritas da barra da seleção (#610, item 18): o navegador que não guarda (a janela anônima cheia, o armazenamento
   bloqueado) não quebra a troca; a escolha vale até recarregar. */

afterEach(() => vi.restoreAllMocks());

describe('guardar as favoritas da barra', () => {
  it('sem armazenamento, não quebra', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('cheio', 'QuotaExceededError');
    });
    expect(() => guardarFavoritos(['timecode'])).not.toThrow();
  });
});
