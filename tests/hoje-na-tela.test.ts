/* O layout do Hoje (#645), na tela do produtor da edição e do design: A equipe hoje e as Ausências na primeira coluna do
   computador e do tablet, e a ordem de sempre na coluna única do celular. Nomes e claquetes fictícios. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Permissao } from '../src/modelo/papeis';
import type { LeituraDoHoje } from '../src/dados/armazenamento';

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
