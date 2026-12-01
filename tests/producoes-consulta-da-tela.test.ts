// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { DA_TELA, criarProducoes } from '../servidor/producoes.mjs';

/* A consulta das Produções da tela (a tela de produções, a busca, o Hoje): quem criou a Produção vem do primeiro envio do
   card ou do Roteiro e do Pedido avulso. Com o OR entre o card e o Roteiro, o SQLite lia os envios todos para cada
   Produção (meio segundo com 600 na tela), e o pedido ia pelo índice do tipo (os pedidos de todas). Cada busca vai pelo
   índice dela; e quem criou continua o mesmo. */

function montado() {
  const db = abrirBanco(':memory:');
  criarProducoes(db);
  return db;
}

describe('a consulta da tela de produções', () => {
  it('não lê os envios nem os eventos inteiros para cada Produção', () => {
    const plano = montado()
      .prepare(`EXPLAIN QUERY PLAN ${DA_TELA} WHERE p.id = ?`)
      .all('x')
      .map((l: { detail: string }) => l.detail);
    expect(plano.filter((d: string) => /^SCAN (e|ev)\b/.test(d))).toEqual([]);
    expect(plano).toContain('SEARCH e USING INDEX envios_card (card_id=?)');
    expect(plano.some((d: string) => /SEARCH ev USING INDEX eventos_producao/.test(d))).toBe(true);
  });

  it('quem criou é quem fez o primeiro envio do card ou do Roteiro; sem envio, quem fez o pedido', () => {
    const db = montado();
    const em = '2026-11-20T12:00:00.000Z';
    const roteiro = db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const id of ['r1', 'r2', 'r3']) roteiro.run(id, 'a@exemplo.com', 'A', '{}', '{}', em, em);
    const envio = db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, em, por_email) VALUES (?, 'ok', ?, ?, ?)");
    // o card c1 recebeu dois roteiros: vale o primeiro envio
    envio.run('r1', 'c1', '2026-11-21T12:00:00.000Z', 'segunda@exemplo.com');
    envio.run('r2', 'c1', '2026-11-20T12:00:00.000Z', 'primeira@exemplo.com');
    // o Roteiro r3 foi enviado sem card
    envio.run('r3', null, em, 'pelo.roteiro@exemplo.com');
    const producao = db.prepare("INSERT INTO producoes (id, claquete, etapa, card_id, roteiro_id, criada_em, atualizada_em) VALUES (?, ?, 'entrada', ?, ?, ?, ?)");
    producao.run('p1', 'Um', 'c1', null, em, em);
    producao.run('p2', 'Dois', null, 'r3', em, em);
    producao.run('p3', 'Três', null, null, em, em);
    db.prepare("INSERT INTO eventos (id, producao_id, tipo, campo, quem_id, quando, anotado_em) VALUES ('e1', 'p3', 'pedido', 'criado', 'pediu@exemplo.com', ?, ?)").run(em, em);
    const quem = (id: string) => db.prepare(`${DA_TELA} WHERE p.id = ?`).get(id).criada_por;
    expect([quem('p1'), quem('p2'), quem('p3')]).toEqual(['primeira@exemplo.com', 'pelo.roteiro@exemplo.com', 'pediu@exemplo.com']);
  });
});
