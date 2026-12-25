// @vitest-environment node
/* O texto que ficou por entregar (`fecharSala`, src/ui/salaAoVivo.ts): quem saiu do roteiro sem rede conecta de novo só
   para entregar. Aqui, o servidor de verdade e a sala do navegador de verdade (`abrirSala` e `fecharSala`), com o
   WebSocket do Node: a rede que cai é a conexão cortada e o endereço trocado por um que não responde. */
import type { AddressInfo } from 'node:net';
import { createServer, type Server } from 'node:http';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocket as WS } from 'ws';
import * as Y from 'yjs';
// @ts-expect-error módulo .mjs do servidor, sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { abrirSala, type Sala } from '../src/dados/colaboracao';
import { fecharSala } from '../src/ui/salaAoVivo';

const MARINA = 'marina@empresa.com';
const LIA = 'lia@empresa.com';
const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

let servidor: Server;
let base = '';
/** Quem está com a sessão aberta no navegador (o cookie do Access). */
let sessao = MARINA;
/** A rede: caída, as conexões abertas somem sem aviso e as novas não chegam. */
let rede = true;
const abertas = new Set<WS>();

class WebSocketDoNavegador extends WS {
  constructor(url: string) {
    super(rede ? url : 'ws://127.0.0.1:1', { headers: { 'cf-access-authenticated-user-email': sessao } });
    abertas.add(this);
    this.on('close', () => abertas.delete(this));
    this.on('error', () => {});
  }
}
const cairARede = () => {
  rede = false;
  abertas.forEach((ws) => ws.terminate());
};

const pedir = (email: string, caminho: string, init: RequestInit = {}) =>
  fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
const doc = (texto: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: texto }] }] });
const salvar = (id: string, texto: string, marco?: string) =>
  pedir(MARINA, `/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { meta: { titulo: 'Teste' }, doc: doc(texto), revisao: 1, publico: true, compartilhadoCom: [{ email: LIA, editar: true }] }, nArtes: 0, marco }) });

/** O texto da sala como quem abre agora o vê. */
const textoDaSala = (s: { doc: Y.Doc }) => s.doc.getXmlFragment('doc').toArray().map((p) => (p as Y.XmlElement).toArray().map(String).join('')).join('|');
const escrever = (s: Sala, texto: string) => {
  const p = new Y.XmlElement('paragraph');
  p.insert(0, [new Y.XmlText(texto)]);
  const f = s.doc.getXmlFragment('doc');
  f.insert(f.length, [p]);
  s.doc.getMap('meta').set('titulo', 'Teste');
};
const ate = async (ok: () => boolean, ms = 8000) => {
  const fim = Date.now() + ms;
  while (!ok() && Date.now() < fim) await espera(20);
  return ok();
};
const naoEntregues: Sala[] = [];
const entrar = async (id: string, troca?: number) => {
  const s = abrirSala(id, troca);
  naoEntregues.push(s);
  s.provedor.connect();
  expect(await ate(() => s.provedor.synced)).toBe(true);
  return s;
};
const sair = async (s: Sala) => {
  s.provedor.destroy();
  s.doc.destroy();
  await espera(100);
};
/** O texto que o servidor tem na sala agora. */
const noServidor = async (id: string) => {
  const s = await entrar(id);
  const texto = textoDaSala(s);
  await sair(s);
  return texto;
};

beforeAll(async () => {
  const app = criarApp({ db: abrirBanco(':memory:'), env: { ACESSO: 'privado' } });
  servidor = createServer(app);
  servidor.on('upgrade', app.upgrade);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  base = `http://localhost:${(servidor.address() as AddressInfo).port}`;
});
beforeEach(() => {
  rede = true;
  sessao = MARINA;
  vi.stubGlobal('WebSocket', WebSocketDoNavegador);
  vi.stubGlobal('location', new URL(base));
});
afterEach(async () => {
  for (const s of naoEntregues.splice(0)) await sair(s);
  vi.unstubAllGlobals();
});
afterAll(() => void servidor.close());

/** A Marina abre, a rede cai, ela escreve e sai. Devolve a sala dela, que segue tentando entregar. */
async function sairSemRede(id: string, texto: string) {
  const s = await entrar(id);
  if (!textoDaSala(s)) escrever(s, 'DA PRIMEIRA');
  await espera(200);
  cairARede();
  await ate(() => !s.provedor.wsconnected);
  escrever(s, texto);
  fecharSala(s, MARINA);
  await espera(300);
  return s;
}

