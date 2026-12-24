/* O descartar do Roteiro escrito no PROMeiro (#231), na tela: some na hora da lista (a vaga fecha), a caixinha do
   desfazer oferece voltar atrás e só no fim do prazo (ou no ×) o pedido vai ao servidor. O desfazer não pede nada; o
   servidor que recusa devolve o roteiro, com o aviso; o apagado fica fora da lista. Fechar a página conclui na hora. */
import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDescarteDosRoteiros, type DescarteDosRoteiros } from '../src/ui/descartarRoteiro';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
let agora: DescarteDosRoteiros;
const avisos: string[] = [];
let pedidos: { id: string; emBranco: boolean }[] = [];
let falhar = false;
const descartar = vi.fn(async (id: string, o: { emBranco?: boolean } = {}) => {
  pedidos.push({ id, emBranco: !!o.emBranco });
  if (falhar) throw new Error('O roteiro já foi enviado.');
});

function Gancho() {
  agora = useDescarteDosRoteiros({ avisar: (t) => avisos.push(t), descartar });
  return null;
}
beforeEach(async () => {
  avisos.length = 0;
  pedidos = [];
  falhar = false;
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
  await act(async () => raiz.render(createElement(Gancho)));
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
});
const textoDa = () => {
  const d = document.createElement('div');
  const r = createRoot(d);
  act(() => r.render(createElement('span', null, agora.caixinha?.texto)));
  const t = d.textContent;
  act(() => r.unmount());
  return t;
};

describe('descartar o roteiro (#231)', () => {
  it('some na hora e só vai ao servidor no fim do prazo', async () => {
    await act(async () => agora.descartar({ id: 'r1', nome: 'Desafio da Brasa' }));
    expect(agora.fora.has('r1')).toBe(true);
    expect(textoDa()).toBe('Desafio da Brasa descartado.');
    expect(pedidos).toEqual([]);
    await act(async () => agora.caixinha?.fechar());
    expect(pedidos).toEqual([{ id: 'r1', emBranco: false }]);
    // apagado, fica fora da lista (a leitura que já vinha a caminho não o traz de volta)
    expect(agora.fora.has('r1')).toBe(true);
    expect(agora.caixinha).toBeNull();
  });

  it('o desfazer devolve o roteiro e não pede nada', async () => {
    await act(async () => agora.descartar({ id: 'r2', nome: 'Festival' }));
    await act(async () => agora.caixinha?.desfazer?.());
    expect(agora.fora.has('r2')).toBe(false);
    expect(pedidos).toEqual([]);
  });

  it('o apagar do administrador e o em branco dizem o que foi; o em branco pede a conferência ao servidor', async () => {
    await act(async () => agora.descartar({ id: 'r3', nome: 'Do Júlio', apagar: true }));
    expect(textoDa()).toBe('Do Júlio apagado.');
    await act(async () => agora.descartar({ id: 'r4', nome: '', emBranco: true }));
    // outra ação no meio conclui a anterior na hora
    expect(pedidos).toEqual([{ id: 'r3', emBranco: false }]);
    expect(textoDa()).toBe('O roteiro em branco foi descartado.');
    await act(async () => agora.caixinha?.fechar());
    expect(pedidos.at(-1)).toEqual({ id: 'r4', emBranco: true });
  });

  it('o servidor recusa: o roteiro volta, com o aviso', async () => {
    falhar = true;
    await act(async () => agora.descartar({ id: 'r5', nome: 'Enviado' }));
    await act(async () => agora.caixinha?.fechar());
    expect(agora.fora.has('r5')).toBe(false);
    expect(avisos).toEqual(['Não consegui descartar Enviado: O roteiro já foi enviado.']);
  });

  it('o em branco que o servidor achou com texto volta sem aviso (alguém escreveu nele)', async () => {
    falhar = true;
    await act(async () => agora.descartar({ id: 'r6', nome: '', emBranco: true }));
    await act(async () => agora.caixinha?.fechar());
    expect(agora.fora.has('r6')).toBe(false);
    expect(avisos).toEqual([]);
  });

  it('fechar a página com um descarte esperando conclui na hora', async () => {
    await act(async () => agora.descartar({ id: 'r7', nome: 'Fechando' }));
    await act(async () => void window.dispatchEvent(new Event('pagehide')));
    expect(pedidos).toEqual([{ id: 'r7', emBranco: false }]);
  });
});
