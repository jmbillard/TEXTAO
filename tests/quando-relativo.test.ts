import { describe, expect, it } from 'vitest';
import { quandoEscrito } from '../src/modelo/prazo';
import type { DiaNaEscala } from '../src/modelo/minhaEscala';
import { quandoFoi } from '../src/ui/pecasDaConfiguracao';
import { turnoDoDia } from '../src/ui/SuaSemana';
import { instanteDaAgenda, quandoFoiAprovado } from '../src/ui/util';

/* O quando da linha do tempo do card aberto (#295): relativo, pelo relógio de São Paulo ("hoje 12h18", "ontem 17h40",
   o dia da semana até seis dias atrás, depois a data), com a data e a hora completas à parte (o `title`). */
describe('o quando relativo da linha do tempo (#295)', () => {
  // quarta, 2/12/2026, meio-dia em São Paulo
  const agora = Date.parse('2026-12-02T15:00:00.000Z');

  it('hoje e ontem, com a hora de São Paulo', () => {
    expect(quandoEscrito('2026-12-02T15:18:00.000Z', agora).curto).toBe('hoje 12h18');
    expect(quandoEscrito('2026-12-01T20:40:00.000Z', agora).curto).toBe('ontem 17h40');
    // a hora sem o zero na frente
    expect(quandoEscrito('2026-12-02T12:05:00.000Z', agora).curto).toBe('hoje 9h05');
  });

  it('a virada da meia-noite é a de São Paulo, não a de UTC', () => {
    // 23h59 de terça em São Paulo já é quarta em UTC: ontem
    expect(quandoEscrito('2026-12-02T02:59:00.000Z', agora).curto).toBe('ontem 23h59');
    // a meia-noite de quarta em São Paulo: hoje
    expect(quandoEscrito('2026-12-02T03:00:00.000Z', agora).curto).toBe('hoje 0h');
    // a meia-noite de UTC é a noite de terça em São Paulo
    expect(quandoEscrito('2026-12-02T00:30:00.000Z', agora).curto).toBe('ontem 21h30');
    // logo depois da meia-noite, o que foi há dez minutos já é ontem
    const depoisDaMeiaNoite = Date.parse('2026-12-02T03:05:00.000Z');
    expect(quandoEscrito('2026-12-02T02:55:00.000Z', depoisDaMeiaNoite).curto).toBe('ontem 23h55');
    expect(quandoEscrito('2026-12-02T03:01:00.000Z', depoisDaMeiaNoite).curto).toBe('hoje 0h01');
  });

  it('mais antigo que ontem, o dia da semana até seis dias atrás; antes disso, a data', () => {
    expect(quandoEscrito('2026-11-30T12:12:00.000Z', agora).curto).toBe('seg 9h12');
    expect(quandoEscrito('2026-11-26T12:12:00.000Z', agora).curto).toBe('qui 9h12');
    // há sete dias, o mesmo dia da semana de hoje: a data, para não confundir
    expect(quandoEscrito('2026-11-25T12:12:00.000Z', agora).curto).toBe('25/11 9h12');
    expect(quandoEscrito('2026-11-24T12:12:00.000Z', agora).curto).toBe('24/11 9h12');
    // em outro ano, com o ano
    expect(quandoEscrito('2025-11-24T12:12:00.000Z', agora).curto).toBe('24/11/2025 9h12');
  });

  it('a data e a hora completas, para o title', () => {
    expect(quandoEscrito('2026-11-30T12:12:00.000Z', agora).completo).toBe('segunda-feira, 30/11/2026 às 9h12');
    expect(quandoEscrito('2026-12-02T02:59:00.000Z', agora).completo).toBe('terça-feira, 01/12/2026 às 23h59');
  });

  it('o que não é um instante fica como veio', () => {
    expect(quandoEscrito('amanhã', agora)).toEqual({ curto: 'amanhã', completo: 'amanhã' });
  });
});

describe('a hora escrita na tela', () => {
  it('é sempre a do app, "9h40" e "8h"', () => {
    // a Configuração escreve no relógio da máquina; a agenda, no de São Paulo (UTC-3)
    expect(quandoFoi(new Date(2026, 11, 1, 8, 0).toISOString(), new Date(2026, 11, 2, 12, 0))).toBe('ontem, 8h');
    expect(instanteDaAgenda('2026-11-27T23:05:00-03:00')).toBe('sex 27/11 23h05');
    expect(instanteDaAgenda('2026-12-01T08:00:00-03:00')).toBe('ter 01/12 8h');
    expect(quandoFoiAprovado('2026-12-02T12:05:00.000Z', new Date('2026-12-02T15:00:00.000Z'))).toBe('de hoje às 9h05');
  });

  it('o turno da Sua semana não dobra o "h" na meia hora', () => {
    const dia = { estado: 'trabalha', inicio: '09:30', fim: '18:00', turno: '' } as DiaNaEscala;
    expect(turnoDoDia(dia)).toBe('9h30–18h');
  });
});
