// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
// @ts-expect-error módulo JS sem tipos
import { criarClaquetes } from '../servidor/claquetes.mjs';

/* #497: o `acertar` das Claquetes roda antes de cada leitura; sem escrita no banco desde o último acerto, ele não refaz
   a volta (o resultado seria o mesmo). Toda escrita (inclusive a que volta atrás) faz acertar de novo. Dados fictícios. */

function banco() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE roteiros (id TEXT PRIMARY KEY, meta TEXT, criado_em TEXT, escrito_de TEXT, versoes_lidas TEXT);
    CREATE TABLE envios (id INTEGER PRIMARY KEY, roteiro_id TEXT, card_id TEXT);
    CREATE TABLE producoes (id TEXT PRIMARY KEY, claquete TEXT, praca TEXT, roteiro_id TEXT, card_id TEXT, entrada_em TEXT, criada_em TEXT, apagada TEXT);`);
  const claquetes = criarClaquetes(db);
  const roteiro = (id: string, claquete: string, quando = '2026-11-01T12:00:00Z') =>
    db.prepare('INSERT INTO roteiros (id, meta, criado_em, versoes_lidas) VALUES (?, ?, ?, ?)').run(id, JSON.stringify({ claquete }), quando, '[]');
  const producao = (id: string, claquete: string, roteiroId: string | null) =>
    db.prepare('INSERT INTO producoes (id, claquete, praca, roteiro_id, card_id, entrada_em, criada_em) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, claquete, '', roteiroId, `card-${id}`, '2026-11-02T12:00:00Z', '2026-11-02T12:00:00Z');
  const daProducao = (id: string) => (db.prepare('SELECT claquete_id FROM producoes WHERE id = ?').get(id) as { claquete_id: string | null }).claquete_id;
  const doRoteiro = (id: string) => (db.prepare('SELECT claquete_id FROM roteiros WHERE id = ?').get(id) as { claquete_id: string | null }).claquete_id;
  return { db, claquetes, roteiro, producao, daProducao, doRoteiro };
}

describe('o acertar das Claquetes só refaz quando o banco mudou', () => {
  it('a escrita nova depois de um acerto entra na Claquete na leitura seguinte', () => {
    const b = banco();
    b.roteiro('r1', 'Show Fictício 3/11');
    b.claquetes.acertar();
    const c1 = b.doRoteiro('r1');
    expect(c1).toBeTruthy();
    // nada mudou: a mesma Claquete
    b.claquetes.acertar();
    expect(b.doRoteiro('r1')).toBe(c1);
    // a Produção nova do roteiro entra na Claquete dele
    b.producao('p1', 'Show Fictício 3/11', 'r1');
    b.claquetes.acertar();
    expect(b.daProducao('p1')).toBe(c1);
  });

  it('o roteiro desencontrado (ligado depois a outra Produção) volta a ser acertado', () => {
    const b = banco();
    b.producao('p1', 'Festa Fictícia 4/11', null);
    b.roteiro('r1', 'Outro Nome Fictício 4/11');
    b.claquetes.acertar();
    expect(b.doRoteiro('r1')).not.toBe(b.daProducao('p1'));
    b.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE id = ?').run('r1', 'p1');
    b.claquetes.acertar();
    expect(b.doRoteiro('r1')).toBe(b.daProducao('p1'));
  });

  it('dentro de uma transação acerta sempre, e a que volta atrás não deixa o acerto marcado', () => {
    const b = banco();
    b.claquetes.acertar();
    b.db.exec('BEGIN');
    b.roteiro('r1', 'Show Fictício 5/11');
    b.claquetes.acertar();
    expect(b.doRoteiro('r1')).toBeTruthy();
    b.db.exec('ROLLBACK');
    b.roteiro('r2', 'Show Fictício 6/11');
    b.claquetes.acertar();
    expect(b.doRoteiro('r2')).toBeTruthy();
  });
});
