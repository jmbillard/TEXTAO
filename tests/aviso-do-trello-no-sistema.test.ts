/* O aviso do Trello na Configuração › Sistema (#386): ligado sem o webhook (falta o segredo ou o endereço), a seção diz
   que está ligado, mas sem o webhook, e o que falta, e acende a bolinha do Sistema. Ligado e completo, fica quieta;
   desligado, diz desligado. Nada aqui lê do Teable. Valores inventados. */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AvisoDoTrelloCurto, resumoDoAviso } from '../src/ui/SistemaDaConfiguracao';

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

const montar = (aviso: { ligado: boolean; faltam: string[]; quadroAchado?: string }) => act(() => raiz.render(createElement(AvisoDoTrelloCurto, { aviso })));

describe('o aviso do Trello no Sistema (#386)', () => {
  it('ligado sem o webhook: diz que está ligado, mas sem o webhook, e o que falta', () => {
    montar({ ligado: true, faltam: ['TRELLO_SEGREDO', 'PROMEIRO_URL'] });
    expect(caixa.querySelector('.cfg-estado')?.className).toMatch(/falta/);
    expect(caixa.querySelector('.cfg-estado')?.textContent).toBe('ligado, sem o webhook');
    const itens = [...caixa.querySelectorAll('[data-falta]')].map((e) => e.textContent);
    expect(itens).toEqual(['TRELLO_SEGREDO', 'PROMEIRO_URL']);
    expect(caixa.textContent).toMatch(/não volta a ler do Teable/);
  });

  it('o quadro, que não é variável, fica fora da lista do Portainer', () => {
    montar({ ligado: true, faltam: ['o quadro do Trello (Configuração › Conexões)'] });
    expect(caixa.querySelector('[data-falta]')).toBeNull();
    expect(caixa.textContent).not.toMatch(/Falta no Portainer/);
    expect(caixa.textContent).toContain('Falta o quadro do Trello (Configuração › Conexões).');
  });

  it('o quadro achado pela lista: diz que foi achado e que o aviso só liga com TRELLO_QUADRO, sem dizer que falta o quadro', () => {
    montar({ ligado: true, faltam: ['TRELLO_QUADRO'], quadroAchado: 'Arte · Promo' });
    expect([...caixa.querySelectorAll('[data-falta]')].map((e) => e.textContent)).toEqual(['TRELLO_QUADRO']);
    expect(caixa.textContent).toContain('O quadro Arte · Promo foi achado pela lista de uma praça. O aviso só liga com o id dele em TRELLO_QUADRO.');
    expect(caixa.textContent).not.toContain('Falta o quadro');
  });

  it('ligado e completo: quieto, com o webhook', () => {
    montar({ ligado: true, faltam: [] });
    expect(caixa.querySelector('.cfg-estado')?.className).toMatch(/\bok\b/);
    expect(caixa.querySelector('.cfg-estado')?.textContent).toBe('ligado · o webhook do quadro');
    expect(caixa.querySelector('[data-falta]')).toBeNull();
  });

  it('desligado (TRELLO_AVISO=0): diz desligado e não cobra nada', () => {
    montar({ ligado: false, faltam: [] });
    expect(caixa.querySelector('.cfg-estado')?.textContent).toMatch(/^desligado/);
    expect(caixa.querySelector('[data-falta]')).toBeNull();
  });

  it('o resumo acende o Sistema só quando falta o webhook', () => {
    expect(resumoDoAviso({ ligado: true, faltam: ['TRELLO_SEGREDO'] }).erro).toBe('o aviso do Trello está sem o webhook');
    expect(resumoDoAviso({ ligado: true, faltam: [] }).erro).toBe('');
    expect(resumoDoAviso({ ligado: false, faltam: [] }).erro).toBe('');
  });
});
