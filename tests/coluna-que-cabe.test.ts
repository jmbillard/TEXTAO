// @vitest-environment node
/* A coluna lateral do Montar a pauta cabe na janela (#332): antes de grudar no alto, ela começa lá embaixo e a altura
   de sempre (a janela menos as folgas) passava do pé, com o último cartão cortado. A altura que cabe é a janela menos
   onde a coluna começa; a reserva (o lugar que ela ocupa na página) não muda com a rolagem. */
import { describe, expect, it } from 'vitest';
import { alturaDaColuna, topoQueMostraOPe } from '../src/modelo/colunaQueCabe';

describe('a coluna lateral que cabe na janela (#332)', () => {
  it('grudada no alto: a janela menos as duas folgas', () => {
    expect(alturaDaColuna({ topo: 12, janela: 1000, conteudo: 3000 })).toEqual({ maxima: 976, reserva: 976 });
  });

  it('começando mais abaixo: só o que cabe até o pé, para o último cartão aparecer inteiro', () => {
    expect(alturaDaColuna({ topo: 590, janela: 1000, conteudo: 3000 }).maxima).toBe(398);
  });

  it('empurrada para cima pelo fim da página: continua a altura de sempre', () => {
    expect(alturaDaColuna({ topo: -200, janela: 1000, conteudo: 3000 }).maxima).toBe(976);
  });

  it('quase fora da janela: nunca menos que um mínimo, para a coluna não sumir', () => {
    expect(alturaDaColuna({ topo: 950, janela: 1000, conteudo: 3000 }).maxima).toBe(240);
    expect(alturaDaColuna({ topo: 950, janela: 200, conteudo: 3000 }).maxima).toBe(176);
  });

  it('a reserva: o conteúdo, até a altura de sempre (a página não cresce nem encolhe ao rolar)', () => {
    expect(alturaDaColuna({ topo: 590, janela: 1000, conteudo: 500 }).reserva).toBe(500);
    expect(alturaDaColuna({ topo: 12, janela: 1000, conteudo: 3000 }).reserva).toBe(976);
  });

  // #331: a lateral da revisão gruda embaixo da barra do roteiro (72 px) e deixa 16 px no pé: o alto e o pé são opções
  it('com o alto e o pé próprios: gruda embaixo da barra presa e para antes do pé', () => {
    expect(alturaDaColuna({ topo: 72, janela: 900, conteudo: 3000, alto: 72, pe: 16 })).toEqual({ maxima: 812, reserva: 812 });
    // ainda embaixo da barra do topo do app: só o que cabe até o pé
    expect(alturaDaColuna({ topo: 148, janela: 900, conteudo: 3000, alto: 72, pe: 16 }).maxima).toBe(736);
    expect(alturaDaColuna({ topo: -50, janela: 900, conteudo: 3000, alto: 72, pe: 16 }).maxima).toBe(812);
  });
});

describe('a coluna mais alta que a janela (19/12)', () => {
  it('cabe: gruda no alto, como sempre', () => {
    expect(topoQueMostraOPe({ janela: 900, conteudo: 600, alto: 16, pe: 66 })).toBeNull();
  });
  it('não cabe: gruda quando o pé dela chega ao pé da janela', () => {
    expect(topoQueMostraOPe({ janela: 900, conteudo: 1400, alto: 16, pe: 66 })).toBe(-566);
  });
  it('no limite (a altura e as folgas somam a janela), ainda cabe', () => {
    expect(topoQueMostraOPe({ janela: 900, conteudo: 818, alto: 16, pe: 66 })).toBeNull();
  });
});
