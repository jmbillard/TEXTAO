// @vitest-environment node
import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './fixtures/teable-falso.mjs';
import { etapaDoCard } from '../src/ui/fila';
import type { Andamento } from '../src/dados/armazenamento';

/* #352: com o aviso do Trello ligado (TRELLO_AVISO), o andamento da Fila, da Agenda e da revisão (o /api/andamento)
   vem das Produções do PROMeiro, ao vivo; a produção da arte no Teable fica só de reserva, para o enviado que ainda não
   tem Produção. Numa base de exemplo (a produção da arte de mentira, que a carga transforma em Produções), a leitura
   antiga (o aviso desligado) e a nova mostram o mesmo nos casos normais. Depois, a nova acompanha a Produção na hora,
   também com o Teable fora, e o acervo dispara pela Produção. Ids, nomes e claquetes inventados. */

const CHEFE = 'chefe@empresa.com';
const ENV = { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
const NOMES = { ARTE_producao: 'arte_producao_pg' };
const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const registro = (id: string, fields: Record<string, unknown>) => ({ id, fields });
const recente = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();

/** A base de exemplo: um caso de cada etapa e marcador, mais o enviado sem card (o upload antigo). */
function producaoDaArte() {
  return [
    registro('recProduzindo', { card_ID: card(1), claquete: 'Show da Noite 20/11 SP', status: '["PRODUZINDO"]', designers: '["Designer Um"]', data_entrada: recente(3), artes: 'HOJE\nAMANHÃ', entregue: false }),
    registro('recEntregue', { card_ID: card(2), claquete: 'Festa na Praça 19/11', status: '["FINALIZADO"]', designers: '["Designer Dois"]', data_entrada: recente(4), data_entrega: recente(1), artes: 'SÁBADO', entregue: true }),
    registro('recAprovacao', { card_ID: card(3), claquete: 'Cozinha de Vó 18/11', status: '["PRODUZINDO","EM APROVAÇÃO"]', designers: '["Designer Um"]', data_entrada: recente(5), artes: 'HOJE (RDP) | HOJE (CRT) | DOMINGO', entregue: false }),
    registro('recEntrada', { card_ID: card(4), claquete: 'Novela Sinfonia 22/11', status: '[]', designers: null, data_entrada: recente(2), artes: '', entregue: false }),
    registro('recCaiu', { card_ID: card(5), claquete: 'Jogo Fictício 23/11', status: '["CAIU"]', designers: '["Designer Dois"]', data_entrada: recente(6), artes: 'AO VIVO', entregue: false }),
    registro('recMaterial', { card_ID: card(6), claquete: 'Série Fictícia 24/11', status: '["PRODUZINDO","AGUARDANDO MATERIAL"]', designers: '["Designer Um","Designer Dois"]', data_entrada: recente(2), artes: 'ESTREIA', entregue: false }),
    // o enviado sem card: a produção da arte acha pela claquete (últimos 30 dias)
    registro('recSemCard', { card_ID: card(7), claquete: 'Revista Fictícia 25/11', status: '["PRODUZINDO"]', designers: '["Designer Um"]', data_entrada: recente(1), artes: 'CAPA', entregue: false }),
  ];
}
const ROTEIROS: [string, string | null, string][] = [
  ['rotProduzindo', card(1), 'Show da Noite 20/11 SP'],
  ['rotEntregue', card(2), 'Festa na Praça 19/11'],
  ['rotAprovacao', card(3), 'Cozinha de Vó 18/11'],
  ['rotEntrada', card(4), 'Novela Sinfonia 22/11'],
  ['rotCaiu', card(5), 'Jogo Fictício 23/11'],
  ['rotMaterial', card(6), 'Série Fictícia 24/11'],
  ['rotSemCard', null, 'Revista Fictícia 25/11'],
  // o card que não está em lugar nenhum: sem andamento, nas duas leituras
  ['rotSumido', card(9), 'Programa Sumido 26/11'],
];

type Db = { prepare: (s: string) => { run: (...a: unknown[]) => unknown; get: (...a: unknown[]) => unknown } };
function enviados(db: Db) {
  const em = recente(7);
  for (const [id, c, claquete] of ROTEIROS) {
    db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, criado_em, atualizado_em) VALUES (?, ?, ?, 1, ?, ?, ?, ?)').run(id, 'ana@empresa.com', 'Ana', JSON.stringify({ claquete, praca: 'SP' }), '{}', em, em);
    db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, em, artes_novas, atracao) VALUES (?, 'enviado', ?, ?, ?, ?)").run(id, c, em, JSON.stringify([{ texto: 'HOJE' }]), 'Atração Fictícia');
  }
}

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

async function comServidor({ db, aviso, registros = { ARTE_producao: producaoDaArte() }, acervo }: { db: Db; aviso: boolean; registros?: Record<string, ReturnType<typeof registro>[]>; acervo?: unknown }) {
  await parar?.();
  const teable = teableFalso(NOMES, { registros });
  const env = { ...ENV, ...(aviso ? { TRELLO_AVISO: '1' } : {}) };
  const app = criarApp({ db, env, buscarNoTeable: teable, abrirPg: teable.abrirPg, ...(acervo ? { acervo } : {}) });
  await app.releituraPronta;
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const andamento = async () => {
    const r = await fetch(`${base}/api/andamento`, { headers: { 'cf-access-authenticated-user-email': CHEFE } });
    expect(r.status).toBe(200);
    return (await r.json()) as Record<string, Andamento>;
  };
  return { app, teable, andamento };
}

