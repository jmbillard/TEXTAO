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

/* O Hoje do Administrador e do Convidado (#276): o bloco Pendências (as pessoas esperando o OK e o sistema), o "ver como"
   (o pedido com o cabeçalho vale com as permissões do papel visto, nunca uma a mais, e só o Administrador pede) e o No
   ar hoje do Convidado liberado. Trello e Teable de mentira; claquetes e pessoas inventadas. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const dm = (n: number) => new Date(Date.now() + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const CHEFE = 'chefe@empresa.com';
const ENV = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Card = { id: string; claquete: string; etapa: string };
type Inicio = { voce: { designer: string | null }; meus: Card[]; chegou: Card[]; panorama?: unknown; edicao?: unknown; roteiros?: unknown; pendencias?: { id: string; n: number; nomes: string[] }[]; noAr?: Card[] };

async function preparado({ semONomeDeDesigner = false, filaComErro = false } = {}) {
  const pedidosAoTrello: string[] = [];
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [
        registro('recHoje', { card_ID: card(1), claquete: `Novela Sinfonia ${dm(0)} SP`, status: '["PRODUZINDO"]', designers: '["Chefe Fictícia"]', artes: 'HOJE', data_entrada: ha(2), __last_modified_time: ha(2) }),
        registro('recHoje2', { card_ID: card(2), claquete: `Show da Noite ${dm(0)} SP`, artes: 'VINHETA', data_entrada: ha(1), __last_modified_time: ha(1) }),
        registro('recAmanha', { card_ID: card(3), claquete: `Jogo Final ${dm(1)} SP`, artes: 'HOJE', data_entrada: ha(1), __last_modified_time: ha(1) }),
      ],
      exibicoes: [],
      designers: semONomeDeDesigner ? [] : [registro('recDesChefe', { designer: 'Chefe Fictícia', email: CHEFE, designer_ID: 'membroChefe', status: 'ativo' })],
      atracoes: [],
    },
  });
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    pedidosAoTrello.push(`${init.method ?? 'GET'} ${new URL(endereco).pathname}`);
    return Response.json([]);
  };
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => {
    const cadastros = criarCadastros(env, { buscar: teable });
    return filaComErro ? { ...cadastros, estadoDaFila: () => { throw new Error('a fila não abriu'); } } : cadastros;
  }, trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar }) });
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
  const como = (email: string, verComo?: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...(verComo ? { 'x-ver-como': verComo } : {}), ...init.headers } });
  // o administrador entra (a chave-mestra); a Bia espera o OK; o Caio tem o OK, sem função
  await como(CHEFE)('/api/eu');
  for (const e of ['bia@empresa.com', 'caio@empresa.com']) {
    await como(e)('/api/eu');
    // nos testes, quem chega é Designer (tests/setup.ts): os dois voltam a Convidado
    darPapel(db, e, 'convidado');
  }
  db.prepare("UPDATE usuarios SET nome = 'Caio Prado', ok_por = ? WHERE email = 'caio@empresa.com'").run(CHEFE);
  return { db, como, pedidosAoTrello };
}

describe('o Hoje do Administrador (#276)', () => {
  it('o bloco Pendências traz quem espera o OK e quem tem o OK sem função; os blocos das coordenações vêm juntos', async () => {
    const { como } = await preparado();
    const h = (await (await como(CHEFE)('/api/inicio')).json()) as Inicio;
    // as listas das Pendências vêm antes (#597: as Produções sem atração destes cards fictícios)
    expect(h.pendencias?.filter((i) => i.id !== 'producoes').map((i) => [i.id, i.n, i.nomes])).toEqual([
      ['esperando', 1, ['Bia']],
      ['semfuncao', 1, ['Caio Prado']],
    ]);
    expect(h.panorama).toBeTruthy();
    expect(h.edicao).toBeTruthy();
    expect(h.noAr).toBeUndefined();
  });

  it('com a fila da cópia dando erro, o Hoje responde com o resto do bloco, sem a linha dos recusados', async () => {
    const { como } = await preparado({ filaComErro: true });
    const r = await como(CHEFE)('/api/inicio');
    expect(r.status).toBe(200);
    const h = (await r.json()) as Inicio;
    expect(h.pendencias?.filter((i) => i.id !== 'producoes').map((i) => i.id)).toEqual(['esperando', 'semfuncao']);
  });

  it('o /api/eu dá ao Administrador os papéis do "ver como", e a mais ninguém', async () => {
    const { db, como } = await preparado();
    const eu = (await (await como(CHEFE)('/api/eu')).json()) as { papeisParaVer?: { id: string; permissoes: string[] }[] };
    expect(eu.papeisParaVer?.map((p) => p.id)).toEqual(['designer', 'editor', 'redator', 'produtor', 'produtor-edicao', 'coordenador-de-promo', 'diretor-de-promo', 'coordenador-de-design', 'convidado']);
    darPapel(db, 'dora@empresa.com', 'produtor');
    const dora = (await (await como('dora@empresa.com')('/api/eu')).json()) as { papeisParaVer?: unknown };
    expect(dora.papeisParaVer).toBeUndefined();
  });
});

describe('o "ver como" (#276): só a visão muda, e o servidor confere', () => {
  it('vendo como Designer, o Hoje é o do Designer: sem o bloco Pendências e sem as coordenações', async () => {
    const { como } = await preparado();
    const h = (await (await como(CHEFE, 'designer')('/api/inicio')).json()) as Inicio;
    expect(h.voce.designer).toBe('Chefe Fictícia');
    expect(h.meus.map((c) => c.claquete)).toEqual([`Novela Sinfonia ${dm(0)} SP`]);
    expect(h.pendencias).toBeUndefined();
    expect(h.panorama).toBeUndefined();
    expect(h.edicao).toBeUndefined();
    expect(h.roteiros).toBeUndefined();
  });

  // #636 (SPEC-2): sem o nome de designer, o Chegou vem pela permissão do papel visto, nunca um "nada" que não contou
  it('vendo como Designer sem o nome de designer ligado, o Chegou traz as Produções sem designer', async () => {
    const { como } = await preparado({ semONomeDeDesigner: true });
    const h = (await (await como(CHEFE, 'designer')('/api/inicio')).json()) as Inicio;
    expect(h.voce.designer).toBeNull();
    expect(h.meus).toEqual([]);
    expect(h.chegou.map((c) => c.claquete).sort()).toEqual([`Jogo Final ${dm(1)} SP`, `Show da Noite ${dm(0)} SP`].sort());
  });

  it('vendo como Convidado, só o No ar hoje; vendo como Editor, nada da arte', async () => {
    const { como } = await preparado();
    const convidado = (await (await como(CHEFE, 'convidado')('/api/inicio')).json()) as Inicio;
    expect(convidado.noAr?.map((c) => c.claquete).sort()).toEqual([`Novela Sinfonia ${dm(0)} SP`, `Show da Noite ${dm(0)} SP`].sort());
    expect([convidado.meus, convidado.chegou, convidado.pendencias]).toEqual([[], [], undefined]);
    const editor = (await (await como(CHEFE, 'editor')('/api/inicio')).json()) as Inicio;
    expect([editor.voce.designer, editor.meus, editor.pendencias, editor.noAr]).toEqual([null, [], undefined, undefined]);
  });

  it('as ações também: vendo como Convidado, o Administrador não mexe nas Produções nem na Configuração', async () => {
    const { como, db } = await preparado();
    const id = (db.prepare('SELECT id FROM producoes WHERE claquete LIKE ?').get('Show da Noite%') as { id: string }).id;
    const pegar = await como(CHEFE, 'convidado')('/api/producoes/etapa', { method: 'POST', body: JSON.stringify({ producao: id, etapa: 'produzindo' }) });
    expect(pegar.status).toBe(403);
    expect((await como(CHEFE, 'designer')('/api/configuracao/papeis')).status).toBe(403);
    // sem o cabeçalho (ao sair do "ver como"), tudo de volta
    expect((await como(CHEFE)('/api/configuracao/papeis')).status).toBe(200);
    // o /api/eu sempre responde com as permissões de verdade
    const eu = (await (await como(CHEFE, 'convidado')('/api/eu')).json()) as { permissoes: string[] };
    expect(eu.permissoes).toContain('configuracao');
  });

  it('só o Administrador pede, e o papel tem de existir', async () => {
    const { db, como } = await preparado();
    darPapel(db, 'dora@empresa.com', 'produtor');
    expect((await como('dora@empresa.com', 'designer')('/api/inicio')).status).toBe(403);
    expect((await como(CHEFE, 'sumiu')('/api/inicio')).status).toBe(400);
  });
});

describe('o Convidado (#276)', () => {
  it('o liberado lê o No ar hoje (as que vão ao ar hoje); o sem OK é recusado (fica na tela de espera)', async () => {
    const { como } = await preparado();
    const caio = (await (await como('caio@empresa.com')('/api/inicio')).json()) as Inicio;
    expect(caio.noAr?.map((c) => c.claquete).sort()).toEqual([`Novela Sinfonia ${dm(0)} SP`, `Show da Noite ${dm(0)} SP`].sort());
    expect(caio.pendencias).toBeUndefined();
    expect((await como('bia@empresa.com')('/api/inicio')).status).toBe(403);
  });
});
