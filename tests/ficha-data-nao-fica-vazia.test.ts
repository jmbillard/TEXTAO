/* A ficha do filme na prévia: a data não fica vazia (F13). Apagar a data e sair do campo devolve a data lida do PDF
   (a do alto da coluna do pôster), e o filme corrigido volta a ela. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FichaDoFilmeNaPrevia } from '../src/ui/FichaDoFilmeNaPrevia';
import { dataDoPdf } from '../src/filmes/ficha';
import type { FilmeLido, PaginaDaPrevia } from '../src/dados/armazenamento';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  caixa = document.createElement('div');
  document.body.appendChild(caixa);
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
});

const campoDaData = () => [...caixa.querySelectorAll('label')].find((l) => l.textContent?.startsWith('Data'))!.querySelector('input')!;
const apagarESair = async (input: HTMLInputElement) => {
  const definir = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    definir.call(input, '');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => {
    input.focus();
    input.blur();
  });
};

describe('a ficha do filme: a data não fica vazia (F13)', () => {
  it('a data lida do PDF é a do alto da coluna do pôster; sem coluna, a que a leitura deu ao filme', () => {
    const filme = { titulo: 'SHREK', sessao: 'SUPERCINE', data: '12/01/2027', dataLida: '10/01/2027', ano: 2001, inedito: false, poster: 0 } as FilmeLido;
    const pagina = { posteres: [{ caixa: { x: 0, y: 0, width: 1, height: 1 }, data: '09/01/2027' }] } as unknown as PaginaDaPrevia;
    expect(dataDoPdf(pagina, filme)).toBe('09/01/2027');
    expect(dataDoPdf({ ...pagina, posteres: [] }, filme)).toBe('10/01/2027');
    expect(dataDoPdf({ ...pagina, posteres: [] }, { ...filme, dataLida: undefined })).toBe('12/01/2027');
  });

  it('apagar a data do filme corrigido e sair do campo volta à data do PDF e a grava', async () => {
    const mudar = vi.fn(async () => {});
    const filme = { titulo: 'SHREK', sessao: 'SUPERCINE', data: '12/01/2027', ano: 2001, inedito: false };
    act(() => raiz.render(createElement(FichaDoFilmeNaPrevia, { filme, sessoes: ['SUPERCINE'], mudar, dataDoPdf: '09/01/2027' })));
    await apagarESair(campoDaData());
    expect(campoDaData().value).toBe('09/01');
    expect(mudar).toHaveBeenCalledWith({ data: '09/01' });
  });

  it('apagar a data que já é a do PDF só a devolve ao campo, sem gravar nada', async () => {
    const mudar = vi.fn(async () => {});
    const filme = { titulo: 'SHREK', sessao: 'SUPERCINE', data: '09/01/2027', ano: 2001, inedito: false };
    act(() => raiz.render(createElement(FichaDoFilmeNaPrevia, { filme, sessoes: ['SUPERCINE'], mudar, dataDoPdf: '09/01/2027' })));
    await apagarESair(campoDaData());
    expect(campoDaData().value).toBe('09/01');
    expect(mudar).not.toHaveBeenCalled();
  });
});
