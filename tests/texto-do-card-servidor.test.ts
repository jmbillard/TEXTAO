// @vitest-environment node
/* #408 (a C do #409): o texto do roteiro no card aberto. A rota lê o documento de agora e a versão guardada mais nova
   (#512: só ela; a lista inteira é a da revisão); sem roteiro ligado, { roteiro: null }. #487 (ADR 0014): as artes mudadas (o riscado) saíram; o legado
   guardado fica onde está e não é lido.
   Teable e Trello de mentira; nomes e ids inventados. */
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
import { fraseDaVersao } from '../src/modelo/versoesDoTexto';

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
  return { chefe, id, db, base };
}


const marca = (t: string, id: string) => ({ type: 'text', text: t, marks: [{ type: 'arte', attrs: { id, subtipo: '', grupo: null, obs: '', sugerido: false } }] });
const doc = (fala: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: `LOC: ${fala} ` }, marca('UM', 'a1')] }] });

describe('o texto do roteiro no card aberto (#408)', () => {
  it('o documento de agora e só a versão mais nova (#512); o riscado guardado (legado) não volta (#487)', async () => {
    const { chefe, id, db, base } = await preparado([]);
    const p = await id();
    expect(await (await chefe(`/api/producoes/texto?producao=${p}`)).json()).toEqual({ roteiro: null });
    const meta = { claquete: 'Premio Fict 2026 SP', titulo: '', programa: '', tipoPrograma: 'outro', dataExibicao: '2026-12-05', capitulo: null, edicao: '', praca: 'SP', redator: 'Bia Ficticia', editor: '', locutor: '', selo: '', duracaoAlvoSeg: null, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
    const guardar = (fala: string, marco?: string) => fetch(`${base}/api/roteiros/rotFict`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: 'rotFict', meta, doc: doc(fala), revisao: 1, criadoEm: ha(1), atualizadoEm: new Date().toISOString() }, nArtes: 1, ...(marco ? { marco } : {}) }), headers: { 'cf-access-authenticated-user-email': 'chefe@empresa.com', 'content-type': 'application/json' } });
    expect((await guardar('PRIMEIRA')).ok).toBe(true);
    expect((await guardar('SEGUNDA', 'exportou')).ok).toBe(true);
    db.prepare('UPDATE producoes SET roteiro_id = ?, artes_mudadas = ? WHERE id = ?').run('rotFict', JSON.stringify([{ arte: 'UM', antes: 'UNO', deOnde: 'lista', quem: 'Chefe Ficticio', quando: ha(0.1) }]), p);
    const t = await (await chefe(`/api/producoes/texto?producao=${p}`)).json();
    expect(t.roteiro).toBe('rotFict');
    expect(JSON.stringify(t.doc)).toContain('SEGUNDA');
    expect(t.versao).toEqual({ n: 2, criadoEm: expect.any(String), por: { nome: expect.any(String), email: 'chefe@empresa.com' }, motivo: 'exportou' });
    expect(t.versoes).toBeUndefined();
    // a lista inteira continua na rota da revisão; #417: o roteiro subido (não escrito no PROMeiro): a primeira versão é
    // de quem subiu
    const lista = await (await chefe('/api/roteiros/rotFict/versoes')).json();
    expect(lista.map((v: { n: number; motivo: string }) => [v.n, v.motivo])).toEqual([[2, 'exportou'], [1, 'criação']]);
    expect(t.versao).toEqual(lista[0]);
    expect(fraseDaVersao(lista[1])).toMatch(/ subiu o roteiro$/);
    // #487: o legado (o riscado e a marca "mudou" guardados) para de aparecer, sem migração: os dados ficam
    expect(t.mudadas).toBeUndefined();
    expect(JSON.parse(db.prepare('SELECT artes_mudadas FROM producoes WHERE id = ?').get(p).artes_mudadas)).toHaveLength(1);
    // #512 (a regra do #401): a "edição" guardada com o texto igual ao da anterior não é a mais nova da lista; o card
    // mostra a mesma que a revisão põe no topo
    const guardada = db.prepare('SELECT meta, doc FROM versoes WHERE roteiro_id = ? AND n = 2').get('rotFict');
    db.prepare("INSERT INTO versoes (roteiro_id, n, criado_em, por_email, por_nome, motivo, meta, doc) VALUES ('rotFict', 3, ?, 'chefe@empresa.com', 'Chefe Ficticio', 'edição', ?, ?)").run(ha(0), guardada.meta, guardada.doc);
    const depois = await (await chefe(`/api/producoes/texto?producao=${p}`)).json();
    const listaDepois = await (await chefe('/api/roteiros/rotFict/versoes')).json();
    expect(listaDepois.map((v: { n: number }) => v.n)).toEqual([2, 1]);
    expect(depois.versao).toEqual(listaDepois[0]);
    // o que alguém escreveu na versão que saiu do lugar fica na lista, mas não é o texto do card
    db.prepare("INSERT INTO versoes (roteiro_id, n, criado_em, por_email, por_nome, motivo, meta, doc) VALUES ('rotFict', 4, ?, 'chefe@empresa.com', 'Chefe Ficticio', 'escreveu na versão anterior', ?, ?)").run(ha(0), guardada.meta, JSON.stringify(doc('A ANTERIOR')));
    expect((await (await chefe(`/api/producoes/texto?producao=${p}`)).json()).versao).toEqual(listaDepois[0]);
    expect((await (await chefe('/api/roteiros/rotFict/versoes')).json())[0].n).toBe(4);
  });
});
