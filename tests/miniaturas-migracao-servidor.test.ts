// @vitest-environment node
/* As miniaturas antigas dos Arquivos da escrita (21/12/2026): o servidor troca cada data URL da meta pela referência do
   anexo, sem autor e sem mexer no `atualizado_em`, na linha do roteiro e no documento compartilhado (a sala que abre ou
   o estado guardado), e a limpeza tira as que ninguém cita mais. Pelo servidor inteiro (criarApp), com a sala de
   verdade (o protocolo do y-websocket). Nomes inventados. */
import { createServer, type Server } from 'node:http';
import WebSocket from 'ws';
import * as Y from 'yjs';
import * as sinc from 'y-protocols/sync';
import * as cod from 'lib0/encoding';
import * as dec from 'lib0/decoding';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarAnexos } from '../servidor/anexos.mjs';
// @ts-expect-error módulo JS sem tipos
import { apagarMiniaturasOrfas, arquivosComAsReferencias, trocarNoDocumento } from '../servidor/miniaturas.mjs';
import { darPapel } from './fixtures/papeis';

const MARINA = 'marina.teles@empresa.com';
const JULIO = 'julio.pires@empresa.com';
const REFERENCIA = /^\/api\/anexos\/[0-9a-f-]{36}\/miniatura\.jpg$/;
/** Um JPEG pequeno em data URL (só os bytes do começo contam para a conferência do tipo). */
const jpeg = (marca: number) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(600, marca), Buffer.from([0xff, 0xd9])]);
const antiga = (marca: number) => `data:image/jpeg;base64,${jpeg(marca).toString('base64')}`;
/** A data URL que diz JPEG e não é (fica como está, e a migração não volta a ela para sempre). */
const FALSA = `data:image/jpeg;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64')}`;
const arquivo = (nome: string, miniatura?: string) => ({ nome, tamanho: 1000, tipo: 'image/jpeg', caminho: `/rede/BRASA/${nome}`, ...(miniatura ? { miniatura } : {}) });
const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
type Arquivos = Record<string, { nome: string; miniatura?: string }>;

/** Entra na sala do roteiro como o editor faz e devolve o documento compartilhado. */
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
  // como o y-websocket: pede o que o servidor tem
  const e = cod.createEncoder();
  cod.writeVarUint(e, 0);
  sinc.writeSyncStep1(e, doc);
  ws.send(cod.toUint8Array(e));
  await esperar(150);
  const sair = async () => {
    ws.close();
    await esperar(150);
  };
  return { doc, meta: doc.getMap('meta'), sair };
}

