import { afterEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Claquete, type NaEscrita } from '../src/ui/Claquete';
import { registrarVocabulario } from '../src/modelo/vocabularios';

/* As caras da claquete da escrita (#612), pela variante: a `escrita` recolhe e se escreve; a `leitura` (a edição) só
   se lê, mesmo com quem muda por perto; a `etapa` fica sempre aberta e mostra a exibição. Nomes inventados. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView ??= () => {};
globalThis.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {} })) as unknown as typeof matchMedia;

let raiz: Root | null = null;
afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  document.body.innerHTML = '';
});

const DADOS = { claquete: 'FESTA(ABRE)26/12', dataExibicao: '2026-12-26', redator: 'Ana Lima', programa: 'Festa na Praça', praca: 'SP', duracaoAlvoSeg: 30 };
const mudar = { mudarRedator: () => {}, mudarClaquete: () => {}, mudarAtracao: () => {}, exibicao: { valor: '26/12', mudar: () => {} } };
const montar = (escrita: NaEscrita) => {
  raiz = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => raiz!.render(createElement(Claquete, { dados: DADOS, escrita })));
  return document.querySelector<HTMLElement>('.claquete')!;
};
/** Um quadro e o que vem depois dele (a claquete espera parar o que anda antes de abrir o campo). */
const depoisDeUmQuadro = () =>
  act(async () => {
    await new Promise((ok) => requestAnimationFrame(() => ok(null)));
    await new Promise((ok) => setTimeout(ok, 0));
  });
const campos = () => [...document.querySelectorAll<HTMLElement>('.claquete :is(input, textarea)')].map((c) => c.getAttribute('aria-label'));
const rotulos = () => [...document.querySelectorAll('.claquete .campo-c > small')].map((s) => s.textContent);

describe('a variante da claquete', () => {
  it('a escrita: recolhe e se escreve, com a exibição só para ler (#615)', () => {
    const c = montar({ variante: 'escrita', recolhida: true, alternar: () => {}, duracaoPalpite: false, ...mudar });
    expect(c.dataset.variante).toBe('escrita');
    expect(c.hasAttribute('data-recolhida')).toBe(true);
    expect(campos()).toContain('Claquete');
    expect(campos()).not.toContain('Exibição');
    expect(rotulos()).toContain('Exibição');
    expect(document.querySelector('.claquete-resumo')?.textContent).toContain('sáb, 26/12');
  });

  it('a leitura: só se lê, mesmo com o que muda por perto', () => {
    const c = montar({ variante: 'leitura', recolhida: false, alternar: () => {}, duracaoPalpite: false, ...mudar });
    expect(c.dataset.variante).toBe('leitura');
    expect(campos()).toEqual([]);
    expect(rotulos()).toContain('Exibição');
  });

  it('a etapa: sempre aberta (nem tem o recolhida) e com a exibição', () => {
    const c = montar({ variante: 'etapa', duracaoPalpite: false, ...mudar });
    expect(c.dataset.variante).toBe('etapa');
    expect(c.hasAttribute('data-recolhida')).toBe(false);
    expect(rotulos()).toContain('Exibição');
  });
});

describe('o campo que a folha pede (#612)', () => {
  it('com a claquete aberta, o seletor da praça abre, e a claquete avisa que atendeu', async () => {
    let atendeu = 0;
    montar({ variante: 'escrita', recolhida: false, alternar: () => {}, duracaoPalpite: false, escolherPraca: () => {}, pedido: { campo: 'praca', atendido: () => void atendeu++ } });
    await depoisDeUmQuadro();
    expect(document.querySelector('.claquete-praca > .escolha-no-balao')?.getAttribute('aria-expanded')).toBe('true');
    expect(atendeu).toBe(1);
  });

  it('recolhida, espera abrir', async () => {
    let atendeu = 0;
    montar({ variante: 'escrita', recolhida: true, alternar: () => {}, duracaoPalpite: false, ...mudar, pedido: { campo: 'redator', atendido: () => void atendeu++ } });
    await depoisDeUmQuadro();
    expect(atendeu).toBe(0);
  });
});

describe('a ListaDeNomes no campo (o nome livre da claquete)', () => {
  it('o nome igual a um da lista, sem caixa nem acento, fica com a grafia da lista; o de fora fica como escrito', async () => {
    registrarVocabulario({ programas: [], redatores: ['Ana Lima', 'Beto Souza'] });
    const guardados: string[] = [];
    montar({ variante: 'escrita', recolhida: false, alternar: () => {}, duracaoPalpite: false, mudarRedator: (r) => void guardados.push(r) });
    const campo = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Redator"]')!;
    const escrever = (texto: string) =>
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(campo, texto);
        campo.dispatchEvent(new Event('input', { bubbles: true }));
      });
    const enter = () => act(() => void campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    escrever('');
    escrever('beto souza');
    enter();
    escrever('Zeca Novo');
    enter();
    expect(guardados).toEqual(['Beto Souza', 'Zeca Novo']);
    registrarVocabulario(null);
  });
});
