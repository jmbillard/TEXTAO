// @vitest-environment node
import { createServer, type Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { SEM_LIGACAO } from '../servidor/etapa-da-producao.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';

/* Os designers no cadastro do PROMeiro (#423, ADR 0013): sem nenhuma variável do Teable, o administrador cadastra o
   designer com o e-mail do login, e o "Pegar" funciona; a chave d'O Padeiro se liga a esse designer; as novidades das
   Pessoas comparam as Produções do PROMeiro com o cadastro. Com o Teable (falso) conectado, cada mudança vai para a
   tabela designers de lá. Nomes, e-mails e ids inventados. */

const CHEFE = 'chefe@exemplo.com';
const LUNA = 'luna@exemplo.com';

let fechar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await fechar?.();
  fechar = null;
});

async function subir({ env = {} as Record<string, unknown>, db = abrirBanco(':memory:'), teable = null as null | ((...a: unknown[]) => unknown) } = {}) {
  const app = criarApp({ db, env: { CADASTRO_ADMINS: CHEFE, ...env }, ...(teable ? { buscarNoTeable: teable, abrirPg: (teable as unknown as { abrirPg: unknown }).abrirPg } : {}), agendar: () => ({ unref() {} }) });
  await app.tabelasProntas;
  await app.pessoasProntas;
  const servidor: Server = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  fechar = async () => {
    await new Promise<void>((ok) => servidor.close(() => ok()));
    await app.fechar();
  };
  const como = (email: string) => (caminho: string, corpo?: unknown, method = corpo === undefined ? 'GET' : 'POST') =>
    fetch(base + caminho, { method, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }) });
  const padeiro = (caminho: string, corpo?: unknown, chave = '') =>
    fetch(base + caminho, { method: corpo === undefined ? 'GET' : 'POST', headers: { 'content-type': 'application/json', ...(chave ? { 'x-chave-do-padeiro': chave } : {}) }, ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }) });
  return { db, chefe: como(CHEFE), luna: como(LUNA), padeiro };
}

/** Uma Produção na Entrada, sem card (nada do Trello), com os designers dados. */
function producaoNaEntrada(db: { prepare: (s: string) => { run: (...a: unknown[]) => unknown } }, id: string, designers: string[] = []) {
  const agora = new Date().toISOString();
  db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, entrada_em, criada_em, atualizada_em) VALUES (?, ?, 'RJ', 'entrada', ?, ?, ?, ?)").run(id, `INVENTADA ${id} 02/12`, JSON.stringify(designers), agora, agora, agora);
}

