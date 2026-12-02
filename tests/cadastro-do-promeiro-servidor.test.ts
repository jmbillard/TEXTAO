// @vitest-environment node
import { createServer, type Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';

/* O cadastro do PROMeiro (#423, ADR 0013): editores, redatores e atrações vivem no SQLite do PROMeiro. Sem nenhuma
   variável do Teable, cadastrar, dar key, mudar e remover funcionam; com o Teable (falso) conectado, a carga inicial
   é feita uma vez e cada mudança é copiada para lá. Nomes, e-mails e ids inventados. */

const CHEFE = 'chefe@exemplo.com';
type Linha = { id: string; fields: Record<string, unknown> };

let fechar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await fechar?.();
  fechar = null;
});

async function subir({ env = {} as Record<string, unknown>, db = abrirBanco(':memory:'), buscarNoTeable = undefined as unknown } = {}) {
  const app = criarApp({ db, env: { CADASTRO_ADMINS: CHEFE, ...env }, ...(buscarNoTeable ? { buscarNoTeable, abrirPg: (buscarNoTeable as { abrirPg: unknown }).abrirPg } : {}), agendar: () => ({ unref() {} }) });
  await app.tabelasProntas;
  await app.pessoasProntas;
  const servidor: Server = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  fechar = async () => {
    await new Promise<void>((ok) => servidor.close(() => ok()));
    await app.fechar();
  };
  const pedir = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json', ...init.headers } });
  const post = (caminho: string, corpo: unknown, method = 'POST') => pedir(caminho, { method, body: JSON.stringify(corpo) });
  const lista = async () => (await pedir('/api/cadastros')).json();
  return { pedir, post, lista, db };
}

describe('sem nenhuma variável do Teable', () => {
  it('cadastra editores, redatores e atrações no PROMeiro, com as keys, o e-mail e o remover', async () => {
    const { post, pedir, lista } = await subir();
    const antes = await lista();
    expect(antes.ligado).toBe(true);
    expect(antes.teable).toBe(false);
    const editor = await (await post('/api/cadastros/editores', { nome: 'Edu Teixeira', keys: ['EDU'] })).json();
    expect(editor.id).toMatch(/^rec\w+$/);
    const redator = await (await post('/api/cadastros/redatores', { nome: 'Rita Lopes' })).json();
    expect(redator.keys).toEqual(['RITA LOPES']);
    const atracao = await post('/api/cadastros/atracoes', { nome: 'Sessão Inventada', keys: ['SESSAO INVENTADA'], categoria: 'FILME' });
    expect(atracao.status).toBe(200);
    expect((await post(`/api/cadastros/editores/${editor.id}/keys`, { key: 'edu t' })).status).toBe(200);
    expect((await post(`/api/cadastros/editores/${editor.id}`, { email: 'edu@exemplo.com' }, 'PATCH')).status).toBe(200);
    // a key de outro não é dada de novo
    expect((await post(`/api/cadastros/redatores/${redator.id}/keys`, { key: 'EDU' })).status).toBe(200);
    const depois = await lista();
    expect(depois.editores).toEqual([expect.objectContaining({ nome: 'Edu Teixeira', email: 'edu@exemplo.com', keys: [expect.objectContaining({ key: 'EDU' }), expect.objectContaining({ key: 'EDU T' })] })]);
    expect(depois.redatores.map((r: { nome: string }) => r.nome)).toEqual(['Rita Lopes']);
    expect(depois.atracoes).toEqual([expect.objectContaining({ nome: 'Sessão Inventada', categoria: 'FILME', acervo: 'proprio' })]);
    expect(depois.categorias).toEqual(['FILME']);
    // a mesma key em outro editor é recusada
    expect((await post('/api/cadastros/editores', { nome: 'Outro Editor', keys: ['EDU'] })).status).toBe(409);
    expect((await pedir(`/api/cadastros/editores/${editor.id}`, { method: 'DELETE' })).status).toBe(200);
    expect((await lista()).editores).toEqual([]);
  });

  it('o reconhecimento (o vocabulário) lê as atrações, os redatores e os editores do cadastro do PROMeiro', async () => {
    const { post, pedir } = await subir();
    expect((await post('/api/cadastros/atracoes', { nome: 'Show Inventado', keys: ['SHOW INVENTADO'], categoria: 'SHOWS' })).status).toBe(200);
    expect((await post('/api/cadastros/redatores', { nome: 'Rita Lopes', keys: ['RITA'] })).status).toBe(200);
    expect((await post('/api/cadastros/editores', { nome: 'Edu Teixeira' })).status).toBe(200);
    const v = await (await pedir('/api/vocabulario')).json();
    expect(v.programas).toEqual([{ nome: 'Show Inventado', chaves: ['SHOW INVENTADO'], categoria: 'SHOWS' }]);
    expect(v.redatores).toEqual([{ nome: 'Rita Lopes', keys: ['RITA'], ativo: true }]);
    expect(v.editores).toEqual(['Edu Teixeira']);
  });

  it('o cadastro fica no SQLite: continua lá depois de reiniciar', async () => {
    const db = abrirBanco(':memory:');
    const primeiro = await subir({ db });
    expect((await primeiro.post('/api/cadastros/editores', { nome: 'Lia Moura' })).status).toBe(200);
    await fechar?.();
    fechar = null;
    const segundo = await subir({ db });
    expect((await segundo.lista()).editores.map((e: { nome: string }) => e.nome)).toEqual(['Lia Moura']);
  });
});

