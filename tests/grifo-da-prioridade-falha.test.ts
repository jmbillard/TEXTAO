/* A caixinha da prioridade que não mudou (#638): o nome vai na mono só quando é a claquete. O apelido, o título do
   filme e "a Produção" ficam na letra do texto, como no resto da #635. */
import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LinhaDaPauta, ProducaoNaPauta } from '../src/modelo/pauta';

vi.mock('../src/dados/armazenamento', async (original) => ({
  ...(await original<typeof import('../src/dados/armazenamento')>()),
  armazenamento: { tipo: 'servidor' },
  pode: () => true,
  mudarPrioridade: () => Promise.reject(new Error('o servidor não respondeu.')),
}));
const { GrifoDaPrioridade } = await import('../src/ui/GrifoDaPrioridade');
const { TextoDaClaquete } = await import('../src/ui/pecasDaPauta');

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

/** Pede a prioridade pelo menu e devolve o nome em negrito da caixinha da falha. */
async function nomeNaFalha(nome: string, ehClaquete: boolean) {
  act(() => raiz.render(createElement(GrifoDaPrioridade, { alvo: { producoes: ['p1'] }, alta: false, traco: 0, nome, ehClaquete, children: nome })));
  return falhaDoMenu();
}

async function falhaDoMenu() {
  act(() => void caixa.querySelector('.grifo-prioridade')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 })));
  const opcao = [...document.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemradio"], button')].find((b) => b.textContent?.includes('Com prioridade'));
  await act(async () => opcao!.click());
  const frase = document.querySelector('.desfazer-texto');
  expect(frase?.textContent).toMatch(/^Não mudou a prioridade de /);
  return frase!.querySelector('b')!;
}

describe('a prioridade que não mudou (#638)', () => {
  it('a claquete vai na mono', async () => {
    expect((await nomeNaFalha('SHOW DA NOITE 05/12 SP', true)).classList.contains('mono')).toBe(true);
  });
  it('o que não é claquete (o apelido, o filme, "a Produção") fica na letra do texto', async () => {
    expect((await nomeNaFalha('a Produção', false)).classList.contains('mono')).toBe(false);
  });
  it('na Pauta, a claquete da linha vai na mono', async () => {
    const producao: ProducaoNaPauta = { id: 'p1', claquete: 'SHOW DA NOITE', etapa: 'produzindo', praca: 'SP', alta: false, designers: [], artes: null, entradaEm: null, entregaEm: null };
    const linha: LinhaDaPauta = { id: 'l1', dia: '2026-12-23', editor: '', tipo: 'claquete', texto: 'SHOW DA NOITE', turno: null, versoes: [], semVersao: 'SHOW DA NOITE', producoes: [producao] };
    act(() => raiz.render(createElement(TextoDaClaquete, { linha })));
    const b = await falhaDoMenu();
    expect(b.textContent).toBe('SHOW DA NOITE');
    expect(b.classList.contains('mono')).toBe(true);
  });
});