describe('a migração das miniaturas antigas, pelo servidor', () => {
  let servidor: Server;
  let base = '';
  let db: { prepare: (sql: string) => { get: (...a: unknown[]) => Record<string, unknown>; all: (...a: unknown[]) => Record<string, unknown>[]; run: (...a: unknown[]) => unknown } };
  let app: { limpar: () => Record<string, number>; upgrade: unknown };
  const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
    fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const marina = como(MARINA);
  const linha = (id: string) => db.prepare('SELECT meta, atualizado_em, ydoc FROM roteiros WHERE id = ?').get(id) as { meta: string; atualizado_em: string; ydoc: Uint8Array | null };
  const arquivosDaLinha = (id: string) => JSON.parse(linha(id).meta).arquivos as Arquivos;
  const versoes = (id: string) => (db.prepare('SELECT COUNT(*) AS n FROM versoes WHERE roteiro_id = ?').get(id) as { n: number }).n;
  const arquivosDoYdoc = (id: string) => {
    const doc = new Y.Doc();
    Y.applyUpdate(doc, linha(id).ydoc!);
    return doc.getMap('meta').get('arquivos') as Arquivos;
  };

  /** Um Roteiro escrito com as miniaturas antigas na linha e no estado guardado da sala (como antes da migração). */
  async function comAsAntigas(id: string, arquivos: Arquivos) {
    expect((await marina('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo: 'BRASA(FINAL)6/12' }) })).status).toBe(201);
    const meta = JSON.parse(linha(id).meta);
    const doc = new Y.Doc();
    doc.getMap('meta').set('titulo', meta.titulo);
    doc.getMap('meta').set('arquivos', arquivos);
    const p = new Y.XmlElement('paragraph');
    p.insert(0, [new Y.XmlText('NESTE SÁBADO, A BRASA DECIDE.')]);
    doc.getXmlFragment('doc').push([p]);
    db.prepare('UPDATE roteiros SET meta = ?, ydoc = ?, atualizado_em = ? WHERE id = ?').run(JSON.stringify({ ...meta, arquivos }), Y.encodeStateAsUpdate(doc), '2026-12-01T10:00:00.000Z', id);
  }

  beforeAll(async () => {
    db = abrirBanco(':memory:');
    app = criarApp({ db, env: {} });
    servidor = createServer(app as never);
    servidor.on('upgrade', app.upgrade as never);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    darPapel(db, MARINA, 'redator', 'Marina Teles');
    darPapel(db, JULIO, 'designer', 'Júlio Pires');
  });
  afterAll(() => servidor.close());

  it('a rotina troca a antiga do roteiro fechado na linha e no estado guardado; o resto, o autor e a data ficam', async () => {
    const id = 'mini-migra-1';
    await comAsAntigas(id, { 'cena_01.jpg': arquivo('CENA_01.jpg', antiga(1)), 'cena_02.jpg': arquivo('CENA_02.jpg'), 'cena_03.jpg': arquivo('CENA_03.jpg', FALSA) });
    const antes = { atualizado: linha(id).atualizado_em, versoes: versoes(id) };

    expect(app.limpar().miniaturasMigradas).toBe(1);
    const naLinha = arquivosDaLinha(id);
    expect(naLinha['cena_01.jpg']).toEqual({ ...arquivo('CENA_01.jpg'), miniatura: expect.stringMatching(REFERENCIA) });
    expect(Object.keys(naLinha)).toEqual(['cena_01.jpg', 'cena_02.jpg', 'cena_03.jpg']);
    expect(naLinha['cena_02.jpg']).toEqual(arquivo('CENA_02.jpg'));
    expect(naLinha['cena_03.jpg'].miniatura).toBe(FALSA);
    expect(arquivosDoYdoc(id)['cena_01.jpg'].miniatura).toBe(naLinha['cena_01.jpg'].miniatura);
    expect({ atualizado: linha(id).atualizado_em, versoes: versoes(id) }).toEqual(antes);

    const servida = await marina(naLinha['cena_01.jpg'].miniatura!);
    expect(Buffer.from(await servida.arrayBuffer()).equals(jpeg(1))).toBe(true);
    // idempotente, e termina: a falsa não sobe nunca, e a rotina não conta nem volta a mexer
    expect(app.limpar().miniaturasMigradas).toBe(0);
    expect(arquivosDaLinha(id)).toEqual(naLinha);
  });

  it('o roteiro aberto pela primeira vez já chega com a referência, sem mudar a data', async () => {
    const id = 'mini-migra-2';
    expect((await marina('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo: 'BRASA(FINAL)6/12' }) })).status).toBe(201);
    const meta = JSON.parse(linha(id).meta);
    db.prepare('UPDATE roteiros SET meta = ?, atualizado_em = ? WHERE id = ?').run(JSON.stringify({ ...meta, arquivos: { 'cena_01.jpg': arquivo('CENA_01.jpg', antiga(2)) } }), '2026-12-01T10:00:00.000Z', id);
    const aberto = await (await marina(`/api/roteiros/${id}`)).json();
    expect(aberto.meta.arquivos['cena_01.jpg'].miniatura).toMatch(REFERENCIA);
    expect(arquivosDaLinha(id)['cena_01.jpg'].miniatura).toBe(aberto.meta.arquivos['cena_01.jpg'].miniatura);
    expect(linha(id).atualizado_em).toBe('2026-12-01T10:00:00.000Z');
  });

  it('a sala que abre troca antes de alguém sincronizar; quem registra um arquivo depois não perde nada', async () => {
    const id = 'mini-migra-3';
    await comAsAntigas(id, { 'cena_01.jpg': arquivo('CENA_01.jpg', antiga(3)) });
    const antes = { atualizado: linha(id).atualizado_em, versoes: versoes(id) };
    const sala = await entrarNaSala(base, id, MARINA);
    try {
      const naSala = () => sala.meta.get('arquivos') as Arquivos;
      expect(naSala()['cena_01.jpg'].miniatura).toMatch(REFERENCIA);
      // passada a espera da gravação da sala, nem a data nem uma versão nova: ninguém escreveu
      await esperar(1800);
      expect({ atualizado: linha(id).atualizado_em, versoes: versoes(id) }).toEqual(antes);
      expect(arquivosDaLinha(id)['cena_01.jpg'].miniatura).toBe(naSala()['cena_01.jpg'].miniatura);

      // o arquivo registrado agora, com a miniatura que não subiu (o servidor fora), fica; a rotina não mexe na sala aberta
      sala.meta.set('arquivos', { ...naSala(), 'cena_02.jpg': arquivo('CENA_02.jpg', antiga(4)) });
      await esperar(1800);
      expect(app.limpar().miniaturasMigradas).toBe(0);
      expect(Object.keys(arquivosDaLinha(id))).toEqual(['cena_01.jpg', 'cena_02.jpg']);
      expect(naSala()['cena_02.jpg'].miniatura).toBe(antiga(4));
    } finally {
      await sala.sair();
    }
    // a sala fechou: a rotina sobe a que ficou
    expect(app.limpar().miniaturasMigradas).toBe(1);
    expect(arquivosDaLinha(id)['cena_02.jpg'].miniatura).toMatch(REFERENCIA);
    expect(arquivosDoYdoc(id)['cena_02.jpg'].miniatura).toMatch(REFERENCIA);
  });
});

describe('a troca no documento compartilhado', () => {
  const guardar = ({ dados }: { dados: Uint8Array }) => `/api/anexos/00000000-0000-4000-8000-0000000000${String(dados[4]).padStart(2, '0')}/miniatura.jpg`;
  const ligar = (a: Y.Doc, b: Y.Doc) => {
    Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
    Y.applyUpdate(a, Y.encodeStateAsUpdate(b));
  };

  it('só o valor da miniatura muda; os outros campos, as chaves e a ordem ficam', () => {
    const arquivos = { b: arquivo('B.jpg', antiga(5)), a: arquivo('A.jpg') };
    const novos = arquivosComAsReferencias(arquivos, guardar);
    expect(Object.keys(novos)).toEqual(['b', 'a']);
    expect(novos).toEqual({ b: { ...arquivo('B.jpg'), miniatura: guardar({ dados: jpeg(5) }) }, a: arquivo('A.jpg') });
    expect(arquivosComAsReferencias(novos, guardar)).toBeNull();
    expect(arquivosComAsReferencias(undefined, guardar)).toBeNull();
  });

  it('a corrida: o arquivo que alguém registra enquanto a troca acontece continua lá, e a troca volta depois', () => {
    // o servidor com o id maior que o da pessoa: sem a escrita pelo menor cliente, a troca ganharia e o arquivo sumiria
    const servidor = new Y.Doc();
    servidor.clientID = 2 ** 31;
    const pessoa = new Y.Doc();
    pessoa.clientID = 5;
    servidor.getMap('meta').set('arquivos', { 'cena_01.jpg': arquivo('CENA_01.jpg', antiga(6)) });
    ligar(servidor, pessoa);
    // ao mesmo tempo: a pessoa registra um arquivo a partir do que tinha, e o servidor troca a miniatura
    const dela = pessoa.getMap('meta').get('arquivos') as Arquivos;
    pessoa.getMap('meta').set('arquivos', { ...dela, 'cena_02.jpg': arquivo('CENA_02.jpg') });
    const proprio = servidor.clientID;
    expect(trocarNoDocumento(servidor, guardar)).toBe(true);
    expect(servidor.clientID).toBe(proprio);
    ligar(servidor, pessoa);
    for (const doc of [servidor, pessoa]) expect(Object.keys(doc.getMap('meta').get('arquivos') as Arquivos)).toEqual(['cena_01.jpg', 'cena_02.jpg']);
    // a próxima passada troca a que ficou, e chega à pessoa
    expect(trocarNoDocumento(servidor, guardar)).toBe(true);
    ligar(servidor, pessoa);
    const final = pessoa.getMap('meta').get('arquivos') as Arquivos;
    expect(final['cena_01.jpg'].miniatura).toBe(guardar({ dados: jpeg(6) }));
    expect(final['cena_02.jpg']).toEqual(arquivo('CENA_02.jpg'));
    expect(trocarNoDocumento(servidor, guardar)).toBe(false);
  });
});

describe('a limpeza das miniaturas que ninguém cita', () => {
  const AGORA = new Date('2026-12-21T12:00:00.000Z');
  const DIA = 86_400_000;

  it('a citada fica (na linha, numa versão ou na sala aberta); a órfã antiga sai; a órfã recente e os outros tipos ficam', () => {
    const db = abrirBanco(':memory:');
    let instante = AGORA.getTime() - 3 * DIA;
    const anexos = criarAnexos(db, { agora: () => instante });
    const id = (ref: string) => ref.split('/')[3];
    const naLinha = anexos.guardarMiniatura({ mime: 'image/jpeg', dados: jpeg(1) });
    const naVersao = anexos.guardarMiniatura({ mime: 'image/jpeg', dados: jpeg(2) });
    const naSala = anexos.guardarMiniatura({ mime: 'image/jpeg', dados: jpeg(3) });
    const orfa = anexos.guardarMiniatura({ mime: 'image/jpeg', dados: jpeg(4) });
    instante = AGORA.getTime() - 2 * 3_600_000;
    const recente = anexos.guardarMiniatura({ mime: 'image/jpeg', dados: jpeg(5) });
    db.prepare("INSERT INTO anexos (id, tipo, chave, nome, mime, dados, em) VALUES ('pdf-velho', 'roteiro', 'r1', 'r.pdf', 'application/pdf', x'00', '2026-01-01T00:00:00.000Z')").run();
    const meta = (ref: string) => JSON.stringify({ titulo: 'BRASA', arquivos: { 'cena.jpg': arquivo('CENA.jpg', ref) } });
    db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES ('r1', ?, 'Marina', ?, '{}', '2026-12-01', '2026-12-01')").run(MARINA, meta(naLinha));
    db.prepare("INSERT INTO versoes (roteiro_id, n, criado_em, por_email, por_nome, motivo, meta, doc) VALUES ('r1', 1, '2026-12-01', ?, 'Marina', '', ?, '{}')").run(MARINA, meta(naVersao));

    expect(apagarMiniaturasOrfas(db, { agora: AGORA, outras: [meta(naSala)] })).toBe(1);
    const ficaram = new Set(db.prepare('SELECT id FROM anexos').all().map((l: { id: string }) => l.id));
    expect(ficaram).toEqual(new Set([id(naLinha), id(naVersao), id(naSala), id(recente), 'pdf-velho']));
    expect(ficaram.has(id(orfa))).toBe(false);
    // sem a sala aberta, a dela sai também
    expect(apagarMiniaturasOrfas(db, { agora: AGORA })).toBe(1);
  });

  it('a órfã antiga que sobe de novo (a mesma imagem, o mesmo anexo) ganha a carência outra vez', () => {
    const db = abrirBanco(':memory:');
    let instante = AGORA.getTime() - 3 * DIA;
    const anexos = criarAnexos(db, { agora: () => instante });
    const ref = anexos.guardarMiniatura({ mime: 'image/jpeg', dados: jpeg(7) });
    instante = AGORA.getTime() - 60_000;
    expect(anexos.guardarMiniatura({ mime: 'image/jpeg', dados: jpeg(7) })).toBe(ref);
    expect(apagarMiniaturasOrfas(db, { agora: AGORA })).toBe(0);
  });
});
