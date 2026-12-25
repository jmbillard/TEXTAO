/* A praça que a folha de escrita propõe quando o roteiro ainda não tem uma (19/12/2026): a da claquete do título ou a
   única de quem escreve; nunca a padrão sozinha. Claquetes inventadas. */
import { describe, expect, it } from 'vitest';
import { PRACAS_DE_FABRICA, pracaProposta, unicaPraca } from '../src/modelo/pracas';

describe('a praça proposta pelo título', () => {
  it('a claquete que escreve a praça', () => {
    expect(pracaProposta('RIO SHOW 5/12', null, PRACAS_DE_FABRICA)).toBe('RJ');
  });
  it('sem praça no nome, a única de quem escreve', () => {
    expect(pracaProposta('SHOW 5/12', ['SP'], PRACAS_DE_FABRICA)).toBe('SP');
  });
  it('sem praça no nome e com mais de uma (ou nenhuma) de quem escreve: nada, nem a padrão', () => {
    expect(pracaProposta('SHOW 5/12', ['SP', 'RJ'], PRACAS_DE_FABRICA)).toBeNull();
    expect(pracaProposta('SHOW 5/12', null, PRACAS_DE_FABRICA)).toBeNull();
  });
  it('a do nome vale mais que a de quem escreve', () => {
    expect(pracaProposta('RIO SHOW 5/12', ['SP'], PRACAS_DE_FABRICA)).toBe('RJ');
  });
  it('a única praça da pessoa: com várias ou com todas (null), nenhuma', () => {
    expect(unicaPraca(['SP'])).toBe('SP');
    expect(unicaPraca(['SP', 'RJ'])).toBeNull();
    expect(unicaPraca([])).toBeNull();
    expect(unicaPraca(null)).toBeNull();
  });
});
