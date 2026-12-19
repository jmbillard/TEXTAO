/* A barra do preenchimento da claquete na folha de escrita (19/12/2026): os mesmos campos da claquete preta, com a
   duração e a classificação valendo também lidas do texto. Dados inventados. */
import { describe, expect, it } from 'vitest';
import { camposDaClaquete } from '../src/modelo/progressoDaClaquete';
import { metaVazia, type NoJSON } from '../src/modelo/tipos';

const vazio: NoJSON = { type: 'doc', content: [{ type: 'paragraph' }] };
const feitos = (m: Parameters<typeof camposDaClaquete>[0], d: NoJSON = vazio) => camposDaClaquete(m, d).filter((c) => c.feito).map((c) => c.nome);

describe('o preenchimento da claquete', () => {
  it('a claquete vazia: nada feito, seis campos', () => {
    expect(camposDaClaquete(metaVazia(), vazio)).toHaveLength(6);
    expect(feitos(metaVazia())).toEqual([]);
  });
  it('conta o título, a atração, a exibição, a praça, a duração e a classificação escolhidos', () => {
    const m = { ...metaVazia(), titulo: 'Desafio da Brasa · a final', programa: 'Desafio da Brasa', dataExibicao: '2026-12-20', praca: 'RJ', duracaoAlvoSeg: 30, selo: 'Livre' };
    expect(feitos(m)).toEqual(['título', 'atração', 'exibição', 'praça', 'duração', 'classificação']);
  });
  it('a claquete escrita conta como título; espaço não conta', () => {
    expect(feitos({ ...metaVazia(), claquete: 'BRASA_FINAL_20/12' })).toEqual(['título']);
    expect(feitos({ ...metaVazia(), titulo: '   ', praca: ' ' })).toEqual([]);
  });
});
