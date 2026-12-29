import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TurnoDaEscala } from '../src/modelo/escala';
import type { EstadoDaConfiguracao } from '../src/ui/estadoDaConfiguracao';

/* A página Design da Configuração (#645): a escala antes dos turnos; na equipe sem nenhum turno, eles vêm primeiro, e o
   primeiro turno que entra não muda nada de lugar. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../src/ui/EscalaDaArteDaConfiguracao', () => ({ SecaoDaEscalaDaArte: () => createElement('section', { className: 'cfg-secao', 'aria-labelledby': 'cfg-escala-arte' }) }));

const MANHA = { id: 'manha', nome: 'Manhã', horario: '7h às 16h' } as TurnoDaEscala;
const estado = (turnos: TurnoDaEscala[] | null, { ve = true } = {}) => {
  const secao = (salvo: TurnoDaEscala[]) => ({ salvo, deFabrica: false, ultima: null });
  return {
    daPauta: turnos && { turnosDaArte: secao(turnos), turnosDePlantao: secao([MANHA]) },
    veSecao: { turnosDaArte: ve, turnosDePlantao: ve },
    podeMudarSecao: { turnosDaArte: true, turnosDePlantao: true },
    rascunhoDaArte: turnos, rascunhoDePlantao: turnos && [MANHA], setRascunhoDaArte() {}, setRascunhoDePlantao() {},
  } as unknown as EstadoDaConfiguracao;
};

let raiz: Root;
let caixa: HTMLElement;
const mostrar = async (e: EstadoDaConfiguracao) => {
  const { PaginaDoDesign } = await import('../src/ui/PautaEEscalaDaConfiguracao');
  await act(async () => raiz.render(createElement(PaginaDoDesign, { e, resumo: { partes: [] } as never, celular: false })));
};
const secoes = () => [...caixa.querySelectorAll('.cfg-grade > .cfg-secao')].map((s) => s.getAttribute('aria-labelledby')?.replace('cfg-', ''));

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  caixa = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.unstubAllGlobals();
});

describe('a página Design', () => {
  it('a escala vem antes dos turnos', async () => {
    await mostrar(estado(null));
    await mostrar(estado([MANHA]));
    expect(secoes()).toEqual(['escala-arte', 'turnos-arte', 'turnos-plantao']);
  });
  it('sem nenhum turno, eles vêm primeiro; com o primeiro turno, a ordem só muda na próxima visita', async () => {
    await mostrar(estado([]));
    expect(secoes()).toEqual(['turnos-arte', 'turnos-plantao', 'escala-arte']);
    await mostrar(estado([MANHA]));
    expect(secoes()).toEqual(['turnos-arte', 'turnos-plantao', 'escala-arte']);
  });
  it('quem não vê os turnos tem só a escala', async () => {
    await mostrar(estado(null, { ve: false }));
    expect(secoes()).toEqual(['escala-arte']);
  });
});
