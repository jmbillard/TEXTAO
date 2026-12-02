// @vitest-environment node
/* Os endereços do Teams na Configuração (#388, ADR 0007): um por cartão (a pauta, os filmes e o plantão), guardados no
   PROMeiro, mudados pela tela por quem tem a permissão daquele cartão (o administrador, todos), nunca devolvidos pela
   API e nunca escritos no log. O "enviar um teste" posta um cartão de prova no Teams falso. A variável antiga do
   Portainer (TEAMS_PAUTA_URL) migra uma vez para o cartão da pauta, que passa a mandar pelo endereço da tela. Nada vai
   ao Teams de verdade: os endereços são fictícios. */
import { createServer, type Server } from 'node:http';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { cartaoDeTeste, motivoDoErro, recusaDoEndereco, semEndereco } from '../servidor/webhooks-do-teams.mjs';

const SEXTA = '2026-11-27';
const CHEFE = 'chefe@empresa.com';
const PIA = 'pia.pauta@empresa.com';
const FIL = 'fil.filmes@empresa.com';
const ART = 'art.escala@empresa.com';
const NADA = 'nada@empresa.com';
const ANTIGO = 'https://teams.falso.exemplo/fluxo/antigo?sig=ASSINATURAXANTIGO';
const DA_PAUTA = 'https://teams.falso.exemplo/fluxo/pauta?sig=ASSINATURAXPAUTA';
const DOS_FILMES = 'https://teams.falso.exemplo/fluxo/filmes?sig=ASSINATURAXFILMES';
const DO_PLANTAO = 'https://teams.falso.exemplo/fluxo/plantao?sig=ASSINATURAXPLANTAO';
/** O que nunca pode aparecer numa resposta da API nem no log: o caminho e a assinatura dos endereços. */
const PEDACOS = ['teams.falso.exemplo', 'ASSINATURAX'];

const ENV_BASE = {
  TEABLE_URL: 'http://teable:3000',
  TEABLE_TOKEN: 'um-token-so',
  TEABLE_REDATORES: 'tblRed',
  TEABLE_KEY_REDATORES: 'tblKeyRed',
  TEABLE_EDITORES: 'tblEdi',
  TEABLE_KEY_EDITORES: 'tblKeyEdi',
  CADASTRO_ADMINS: CHEFE,
  PROMEIRO_URL: 'https://promeiro.exemplo.com/',
};

async function buscarOsCadastros(url: string) {
  const [, tabela] = /\/api\/table\/(\w+)\/record/.exec(new URL(url).pathname)!;
  return { ok: true, status: 200, json: async () => ({ records: tabela === 'tblEdi' ? [{ id: 'recE1', fields: { editor: 'Rui Teixeira' } }] : [] }), text: async () => '' };
}

/** O Teams falso: guarda o que chegou e responde 202, o status pedido, ou falha como a rede (com o endereço no erro). */
function teamsFalso() {
  const pedidos: { url: string; corpo: { card: string } }[] = [];
  let resposta: number | 'rede' = 202;
  const buscar = async (url: string, init: RequestInit = {}) => {
    pedidos.push({ url, corpo: JSON.parse(String(init.body)) });
    if (resposta === 'rede') throw Object.assign(new TypeError(`fetch failed: ${url}`), { cause: { code: 'ENOTFOUND' } });
    return { ok: resposta < 300, status: resposta, text: async () => '' };
  };
  return { pedidos, buscar, responder: (r: number | 'rede') => (resposta = r) };
}

