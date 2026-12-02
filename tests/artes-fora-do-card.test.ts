import { describe, expect, it } from 'vitest';
import { artesForaDoCard, ondeVaiOTituloDoTexto, resumoDoForaDoCard, textosDaOrigem, tituloDoTexto } from '../src/modelo/exportar';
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
        { texto: 'HOJE', deOnde: 'acervo', origem: { claquete: 'S.TARDE 1/12' } },
        { texto: 'AMANHA', deOnde: 'acervo', origem: { claquete: 'S.TARDE 1/12' } },
        { texto: 'DOMINGO', deOnde: 'acervo', origem: { claquete: 'S.TARDE 1/12' } },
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
      { texto: 'HOJE', deOnde: 'acervo', origem: { claquete: 'S.TARDE 1/12' } },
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

  it('#401: a arte do acervo leva de onde veio (a claquete, a entrega e a entrada no acervo), e o balão diz em texto', () => {
    const s = saida(['HOJE', 'AMANHA', 'SABADO'], {
      jaExistem: [
        { arte: 'HOJE', chave: 'HOJE', tipo: 'CRT', claquete: 'ENCONTRO 02/01 REDE', entregue: '2026-01-02T18:00:00.000Z', noAcervo: '2026-01-01T13:00:00.000Z' },
        { arte: 'AMANHA', chave: 'AMANHA', tipo: '', claquete: '', noAcervo: '2026-03-04T15:00:00.000Z' },
        { arte: 'SABADO', chave: 'SABADO', tipo: '', claquete: '' },
      ],
    });
    const [hoje, amanha, sabado] = artesForaDoCard(s).jaExistem;
    expect(hoje.origem).toEqual({ claquete: 'ENCONTRO 02/01 REDE', entregue: '2026-01-02T18:00:00.000Z', noAcervo: '2026-01-01T13:00:00.000Z' });
    // a entrega vale mais que a entrada no acervo; a data no fuso de São Paulo
    expect(textosDaOrigem(hoje.origem!)).toEqual(['ENCONTRO 02/01 REDE', 'entregue em 02/01/2026']);
    expect(textosDaOrigem(amanha.origem!)).toEqual(['sem a claquete de origem', 'no acervo desde 04/03/2026']);
    expect(textosDaOrigem(sabado.origem!)).toEqual(['sem a claquete de origem']);
    expect(textosDaOrigem({ claquete: 'X', entregue: '2026-01-02T01:00:00.000Z' })).toEqual(['X', 'entregue em 01/01/2026']);
  });
});
