// @vitest-environment node
/* A linha do tempo desde a primeira letra (#427, spec #421), pelo servidor inteiro (criarApp), sem conectores: criar o
   roteiro vazio não grava versão, e a primeira letra grava ("começou", por quem digitou); a correção depois da
   reprovação vira uma versão na hora ("corrigiu"); e a Produção aberta devolve a linha inteira, com as versões do
   escrito e os passos da aprovação junto dos eventos dela. Nomes e e-mails inventados. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { linhaDoTempoDaProducaoAberta } from '../src/modelo/linhaDoTempo';
import type { NoJSON } from '../src/modelo/tipos';

const CHEFE = 'chefe@exemplo.com';
const txt = (t: string): NoJSON => ({ type: 'text', text: t });
const arte = (t: string, id: string): NoJSON => ({ type: 'text', text: t, marks: [{ type: 'arte', attrs: { id, subtipo: '' } }] });
const par = (content: NoJSON[], tipo = 'locucao'): NoJSON => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content });
const docCom = (frase: string, ...artes: string[]): NoJSON => ({ type: 'doc', content: [par([txt(`${frase} `), arte(artes[0], 'a1')]), ...artes.slice(1).map((a) => par([txt(a)], 'arte'))] });
const amanha = new Date(Date.now() + 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

async function subir() {
  const db = abrirBanco(':memory:');
  const app = criarApp({ db, env: { CADASTRO_ADMINS: CHEFE } });
  const servidor: Server = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const chefe = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json', ...init.headers } });
  await chefe('/api/eu');
  const versoes = (id: string) => db.prepare('SELECT n, motivo, por_email FROM versoes WHERE roteiro_id = ? ORDER BY n').all(id) as { n: number; motivo: string; por_email: string }[];
  const criar = (id: string, titulo = '') => chefe('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo }) });
  // sem a sala (o servidor de teste não abre WebSocket), o PUT salva o texto
  const escrever = async (id: string, doc: NoJSON) => {
    const r = await (await chefe(`/api/roteiros/${id}`)).json();
    expect((await chefe(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, meta: { ...r.meta, praca: 'RJ', programa: 'Show da Tarde', dataExibicao: amanha }, doc }, nArtes: 0 }) })).status).toBe(200);
  };
  const agir = (id: string, acao: string, extra: Record<string, unknown> = {}) => chefe(`/api/roteiros-escritos/${id}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao, ...extra }) });
  return { db, chefe, versoes, criar, escrever, agir, parar: () => new Promise<void>((ok) => servidor.close(() => ok())) };
}

describe('a primeira versão do escrito é a da primeira letra (#427)', () => {
  let s: Awaited<ReturnType<typeof subir>>;
  beforeAll(async () => {
    s = await subir();
  });
  afterAll(() => s.parar());

  it('criar o roteiro vazio não grava versão', async () => {
    expect((await s.criar('vazio-1')).status).toBe(201);
    expect(s.versoes('vazio-1')).toEqual([]);
    expect((await (await s.chefe('/api/roteiros/vazio-1/versoes')).json())).toEqual([]);
  });
  it('só o título também não é texto: continua sem versão', async () => {
    expect((await s.criar('vazio-2', 'Show da Tarde')).status).toBe(201);
    expect(s.versoes('vazio-2')).toEqual([]);
  });
  it('a primeira letra grava a primeira versão, "começou", de quem digitou; a seguinte, dentro dos 5 minutos, não', async () => {
    await s.escrever('vazio-1', { type: 'doc', content: [par([txt('N')])] });
    expect(s.versoes('vazio-1')).toEqual([{ n: 1, motivo: 'começou', por_email: CHEFE }]);
    await s.escrever('vazio-1', { type: 'doc', content: [par([txt('NESTA TARDE')])] });
    expect(s.versoes('vazio-1')).toHaveLength(1);
  });
  it('o aberto de um arquivo ou colado já nasce com o texto: a versão dele continua na criação', async () => {
    const r = await s.chefe('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: 'de-fora-1', titulo: 'Colado', doc: docCom('NESTA TARDE,', 'O SHOW'), meta: {}, nArtes: 1 }) });
    expect(r.status).toBe(201);
    expect(s.versoes('de-fora-1').map((v) => v.motivo)).toEqual(['começou do colado']);
  });
});

describe('a Produção aberta devolve a linha inteira, da primeira letra em diante (#427)', () => {
  let s: Awaited<ReturnType<typeof subir>>;
  beforeAll(async () => {
    s = await subir();
  });
  afterAll(() => s.parar());

  it('começou, mandou, reprovou com o motivo e o comentário, corrigiu, reenviou, aprovou e entrou na Entrada', async () => {
    const id = 'linha-1';
    expect((await s.criar(id, 'Show da Tarde')).status).toBe(201);
    await s.escrever(id, docCom('NESTA TARDE,', 'O SHOW DA PRAÇA'));
    expect((await s.agir(id, 'mandar')).status).toBe(200);
    expect((await s.chefe(`/api/roteiros/${id}/comentarios`, { method: 'POST', body: JSON.stringify({ texto: 'Que horas?', ancora: { trecho: 'NESTA TARDE', antes: '', depois: ',', pos: 0 } }) })).status).toBeLessThan(300);
    expect((await s.agir(id, 'reprovar', { motivo: 'Falta o horário.' })).status).toBe(200);
    // a correção vem logo depois (dentro dos 5 minutos da última versão) e fica guardada assim mesmo, como "corrigiu"
    await s.escrever(id, docCom('NESTA TARDE, ÀS 15H,', 'O SHOW DA PRAÇA'));
    expect(s.versoes(id).map((v) => v.motivo)).toEqual(['começou', 'corrigiu']);
    // a segunda mexida na mesma correção segue a regra dos 5 minutos
    await s.escrever(id, docCom('NESTA TARDE, ÀS 15H EM PONTO,', 'O SHOW DA PRAÇA'));
    expect(s.versoes(id).map((v) => v.motivo)).toEqual(['começou', 'corrigiu']);
    expect((await s.agir(id, 'mandar')).status).toBe(200);
    const feito = await (await s.agir(id, 'aprovar')).json();
    expect(feito).toMatchObject({ aprovacao: { estado: 'aprovado' }, producao: { nova: true } });
    const aberta = await (await s.chefe(`/api/producoes/aberta?producao=${feito.producao.id}`)).json();
    const marcas = aberta.eventos.map((e: { tipo: string; campo?: string }) => `${e.tipo}${e.campo ? `:${e.campo}` : ''}`);
    expect(marcas).toEqual(expect.arrayContaining(['escrita:começou', 'aprovacao:mandou', 'aprovacao:reprovou', 'escrita:corrigiu', 'aprovacao:reenviou', 'criada', 'aprovacao:aprovou']));
    // a foto do envio não entra duas vezes, e o aprovou é um só (o da Produção)
    expect(marcas.filter((m: string) => m === 'aprovacao:aprovou')).toHaveLength(1);
    expect(marcas.some((m: string) => m.startsWith('escrita:enviado'))).toBe(false);
    const acoes = linhaDoTempoDaProducaoAberta(aberta, aberta.card).map((i) => [i.acao, i.etapa]);
    expect(acoes).toEqual([
      // o "criada" e o "aprovou" da Produção nascem no mesmo instante (#426)
      ['aprovou o roteiro', 'escrita'],
      ['entrou na Entrada', 'entrada'],
      ['reenviou para aprovação', 'escrita'],
      ['corrigiu o texto', 'escrita'],
      ['reprovou o roteiro, com 1 comentário: Falta o horário.', 'escrita'],
      ['mandou para aprovação', 'escrita'],
      ['começou o texto', 'escrita'],
    ]);
  });
});
