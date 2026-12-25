// @vitest-environment node
/* O texto que ficou por entregar (`fecharSala`, src/ui/salaAoVivo.ts): quem saiu do roteiro sem rede conecta de novo só
   para entregar. Aqui, o servidor de verdade e a sala do navegador de verdade (`abrirSala` e `fecharSala`), com o
   WebSocket do Node: a rede que cai é a conexão cortada e o endereço trocado por um que não responde. */
import type { AddressInfo } from 'node:net';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

async function subirOServidor(banco: string) {
  db = abrirBanco(banco);
  app = criarApp({ db, env: { ACESSO: 'privado' } });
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

  it('os pedaços da mesma digitação viram uma versão só, a mais inteira; o que tirou uma parte fica à parte', async () => {
    await salvar('fica-em-pedacos', 'DA PRIMEIRA');
    const lido = await ler('fica-em-pedacos', LIA);
    await salvar('fica-em-pedacos', 'A VERSÃO NOVA', SUBSTITUIU);
    for (const texto of ['DA PRIMEIRA E DA L', 'DA PRIMEIRA E DA LIA', 'DA PRIMEIRA E DA']) await salvarDaTela('fica-em-pedacos', lido, texto, LIA);
    const [v, ...mais] = await ficaram('fica-em-pedacos');
    expect(mais).toEqual([]);
    expect(await textoDa('fica-em-pedacos', v)).toEqual(doc('DA PRIMEIRA E DA LIA'));
    await salvarDaTela('fica-em-pedacos', lido, 'E DA LIA OUTRA COISA', LIA);
    expect(await ficaram('fica-em-pedacos')).toHaveLength(2);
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
