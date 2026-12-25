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

  it('o título mudado no cadastro antes da migração: a pasta fica como estava, à mão, com a marca do título antigo; ler não avisa o espelho', () => {
    const db = bancoDeAntes(LINHAS);
    const avisados: unknown[] = [];
    const pastas = criarPastasDosFilmes(db, { lerFilmes: async () => [], aoGravar: (l: unknown[]) => avisados.push(...l), agora: () => AGORA });
    const cadastro = [
      { __id: 'recIgual0001', titulo: 'Um Teste Renomeado', ano_de_producao: 2020 },
      { __id: 'recDifere001', titulo: 'Diferente de Novo', ano_de_producao: 2019 },
      { __id: 'recVazio0001', titulo: 'Sem Pasta Ainda', ano_de_producao: 2021 },
    ];
    const r = pastas.das(['recIgual0001', 'recDifere001', 'recVazio0001'], cadastro);
    const ANTIGO = 'O Teste Igual (2020)';
    expect(r.recIgual0001).toEqual({ projeto: { caminho: LINHAS[0].projeto, aMao: LINHAS[0].projeto, tituloAntigo: ANTIGO }, saida: { caminho: LINHAS[0].saida, aMao: LINHAS[0].saida, tituloAntigo: ANTIGO } });
    // o à mão da migração fica sem marca; o Output automática, que mudaria com o título, fica à mão com ela
    expect(r.recDifere001).toEqual({ projeto: { caminho: 'P:\\FALSO\\_F_\\FILME DIFERENTE', aMao: 'P:\\FALSO\\_F_\\FILME DIFERENTE' }, saida: { caminho: LINHAS[1].saida, aMao: LINHAS[1].saida, tituloAntigo: 'Filme Diferente (2019)' } });
    // o título igual: nada muda
    expect(r.recVazio0001).toEqual({ projeto: { caminho: 'P:\\FALSO\\_S_\\SEM PASTA AINDA (2021)', aMao: null }, saida: { caminho: 'S:\\FALSO\\_S_\\SEM PASTA AINDA (2021)', aMao: null } });
    expect(avisados).toEqual([]);
    // a conferência é uma vez só: o título que muda depois dela segue a regra (o caminho automático acompanha)
    expect(pastas.das(['recVazio0001'], [{ __id: 'recVazio0001', titulo: 'Sem Pasta Agora', ano_de_producao: 2021 }]).recVazio0001.projeto).toEqual({ caminho: 'P:\\FALSO\\_S_\\SEM PASTA AGORA (2021)', aMao: null });
    expect(avisados).toEqual([]);
  });

  it('sem o cadastro na leitura (o Teable fora), a conferência espera: vale o gravado e nada é marcado', () => {
    const db = bancoDeAntes(LINHAS);
    const pastas = criarPastasDosFilmes(db, { lerFilmes: async () => [], agora: () => AGORA });
    expect(pastas.das(['recIgual0001'], []).recIgual0001).toEqual({ projeto: { caminho: LINHAS[0].projeto, aMao: null }, saida: { caminho: LINHAS[0].saida, aMao: null } });
    const cadastro = [{ __id: 'recIgual0001', titulo: 'Um Teste Renomeado', ano_de_producao: 2020 }];
    expect(pastas.das(['recIgual0001'], cadastro).recIgual0001.projeto.tituloAntigo).toBe('O Teste Igual (2020)');
  });

  it('a migração do #518 já feita num banco: a nova acha o filme com o título mudado na primeira leitura com o cadastro', () => {
    const db = bancoDeAntes(LINHAS);
    // a partida com o #518 sem a conferência: as colunas do à mão e a marca da migração dele
    db.exec('ALTER TABLE filmes_pastas ADD COLUMN projeto_a_mao TEXT');
    db.exec('ALTER TABLE filmes_pastas ADD COLUMN saida_a_mao TEXT');
    db.exec('CREATE TABLE producoes_migracoes (nome TEXT PRIMARY KEY, em TEXT NOT NULL)');
    db.prepare("INSERT INTO producoes_migracoes (nome, em) VALUES ('caminhos-dos-filmes-518', 'x')").run();
    const pastas = criarPastasDosFilmes(db, { lerFilmes: async () => [], agora: () => AGORA });
    expect(pastas.migracao).toBeNull();
    expect(db.prepare('PRAGMA table_info(filmes_pastas)').all().map((c) => (c as { name: string }).name)).not.toContain('origem');
    const r = pastas.das(['recIgual0001'], [{ __id: 'recIgual0001', titulo: 'Um Teste Renomeado', ano_de_producao: 2020 }]);
    expect(r.recIgual0001.projeto).toEqual({ caminho: LINHAS[0].projeto, aMao: LINHAS[0].projeto, tituloAntigo: 'O Teste Igual (2020)' });
    // na próxima partida, a marca continua e não confere de novo
    const outra = criarPastasDosFilmes(db, { lerFilmes: async () => [], agora: () => AGORA });
    expect(outra.das(['recIgual0001'], [{ __id: 'recIgual0001', titulo: 'Mais Outro', ano_de_producao: 2020 }]).recIgual0001.projeto.tituloAntigo).toBe('O Teste Igual (2020)');
  });

  it('a marca some quando a pessoa mexe no caminho: volta à regra ou grava outro à mão; gravar o mesmo não tira', () => {
    const db = bancoDeAntes(LINHAS);
    const pastas = criarPastasDosFilmes(db, { lerFilmes: async () => [], agora: () => AGORA });
    const f = { __id: 'recIgual0001', titulo: 'Um Teste Renomeado', ano_de_producao: 2020 };
    pastas.das(['recIgual0001'], [f]);
    expect(pastas.mudarAMao('recIgual0001', { projeto: LINHAS[0].projeto }, f).caminhos.projeto.tituloAntigo).toBe('O Teste Igual (2020)');
    const outro = pastas.mudarAMao('recIgual0001', { projeto: 'P:\\OUTRA' }, f);
    expect(outro.caminhos.projeto).toEqual({ caminho: 'P:\\OUTRA', aMao: 'P:\\OUTRA' });
    const regra = pastas.mudarAMao('recIgual0001', { saida: '' }, f);
    expect(regra.caminhos.saida).toEqual({ caminho: 'S:\\FALSO\\_T_\\UM TESTE RENOMEADO (2020)', aMao: null });
    expect(regra).toMatchObject({ antes: { saida: LINHAS[0].saida }, depois: { saida: '' } });
  });

  it('ler não grava: o título mudado no cadastro muda o caminho lido, sem regravar a linha nem avisar o espelho', () => {
    const db = new DatabaseSync(':memory:');
    const avisados: unknown[] = [];
    const pastas = criarPastasDosFilmes(db, { lerFilmes: async () => [], aoGravar: (l: unknown[]) => avisados.push(...l), agora: () => AGORA });
    pastas.mudarRegra(REGRA);
    const novo = { __id: 'recNovo00001', titulo: 'Teste Novo', ano_de_producao: 2022 };
    pastas.das(['recNovo00001'], [novo]);
    expect(avisados).toHaveLength(1);
    const gravada = () => ({ ...(db.prepare("SELECT titulo, projeto, saida, em FROM filmes_pastas WHERE filme = 'recNovo00001'").get() as object) });
    const antes = gravada();
    const lido = pastas.das(['recNovo00001'], [{ ...novo, titulo: 'Teste Renomeado' }]);
    expect(lido.recNovo00001.projeto.caminho).toBe('P:\\FALSO\\_T_\\TESTE RENOMEADO (2022)');
    expect(gravada()).toEqual(antes);
    expect(avisados).toHaveLength(1);
    // as pastas saem sempre com as linhas do cadastro ([] com o Teable fora)
    expect(() => pastas.das(['recNovo00001'])).toThrow(TypeError);
    // o título mudado pela ficha (refazer) sincroniza a linha e avisa o espelho
    pastas.refazer('recNovo00001', { ...novo, titulo: 'Teste Renomeado' });
    expect(gravada()).toMatchObject({ titulo: 'Teste Renomeado', projeto: 'P:\\FALSO\\_T_\\TESTE RENOMEADO (2022)' });
    expect(avisados).toHaveLength(2);
  });

  it('um token de data na regra: a leitura usa a hora dela, sem regravar nem avisar o espelho a cada leitura', () => {
    const db = new DatabaseSync(':memory:');
    const avisados: unknown[] = [];
    let hoje = new Date('2026-12-30T12:00:00Z');
    const pastas = criarPastasDosFilmes(db, { lerFilmes: async () => [], aoGravar: (l: unknown[]) => avisados.push(...l), agora: () => hoje });
    pastas.mudarRegra({ projeto: 'P:\\FALSO\\{ano}\\{atracao}', saida: '' });
    const f = { __id: 'recDoAno0001', titulo: 'Teste do Ano', ano_de_producao: 2020 };
    expect(pastas.das(['recDoAno0001'], [f]).recDoAno0001.projeto.caminho).toBe('P:\\FALSO\\2026\\TESTE DO ANO');
    expect(avisados).toHaveLength(1);
    const gravada = () => ({ ...(db.prepare("SELECT projeto, em FROM filmes_pastas WHERE filme = 'recDoAno0001'").get() as object) });
    const antes = gravada();
    hoje = new Date('2027-01-02T12:00:00Z');
    for (let i = 0; i < 3; i++) expect(pastas.das(['recDoAno0001'], [f]).recDoAno0001.projeto.caminho).toBe('P:\\FALSO\\2027\\TESTE DO ANO');
    expect(pastas.todas()).toEqual([{ filme: 'recDoAno0001', projeto: 'P:\\FALSO\\2027\\TESTE DO ANO', saida: '' }]);
    expect(gravada()).toEqual(antes);
    expect(avisados).toHaveLength(1);
  });

  it('mudar a regra muda o automático de todos os filmes; o à mão fica', () => {
    const db = bancoDeAntes(LINHAS);
    const pastas = criarPastasDosFilmes(db, { lerFilmes: async () => [], agora: () => AGORA });
    const mudados = pastas.mudarRegra({ projeto: 'Q:\\NOVO\\{atracao}', saida: REGRA.saida });
    expect(mudados).toBe(2);
    expect(pastas.todas().map((l: { projeto: string }) => l.projeto)).toEqual(['P:\\FALSO\\_F_\\FILME DIFERENTE', 'Q:\\NOVO\\O TESTE IGUAL', 'Q:\\NOVO\\SEM PASTA AINDA']);
  });
});

it('a regra com o mês acompanha a virada do ano nos caminhos lembrados', () => {
  const db = bancoDeAntes([{ filme: 'recMes000001', titulo: 'Filme do Mês', ano: 2020, projeto: '', saida: '' }]);
  let agora = new Date('2026-12-31T12:00:00Z');
  const pastas = criarPastasDosFilmes(db, { lerFilmes: async () => [], agora: () => agora });
  pastas.mudarRegra({ projeto: 'P:\\FALSO\\{ano}\\{mes}\\{atracao}', saida: 'S:\\FALSO\\{ano}\\{mes}\\{atracao}' });
  expect(pastas.todas()).toEqual([{ filme: 'recMes000001', projeto: 'P:\\FALSO\\2026\\12\\FILME DO MES', saida: 'S:\\FALSO\\2026\\12\\FILME DO MES' }]);
  agora = new Date('2027-01-01T12:00:00Z');
  expect(pastas.todas()).toEqual([{ filme: 'recMes000001', projeto: 'P:\\FALSO\\2027\\01\\FILME DO MES', saida: 'S:\\FALSO\\2027\\01\\FILME DO MES' }]);
});
