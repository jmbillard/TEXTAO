import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QUADRO_DE_FABRICA, type OrdemDosCards } from '../src/modelo/quadroDasProducoes';
import type { CardDaProducao, ColunaDoBloco, TelaDeProducoes } from '../src/modelo/producoesPorPraca';
import { GrifoDaPrioridade } from '../src/ui/GrifoDaPrioridade';
import { QuadroDasProducoes } from '../src/ui/QuadroDasProducoes';

/* A coluna recolhida do quadro só monta os cards quando abre. O que a pessoa vê e grava fica igual a quando eles estavam
   montados: o lugar do card largado nela, o grifo da prioridade e o card aberto que cresce dela. Nomes inventados. */

const HOJE = '2026-12-13';
const card = (id: string, etapa: ColunaDoBloco, mais: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id, claquete: `FESTA ${id}`, atracao: 'Festa Fictícia', praca: 'SP', etapa, marcador: '', designers: [],
  artes: { aProduzir: 0, entregues: 0, lista: [] }, alta: false, prazo: null, semCard: false, entregaEm: etapa === 'entregue' ? '2026-12-13T12:00:00.000Z' : null, ...mais,
});
const blocosDe = (cards: CardDaProducao[]) => {
  const da = (etapa: ColunaDoBloco) => cards.filter((c) => c.etapa === etapa);
  return [{ praca: 'SP', nome: 'SP', colunas: { entrada: da('entrada'), produzindo: da('produzindo'), entregue: da('entregue') } }];
};

const doServidor = vi.hoisted(() => ({ tela: null as unknown, abertos: [] as { origem: HTMLElement | null }[] }));
vi.mock('../src/dados/armazenamento', async (original) => ({
  ...(await original<object>()),
  lerProducoesPorPraca: () => Promise.resolve(doServidor.tela),
  lerProducaoAberta: () => new Promise((r) => setTimeout(() => r({ card: (doServidor.tela as TelaDeProducoes).blocos[0].colunas.entregue[0] }), 50)),
}));
vi.mock('../src/ui/CardAberto', async (original) => ({
  ...(await original<object>()),
  CardAberto: ({ origem }: { origem: HTMLElement | null }) => (doServidor.abertos.push({ origem }), null),
}));

let raiz: Root;
let caixa: HTMLElement;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // com o movimento reduzido, nada anima (o jsdom não tem o `animate`)
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }));
  vi.useFakeTimers({ now: new Date('2026-12-13T12:00:00-03:00') });
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const passar = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

let gravada: OrdemDosCards;
const desenhar = (cards: CardDaProducao[], subgrupo: 'dia' | 'nenhum' = 'dia', colunas: Record<string, boolean> = {}) =>
  act(() =>
    raiz.render(
      createElement(QuadroDasProducoes, {
        blocos: blocosDe(cards),
        filmes: null,
        hoje: HOJE,
        escolha: { ...QUADRO_DE_FABRICA, subgrupos: { 'promeiro:pracas/entregue': subgrupo === 'nenhum' ? null : subgrupo } },
        mudarEscolha: () => {},
        ordem: {},
        mudarOrdem: (o) => (gravada = o),
        card: (c) => createElement(GrifoDaPrioridade, { alvo: { producoes: [c.id] }, alta: c.alta, traco: 0, nome: c.claquete, ehClaquete: true, children: c.claquete }),
        recusaDeMudar: () => null,
        mudar: () => {},
        naEtapa: (c, etapa) => ({ ...c, etapa }),
        abrir: () => {},
        colunas,
        mudarColunas: () => {},
      }),
    ),
  );
const coluna = (id: string) => caixa.querySelector<HTMLElement>(`.quadro-coluna[data-coluna="${id}"]`)!;
const passando = () => [...caixa.querySelectorAll('.passando')].map((e) => e.textContent);

describe('o card largado na coluna recolhida, sem subgrupo', () => {
  it.each([
    ['antes de ela abrir', 0],
    ['depois de ela abrir', 1000],
  ])('%s, vai para o começo', async (_quando, espera) => {
    desenhar([card('a', 'entrada'), card('b', 'entregue'), card('c', 'entregue')], 'nenhum');
    expect(coluna('entregue').querySelector('.quadro-lugar')).toBeNull();
    // o quadro desenha a cabeça da coluna em cima e os cards embaixo
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return new DOMRect(0, this.matches('.quadro-lugar') ? 100 : 0, 200, 40);
    });
    document.elementFromPoint = () => coluna('entregue').querySelector('h3');
    const ponteiro = (tipo: string, alvo: EventTarget, y: number) => act(() => void alvo.dispatchEvent(Object.assign(new MouseEvent(tipo, { bubbles: true, button: 0, clientX: 10, clientY: y }), { pointerId: 1, pointerType: 'mouse' })));
    ponteiro('pointerdown', coluna('entrada').querySelector('.quadro-lugar-dentro > *')!, 110);
    ponteiro('pointermove', window, 20);
    await passar(espera);
    expect(coluna('entregue').hasAttribute('data-recolhida')).toBe(!espera);
    ponteiro('pointerup', window, 20);
    expect(gravada['promeiro:pracas/entregue'].livre).toEqual(['a', 'b', 'c']);
  });
});

describe('o grifo da prioridade do card que estava na coluna recolhida', () => {
  it('não passa ao abrir a coluna, nem o dia recolhido', () => {
    desenhar([card('g1', 'entregue', { alta: true }), card('g2', 'entregue', { alta: true, entregaEm: '2026-11-01T12:00:00.000Z' })]);
    act(() => coluna('entregue').querySelector<HTMLElement>('.quadro-coluna-nome')!.click());
    act(() => coluna('entregue').querySelector<HTMLElement>('.prod-dia[data-recolhido] .prod-dia-botao')!.click());
    expect(coluna('entregue').querySelectorAll('.grifo-prioridade').length).toBe(2);
    expect(passando()).toEqual([]);
  });

  it('não passa ao abrir o dia recolhido da coluna que já veio aberta', () => {
    desenhar([card('g5', 'entregue', { alta: true, entregaEm: '2026-11-01T12:00:00.000Z' })], 'dia', { 'promeiro:pracas/entregue': false });
    act(() => coluna('entregue').querySelector<HTMLElement>('.prod-dia[data-recolhido] .prod-dia-botao')!.click());
    expect(coluna('entregue').querySelectorAll('.grifo-prioridade').length).toBe(1);
    expect(passando()).toEqual([]);
  });

  it('não passa quando o card volta à Entrada; o card novo na Entrada passa', () => {
    desenhar([card('g3', 'entregue', { alta: true })]);
    desenhar([card('g3', 'entrada', { alta: true }), card('g4', 'entrada', { alta: true })]);
    expect(passando()).toEqual(['FESTA g4']);
  });
});

it('o card da coluna recolhida aberto pelo aviso da conversa cresce do card do quadro', async () => {
  doServidor.tela = { blocos: blocosDe([card('v1', 'entregue')]), voce: { designer: 'Lia Moraes' }, pessoas: [] };
  const { Producoes } = await import('../src/ui/Producoes');
  const { pedirConversa } = await import('../src/dados/conversaDoCard');
  await act(async () => raiz.render(createElement(Producoes, {} as never)));
  await passar(1000);
  expect(caixa.querySelector('[data-producao="v1"]')).toBeNull();
  act(() => pedirConversa('v1'));
  await passar(1000);
  expect(coluna('entregue').hasAttribute('data-recolhida')).toBe(true);
  expect(doServidor.abertos[0]?.origem?.dataset.producao).toBe('v1');
});
