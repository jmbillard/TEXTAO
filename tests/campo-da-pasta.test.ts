/* O campo de uma pasta da atração na Configuração (#335): uma releitura das atrações no meio da digitação (o valor de
   fora mudando com o campo no foco) não atropela o que a pessoa escreve; sem nada mudado à mão, sair do campo fica com o
   valor de fora, sem gravar. Nomes inventados. */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CampoDaPasta } from '../src/ui/AtracoesDaConfiguracao';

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

const montar = (valor: string, salvar: (v: string) => Promise<void>) =>
  act(() => raiz.render(createElement(CampoDaPasta, { nome: 'pasta', valor, salvar, contexto: {}, referencias: [] })));
const entrada = () => caixa.querySelector('input')!;
/** Digita no campo como o React espera (o setter nativo e o evento de input). */
const digitar = (texto: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(entrada(), texto);
    entrada().dispatchEvent(new Event('input', { bubbles: true }));
  });

describe('o campo da pasta da atração (#335)', () => {
  it('a releitura no meio da digitação não apaga o que a pessoa escreveu, e sair grava o escrito', async () => {
    const salvar = vi.fn(() => Promise.resolve());
    await montar('NOVELAS\\ANTIGA', salvar);
    act(() => entrada().focus());
    await digitar('NOVELAS\\{atracao}');
    await montar('A DONA DO SITIO', salvar);
    expect(entrada().value).toBe('NOVELAS\\{atracao}');
    act(() => entrada().blur());
    expect(salvar).toHaveBeenCalledWith('NOVELAS\\{atracao}');
  });

  it('sem nada mudado à mão, sair do campo fica com o valor de fora, sem gravar', async () => {
    const salvar = vi.fn(() => Promise.resolve());
    await montar('NOVELAS\\ANTIGA', salvar);
    act(() => entrada().focus());
    await montar('A DONA DO SITIO', salvar);
    act(() => entrada().blur());
    expect(salvar).not.toHaveBeenCalled();
    expect(entrada().value).toBe('A DONA DO SITIO');
  });

  it('fora do foco, o valor de fora vale na hora', async () => {
    const salvar = vi.fn(() => Promise.resolve());
    await montar('NOVELAS\\ANTIGA', salvar);
    await montar('A DONA DO SITIO', salvar);
    expect(entrada().value).toBe('A DONA DO SITIO');
  });
});
