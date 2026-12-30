// @vitest-environment node
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';

/* #648: a partida sem lista de atrações (sem cadastro nem cópia local). A primeira leitura do Teable pode demorar, e só
   espera por ela quem lê atração: o /api/eu (o HEALTHCHECK do Docker) responde na hora. */

const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
  vi.restoreAllMocks();
});

/** O PROMeiro com o Teable que só responde as atrações quando o teste solta. */
async function subir() {
  const teable = teableFalso({ atracoes: 'atracoes_pg' }, { registros: { atracoes: [] } });
  let soltar = () => {};
  const solto = new Promise<void>((ok) => (soltar = ok));
  const abrirPg = async (url: string) => {
    const pg = await teable.abrirPg(url);
    return { ...pg, query: async (sql: string, args?: unknown[]) => (sql.includes('"atracoes_pg"') && (await solto), pg.query(sql, args)) };
  };
  const db = abrirBanco(':memory:');
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    soltar();
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  await app.tabelasProntas;
  const base = `http://localhost:${(servidor.address() as AddressInfo).port}`;
  const chefe = (caminho: string) => fetch(base + caminho, { headers: { 'cf-access-authenticated-user-email': 'chefe@empresa.com' } });
  return { db, chefe, soltar };
}

describe('a partida sem lista de atrações', () => {
  it('o /api/eu não espera a primeira leitura do Teable; a tela de produções espera', async () => {
    const { chefe, soltar } = await subir();
    let respondeu = false;
    const producoes = chefe('/api/producoes/por-praca').then((r) => ((respondeu = true), r));
    expect((await chefe('/api/eu')).status).toBe(200);
    expect(respondeu).toBe(false);
    soltar();
    expect((await producoes).status).toBe(200);
  });

  it('com o cadastro local ilegível, o pedido segue com a lista vazia e o aviso no log', async () => {
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { db, chefe, soltar } = await subir();
    db.prepare("INSERT INTO cadastro_registros (tabela, id, campos, criado_em) VALUES ('atracoes', 'recEstragado', '{ilegível', '')").run();
    const producoes = chefe('/api/producoes/por-praca');
    soltar();
    expect((await producoes).status).toBe(200);
    expect(avisos.mock.calls.flat().join(' ')).toContain('[atração] não li o cadastro das atrações');
  });
});
