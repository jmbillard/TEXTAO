/* O ícone de um seletor (#232): uma peça só no caminho do topo, na coluna da Configuração e na aba da lista; o
   escolhido ganha a marca que o CSS anima (o pulinho). */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AbaDaLista } from '../src/ui/pecas';
import { ColunaDaConfiguracao } from '../src/ui/ColunaDaConfiguracao';
import { PAGINAS_DA_CONFIGURACAO } from '../src/modelo/paginasDaConfiguracao';
import { IconeDoSeletor } from '../src/ui/IconeDoSeletor';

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

const escolhidos = () => [...caixa.querySelectorAll('.icone-do-seletor[data-escolhido]')];

describe('o ícone do seletor', () => {
  it('na aba da lista: só a ativa', () => {
    const aba = (ativa: boolean, nome: string) => createElement(AbaDaLista, { key: nome, nome, icone: createElement('svg'), aba: { ativa, total: 1, abrir: () => {} } });
    act(() => raiz.render(createElement('div', null, aba(true, 'Pessoas'), aba(false, 'Papéis'))));
    expect(caixa.querySelectorAll('.icone-do-seletor')).toHaveLength(2);
    expect(escolhidos().map((e) => e.closest('button')!.textContent)).toEqual(['Pessoas 1']);
    // o número de toda aba vai na bolinha da Conta: a laranja (`escolhida`) só na ativa
    expect([...caixa.querySelectorAll('.prod-conta')].map((c) => c.className)).toEqual(['prod-conta na-escolha escolhida', 'prod-conta na-escolha']);
  });

  it('na coluna da Configuração: a página aberta, e o nome continua à vista', () => {
    const resumo = { n: 0, cor: 'ok' as const, destaque: '', partes: [] };
    const resumos = Object.fromEntries(PAGINAS_DA_CONFIGURACAO.map((p) => [p.id, resumo])) as never;
    act(() => raiz.render(createElement(ColunaDaConfiguracao, { paginas: [...PAGINAS_DA_CONFIGURACAO], aberta: 'atracoes', resumos, irPara: () => {}, celular: false })));
    expect(escolhidos().map((e) => e.closest('a')!.dataset.pagina)).toEqual(['atracoes']);
    expect(caixa.querySelector('[data-pagina="pessoas"] .cfg-pag-nome')?.textContent).toBe('Pessoas e papéis');
  });

  it('o pulinho só quando a escolha muda: o que já nasce escolhido (o menu que abre) fica parado', () => {
    const icone = (escolhido: boolean) => createElement(IconeDoSeletor, { escolhido, children: createElement('svg') });
    const pula = () => caixa.querySelector('.icone-do-seletor')!.hasAttribute('data-pula');
    act(() => raiz.render(icone(true)));
    expect(escolhidos()).toHaveLength(1);
    expect(pula()).toBe(false);
    act(() => raiz.render(icone(false)));
    expect(pula()).toBe(false);
    act(() => raiz.render(icone(true)));
    expect(pula()).toBe(true);
  });
});
