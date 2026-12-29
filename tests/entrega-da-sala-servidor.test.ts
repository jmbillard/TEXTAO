// @vitest-environment node
/* O texto que ficou por entregar (`fecharSala`, src/ui/salaAoVivo.ts): quem saiu do roteiro sem rede conecta de novo só
   para entregar. Aqui, o servidor de verdade e a sala do navegador de verdade (`abrirSala` e `fecharSala`), com o
   WebSocket do Node: a rede que cai é a conexão cortada e o endereço trocado por um que não responde. */
import type { AddressInfo } from 'node:net';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { WebSocket as WS } from 'ws';
import * as Y from 'yjs';
// @ts-expect-error módulo .mjs do servidor, sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { abrirSala, type Sala } from '../src/dados/colaboracao';
import { fecharSala } from '../src/ui/salaAoVivo';

const MARINA = 'marina@empresa.com';
const LIA = 'lia@empresa.com';
const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

const servidores: Server[] = [];
const pasta = mkdtempSync(join(tmpdir(), 'entrega-'));
let app: ReturnType<typeof criarApp>;
let db: ReturnType<typeof abrirBanco>;
let base = '';
/** Quem está com a sessão aberta no navegador (o cookie do Access). */
let sessao = MARINA;
/** A rede: caída, as conexões abertas somem sem aviso e as novas não chegam. */
let rede = true;
const abertas = new Set<WS>();

