// @vitest-environment node
/* O banco de atrações (#510): a forma de ver a Fila ("fila · banco") fica lembrada por pessoa no servidor; outra, 400.
   E-mails inventados. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';

const ANA = 'ana.exemplo@empresa.com';

describe('a forma de ver a Fila (#510)', () => {
  let servidor: Server;
  let base = '';
  const pedir = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': ANA, 'content-type': 'application/json', ...init.headers } });
  const preferir = (valor: unknown) => pedir('/api/eu/preferencias', { method: 'PUT', body: JSON.stringify({ 'fila.forma': valor }) });
  const lembrada = async () => (await (await pedir('/api/eu')).json()).preferencias?.['fila.forma'];

  beforeAll(async () => {
    servidor = createServer(criarApp({ db: abrirBanco(':memory:'), env: {} }));
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  });
  afterAll(() => new Promise<void>((ok) => servidor.close(() => ok())));

  it('o banco e a fila ficam lembrados; outra forma, 400, e fica a de antes', async () => {
    expect((await preferir('banco')).status).toBe(200);
    expect(await lembrada()).toBe('banco');
    expect((await preferir('fila')).status).toBe(200);
    expect(await lembrada()).toBe('fila');
    const r = await preferir('quadro');
    expect(r.status).toBe(400);
    expect((await r.json()).erro).toMatch(/desconhecida/);
    expect(await lembrada()).toBe('fila');
  });
});
