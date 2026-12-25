// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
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

  it('a Produção "3/12 N" acha a linha que a pauta grava como "(N)", e não a de outro código; a escrita com a letra vem antes', () => {
    const com = (...claquetes: string[]) => criarPauta({}, vocabularioCom([]), null, null, copiaCom(claquetes.map((claquete) => ({ claquete, dia: '2026-12-03' }))));
    for (const letra of ['M', 'P', 'N', 'H']) {
      for (const linha of [`CCXP 3/12 (${letra})`, `CCXP 3/12 ${letra}`]) expect(com(linha).claqueteDaPlanilha(`CCXP 3/12 ${letra}`), linha).toBe(linha);
      expect(com('CCXP 3/12 (AH)', 'CCXP 3/12').claqueteDaPlanilha(`CCXP 3/12 ${letra}`)).toBe('');
      expect(com(`CCXP 3/12 ${letra} (AH)`, `CCXP 3/12 (${letra})`).claqueteDaPlanilha(`CCXP 3/12 ${letra}`)).toBe(`CCXP 3/12 ${letra} (AH)`);
    }
    expect(com('CCXP 3/12 (D)').claqueteDaPlanilha('CCXP 3/12 D')).toBe('');
    // a A é a primeira chamada, e o código solto continua achando a linha
    for (const fim of ['A', 'AH', 'Dp']) expect(com('CCXP 3/12 (NAH)').claqueteDaPlanilha(`CCXP 3/12 ${fim}`), fim).toBe('CCXP 3/12 (NAH)');
  });

  it('lida antes de a pauta chegar (o servidor acabou de subir), a linha aparece em 1 segundo, e não em 30', () => {
    vi.useFakeTimers();
    try {
      const linhas: { claquete: string; dia: string }[] = [];
      const pauta = criarPauta({}, vocabularioCom([]), null, null, copiaCom(linhas));
      expect(pauta.claqueteDaPlanilha('CCXP 3/12')).toBe('');
      linhas.push({ claquete: 'CCXP 3/12 (AH)', dia: '2026-12-03' });
      vi.advanceTimersByTime(1000);
      expect(pauta.claqueteDaPlanilha('CCXP 3/12')).toBe('CCXP 3/12 (AH)');
    } finally {
      vi.useRealTimers();
    }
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