describe('o texto que ficou por entregar', () => {
  it('a rede volta: o texto chega, e a sala some', async () => {
    await salvar('entrega-chega', 'DA PRIMEIRA');
    const s = await sairSemRede('entrega-chega', 'SEM REDE');
    rede = true;
    expect(await ate(() => s.doc.isDestroyed)).toBe(true);
    expect(await noServidor('entrega-chega')).toBe('DA PRIMEIRA|SEM REDE');
  });

  it('o roteiro foi substituído: o texto velho não volta por cima da versão nova, e a sala para de tentar', async () => {
    await salvar('entrega-substituida', 'DA PRIMEIRA');
    const s = await sairSemRede('entrega-substituida', 'SEM REDE');
    await salvar('entrega-substituida', 'A VERSÃO NOVA', 'substituiu a versão anterior');
    rede = true;
    expect(await ate(() => s.doc.isDestroyed)).toBe(true);
    expect(await noServidor('entrega-substituida')).toBe('');
  });

  it('substituído e já aberto por outra pessoa: o texto velho não se junta ao novo', async () => {
    await salvar('entrega-reaberta', 'DA PRIMEIRA');
    const s = await sairSemRede('entrega-reaberta', 'SEM REDE');
    await salvar('entrega-reaberta', 'A VERSÃO NOVA', 'substituiu a versão anterior');
    s.provedor.disconnect();
    rede = true;
    sessao = LIA;
    const lia = await entrar('entrega-reaberta');
    escrever(lia, 'A VERSÃO NOVA');
    await espera(200);
    sessao = MARINA;
    s.provedor.connect();
    expect(await ate(() => s.doc.isDestroyed)).toBe(true);
    expect(textoDaSala(lia)).toBe('A VERSÃO NOVA');
  });

  it('quem sai com a conexão ainda reabrindo também passa pela conferência', async () => {
    await salvar('entrega-abrindo', 'DA PRIMEIRA');
    const s = await entrar('entrega-abrindo');
    escrever(s, 'DA PRIMEIRA');
    await espera(200);
    cairARede();
    await ate(() => !s.provedor.wsconnected);
    escrever(s, 'SEM REDE');
    s.provedor.disconnect();
    await salvar('entrega-abrindo', 'A VERSÃO NOVA', 'substituiu a versão anterior');
    rede = true;
    s.provedor.connect();
    fecharSala(s, MARINA);
    expect(await ate(() => s.doc.isDestroyed)).toBe(true);
    expect(await noServidor('entrega-abrindo')).toBe('');
  });

  it('o roteiro foi apagado: a sala para de tentar', async () => {
    await salvar('entrega-apagada', 'DA PRIMEIRA');
    const s = await sairSemRede('entrega-apagada', 'SEM REDE');
    expect((await pedir(MARINA, '/api/roteiros/entrega-apagada', { method: 'DELETE' })).status).toBe(200);
    rede = true;
    expect(await ate(() => s.doc.isDestroyed)).toBe(true);
  });

  it('outra pessoa entrou no mesmo navegador: o texto não vai com o nome dela, nem pela aba dela; a dona volta, e ele vai', async () => {
    await salvar('entrega-da-dona', 'DA PRIMEIRA');
    const s = await sairSemRede('entrega-da-dona', 'SEM REDE');
    sessao = LIA;
    rede = true;
    const lia = await entrar('entrega-da-dona');
    s.provedor.connect();
    await espera(1500);
    expect(textoDaSala(lia)).toBe('DA PRIMEIRA');
    expect(s.doc.isDestroyed).toBe(false);
    // a sessão volta a ser a da dona do texto
    sessao = MARINA;
    expect(await ate(() => s.doc.isDestroyed, 15_000)).toBe(true);
    expect(await ate(() => textoDaSala(lia) === 'DA PRIMEIRA|SEM REDE')).toBe(true);
  }, 30_000);

  it('o servidor confere pela sessão: dizer o e-mail de outra pessoa não basta', async () => {
    await salvar('entrega-forjada', 'DA PRIMEIRA');
    const entrou = (quem: string) =>
      new Promise<boolean>((ok) => {
        const ws = new WS(`${base.replace('http', 'ws')}/api/colab/entrega-forjada?entrega=${encodeURIComponent(quem)}`, { headers: { 'cf-access-authenticated-user-email': LIA } });
        ws.on('open', () => (ws.close(), ok(true)));
        ws.on('error', () => ok(false));
      });
    expect(await entrou(MARINA)).toBe(false);
    expect(await entrou('')).toBe(false);
    expect(await entrou(LIA)).toBe(true);
  });
});

