/* #586: quem está dentro da demonstração em outra janela lê o aviso de que ela recomeçou antes de a tela mudar. O
   servidor avisa antes de derrubar as conexões ({ tipo: 'demo-recomecou' }) e manda a rodada a cada conexão nova
   ({ tipo: 'demo-rodada' }). Depois do aviso, nada mais chega às telas (nem o "mudou", nem a volta da conexão), e a
   página que reconecta só relê depois de saber que a rodada é a mesma. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/dados/armazenamento', () => ({ armazenamento: { tipo: 'servidor' }, parametrosDoTempoReal: () => ({}) }));
const demo = { ligada: true, rodada: 'r1' };
vi.mock('../src/dados/demonstracao', () => ({ ehDemonstracao: () => demo.ligada, rodadaDaDemo: () => (demo.ligada ? demo.rodada : null) }));

class WebSocketFalso {
  static OPEN = 1;
  static CLOSED = 3;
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
  /** O servidor derrubou: a página tenta de novo depois da espera. */
  caiu() {
    this.readyState = 3;
    this.close();
    this.onclose?.();
  }
}

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  WebSocketFalso.abertos = [];
  vi.stubGlobal('WebSocket', WebSocketFalso);
  demo.ligada = true;
  demo.rodada = 'r1';
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Escuta em silêncio, como as telas e o aviso da demonstração; devolve o que chegou e a conexão. */
async function escutar() {
  const { ouvirEmSilencio } = await import('../src/dados/eventos');
  const chegou: { tipo: string }[] = [];
  const parar = ouvirEmSilencio((a) => chegou.push(a));
  const ws = WebSocketFalso.abertos[0];
  ws.onopen?.();
  return { chegou, parar, ws };
}
/** A conexão cai e volta (a espera de 1 s). */
function reconectar(ws: WebSocketFalso) {
  ws.caiu();
  vi.advanceTimersByTime(1000);
  const nova = WebSocketFalso.abertos.at(-1)!;
  nova.onopen?.();
  return nova;
}

describe('o aviso de que a demonstração recomeçou (#586)', () => {
  it('chega a quem escuta, e depois dele nada mais muda a tela', async () => {
    const { chegou, ws, parar } = await escutar();
    ws.chegou({ tipo: 'demo-rodada', rodada: 'r1' });
    ws.chegou({ tipo: 'mudou', versao: 1, producoes: ['p1'] });
    expect(chegou.map((a) => a.tipo)).toEqual(['mudou']);
    ws.chegou({ tipo: 'demo-recomecou', por: 'Bento Aguiar' });
    expect(chegou.at(-1)).toEqual({ tipo: 'demo-recomecou', por: 'Bento Aguiar' });
    ws.chegou({ tipo: 'mudou', versao: 2, producoes: ['p1'] });
    reconectar(ws).chegou({ tipo: 'demo-rodada', rodada: 'r2' });
    expect(chegou.map((a) => a.tipo)).toEqual(['mudou', 'demo-recomecou']);
    parar();
  });

  it('a página que reconecta relê só depois de saber a rodada: a mesma relê; outra é o aviso, sem reler', async () => {
    const { chegou, ws, parar } = await escutar();
    const nova = reconectar(ws);
    expect(chegou).toEqual([]);
    nova.chegou({ tipo: 'demo-rodada', rodada: 'r1' });
    expect(chegou).toEqual([{ tipo: 'reconectou' }]);
    // o celular dormiu durante o recomeço e perdeu o aviso: a rodada nova diz
    reconectar(nova).chegou({ tipo: 'demo-rodada', rodada: 'r2' });
    expect(chegou).toEqual([{ tipo: 'reconectou' }, { tipo: 'demo-recomecou' }]);
    parar();
  });

  it('fora da demonstração, a volta da conexão relê na hora, como sempre', async () => {
    demo.ligada = false;
    const { chegou, ws, parar } = await escutar();
    reconectar(ws);
    expect(chegou).toEqual([{ tipo: 'reconectou' }]);
    parar();
  });
});
