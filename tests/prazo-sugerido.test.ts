import { describe, expect, it } from 'vitest';
import { prazoSugerido, type EntregaDoHistorico } from '../src/modelo/prazoSugerido';

/* O prazo sugerido (#293): a exibição menos a folga típica (a mediana do tempo entre a entrega e a exibição) dos cards
   já entregues parecidos. É uma proposta: nunca vira prazo sozinha. Os dias são os de São Paulo. */

/** Uma entrega do histórico: entregue às 15h de São Paulo, `folga` dias antes da exibição. */
const entrega = (folga: number, o: Partial<EntregaDoHistorico> = {}): EntregaDoHistorico => {
  const exibe = o.exibe ?? '2026-11-20';
  const dia = new Date(Date.parse(`${exibe}T12:00:00Z`) - folga * 86_400_000).toISOString().slice(0, 10);
  return { praca: 'SP', complexidade: 'BAIXA', artes: 2, entregaEm: `${dia}T18:00:00.000Z`, exibe, ...o };
};
const card = { praca: 'SP', complexidade: 'BAIXA', artes: 2, exibe: '2026-12-10', prazo: null, etapa: 'entrada' };
const HOJE = '2026-12-01';

describe('o prazo sugerido pela exibição (#293)', () => {
  it('sem exibição ou sem nenhum entregue no histórico, não sugere', () => {
    expect(prazoSugerido({ ...card, exibe: null }, [entrega(2), entrega(2), entrega(2)], HOJE)).toBeNull();
    expect(prazoSugerido(card, [], HOJE)).toBeNull();
  });

  it('a exibição menos a mediana das folgas dos parecidos, às 18h de São Paulo', () => {
    // folgas 1, 2 e 5: a mediana é 2; qui 10/12 menos 2 dias é ter 8/12, às 18h (21h UTC)
    expect(prazoSugerido(card, [entrega(5), entrega(1), entrega(2)], HOJE)).toBe('2026-12-08T21:00:00.000Z');
  });

  it('os parecidos (a mesma praça, a mesma complexidade e um número de artes parecido) valem sobre os outros', () => {
    const parecidos = [entrega(1), entrega(1), entrega(1, { artes: 3 })];
    // os de outra praça, outra complexidade ou muito mais artes não entram, enquanto há parecidos que bastem
    const outros = [entrega(6, { praca: 'RJ' }), entrega(6, { complexidade: 'ALTA' }), entrega(6, { artes: 9 }), entrega(6, { praca: 'RJ' })];
    expect(prazoSugerido(card, [...parecidos, ...outros], HOJE)).toBe('2026-12-09T21:00:00.000Z');
  });

  it('com poucos parecidos, alarga: só a praça e, depois, todos', () => {
    // um parecido só: vale a praça (folgas 1, 3, 3: mediana 3; qui 10/12 menos 3 é seg 7/12)
    const daPraca = [entrega(1), entrega(3, { complexidade: 'ALTA' }), entrega(3, { artes: 9 }), entrega(9, { praca: 'RJ' })];
    expect(prazoSugerido(card, daPraca, HOJE)).toBe('2026-12-07T21:00:00.000Z');
    // ninguém da praça: valem todos (folgas 1 e 3: no número par, a maior das duas do meio, o lado seguro)
    expect(prazoSugerido(card, [entrega(1, { praca: 'RJ' }), entrega(3, { praca: 'G5' })], HOJE)).toBe('2026-12-07T21:00:00.000Z');
  });

  it('a folga conta os dias de São Paulo: a entrega às 22h de lá (já o dia seguinte em UTC) é do dia dela', () => {
    // entregue qua 18/11 às 22h de São Paulo (01h de qui 19/11 em UTC), exibida sex 20/11: 2 dias de folga
    const tarde = { praca: 'SP', complexidade: 'BAIXA', artes: 2, entregaEm: '2026-11-19T01:00:00.000Z', exibe: '2026-11-20' };
    expect(prazoSugerido(card, [tarde, tarde, tarde], HOJE)).toBe('2026-12-08T21:00:00.000Z');
  });

  it('a sugestão que cai no fim de semana (o plantão) volta para a sexta', () => {
    // seg 14/12 menos 2 é sáb 12/12: sex 11/12; menos 1 é dom 13/12: também sex 11/12
    expect(prazoSugerido({ ...card, exibe: '2026-12-14' }, [entrega(2), entrega(2), entrega(2)], HOJE)).toBe('2026-12-11T21:00:00.000Z');
    expect(prazoSugerido({ ...card, exibe: '2026-12-14' }, [entrega(1), entrega(1), entrega(1)], HOJE)).toBe('2026-12-11T21:00:00.000Z');
  });

  it('nunca antes de hoje; a exibição que já passou não sugere', () => {
    // qui 3/12 menos 5 dias seria sáb 28/11, antes de hoje (ter 1/12): hoje
    expect(prazoSugerido({ ...card, exibe: '2026-12-03' }, [entrega(5), entrega(5), entrega(5)], HOJE)).toBe('2026-12-01T21:00:00.000Z');
    expect(prazoSugerido({ ...card, exibe: '2026-11-30' }, [entrega(0), entrega(0), entrega(0)], HOJE)).toBeNull();
  });

  it('o card com prazo, ou já entregue, não tem sugestão', () => {
    const h = [entrega(2), entrega(2), entrega(2)];
    expect(prazoSugerido({ ...card, prazo: '2026-12-04T21:00:00.000Z' }, h, HOJE)).toBeNull();
    expect(prazoSugerido({ ...card, etapa: 'entregue' }, h, HOJE)).toBeNull();
  });

  it('a folga que não faz sentido (entregue depois de ir ao ar, ou mais de um mês antes) fica fora', () => {
    expect(prazoSugerido(card, [entrega(-2), entrega(-2), entrega(45)], HOJE)).toBeNull();
    expect(prazoSugerido(card, [entrega(-2), entrega(45), entrega(1)], HOJE)).toBe('2026-12-09T21:00:00.000Z');
  });
});

describe('o prazo sugerido na carga da tela de produções', () => {
  it('a folga de cada entrega é contada uma vez por histórico, não uma vez por card: 600 cards com 4000 entregas cabem num instante', () => {
    // a tela de produções sugere o prazo de cada card aberto sem prazo com o mesmo histórico; antes, cada card refazia a
    // folga (o dia de São Paulo da entrega) das 4000 entregas, e a leitura da tela levava minutos
    const pracas = ['SP', 'RJ', 'G5', 'INTER'];
    const historico = Array.from({ length: 4000 }, (_, i) => entrega((i % 9) + 1, { praca: pracas[i % 4], complexidade: ['BAIXA', 'MÉDIA', 'ALTA'][i % 3], artes: (i % 5) + 1 }));
    const cards = Array.from({ length: 600 }, (_, i) => ({ ...card, praca: pracas[i % 4], complexidade: ['BAIXA', 'MÉDIA', 'ALTA'][i % 3] }));
    const antes = performance.now();
    const sugeridos = cards.map((c) => prazoSugerido(c, historico, HOJE));
    expect(performance.now() - antes).toBeLessThan(1500);
    expect(sugeridos.every((s) => typeof s === 'string')).toBe(true);
    // o mesmo resultado de um card sozinho, com o histórico sem o atalho (uma cópia)
    expect(sugeridos[5]).toBe(prazoSugerido(cards[5], [...historico], HOJE));
  });
});
