// @vitest-environment node
/* A Produção nasce na aprovação (#426, spec #421, ADR 0013), pelo servidor inteiro (criarApp): o roteiro escrito no
   PROMeiro aprovado vai sozinho para a fila (a cópia que a arte revisa) e faz a Produção nascer na Entrada da praça,
   com as artes marcadas, e no "para escalar" da Pauta. Sem o Trello, nada falha nem avisa, e a Produção fica sem card;
   com o Trello (o falso), o card nasce na entrada da praça e a ligação fica guardada. O Enviar do escrito só vale para
   o aprovado. O texto mudado depois de aprovado volta para aprovação, e a reaprovação troca a cópia pela versão nova sem
   criar outra Produção. O roteiro de fora continua pela fila, como hoje. Nomes, e-mails e cards inventados. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { conferidaSemPainel, CLAQUETE_SEM_NADA } from '../src/modelo/enviar';
import { vaiParaAFila } from '../src/modelo/aprovacao';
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

const txt = (t: string): NoJSON => ({ type: 'text', text: t });
const arte = (t: string, id: string): NoJSON => ({ type: 'text', text: t, marks: [{ type: 'arte', attrs: { id, subtipo: '' } }] });
const par = (content: NoJSON[], tipo = 'locucao'): NoJSON => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content });
const docCom = (...artes: string[]): NoJSON => ({ type: 'doc', content: [par([txt('NESTE SÁBADO, '), arte(artes[0], 'a1'), txt(' NA BRASA.')]), ...artes.slice(1).map((a) => par([txt(a)], 'arte'))] });

const DIA = 86_400_000;
const daqui = (dias: number) => new Date(Date.now() + dias * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const diaMes = (iso: string) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;

type Card = { id: string; claquete: string; etapa: string; praca?: string; semCard?: boolean };
type Bloco = { praca: string; colunas: Record<string, Card[]> };

/** O servidor de cada caso, com o Trello falso (ou sem ele) e o banco em memória. */
async function subir({ trello = null, env = {} }: { trello?: Record<string, unknown> | null; env?: Record<string, string> } = {}) {
  const db = abrirBanco(':memory:');
  const app = criarApp({ db, env, cadastros: criarCadastros(ENV, { buscar }), ...(trello ? { trello } : {}) });
  const servidor: Server = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
    fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const marina = como('marina.teles@empresa.com'); // redatora, a autora
  const chefe = como('chefe@empresa.com'); // administrador: aprova e monta a pauta
  for (const q of [marina, chefe]) await q('/api/eu');
  type Quem = typeof marina;
  const ler = async (quem: Quem, id: string) => (await quem(`/api/roteiros/${id}`)).json();
  const agir = (quem: Quem, id: string, acao: string, extra: Record<string, unknown> = {}) => quem(`/api/roteiros-escritos/${id}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao, ...extra }) });
  const escrever = async (id: string, doc: NoJSON, titulo = `Brasa na Panela ${diaMes(daqui(3))}`, meta: Record<string, unknown> = { praca: 'RJ', programa: 'Brasa na Panela', dataExibicao: daqui(3) }) => {
    if (!(await marina(`/api/roteiros/${id}`)).ok) expect((await marina('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo }) })).status).toBe(201);
    const r = await ler(marina, id);
    // sem a sala (o servidor de teste não abre WebSocket), o PUT salva o texto
    expect((await marina(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, meta: { ...r.meta, ...meta }, doc }, nArtes: 0 }) })).status).toBe(200);
  };
  const aprovar = async (id: string, extra: Record<string, unknown> = {}) => {
    expect((await agir(marina, id, 'mandar')).status).toBe(200);
    const r = await agir(chefe, id, 'aprovar', extra);
    expect(r.status).toBe(200);
    return r.json();
  };
  const fila = async () => (await (await chefe('/api/roteiros')).json()) as { id: string; escritoDe?: string; trello?: { estado: string; url?: string }; meta: { claquete: string } }[];
  const entrada = async () => ((await (await chefe('/api/producoes/por-praca')).json()).blocos as Bloco[]).flatMap((b) => b.colunas.entrada.map((c) => ({ ...c, bloco: b.praca })));
  const aberta = async (producao: string) => (await chefe(`/api/producoes/aberta?producao=${producao}`)).json();
  const paraEscalar = async () => ((await (await chefe('/api/pauta/para-escalar')).json()).claquetes as { claquete: string }[]).map((c) => c.claquete);
  const producoesDoBanco = () => db.prepare('SELECT id, claquete, card_id, roteiro_id, etapa, artes, praca FROM producoes').all() as { id: string; claquete: string; card_id: string | null; roteiro_id: string; etapa: string; artes: string; praca: string }[];
  return { db, app, servidor, marina, chefe, ler, agir, escrever, aprovar, fila, entrada, aberta, paraEscalar, producoesDoBanco, parar: () => new Promise<void>((ok) => servidor.close(() => ok())) };
}

describe('as regras puras do nascimento (#426)', () => {
  it('o Enviar do escrito só vale para o aprovado (e para o enviado antes de a aprovação existir)', () => {
    expect(vaiParaAFila({ estado: 'aprovado', enviado: true })).toBe(true);
    expect(vaiParaAFila({ estado: null, enviado: true })).toBe(true);
    expect(vaiParaAFila({ estado: null, enviado: false })).toBe(false);
    expect(vaiParaAFila({ estado: 'em-aprovacao', enviado: true })).toBe(false);
    expect(vaiParaAFila({ estado: 'para-corrigir', enviado: false })).toBe(false);
  });
  it('a claquete sem o painel: a do reenvio, a proposta pela atração e a data, ou a marca de "sem claquete"', () => {
    const doc = docCom('OITO CHURRASQUEIROS');
    expect(conferidaSemPainel({ meta: { claquete: 'BRASA 21/11', programa: 'Brasa', dataExibicao: '2099-11-21' }, doc })).toMatchObject({ claquete: 'BRASA 21/11', programa: 'Brasa', dataExibicao: '2099-11-21' });
    expect(conferidaSemPainel({ meta: { titulo: '' }, doc }).claquete).toBe(CLAQUETE_SEM_NADA);
    expect(conferidaSemPainel({ meta: { titulo: 'Brasa na Panela', editor: 'Caio Brandão', praca: 'SP' }, doc })).toMatchObject({ editor: 'Caio Brandão', praca: 'SP' });
  });
});

describe('a Produção nasce na aprovação, sem o Trello (#426)', () => {
  let s: Awaited<ReturnType<typeof subir>>;
  beforeAll(async () => {
    s = await subir();
  });
  afterAll(() => s.parar());

  it('o Enviar do escrito fica fechado para quem não está aprovado', async () => {
    await s.escrever('nasce-0', docCom('OITO CHURRASQUEIROS'));
    const r = await s.ler(s.marina, 'nasce-0');
    const enviar = () => s.marina('/api/roteiros-escritos/nasce-0/enviar', { method: 'POST', body: JSON.stringify({ roteiro: { meta: { ...r.meta, claquete: 'BRASA 1/1' }, doc: r.doc } }) });
    expect((await enviar()).status).toBe(409);
    expect((await s.agir(s.marina, 'nasce-0', 'mandar')).status).toBe(200);
    expect((await enviar()).status).toBe(409);
    expect((await s.fila()).some((x) => x.escritoDe === 'nasce-0')).toBe(false);
  });

  it('aprovado, vai sozinho para a fila e a Produção nasce na Entrada, com as artes marcadas, e no "para escalar"', async () => {
    await s.escrever('nasce-1', docCom('OITO CHURRASQUEIROS', 'AMANHÃ, 22H'));
    const feito = await s.aprovar('nasce-1');
    expect(feito).toMatchObject({ aprovacao: { estado: 'aprovado' }, producao: { nova: true } });
    expect(feito.aviso).toBeUndefined();
    // a fila: a cópia do aprovado, que a arte revisa ("herdada": a Produção já existe)
    const naFila = (await s.fila()).find((x) => x.escritoDe === 'nasce-1');
    expect(naFila).toMatchObject({ id: feito.fila, trello: { estado: 'herdado' } });
    const claquete = naFila!.meta.claquete;
    expect(claquete).toMatch(/BRASA NA PANELA/);
    // o escrito ficou enviado, com a claquete
    expect(await s.ler(s.marina, 'nasce-1')).toMatchObject({ escrito: 'enviado', meta: { claquete } });
    // a Entrada da praça do roteiro, sem card
    const naEntrada = (await s.entrada()).find((c) => c.id === feito.producao.id);
    expect(naEntrada).toMatchObject({ claquete, etapa: 'entrada', bloco: 'RJ' });
    const [p] = s.producoesDoBanco();
    expect(p).toMatchObject({ id: feito.producao.id, card_id: null, roteiro_id: feito.fila, etapa: 'entrada' });
    expect(JSON.parse(p.artes)).toEqual(['OITO CHURRASQUEIROS', 'AMANHÃ, 22H']);
    // a linha do tempo: entrou na Entrada e quem aprovou
    const a = await s.aberta(feito.producao.id);
    expect(a.eventos.map((e: { tipo: string; campo?: string }) => `${e.tipo}${e.campo ? `:${e.campo}` : ''}`)).toEqual(expect.arrayContaining(['criada', 'aprovacao:aprovou']));
    // o "para escalar" da Pauta, sem dia
    expect(await s.paraEscalar()).toContain(`RIO ${claquete}`);
  });

  it('a revisão da arte na fila leva as artes mudadas à Produção que já existe, sem o Trello', async () => {
    const copia = (await s.fila()).find((x) => x.escritoDe === 'nasce-1')!;
    const r = await s.ler(s.chefe, copia.id);
    const doc = JSON.parse(JSON.stringify(r.doc).replace('AMANHÃ, 22H', 'AMANHÃ, 23H'));
    expect((await s.chefe(`/api/roteiros/${copia.id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, doc }, nArtes: 2 }) })).status).toBe(200);
    const enviou = await s.chefe(`/api/roteiros/${copia.id}/trello`, { method: 'POST', body: '{}' });
    expect(enviou.status).toBe(200);
    expect(await enviou.json()).toMatchObject({ estado: 'enviado' });
    const [p] = s.producoesDoBanco();
    expect((await s.aberta(p.id)).producao.artes).toEqual(['OITO CHURRASQUEIROS', 'AMANHÃ, 23H']);
    expect(s.producoesDoBanco()).toHaveLength(1);
  });

  it('o texto mudado depois de aprovado volta para aprovação; a reaprovação troca a cópia pela versão nova, sem outra Produção', async () => {
    const antes = (await s.fila()).find((x) => x.escritoDe === 'nasce-1')!;
    const [p] = s.producoesDoBanco();
    await s.escrever('nasce-1', docCom('OITO CHURRASQUEIROS', 'AMANHÃ, 22H', 'SÓ NA TV'));
    expect((await (await s.marina('/api/roteiros-escritos/nasce-1/aprovacao')).json()).aprovacao).toMatchObject({ estado: 'em-aprovacao', mudou: true });
    // o card continua onde está, e a linha do tempo conta
    expect((await s.entrada()).some((c) => c.id === p.id)).toBe(true);
    expect((await s.aberta(p.id)).eventos.some((e: { tipo: string; campo?: string }) => e.tipo === 'aprovacao' && e.campo === 'mudou')).toBe(true);
    // fechado de novo até aprovar
    const r = await s.ler(s.marina, 'nasce-1');
    expect((await s.marina('/api/roteiros-escritos/nasce-1/enviar', { method: 'POST', body: JSON.stringify({ roteiro: { meta: r.meta, doc: r.doc }, liberada: false }) })).status).toBe(409);

    // #433: a reaprovação pergunta "já foi liberada para exibição?": sem a resposta, não aprova
    const semResposta = await s.agir(s.chefe, 'nasce-1', 'aprovar');
    expect(semResposta.status).toBe(400);
    expect((await semResposta.json()).erro).toMatch(/liberada para exibição/);
    expect((await (await s.marina('/api/roteiros-escritos/nasce-1/aprovacao')).json()).aprovacao.estado).toBe('em-aprovacao');
    // não foi liberada: é a V2
    const feito = await (await s.agir(s.chefe, 'nasce-1', 'aprovar', { liberada: false })).json();
    expect(feito).toMatchObject({ aprovacao: { estado: 'aprovado' }, producao: { id: p.id, nova: false } });
    const copias = (await s.fila()).filter((x) => x.escritoDe === 'nasce-1');
    expect(copias.map((x) => x.id)).toEqual([feito.fila]);
    expect(feito.fila).not.toBe(antes.id);
    expect(copias[0]).toMatchObject({ trello: { estado: 'herdado' }, meta: { claquete: antes.meta.claquete } });
    expect(await s.ler(s.chefe, feito.fila)).toMatchObject({ meta: { versao: 2 } });
    // a mesma Produção, agora com a cópia nova; o texto novo só chega ao card quando a revisão envia
    expect(s.producoesDoBanco()).toEqual([expect.objectContaining({ id: p.id, roteiro_id: feito.fila })]);
    expect((await s.aberta(p.id)).eventos.some((e: { tipo: string; campo?: string; depois?: string }) => e.tipo === 'aprovacao' && e.campo === 'reaprovou' && e.depois === 'V2')).toBe(true);
    // #572: a versão nova que ficou com o card, de onde sai o aviso da V2 aprovada ao designer
    expect((await s.aberta(p.id)).eventos.some((e: { tipo: string; campo?: string; depois?: string }) => e.tipo === 'versao-do-roteiro' && e.campo === 'nova' && e.depois === 'V2')).toBe(true);
    expect((await s.chefe(`/api/roteiros/${feito.fila}/trello`, { method: 'POST', body: '{}' })).status).toBe(200);
    expect((await s.aberta(p.id)).producao.artes).toContain('SÓ NA TV');
  });

  it('#433: a reaprovação do que já foi liberado para exibição é a letra B, na mesma Produção', async () => {
    const [p] = s.producoesDoBanco();
    await s.escrever('nasce-1', docCom('OITO CHURRASQUEIROS', 'AMANHÃ, 22H', 'SÓ NA TV', 'A GRANDE FINAL'));
    const feito = await (await s.agir(s.chefe, 'nasce-1', 'aprovar', { liberada: true })).json();
    expect(feito).toMatchObject({ aprovacao: { estado: 'aprovado' }, producao: { id: p.id, nova: false } });
    const naFila = await s.ler(s.chefe, feito.fila);
    expect(naFila.meta).toMatchObject({ letra: 'B' });
    expect(naFila.meta.versao ?? 1).toBe(1);
    expect(await s.ler(s.marina, 'nasce-1')).toMatchObject({ escrito: 'enviado', meta: { letra: 'B' } });
    // nenhuma outra Produção, e a linha do tempo conta a letra
    expect(s.producoesDoBanco()).toEqual([expect.objectContaining({ id: p.id, roteiro_id: feito.fila })]);
    expect((await s.aberta(p.id)).eventos.some((e: { tipo: string; campo?: string; depois?: string }) => e.tipo === 'aprovacao' && e.campo === 'reaprovou' && e.depois === 'B')).toBe(true);
  });

  it('#433: o aprovador troca a praça antes de aprovar, e a Produção nasce na Entrada dela', async () => {
    await s.escrever('nasce-sp', docCom('A FESTA DA VILA'), `Festa da Vila ${diaMes(daqui(5))}`, { praca: 'RJ' });
    const feito = await s.aprovar('nasce-sp', { conferida: { praca: 'SP' } });
    expect(feito).toMatchObject({ producao: { nova: true } });
    expect(s.producoesDoBanco().find((p) => p.id === feito.producao.id)).toMatchObject({ praca: 'SP' });
    expect((await s.entrada()).find((c) => c.id === feito.producao.id)).toMatchObject({ bloco: 'SP' });
    // a praça fica no roteiro: no escrito e na cópia da fila
    expect((await s.ler(s.marina, 'nasce-sp')).meta.praca).toBe('SP');
    expect((await s.ler(s.chefe, feito.fila)).meta.praca).toBe('SP');
    // a praça que não existe não vale: fica a do roteiro
    await s.escrever('nasce-xx', docCom('A FESTA DA SERRA'), `Festa da Serra ${diaMes(daqui(5))}`, { praca: 'RJ' });
    const outra = await s.aprovar('nasce-xx', { conferida: { praca: 'XX' } });
    expect(s.producoesDoBanco().find((p) => p.id === outra.producao.id)).toMatchObject({ praca: 'RJ' });
    // na reaprovação, a praça já não muda: a Produção fica onde nasceu
    await s.escrever('nasce-sp', docCom('A FESTA DA VILA', 'SÁBADO'), `Festa da Vila ${diaMes(daqui(5))}`, {});
    const de_novo = await (await s.agir(s.chefe, 'nasce-sp', 'aprovar', { liberada: false, conferida: { praca: 'RJ' } })).json();
    expect(de_novo).toMatchObject({ producao: { id: feito.producao.id, nova: false } });
    expect(s.producoesDoBanco().find((p) => p.id === feito.producao.id)).toMatchObject({ praca: 'SP' });
    expect((await s.ler(s.chefe, de_novo.fila)).meta.praca).toBe('SP');
  });

  it('#433: o título do roteiro vira a claquete sem repetir a data, e nenhum card nasce "SEM CLAQUETE"', async () => {
    const dia = diaMes(daqui(6));
    await s.escrever('nasce-data', docCom('A TARDE É NOSSA'), `Show da Tarde ${dia}`, { praca: 'RJ' });
    const feito = await s.aprovar('nasce-data');
    expect(s.producoesDoBanco().find((p) => p.id === feito.producao.id)).toMatchObject({ claquete: `SHOW DA TARDE ${dia}` });
    expect(s.producoesDoBanco().some((p) => p.claquete === CLAQUETE_SEM_NADA)).toBe(false);
  });

  it('#584: sem o Trello, o Enviar da revisão do roteiro de fora cria a Produção na Entrada, com o texto e as artes', async () => {
    const id = 'de-fora-1';
    // o roteiro de fora traz as artes marcadas no texto (a revisão marca)
    const deFora: NoJSON = { type: 'doc', content: [par([txt('NESTE SÁBADO, '), arte('A FESTA', 'a1'), txt(' E '), arte('NA VILA', 'a2'), txt('.')])] };
    const antes = s.producoesDoBanco().length;
    const agora = new Date().toISOString();
    const roteiro = { id, meta: { claquete: 'SHOW DA VILA 5/12', titulo: 'Show da Vila', status: 'revisao', praca: 'RJ', programa: 'Show da Vila', dataExibicao: daqui(5) }, doc: deFora, revisao: 1, criadoEm: agora, atualizadoEm: agora };
    expect((await s.chefe(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro, nArtes: 2 }) })).status).toBe(200);
    // o roteiro de fora não passa pela aprovação
    expect((await s.agir(s.chefe, id, 'mandar')).status).toBe(409);
    const enviou = await s.chefe(`/api/roteiros/${id}/trello`, { method: 'POST', body: '{}' });
    expect(enviou.status).toBe(200);
    // sem card e sem aviso de falta de conector
    const volta = await enviou.json();
    expect(volta).toEqual({ estado: 'enviado', avisos: [], nasceu: true });
    expect(s.producoesDoBanco()).toHaveLength(antes + 1);
    const p = s.producoesDoBanco().find((x) => x.roteiro_id === id)!;
    expect(p).toMatchObject({ claquete: 'SHOW DA VILA 5/12', card_id: null, etapa: 'entrada', praca: 'RJ' });
    expect(JSON.parse(p.artes)).toEqual(['A FESTA', 'NA VILA']);
    expect((await s.entrada()).find((c) => c.id === p.id)).toMatchObject({ claquete: 'SHOW DA VILA 5/12', etapa: 'entrada', bloco: 'RJ' });
    // o card aberto lê o texto do roteiro de fora; a linha do tempo diz que entrou, sem uma aprovação que não houve
    const a = await s.aberta(p.id);
    expect(a.producao.artes).toEqual(['A FESTA', 'NA VILA']);
    expect(a.ler).toEqual({ roteiro: id });
    expect(a.roteiro).toMatchObject({ artesNoTexto: 2 });
    expect(JSON.stringify((await s.ler(s.chefe, a.ler.roteiro)).doc)).toContain('NESTE SÁBADO');
    const eventos = a.eventos.map((e: { tipo: string; campo?: string }) => `${e.tipo}${e.campo ? `:${e.campo}` : ''}`);
    expect(eventos).toContain('criada');
    expect(eventos).not.toContain('aprovacao:aprovou');
    // a fila sabe que já foi (o botão vira o Próximo)
    expect((await s.fila()).find((x) => x.id === id)).toMatchObject({ trello: { estado: 'enviado' } });
  });

  it('#584: o Enviar de novo do roteiro de fora sem o Trello leva as artes à mesma Produção, sem outra', async () => {
    const id = 'de-fora-1';
    const r = await s.ler(s.chefe, id);
    const doc = JSON.parse(JSON.stringify(r.doc).replace('NA VILA', 'NA PRAÇA'));
    expect((await s.chefe(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, doc }, nArtes: 2 }) })).status).toBe(200);
    const antes = s.producoesDoBanco().length;
    // sem o deNovo, o que já foi não vai duas vezes
    expect((await s.chefe(`/api/roteiros/${id}/trello`, { method: 'POST', body: '{}' })).status).toBe(409);
    const enviou = await s.chefe(`/api/roteiros/${id}/trello`, { method: 'POST', body: JSON.stringify({ deNovo: true }) });
    expect(enviou.status).toBe(200);
    expect(s.producoesDoBanco()).toHaveLength(antes);
    const p = s.producoesDoBanco().find((x) => x.roteiro_id === id)!;
    expect((await s.aberta(p.id)).producao.artes).toEqual(['A FESTA', 'NA PRAÇA']);
  });
});

