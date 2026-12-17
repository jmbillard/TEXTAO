import { describe, expect, it } from 'vitest';
import { abaInicial, listasComPendencias, pendencias, trechoQueDifere, type CardNaComparacao, type CasoDasPendencias, type EntradaDasPendencias } from '../src/modelo/pendencias';

/* O modelo puro das Pendências (#594): por enquanto, só as Duplicadas e as contagens. Claquetes e cards fictícios. */

const card = (codigo: string, entrada: string, o: Partial<CardNaComparacao> = {}): CardNaComparacao => ({
  card: `c0ffee00000000000000${codigo}`,
  producao: `p-${codigo}`,
  codigo,
  claquete: 'Virada na Avenida 31/12 SP',
  entrada,
  etapa: 'entrada',
  designers: [],
  roteiro: null,
  artes: [],
  url: `https://trello.com/c/${codigo}`,
  ...o,
});
const caso = (id: string, praca: string, titulo: string, cards: CardNaComparacao[]): CasoDasPendencias => ({ id, titulo, praca, cards: cards.map((c) => ({ ...c, claquete: titulo })) });
const dia = (n: number) => `2026-12-${String(n).padStart(2, '0')}T13:00:00.000Z`;
// k2 virou caso no dia 5 (o segundo card), k3 no dia 8, k1 no dia 11
const CASOS = [
  caso('k1', 'SP', 'Virada na Avenida 31/12 SP', [card('aa01', dia(1)), card('aa02', dia(11))]),
  caso('k2', 'RJ', 'Rio Fictício 20/12 RJ', [card('bb01', dia(2)), card('bb02', dia(5)), card('bb03', dia(14))]),
  caso('k3', 'SP', 'Cozinha Ação 03/12 SP', [card('cc01', dia(7)), card('cc02', dia(8))]),
];
const entrada = (duplicadas = CASOS, o: Partial<EntradaDasPendencias> = {}): EntradaDasPendencias => ({ itens: { duplicadas }, desligadas: [], soOlhar: false, ...o });

describe('as Pendências: a fila das Duplicadas e as contagens', () => {
  it('a fila única, do caso que espera há mais tempo ao mais novo, e a aba conta quantos são', () => {
    const p = pendencias(entrada());
    expect(p.itens.duplicadas.map((c) => c.id)).toEqual(['k2', 'k3', 'k1']);
    expect(p.listas).toEqual([{ id: 'duplicadas', nome: 'Duplicadas', icone: 'paginas', total: 3, comPraca: true, desligada: false }]);
  });

  it('a lista desligada no servidor vem marcada', () => {
    expect(pendencias(entrada([], { desligadas: ['duplicadas'] })).listas[0]).toMatchObject({ total: 0, desligada: true });
  });

  it('a praça escolhida vale para a lista e para a contagem, e diz se há casos nas outras', () => {
    const p = pendencias(entrada(), { praca: 'SP' });
    expect(p.itens.duplicadas.map((c) => c.id)).toEqual(['k3', 'k1']);
    expect(p.listas[0].total).toBe(2);
    expect(p.noutrasPracas.duplicadas).toBe(true);
    expect(pendencias(entrada(CASOS.filter((c) => c.praca === 'SP')), { praca: 'SP' }).noutrasPracas.duplicadas).toBe(false);
    expect(pendencias(entrada()).noutrasPracas.duplicadas).toBe(false);
  });

  it('a busca não diferencia acento nem caixa, procura no título, na claquete e no código do card, e não muda o número da aba', () => {
    const achar = (busca: string) => pendencias(entrada(), { busca }).itens.duplicadas.map((c) => c.id);
    expect(achar('cozinha acao')).toEqual(['k3']);
    expect(achar('RIO FICTICIO')).toEqual(['k2']);
    expect(achar('bb03')).toEqual(['k2']);
    expect(achar('  ')).toEqual(['k2', 'k3', 'k1']);
    expect(pendencias(entrada(), { busca: 'cozinha' }).listas[0].total).toBe(3);
    expect(pendencias(entrada(), { busca: 'cozinha', praca: 'RJ' }).listas[0].total).toBe(1);
  });

  it('o card apagado sai do caso na hora, o caso fecha quando sobra um card, e a fila não muda de ordem', () => {
    const p = pendencias(entrada(), { apagadas: new Set(['p-aa01', 'p-bb02']) });
    expect(p.itens.duplicadas.map((c) => c.id)).toEqual(['k2', 'k3']);
    expect(p.itens.duplicadas[0].cards.map((c) => c.codigo)).toEqual(['bb01', 'bb03']);
    expect(p.listas[0].total).toBe(2);
  });

  it('a linha que só o Teable tem (sem Produção) fica no caso', () => {
    const k = caso('k9', 'SP', 'Só no Teable 01/12 SP', [card('dd01', dia(1), { producao: null }), card('dd02', dia(2)), card('dd03', dia(3))]);
    const p = pendencias(entrada([k]), { apagadas: new Set(['p-dd02']) });
    expect(p.itens.duplicadas[0].cards.map((c) => c.codigo)).toEqual(['dd01', 'dd03']);
  });
});

describe('as portas das Pendências (#595): o bloco do Hoje e a bolinha da Configuração', () => {
  it('uma linha por lista com itens, contada em todas as praças como a tela conta, com os títulos na ordem da fila', () => {
    expect(listasComPendencias(entrada())).toEqual([{ id: 'duplicadas', nome: 'Duplicadas', total: 3, nomes: ['Rio Fictício 20/12 RJ', 'Cozinha Ação 03/12 SP', 'Virada na Avenida 31/12 SP'] }]);
  });
  it('a lista sem itens não ganha linha', () => {
    expect(listasComPendencias(entrada([]))).toEqual([]);
    expect(listasComPendencias(entrada([], { desligadas: ['duplicadas'] }))).toEqual([]);
  });
});

describe('a aba em que a tela abre', () => {
  it('a pedida, se existe; senão a primeira com o que resolver; sem nada, a primeira', () => {
    const listas = pendencias(entrada()).listas;
    expect(abaInicial(listas, 'duplicadas')).toBe('duplicadas');
    expect(abaInicial(listas, 'outra')).toBe('duplicadas');
    expect(abaInicial(pendencias(entrada([])).listas)).toBe('duplicadas');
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
