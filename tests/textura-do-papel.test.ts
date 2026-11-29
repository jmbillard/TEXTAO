// @vitest-environment node
/* A textura do papel (#262): "Textura do papel: com / sem", no perfil, junto do tema. A escolha é da pessoa, guardada
   nas preferências (/api/eu/preferencias), em qualquer aparelho; o servidor confere o valor; sem escolha, com a textura.
   E-mails inventados. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { CHAVE_DA_TEXTURA, recusaDaTextura, texturaDe } from '../src/modelo/texturaDoPapel';
import { createServer } from 'node:http';

describe('a regra da textura do papel', () => {
  it('sem escolha, com a textura; só "sem" tira', () => {
    expect(texturaDe({})).toBe('com');
    expect(texturaDe(undefined)).toBe('com');
    expect(texturaDe({ [CHAVE_DA_TEXTURA]: 'sem' })).toBe('sem');
    expect(texturaDe({ [CHAVE_DA_TEXTURA]: 'com' })).toBe('com');
    expect(texturaDe({ [CHAVE_DA_TEXTURA]: false })).toBe('com');
  });
  it('só aceita com ou sem', () => {
    expect(recusaDaTextura('com')).toBe('');
    expect(recusaDaTextura('sem')).toBe('');
    expect(recusaDaTextura('lisa')).toMatch(/Textura do papel/);
    expect(recusaDaTextura(true)).toMatch(/Textura do papel/);
    expect(recusaDaTextura(null)).toMatch(/Textura do papel/);
  });
  it('toda folha com textura usa os dois tokens, que a escolha "sem" apaga', () => {
    // a textura é o par --folha-fibras e --folha-grao: nenhuma folha aponta direto para o arquivo do grão
    const raiz = join(__dirname, '..', 'src');
    const css = ['estilos.css', 'ui/escrita.css', 'ui/folhasA4.css'].map((f) => readFileSync(join(raiz, f), 'utf8')).join('\n');
    expect(css.match(/background:[^;]*url\('\/papel-grao\.svg'\)/g) ?? []).toEqual([]);
    expect(css).toMatch(/:root\[data-textura='sem'\]\s*\{[^}]*--folha-fibras:\s*none;[^}]*--folha-grao:\s*none;/);
  });
});

describe('a textura do papel nas preferências da pessoa', () => {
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

  it('cada pessoa escolhe a dela, e um valor que não é com nem sem é recusado sem mudar nada', async () => {
    const { como, parar } = await subir();
    try {
      const ana = como('ana.lima@empresa.com');
      const beto = como('beto.reis@empresa.com');
      const lembrar = (valor: unknown) => ana('/api/eu/preferencias', { method: 'PUT', body: JSON.stringify({ [CHAVE_DA_TEXTURA]: valor }) });
      const prefs = async (quem: typeof ana) => ((await (await quem('/api/eu')).json()) as { preferencias?: Record<string, unknown> }).preferencias ?? {};

      expect((await lembrar('sem')).status).toBe(200);
      expect(texturaDe(await prefs(ana))).toBe('sem');
      // a do Beto continua sem escolha (com a textura)
      expect(texturaDe(await prefs(beto))).toBe('com');

      const ruim = await lembrar('lisa');
      expect(ruim.status).toBe(400);
      expect(((await ruim.json()) as { erro: string }).erro).toMatch(/Textura do papel/);
      expect(texturaDe(await prefs(ana))).toBe('sem');

      expect((await lembrar('com')).status).toBe(200);
      expect(texturaDe(await prefs(ana))).toBe('com');
    } finally {
      await parar();
    }
  });
});