class WebSocketDoNavegador extends WS {
  constructor(url: string) {
    super(rede ? url.replace(/^ws:\/\/[^/]+/, base.replace('http', 'ws')) : 'ws://127.0.0.1:1', { headers: { 'cf-access-authenticated-user-email': sessao } });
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
const entrar = async (id: string, troca?: number, lido?: string) => {
  const s = abrirSala(id, troca, lido);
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

async function subirOServidor(banco: string, mais: Record<string, unknown> = {}) {
  db = abrirBanco(banco);
  app = criarApp({ db, env: { ACESSO: 'privado' }, ...mais });
  const servidor = createServer(app);
  servidores.push(servidor);
  servidor.on('upgrade', app.upgrade);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  base = `http://localhost:${(servidor.address() as AddressInfo).port}`;
}
/** O servidor morre agora (SIGKILL): o que sobe depois só tem o que já estava no banco. */
async function matarOServidor() {
  const copia = join(pasta, `${servidores.length}.db`);
  db.exec(`VACUUM INTO '${copia}'`);
  cairARede();
  await subirOServidor(copia);
}

beforeAll(() => subirOServidor(':memory:'));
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
afterAll(() => {
  for (const s of servidores) s.close();
  rmSync(pasta, { recursive: true, force: true });
});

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
const ler = async (id: string, email = MARINA) => (await (await pedir(email, `/api/roteiros/${id}`)).json()) as { troca: number; atualizadoEm: string; doc: ReturnType<typeof doc> };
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

describe('o texto que ficou para trás vai para o histórico', () => {
  type V = { n: number; motivo: string; por: { nome: string; email: string }; criadoEm: string };
  const NA_ANTERIOR = 'escreveu na versão anterior';
  const historico = async (id: string) => (await (await pedir(MARINA, `/api/roteiros/${id}/versoes`)).json()) as V[];
  const ficaram = async (id: string) => (await historico(id)).filter((v) => v.motivo === NA_ANTERIOR);
  const textoDa = async (id: string, v: V) => ((await (await pedir(MARINA, `/api/roteiros/${id}/versoes/${v.n}`)).json()) as { doc: object }).doc;

  it('o salvar recusado: uma vez só, com quem escreveu, e o roteiro segue salvando versões', async () => {
    await salvar('fica-do-salvar', 'DA PRIMEIRA');
    const lido = await ler('fica-do-salvar', LIA);
    await salvar('fica-do-salvar', 'A VERSÃO NOVA', SUBSTITUIU);
    for (let i = 0; i < 2; i++) expect((await salvarDaTela('fica-do-salvar', lido, 'DA PRIMEIRA E DA LIA', LIA)).status).toBe(409);
    const [v, ...mais] = await ficaram('fica-do-salvar');
    expect(mais).toEqual([]);
    expect(v.por.email).toBe(LIA);
    expect(Date.now() - Date.parse(v.criadoEm)).toBeLessThan(60_000);
    expect(await textoDa('fica-do-salvar', v)).toEqual(doc('DA PRIMEIRA E DA LIA'));
    const agora = await ler('fica-do-salvar');
    await pedir(MARINA, '/api/roteiros/fica-do-salvar', { method: 'PUT', body: JSON.stringify({ roteiro: { ...agora, doc: doc('A VERSÃO NOVA E MAIS') }, nArtes: 0, marco: 'exportou' }) });
    expect((await historico('fica-do-salvar'))[0]).toMatchObject({ n: v.n + 1, motivo: 'exportou' });
  });

  it('o que ficou para trás não é a última versão do texto: exportar sem mudar nada não guarda cópia', async () => {
    await salvar('fica-e-exporta', 'DA PRIMEIRA');
    const lido = await ler('fica-e-exporta', LIA);
    await salvar('fica-e-exporta', 'A VERSÃO NOVA', SUBSTITUIU);
    await salvarDaTela('fica-e-exporta', lido, 'DA LIA', LIA);
    const antes = await historico('fica-e-exporta');
    await salvarDaAba('fica-e-exporta', await ler('fica-e-exporta'), {}, { email: MARINA, marco: 'exportou' });
    expect(await historico('fica-e-exporta')).toEqual(antes);
  });

  it('o texto que o histórico já tem, e o que o app salvou sozinho, não viram versão', async () => {
    await salvar('fica-nada', 'DA PRIMEIRA');
    const lido = await ler('fica-nada');
    await salvar('fica-nada', 'A VERSÃO NOVA', SUBSTITUIU);
    await salvarDaTela('fica-nada', lido, 'DA PRIMEIRA');
    await salvarDaTela('fica-nada', lido, 'A VERSÃO NOVA');
    await pedir(MARINA, '/api/roteiros/fica-nada', { method: 'PUT', body: JSON.stringify({ roteiro: { ...lido, doc: doc('OUTRO') }, nArtes: 0, automatico: true }) });
    expect(await ficaram('fica-nada')).toEqual([]);
  });

  it('o que estava na sala na hora da troca, com o nome de quem escreveu', async () => {
    await salvar('fica-da-sala', 'DA PRIMEIRA');
    await abrirATela('fica-da-sala');
    sessao = LIA;
    const lia = await entrar('fica-da-sala', 0);
    escrever(lia, 'DA LIA');
    await espera(200);
    await salvar('fica-da-sala', 'A VERSÃO NOVA', SUBSTITUIU);
    const [v] = await ficaram('fica-da-sala');
    expect(v.por.email).toBe(LIA);
    expect(JSON.stringify(await textoDa('fica-da-sala', v))).toContain('DA LIA');
  });

  it('o que já estava salvo quando a troca passou por cima', async () => {
    await salvar('fica-do-salvo', 'DA PRIMEIRA');
    await salvarDaTela('fica-do-salvo', await ler('fica-do-salvo', LIA), 'DA PRIMEIRA E DA LIA', LIA);
    await salvar('fica-do-salvo', 'A VERSÃO NOVA', SUBSTITUIU);
    expect((await ficaram('fica-do-salvo')).map((v) => v.por.email)).toEqual([LIA]);
  });

  it.each([
    ['com a troca', 0],
    ['de uma tela sem a troca', undefined],
  ])('o de quem saiu sem rede, entregue depois (%s)', async (_nome, troca) => {
    const id = `fica-da-entrega-${troca ?? 'sem'}`;
    await salvar(id, 'DA PRIMEIRA');
    const s = await entrar(id, troca);
    escrever(s, 'DA PRIMEIRA');
    await espera(200);
    cairARede();
    await ate(() => !s.provedor.wsconnected);
    escrever(s, 'SEM REDE');
    fecharSala(s, MARINA);
    await salvar(id, 'A VERSÃO NOVA', SUBSTITUIU);
    s.provedor.disconnect();
    rede = true;
    const nova = await entrar(id, (await ler(id)).troca);
    escrever(nova, 'A VERSÃO NOVA');
    await espera(200);
    s.provedor.connect();
    expect(await ate(() => s.doc.isDestroyed, 15_000)).toBe(true);
    const lista = await ficaram(id);
    expect(lista).toHaveLength(1);
    expect(JSON.stringify(await textoDa(id, lista[0]))).toContain('SEM REDE');
    expect(textoDaSala(nova)).toBe('A VERSÃO NOVA');
  }, 30_000);
});

/** O salvar de uma aba (a ficha dela no cabeçalho), com o roteiro que ela leu. */
const salvarDaAba = (id: string, lido: object, conteudo: object, { email = LIA, aba = 'aba-1', marco }: { email?: string; aba?: string; marco?: string } = {}) =>
  pedir(email, `/api/roteiros/${id}`, { method: 'PUT', headers: aba ? { 'x-aba-do-editor': aba } : {}, body: JSON.stringify({ roteiro: { ...lido, ...conteudo }, nArtes: 0, marco }) });
type VersaoDaLista = { n: number; motivo: string; por: { nome: string; email: string } };
type Conteudo = { meta: Record<string, unknown>; doc: object };
/** O que ficou no histórico do roteiro com "escreveu na versão anterior", da mais nova para a mais antiga. */
async function oQueFicou(id: string) {
  const lista = ((await (await pedir(MARINA, `/api/roteiros/${id}/versoes`)).json()) as VersaoDaLista[]).filter((v) => v.motivo === 'escreveu na versão anterior');
  return Promise.all(lista.map(async (v) => ({ email: v.por.email, ...((await (await pedir(MARINA, `/api/roteiros/${id}/versoes/${v.n}`)).json()) as Conteudo) })));
}
const textos = async (id: string) => (await oQueFicou(id)).map((v) => JSON.stringify(v.doc));
/** A versão nova pelo caminho da Fila (`versaoNova.substituir`): outro id, com `meta.substitui`, e a anterior apagada. */
async function substituir(anterior: string, nova: string, texto = 'A VERSÃO NOVA') {
  const compartilhadoCom = [{ email: LIA, editar: true }];
  const chegou = { meta: { titulo: 'Teste', substitui: anterior }, doc: doc(texto), revisao: 1, publico: true, compartilhadoCom };
  expect((await salvarDaAba(nova, chegou, {}, { email: MARINA })).status).toBe(200);
  expect((await salvarDaAba(nova, { ...chegou, troca: 0 }, { meta: { titulo: 'Teste' } }, { email: MARINA, marco: SUBSTITUIU })).status).toBe(200);
  expect((await pedir(MARINA, `/api/roteiros/${anterior}`, { method: 'DELETE' })).status).toBe(200);
}

describe('a versão nova em outro roteiro (o caminho da Fila)', () => {
  /** A Lia com a folha da anterior aberta e preenchida. */
  const abrirALia = async (id: string) => {
    await salvar(id, 'DA PRIMEIRA');
    sessao = LIA;
    const lido = await ler(id, LIA);
    const s = await entrar(id, lido.troca, lido.atualizadoEm);
    escrever(s, 'DA PRIMEIRA');
    await espera(200);
    return { lido, s };
  };

  it('com rede: o que ela escreveu vai para o histórico da nova, uma vez, com o nome dela', async () => {
    const { lido, s } = await abrirALia('fila-com-rede');
    escrever(s, 'DA LIA');
    await espera(200);
    await substituir('fila-com-rede', 'fila-com-rede-v2');
    const r = await salvarDaTela('fila-com-rede', lido, 'DA PRIMEIRA E MAIS', LIA);
    expect(r.status).toBe(410);
    expect(await r.json()).toMatchObject({ substituto: 'fila-com-rede-v2', guardado: true });
    const ficou = await oQueFicou('fila-com-rede-v2');
    expect(ficou.map((v) => v.email)).toEqual([LIA, LIA]);
    expect(JSON.stringify(ficou[1].doc)).toContain('DA LIA');
    expect(ficou[0].doc).toEqual(doc('DA PRIMEIRA E MAIS'));
  });

  it('sem rede: o que ela entrega ao voltar também', async () => {
    const { s } = await abrirALia('fila-sem-rede');
    cairARede();
    await ate(() => !s.provedor.wsconnected);
    escrever(s, 'SEM REDE');
    fecharSala(s, LIA);
    await substituir('fila-sem-rede', 'fila-sem-rede-v2');
    rede = true;
    expect(await ate(() => s.doc.isDestroyed, 15_000)).toBe(true);
    const ficou = await oQueFicou('fila-sem-rede-v2');
    expect(ficou.map((v) => v.email)).toEqual([LIA]);
    expect(JSON.stringify(ficou[0].doc)).toContain('SEM REDE');
  }, 30_000);

  it('o que ela tinha salvo, e já tinha fechado', async () => {
    await salvar('fila-ja-salvo', 'DA PRIMEIRA');
    await salvarDaTela('fila-ja-salvo', await ler('fila-ja-salvo', LIA), 'DA LIA', LIA);
    await substituir('fila-ja-salvo', 'fila-ja-salvo-v2');
    expect((await oQueFicou('fila-ja-salvo-v2')).map((v) => [v.email, v.doc])).toEqual([[LIA, doc('DA LIA')]]);
  });

  it('quem só estava com a folha aberta não deixa versão nenhuma, nem ao entregar', async () => {
    const { s } = await abrirALia('fila-so-aberta');
    cairARede();
    await ate(() => !s.provedor.wsconnected);
    fecharSala(s, LIA);
    await substituir('fila-so-aberta', 'fila-so-aberta-v2');
    rede = true;
    expect(await ate(() => s.doc.isDestroyed, 15_000)).toBe(true);
    expect(await oQueFicou('fila-so-aberta-v2')).toEqual([]);
  }, 30_000);

  it('a nova também foi substituída: tudo vai para a última, com o que já estava no histórico da do meio', async () => {
    await salvar('fila-v1', 'DA PRIMEIRA');
    const lido = await ler('fila-v1', LIA);
    await substituir('fila-v1', 'fila-v2', 'A SEGUNDA');
    await salvarDaTela('fila-v1', lido, 'NO MEIO', LIA);
    await substituir('fila-v2', 'fila-v3', 'A TERCEIRA');
    const r = await salvarDaTela('fila-v1', lido, 'DEPOIS DE TUDO', LIA);
    expect(await r.json()).toMatchObject({ substituto: 'fila-v3', guardado: true });
    expect((await oQueFicou('fila-v3')).map((v) => v.doc)).toEqual([doc('DEPOIS DE TUDO'), doc('NO MEIO')]);
  });

  it('quem só podia ler não grava no histórico, e a resposta não diz que guardou', async () => {
    await salvar('fila-de-leitura', 'DA PRIMEIRA');
    const lido = await ler('fila-de-leitura', LIA);
    db.prepare("UPDATE compartilhamentos SET pode_editar = 0 WHERE roteiro_id = 'fila-de-leitura'").run();
    await substituir('fila-de-leitura', 'fila-de-leitura-v2');
    const r = await salvarDaTela('fila-de-leitura', lido, 'DE QUEM SÓ LÊ', LIA);
    expect(r.status).toBe(410);
    expect(await r.json()).not.toHaveProperty('guardado');
    expect(await oQueFicou('fila-de-leitura-v2')).toEqual([]);
  });

  it('apagado sem versão nova: a entrega é devolvida a quem escreveu; a de quem só abriu, não', async () => {
    const { s } = await abrirALia('fila-apagado');
    const codigos: number[] = [];
    s.provedor.on('closed', (e: { code: number }) => void codigos.push(e.code));
    cairARede();
    await ate(() => !s.provedor.wsconnected);
    const semNada = new Y.Doc();
    Y.applyUpdate(semNada, Y.encodeStateAsUpdate(s.doc));
    escrever(s, 'SEM REDE');
    const perdidos: string[] = [];
    fecharSala(s, LIA, (d) => perdidos.push(textoDaSala({ doc: d })));
    await pedir(MARINA, '/api/roteiros/fila-apagado', { method: 'DELETE' });
    rede = true;
    expect(await ate(() => s.doc.isDestroyed, 15_000)).toBe(true);
    expect(codigos).toEqual([4410]);
    expect(perdidos).toEqual(['DA PRIMEIRA|SEM REDE']);

    const outra = abrirSala('fila-apagado', 0);
    Y.applyUpdate(outra.doc, Y.encodeStateAsUpdate(semNada));
    let fechou = 0;
    outra.provedor.on('closed', (e: { code: number }) => void (fechou = e.code));
    outra.provedor.params = { ...outra.provedor.params, entrega: LIA };
    naoEntregues.push(outra);
    outra.provedor.connect();
    expect(await ate(() => fechou > 0)).toBe(true);
    expect(fechou).toBe(4404);
  }, 30_000);
});

describe('dois textos nunca viram um só por engano', () => {
  const trocado = async (id: string) => {
    await salvar(id, 'DA PRIMEIRA');
    const lido = await ler(id, LIA);
    await salvar(id, 'A VERSÃO NOVA', SUBSTITUIU);
    return lido;
  };

  it.each([
    ['o segundo cabe no primeiro', 'O SHOW NÃO VAI SER NO DOMINGO, VAI SER NO SÁBADO', 'O SHOW VAI SER NO DOMINGO'],
    ['as letras do primeiro estão no segundo', 'SIM', 'SEGUNDO O MINISTÉRIO, HOJE NÃO TEM CHAMADA'],
    ['o segundo é o começo do primeiro', 'DA PRIMEIRA E DA LIA', 'DA PRIMEIRA E DA'],
    ['escreveu em dois lugares', 'UM DOIS', 'UM E MEIO DOIS E MEIO'],
  ])('%s', async (nome, um, outro) => {
    const id = `dois-${nome.replace(/\W/g, '-')}`;
    const lido = await trocado(id);
    await salvarDaAba(id, lido, { doc: doc(um) });
    await salvarDaAba(id, lido, { doc: doc(outro) });
    expect((await oQueFicou(id)).map((v) => v.doc)).toEqual([doc(outro), doc(um)]);
  });

  it('a mesma aba que segue escrevendo no mesmo lugar deixa uma versão só; outra aba, outra', async () => {
    const lido = await trocado('dois-em-abas');
    for (const texto of ['DA PRIMEIRA E', 'DA PRIMEIRA E DA', 'DA PRIMEIRA E DA LIA']) await salvarDaAba('dois-em-abas', lido, { doc: doc(texto) });
    expect((await oQueFicou('dois-em-abas')).map((v) => v.doc)).toEqual([doc('DA PRIMEIRA E DA LIA')]);
    await salvarDaAba('dois-em-abas', lido, { doc: doc('DA PRIMEIRA E DA LIA, DE NOVO') }, { aba: 'aba-2' });
    expect(await oQueFicou('dois-em-abas')).toHaveLength(2);
  });

  it('só lê as versões de que precisa: o começo e o fim da troca, e o que já ficou para trás', async () => {
    const id = 'dois-com-muitas';
    await salvar(id, 'DA PRIMEIRA');
    const lido = await ler(id, LIA);
    const velha = db.prepare("INSERT INTO versoes (roteiro_id, n, criado_em, por_email, por_nome, motivo, meta, doc) VALUES (?, ?, '2026-12-01T10:00:00.000Z', ?, 'Lia', 'edição', '{}', ?)");
    // a do meio não se lê: se lesse, o JSON quebrado derrubaria o pedido
    velha.run(id, 2, LIA, 'não é JSON');
    velha.run(id, 3, LIA, JSON.stringify(doc('A ÚLTIMA')));
    await salvar(id, 'A VERSÃO NOVA', SUBSTITUIU);
    expect((await salvarDaAba(id, lido, { doc: doc('DA LIA') })).status).toBe(409);
    expect((await oQueFicou(id)).map((v) => v.doc)).toEqual([doc('DA LIA')]);
  });

  it('trocas diferentes não se juntam', async () => {
    const id = 'dois-em-trocas';
    const lido = await trocado(id);
    await salvarDaAba(id, lido, { doc: doc('DA LIA') });
    const segundo = await ler(id, LIA);
    expect((await salvarDaAba(id, segundo, { doc: doc('A TERCEIRA') }, { marco: SUBSTITUIU })).status).toBe(200);
    await salvarDaAba(id, segundo, { doc: doc('DA LIA E MAIS') });
    expect((await oQueFicou(id)).map((v) => v.doc)).toEqual([doc('DA LIA E MAIS'), doc('DA LIA')]);
  });

  it('só uma marca de arte, ou só o título, também fica; a letra e a versão são as de agora', async () => {
    const lido = await trocado('dois-so-a-marca');
    const comMarca = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'DA PRIMEIRA', marks: [{ type: 'arte', attrs: { id: 'a1' } }] }] }] };
    await salvarDaAba('dois-so-a-marca', lido, { doc: comMarca });
    await salvarDaAba('dois-so-a-marca', lido, { meta: { titulo: 'O título da Lia', letra: 'B', versao: 7, revisar: ['sem-data'] } });
    const [titulo, marca] = await oQueFicou('dois-so-a-marca');
    expect(marca.doc).toEqual(comMarca);
    expect(titulo.meta).toEqual({ titulo: 'O título da Lia' });
    // o que o app preenche sozinho não é de ninguém
    await salvarDaAba('dois-so-a-marca', lido, { meta: { titulo: 'Teste', revisar: ['sem-data'], letra: 'B' } });
    expect(await oQueFicou('dois-so-a-marca')).toHaveLength(2);
  });
});

