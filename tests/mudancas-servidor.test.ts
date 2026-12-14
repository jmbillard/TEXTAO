// @vitest-environment node
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import WebSocket from 'ws';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { IDS_POR_AVISO, criarMudancas } from '../servidor/mudancas.mjs';

/* #344: o canal único das telas ao vivo. Os gatilhos do SQLite anotam a Produção, o Roteiro e a campanha que mudam de
   verdade (de qualquer origem); o servidor avisa as telas abertas com o evento "mudou", com os ids. O que só confere
   (o checklist visto, a hora) e o texto do roteiro (que tem a edição simultânea) não contam. */

type Banco = {
  exec: (s: string) => void;
  prepare: (s: string) => { run: (...a: unknown[]) => unknown };
};

function banco() {
  const db = new DatabaseSync(':memory:') as Banco;
  db.exec(`CREATE TABLE producoes (id TEXT PRIMARY KEY, claquete TEXT, etapa TEXT, artes_marcadas TEXT, checklist_visto TEXT, atualizada_em TEXT);
           CREATE TABLE eventos (id TEXT PRIMARY KEY, producao_id TEXT, tipo TEXT);
           CREATE TABLE roteiros (id TEXT PRIMARY KEY, meta TEXT, doc TEXT, atualizado_em TEXT);
           CREATE TABLE campanhas (id TEXT PRIMARY KEY, nome TEXT, mexida_em TEXT);
           CREATE TABLE campanhas_producoes (campanha_id TEXT, producao_id TEXT);`);
  return db;
}

describe('as mudanças do banco (#344)', () => {
  it('anota a Produção, o Roteiro e a campanha que mudam, com os ids agrupados', () => {
    const db = banco();
    db.prepare("INSERT INTO producoes (id, claquete, etapa) VALUES ('p1', 'Show 01/12', 'entrada'), ('p2', 'Festa 02/12', 'entrada')").run();
    db.prepare("INSERT INTO roteiros (id, meta, doc) VALUES ('r1', '{}', '{}')").run();
    const m = criarMudancas(db);
    expect(m.novas()).toBeNull();
    db.prepare("UPDATE producoes SET etapa = 'produzindo' WHERE id = 'p1'").run();
    db.prepare("INSERT INTO eventos (id, producao_id, tipo) VALUES ('e1', 'p2', 'arte-marcada')").run();
    db.prepare('UPDATE roteiros SET meta = \'{"claquete":"x"}\' WHERE id = \'r1\'').run();
    db.prepare("INSERT INTO campanhas (id, nome) VALUES ('c1', 'Verão')").run();
    db.prepare("INSERT INTO campanhas_producoes VALUES ('c1', 'p1')").run();
    const aviso = m.novas();
    expect(aviso).toMatchObject({
      producoes: ['p1', 'p2'],
      roteiros: ['r1'],
      campanhas: ['c1'],
    });
    expect(aviso.versao).toBe(m.versao());
    expect(m.novas()).toBeNull();
  });

  it('o que não muda de verdade não conta: a mesma linha regravada, o checklist visto, a hora, o texto do roteiro', () => {
    const db = banco();
    db.prepare("INSERT INTO producoes (id, claquete, etapa) VALUES ('p1', 'Show 01/12', 'entrada')").run();
    db.prepare("INSERT INTO roteiros (id, meta, doc) VALUES ('r1', '{}', '{}')").run();
    const m = criarMudancas(db);
    db.prepare("UPDATE producoes SET claquete = 'Show 01/12', etapa = 'entrada' WHERE id = 'p1'").run();
    db.prepare("UPDATE producoes SET checklist_visto = '2026-12-01', atualizada_em = '2026-12-01' WHERE id = 'p1'").run();
    db.prepare("UPDATE roteiros SET doc = '{\"novo\":1}', atualizado_em = 'agora', meta = '{}' WHERE id = 'r1'").run();
    expect(m.novas()).toBeNull();
  });

  it('a pauta publicada (#589): publicar e desfazer o dia avisam o dia, para o Hoje do editor reler na hora', () => {
    const db = banco();
    db.exec('CREATE TABLE escala_publicacoes (id TEXT PRIMARY KEY, dia TEXT, em TEXT, desfeita_em TEXT)');
    const m = criarMudancas(db);
    db.prepare("INSERT INTO escala_publicacoes (id, dia, em) VALUES ('pub1', '2026-12-12', 'agora')").run();
    expect(m.novas()).toMatchObject({ pautas: ['2026-12-12'] });
    db.prepare("UPDATE escala_publicacoes SET desfeita_em = 'depois' WHERE id = 'pub1'").run();
    expect(m.novas()).toMatchObject({ pautas: ['2026-12-12'] });
    db.prepare("UPDATE escala_publicacoes SET em = 'outra' WHERE id = 'pub1'").run();
    expect(m.novas()).toBeNull();
  });

  it('muitas de uma vez viram "todas"; a versão só cresce, também depois de uma nova subida', () => {
    const db = banco();
    const m = criarMudancas(db);
    for (let i = 0; i <= IDS_POR_AVISO; i++) db.prepare('INSERT INTO producoes (id, etapa) VALUES (?, ?)').run(`p${i}`, 'entrada');
    const aviso = m.novas();
    expect(aviso.producoes).toBe('todas');
    const depois = criarMudancas(db);
    expect(depois.versao()).toBe(aviso.versao);
    db.prepare("UPDATE producoes SET etapa = 'entregue' WHERE id = 'p1'").run();
    expect(depois.novas()).toMatchObject({ producoes: ['p1'] });
    expect(depois.versao()).toBeGreaterThan(aviso.versao);
  });
});

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

describe('o evento "mudou" chega às telas abertas (#344)', () => {
  it('a mudança feita direto no banco (de qualquer origem) chega a quem escuta em silêncio, e o batimento responde', async () => {
    const db = abrirBanco(':memory:');
    const app = criarApp({
      db,
      env: {},
      teste: true,
      agendar: () => ({ unref() {} }),
    });
    const servidor = createServer(app);
    servidor.on('upgrade', app.upgrade);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    parar = async () => {
      await app.fechar();
      await new Promise<void>((ok) => servidor.close(() => ok()));
    };
    await app.tabelasProntas;
    const porta = (servidor.address() as { port: number }).port;
    db.prepare(
      "INSERT INTO producoes (id, claquete, praca, etapa, arquivada, criada_em, atualizada_em) VALUES ('pAoVivo', 'Show 01/12 SP', 'SP', 'entrada', 0, 'x', 'x')",
    ).run();
    app.mudancas.olhar();
    const ws = new WebSocket(`ws://localhost:${porta}/api/eventos?so=comentarios`, { headers: { 'cf-access-authenticated-user-email': 'ana@empresa.com' } });
    const recebidos: { tipo: string; producoes?: string[] }[] = [];
    ws.on('message', (m) => recebidos.push(JSON.parse(String(m))));
    await new Promise((ok) => ws.on('open', ok));
    db.prepare("UPDATE producoes SET etapa = 'produzindo' WHERE id = 'pAoVivo'").run();
    ws.send('{"tipo":"ping"}');
    await expect.poll(() => recebidos.map((r) => r.tipo), { timeout: 2000 }).toEqual(expect.arrayContaining(['mudou', 'producoes', 'pong']));
    expect(recebidos.find((r) => r.tipo === 'mudou')).toMatchObject({
      producoes: ['pAoVivo'],
    });
    ws.close();
  });
});
