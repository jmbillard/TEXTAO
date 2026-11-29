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

/* #255: as artes da Produção seguem o checklist do card no Trello (o nome e a marca), lidas ao abrir o card e na
   releitura periódica. O caso do usuário: o roteiro mandou "ON SECADA" e "MARINA ELALI"; no Trello, a equipe corrigiu
   para "JON SECADA" e marcou as duas (100%). O PROMeiro mostrava "ON SECADA" e 0 de 2. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const CARD = 'c0ffee000000000000000255';
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };

type Item = { id: string; name: string; state: 'complete' | 'incomplete' };
type ArteDoCard = { nome: string; itens: string[]; feita: boolean };

function trelloFalso(itens: Item[]) {
  const estado = { itens };
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const caminho = url.pathname.replace(/^\/1/, '');
    const metodo = init.method ?? 'GET';
    if (metodo === 'GET' && /\/checklists$/.test(caminho)) return Response.json([{ id: 'listaArtes', name: 'ARTES PRODUZIDAS', checkItems: estado.itens }]);
    if (metodo === 'GET' && /^\/boards\/quadroFalso\/(lists|customFields|labels)$/.test(caminho)) return Response.json([]);
    return Response.json({});
  };
  return { estado, buscar };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function preparado(itens: Item[]) {
  const t = trelloFalso(itens);
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [registro('recEnc', { card_ID: CARD, claquete: 'Encontro 30/11 SP', status: '["PRODUZINDO"]', designers: null, artes: 'ON SECADA | MARINA ELALI', data_entrada: ha(2), __last_modified_time: ha(2) })],
      exibicoes: [],
      designers: [],
      atracoes: [],
    },
  });
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar: t.buscar }) });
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
  const ana = (caminho: string) => fetch(base + caminho, { headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com' } });
  const blocos = (await (await ana('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, { id: string; claquete: string }[]> }[] };
  const id = blocos.blocos.flatMap((b) => Object.values(b.colunas).flat()).find((c) => c.claquete.startsWith('Encontro'))!.id;
  const aberta = async () => ((await (await ana(`/api/producoes/aberta?producao=${id}`)).json()) as { artesDoCard: ArteDoCard[] }).artesDoCard;
  return { app, trello: t, id, aberta };
}

describe('as artes da Produção seguem o checklist do card (#255)', () => {
  it('abrir o card traz o nome e a marca do checklist do Trello', async () => {
    const { aberta } = await preparado([
      { id: 'i1', name: 'JON SECADA', state: 'complete' },
      { id: 'i2', name: 'MARINA ELALI', state: 'complete' },
    ]);
    const artes = await aberta();
    expect(artes.map((a) => [a.nome, a.feita])).toEqual([
      ['JON SECADA', true],
      ['MARINA ELALI', true],
    ]);
  });
});
