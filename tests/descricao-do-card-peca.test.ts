/* A peça da Descrição do card (#253): o micro editor salva sozinho um instante depois da última tecla (e ao sair do
   campo), só quando o texto mudou; o texto que muda por fora entra; sem `salvar`, só lê. E a renderização de novo, com
   outra função `salvar` (a do card aberto muda a cada vez), não mexe no editor: antes, ela refazia o "editável" e as
   opções do editor (o useEditor as compara a cada renderização), e a seleção do clique se perdia (o Enter ia para o
   começo do texto). Textos inventados. */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Editor } from '@tiptap/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DescricaoDoCard, SALVA_DEPOIS_MS } from '../src/ui/DescricaoDoCard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caixa: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  vi.useFakeTimers();
  caixa = document.createElement('div');
  document.body.append(caixa);
  raiz = createRoot(caixa);
});
afterEach(() => {
  act(() => raiz.unmount());
  caixa.remove();
  vi.useRealTimers();
});

const mostrar = (props: Parameters<typeof DescricaoDoCard>[0]) => act(() => raiz.render(createElement(DescricaoDoCard, props)));
/** O editor da peça (o TipTap guarda ele no elemento do texto). */
const oEditor = () => (caixa.querySelector('.ProseMirror') as HTMLElement & { editor: Editor }).editor;

describe('a peça da Descrição (#253)', () => {
  it('salva sozinha depois da última tecla, uma vez, em markdown; o mesmo texto não salva de novo', () => {
    const salvar = vi.fn();
    mostrar({ valor: 'o **logo**', salvar });
    const e = oEditor();
    act(() => void e.commands.insertContentAt(e.state.doc.content.size - 1, ' novo'));
    expect(salvar).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(SALVA_DEPOIS_MS));
    expect(salvar.mock.calls).toEqual([['o **logo novo**']]);
    act(() => void e.commands.blur());
    expect(salvar).toHaveBeenCalledTimes(1);
  });

  it('o texto que muda por fora (o desfazer) entra no editor; sem salvar, só lê', () => {
    const salvar = vi.fn();
    mostrar({ valor: '- um', salvar });
    mostrar({ valor: '- um\n- dois', salvar });
    expect([...caixa.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['um', 'dois']);
    expect(salvar).not.toHaveBeenCalled();
    mostrar({ valor: 'só [ler](https://exemplo.com/ler)' });
    expect(oEditor().isEditable).toBe(false);
    expect(caixa.querySelector('a')?.getAttribute('href')).toBe('https://exemplo.com/ler');
  });

  it('renderizar de novo com outra função salvar não mexe no editor (a seleção fica, nada salva)', () => {
    mostrar({ valor: '- um', salvar: () => {} });
    const e = oEditor();
    act(() => void e.commands.setTextSelection(4));
    const editavel = vi.spyOn(e, 'setEditable');
    const opcoes = vi.spyOn(e, 'setOptions');
    const salvar = vi.fn();
    mostrar({ valor: '- um', salvar });
    mostrar({ valor: '- um', salvar: vi.fn() });
    expect(editavel).not.toHaveBeenCalled();
    // o useEditor refaz as opções quando elas mudam (as extensões, o conteúdo, os editorProps): têm de ser as mesmas
    expect(opcoes).not.toHaveBeenCalled();
    expect(e.state.selection.from).toBe(4);
    act(() => void vi.advanceTimersByTime(SALVA_DEPOIS_MS));
    expect(salvar).not.toHaveBeenCalled();
  });
});
