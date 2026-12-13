import { describe, expect, it } from 'vitest';
import { artesNaClaquete, diaQueVaiAoAr, resumoDaProducao, type ProducaoNaPauta } from '../src/modelo/pauta';
import { partesDaProducaoNaPauta } from '../src/modelo/pautaNaSanfona';

/* As artes prontas na claquete da Pauta (o mock-up aprovado: "Entregue · 2 artes prontas"): as marcadas no checklist
   da Produção, a mesma conta da janela do After e do card aberto (#146). */

let n = 0;
const p = (artes: number | null, prontas?: number): ProducaoNaPauta => ({ id: `p${++n}`, claquete: '', praca: '', etapa: 'produzindo', artes, ...(prontas === undefined ? {} : { prontas }), designers: [], alta: false, entradaEm: null, entregaEm: null });

describe('as artes prontas da claquete', () => {
  it('escreve quantas estão prontas como o card de Produções: nenhuma, algumas ou todas', () => {
    // #569: a escrita de toda tela, "N de M", com a palavra
    expect(artesNaClaquete(3, 0)).toBe('0 de 3 artes');
    expect(artesNaClaquete(1, 0)).toBe('0 de 1 arte');
    expect(artesNaClaquete(3, 2)).toBe('2 de 3 artes');
    expect(artesNaClaquete(3, 3)).toBe('3 de 3 artes');
    expect(artesNaClaquete(1, 1)).toBe('1 de 1 arte');
    expect(artesNaClaquete(null, 0)).toBe('');
  });
  it('#382: no card entregue, só as artes, sem a conta (Entregue vale como pronto)', () => {
    expect(artesNaClaquete(3, 0, 'entregue')).toBe('3 artes');
    expect(artesNaClaquete(3, 3, 'entregue')).toBe('3 artes');
    expect(artesNaClaquete(1, 1, 'entregue')).toBe('1 arte');
    expect(artesNaClaquete(3, 1, 'produzindo')).toBe('1 de 3 artes');
  });
  it('#382: na Pauta, a claquete "Arte OK" (que o servidor conta toda pronta) mostra só as artes', () => {
    const entregue: ProducaoNaPauta = { ...p(3, 3), etapa: 'entregue', designers: ['Lia Moraes'], praca: 'SP' };
    expect(partesDaProducaoNaPauta([entregue])).toEqual({ etapa: 'entregue', partes: ['3 artes', 'Lia Moraes', 'SP'] });
  });
  it('o resumo soma as prontas das praças, sem passar das artes de cada uma', () => {
    expect(resumoDaProducao([p(2, 1), p(1, 1)])).toMatchObject({ artes: 3, prontas: 2 });
    expect(resumoDaProducao([p(2, 5)])).toMatchObject({ artes: 2, prontas: 2 });
    expect(resumoDaProducao([p(null), p(2)])).toMatchObject({ artes: 2, prontas: 0 });
  });
});

describe('quando a claquete vai ao ar (a ficha, o mock-up)', () => {
  it('pela data escrita na claquete, no ano mais perto do dia da pauta; sem data, null', () => {
    expect(diaQueVaiAoAr('Novela Sol 5/12 (H)', '2026-11-27')).toBe('2026-12-05');
    expect(diaQueVaiAoAr('Festa(Prologo)3/1 (AH)', '2026-12-30')).toBe('2027-01-03');
    expect(diaQueVaiAoAr('Show da Tarde 28/11 SP', '2026-11-28')).toBe('2026-11-28');
    expect(diaQueVaiAoAr('ESPECIAL (MES)', '2026-11-27')).toBeNull();
  });
});
