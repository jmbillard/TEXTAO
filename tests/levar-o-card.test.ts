import { describe, expect, it, vi } from 'vitest';
import { criarLevada } from '../src/ui/levarOCard';

/* Quem levou o item no ar: a pessoa ou a tela. Os lugares são faixas da altura, que a "tela" muda no meio do gesto. O
   item sobe em (50, 180) numa janela de 300 por 220: sobram 40 px até o pé, 180 até o topo e 50 até a esquerda. */
const SUBIU = { x: 50, y: 180 };
const naTela = (corte = 200, subiuEm = SUBIU) => {
  const tela = { corte };
  const levada = criarLevada({ subiuEm, lugar: 'produzindo|c', area: { cima: 0, baixo: 220, esquerda: 0, direita: 300 }, sob: (p) => (p.x < 0 ? null : p.y < tela.corte ? 'produzindo|c' : 'entregue|') });
  return { tela, levada };
};

describe('quem levou o item', () => {
  it('a pessoa atravessa a divisa: o lugar novo vale na hora', () => {
    const { levada } = naTela();
    expect(levada.foi({ x: 50, y: 195 })).toBe(true);
    expect(levada.foi({ x: 50, y: 204 })).toBe(true);
    expect(levada.foi({ x: 50, y: 204 })).toBe(true);
  });

  it('o lugar que chega embaixo do ponteiro parado não vale, nem com o tremor', () => {
    const { tela, levada } = naTela();
    tela.corte = 100;
    expect(levada.foi({ x: 50, y: 180 })).toBe(false);
    expect(levada.foi({ x: 56, y: 194 })).toBe(false);
    // solto onde está, sem andar de novo
    expect(levada.foi({ x: 56, y: 194 })).toBe(false);
    // andou de propósito dentro dele: vale
    expect(levada.foi({ x: 56, y: 210 })).toBe(true);
  });

  it('vale para o lugar dentro da coluna: o vizinho que sai sozinho não muda a ordem', () => {
    const fila = ['a', 'b', 'd', 'e'];
    const antes = (y: number) => `produzindo|${fila.find((_, i) => i * 50 + 25 > y) ?? ''}`;
    const levada = criarLevada({ subiuEm: { x: 50, y: 110 }, lugar: 'produzindo|d', area: { cima: 0, baixo: 800, esquerda: 0, direita: 300 }, sob: (p) => antes(p.y) });
    expect(levada.foi({ x: 65, y: 110 })).toBe(true);
    fila.splice(0, 2);
    expect(antes(110)).toBe('produzindo|');
    expect(levada.foi({ x: 65, y: 110 })).toBe(false);
  });

  it('a tela volta ao que era: o lugar de onde ele saiu vale de novo', () => {
    const { tela, levada } = naTela();
    tela.corte = 100;
    levada.foi({ x: 52, y: 182 });
    tela.corte = 200;
    expect(levada.foi({ x: 52, y: 182 })).toBe(true);
  });

  it('a coluna que as vagas do arrasto tiraram e devolveram vale quando elas assentam', () => {
    const { tela, levada } = naTela();
    expect(levada.foi({ x: 50, y: 204 })).toBe(true);
    // a vaga de origem fecha, a coluna sai de baixo do ponteiro, ele anda, e ela volta
    tela.corte = 260;
    expect(levada.foi({ x: 50, y: 230 })).toBe(true);
    tela.corte = 200;
    expect(levada.foi({ x: 50, y: 230 })).toBe(false);
    levada.assentou();
    expect(levada.foi({ x: 50, y: 230 })).toBe(true);
  });

  it('o mesmo ponto é até 10 px de onde o item subiu', () => {
    const { levada } = naTela();
    expect(levada.noMesmoPonto({ x: 56, y: 186 })).toBe(true);
    expect(levada.noMesmoPonto({ x: 50, y: 195 })).toBe(false);
  });
});

