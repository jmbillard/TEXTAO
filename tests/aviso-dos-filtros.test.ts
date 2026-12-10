/* O aviso dos filtros que escondem tudo (#317): com os filtros ligados escondendo todas as Produções (ou todos os cards
   da Agenda da fila), a linha curta diz o filtro que está escondendo e o "desligar o filtro" mostra tudo de novo; com
   mais de um ligado, um toque desliga todos. O filtro das prioridades fica ligado sem prioridade à vista (o aviso
   explica), e a pílula ligada se distingue de longe. */
import { createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fraseDoFiltroQueEsconde, filtrosQueEscondemTudo } from '../src/modelo/filmesEVts';
import { useFiltroDasPrioridades } from '../src/ui/topoDaAgenda';
import { NadaNoFiltro } from '../src/ui/pecas';
import type { CardDaProducao, TelaDeProducoes } from '../src/modelo/producoesPorPraca';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NENHUM = { semDesigner: false, meus: false, prioridades: false };

describe('a frase do filtro que esconde tudo', () => {
  it('diz o filtro ligado, curta e de estado', () => {
    expect(fraseDoFiltroQueEsconde({ ...NENHUM, meus: true })).toBe('nenhum card seu');
    expect(fraseDoFiltroQueEsconde({ ...NENHUM, semDesigner: true })).toBe('nenhum card sem designer');
    expect(fraseDoFiltroQueEsconde({ ...NENHUM, prioridades: true })).toBe('nenhuma prioridade');
  });

  it('com mais de um ligado, junta os que estão ligados', () => {
    expect(fraseDoFiltroQueEsconde({ semDesigner: true, meus: true, prioridades: false })).toBe('nenhum card seu nem sem designer');
    expect(fraseDoFiltroQueEsconde({ ...NENHUM, meus: true, prioridades: true })).toBe('nenhuma prioridade sua');
    expect(fraseDoFiltroQueEsconde({ ...NENHUM, semDesigner: true, prioridades: true })).toBe('nenhuma prioridade sem designer');
    expect(fraseDoFiltroQueEsconde({ semDesigner: true, meus: true, prioridades: true })).toBe('nenhuma prioridade sua nem sem designer');
  });

  it('sem nenhum ligado, nada a dizer', () => {
    expect(fraseDoFiltroQueEsconde(NENHUM)).toBe('');
  });
});

const card = (id: string): CardDaProducao => ({ id }) as unknown as CardDaProducao;
const tela = (n: number): TelaDeProducoes =>
  ({ blocos: [{ praca: 'SP', colunas: { entrada: Array.from({ length: n }, (_, i) => card(`c${i}`)), produzindo: [], entregue: [] } }, { praca: 'RJ', colunas: { entrada: [], produzindo: [], entregue: [] } }] }) as unknown as TelaDeProducoes;

describe('quando os filtros escondem tudo', () => {
  it('com filtro ligado e nenhum card à vista, os ligados', () => {
    expect(filtrosQueEscondemTudo(tela(0), { ...NENHUM, meus: true })).toEqual({ ...NENHUM, meus: true });
  });

  it('com o filtro que esconde só parte, nada muda: nenhum aviso', () => {
    expect(filtrosQueEscondemTudo(tela(2), { ...NENHUM, meus: true })).toBeNull();
  });

  it('sem filtro ligado, a tela vazia não é culpa de filtro: nenhum aviso', () => {
    expect(filtrosQueEscondemTudo(tela(0), NENHUM)).toBeNull();
  });

  it('#521: as praças desligadas na Dock também contam: sem card nas ligadas, o aviso', () => {
    expect(filtrosQueEscondemTudo(tela(0), { ...NENHUM, pracas: true })).toEqual({ ...NENHUM, pracas: true });
    expect(filtrosQueEscondemTudo(tela(1), { ...NENHUM, pracas: true })).toBeNull();
    expect(fraseDoFiltroQueEsconde({ ...NENHUM, pracas: true })).toBe('nenhum card nas praças ligadas');
    expect(fraseDoFiltroQueEsconde({ ...NENHUM, meus: true, pracas: true })).toBe('nenhum card seu nas praças ligadas');
  });
});

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
});

describe('a peça do aviso (NadaNoFiltro)', () => {
  it('a frase e o "desligar o filtro"; o toque desliga', () => {
    const desligar = vi.fn();
    act(() => raiz.render(createElement(NadaNoFiltro, { frase: 'nenhum card seu', varios: false, desligar })));
    const p = caixa.querySelector('.nada-no-filtro')!;
    expect(p.textContent).toBe('nenhum card seu · desligar o filtro');
    expect(p.getAttribute('role')).toBe('status');
    act(() => p.querySelector('button')!.click());
    expect(desligar).toHaveBeenCalledTimes(1);
    expect(caixa.querySelector('svg')).toBeNull();
  });

  it('com mais de um filtro, "desligar os filtros"', () => {
    act(() => raiz.render(createElement(NadaNoFiltro, { frase: 'nenhuma prioridade sua', varios: true, desligar: () => {} })));
    expect(caixa.querySelector('.nada-no-filtro button')!.textContent).toBe('desligar os filtros');
  });
});

/** A pílula com o número que vem de fora; o botão "zerar" tira as prioridades da vista. */
function Tela() {
  // o número à vista não desliga mais o filtro: muda e o filtro fica como está
  const [n, setN] = useState(1);
  const f = useFiltroDasPrioridades();
  void n;
  return createElement(
    'div',
    null,
    createElement('button', { className: 'zerar', onClick: () => setN(0) }),
    createElement('button', { className: 'alternar', onClick: f.alternar }),
    createElement('button', { className: 'desligar', onClick: f.desligar }),
    createElement('output', null, String(f.ligado)),
  );
}

describe('o filtro das prioridades sem prioridade à vista (#317)', () => {
  const ligado = () => caixa.querySelector('output')!.textContent;
  const clicar = (c: string) => act(() => caixa.querySelector<HTMLButtonElement>(`.${c}`)!.click());

  it('fica ligado (o aviso diz "nenhuma prioridade"), e o desligar desliga', () => {
    act(() => raiz.render(createElement(Tela)));
    clicar('alternar');
    expect(ligado()).toBe('true');
    clicar('zerar');
    expect(ligado()).toBe('true');
    clicar('desligar');
    expect(ligado()).toBe('false');
  });

  it('liga mesmo com o número em zero', () => {
    act(() => raiz.render(createElement(Tela)));
    clicar('zerar');
    clicar('alternar');
    expect(ligado()).toBe('true');
  });
});
