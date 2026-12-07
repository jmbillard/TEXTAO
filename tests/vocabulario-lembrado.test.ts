import { afterEach, describe, expect, it } from 'vitest';
import { lerDataDaClaquete, registrarVocabulario } from '../src/modelo/vocabularios';

/* #507: os nomes das atrações com número, normalizados, ficam lembrados (a leitura das Produções lia a data de cada
   claquete dezenas de vezes, normalizando a lista inteira a cada uma). O lembrado segue o vocabulário e os extras. */
describe('a atração com número na data da claquete, lembrada (#507)', () => {
  afterEach(() => registrarVocabulario(null));
  const CLAQUETE = 'CORRIDA 1/5-12';

  it('o vocabulário novo vale na hora, e o tirado também', () => {
    expect(lerDataDaClaquete(CLAQUETE)).toMatchObject({ dia: 1, mes: 5 });
    registrarVocabulario({ programas: [{ nome: 'Corrida 1', chaves: ['CORRIDA 1'] }], redatores: [] });
    expect(lerDataDaClaquete(CLAQUETE)).toMatchObject({ dia: 5, mes: 12 });
    expect(lerDataDaClaquete(CLAQUETE)).toMatchObject({ dia: 5, mes: 12 });
    registrarVocabulario(null);
    expect(lerDataDaClaquete(CLAQUETE)).toMatchObject({ dia: 1, mes: 5 });
  });

  it('os nomes de fora (extras) valem só na leitura que os traz', () => {
    expect(lerDataDaClaquete(CLAQUETE, 'claquete', ['Corrida 1'])).toMatchObject({ dia: 5, mes: 12 });
    expect(lerDataDaClaquete(CLAQUETE)).toMatchObject({ dia: 1, mes: 5 });
    expect(lerDataDaClaquete(CLAQUETE, 'claquete', ['Outra 2'])).toMatchObject({ dia: 1, mes: 5 });
  });
});