describe('a aba aberta antes de a troca ter número', () => {
  const semOTrocado = ({ troca: _troca, ...lido }: Record<string, unknown>) => lido;

  it('depois de uma troca, o salvar dela é recusado, e o texto fica no histórico', async () => {
    await salvar('antiga-salva', 'DA PRIMEIRA');
    const lido = semOTrocado(await ler('antiga-salva', LIA));
    expect((await salvarDaAba('antiga-salva', lido, { doc: doc('ANTES') }, { aba: '' })).status).toBe(200);
    await salvar('antiga-salva', 'A VERSÃO NOVA', SUBSTITUIU);
    const r = await salvarDaAba('antiga-salva', lido, { doc: doc('ANTES E DEPOIS') }, { aba: '' });
    expect(r.status).toBe(409);
    expect(((await r.json()) as { erro: string }).erro).toMatch(/recarregue a página/i);
    expect((await ler('antiga-salva')).doc).toEqual(doc('A VERSÃO NOVA'));
    expect(await textos('antiga-salva')).toContain(JSON.stringify(doc('ANTES E DEPOIS')));
  });

  /** O servidor sobe com o código novo num banco em que as trocas até aqui não têm a marca. */
  const atualizarOServidor = async () => {
    db.exec('ALTER TABLE versoes DROP COLUMN antes_do_numero');
    await matarOServidor();
    rede = true;
  };
  const daHora = (lido: Record<string, unknown>, atualizadoEm = new Date().toISOString()) => ({ ...semOTrocado(lido), atualizadoEm });

  it('a troca foi antes da atualização: ela segue salvando; uma troca nova a recusa', async () => {
    const antes = new Date(Date.now() - 60_000).toISOString();
    await salvar('troca-antiga', 'DA PRIMEIRA');
    await salvar('troca-antiga', 'A SEGUNDA', SUBSTITUIU);
    const lido = await ler('troca-antiga', LIA);
    await atualizarOServidor();
    expect((await salvarDaAba('troca-antiga', daHora(lido), { doc: doc('A SEGUNDA E MAIS') }, { aba: '' })).status).toBe(200);
    expect((await ler('troca-antiga')).doc).toEqual(doc('A SEGUNDA E MAIS'));
    // o .json exportado antes daquela troca não passa por cima dela
    expect((await salvarDaAba('troca-antiga', daHora(lido, antes), { doc: doc('DO ARQUIVO') }, { aba: '' })).status).toBe(409);
    expect(await textos('troca-antiga')).toContain(JSON.stringify(doc('DO ARQUIVO')));

    await salvar('troca-antiga', 'A TERCEIRA', SUBSTITUIU);
    expect((await salvarDaAba('troca-antiga', daHora(lido), { doc: doc('A SEGUNDA E MAIS AINDA') }, { aba: '' })).status).toBe(409);
    expect((await ler('troca-antiga')).doc).toEqual(doc('A TERCEIRA'));
    expect(await textos('troca-antiga')).toContain(JSON.stringify(doc('A SEGUNDA E MAIS AINDA')));
  });

  it('cada pausa dela depois de uma troca nova fica na mesma versão; o que não cabe na última, em outra', async () => {
    await salvar('antiga-pausas', 'DA PRIMEIRA');
    const lido = await ler('antiga-pausas', LIA);
    await salvar('antiga-pausas', 'A VERSÃO NOVA', SUBSTITUIU);
    const pausa = (texto: string) => salvarDaAba('antiga-pausas', daHora(lido), { doc: doc(texto) }, { aba: '' });
    let texto = 'DA PRIMEIRA';
    for (const letra of ' E O RESTO') expect((await pausa((texto += letra))).status).toBe(409);
    const dela = async () => (await textos('antiga-pausas')).filter((t) => /DA PRIMEIRA |OUTRA/.test(t));
    expect(await dela()).toEqual([JSON.stringify(doc('DA PRIMEIRA E O RESTO'))]);
    await pausa('OUTRA FRASE');
    await pausa('DA PRIMEIRA E O RESTO, E O FIM');
    expect(await dela()).toHaveLength(3);
  });

  it('a sala dela não se junta à do texto novo; quem chega sem nada entra', async () => {
    await salvar('antiga-na-sala', 'DA PRIMEIRA');
    const antiga = await entrar('antiga-na-sala');
    escrever(antiga, 'DA PRIMEIRA');
    await espera(200);
    cairARede();
    await ate(() => !antiga.provedor.wsconnected);
    antiga.provedor.disconnect();
    await salvar('antiga-na-sala', 'A VERSÃO NOVA', SUBSTITUIU);
    rede = true;
    const nova = await entrar('antiga-na-sala', (await ler('antiga-na-sala')).troca);
    escrever(nova, 'A VERSÃO NOVA');
    let encerrada = false;
    antiga.provedor.on('closed', () => void (encerrada = true));
    antiga.provedor.connect();
    expect(await ate(() => encerrada)).toBe(true);
    expect(textoDaSala(nova)).toBe('A VERSÃO NOVA');
    antiga.provedor.disconnectBc();
    expect(await noServidor('antiga-na-sala')).toBe('A VERSÃO NOVA');
  });
});