describe('a tela que rola com o item no ar', () => {
  it('pela borda: vale o que ficou embaixo do ponteiro, mas o ponto de onde ele subiu continua sem mudar nada', () => {
    const { tela, levada } = naTela();
    levada.foi({ x: 50, y: 206 });
    tela.corte = 100;
    levada.rolouPelaBorda();
    expect(levada.foi({ x: 50, y: 206 })).toBe(true);
    expect(levada.noMesmoPonto({ x: 50, y: 206 })).toBe(false);
    expect(levada.noMesmoPonto({ x: 50, y: 184 })).toBe(true);
  });

  it('pela roda, girada com o item no ar: vale o que ficou embaixo, também no ponto de onde ele subiu', () => {
    const { tela, levada } = naTela();
    levada.girouARoda();
    tela.corte = 100;
    expect(levada.rolou()).toBe(true);
    expect(levada.foi(SUBIU)).toBe(true);
    expect(levada.noMesmoPonto(SUBIU)).toBe(false);
  });

  it('por outro motivo (a tela que se arruma, a roda de antes), a proteção fica', () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    const { tela, levada } = naTela();
    tela.corte = 100;
    expect(levada.rolou()).toBe(false);
    levada.girouARoda();
    vi.advanceTimersByTime(600);
    expect(levada.rolou()).toBe(false);
    expect(levada.noMesmoPonto(SUBIU)).toBe(true);
    expect(levada.foi(SUBIU)).toBe(false);
    vi.useRealTimers();
  });
});

describe('a borda que rola a tela', () => {
  it('só rola na direção em que o item foi levado', () => {
    const { levada } = naTela();
    expect(levada.rumoA('cima')).toBe(false);
    levada.foi({ x: 50, y: 160 });
    expect(levada.rumoA('cima')).toBe(false);
    levada.foi({ x: 50, y: 150 });
    expect(levada.rumoA('cima')).toBe(true);
    expect(levada.rumoA('baixo')).toBe(false);
    expect(levada.rumoA('direita')).toBe(false);
  });

  it('conta de onde ele subiu até onde está agora: quem foi e voltou não levou', () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    const { levada } = naTela();
    levada.foi({ x: 50, y: 140 });
    levada.foi({ x: 50, y: 182 });
    expect(levada.rumoA('baixo')).toBe(false);
    vi.advanceTimersByTime(5000);
    expect(levada.rumoA('baixo')).toBe(false);
    vi.useRealTimers();
  });

  it('perto da borda, é chegar quase nela: um escorregão não basta', () => {
    const rola = (sobra: number, andou: number) => {
      const { levada } = naTela(400, { x: 50, y: 220 - sobra });
      levada.foi({ x: 50, y: 220 - sobra + andou });
      return levada.rumoA('baixo');
    };
    // a 22 px do pé, até 6 dele
    expect(rola(22, 12)).toBe(false);
    expect(rola(22, 15)).toBe(false);
    expect(rola(22, 16)).toBe(true);
    // de 30 px em diante, os 24 de sempre
    expect(rola(30, 16)).toBe(false);
    expect(rola(30, 24)).toBe(true);
    expect(rola(44, 23)).toBe(false);
    // a 14, sempre mais que o tremor da mão
    expect(rola(14, 10)).toBe(false);
    expect(rola(14, 11)).toBe(true);
  });

  it('vale igual nas quatro bordas', () => {
    const area = { cima: 0, baixo: 100, esquerda: 0, direita: 100 };
    for (const [borda, de, dx, dy] of [['cima', { x: 50, y: 22 }, 0, -1], ['baixo', { x: 50, y: 78 }, 0, 1], ['esquerda', { x: 22, y: 50 }, -1, 0], ['direita', { x: 78, y: 50 }, 1, 0]] as const) {
      const levada = criarLevada({ subiuEm: de, lugar: 'a', area, sob: () => 'a' });
      levada.foi({ x: de.x + dx * 12, y: de.y + dy * 12 });
      expect(levada.rumoA(borda), borda).toBe(false);
      levada.foi({ x: de.x + dx * 16, y: de.y + dy * 16 });
      expect(levada.rumoA(borda), borda).toBe(true);
    }
  });

  it('encostado na borda, parado não rola', () => {
    const { levada } = naTela(400, { x: 0, y: 220 });
    expect(levada.rumoA('baixo')).toBe(false);
    expect(levada.rumoA('esquerda')).toBe(false);
  });
});
