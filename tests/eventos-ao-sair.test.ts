/* O tempo real que para antes de a conexão abrir (o modo estrito do React monta, desmonta e monta de novo os efeitos):
   fechar o WebSocket que ainda está abrindo avisa no console a cada página, então ele fecha assim que abrir. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/dados/armazenamento', () => ({ armazenamento: { tipo: 'servidor' }, parametrosDoTempoReal: () => ({}) }));
vi.mock('../src/dados/demonstracao', () => ({ ehDemonstracao: () => false, rodadaDaDemo: () => null }));

class WebSocketFalso {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSED = 3;
  static criados: WebSocketFalso[] = [];
  readyState = WebSocketFalso.CONNECTING;
  fechou = false;
  onopen: (() => void) | null = null;
  onmessage: ((m: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  constructor(public url: string) {
    WebSocketFalso.criados.push(this);
  }
  send() {}
  close() {
    if (this.readyState === WebSocketFalso.CONNECTING) throw new Error('WebSocket is closed before the connection is established');
    this.fechou = true;
    this.readyState = WebSocketFalso.CLOSED;
  }
  abriu() {
    this.readyState = WebSocketFalso.OPEN;
    this.onopen?.();
  }
}

beforeEach(() => {
  vi.resetModules();
  WebSocketFalso.criados = [];
  vi.stubGlobal('WebSocket', WebSocketFalso);
});
afterEach(() => vi.unstubAllGlobals());

describe('parar o tempo real antes de a conexão abrir', () => {
  it('não fecha a conexão que está abrindo: ela fecha quando abre, sem entregar nada', async () => {
    const { ouvirEmSilencio } = await import('../src/dados/eventos');
    const chegou: unknown[] = [];
    const parar = ouvirEmSilencio((a) => chegou.push(a));
    const [ws] = WebSocketFalso.criados;
    expect(() => parar()).not.toThrow();
    expect(ws.fechou).toBe(false);
    ws.abriu();
    expect(ws.fechou).toBe(true);
    expect(chegou).toEqual([]);
  });

  it('a conexão já aberta fecha na hora', async () => {
    const { ouvirEmSilencio } = await import('../src/dados/eventos');
    const parar = ouvirEmSilencio(() => {});
    const [ws] = WebSocketFalso.criados;
    ws.abriu();
    parar();
    expect(ws.fechou).toBe(true);
  });
});
