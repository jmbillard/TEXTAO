// @vitest-environment node
/* #408: o designer do card que não aparecia na linha do tempo. A Produção que nasce da carga do Teable já com o designer
   não grava "designer-entrou" (a releitura só conta o que muda depois); pega e devolvida por outra pessoa, a linha do
   tempo só mostrava essa outra pessoa. Teable e Trello de mentira; nomes e ids inventados. */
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
const CARD = 'c0ffee000000000000000001';
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };
const CHEFE = { id: 'membroChefe', fullName: 'Chefe Ficticio', username: 'chefe' };

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function preparado(designers: string[]) {
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [registro('recUm', { card_ID: CARD, claquete: 'Premio Fict 2026 SP', praca: 'SP', designers: JSON.stringify(designers), artes: 'UM | DOIS', data_entrada: ha(2), __last_modified_time: ha(2) })],
      exibicoes: [],
      designers: [
        registro('recChefe', { designer: 'Chefe Ficticio', email: 'chefe@empresa.com', designer_ID: 'membroChefe', status: 'ativo' }),
        registro('recTiago', { designer: 'Tiago Ficticio', email: 'tiago@empresa.com', designer_ID: 'membroTiago', status: 'ativo' }),
      ],
      atracoes: [],
    },
  });
  const ok = (dados: unknown) => Response.json(dados);
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const rota = new URL(endereco).pathname.replace(/^\/1/, '');
    const metodo = init.method ?? 'GET';
    if (metodo === 'GET' && rota === '/members/me') return ok({ id: CHEFE.id, username: CHEFE.username });
    if (metodo === 'GET' && /^\/cards\/\w+$/.test(rota)) return ok({ id: CARD, closed: false, labels: [], idMembers: [], members: [], checklists: [], attachments: [] });
    return ok([]);
  };
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
  const servidor = createServer(app);
  await new Promise<void>((r) => servidor.listen(0, r));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((r) => servidor.close(() => r()));
  };
  await app.tabelasProntas;
  await app.releituraPronta;
  await app.pessoasProntas;
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, corpo?: object) => fetch(base + caminho, { method: corpo ? 'POST' : 'GET', body: corpo ? JSON.stringify(corpo) : undefined, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' } });
  const chefe = como('chefe@empresa.com');
  const tela = async () => (await (await chefe('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, { id: string; designers: string[] }[]> }[] };
  const id = async () => (await tela()).blocos.flatMap((b) => Object.values(b.colunas).flat())[0].id;
  const tempo = async () => {
    const a = await (await chefe(`/api/producoes/aberta?producao=${await id()}`)).json();
    return { designers: a.card?.designers as string[], linhas: linhaDoTempoDaProducaoAberta(a, a.card).map((i) => i.texto) };
  };
  return { chefe, id, tempo };
}

describe('o designer que veio do Teable na linha do tempo do card (#408)', () => {
  it('a Produção que nasce com o designer (a carga do Teable), e outra pessoa entra junto e volta com ela para a Entrada: a linha do tempo diz que ele entrou', async () => {
    const { chefe, id, tempo } = await preparado(['Tiago Ficticio']);
    const p = await id();
    // o "+" do card na coluna (#402): o chefe entra junto (pegou) e depois volta a Produção para a Entrada
    expect((await chefe('/api/producoes/designer', { producao: p, designer: 'Chefe Ficticio', entra: true })).status).toBe(200);
    expect((await chefe('/api/producoes/etapa', { producao: p, etapa: 'entrada' })).status).toBe(200);
    const { designers, linhas } = await tempo();
    expect(designers).toEqual(['Tiago Ficticio']);
    // o caso do card: só "Chefe pegou / saiu / voltou para a entrada", e o Tiago (o designer do card) em nenhum momento
    expect(linhas).toEqual(['Chefe Ficticio saiu', 'Chefe Ficticio voltou para a entrada', 'Chefe Ficticio pegou', 'Tiago Ficticio entrou']);
  });
  it('quem entrou por um evento não aparece duas vezes', async () => {
    const { chefe, id, tempo } = await preparado([]);
    const p = await id();
    expect((await chefe('/api/producoes/designer', { producao: p, designer: 'Tiago Ficticio', entra: true })).status).toBe(200);
    expect((await tempo()).linhas).toEqual(['Chefe Ficticio atribuiu Tiago Ficticio']);
  });
});
