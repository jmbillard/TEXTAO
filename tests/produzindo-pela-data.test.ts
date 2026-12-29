import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CardDaProducao, TelaDeProducoes } from '../src/modelo/producoesPorPraca';
import type { OrdemDosCards } from '../src/modelo/quadroDasProducoes';

/* #645: na Produzindo das Produções, da data mais antiga para a mais nova, com os dias de mais de uma semana recolhidos
   nos "dias anteriores"; a ordem que a pessoa já tinha guardada continua valendo. Nomes inventados. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const card = (id: string, dia: string | null, etapa: CardDaProducao['etapa'] = 'produzindo'): CardDaProducao => ({
  id, claquete: `${id.toUpperCase()} FICT 30/12`, atracao: '', praca: 'SP', etapa, marcador: '', designers: [], artes: { aProduzir: 1, entregues: 0, lista: [{ nome: 'HOJE', feita: false }] },
  alta: false, prazo: dia && `${dia}T18:00:00-03:00`, semCard: false, entregaEm: null,
});
const PRODUZINDO = [card('depois', '2026-12-16'), card('hoje', '2026-12-13'), card('semdata', null), card('velho', '2026-12-01'), card('ontem', '2026-12-12'), card('antigo', '2026-11-20'), card('limite', '2026-12-06')];
let cards = PRODUZINDO;
let ordem: OrdemDosCards = {};

vi.mock('../src/dados/armazenamento', async (original) => {
  const real = await original<typeof import('../src/dados/armazenamento')>();
  const tela = (): TelaDeProducoes => JSON.parse(JSON.stringify({ blocos: [{ praca: 'SP', nome: 'SP', colunas: { entrada: [], produzindo: cards, entregue: [] } }], voce: { designer: null }, pessoas: [] }));
  return {
    ...real,
    armazenamento: { ...real.armazenamento, tipo: 'servidor' },
    pode: () => true,
    ordemDosCardsLembrada: () => ordem,
    lembrarAOrdemDosCards: (o: OrdemDosCards) => {
      ordem = o;
      return Promise.resolve(true);
    },
    lerProducoesPorPraca: () => Promise.resolve(tela()),
    buscarProducoes: () => Promise.resolve({ cards: [], total: 0, pagina: 0, mais: false }),
  };
});

let raiz: Root;
let caixa: HTMLElement;
const abrir = async () => {
  const { Producoes } = await import('../src/ui/Producoes');
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
  await act(async () => raiz.render(createElement(Producoes, {} as never)));
  await act(async () => void (await vi.advanceTimersByTimeAsync(1000)));
};
const coluna = () => caixa.querySelector<HTMLElement>('.quadro-coluna[data-coluna="produzindo"]')!;
const vivo = (e: Element) => !e.closest('.saindo');
/** Os subgrupos de um lugar, sem os de dentro dos "dias anteriores". */
const subs = (em: ParentNode = coluna()) => [...em.querySelectorAll<HTMLElement>('.quadro-subgrupo')].filter((s) => vivo(s) && (s.parentElement!.closest('.quadro-subgrupo') ?? coluna()) === em).map((s) => s.dataset.sub);
const anteriores = () => coluna().querySelector<HTMLElement>('[data-sub="anteriores"]')!;
const passar = (ms = 1000) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const clicar = async (el: Element) => {
  await act(async () => (el as HTMLElement).click());
  await passar();
};
const recolhido = (e: Element) => e.querySelector(':scope > .prod-dia')!.hasAttribute('data-recolhido');
const alternar = (e: Element) => clicar(e.querySelector(':scope > .prod-dia button')!);
const buscar = async (termo: string) => {
  const campo = caixa.querySelector<HTMLInputElement>('.busca input')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(campo, termo);
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await passar();
};
const abrirOMenu = () => clicar(coluna().querySelector('.quadro-coluna-menu')!);
const opcoes = () => [...document.querySelectorAll<HTMLElement>('.quadro-ordenar [data-sentido]')].map((o) => ({ nome: o.getAttribute('aria-label') ?? o.textContent, escolhida: o.getAttribute('aria-checked') === 'true' }));

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-13T12:00:00-03:00') });
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }));
  cards = PRODUZINDO;
  ordem = {};
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('a Produzindo das Produções, pela data (#645)', () => {
  it('os vencidos na frente, os de mais de uma semana recolhidos nos "dias anteriores", o sem data no fim', async () => {
    await abrir();
    expect(subs()).toEqual(['anteriores', '2026-12-06', '2026-12-12', '2026-12-13', '2026-12-16', 'sem-data']);
    const cabeca = anteriores().querySelector(':scope > .prod-dia')!;
    expect(cabeca.hasAttribute('data-recolhido')).toBe(true);
    expect(cabeca.textContent).toMatch(/dias anteriores.*2/);
    await clicar(cabeca.querySelector('button') ?? cabeca);
    expect(anteriores().querySelector(':scope > .prod-dia')!.hasAttribute('data-recolhido')).toBe(false);
    expect(subs(anteriores())).toEqual(['2026-11-20', '2026-12-01']);
    expect(anteriores().querySelectorAll('.prod-card[data-producao]')).toHaveLength(2);
  });

  it('a busca mostra o que achou, também no que a pessoa fechou à mão; limpa, volta à escolha dela', async () => {
    await abrir();
    await alternar(anteriores());
    await alternar(anteriores());
    const ontem = () => coluna().querySelector<HTMLElement>('[data-sub="2026-12-12"]')!;
    await alternar(ontem());
    await clicar(coluna().querySelector('.quadro-coluna-nome')!);
    expect([recolhido(anteriores()), recolhido(ontem()), coluna().hasAttribute('data-recolhida')]).toEqual([true, true, true]);
    await buscar('fict');
    expect([recolhido(anteriores()), recolhido(ontem()), coluna().hasAttribute('data-recolhida')]).toEqual([false, false, false]);
    // o que ela fecha na busca vale até o termo mudar
    await alternar(anteriores());
    expect(recolhido(anteriores())).toBe(true);
    await buscar('fict 30');
    expect(recolhido(anteriores())).toBe(false);
    await buscar('');
    expect([recolhido(anteriores()), recolhido(ontem()), coluna().hasAttribute('data-recolhida')]).toEqual([true, true, true]);
    // a coluna recolhida fica lembrada: aberta de novo para os outros testes
    await clicar(coluna().querySelector('.quadro-coluna-nome')!);
  });

  it('sem dia de mais de uma semana, sem os "dias anteriores"', async () => {
    cards = PRODUZINDO.filter((c) => !['velho', 'antigo'].includes(c.id));
    await abrir();
    expect(subs()[0]).toBe('2026-12-06');
  });

  it('no menu, a ordem de início é a crescente; a decrescente põe o prazo mais longe na frente', async () => {
    await abrir();
    await abrirOMenu();
    expect(opcoes().map((o) => o.escolhida)).toEqual([false, true]);
    expect(opcoes()[0].nome).toMatch(/Decrescente/);
    expect(opcoes()[1].nome).toMatch(/Crescente/);
    await clicar(document.querySelector('.quadro-ordenar [data-sentido="cresc"]')!);
    expect(subs()).toEqual(['2026-12-16', '2026-12-13', '2026-12-12', '2026-12-06', 'anteriores', 'sem-data']);
  });

  it('a ordem já guardada: o sentido de início segue como a mais antiga primeiro, e a posta à mão não muda', async () => {
    const k = 'promeiro:pracas/produzindo';
    ordem = { [k]: { sentido: 'decresc', livre: ['b', 'a'] } };
    cards = [card('a', '2026-12-13'), card('b', '2026-12-13'), card('c', '2026-12-12')];
    await abrir();
    expect(coluna().dataset.alvo).toBe(k);
    expect(subs()).toEqual(['2026-12-12', '2026-12-13']);
    expect([...coluna().querySelectorAll<HTMLElement>('.prod-card[data-producao]')].map((c) => c.dataset.producao)).toEqual(['c', 'b', 'a']);
  });
});
