// @vitest-environment node
import { createServer, type Server } from 'node:http';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import * as Y from 'yjs';
import * as sinc from 'y-protocols/sync';
import * as cod from 'lib0/encoding';
import * as dec from 'lib0/decoding';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp, fazerBackup } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { comTabelas } from '../servidor/tabelas-do-teable.mjs';
// @ts-expect-error módulo JS sem tipos
import { teableFalso } from './fixtures/teable-falso.mjs';

let servidor: Server;
let base = '';
let naSala: (id: string, mudar: (doc: Y.Doc) => void) => void;
const db = abrirBanco(':memory:');
const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
  fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
const ana = como('Ana.Lima@empresa.com');
const beto = como('beto@empresa.com');
const roteiro = (texto: string, publico = false) => ({
  roteiro: { meta: { titulo: 'Teste' }, doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: texto }] }] }, publico },
  nArtes: 1,
});
const salvar = (quem: typeof ana, id: string, corpo: object) => quem(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify(corpo) });

beforeAll(async () => {
  const app = criarApp({ db, env: { ACESSO: 'privado' } });
  naSala = app.naSala;
  servidor = createServer(app);
  servidor.on('upgrade', app.upgrade);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  base = `http://localhost:${(servidor.address() as { port: number }).port}`;
});
afterAll(() => servidor.close());

