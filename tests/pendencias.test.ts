import { describe, expect, it } from 'vitest';
import { abaInicial, horaDoPasso, listasComPendencias, pendencias, quantasPendencias, veAsPendencias, trechoQueDifere, type CardNaComparacao, type CasoDasPendencias, type EntradaDasPendencias, type PassoResolvido } from '../src/modelo/pendencias';

/* O modelo puro das Pendências (#594, #596): as Duplicadas, os Resolvidos e as contagens. Claquetes e cards fictícios. */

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
const passo = (id: string, em: string, itens: PassoResolvido['itens'], texto = `Passo ${id}`): PassoResolvido => ({ id, lista: 'duplicadas', texto, verbo: 'Recriar a Produção', em, itens });
const item = (rotulo: string, recusa: string | null = null) => ({ rotulo, recusa });
const entrada = (duplicadas = CASOS, o: Partial<EntradaDasPendencias> = {}, resolvidos: PassoResolvido[] = []): EntradaDasPendencias => ({ itens: { duplicadas, resolvidos }, desligadas: [], soOlhar: false, ...o });

describe('as Pendências: a fila das Duplicadas e as contagens', () => {
  it('a fila única, do caso que espera há mais tempo ao mais novo, e a aba conta quantos são', () => {
    const p = pendencias(entrada());
    expect(p.itens.duplicadas.map((c) => c.id)).toEqual(['k2', 'k3', 'k1']);
    expect(p.listas[0]).toEqual({ id: 'duplicadas', nome: 'Duplicadas', icone: 'paginas', total: 3, comPraca: true, desligada: false, feitos: false });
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

describe('os Resolvidos', () => {
  const HOJE = [
    passo('1', '2026-12-17T12:05:00.000Z', [item('Virada na Avenida 31/12 SP: apagado o card aa01')], 'Virada na Avenida 31/12 SP: apagado o card aa01. Fica o card aa02'),
    passo('2', '2026-12-17T14:40:00.000Z', [item('Rio Fictício 20/12 RJ: apagado o card bb02', 'A Produção já voltou.')]),
    passo('3', '2026-12-17T13:10:00.000Z', [item('Cozinha 1', 'A Produção já voltou.'), item('Cozinha 2')]),
  ];

  it('é a última aba, do passo mais novo ao mais velho, e conta só os passos que ainda se desfazem', () => {
    const p = pendencias(entrada(CASOS, {}, HOJE));
    expect(p.listas.map((l) => l.id)).toEqual(['duplicadas', 'resolvidos']);
    expect(p.listas[1]).toEqual({ id: 'resolvidos', nome: 'Resolvidos', icone: 'historico', total: 2, comPraca: false, desligada: false, feitos: true });
    expect(p.itens.resolvidos.map((x) => x.id)).toEqual(['2', '3', '1']);
  });

  it('a praça não vale para eles; a busca procura no texto do passo e no de cada registro', () => {
    expect(pendencias(entrada(CASOS, {}, HOJE), { praca: 'RJ' }).itens.resolvidos).toHaveLength(3);
    expect(pendencias(entrada(CASOS, {}, HOJE), { busca: 'cozinha 2' }).itens.resolvidos.map((x) => x.id)).toEqual(['3']);
    expect(pendencias(entrada(CASOS, {}, HOJE), { busca: 'aa02' }).itens.resolvidos.map((x) => x.id)).toEqual(['1']);
  });

  it('a hora do passo é a de São Paulo', () => {
    expect(horaDoPasso('2026-12-17T12:05:00.000Z')).toBe('09:05');
  });
});

describe('as portas das Pendências (#595): o bloco do Hoje e a bolinha da Configuração', () => {
  it('uma linha por lista com itens, contada em todas as praças como a tela conta, com os títulos na ordem da fila', () => {
    const listas = listasComPendencias(entrada());
    expect(listas).toEqual([{ id: 'duplicadas', nome: 'Duplicadas', total: 3, unidade: { um: 'caso', varios: 'casos' }, nomes: ['Rio Fictício 20/12 RJ', 'Cozinha Ação 03/12 SP', 'Virada na Avenida 31/12 SP'], claquetes: true }]);
    // a bolinha da Configuração soma as listas
    expect(quantasPendencias(listas)).toBe(3);
    expect(quantasPendencias([])).toBe(0);
  });
  it('a lista sem itens não ganha linha', () => {
    expect(listasComPendencias(entrada([]))).toEqual([]);
    expect(listasComPendencias(entrada([], { desligadas: ['duplicadas'] }))).toEqual([]);
    // os Resolvidos são o que já foi feito: não viram porta
    expect(listasComPendencias(entrada([], {}, [{ id: '1', lista: 'duplicadas', texto: 'Um passo', verbo: 'Recriar a Produção', em: '2026-12-17T12:05:00.000Z', itens: [{ rotulo: 'Um', recusa: null }] }]))).toEqual([]);
  });
});

describe('quem vê as Pendências e as portas (#594, #595)', () => {
  it('só o Administrador de verdade, e ninguém na demonstração', () => {
    expect(veAsPendencias({ administradorDeVerdade: true, demonstracao: false })).toBe(true);
    expect(veAsPendencias({ administradorDeVerdade: false, demonstracao: false })).toBe(false);
    expect(veAsPendencias({ administradorDeVerdade: true, demonstracao: true })).toBe(false);
  });
});

describe('a aba em que a tela abre', () => {
  it('a pedida, se existe; senão a primeira com o que resolver; sem nada, a primeira', () => {
    const listas = pendencias(entrada()).listas;
    expect(abaInicial(listas, 'duplicadas')).toBe('duplicadas');
    expect(abaInicial(listas, 'resolvidos')).toBe('resolvidos');
    expect(abaInicial(listas, 'outra')).toBe('duplicadas');
    expect(abaInicial(pendencias(entrada([])).listas)).toBe('duplicadas');
  });

  it('os Resolvidos não abrem a tela sozinhos, mesmo com o que desfazer', () => {
    const p = pendencias(entrada([], {}, [passo('1', '2026-12-17T12:05:00.000Z', [item('Um')])]));
    expect(p.listas[1].total).toBe(1);
    expect(abaInicial(p.listas)).toBe('duplicadas');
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
