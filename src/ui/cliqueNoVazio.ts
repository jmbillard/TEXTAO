import { useEffect } from 'react';
import type { Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { ondeOCliqueCai } from '../modelo/cliqueNoVazio';

/* O clique no vazio da folha (19/12/2026, Jean): a margem dos rótulos, o branco à direita das linhas, o vão entre os
   trechos (nas Colunas, o vão da coluna) e o branco embaixo do texto levam o cursor ao trecho mais perto, como num
   editor de texto; embaixo de tudo, uma linha nova (o Enter do fim do texto). A regra mora em `modelo/cliqueNoVazio`.
   Fica de fora o que tem clique próprio: os botões, os campos, as fichas, as imagens, a célula vazia das Colunas, o
   título e a claquete da folha. */

const COM_CLIQUE_PROPRIO = 'button, a, input, textarea, select, label, [role="button"], [role="menu"], [role="dialog"], [role="listbox"], img, .ficha-do-texto, .celula-vazia, .folha-escrita-cabeca, .tc-no-video, [contenteditable="false"]';

export function useCliqueNoVazio(editor: Editor | null) {
  useEffect(() => {
    if (!editor) return;
    const texto = editor.view.dom;
    const folha = texto.closest<HTMLElement>('.folha-escrita');
    if (!folha) return;
    const baixo = (e: MouseEvent) => {
      if (e.button !== 0 || e.defaultPrevented || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || !editor.isEditable) return;
      const alvo = e.target instanceof Element ? e.target : null;
      if (!alvo || alvo.closest(COM_CLIQUE_PROPRIO)) return;
      // nas letras de um trecho, o navegador já põe o cursor
      if (alvo.closest('p') && texto.contains(alvo)) return;
      const trechos = [...texto.querySelectorAll<HTMLElement>(':scope > p')];
      const onde = ondeOCliqueCai(
        e.clientX,
        e.clientY,
        trechos.map((el) => {
          const r = el.getBoundingClientRect();
          return { topo: r.top, base: r.bottom, esq: r.left, dir: r.right };
        }),
      );
      if (!onde) return;
      e.preventDefault();
      const { view } = editor;
      const doc = view.state.doc;
      let pos: number;
      if ('linhaNova' in onde) {
        const ultimo = doc.lastChild;
        const fim = doc.content.size - 1;
        view.dispatch(view.state.tr.setSelection(TextSelection.create(doc, fim)));
        view.focus();
        // o último trecho com texto ganha a linha nova pelo Enter do próprio editor (o tipo do trecho seguinte vem dele)
        if (ultimo && ultimo.textContent.trim()) {
          const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
          if (!view.someProp('handleKeyDown', (f) => f(view, enter))) editor.commands.splitBlock();
        }
        return;
      }
      const el = trechos[onde.trecho];
      const inicio = view.posAtDOM(el, 0);
      const no = doc.resolve(inicio).parent;
      if ('fim' in onde) pos = inicio + no.content.size;
      else pos = view.posAtCoords({ left: onde.x, top: onde.y })?.pos ?? inicio;
      pos = Math.max(0, Math.min(doc.content.size, pos));
      view.dispatch(view.state.tr.setSelection(TextSelection.near(doc.resolve(pos))).scrollIntoView());
      view.focus();
    };
    folha.addEventListener('mousedown', baixo);
    return () => folha.removeEventListener('mousedown', baixo);
  }, [editor]);
}