describe('servidor', () => {
  it('identifica pelo e-mail do Access e recusa quem não entrou', async () => {
    expect(await (await ana('/api/eu')).json()).toMatchObject({ email: 'ana.lima@empresa.com', nome: 'Ana Lima' });
    expect((await fetch(base + '/api/roteiros')).status).toBe(401);
    expect((await fetch(base + '/api/roteiros', { headers: { 'x-perfil-email': 'x@y.com' } })).status).toBe(401);
  });

  it('cada pessoa só vê o próprio roteiro', async () => {
    expect((await salvar(ana, 'roteiro-da-ana', roteiro('A'))).status).toBe(200);
    expect(await (await ana('/api/roteiros')).json()).toHaveLength(1);
    expect(await (await beto('/api/roteiros')).json()).toHaveLength(0);
    expect((await beto('/api/roteiros/roteiro-da-ana')).status).toBe(403);
    expect((await beto('/api/roteiros/roteiro-da-ana/versoes')).status).toBe(404);
  });

  it('público: os outros leem, mas não alteram nem apagam', async () => {
    await salvar(ana, 'roteiro-da-ana', roteiro('A', true));
    const lista = await (await beto('/api/roteiros')).json();
    expect(lista).toMatchObject([{ id: 'roteiro-da-ana', publico: true, meu: false, dono: { nome: 'Ana Lima' } }]);
    expect((await beto('/api/roteiros/roteiro-da-ana')).status).toBe(200);
    expect((await salvar(beto, 'roteiro-da-ana', roteiro('invadido'))).status).toBe(403);
    expect((await beto('/api/roteiros/roteiro-da-ana', { method: 'DELETE' })).status).toBe(404);
    expect((await beto('/api/roteiros/roteiro-da-ana/versoes')).status).toBe(404);
    // voltar a privado esconde de novo
    await salvar(ana, 'roteiro-da-ana', roteiro('A', false));
    expect((await beto('/api/roteiros/roteiro-da-ana')).status).toBe(403);
  });

  it('compartilhar com algumas pessoas', async () => {
    const carla = como('carla@empresa.com');
    for (const quem of [ana, beto, carla]) await quem('/api/eu');
    expect((await (await ana('/api/usuarios')).json()).map((u: { email: string }) => u.email)).toEqual(['beto@empresa.com', 'carla@empresa.com']);
    await salvar(ana, 'roteiro-da-ana', { roteiro: { ...roteiro('A').roteiro, compartilhadoCom: [{ email: 'Beto@empresa.com', editar: false }] }, nArtes: 1 });
    expect((await beto('/api/roteiros/roteiro-da-ana')).status).toBe(200);
    expect((await carla('/api/roteiros/roteiro-da-ana')).status).toBe(403);
    expect(await (await carla('/api/roteiros')).json()).toHaveLength(0);
    // quem recebeu lê, mas não altera nem vê com quem mais foi compartilhado
    expect((await salvar(beto, 'roteiro-da-ana', roteiro('invadido'))).status).toBe(403);
    expect((await (await beto('/api/roteiros/roteiro-da-ana')).json()).compartilhadoCom).toBeUndefined();
    expect((await (await ana('/api/roteiros/roteiro-da-ana')).json()).compartilhadoCom).toEqual([{ email: 'beto@empresa.com', editar: false }]);
    // salvar o texto sem mexer no compartilhamento mantém; lista vazia retira
    await salvar(ana, 'roteiro-da-ana', roteiro('A2'));
    expect((await beto('/api/roteiros/roteiro-da-ana')).status).toBe(200);
    await salvar(ana, 'roteiro-da-ana', { roteiro: { ...roteiro('A2').roteiro, compartilhadoCom: [] }, nArtes: 1 });
    expect((await beto('/api/roteiros/roteiro-da-ana')).status).toBe(403);
  });

  it('quem pode editar altera o conteúdo, mas não o compartilhamento', async () => {
    const carla = como('carla@empresa.com');
    await salvar(ana, 'a-quatro-maos', { roteiro: { ...roteiro('A').roteiro, compartilhadoCom: [{ email: 'beto@empresa.com', editar: true }, { email: 'carla@empresa.com', editar: false }] }, nArtes: 0 });
    expect(await (await beto('/api/roteiros/a-quatro-maos')).json()).toMatchObject({ meu: false, podeEditar: true });
    expect(await (await carla('/api/roteiros/a-quatro-maos')).json()).toMatchObject({ meu: false, podeEditar: false });
    // Beto edita e tenta abrir para todos: o texto entra, o compartilhamento não muda
    expect((await salvar(beto, 'a-quatro-maos', { roteiro: { ...roteiro('do Beto', true).roteiro, compartilhadoCom: [] }, nArtes: 0 })).status).toBe(200);
    const visto = await (await ana('/api/roteiros/a-quatro-maos')).json();
    expect(visto.doc.content[0].content[0].text).toBe('do Beto');
    expect(visto.publico).toBe(false);
    expect(visto.compartilhadoCom).toHaveLength(2);
    expect((await salvar(carla, 'a-quatro-maos', roteiro('da Carla'))).status).toBe(403);
    expect((await beto('/api/roteiros/a-quatro-maos', { method: 'DELETE' })).status).toBe(404);
  });

  it('#377: no modo privado, quem revisa (pode editar) vê as versões do texto; quem só lê, não', async () => {
    const carla = como('carla@empresa.com');
    expect((await beto('/api/roteiros/a-quatro-maos/versoes')).status).toBe(200);
    expect((await carla('/api/roteiros/a-quatro-maos/versoes')).status).toBe(404);
  });

  it('edição simultânea: quem edita sincroniza, quem só lê recebe e não altera', async () => {
    const entrar = (email: string) =>
      new Promise<{ ws: WebSocket; doc: Y.Doc }>((ok, erro) => {
        const ws = new WebSocket(base.replace('http', 'ws') + '/api/colab/a-quatro-maos', { headers: { 'cf-access-authenticated-user-email': email } });
        const doc = new Y.Doc();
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
          if (origem === ws) return;
          const e = cod.createEncoder();
          cod.writeVarUint(e, 0);
          sinc.writeUpdate(e, u);
          ws.send(cod.toUint8Array(e));
        });
        ws.on('open', () => {
          const e = cod.createEncoder();
          cod.writeVarUint(e, 0);
          sinc.writeSyncStep1(e, doc);
          ws.send(cod.toUint8Array(e));
          ok({ ws, doc });
        });
        ws.on('error', erro);
      });
    const pausa = () => new Promise((ok) => setTimeout(ok, 150));
    const a = await entrar('ana.lima@empresa.com');
    const b = await entrar('beto@empresa.com');
    const c = await entrar('carla@empresa.com');
    a.doc.getText('t').insert(0, 'Ana. ');
    await pausa();
    b.doc.getText('t').insert(5, 'Beto. ');
    await pausa();
    c.doc.getText('t').insert(0, 'CARLA NÃO PODE. ');
    await pausa();
    expect(a.doc.getText('t').toString()).toBe('Ana. Beto. ');
    expect(b.doc.getText('t').toString()).toBe('Ana. Beto. ');
    // quem só lê recebeu o texto dos outros; o que digitou ficou só com ela
    expect(c.doc.getText('t').toString()).toContain('Ana. Beto. ');
    for (const x of [a, b, c]) x.ws.close();
    await pausa();
    // quem não tem acesso nem conecta
    await expect(entrar('intruso@fora.com')).rejects.toThrow();
    // o documento ficou guardado: quem entra depois recebe tudo
    const d = await entrar('ana.lima@empresa.com');
    await pausa();
    expect(d.doc.getText('t').toString()).toBe('Ana. Beto. ');
    d.ws.close();
  });

  it('edição simultânea no roteiro sendo escrito (#191): quem escreve sincroniza e a sala grava; quem só comenta recebe e não altera', async () => {
    // a Ana é a autora; o Beto foi convidado a escrever; a Carla, a ler e comentar (como o designer)
    await salvar(ana, 'escrito-juntos', { roteiro: { ...roteiro('do PUT').roteiro, compartilhadoCom: [{ email: 'beto@empresa.com', editar: true }, { email: 'carla@empresa.com', editar: false }] }, nArtes: 0 });
    db.prepare("UPDATE roteiros SET escrito = 'sendo-escrito' WHERE id = ?").run('escrito-juntos');
    expect(await (await beto('/api/roteiros/escrito-juntos')).json()).toMatchObject({ podeEditar: true });
    expect(await (await como('carla@empresa.com')('/api/roteiros/escrito-juntos')).json()).toMatchObject({ podeEditar: false });

    /** Entra na sala como o editor entra: o texto no fragmento "doc" e o título no mapa "meta". Guarda o que a sala
        disse que gravou (a mensagem 4, com o vetor de estado gravado). */
    const entrar = (email: string) =>
      new Promise<{ ws: WebSocket; doc: Y.Doc; gravados: Map<number, number>[] }>((ok, erro) => {
        const ws = new WebSocket(base.replace('http', 'ws') + '/api/colab/escrito-juntos', { headers: { 'cf-access-authenticated-user-email': email } });
        const doc = new Y.Doc();
        const gravados: Map<number, number>[] = [];
        ws.binaryType = 'arraybuffer';
        ws.on('message', (dados: ArrayBuffer) => {
          const d = dec.createDecoder(new Uint8Array(dados));
          const tipo = dec.readVarUint(d);
          if (tipo === 4) gravados.push(Y.decodeStateVector(dec.readVarUint8Array(d)));
          if (tipo !== 0) return;
          const e = cod.createEncoder();
          cod.writeVarUint(e, 0);
          sinc.readSyncMessage(d, e, doc, ws);
          if (cod.length(e) > 1) ws.send(cod.toUint8Array(e));
        });
        doc.on('update', (u: Uint8Array, origem: unknown) => {
          if (origem === ws) return;
          const e = cod.createEncoder();
          cod.writeVarUint(e, 0);
          sinc.writeUpdate(e, u);
          ws.send(cod.toUint8Array(e));
        });
        ws.on('open', () => {
          const e = cod.createEncoder();
          cod.writeVarUint(e, 0);
          sinc.writeSyncStep1(e, doc);
          ws.send(cod.toUint8Array(e));
          ok({ ws, doc, gravados });
        });
        ws.on('error', erro);
      });
    const trecho = (doc: Y.Doc, texto: string, tipo = 'locucao') => {
      const p = new Y.XmlElement('paragraph');
      p.setAttribute('tipo', tipo);
      const t = new Y.XmlText();
      t.insert(0, texto);
      p.insert(0, [t]);
      const f = doc.getXmlFragment('doc');
      f.insert(f.length, [p]);
    };
    const textos = (doc: Y.Doc) => doc.getXmlFragment('doc').toArray().map((p) => (p as Y.XmlElement).toArray().map((t) => t.toString()).join(''));
    const pausa = (ms = 150) => new Promise((ok) => setTimeout(ok, ms));

    const a = await entrar('ana.lima@empresa.com');
    const b = await entrar('beto@empresa.com');
    const c = await entrar('carla@empresa.com');
    trecho(a.doc, 'NESTE SÁBADO, A BRASA DECIDE.');
    a.doc.getMap('meta').set('titulo', 'Desafio da Brasa');
    await pausa();
    trecho(b.doc, 'TRILHA: sobe a batida.', 'trilha');
    await pausa();
    // a Carla tenta escrever e trocar o título pela sala
    trecho(c.doc, 'CARLA NÃO PODE.');
    c.doc.getMap('meta').set('titulo', 'Título da Carla');
    await pausa();
    expect(textos(a.doc)).toEqual(['NESTE SÁBADO, A BRASA DECIDE.', 'TRILHA: sobe a batida.']);
    expect(textos(b.doc)).toEqual(textos(a.doc));
    expect(a.doc.getMap('meta').get('titulo')).toBe('Desafio da Brasa');
    // a Carla recebeu o texto dos dois; o que ela digitou ficou só com ela
    expect(textos(c.doc).slice(0, 2)).toEqual(textos(a.doc));

    // a sala grava sozinha e avisa a quem está nela até onde gravou: o que a Ana escreveu já está gravado
    for (let i = 0; i < 30 && !a.gravados.length; i++) await pausa(100);
    expect(a.gravados.at(-1)?.get(a.doc.clientID)).toBe(Y.decodeStateVector(Y.encodeStateVector(a.doc)).get(a.doc.clientID));
    // e o que se lê do roteiro é o texto da sala, não o do PUT; o status continua o de rascunho
    const lido = await (await ana('/api/roteiros/escrito-juntos')).json();
    expect(lido.doc.content.map((p: { content: { text: string }[] }) => p.content[0].text)).toEqual(['NESTE SÁBADO, A BRASA DECIDE.', 'TRILHA: sobe a batida.']);
    expect(lido.doc.content[1].attrs).toMatchObject({ tipo: 'trilha' });
    expect(lido.meta).toMatchObject({ titulo: 'Desafio da Brasa', status: 'rascunho' });
    expect(lido.semear).toBeUndefined();

    // com a sala aberta, um PUT da autora muda quem vê, mas não passa por cima do texto da sala
    expect((await salvar(ana, 'escrito-juntos', { roteiro: { ...roteiro('POR CIMA').roteiro, compartilhadoCom: [{ email: 'beto@empresa.com', editar: true }, { email: 'carla@empresa.com', editar: false }] }, nArtes: 0 })).status).toBe(200);
    // e quem só comenta continua recusado pela rota
    expect((await salvar(como('carla@empresa.com'), 'escrito-juntos', roteiro('PELA ROTA'))).status).toBe(403);
    for (const x of [a, b, c]) x.ws.close();
    await pausa(300);
    const depois = await (await beto('/api/roteiros/escrito-juntos')).json();
    expect(depois.doc.content.map((p: { content: { text: string }[] }) => p.content[0].text)).toEqual(['NESTE SÁBADO, A BRASA DECIDE.', 'TRILHA: sobe a batida.']);
    // fechada a sala, quem volta recebe o texto dela, sem a vez de preencher (não duplica)
    expect(depois.semear).toBeUndefined();
    const d = await entrar('ana.lima@empresa.com');
    await pausa();
    expect(textos(d.doc)).toEqual(['NESTE SÁBADO, A BRASA DECIDE.', 'TRILHA: sobe a batida.']);
    // o caminho dos comentários ao vivo (#192): o servidor põe na sala, num mapa à parte, e quem está nela recebe
    naSala('escrito-juntos', (doc) => doc.getMap('comentarios').set('c1', { texto: 'Cabe em 30 s?' }));
    await pausa();
    expect(d.doc.getMap('comentarios').get('c1')).toEqual({ texto: 'Cabe em 30 s?' });
    expect(textos(d.doc)).toHaveLength(2);
    d.ws.close();
  });

  it('guarda versões nos marcos e não repete conteúdo igual', async () => {
    await salvar(ana, 'com-historico', roteiro('um'));
    await salvar(ana, 'com-historico', roteiro('dois')); // menos de 5 min: não vira versão
    await salvar(ana, 'com-historico', { ...roteiro('três'), marco: 'exportou' });
    await salvar(ana, 'com-historico', { ...roteiro('três'), marco: 'exportou' }); // igual: não repete
    const versoes = await (await ana('/api/roteiros/com-historico/versoes')).json();
    expect(versoes.map((v: { n: number; motivo: string }) => [v.n, v.motivo])).toEqual([[2, 'exportou'], [1, 'criação']]);
    const v1 = await (await ana('/api/roteiros/com-historico/versoes/1')).json();
    expect(v1.doc.content[0].content[0].text).toBe('um');
  });

  it('apagar leva o histórico junto', async () => {
    expect((await ana('/api/roteiros/com-historico', { method: 'DELETE' })).status).toBe(200);
    // o link do apagado diz que ele foi apagado (410); o histórico não fica
    expect((await ana('/api/roteiros/com-historico')).status).toBe(410);
    expect((await ana('/api/roteiros/com-historico/versoes')).status).toBe(404);
  });

  it('roteiro grande demais recebe a resposta 413, sem a conexão cair', async () => {
    const grande = roteiro('x'.repeat(3 * 1024 * 1024));
    const r = await salvar(ana, 'grande-demais-1', grande);
    expect(r.status).toBe(413);
    expect((await r.json()).erro).toMatch(/grande/i);
  });

  it('edição simultânea recusa mensagem gigante', async () => {
    await salvar(ana, 'colab-gigante', roteiro('oi'));
    const ws = new WebSocket(base.replace('http', 'ws') + '/api/colab/colab-gigante', { headers: { 'cf-access-authenticated-user-email': 'ana.lima@empresa.com' } });
    await new Promise((ok) => ws.once('open', ok));
    const fechou = new Promise<number>((ok) => ws.once('close', (codigo) => ok(codigo)));
    ws.send(new Uint8Array(20 * 1024 * 1024));
    expect(await fechou).toBe(1009);
  });

  it('quem está em cada roteiro: o editor consulta na hora de escolher o próximo, só dos roteiros que a pessoa lê', async () => {
    await salvar(ana, 'na-sala-publico', roteiro('A', true));
    await salvar(ana, 'na-sala-privado', roteiro('B'));
    const entrar = async (id: string) => {
      const ws = new WebSocket(base.replace('http', 'ws') + `/api/colab/${id}`, { headers: { 'cf-access-authenticated-user-email': 'ana.lima@empresa.com' } });
      await new Promise((ok) => ws.once('open', ok));
      return ws;
    };
    const [a, b] = [await entrar('na-sala-publico'), await entrar('na-sala-privado')];
    const ana_ = { nome: 'Ana Lima', email: 'ana.lima@empresa.com' };
    expect(await (await beto('/api/no-roteiro')).json()).toEqual({ 'na-sala-publico': [ana_] });
    expect(await (await ana('/api/no-roteiro')).json()).toMatchObject({ 'na-sala-publico': [ana_], 'na-sala-privado': [ana_] });
    // saiu da sala: some da consulta
    const fechou = new Promise((ok) => a.once('close', ok));
    a.close();
    await fechou;
    await new Promise((ok) => setTimeout(ok, 50));
    expect(await (await beto('/api/no-roteiro')).json()).toEqual({});
    b.close();
  });

  it('backup diário em arquivo próprio', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'roteirista-'));
    expect(fazerBackup(db, pasta)).toMatch(/roteirista-\d{4}-\d{2}-\d{2}\.db$/);
    expect(fazerBackup(db, pasta)).toBeNull();
    expect(readdirSync(pasta)).toHaveLength(1);
  });

  it('a vez de preencher a sala é da aba: a mesma aba que lê de novo continua com ela; outra aba espera', async () => {
    // o modo estrito do React (e o recarregar a página) lê o roteiro duas vezes na mesma aba: a segunda leitura não pode
    // ficar 20 s esperando a vez que a primeira reservou e largou (#183)
    await salvar(ana, 'vez-da-aba', roteiro('A'));
    const ler = async (aba?: string) => (await (await ana('/api/roteiros/vez-da-aba', aba ? { headers: { 'x-aba-do-editor': aba } } : {})).json()).semear;
    expect(await ler('aba-1')).toBe(true);
    expect(await ler('aba-1')).toBe(true);
    expect(await ler('aba-2')).toBeUndefined();
    expect(await ler()).toBeUndefined();
    expect(await ler('aba-1')).toBe(true);
  });

  it('quem lê pela API, sem ser uma aba do editor, não fica com a vez de preencher a sala', async () => {
    // a semeadura dos e2e e as integrações leem o roteiro sem o cabeçalho da aba: a vez reservada a ninguém deixava a
    // folha da primeira aba de verdade travada por 20 s
    await salvar(ana, 'vez-sem-aba', roteiro('A'));
    const ler = async (aba?: string) => (await (await ana('/api/roteiros/vez-sem-aba', aba ? { headers: { 'x-aba-do-editor': aba } } : {})).json()).semear;
    expect(await ler()).toBeUndefined();
    expect(await ler('aba-1')).toBe(true);
  });
});

