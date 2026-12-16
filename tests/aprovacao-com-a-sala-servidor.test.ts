// @vitest-environment node
/* O mandar e o aprovar com a sala aberta (#460, T2): o texto guardado no passo é o que está na folha, e não o da última
   gravação no banco. A sala grava 1,5 s depois da última mudança; quem manda logo depois de escrever levava o texto
   velho, a faixa do aprovador contava "mudança" que não houve, e o aprovado voltava sozinho para aprovação quando a
   sala gravava. Nomes e e-mails inventados. */
import { createServer, type Server } from 'node:http';
import WebSocket from 'ws';
import * as Y from 'yjs';
import * as sinc from 'y-protocols/sync';
import * as cod from 'lib0/encoding';
import * as dec from 'lib0/decoding';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { textoParaAprovar } from '../src/modelo/aprovacao';
import type { NoJSON } from '../src/modelo/tipos';

const ENV = {
  TEABLE_URL: 'http://teable:3000',
  TEABLE_TOKEN: 'um-token-so',
  TEABLE_REDATORES: 'tblRed',
  TEABLE_KEY_REDATORES: 'tblKeyRed',
  TEABLE_EDITORES: 'tblEdi',
  TEABLE_KEY_EDITORES: 'tblKeyEdi',
  CADASTRO_ADMINS: 'chefe@empresa.com',
};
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
const CHEFE = 'chefe@empresa.com';
const par = (t: string): NoJSON => ({ type: 'paragraph', attrs: { tipo: 'locucao', confirmado: true }, content: [{ type: 'text', text: t }] });

/** Entra na sala do roteiro como o editor faz (o protocolo do y-websocket) e devolve o documento compartilhado. */
async function entrarNaSala(base: string, id: string, email: string) {
  const doc = new Y.Doc();
  const ws = new WebSocket(base.replace('http', 'ws') + `/api/colab/${id}`, { headers: { 'cf-access-authenticated-user-email': email } });
  ws.binaryType = 'arraybuffer';
  ws.on('message', (dados: ArrayBuffer) => {
    const d = dec.createDecoder(new Uint8Array(dados));
    if (dec.readVarUint(d) !== 0) return;
    const e = cod.createEncoder();
    cod.writeVarUint(e, 0);
    sinc.readSyncMessage(d, e, doc, ws);
    if (cod.length(e) > 1) ws.send(cod.toUint8Array(e));
  });
  doc.on('update', (u: Uint8Array, origem: unknown) => {
    if (origem === ws || ws.readyState !== 1) return;
    const e = cod.createEncoder();
    cod.writeVarUint(e, 0);
    sinc.writeUpdate(e, u);
    ws.send(cod.toUint8Array(e));
  });
  await new Promise<void>((ok) => ws.on('open', () => ok()));
  /** Troca o texto da folha por estes trechos (sem esperar a sala gravar). */
  const escrever = async (...trechos: string[]) => {
    doc.transact(() => {
      const frag = doc.getXmlFragment('doc');
      frag.delete(0, frag.length);
      for (const t of trechos) {
        const p = new Y.XmlElement('paragraph');
        p.setAttribute('tipo', 'locucao');
        p.insert(0, [new Y.XmlText(t)]);
        frag.push([p]);
      }
    });
    // o tempo de a mudança chegar ao servidor, bem menos que a espera da gravação (1,5 s)
    await new Promise((ok) => setTimeout(ok, 100));
  };
  return { doc, escrever, sair: () => ws.close() };
}

describe('o mandar e o aprovar com a sala aberta (#460)', () => {
  let servidor: Server;
  let base = '';
  const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
    fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const marina = como(MARINA);
  const chefe = como(CHEFE);
  const agir = (quem: typeof marina, id: string, acao: string) => quem(`/api/roteiros-escritos/${id}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao }) });

  beforeAll(async () => {
    const app = criarApp({ db: abrirBanco(':memory:'), env: {}, cadastros: criarCadastros(ENV, { buscar }) });
    servidor = createServer(app);
    servidor.on('upgrade', app.upgrade);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    for (const q of [marina, chefe]) await q('/api/eu');
  });
  afterAll(() => servidor.close());

  it('o passo guarda o texto da sala, e o aprovado não volta sozinho para aprovação quando a sala grava', async () => {
    const id = 'aprov-sala-1';
    expect((await marina('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo: 'Brasa na Panela 21/11' }) })).status).toBe(201);
    const r = await (await marina(`/api/roteiros/${id}`)).json();
    expect((await marina(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, meta: { ...r.meta, praca: 'RJ' }, doc: { type: 'doc', content: [par('O TEXTO GRAVADO.')] } }, nArtes: 0 }) })).status).toBe(200);

    const sala = await entrarNaSala(base, id, MARINA);
    try {
      sala.doc.getMap('meta').set('titulo', 'Brasa na Panela 21/11');
      await sala.escrever('O TEXTO DA FOLHA.');
      expect((await agir(marina, id, 'mandar')).status).toBe(200);
      expect((await agir(chefe, id, 'reprovar')).status).toBe(200);
      await sala.escrever('O TEXTO DA FOLHA.', 'CORRIGIDO NA HORA.');
      expect((await agir(marina, id, 'mandar')).status).toBe(200);
      // o aprovador leu, na primeira ida, o texto que estava na folha
      const { leitura } = await (await chefe(`/api/roteiros-escritos/${id}/aprovacao`)).json();
      expect(leitura.texto).toBe(textoParaAprovar({ type: 'doc', content: [par('O TEXTO DA FOLHA.')] }));

      // aprovar logo depois de uma mudança na folha: o aprovado é o texto da sala
      await sala.escrever('O TEXTO DA FOLHA.', 'CORRIGIDO NA HORA.', 'E MAIS UM.');
      expect((await agir(chefe, id, 'aprovar')).status).toBe(200);
      // passada a espera da gravação, o aprovado continua aprovado (o texto é o mesmo)
      await new Promise((ok) => setTimeout(ok, 1800));
      const { aprovacao } = await (await marina(`/api/roteiros-escritos/${id}/aprovacao`)).json();
      expect(aprovacao.estado).toBe('aprovado');
    } finally {
      sala.sair();
    }
  });
});