describe('a Produção nasce na aprovação, com o Trello (o falso) (#426)', () => {
  let s: Awaited<ReturnType<typeof subir>>;
  const recebidos: { meta: { claquete: string; praca?: string }; artes: { texto: string }[]; roteiro: string }[] = [];
  let recusar = false;
  /** #433: as claquetes que o Trello falso diz que já entraram hoje por outro caminho (a resposta "duplicado"). */
  const jaEntraram = new Set<string>();
  const trello = {
    ligado: true,
    config: { chave: 'chave-falsa', token: 'token-falso', listas: {}, pracas: [] },
    parar: async () => {},
    enviar: async (r: (typeof recebidos)[number]) => {
      recebidos.push(r);
      if (recusar) throw new Error('o Trello recusou (503)');
      // como o Trello de verdade (servidor/trello.mjs): o duplicado não cria card nem devolve um
      if (jaEntraram.has(r.meta.claquete)) return { duplicado: true, avisos: [] };
      const n = recebidos.length;
      return { card: { id: `cardFalso0${n}`, url: `https://trello.com/c/FALSO0${n}`, nome: r.meta.claquete, lista: 'listaEntradaRJ' }, praca: 'RJ', avisos: [], artes: r.artes.map((a) => a.texto) };
    },
  };
  beforeAll(async () => {
    s = await subir({ trello, env: { TRELLO_QUADRO: 'quadroFalso', TRELLO_LISTA_RJ: 'listaEntradaRJ', TRELLO_AVISO: '0' } });
  });
  afterAll(() => s.parar());

  it('o card nasce na lista de entrada da praça, e a Produção fica ligada a ele e ao roteiro', async () => {
    await s.escrever('trello-1', docCom('OITO CHURRASQUEIROS', 'AMANHÃ, 22H'));
    const feito = await s.aprovar('trello-1');
    expect(feito).toMatchObject({ producao: { nova: true } });
    expect(feito.aviso).toBeUndefined();
    expect(recebidos).toHaveLength(1);
    expect(recebidos[0]).toMatchObject({ meta: { praca: 'RJ' }, roteiro: feito.fila });
    expect(recebidos[0].artes.map((a) => a.texto)).toEqual(['OITO CHURRASQUEIROS', 'AMANHÃ, 22H']);
    // a ligação guardada: o envio da cópia com o card, "herdado" (a revisão leva as artes ao card que já existe)
    expect((await s.fila()).find((x) => x.id === feito.fila)).toMatchObject({ trello: { estado: 'herdado', url: 'https://trello.com/c/FALSO01' } });
    const ps = s.producoesDoBanco();
    expect(ps).toEqual([expect.objectContaining({ id: feito.producao.id, card_id: 'cardFalso01', roteiro_id: feito.fila, etapa: 'entrada' })]);
    expect((await s.entrada()).find((c) => c.id === feito.producao.id)).toMatchObject({ bloco: 'RJ' });
    expect(await s.paraEscalar()).toContain(`RIO ${ps[0].claquete}`);
  });

  it('a reaprovação não cria outro card nem outra Produção', async () => {
    await s.escrever('trello-1', docCom('OITO CHURRASQUEIROS', 'AMANHÃ, 22H', 'SÓ NA TV'));
    const feito = await (await s.agir(s.chefe, 'trello-1', 'aprovar', { liberada: false })).json();
    expect(feito).toMatchObject({ aprovacao: { estado: 'aprovado' }, producao: { nova: false } });
    expect(recebidos).toHaveLength(1);
    expect(s.producoesDoBanco()).toEqual([expect.objectContaining({ card_id: 'cardFalso01', roteiro_id: feito.fila })]);
    expect((await s.fila()).find((x) => x.id === feito.fila)).toMatchObject({ trello: { estado: 'herdado', url: 'https://trello.com/c/FALSO01' } });
  });

  it('o Trello que recusa não impede: a Produção nasce só no PROMeiro, com o aviso', async () => {
    recusar = true;
    await s.escrever('trello-2', docCom('A FESTA DA VILA'), `Festa da Vila ${diaMes(daqui(4))}`);
    const feito = await s.aprovar('trello-2');
    recusar = false;
    expect(feito.aviso).toMatch(/só no PROMeiro/);
    expect(s.producoesDoBanco().find((p) => p.id === feito.producao.id)).toMatchObject({ card_id: null, roteiro_id: feito.fila });
    expect((await s.fila()).find((x) => x.id === feito.fila)).toMatchObject({ trello: { estado: 'herdado' } });
  });

  it('#433: o Trello responde "duplicado": a Produção se liga ao card que já existe, sem duplicar', async () => {
    // a claquete já entrou hoje por outro caminho (o upload antigo): a Produção do card existe, sem roteiro
    const dia = diaMes(daqui(4));
    const claquete = `SHOW DA VILA ${dia}`;
    const agora = new Date().toISOString();
    s.db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, entrada_em, card_id, criada_em, atualizada_em) VALUES ('prod-antiga', ?, 'RJ', 'entrada', ?, 'cardAntigo01', ?, ?)").run(claquete, agora, agora, agora);
    jaEntraram.add(claquete);
    const antes = s.producoesDoBanco().length;
    const pedidos = recebidos.length;
    await s.escrever('trello-dup', docCom('A FESTA', 'NA VILA'), `Show da Vila ${dia}`, { praca: 'RJ' });
    const feito = await s.aprovar('trello-dup');
    expect(recebidos).toHaveLength(pedidos + 1);
    // ligou à que já existia: nenhuma Produção nova, nenhum aviso de "sem card"
    expect(feito).toMatchObject({ aprovacao: { estado: 'aprovado' }, producao: { id: 'prod-antiga', nova: false, ligada: true } });
    expect(feito.aviso).toBeUndefined();
    expect(s.producoesDoBanco()).toHaveLength(antes);
    expect(s.producoesDoBanco().find((p) => p.id === 'prod-antiga')).toMatchObject({ card_id: 'cardAntigo01', roteiro_id: feito.fila });
    // a cópia da fila fica com o card ("herdada": a revisão leva as artes ao card que já existe)
    expect((await s.fila()).find((x) => x.id === feito.fila)).toMatchObject({ trello: { estado: 'herdado', url: 'https://trello.com/c/cardAntigo01' } });
    expect((await s.aberta('prod-antiga')).eventos.some((e: { tipo: string; campo?: string }) => e.tipo === 'aprovacao' && e.campo === 'aprovou')).toBe(true);
  });

  it('#433: o "duplicado" de uma Produção que já tem roteiro não toma o roteiro dela; o aprovado fica com o card', async () => {
    const dia = diaMes(daqui(4));
    const claquete = `FEIRA DA VILA ${dia}`;
    const agora = new Date().toISOString();
    // o roteiro de fora já na fila, com a Produção dele
    const roteiro = { id: 'de-fora-dup', meta: { claquete, titulo: 'Feira da Vila', status: 'revisao' }, doc: docCom('A FEIRA'), revisao: 1, criadoEm: agora, atualizadoEm: agora };
    expect((await s.chefe('/api/roteiros/de-fora-dup', { method: 'PUT', body: JSON.stringify({ roteiro, nArtes: 1 }) })).status).toBe(200);
    s.db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, entrada_em, card_id, roteiro_id, criada_em, atualizada_em) VALUES ('prod-com-roteiro', ?, 'RJ', 'entrada', ?, 'cardAntigo02', 'de-fora-dup', ?, ?)").run(claquete, agora, agora, agora);
    jaEntraram.add(claquete);
    const antes = s.producoesDoBanco().length;
    await s.escrever('trello-dup-2', docCom('A FEIRA', 'NA VILA'), `Feira da Vila ${dia}`, { praca: 'RJ' });
    const feito = await s.aprovar('trello-dup-2');
    expect(feito).toMatchObject({ producao: { id: 'prod-com-roteiro', nova: false, ligada: true } });
    expect(s.producoesDoBanco()).toHaveLength(antes);
    expect(s.producoesDoBanco().find((p) => p.id === 'prod-com-roteiro')).toMatchObject({ card_id: 'cardAntigo02', roteiro_id: 'de-fora-dup' });
    expect((await s.fila()).find((x) => x.id === feito.fila)).toMatchObject({ trello: { estado: 'herdado', url: 'https://trello.com/c/cardAntigo02' } });
  });

  it('#584: com o Trello, o Enviar da revisão do roteiro de fora continua criando o card lá e guardando a referência', async () => {
    const id = 'de-fora-trello';
    const agora = new Date().toISOString();
    const claquete = `RODA DA VILA ${diaMes(daqui(6))}`;
    const roteiro = { id, meta: { claquete, titulo: 'Roda da Vila', status: 'revisao', praca: 'RJ' }, doc: docCom('A RODA'), revisao: 1, criadoEm: agora, atualizadoEm: agora };
    expect((await s.chefe(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro, nArtes: 1 }) })).status).toBe(200);
    const enviados = recebidos.length;
    const enviou = await s.chefe(`/api/roteiros/${id}/trello`, { method: 'POST', body: JSON.stringify({ artes: [{ texto: 'A RODA', tipo: '' }], texto: 'A RODA' }) });
    expect(enviou.status).toBe(200);
    const volta = await enviou.json();
    expect(recebidos).toHaveLength(enviados + 1);
    expect(recebidos.at(-1)).toMatchObject({ roteiro: id, meta: { claquete } });
    expect(volta).toMatchObject({ estado: 'enviado', url: `https://trello.com/c/FALSO0${enviados + 1}` });
    expect((await s.fila()).find((x) => x.id === id)).toMatchObject({ trello: { estado: 'enviado', url: volta.url } });
    expect(s.producoesDoBanco().find((p) => p.roteiro_id === id)).toMatchObject({ card_id: `cardFalso0${enviados + 1}` });
  });

  it('#433: o "duplicado" sem a Produção do card no PROMeiro: nasce só no PROMeiro, com o aviso', async () => {
    const dia = diaMes(daqui(4));
    jaEntraram.add(`BAILE DA VILA ${dia}`);
    await s.escrever('trello-dup-3', docCom('O BAILE'), `Baile da Vila ${dia}`, { praca: 'RJ' });
    const feito = await s.aprovar('trello-dup-3');
    expect(feito).toMatchObject({ producao: { nova: true } });
    expect(feito.aviso).toMatch(/só no PROMeiro/);
    expect(s.producoesDoBanco().find((p) => p.id === feito.producao.id)).toMatchObject({ card_id: null, roteiro_id: feito.fila });
  });
});

