import { describe, expect, it } from 'vitest';
import { letraEVersaoNaTela, marcaDaLetraEVersao, marcaNaTela } from '../src/modelo/letraEVersao';
import { marcaDoEnvio } from '../src/modelo/enviar';
import { linhaDoTempoDoCard } from '../src/modelo/linhaDoTempo';

/* A regra de 08/12/2026: a letra A e a V1 nunca aparecem na tela; só a partir da segunda (B, V2, B V2…). */
describe('a A e a V1 nunca aparecem', () => {
  it('a marca só diz o que não é o início', () => {
    expect(marcaDaLetraEVersao({ letra: 'A', versao: 1 })).toBe('');
    expect(letraEVersaoNaTela({ letra: 'A', versao: 1 })).toBe('a primeira');
    expect(letraEVersaoNaTela({ letra: 'A', versao: 2 })).toBe('V2');
    expect(letraEVersaoNaTela({ letra: 'B', versao: 1 })).toBe('B');
    expect(letraEVersaoNaTela({ letra: 'B', versao: 2 })).toBe('B V2');
  });

  it('a marca guardada por extenso ("V1", "A V1", "B V1") perde a A e a V1', () => {
    expect(marcaNaTela('V1')).toBe('a primeira');
    expect(marcaNaTela('A V1')).toBe('a primeira');
    expect(marcaNaTela(null)).toBe('a primeira');
    expect(marcaNaTela('B V1')).toBe('B');
    expect(marcaNaTela('A V2')).toBe('V2');
    expect(marcaNaTela('V2')).toBe('V2');
  });

  it('a marca do envio no histórico não escreve a V1', () => {
    expect(marcaDoEnvio({ letra: undefined, versao: undefined })).not.toMatch(/V1|\bA\b/);
    expect(marcaDoEnvio({ letra: 'B', versao: 2 })).toBe('B V2');
  });

  it('a linha do tempo não escreve a V1 (o antes e o depois guardados com ela)', () => {
    const frase = (campo: string, antes: string | null, depois: string | null) =>
      linhaDoTempoDoCard([{ tipo: 'versao-do-roteiro', campo, antes, depois, quem: 'Lia', quando: '2026-12-08T10:00:00.000Z' } as never])
        .map((i) => i.texto)
        .join('|');
    expect(frase('corrigida', 'V1', 'B')).not.toMatch(/V1/);
    expect(frase('corrigida', 'V2', 'B')).toMatch(/V2 → B/);
    expect(frase('nova', 'V1', 'V2')).toMatch(/para a V2/);
    expect(frase('nova', 'V2', 'V1')).not.toMatch(/V1/);
  });
});
