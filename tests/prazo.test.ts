import { describe, expect, it } from 'vitest';
import { atrasou, diaEHoraDoPrazo, diasDoBalao, ehPrazo, horaCurta, horaDigitada, prazoDe, prazoDoDiaDeAntes } from '../src/modelo/prazo';

/* O prazo da Produção (#222): o deadline, com dia e hora de São Paulo, separado da exibição. */
describe('o prazo da Produção (#222)', () => {
  it('o dia e a hora de São Paulo viram o instante (UTC), e voltam iguais', () => {
    const p = prazoDe('2026-11-30', '15:00');
    expect(p).toBe('2026-11-30T18:00:00.000Z');
    expect(diaEHoraDoPrazo(p!)).toEqual({ dia: '2026-11-30', hora: '15:00' });
    // a hora da noite que em UTC já é o dia seguinte
    expect(diaEHoraDoPrazo(prazoDe('2026-11-30', '22:30')!)).toEqual({ dia: '2026-11-30', hora: '22:30' });
  });

  it('recusa o dia que não existe e a hora que não é hora', () => {
    expect(prazoDe('2026-02-31', '12:00')).toBeNull();
    expect(prazoDe('2026-11-30', '25:00')).toBeNull();
    expect(prazoDe('2026-11-30', '15h')).toBeNull();
  });

  it('o prazo é o instante; o dia sozinho (o de antes) não é', () => {
    expect(ehPrazo('2026-11-30T18:00:00.000Z')).toBe(true);
    expect(ehPrazo('2026-11-30')).toBe(false);
    expect(ehPrazo('amanhã')).toBe(false);
    expect(ehPrazo(null)).toBe(false);
  });

  it('o prazo de antes (só o dia) vira o dia às 18h; o que já é prazo fica', () => {
    expect(prazoDoDiaDeAntes('2026-12-04')).toBe('2026-12-04T21:00:00.000Z');
    expect(prazoDoDiaDeAntes('2026-12-04T13:00:00.000Z')).toBe('2026-12-04T13:00:00.000Z');
    expect(prazoDoDiaDeAntes('')).toBeNull();
    expect(prazoDoDiaDeAntes('lixo')).toBeNull();
  });

  it('a outra hora, escrita em 24h no padrão do app (sem o seletor do navegador, que segue o idioma do sistema)', () => {
    expect(['15', '15h', '15:30', '15h30', '1530', '9', '9h05', ' 20 h '].map(horaDigitada)).toEqual(['15:00', '15:00', '15:30', '15:30', '15:30', '09:00', '09:05', '20:00']);
    for (const t of ['', '25', '15:60', '3 PM', 'meio-dia', '15:3']) expect(horaDigitada(t)).toBeNull();
  });

  it('a hora curta: "15h", "15h30"', () => {
    expect(horaCurta('15:00')).toBe('15h');
    expect(horaCurta('09:30')).toBe('9h30');
  });

  it('o "atrasou" vem só do prazo: passou e não foi entregue; sem prazo, nunca', () => {
    const agora = Date.parse('2026-11-30T19:00:00.000Z');
    expect(atrasou({ prazo: '2026-11-30T18:00:00.000Z', etapa: 'produzindo' }, agora)).toBe(true);
    expect(atrasou({ prazo: '2026-11-30T18:00:00.000Z', etapa: 'entregue' }, agora)).toBe(false);
    expect(atrasou({ prazo: '2026-11-30T20:00:00.000Z', etapa: 'entrada' }, agora)).toBe(false);
    expect(atrasou({ prazo: null, etapa: 'entrada' }, agora)).toBe(false);
  });

  it('os dias do balão: sete, de hoje em diante, sem os domingos', () => {
    // 28/11/2026 é sábado
    expect(diasDoBalao('2026-11-28')).toEqual(['2026-11-28', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
  });
});
