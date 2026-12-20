/* O TC do player da Decupagem (P27 do teste de uso, 20/12/2026): o tempo do vídeo em HH:MM:SS:QQ e o TC escrito à mão,
   com separador ou só os números, lidos da direita para a esquerda como no Premiere e no Avid. */
import { describe, expect, it } from 'vitest';
import { segundosDoTcEscrito, tcDoPlayer } from '../src/modelo/tcDoPlayer';

describe('o TC do player', () => {
  it('o tempo vira HH:MM:SS:QQ, a 30 quadros', () => {
    expect(tcDoPlayer(0)).toBe('00:00:00:00');
    expect(tcDoPlayer(3723.5)).toBe('01:02:03:15');
  });

  it('só os números se leem da direita para a esquerda', () => {
    expect(segundosDoTcEscrito('400')).toBe(4);
    expect(segundosDoTcEscrito('0000400')).toBe(4);
    expect(segundosDoTcEscrito('10000')).toBe(60);
    expect(tcDoPlayer(segundosDoTcEscrito('1021215')!)).toBe('01:02:12:15');
  });

  it('com separador, como no relógio: o de 2 partes é minuto e segundo', () => {
    expect(segundosDoTcEscrito('00:00:04:00')).toBe(4);
    expect(segundosDoTcEscrito('1:02:03')).toBe(62.1);
    expect(segundosDoTcEscrito('06:28')).toBe(388);
  });

  it('o que não é TC fica sem ler', () => {
    expect(segundosDoTcEscrito('')).toBeNull();
    expect(segundosDoTcEscrito('abc')).toBeNull();
    expect(segundosDoTcEscrito('1::2')).toBeNull();
  });
});
