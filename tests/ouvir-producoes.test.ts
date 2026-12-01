/* #322: as telas abertas ouvem o aviso do Trello. O servidor manda { tipo: 'producoes' } a quem escuta em silêncio (a
   mesma conexão dos avisos dos comentários, uma por página), e as telas que releem quando as Produções mudam (as
   Produções, o Hoje, a Pauta: useRelerQuandoMudar) releem sozinhas, sem recarregar. */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/dados/armazenamento', () => ({ armazenamento: { tipo: 'servidor' }, parametrosDoPerfil: () => ({}), apagarProducao: vi.fn(), devolverProducao: vi.fn() }));

class WebSocketFalso {
  static OPEN = 1;
  static abertos: WebSocketFalso[] = [];
  readyState = 1;
  onopen: (() => void) | null = null;
  onmessage: ((m: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  constructor(public url: string) {
    WebSocketFalso.abertos.push(this);
  }
  send() {}
  close() {
    WebSocketFalso.abertos = WebSocketFalso.abertos.filter((w) => w !== this);
  }
  chegou(dado: object) {
    this.onmessage?.({ data: JSON.stringify(dado) });
  }
}

beforeEach(() => {
  WebSocketFalso.abertos = [];
  vi.stubGlobal('WebSocket', WebSocketFalso);
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(() => vi.unstubAllGlobals());

describe('ouvir as Produções (#322)', () => {
  it('uma conexão em silêncio só, dividida com os comentários; o aviso das Produções não chega a quem ouve os comentários', async () => {
    const { ouvirProducoes } = await import('../src/dados/eventos');
    const { ouvirComentarios } = await import('../src/dados/comentarios');
    const releu = vi.fn();
    const comentou = vi.fn();
    const pararP = ouvirProducoes(releu);
    const pararC = ouvirComentarios(comentou);
    expect(WebSocketFalso.abertos).toHaveLength(1);
    expect(WebSocketFalso.abertos[0].url).toContain('so=comentarios');
    WebSocketFalso.abertos[0].chegou({ tipo: 'producoes' });
    expect(releu).toHaveBeenCalledTimes(1);
    expect(comentou).not.toHaveBeenCalled();
    WebSocketFalso.abertos[0].chegou({ tipo: 'comentarios', id: 'r1', por: 'a@b.c' });
    expect(comentou).toHaveBeenCalledTimes(1);
    expect(releu).toHaveBeenCalledTimes(1);
    pararP();
    expect(WebSocketFalso.abertos).toHaveLength(1);
    pararC();
    expect(WebSocketFalso.abertos).toHaveLength(0);
  });

  it('a tela com useRelerQuandoMudar relê quando o aviso chega, e para de ouvir ao sair', async () => {
    const { useRelerQuandoMudar } = await import('../src/ui/apagarDoCard');
    const reler = vi.fn();
    const Tela = () => {
      useRelerQuandoMudar(reler);
      return null;
    };
    const el = document.createElement('div');
    let raiz: Root;
    await act(async () => {
      raiz = createRoot(el);
      raiz.render(createElement(Tela));
    });
    expect(WebSocketFalso.abertos).toHaveLength(1);
    WebSocketFalso.abertos[0].chegou({ tipo: 'producoes' });
    expect(reler).toHaveBeenCalledTimes(1);
    await act(async () => raiz.unmount());
    expect(WebSocketFalso.abertos).toHaveLength(0);
  });
});
