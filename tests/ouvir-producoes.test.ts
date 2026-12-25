/* #322 e #344: as telas abertas ouvem o que mudou no servidor. O servidor manda { tipo: 'mudou', producoes, roteiros }
   a quem escuta em silêncio (a mesma conexão dos avisos dos comentários, uma por página), e as telas que releem quando
   as Produções mudam (as Produções, o Hoje, a Pauta: useRelerQuandoMudar) releem sozinhas, sem recarregar; o card
   aberto e a revisão, só quando muda a Produção (ou o roteiro) que mostram. */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JUNTAR_MS } from '../src/ui/aoVivo';

vi.mock('../src/dados/armazenamento', () => ({ armazenamento: { tipo: 'servidor' }, parametrosDoTempoReal: () => ({}), apagarProducao: vi.fn(), devolverProducao: vi.fn() }));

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
  send(_dado?: string) {}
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
    WebSocketFalso.abertos[0].chegou({ tipo: 'mudou', versao: 1, producoes: ['p1'] });
    expect(releu).toHaveBeenCalledTimes(1);
    expect(comentou).not.toHaveBeenCalled();
    // o aviso antigo (#322, para as abas abertas antes do #344) não relê de novo: o "mudou" já leva
    WebSocketFalso.abertos[0].chegou({ tipo: 'producoes' });
    // só os Roteiros mudaram: quem ouve as Produções não relê
    WebSocketFalso.abertos[0].chegou({ tipo: 'mudou', versao: 2, roteiros: ['r1'] });
    expect(releu).toHaveBeenCalledTimes(1);
    WebSocketFalso.abertos[0].chegou({ tipo: 'comentarios', id: 'r1', por: 'a@b.c' });
    expect(comentou).toHaveBeenCalledTimes(1);
    expect(releu).toHaveBeenCalledTimes(1);
    pararP();
    expect(WebSocketFalso.abertos).toHaveLength(1);
    pararC();
    expect(WebSocketFalso.abertos).toHaveLength(0);
  });

  it('a tela com useRelerQuandoMudar relê quando o aviso chega (uma vez por rajada), e para de ouvir ao sair', async () => {
    vi.useFakeTimers();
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
    WebSocketFalso.abertos[0].chegou({ tipo: 'mudou', versao: 1, producoes: ['p1'] });
    WebSocketFalso.abertos[0].chegou({ tipo: 'mudou', versao: 2, roteiros: ['r1'] });
    vi.advanceTimersByTime(JUNTAR_MS);
    expect(reler).toHaveBeenCalledTimes(1);
    await act(async () => raiz.unmount());
    expect(WebSocketFalso.abertos).toHaveLength(0);
    vi.useRealTimers();
  });

  it('o card aberto (um id) relê só quando muda a Produção dele', async () => {
    vi.useFakeTimers();
    const { useAoMudar } = await import('../src/ui/aoVivo');
    const reler = vi.fn();
    const Card = () => {
      useAoMudar({ producoes: 'p1' }, reler);
      return null;
    };
    const el = document.createElement('div');
    let raiz: Root;
    await act(async () => {
      raiz = createRoot(el);
      raiz.render(createElement(Card));
    });
    WebSocketFalso.abertos[0].chegou({ tipo: 'mudou', versao: 1, producoes: ['p2'] });
    vi.advanceTimersByTime(JUNTAR_MS);
    expect(reler).not.toHaveBeenCalled();
    WebSocketFalso.abertos[0].chegou({ tipo: 'mudou', versao: 2, producoes: ['p1', 'p2'] });
    vi.advanceTimersByTime(JUNTAR_MS);
    expect(reler).toHaveBeenCalledTimes(1);
    // a conexão voltou: pode ter perdido avisos
    WebSocketFalso.abertos[0].onclose?.();
    vi.advanceTimersByTime(1000);
    WebSocketFalso.abertos.at(-1)!.onopen?.();
    vi.advanceTimersByTime(JUNTAR_MS);
    expect(reler).toHaveBeenCalledTimes(2);
    await act(async () => raiz.unmount());
    vi.useRealTimers();
  });

  it('com a leitura no meio, a rajada vira uma leitura só depois dela; a leitura sem resposta não segura as próximas', async () => {
    vi.useFakeTimers();
    const { useAoMudar } = await import('../src/ui/aoVivo');
    let responder = () => {};
    const reler = vi.fn(() => new Promise<void>((ok) => (responder = ok)));
    const Tela = () => {
      useAoMudar({ producoes: true }, reler);
      return null;
    };
    let raiz: Root;
    await act(async () => {
      raiz = createRoot(document.createElement('div'));
      raiz.render(createElement(Tela));
    });
    const mudou = async () => {
      WebSocketFalso.abertos[0].chegou({ tipo: 'mudou', versao: 1, producoes: ['p1'] });
      await vi.advanceTimersByTimeAsync(JUNTAR_MS);
    };
    for (let i = 0; i < 5; i++) await mudou();
    expect(reler).toHaveBeenCalledTimes(1);
    responder();
    await vi.advanceTimersByTimeAsync(0);
    expect(reler).toHaveBeenCalledTimes(2);
    // esta não responde
    await mudou();
    expect(reler).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(reler).toHaveBeenCalledTimes(3);
    await act(async () => raiz.unmount());
    vi.useRealTimers();
  });

  it('com `aoVoltar`, a volta à vista relê uma vez, com ou sem mudança no meio', async () => {
    vi.useFakeTimers();
    const { useAoMudar } = await import('../src/ui/aoVivo');
    let vista = 'visible';
    const espia = vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => vista as DocumentVisibilityState);
    const ficar = (v: string) => {
      vista = v;
      document.dispatchEvent(new Event('visibilitychange'));
    };
    const reler = vi.fn();
    const Tela = () => {
      useAoMudar({ producoes: true }, reler, { aoVoltar: true });
      return null;
    };
    let raiz: Root;
    await act(async () => {
      raiz = createRoot(document.createElement('div'));
      raiz.render(createElement(Tela));
    });
    ficar('hidden');
    ficar('visible');
    vi.advanceTimersByTime(JUNTAR_MS);
    expect(reler).toHaveBeenCalledTimes(1);
    ficar('hidden');
    WebSocketFalso.abertos[0].chegou({ tipo: 'mudou', versao: 1, producoes: ['p1'] });
    vi.advanceTimersByTime(JUNTAR_MS);
    expect(reler).toHaveBeenCalledTimes(1);
    ficar('visible');
    vi.advanceTimersByTime(JUNTAR_MS);
    expect(reler).toHaveBeenCalledTimes(2);
    await act(async () => raiz.unmount());
    espia.mockRestore();
    vi.useRealTimers();
  });

  it('a leitura presa de antes de dormir não segura a de agora: nem na volta à vista, nem quando a conexão volta', async () => {
    vi.useFakeTimers();
    const { useAoMudar } = await import('../src/ui/aoVivo');
    let vista = 'visible';
    const espia = vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => vista as DocumentVisibilityState);
    // nenhuma leitura responde
    const reler = vi.fn(() => new Promise<void>(() => {}));
    const Tela = () => {
      useAoMudar({ producoes: true }, reler, { aoVoltar: true, aoFocar: true });
      return null;
    };
    let raiz: Root;
    await act(async () => {
      raiz = createRoot(document.createElement('div'));
      raiz.render(createElement(Tela));
    });
    WebSocketFalso.abertos[0].chegou({ tipo: 'mudou', versao: 1, producoes: ['p1'] });
    await vi.advanceTimersByTimeAsync(JUNTAR_MS);
    expect(reler).toHaveBeenCalledTimes(1);
    // dormiu e voltou: a volta à vista e o foco, juntos, leem uma vez
    vista = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    vista = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(JUNTAR_MS);
    expect(reler).toHaveBeenCalledTimes(2);
    // a conexão caiu e voltou
    WebSocketFalso.abertos[0].onclose?.();
    await vi.advanceTimersByTimeAsync(1000);
    WebSocketFalso.abertos.at(-1)!.onopen?.();
    await vi.advanceTimersByTimeAsync(JUNTAR_MS);
    expect(reler).toHaveBeenCalledTimes(3);
    await act(async () => raiz.unmount());
    espia.mockRestore();
    vi.useRealTimers();
  });

  it('o que se pergunta de tempo em tempo: nada com a aba escondida, uma leitura na volta e outra quando a rede volta', async () => {
    vi.useFakeTimers();
    const { relerComAAbaAVista } = await import('../src/ui/aoVivo');
    let vista = 'visible';
    const espia = vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => vista as DocumentVisibilityState);
    const ler = vi.fn();
    const parar = relerComAAbaAVista(ler, 30_000);
    vi.advanceTimersByTime(30_000);
    expect(ler).toHaveBeenCalledTimes(1);
    vista = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(10 * 60_000);
    expect(ler).toHaveBeenCalledTimes(1);
    vista = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    expect(ler).toHaveBeenCalledTimes(2);
    window.dispatchEvent(new Event('online'));
    expect(ler).toHaveBeenCalledTimes(3);
    parar();
    vi.advanceTimersByTime(60_000);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(ler).toHaveBeenCalledTimes(3);
    espia.mockRestore();
    vi.useRealTimers();
  });

  it('a conexão muda (sem resposta ao batimento) é fechada e reaberta', async () => {
    vi.useFakeTimers();
    const { ouvirProducoes } = await import('../src/dados/eventos');
    const enviados: string[] = [];
    WebSocketFalso.prototype.send = function (d: string) {
      enviados.push(d);
    };
    const parar = ouvirProducoes(() => {});
    const primeira = WebSocketFalso.abertos[0];
    primeira.onopen?.();
    vi.advanceTimersByTime(25_000);
    expect(enviados).toContain('{"tipo":"ping"}');
    let fechou = false;
    primeira.close = () => {
      fechou = true;
      primeira.onclose?.();
    };
    vi.advanceTimersByTime(55_000);
    expect(fechou).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(WebSocketFalso.abertos.length).toBeGreaterThan(1);
    parar();
    vi.useRealTimers();
  });
});
