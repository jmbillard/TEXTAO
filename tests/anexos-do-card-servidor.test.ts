// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
import { darPapel } from './fixtures/papeis';
import { LIMITE_DO_ANEXO } from '../src/modelo/anexosDoCard';

/* Os anexos do card aberto (#235), pela API, com o Trello e o Teable de mentira: o PROMeiro guarda o arquivo (no
   banco, que entra no backup) e o card do Trello recebe a cópia nos anexos dele; o Trello que falha deixa o anexo só no
   PROMeiro, com o motivo e o "tentar de novo". Tirar tira também o espelho, e o desfazer devolve os dois. O servidor
   confere a permissão (quem mexe na Produção, na praça), o tamanho e os tipos. */

const DIA = 86_400_000;
const ha = (n: number) => new Date(Date.now() - n * DIA).toISOString();
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', atracoes: 'atracoes_pg' };
const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_QUADRO: 'quadroFalso' };

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const PDF = Buffer.from('%PDF-1.7\n1 0 obj << >> endobj\n%%EOF\n');

type Pedido = { metodo: string; caminho: string; arquivo?: string };
function trelloFalso() {
  const pedidos: Pedido[] = [];
  let n = 0;
  const estado = { recusar: null as null | ((p: Pedido) => boolean) };
  const buscar = async (endereco: string, init: RequestInit = {}) => {
    const url = new URL(endereco);
    const form = init.body instanceof FormData ? init.body : null;
    const p: Pedido = { metodo: init.method ?? 'GET', caminho: url.pathname.replace(/^\/1/, ''), ...(form ? { arquivo: String(form.get('name')) } : {}) };
    pedidos.push(p);
    if (estado.recusar?.(p)) return new Response('recusado de mentira', { status: 400 });
    if (p.metodo === 'GET' && /\/checklists$/.test(p.caminho)) return Response.json([]);
    if (p.metodo === 'GET' && /^\/boards\//.test(p.caminho)) return Response.json([]);
    if (p.metodo === 'POST' && /\/attachments$/.test(p.caminho)) return Response.json({ id: `anexoTrello${++n}` });
    return Response.json({});
  };
  return { pedidos, estado, buscar };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Anexo = { id: string; nome: string; mime: string; quem: string; caminho: string; tamanho: number; noTrello?: boolean; trelloFalhou?: string };
type Evento = { tipo: string; antes: string | null; depois: string | null; origem?: string };
type Aberta = { anexos: Anexo[]; eventos: Evento[] };

async function preparado() {
  const t = trelloFalso();
  const db = abrirBanco(':memory:');
  const teable = teableFalso(NOMES, {
    registros: {
      ARTE_producao: [registro('recCa1', { card_ID: card(31), claquete: 'Novela Sinfonia 20/12 SP', status: '["PRODUZINDO"]', designers: '["Ana Souza"]', artes: 'HOJE', data_entrada: ha(2), __last_modified_time: ha(2) })],
      exibicoes: [],
      designers: [registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana@empresa.com', designer_ID: 'membroAna', status: 'ativo' })],
      atracoes: [],
    },
  });
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, cadastros: (env: Record<string, string>) => criarCadastros(env, { buscar: teable }), trello: (env: unknown, deps: Record<string, unknown>) => criarTrello(env, { ...deps, buscar: t.buscar }) });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  await app.tabelasProntas;
  await app.releituraPronta;
  await app.pessoasProntas;
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const ana = como('ana@empresa.com');
  const cards = ((await (await ana('/api/producoes/por-praca')).json()) as { blocos: { colunas: Record<string, { id: string }[]> }[] }).blocos.flatMap((b) => Object.values(b.colunas).flat());
  const novela = cards[0].id;
  const anexar = (nome: string, dados: Buffer, quem = ana, producao = novela) =>
    quem(`/api/producoes/anexo?producao=${encodeURIComponent(producao)}`, { method: 'POST', body: new Uint8Array(dados), headers: { 'content-type': 'application/octet-stream', 'x-arquivo': encodeURIComponent(nome) } });
  const acao = (o: 'tirar' | 'voltar' | 'trello', anexo: string, quem = ana) => quem(`/api/producoes/anexo/${o}`, { method: 'POST', body: JSON.stringify({ producao: novela, anexo }) });
  const aberta = async () => (await (await ana(`/api/producoes/aberta?producao=${novela}`)).json()) as Aberta;
  const escritas = () => t.pedidos.filter((p) => p.metodo !== 'GET');
  return { db, ana, como, novela, anexar, acao, aberta, trello: t, escritas, base };
}

describe('os anexos do card aberto (#235)', () => {
  it('colar a imagem: o PROMeiro guarda, serve pelo endereço fixo e espelha nos anexos do card no Trello; a linha do tempo registra', async () => {
    const { anexar, aberta, escritas, ana } = await preparado();
    const r = await anexar('colada-29-11-14h05.png', PNG);
    expect(r.status).toBe(200);
    const corpo = (await r.json()) as { anexo: Anexo; aberta: Aberta; aviso?: string };
    expect(corpo.aviso).toBeUndefined();
    expect(corpo.anexo).toMatchObject({ nome: 'colada-29-11-14h05.png', mime: 'image/png', quem: 'Ana Souza', tamanho: PNG.length, noTrello: true });
    expect(escritas()).toEqual([{ metodo: 'POST', caminho: `/cards/${card(31)}/attachments`, arquivo: 'colada-29-11-14h05.png' }]);
    const a = await aberta();
    expect(a.anexos.map((x) => x.nome)).toEqual(['colada-29-11-14h05.png']);
    expect(a.eventos.filter((e) => e.origem === 'PROMeiro').map((e) => [e.tipo, e.depois])).toContainEqual(['anexo-incluido', 'colada-29-11-14h05.png']);
    // o arquivo, pelo endereço fixo (com login): a imagem abre no navegador, sem adivinhar o tipo
    const f = await ana(corpo.anexo.caminho);
    expect(f.status).toBe(200);
    expect(f.headers.get('content-type')).toBe('image/png');
    expect(f.headers.get('x-content-type-options')).toBe('nosniff');
    expect(f.headers.get('content-disposition')).toMatch(/^inline;/);
    expect(Buffer.from(await f.arrayBuffer())).toEqual(PNG);
  });

  it('o documento é baixado (não abre no navegador); o tipo servido vem da extensão, não do que o navegador mandou', async () => {
    const { anexar, ana } = await preparado();
    const corpo = (await (await anexar('texto.docx', Buffer.from('PK\u0003\u0004 docx de mentira'))).json()) as { anexo: Anexo };
    expect(corpo.anexo.mime).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    const f = await ana(corpo.anexo.caminho);
    expect(f.headers.get('content-disposition')).toMatch(/^attachment;/);
  });

  it('o Trello que falha: o anexo fica no PROMeiro com o motivo, e o "tentar de novo" espelha depois', async () => {
    const { anexar, acao, aberta, trello } = await preparado();
    trello.estado.recusar = (p) => p.metodo === 'POST' && /\/attachments$/.test(p.caminho);
    const r = await anexar('regulamento.pdf', PDF);
    expect(r.status).toBe(200);
    const corpo = (await r.json()) as { anexo: Anexo; aviso?: string };
    expect(corpo.anexo.noTrello).toBeUndefined();
    expect(corpo.anexo.trelloFalhou).toMatch(/Trello respondeu 400/);
    expect(corpo.aviso).toMatch(/só no PROMeiro/);
    expect((await aberta()).anexos[0].trelloFalhou).toMatch(/Trello respondeu 400/);
    // ainda falhando: continua só no PROMeiro
    expect(((await (await acao('trello', corpo.anexo.id)).json()) as { aviso?: string }).aviso).toMatch(/só no PROMeiro/);
    trello.estado.recusar = null;
    const de_novo = await acao('trello', corpo.anexo.id);
    expect(de_novo.status).toBe(200);
    const a = (await aberta()).anexos[0];
    expect(a.noTrello).toBe(true);
    expect(a.trelloFalhou).toBeUndefined();
  });

  it('tirar tira também o anexo espelhado; o desfazer devolve os dois; a linha do tempo registra', async () => {
    const { anexar, acao, aberta, escritas, ana } = await preparado();
    const { anexo } = (await (await anexar('regulamento.pdf', PDF)).json()) as { anexo: Anexo };
    expect((await acao('tirar', anexo.id)).status).toBe(200);
    expect(escritas().at(-1)).toEqual({ metodo: 'DELETE', caminho: `/cards/${card(31)}/attachments/anexoTrello1` });
    expect((await aberta()).anexos).toEqual([]);
    // o tirado não abre mais
    expect((await ana(anexo.caminho)).status).toBe(404);
    expect((await acao('voltar', anexo.id)).status).toBe(200);
    expect(escritas().at(-1)).toEqual({ metodo: 'POST', caminho: `/cards/${card(31)}/attachments`, arquivo: 'regulamento.pdf' });
    const a = await aberta();
    expect(a.anexos.map((x) => [x.nome, x.noTrello])).toEqual([['regulamento.pdf', true]]);
    expect(a.eventos.filter((e) => e.origem === 'PROMeiro').map((e) => e.tipo)).toEqual(expect.arrayContaining(['anexo-incluido', 'anexo-tirado']));
    expect((await ana(anexo.caminho)).status).toBe(200);
  });

  it('o Trello que falha ao tirar: o anexo sai do PROMeiro do mesmo jeito, com o aviso', async () => {
    const { anexar, acao, aberta, trello } = await preparado();
    const { anexo } = (await (await anexar('regulamento.pdf', PDF)).json()) as { anexo: Anexo };
    trello.estado.recusar = (p) => p.metodo === 'DELETE';
    const r = await acao('tirar', anexo.id);
    expect(r.status).toBe(200);
    expect(((await r.json()) as { aviso?: string }).aviso).toMatch(/Trello/);
    expect((await aberta()).anexos).toEqual([]);
  });

  it('o servidor confere a permissão: quem só vê (o editor, o convidado) não anexa nem tira', async () => {
    const { db, anexar, acao, escritas, novela } = await preparado();
    const { anexo } = (await (await anexar('logo.png', PNG)).json()) as { anexo: Anexo };
    // #395: o designer do card anexa mesmo sem a permissão: aqui, a Ana não é do card
    db.prepare("UPDATE producoes SET designers = '[]' WHERE id = ?").run(novela);
    const antes = escritas().length;
    for (const papel of ['editor', 'convidado']) {
      darPapel(db, 'ana@empresa.com', papel);
      expect((await anexar('outro.png', PNG)).status, papel).toBe(403);
      expect((await acao('tirar', anexo.id)).status, papel).toBe(403);
    }
    expect(escritas().length).toBe(antes);
  });

  it('o servidor confere os limites e os tipos, com a mensagem clara; nada vai ao Trello', async () => {
    const { anexar, aberta, escritas } = await preparado();
    const recusa = async (r: Response) => ({ status: r.status, erro: ((await r.json()) as { erro: string }).erro });
    expect(await recusa(await anexar('video.mp4', Buffer.from('nada')))).toEqual({ status: 400, erro: expect.stringMatching(/video\.mp4 não é um tipo aceito/) });
    expect(await recusa(await anexar('logo.svg', Buffer.from('<svg/>')))).toEqual({ status: 400, erro: expect.stringMatching(/não é um tipo aceito/) });
    expect(await recusa(await anexar('falsa.png', PDF))).toEqual({ status: 400, erro: expect.stringMatching(/não parece uma imagem/) });
    expect(await recusa(await anexar('vazia.png', Buffer.alloc(0)))).toEqual({ status: 400, erro: expect.stringMatching(/está vazio/) });
    const grande = await recusa(await anexar('grande.pdf', Buffer.concat([PDF, Buffer.alloc(LIMITE_DO_ANEXO)])));
    expect(grande.status).toBe(413);
    expect(grande.erro).toMatch(/30 MB/);
    expect((await aberta()).anexos).toEqual([]);
    expect(escritas()).toEqual([]);
  });

  it('a Produção que não existe e o anexo de outra Produção são recusados', async () => {
    const { anexar, ana, novela } = await preparado();
    expect((await anexar('logo.png', PNG, ana, 'naoExiste')).status).toBe(404);
    const r = await ana('/api/producoes/anexo/tirar', { method: 'POST', body: JSON.stringify({ producao: novela, anexo: '00000000-0000-0000-0000-000000000000' }) });
    expect(r.status).toBe(404);
  });
});

/* Pôr no card um arquivo da conversa (#530): a cópia vai aos anexos do card, com quem pôs, e segue o espelho no Trello;
   o arquivo continua na conversa. O anexo guarda de que arquivo veio: pôr de novo não duplica, tirar do card e pôr de
   novo devolve o mesmo anexo, e apagar a mensagem não tira o anexo do card. */
describe('pôr no card um arquivo da conversa (#530)', () => {
  type Comentario = { id: string; arquivos: { id: string; nome: string; caminho: string }[] };
  async function comArquivo(nome = 'referencia.png', dados = PNG) {
    const preparo = await preparado();
    const { ana, novela } = preparo;
    const conversa = `/api/producoes/${encodeURIComponent(novela)}/conversa`;
    const subiu = (await (await ana(`${conversa}/arquivo`, { method: 'POST', body: new Uint8Array(dados), headers: { 'content-type': 'application/octet-stream', 'x-arquivo': encodeURIComponent(nome) } })).json()) as { arquivo: { id: string } };
    const { comentario } = (await (await ana(conversa, { method: 'POST', body: JSON.stringify({ texto: 'olha a referência', arquivos: [subiu.arquivo.id] }) })).json()) as { comentario: Comentario };
    const porNoCard = (quem = ana, arquivo = comentario.arquivos[0].id) => quem('/api/producoes/anexo/da-conversa', { method: 'POST', body: JSON.stringify({ producao: novela, arquivo }) });
    const lerAConversa = async () => ((await (await ana(conversa)).json()) as { comentarios: Comentario[] }).comentarios;
    return { ...preparo, conversa, comentario, arquivo: comentario.arquivos[0], porNoCard, lerAConversa };
  }

  it('o arquivo vai aos anexos do card, com quem pôs, e ao Trello; continua na conversa', async () => {
    const { porNoCard, aberta, escritas, arquivo, lerAConversa, ana } = await comArquivo();
    const r = await porNoCard();
    expect(r.status).toBe(200);
    const corpo = (await r.json()) as { anexo: Anexo & { daConversa?: string }; aviso?: string };
    expect(corpo.aviso).toBeUndefined();
    expect(corpo.anexo).toMatchObject({ nome: 'referencia.png', mime: 'image/png', quem: 'Ana Souza', tamanho: PNG.length, noTrello: true, daConversa: arquivo.id });
    expect(corpo.anexo.id).not.toBe(arquivo.id);
    expect(escritas()).toEqual([{ metodo: 'POST', caminho: `/cards/${card(31)}/attachments`, arquivo: 'referencia.png' }]);
    const a = await aberta();
    expect(a.anexos).toMatchObject([{ nome: 'referencia.png', daConversa: arquivo.id }]);
    expect(a.eventos.filter((e) => e.origem === 'PROMeiro').map((e) => [e.tipo, e.depois])).toContainEqual(['anexo-incluido', 'referencia.png']);
    expect(Buffer.from(await (await ana(corpo.anexo.caminho)).arrayBuffer())).toEqual(PNG);
    expect((await lerAConversa())[0].arquivos.map((x) => x.id)).toEqual([arquivo.id]);
  });

  it('pôr de novo não duplica: nem no PROMeiro, nem no Trello', async () => {
    const { porNoCard, aberta, escritas } = await comArquivo();
    const primeiro = ((await (await porNoCard()).json()) as { anexo: Anexo }).anexo;
    const segundo = await porNoCard();
    expect(segundo.status).toBe(200);
    expect(((await segundo.json()) as { anexo: Anexo }).anexo.id).toBe(primeiro.id);
    expect((await aberta()).anexos).toHaveLength(1);
    expect(escritas().filter((p) => /\/attachments$/.test(p.caminho))).toHaveLength(1);
  });

  it('o Trello que falha: o anexo fica só no PROMeiro, com o motivo, e o "tentar de novo" espelha', async () => {
    const { porNoCard, acao, aberta, trello } = await comArquivo('roteiro.pdf', PDF);
    trello.estado.recusar = (p) => p.metodo === 'POST' && /\/attachments$/.test(p.caminho);
    const corpo = (await (await porNoCard()).json()) as { anexo: Anexo; aviso?: string };
    expect(corpo.anexo.trelloFalhou).toMatch(/Trello respondeu 400/);
    expect(corpo.aviso).toMatch(/só no PROMeiro/);
    // pôr de novo com o Trello ainda falhando não duplica nem tenta de novo: o "tentar de novo" é que tenta
    expect(((await (await porNoCard()).json()) as { anexo: Anexo }).anexo.id).toBe(corpo.anexo.id);
    trello.estado.recusar = null;
    expect((await acao('trello', corpo.anexo.id)).status).toBe(200);
    expect((await aberta()).anexos).toMatchObject([{ id: corpo.anexo.id, noTrello: true }]);
  });

  it('apagar a mensagem depois não tira o arquivo do card; o arquivo apagado não vai mais ao card', async () => {
    const { porNoCard, aberta, ana, conversa, comentario } = await comArquivo();
    const { anexo } = (await (await porNoCard()).json()) as { anexo: Anexo };
    expect((await ana(`${conversa}/${comentario.id}/apagar`, { method: 'POST' })).status).toBe(200);
    expect((await ana(comentario.arquivos[0].caminho)).status).toBe(404);
    expect((await aberta()).anexos.map((a) => a.id)).toEqual([anexo.id]);
    const f = await ana(anexo.caminho);
    expect(f.status).toBe(200);
    expect(Buffer.from(await f.arrayBuffer())).toEqual(PNG);
    expect((await porNoCard()).status).toBe(404);
  });

  it('tirar do card e pôr de novo devolve o mesmo anexo (e o espelho), sem duplicar', async () => {
    const { porNoCard, acao, aberta, escritas, arquivo } = await comArquivo();
    const { anexo } = (await (await porNoCard()).json()) as { anexo: Anexo };
    expect((await acao('tirar', anexo.id)).status).toBe(200);
    expect((await aberta()).anexos).toEqual([]);
    const r = await porNoCard();
    expect(r.status).toBe(200);
    expect(((await r.json()) as { anexo: Anexo }).anexo).toMatchObject({ id: anexo.id, noTrello: true });
    expect((await aberta()).anexos).toMatchObject([{ id: anexo.id, daConversa: arquivo.id }]);
    expect(escritas().map((p) => p.metodo)).toEqual(['POST', 'DELETE', 'POST']);
  });

  it('quem não tem a permissão dos anexos do card não põe; o arquivo de outra Produção também não vai', async () => {
    const { db, porNoCard, aberta, escritas, novela, ana } = await comArquivo();
    db.prepare("UPDATE producoes SET designers = '[]' WHERE id = ?").run(novela);
    darPapel(db, 'ana@empresa.com', 'editor');
    expect((await porNoCard()).status).toBe(403);
    darPapel(db, 'ana@empresa.com', 'designer');
    expect((await porNoCard(ana, '00000000-0000-0000-0000-000000000000')).status).toBe(404);
    expect((await aberta()).anexos).toEqual([]);
    expect(escritas()).toEqual([]);
  });
});
