import { describe, expect, it } from 'vitest';
import { periodoNaContagem } from '../src/ui/fila';
import { diaDoNumero, EIXO_DA_SEMANA, numeroDoDia } from '../src/ui/trocaDaPauta';

/* Os contadores da Pauta (#170): o seletor de datas conta como o da agenda (No Trello), pelas datas, e o
   período é "16 a 22 nov" (o mês da esquerda só na virada). */

const n = numeroDoDia;
const extenso = (p: ReturnType<typeof periodoNaContagem>) => `${p.dia1}${p.mes1} a ${p.dia2}${p.mes2}`;

describe('o seletor de datas da Pauta', () => {
  it('o número do dia vai e volta', () => {
    expect(diaDoNumero(n('2026-11-16'))).toBe('2026-11-16');
    expect(n('2026-11-23') - n('2026-11-16')).toBe(7);
  });

  it('a Semana parada: o período escrito, com o mês da esquerda só na virada', () => {
    const k = n('2026-11-16');
    expect(extenso(periodoNaContagem(EIXO_DA_SEMANA, k, k, 1))).toBe('16 a 22 nov');
    const v = n('2026-11-30');
    expect(extenso(periodoNaContagem(EIXO_DA_SEMANA, v, v, 1))).toBe('30 nov a 6 dez');
  });

  it('a Semana contando: os dias passam pelas datas, sem pular o alvo nem um mês errado', () => {
    const de = n('2026-11-16');
    const para = n('2026-11-23');
    const dias = [0, 0.1, 0.3, 0.6, 1].map((p) => periodoNaContagem(EIXO_DA_SEMANA, de, para, p).dia1);
    expect(dias[0]).toBe(16);
    expect(dias.at(-1)).toBe(23);
    for (let i = 1; i < dias.length; i++) expect(dias[i]).toBeGreaterThanOrEqual(dias[i - 1]);
    // indo para a virada do mês, os meses ficam apagados (com os da partida) até o fim
    const virada = periodoNaContagem(EIXO_DA_SEMANA, para, n('2026-11-30'), 0.5);
    expect(virada).toMatchObject({ mesesApagados: true, mes1: '', mes2: ' nov' });
    expect(periodoNaContagem(EIXO_DA_SEMANA, para, n('2026-11-30'), 1)).toMatchObject({ dia1: 30, mes1: ' nov', dia2: 6, mes2: ' dez', mesesApagados: false });
  });
});
