// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
import { porProducoes } from './fixtures/producoes-falsas';
import { darPapel } from './fixtures/papeis';

/* As transformações pela API (#407): a Pauta traz, em cada Produção da claquete, as versões montadas e as artes de cada
   versão (a arte que diz a versão, pronta ou não); o editor marca e desmarca a versão como montada (por Produção e
   versão, no SQLite do PROMeiro) e a editada da posição acompanha: só editada com todas as versões montadas, editando
   enquanto falta alguma. Quem monta a pauta também marca; quem não edita nem monta é recusado. Nada vai ao Trello nem
   ao Teable. Claquetes e nomes fictícios. */

const ENV = { CADASTRO_ADMINS: 'chefe@empresa.com', ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
const NOMES = { EDICAO_producao: 'pauta_pg' };
const CLAQUETE = 'Festa do Bairro(Prologo)26/11 (AH)';
const DIA = '2026-11-24';

function linha(id: string, claquete: string, quem: string, dia: string) {
  const sp = (d: string, h: string) => new Date(`${d}T${h}:00-03:00`).toISOString();
  return { id, fields: { claquete, key: claquete.toUpperCase(), editor: { id: `rec${quem.replace(/\W/g, '')}`, title: quem }, data: sp(dia, '00:00'), expediente_inicio: sp(dia, '14:00'), expediente_fim: sp(dia, '22:00'), anotacao: null, alterado_em: '2026-11-24T12:00:00.000Z' } };
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

type Banco = { prepare: (sql: string) => { run: (...v: unknown[]) => unknown; all: (...v: unknown[]) => unknown[]; get: (...v: unknown[]) => unknown } };

async function comServidor() {
  const db = abrirBanco(':memory:') as Banco;
  const teable = teableFalso(NOMES, { registros: { EDICAO_producao: [linha('recT1', CLAQUETE, 'Carla Noite', DIA), linha('recT2', 'Show da Tarde 25/11', 'Beto Tarde', DIA)] } });
  const app = criarApp({ db, env: ENV, buscarNoTeable: teable, abrirPg: teable.abrirPg });
  await app.tabelasProntas;
  const [festa, show] = porProducoes(db, ['Festa do Bairro(Prologo)26/11', 'Show da Tarde 25/11'], { perto: DIA, etapa: 'produzindo' });
  db.prepare('UPDATE producoes SET artes = ?, artes_marcadas = ? WHERE id = ?').run(JSON.stringify(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE', 'LOGO']), JSON.stringify(['VEJA EM EXEMPLO.COM/BBB AMANHÃ']), festa);
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const como = (email: string) => (caminho: string, init: RequestInit = {}) => fetch(base + caminho, { ...init, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' } });
  return { db, festa, show, carla: como('carla@empresa.com'), cora: como('cora@empresa.com'), dora: como('dora@empresa.com') };
}

type ProducaoLida = { id: string; montadas?: string[]; artesPorVersao?: Record<string, { artes: number; prontas: number }> };
const daFesta = async (pedir: (c: string) => Promise<Response>) => {
  const s = (await (await pedir(`/api/pauta/semana?inicio=${DIA}`)).json()) as { linhas: { id: string; editada?: true; editando?: true; producoes?: ProducaoLida[] }[] };
  const l = s.linhas.find((x) => x.id === 'recT1')!;
  return { linha: l, producao: l.producoes![0] };
};

describe('as versões da claquete na Pauta (#407)', () => {
  it('cada Produção traz as artes de cada versão (a que diz a versão, pronta ou não) e nenhuma montada', async () => {
    const { carla } = await comServidor();
    const { producao } = await daFesta(carla);
    expect(producao.artesPorVersao).toEqual({ A: { artes: 1, prontas: 1 }, H: { artes: 1, prontas: 0 }, comum: { artes: 1, prontas: 0 } });
    expect(producao.montadas).toBeUndefined();
  });

  it('o editor marca e desmarca a versão; a editada da posição só vem com todas montadas, editando enquanto falta alguma', async () => {
    const { db, festa, carla } = await comServidor();
    darPapel(db, 'carla@empresa.com', 'editor');
    const marcar = (versao: string, montada: boolean, extra: Record<string, unknown> = {}) => carla('/api/pauta/versao', { method: 'POST', body: JSON.stringify({ producao: festa, versao, montada, dia: DIA, claquete: CLAQUETE, versoes: ['A', 'H'], ...extra }) });
    const r = await marcar('A', true);
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true, antes: false, edicaoAntes: 'entrada', edicao: 'editando', montadas: ['A'] });
    let lida = await daFesta(carla);
    expect(lida.producao.montadas).toEqual(['A']);
    expect(lida.linha).toMatchObject({ editando: true });
    expect(await (await marcar('H', true)).json()).toMatchObject({ edicaoAntes: 'editando', edicao: 'editada', montadas: ['A', 'H'] });
    lida = await daFesta(carla);
    expect(lida.linha).toMatchObject({ editada: true });
    expect(lida.linha.editando).toBeUndefined();
    // desmarcar uma: volta a editando
    expect(await (await marcar('H', false)).json()).toMatchObject({ antes: true, edicao: 'editando', montadas: ['A'] });
    // o desfazer devolve o estado de antes da posição
    expect(await (await marcar('A', false, { edicao: 'entrada' })).json()).toMatchObject({ edicao: 'entrada', montadas: [] });
    expect(db.prepare('SELECT * FROM editadas').all()).toEqual([]);
    expect(db.prepare('SELECT * FROM versoes_montadas').all()).toEqual([]);
    // a linha do tempo da Produção conta a editada da posição, como no card (#233)
    const eventos = db.prepare("SELECT antes, depois FROM eventos WHERE producao_id = ? AND tipo = 'editada' ORDER BY rowid").all(festa);
    expect(eventos).toEqual([
      { antes: 'entrada', depois: 'editando' },
      { antes: 'editando', depois: 'editada' },
      { antes: 'editada', depois: 'editando' },
      { antes: 'editando', depois: 'entrada' },
    ]);
  });

  it('a linha do tempo ganha um item por letra, e o desfazer aponta para o que ele desfaz', async () => {
    const { db, festa, carla } = await comServidor();
    darPapel(db, 'carla@empresa.com', 'editor');
    const marcar = (versao: string, montada: boolean, extra: Record<string, unknown> = {}) => carla('/api/pauta/versao', { method: 'POST', body: JSON.stringify({ producao: festa, versao, montada, dia: DIA, claquete: CLAQUETE, versoes: ['A', 'H'], ...extra }) });
    await marcar('A', true);
    const r = (await (await marcar('H', true)).json()) as { edicaoAntes: string };
    // o desfazer da H
    await marcar('H', false, { edicao: r.edicaoAntes });
    const eventos = db.prepare("SELECT id, campo, antes, depois, desfaz FROM eventos WHERE producao_id = ? AND tipo = 'versao-montada' ORDER BY quando, rowid").all(festa) as { id: string; campo: string; antes: string | null; depois: string | null; desfaz: string | null }[];
    expect(eventos.map((e) => [e.campo, e.antes, e.depois])).toEqual([
      ['A', null, 'montada'],
      ['H', null, 'montada'],
      ['H', 'montada', null],
    ]);
    expect(eventos[2].desfaz).toBe(eventos[1].id);
    expect(eventos[0].desfaz).toBeNull();
    // marcar de novo a que já está montada não vira evento
    await marcar('A', true);
    expect(db.prepare("SELECT COUNT(*) AS n FROM eventos WHERE producao_id = ? AND tipo = 'versao-montada'").get(festa)).toMatchObject({ n: 3 });
  });

  it('o "Entregar" do card monta todas as versões; o "Desmarcar editada" desmarca todas', async () => {
    const { db, festa, carla } = await comServidor();
    darPapel(db, 'carla@empresa.com', 'editor');
    const edicao = (estado: string) => carla('/api/pauta/editada', { method: 'POST', body: JSON.stringify({ producao: festa, dia: DIA, claquete: CLAQUETE, estado, versoes: ['A', 'H'] }) });
    await carla('/api/pauta/versao', { method: 'POST', body: JSON.stringify({ producao: festa, versao: 'A', montada: true, dia: DIA, claquete: CLAQUETE, versoes: ['A', 'H'] }) });
    expect(await (await edicao('editada')).json()).toMatchObject({ ok: true, antes: 'editando', montadas: ['A', 'H'] });
    let lida = await daFesta(carla);
    expect(lida.producao.montadas).toEqual(['A', 'H']);
    expect(lida.linha).toMatchObject({ editada: true });
    expect(await (await edicao('entrada')).json()).toMatchObject({ antes: 'editada', montadas: [] });
    lida = await daFesta(carla);
    expect(lida.producao.montadas).toBeUndefined();
    // um item por letra que mudou: a A já estava montada
    const porLetra = db.prepare("SELECT campo, depois FROM eventos WHERE producao_id = ? AND tipo = 'versao-montada' ORDER BY quando, rowid").all(festa) as { campo: string; depois: string | null }[];
    expect(porLetra.map((e) => `${e.campo}:${e.depois ?? '-'}`)).toEqual(['A:montada', 'H:montada', 'A:-', 'H:-']);
    // sem as versões (a claquete sem código), o Entregar continua como antes
    expect(await (await carla('/api/pauta/editada', { method: 'POST', body: JSON.stringify({ producao: festa, dia: DIA, claquete: CLAQUETE, estado: 'editada' }) })).json()).not.toHaveProperty('montadas');
  });

  it('#418: o desfazer do "Entregar" devolve cada letra como estava; o do "Desmarcar editada" também', async () => {
    const { db, festa, carla } = await comServidor();
    darPapel(db, 'carla@empresa.com', 'editor');
    const edicao = (estado: string, extra: Record<string, unknown> = {}) => carla('/api/pauta/editada', { method: 'POST', body: JSON.stringify({ producao: festa, dia: DIA, claquete: CLAQUETE, estado, versoes: ['A', 'H'], ...extra }) });
    await carla('/api/pauta/versao', { method: 'POST', body: JSON.stringify({ producao: festa, versao: 'A', montada: true, dia: DIA, claquete: CLAQUETE, versoes: ['A', 'H'] }) });
    // o Entregar monta só a que faltava, e diz qual
    const entregue = (await (await edicao('editada')).json()) as { antes: string; mudaram: string[]; montadas: string[] };
    expect(entregue).toMatchObject({ antes: 'editando', mudaram: ['H'], montadas: ['A', 'H'] });
    // o desfazer volta à edição de antes e desmarca só a H: a A já estava montada antes do Entregar
    expect(await (await edicao(entregue.antes, { versoes: entregue.mudaram, desfazer: true })).json()).toMatchObject({ antes: 'editada', mudaram: ['H'], montadas: ['A'] });
    let lida = await daFesta(carla);
    expect(lida.producao.montadas).toEqual(['A']);
    expect(lida.linha).toMatchObject({ editando: true });
    // a linha do tempo: a H montada pelo Entregar e o desfazer dela, que aponta para ele; a A fica como estava
    const eventos = () => db.prepare("SELECT id, campo, antes, depois, desfaz FROM eventos WHERE producao_id = ? AND tipo = 'versao-montada' ORDER BY quando, rowid").all(festa) as { id: string; campo: string; antes: string | null; depois: string | null; desfaz: string | null }[];
    let evs = eventos();
    expect(evs.map((e) => [e.campo, e.antes, e.depois])).toEqual([
      ['A', null, 'montada'],
      ['H', null, 'montada'],
      ['H', 'montada', null],
    ]);
    expect(evs[2].desfaz).toBe(evs[1].id);
    // o "Desmarcar editada" (depois de entregar de novo) desmarca as duas; o desfazer devolve as duas
    await edicao('editada');
    const desmarcada = (await (await edicao('entrada')).json()) as { antes: string; mudaram: string[] };
    expect(desmarcada).toMatchObject({ antes: 'editada', mudaram: ['A', 'H'] });
    expect(await (await edicao(desmarcada.antes, { versoes: desmarcada.mudaram, desfazer: true })).json()).toMatchObject({ montadas: ['A', 'H'] });
    lida = await daFesta(carla);
    expect(lida.linha).toMatchObject({ editada: true });
    evs = eventos();
    expect(evs.slice(-2).map((e) => [e.campo, e.depois, !!e.desfaz])).toEqual([
      ['A', 'montada', true],
      ['H', 'montada', true],
    ]);
  });

  it('a versão montada é da Produção: a claquete que volta em outro dia continua com ela', async () => {
    const { db, festa, carla } = await comServidor();
    darPapel(db, 'carla@empresa.com', 'editor');
    await carla('/api/pauta/versao', { method: 'POST', body: JSON.stringify({ producao: festa, versao: 'H', montada: true, dia: '2026-11-23', claquete: CLAQUETE, versoes: ['A', 'H'] }) });
    expect((await daFesta(carla)).producao.montadas).toEqual(['H']);
  });

  it('quem monta a pauta também marca; quem não edita nem monta é recusado; o pedido torto não passa', async () => {
    const { db, festa, cora, dora, carla } = await comServidor();
    darPapel(db, 'cora@empresa.com', 'produtor-edicao');
    darPapel(db, 'dora@empresa.com', 'designer');
    darPapel(db, 'carla@empresa.com', 'editor');
    const corpo = (extra: Record<string, unknown> = {}) => ({ method: 'POST', body: JSON.stringify({ producao: festa, versao: 'A', montada: true, dia: DIA, claquete: CLAQUETE, versoes: ['A', 'H'], ...extra }) });
    expect((await dora('/api/pauta/versao', corpo())).status).toBe(403);
    expect((await cora('/api/pauta/versao', corpo())).status).toBe(200);
    expect((await carla('/api/pauta/versao', corpo({ versao: 'X' }))).status).toBe(400);
    expect((await carla('/api/pauta/versao', corpo({ versao: 'N' }))).status).toBe(400);
    expect((await carla('/api/pauta/versao', corpo({ producao: 'nao-existe' }))).status).toBe(404);
    expect((await carla('/api/pauta/versao', { method: 'GET' })).status).toBe(405);
  });
});
