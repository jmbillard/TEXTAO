// @vitest-environment node
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes } from '../servidor/producoes.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';

/* A autoria das ações do Trello (#399): a ação do membro dono do token (que o PROMeiro descobre pelo próprio token, em
   members/me, na subida, ou lê de TRELLO_MEMBRO_DO_TOKEN) e a da automação (o Butler) chegam à linha do tempo como
   "automação do Trello", nunca com o nome do dono. Vale para os eventos novos e para os já gravados (a regra é da
   leitura). Trello e Teable de mentira; ids, nomes e segredos inventados. */

const CHEFE = 'chefe@empresa.com';
const SEGREDO = 'segredo-de-mentira';
const PROMEIRO = 'https://promeiro.exemplo.com';
const ROTA = '/api/trello/aviso';
const QUADRO = 'quadroFalso';
const DONO = { id: 'membroDoTokenFalso', fullName: 'Dono do Token', username: 'donodotoken' };
const OUTRA = { id: 'membroOutro', fullName: 'Juliana Ficticia', username: 'julianaf' };
const ENV: Record<string, string> = {
  TRELLO_AVISO: '1',
  CADASTRO_ADMINS: CHEFE,
  TRELLO_KEY: 'k',
  TRELLO_TOKEN: 't',
  TRELLO_QUADRO: QUADRO,
  TRELLO_LISTA_SP: 'lEntradaSP',
  TRELLO_SAIDA_SP: 'lSaidaSP',
  TRELLO_SEGREDO: SEGREDO,
  PROMEIRO_URL: `${PROMEIRO}/`,
  ...TEABLE_FALSO,
  TEABLE_PG_URL: 'postgres://falso',
  TEABLE_PG_ESQUEMA: 'bseFalso',
};

function trelloFalso() {
  const pedidos: string[] = [];
  const ok = (dados: unknown) => ({ ok: true, status: 200, json: async () => dados, text: async () => JSON.stringify(dados) });
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const metodo = init.method ?? 'GET';
    const rota = url.pathname.replace(/^\/1/, '');
    pedidos.push(`${metodo} ${rota}`);
    if (metodo === 'GET' && rota === '/members/me') return ok({ id: DONO.id, username: DONO.username });
    if (metodo === 'GET' && rota === '/tokens/t/webhooks') return ok([]);
    if (metodo === 'POST' && rota === '/webhooks') return ok({ id: 'webhook1', active: true, ...JSON.parse(String(init.body)) });
    if (metodo === 'GET' && rota.startsWith('/boards/')) return ok([]);
    if (metodo === 'GET' && /^\/cards\/\w+$/.test(rota)) return ok({ id: rota.split('/').pop(), closed: false, labels: [], idMembers: [], members: [], checklists: [], attachments: [] });
    if (metodo === 'GET' && /^\/cards\/\w+\/actions$/.test(rota)) return ok([]);
    return { ok: false, status: 404, json: async () => ({}), text: async () => 'not found' };
  };
  return { buscar, pedidos };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function comServidor({ env = ENV, db = abrirBanco(':memory:') } = {}) {
  const falso = trelloFalso();
  const teable = teableFalso({ ARTE_producao: 'arte_producao_pg' }, { registros: { ARTE_producao: [] } });
  const app = criarApp({ db, env, buscarNoTeable: teable, abrirPg: teable.abrirPg, esperaDoAviso: 0, trello: (e: Record<string, string>) => criarTrello(e, { buscar: falso.buscar, consultar: teable.consultar }) });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  await app.tabelasProntas;
  await app.avisoPronto;
  await app.recuperacaoPronta;
  await app.membroDoTokenPronto;
  const avisar = async (corpo: unknown) => {
    const texto = JSON.stringify(corpo);
    await fetch(base + ROTA, { method: 'POST', body: texto, headers: { 'content-type': 'application/json', 'x-trello-webhook': createHmac('sha1', SEGREDO).update(texto + PROMEIRO + ROTA).digest('base64') } });
    await app.avisosEmDia();
  };
  const linha = async (card: string) => ((await (await fetch(`${base}/api/linha-do-tempo?card=${card}`, { headers: { "cf-access-authenticated-user-email": CHEFE } })).json()) as { eventos: { tipo: string; quem: string | null; automacao?: boolean }[] }).eventos;
  return { falso, avisar, linha };
}

let n = 0;
const aviso = (type: string, quem: typeof DONO, data: Record<string, unknown>, date: string, extra: Record<string, unknown> = {}) => ({
  action: { id: `acao${++n}`, idMemberCreator: quem.id, memberCreator: quem, type, date, data: { board: { id: QUADRO }, list: { id: 'lEntradaSP' }, ...data }, ...extra },
  model: { id: QUADRO },
});
const card = { id: 'cardUm', name: 'Show da Noite 20/11 SP', idShort: 1, shortLink: 'sCardUm' };

describe('a autoria das ações do Trello (#399)', () => {
  it('o membro do token (descoberto por members/me) e o Butler viram "automação do Trello"; os outros membros, o nome', async () => {
    const { falso, avisar, linha } = await comServidor();
    expect(falso.pedidos).toContain('GET /members/me');
    await avisar(aviso('createCard', DONO, { card }, '2026-11-26T12:40:00.000Z'));
    await avisar(aviso('updateCard', OUTRA, { card: { ...card, idList: 'lSaidaSP' }, old: { idList: 'lEntradaSP' }, listBefore: { id: 'lEntradaSP' }, listAfter: { id: 'lSaidaSP' } }, '2026-11-26T13:00:00.000Z'));
    await avisar(aviso('updateCard', OUTRA, { card: { ...card, idList: 'lEntradaSP' }, old: { idList: 'lSaidaSP' }, listBefore: { id: 'lSaidaSP' }, listAfter: { id: 'lEntradaSP' } }, '2026-11-26T14:00:00.000Z', { appCreator: { id: 'appFalso' } }));
    const eventos = await linha(card.id);
    // o appCreator fica guardado no evento: o Butler, mesmo no nome de outro membro, é automação
    expect(eventos.map((e) => [e.tipo, e.quem, !!e.automacao])).toEqual([
      ['criada', 'automação do Trello', true],
      ['etapa', 'Juliana Ficticia', false],
      ['etapa', 'automação do Trello', true],
    ]);
    // os ids do Trello (o do app) não vão para a linha do tempo
    expect(JSON.stringify(eventos)).not.toContain('appFalso');
    expect(JSON.stringify(eventos)).not.toContain('Dono do Token');
  });

  it('com TRELLO_MEMBRO_DO_TOKEN, vale a configuração (sem perguntar ao Trello), e os eventos já gravados são lidos do mesmo jeito', async () => {
    const db = abrirBanco(':memory:');
    // gravados antes desta versão: o aviso com o nome do dono do token
    criarProducoes(db).anotar([{ tipo: 'criada', cardId: 'cardVelho', claquete: 'Festa da Vila 3/12', antes: null, depois: 'entrada', quem: { id: 'outroDono', nome: 'Dono do Token' }, quando: '2026-11-20T12:00:00.000Z', acao: 'acaoVelha' }]);
    const { falso, linha } = await comServidor({ env: { ...ENV, TRELLO_MEMBRO_DO_TOKEN: 'outroDono' }, db });
    expect(falso.pedidos).not.toContain('GET /members/me');
    expect((await linha('cardVelho')).map((e) => [e.quem, e.automacao])).toEqual([['automação do Trello', true]]);
  });
});
