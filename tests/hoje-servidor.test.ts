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

/* A leitura do Hoje (#269): GET /api/inicio dá os blocos do Designer, os Meus cards (com as artes do checklist e o que o
   card precisa para o caminho da saída) e o que Chegou (a Entrada sem designer, com quando entrou). Só o que o PROMeiro
   guarda: nada vai ao Trello. Trello e Teable de mentira; claquetes, atrações e pessoas inventadas. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_LISTA_RJ: 'entradaRJ', TRELLO_SAIDA_RJ: 'saidaRJ', TRELLO_QUADRO: 'quadroFalso' };
const SAIDA = '\\\\arte-srv\\PROMO\\OUTPUT\\NOVELA DAS NOVE';

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Card = { id: string; claquete: string; etapa: string; designers: string[] };
type Inicio = {
  voce: { designer: string | null };
  meus: Card[];
  chegou: Card[];
  extras: Record<string, { artesDoCard?: { nome: string; feita: boolean }[]; pastas?: { saida: string } | null; categoria?: string; ajusteDosCaminhos?: unknown; entradaEm?: string | null }>;
  raizes: { saida: string; projeto: string };
};

async function preparado() {
  const pedidosAoTrello: string[] = [];
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [
        registro('recMeu', { card_ID: card(1), claquete: 'Novela Sinfonia 20/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'HOJE | AMANHÃ', data_entrada: ha(2), __last_modified_time: ha(2) }),
        registro('recChegou', { card_ID: card(2), claquete: 'Show da Noite 21/12 SP', artes: 'VINHETA', data_entrada: ha(1), __last_modified_time: ha(1) }),
        registro('recOutro', { card_ID: card(3), claquete: 'Jogo Final 22/12 SP', status: '["PRODUZINDO"]', designers: '["Dora Lima"]', artes: 'HOJE', data_entrada: ha(1), __last_modified_time: ha(1) }),
      ],
      exibicoes: [],
      designers: [registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' }), registro('recDesignerDora', { designer: 'Dora Lima', email: 'dora@empresa.com', designer_ID: 'membroDora', status: 'ativo' })],
      atracoes: [registro('recAtrNovela', { atracao: 'Novela Sinfonia', categoria: 'Novelas', output_win: SAIDA })],
    },
  });
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    pedidosAoTrello.push(`${init.method ?? 'GET'} ${new URL(endereco).pathname}`);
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
  const ana = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com', 'content-type': 'application/json', ...init.headers } });
  return { db, ana, pedidosAoTrello };
}

describe('a leitura do Hoje (#269)', () => {
  it('a designer recebe os Meus cards com as artes e as pastas, e o que Chegou com quando entrou; nada vai ao Trello', async () => {
    const { db, ana, pedidosAoTrello } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const antes = pedidosAoTrello.length;
    const r = await ana('/api/inicio');
    expect(r.status).toBe(200);
    const h = (await r.json()) as Inicio;
    expect(h.voce.designer).toBe('Ana Souza');
    expect(h.meus.map((c) => c.claquete)).toEqual(['Novela Sinfonia 20/12 SP']);
    expect(h.chegou.map((c) => c.claquete)).toEqual(['Show da Noite 21/12 SP']);
    const meu = h.extras[h.meus[0].id];
    expect(meu.artesDoCard?.map((a) => [a.nome, a.feita])).toEqual([['HOJE', false], ['AMANHÃ', false]]);
    expect(meu.pastas?.saida).toBe(SAIDA);
    expect(meu.categoria).toBe('Novelas');
    expect(meu.ajusteDosCaminhos).toBeNull();
    expect(typeof h.extras[h.chegou[0].id].entradaEm).toBe('string');
    expect(h.raizes).toHaveProperty('saida');
    expect(pedidosAoTrello.slice(antes)).toEqual([]);
  });

  it('marcar a arte pelo Hoje volta na leitura seguinte', async () => {
    const { db, ana } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const h = (await (await ana('/api/inicio')).json()) as Inicio;
    expect((await ana('/api/producoes/arte', { method: 'POST', body: JSON.stringify({ producao: h.meus[0].id, arte: 'HOJE', acao: 'marcar' }) })).status).toBe(200);
    const depois = (await (await ana('/api/inicio')).json()) as Inicio;
    expect(depois.extras[h.meus[0].id].artesDoCard?.map((a) => [a.nome, a.feita])).toEqual([['HOJE', true], ['AMANHÃ', false]]);
  });

  it('quem não atribui arte não recebe os cards do Designer; quem não vê, é recusado', async () => {
    const { db, ana } = await preparado();
    darPapel(db, 'ana@empresa.com', 'redator');
    const h = (await (await ana('/api/inicio')).json()) as Inicio;
    expect([h.meus, h.chegou]).toEqual([[], []]);
    darPapel(db, 'ana@empresa.com', 'convidado');
    expect((await ana('/api/inicio')).status).toBe(403);
  });
});