/** O roteiro como a tela o lê ao abrir. */
const ler = async (id: string, email = MARINA) => (await (await pedir(email, `/api/roteiros/${id}`)).json()) as { troca: number; doc: ReturnType<typeof doc> };
/** O salvar da tela que leu `lido`. */
const salvarDaTela = (id: string, lido: object, texto: string, email = MARINA) =>
  pedir(email, `/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...lido, doc: doc(texto) }, nArtes: 0 }) });
/** A Marina abre a tela: lê, entra na sala e a preenche. */
async function abrirATela(id: string) {
  const lido = await ler(id);
  const s = await entrar(id, lido.troca);
  escrever(s, 'DA PRIMEIRA');
  await espera(200);
  let encerrada = 0;
  s.provedor.on('closed', () => void encerrada++);
  return { lido, s, encerrada: () => encerrada > 0 };
}
const SUBSTITUIU = 'substituiu a versão anterior';

describe('a tela aberta quando o texto do roteiro é trocado', () => {
  it('com rede: a sala encerra na hora, e quem abre depois recebe a versão nova', async () => {
    await salvar('aberta-com-rede', 'DA PRIMEIRA');
    const { s, encerrada } = await abrirATela('aberta-com-rede');
    await salvar('aberta-com-rede', 'A VERSÃO NOVA', SUBSTITUIU);
    expect(await ate(encerrada)).toBe(true);
    // o que ainda se digita na folha velha não chega
    escrever(s, 'DEPOIS');
    await espera(300);
    const agora = await ler('aberta-com-rede');
    expect(agora.doc).toEqual(doc('A VERSÃO NOVA'));
    const nova = await entrar('aberta-com-rede', agora.troca);
    expect(textoDaSala(nova)).toBe('');
  });

  it('sem rede: ao voltar, o texto velho não entra na sala do novo', async () => {
    await salvar('aberta-sem-rede', 'DA PRIMEIRA');
    const { s, encerrada } = await abrirATela('aberta-sem-rede');
    cairARede();
    await ate(() => !s.provedor.wsconnected);
    escrever(s, 'SEM REDE');
    await salvar('aberta-sem-rede', 'A VERSÃO NOVA', SUBSTITUIU);
    s.provedor.disconnect();
    rede = true;
    const nova = await entrar('aberta-sem-rede', (await ler('aberta-sem-rede')).troca);
    escrever(nova, 'A VERSÃO NOVA');
    s.provedor.connect();
    expect(await ate(encerrada)).toBe(true);
    expect(textoDaSala(nova)).toBe('A VERSÃO NOVA');
  });

  it('quem salva logo depois não grava por cima, e quem leu a nova salva', async () => {
    await salvar('aberta-e-salva', 'DA PRIMEIRA');
    const lido = await ler('aberta-e-salva');
    await salvar('aberta-e-salva', 'A VERSÃO NOVA', SUBSTITUIU);
    expect((await salvarDaTela('aberta-e-salva', lido, 'DA PRIMEIRA E MAIS')).status).toBe(409);
    const agora = await ler('aberta-e-salva');
    expect(agora.doc).toEqual(doc('A VERSÃO NOVA'));
    expect((await salvarDaTela('aberta-e-salva', agora, 'A VERSÃO NOVA E MAIS')).status).toBe(200);
  });

  it('apagado com a tela aberta, com e sem rede: a sala encerra e o salvar não o faz renascer', async () => {
    await salvar('aberta-e-apagada', 'DA PRIMEIRA');
    const { lido, encerrada } = await abrirATela('aberta-e-apagada');
    const fora = await entrar('aberta-e-apagada', lido.troca);
    let foraEncerrada = false;
    fora.provedor.on('closed', () => void (foraEncerrada = true));
    fora.provedor.disconnect();
    await pedir(MARINA, '/api/roteiros/aberta-e-apagada', { method: 'DELETE' });
    expect(await ate(encerrada)).toBe(true);
    fora.provedor.connect();
    expect(await ate(() => foraEncerrada)).toBe(true);
    const r = await salvarDaTela('aberta-e-apagada', lido, 'DA PRIMEIRA E MAIS');
    expect(r.status).toBe(410);
    expect(await r.json()).toMatchObject({ por: 'Marina' });
    expect((await pedir(MARINA, '/api/roteiros/aberta-e-apagada')).status).toBe(410);
  });
});
