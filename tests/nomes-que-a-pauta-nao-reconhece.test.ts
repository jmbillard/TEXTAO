/* Os nomes que a pauta não reconhece (#220): o aviso da Pauta e escala, no lugar do "ligar nome novo" dos Cadastros.
   As keys das pessoas ficam no Teable: o aviso abre a tabela dos editores e, para quem cuida dos cadastros, ignora.
   Nomes inventados. */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NomesQueAPautaNaoReconhece } from '../src/ui/PautaEEscalaDaConfiguracao';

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

const NOMES = [{ nome: 'Rafa N.', dias: [{ dia: '2026-11-27', publicado: true }], sugestao: { id: 'recE1', nome: 'Rafael Nunes', por: 'parecido' as const } }];
const montar = (props: Parameters<typeof NomesQueAPautaNaoReconhece>[0]) => act(() => raiz.render(createElement(NomesQueAPautaNaoReconhece, props)));

describe('os nomes que a pauta não reconhece', () => {
  it('cada nome com os dias, o parecido e "Abrir no Teable"; o ignorar só para quem cuida', () => {
    const ignorados: string[] = [];
    montar({ nomes: NOMES, teable: 'https://teable.exemplo/base/bseX/tblEdi', ignorar: (n) => ignorados.push(n) });
    expect(caixa.querySelector('h2')?.textContent).toBe('Nomes que a pauta não reconhece');
    const linha = caixa.querySelector('[data-nome="Rafa N."]')!;
    expect(linha.textContent).toContain('na escala de 27/11');
    expect(linha.textContent).toContain('parece Rafael Nunes');
    expect(linha.querySelector('a.cfg-no-teable')?.getAttribute('href')).toBe('https://teable.exemplo/base/bseX/tblEdi');
    act(() => (linha.querySelector('button') as HTMLButtonElement).click());
    expect(ignorados).toEqual(['Rafa N.']);
  });

  it('sem o endereço do Teable, diz onde mudar; sem a permissão, sem o ignorar', () => {
    montar({ nomes: NOMES, teable: '' });
    expect(caixa.querySelector('a.cfg-no-teable')).toBeNull();
    expect(caixa.textContent).toContain('na tabela dos editores do Teable');
    expect(caixa.querySelector('button')).toBeNull();
  });

  it('sem nomes, nada', () => {
    montar({ nomes: [], teable: '' });
    expect(caixa.textContent).toBe('');
  });
});
