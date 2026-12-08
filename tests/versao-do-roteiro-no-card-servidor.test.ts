// @vitest-environment node
/* #508: a versão do roteiro no card. Tudo que muda a letra e a versão do roteiro ligado ao card (a versão nova, a
   resposta da liberação corrigida) vai para a linha do tempo do card, com quem e quando; exportar sem mudar o texto não
   guarda cópia nem muda a versão. Teable e Trello de mentira; nomes e ids inventados. */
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
import { corrigirLiberacao } from '../src/modelo/letraEVersao';
import { linhaDoTempoDaProducaoAberta } from '../src/modelo/linhaDoTempo';
import type { Meta } from '../src/modelo/tipos';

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

async function preparado(designers: string[], outras: ReturnType<typeof registro>[] = []) {
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [registro('recUm', { card_ID: CARD, claquete: 'Festival Fict 2027 SP', praca: 'SP', designers: JSON.stringify(designers), artes: 'UM | DOIS', data_entrada: ha(2), __last_modified_time: ha(2) }), ...outras],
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


const doc = (fala: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: `LOC: ${fala}` }] }] });

describe('#508: a versão do roteiro no card', () => {
  it('a letra e a versão que mudam no roteiro ligado vão para a linha do tempo do card, com quem; exportar não muda a versão', async () => {
    const { chefe, id, db, base } = await preparado([]);
    const p = await id();
    const meta = { claquete: 'Festival Fict 2027 SP', titulo: '', programa: '', tipoPrograma: 'outro', dataExibicao: '2026-12-05', capitulo: null, edicao: '', praca: 'SP', redator: 'Bia Ficticia', editor: '', locutor: '', selo: '', duracaoAlvoSeg: null, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' } as unknown as Meta;
    const guardar = (m: Meta, fala: string, marco?: string) => fetch(`${base}/api/roteiros/rotFict`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: 'rotFict', meta: m, doc: doc(fala), revisao: 1, criadoEm: ha(1), atualizadoEm: new Date().toISOString() }, nArtes: 0, ...(marco ? { marco } : {}) }), headers: { 'cf-access-authenticated-user-email': 'chefe@empresa.com', 'content-type': 'application/json' } });
    expect((await guardar(meta, 'UM')).ok).toBe(true);
    db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run('rotFict', p);
    const aberta = async () => (await (await chefe(`/api/producoes/aberta?producao=${p}`)).json()) as { eventos: Parameters<typeof linhaDoTempoDaProducaoAberta>[0]['eventos']; roteiro: { versao: number } };
    const frases = async () => linhaDoTempoDaProducaoAberta(await aberta()).map((i) => i.texto);
    // a versão nova que ficou com o card (a anterior, A V1, não liberada): a V2
    const v2 = { ...meta, versao: 2, substituiu: { letra: 'A', versao: 1, liberada: false } } as Meta;
    expect((await guardar(v2, 'UM')).ok).toBe(true);
    expect(await frases()).toContain('Chefe Ficticio passou o roteiro para a V2');
    // exportar sem mudar o texto: nem cópia nova, nem versão
    expect((await guardar(v2, 'UM', 'exportou')).ok).toBe(true);
    const lista = await (await chefe('/api/roteiros/rotFict/versoes')).json();
    expect(lista.map((v: { motivo: string }) => v.motivo)).toEqual(['criação']);
    expect((await aberta()).roteiro.versao).toBe(2);
    // a resposta "já foi liberada?" corrigida: a letra B
    expect((await guardar(corrigirLiberacao(v2, true), 'UM')).ok).toBe(true);
    expect(await frases()).toContain('Chefe Ficticio corrigiu a versão do roteiro: V2 → B');
    // a mesma versão guardada de novo não anota nada
    const antes = (await aberta()).eventos.length;
    expect((await guardar(corrigirLiberacao(v2, true), 'DOIS')).ok).toBe(true);
    expect((await aberta()).eventos.length).toBe(antes);
  });

  /** O roteiro respondido na Fila como "é v2" do card que já estava na produção, mandado ao Trello. */
  async function eV2(base: string, chefe: Awaited<ReturnType<typeof preparado>>['chefe'], comVelho: (rot: string) => void) {
    const meta = { claquete: 'Festival Fict 2027 SP', titulo: '', programa: '', tipoPrograma: 'outro', dataExibicao: '2026-12-05', capitulo: null, edicao: '', praca: 'SP', redator: 'Bia Ficticia', editor: '', locutor: '', selo: '', duracaoAlvoSeg: null, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' } as unknown as Meta;
    const guardar = (rot: string, m: Meta, fala: string) => fetch(`${base}/api/roteiros/${rot}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id: rot, meta: m, doc: doc(fala), revisao: 1, criadoEm: ha(1), atualizadoEm: new Date().toISOString() }, nArtes: 1 }), headers: { 'cf-access-authenticated-user-email': 'chefe@empresa.com', 'content-type': 'application/json' } });
    // o roteiro que já estava no card (A V1)
    expect((await guardar('rotVelho', meta, 'UM')).ok).toBe(true);
    comVelho('rotVelho');
    const v2 = { ...meta, v2De: { card: CARD, url: `https://trello.com/c/${CARD}`, registro: 'recUm' } } as Meta;
    expect((await guardar('rotNovo', v2, 'UM DOIS')).ok).toBe(true);
    expect((await chefe('/api/roteiros/rotNovo/trello', { artes: ['UM', 'DOIS'], texto: 'LOC: UM DOIS' })).status).toBe(200);
  }
  const roteiroDa = (db: { prepare: (sql: string) => { get: (id: string) => unknown } }, p: string) => (db.prepare('SELECT roteiro_id FROM producoes WHERE id = ?').get(p) as { roteiro_id: string | null }).roteiro_id;

  it('#515: a resposta "é v2" passa só a Produção do card para o roteiro novo e anota a versão na linha do tempo do card', async () => {
    const OUTRO = 'c0ffee000000000000000002';
    const { chefe, db, base } = await preparado([], [registro('recDois', { card_ID: OUTRO, claquete: 'Festival Fict 2027 RJ', praca: 'RJ', designers: '[]', artes: 'UM', data_entrada: ha(2), __last_modified_time: ha(2) })]);
    const doCard = (card: string) => (db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(card) as { id: string }).id;
    const [p, outra] = [doCard(CARD), doCard(OUTRO)];
    // as duas Produções (dois cards) são do roteiro de antes; o "é v2" é do card de SP
    await eV2(base, chefe, (rot) => db.prepare('UPDATE producoes SET roteiro_id = ?').run(rot));
    expect([roteiroDa(db, p), roteiroDa(db, outra)]).toEqual(['rotNovo', 'rotVelho']);
    const aberta = (await (await chefe(`/api/producoes/aberta?producao=${p}`)).json()) as { eventos: Parameters<typeof linhaDoTempoDaProducaoAberta>[0]['eventos']; roteiro: { versao: number } };
    expect(aberta.roteiro.versao).toBe(2);
    expect(linhaDoTempoDaProducaoAberta(aberta).map((i) => i.texto)).toContain('Chefe Ficticio passou o roteiro para a V2');
  });

  it('#515: no "é v2" do card cuja Produção não tinha roteiro, ela liga ao roteiro novo e a versão vai para a linha do tempo', async () => {
    const { chefe, id, db, base } = await preparado([]);
    const p = await id();
    await eV2(base, chefe, () => {});
    expect(roteiroDa(db, p)).toBe('rotNovo');
    const aberta = (await (await chefe(`/api/producoes/aberta?producao=${p}`)).json()) as { eventos: Parameters<typeof linhaDoTempoDaProducaoAberta>[0]['eventos'] };
    expect(linhaDoTempoDaProducaoAberta(aberta).map((i) => i.texto)).toContain('Chefe Ficticio passou o roteiro para a V2');
  });
});
