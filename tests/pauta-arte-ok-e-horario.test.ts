import { describe, expect, it } from 'vitest';
import { ROTULO_DA_ETAPA, ROTULO_DA_ETAPA_NA_PAUTA, gradeDaSemana, type LinhaDaPauta } from '../src/modelo/pauta';

/* A Pauta (#227): a arte entregue é "Arte OK" (na Pauta, "Entregue" parecia a chamada entregue); as outras telas
   continuam com "Entregue". E o horário da Semana na coluna do editor (o mais comum da semana): a célula só mostra o
   dela quando é diferente (troca de turno, plantão). Nomes inventados. */

describe('"Arte OK" na Pauta', () => {
  it('a arte entregue é "Arte OK" na Pauta; os outros estados ficam como estão', () => {
    expect(ROTULO_DA_ETAPA_NA_PAUTA).toEqual({ entrada: 'Entrada', produzindo: 'Produzindo', entregue: 'Arte OK', arquivada: 'Arquivada' });
  });

  it('fora da Pauta, continua "Entregue"', () => {
    expect(ROTULO_DA_ETAPA.entregue).toBe('Entregue');
  });
});

let n = 0;
const linha = (dia: string, editor: string, inicio: string | null, fim = ''): LinhaDaPauta => ({
  id: `rec${++n}`,
  dia,
  editor,
  tipo: 'claquete',
  texto: `Claquete ${n} 30/11`,
  turno: inicio ? { inicio, fim } : null,
  versoes: [],
  semVersao: `Claquete ${n} 30/11`,
});

describe('o horário da Semana na coluna do editor', () => {
  const dias = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26'];
  const [SEG, TER, QUA, QUI] = dias;

  it('a fileira traz o horário mais comum da semana; a célula marca só o diferente', () => {
    const [f] = gradeDaSemana({ dias, editores: ['Ana Manhã'], linhas: [linha(SEG, 'Ana Manhã', '06:00', '15:00'), linha(TER, 'Ana Manhã', '06:00', '15:00'), linha(QUA, 'Ana Manhã', '14:00', '22:00')] });
    expect(f.turno).toEqual({ inicio: '06:00', fim: '15:00' });
    expect(f.celulas.map((c) => c.diferente)).toEqual([false, false, true, false]);
  });

  it('o horário mais comum conta uma vez por dia (muitas claquetes num dia não pesam mais)', () => {
    const [f] = gradeDaSemana({ dias, editores: ['Bia'], linhas: [linha(SEG, 'Bia', '22:00', '06:00'), linha(SEG, 'Bia', '22:00', '06:00'), linha(SEG, 'Bia', '22:00', '06:00'), linha(TER, 'Bia', '06:00', '15:00'), linha(QUA, 'Bia', '06:00', '15:00')] });
    expect(f.turno).toEqual({ inicio: '06:00', fim: '15:00' });
    expect(f.celulas.map((c) => c.diferente)).toEqual([true, false, false, false]);
  });

  it('no empate, o que começa mais cedo; o mesmo início com outro fim é diferente', () => {
    const [f] = gradeDaSemana({ dias, editores: ['Caio'], linhas: [linha(SEG, 'Caio', '14:00', '20:00'), linha(TER, 'Caio', '08:00', '17:00'), linha(QUA, 'Caio', '08:00', '18:00'), linha(QUI, 'Caio', '14:00', '20:00')] });
    expect(f.turno).toEqual({ inicio: '14:00', fim: '20:00' });
    expect(f.celulas.map((c) => c.diferente)).toEqual([false, true, true, false]);
  });

  it('sem horário na semana (ou sem editor), nada na coluna e nada marcado', () => {
    const [f, sobra] = gradeDaSemana({ dias, editores: ['Davi', ''], linhas: [linha(SEG, 'Davi', null), linha(SEG, '', '08:00', '17:00')] });
    expect(f.turno).toBeNull();
    expect(f.celulas.every((c) => !c.diferente)).toBe(true);
    expect(sobra.turno).toBeNull();
  });
});
