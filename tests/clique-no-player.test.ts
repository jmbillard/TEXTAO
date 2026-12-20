import { afterEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Editor } from '@tiptap/core';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { useCliqueNoVazio } from '../src/ui/cliqueNoVazio';

/* #610 (M3): o player da Decupagem mora dentro da folha de escrita (no começo do article). O clique nele (o vídeo, a
   linha do tempo) não é um clique no vazio da folha: o cursor fica onde estava, e o I/O/1/0 seguinte não leva o trecho
   para depois do primeiro trecho. Textos inventados. */

let raiz: Root | null = null;
let editor: Editor | null = null;
afterEach(() => {
  act(() => raiz?.unmount());
  editor?.destroy();
  document.body.innerHTML = '';
});

function Clique({ ed }: { ed: Editor }) {
  useCliqueNoVazio(ed);
  return null;
}

describe('o clique no player da Decupagem', () => {
  it('não mexe no cursor do texto', () => {
    const folha = document.body.appendChild(document.createElement('article'));
    folha.className = 'folha-escrita';
    const player = folha.appendChild(document.createElement('section'));
    player.className = 'pr-decup';
    const video = player.appendChild(document.createElement('video'));
    const lugar = folha.appendChild(document.createElement('div'));
    editor = new Editor({
      element: lugar,
      extensions: extensoesDoRoteiro(),
      content: { type: 'doc', content: ['PRIMEIRO TRECHO', 'SEGUNDO TRECHO'].map((t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] })) },
    });
    const fim = editor.state.doc.content.size - 1;
    editor.commands.setTextSelection(fim);
    raiz = createRoot(document.body.appendChild(document.createElement('div')));
    act(() => raiz!.render(createElement(Clique, { ed: editor! })));
    const clique = new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, clientX: 10, clientY: 10 });
    video.dispatchEvent(clique);
    expect(clique.defaultPrevented).toBe(false);
    expect(editor.state.selection.from).toBe(fim);
  });
});
