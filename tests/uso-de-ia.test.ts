import { describe, expect, it } from 'vitest';
import { MAIOR_USO_DE_IA, NOME_DO_USO_DE_IA, textoDoUsoDeIa, nivelDeUsoDeIa, subirUsoDeIa, usoDeIaDaArte, usoDeIaDoCard, usoDeIaNoNivel } from '../src/modelo/usoDeIa';
import { artesDoEnvio, artesParaOCard, exportar } from '../src/modelo/exportar';
import { metaVazia, type Meta, type NoJSON, type Roteiro } from '../src/modelo/tipos';

/* O uso de IA da arte (#548): sem IA (0) e os quatro níveis do campo do Trello e do Teable, como a complexidade. */

const doc = (artes: string[]): NoJSON => ({
  type: 'doc',
  content: artes.map((texto, k) => ({ type: 'paragraph', content: [{ type: 'text', text: texto, marks: [{ type: 'arte', attrs: { id: `a${k}`, subtipo: '', obs: '' } }] }] })),
});
const roteiro = (artes: string[], meta: Partial<Meta> = {}): Roteiro => ({ id: 't', meta: { ...metaVazia(), ...meta }, doc: doc(artes), revisao: 1, criadoEm: '', atualizadoEm: '' });

describe('os níveis do uso de IA', () => {
  it('são quatro, nos nomes do campo do Trello, e o 0 é sem IA', () => {
    expect(MAIOR_USO_DE_IA).toBe(4);
    expect(NOME_DO_USO_DE_IA).toEqual({ 0: 'sem IA', 1: '05% - 20%', 2: '25% - 45%', 3: '50% - 75%', 4: '80% - 100%' });
  });

  it('a tela diz uma escala só (#564): o nível de 4, o mesmo texto na linha do tempo e no controle', () => {
    expect([0, 1, 4].map((n) => textoDoUsoDeIa(n as 0 | 1 | 4))).toEqual(['sem IA', 'nível 1 de 4', 'nível 4 de 4']);
  });

  it('o que não é nível vale sem IA', () => {
    expect([0, 1, 2, 3, 4, '3', 5, -1, 2.5, null, undefined, 'x'].map(nivelDeUsoDeIa)).toEqual([0, 1, 2, 3, 4, 3, 0, 0, 0, 0, 0, 0]);
  });

  it('a arte sem marca está sem IA', () => {
    expect(usoDeIaDaArte({}, 'arte')).toBe(0);
    expect(usoDeIaDaArte({ usoDeIa: { arte: 3 } }, 'arte')).toBe(3);
  });

  it('o clique sobe um nível e, depois do último, volta a sem IA (o sem IA não é guardado)', () => {
    let meta: Pick<Meta, 'usoDeIa'> = {};
    const vistos: number[] = [];
    for (let i = 0; i < 5; i++) {
      meta = subirUsoDeIa(meta, 'arte');
      vistos.push(usoDeIaDaArte(meta, 'arte'));
    }
    expect(vistos).toEqual([1, 2, 3, 4, 0]);
    expect(meta.usoDeIa).toBeUndefined();
  });

  it('o clique numa arte não mexe nas outras', () => {
    expect(subirUsoDeIa({ usoDeIa: { outra: 4 } }, 'arte').usoDeIa).toEqual({ outra: 4, arte: 1 });
  });

  it('com o nível pedido, a arte fica nele (repetir não muda nada) e diz o antes e o depois', () => {
    expect(usoDeIaNoNivel({ outra: 2 }, 'arte', 4)).toEqual({ marcas: { outra: 2, arte: 4 }, antes: 0, depois: 4 });
    expect(usoDeIaNoNivel({ arte: 4 }, 'arte', 4)).toEqual({ marcas: { arte: 4 }, antes: 4, depois: 4 });
    expect(usoDeIaNoNivel({ arte: 4 }, 'arte', 0)).toEqual({ marcas: undefined, antes: 4, depois: 0 });
    expect(usoDeIaNoNivel({ arte: 4 }, 'arte')).toEqual({ marcas: undefined, antes: 4, depois: 0 });
    expect(usoDeIaNoNivel(undefined, 'arte')).toEqual({ marcas: { arte: 1 }, antes: 0, depois: 1 });
  });
});

describe('o uso de IA do card', () => {
  it('é o maior das artes a produzir; a que já existe não conta', () => {
    expect(usoDeIaDoCard([{ usoDeIa: 2 }, { usoDeIa: 4, existe: true }, { usoDeIa: 3 }])).toBe(3);
  });

  it('sem arte com IA, o card fica sem IA', () => {
    expect(usoDeIaDoCard([])).toBe(0);
    expect(usoDeIaDoCard([{ usoDeIa: 0 }, {}])).toBe(0);
  });

  it('o envio leva o nível de cada arte, as do texto e as fora dele', () => {
    const r = roteiro(['IZA', 'HOJE'], { usoDeIa: { IZA: 2, 'QR CODE': 4 }, artesForaDoTexto: ['QR CODE'] });
    expect(artesDoEnvio(exportar(r), r.meta).map((a) => [a.texto, a.usoDeIa])).toEqual([['IZA', 2], ['HOJE', 0]]);
    expect(artesParaOCard(exportar(r), r.meta).map((a) => a.usoDeIa)).toEqual([2, 0, 4]);
  });
});
