/* A Vitrine (#445): a tela escondida que mostra cada peça do catálogo `docs/componentes.md`, com as variações, no claro e
   no escuro. Confere que nenhuma entrada do catálogo some calada (cada uma aponta para a sua âncora na Vitrine, e lá ela
   tem a vitrine ou o motivo de "sem vitrine ainda"), que o endereço de cada peça é o dela e que só o administrador (ou o
   desenvolvimento) entra. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { hashDaVitrine, lerCatalogo, podeVerAVitrine, vitrineDoHash } from '../src/modelo/vitrine';
// no topo: carregar as peças todas conta na coleta do arquivo, e não no prazo de um teste
import { Vitrine } from '../src/ui/Vitrine';
import { VITRINE } from '../src/ui/vitrine/pecasDaVitrine';

const CATALOGO = readFileSync(join(__dirname, '..', 'docs', 'componentes.md'), 'utf8');

describe('o catálogo lido (#445)', () => {
  const entradas = lerCatalogo(CATALOGO);

  it('lê todas as linhas das tabelas das peças, com a seção, o nome, onde mora e o que é', () => {
    expect(entradas.length).toBeGreaterThan(170);
    const bolinha = entradas.find((e) => e.nomes.includes('BolinhaDeEstado'));
    expect(bolinha).toMatchObject({ id: 'BolinhaDeEstado', secao: 'Estado, marcas e toque à mão', ondeMora: '`pecas.tsx`' });
    expect(bolinha?.oQueE).toMatch(/pontinho da etapa/);
    const fogo = entradas.find((e) => e.id === 'Fogo');
    expect(fogo?.nomes).toEqual(['Fogo', 'FogoComTroca', 'NumeroDoNivel']);
    // a tabela dos temas visuais não é de peças (é a pele por tema)
    expect(entradas.every((e) => e.secao !== 'Os temas visuais (#265)')).toBe(true);
    // o botão do CSS: o id sem o ponto
    expect(entradas.find((e) => e.nomes.includes('.botao'))?.id).toBe('botao');
  });

  it('cada entrada aponta para a sua âncora na Vitrine', () => {
    const sem = entradas.filter((e) => e.vitrine !== e.id).map((e) => `linha ${e.linha}: ${e.nomes.join(' · ')}`);
    expect(sem).toEqual([]);
  });
});

describe('o endereço da Vitrine (#445)', () => {
  it('a tela e cada peça têm o seu endereço, ida e volta', () => {
    expect(vitrineDoHash('#/vitrine')).toEqual({});
    expect(vitrineDoHash('#/vitrine/')).toEqual({});
    expect(vitrineDoHash('#/vitrine/BolinhaDeEstado')).toEqual({ peca: 'BolinhaDeEstado' });
    expect(vitrineDoHash(hashDaVitrine('troca-riscada'))).toEqual({ peca: 'troca-riscada' });
    expect(hashDaVitrine()).toBe('#/vitrine');
    expect(vitrineDoHash('#/designer')).toBeNull();
    expect(vitrineDoHash('#/vitrinex')).toBeNull();
  });
});

describe('quem entra na Vitrine (#445)', () => {
  it('só o administrador; em desenvolvimento, todos', () => {
    expect(podeVerAVitrine({ admin: true, dev: false })).toBe(true);
    expect(podeVerAVitrine({ admin: false, dev: false })).toBe(false);
    expect(podeVerAVitrine({ admin: false, dev: true })).toBe(true);
  });
});

describe('as peças da Vitrine (#445)', () => {
  const entradas = lerCatalogo(CATALOGO);

  it('toda entrada do catálogo tem a sua vitrine, mora dentro de outra que tem, ou diz por que está "sem vitrine ainda"', () => {
    const faltam = entradas.filter((e) => !VITRINE[e.id]).map((e) => e.id);
    expect(faltam).toEqual([]);
    for (const [id, p] of Object.entries(VITRINE)) {
      if ('variacoes' in p) expect(p.variacoes.length, id).toBeGreaterThan(0);
      else if ('dentro' in p) expect('variacoes' in (VITRINE[p.dentro] ?? {}), `${id} → ${p.dentro}`).toBe(true);
      else expect(p.sem.length, id).toBeGreaterThan(20);
    }
  });

  it('nada na Vitrine que não esteja no catálogo', () => {
    const ids = new Set(entradas.map((e) => e.id));
    expect(Object.keys(VITRINE).filter((id) => !ids.has(id))).toEqual([]);
  });
});

describe('a tela da Vitrine (#445)', () => {
  it('monta todas as peças de verdade sem cair, com o texto do catálogo, e a busca filtra', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
    // o jsdom não tem o `scrollIntoView`, que a lista aberta chama
    Element.prototype.scrollIntoView = () => {};
    const caixa = document.createElement('div');
    document.body.append(caixa);
    const raiz = createRoot(caixa);
    await act(async () => raiz.render(createElement(Vitrine, { topo: null })));
    const comVitrine = Object.entries(VITRINE).filter(([, p]) => 'variacoes' in p);
    for (const [id, p] of comVitrine) {
      const el = caixa.querySelector(`#peca-${CSS.escape(id)}`);
      expect(el, id).not.toBeNull();
      expect(el!.querySelectorAll('.vitrine-variacao').length, id).toBe('variacoes' in p ? p.variacoes.length : 0);
    }
    expect(caixa.querySelector('#peca-BolinhaDeEstado')?.textContent).toMatch(/pontinho da etapa/);
    expect(caixa.querySelector('#peca-useAoMudar')?.textContent).toMatch(/sem vitrine ainda/);
    // a busca (sem o provedor da lupa do topo, a lupa fica na própria tela) deixa só as peças que batem
    const campo = caixa.querySelector<HTMLInputElement>('input[type="search"], input')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(campo, 'fogo');
      campo.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(caixa.querySelector('#peca-Fogo')).not.toBeNull();
    expect(caixa.querySelector('#peca-BolinhaDeEstado')).toBeNull();
    // o tema da Vitrine vai na raiz enquanto ela está aberta, e sai com ela
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    await act(async () => raiz.unmount());
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    caixa.remove();
    vi.unstubAllGlobals();
    // montar as mais de 170 peças leva o tempo que leva: 2 s com a máquina livre, 5 s com o dobro de trabalho que núcleos
  }, 20_000);
});
