// @vitest-environment node
/* A aprovação do roteiro (#425, spec #421), pelo servidor inteiro (criarApp), com o Teable de mentira dos cadastros:
   os estados (sendo escrito → em aprovação → para corrigir → em aprovação → aprovado), as permissões (quem não pode não
   manda, não aprova nem reprova), o motivo opcional da reprovação, o texto mudado depois de aprovado (volta para
   aprovação; o título e os comentários não contam), o Para aprovar do Hoje, o Voltou para você do redator com a marca
   "para corrigir", os avisos da bolinha e o ciclo nos Roteiros. Nomes e e-mails inventados. */
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastros } from '../servidor/cadastros.mjs';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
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
  tblRed: [
    { id: 'recR1', fields: { redator: 'Marina Teles', email: 'marina.teles@empresa.com' } },
    { id: 'recR2', fields: { redator: 'Otto Lima', email: 'otto.lima@empresa.com' } },
  ],
  tblEdi: [],
  tblKeyRed: [],
  tblKeyEdi: [],
};
const buscar = async (url: string) => {
  const [, tabela] = /\/api\/table\/(\w+)\/record/.exec(new URL(url).pathname)!;
  return { ok: true, status: 200, json: async () => ({ records: TABELAS[tabela] }), text: async () => '' };
};

const par = (t: string, tipo = 'locucao'): NoJSON => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: t }] });
const doc = (...ps: NoJSON[]): NoJSON => ({ type: 'doc', content: ps });

