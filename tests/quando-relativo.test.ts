import { describe, expect, it } from 'vitest';
import { quandoEscrito } from '../src/modelo/prazo';

/* O quando da linha do tempo do card aberto (#295): relativo, pelo relógio de São Paulo ("hoje 12:18", "ontem 17:40",
   o dia da semana até seis dias atrás, depois a data), com a data e a hora completas à parte (o `title`). */
describe('o quando relativo da linha do tempo (#295)', () => {
  // quarta, 2/12/2026, meio-dia em São Paulo
  const agora = Date.parse('2026-12-02T15:00:00.000Z');

  it('hoje e ontem, com a hora de São Paulo', () => {
    expect(quandoEscrito('2026-12-02T15:18:00.000Z', agora).curto).toBe('hoje 12:18');
    expect(quandoEscrito('2026-12-01T20:40:00.000Z', agora).curto).toBe('ontem 17:40');
    // a hora com dois dígitos
    expect(quandoEscrito('2026-12-02T12:05:00.000Z', agora).curto).toBe('hoje 09:05');
  });

  it('a virada da meia-noite é a de São Paulo, não a de UTC', () => {
    // 23:59 de terça em São Paulo já é quarta em UTC: ontem
    expect(quandoEscrito('2026-12-02T02:59:00.000Z', agora).curto).toBe('ontem 23:59');
    // a meia-noite de quarta em São Paulo: hoje
    expect(quandoEscrito('2026-12-02T03:00:00.000Z', agora).curto).toBe('hoje 00:00');
    // a meia-noite de UTC é a noite de terça em São Paulo
    expect(quandoEscrito('2026-12-02T00:30:00.000Z', agora).curto).toBe('ontem 21:30');
    // logo depois da meia-noite, o que foi há dez minutos já é ontem
    const depoisDaMeiaNoite = Date.parse('2026-12-02T03:05:00.000Z');
    expect(quandoEscrito('2026-12-02T02:55:00.000Z', depoisDaMeiaNoite).curto).toBe('ontem 23:55');
    expect(quandoEscrito('2026-12-02T03:01:00.000Z', depoisDaMeiaNoite).curto).toBe('hoje 00:01');
  });

  it('mais antigo que ontem, o dia da semana até seis dias atrás; antes disso, a data', () => {
    expect(quandoEscrito('2026-11-30T12:12:00.000Z', agora).curto).toBe('seg 09:12');
    expect(quandoEscrito('2026-11-26T12:12:00.000Z', agora).curto).toBe('qui 09:12');
    // há sete dias, o mesmo dia da semana de hoje: a data, para não confundir
    expect(quandoEscrito('2026-11-25T12:12:00.000Z', agora).curto).toBe('25/11 09:12');
    expect(quandoEscrito('2026-11-24T12:12:00.000Z', agora).curto).toBe('24/11 09:12');
    // em outro ano, com o ano
    expect(quandoEscrito('2025-11-24T12:12:00.000Z', agora).curto).toBe('24/11/2025 09:12');
  });

  it('a data e a hora completas, para o title', () => {
    expect(quandoEscrito('2026-11-30T12:12:00.000Z', agora).completo).toBe('segunda-feira, 30/11/2026 às 09:12');
    expect(quandoEscrito('2026-12-02T02:59:00.000Z', agora).completo).toBe('terça-feira, 01/12/2026 às 23:59');
  });

  it('o que não é um instante fica como veio', () => {
    expect(quandoEscrito('amanhã', agora)).toEqual({ curto: 'amanhã', completo: 'amanhã' });
  });
});
