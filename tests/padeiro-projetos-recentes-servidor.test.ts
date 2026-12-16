// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';

/* Os projetos recentes do Padeiro: com a chave do Padeiro, O PROJETISTA lê do PROMeiro os `.aep` criados ou abertos nos
   últimos 7 dias (a tabela `projetos`), um por `.aep`, com o nome do designer de verdade. O Teable e o Trello são de
   mentira; pastas, logins, computadores e e-mails inventados. */

const CHEFE = 'chefe@empresa.com';
const ENV = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso-do-trello' };
const NOMES = { ARTE_producao: 'arte_producao_pg', exibicoes: 'exibicoes_pg', designers: 'designers_pg', projetos: 'projetos_pg', KEY_designers: 'key_designers_pg' };
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const ha = (horas: number) => new Date(Date.now() - horas * 3_600_000).toISOString();

const WIN = '\\\\servidor-falso\\ARTE\\SHOWS\\FESTA DA VILA\\01_PROJETOS';
const MAC = '/Volumes/ARTE-1/SHOWS/FESTA DA VILA/01_PROJETOS';
const projeto = (id: string, aep: string, login: string, sigla: string, horas: number, momento = 'aberto') =>
  registro(id, { aep, atracao: 'FESTA DA VILA', designer_login: login, designer_sigla: sigla, momento, versao: '2.0', data: ha(horas) });
const projetos = () => [
  // o mesmo .aep criado no Windows e aberto depois no Mac: um item só, o do Mac (o mais novo)
  projeto('recPj1', `${WIN}\\FESTA DA VILA CHAMADA.aep`, 'ana.souza', 'ANA', 30, 'criado'),
  projeto('recPj2', `${MAC}/FESTA DA VILA CHAMADA.aep`, 'ana.souza', 'ANA', 2),
  // pela key do login
  projeto('recPj3', `${MAC}/FESTA DA VILA SERVICO.aep`, 'bruno.lima', 'BLIMA', 5),
  // pela key da sigla (o login não tem key)
  projeto('recPj4', `${MAC}/FESTA DA VILA ESPECIAL.aep`, 'bl-mac', 'BLIMA', 8),
  // sem cadastro: o login
  projeto('recPj5', `${MAC}/FESTA DA VILA TESTE.aep`, 'carla.n', 'CNUNES', 9),
  // de 8 dias atrás: fora
  projeto('recPj6', `${MAC}/FESTA DA VILA VELHA.aep`, 'ana.souza', 'ANA', 8 * 24),
  // sem .aep: fora
  projeto('recPj7', '', 'ana.souza', 'ANA', 1),
];

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function preparado({ comProjetos = true } = {}) {
  const db = abrirBanco(':memory:');
  const { projetos: _semEla, ...semProjetos } = NOMES;
  const registros = {
    ARTE_producao: [],
    exibicoes: [],
    designers: [registro('recDesignerAna', { designer: 'Ana Souza', email: 'ana.souza@empresa.com', designer_ID: 'membroAna', status: 'ativo' }), registro('recDesignerBruno', { designer: 'Bruno Lima', email: 'bruno@empresa.com', designer_ID: 'membroBruno', status: 'ativo' })],
    projetos: projetos(),
    KEY_designers: [registro('recKey1', { key: 'bruno.lima', designer: { id: 'recDesignerBruno', title: 'Bruno Lima' } }), registro('recKey2', { key: 'BLIMA', designer: [{ id: 'recDesignerBruno', title: 'Bruno Lima' }] })],
  };
  const teable = teableFalso(comProjetos ? NOMES : semProjetos, { registros });
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg, trello: (e: unknown, deps: Record<string, unknown>) => criarTrello(e, { ...deps, buscar: async () => Response.json({}) }) });
  await app.releituraPronta;
  await app.pessoasProntas;
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const padeiro = (caminho: string, { chave, ...init }: RequestInit & { chave?: string } = {}) =>
    fetch(base + caminho, { ...init, headers: { 'content-type': 'application/json', ...(chave ? { 'x-chave-do-padeiro': chave } : {}), ...init.headers } });
  const chefe = (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json', ...init.headers } });
  const cadastrar = async () => {
    const r = await padeiro('/api/padeiro/cadastro', { method: 'POST', body: JSON.stringify({ usuario: 'ana.souza', computador: 'MAC-ARTE-07', sistema: 'macOS 15.1', sigla: 'ANA' }) });
    const { chave } = (await r.json()) as { chave: string };
    const lista = (await (await chefe('/api/cadastros/padeiros')).json()) as { padeiros: { id: string; estado: string }[] };
    return { chave, id: lista.padeiros.find((p) => p.estado === 'pendente')!.id };
  };
  const ligar = (id: string) => chefe(`/api/cadastros/padeiros/${id}/ligar`, { method: 'POST', body: JSON.stringify({ designer: 'recDesignerAna' }) });
  const revogar = (id: string) => chefe(`/api/cadastros/padeiros/${id}/revogar`, { method: 'POST' });
  const ler = async (chave?: string) => {
    const r = await padeiro('/api/padeiro/projetos-recentes', { chave });
    return { status: r.status, corpo: (await r.json()) as { atualizado_em?: string; projetos?: Record<string, string>[]; designers?: Record<string, string>; erro?: string; estado?: string } };
  };
  const sumiu = async (aep: unknown, chave?: string) => {
    const r = await padeiro('/api/padeiro/projetos-recentes/sumiu', { method: 'POST', chave, body: JSON.stringify({ aep }) });
    return { status: r.status, corpo: (await r.json()) as { apagados?: number; erro?: string } };
  };
  return { teable, registros, cadastrar, ligar, revogar, ler, sumiu };
}

