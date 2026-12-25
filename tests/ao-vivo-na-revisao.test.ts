/* O que outra pessoa muda chega à revisão aberta: a Produção lida enquanto uma marcação daqui estava a caminho, e o
   roteiro trocado para quem só lê, sem a sala. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JUNTAR_MS } from '../src/ui/aoVivo';
import { metaVazia, type Roteiro } from '../src/modelo/tipos';

const { leituras } = vi.hoisted(() => ({ leituras: vi.fn() }));
const { avisos } = vi.hoisted(() => ({ avisos: [] as (() => void)[] }));
vi.mock('../src/dados/armazenamento', async (original) => ({
  ...(await original<object>()),
  armazenamento: { tipo: 'servidor' },
  lerCaminhosDoRoteiro: async () => ({ producoes: [] }),
  lerProducoesDoRoteiro: async () => ({ producoes: [{ id: 'p1', praca: 'RJ' }] }),
  lerProducaoAberta: leituras,
}));
vi.mock('../src/dados/eventos', async (original) => ({
  ...(await original<object>()),
  ouvirMudancas: (_interesse: unknown, avisar: () => void) => (avisos.push(avisar), () => {}),
}));

let raiz: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  avisos.length = 0;
  raiz = createRoot(document.createElement('div'));
});
afterEach(() => {
  act(() => raiz.unmount());
  vi.useRealTimers();
});
const avisar = () => act(async () => (avisos.forEach((a) => a()), vi.advanceTimersByTimeAsync(JUNTAR_MS)));

describe('a revisão aberta', () => {
  it('a leitura que uma marcação daqui passou à frente se refaz depois da resposta', async () => {
    const { useProducaoDoRoteiro } = await import('../src/ui/InformacoesDaRevisao');
    const { artesDosCards } = await import('../src/dados/artesDoCardNoServidor');
    const aberta = (nome: string) => ({ producao: { id: 'p1' }, card: { id: 'c1' }, artesDoCard: [{ nome, feita: false }], artesEmDuvida: [] });
    leituras.mockImplementation(async () => aberta('HOJE'));
    let nomes: string[] = [];
    const Tela = () => {
      nomes = (useProducaoDoRoteiro({ roteiro: 'r1', praca: 'RJ', vez: '' }).lida?.artesDoCard ?? []).map((a) => a.nome);
      return null;
    };
    await act(async () => raiz.render(createElement(Tela)));
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(nomes).toEqual(['HOJE']);

    // o aviso de outra pessoa chega com um pedido daqui a caminho: a leitura volta antes dele, e não vale
    const pedido = artesDosCards.de('c1').entrar();
    leituras.mockImplementation(async () => aberta('AMANHÃ'));
    await avisar();
    expect(nomes).toEqual(['HOJE']);
    const antes = leituras.mock.calls.length;
    await act(async () => (pedido.sair(), vi.advanceTimersByTimeAsync(0)));
    expect(leituras.mock.calls.length).toBeGreaterThan(antes);
    expect(nomes).toEqual(['AMANHÃ']);
  });

  it('quem só lê, sem a sala, lê de novo quando o roteiro muda', async () => {
    const { useRoteiroAberto } = await import('../src/ui/roteiroAberto');
    const inicial = { id: 'r1', meta: metaVazia(), doc: { type: 'doc', content: [{ type: 'paragraph' }] }, revisao: 1, criadoEm: '', atualizadoEm: '', semSala: true } as Roteiro;
    const aoTrocar = vi.fn();
    const Tela = () => {
      useRoteiroAberto({ inicial, comSala: false, escreve: false, espera: 500, montar: (b) => b, aoFalhar: () => {}, aoTrocar, editor: { extensoes: [], editavel: false, dicasNoCard: false } });
      return null;
    };
    await act(async () => raiz.render(createElement(Tela)));
    expect(aoTrocar).not.toHaveBeenCalled();
    await avisar();
    expect(aoTrocar).toHaveBeenCalledTimes(1);
  });
});
