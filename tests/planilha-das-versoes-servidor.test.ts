// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarPauta } from '../servidor/pauta.mjs';

/* #334: a claquete como a planilha da edição a escreve, achada pela chave do apelido (sem o código e sem a praça no
   fim), na hora: da cópia das linhas da pauta (o Postgres) e da pauta lida pela API (o vocabulário). Na mesma chave,
   vale a linha mais recente. Claquetes fictícias. */

const copiaCom = (linhas: { claquete: string; dia: string; key?: string }[]) => ({
  ler: (chave: string) => (chave === 'pauta-pg-linhas' ? { dados: { dias: {}, linhas } } : null),
  guardar: () => {},
});
const vocabularioCom = (pauta: { chave: string; editor: string; claquete: string }[]) => ({ ler: async () => ({ pauta }), naHora: () => ({ pauta }) });

describe('claqueteDaPlanilha (#334)', () => {
  it('acha a linha da planilha pela chave, com o código dela; sem a linha, ""', () => {
    const pauta = criarPauta({}, vocabularioCom([]), null, null, copiaCom([{ claquete: 'CCXP 3/12 (AH)', dia: '2026-12-03' }]));
    expect(pauta.claqueteDaPlanilha('CCXP 3/12')).toBe('CCXP 3/12 (AH)');
    // o código não atrapalha a chave; a letra da chamada é outra claquete
    expect(pauta.claqueteDaPlanilha('CCXP 3/12 (H)')).toBe('CCXP 3/12 (AH)');
    for (const letra of ['B', 'D']) expect(pauta.claqueteDaPlanilha(`CCXP 3/12 ${letra}`), letra).toBe('');
    expect(pauta.claqueteDaPlanilha('Outra 3/12')).toBe('');
    expect(pauta.claqueteDaPlanilha('')).toBe('');
  });

  it('a mesma chave em dois dias: vale a linha mais recente; a da cópia vale sobre a da API', () => {
    const pauta = criarPauta(
      {},
      vocabularioCom([{ chave: 'SHOW 28 12', editor: 'Editor Fictício', claquete: 'SHOW 28/12 (A)' }]),
      null,
      null,
      copiaCom([
        { claquete: 'SHOW 28/12 (DIA)', dia: '2026-12-26' },
        { claquete: 'SHOW 28/12 (H)', dia: '2026-12-28' },
      ]),
    );
    expect(pauta.claqueteDaPlanilha('SHOW 28/12')).toBe('SHOW 28/12 (H)');
  });

  it('sem o Postgres, a pauta lida pela API', () => {
    const pauta = criarPauta({}, vocabularioCom([{ chave: 'FESTA 27 11', editor: 'Editor Fictício', claquete: 'FESTA 27/11 (DIA)' }]), null, null, null);
    expect(pauta.claqueteDaPlanilha('FESTA 27/11')).toBe('FESTA 27/11 (DIA)');
  });
});