describe('#623: quem só lê abre o roteiro antes de quem escreve', () => {
  /** Entra na sala como o editor entra (o texto no fragmento "doc", os metadados no mapa "meta"), com a ficha da aba. */
  const entrar = (email: string, id: string, aba = '') =>
    new Promise<{ ws: WebSocket; doc: Y.Doc }>((ok, erro) => {
      const ws = new WebSocket(`${base.replace('http', 'ws')}/api/colab/${id}${aba ? `?aba=${aba}` : ''}`, { headers: { 'cf-access-authenticated-user-email': email } });
      const doc = new Y.Doc();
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
        if (origem === ws) return;
        const e = cod.createEncoder();
        cod.writeVarUint(e, 0);
        sinc.writeUpdate(e, u);
        ws.send(cod.toUint8Array(e));
      });
      ws.on('open', () => {
        const e = cod.createEncoder();
        cod.writeVarUint(e, 0);
        sinc.writeSyncStep1(e, doc);
        ws.send(cod.toUint8Array(e));
        ok({ ws, doc });
      });
      ws.on('error', erro);
    });
  const sair = async (x: { ws: WebSocket }) => {
    const fechou = new Promise((ok) => x.ws.once('close', ok));
    x.ws.close();
    await fechou;
    await new Promise((ok) => setTimeout(ok, 50));
  };
  /** Preenche a sala como a aba da vez preenche: o texto e os metadados do roteiro. */
  const preencher = (doc: Y.Doc, texto: string) => {
    const p = new Y.XmlElement('paragraph');
    const t = new Y.XmlText();
    t.insert(0, texto);
    p.insert(0, [t]);
    doc.getXmlFragment('doc').insert(0, [p]);
    doc.getMap('meta').set('titulo', 'Teste');
  };
  const ydoc = (id: string) => db.prepare('SELECT ydoc FROM roteiros WHERE id = ?').get(id).ydoc as Uint8Array | null;
  const textoDe = (r: { doc: { content: { content?: { text: string }[] }[] } }) => r.doc.content.map((p) => p.content?.map((t) => t.text).join('') ?? '');
  const ler = async (quem: typeof ana, id: string, aba = '') => (await quem(`/api/roteiros/${id}`, aba ? { headers: { 'x-aba-do-editor': aba } } : {})).json();
  const COM_QUEM = [
    { email: 'beto@empresa.com', editar: false },
    { email: 'carla@empresa.com', editar: true },
  ];
  const carla = como('carla@empresa.com');

  it('quem só lê abre primeiro e sai; o dono abre depois, preenche a sala com o texto e escreve sobre ele', async () => {
    await salvar(ana, 'lido-primeiro', { roteiro: { ...roteiro('O TEXTO GUARDADO').roteiro, compartilhadoCom: COM_QUEM }, nArtes: 0 });
    // o Beto só lê: o texto guardado, sem a sala e sem a vez de preencher
    const doBeto = await ler(beto, 'lido-primeiro', 'aba-beto');
    expect(doBeto).toMatchObject({ podeEditar: false, semSala: true });
    expect(doBeto.semear).toBeUndefined();
    expect(textoDe(doBeto)).toEqual(['O TEXTO GUARDADO']);
    // mesmo que ele entre na sala (ela nasce vazia) e saia, nada fica guardado
    await sair(await entrar('beto@empresa.com', 'lido-primeiro', 'aba-beto'));
    expect(ydoc('lido-primeiro')).toBeNull();

    // a dona abre depois: a vez de preencher é dela, com o texto guardado
    const daAna = await ler(ana, 'lido-primeiro', 'aba-ana');
    expect(daAna.semear).toBe(true);
    expect(textoDe(daAna)).toEqual(['O TEXTO GUARDADO']);
    const a = await entrar('ana.lima@empresa.com', 'lido-primeiro', 'aba-ana');
    preencher(a.doc, 'O TEXTO GUARDADO');
    // e escreve sobre ele
    const p = new Y.XmlElement('paragraph');
    const t = new Y.XmlText();
    t.insert(0, 'UMA LINHA NOVA');
    p.insert(0, [t]);
    a.doc.getXmlFragment('doc').insert(1, [p]);
    await sair(a);

    // a sala guardada tem o texto e a linha nova: quem abre depois recebe tudo, sem a vez de preencher (não duplica)
    expect(ydoc('lido-primeiro')).not.toBeNull();
    expect((await ler(ana, 'lido-primeiro', 'aba-ana-2')).semear).toBeUndefined();
    const b = await entrar('beto@empresa.com', 'lido-primeiro');
    await new Promise((ok) => setTimeout(ok, 150));
    expect(b.doc.getXmlFragment('doc').toArray().map((x) => (x as Y.XmlElement).toArray().join(''))).toEqual(['O TEXTO GUARDADO', 'UMA LINHA NOVA']);
    await sair(b);
  });

  it('quem abre com a vez de preencher e sai antes de preencher solta a vez: o dono preenche na hora', async () => {
    await salvar(ana, 'saiu-sem-preencher', { roteiro: { ...roteiro('O TEXTO DA FESTA').roteiro, compartilhadoCom: COM_QUEM }, nArtes: 0 });
    // a Carla pode editar e abre primeiro (como a revisão em leitura de quem revisa): fica com a vez
    expect((await ler(carla, 'saiu-sem-preencher', 'aba-carla')).semear).toBe(true);
    // e outra aba espera a vez dela
    expect((await ler(ana, 'saiu-sem-preencher', 'aba-ana')).semear).toBeUndefined();
    // a Carla entra na sala e sai antes de preencher: a sala vazia não fica guardada, e a vez cai
    await sair(await entrar('carla@empresa.com', 'saiu-sem-preencher', 'aba-carla'));
    expect(ydoc('saiu-sem-preencher')).toBeNull();
    const daAna = await ler(ana, 'saiu-sem-preencher', 'aba-ana');
    expect(daAna.semear).toBe(true);
    expect(textoDe(daAna)).toEqual(['O TEXTO DA FESTA']);
  });

  it('a vez continua com a aba que ainda está na sala, mesmo que outra conexão dela saia', async () => {
    await salvar(ana, 'aba-com-duas', { roteiro: { ...roteiro('A').roteiro, compartilhadoCom: COM_QUEM }, nArtes: 0 });
    expect((await ler(carla, 'aba-com-duas', 'aba-carla')).semear).toBe(true);
    const um = await entrar('carla@empresa.com', 'aba-com-duas', 'aba-carla');
    const dois = await entrar('carla@empresa.com', 'aba-com-duas', 'aba-carla');
    await sair(um);
    expect((await ler(ana, 'aba-com-duas', 'aba-ana')).semear).toBeUndefined();
    await sair(dois);
  });

  it('o documento vazio guardado antes da correção conta como vazio: quem edita preenche, quem só lê lê o texto', async () => {
    await salvar(ana, 'guardado-vazio', { roteiro: { ...roteiro('O TEXTO QUE FICOU').roteiro, compartilhadoCom: COM_QUEM }, nArtes: 0 });
    db.prepare('UPDATE roteiros SET ydoc = ? WHERE id = ?').run(Y.encodeStateAsUpdate(new Y.Doc()), 'guardado-vazio');
    const doBeto = await ler(beto, 'guardado-vazio', 'aba-beto');
    expect(doBeto.semSala).toBe(true);
    expect(textoDe(doBeto)).toEqual(['O TEXTO QUE FICOU']);
    const daAna = await ler(ana, 'guardado-vazio', 'aba-ana');
    expect(daAna.semear).toBe(true);
    expect(textoDe(daAna)).toEqual(['O TEXTO QUE FICOU']);
  });

  /** Um roteiro escrito da Ana com texto e sem documento da sala guardado (#621: a edição marca trechos pela Pauta). */
  const escrito = async (id: string, texto: string) => {
    await salvar(ana, id, { roteiro: { ...roteiro(texto).roteiro, compartilhadoCom: COM_QUEM }, nArtes: 0 });
    db.prepare("UPDATE roteiros SET escrito = 'sendo-escrito' WHERE id = ?").run(id);
  };
  const TRECHO = { id: 't1', arquivo: 'cena.mp4', caminho: 'C:\\bruto\\cena.mp4', ini: 10, fim: 15, usar: true, nota: 'a praça' };
  const marcar = (id: string) => ana(`/api/roteiros-escritos/${id}/decupagem`, { method: 'POST', body: JSON.stringify({ mudancas: [{ marcar: TRECHO }] }) });
  const notas = (meta: { decupagem?: { nota: string }[] }) => (meta.decupagem ?? []).map((t) => t.nota);

  it('o trecho marcado pela Pauta com a sala fechada e sem documento guardado não conta como sala preenchida (#621)', async () => {
    await escrito('trecho-sem-sala', 'O TEXTO DA PAUTA');
    expect((await marcar('trecho-sem-sala')).status).toBe(200);
    // nada de documento só com os metadados: a próxima aba preenche a sala, com o texto e com o trecho
    expect(ydoc('trecho-sem-sala')).toBeNull();
    const daAna = await ler(ana, 'trecho-sem-sala', 'aba-ana');
    expect(daAna.semear).toBe(true);
    expect(textoDe(daAna)).toEqual(['O TEXTO DA PAUTA']);
    expect(notas(daAna.meta)).toEqual(['a praça']);
    expect((await ler(beto, 'trecho-sem-sala')).semSala).toBe(true);
  });

  it('o trecho que chega pela Pauta com a sala aberta e vazia não a preenche; quem preenche depois fica com o trecho (#621)', async () => {
    await escrito('trecho-sala-vazia', 'O TEXTO DA SALA');
    // a vez é da Carla, que entra e ainda não preencheu
    const daCarla = await ler(carla, 'trecho-sala-vazia', 'aba-carla');
    expect(daCarla.semear).toBe(true);
    const c = await entrar('carla@empresa.com', 'trecho-sala-vazia', 'aba-carla');
    expect((await marcar('trecho-sala-vazia')).status).toBe(200);
    await new Promise((ok) => setTimeout(ok, 100));
    expect(c.doc.getMap('meta').size).toBe(0);
    // a Carla sai sem preencher: nada fica guardado, a vez cai, e a Ana preenche com o texto e o trecho
    await sair(c);
    expect(ydoc('trecho-sala-vazia')).toBeNull();
    const daAna = await ler(ana, 'trecho-sala-vazia', 'aba-ana');
    expect(daAna.semear).toBe(true);
    expect(notas(daAna.meta)).toEqual(['a praça']);

    // a Ana preenche como a folha preenche (o texto e os metadados que leu) e sai: o trecho continua no roteiro e na sala
    const a = await entrar('ana.lima@empresa.com', 'trecho-sala-vazia', 'aba-ana');
    preencher(a.doc, 'O TEXTO DA SALA');
    a.doc.transact(() => Object.entries(daAna.meta).forEach(([k, v]) => a.doc.getMap('meta').set(k, v)));
    await sair(a);
    expect(notas((await ler(ana, 'trecho-sala-vazia')).meta)).toEqual(['a praça']);
    const guardado = new Y.Doc();
    Y.applyUpdate(guardado, ydoc('trecho-sala-vazia')!);
    expect(notas(guardado.getMap('meta').toJSON())).toEqual(['a praça']);
  });

  it('quem preenche com a leitura de antes do trecho não apaga o trecho que chegou no meio (#621)', async () => {
    await escrito('trecho-no-meio', 'O TEXTO DO MEIO');
    const daAna = await ler(ana, 'trecho-no-meio', 'aba-ana');
    expect(daAna.semear).toBe(true);
    expect(notas(daAna.meta)).toEqual([]);
    const a = await entrar('ana.lima@empresa.com', 'trecho-no-meio', 'aba-ana');
    expect((await marcar('trecho-no-meio')).status).toBe(200);
    // preenche com a meta lida antes do trecho
    preencher(a.doc, 'O TEXTO DO MEIO');
    a.doc.transact(() => Object.entries(daAna.meta).forEach(([k, v]) => a.doc.getMap('meta').set(k, v)));
    await new Promise((ok) => setTimeout(ok, 100));
    await sair(a);
    expect(notas((await ler(ana, 'trecho-no-meio')).meta)).toEqual(['a praça']);
    // e o próximo trecho pela Pauta junta com ele
    const outro = { ...TRECHO, id: 't2', ini: 30, fim: 35, nota: 'o coreto' };
    expect((await ana('/api/roteiros-escritos/trecho-no-meio/decupagem', { method: 'POST', body: JSON.stringify({ mudancas: [{ marcar: outro }] }) })).status).toBe(200);
    expect(notas((await ler(ana, 'trecho-no-meio')).meta).sort()).toEqual(['a praça', 'o coreto']);
  });

  it('o vazio nunca passa por cima do roteiro escrito: a sala que fecha vazia não grava, e a que só tem os metadados grava só eles', async () => {
    await salvar(ana, 'escrito-sem-sala', { roteiro: { ...roteiro('O TEXTO ESCRITO').roteiro, compartilhadoCom: COM_QUEM }, nArtes: 0 });
    db.prepare("UPDATE roteiros SET escrito = 'sendo-escrito' WHERE id = ?").run('escrito-sem-sala');
    const antes = db.prepare('SELECT doc FROM roteiros WHERE id = ?').get('escrito-sem-sala').doc;
    // quem só lê entra e sai; quem escreve entra e sai sem preencher
    await sair(await entrar('beto@empresa.com', 'escrito-sem-sala'));
    await sair(await entrar('carla@empresa.com', 'escrito-sem-sala'));
    expect(ydoc('escrito-sem-sala')).toBeNull();
    // a sala que recebe só os metadados (sem o texto) grava o título, e o texto do roteiro fica
    const a = await entrar('ana.lima@empresa.com', 'escrito-sem-sala');
    a.doc.getMap('meta').set('titulo', 'Só o título');
    await new Promise((ok) => setTimeout(ok, 150));
    await sair(a);
    expect(db.prepare('SELECT doc FROM roteiros WHERE id = ?').get('escrito-sem-sala').doc).toBe(antes);
    const lido = await ler(ana, 'escrito-sem-sala');
    expect(textoDe(lido)).toEqual(['O TEXTO ESCRITO']);
    expect(lido.meta.titulo).toBe('Só o título');
  });
});