const sp = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`);

describe('os endereços do Teams na Configuração (#388)', () => {
  const db = abrirBanco(':memory:');
  const teams = teamsFalso();
  let agora = sp(SEXTA, '06:00');
  let servidor: Server;
  let base = '';
  let app: { fechar: () => Promise<void>; tabelasProntas: Promise<void>; conferirOCartao: () => Promise<unknown>; cartaoEmDia: () => Promise<unknown> };
  const log: string[] = [];
  beforeEach(() => {
    for (const m of ['log', 'warn', 'error', 'info'] as const) vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void log.push(a.map(String).join(' ')));
  });
  afterEach(() => vi.restoreAllMocks());

  const subir = async (env: Record<string, string>) => {
    app = criarApp({ db, env, relogio: () => agora, buscarNoTeams: teams.buscar, agendar: () => ({ unref() {} }), cadastros: criarCadastros(env, { buscar: buscarOsCadastros }) });
    await app.tabelasProntas;
    servidor = createServer(app as never);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  };
  const descer = async () => {
    await app.fechar();
    await new Promise((ok) => servidor.close(ok));
  };
  afterAll(descer);
  const respostas: string[] = [];
  const como = (email: string) => async (caminho: string, init: RequestInit = {}) => {
    const r = await fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
    const texto = await r.text();
    respostas.push(texto);
    return { status: r.status, corpo: texto ? JSON.parse(texto) : null };
  };
  const chefe = como(CHEFE);
  const ler = (quem = chefe) => quem('/api/configuracao/teams');
  const salvar = (cartao: string, endereco: string, quem = chefe) => quem('/api/configuracao/teams', { method: 'PUT', body: JSON.stringify({ cartao, endereco }) });
  const testar = (cartao: string, quem = chefe) => quem('/api/configuracao/teams/teste', { method: 'POST', body: JSON.stringify({ cartao }) });

  it('na primeira subida, a variável antiga do Portainer vai para o cartão da pauta; os outros começam vazios', async () => {
    await subir({ ...ENV_BASE, TEAMS_PAUTA_URL: ANTIGO });
    const r = await ler();
    expect(r.status).toBe(200);
    expect(r.corpo.cartoes).toEqual([
      { cartao: 'pauta', nome: 'Cartão da pauta', salvo: true, por: 'Portainer (TEAMS_PAUTA_URL)', quem: 'Portainer (TEAMS_PAUTA_URL)', em: expect.any(String), podeMudar: true },
      { cartao: 'filmes', nome: 'Cartão dos filmes', salvo: false, por: null, quem: null, em: null, podeMudar: true },
      // #389: o do plantão traz a hora (14h de fábrica), o último envio e o aviso
      { cartao: 'plantao', nome: 'Cartão do plantão', salvo: false, por: null, quem: null, em: null, podeMudar: true, hora: '14:00', ultimo: null, aviso: null },
    ]);
    // o cartão da pauta manda pelo endereço migrado
    await chefe(`/api/montar-pauta?dia=${SEXTA}`, { method: 'PUT', body: JSON.stringify({ posicoes: [{ id: 'p1', turno: 'manha', editor: 'Rui Teixeira', ilha: '', horario: '6h às 15h', demandas: [{ id: 'd1', texto: 'COMUNICAÇÃO' }], avisos: [] }] }) });
    expect((await chefe(`/api/montar-pauta/publicar?dia=${SEXTA}`, { method: 'POST' })).status).toBe(200);
    agora = sp(SEXTA, '07:29');
    await app.conferirOCartao();
    expect(teams.pedidos.map((p) => p.url)).toEqual([ANTIGO]);
  });

  it('cada pessoa muda só o endereço do seu cartão: a pauta, quem monta a pauta; o plantão, a escala da arte; os filmes, quem tem a permissão "filmes" (#396)', async () => {
    const papeis = (corpo: unknown) => chefe('/api/configuracao/papeis', { method: 'POST', body: JSON.stringify(corpo) });
    expect((await papeis({ acao: 'criar', nome: 'Só pauta', permissoes: ['ver', 'pauta'] })).status).toBe(200);
    expect((await papeis({ acao: 'criar', nome: 'Só filmes', permissoes: ['ver', 'filmes'] })).status).toBe(200);
    expect((await papeis({ acao: 'criar', nome: 'Só escala da arte', permissoes: ['ver', 'escala-arte'] })).status).toBe(200);
    const pessoas = (corpo: unknown) => chefe('/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify(corpo) });
    expect((await pessoas({ acao: 'adicionar', email: PIA, nome: 'Pia Pauta', papel: 'so-pauta' })).status).toBe(200);
    expect((await pessoas({ acao: 'adicionar', email: FIL, nome: 'Fil Filmes', papel: 'so-filmes' })).status).toBe(200);
    expect((await pessoas({ acao: 'adicionar', email: ART, nome: 'Art Escala', papel: 'so-escala-da-arte' })).status).toBe(200);
    expect((await pessoas({ acao: 'adicionar', email: NADA, nome: 'Nada Nada', papel: 'designer' })).status).toBe(200);

    const podem = async (email: string) => (await ler(como(email))).corpo.cartoes.filter((c: { podeMudar: boolean }) => c.podeMudar).map((c: { cartao: string }) => c.cartao);
    expect(await podem(PIA)).toEqual(['pauta']);
    expect(await podem(ART)).toEqual(['plantao']);
    // #396: o dos filmes é de quem tem a permissão "filmes" ("é como uma pasta de projeto"); ela vem na base de todo
    // mundo, então o designer também muda
    expect(await podem(FIL)).toEqual(['filmes']);
    expect(await podem(NADA)).toEqual(['filmes']);

    expect((await salvar('pauta', DA_PAUTA, como(PIA))).status).toBe(200);
    expect((await salvar('filmes', DOS_FILMES, como(PIA))).status).toBe(403);
    expect((await salvar('filmes', DOS_FILMES, como(ART))).status).toBe(403);
    expect((await salvar('filmes', DOS_FILMES, como(FIL))).status).toBe(200);
    expect((await salvar('plantao', DO_PLANTAO, como(PIA))).status).toBe(403);
    expect((await salvar('plantao', DO_PLANTAO, como(ART))).status).toBe(200);
    expect((await salvar('plantao', DO_PLANTAO, como(NADA))).status).toBe(403);
    expect((await testar('pauta', como(FIL))).status).toBe(403);

    const r = (await ler()).corpo.cartoes;
    expect(r.map((c: { salvo: boolean; por: string; quem: string }) => [c.salvo, c.por, c.quem])).toEqual([
      [true, PIA, 'Pia Pauta'],
      [true, FIL, 'Fil Filmes'],
      [true, ART, 'Art Escala'],
    ]);
  });

  it('o endereço que não é https:// é recusado; o vazio tira o salvo', async () => {
    for (const ruim of ['teams', 'http://teams.falso.exemplo/x', 'ftp://teams.falso.exemplo/x']) {
      const r = await salvar('filmes', ruim);
      expect(r.status, ruim).toBe(400);
    }
    expect((await salvar('outro', DOS_FILMES)).status).toBe(404);
    expect((await salvar('filmes', '')).status).toBe(200);
    expect((await ler()).corpo.cartoes[1]).toMatchObject({ cartao: 'filmes', salvo: false, por: null });
    expect((await salvar('filmes', DOS_FILMES)).status).toBe(200);
  });

  it('o cartão da pauta passa a mandar pelo endereço salvo na tela', async () => {
    teams.pedidos.length = 0;
    agora = sp(SEXTA, '16:29');
    await app.conferirOCartao();
    expect(teams.pedidos.map((p) => p.url)).toEqual([DA_PAUTA]);
  });

  it('"enviar um teste" posta o cartão de prova no Teams falso e diz se deu certo, sem o endereço', async () => {
    teams.pedidos.length = 0;
    for (const [cartao, endereco, nome] of [
      ['pauta', DA_PAUTA, 'CARTÃO DA PAUTA'],
      ['filmes', DOS_FILMES, 'CARTÃO DOS FILMES'],
      ['plantao', DO_PLANTAO, 'CARTÃO DO PLANTÃO'],
    ]) {
      const r = await testar(cartao);
      expect(r).toEqual({ status: 200, corpo: { ok: true } });
      const p = teams.pedidos.at(-1)!;
      expect(p.url).toBe(endereco);
      const card = JSON.parse(p.corpo.card);
      expect(card).toMatchObject({ type: 'AdaptiveCard', version: '1.3' });
      expect(card.body[0].text).toBe(`TESTE DO PROMEIRO · ${nome}`);
    }
    teams.responder(500);
    expect((await testar('pauta')).corpo).toEqual({ ok: false, erro: 'o Teams respondeu 500' });
    teams.responder('rede');
    const caiu = (await testar('filmes')).corpo;
    expect(caiu.ok).toBe(false);
    expect(caiu.erro).toMatch(/ENOTFOUND/);
    teams.responder(202);
    // sem endereço, nada sai
    expect((await salvar('plantao', '')).status).toBe(200);
    const antes = teams.pedidos.length;
    expect((await testar('plantao')).corpo).toEqual({ ok: false, erro: 'Nenhum endereço salvo para este cartão.' });
    expect(teams.pedidos.length).toBe(antes);
  });

  it('a migração é uma vez só: reiniciar com outra variável no Portainer não troca o que a tela salvou, nem volta o que ela tirou', async () => {
    await descer();
    await subir({ ...ENV_BASE, TEAMS_PAUTA_URL: ANTIGO });
    expect((await ler()).corpo.cartoes[0]).toMatchObject({ salvo: true, por: PIA });
    expect((await salvar('pauta', '')).status).toBe(200);
    await descer();
    await subir({ ...ENV_BASE, TEAMS_PAUTA_URL: ANTIGO });
    expect((await ler()).corpo.cartoes[0]).toMatchObject({ salvo: false });
    // e a Edição diz que falta o endereço do cartão da pauta
    expect((await chefe('/api/configuracao')).corpo.teams.falta).toEqual(['pauta']);
  });

  it('a mudança entra no Histórico da Configuração, sem o endereço', async () => {
    const h = (await chefe('/api/configuracao/historico')).corpo.entradas;
    const linhas = h.flatMap((e: { linhas: { oque: string }[] }) => e.linhas.map((l) => l.oque));
    expect(linhas).toContain('Teams: Cartão da pauta');
  });

  it('nenhum endereço aparece em resposta da API nem no log', () => {
    expect(respostas.length).toBeGreaterThan(20);
    for (const texto of [...respostas, ...log]) for (const pedaco of PEDACOS) expect(texto, texto).not.toContain(pedaco);
    expect(log.some((l) => /\[teams\]/.test(l))).toBe(true);
  });
});

describe('as regras do endereço (#388)', () => {
  it('só https://, sem espaço; o vazio vale (tira)', () => {
    expect(recusaDoEndereco('')).toBeNull();
    expect(recusaDoEndereco(DA_PAUTA)).toBeNull();
    expect(recusaDoEndereco('http://x.exemplo')).toMatch(/https/);
    expect(recusaDoEndereco('não é')).toMatch(/endereço/);
    expect(recusaDoEndereco(`https://x.exemplo/${'a'.repeat(2100)}`)).toMatch(/longo/);
  });
  it('o erro sai sem o endereço', () => {
    expect(semEndereco(`falhou em ${DA_PAUTA} agora`, DA_PAUTA)).toBe('falhou em [endereço] agora');
    expect(semEndereco('connect https://outro.exemplo/a?b=c')).toBe('connect [endereço]');
    expect(motivoDoErro(Object.assign(new Error(`fetch failed ${DA_PAUTA}`), { cause: { code: 'ECONNREFUSED' } }), DA_PAUTA)).toBe('fetch failed [endereço] (ECONNREFUSED)');
    expect(motivoDoErro(Object.assign(new Error('x'), { name: 'TimeoutError' }))).toBe('o Teams não respondeu a tempo');
  });
  it('o cartão de prova leva o nome do cartão e a hora de São Paulo', () => {
    const c = cartaoDeTeste('plantao', new Date('2026-11-27T10:05:00Z'));
    expect(c.body.map((b: { text: string }) => b.text)).toEqual(['TESTE DO PROMEIRO · CARTÃO DO PLANTÃO', 'Se este cartão chegou, o endereço está certo. Enviado às 07H05 de 27/11.']);
  });
});
