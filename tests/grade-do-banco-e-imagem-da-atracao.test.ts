// @vitest-environment node
/* O banco em grade (#514): os grupos recolhidos lembrados por pessoa (a preferência `banco.recolhidos`, conferida no
   servidor, uma lista por banco) e a imagem própria da atração, guardada no PROMeiro (não no Teable): trocar, servir,
   tirar e desfazer, com a permissão de cadastrar. Teable de mentira, atrações e e-mails inventados, imagens geradas. */
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
import { darPapel } from './fixtures/papeis';
import { CHAVE_DOS_GRUPOS_RECOLHIDOS, comOsRecolhidos, gruposRecolhidosDe, recusaDosGruposRecolhidos } from '../src/modelo/gradeDoBanco';

describe('os grupos recolhidos do banco (#514): as regras', () => {
  it('lê a lista de cada banco; sem escolha ou com a guardada ruim, nenhuma', () => {
    const prefs = { [CHAVE_DOS_GRUPOS_RECOLHIDOS]: { filmes: ['novelas'], atracoes: ['sem', 'esporte'] } };
    expect(gruposRecolhidosDe(prefs, 'atracoes')).toEqual(['sem', 'esporte']);
    expect(gruposRecolhidosDe(prefs, 'filmes')).toEqual(['novelas']);
    expect(gruposRecolhidosDe({}, 'filmes')).toEqual([]);
    expect(gruposRecolhidosDe({ [CHAVE_DOS_GRUPOS_RECOLHIDOS]: { filmes: 'novelas' } }, 'filmes')).toEqual([]);
  });

  it('troca a lista de um banco e deixa a do outro como estava; a vazia sai', () => {
    const prefs = { [CHAVE_DOS_GRUPOS_RECOLHIDOS]: { filmes: ['novelas'] } };
    expect(comOsRecolhidos(prefs, 'atracoes', ['sem', 'sem', 'novela'])).toEqual({ filmes: ['novelas'], atracoes: ['sem', 'novela'] });
    expect(comOsRecolhidos(prefs, 'filmes', [])).toEqual({});
    expect(comOsRecolhidos(undefined, 'filmes', ['x'.repeat(200), 'ok'])).toEqual({ filmes: ['ok'] });
  });

  it('a recusa: só objeto com listas de texto, nos bancos conhecidos', () => {
    expect(recusaDosGruposRecolhidos({ filmes: ['a'], atracoes: [] })).toBeNull();
    expect(recusaDosGruposRecolhidos({})).toBeNull();
    expect(recusaDosGruposRecolhidos(['a'])).toMatch(/inválidos/);
    expect(recusaDosGruposRecolhidos({ revistas: ['a'] })).toMatch(/inválidos/);
    expect(recusaDosGruposRecolhidos({ filmes: [1] })).toMatch(/inválidos/);
    expect(recusaDosGruposRecolhidos(null)).toMatch(/inválidos/);
  });
});

/* ---------- o servidor ---------- */
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
const ANA = 'ana@empresa.com';
/** Uma imagem PNG gerada (a assinatura e uns bytes): o servidor confere o tipo e a assinatura, não desenha. */
const png = (n: number) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, n)]);

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function preparado() {
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, { registros: { ARTE_producao: [], exibicoes: [], designers: [], atracoes: [{ id: 'recAtrNovela', fields: { atracao: 'Novela das Nove', categoria: 'Novelas' } }] } });
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }) });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  await app.tabelasProntas;
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const ana = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': ANA, 'content-type': 'application/json', ...init.headers } });
  return { db, ana };
}

describe('os grupos recolhidos do banco no servidor (#514)', () => {
  it('ficam lembrados por pessoa; o valor ruim é recusado e fica o de antes', async () => {
    const { ana } = await preparado();
    const preferir = (valor: unknown) => ana('/api/eu/preferencias', { method: 'PUT', body: JSON.stringify({ [CHAVE_DOS_GRUPOS_RECOLHIDOS]: valor }) });
    const lembrado = async () => (await (await ana('/api/eu')).json()).preferencias?.[CHAVE_DOS_GRUPOS_RECOLHIDOS];
    expect((await preferir({ atracoes: ['novela', 'sem'], filmes: ['pasta-f'] })).status).toBe(200);
    expect(await lembrado()).toEqual({ atracoes: ['novela', 'sem'], filmes: ['pasta-f'] });
    const r = await preferir({ revistas: ['x'] });
    expect(r.status).toBe(400);
    expect((await r.json()).erro).toMatch(/inválidos/);
    expect(await lembrado()).toEqual({ atracoes: ['novela', 'sem'], filmes: ['pasta-f'] });
  });
});

