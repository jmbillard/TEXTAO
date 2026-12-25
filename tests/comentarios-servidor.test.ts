// @vitest-environment node
/* Os comentários do Roteiro escrito no PROMeiro (#192), pelo servidor inteiro (criarApp): comentar quem só lê,
   responder, resolver e desfazer, a menção @nome com o aviso (a bolinha) que some ao ver, a âncora refeita por quem
   escreve e o aviso ao vivo pela fila. Com o Teable de mentira dos cadastros; nomes e e-mails inventados. */
import { createServer, type Server } from 'node:http';
import WebSocket from 'ws';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
import { darPapel } from './fixtures/papeis';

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
  tblRed: [
    { id: 'recR1', fields: { redator: 'Marina Teles', email: 'marina.teles@empresa.com' } },
    { id: 'recR2', fields: { redator: 'Júlio Pires', email: 'julio.pires@empresa.com' } },
  ],
  tblEdi: [{ id: 'recE1', fields: { editor: 'Caio Brandão', email: 'caio.brandao@empresa.com' } }],
  tblKeyRed: [],
  tblKeyEdi: [],
};
const buscar = async (url: string) => {
  const [, tabela] = /\/api\/table\/(\w+)\/record/.exec(new URL(url).pathname)!;
  return { ok: true, status: 200, json: async () => ({ records: TABELAS[tabela] }), text: async () => '' };
};

const ANCORA = { trecho: 'UM SÓ TÍTULO', antes: 'OITO CHURRASQUEIROS. ', depois: '.', pos: 21 };
interface Comentario {
  id: string;
  fio: string | null;
  autor: { nome: string; email: string };
  papel: string;
  texto: string;
  ancora: typeof ANCORA | null;
  resolvido: { por: { email: string } } | null;
}