describe('vocabulário do Teable', () => {
  it('agrupa as chaves por atração, lista redatores e aguenta o Teable fora do ar', async () => {
    // @ts-expect-error módulo JS sem tipos
    const { criarVocabulario } = await import('../servidor/vocabulario.mjs');
    const tabelas: Record<string, unknown[]> = {
      tblA: [
        { fields: { key: 'S TARDE', atracoes: 'Sessão da Tarde' } },
        { fields: { key: 'STARDE', atracoes: 'Sessão da Tarde' } },
        { fields: { key: 'CASA', atracoes: 'É de Casa' } },
      ],
      tblR: [{ fields: { redator: 'Fulana de Tal', key: [{ id: 'k1', title: 'FTAL' }], ativo: 'ativo' } }, { fields: { redator: 'Beltrano Silva', ativo: 'inativo' } }, { fields: { redator: 'Sicrana Lopes' } }],
    };
    let fora = false;
    const pedidos: string[] = [];
    const buscar = (async (url: string, init: { headers: Record<string, string> }) => {
      pedidos.push(url + ' ' + init.headers.authorization);
      if (fora) throw new Error('fora do ar');
      const id = /table\/(\w+)\/record/.exec(url)![1];
      return { ok: true, json: async () => ({ records: tabelas[id] }) };
    }) as unknown as typeof fetch;
    const v = criarVocabulario({ TEABLE_URL: 'http://teable:3000/', TEABLE_TOKEN: 'segredo', TEABLE_ATRACOES: 'tblA', TEABLE_REDATORES: 'tblR' }, buscar);
    expect(await v.ler()).toEqual({
      programas: [
        { nome: 'É de Casa', chaves: ['CASA'] },
        { nome: 'Sessão da Tarde', chaves: ['S TARDE', 'STARDE'] },
      ],
      redatores: [
        { nome: 'Beltrano Silva', keys: [], ativo: false },
        { nome: 'Fulana de Tal', keys: ['FTAL'], ativo: true },
        { nome: 'Sicrana Lopes', keys: [], ativo: true },
      ],
      editores: [],
      pauta: [],
    });
    expect(pedidos[0]).toBe('http://teable:3000/api/table/tblA/record?fieldKeyType=name&take=1000&skip=0 Bearer segredo');
    await v.ler();
    expect(pedidos.length).toBe(2); // dentro da validade, não pergunta de novo

    fora = true;
    const semRede = criarVocabulario({ TEABLE_URL: 'http://x', TEABLE_TOKEN: 't', TEABLE_ATRACOES: 'tblA' }, buscar);
    expect(await semRede.ler()).toEqual({ programas: [], redatores: [], editores: [], pauta: [] });
    expect(await criarVocabulario({}, buscar).ler()).toEqual({ programas: [], redatores: [], editores: [], pauta: [] });
  });
});

