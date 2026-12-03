// @vitest-environment node
/* #437: os Filmes e os VTs abertos para todos, uma vez. Quem já tinha mexido nos blocos das Produções guardava FILMES e
   VTS dentro dos recolhidos (antes do #419 eles nasciam fechados). Uma migração única tira os dois dos recolhidos
   guardados de cada pessoa; quem recolher depois fica lembrado. */
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarPreferencias } from '../servidor/preferencias.mjs';
import { CHAVE_DOS_RECOLHIDOS, abertasNoComeco } from '../src/modelo/producoesPorPraca';

const LIA = 'lia@exemplo.com';
const BETO = 'beto@exemplo.com';
/** Uma linha que não é JSON. */
const ESTRAGADA = '{estragada';

/** O banco de antes do #437: as preferências guardadas, sem a marca da migração. */
function bancoDeAntes(linhas: [string, string, unknown][]) {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE preferencias (email TEXT NOT NULL, chave TEXT NOT NULL, valor TEXT NOT NULL, em TEXT NOT NULL, PRIMARY KEY (email, chave))');
  const por = db.prepare('INSERT INTO preferencias (email, chave, valor, em) VALUES (?, ?, ?, ?)');
  for (const [email, chave, valor] of linhas) por.run(email, chave, valor === ESTRAGADA ? valor : JSON.stringify(valor), '2026-12-01T12:00:00.000Z');
  return db;
}

describe('os Filmes e os VTs abertos para todos, uma vez (#437)', () => {
  it('tira os dois dos recolhidos guardados de cada pessoa, e o resto fica', () => {
    const db = bancoDeAntes([
      [LIA, CHAVE_DOS_RECOLHIDOS, ['SP', 'FILMES', 'VTS']],
      [BETO, CHAVE_DOS_RECOLHIDOS, ['VTS']],
      [LIA, 'area', 'designer'],
    ]);
    const preferencias = criarPreferencias(db);
    expect(preferencias.ler(LIA)).toEqual({ [CHAVE_DOS_RECOLHIDOS]: ['SP'], area: 'designer' });
    expect(preferencias.ler(BETO)).toEqual({ [CHAVE_DOS_RECOLHIDOS]: [] });
    // na tela: os dois abrem junto com as outras praças
    expect(abertasNoComeco(['RJ', 'SP', 'FILMES', 'VTS'], preferencias.ler(LIA)[CHAVE_DOS_RECOLHIDOS] as string[], 0, ['FILMES', 'VTS'])).toEqual(['RJ', 'FILMES', 'VTS']);
  });

  it('roda uma vez só: quem recolher depois fica lembrado', () => {
    const db = bancoDeAntes([[LIA, CHAVE_DOS_RECOLHIDOS, ['FILMES']]]);
    const preferencias = criarPreferencias(db);
    preferencias.gravar(LIA, CHAVE_DOS_RECOLHIDOS, ['FILMES', 'VTS']);
    // o servidor sobe de novo
    expect(criarPreferencias(db).ler(LIA)).toEqual({ [CHAVE_DOS_RECOLHIDOS]: ['FILMES', 'VTS'] });
    expect(db.prepare('SELECT nome FROM preferencias_migracoes').all()).toEqual([{ nome: 'filmes-e-vts-abertos-437' }]);
  });

  it('o banco novo nasce com a marca, e a linha estragada não derruba a migração', () => {
    const novo = new DatabaseSync(':memory:');
    criarPreferencias(novo);
    expect(novo.prepare('SELECT nome FROM preferencias_migracoes').all()).toHaveLength(1);

    const db = bancoDeAntes([
      [LIA, CHAVE_DOS_RECOLHIDOS, ESTRAGADA],
      [BETO, CHAVE_DOS_RECOLHIDOS, ['FILMES', 'RJ']],
    ]);
    const preferencias = criarPreferencias(db);
    expect(preferencias.ler(BETO)).toEqual({ [CHAVE_DOS_RECOLHIDOS]: ['RJ'] });
    expect(preferencias.ler(LIA)).toEqual({});
  });
});
