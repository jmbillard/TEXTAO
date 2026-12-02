// @vitest-environment node
/* A linha do tempo da revisão que recolhe (#414): começa recolhida, e a escolha de abrir ou fechar é da pessoa, guardada
   nas preferências (/api/eu/preferencias), em qualquer aparelho; o servidor confere a chave. E-mails inventados. */
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { CHAVE_DO_TEMPO_DA_REVISAO, recusaDoTempoDaRevisao, tempoDaRevisaoAbertoDe } from '../src/modelo/tempoDaRevisao';
import { createServer } from 'node:http';

describe('a regra da linha do tempo da revisão aberta', () => {
  it('sem escolha, recolhida; só true abre', () => {
    expect(tempoDaRevisaoAbertoDe({})).toBe(false);
    expect(tempoDaRevisaoAbertoDe(undefined)).toBe(false);
    expect(tempoDaRevisaoAbertoDe({ [CHAVE_DO_TEMPO_DA_REVISAO]: true })).toBe(true);
    expect(tempoDaRevisaoAbertoDe({ [CHAVE_DO_TEMPO_DA_REVISAO]: 'sim' })).toBe(false);
  });
  it('só aceita true ou false', () => {
    expect(recusaDoTempoDaRevisao(true)).toBeNull();
    expect(recusaDoTempoDaRevisao(false)).toBeNull();
    expect(recusaDoTempoDaRevisao('true')).toMatch(/linha do tempo/);
    expect(recusaDoTempoDaRevisao(null)).toMatch(/linha do tempo/);
  });
});

describe('a linha do tempo da revisão nas preferências da pessoa', () => {
  async function subir() {
    const app = criarApp({ db: abrirBanco(':memory:'), env: {} });
    const servidor = createServer(app);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
      fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' } });
    const parar = async () => {
      await app.fechar?.();
      await new Promise<void>((ok) => servidor.close(() => ok()));
    };
    return { como, parar };
  }

  it('cada pessoa abre a dela, e um valor que não é true nem false é recusado sem mudar nada', async () => {
    const { como, parar } = await subir();
    try {
      const ana = como('ana.lima@empresa.com');
      const beto = como('beto.reis@empresa.com');
      const lembrar = (valor: unknown) => ana('/api/eu/preferencias', { method: 'PUT', body: JSON.stringify({ [CHAVE_DO_TEMPO_DA_REVISAO]: valor }) });
      const prefs = async (quem: typeof ana) => ((await (await quem('/api/eu')).json()) as { preferencias?: Record<string, unknown> }).preferencias ?? {};

      expect((await lembrar(true)).status).toBe(200);
      expect(tempoDaRevisaoAbertoDe(await prefs(ana))).toBe(true);
      // a do Beto continua sem escolha (recolhida)
      expect(tempoDaRevisaoAbertoDe(await prefs(beto))).toBe(false);

      const ruim = await lembrar('aberta');
      expect(ruim.status).toBe(400);
      expect(((await ruim.json()) as { erro: string }).erro).toMatch(/linha do tempo/);
      expect(tempoDaRevisaoAbertoDe(await prefs(ana))).toBe(true);

      expect((await lembrar(false)).status).toBe(200);
      expect(tempoDaRevisaoAbertoDe(await prefs(ana))).toBe(false);
    } finally {
      await parar();
    }
  });
});