describe('o desligar do servidor com a folha aberta', () => {
  it('a sala grava o que falta e fecha antes do banco', async () => {
    const caiu: Error[] = [];
    const ouvir = (e: Error) => void caiu.push(e);
    process.on('uncaughtException', ouvir);
    onTestFinished(() => void process.off('uncaughtException', ouvir));
    const banco = join(pasta, 'desligar.db');
    await subirOServidor(banco);
    await salvar('aberta-no-desligar', 'DA PRIMEIRA');
    const s = await entrar('aberta-no-desligar');
    escrever(s, 'DA PRIMEIRA');
    await espera(1800);
    escrever(s, 'O QUE FALTAVA');
    await espera(100);
    await app.fechar();
    rede = false;
    db.close();
    await sair(s);
    expect(caiu).toEqual([]);
    await subirOServidor(banco);
    rede = true;
    expect(await noServidor('aberta-no-desligar')).toBe('DA PRIMEIRA|O QUE FALTAVA');
  }, 30_000);
});

describe('o desligar do servidor com envio em curso, envio na espera do desfazer e texto recém-digitado', () => {
  it('o que está em curso termina, o que espera fica guardado sem sair e o texto vai para o banco', async () => {
    const banco = join(pasta, 'desligar-com-envios.db');
    const enviados: string[] = [];
    let soltar = () => {};
    const demora = new Promise<void>((ok) => (soltar = ok));
    const trello = {
      ligado: true,
      parar: async () => {},
      enviar: async ({ roteiro }: { roteiro: string }) => {
        enviados.push(roteiro);
        await demora;
        return { card: { id: 'cardFalso1', url: 'https://trello.com/c/FALSO1' }, avisos: [] };
      },
    };
    await subirOServidor(banco, { trello, esperaDoEnvio: 60_000 });
    for (const id of ['envio-em-curso', 'envio-na-espera']) {
      await salvar(id, 'LOC: HOJE');
      const r = await pedir(MARINA, `/api/roteiros/${id}/trello`, { method: 'POST', body: JSON.stringify({ artes: [], texto: 'o texto', segurar: true }) });
      expect(await r.json()).toMatchObject({ estado: 'enviando' });
    }
    await salvar('digitando', 'DA PRIMEIRA');
    const s = await entrar('digitando');
    escrever(s, 'DA PRIMEIRA');
    await espera(1800);
    void (app as unknown as { enviarOSeguradoAgora: (id: string) => Promise<unknown> }).enviarOSeguradoAgora('envio-em-curso');
    expect(await ate(() => enviados.length === 1)).toBe(true);
    // recém-digitado: a sala ainda não gravou
    escrever(s, 'RECÉM-DIGITADO');
    await espera(100);
    setTimeout(soltar, 80);
    await app.fechar();
    rede = false;
    expect(db.prepare("SELECT estado FROM envios WHERE roteiro_id = 'envio-em-curso'").get()).toMatchObject({ estado: 'enviado' });
    expect(db.prepare('SELECT roteiro_id FROM envios_segurados').all()).toEqual([{ roteiro_id: 'envio-na-espera' }]);
    expect(enviados).toEqual(['envio-em-curso']);
    db.close();
    await sair(s);
    await subirOServidor(banco, { trello, esperaDoEnvio: 60_000 });
    rede = true;
    expect(await noServidor('digitando')).toBe('DA PRIMEIRA|RECÉM-DIGITADO');
    expect(db.prepare('SELECT roteiro_id FROM envios_segurados').all()).toEqual([{ roteiro_id: 'envio-na-espera' }]);
    await app.fechar();
  }, 30_000);
});

