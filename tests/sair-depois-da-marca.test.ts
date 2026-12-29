/* Sair com a marca do tour a caminho: o servidor recusa o que chega depois do fim da sessão, então o Sair espera a marca
   chegar (ou falhar), sem ficar preso a um servidor que não responde. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const resposta = (corpo: unknown) => new Response(JSON.stringify(corpo), { headers: { 'content-type': 'application/json' } });
let pedidos: { caminho: string; init?: RequestInit }[] = [];
let responderAMarca: (r: Response) => void;
let falharAMarca: (e: Error) => void;

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  pedidos = [];
  vi.stubGlobal('fetch', (caminho: string, init?: RequestInit) => {
    pedidos.push({ caminho, init });
    if (caminho === '/api/eu') return Promise.resolve(resposta({ email: 'lia.moraes@exemplo.com', nome: 'Lia Moraes', origem: 'senha' }));
    if (caminho === '/api/eu/tour') return new Promise<Response>((ok, erro) => ((responderAMarca = ok), (falharAMarca = erro)));
    return Promise.resolve(resposta({ ok: true }));
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function sairComAMarcaACaminho() {
  const { conectar, marcarTourVisto } = await import('../src/dados/armazenamento');
  const { sair } = await import('../src/dados/identidade');
  await conectar(null);
  void marcarTourVisto().catch(() => {});
  void sair('senha');
  await vi.advanceTimersByTimeAsync(50);
}
const saiu = () => pedidos.some((p) => p.caminho === '/api/sair');

describe('sair com a marca do tour a caminho', () => {
  it('a marca vai com keepalive e a sessão só acaba depois que ela chega', async () => {
    await sairComAMarcaACaminho();
    expect(pedidos.find((p) => p.caminho === '/api/eu/tour')?.init?.keepalive).toBe(true);
    expect(saiu()).toBe(false);
    responderAMarca(resposta({ ok: true }));
    await vi.advanceTimersByTimeAsync(50);
    expect(saiu()).toBe(true);
  });

  it('a marca que falha não segura a saída', async () => {
    await sairComAMarcaACaminho();
    falharAMarca(new Error('sem rede'));
    await vi.advanceTimersByTimeAsync(50);
    expect(saiu()).toBe(true);
  });

  it('sem resposta do servidor, sai assim mesmo', async () => {
    await sairComAMarcaACaminho();
    expect(saiu()).toBe(false);
    await vi.advanceTimersByTimeAsync(3000);
    expect(saiu()).toBe(true);
  });
});
