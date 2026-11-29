import { describe, expect, it } from 'vitest';
import { SEM_CATEGORIA, areaDaPasta, camposQuePodeMudar, conflitosDasKeys, gruposPorCategoria, pastasQuePodeMudar, contagemPorCategoria } from '../src/modelo/atracoesDaConfiguracao';

/* As Atrações da Configuração (#220): a key única (o conflito), as pastas por área e os grupos por categoria.
   Nomes inventados. */

const atr = (id: string, nome: string, keys: string[], categoria = '') => ({ id, nome, categoria, keys: keys.map((key, i) => ({ id: `${id}k${i}`, key })) });

describe('o conflito de key', () => {
  it('a mesma key em duas atrações é um conflito, com as duas', () => {
    const c = conflitosDasKeys([atr('a1', 'Dona da Casa', ['DONACASA', 'DONA']), atr('a2', 'A Dona do Sítio', ['DONASITIO', 'DONA']), atr('a3', 'Arena', ['ARENA'])]);
    expect(c).toEqual([{ key: 'DONA', atracoes: [{ id: 'a1', nome: 'Dona da Casa', keyId: 'a1k1' }, { id: 'a2', nome: 'A Dona do Sítio', keyId: 'a2k1' }] }]);
  });
  it('compara sem caixa, acento e espaço repetido', () => {
    const c = conflitosDasKeys([atr('a1', 'Maré Alta', ['MARÉ  ALTA']), atr('a2', 'Mare Alta 2', ['mare alta'])]);
    expect(c.map((x) => x.key)).toEqual(['MARE ALTA']);
  });
  it('a key repetida na mesma atração não é conflito', () => {
    expect(conflitosDasKeys([atr('a1', 'Arena', ['ARENA', 'ARENA'])])).toEqual([]);
  });
  it('sem repetição, nenhum', () => {
    expect(conflitosDasKeys([atr('a1', 'Arena', ['ARENA']), atr('a2', 'Pista', ['PISTA'])])).toEqual([]);
  });
});

describe('as pastas por área', () => {
  it('Projeto só do design; Output do design e da edição; o admin muda as duas', () => {
    expect(pastasQuePodeMudar(['producoes'])).toEqual(['projeto', 'output']);
    expect(pastasQuePodeMudar(['editar'])).toEqual(['output']);
    expect(pastasQuePodeMudar(['configuracao'])).toEqual(['projeto', 'output']);
    expect(pastasQuePodeMudar(['ver', 'cadastrar'])).toEqual([]);
  });
  it('a área de cada fórmula de caminho, pelo nome', () => {
    expect(areaDaPasta('projeto_win')).toBe('projeto');
    expect(areaDaPasta('output_win')).toBe('output');
    expect(areaDaPasta('outra_coisa')).toBeNull();
  });
  it('um campo se muda só quando a pessoa muda todas as pastas que usam ele', () => {
    const camposDasPastas = { projeto: ['servidor', 'pasta'], output: ['servidor', 'saida'] };
    expect(camposQuePodeMudar(camposDasPastas, ['projeto', 'output'])).toEqual(['servidor', 'pasta', 'saida']);
    // a edição muda só o Output: o servidor também é do Projeto
    expect(camposQuePodeMudar(camposDasPastas, ['output'])).toEqual(['saida']);
    expect(camposQuePodeMudar(camposDasPastas, [])).toEqual([]);
  });
});

describe('os grupos por categoria', () => {
  const lista = [atr('a1', 'Dona da Casa', [], 'Novela'), atr('a2', 'Arena', [], 'Esporte'), atr('a3', 'Festival', []), atr('a4', 'A Dona do Sítio', [], 'Novela')];
  it('na ordem das categorias, com as atrações em ordem, e "sem categoria" no fim', () => {
    const g = gruposPorCategoria(lista, ['Novela', 'Esporte'], null);
    expect(g.map((x) => [x.categoria, x.atracoes.map((a) => a.nome)])).toEqual([
      ['Novela', ['A Dona do Sítio', 'Dona da Casa']],
      ['Esporte', ['Arena']],
      [SEM_CATEGORIA, ['Festival']],
    ]);
  });
  it('a categoria que não está entre as opções entra depois delas', () => {
    const g = gruposPorCategoria([atr('a1', 'X', [], 'Reality'), atr('a2', 'Y', [], 'Novela')], ['Novela'], null);
    expect(g.map((x) => x.categoria)).toEqual(['Novela', 'Reality']);
  });
  it('o filtro deixa só a categoria escolhida (ou só as sem categoria)', () => {
    expect(gruposPorCategoria(lista, ['Novela', 'Esporte'], 'Esporte').map((x) => x.categoria)).toEqual(['Esporte']);
    expect(gruposPorCategoria(lista, ['Novela', 'Esporte'], SEM_CATEGORIA).map((x) => x.atracoes.map((a) => a.nome))).toEqual([['Festival']]);
  });
  it('a contagem de cada filtro', () => {
    expect(contagemPorCategoria(lista, ['Novela', 'Esporte', 'Filme'])).toEqual([
      { categoria: 'Novela', n: 2 },
      { categoria: 'Esporte', n: 1 },
      { categoria: SEM_CATEGORIA, n: 1 },
    ]);
  });
});
