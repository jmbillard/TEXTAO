// @vitest-environment node
/* As miniaturas dos Arquivos da escrita (21/12/2026): a lista de roteiros não leva a miniatura de cada arquivo (só o
   popup do arquivo mostra, e ele lê o roteiro aberto). Pelo servidor inteiro (criarApp), com o servidor aberto. Nomes inventados. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { darPapel } from './fixtures/papeis';

const MINIATURA_ANTIGA = `data:image/jpeg;base64,${'A'.repeat(20_000)}`;

describe('as miniaturas dos Arquivos da escrita', () => {
  let servidor: Server;
  let base = '';
  const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
    fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const marina = como('marina.teles@empresa.com');

  beforeAll(async () => {
    const db = abrirBanco(':memory:');
    const app = criarApp({ db, env: {} });
    servidor = createServer(app);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    darPapel(db, 'marina.teles@empresa.com', 'redator', 'Marina Teles');
  });
  afterAll(() => servidor.close());

  it('a lista de roteiros não leva a miniatura dos arquivos; o roteiro aberto leva', async () => {
    expect((await marina('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: 'escrito-mini-1', titulo: 'Com arquivo' }) })).status).toBe(201);
    const r = await (await marina('/api/roteiros/escrito-mini-1')).json();
    const arquivos = { 'cena_01.mov': { nome: 'CENA_01.mov', tamanho: 8_200_000, tipo: 'video/quicktime', miniatura: MINIATURA_ANTIGA, caminho: '/rede/CENA_01.mov' } };
    expect((await marina('/api/roteiros/escrito-mini-1', { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, meta: { ...r.meta, arquivos } }, nArtes: 0 }) })).status).toBe(200);

    const resposta = await marina('/api/roteiros-escritos');
    const lista = (await resposta.json()) as { roteiros: { id: string; meta: { arquivos?: Record<string, Record<string, unknown>> } }[] };
    const naLista = lista.roteiros.find((x) => x.id === 'escrito-mini-1')!;
    expect(naLista.meta.arquivos?.['cena_01.mov']).toEqual({ nome: 'CENA_01.mov', tamanho: 8_200_000, tipo: 'video/quicktime', caminho: '/rede/CENA_01.mov' });
    expect(JSON.stringify(lista)).not.toContain('data:image');

    const aberto = await (await marina('/api/roteiros/escrito-mini-1')).json();
    expect(aberto.meta.arquivos['cena_01.mov'].miniatura).toBe(MINIATURA_ANTIGA);
  });
});