describe('com o Teable conectado (falso)', () => {
  const NOMES = { atracoes: 'cad_a', KEY_atracoes: 'key_a', redatores: 'red_r', KEY_redatores: 'key_r', editores: 'edi_e', KEY_editores: 'key_e' };
  const registros = () => ({
    atracoes: [{ id: 'recAtr1', fields: { atracao: 'Novela Inventada', categoria: 'NOVELA' } }] as Linha[],
    KEY_atracoes: [{ id: 'recKA1', fields: { key: 'NOVELA INVENTADA', atracoes: [{ id: 'recAtr1' }] } }] as Linha[],
    redatores: [] as Linha[],
    KEY_redatores: [] as Linha[],
    editores: [{ id: 'recEdi1', fields: { editor: 'Caio Prado', email: 'caio@exemplo.com' } }] as Linha[],
    KEY_editores: [{ id: 'recKE1', fields: { key: 'CAIO', editor: [{ id: 'recEdi1' }] } }] as Linha[],
  });
  const ENV = { ...TEABLE_FALSO, TEABLE_PG_ESQUEMA: 'bseFalso' };

  it('a carga inicial é feita uma vez; cada mudança é copiada para lá', async () => {
    const db = abrirBanco(':memory:');
    const linhas = registros();
    const teable = teableFalso(NOMES, { registros: linhas, campos: { editores: [{ name: 'email', type: 'singleLineText' }], redatores: [{ name: 'email', type: 'singleLineText' }] } });
    const { post, pedir, lista } = await subir({ db, env: ENV, buscarNoTeable: teable });
    const lido = await lista();
    expect(lido.teable).toBe(true);
    expect(lido.editores).toEqual([expect.objectContaining({ id: 'recEdi1', nome: 'Caio Prado', email: 'caio@exemplo.com', keys: [{ id: 'recKE1', key: 'CAIO' }] })]);
    expect(lido.atracoes).toEqual([expect.objectContaining({ id: 'recAtr1', nome: 'Novela Inventada', keys: [{ id: 'recKA1', key: 'NOVELA INVENTADA' }] })]);
    // a cópia: o editor novo (com a key), o e-mail, a key nova e o remover
    const novo = await (await post('/api/cadastros/editores', { nome: 'Davi Reis', keys: ['DAVI'] })).json();
    expect(linhas.editores.find((l) => l.id === novo.id)?.fields.editor).toBe('Davi Reis');
    expect(linhas.KEY_editores.some((l) => l.fields.key === 'DAVI' && (l.fields.editor as { id: string }[])[0].id === novo.id)).toBe(true);
    expect((await post('/api/cadastros/editores/recEdi1', { email: 'caio.prado@exemplo.com' }, 'PATCH')).status).toBe(200);
    expect(linhas.editores.find((l) => l.id === 'recEdi1')?.fields.email).toBe('caio.prado@exemplo.com');
    expect((await pedir('/api/cadastros/editores/recEdi1/keys/recKE1', { method: 'DELETE' })).status).toBe(200);
    expect(linhas.KEY_editores.some((l) => l.id === 'recKE1')).toBe(false);
    // o PROMeiro manda: o que muda no Teable por fora não volta (a carga foi uma vez só)
    linhas.editores.push({ id: 'recDeFora', fields: { editor: 'Mudado no Teable' } });
    await fechar?.();
    fechar = null;
    const outra = await subir({ db, env: ENV, buscarNoTeable: teable });
    expect((await outra.lista()).editores.map((e: { nome: string }) => e.nome)).toEqual(['Caio Prado', 'Davi Reis']);
  });

  it('com o Teable fora do ar na hora de gravar, o cadastro fica no PROMeiro', async () => {
    const linhas = registros();
    const teable = teableFalso(NOMES, { registros: linhas, campos: { editores: [{ name: 'email', type: 'singleLineText' }], redatores: [{ name: 'email', type: 'singleLineText' }] } });
    const { post, lista } = await subir({ env: ENV, buscarNoTeable: teable });
    expect((await lista()).editores).toHaveLength(1);
    teable.estado.fora = true;
    expect((await post('/api/cadastros/redatores', { nome: 'Rui Campos' })).status).toBe(200);
    expect((await lista()).redatores.map((r: { nome: string }) => r.nome)).toEqual(['Rui Campos']);
    expect(linhas.redatores).toEqual([]);
  });
});