describe('sem o documento guardado, mas sem troca: o texto de quem saiu sem rede não some', () => {
  type V = { motivo: string; por: { email: string } };
  const ficaram = async (id: string) => ((await (await pedir(MARINA, `/api/roteiros/${id}/versoes`)).json()) as V[]).filter((v) => v.motivo === 'escreveu na versão anterior');
  const entregue = async (s: Sala) => {
    rede = true;
    expect(await ate(() => s.doc.isDestroyed, 15_000)).toBe(true);
  };
  /** A tela da Marina, com a sala aberta e ainda sem o preenchimento. */
  const abrir = async (id: string) => {
    await salvar(id, 'DA PRIMEIRA');
    const lido = await ler(id);
    return entrar(id, lido.troca, lido.atualizadoEm);
  };
  const sairSem = async (s: Sala, texto: string) => {
    cairARede();
    await ate(() => !s.provedor.wsconnected);
    escrever(s, texto);
    fecharSala(s, MARINA);
  };
  /** O roteiro de fora enviado e parado há 40 dias. */
  const envelhecer = (id: string) => {
    const antes = new Date(Date.now() - 40 * 86_400_000).toISOString();
    db.prepare('UPDATE roteiros SET atualizado_em = ? WHERE id = ?').run(antes, id);
    db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, url, em) VALUES (?, 'enviado', 'card1', 'https://trello.com/c/X', ?)").run(id, antes);
  };

  it('o servidor morreu antes de gravar a sala que acabou de ser preenchida', async () => {
    const s = await abrir('sem-doc-morto');
    escrever(s, 'DA PRIMEIRA');
    await espera(200);
    await matarOServidor();
    escrever(s, 'SEM REDE');
    fecharSala(s, MARINA);
    await entregue(s);
    expect(await noServidor('sem-doc-morto')).toBe('DA PRIMEIRA|SEM REDE');
  }, 30_000);

  it('a rede caiu entre a sala abrir e o preenchimento chegar', async () => {
    const s = await abrir('sem-doc-na-abertura');
    cairARede();
    escrever(s, 'DA PRIMEIRA');
    await sairSem(s, 'SEM REDE');
    await entregue(s);
    expect(await noServidor('sem-doc-na-abertura')).toBe('DA PRIMEIRA|SEM REDE');
  }, 30_000);

  it('a limpeza esvaziou o documento do roteiro parado; a limpeza seguinte não leva o texto entregue', async () => {
    await salvar('sem-doc-parado', 'DA PRIMEIRA');
    envelhecer('sem-doc-parado');
    const lido = await ler('sem-doc-parado');
    const s = await entrar('sem-doc-parado', lido.troca, lido.atualizadoEm);
    escrever(s, 'DA PRIMEIRA');
    await espera(200);
    await sairSem(s, 'SEM REDE');
    await espera(200);
    expect(app.limpar().ydocs).toBe(1);
    await entregue(s);
    expect(app.limpar().ydocs).toBe(0);
    expect(await noServidor('sem-doc-parado')).toBe('DA PRIMEIRA|SEM REDE');
  }, 30_000);

  it('o texto trocado por outro entra quando o roteiro é o que a pessoa leu', async () => {
    const s = await abrir('sem-doc-reescrito');
    await sairSem(s, 'OUTRO TEXTO');
    await entregue(s);
    expect(await noServidor('sem-doc-reescrito')).toBe('OUTRO TEXTO');
    expect(await ficaram('sem-doc-reescrito')).toEqual([]);
  }, 30_000);

  it('o roteiro mudou depois da leitura, e o texto daqui não tem a mudança: vai para o histórico, sem passar por cima', async () => {
    const s = await abrir('sem-doc-mudado');
    await sairSem(s, 'DA MARINA');
    await espera(100);
    await salvar('sem-doc-mudado', 'O QUE OUTRA PESSOA SALVOU');
    await entregue(s);
    expect(await noServidor('sem-doc-mudado')).toBe('');
    expect((await ficaram('sem-doc-mudado')).map((v) => v.por.email)).toEqual([MARINA]);
  }, 30_000);

  it('houve troca, e o texto velho tem tudo o que está na versão nova: vai para o histórico mesmo assim', async () => {
    const s = await abrir('sem-doc-trocado');
    await sairSem(s, 'DA PRIMEIRA E DA MARINA');
    await salvar('sem-doc-trocado', 'PRIMEIRA', SUBSTITUIU);
    await entregue(s);
    expect(await noServidor('sem-doc-trocado')).toBe('');
    expect(await ficaram('sem-doc-trocado')).toHaveLength(1);
  }, 30_000);

  it('outra aba preencheu de novo: o texto vai para o histórico e não se repete na folha', async () => {
    const s = await abrir('sem-doc-repreenchido');
    await sairSem(s, 'DA PRIMEIRA E DA MARINA');
    rede = true;
    sessao = LIA;
    s.provedor.disconnect();
    const lia = await entrar('sem-doc-repreenchido');
    escrever(lia, 'DA PRIMEIRA');
    await espera(200);
    sessao = MARINA;
    s.provedor.connect();
    await entregue(s);
    expect(textoDaSala(lia)).toBe('DA PRIMEIRA');
    expect(await ficaram('sem-doc-repreenchido')).toHaveLength(1);
  }, 30_000);

  it('outra aba está para preencher a sala: a entrega espera por ela, em vez de escrever junto', async () => {
    const s = await abrir('sem-doc-na-vez');
    await sairSem(s, 'DA PRIMEIRA E DA MARINA');
    await espera(100);
    const vez = (await (await pedir(LIA, '/api/roteiros/sem-doc-na-vez', { headers: { 'x-aba-do-editor': 'aba-da-lia' } })).json()) as { semear?: boolean };
    expect(vez.semear).toBe(true);
    rede = true;
    s.provedor.connect();
    await espera(1500);
    expect(s.doc.isDestroyed).toBe(false);
    sessao = LIA;
    const lia = await entrar('sem-doc-na-vez');
    expect(textoDaSala(lia)).toBe('');
    escrever(lia, 'DA PRIMEIRA');
    await espera(200);
    sessao = MARINA;
    await entregue(s);
    expect(textoDaSala(lia)).toBe('DA PRIMEIRA');
    expect(await ficaram('sem-doc-na-vez')).toHaveLength(1);
  }, 40_000);

  const apagar = (t: Y.XmlText) => t.delete(4, 2);
  const inserir = (t: Y.XmlText) => t.insert(0, 'X');
  it.each([
    ['só apagar', [apagar], 'ABCD'],
    ['só escrever', [inserir], 'XABCDEF'],
    ['apagar e escrever', [apagar, inserir], 'XABCD'],
  ])('sem conexão, %s fica pendente até o banco ter o que a folha mostra (#650)', async (nome, mudancas, folha) => {
    const id = `pendente-${mudancas.length}-${folha}`;
    await salvar(id, 'ABCDEF');
    db.prepare("UPDATE roteiros SET escrito = 'sendo-escrito' WHERE id = ?").run(id);
    const noBanco = () => soOTexto(JSON.parse((db.prepare('SELECT doc FROM roteiros WHERE id = ?').get(id) as { doc: string }).doc));
    const soOTexto = (d: ReturnType<typeof doc>) => d.content.map((t) => t.content.map((x) => x.text).join('')).join('|');
    const s = await entrar(id);
    escrever(s, 'ABCDEF');
    expect(await ate(() => !s.pendente())).toBe(true);

    cairARede();
    await ate(() => !s.provedor.wsconnected);
    const texto = (s.doc.getXmlFragment('doc').get(0) as Y.XmlElement).get(0) as Y.XmlText;
    mudancas.forEach((mudar) => mudar(texto));
    expect([textoDaSala(s), noBanco(), s.pendente()], nome).toEqual([folha, 'ABCDEF', true]);

    // o que esta aba ouve ao gravar: enquanto o banco não tem o que a folha mostra, segue pendente
    const cedo: string[] = [];
    s.aoGravar(() => void (!s.pendente() && noBanco() !== folha && cedo.push(noBanco())));
    rede = true;
    expect(await ate(() => !s.pendente())).toBe(true);
    expect([textoDaSala(s), noBanco(), cedo]).toEqual([folha, folha, []]);
  }, 30_000);

  it('sem conexão, apagar o que a colega já apagou não fica pendente para sempre (#650)', async () => {
    await salvar('apagado-pelas-duas', 'ABCDEF');
    db.prepare("UPDATE roteiros SET escrito = 'sendo-escrito' WHERE id = 'apagado-pelas-duas'").run();
    const s = await entrar('apagado-pelas-duas');
    escrever(s, 'ABCDEF');
    const lia = await entrar('apagado-pelas-duas');
    const apagarDe = (sala: Sala) => apagar((sala.doc.getXmlFragment('doc').get(0) as Y.XmlElement).get(0) as Y.XmlText);
    expect(await ate(() => textoDaSala(lia) === 'ABCDEF' && !s.pendente())).toBe(true);
    s.provedor.disconnect();
    apagarDe(s);
    apagarDe(lia);
    expect(await ate(() => !lia.pendente())).toBe(true);
    expect(s.pendente()).toBe(true);
    s.provedor.connect();
    expect(await ate(() => !s.pendente())).toBe(true);
    expect(textoDaSala(s)).toBe('ABCD');
  }, 30_000);

  it('o trecho vazio de antes ganha o lugar do texto ao abrir a sala, e é o mesmo depois de o servidor cair (#649)', async () => {
    await salvar('vazio-de-antes', '');
    const guardado = new Y.Doc();
    guardado.getXmlFragment('doc').insert(0, [new Y.XmlElement('paragraph')]);
    db.prepare("UPDATE roteiros SET ydoc = ? WHERE id = 'vazio-de-antes'").run(Y.encodeStateAsUpdate(guardado));
    const s = await entrar('vazio-de-antes');
    await matarOServidor();
    rede = true;
    const depois = await entrar('vazio-de-antes');
    expect(await ate(() => s.provedor.synced)).toBe(true);
    for (const { doc: d } of [s, depois]) expect((d.getXmlFragment('doc').get(0) as Y.XmlElement).length).toBe(1);
  }, 30_000);

  it('no escrito no PROMeiro, a aba que conecta com o texto já gravado fica sabendo, mesmo sem mudar nada', async () => {
    await salvar('ja-gravado', 'DA PRIMEIRA');
    db.prepare("UPDATE roteiros SET escrito = 'sendo-escrito' WHERE id = 'ja-gravado'").run();
    // o texto da aba chega antes dela (o pedido do Novo roteiro o leva; a conexão caiu antes do aviso)
    const volta = abrirSala('ja-gravado');
    naoEntregues.push(volta);
    escrever(volta, 'HOJE TEM ESTREIA');
    const s = await entrar('ja-gravado');
    Y.applyUpdate(s.doc, Y.encodeStateAsUpdate(volta.doc));
    await sair(s);
    expect(JSON.stringify((await ler('ja-gravado')).doc)).toContain('HOJE TEM ESTREIA');
    expect(volta.pendente()).toBe(true);
    volta.provedor.connect();
    expect(await ate(() => !volta.pendente(), 3000)).toBe(true);
  }, 30_000);

  it('no escrito no PROMeiro, a aba que conecta antes da gravação só ouve que gravou depois dela', async () => {
    await salvar('por-gravar', 'DA PRIMEIRA');
    db.prepare("UPDATE roteiros SET escrito = 'sendo-escrito' WHERE id = 'por-gravar'").run();
    const volta = abrirSala('por-gravar');
    naoEntregues.push(volta);
    escrever(volta, 'HOJE TEM ESTREIA');
    const s = await entrar('por-gravar');
    const observa = await entrar('por-gravar');
    Y.applyUpdate(s.doc, Y.encodeStateAsUpdate(volta.doc));
    expect(await ate(() => textoDaSala(observa).includes('HOJE TEM ESTREIA'))).toBe(true);
    let noBanco: string | undefined;
    volta.aoGravar(() => {
      if (!volta.pendente()) noBanco ??= (db.prepare("SELECT doc FROM roteiros WHERE id = 'por-gravar'").get() as { doc: string }).doc;
    });
    volta.provedor.connect();
    expect(await ate(() => noBanco !== undefined)).toBe(true);
    expect(noBanco).toContain('HOJE TEM ESTREIA');
  }, 30_000);

  it('no escrito no PROMeiro, o texto entregue também fica gravado no roteiro, com quem o escreveu', async () => {
    await salvar('sem-doc-escrito', 'DA PRIMEIRA');
    db.prepare("UPDATE roteiros SET escrito = 'sendo-escrito' WHERE id = 'sem-doc-escrito'").run();
    const lido = await ler('sem-doc-escrito');
    const s = await entrar('sem-doc-escrito', lido.troca, lido.atualizadoEm);
    await sairSem(s, 'DA MARINA');
    await entregue(s);
    expect(JSON.stringify((await ler('sem-doc-escrito')).doc)).toContain('DA MARINA');
  }, 30_000);
});
