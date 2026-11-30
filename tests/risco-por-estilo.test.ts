/* O risco sob o que está escolhido, por estilo (#292): o `Rabisco` (o caminho do topo, a `AbaComRabisco`, o critério e
   a forma das agendas, o filtro das prioridades) é à mão no Clássico, nenhum no Gradientes (o escolhido fica só na cor e
   no peso) e a linha reta no Careta, no Retrô 8-bit e no Cyberpunk. Uma peça só: a regra mora no modelo, e a peça diz a
   forma em `data-risco`. */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AbaComRabisco, Rabisco } from '../src/ui/pecas';
import { ESTILOS_VISUAIS, riscoDoEstilo } from '../src/modelo/estiloVisual';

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
  document.documentElement.removeAttribute('data-estilo');
});

const noEstilo = (estilo: string) => {
  if (estilo === 'classico') document.documentElement.removeAttribute('data-estilo');
  else document.documentElement.setAttribute('data-estilo', estilo);
};

describe('a forma do risco por estilo', () => {
  it('à mão no Clássico, nenhum no Gradientes, reto nos outros três', () => {
    expect(Object.fromEntries(ESTILOS_VISUAIS.map((e) => [e.id, riscoDoEstilo(e.id)]))).toEqual({ classico: 'mao', gradientes: 'nenhum', careta: 'reto', retro: 'reto', cyber: 'reto' });
  });

  for (const { id } of ESTILOS_VISUAIS)
    it(`o Rabisco no ${id}`, () => {
      noEstilo(id);
      act(() => raiz.render(createElement(Rabisco)));
      const svg = caixa.querySelector('svg');
      const forma = riscoDoEstilo(id);
      if (forma === 'nenhum') {
        expect(svg).toBeNull();
        return;
      }
      expect(svg?.dataset.risco).toBe(forma);
      expect(svg?.classList.contains('sub')).toBe(true);
      const d = svg!.querySelector('path')!.getAttribute('d')!;
      // a linha reta: um traço horizontal só, sem curva nem quina
      if (forma === 'reto') expect(d).toMatch(/^M[\d.]+ [\d.]+ H[\d.]+$/);
      else expect(d).toMatch(/C/);
    });

  it('a AbaComRabisco ativa leva o risco do estilo; no Gradientes, só o nome e o número', () => {
    for (const { id } of ESTILOS_VISUAIS) {
      noEstilo(id);
      act(() => raiz.render(createElement(AbaComRabisco, { nome: 'Pessoas', aba: { ativa: true, total: 3, abrir: () => {} } })));
      expect(caixa.querySelector('.rot')?.textContent).toBe('Pessoas 3');
      expect(caixa.querySelector('.rot svg')?.getAttribute('data-risco') ?? 'nenhum').toBe(riscoDoEstilo(id));
    }
  });
});
