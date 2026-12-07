// @vitest-environment node
/* #401: as versões "editou o texto" com o texto igual ao de agora. A edição que não muda o texto (a marca de uma arte,
   a meta que o app preenche sozinho, como as artes do acervo) não grava versão; e as já gravadas iguais à anterior
   saem da lista da linha do tempo. Pelo servidor inteiro (criarApp), com o banco em memória. Nomes inventados. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';

let servidor: Server;
let base = '';
const db = abrirBanco(':memory:');
const ana = (caminho: string, init: RequestInit = {}) =>
  fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': 'ana.lima@empresa.com', 'content-type': 'application/json', ...init.headers } });
const paragrafo = (texto: string, sublinhado = false) => ({ type: 'paragraph', content: [{ type: 'text', text: texto, ...(sublinhado ? { marks: [{ type: 'arte', attrs: { id: 'a1' } }] } : {}) }] });
const corpo = (texto: string, { meta = {}, sublinhado = false } = {}) => ({ roteiro: { meta: { titulo: 'Teste', ...meta }, doc: { type: 'doc', content: [paragrafo(texto, sublinhado)] } }, nArtes: 1 });
const salvar = (id: string, c: object) => ana(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify(c) });
/** passam os 5 minutos da versão: a última versão fica 10 min para trás */
const passar = (id: string) => db.prepare("UPDATE versoes SET criado_em = '2026-01-01T00:00:00.000Z' WHERE roteiro_id = ?").run(id);
const versoes = async (id: string) => ((await (await ana(`/api/roteiros/${id}/versoes`)).json()) as { n: number; motivo: string }[]).map((v) => [v.n, v.motivo]);

beforeAll(async () => {
  const app = criarApp({ db, env: { ACESSO: 'privado' } });
  servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  base = `http://localhost:${(servidor.address() as { port: number }).port}`;
});
afterAll(() => servidor.close());

describe('a versão do texto só quando o texto muda (#401)', () => {
  it('a meta que muda sozinha (as artes do acervo) não grava "editou o texto"', async () => {
    expect((await salvar('so-a-meta', corpo('NESTE SÁBADO'))).status).toBe(200);
    passar('so-a-meta');
    expect((await salvar('so-a-meta', corpo('NESTE SÁBADO', { meta: { jaExistem: [{ arte: 'SÁBADO', chave: 'SABADO', tipo: '', claquete: 'X' }] } }))).status).toBe(200);
    expect(await versoes('so-a-meta')).toEqual([[1, 'criação']]);
  });

  it('marcar uma arte (o texto igual) não grava versão; mudar o texto grava', async () => {
    await salvar('marcou-arte', corpo('NESTE SÁBADO'));
    passar('marcou-arte');
    await salvar('marcou-arte', corpo('NESTE SÁBADO', { sublinhado: true }));
    expect(await versoes('marcou-arte')).toEqual([[1, 'criação']]);
    await salvar('marcou-arte', corpo('NESTE DOMINGO', { sublinhado: true }));
    expect(await versoes('marcou-arte')).toEqual([[2, 'edição'], [1, 'criação']]);
  });

  it('os marcos continuam gravando, mesmo com o texto igual', async () => {
    await salvar('com-marco', corpo('UM'));
    await salvar('com-marco', { ...corpo('UM', { meta: { claquete: 'X' } }), marco: 'restaurou a versão 1' });
    expect(await versoes('com-marco')).toEqual([[2, 'restaurou a versão 1'], [1, 'criação']]);
  });

  it('#508: exportar sem mudar o texto não guarda cópia; exportar com o texto mudado guarda', async () => {
    await salvar('exportou', corpo('UM'));
    await salvar('exportou', { ...corpo('UM', { meta: { claquete: 'X' } }), marco: 'exportou' });
    await salvar('exportou', { ...corpo('UM', { meta: { claquete: 'X' } }), marco: 'exportou' });
    expect(await versoes('exportou')).toEqual([[1, 'criação']]);
    await salvar('exportou', { ...corpo('DOIS', { meta: { claquete: 'X' } }), marco: 'exportou' });
    expect(await versoes('exportou')).toEqual([[2, 'exportou'], [1, 'criação']]);
  });

  it('as "editou o texto" já gravadas iguais à anterior saem da lista', async () => {
    await salvar('antigas', corpo('UM'));
    const doc = (t: string, s = false) => JSON.stringify({ type: 'doc', content: [paragrafo(t, s)] });
    const gravar = db.prepare("INSERT INTO versoes (roteiro_id, n, criado_em, por_email, por_nome, motivo, meta, doc) VALUES ('antigas', ?, ?, 'ana.lima@empresa.com', 'Ana', ?, ?, ?)");
    gravar.run(2, '2026-01-01T01:00:00.000Z', 'edição', JSON.stringify({ titulo: 'Teste', claquete: 'X' }), doc('UM'));
    gravar.run(3, '2026-01-01T02:00:00.000Z', 'edição', JSON.stringify({ titulo: 'Teste' }), doc('UM', true));
    gravar.run(4, '2026-01-01T03:00:00.000Z', 'edição', JSON.stringify({ titulo: 'Teste' }), doc('DOIS'));
    gravar.run(5, '2026-01-01T04:00:00.000Z', 'exportou', JSON.stringify({ titulo: 'Teste' }), doc('DOIS'));
    gravar.run(6, '2026-01-01T05:00:00.000Z', 'edição', JSON.stringify({ titulo: 'Teste' }), doc('DOIS'));
    expect(await versoes('antigas')).toEqual([[5, 'exportou'], [4, 'edição'], [1, 'criação']]);
    // a versão escondida continua guardada (o link dela abre)
    expect((await ana('/api/roteiros/antigas/versoes/2')).status).toBe(200);
  });
});
