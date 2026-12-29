import { describe, expect, it, vi } from 'vitest';
import { criarLevada } from '../src/ui/levarOCard';

/* Quem levou o card no ar: a pessoa ou a tela. As colunas são faixas da altura, que a "tela" muda no meio do gesto. */
const naTela = (alturaDaPrimeira: number) => {
  const tela = { corte: alturaDaPrimeira };
  const levada = criarLevada({ subiuEm: { x: 50, y: 180 }, coluna: 'produzindo', sob: (p) => (p.x < 0 ? null : p.y < tela.corte ? 'produzindo' : 'entregue') });
  return { tela, levada };
};

describe('quem levou o card', () => {
  it('a pessoa atravessa a divisa: a coluna nova vale na hora', () => {
    const { levada } = naTela(200);
    expect(levada.foi({ x: 50, y: 195 })).toBe(true);
    expect(levada.foi({ x: 50, y: 204 })).toBe(true);
    expect(levada.foi({ x: 50, y: 204 })).toBe(true);
  });

  it('a coluna que chega embaixo do ponteiro parado não vale, nem com o tremor', () => {
    const { tela, levada } = naTela(200);
    tela.corte = 100;
    expect(levada.foi({ x: 50, y: 180 })).toBe(false);
    expect(levada.foi({ x: 56, y: 194 })).toBe(false);
    // solto onde está, sem andar de novo
    expect(levada.foi({ x: 56, y: 194 })).toBe(false);
    // andou de propósito dentro dela: vale
    expect(levada.foi({ x: 56, y: 210 })).toBe(true);
  });

  it('a tela volta ao que era: a coluna de onde ele saiu vale de novo', () => {
    const { tela, levada } = naTela(200);
    tela.corte = 100;
    levada.foi({ x: 52, y: 182 });
    tela.corte = 200;
    expect(levada.foi({ x: 52, y: 182 })).toBe(true);
  });

  it('a rolagem que a pessoa pediu vale com o ponteiro parado', () => {
    const { tela, levada } = naTela(200);
    tela.corte = 100;
    levada.rolouPelaPessoa();
    expect(levada.foi({ x: 50, y: 180 })).toBe(true);
    expect(levada.noMesmoPonto({ x: 50, y: 180 })).toBe(false);
  });

  it('o mesmo ponto é até 10 px de onde o card subiu', () => {
    const { levada } = naTela(200);
    expect(levada.noMesmoPonto({ x: 56, y: 186 })).toBe(true);
    expect(levada.noMesmoPonto({ x: 50, y: 195 })).toBe(false);
  });

  it('a borda só rola a tela quando o card foi levado na direção dela', () => {
    const { levada } = naTela(200);
    expect(levada.rumoA('baixo')).toBe(false);
    levada.foi({ x: 50, y: 194 });
    expect(levada.rumoA('baixo')).toBe(false);
    levada.foi({ x: 50, y: 210 });
    expect(levada.rumoA('baixo')).toBe(true);
    expect(levada.rumoA('cima')).toBe(false);
    expect(levada.rumoA('direita')).toBe(false);
  });

  it('foi e voltou para perto de onde subiu: a borda espera um pouco antes de rolar', () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    const { levada } = naTela(200);
    levada.foi({ x: 50, y: 140 });
    levada.foi({ x: 50, y: 182 });
    expect(levada.rumoA('baixo')).toBe(false);
    vi.advanceTimersByTime(450);
    expect(levada.rumoA('baixo')).toBe(true);
    vi.useRealTimers();
  });
});
