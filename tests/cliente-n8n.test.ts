import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo .mjs sem tipos
import { AGENTE_DO_N8N, comAgenteDoN8n } from '../servidor/cliente-n8n.mjs';

/* O n8n com "Ignore Bots" recusa o User-Agent "node"/"undici" do fetch com 403: toda chamada do servidor ao n8n leva o do PROMeiro. */

describe('cliente do n8n', () => {
  it('o agente é "Mozilla/5.0 (compatible; PROMeiro/<versão>)", que o filtro de robôs deixa passar', () => {
    expect(AGENTE_DO_N8N).toMatch(/^Mozilla\/5\.0 \(compatible; PROMeiro\/\d+\.\d+\.\d+\)$/);
    expect(AGENTE_DO_N8N).not.toMatch(/undici|bot|curl/i);
  });
  it('a chamada sem cabeçalhos leva o User-Agent, e o resto do pedido segue igual', async () => {
    let visto: { endereco: string; init: RequestInit } | undefined;
    const buscar = async (endereco: string, init: RequestInit = {}) => {
      visto = { endereco, init };
      return new Response('ok');
    };
    const corpo = new FormData();
    await comAgenteDoN8n(buscar)('http://n8n/webhook/x', { method: 'POST', body: corpo });
    expect(new Headers(visto!.init.headers).get('user-agent')).toBe(AGENTE_DO_N8N);
    expect(visto!.init.method).toBe('POST');
    expect(visto!.init.body).toBe(corpo);
  });
  it('os outros cabeçalhos ficam, e um User-Agent já mandado não é trocado', async () => {
    const vistos: Headers[] = [];
    const buscar = async (_: string, init: RequestInit = {}) => {
      vistos.push(new Headers(init.headers));
      return new Response('ok');
    };
    const n8n = comAgenteDoN8n(buscar);
    await n8n('http://n8n/x', { headers: { authorization: 'Bearer t' } });
    await n8n('http://n8n/x', { headers: { 'user-agent': 'Outro/1' } });
    expect(vistos[0].get('authorization')).toBe('Bearer t');
    expect(vistos[0].get('user-agent')).toBe(AGENTE_DO_N8N);
    expect(vistos[1].get('user-agent')).toBe('Outro/1');
  });
});
