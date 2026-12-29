import type { Editor } from '@tiptap/core';
import { Selection } from '@tiptap/pm/state';

/**
 * Põe o cursor no começo, no fim ou numa posição do texto, já com o foco nele. O `commands.focus` do tiptap só dá o foco no quadro
 * seguinte, e a tecla que chega antes disso cai no campo de onde a pessoa saiu, ou em lugar nenhum.
 */
export function focarJa(editor: Editor, onde: 'start' | 'end' | number) {
  const { doc, tr } = editor.state;
  editor.view.dispatch(tr.setSelection(onde === 'start' ? Selection.atStart(doc) : onde === 'end' || onde > doc.content.size ? Selection.atEnd(doc) : Selection.near(doc.resolve(onde))).scrollIntoView());
  editor.view.focus();
}
