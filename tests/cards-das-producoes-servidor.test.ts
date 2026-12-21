// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
import { darPapel } from './fixtures/papeis';

/* O card das Produções na C3 (#402): a tela recebe a lista das artes de cada card (o nome e se está feita, pela mesma
   regra da contagem) e a cor de cada designer (o e-mail do cadastro, como no card aberto); o "+" pega (Entrada →
   Produzindo, a pessoa vira membro do card) e junta (em Produzindo, a pessoa entra como designer e vira membro), os dois
   com desfazer, no Trello de mentira. Claquetes, atrações e pessoas inventadas. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Card = { id: string; claquete: string; etapa: string; designers: string[]; artes: { aProduzir: number | null; entregues: number; lista?: { nome: string; feita: boolean }[] } };
type Tela = { blocos: { praca: string; colunas: Record<string, Card[]> }[]; pessoas?: { nome: string; email: string; papel?: string }[] };

async function preparado() {
  const pedidosAoTrello: string[] = [];
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [
        registro('recMeu', { card_ID: card(1), claquete: 'Novela Sinfonia 20/12 SP', praca: 'SP', status: '["PRODUZINDO"]', designers: '["Dora Lima"]', artes: 'HOJE | AMANHÃ | DOMINGO', data_entrada: ha(2), __last_modified_time: ha(2) }),
        registro('recChegou', { card_ID: card(2), claquete: 'Show da Noite 21/12 SP', praca: 'SP', artes: 'VINHETA', data_entrada: ha(1), __last_modified_time: ha(1) }),
      ],
      exibicoes: [],
      designers: [registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' }), registro('recDesignerDora', { designer: 'Dora Lima', email: 'dora@empresa.com', designer_ID: 'membroDora', status: 'ativo' })],
      atracoes: [],
    },
  });
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const u = new URL(endereco);
    pedidosAoTrello.push(`${init.method ?? 'GET'} ${u.pathname}${u.searchParams.get('value') ? `=${u.searchParams.get('value')}` : ''}`);
    return Response.json([]);
  };
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  await app.tabelasProntas;
  await app.releituraPronta;
  await app.pessoasProntas;
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, corpo?: object) =>
    fetch(base + caminho, { method: corpo ? 'POST' : 'GET', body: corpo ? JSON.stringify(corpo) : undefined, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' } });
  const ana = como('ana@empresa.com');
  const tela = async () => (await (await ana('/api/producoes/por-praca')).json()) as Tela;
  const achar = async (claquete: string) => (await tela()).blocos.flatMap((b) => Object.values(b.colunas).flat()).find((c) => c.claquete === claquete)!;
  return { db, ana, dora: como('dora@empresa.com'), tela, achar, pedidosAoTrello };
}

describe('o card das Produções na C3 (#402)', () => {
  it('a tela traz a lista das artes de cada card (feita pela mesma regra da contagem) e a cor dos designers, sem ir ao Trello', async () => {
    const { db, dora, tela, achar, pedidosAoTrello } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    // a Dora marca o HOJE (o checklist do card espelha); a leitura da tela, depois, não vai ao Trello
    darPapel(db, 'dora@empresa.com', 'designer');
    expect((await dora('/api/producoes/arte', { producao: (await achar('Novela Sinfonia 20/12 SP')).id, arte: 'HOJE', acao: 'marcar' })).status).toBe(200);
    const antes = pedidosAoTrello.length;
    const novela = await achar('Novela Sinfonia 20/12 SP');
    expect(novela.artes.lista).toEqual([
      { nome: 'HOJE', feita: true },
      { nome: 'AMANHÃ', feita: false },
      { nome: 'DOMINGO', feita: false },
    ]);
    expect(novela.artes.entregues).toBe(1);
    expect((await tela()).pessoas).toEqual(expect.arrayContaining([{ nome: 'Ana Souza', email: 'ana@empresa.com', papel: 'Designer' }, { nome: 'Dora Lima', email: 'dora@empresa.com', papel: 'Designer' }]));
    expect(pedidosAoTrello.slice(antes)).toEqual([]);
  });

  it('o "+" na Entrada pega: a Ana vira designer e membro do card; o desfazer a tira e volta o card', async () => {
    const { db, ana, achar, pedidosAoTrello } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const show = await achar('Show da Noite 21/12 SP');
    const antes = pedidosAoTrello.length;
    expect((await ana('/api/producoes/etapa', { producao: show.id, etapa: 'produzindo' })).status).toBe(200);
    expect(await achar('Show da Noite 21/12 SP')).toMatchObject({ etapa: 'produzindo', designers: ['Ana Souza'] });
    expect(pedidosAoTrello.slice(antes)).toContain(`POST /1/cards/${card(2)}/idMembers=membroAna`);
    const meio = pedidosAoTrello.length;
    expect((await ana('/api/producoes/desfazer', { producao: show.id })).status).toBe(200);
    expect(await achar('Show da Noite 21/12 SP')).toMatchObject({ etapa: 'entrada', designers: [] });
    expect(pedidosAoTrello.slice(meio)).toContain(`DELETE /1/cards/${card(2)}/idMembers/membroAna`);
  });

  it('o "+" em Produzindo junta: a Ana entra com a Dora e vira membro do card; o desfazer (tirar) a tira de novo', async () => {
    const { db, ana, achar, pedidosAoTrello } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const novela = await achar('Novela Sinfonia 20/12 SP');
    const antes = pedidosAoTrello.length;
    expect((await ana('/api/producoes/designer', { producao: novela.id, designer: 'Ana Souza', entra: true })).status).toBe(200);
    expect(await achar('Novela Sinfonia 20/12 SP')).toMatchObject({ etapa: 'produzindo', designers: ['Dora Lima', 'Ana Souza'] });
    expect(pedidosAoTrello.slice(antes)).toContain(`POST /1/cards/${card(1)}/idMembers=membroAna`);
    const meio = pedidosAoTrello.length;
    expect((await ana('/api/producoes/designer', { producao: novela.id, designer: 'Ana Souza', entra: false })).status).toBe(200);
    expect(await achar('Novela Sinfonia 20/12 SP')).toMatchObject({ etapa: 'produzindo', designers: ['Dora Lima'] });
    expect(pedidosAoTrello.slice(meio)).toContain(`DELETE /1/cards/${card(1)}/idMembers/membroAna`);
  });

  it('quem não atribui arte não junta (o "+" não aparece para ela, e o servidor recusa)', async () => {
    const { db, ana, achar, pedidosAoTrello } = await preparado();
    // a Ana como Redatora: sem a permissão de atribuir arte (e fora dos designers do card)
    darPapel(db, 'ana@empresa.com', 'redator');
    const novela = await achar('Novela Sinfonia 20/12 SP');
    const antes = pedidosAoTrello.length;
    expect((await ana('/api/producoes/designer', { producao: novela.id, designer: 'Ana Souza', entra: true })).status).toBe(403);
    expect((await achar('Novela Sinfonia 20/12 SP')).designers).toEqual(['Dora Lima']);
    expect(pedidosAoTrello.slice(antes)).toEqual([]);
  });
});
