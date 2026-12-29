import type { Editor } from '@tiptap/core';
import { Selection } from '@tiptap/pm/state';

/**
 * Põe o cursor no começo ou no fim do texto, já com o foco nele. O `commands.focus` do tiptap só dá o foco no quadro
 * seguinte, e a tecla que chega antes disso cai no campo de onde a pessoa saiu, ou em lugar nenhum.
 */
export function focarJa(editor: Editor, onde: 'start' | 'end') {
  const { doc, tr } = editor.state;
  editor.view.dispatch(tr.setSelection(onde === 'start' ? Selection.atStart(doc) : Selection.atEnd(doc)).scrollIntoView());
  editor.view.focus();
}
