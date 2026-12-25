/* A carga das Produções na Configuração › Sistema (#375): o recarregar do Teable só roda com o PROMeiro vazio. Com
   Produções guardadas, o botão fica travado e a tela explica; se o servidor recusar mesmo assim, o porquê dele aparece.
   Com o PROMeiro vazio, carrega e diz quantas entraram. Números inventados. */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CargaDasProducoes, temCorpoDaCarga, useCargaDasProducoes } from '../src/ui/CargaDasProducoes';
import type { ContagemDasProducoes } from '../src/dados/armazenamento';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

const contagem = (total: number, extra: Partial<ContagemDasProducoes> = {}): ContagemDasProducoes => ({ ligado: true, carregando: false, total, podeRecarregar: total === 0, ultimaCarga: null, ...extra });
type Ler = () => Promise<ContagemDasProducoes>;
type Recarregar = () => Promise<{ linhas: number; novas: number }>;
const Secao = ({ ler, recarregar, podeMudar }: { ler: Ler; recarregar: Recarregar; podeMudar?: boolean }) => createElement(CargaDasProducoes, { carga: useCargaDasProducoes(ler, recarregar), podeMudar });
const montar = async (ler: Ler, recarregar: Recarregar) => {
  await act(async () => raiz.render(createElement(Secao, { ler, recarregar })));
};
const botao = () => caixa.querySelector<HTMLButtonElement>('button')!;
const texto = () => caixa.textContent ?? '';

describe('a carga das Produções na Configuração (#375)', () => {
  it('com Produções guardadas, o botão fica travado e a tela explica por quê', async () => {
    const recarregar = vi.fn();
    await montar(() => Promise.resolve(contagem(42)), recarregar);
    expect(botao().disabled).toBe(true);
    expect(caixa.querySelector('[role="note"]')?.textContent).toMatch(/a carga do Teable não roda.*aviso do Trello/s);
    act(() => botao().click());
    expect(recarregar).not.toHaveBeenCalled();
  });

  it('com o PROMeiro vazio, carrega e diz quantas entraram', async () => {
    let total = 0;
    const recarregar = vi.fn(async () => ((total = 6), { linhas: 6, novas: 6 }));
    await montar(() => Promise.resolve(contagem(total)), recarregar);
    expect(botao().disabled).toBe(false);
    expect(caixa.querySelector('[role="note"]')).toBeNull();
    await act(async () => botao().click());
    expect(recarregar).toHaveBeenCalledTimes(1);
    expect(caixa.querySelector('[role="status"]')?.textContent).toMatch(/6 Produções carregadas/);
    // depois da carga, já guardadas: travado
    expect(botao().disabled).toBe(true);
  });

  it('o servidor que recusa (alguém carregou antes) mostra o porquê dele', async () => {
    const recusa = Object.assign(new Error('Com Produções guardadas, a carga do Teable não roda.'), { status: 409 });
    let total = 0;
    await montar(
      () => Promise.resolve(contagem(total)),
      () => ((total = 3), Promise.reject(recusa)),
    );
    await act(async () => botao().click());
    expect(caixa.querySelector('[role="alert"]')?.textContent).toMatch(/Com Produções guardadas/);
    expect(botao().disabled).toBe(true);
  });

  it('no celular, só consulta: sem o botão, com o porquê', async () => {
    await act(async () => raiz.render(createElement(Secao, { ler: () => Promise.resolve(contagem(5)), recarregar: vi.fn(), podeMudar: false })));
    expect(caixa.querySelector('button')).toBeNull();
    expect(caixa.querySelector('[role="note"]')).not.toBeNull();
  });

  it('no celular, vazio e pronto para carregar: nada a dizer no corpo da seção', () => {
    expect(temCorpoDaCarga({ contagem: null, falha: '' }, false)).toBe(false);
    expect(temCorpoDaCarga({ contagem: contagem(0), falha: '' }, false)).toBe(false);
    expect(temCorpoDaCarga({ contagem: contagem(0), falha: '' }, true)).toBe(true);
    expect(temCorpoDaCarga({ contagem: contagem(5), falha: '' }, false)).toBe(true);
    expect(temCorpoDaCarga({ contagem: contagem(0, { ligado: false }), falha: '' }, false)).toBe(true);
    expect(temCorpoDaCarga({ contagem: null, falha: 'fora do ar' }, false)).toBe(true);
  });

  it('sem a produção da arte do Teable, não há o que carregar', async () => {
    await montar(() => Promise.resolve(contagem(0, { ligado: false, podeRecarregar: false })), vi.fn());
    expect(botao().disabled).toBe(true);
    expect(texto()).toMatch(/produção da arte do Teable não está configurada/);
  });
});
