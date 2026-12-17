/* O "+ arte" em sequência (#289): o Enter grava o item e já abre o campo do próximo, com o foco nele; o Enter no campo
   vazio e o Esc encerram, sem criar item vazio. A mesma peça (MaisArte) nas artes do card aberto, nas alterações e no
   Pedido avulso. Nomes inventados. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAMPO_DA_ALTERACAO } from '../src/ui/ArteDaProducao';
import { MaisArte } from '../src/ui/pecasDoCard';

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

const mostrar = (props: Parameters<typeof MaisArte>[0]) => act(() => raiz.render(createElement(MaisArte, props)));
const campo = () => caixa.querySelector('input');
const botao = (texto: string) => [...caixa.querySelectorAll('button')].find((b) => b.textContent === texto) as HTMLButtonElement | undefined;
/** Escreve no campo como a pessoa (o React ouve o evento de input). */
function escrever(texto: string) {
  const c = campo()!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(c, texto);
    c.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const tecla = (key: string) => act(() => void campo()!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
/** O Enter no campo: o envio do formulário, como o navegador faz. */
const enter = () => {
  tecla('Enter');
  act(() => void campo()?.form?.requestSubmit());
};

describe('o "+ arte" em sequência (#289)', () => {
  it('o Enter grava e deixa o campo do próximo aberto, vazio e com o foco; três seguidas só pelo teclado', () => {
    const incluir = vi.fn();
    mostrar({ incluir });
    act(() => botao('+ arte')!.click());
    for (const nome of ['vinheta', 'selo', 'chroma']) {
      escrever(nome);
      enter();
      expect(campo(), `o campo continua aberto depois de ${nome}`).not.toBeNull();
      expect(campo()!.value).toBe('');
      expect(document.activeElement).toBe(campo());
    }
    expect(incluir.mock.calls).toEqual([['VINHETA'], ['SELO'], ['CHROMA']]);
  });

  it('o Enter no campo vazio encerra, sem item vazio; o Esc também', () => {
    const incluir = vi.fn();
    mostrar({ incluir });
    act(() => botao('+ arte')!.click());
    escrever('   ');
    enter();
    expect(campo()).toBeNull();
    expect(botao('+ arte')).toBeDefined();
    act(() => botao('+ arte')!.click());
    escrever('quase');
    tecla('Escape');
    expect(campo()).toBeNull();
    expect(incluir).not.toHaveBeenCalled();
  });

  it('a alteração usa a mesma peça: o rótulo, o nome do campo e o tamanho; o texto fica na caixa em que foi escrito (#605)', () => {
    const incluir = vi.fn();
    mostrar({ incluir, rotulo: '+ alteração', campo: CAMPO_DA_ALTERACAO });
    act(() => botao('+ alteração')!.click());
    expect(campo()!.getAttribute('aria-label')).toBe('O texto da alteração nova');
    expect(campo()!.maxLength).toBe(100);
    escrever('trocar o selo da Globo');
    expect(campo()!.value).toBe('trocar o selo da Globo');
    enter();
    expect(incluir.mock.calls).toEqual([['trocar o selo da Globo']]);
    expect(campo()).not.toBeNull();
  });
});
