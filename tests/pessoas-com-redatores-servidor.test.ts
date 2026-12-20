// @vitest-environment node
/* A cor do redator de uma fonte só (19/12/2026): a lista `pessoas` que as Produções, o Hoje e as Pendências recebem traz
   os redatores com o e-mail do cadastro de redatores, ao lado dos designers. A bolinha do redator nas Pendências e no
   card sai dela (`pessoaPeloNome`), e não do vocabulário. Nomes e e-mails inventados; o Teable é de mentira. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';

const ENV = { TEABLE_URL: 'http://teable:3000', TEABLE_TOKEN: 'um-token-so', TEABLE_REDATORES: 'tblRed', TEABLE_KEY_REDATORES: 'tblKeyRed', CADASTRO_ADMINS: 'chefe@empresa.com' };
const TABELAS: Record<string, { id: string; fields: Record<string, unknown> }[]> = {
  tblRed: [
    { id: 'recR1', fields: { redator: 'Marina Teles', email: 'Marina.Teles@empresa.com' } },
    { id: 'recR2', fields: { redator: 'Otávio Reis' } },
  ],
  tblKeyRed: [],
};
const buscar = async (url: string) => {
  const [, tabela] = /\/api\/table\/(\w+)\/record/.exec(new URL(url).pathname)!;
  return { ok: true, status: 200, json: async () => ({ records: TABELAS[tabela] ?? [] }), text: async () => '' };
};

describe('os redatores na lista de pessoas', () => {
  let servidor: Server;
  let base = '';
  const chefe = (caminho: string) => fetch(base + caminho, { headers: { 'cf-access-authenticated-user-email': 'chefe@empresa.com' } });
  beforeAll(async () => {
    servidor = createServer(criarApp({ db: abrirBanco(':memory:'), env: ENV, cadastros: criarCadastros(ENV, { buscar }) }));
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  });
  afterAll(() => new Promise<void>((ok) => servidor.close(() => ok())));

  const redatores = (pessoas: { nome: string; email: string; papel?: string }[]) => pessoas.filter((p) => p.papel === 'Redator');

  it('nas Produções: o redator com o e-mail do cadastro, minúsculo; sem e-mail, vazio', async () => {
    const r = await chefe('/api/producoes/por-praca');
    expect(r.status).toBe(200);
    expect(redatores((await r.json()).pessoas)).toEqual([
      { nome: 'Marina Teles', email: 'marina.teles@empresa.com', papel: 'Redator' },
      { nome: 'Otávio Reis', email: '', papel: 'Redator' },
    ]);
  });

  it('nas Pendências: a mesma lista', async () => {
    const r = await chefe('/api/pendencias');
    expect(r.status).toBe(200);
    expect(redatores((await r.json()).pessoas)).toEqual([
      { nome: 'Marina Teles', email: 'marina.teles@empresa.com', papel: 'Redator' },
      { nome: 'Otávio Reis', email: '', papel: 'Redator' },
    ]);
  });
});