describe('os comentários do Roteiro escrito (#192)', () => {
  let servidor: Server;
  let base = '';
  let db: Parameters<typeof darPapel>[0];
  const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
    fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const marina = como('marina.teles@empresa.com'); // redatora, a autora
  const julio = como('julio.pires@empresa.com'); // outro redator
  const caio = como('caio.brandao@empresa.com'); // editor
  const davi = como('davi.rocha@empresa.com'); // designer, sem cadastro
  const bia = como('bia.coord@empresa.com'); // coordenação
  const chefe = como('chefe@empresa.com');
  type Quem = typeof marina;

  const comecar = (quem: Quem, id: string) => quem('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo: 'Desafio da Brasa' }) });
  const comentar = (quem: Quem, id: string, corpo: Record<string, unknown>) => quem(`/api/roteiros/${id}/comentarios`, { method: 'POST', body: JSON.stringify(corpo) });
  const lerComentarios = async (quem: Quem, id: string) => (await (await quem(`/api/roteiros/${id}/comentarios`)).json()) as { comentarios: Comentario[]; novos: Record<string, string>; pessoas: { nome: string; email: string }[]; escreve: boolean };
  const avisos = async (quem: Quem) => ((await (await quem('/api/avisos')).json()) as { roteiros: Record<string, { n: number; mencao: boolean }> }).roteiros;

  beforeAll(async () => {
    db = abrirBanco(':memory:');
    const app = criarApp({ db, env: {}, cadastros: criarCadastros(ENV, { buscar }) });
    servidor = createServer(app);
    servidor.on('upgrade', app.upgrade);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    expect((await chefe('/api/cadastros/coordenacao', { method: 'POST', body: JSON.stringify({ email: 'bia.coord@empresa.com' }) })).status).toBe(200);
  });
  afterAll(() => servidor.close());

  it('quem só lê comenta o trecho; o balão traz autor, papel e hora; responder e o fio', async () => {
    await comecar(marina, 'coment-fio-1');
    const r = await comentar(davi, 'coment-fio-1', { texto: '  Dá para tirar “Um só título”? ', ancora: ANCORA });
    expect(r.status).toBe(201);
    const { comentario } = (await r.json()) as { comentario: Comentario & { criadoEm: string } };
    expect(comentario).toMatchObject({ fio: null, autor: { email: 'davi.rocha@empresa.com' }, papel: 'arte', texto: 'Dá para tirar “Um só título”?', ancora: ANCORA, resolvido: null });
    expect(Number.isNaN(Date.parse(comentario.criadoEm))).toBe(false);
    // a resposta da autora, no mesmo fio; o papel vem do cadastro
    const resp = (await (await comentar(marina, 'coment-fio-1', { texto: 'Deixo por ora.', fio: comentario.id })).json()) as { comentario: Comentario };
    expect(resp.comentario).toMatchObject({ fio: comentario.id, papel: 'redação', ancora: null });
    expect((await (await comentar(caio, 'coment-fio-1', { texto: 'Pela edição, tudo bem.', fio: comentario.id })).json()).comentario.papel).toBe('edição');
    expect((await (await comentar(bia, 'coment-fio-1', { texto: 'Concordo.', fio: comentario.id })).json()).comentario.papel).toBe('produção');
    const lido = await lerComentarios(julio, 'coment-fio-1');
    expect(lido.comentarios.map((c) => c.texto)).toEqual(['Dá para tirar “Um só título”?', 'Deixo por ora.', 'Pela edição, tudo bem.', 'Concordo.']);
    expect(lido.escreve).toBe(false);
    expect((await lerComentarios(marina, 'coment-fio-1')).escreve).toBe(true);
    // quem o @ acha: os dos cadastros e quem já entrou
    expect(lido.pessoas.map((p) => p.nome)).toEqual(expect.arrayContaining(['Marina Teles', 'Júlio Pires', 'Caio Brandão']));
  });

  it('recusa o comentário vazio, sem trecho, a resposta a quem não existe e a resposta da resposta', async () => {
    await comecar(marina, 'coment-recusa-1');
    expect((await comentar(davi, 'coment-recusa-1', { texto: '   ', ancora: ANCORA })).status).toBe(400);
    expect((await comentar(davi, 'coment-recusa-1', { texto: 'oi', ancora: { trecho: '' } })).status).toBe(400);
    expect((await comentar(davi, 'coment-recusa-1', { texto: 'oi', fio: 'nao-existe-1' })).status).toBe(404);
    const c = (await (await comentar(davi, 'coment-recusa-1', { texto: 'oi', ancora: ANCORA })).json()).comentario as Comentario;
    const r = (await (await comentar(davi, 'coment-recusa-1', { texto: 'resposta', fio: c.id })).json()).comentario as Comentario;
    expect((await comentar(davi, 'coment-recusa-1', { texto: 'da resposta', fio: r.id })).status).toBe(404);
  });

  it('o comentário preso num ponto da folha (o pino, sem trecho): guardado e lido com o lugar; o pino torto, recusado', async () => {
    await comecar(marina, 'coment-pino-1');
    const pino = { imagem: 0, fx: 0.62, fy: 0.42 };
    const r = await comentar(davi, 'coment-pino-1', { texto: 'Este fogo é a referência do fundo', ancora: { pino } });
    expect(r.status).toBe(201);
    const c = (await r.json()).comentario as Comentario;
    expect(c.ancora).toEqual({ trecho: '', antes: '', depois: '', pos: 0, pino });
    expect((await lerComentarios(marina, 'coment-pino-1')).comentarios[0].ancora).toEqual({ trecho: '', antes: '', depois: '', pos: 0, pino });
    expect((await comentar(davi, 'coment-pino-1', { texto: 'fora', ancora: { pino: { imagem: 0, fx: 2, fy: 0.5 } } })).status).toBe(400);
  });

  it('fechado: só quem lê comenta; quem não lê nem vê os comentários', async () => {
    await comecar(marina, 'coment-fechado-1');
    const atual = await (await marina('/api/roteiros/coment-fechado-1')).json();
    await marina('/api/roteiros/coment-fechado-1', { method: 'PUT', body: JSON.stringify({ roteiro: { ...atual, publico: false, compartilhadoCom: [{ email: 'davi.rocha@empresa.com', editar: false }] }, nArtes: 0 }) });
    expect((await comentar(davi, 'coment-fechado-1', { texto: 'convidado comenta', ancora: ANCORA })).status).toBe(201);
    for (const quem of [caio, bia, julio]) {
      expect((await comentar(quem, 'coment-fechado-1', { texto: 'não', ancora: ANCORA })).status).toBe(404);
      expect((await quem('/api/roteiros/coment-fechado-1/comentarios')).status).toBe(404);
    }
  });

  it('o roteiro que chegou de fora não tem estes comentários (a etiqueta `comentario` continua no texto)', async () => {
    await davi('/api/roteiros/de-fora-coment', { method: 'PUT', body: JSON.stringify({ roteiro: { meta: { claquete: 'CHEF(FUT) 3/12 SP' }, doc: { type: 'doc', content: [] } }, nArtes: 0 }) });
    expect((await comentar(davi, 'de-fora-coment', { texto: 'oi', ancora: ANCORA })).status).toBe(404);
  });

  it('resolver e desfazer: quem comentou e quem escreve; os outros, não', async () => {
    await comecar(marina, 'coment-resolver-1');
    const c = (await (await comentar(davi, 'coment-resolver-1', { texto: 'troca a arte 2?', ancora: ANCORA })).json()).comentario as Comentario;
    const resolver = (quem: Quem, acao = 'resolver') => quem(`/api/roteiros/coment-resolver-1/comentarios/${c.id}/${acao}`, { method: 'POST' });
    expect((await resolver(caio)).status).toBe(403);
    const r = await resolver(marina);
    expect(r.status).toBe(200);
    expect((await r.json()).comentario.resolvido.por.email).toBe('marina.teles@empresa.com');
    // o desfazer reabre
    expect((await (await resolver(marina, 'reabrir')).json()).comentario.resolvido).toBeNull();
    // quem comentou também resolve; a coordenação, que escreve, também
    expect((await resolver(davi)).status).toBe(200);
    expect((await resolver(bia, 'reabrir')).status).toBe(200);
    expect((await davi(`/api/roteiros/coment-resolver-1/comentarios/${c.id}/resolver`)).status).toBe(405);
  });

  it('@nome avisa a pessoa citada e o redator ganha o aviso do comentário no roteiro dele; some quando vê', async () => {
    await comecar(marina, 'coment-aviso-1');
    expect(await avisos(marina)).not.toHaveProperty('coment-aviso-1');
    const c = (await (await comentar(davi, 'coment-aviso-1', { texto: '@Júlio Pires e @caio, olhem isso', ancora: ANCORA })).json()).comentario as Comentario;
    expect((await avisos(julio))['coment-aviso-1']).toEqual({ n: 1, mencao: true });
    expect((await avisos(caio))['coment-aviso-1']).toEqual({ n: 1, mencao: true });
    expect((await avisos(marina))['coment-aviso-1']).toEqual({ n: 1, mencao: false });
    // quem escreveu não se avisa
    expect(await avisos(davi)).not.toHaveProperty('coment-aviso-1');
    // a lista de "Roteiros" leva a bolinha
    const lista = (await (await julio('/api/roteiros-escritos')).json()).roteiros as { id: string; avisos?: { n: number } }[];
    expect(lista.find((r) => r.id === 'coment-aviso-1')?.avisos).toEqual({ n: 1, mencao: true });
    // no roteiro, o comentário vem marcado como novo para quem foi avisado
    expect((await lerComentarios(julio, 'coment-aviso-1')).novos).toEqual({ [c.id]: 'mencao' });
    // viu: some
    expect((await (await julio('/api/roteiros/coment-aviso-1/comentarios/visto', { method: 'POST' })).json()).vistos).toBe(1);
    expect(await avisos(julio)).not.toHaveProperty('coment-aviso-1');
    expect((await lerComentarios(julio, 'coment-aviso-1')).novos).toEqual({});
    // os outros continuam com a deles
    expect((await avisos(marina))['coment-aviso-1']).toEqual({ n: 1, mencao: false });
    // a resposta da autora avisa só quem ela citar
    await comentar(marina, 'coment-aviso-1', { texto: 'Ok, @Davi?', fio: c.id });
    expect(await avisos(julio)).not.toHaveProperty('coment-aviso-1');
  });

  it('o citado que não lê o roteiro fechado não ganha aviso', async () => {
    await comecar(marina, 'coment-aviso-fechado');
    const atual = await (await marina('/api/roteiros/coment-aviso-fechado')).json();
    await marina('/api/roteiros/coment-aviso-fechado', { method: 'PUT', body: JSON.stringify({ roteiro: { ...atual, publico: false, compartilhadoCom: [] }, nArtes: 0 }) });
    await comentar(marina, 'coment-aviso-fechado', { texto: '@Júlio Pires, depois te mostro', ancora: ANCORA });
    expect(await avisos(julio)).not.toHaveProperty('coment-aviso-fechado');
  });

  it('a âncora: quem escreve refaz (o trecho mudou); quem só lê, não', async () => {
    await comecar(marina, 'coment-ancora-1');
    const c = (await (await comentar(davi, 'coment-ancora-1', { texto: 'isso', ancora: ANCORA })).json()).comentario as Comentario;
    const nova = { trecho: 'UM TÍTULO SÓ', antes: 'DOZE CHURRASQUEIROS. ', depois: '!', pos: 40 };
    expect((await davi('/api/roteiros/coment-ancora-1/comentarios/ancoras', { method: 'POST', body: JSON.stringify({ ancoras: { [c.id]: nova } }) })).status).toBe(403);
    const r = await marina('/api/roteiros/coment-ancora-1/comentarios/ancoras', { method: 'POST', body: JSON.stringify({ ancoras: { [c.id]: nova, outro: { trecho: '' } } }) });
    expect((await r.json()).mudadas).toBe(1);
    expect((await lerComentarios(davi, 'coment-ancora-1')).comentarios[0].ancora).toEqual(nova);
  });

  it('ao vivo: quem escuta só os comentários recebe o aviso, sem virar presença na fila', async () => {
    await comecar(marina, 'coment-vivo-1');
    const escutar = (email: string, so: boolean) =>
      new Promise<{ ws: WebSocket; recebidos: { tipo: string; id?: string; pessoas?: unknown[] }[] }>((ok, erro) => {
        const ws = new WebSocket(base.replace('http', 'ws') + `/api/eventos${so ? '?so=comentarios' : ''}`, { headers: { 'cf-access-authenticated-user-email': email } });
        const recebidos: { tipo: string; id?: string }[] = [];
        ws.on('message', (m) => recebidos.push(JSON.parse(String(m))));
        ws.on('open', () => ok({ ws, recebidos }));
        ws.on('error', erro);
      });
    const { versao: antes } = (await (await marina('/api/eu')).json()) as { versao: number };
    const naFila = await escutar('julio.pires@empresa.com', false);
    const soComentarios = await escutar('marina.teles@empresa.com', true);
    await new Promise((r) => setTimeout(r, 100));
    // a presença da fila não conta quem só escuta os comentários
    const presenca = naFila.recebidos.filter((e) => e.tipo === 'presenca').at(-1);
    expect(JSON.stringify(presenca?.pessoas)).not.toContain('marina');
    await comentar(davi, 'coment-vivo-1', { texto: 'ao vivo', ancora: ANCORA });
    await new Promise((r) => setTimeout(r, 150));
    expect(soComentarios.recebidos).toContainEqual({ tipo: 'comentarios', id: 'coment-vivo-1', por: 'davi.rocha@empresa.com' });
    // (e o "mudou" do #344: o roteiro que acabou de nascer, para as telas ao vivo; nada de presença nem de ponteiro)
    // a versão das mudanças ao abrir é a do /api/eu dela: outra é uma mudança que a tela pode não ter lido
    const versao = async () => ((await (await marina('/api/eu')).json()) as { versao: number }).versao;
    expect(soComentarios.recebidos[0]).toEqual({ tipo: 'versao', versao: antes });
    await comecar(marina, 'coment-vivo-2');
    expect(await versao()).toBeGreaterThan(antes);
    expect(soComentarios.recebidos.every((e) => e.tipo === 'comentarios' || e.tipo === 'avisos' || e.tipo === 'mudou' || e.tipo === 'versao')).toBe(true);
    // a fila não recebe os comentários (nada nela muda com eles)
    expect(naFila.recebidos.some((e) => e.tipo === 'comentarios')).toBe(false);
    naFila.ws.close();
    soComentarios.ws.close();
  });
  it('P7 (teste de uso, 19/12/2026): quem escreveu corrige e apaga a própria mensagem, com o desfazer; os outros, não', async () => {
    await comecar(marina, 'coment-mexer-1');
    const acao = (quem: Quem, cid: string, a: string, corpo?: Record<string, unknown>) =>
      quem(`/api/roteiros/coment-mexer-1/comentarios/${cid}/${a}`, { method: 'POST', ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
    const c = (await (await comentar(marina, 'coment-mexer-1', { texto: 'Trocar o nome', ancora: ANCORA })).json()).comentario as Comentario;
    const r = (await (await comentar(julio, 'coment-mexer-1', { texto: 'resposta errada', fio: c.id })).json()).comentario as Comentario;
    // a mensagem de outra pessoa: nem corrige, nem apaga (nem quem escreve no roteiro)
    expect((await acao(marina, r.id, 'editar', { texto: 'mudei a sua' })).status).toBe(403);
    expect((await acao(marina, r.id, 'apagar')).status).toBe(403);
    expect((await acao(caio, c.id, 'editar', { texto: 'x' })).status).toBe(403);
    // a própria: corrige (com a marca) e recusa o vazio
    expect((await acao(marina, c.id, 'editar', { texto: '  ' })).status).toBe(400);
    const editado = (await (await acao(marina, c.id, 'editar', { texto: 'Trocar o nome do programa' })).json()).comentario as Comentario & { editadoEm?: string };
    expect(editado.texto).toBe('Trocar o nome do programa');
    expect(editado.editadoEm).toBeTruthy();
    // a resposta apagada sai do fio; o desfazer a traz de volta
    expect((await acao(julio, r.id, 'apagar')).status).toBe(200);
    expect((await lerComentarios(caio, 'coment-mexer-1')).comentarios.map((x) => x.texto)).toEqual(['Trocar o nome do programa']);
    expect((await acao(julio, r.id, 'desapagar')).status).toBe(200);
    expect((await lerComentarios(caio, 'coment-mexer-1')).comentarios.map((x) => x.texto)).toEqual(['Trocar o nome do programa', 'resposta errada']);
    // o comentário de cima apagado com resposta fica sem o texto (o fio não some); sem resposta, sai
    expect((await acao(marina, c.id, 'apagar')).status).toBe(200);
    const comResposta = (await lerComentarios(caio, 'coment-mexer-1')).comentarios as (Comentario & { apagado?: boolean })[];
    expect(comResposta.map((x) => [x.texto, !!x.apagado])).toEqual([['', true], ['resposta errada', false]]);
    // a apagada não se corrige
    expect((await acao(marina, c.id, 'editar', { texto: 'volta' })).status).toBe(404);
    await acao(julio, r.id, 'apagar');
    expect((await lerComentarios(caio, 'coment-mexer-1')).comentarios).toEqual([]);
  });

  it('P32 (teste de uso, 19/12/2026): o @ chama a equipe; @Edição avisa os editores que leem o roteiro, e a correção avisa quem passou a ser citado', async () => {
    await comecar(marina, 'coment-equipe-1');
    const lido = await lerComentarios(julio, 'coment-equipe-1');
    expect(lido.pessoas.slice(0, 4)).toEqual([
      { nome: 'Design', email: 'equipe:arte' },
      { nome: 'Edição', email: 'equipe:edição' },
      { nome: 'Produção', email: 'equipe:produção' },
      { nome: 'Redação', email: 'equipe:redação' },
    ]);
    const c = (await (await comentar(davi, 'coment-equipe-1', { texto: '@Edição, o corte do fim', ancora: ANCORA })).json()).comentario as Comentario;
    expect((await avisos(caio))['coment-equipe-1']).toEqual({ n: 1, mencao: true });
    expect(await avisos(julio)).not.toHaveProperty('coment-equipe-1');
    // a correção que cita o Júlio avisa só ele (o Caio não ganha outro)
    await davi(`/api/roteiros/coment-equipe-1/comentarios/${c.id}/editar`, { method: 'POST', body: JSON.stringify({ texto: '@Edição, o corte do fim; @Júlio Pires, a locução' }) });
    expect((await avisos(julio))['coment-equipe-1']).toEqual({ n: 1, mencao: true });
    expect((await avisos(caio))['coment-equipe-1']).toEqual({ n: 1, mencao: true });
  });

  describe('#610: as mensagens apagadas', () => {
    const acao = (quem: Quem, id: string, cid: string, a: string, corpo?: Record<string, unknown>) =>
      quem(`/api/roteiros/${id}/comentarios/${cid}/${a}`, { method: 'POST', ...(corpo ? { body: JSON.stringify(corpo) } : {}) });

    it('o comentário apagado que ficou por causa das respostas se resolve', async () => {
      await comecar(marina, 'coment-610-resolver');
      const c = (await (await comentar(marina, 'coment-610-resolver', { texto: 'Trocar o nome', ancora: ANCORA })).json()).comentario as Comentario;
      await comentar(julio, 'coment-610-resolver', { texto: 'feito', fio: c.id });
      expect((await acao(marina, 'coment-610-resolver', c.id, 'apagar')).status).toBe(200);
      expect((await acao(marina, 'coment-610-resolver', c.id, 'resolver')).status).toBe(200);
      expect((await lerComentarios(caio, 'coment-610-resolver')).comentarios[0].resolvido?.por.email).toBe('marina.teles@empresa.com');
    });

    it('o desfazer do apagar devolve os avisos da menção', async () => {
      await comecar(marina, 'coment-610-avisos');
      const c = (await (await comentar(davi, 'coment-610-avisos', { texto: '@Júlio Pires, olhe isso', ancora: ANCORA })).json()).comentario as Comentario;
      expect((await avisos(julio))['coment-610-avisos']).toEqual({ n: 1, mencao: true });
      expect((await acao(davi, 'coment-610-avisos', c.id, 'apagar')).status).toBe(200);
      expect(await avisos(julio)).not.toHaveProperty('coment-610-avisos');
      expect((await acao(davi, 'coment-610-avisos', c.id, 'desapagar')).status).toBe(200);
      expect((await avisos(julio))['coment-610-avisos']).toEqual({ n: 1, mencao: true });
      expect((await lerComentarios(julio, 'coment-610-avisos')).novos).toEqual({ [c.id]: 'mencao' });
    });

    it('a resposta ao comentário apagado sem respostas é recusada (ele não volta como "apagado")', async () => {
      await comecar(marina, 'coment-610-resposta');
      const c = (await (await comentar(marina, 'coment-610-resposta', { texto: 'Trocar o nome', ancora: ANCORA })).json()).comentario as Comentario;
      expect((await acao(marina, 'coment-610-resposta', c.id, 'apagar')).status).toBe(200);
      expect((await comentar(julio, 'coment-610-resposta', { texto: 'atrasado', fio: c.id })).status).toBe(404);
      expect((await lerComentarios(caio, 'coment-610-resposta')).comentarios).toEqual([]);
    });

    it('quem perdeu a permissão de comentar não corrige nem apaga a própria mensagem', async () => {
      await comecar(marina, 'coment-610-permissao');
      const c = (await (await comentar(davi, 'coment-610-permissao', { texto: 'isso', ancora: ANCORA })).json()).comentario as Comentario;
      expect((await chefe('/api/configuracao/papeis', { method: 'POST', body: JSON.stringify({ acao: 'criar', nome: 'Só vê', permissoes: ['ver'] }) })).status).toBe(200);
      darPapel(db, 'davi.rocha@empresa.com', 'so-ve');
      expect((await acao(davi, 'coment-610-permissao', c.id, 'editar', { texto: 'mudei' })).status).toBe(403);
      expect((await acao(davi, 'coment-610-permissao', c.id, 'apagar')).status).toBe(403);
      expect((await lerComentarios(caio, 'coment-610-permissao')).comentarios.map((x) => x.texto)).toEqual(['isso']);
    });
  });
});
