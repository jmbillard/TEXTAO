/* O layout do Hoje (#645), na tela do produtor da edição e do design: A equipe hoje e as Ausências na primeira coluna do
   computador e do tablet, e a ordem de sempre na coluna única do celular; em Hoje na edição, cada claquete uma vez.
   Nomes e claquetes fictícios. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Permissao } from '../src/modelo/papeis';
import type { LeituraDoHoje } from '../src/dados/armazenamento';
import type { CardDaProducao } from '../src/modelo/producoesPorPraca';

const servidor = vi.hoisted(() => ({ permissoes: [] as Permissao[], lido: {} as Partial<LeituraDoHoje> }));
vi.mock('../src/dados/armazenamento', async (original) => ({
  ...(await original<object>()),
  permissoesDeQuemUsa: () => servidor.permissoes,
  lerHoje: () => Promise.resolve({ voce: { designer: null, editor: null }, meus: [], chegou: [], extras: {}, raizes: { saida: '', projeto: '' }, ...servidor.lido }),
  lerAvisosDoHoje: () => Promise.resolve([]),
}));

import { Hoje } from '../src/ui/Hoje';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
let janela: number;
let aoMudar: (() => void)[];
beforeEach(() => {
  aoMudar = [];
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', (consulta: string) => {
    const ate = Number(/max-width: (\d+)px/.exec(consulta)?.[1] ?? 0);
    return { get matches() { return janela <= ate; }, addEventListener: (_: string, f: () => void) => aoMudar.push(f), removeEventListener() {} };
  });
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.unstubAllGlobals();
});

const abrir = async (permissoes: Permissao[], lido: Partial<LeituraDoHoje> = {}, largura = 1440) => {
  janela = largura;
  servidor.permissoes = permissoes;
  servidor.lido = lido;
  await act(async () => raiz.render(createElement(Hoje, { topo: null, montar: () => {} })));
  await act(async () => new Promise((ok) => setTimeout(ok, 20)));
};
const coluna = (nome: string) => [...caixa.querySelectorAll<HTMLElement>(`.hoje-pilha-${nome} .hoje-grupo`)].filter((g) => !g.closest('.saindo')).map((g) => g.dataset.bloco);
const colunas = () => [coluna('demandas'), coluna('chegou')];

describe('a primeira coluna: A equipe hoje e as Ausências no computador e no tablet; no celular, a ordem de sempre', () => {
  it.each([[1440], [768]])('o produtor do design a %i px, e a equipe vazia fica no mesmo lugar', async (largura) => {
    await abrir(['ver', 'producoes', 'escala-arte'], { voce: { designer: 'Vera Lins', editor: null } } as Partial<LeituraDoHoje>, largura);
    expect(colunas()).toEqual([['meus', 'equipe'], ['panorama', 'semdesigner']]);
  });
  it('o produtor das duas equipes, sem os blocos do papel de base', async () => {
    await abrir(['ver', 'producoes', 'escala-arte', 'pauta', 'escala-edicao']);
    expect(colunas()).toEqual([['equipe', 'ausencias'], ['panorama', 'semdesigner', 'edicao', 'amanha']]);
  });
  it('no celular nada muda; a janela que alarga leva os blocos à primeira coluna', async () => {
    await abrir(['ver', 'producoes', 'escala-arte', 'pauta'], {}, 767);
    expect(colunas()).toEqual([[], ['panorama', 'equipe', 'semdesigner', 'edicao', 'amanha', 'ausencias']]);
    janela = 1024;
    act(() => aoMudar.forEach((f) => f()));
    expect(colunas()).toEqual([['equipe', 'ausencias'], ['panorama', 'semdesigner', 'edicao', 'amanha']]);
  });
});

describe('Hoje na edição: cada claquete uma vez', () => {
  const card = (id: string, claquete: string): CardDaProducao => ({ id, claquete, atracao: '', praca: 'SP', etapa: 'produzindo', prazo: '2026-12-01T12:00:00-03:00', exibe: null, filme: false, designers: [], artes: { aProduzir: 1, entregues: 0 }, entregaEm: null, marcador: null, alta: false, semCard: false }) as CardDaProducao;
  const atrasada = (id: string, claquete: string, editor = '', curta: string | null = null) => ({ card: card(id, claquete), editor, noAr: false, curta });
  const sobrou = (...nomes: [string, string][]) => nomes.map(([producao, claquete]) => ({ producao, claquete }));
  const abrirAEdicao = (atrasadas: ReturnType<typeof atrasada>[], sobra: ReturnType<typeof sobrou>) => abrir(['ver', 'pauta'], { edicao: { atrasadas, sobrou: sobra } } as unknown as Partial<LeituraDoHoje>);
  const bloco = () => caixa.querySelector<HTMLElement>('.hoje-grupo[data-bloco="edicao"]')!;
  const linhaDoSobrou = () => bloco().querySelector<HTMLElement>('[data-resumo="sobrou"]');
  const nomes = () => [...linhaDoSobrou()!.querySelectorAll('.prod-claquete')].map((x) => x.textContent);
  const conta = () => bloco().querySelector('.prod-conta')?.textContent;

  it('a atrasada sem editor, que já tem a linha dela, entra só na conta do Sobrou; o número do bloco conta claquetes', async () => {
    await abrirAEdicao([atrasada('a', 'Baile 30/12'), atrasada('b', 'Feira 30/12', 'Téo Barreto')], sobrou(['a', 'Baile 30/12'], ['c', 'Show 30/12'], ['d', 'Jogo 30/12'], ['e', 'Samba 30/12']));
    expect(nomes()).toEqual(['Show 30/12', 'Jogo 30/12']);
    expect(linhaDoSobrou()!.textContent).toMatch(/4 hoje.*e mais 2/);
    expect(conta()).toBe('5');
  });
  it('com todas atrasadas, o Sobrou fica com a conta e o Distribuir, sem nome', async () => {
    await abrirAEdicao([atrasada('a', 'Baile 30/12')], sobrou(['a', 'Baile 30/12']));
    expect(nomes()).toEqual([]);
    expect(linhaDoSobrou()!.textContent).toMatch(/1 hoje/);
    expect(linhaDoSobrou()!.querySelector('[aria-label^="Distribuir"]')).not.toBeNull();
    expect(conta()).toBe('1');
  });
  it('a linha curta não diz "sem editor": o nome dela fica no Sobrou, e ela conta uma vez', async () => {
    await abrirAEdicao([atrasada('a', 'Baile 30/12', '', 'panorama')], sobrou(['a', 'Baile 30/12']));
    expect(nomes()).toEqual(['Baile 30/12']);
    expect(conta()).toBe('1');
  });
});
