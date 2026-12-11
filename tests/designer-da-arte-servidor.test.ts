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

/* O designer da arte (#541) no card aberto: pôr e tirar uma pessoa de cada arte, a arte com várias pessoas, quem entra
   numa arte entra no card (e vira membro dele no Trello de mentira), tirar a última arte não tira do card, tirar do card
   tira das artes (e o desfazer devolve), e a permissão (quem atribui arte e o designer do card). Claquetes e pessoas
   inventadas. */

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

type Arte = { nome: string; designers?: string[] };
type Card = { id: string; claquete: string; etapa: string; designers: string[]; artes: { aProduzir: number | null; entregues: number; lista?: { nome: string; feita: boolean; designers?: string[] }[] } };
type Tela = { blocos: { praca: string; colunas: Record<string, Card[]> }[]; pessoas?: { nome: string; email: string }[] };

async function preparado() {
  const pedidosAoTrello: string[] = [];
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [
        registro('recMeu', { card_ID: card(1), claquete: 'Novela Sinfonia 20/12 SP', praca: 'SP', status: '["PRODUZINDO"]', designers: '["Dora Lima"]', artes: 'HOJE | AMANHÃ | DOMINGO', data_entrada: ha(2), __last_modified_time: ha(2) }),
        registro('recChegou', { card_ID: card(2), claquete: 'Show da Noite 21/12 SP', praca: 'SP', artes: 'VINHETA', data_entrada: ha(1), __last_modified_time: ha(1) }),
        registro('recEntregue', { card_ID: card(3), claquete: 'Jogo Final 19/12 SP', praca: 'SP', status: '["FINALIZADO"]', designers: '["Dora Lima"]', entregue: true, artes: 'PLACAR', data_entrada: ha(3), data_entrega: ha(1), __last_modified_time: ha(1) }),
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
  const aberta = async (id: string) => ((await (await ana(`/api/producoes/aberta?producao=${id}&sincronizar=0`)).json()) as { artesDoCard: Arte[] }).artesDoCard;
  const daArte = async (id: string, nome: string) => (await aberta(id)).find((a) => a.nome === nome)?.designers ?? [];
  return { db, ana, dora: como('dora@empresa.com'), tela, achar, aberta, daArte, pedidosAoTrello };
}

describe('o designer da arte (#541)', () => {
  it('pôr na arte quem não está no card põe no card também (e no Trello, como membro); a arte aceita várias pessoas', async () => {
    const { db, ana, achar, daArte, pedidosAoTrello } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const novela = await achar('Novela Sinfonia 20/12 SP');
    const antes = pedidosAoTrello.length;
    const r = await ana('/api/producoes/designer-da-arte', { producao: novela.id, arte: 'HOJE', designer: 'Ana Souza', entra: true });
    expect(r.status).toBe(200);
    const corpo = (await r.json()) as { producao: Card; aberta: { artesDoCard: Arte[] } };
    expect(corpo.producao.designers).toEqual(['Dora Lima', 'Ana Souza']);
    expect(corpo.aberta.artesDoCard.find((a) => a.nome === 'HOJE')?.designers).toEqual(['Ana Souza']);
    expect(pedidosAoTrello.slice(antes)).toContain(`POST /1/cards/${card(1)}/idMembers=membroAna`);
    // a Dora já é do card: entra na arte sem ir ao Trello
    const meio = pedidosAoTrello.length;
    expect((await ana('/api/producoes/designer-da-arte', { producao: novela.id, arte: 'HOJE', designer: 'Dora Lima', entra: true })).status).toBe(200);
    expect(await daArte(novela.id, 'HOJE')).toEqual(['Ana Souza', 'Dora Lima']);
    expect(await daArte(novela.id, 'AMANHÃ')).toEqual([]);
    expect(pedidosAoTrello.slice(meio)).toEqual([]);
  });

  it('tirar a última arte não tira do card; tirar do card tira das artes, e o desfazer devolve as artes', async () => {
    const { db, ana, achar, daArte } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const novela = await achar('Novela Sinfonia 20/12 SP');
    for (const arte of ['HOJE', 'DOMINGO']) expect((await ana('/api/producoes/designer-da-arte', { producao: novela.id, arte, designer: 'Ana Souza', entra: true })).status).toBe(200);
    expect((await ana('/api/producoes/designer-da-arte', { producao: novela.id, arte: 'HOJE', designer: 'Ana Souza', entra: false })).status).toBe(200);
    expect(await daArte(novela.id, 'HOJE')).toEqual([]);
    expect((await achar('Novela Sinfonia 20/12 SP')).designers).toEqual(['Dora Lima', 'Ana Souza']);
    expect((await ana('/api/producoes/designer', { producao: novela.id, designer: 'Ana Souza', entra: false })).status).toBe(200);
    expect(await daArte(novela.id, 'DOMINGO')).toEqual([]);
    expect((await achar('Novela Sinfonia 20/12 SP')).designers).toEqual(['Dora Lima']);
    expect((await ana('/api/producoes/designer', { producao: novela.id, designer: 'Ana Souza', entra: true, artes: ['DOMINGO'] })).status).toBe(200);
    expect(await daArte(novela.id, 'DOMINGO')).toEqual(['Ana Souza']);
    expect((await achar('Novela Sinfonia 20/12 SP')).designers).toEqual(['Dora Lima', 'Ana Souza']);
  });

  it('o designer do card põe e tira mesmo sem a permissão de atribuir arte; quem não é do card e não atribui é recusado', async () => {
    const { db, ana, dora, achar, daArte } = await preparado();
    // a Dora é designer do card, mas como Redatora (sem a permissão de atribuir arte); a Ana também, e fora do card
    darPapel(db, 'dora@empresa.com', 'redator');
    darPapel(db, 'ana@empresa.com', 'redator');
    const novela = await achar('Novela Sinfonia 20/12 SP');
    expect((await dora('/api/producoes/designer-da-arte', { producao: novela.id, arte: 'AMANHÃ', designer: 'Dora Lima', entra: true })).status).toBe(200);
    expect(await daArte(novela.id, 'AMANHÃ')).toEqual(['Dora Lima']);
    expect((await ana('/api/producoes/designer-da-arte', { producao: novela.id, arte: 'AMANHÃ', designer: 'Dora Lima', entra: false })).status).toBe(403);
    expect(await daArte(novela.id, 'AMANHÃ')).toEqual(['Dora Lima']);
  });

  it('a lista das artes do card do quadro traz os designers de cada arte, os mesmos do card aberto, sem outra leitura', async () => {
    const { db, ana, achar } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const novela = await achar('Novela Sinfonia 20/12 SP');
    for (const designer of ['Ana Souza', 'Dora Lima']) expect((await ana('/api/producoes/designer-da-arte', { producao: novela.id, arte: 'HOJE', designer, entra: true })).status).toBe(200);
    const r = await ana('/api/producoes/designer-da-arte', { producao: novela.id, arte: 'DOMINGO', designer: 'Dora Lima', entra: true });
    expect(((await r.json()) as { producao: Card }).producao.artes.lista).toEqual([
      { nome: 'HOJE', feita: false, designers: ['Ana Souza', 'Dora Lima'] },
      { nome: 'AMANHÃ', feita: false },
      { nome: 'DOMINGO', feita: false, designers: ['Dora Lima'] },
    ]);
    expect((await achar('Novela Sinfonia 20/12 SP')).artes.lista?.map((a) => a.designers ?? [])).toEqual([['Ana Souza', 'Dora Lima'], [], ['Dora Lima']]);
  });

  it('o "+" do card no Entregue: quem entra fica como designer e o card continua no Entregue', async () => {
    const { db, ana, achar } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const jogo = await achar('Jogo Final 19/12 SP');
    expect(jogo.etapa).toBe('entregue');
    expect((await ana('/api/producoes/designer', { producao: jogo.id, designer: 'Ana Souza', entra: true })).status).toBe(200);
    const depois = await achar('Jogo Final 19/12 SP');
    expect(depois.designers).toEqual(['Dora Lima', 'Ana Souza']);
    expect(depois.etapa).toBe('entregue');
    expect(depois.artes.entregues).toBe(jogo.artes.entregues);
  });

  it('recusa a arte que não está na Produção e quem não é designer ativo', async () => {
    const { db, ana, achar } = await preparado();
    darPapel(db, 'ana@empresa.com', 'designer');
    const novela = await achar('Novela Sinfonia 20/12 SP');
    expect((await ana('/api/producoes/designer-da-arte', { producao: novela.id, arte: 'SEGUNDA', designer: 'Ana Souza', entra: true })).status).toBe(404);
    expect((await ana('/api/producoes/designer-da-arte', { producao: novela.id, arte: 'HOJE', designer: 'Zeca Inventado', entra: true })).status).toBe(404);
  });
});
