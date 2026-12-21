// @vitest-environment node
/* Os trechos da Decupagem gravados pela edição que abre o roteiro pela Pauta (#621), pelo servidor inteiro: só quem
   escreve no roteiro grava; cada mudança passa pelos trechos guardados de agora e grava só o campo `decupagem`; o último
   envio abre com os trechos de agora; com a sala aberta, quem está nela recebe na hora e nada do que ela gravou se perde.
   Nomes, e-mails e caminhos inventados. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { aprovadoNoBanco } from './fixtures/aprovado';
import { entrarNaSala } from './fixtures/sala';
import type { NoJSON, TrechoDaDecupagem } from '../src/modelo/tipos';
import type { MudancaNosTrechos } from '../src/modelo/trechosDaDecupagem';

const ENV = { TEABLE_URL: 'http://teable:3000', TEABLE_TOKEN: 'um-token-so', TEABLE_REDATORES: 'tblRed', TEABLE_KEY_REDATORES: 'tblKeyRed', TEABLE_EDITORES: 'tblEdi', TEABLE_KEY_EDITORES: 'tblKeyEdi', CADASTRO_ADMINS: 'chefe@empresa.com' };
const TABELAS: Record<string, { id: string; fields: Record<string, unknown> }[]> = {
  tblRed: [{ id: 'recR1', fields: { redator: 'Marina Teles', email: 'marina.teles@empresa.com' } }],
  tblEdi: [],
  tblKeyRed: [],
  tblKeyEdi: [],
};
const buscar = async (url: string) => {
  const [, tabela] = /\/api\/table\/(\w+)\/record/.exec(new URL(url).pathname)!;
  return { ok: true, status: 200, json: async () => ({ records: TABELAS[tabela] }), text: async () => '' };
};
const MARINA = 'marina.teles@empresa.com';
const LEO = 'leo.edicao@empresa.com';
const par = (t: string): NoJSON => ({ type: 'paragraph', attrs: { tipo: 'locucao', confirmado: true }, content: [{ type: 'text', text: t }] });
const CAMINHO = '\\\\srv\\bruto\\cena.mp4';
const trecho = (id: string, ini: number, mais: Partial<TrechoDaDecupagem> = {}): TrechoDaDecupagem => ({ id, arquivo: 'cena.mp4', caminho: CAMINHO, ini, fim: ini + 5, usar: true, nota: '', ...mais });
const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

describe('os trechos da Decupagem pela Pauta (#621)', () => {
  let servidor: Server;
  let base = '';
  let db: ReturnType<typeof abrirBanco>;
  const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
    fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const marina = como(MARINA);
  const leo = como(LEO);
  const mudar = (quem: typeof marina, id: string, mudancas: unknown) => quem(`/api/roteiros-escritos/${id}/decupagem`, { method: 'POST', body: JSON.stringify({ mudancas }) });
  const decupagemDe = async (id: string) => ((await (await marina(`/api/roteiros/${id}`)).json()).meta.decupagem ?? []) as TrechoDaDecupagem[];

  beforeAll(async () => {
    db = abrirBanco(':memory:');
    const app = criarApp({ db, env: {}, cadastros: criarCadastros(ENV, { buscar }) });
    servidor = createServer(app);
    servidor.on('upgrade', app.upgrade);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    for (const q of [marina, leo]) await q('/api/eu');
  });
  afterAll(() => servidor.close());

  /** O roteiro escrito pela Marina, com texto, aprovado e enviado uma vez. */
  async function enviado(id: string) {
    expect((await marina('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo: 'Sinfonia da cidade' }) })).status).toBe(201);
    const r = await (await marina(`/api/roteiros/${id}`)).json();
    expect((await marina(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, doc: { type: 'doc', content: [par('A CIDADE VIRA ORQUESTRA.')] } }, nArtes: 0 }) })).status).toBe(200);
    aprovadoNoBanco(db, id);
    const escrito = await (await marina(`/api/roteiros/${id}`)).json();
    const feito = await marina(`/api/roteiros-escritos/${id}/enviar`, { method: 'POST', body: JSON.stringify({ roteiro: { meta: { ...escrito.meta, claquete: 'Novela Sinfonia 20/12 SP' }, doc: escrito.doc }, copia: `${id}-envio` }) });
    expect(feito.status).toBe(201);
  }

  it('quem escreve marca, aproveita, descarta, anota e apaga, mudança por mudança; o envio reabre com os trechos de agora', async () => {
    const id = 'decup-pauta-1';
    await enviado(id);
    const marcadas: MudancaNosTrechos[] = [{ marcar: trecho('t2', 20) }, { marcar: trecho('t1', 0) }, { marcar: trecho('t3', 40) }];
    const r = await mudar(marina, id, marcadas);
    expect(r.status).toBe(200);
    expect(((await r.json()).decupagem as TrechoDaDecupagem[]).map((t) => t.id)).toEqual(['t1', 't2', 't3']);
    const depois = await mudar(marina, id, [{ mudar: 't1', usar: false }, { mudar: 't2', nota: 'a praça cheia' }, { apagar: 't3' }]);
    expect(((await depois.json()).decupagem as TrechoDaDecupagem[]).map((t) => [t.id, t.usar, t.nota])).toEqual([
      ['t1', false, ''],
      ['t2', true, 'a praça cheia'],
    ]);
    // guardados no roteiro: pela folha de escrita e pelo último envio (que abre a foto do texto, com os trechos de agora)
    expect((await decupagemDe(id)).map((t) => t.id)).toEqual(['t1', 't2']);
    const envio = await (await marina(`/api/roteiros-escritos/${id}/ultimo-envio`)).json();
    expect(envio.roteiro.meta.decupagem.map((t: TrechoDaDecupagem) => [t.id, t.nota])).toEqual([
      ['t1', ''],
      ['t2', 'a praça cheia'],
    ]);
    // o texto do roteiro não muda
    expect((await (await marina(`/api/roteiros/${id}`)).json()).doc.content).toEqual([par('A CIDADE VIRA ORQUESTRA.')]);
  });

  it('quem só lê não grava (e vê os trechos guardados no envio); a mudança torta é recusada', async () => {
    const id = 'decup-pauta-2';
    await enviado(id);
    expect((await mudar(marina, id, [{ marcar: trecho('g1', 10) }])).status).toBe(200);
    const recusa = await mudar(leo, id, [{ apagar: 'g1' }]);
    expect(recusa.status).toBe(403);
    expect((await recusa.json()).erro).toMatch(/Só quem escreve/);
    const lido = await (await leo(`/api/roteiros-escritos/${id}/ultimo-envio`)).json();
    expect(lido).toMatchObject({ escreve: false });
    expect(lido.roteiro.meta.decupagem.map((t: TrechoDaDecupagem) => t.id)).toEqual(['g1']);
    for (const torta of [[], [{ marcar: { ...trecho('x', 9), fim: 3 } }], [{ mudar: 'g1' }], [{ mudar: 'g1', usar: 'sim' }], [{ outra: 1 }], 'marcar'])
      expect((await mudar(marina, id, torta)).status, JSON.stringify(torta)).toBe(400);
    expect((await marina(`/api/roteiros-escritos/${id}/decupagem`)).status).toBe(405);
    expect((await mudar(marina, 'nao-existe', [{ apagar: 'g1' }])).status).toBe(404);
    expect(await decupagemDe(id)).toEqual([trecho('g1', 10)]);
  });

  it('com a sala aberta: quem está nela recebe o trecho na hora, e nada do que a sala gravou se perde', async () => {
    const id = 'decup-pauta-3';
    await enviado(id);
    const sala = await entrarNaSala(base, id, MARINA);
    try {
      // a sala com a meta dela: o título e um trecho marcado na folha
      const meta = sala.doc.getMap('meta');
      sala.doc.transact(() => {
        meta.set('titulo', 'Sinfonia da cidade, na folha');
        meta.set('decupagem', [trecho('daSala', 30)]);
      });
      await esperar(150);
      // a edição pela Pauta marca outro: passa pelo trecho da sala, e só o campo dos trechos muda
      const r = await mudar(marina, id, [{ marcar: trecho('daPauta', 5) }]);
      expect(((await r.json()).decupagem as TrechoDaDecupagem[]).map((t) => t.id)).toEqual(['daPauta', 'daSala']);
      await esperar(150);
      expect((meta.get('decupagem') as TrechoDaDecupagem[]).map((t) => t.id)).toEqual(['daPauta', 'daSala']);
      expect(meta.get('titulo')).toBe('Sinfonia da cidade, na folha');
      // a sala anota o trecho dela (a lista inteira, como a folha grava) e grava sozinha: o da Pauta continua lá
      meta.set('decupagem', (meta.get('decupagem') as TrechoDaDecupagem[]).map((t) => (t.id === 'daSala' ? { ...t, nota: 'o maestro' } : t)));
      await esperar(1900);
      expect((await decupagemDe(id)).map((t) => [t.id, t.nota])).toEqual([
        ['daPauta', ''],
        ['daSala', 'o maestro'],
      ]);
      expect((await (await marina(`/api/roteiros/${id}`)).json()).meta.titulo).toBe('Sinfonia da cidade, na folha');
    } finally {
      sala.sair();
    }
    // a sala fechada (o estado guardado): a mudança pela Pauta passa pelos trechos dele
    await esperar(200);
    await mudar(marina, id, [{ apagar: 'daPauta' }]);
    const deNovo = await entrarNaSala(base, id, MARINA);
    try {
      await esperar(150);
      expect((deNovo.doc.getMap('meta').get('decupagem') as TrechoDaDecupagem[]).map((t) => t.id)).toEqual(['daSala']);
    } finally {
      deNovo.sair();
    }
  });
});
