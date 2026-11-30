// @vitest-environment node
/* Os temas visuais (#265): Clássico, Gradientes, Careta, Retrô 8-bit e Cyberpunk, escolhidos no perfil, ao lado do
   claro/escuro e da textura do papel. A escolha é da pessoa, guardada nas preferências (/api/eu/preferencias), em
   qualquer aparelho; o servidor confere o valor; sem escolha, o Clássico. E-mails inventados. */
import { describe, expect, it } from 'vitest';
import { createServer } from 'node:http';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { CHAVE_DO_ESTILO, ESTILOS_VISUAIS, estiloDe, recusaDoEstilo } from '../src/modelo/estiloVisual';

describe('a regra do tema visual', () => {
  it('são cinco, e o Clássico é o primeiro', () => {
    expect(ESTILOS_VISUAIS.map((e) => e.id)).toEqual(['classico', 'gradientes', 'careta', 'retro', 'cyber']);
    expect(ESTILOS_VISUAIS.map((e) => e.nome)).toEqual(['Clássico', 'Gradientes', 'Careta', 'Retrô 8-bit', 'Cyberpunk']);
  });
  it('sem escolha, o Clássico; a escolha que não vale conta como nenhuma', () => {
    expect(estiloDe({})).toBe('classico');
    expect(estiloDe(undefined)).toBe('classico');
    expect(estiloDe({ [CHAVE_DO_ESTILO]: 'retro' })).toBe('retro');
    expect(estiloDe({ [CHAVE_DO_ESTILO]: 'neon' })).toBe('classico');
  });
  it('só aceita os cinco', () => {
    for (const e of ESTILOS_VISUAIS) expect(recusaDoEstilo(e.id)).toBe('');
    expect(recusaDoEstilo('neon')).toMatch(/Tema/);
    expect(recusaDoEstilo(null)).toMatch(/Tema/);
    expect(recusaDoEstilo(1)).toMatch(/Tema/);
  });
});

describe('o tema visual nas preferências da pessoa', () => {
  it('cada pessoa escolhe o dela, e o valor que não vale é recusado sem mudar nada', async () => {
    const app = criarApp({ db: abrirBanco(':memory:'), env: {} });
    const servidor = createServer(app);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' } });
    try {
      const ana = como('ana.lima@empresa.com');
      const beto = como('beto.reis@empresa.com');
      const lembrar = (valor: unknown) => ana('/api/eu/preferencias', { method: 'PUT', body: JSON.stringify({ [CHAVE_DO_ESTILO]: valor }) });
      const prefs = async (quem: typeof ana) => ((await (await quem('/api/eu')).json()) as { preferencias?: Record<string, unknown> }).preferencias ?? {};
      expect((await lembrar('cyber')).status).toBe(200);
      expect(estiloDe(await prefs(ana))).toBe('cyber');
      expect(estiloDe(await prefs(beto))).toBe('classico');
      const ruim = await lembrar('neon');
      expect(ruim.status).toBe(400);
      expect(((await ruim.json()) as { erro: string }).erro).toMatch(/Tema/);
      expect(estiloDe(await prefs(ana))).toBe('cyber');
      expect((await lembrar('classico')).status).toBe(200);
      expect(estiloDe(await prefs(ana))).toBe('classico');
    } finally {
      await app.fechar?.();
      await new Promise<void>((ok) => servidor.close(() => ok()));
    }
  });
});
