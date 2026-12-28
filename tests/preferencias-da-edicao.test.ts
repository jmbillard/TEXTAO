// @vitest-environment node
/* As preferências das Produções da edição: a chave própria de cada escolha e a passagem, uma vez, do que a pessoa tinha
   guardado quando a edição dividia as chaves com a arte. */
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarPreferencias } from '../servidor/preferencias.mjs';
import { chaveNaEdicao, chaveQueValida, daArteParaAEdicao, preferenciasDaEdicao } from '../src/modelo/preferenciasDaEdicao.ts';
import { quadroDe, subgrupoDaColuna } from '../src/modelo/quadroDasProducoes.ts';

const LIA = 'lia@exemplo.com';
const BETO = 'beto@exemplo.com';
const VISAO = { visualizacao: 'lista', agrupamento: 'atracao' };
const FILTROS = { semDesigner: false, meus: true };

function bancoDeAntes(linhas: [string, string, string][]) {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE preferencias (email TEXT NOT NULL, chave TEXT NOT NULL, valor TEXT NOT NULL, em TEXT NOT NULL, PRIMARY KEY (email, chave))');
  const por = db.prepare('INSERT INTO preferencias (email, chave, valor, em) VALUES (?, ?, ?, ?)');
  for (const [email, chave, valor] of linhas) por.run(email, chave, valor, '2026-12-01T12:00:00.000Z');
  return db;
}

describe('as chaves da edição', () => {
  it('cada escolha tem a sua, conferida como a da arte', () => {
    expect(chaveNaEdicao('producoes.quadro')).toBe('producoes.edicao.quadro');
    expect(chaveQueValida('producoes.edicao.quadro')).toBe('producoes.quadro');
    expect(chaveQueValida('producoes.quadro')).toBe('producoes.quadro');
    expect(chaveQueValida('producoes.edicao.ordem')).toBe('producoes.edicao.ordem');
  });

  it('a edição lê só as dela', () => {
    const p = preferenciasDaEdicao({ 'producoes.pracasDesligadas': ['RJ'], 'producoes.edicao.visao': VISAO });
    expect(p['producoes.visao']).toEqual(VISAO);
    expect(p['producoes.pracasDesligadas']).toBeUndefined();
  });
});

describe('o que a pessoa tinha escolhido antes', () => {
  it('o layout e os filtros passam como estavam; o agrupamento por atração vira o subgrupo das três colunas', () => {
    const p = preferenciasDaEdicao(daArteParaAEdicao({ 'producoes.visao': VISAO, 'producoes.filtros': FILTROS }));
    expect(p['producoes.visao']).toEqual(VISAO);
    expect(p['producoes.filtros']).toEqual(FILTROS);
    const quadro = quadroDe(p);
    for (const k of ['entrada', 'produzindo', 'entregue'] as const) expect(subgrupoDaColuna(quadro, 'promeiro:pracas', k)).toBe('atracao');
  });

  it('a praça recolhida não vira praça desligada: nenhuma claquete some da tela', () => {
    expect(daArteParaAEdicao({ 'producoes.recolhidos': ['RJ'], 'producoes.pracasDesligadas': ['SP'] })).toEqual({});
  });

  it('a escolha que a edição já tem fica', () => {
    expect(daArteParaAEdicao({ 'producoes.filtros': FILTROS, 'producoes.edicao.filtros': { semDesigner: false, meus: false } })).toEqual({});
  });

  it('no servidor, passa uma vez só; a linha estragada fica de fora, e as da arte não mudam', () => {
    const db = bancoDeAntes([
      [LIA, 'producoes.visao', JSON.stringify(VISAO)],
      [LIA, 'producoes.filtros', '{estragada'],
      [BETO, 'producoes.filtros', JSON.stringify(FILTROS)],
    ]);
    const preferencias = criarPreferencias(db);
    expect(preferencias.ler(LIA)).toMatchObject({ 'producoes.visao': VISAO, 'producoes.edicao.visao': VISAO });
    expect(preferencias.ler(LIA)).not.toHaveProperty(['producoes.edicao.filtros']);
    expect(preferencias.ler(BETO)).toEqual({ 'producoes.filtros': FILTROS, 'producoes.edicao.filtros': FILTROS });
    preferencias.gravar(LIA, 'producoes.visao', { visualizacao: 'kanban', agrupamento: 'praca' });
    // o servidor sobe de novo
    expect(criarPreferencias(db).ler(LIA)).toMatchObject({ 'producoes.edicao.visao': VISAO });
  });
});
