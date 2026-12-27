// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes } from '../servidor/producoes.mjs';

let pasta = '';
afterEach(() => rmSync(pasta, { recursive: true, force: true }));

it('aponta a exibição a mais de 9 meses da criação, na Produção ou no Roteiro ligado, e não muda o banco', () => {
  pasta = mkdtempSync(join(tmpdir(), 'conferir-exibicoes-'));
  const db = abrirBanco(join(pasta, 'roteirista.db'));
  criarProducoes(db);
  db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES ('r1', 'ana@exemplo.com', 'Ana', '{\"dataExibicao\":\"2025-01-02\"}', '{}', 'x', 'x')").run();
  const nova = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, artes, exibicao_em, roteiro_id, criada_em, atualizada_em) VALUES (?, ?, 'SP', 'entregue', '[]', ?, ?, ?, 'x')");
  nova.run('errada', 'Festa 26/12 SP', '2026-12-26', null, '2026-01-02T12:00:00.000Z');
  nova.run('do-roteiro', 'Festa 2/1 SP', null, 'r1', '2025-12-28T12:00:00.000Z');
  nova.run('certa', 'Festa 30/12 SP', '2025-12-30T23:00:00.000Z', null, '2026-01-02T12:00:00.000Z');
  nova.run('sem-data', 'Festa SP', null, null, '2026-01-02T12:00:00.000Z');
  const tudo = () => JSON.stringify([db.prepare('SELECT * FROM producoes ORDER BY id').all(), db.prepare('SELECT * FROM roteiros').all()]);
  const antes = tudo();
  const rodar = () => spawnSync(process.execPath, ['--experimental-strip-types', 'servidor/conferir-exibicoes.mjs'], { env: { ...process.env, DADOS: pasta }, encoding: 'utf8' }).stdout;
  const r = rodar();
  expect(r.trim().split('\n')).toEqual([
    'do-roteiro  Festa 2/1 SP  criada em 2025-12-28, exibição em 2025-01-02 (-360 dias, gravada: Roteiro)',
    'errada  Festa 26/12 SP  criada em 2026-01-02, exibição em 2026-12-26 (358 dias, gravada: Produção)',
    '2 com a exibição a mais de 9 meses da criação. Nada foi mudado.',
  ]);
  expect(tudo()).toBe(antes);

  // o banco de antes da coluna `apagada`: a mesma lista, e a coluna não é criada
  db.exec('ALTER TABLE producoes DROP COLUMN apagada');
  expect(rodar()).toBe(r);
  expect(db.prepare("SELECT 1 FROM pragma_table_info('producoes') WHERE name = 'apagada'").get()).toBeUndefined();
  db.close();
});
