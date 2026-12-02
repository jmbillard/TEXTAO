import { describe, expect, it } from 'vitest';
import { artesForaDoCard, ondeVaiOTituloDoTexto, resumoDoForaDoCard, tituloDoTexto } from '../src/modelo/exportar';
import type { Saida } from '../src/modelo/exportar';

/* #391: as artes do texto que não viraram item do checklist (as que já existem, do acervo ou marcadas ✓, e as "não
   produzir" ✕), para a lateral da revisão e o card aberto dizerem o que ficou fora do card. Nenhuma regra muda: a
   conta é a mesma de `quantasAProduzir`. */

const arte = (texto: string, id = texto) => ({ id, texto, subtipos: [] as string[], subtipo: '', subtipoNome: '', observacao: '' });
const saida = (artes: string[], roteiro: Record<string, unknown> = {}) => ({ roteiro, artes: artes.map((t) => arte(t)) }) as unknown as Saida;
const doAcervo = (...nomes: string[]) => nomes.map((arte) => ({ arte, chave: arte.toUpperCase(), tipo: '', claquete: 'S.TARDE 1/12' }));

describe('as artes do texto fora do card (#391)', () => {
  it('o caso real: as três artes do texto no acervo da atração', () => {
    const s = saida(['HOJE', 'AMANHA', 'DOMINGO'], { jaExistem: doAcervo('HOJE', 'AMANHA', 'DOMINGO') });
    expect(artesForaDoCard(s)).toEqual({
      noTexto: 3,
      aProduzir: 0,
      jaExistem: [
        { texto: 'HOJE', deOnde: 'acervo' },
        { texto: 'AMANHA', deOnde: 'acervo' },
        { texto: 'DOMINGO', deOnde: 'acervo' },
      ],
      naoProduzir: [],
    });
    expect(resumoDoForaDoCard(artesForaDoCard(s))).toBe('nenhuma a produzir · 3 já existem');
    expect(tituloDoTexto(artesForaDoCard(s))).toBe('3 no texto · nenhuma a produzir');
  });

  it('a marca ✓ da revisão, a ✕ e a devolvida (↺) à produção, na ordem do texto', () => {
    const s = saida(['HOJE', 'SEXTA', 'AMANHA', 'VINHETA'], { jaExistem: doAcervo('HOJE', 'AMANHA'), jaExiste: ['SEXTA'], naoProduzir: ['VINHETA'], produzir: ['AMANHA'] });
    const f = artesForaDoCard(s);
    expect(f.jaExistem).toEqual([
      { texto: 'HOJE', deOnde: 'acervo' },
      { texto: 'SEXTA', deOnde: 'marcada' },
    ]);
    expect(f.naoProduzir).toEqual(['VINHETA']);
    expect([f.noTexto, f.aProduzir]).toEqual([4, 1]);
    expect(resumoDoForaDoCard(f)).toBe('1 a produzir · 2 já existem · 1 não produzir');
    expect(tituloDoTexto(f)).toBe('4 no texto · 1 a produzir');
  });

  it('uma só: o singular; sem nada fora do card, nenhum resumo', () => {
    expect(resumoDoForaDoCard(artesForaDoCard(saida(['HOJE', 'AMANHA'], { jaExistem: doAcervo('HOJE') })))).toBe('1 a produzir · 1 já existe');
    expect(resumoDoForaDoCard(artesForaDoCard(saida(['HOJE'])))).toBe('');
    expect(tituloDoTexto(artesForaDoCard(saida(['HOJE'])))).toBe('1 no texto · 1 a produzir');
  });

  it('#395: em produção, o title no contador; no card entregue (ou arquivado), sem contador, no rótulo "Artes"', () => {
    const f = { noTexto: 4, aProduzir: 1 };
    expect(ondeVaiOTituloDoTexto('produzindo', f)).toEqual({ contador: '4 no texto · 1 a produzir' });
    expect(ondeVaiOTituloDoTexto(null, f)).toEqual({ contador: '4 no texto · 1 a produzir' });
    expect(ondeVaiOTituloDoTexto('entregue', f)).toEqual({ rotulo: '4 no texto · 1 a produzir' });
    expect(ondeVaiOTituloDoTexto('arquivada', f)).toEqual({ rotulo: '4 no texto · 1 a produzir' });
    expect(ondeVaiOTituloDoTexto('entregue', null)).toEqual({});
  });
});