/** O que a Fila, a Agenda e a revisão mostram de um andamento: a etapa do card, quem faz, as datas, o nome e as artes. */
const naTela = (a: Andamento | undefined) =>
  a && {
    etapa: etapaDoCard(a),
    designers: a.designers,
    entrega: a.entrega,
    entrada: a.entrada ?? null,
    claquete: a.claquete,
    artes: a.artes,
    producao: !!a.producao,
  };
const tudoNaTela = (r: Record<string, Andamento>) => Object.fromEntries(ROTEIROS.map(([id]) => [id, naTela(r[id])]));

describe('o andamento pelas Produções (#352)', () => {
  it('a base de exemplo: a leitura antiga (aviso desligado) e a nova (aviso ligado) mostram o mesmo', async () => {
    const db = abrirBanco(':memory:') as Db;
    enviados(db);
    const base = producaoDaArte();
    const antiga = await (await comServidor({ db, aviso: false, registros: { ARTE_producao: base } })).andamento();
    const nova = await (await comServidor({ db, aviso: true, registros: { ARTE_producao: structuredClone(base) } })).andamento();
    expect(tudoNaTela(nova)).toEqual(tudoNaTela(antiga));
    // e a base cobre os casos: cada etapa da tela, o sem card pela reserva e o sumido sem nada
    expect(Object.fromEntries(Object.entries(tudoNaTela(nova)).map(([id, x]) => [id, x ? x.etapa : 'sem andamento']))).toEqual({
      rotProduzindo: 'produzindo',
      rotEntregue: 'entregue',
      rotAprovacao: 'aprovacao',
      rotEntrada: null,
      rotCaiu: 'caiu',
      rotMaterial: 'produzindo',
      rotSemCard: 'produzindo',
      rotSumido: 'sem andamento',
    });
    expect(nova.rotAprovacao.artes).toBe(2);
    expect(nova.rotMaterial.designers).toEqual(['Designer Um', 'Designer Dois']);
  });

  it('com o aviso ligado, a Produção que muda aparece na próxima leitura (sem os 30 s), e o Teable só é lido para a reserva', async () => {
    const db = abrirBanco(':memory:') as Db;
    enviados(db);
    const { andamento, teable } = await comServidor({ db, aviso: true });
    await andamento();
    const id = (db.prepare('SELECT id FROM producoes WHERE card_id = ?').get(card(1)) as { id: string }).id;
    db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ?, designers = ? WHERE id = ?").run('2026-11-30T18:00:00.000Z', '["Designer Três"]', id);
    const depois = await andamento();
    expect(naTela(depois.rotProduzindo)).toMatchObject({ etapa: 'entregue', designers: ['Designer Três'], entrega: '2026-11-30T18:00:00.000Z' });
    // a produção da arte no Teable fora do ar: o que vem das Produções continua
    teable.estado.fora = true;
    db.prepare("UPDATE producoes SET etapa = 'produzindo', etiquetas_trello = '[\"EM APROVAÇÃO\"]' WHERE id = ?").run(id);
    const semTeable = await andamento();
    expect(etapaDoCard(semTeable.rotProduzindo)).toBe('aprovacao');
    expect(etapaDoCard(semTeable.rotEntregue)).toBe('entregue');
  });

  it('com o aviso desligado, o caminho antigo: a mudança só na Produção não aparece, e o Teable fora não dá andamento', async () => {
    const db = abrirBanco(':memory:') as Db;
    enviados(db);
    const { andamento, teable } = await comServidor({ db, aviso: false });
    await andamento();
    db.prepare("UPDATE producoes SET etapa = 'entregue' WHERE card_id = ?").run(card(1));
    expect(etapaDoCard((await andamento()).rotProduzindo)).toBe('produzindo');
    teable.estado.fora = true;
    const r = await comServidor({ db, aviso: false, registros: { ARTE_producao: producaoDaArte() } });
    r.teable.estado.fora = true;
    const fora = await r.andamento();
    expect(fora.rotProduzindo?.status ?? []).toEqual([]);
  });

  it('com o aviso ligado, o acervo dispara pela Produção que ficou Entregue, sem esperar a agenda', async () => {
    const db = abrirBanco(':memory:') as Db;
    enviados(db);
    db.prepare('UPDATE envios SET acervo_em = ?').run(recente(0));
    db.prepare('UPDATE envios SET acervo_em = NULL WHERE roteiro_id = ?').run('rotProduzindo');
    const registrados: { card: string }[] = [];
    const acervo = { ligado: true, grava: true, registrar: async (x: { card: string }) => (registrados.push(x), 1) };
    const { app } = await comServidor({ db, aviso: true, acervo });
    app.mudancas.olhar();
    await new Promise((ok) => setTimeout(ok, 30));
    expect(registrados).toEqual([]);
    db.prepare("UPDATE producoes SET etapa = 'entregue' WHERE card_id = ?").run(card(1));
    app.mudancas.olhar();
    await new Promise((ok) => setTimeout(ok, 30));
    expect(registrados.map((r) => r.card)).toEqual([card(1)]);
    expect((db.prepare('SELECT acervo_em FROM envios WHERE roteiro_id = ?').get('rotProduzindo') as { acervo_em: string | null }).acervo_em).not.toBeNull();
  });
});