describe('a aprovação do roteiro (#425)', () => {
  let servidor: Server;
  let base = '';
  const db = abrirBanco(':memory:');
  const como = (email: string) => (caminho: string, init: RequestInit = {}) =>
    fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json', ...init.headers } });
  const marina = como('marina.teles@empresa.com'); // redatora, a autora
  const otto = como('otto.lima@empresa.com'); // redator convidado a escrever
  const chefe = como('chefe@empresa.com'); // administrador: aprova
  const davi = como('davi.rocha@empresa.com'); // sem papel: não manda nem aprova
  type Quem = typeof marina;

  const agir = (quem: Quem, id: string, acao: string, motivo?: string) => quem(`/api/roteiros-escritos/${id}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao, ...(motivo !== undefined ? { motivo } : {}) }) });
  const estado = async (quem: Quem, id: string) => (await (await quem(`/api/roteiros-escritos/${id}/aprovacao`)).json()).aprovacao;
  const ler = async (quem: Quem, id: string) => (await quem(`/api/roteiros/${id}`)).json();
  const salvar = async (quem: Quem, id: string, mudar: (r: { meta: Record<string, unknown>; doc: NoJSON }) => Record<string, unknown>) => {
    const r = await ler(marina, id);
    return quem(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: mudar(r), nArtes: 0 }) });
  };
  const comecar = async (id: string, { fechado = false } = {}) => {
    expect((await marina('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo: 'Brasa na Panela 21/11' }) })).status).toBe(201);
    // sem a sala (o servidor de teste não abre WebSocket), o PUT salva o texto; o Otto escreve junto
    const r = await ler(marina, id);
    const ok = await marina(`/api/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { ...r, meta: { ...r.meta, praca: 'RJ' }, publico: !fechado, doc: doc(par('NESTE SÁBADO, A BRASA DECIDE.')), compartilhadoCom: [{ email: 'otto.lima@empresa.com', editar: true }] }, nArtes: 0 }) });
    expect(ok.status).toBe(200);
  };

  beforeAll(async () => {
    const app = criarApp({ db, env: {}, cadastros: criarCadastros(ENV, { buscar }) });
    servidor = createServer(app);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    base = `http://localhost:${(servidor.address() as { port: number }).port}`;
    for (const q of [marina, otto, chefe, davi]) await q('/api/eu');
  });
  afterAll(() => servidor.close());

  it('#645: desfazer o mandar e o reprovar volta ao estado de antes; só quem fez, só o último passo e só no prazo', async () => {
    await comecar('aprov-desfaz');
    await agir(marina, 'aprov-desfaz', 'mandar');
    // o outro redator não desfaz o que ela mandou
    expect((await agir(otto, 'aprov-desfaz', 'desfazer')).status).toBe(409);
    expect((await agir(marina, 'aprov-desfaz', 'desfazer')).status).toBe(200);
    expect(await estado(marina, 'aprov-desfaz')).toBeNull();
    // o mesmo pedido outra vez (a resposta do primeiro se perdeu) ouve que desfez; o de outra pessoa, não
    const outraVez = await agir(marina, 'aprov-desfaz', 'desfazer');
    expect(outraVez.status).toBe(200);
    expect((await outraVez.json()).aprovacao).toBeNull();
    expect((await agir(otto, 'aprov-desfaz', 'desfazer')).status).toBe(409);

    await agir(marina, 'aprov-desfaz', 'mandar');
    await agir(chefe, 'aprov-desfaz', 'reprovar', 'Falta a data.');
    // já reprovado, o mandar dela não se desfaz por baixo
    expect((await agir(marina, 'aprov-desfaz', 'desfazer')).status).toBe(409);
    expect((await agir(chefe, 'aprov-desfaz', 'desfazer')).status).toBe(200);
    expect(await estado(marina, 'aprov-desfaz')).toMatchObject({ estado: 'em-aprovacao', ida: 'primeira', mandou: { email: 'marina.teles@empresa.com' } });

    await agir(chefe, 'aprov-desfaz', 'reprovar', 'Falta a data.');
    db.prepare("UPDATE aprovacoes_do_roteiro SET em = '2026-01-01T00:00:00.000Z' WHERE passo = 'reprovou' AND roteiro_id = 'aprov-desfaz'").run();
    const tarde = await agir(chefe, 'aprov-desfaz', 'desfazer');
    expect(tarde.status).toBe(409);
    expect((await tarde.json()).erro).toBe('Não deu mais tempo de desfazer.');
    expect(await estado(marina, 'aprov-desfaz')).toMatchObject({ estado: 'para-corrigir' });
  });

  it('#645: o aprovar não se desfaz por aqui (a Produção já nasceu)', async () => {
    await comecar('aprov-fica');
    await agir(marina, 'aprov-fica', 'mandar');
    await agir(chefe, 'aprov-fica', 'aprovar');
    expect((await agir(chefe, 'aprov-fica', 'desfazer')).status).toBe(409);
    expect(await estado(marina, 'aprov-fica')).toMatchObject({ estado: 'aprovado' });
  });

  it('o caminho inteiro: mandar, reprovar com motivo, corrigir e mandar de novo (a volta), aprovar', async () => {
    await comecar('aprov-1');
    expect(await estado(marina, 'aprov-1')).toBeNull();
    // qualquer redator do roteiro manda: aqui, o convidado
    const mandou = await agir(otto, 'aprov-1', 'mandar');
    expect(mandou.status).toBe(200);
    expect((await mandou.json()).aprovacao).toMatchObject({ estado: 'em-aprovacao', ida: 'primeira', mandou: { email: 'otto.lima@empresa.com' } });
    // mandar de novo, em aprovação, não vale
    expect((await agir(marina, 'aprov-1', 'mandar')).status).toBe(409);
    const reprovou = await agir(chefe, 'aprov-1', 'reprovar', '  Falta a data da exibição.  ');
    expect(reprovou.status).toBe(200);
    expect((await reprovou.json()).aprovacao).toMatchObject({ estado: 'para-corrigir', reprovou: { email: 'chefe@empresa.com', motivo: 'Falta a data da exibição.' } });
    // aprovar o que está para corrigir não vale
    expect((await agir(chefe, 'aprov-1', 'aprovar')).status).toBe(409);
    expect((await salvar(marina, 'aprov-1', (r) => ({ ...r, doc: doc(par('NESTE SÁBADO, 21/11, A BRASA DECIDE.')) }))).status).toBe(200);
    const deNovo = await agir(marina, 'aprov-1', 'mandar');
    expect((await deNovo.json()).aprovacao).toMatchObject({ estado: 'em-aprovacao', ida: 'volta', mudou: false });
    const aprovou = await agir(chefe, 'aprov-1', 'aprovar');
    expect(aprovou.status).toBe(200);
    expect((await aprovou.json()).aprovacao).toMatchObject({ estado: 'aprovado', aprovou: { email: 'chefe@empresa.com' } });
    expect((await (await marina('/api/roteiros-escritos/aprov-1/aprovacao')).json()).passos.map((p: { passo: string }) => p.passo)).toEqual(['mandou', 'reprovou', 'mandou', 'aprovou']);
    // a página lê a aprovação junto com o roteiro
    const r = await ler(chefe, 'aprov-1');
    expect(r.aprovacao.estado).toBe('aprovado');
    expect(r.podeAprovar).toBe(true);
    expect((await ler(marina, 'aprov-1')).podeAprovar).toBe(false);
  });

  it('#433: sem título ou sem praça, o mandar é recusado, com o motivo; com os dois, vai', async () => {
    await comecar('aprov-falta');
    // sem a praça
    expect((await salvar(marina, 'aprov-falta', (r) => ({ ...r, meta: { ...r.meta, praca: '' } }))).status).toBe(200);
    const semPraca = await agir(marina, 'aprov-falta', 'mandar');
    expect(semPraca.status).toBe(409);
    expect(await semPraca.json()).toMatchObject({ erro: 'Falta a praça: escolha a praça do roteiro antes de mandar para aprovar.', falta: ['praca'] });
    // a praça que não existe também não vale
    expect((await salvar(marina, 'aprov-falta', (r) => ({ ...r, meta: { ...r.meta, praca: 'XX' } }))).status).toBe(200);
    expect((await agir(marina, 'aprov-falta', 'mandar')).status).toBe(409);
    // sem o título
    expect((await salvar(marina, 'aprov-falta', (r) => ({ ...r, meta: { ...r.meta, praca: 'SP', titulo: '  ' } }))).status).toBe(200);
    const semTitulo = await agir(marina, 'aprov-falta', 'mandar');
    expect(semTitulo.status).toBe(409);
    expect(await semTitulo.json()).toMatchObject({ erro: 'Falta o título: dê um título ao roteiro antes de mandar para aprovar.', falta: ['titulo'] });
    expect(await estado(marina, 'aprov-falta')).toBeNull();
    // com os dois, vai; e a praça chega ao Para aprovar do Hoje
    expect((await salvar(marina, 'aprov-falta', (r) => ({ ...r, meta: { ...r.meta, praca: 'SP', titulo: 'Festa da Vila 5/12' } }))).status).toBe(200);
    expect((await agir(marina, 'aprov-falta', 'mandar')).status).toBe(200);
    // o reprovado que perdeu o título também não volta para aprovação
    expect((await agir(chefe, 'aprov-falta', 'reprovar')).status).toBe(200);
    expect((await salvar(marina, 'aprov-falta', (r) => ({ ...r, meta: { ...r.meta, titulo: '' } }))).status).toBe(200);
    expect((await agir(marina, 'aprov-falta', 'mandar')).status).toBe(409);
  });

  it('#433: o em aprovação que ficou sem a praça não é aprovado sem ela; o aprovador escolhe e aprova', async () => {
    await comecar('aprov-sem-praca');
    expect((await agir(marina, 'aprov-sem-praca', 'mandar')).status).toBe(200);
    expect((await salvar(marina, 'aprov-sem-praca', (r) => ({ ...r, meta: { ...r.meta, praca: '' } }))).status).toBe(200);
    const sem = await agir(chefe, 'aprov-sem-praca', 'aprovar');
    expect(sem.status).toBe(409);
    expect(await sem.json()).toMatchObject({ erro: 'Falta a praça: escolha a praça do roteiro antes de aprovar.', falta: ['praca'], aprovacao: { estado: 'em-aprovacao' } });
    const com = await chefe('/api/roteiros-escritos/aprov-sem-praca/aprovacao', { method: 'POST', body: JSON.stringify({ acao: 'aprovar', conferida: { praca: 'SP' } }) });
    expect(com.status).toBe(200);
    expect((await com.json()).aprovacao.estado).toBe('aprovado');
    expect((await ler(marina, 'aprov-sem-praca')).meta.praca).toBe('SP');
  });

  it('reprovar sem motivo vale: nada é obrigatório', async () => {
    await comecar('aprov-2');
    await agir(marina, 'aprov-2', 'mandar');
    const r = await agir(chefe, 'aprov-2', 'reprovar');
    expect(r.status).toBe(200);
    expect((await r.json()).aprovacao.reprovou.motivo).toBe('');
  });

  it('quem não pode não aprova nem reprova; quem não escreve não manda', async () => {
    await comecar('aprov-3');
    // quem só lê (sem papel) não manda
    expect((await agir(davi, 'aprov-3', 'mandar')).status).toBe(403);
    await agir(marina, 'aprov-3', 'mandar');
    // o redator não aprova nem reprova, nem o próprio
    expect((await agir(marina, 'aprov-3', 'aprovar')).status).toBe(403);
    expect((await agir(otto, 'aprov-3', 'reprovar', 'não')).status).toBe(403);
    expect((await agir(davi, 'aprov-3', 'aprovar')).status).toBe(403);
    expect((await estado(marina, 'aprov-3')).estado).toBe('em-aprovacao');
    expect((await agir(marina, 'aprov-3', 'qualquer')).status).toBe(400);
  });

  it('o roteiro em branco não vai para aprovação; o roteiro de fora não passa por ela', async () => {
    expect((await marina('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: 'aprov-branco' }) })).status).toBe(201);
    expect((await agir(marina, 'aprov-branco', 'mandar')).status).toBe(409);
    const fila = { id: 'aprov-fora', meta: { claquete: 'FORA 21/11', titulo: '' }, doc: doc(par('UM TEXTO DE FORA.')), revisao: 1, publico: true };
    expect((await chefe('/api/roteiros/aprov-fora', { method: 'PUT', body: JSON.stringify({ roteiro: fila, nArtes: 0 }) })).status).toBe(200);
    expect((await agir(chefe, 'aprov-fora', 'aprovar')).status).toBe(409);
  });

  it('o aprovador lê (e comenta) o roteiro fechado mandado para aprovação; antes de mandar, não', async () => {
    await comecar('aprov-fechado', { fechado: true });
    expect((await chefe('/api/roteiros/aprov-fechado')).status).not.toBe(200);
    await agir(marina, 'aprov-fechado', 'mandar');
    expect((await chefe('/api/roteiros/aprov-fechado')).status).toBe(200);
    expect((await agir(chefe, 'aprov-fechado', 'reprovar', 'Ver o trecho do áudio.')).status).toBe(200);
  });

  it('o texto mudado depois de aprovado volta para "em aprovação"; o título não conta', async () => {
    await comecar('aprov-4');
    await agir(marina, 'aprov-4', 'mandar');
    await agir(chefe, 'aprov-4', 'aprovar');
    await salvar(marina, 'aprov-4', (r) => ({ ...r, meta: { ...r.meta, titulo: 'Outro título' } }));
    expect((await estado(marina, 'aprov-4')).estado).toBe('aprovado');
    await salvar(otto, 'aprov-4', (r) => ({ ...r, doc: doc(par('NESTE SÁBADO, A BRASA DECIDE.'), par('AMANHÃ, 22H', 'arte')) }));
    const a = await estado(marina, 'aprov-4');
    expect(a).toMatchObject({ estado: 'em-aprovacao', ida: 'volta', mudou: true, mandou: { email: 'otto.lima@empresa.com' } });
    // #460: quem aprova recebe o texto aprovado (o que ele leu), para a folha marcar o que mudou
    expect((await (await chefe('/api/roteiros-escritos/aprov-4/aprovacao')).json()).leitura).toEqual({ texto: 'locucao|NESTE SÁBADO, A BRASA DECIDE.', claquete: { praca: 'RJ', duracaoAlvoSeg: null } });
  });

  it('#460: na volta, quem aprova recebe o texto e a claquete que leu na ida reprovada; quem escreve, não', async () => {
    await comecar('aprov-leu');
    const leitura = async (quem: Quem) => (await (await quem('/api/roteiros-escritos/aprov-leu/aprovacao')).json()).leitura;
    await salvar(marina, 'aprov-leu', (r) => ({ ...r, meta: { ...r.meta, duracaoAlvoSeg: 30 } }));
    await agir(marina, 'aprov-leu', 'mandar');
    // a primeira ida não tem o que comparar
    expect(await leitura(chefe)).toBeNull();
    await agir(chefe, 'aprov-leu', 'reprovar', 'Conferir a duração.');
    expect(await leitura(chefe)).toBeNull();
    await salvar(marina, 'aprov-leu', (r) => ({ ...r, meta: { ...r.meta, duracaoAlvoSeg: 45 }, doc: doc(par('NESTE SÁBADO, A BRASA DECIDE.'), par('CAPITAL POR DENTRO: A SÉRIE.')) }));
    await agir(marina, 'aprov-leu', 'mandar');
    expect(await leitura(chefe)).toEqual({ texto: 'locucao|NESTE SÁBADO, A BRASA DECIDE.', claquete: { praca: 'RJ', duracaoAlvoSeg: 30 } });
    expect(await leitura(marina)).toBeUndefined();
  });

  it('o Hoje: o Para aprovar do aprovador (o mais antigo primeiro) e o Voltou para você do redator, "para corrigir"', async () => {
    await comecar('aprov-h1');
    await comecar('aprov-h2');
    await agir(marina, 'aprov-h1', 'mandar');
    await new Promise((ok) => setTimeout(ok, 5));
    await agir(otto, 'aprov-h2', 'mandar');
    const hoje = await (await chefe('/api/inicio')).json();
    const ids = hoje.paraAprovar.map((r: { id: string }) => r.id);
    expect(ids.indexOf('aprov-h1')).toBeLessThan(ids.indexOf('aprov-h2'));
    expect(hoje.paraAprovar.find((r: { id: string }) => r.id === 'aprov-h2')).toMatchObject({ titulo: 'Brasa na Panela 21/11', aprovacao: { ida: 'primeira', mandou: { email: 'otto.lima@empresa.com' } } });
    // quem não aprova não recebe o bloco
    expect((await (await marina('/api/inicio')).json()).paraAprovar).toBeUndefined();
    await agir(chefe, 'aprov-h1', 'reprovar', 'Encurtar o fim.');
    const doRedator = await (await marina('/api/inicio')).json();
    const voltou = doRedator.roteiros.voltou.find((r: { id: string }) => r.id === 'aprov-h1');
    expect(voltou).toMatchObject({ estado: 'corrigir', reprovacao: { quem: { email: 'chefe@empresa.com' }, texto: 'Encurtar o fim.' } });
    expect(doRedator.roteiros.escrevendo.some((r: { id: string }) => r.id === 'aprov-h1')).toBe(false);
    // o convidado que escreve também é redator do roteiro: volta para ele
    expect((await (await otto('/api/inicio')).json()).roteiros.voltou.some((r: { id: string }) => r.id === 'aprov-h1')).toBe(true);
    // a bolinha: para aprovar (o aprovador) e para corrigir (os redatores)
    expect((await (await chefe('/api/avisos')).json()).aprovacao.aprovar).toBeGreaterThan(0);
    expect((await (await marina('/api/avisos')).json()).aprovacao.corrigir).toBeGreaterThan(0);
    expect((await (await davi('/api/avisos')).json()).aprovacao).toEqual({ aprovar: 0, corrigir: 0 });
  });

  it('o designer lê os roteiros de todos (a aba Todos), e só lê: não escreve no dos outros, não manda nem aprova', async () => {
    const teo = como('teo.arantes@empresa.com');
    await teo('/api/eu');
    expect((await chefe('/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email: 'teo.arantes@empresa.com', papel: 'designer' }) })).status).toBe(200);
    await comecar('aprov-designer');
    const todos = await teo('/api/meus-roteiros?area=redator&de=todos');
    expect(todos.status).toBe(200);
    expect((await todos.json()).roteiros.map((r: { id: string }) => r.id)).toContain('aprov-designer');
    expect((await salvar(teo, 'aprov-designer', (r) => ({ ...r, doc: doc(par('O DESIGNER MUDOU.')) }))).status).toBe(403);
    expect((await agir(teo, 'aprov-designer', 'mandar')).status).toBe(403);
    await agir(marina, 'aprov-designer', 'mandar');
    expect((await agir(teo, 'aprov-designer', 'aprovar')).status).toBe(403);
    expect((await agir(teo, 'aprov-designer', 'reprovar', 'não')).status).toBe(403);
    expect((await teo('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: 'do-designer', titulo: 'Novo' }) })).status).toBe(403);
    expect((await estado(marina, 'aprov-designer')).estado).toBe('em-aprovacao');
  });

  it('o Coordenador e o Diretor de promo (#431) recebem o Para aprovar e aprovam', async () => {
    const coord = como('clara.nunes@empresa.com');
    const diretor = como('dario.reis@empresa.com');
    for (const [q, email, papel] of [[coord, 'clara.nunes@empresa.com', 'coordenador-de-promo'], [diretor, 'dario.reis@empresa.com', 'diretor-de-promo']] as const) {
      await q('/api/eu');
      expect((await chefe('/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify({ acao: 'papel', email, papel }) })).status).toBe(200);
    }
    await comecar('aprov-promo-1');
    await comecar('aprov-promo-2');
    await agir(marina, 'aprov-promo-1', 'mandar');
    await agir(marina, 'aprov-promo-2', 'mandar');
    for (const q of [coord, diretor]) {
      const hoje = await (await q('/api/inicio')).json();
      expect(hoje.paraAprovar.map((r: { id: string }) => r.id)).toEqual(expect.arrayContaining(['aprov-promo-1', 'aprov-promo-2']));
    }
    expect((await agir(coord, 'aprov-promo-1', 'aprovar')).status).toBe(200);
    expect((await estado(marina, 'aprov-promo-1')).estado).toBe('aprovado');
    expect((await agir(diretor, 'aprov-promo-2', 'reprovar', 'Trocar o fim.')).status).toBe(200);
    expect((await agir(diretor, 'aprov-promo-2', 'aprovar')).status).toBe(409);
    expect((await estado(marina, 'aprov-promo-2')).estado).toBe('para-corrigir');
  });

  it('nos Roteiros, o ciclo mostra os passos da aprovação, sem o "em breve"', async () => {
    const lidos = await (await marina('/api/meus-roteiros?area=redator')).json();
    const porId = (id: string) => lidos.roteiros.find((r: { id: string }) => r.id === id);
    // #426: o aprovado foi sozinho para a fila: nos Roteiros, quem segue é a cópia dele, com a aprovação feita
    const copia = lidos.roteiros.find((r: { escritoDe?: string }) => r.escritoDe === 'aprov-1');
    expect(porId('aprov-1')).toBeUndefined();
    expect(copia.ciclo.passos.filter((p: { id: string }) => ['escrevendo', 'aprovacao', 'aprovado'].includes(p.id)).map((p: { situacao: string }) => p.situacao)).toEqual(['feito', 'feito', 'feito']);
    expect(porId('aprov-h1').ciclo.estado).toBe('corrigir');
    expect(porId('aprov-h2').ciclo.estado).toBe('aprovacao');
    expect(porId('aprov-3').ciclo.passos.map((p: { situacao: string }) => p.situacao)).toEqual(['feito', 'agora', 'depois', 'depois', 'depois', 'depois', 'depois', 'depois']);
    expect(lidos.roteiros.flatMap((r: { ciclo: { passos: { situacao: string }[] } }) => r.ciclo.passos.map((p) => p.situacao))).not.toContain('em-breve');
  });

  it('P18: em aprovação, o texto mudado depois de mandar fica marcado para quem escreve e para quem aprova', async () => {
    await comecar('aprov-p18');
    expect((await agir(marina, 'aprov-p18', 'mandar')).status).toBe(200);
    expect(await estado(marina, 'aprov-p18')).toMatchObject({ estado: 'em-aprovacao', mudouDepoisDeMandar: false });
    // o título não conta: só o texto
    await salvar(marina, 'aprov-p18', (r) => ({ ...r, meta: { ...r.meta, titulo: 'Brasa na Panela 22/11' } }));
    expect((await estado(chefe, 'aprov-p18')).mudouDepoisDeMandar).toBe(false);
    await salvar(marina, 'aprov-p18', (r) => ({ ...r, doc: doc(par('NESTE DOMINGO, A BRASA DECIDE.')) }));
    expect(await estado(marina, 'aprov-p18')).toMatchObject({ estado: 'em-aprovacao', mudouDepoisDeMandar: true });
    expect((await estado(chefe, 'aprov-p18')).mudouDepoisDeMandar).toBe(true);
    // o texto que volta ao mandado deixa de marcar
    await salvar(marina, 'aprov-p18', (r) => ({ ...r, doc: doc(par('NESTE SÁBADO, A BRASA DECIDE.')) }));
    expect((await estado(marina, 'aprov-p18')).mudouDepoisDeMandar).toBe(false);
  });
});