describe('pauta da edição no Teable', () => {
  it('para a mesma claquete vale o expediente mais recente; a visão entra no pedido', async () => {
    // @ts-expect-error módulo JS sem tipos
    const { criarVocabulario } = await import('../servidor/vocabulario.mjs');
    const pedidos: string[] = [];
    const buscar = (async (url: string) => {
      pedidos.push(url);
      const registros = url.includes('tblE')
        ? [{ fields: { editor: 'Fulano Silva' } }, { fields: { editor: 'Beltrana Souza' } }]
        : [
            { fields: { key: 'FESTA 26 10', editor: [{ id: 'rec1', title: 'Fulano Silva' }], data: '2026-10-24', expediente_inicio: '2026-10-24 06:00' } },
            { fields: { key: 'FESTA 26 10', claquete: 'Festa 26/10 (AH)', editor: [{ id: 'rec2', title: 'Beltrana Souza' }], data: '2026-10-25', expediente_inicio: '2026-10-25 14:00' } },
            { fields: { key: 'FINALIZAR', editor: 'Fulano Silva', data: '2026-10-25' } },
          ];
      return { ok: true, json: async () => ({ records: registros }) };
    }) as unknown as typeof fetch;
    const v = await criarVocabulario({ TEABLE_URL: 'http://teable:3000', TEABLE_TOKEN: 't', TEABLE_EDITORES: 'tblE', TEABLE_PAUTA: 'tblP', TEABLE_PAUTA_VISAO: 'viwRecentes' }, buscar).ler();
    expect(v.editores).toEqual(['Beltrana Souza', 'Fulano Silva']);
    expect(v.pauta).toEqual([{ chave: 'FESTA 26 10', editor: 'Beltrana Souza', claquete: 'Festa 26/10 (AH)' }, { chave: 'FINALIZAR', editor: 'Fulano Silva', claquete: '' }]);
    expect(pedidos.find((u) => u.includes('tblP'))).toContain('&viewId=viwRecentes');
  });
});

describe('pauta grande pela API', () => {
  it('lê do mais novo para o mais antigo e para quando passa de 45 dias', async () => {
    // @ts-expect-error módulo JS sem tipos
    const { criarVocabulario } = await import('../servidor/vocabulario.mjs');
    const hoje = Date.now();
    const dia = (n: number) => new Date(hoje - n * 86400000).toISOString().slice(0, 10);
    // 3500 linhas, as mais novas por último na ordem da tabela
    const linhas = Array.from({ length: 3500 }, (_, i) => ({ fields: { key: `CHAMADA ${i}`, editor: 'Fulano', data: dia(3499 - i) } }));
    linhas.push({ fields: { key: 'AFROPUNK 8 11', editor: 'Alan', data: dia(20) } });
    const pedidos: string[] = [];
    const buscar = (async (url: string) => {
      pedidos.push(url);
      if (url.endsWith('/field')) return { ok: true, json: async () => [{ id: 'fldData', name: 'data' }, { id: 'fldKey', name: 'key' }] };
      const u = new URL(url);
      const pular = Number(u.searchParams.get('skip'));
      const ordem = u.searchParams.get('orderBy');
      const lista = ordem?.includes('fldData') ? [...linhas].sort((a, b) => b.fields.data.localeCompare(a.fields.data)) : linhas;
      return { ok: true, json: async () => ({ records: lista.slice(pular, pular + 1000) }) };
    }) as unknown as typeof fetch;
    const v = await criarVocabulario({ TEABLE_URL: 'http://teable:3000', TEABLE_TOKEN: 't', TEABLE_PAUTA: 'tblP' }, buscar).ler();
    expect(v.pauta.find((p: { chave: string }) => p.chave === 'AFROPUNK 8 11')?.editor).toBe('Alan');
    expect(v.pauta.length).toBeLessThan(60);
    expect(pedidos.filter((u) => u.includes('/record')).length).toBe(1);
  });
});