describe('sem nenhuma variável do Teable', () => {
  it('o administrador cadastra o designer com o e-mail, e o "Pegar" funciona', async () => {
    const { db, chefe, luna } = await subir();
    producaoNaEntrada(db, 'prodInventada1');
    // sem o cadastro, o Pegar diz a quem pedir
    const antes = await luna('/api/producoes/etapa', { producao: 'prodInventada1', etapa: 'produzindo' });
    expect(antes.status).toBe(403);
    expect((await antes.json()).erro).toBe(SEM_LIGACAO);
    const r = await chefe('/api/cadastros/designers', { nome: 'Luna Prado', email: LUNA });
    expect(r.status).toBe(200);
    const luna1 = await r.json();
    expect(luna1).toMatchObject({ nome: 'Luna Prado', email: LUNA, ativo: true });
    expect(luna1.registro).toMatch(/^rec\w+$/);
    expect((await (await chefe('/api/cadastros')).json()).designers).toEqual([expect.objectContaining({ nome: 'Luna Prado', email: LUNA })]);
    const pegar = await luna('/api/producoes/etapa', { producao: 'prodInventada1', etapa: 'produzindo' });
    expect(pegar.status).toBe(200);
    expect((await (await luna('/api/producoes/por-praca')).json()).voce).toEqual({ designer: 'Luna Prado' });
  });

  it('o nome e o e-mail não se repetem; inativo não pega; remover tira do cadastro', async () => {
    const { db, chefe, luna } = await subir();
    producaoNaEntrada(db, 'prodInventada2');
    const { registro } = await (await chefe('/api/cadastros/designers', { nome: 'Luna Prado', email: LUNA })).json();
    expect((await chefe('/api/cadastros/designers', { nome: 'luna prado' })).status).toBe(409);
    expect((await chefe('/api/cadastros/designers', { nome: 'Outra Pessoa', email: LUNA })).status).toBe(409);
    expect((await chefe('/api/cadastros/designers', { nome: '' })).status).toBe(400);
    expect((await chefe(`/api/cadastros/designers/${registro}`, { ativo: false }, 'PATCH')).status).toBe(200);
    expect((await luna('/api/producoes/etapa', { producao: 'prodInventada2', etapa: 'produzindo' })).status).toBe(403);
    expect((await chefe(`/api/cadastros/designers/${registro}`, { ativo: true }, 'PATCH')).status).toBe(200);
    // só quem tem a permissão de apagar remove
    expect((await luna(`/api/cadastros/designers/${registro}`, undefined, 'DELETE')).status).toBe(403);
    expect((await chefe(`/api/cadastros/designers/${registro}`, undefined, 'DELETE')).status).toBe(200);
    expect((await (await chefe('/api/cadastros')).json()).designers).toEqual([]);
  });

  it('a chave d\'O Padeiro se liga ao designer do cadastro do PROMeiro', async () => {
    const { chefe, padeiro } = await subir();
    const { registro } = await (await chefe('/api/cadastros/designers', { nome: 'Luna Prado', email: LUNA })).json();
    const cadastro = await (await padeiro('/api/padeiro/cadastro', { usuario: 'luna.prado', computador: 'MAC-INVENTADO-1', sistema: 'macOS 15.1', sigla: 'LP' })).json();
    const lista = await (await chefe('/api/cadastros/padeiros')).json();
    expect(lista.designers).toEqual([{ registro, nome: 'Luna Prado' }]);
    const id = lista.padeiros[0].id;
    expect((await chefe(`/api/cadastros/padeiros/${id}/ligar`, { designer: registro })).status).toBe(200);
    const eu = await (await padeiro('/api/padeiro/eu', undefined, cadastro.chave)).json();
    expect(eu.estado).toBe('ligada');
    expect(eu.designer).toEqual({ nome: 'Luna Prado' });
  });

  it('as novidades das Pessoas comparam as Produções do PROMeiro com o cadastro', async () => {
    const { db, chefe } = await subir();
    producaoNaEntrada(db, 'prodInventada3', ['Zeca Inventado']);
    const pessoas = async () => (await (await chefe('/api/configuracao/pessoas')).json()).novidades.map((n: { tipo: string; nome: string }) => `${n.tipo} ${n.nome}`);
    expect(await pessoas()).toEqual(['entrou Zeca Inventado']);
    expect((await chefe('/api/cadastros/designers', { nome: 'Zeca Inventado' })).status).toBe(200);
    expect(await pessoas()).toEqual([]);
  });
});

describe('com o Teable conectado (falso)', () => {
  it('a carga inicial traz a tabela designers uma vez, e cada mudança é copiada para lá', async () => {
    const designers = [{ id: 'recDesTeable', fields: { designer: 'Nina Teable', email: 'nina@exemplo.com', status: 'ativo', designer_ID: 'membroNina' } }];
    const teable = teableFalso({ designers: 'designers_pg', ARTE_producao: 'arte_pg' }, { registros: { designers, ARTE_producao: [] } });
    const db = abrirBanco(':memory:');
    const { chefe } = await subir({ db, teable, env: { ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' } });
    expect((await (await chefe('/api/cadastros')).json()).designers).toEqual([expect.objectContaining({ registro: 'recDesTeable', nome: 'Nina Teable', idNoTrello: 'membroNina' })]);
    const novo = await (await chefe('/api/cadastros/designers', { nome: 'Luna Prado', email: LUNA })).json();
    expect(designers.find((d) => d.id === novo.registro)?.fields).toMatchObject({ designer: 'Luna Prado', email: LUNA, status: 'ativo' });
    expect((await chefe('/api/cadastros/designers/recDesTeable', { ativo: false }, 'PATCH')).status).toBe(200);
    expect(designers.find((d) => d.id === 'recDesTeable')?.fields.status).toBe('inativo');
    // o que muda lá por fora não volta: a carga foi uma vez
    designers.push({ id: 'recDeFora', fields: { designer: 'Mudado Lá', email: '', status: 'ativo', designer_ID: '' } });
    await fechar?.();
    fechar = null;
    const outra = await subir({ db, teable, env: { ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' } });
    expect((await (await outra.chefe('/api/cadastros')).json()).designers.map((d: { nome: string }) => d.nome)).toEqual(['Nina Teable', 'Luna Prado']);
  });
});
