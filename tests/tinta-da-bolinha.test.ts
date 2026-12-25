import { describe, expect, it } from 'vitest';
import { tintaDaBolinha } from '../src/modelo/tintaDaBolinha';

describe('a tinta do texto da bolinha', () => {
  it('leva para o lado do branco maior: o "VM" anda para a direita, o "LD" para a esquerda, o "MM" fica', () => {
    expect(tintaDaBolinha('VM').inter).toBeCloseTo(0.0245);
    expect(tintaDaBolinha('LD').inter).toBeCloseTo(-0.011);
    expect(tintaDaBolinha('MM').inter).toBe(0);
  });

  it('a letra com acento conta como a letra, e a que a tabela não conhece fica no meio da caixa', () => {
    expect(tintaDaBolinha('ÁÇ')).toEqual(tintaDaBolinha('AC'));
    expect(tintaDaBolinha('Ж').inter).toBe(0);
    expect(tintaDaBolinha('').inter).toBe(0);
  });

  it('o número tem a tabela dos algarismos de largura fixa e a da Chakra Petch (o Cyberpunk), e só o sinal sozinho tem o meio próprio', () => {
    expect(tintaDaBolinha('1').chakra).toBeCloseTo(0.0225);
    expect(tintaDaBolinha('1').tabular).toBeCloseTo(-0.0095);
    expect(tintaDaBolinha('+3').meioDoSinal).toBeUndefined();
    expect(tintaDaBolinha('+').meioDoSinal).toBe(0.288);
    expect(tintaDaBolinha('–').meioDoSinal).toBe(0.303);
  });
});