describe('pauta direto no Postgres do Teable', () => {
  it('consulta por chave, tenta sem a praça e volta para a API se o banco falhar', async () => {
    // @ts-expect-error módulo JS sem tipos
    const { criarPauta } = await import('../servidor/pauta.mjs');
    const vocabulario = { ler: async () => ({ pauta: [{ chave: 'FESTA 26 10', editor: 'Pela Api', claquete: 'Festa 26/10' }] }) };
    const env = { TEABLE_PG_URL: 'postgres://x', TEABLE_PG_ESQUEMA: 'bseABC', ...comTabelas({ EDICAO_producao: 'demandasXYZ' }) };
    const consultas: unknown[][] = [];
    let fora = false;
    const abrir = async () => ({
      query: async (sql: string, params: unknown[] = []) => {
        consultas.push([sql, params]);
        if (fora) throw new Error('conexão recusada');
        if (params[0] === 'RODA 25 10') return { rows: [{ editor: 'Da Manutenção', claquete: 'Roda 25/10 (MNT)' }] };
        return { rows: params[0] === 'FESTA 26 10' ? [{ editor: 'Do Banco', claquete: 'Festa 26/10 (AH)' }] : [] };
      },
    });
    const pauta = criarPauta(env, vocabulario, abrir);
    expect(await pauta.achar('FESTA 26 10')).toEqual({ editor: 'Do Banco', claquete: 'Festa 26/10 (AH)' });
    expect(consultas[0][0]).toContain('"bseABC"."demandasXYZ"');
    expect(consultas[0][1]).toEqual(['FESTA 26 10']);
    // achou só sem a praça: vale o editor, não a grafia
    expect(await pauta.achar('FESTA 26 10 REDE')).toEqual({ editor: 'Do Banco', claquete: '' });
    expect(await pauta.achar('NADA 1 1')).toEqual({ editor: '', claquete: '' });
    // a manutenção só vale pela linha "(MNT)", e não pela da primeira
    expect(await pauta.achar('FESTA 26 10 MANUT')).toEqual({ editor: '', claquete: '' });
    expect(await pauta.achar('RODA 25 10 MANUT')).toEqual({ editor: 'Da Manutenção', claquete: 'Roda 25/10 (MNT)' });
    expect(await pauta.achar('RODA 25 10 MANUT SP')).toEqual({ editor: 'Da Manutenção', claquete: '' });
    fora = true;
    expect(await pauta.achar('FESTA 26 10')).toEqual({ editor: 'Pela Api', claquete: 'Festa 26/10' });
    // nome de tabela que não é um identificador simples não entra na consulta
    expect(criarPauta({ ...env, ...comTabelas({ EDICAO_producao: 'x"; drop' }) }, vocabulario, abrir).comBanco).toBe(false);
  });
});

