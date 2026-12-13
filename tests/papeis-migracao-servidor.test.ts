// @vitest-environment node
import { createServer } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { QUEM_CHEGA } from '../servidor/papeis.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';

/* A migração para os papéis (#203), rota a rota: um banco como o de antes (os administradores salvos na tela, a
   coordenação marcada nos Cadastros, os designers, redatores e editores do Teable pelo e-mail e quem só tinha entrado)
   sobe no PROMeiro com os papéis, e cada pessoa antiga responde nas rotas como antes. As únicas diferenças são as
   decididas: a coordenação de antes vira o Produtor da edição (#215: o Editor, e mais a pauta, as ilhas, escrever nos
   roteiros da equipe e os roteiros de todos), o administrador pode tudo, quem estava em duas tabelas
   fica só com o OK (vê tudo, sem mexer) para o administrador escolher, e quem não era nada vira Convidado sem OK (só a
   tela de espera). Depois, o Teable não é mais lido para os papéis. Nomes e e-mails inventados. */

const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', designers: 'designers_pg', atracoes: 'atracoes_pg', redatores: 'redatores_pg', editores: 'editores_pg' };
const ENV = { CADASTRO_ADMINS: 'mestra@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };

const ADM = 'adm@empresa.com'; // administrador salvo na tela (ADMINISTRADORES)
const COORD = 'coord@empresa.com'; // marcado na coordenação (e editor no cadastro: fica Produtor da edição)
const DES = 'des@empresa.com'; // designer na tabela designers
const RED = 'red@empresa.com'; // redator no cadastro
const EDI = 'edi@empresa.com'; // editor no cadastro
const NADA = 'nada@empresa.com'; // só tinha entrado no PROMeiro
const DUPLO = 'duplo@empresa.com'; // designer e redator: na troca, só o OK

/** O que cada pessoa antiga podia em cada rota, pelas regras de antes do #203 (o levantamento das checagens). */
type Rota = { nome: string; pedir: (como: Como) => Promise<Response>; antes: string[] };
type Como = (caminho: string, init?: RequestInit) => Promise<Response>;
const DIA = '2026-12-04';
const json = (corpo: unknown, method = 'POST') => ({ method, body: JSON.stringify(corpo) });
const TODOS = [ADM, COORD, DES, RED, EDI, NADA];
let n = 0;
const ROTAS: Rota[] = [
  { nome: 'ver a fila', pedir: (c) => c('/api/roteiros'), antes: TODOS },
  { nome: 'subir um roteiro na fila', pedir: (c) => c(`/api/roteiros/mig-${++n}`, json({ roteiro: { meta: { claquete: '' }, doc: { type: 'doc', content: [] } } }, 'PUT')), antes: TODOS },
  { nome: 'cadastrar uma key ignorada', pedir: (c) => c('/api/cadastros/ignorar', json({ key: `KEY${++n}` })), antes: TODOS },
  { nome: 'criar uma campanha', pedir: (c) => c('/api/campanhas', json({ nome: `Campanha ${++n}` })), antes: [ADM, COORD, DES, RED] },
  { nome: 'começar um Roteiro', pedir: (c) => c('/api/roteiros-escritos', json({ titulo: `Novo ${++n}` })), antes: [ADM, COORD, RED] },
  { nome: 'cadastrar uma ilha', pedir: (c) => c('/api/cadastros/ilhas', json({ tipo: 'AVID', numero: String(10 + ++n) })), antes: [ADM, COORD] },
  { nome: 'montar a pauta', pedir: (c) => c(`/api/montar-pauta?dia=${DIA}`), antes: [COORD] },
  { nome: 'ver os roteiros de todos', pedir: (c) => c('/api/meus-roteiros?area=redator&de=todos'), antes: [ADM] },
  { nome: 'ver as Produções inteiras', pedir: (c) => c('/api/producoes'), antes: [ADM] },
  { nome: 'as Pessoas da Configuração', pedir: (c) => c('/api/configuracao/pessoas'), antes: [ADM] },
  { nome: 'o Andamento', pedir: (c) => c('/api/andamento-do-projeto'), antes: [ADM] },
];
/** As diferenças decididas pelo usuário: a coordenação vira o Produtor da edição (#215: o Editor, e mais; sem começar
    um Roteiro, que é do Redator, e com os roteiros de todos; as campanhas voltaram com o #218), o administrador pode
    tudo e quem não era nada vira Convidado sem OK. */
const DEPOIS: Record<string, string[]> = {
  'começar um Roteiro': [ADM, RED],
  'montar a pauta': [ADM, COORD],
  // a equipe de arte lê os roteiros de todos (a aba Todos dos Roteiros)
  'ver os roteiros de todos': [ADM, COORD, DES, DUPLO],
};
const depois = (r: Rota) => (DEPOIS[r.nome] ?? r.antes).filter((e) => e !== NADA);

describe('a migração para os papéis (#203), rota a rota', () => {
  let base = '';
  let fechar: () => Promise<void>;
  let teable: ReturnType<typeof teableFalso>;
  // a tabela de editores do Teable falso (o mesmo array: o teste acrescenta quem chega depois)
  const editores = [registro('recEdi', { editor: 'Edu Editor', email: EDI }), registro('recCoord', { editor: 'Cora Coord', email: COORD })];
  let banco: { prepare: (sql: string) => { get: (...a: unknown[]) => unknown } };
  const como = (email: string): Como => (caminho, init = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });

  beforeAll(async () => {
    QUEM_CHEGA.papel = 'convidado';
    const db = abrirBanco(':memory:');
    banco = db;
    // o banco de antes: o administrador salvo na tela, a coordenação marcada e quem só tinha entrado
    db.exec('CREATE TABLE IF NOT EXISTS configuracao (nome TEXT PRIMARY KEY, valor TEXT NOT NULL, por TEXT, em TEXT NOT NULL)');
    db.prepare('INSERT INTO configuracao (nome, valor, por, em) VALUES (?, ?, ?, ?)').run('ADMINISTRADORES', JSON.stringify([ADM]), 'mestra@empresa.com', new Date().toISOString());
    db.exec('CREATE TABLE IF NOT EXISTS coordenacao (email TEXT PRIMARY KEY, por TEXT, em TEXT NOT NULL)');
    db.prepare('INSERT INTO coordenacao (email, por, em) VALUES (?, ?, ?)').run(COORD, ADM, new Date().toISOString());
    db.prepare('INSERT INTO usuarios (email, nome, visto_em) VALUES (?, ?, ?)').run(NADA, 'Nadia Nada', new Date().toISOString());
    teable = teableFalso(NOMES, {
      registros: {
        designers: [registro('recDes', { designer: 'Dora Designer', email: DES, status: 'ativo' }), registro('recDuplo', { designer: 'Duda Dupla', email: DUPLO, status: 'ativo' })],
        redatores: [registro('recRed', { redator: 'Rui Redator', email: RED }), registro('recDuplo2', { redator: 'Duda Dupla', email: DUPLO })],
        editores,
        ARTE_producao: [],
        atracoes: [],
      },
    });
    const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }) });
    const servidor = createServer(app);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    fechar = async () => {
      await app.fechar();
      await new Promise<void>((ok) => servidor.close(() => ok()));
    };
    await app.tabelasProntas;
    await app.pessoasProntas;
    await app.papeisProntos;
  });
  afterAll(async () => {
    QUEM_CHEGA.papel = 'designer';
    await fechar();
  });

  it('a semeadura dá a cada pessoa antiga o papel de antes', async () => {
    const papel = async (e: string) => (await (await como(e)('/api/eu')).json()).papel.id;
    expect(await Promise.all(TODOS.map(papel))).toEqual(['admin', 'produtor-edicao', 'designer', 'redator', 'editor', 'convidado']);
    expect(await papel('mestra@empresa.com')).toBe('admin');
  });

  for (const r of ROTAS)
    it(`${r.nome}: cada papel antigo responde como antes (fora as diferenças decididas)`, async () => {
      for (const e of TODOS) {
        const status = (await r.pedir(como(e))).status;
        const podia = r.antes.includes(e);
        const pode = depois(r).includes(e);
        expect(status === 403 || status === 401, `${r.nome} · ${e}: antes ${podia ? 'podia' : 'não podia'}, agora ${status}`).toBe(!pode);
      }
    });

  it('as áreas de antes continuam: o redator na Redator, o editor na Editor, o administrador nas três', async () => {
    const areas = async (e: string) => (await (await como(e)('/api/eu')).json()).areas;
    expect(await areas(ADM)).toEqual(['designer', 'redator', 'editor']);
    expect(await areas(RED)).toEqual(['designer', 'redator']);
    expect(await areas(EDI)).toEqual(['designer', 'editor']);
    expect(await areas(DES)).toEqual(['designer']);
  });

  it('quem não era nada é Convidado sem OK: só o /api/eu responde, e ele aparece esperando o administrador; a coordenação e os admins de antes saem do banco', async () => {
    const eu = await (await como(NADA)('/api/eu')).json();
    expect(eu).toMatchObject({ papel: { id: 'convidado' }, permissoes: [], ok: false, areas: [] });
    expect((await como(NADA)('/api/roteiros')).status).toBe(403);
    expect((await (await como(NADA)('/api/roteiros')).json()).convidado).toBe(true);
    const pessoas = await (await como(ADM)('/api/configuracao/pessoas')).json();
    expect(pessoas.pessoas.find((p: { email: string }) => p.email === NADA)).toMatchObject({ grupo: 'esperando', nome: 'Nadia Nada' });
    // quem é quem fica numa tabela só: a da coordenação e os administradores salvos de antes saem
    expect(banco.prepare("SELECT name FROM sqlite_master WHERE name = 'coordenacao'").get()).toBeUndefined();
    expect(banco.prepare("SELECT valor FROM configuracao WHERE nome = 'ADMINISTRADORES'").get()).toBeUndefined();
  });

  it('quem estava em duas tabelas ganha só o OK (vê, sem mexer) e aparece "escolha o papel", com a dica', async () => {
    const duplo = como(DUPLO);
    expect(await (await duplo('/api/eu')).json()).toMatchObject({ papel: { id: 'convidado' }, permissoes: ['ver'], ok: true });
    expect((await duplo('/api/roteiros')).status).toBe(200);
    expect((await duplo('/api/campanhas', json({ nome: 'Do Duplo' }))).status).toBe(403);
    const pessoas = await (await como(ADM)('/api/configuracao/pessoas')).json();
    expect(pessoas.pessoas.find((p: { email: string }) => p.email === DUPLO)).toMatchObject({ grupo: 'comOk', dica: 'designer e redator no Teable' });
  });

  it('depois da semeadura, o Teable não é mais lido para os papéis: quem chega nas tabelas espera como todo mundo', async () => {
    editores.push(registro('recNovo', { editor: 'Nina Nova', email: 'nina@empresa.com' }));
    editores.splice(0, 1); // e o Edu sai da tabela: nada muda no PROMeiro
    await como(ADM)('/api/cadastros?renovar=1');
    const nina = como('nina@empresa.com');
    expect(await (await nina('/api/eu')).json()).toMatchObject({ papel: { id: 'convidado' }, permissoes: [], ok: false });
    expect((await nina('/api/roteiros')).status).toBe(403);
    expect((await (await como(EDI)('/api/eu')).json()).papel.id).toBe('editor');
    // o administrador dá a função com um clique
    const pessoas = await (await como(ADM)('/api/configuracao/pessoas', json({ acao: 'papel', email: 'nina@empresa.com', papel: 'editor' }))).json();
    expect(pessoas.pessoas.find((p: { email: string }) => p.email === 'nina@empresa.com')).toMatchObject({ grupo: 'comPapel', papel: 'editor' });
    expect((await nina('/api/roteiros/mig-nina', json({ roteiro: { meta: { claquete: '' }, doc: { type: 'doc', content: [] } } }, 'PUT'))).status).toBe(200);
  });

  it('adicionar alguém antes de entrar: quando entra, já cai com o papel e as praças', async () => {
    const adm = como(ADM);
    const p = await (await adm('/api/configuracao/pessoas', json({ acao: 'adicionar', email: 'Pri@Empresa.com', nome: 'Pri Produtora', papel: 'produtor', pracas: ['SP'] }))).json();
    expect(p.pessoas.find((x: { email: string }) => x.email === 'pri@empresa.com')).toMatchObject({ papel: 'produtor', pracas: ['SP'], entrouEm: '', nome: 'Pri Produtora' });
    expect(await (await como('pri@empresa.com')('/api/eu')).json()).toMatchObject({ papel: { id: 'produtor' }, minhasPracas: ['SP'] });
    // e só com o OK
    await adm('/api/configuracao/pessoas', json({ acao: 'adicionar', email: 'olho@empresa.com', ok: true }));
    expect((await (await como('olho@empresa.com')('/api/eu')).json()).permissoes).toEqual(['ver']);
  });

  it('o OK à mão e o ignorar, para quem espera', async () => {
    const adm = como(ADM);
    await como('outro@empresa.com')('/api/eu');
    let p = await (await adm('/api/configuracao/pessoas', json({ acao: 'ignorarPessoa', email: 'outro@empresa.com' }))).json();
    expect(p.pessoas.find((x: { email: string }) => x.email === 'outro@empresa.com').grupo).toBe('ignorada');
    p = await (await adm('/api/configuracao/pessoas', json({ acao: 'ok', email: 'outro@empresa.com' }))).json();
    expect(p.pessoas.find((x: { email: string }) => x.email === 'outro@empresa.com').grupo).toBe('comOk');
    expect((await como('outro@empresa.com')('/api/roteiros')).status).toBe(200);
  });

  it('o administrador nunca se tranca fora: não muda o próprio papel, a chave-mestra fica e sempre sobra um', async () => {
    const adm = como(ADM);
    const r = await adm('/api/configuracao/pessoas', json({ acao: 'papel', email: ADM, papel: 'designer' }));
    expect(r.status).toBe(422);
    expect((await adm('/api/configuracao/pessoas', json({ acao: 'papel', email: 'mestra@empresa.com', papel: 'designer' }))).status).toBe(422);
    // o administrador não perde a Configuração
    expect((await adm('/api/configuracao/papeis', json({ acao: 'permissao', papel: 'admin', permissao: 'configuracao', liga: false }))).status).toBe(422);
    expect((await adm('/api/configuracao/papeis', json({ acao: 'apagar', papel: 'admin' }))).status).toBe(422);
  });

  it('os papéis na Configuração: criar, renomear, mudar a permissão (vale na hora) e apagar', async () => {
    const adm = como(ADM);
    const criado = await (await adm('/api/configuracao/papeis', json({ acao: 'criar', nome: 'Designer 4', permissoes: ['ver', 'revisar'] }))).json();
    expect(criado.papel).toMatchObject({ id: 'designer-4', nome: 'Designer 4', permissoes: ['ver', 'revisar'] });
    await adm('/api/configuracao/pessoas', json({ acao: 'papel', email: 'quatro@empresa.com', papel: 'designer-4' }));
    const quatro = como('quatro@empresa.com');
    expect((await quatro('/api/campanhas', json({ nome: 'Do Quatro' }))).status).toBe(403);
    await adm('/api/configuracao/papeis', json({ acao: 'permissao', papel: 'designer-4', permissao: 'campanhas', liga: true }));
    expect((await quatro('/api/campanhas', json({ nome: 'Do Quatro' }))).status).toBe(201);
    expect((await (await adm('/api/configuracao/papeis', json({ acao: 'renomear', papel: 'designer-4', nome: 'Arte 4' }))).json()).papel.nome).toBe('Arte 4');
    expect((await (await quatro('/api/eu')).json()).papel).toEqual({ id: 'designer-4', nome: 'Arte 4' });
    // quem não é administrador não mexe nos papéis
    expect((await como(COORD)('/api/configuracao/papeis')).status).toBe(403);
    const apagado = await (await adm('/api/configuracao/papeis', json({ acao: 'apagar', papel: 'designer-4' }))).json();
    expect(apagado.papeis.map((p: { id: string }) => p.id)).not.toContain('designer-4');
    expect((await (await quatro('/api/eu')).json()).papel.id).toBe('convidado');
    // tudo no histórico da Configuração
    const historico = await (await adm('/api/configuracao/historico')).json();
    const oque = historico.entradas.flatMap((e: { linhas: { oque: string }[] }) => e.linhas.map((l) => l.oque));
    expect(oque).toEqual(expect.arrayContaining(['Papéis · Designer 4', 'Papéis · nome', 'Papéis · Arte 4']));
  });
  it('o Redator não se mistura (#326): a rota recusa Redator + Editor e Redator + Designer, e o papel misturado de antes não se dá', async () => {
    const adm = como(ADM);
    const r = await adm('/api/configuracao/papeis', json({ acao: 'criar', nome: 'Redação e edição', permissoes: ['ver', 'escrever', 'editar'] }));
    expect(r.status).toBe(422);
    expect((await r.json()).erro).toMatch(/Redator e Editor/);
    expect((await adm('/api/configuracao/papeis', json({ acao: 'permissao', papel: 'redator', permissao: 'producoes', liga: true }))).status).toBe(422);
    expect((await adm('/api/configuracao/papeis', json({ acao: 'permissao', papel: 'designer', permissao: 'escrever', liga: true }))).status).toBe(422);
    expect((await adm('/api/configuracao/papeis', json({ acao: 'base', papel: 'redator', base: 'editor' }))).status).toBe(422);
    const papeis = (await (await adm('/api/configuracao/papeis')).json()).papeis;
    expect(papeis.find((p: { id: string }) => p.id === 'redator').permissoes).not.toEqual(expect.arrayContaining(['editar']));
  });
  it('o papel de base (#215): "tudo do Editor, e mais", recusa a volta e a que vem da base, e fica no histórico', async () => {
    const adm = como(ADM);
    const criado = await (await adm('/api/configuracao/papeis', json({ acao: 'criar', nome: 'Editor chefe', permissoes: ['ver'] }))).json();
    const r = await (await adm('/api/configuracao/papeis', json({ acao: 'base', papel: criado.papel.id, base: 'editor' }))).json();
    expect(r.papel).toMatchObject({ herda: 'editor', proprias: [] });
    expect(r.papel.herdadas).toContain('editar');
    expect((await adm('/api/configuracao/papeis', json({ acao: 'base', papel: 'editor', base: criado.papel.id }))).status).toBe(422);
    expect((await adm('/api/configuracao/papeis', json({ acao: 'permissao', papel: criado.papel.id, permissao: 'editar', liga: false }))).status).toBe(422);
    await adm('/api/configuracao/papeis', json({ acao: 'permissao', papel: criado.papel.id, permissao: 'pauta', liga: true }));
    await adm('/api/configuracao/pessoas', json({ acao: 'papel', email: 'chefe@empresa.com', papel: criado.papel.id }));
    expect((await (await como('chefe@empresa.com')('/api/eu')).json()).permissoes).toEqual(expect.arrayContaining(['editar', 'pauta']));
    // os dois Produtores nascem protegidos, e o da edição é a coordenação dos Editores
    const todos = (await (await adm('/api/configuracao/papeis')).json()).papeis;
    expect(todos.filter((p: { fixo: boolean }) => p.fixo).map((p: { id: string }) => p.id)).toEqual(['admin', 'produtor-edicao', 'produtor', 'convidado']);
    expect((await adm('/api/configuracao/papeis', json({ acao: 'apagar', papel: 'produtor-edicao' }))).status).toBe(422);
    expect((await (await adm('/api/cadastros')).json()).coordenacao).toEqual([COORD]);
    const historico = await (await adm('/api/configuracao/historico')).json();
    const linhas = historico.entradas.flatMap((e: { linhas: { oque: string; antes: string; depois: string }[] }) => e.linhas);
    expect(linhas).toContainEqual(expect.objectContaining({ oque: 'Papéis · Editor chefe · papel de base', antes: 'sem base', depois: 'tudo do Editor, e mais' }));
  });
});
