// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';

/* A Agenda da Fila mostra todas as Produções (GET /api/producoes/agenda), não só os cards que o PROMeiro criou: só as
   das datas pedidas, pela regra de data de cada modo, de todas as praças, como a tela Produções. Nomes e claquetes inventados. */

const CHEFE = 'chefe@empresa.com';
const ANA = 'ana@empresa.com';

type Db = ReturnType<typeof abrirBanco>;
let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

function producao(db: Db, id: string, c: Record<string, unknown> = {}) {
  const l = { claquete: `Show ${id}`, praca: 'RJ', etapa: 'entrada', designers: '[]', artes: '[]', criada_em: '2026-12-01T12:00:00.000Z', atualizada_em: '2026-12-01T12:00:00.000Z', ...c };
  const colunas = Object.keys(l);
  db.prepare(`INSERT INTO producoes (id, ${colunas.join(', ')}) VALUES (?, ${colunas.map(() => '?').join(', ')})`).run(id, ...Object.values(l));
}

async function comServidor(db: Db) {
  const app = criarApp({ db, env: { CADASTRO_ADMINS: CHEFE } });
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  return (consulta: string, quem = CHEFE) => fetch(`${base}/api/producoes/agenda?${consulta}`, { headers: { 'cf-access-authenticated-user-email': quem } });
}

type Resposta = { ha: boolean; cards: { roteiro: string | null; andamento: { status: string[]; designers: string[]; card: { id: string; claquete: string; praca: string } } }[] };
const ids = async (r: Response) => ((await r.json()) as Resposta).cards.map((c) => c.andamento.card.id).sort();
const SEMANA = 'de=2026-12-07&ate=2026-12-13';

function exemplos(db: Db) {
  producao(db, 'exibeNaSemana', { exibicao_em: '2026-12-09' });
  producao(db, 'exibeFora', { exibicao_em: '2026-12-20' });
  producao(db, 'exibePelaClaquete', { claquete: 'Festa na Praça 10/12', entrada_em: '2026-11-30T12:00:00.000Z' });
  producao(db, 'semData', { claquete: 'VT Institucional' });
  producao(db, 'entrouNaSemana', { claquete: 'VT de Entrada', entrada_em: '2026-12-08T12:00:00.000Z' });
  producao(db, 'entregueNaSemana', { etapa: 'entregue', entrega_em: '2026-12-11T12:00:00.000Z', exibicao_em: '2026-12-25' });
  producao(db, 'comPrazo', { claquete: 'VT com Prazo', prazo_em: '2026-12-12T15:00:00-03:00', exibicao_em: '2026-12-30' });
  producao(db, 'arquivada', { exibicao_em: '2026-12-09', arquivada: 1 });
  producao(db, 'apagada', { exibicao_em: '2026-12-09', apagada: '{}' });
}

describe('GET /api/producoes/agenda', () => {
  it('por exibição, as da semana (também a data da claquete) e as abertas sem data', async () => {
    const db = abrirBanco(':memory:');
    const pedir = await comServidor(db);
    exemplos(db);
    expect(await ids(await pedir(`${SEMANA}&criterio=exibicao`))).toEqual(['entrouNaSemana', 'exibeNaSemana', 'exibePelaClaquete', 'semData'].sort());
  });

  it('por entrada, o dia em que entrou', async () => {
    const db = abrirBanco(':memory:');
    const pedir = await comServidor(db);
    producao(db, 'entrouNaSemana', { entrada_em: '2026-12-08T12:00:00.000Z' });
    producao(db, 'entrouAntes', { entrada_em: '2026-12-01T12:00:00.000Z' });
    producao(db, 'semEntrada');
    producao(db, 'velhaSemEntrada', { etapa: 'entregue', entrega_em: '2026-01-05T12:00:00.000Z' });
    expect(await ids(await pedir(`${SEMANA}&criterio=entrada`))).toEqual(['entrouNaSemana', 'semEntrada']);
  });

  it('por entrega, a entrega; sem ela, o prazo; sem os dois, a exibição', async () => {
    const db = abrirBanco(':memory:');
    const pedir = await comServidor(db);
    exemplos(db);
    const r = await ids(await pedir(`${SEMANA}&criterio=entrega`));
    expect(r).toEqual(['comPrazo', 'entregueNaSemana', 'exibeNaSemana', 'exibePelaClaquete', 'entrouNaSemana', 'semData'].sort());
  });

  it('traz a etapa, os designers, o roteiro ligado e diz se há Produção', async () => {
    const db = abrirBanco(':memory:');
    const pedir = await comServidor(db);
    expect((await (await pedir(`${SEMANA}&criterio=exibicao`)).json()) as Resposta).toEqual({ ha: false, cards: [] });
    db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, criado_em, atualizado_em) VALUES ('rot1', ?, 'Ana', 1, '{}', '{}', '2026-12-01', '2026-12-01')").run(ANA);
    producao(db, 'p1', { exibicao_em: '2026-12-09', etapa: 'produzindo', designers: '["Designer Um"]', roteiro_id: 'rot1' });
    const r = (await (await pedir(`${SEMANA}&criterio=exibicao`)).json()) as Resposta;
    expect(r.ha).toBe(true);
    expect(r.cards).toHaveLength(1);
    expect(r.cards[0]).toMatchObject({ roteiro: 'rot1', andamento: { status: ['PRODUZINDO'], designers: ['Designer Um'], card: { id: 'p1', praca: 'RJ' } } });
  });

  it('quem tem praça própria vê todas, como na tela Produções dela', async () => {
    const db = abrirBanco(':memory:');
    const pedir = await comServidor(db);
    producao(db, 'doRio', { exibicao_em: '2026-12-09', praca: 'RJ' });
    producao(db, 'deSaoPaulo', { exibicao_em: '2026-12-09', praca: 'SP' });
    db.prepare('INSERT INTO usuarios (email, nome, visto_em, papel, ok_por, ok_em, pracas) VALUES (?, ?, ?, ?, ?, ?, ?)').run(ANA, 'Ana', '2026-12-01', 'designer', CHEFE, '2026-12-01', '["SP"]');
    expect(await ids(await pedir(`${SEMANA}&criterio=exibicao`, ANA))).toEqual(['deSaoPaulo', 'doRio']);
  });

  it('recusa o pedido sem datas, a data impossível, o período longo demais e o critério desconhecido', async () => {
    const pedir = await comServidor(abrirBanco(':memory:'));
    for (const q of ['criterio=exibicao', 'de=2026-12-01&ate=2027-03-01&criterio=exibicao', `${SEMANA}&criterio=outro`, 'de=2026-13-45&ate=2026-12-13&criterio=exibicao', 'de=2026-12-07&ate=2026-13-45&criterio=exibicao', 'de=2026-02-30&ate=2026-03-05&criterio=exibicao']) expect((await pedir(q)).status).toBe(400);
  });
});
