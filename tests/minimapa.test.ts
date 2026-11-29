/* O minimapa do roteiro (#257): as contas do desenho e da janela. */
import { describe, expect, it } from 'vitest';
import { escalaDoMapa, janelaDoTexto, repartirPelasLinhas, rolagemParaOPonto, tracinhosDoTrecho } from '../src/modelo/minimapa';

describe('o texto em miniatura', () => {
  it('reparte os caracteres pelas linhas em que o texto quebrou, na proporção da largura', () => {
    expect(repartirPelasLinhas('abcdefghij', [80, 20])).toEqual(['abcdefgh', 'ij']);
    expect(repartirPelasLinhas('abc', [50])).toEqual(['abc']);
    expect(repartirPelasLinhas('', [10, 10])).toEqual(['', '']);
    expect(repartirPelasLinhas('abc', [])).toEqual([]);
  });

  it('um tracinho por palavra, na parte da largura que ela ocupa, na escala, no meio da linha', () => {
    const t = tracinhosDoTrecho({ x: 0, y: 0, w: 100, h: 20, texto: 'LOC: A FESTA' }, 0.5);
    expect(t).toHaveLength(3);
    expect(t[0]).toEqual({ x: 0, y: 2.5, w: (4 / 12) * 100 * 0.5, h: 5 });
    expect(t[2].x).toBeCloseTo((7 / 12) * 100 * 0.5);
  });

  it('sem texto ou sem largura, nada; a linha fina nunca some (1px de altura)', () => {
    expect(tracinhosDoTrecho({ x: 0, y: 0, w: 0, h: 20, texto: 'A' }, 1)).toEqual([]);
    expect(tracinhosDoTrecho({ x: 0, y: 0, w: 10, h: 20, texto: '   ' }, 1)).toEqual([]);
    expect(tracinhosDoTrecho({ x: 0, y: 0, w: 10, h: 2, texto: 'A' }, 0.1)[0].h).toBe(1);
  });

  it('a escala: a largura toda do mapa; na altura, a mesma, ou menor quando o texto não cabe; nunca aumenta', () => {
    expect(escalaDoMapa({ largura: 800, altura: 1000 }, { largura: 80, altura: 800 })).toEqual({ x: 0.1, y: 0.1 });
    const longo = escalaDoMapa({ largura: 800, altura: 20000 }, { largura: 80, altura: 800 });
    expect(longo.x).toBeCloseTo(0.1);
    expect(longo.y).toBeCloseTo(0.04);
    expect(escalaDoMapa({ largura: 30, altura: 10 }, { largura: 80, altura: 800 })).toEqual({ x: 1, y: 1 });
    expect(escalaDoMapa({ largura: 0, altura: 10 }, { largura: 80, altura: 800 })).toEqual({ x: 0, y: 0 });
  });

  it('a escala achatada só na altura: o tracinho mantém a largura', () => {
    const [t] = tracinhosDoTrecho({ x: 0, y: 100, w: 100, h: 40, texto: 'PALAVRA' }, 0.1, 0.02);
    expect(t).toEqual({ x: 0, y: 2.2, w: 10, h: 1 });
  });
});

describe('a janela à vista', () => {
  it('o trecho do texto que está na tela, de 0 a 1', () => {
    expect(janelaDoTexto({ topo: 100, altura: 2000, visivel: 900 })).toEqual({ ini: 0, fim: 0.4 });
    expect(janelaDoTexto({ topo: -1000, altura: 2000, visivel: 900 })).toEqual({ ini: 0.5, fim: 0.95 });
    expect(janelaDoTexto({ topo: -1000, altura: 2000, visivel: 900, inicio: 100 })).toEqual({ ini: 0.55, fim: 0.95 });
    expect(janelaDoTexto({ topo: 0, altura: 0, visivel: 900 })).toEqual({ ini: 0, fim: 1 });
  });

  it('rolar para o ponto: ele fica no meio do que está à vista', () => {
    // o texto começa 100px abaixo do alto da janela; o meio dele (1000px) vai ao meio da janela (450px)
    expect(rolagemParaOPonto({ p: 0.5, topo: 100, altura: 2000, visivel: 900 })).toBe(650);
    expect(rolagemParaOPonto({ p: 2, topo: 0, altura: 2000, visivel: 900 })).toBe(1550);
  });
});