describe('a imagem própria da atração (#514)', () => {
  const imagemDe = async (ana: Awaited<ReturnType<typeof preparado>>['ana']) => ((await (await ana('/api/cadastros')).json()) as { atracoes: { id: string; imagem?: string }[] }).atracoes.find((a) => a.id === 'recAtrNovela')?.imagem;

  it('quem cadastra põe, troca e tira, com o desfazer; a original é servida como veio; o cadastro traz o endereço', async () => {
    const { db, ana } = await preparado();
    darPapel(db, ANA, 'designer');
    const trocar = (dados: Buffer, mime = 'image/png') => ana('/api/cadastros/atracoes/recAtrNovela/imagem', { method: 'PUT', body: JSON.stringify({ mime, dados: dados.toString('base64') }) });
    expect(await imagemDe(ana)).toBeUndefined();
    expect((await ana('/api/cadastros/atracoes/recAtrNovela/imagem')).status).toBe(404);

    // põe: o endereço com a marca da troca; servida como veio (a original, sem corte)
    const r1 = await trocar(png(1));
    expect(r1.status).toBe(200);
    const { mudanca: m1, imagem: e1 } = await r1.json();
    expect(e1).toMatch(/^\/api\/cadastros\/atracoes\/recAtrNovela\/imagem\?v=\d+$/);
    expect(await imagemDe(ana)).toBe(e1);
    const servida = await ana(e1);
    expect(servida.headers.get('content-type')).toBe('image/png');
    expect(Buffer.from(await servida.arrayBuffer()).equals(png(1))).toBe(true);

    // troca, e o desfazer volta a de antes
    await new Promise((ok) => setTimeout(ok, 5));
    const { mudanca: m2 } = await (await trocar(png(2))).json();
    expect(Buffer.from(await (await ana('/api/cadastros/atracoes/recAtrNovela/imagem')).arrayBuffer()).equals(png(2))).toBe(true);
    const d2 = await ana('/api/cadastros/atracoes/recAtrNovela/imagem/desfazer', { method: 'POST', body: JSON.stringify({ mudanca: m2 }) });
    expect((await d2.json()).imagem).toBe(e1);
    expect(Buffer.from(await (await ana('/api/cadastros/atracoes/recAtrNovela/imagem')).arrayBuffer()).equals(png(1))).toBe(true);

    // tira (volta a capa reserva), e o desfazer a põe de volta
    const t = await ana('/api/cadastros/atracoes/recAtrNovela/imagem/tirar', { method: 'POST', body: '{}' });
    expect(t.status).toBe(200);
    const { mudanca: m3 } = await t.json();
    expect(await imagemDe(ana)).toBeUndefined();
    expect((await ana('/api/cadastros/atracoes/recAtrNovela/imagem/tirar', { method: 'POST', body: '{}' })).status).toBe(404);
    expect((await (await ana('/api/cadastros/atracoes/recAtrNovela/imagem/desfazer', { method: 'POST', body: JSON.stringify({ mudanca: m3 }) })).json()).imagem).toBe(e1);
    expect(await imagemDe(ana)).toBe(e1);

    // o desfazer da primeira (posta do nada) tira; o mesmo desfazer não vale duas vezes
    expect((await (await ana('/api/cadastros/atracoes/recAtrNovela/imagem/desfazer', { method: 'POST', body: JSON.stringify({ mudanca: m1 }) })).json()).imagem).toBeNull();
    expect((await ana('/api/cadastros/atracoes/recAtrNovela/imagem/desfazer', { method: 'POST', body: JSON.stringify({ mudanca: m1 }) })).status).toBe(404);
    expect(await imagemDe(ana)).toBeUndefined();
  });

  it('recusa o que não é imagem, a atração fora do cadastro e quem não cadastra', async () => {
    const { db, ana } = await preparado();
    darPapel(db, ANA, 'designer');
    const pedir = (id: string, mime: string, dados: Buffer) => ana(`/api/cadastros/atracoes/${id}/imagem`, { method: 'PUT', body: JSON.stringify({ mime, dados: dados.toString('base64') }) });
    const r = await pedir('recAtrNovela', 'image/png', Buffer.from('não sou png'));
    expect(r.status).toBe(400);
    expect((await r.json()).erro).toMatch(/não é PNG/);
    expect((await pedir('recAtrNovela', 'image/gif', png(1))).status).toBe(400);
    expect((await pedir('recNaoExiste', 'image/png', png(1))).status).toBe(404);
    expect((await ana('/api/cadastros/atracoes/recAtrNovela/imagem/outra', { method: 'POST', body: '{}' })).status).toBe(405);
    darPapel(db, ANA, 'convidado');
    expect((await pedir('recAtrNovela', 'image/png', png(1))).status).toBe(403);
  });
});