describe('o Padeiro: os projetos recentes vêm do PROMeiro', () => {
  it('um item por .aep, dos últimos 7 dias, o mais novo primeiro, com o nome do designer de verdade', async () => {
    const { cadastrar, ligar, ler } = await preparado();
    const p = await cadastrar();
    expect((await ligar(p.id)).status).toBe(200);
    const { status, corpo } = await ler(p.chave);
    expect(status).toBe(200);
    expect(corpo.atualizado_em).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(corpo.projetos!.map((x) => [x.nome, x.designer, x.sigla, x.login, x.momento])).toEqual([
      // a chave do Padeiro ligada: o login dela é a Ana
      ['FESTA DA VILA CHAMADA', 'Ana Souza', 'ANA', 'ana.souza', 'aberto'],
      ['FESTA DA VILA SERVICO', 'Bruno Lima', 'BLIMA', 'bruno.lima', 'aberto'],
      ['FESTA DA VILA ESPECIAL', 'Bruno Lima', 'BLIMA', 'bl-mac', 'aberto'],
      ['FESTA DA VILA TESTE', 'carla.n', 'CNUNES', 'carla.n', 'aberto'],
    ]);
    expect(corpo.projetos![0]).toMatchObject({ aep: `${MAC}/FESTA DA VILA CHAMADA.aep` });
    expect(Date.parse(corpo.projetos![0].quando)).toBeGreaterThan(Date.now() - 3 * 3_600_000);
  });

  it('devolve junto o mapa login ou sigla → nome (as keys e a chave ligada), para o Padeiro mostrar o nome no lugar do login', async () => {
    const { cadastrar, ligar, ler } = await preparado();
    const p = await cadastrar();
    expect((await ligar(p.id)).status).toBe(200);
    expect((await ler(p.chave)).corpo.designers).toEqual({ 'ana.souza': 'Ana Souza', ana: 'Ana Souza', 'bruno.lima': 'Bruno Lima', blima: 'Bruno Lima' });
    // a chave pendente: sem a Ana ligada, só as keys
    await parar?.();
    parar = null;
    const { cadastrar: cad2, ler: ler2 } = await preparado();
    const q = await cad2();
    expect((await ler2(q.chave)).corpo.designers).toEqual({ 'bruno.lima': 'Bruno Lima', blima: 'Bruno Lima' });
  });

  it('a chave pendente também lê (sem a chave ligada, a Ana sai pelo login)', async () => {
    const { cadastrar, ler } = await preparado();
    const p = await cadastrar();
    const { status, corpo } = await ler(p.chave);
    expect(status).toBe(200);
    expect(corpo.projetos![0]).toMatchObject({ nome: 'FESTA DA VILA CHAMADA', designer: 'ana.souza' });
  });

  it('sem a chave, 401; a revogada, 403', async () => {
    const { cadastrar, revogar, ler } = await preparado();
    expect((await ler()).status).toBe(401);
    expect((await ler('chave-que-nao-existe')).status).toBe(401);
    const p = await cadastrar();
    expect((await revogar(p.id)).status).toBe(200);
    const r = await ler(p.chave);
    expect(r.status).toBe(403);
    expect(r.corpo.estado).toBe('revogada');
  });

  it('com o Postgres do Teable fora, ou sem a tabela projetos, 503 (o Padeiro vai ao n8n)', async () => {
    const fora = await preparado();
    const p = await fora.cadastrar();
    fora.teable.estado.fora = true;
    expect((await fora.ler(p.chave)).status).toBe(503);
    await parar?.();
    parar = null;
    const semTabela = await preparado({ comProjetos: false });
    const q = await semTabela.cadastrar();
    expect((await semTabela.ler(q.chave)).status).toBe(503);
  });

  it('o .aep que sumiu do disco: apaga todos os registros dele (o mesmo arquivo no Windows e no Mac), e só os dele', async () => {
    const { cadastrar, registros, sumiu, ler } = await preparado();
    const p = await cadastrar();
    const r = await sumiu(`${MAC}/festa da vila chamada.aep`, p.chave);
    expect(r).toEqual({ status: 200, corpo: { apagados: 2 } });
    expect(registros.projetos.map((x: { id: string }) => x.id)).toEqual(['recPj3', 'recPj4', 'recPj5', 'recPj6', 'recPj7']);
    expect((await ler(p.chave)).corpo.projetos!.map((x) => x.nome)).not.toContain('FESTA DA VILA CHAMADA');
    // de novo: já não há o que apagar
    expect((await sumiu(`${MAC}/FESTA DA VILA CHAMADA.aep`, p.chave)).corpo).toEqual({ apagados: 0 });
  });

  it('o que sumiu: sem a chave, 401; a revogada, 403; sem .aep, 400; sem a tabela projetos, 503', async () => {
    const { cadastrar, revogar, sumiu, registros } = await preparado();
    expect((await sumiu(`${MAC}/FESTA DA VILA TESTE.aep`)).status).toBe(401);
    const p = await cadastrar();
    expect((await sumiu('', p.chave)).status).toBe(400);
    expect((await sumiu(`${MAC}/FESTA DA VILA TESTE.txt`, p.chave)).status).toBe(400);
    expect((await sumiu({ x: 1 }, p.chave)).status).toBe(400);
    expect(registros.projetos).toHaveLength(7);
    expect((await revogar(p.id)).status).toBe(200);
    expect((await sumiu(`${MAC}/FESTA DA VILA TESTE.aep`, p.chave)).status).toBe(403);
    expect(registros.projetos).toHaveLength(7);
    await parar?.();
    parar = null;
    const semTabela = await preparado({ comProjetos: false });
    const q = await semTabela.cadastrar();
    expect((await semTabela.sumiu(`${MAC}/FESTA DA VILA TESTE.aep`, q.chave)).status).toBe(503);
  });
});