describe('modo aberto (padrão)', () => {
  it('todos veem, editam e apagam todos os roteiros', async () => {
    const banco = abrirBanco(':memory:');
    const app = criarApp({ db: banco, env: {} });
    const s = createServer(app);
    await new Promise<void>((ok) => s.listen(0, ok));
    const url = `http://localhost:${(s.address() as { port: number }).port}`;
    const pedir = (email: string) => (caminho: string, init: RequestInit = {}) =>
      fetch(url + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
    const [a, b] = [pedir('ana@empresa.com'), pedir('beto@empresa.com')];
    try {
      expect((await a('/api/roteiros/aberto-0001', { method: 'PUT', body: JSON.stringify(roteiro('da Ana')) })).status).toBeLessThan(300);
      const lista = (await (await b('/api/roteiros')).json()) as { id: string; meu: boolean; podeEditar: boolean; aberto: boolean }[];
      expect(lista).toMatchObject([{ id: 'aberto-0001', meu: false, podeEditar: true, aberto: true }]);
      expect(await (await b('/api/roteiros/aberto-0001')).json()).toMatchObject({ meu: false, podeEditar: true, aberto: true });
      expect(((await (await b('/api/roteiros')).json()) as { revisadoPor: unknown }[])[0].revisadoPor).toBeNull();
      expect((await b('/api/roteiros/aberto-0001', { method: 'PUT', body: JSON.stringify(roteiro('mexido pelo Beto')) })).status).toBeLessThan(300);
      // quem mexe depois que o roteiro chegou aparece na fila como "revisado por"
      expect(((await (await a('/api/roteiros')).json()) as { revisadoPor: unknown }[])[0].revisadoPor).toEqual({ nome: 'Beto', email: 'beto@empresa.com' });
      expect((await b('/api/roteiros/aberto-0001', { method: 'DELETE' })).status).toBeLessThan(300);
      expect(await (await a('/api/roteiros')).json()).toEqual([]);
    } finally {
      s.close();
    }
  });
});

describe('fila ao vivo: correções da revisão', () => {
  const ouvir = (url: string, email: string, origin?: string) =>
    new Promise<{ ws: WebSocket; recebidos: { tipo: string; id?: string }[] }>((ok, erro) => {
      const ws = new WebSocket(url.replace('http', 'ws') + '/api/eventos', { headers: { 'cf-access-authenticated-user-email': email, ...(origin ? { origin } : {}) } });
      const recebidos: { tipo: string; id?: string }[] = [];
      ws.on('message', (m) => recebidos.push(JSON.parse(String(m))));
      ws.on('open', () => ok({ ws, recebidos }));
      ws.on('error', erro);
    });
  const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  const corpo = (texto: string) => JSON.stringify(roteiro(texto));

  it('recusa conexão em tempo real vinda de outro site', async () => {
    await expect(ouvir(base, 'ana@empresa.com', 'https://outro-site.example')).rejects.toThrow(/403/);
    const { ws } = await ouvir(base, 'ana@empresa.com', base);
    ws.close();
  });

  it('modo privado: quem não pode ler não fica sabendo do roteiro', async () => {
    const carla = await ouvir(base, 'carla@empresa.com');
    await ana('/api/roteiros/so-da-ana-01', { method: 'PUT', body: corpo('segredo') });
    await espera(150);
    carla.ws.close();
    expect(carla.recebidos.filter((e) => e.id === 'so-da-ana-01')).toEqual([]);
  });

  it('modo aberto: mexer só no texto avisa a fila de quem revisou, uma vez por revisor', async () => {
    const banco = abrirBanco(':memory:');
    const app = criarApp({ db: banco, env: {} });
    const s = createServer(app);
    s.on('upgrade', app.upgrade);
    await new Promise<void>((ok) => s.listen(0, ok));
    const url = `http://localhost:${(s.address() as { port: number }).port}`;
    const put = (email: string, texto: string) =>
      fetch(url + '/api/roteiros/rubrica-0001', { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: corpo(texto) });
    try {
      await put('ana@empresa.com', 'v1');
      const fila = await ouvir(url, 'carla@empresa.com');
      await put('beto@empresa.com', 'v2'); // novo revisor: avisa
      await put('beto@empresa.com', 'v3'); // mesmo revisor, só texto: não avisa de novo
      await espera(150);
      fila.ws.close();
      expect(fila.recebidos.filter((e) => e.tipo === 'alterado').length).toBe(1);
    } finally {
      s.close();
      await app.fechar();
    }
  });
});

describe('cópia local do Teable', () => {
  const copiaEmMemoria = () => {
    const m = new Map<string, { dados: unknown; em: string }>();
    return { ler: (k: string) => m.get(k) ?? null, guardar: (k: string, d: unknown) => void m.set(k, { dados: JSON.parse(JSON.stringify(d)), em: '2026-11-19T10:00:00.000Z' }) };
  };
  it('com o Teable fora do ar (até depois de reiniciar), vale a última leitura boa', async () => {
    // @ts-expect-error módulo JS sem tipos
    const { criarVocabulario } = await import('../servidor/vocabulario.mjs');
    const copia = copiaEmMemoria();
    const env = { TEABLE_URL: 'http://teable:3000', TEABLE_TOKEN: 't', TEABLE_ATRACOES: 'tblA' };
    const ok = (async () => ({ ok: true, json: async () => ({ records: [{ fields: { key: 'CASA', atracoes: 'É de Casa' } }] }) })) as unknown as typeof fetch;
    const fora = (async () => {
      throw new Error('fora do ar');
    }) as unknown as typeof fetch;
    expect((await criarVocabulario(env, ok, null, copia).ler()).programas).toEqual([{ nome: 'É de Casa', chaves: ['CASA'] }]);
    // "reiniciou": instância nova, Teable fora do ar
    expect((await criarVocabulario(env, fora, null, copia).ler()).programas).toEqual([{ nome: 'É de Casa', chaves: ['CASA'] }]);
  });
  it('com o Postgres fora do ar, a pauta vem da cópia', async () => {
    // @ts-expect-error módulo JS sem tipos
    const { criarPauta } = await import('../servidor/pauta.mjs');
    const copia = copiaEmMemoria();
    // a única cópia da pauta é a das linhas (#205): a chave de cada linha vem junto
    const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    copia.guardar('pauta-pg-linhas', { dias: { [hoje]: new Date().toISOString() }, linhas: [{ id: 'rec1', key: 'FESTA 26 10', claquete: 'Festa 26/10 (AH)', editor: { title: 'Fulano Silva' }, data: `${hoje}T12:00:00.000Z`, dia: hoje }] });
    const abrir = async () => ({
      query: async () => {
        throw new Error('conexão recusada');
      },
    });
    const vazio = { ler: async () => ({ pauta: [] }) };
    const pauta = criarPauta({ TEABLE_PG_URL: 'postgres://x', TEABLE_PG_ESQUEMA: 'bseA', ...comTabelas({ EDICAO_producao: 'demandasB' }) }, vazio, abrir, null, copia);
    try {
      expect(await pauta.achar('FESTA 26 10')).toEqual({ editor: 'Fulano Silva', claquete: 'Festa 26/10 (AH)' });
      expect(await pauta.achar('OUTRA 1 1')).toEqual({ editor: '', claquete: '' });
    } finally {
      pauta.parar();
    }
  });
  it('dias que não são seguidos (#637): a Pauta lê cada um, e a cópia de um dia nunca some sem ter sido lido', async () => {
    // @ts-expect-error módulo JS sem tipos
    const { criarPauta } = await import('../servidor/pauta.mjs');
    const copia = copiaEmMemoria();
    const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    // como o Repetir do dia vazio pede: o mesmo dia na semana passada e ontem, com a anteontem no meio
    const [semanaPassada, anteontem, ontem] = [dia(-8), dia(-2), dia(-1)];
    const linha = (id: string, d: string) => ({ id, key: `PEÇA ${id}`, claquete: `Peça ${id}`, editor: { title: 'Fulano Silva' }, data: `${d}T15:00:00.000Z` });
    const teable = teableFalso({ EDICAO_producao: 'demandasB' }, { base: 'bseA', registros: { EDICAO_producao: [semanaPassada, anteontem, ontem].map((d, i) => ({ id: `rec${i}`, fields: linha(`rec${i}`, d) })) } });
    // a cópia velha dos três dias: a releitura renova a dos lidos, a do meio fica como estava
    const velha = new Date(Date.now() - 3_600_000).toISOString();
    copia.guardar('pauta-pg-linhas', { dias: { [semanaPassada]: velha, [anteontem]: velha, [ontem]: velha }, linhas: [semanaPassada, anteontem, ontem].map((d, i) => ({ ...linha(`rec${i}`, d), dia: d })) });
    const pauta = criarPauta({ TEABLE_PG_URL: 'postgres://x', TEABLE_PG_ESQUEMA: 'bseA', ...comTabelas({ EDICAO_producao: 'demandasB' }) }, { ler: async () => ({ pauta: [] }) }, teable.abrirPg, null, copia);
    try {
      const lidas = await pauta.dias([semanaPassada, ontem]);
      expect(lidas.linhas.map((l: { dia: string }) => l.dia)).toEqual([semanaPassada, ontem]);
      const guardada = copia.ler('pauta-pg-linhas')?.dados as { linhas: { dia: string }[] };
      expect(guardada.linhas.map((l) => l.dia).sort()).toEqual([semanaPassada, anteontem, ontem]);
      // com o Postgres fora, os dois dias saem da cópia
      teable.estado.fora = true;
      const daCopia = await pauta.dias([semanaPassada, ontem]);
      expect([daCopia.origem, daCopia.linhas.map((l: { dia: string }) => l.dia)]).toEqual(['copia', [semanaPassada, ontem]]);
    } finally {
      pauta.parar();
    }
  });
});

describe('cor de destaque', () => {
  it('cada um escolhe a sua; inválida é recusada; vazio volta para a sorteada', async () => {
    const ana = (c: string, init: RequestInit = {}) => fetch(base + c, { ...init, headers: { 'cf-access-authenticated-user-email': 'ana.lima@empresa.com', 'content-type': 'application/json' } });
    expect((await ana('/api/eu/cor', { method: 'PUT', body: JSON.stringify({ cor: '#2E7D32' }) })).status).toBe(200);
    expect(await (await ana('/api/cores')).json()).toContainEqual({ email: 'ana.lima@empresa.com', cor: '#2e7d32' });
    expect((await ana('/api/eu/cor', { method: 'PUT', body: JSON.stringify({ cor: 'red; x' }) })).status).toBe(400);
    await ana('/api/eu/cor', { method: 'PUT', body: JSON.stringify({ cor: '' }) });
    expect((await (await ana('/api/cores')).json()).some((c: { email: string }) => c.email === 'ana.lima@empresa.com')).toBe(false);
  });
});

describe('vocabulário depois de um cadastro', () => {
  it('renovar espera a leitura em curso e lê de novo, com o que acabou de entrar', async () => {
    // @ts-expect-error módulo JS sem tipos
    const { criarVocabulario } = await import('../servidor/vocabulario.mjs');
    let atracoes = [{ fields: { key: 'SHOW', atracoes: 'Show da Noite' } }];
    let soltar: () => void = () => {};
    let leituras = 0;
    const buscar = (async () => {
      const lista = atracoes; // a leitura enxerga a tabela como estava quando começou
      if (leituras++ === 0) await new Promise<void>((ok) => (soltar = ok)); // só a primeira demora
      return { ok: true, json: async () => ({ records: lista }) };
    }) as unknown as typeof fetch;
    const v = criarVocabulario({ TEABLE_URL: 'http://teable', TEABLE_TOKEN: 't', TEABLE_ATRACOES: 'tblA' }, buscar);
    const lendo = v.ler();
    await new Promise((ok) => setTimeout(ok, 10)); // a primeira leitura já pediu a tabela (sem a atração nova)
    atracoes = [...atracoes, { fields: { key: 'FESTA', atracoes: 'Festa na Praça' } }];
    const renovado = v.renovar();
    await new Promise((ok) => setTimeout(ok, 10));
    soltar();
    await lendo;
    expect((await renovado).programas.map((p: { nome: string }) => p.nome)).toContain('Festa na Praça');
  });
});

describe('metadados mudados por fora do editor', () => {
  it('chegam ao documento compartilhado guardado, para a próxima abertura não trazer os antigos', async () => {
    const ana = como('ana.lima@empresa.com');
    await salvar(ana, 'roteiro-meta-1', { roteiro: { ...roteiro('A').roteiro, meta: { titulo: 'T', programa: '', substitui: 'outro' } }, nArtes: 0 });
    // alguém já abriu o roteiro: há um estado guardado da sala, com os metadados de então
    const d = new Y.Doc();
    d.getMap('meta').set('titulo', 'T');
    d.getMap('meta').set('programa', '');
    d.getMap('meta').set('substitui', 'outro');
    db.prepare('UPDATE roteiros SET ydoc = ? WHERE id = ?').run(Y.encodeStateAsUpdate(d), 'roteiro-meta-1');
    // cadastro reconheceu a atração e "manter as duas" tirou o substitui, tudo por fora do editor
    await salvar(ana, 'roteiro-meta-1', { roteiro: { ...roteiro('A').roteiro, meta: { titulo: 'T', programa: 'Festa na Praça' } }, nArtes: 0 });
    const guardado = new Y.Doc();
    Y.applyUpdate(guardado, db.prepare('SELECT ydoc FROM roteiros WHERE id = ?').get('roteiro-meta-1').ydoc);
    expect(guardado.getMap('meta').toJSON()).toEqual({ titulo: 'T', programa: 'Festa na Praça' });
  });
});

describe('tour da revisão', () => {
  it('/api/eu diz se a pessoa já viu o tour, e a rota grava a data só para ela', async () => {
    const dani = como('dani.tour@empresa.com');
    const edu = como('edu.tour@empresa.com');
    expect((await (await dani('/api/eu')).json()).tour).toEqual({ revisao: null });
    expect((await (await edu('/api/eu')).json()).tour).toEqual({ revisao: null });
    const r = await dani('/api/eu/tour', { method: 'POST', body: JSON.stringify({ tour: 'revisao' }) });
    expect(r.status).toBe(200);
    const visto = (await (await dani('/api/eu')).json()).tour.revisao;
    expect(visto).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    // vale em qualquer navegador (está no servidor) e não marca mais ninguém
    expect((await (await edu('/api/eu')).json()).tour).toEqual({ revisao: null });
    // sem login, não grava
    expect((await fetch(base + '/api/eu/tour', { method: 'POST' })).status).toBe(401);
  });

  it('salvar e enviar ao Trello recusam o id reservado do roteiro de exemplo', async () => {
    const r = await salvar(ana, 'tour-revisao-exemplo', roteiro('exemplo'));
    expect(r.status).toBe(400);
    expect((await r.json()).erro).toMatch(/tour/);
    expect((await (await ana('/api/roteiros')).json()).map((x: { id: string }) => x.id)).not.toContain('tour-revisao-exemplo');
    const t = await ana('/api/roteiros/tour-revisao-exemplo/trello', { method: 'POST', body: JSON.stringify({ artes: [], texto: '' }) });
    expect(t.status).toBe(400);
    expect((await t.json()).erro).toMatch(/tour/);
  });
});

describe('link quebrado: a lápide do roteiro apagado', () => {
  /** Um servidor só para estes casos, no modo pedido. */
  async function subir(env: Record<string, string>) {
    const s = createServer(criarApp({ db: abrirBanco(':memory:'), env }));
    await new Promise<void>((ok) => s.listen(0, ok));
    const url = `http://localhost:${(s.address() as { port: number }).port}`;
    const pedir = (email: string) => (caminho: string, init: RequestInit = {}) =>
      fetch(url + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
    return { s, pedir };
  }
  const comClaquete = (claquete: string, extra: object = {}) => ({
    roteiro: { meta: { claquete }, doc: { type: 'doc', content: [] }, ...extra },
    nArtes: 0,
  });

  it('apagado: devolve 410 com a claquete, quem apagou e quando', async () => {
    const { s, pedir } = await subir({});
    const [marina, joao] = [pedir('marina.lopes@empresa.com'), pedir('joao@empresa.com')];
    try {
      await marina('/api/roteiros/rota-sabor-01', { method: 'PUT', body: JSON.stringify(comClaquete('Rota do Sabor 20/11')) });
      expect((await marina('/api/roteiros/rota-sabor-01', { method: 'DELETE' })).status).toBe(200);
      const r = await joao('/api/roteiros/rota-sabor-01');
      expect(r.status).toBe(410);
      const lapide = await r.json();
      expect(lapide).toMatchObject({ claquete: 'Rota do Sabor 20/11', por: 'Marina Lopes' });
      expect(lapide.em).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(lapide.substituto).toBeUndefined();
      // nunca existiu: 404; o id malformado continua 400
      expect((await joao('/api/roteiros/nunca-existiu-01')).status).toBe(404);
      expect((await joao('/api/roteiros/x')).status).toBe(400);
    } finally {
      s.close();
    }
  });

  it('versão nova: o substituto é o roteiro vivo com a mesma chave da claquete', async () => {
    const { s, pedir } = await subir({});
    const ana = pedir('ana@empresa.com');
    try {
      await ana('/api/roteiros/rota-sabor-v1', { method: 'PUT', body: JSON.stringify(comClaquete('Rota do Sabor 20/11')) });
      await ana('/api/roteiros/outra-coisa-1', { method: 'PUT', body: JSON.stringify(comClaquete('Outra Coisa 20/11')) });
      await ana('/api/roteiros/rota-sabor-v2', { method: 'PUT', body: JSON.stringify(comClaquete('Rota do Sabor V2 20/11')) });
      await ana('/api/roteiros/rota-sabor-v1', { method: 'DELETE' });
      expect(await (await ana('/api/roteiros/rota-sabor-v1')).json()).toMatchObject({ claquete: 'Rota do Sabor 20/11', substituto: 'rota-sabor-v2' });
    } finally {
      s.close();
    }
  });

  it('a manutenção não é a versão nova da primeira, nem a primeira dela; "MNT" e "Manut" são a mesma', async () => {
    const { s, pedir } = await subir({});
    const ana = pedir('ana@empresa.com');
    const substituto = async (id: string) => {
      await ana(`/api/roteiros/${id}`, { method: 'DELETE' });
      return (await (await ana(`/api/roteiros/${id}`)).json()).substituto;
    };
    try {
      for (const [id, claquete] of [['rota-primeira', 'Rota do Sabor 20/11'], ['rota-mnt', 'Rota do Sabor 20/11 MNT'], ['rota-manut', 'Rota do Sabor 20/11 Manut']]) await ana(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify(comClaquete(claquete)) });
      expect(await substituto('rota-primeira')).toBeUndefined();
      expect(await substituto('rota-mnt')).toBe('rota-manut');
    } finally {
      s.close();
    }
  });

  it('modo privado: a lápide só vai para quem podia ler o roteiro; os outros recebem 404', async () => {
    const { s, pedir } = await subir({ ACESSO: 'privado' });
    const [ana, beto, carla] = [pedir('ana@empresa.com'), pedir('beto@empresa.com'), pedir('carla@empresa.com')];
    try {
      const compartilhado = comClaquete('Festa 26/10', { compartilhadoCom: [{ email: 'beto@empresa.com', editar: false }] });
      await ana('/api/roteiros/festa-2610-01', { method: 'PUT', body: JSON.stringify(compartilhado) });
      await ana('/api/roteiros/festa-2610-01', { method: 'DELETE' });
      expect((await ana('/api/roteiros/festa-2610-01')).status).toBe(410);
      const paraBeto = await beto('/api/roteiros/festa-2610-01');
      expect(paraBeto.status).toBe(410);
      expect(await paraBeto.json()).toMatchObject({ claquete: 'Festa 26/10', por: 'Ana' });
      const paraCarla = await carla('/api/roteiros/festa-2610-01');
      expect(paraCarla.status).toBe(404);
      expect(JSON.stringify(await paraCarla.json())).not.toContain('Festa');
      // o que era de todos tem a lápide para todos
      await ana('/api/roteiros/publico-0001', { method: 'PUT', body: JSON.stringify(comClaquete('Aberto 1/12', { publico: true })) });
      await ana('/api/roteiros/publico-0001', { method: 'DELETE' });
      expect((await carla('/api/roteiros/publico-0001')).status).toBe(410);
    } finally {
      s.close();
    }
  });

  it('modo privado: o substituto que a pessoa não pode ler não vai na lápide', async () => {
    const { s, pedir } = await subir({ ACESSO: 'privado' });
    const [ana, beto] = [pedir('ana@empresa.com'), pedir('beto@empresa.com')];
    try {
      await ana('/api/roteiros/show-0101-v1', { method: 'PUT', body: JSON.stringify(comClaquete('Show 1/1', { publico: true })) });
      await ana('/api/roteiros/show-0101-v2', { method: 'PUT', body: JSON.stringify(comClaquete('Show V2 1/1')) });
      await ana('/api/roteiros/show-0101-v1', { method: 'DELETE' });
      expect((await (await ana('/api/roteiros/show-0101-v1')).json()).substituto).toBe('show-0101-v2');
      expect((await (await beto('/api/roteiros/show-0101-v1')).json()).substituto).toBeUndefined();
    } finally {
      s.close();
    }
  });

  it('sem permissão: 403 sem os dados do roteiro', async () => {
    const { s, pedir } = await subir({ ACESSO: 'privado' });
    const [ana, beto] = [pedir('ana@empresa.com'), pedir('beto@empresa.com')];
    try {
      await ana('/api/roteiros/segredo-0001', { method: 'PUT', body: JSON.stringify(comClaquete('Segredo 2/2')) });
      const r = await beto('/api/roteiros/segredo-0001');
      expect(r.status).toBe(403);
      expect(JSON.stringify(await r.json())).not.toContain('Segredo');
    } finally {
      s.close();
    }
  });
});
