// @vitest-environment node
/* #408: quem fez a ação do Trello na linha do tempo é a pessoa cadastrada, casada pelo id do membro do Trello (o
   designer_ID da tabela designers), não o nome que o Trello manda (o nome de usuário cru, ou um nome completo diferente
   do cadastro). Trello e Teable de mentira; nomes, e-mails e ids inventados. */
import { createHmac } from 'node:crypto';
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
import { linhaDoTempoDaProducaoAberta } from '../src/modelo/linhaDoTempo';

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const CARD = 'c0ffee000000000000000009';
const SEGREDO = 'segredo-de-mentira';
const PROMEIRO = 'https://promeiro.exemplo.com';
const ROTA = '/api/trello/aviso';
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { TRELLO_AVISO: '1', TRELLO_SEGREDO: SEGREDO, PROMEIRO_URL: `${PROMEIRO}/`, CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso', TRELLO_MEMBRO_DO_TOKEN: 'membroDoTokenFalso' };
// o membro do Trello do designer: o id é o designer_ID do cadastro; o nome de usuário e o nome completo, outros
const ID_DO_CAIO = 'aaaaaaaaaaaaaaaaaaaaaaa1';

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function preparado() {
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [registro('recUm', { card_ID: CARD, claquete: 'Show Fict 3/12 SP', praca: 'SP', status: '["PRODUZINDO"]', designers: '["Caio Ficticio"]', artes: 'UM', data_entrada: ha(2), __last_modified_time: ha(2) })],
      exibicoes: [],
      designers: [registro('recCaio', { designer: 'Caio Ficticio', email: 'caio@empresa.com', designer_ID: ID_DO_CAIO, key: 'cfic', status: 'ativo' })],
      atracoes: [],
    },
  });
  const buscar = async (endereco: string) => {
    const rota = new URL(endereco).pathname.replace(/^\/1/, '');
    if (/^\/cards\/\w+$/.test(rota)) return Response.json({ id: CARD, closed: false, labels: [], idMembers: [], members: [], checklists: [], attachments: [] });
    return Response.json([]);
  };
  const app = criarApp({ db, env: ENV, esperaDoAviso: 0, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
  const servidor = createServer(app);
  await new Promise<void>((r) => servidor.listen(0, r));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((r) => servidor.close(() => r()));
  };
  await app.tabelasProntas;
  await app.releituraPronta;
  await app.pessoasProntas;
  await app.avisoPronto;
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const chefe = (caminho: string) => fetch(base + caminho, { headers: { 'cf-access-authenticated-user-email': 'chefe@empresa.com' } });
  let n = 0;
  const avisar = async (quem: Record<string, string>, type: string, data: Record<string, unknown>, date: string) => {
    const texto = JSON.stringify({ action: { id: `acao${++n}`, idMemberCreator: quem.id, memberCreator: quem, type, date, data: { board: { id: 'quadroFalso' }, card: { id: CARD, name: 'Show Fict 3/12 SP' }, ...data } }, model: { id: 'quadroFalso' } });
    await fetch(base + ROTA, { method: 'POST', body: texto, headers: { 'content-type': 'application/json', 'x-trello-webhook': createHmac('sha1', SEGREDO).update(texto + PROMEIRO + ROTA).digest('base64') } });
    await app.avisosEmDia();
  };
  const tempo = async () => {
    const tela = (await (await chefe('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, { id: string }[]> }[] };
    const id = tela.blocos.flatMap((b) => Object.values(b.colunas).flat())[0].id;
    const a = await (await chefe(`/api/producoes/aberta?producao=${id}`)).json();
    return linhaDoTempoDaProducaoAberta(a, a.card).map((i) => [i.quem, i.acao]);
  };
  return { avisar, tempo };
}

describe('quem fez a ação do Trello, pelo id do membro (#408)', () => {
  it('o designer que entrega pelo Trello aparece com o nome do cadastro, não com o nome de usuário nem com outro nome completo', async () => {
    const { avisar, tempo } = await preparado();
    // a entrega (o card para a saída) com o nome de usuário cru, e a volta com um nome completo diferente do cadastro
    await avisar({ id: ID_DO_CAIO, username: 'caio.ficticio_empresa' }, 'updateCard', { list: { id: 'saidaSP' }, listBefore: { id: 'entradaSP' }, listAfter: { id: 'saidaSP' }, old: { idList: 'entradaSP' } }, ha(1));
    await avisar({ id: ID_DO_CAIO, fullName: 'Caio Vieira Outro', username: 'caio.ficticio_empresa' }, 'updateCard', { list: { id: 'entradaSP' }, listBefore: { id: 'saidaSP' }, listAfter: { id: 'entradaSP' }, old: { idList: 'saidaSP' } }, ha(0.5));
    const linhas = await tempo();
    expect(linhas.filter(([, acao]) => acao === 'entregou' || acao === 'voltou para a entrada')).toEqual([
      ['Caio Ficticio', 'voltou para a entrada'],
      ['Caio Ficticio', 'entregou'],
    ]);
  });
});