describe('#571: a Fila e o card que já existe', () => {
  let s: Awaited<ReturnType<typeof subir>>;
  beforeAll(async () => {
    s = await subir();
  });
  afterAll(() => s.parar());

  type NaFila = { id: string; escritoDe?: string; etapaDaProducao?: string };
  type NaEntrada = Card & { faltaRevisar?: string };
  const daFila = async (escrito: string) => ((await s.fila()) as NaFila[]).find((x) => x.escritoDe === escrito)!;
  const cardDa = async (producao: string) => ((await (await s.chefe('/api/producoes/por-praca')).json()).blocos as Bloco[]).flatMap((b) => Object.values(b.colunas).flat() as NaEntrada[]).find((c) => c.id === producao);

  it('a cópia que herdou a Produção leva a etapa dela (na Entrada, em produção e entregue), e o card leva o "falta revisar"', async () => {
    await s.escrever('falta-1', docCom('OITO CHURRASQUEIROS'));
    const feito = await s.aprovar('falta-1');
    const etapa = (e: string) => s.db.prepare('UPDATE producoes SET etapa = ?, entrega_em = ? WHERE id = ?').run(e, e === 'entregue' ? new Date().toISOString() : null, feito.producao.id);
    expect(await daFila('falta-1')).toMatchObject({ id: feito.fila, etapaDaProducao: 'entrada' });
    expect(await cardDa(feito.producao.id)).toMatchObject({ etapa: 'entrada', faltaRevisar: feito.fila });
    etapa('produzindo');
    expect(await daFila('falta-1')).toMatchObject({ etapaDaProducao: 'produzindo' });
    expect(await cardDa(feito.producao.id)).toMatchObject({ etapa: 'produzindo', faltaRevisar: feito.fila });
    etapa('entregue');
    expect(await daFila('falta-1')).toMatchObject({ etapaDaProducao: 'entregue' });
    expect(await cardDa(feito.producao.id)).toMatchObject({ etapa: 'entregue', faltaRevisar: feito.fila });
  });

  it('a revisão que envia tira o "falta revisar" do card e a etapa da cópia', async () => {
    const copia = await daFila('falta-1');
    const [p] = s.producoesDoBanco();
    expect((await s.chefe(`/api/roteiros/${copia.id}/trello`, { method: 'POST', body: '{}' })).status).toBe(200);
    expect((await daFila('falta-1')).etapaDaProducao).toBeUndefined();
    expect((await cardDa(p.id))?.faltaRevisar).toBeUndefined();
  });
});
