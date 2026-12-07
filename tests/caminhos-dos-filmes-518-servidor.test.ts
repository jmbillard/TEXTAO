// @vitest-environment node
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarPastasDosFilmes } from '../servidor/pastas-dos-filmes.mjs';

/* #518: a tabela dos filmes do PROMeiro com o automático (a regra pelo título e pelo ano) e o à mão. A migração dos
   caminhos gravados até o #518 e o título que muda no cadastro. Filmes, títulos e servidores inventados. */

const REGRA = { projeto: 'P:\\FALSO\\_{letra}_\\{atracao} ({ano_producao})', saida: 'S:\\FALSO\\_{letra}_\\{atracao} ({ano_producao})' };
const AGORA = new Date('2026-12-07T12:00:00Z');
type Linha = { filme: string; titulo: string; ano: number | null; projeto: string; saida: string };

/** O banco como estava antes do #518: a tabela sem as colunas do à mão, a regra e os caminhos gravados. */
function bancoDeAntes(linhas: Linha[]) {
  const db = new DatabaseSync(':memory:');
  db.exec("CREATE TABLE filmes_pastas (filme TEXT PRIMARY KEY, titulo TEXT NOT NULL DEFAULT '', ano INTEGER, projeto TEXT NOT NULL DEFAULT '', saida TEXT NOT NULL DEFAULT '', origem TEXT NOT NULL, em TEXT NOT NULL)");
  db.exec('CREATE TABLE filmes_regra_dos_caminhos (id INTEGER PRIMARY KEY CHECK (id = 1), projeto TEXT NOT NULL, saida TEXT NOT NULL, quem TEXT, em TEXT NOT NULL)');
  db.prepare("INSERT INTO filmes_regra_dos_caminhos (id, projeto, saida, em) VALUES (1, ?, ?, 'x')").run(REGRA.projeto, REGRA.saida);
  for (const l of linhas) db.prepare("INSERT INTO filmes_pastas (filme, titulo, ano, projeto, saida, origem, em) VALUES (?, ?, ?, ?, ?, 'cadastro', 'x')").run(l.filme, l.titulo, l.ano, l.projeto, l.saida);
  return db;
}

describe('a migração dos caminhos gravados (#518)', () => {
  const LINHAS: Linha[] = [
    // igual à regra: passa a ser automático
    { filme: 'recIgual0001', titulo: 'O Teste Igual', ano: 2020, projeto: 'P:\\FALSO\\_T_\\O TESTE IGUAL (2020)', saida: 'S:\\FALSO\\_T_\\O TESTE IGUAL (2020)' },
    // a pasta gravada é outra (sem o ano): fica à mão, só no que difere
    { filme: 'recDifere001', titulo: 'Filme Diferente', ano: 2019, projeto: 'P:\\FALSO\\_F_\\FILME DIFERENTE', saida: 'S:\\FALSO\\_F_\\FILME DIFERENTE (2019)' },
    // sem caminho gravado: automático
    { filme: 'recVazio0001', titulo: 'Sem Pasta Ainda', ano: 2021, projeto: '', saida: '' },
  ];

  it('o gravado igual à regra vira o automático; o diferente fica à mão; as contagens e a marca de uma vez só', () => {
    const db = bancoDeAntes(LINHAS);
    const pastas = criarPastasDosFilmes(db, { lerFilmes: async () => [], agora: () => AGORA });
    expect(pastas.migracao).toEqual({ filmes: 3, automaticos: 2, comAMao: 1, projeto: { automatico: 2, aMao: 1 }, saida: { automatico: 3, aMao: 0 } });
    expect(db.prepare('SELECT filme, projeto_a_mao, saida_a_mao FROM filmes_pastas ORDER BY filme').all().map((l) => ({ ...l }))).toEqual([
      { filme: 'recDifere001', projeto_a_mao: 'P:\\FALSO\\_F_\\FILME DIFERENTE', saida_a_mao: null },
      { filme: 'recIgual0001', projeto_a_mao: null, saida_a_mao: null },
      { filme: 'recVazio0001', projeto_a_mao: null, saida_a_mao: null },
    ]);
    // a pasta de ninguém muda: o que vale é o que estava gravado (e o filme sem pasta ganha a da regra)
    expect(pastas.todas()).toEqual([
      { filme: 'recDifere001', projeto: 'P:\\FALSO\\_F_\\FILME DIFERENTE', saida: 'S:\\FALSO\\_F_\\FILME DIFERENTE (2019)' },
      { filme: 'recIgual0001', projeto: LINHAS[0].projeto, saida: LINHAS[0].saida },
      { filme: 'recVazio0001', projeto: 'P:\\FALSO\\_S_\\SEM PASTA AINDA (2021)', saida: 'S:\\FALSO\\_S_\\SEM PASTA AINDA (2021)' },
    ]);
    // na próxima partida, não migra de novo
    expect(criarPastasDosFilmes(db, { lerFilmes: async () => [], agora: () => AGORA }).migracao).toBeNull();
  });

  it('o título mudado no cadastro muda o automático (e avisa o espelho); o à mão fica', async () => {
    const db = bancoDeAntes(LINHAS);
    const avisados: unknown[] = [];
    const pastas = criarPastasDosFilmes(db, { lerFilmes: async () => [], aoGravar: (l: unknown[]) => avisados.push(...l), agora: () => AGORA });
    const cadastro = [
      { __id: 'recIgual0001', titulo: 'Um Teste Renomeado', ano_de_producao: 2020 },
      { __id: 'recDifere001', titulo: 'Diferente de Novo', ano_de_producao: 2019 },
    ];
    const r = await pastas.das(['recIgual0001', 'recDifere001'], cadastro);
    expect(r.recIgual0001).toEqual({ projeto: 'P:\\FALSO\\_T_\\UM TESTE RENOMEADO (2020)', saida: 'S:\\FALSO\\_T_\\UM TESTE RENOMEADO (2020)', projetoAMao: false, saidaAMao: false });
    expect(r.recDifere001).toEqual({ projeto: 'P:\\FALSO\\_F_\\FILME DIFERENTE', saida: 'S:\\FALSO\\_D_\\DIFERENTE DE NOVO (2019)', projetoAMao: true, saidaAMao: false });
    expect(avisados).toEqual([
      { filme: 'recIgual0001', projeto: 'P:\\FALSO\\_T_\\UM TESTE RENOMEADO (2020)', saida: 'S:\\FALSO\\_T_\\UM TESTE RENOMEADO (2020)' },
      { filme: 'recDifere001', projeto: 'P:\\FALSO\\_F_\\FILME DIFERENTE', saida: 'S:\\FALSO\\_D_\\DIFERENTE DE NOVO (2019)' },
    ]);
    // ler de novo sem mudança não avisa ninguém
    await pastas.das(['recIgual0001', 'recDifere001'], cadastro);
    expect(avisados).toHaveLength(2);
  });

  it('mudar a regra muda o automático de todos os filmes; o à mão fica', () => {
    const db = bancoDeAntes(LINHAS);
    const pastas = criarPastasDosFilmes(db, { lerFilmes: async () => [], agora: () => AGORA });
    const mudados = pastas.mudarRegra({ projeto: 'Q:\\NOVO\\{atracao}', saida: REGRA.saida });
    expect(mudados).toBe(2);
    expect(pastas.todas().map((l: { projeto: string }) => l.projeto)).toEqual(['P:\\FALSO\\_F_\\FILME DIFERENTE', 'Q:\\NOVO\\O TESTE IGUAL', 'Q:\\NOVO\\SEM PASTA AINDA']);
  });
});
