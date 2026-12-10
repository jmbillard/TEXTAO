/* #448: o dia e a hora da entrada e da entrega do card seguem Brasília em qualquer aparelho, como o "hoje" da Agenda
   (#437). O teste roda com o aparelho em Tóquio, onde a noite de Brasília já é o dia seguinte. */
process.env.TZ = 'Asia/Tokyo';
import { describe, expect, it } from 'vitest';
import { diaDe, peDoCard } from '../src/ui/fila';
import type { Andamento, Resumo } from '../src/dados/armazenamento';

/** 22h30 de 2/12 em Brasília: em Tóquio já são 10h30 de 3/12. */
const DE_NOITE = '2026-12-03T01:30:00Z';
/** 23h05 de 3/12 em Brasília. */
const ENTREGA = '2026-12-04T02:05:00Z';

const card = (dataExibicao: string, andamento: Partial<Andamento>) => ({
  r: { id: 'a', meta: { dataExibicao } } as unknown as Resumo,
  entrada: DE_NOITE,
  andamento: { status: ['FINALIZADO'], designers: [], entregue: true, entrega: ENTREGA, ...andamento } as Andamento,
});

describe('o dia e a hora dos cards em Brasília (#448)', () => {
  it('o aparelho está mesmo em outro fuso', () => {
    expect(new Date(DE_NOITE).getDate()).toBe(3);
  });

  it('o dia da entrada e o da entrega são os de Brasília', () => {
    const c = card('2026-12-03', {});
    expect(diaDe(c, 'entrada')).toBe('2026-12-02');
    expect(diaDe(c, 'entrega')).toBe('2026-12-03');
  });

  it('a hora da entrada e a da entrega são as de Brasília', () => {
    const agora = new Date(2026, 11, 3, 12);
    expect(peDoCard(card('2026-12-03', {}), 'entrada', agora)?.hora).toBe('22h30');
    expect(peDoCard(card('2026-12-03', {}), 'entrega', agora)).toMatchObject({ hora: '23h05', depoisDoAr: false });
    expect(peDoCard(card('2026-12-02', {}), 'entrega', agora)).toMatchObject({ hora: '23h05', depoisDoAr: true });
  });
});
