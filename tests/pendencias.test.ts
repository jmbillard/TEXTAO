import { describe, expect, it } from 'vitest';
import { abaInicial, pendencias, trechoQueDifere, type CasoDasPendencias, type CardDoCaso } from '../src/modelo/pendencias';

/* O modelo puro das Pendências (#594): por enquanto, só as Duplicadas e as contagens. Claquetes e cards fictícios. */

const card = (codigo: string, o: Partial<CardDoCaso> = {}): CardDoCaso => ({
  card: `c0ffee00000000000000${codigo}`,
  producao: `p-${codigo}`,
  codigo,
  claquete: 'Virada na Avenida 31/12 SP',
  entrada: '2026-12-10T13:00:00.000Z',
  etapa: 'entrada',
  designers: [],
  roteiro: null,
  artes: [],
  url: `https://trello.com/c/${codigo}`,
  ...o,
});
const caso = (id: string, praca: string, titulo: string, cards: CardDoCaso[]): CasoDasPendencias => ({ id, titulo, praca, cards });
const CASOS = [
  caso('k1', 'SP', 'Virada na Avenida 31/12 SP', [card('aa01'), card('aa02')]),
  caso('k2', 'RJ', 'Rio Fictício 20/12 RJ', [card('bb01', { claquete: 'Rio Fictício 20/12 RJ' }), card('bb02', { claquete: 'Rio Fictício 20/12 RJ' }), card('bb03', { claquete: 'Rio Fictício 20/12 RJ' })]),
  caso('k3', 'SP', 'Cozinha Ação 03/12 SP', [card('cc01', { claquete: 'Cozinha Ação 03/12 SP' }), card('cc02', { claquete: 'Cozinha Ação 03/12 SP' })]),
];
const ADMIN = { administrador: true };

describe('as Pendências: a fila das Duplicadas e as contagens', () => {
  it('o Administrador vê todos os casos, e a aba conta quantos são', () => {
    const p = pendencias({ duplicadas: CASOS }, { pessoa: ADMIN });
    expect(p.duplicadas.map((c) => c.id)).toEqual(['k1', 'k2', 'k3']);
    expect(p.listas).toEqual([{ id: 'duplicadas', nome: 'Duplicadas', icone: 'paginas', comPraca: true, total: 3 }]);
  });

  it('quem não é Administrador não vê nada', () => {
    const p = pendencias({ duplicadas: CASOS }, { pessoa: { administrador: false } });
    expect(p.duplicadas).toEqual([]);
    expect(p.listas.map((l) => l.total)).toEqual([0]);
  });

  it('a praça escolhida vale para a lista e para a contagem, e diz se há casos nas outras', () => {
    const p = pendencias({ duplicadas: CASOS }, { pessoa: ADMIN, praca: 'SP' });
    expect(p.duplicadas.map((c) => c.id)).toEqual(['k1', 'k3']);
    expect(p.listas[0].total).toBe(2);
    expect(p.noutrasPracas.duplicadas).toBe(true);
    expect(pendencias({ duplicadas: CASOS.filter((c) => c.praca === 'SP') }, { pessoa: ADMIN, praca: 'SP' }).noutrasPracas.duplicadas).toBe(false);
  });

  it('a busca não diferencia acento nem caixa e procura no título, na claquete e no código do card', () => {
    const achar = (busca: string) => pendencias({ duplicadas: CASOS }, { pessoa: ADMIN, busca }).duplicadas.map((c) => c.id);
    expect(achar('cozinha acao')).toEqual(['k3']);
    expect(achar('RIO FICTICIO')).toEqual(['k2']);
    expect(achar('bb03')).toEqual(['k2']);
    expect(achar('  ')).toEqual(['k1', 'k2', 'k3']);
    expect(pendencias({ duplicadas: CASOS }, { pessoa: ADMIN, busca: 'cozinha' }).listas[0].total).toBe(1);
  });

  it('o card apagado sai do caso na hora, e o caso fecha quando sobra um card', () => {
    const p = pendencias({ duplicadas: CASOS }, { pessoa: ADMIN, apagadas: new Set(['p-aa01', 'p-bb02']) });
    expect(p.duplicadas.map((c) => c.id)).toEqual(['k2', 'k3']);
    expect(p.duplicadas[0].cards.map((c) => c.codigo)).toEqual(['bb01', 'bb03']);
    expect(p.listas[0].total).toBe(2);
  });
});

describe('a aba em que a tela abre', () => {
  it('a pedida, se existe; senão a primeira com o que resolver; sem nada, a primeira', () => {
    const listas = pendencias({ duplicadas: CASOS }, { pessoa: ADMIN }).listas;
    expect(abaInicial(listas, 'duplicadas')).toBe('duplicadas');
    expect(abaInicial(listas, 'outra')).toBe('duplicadas');
    expect(abaInicial(pendencias({ duplicadas: [] }, { pessoa: ADMIN }).listas)).toBe('duplicadas');
  });
});

describe('o trecho da claquete que difere entre os cards', () => {
  it('marca o meio diferente e guarda o começo e o fim iguais', () => {
    expect(trechoQueDifere('Virada (B) 31/12 SP', ['Virada (B) 31/12 SP', 'Virada (C) 31/12 SP'])).toEqual({ antes: 'Virada (', meio: 'B', depois: ') 31/12 SP' });
  });
  it('com todas iguais, nada a marcar', () => {
    expect(trechoQueDifere('Virada 31/12 SP', ['Virada 31/12 SP', 'Virada 31/12 SP'])).toBeNull();
  });
  it('quando o outro card tem um trecho a mais, o meio fica vazio no lugar dele', () => {
    expect(trechoQueDifere('Virada 31/12 SP', ['Virada 31/12 SP', 'Virada Extra 31/12 SP'])).toEqual({ antes: 'Virada ', meio: '', depois: '31/12 SP' });
  });
});
