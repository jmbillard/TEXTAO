import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BasesDaEdicao } from '../src/ui/CaminhosDaArte';

/* A Configuração mostra um exemplo só das bases da edição: caminho é caminho, sem escolher EDIT RJ ou SP. */

describe('o exemplo das bases da edição', () => {
  it('é um caminho só, sem seletor', () => {
    const html = renderToStaticMarkup(createElement(BasesDaEdicao, { praca: 'RJ', exemplo: true, atracao: 'Vem Pro Show', categoria: 'Variedades', claquete: 'VEM PRO SHOW 1/12' }));
    expect(html).toContain('EDIT RJ');
    expect(html).not.toContain('EDIT SP');
    expect(html).not.toContain('role="radio');
  });
});
