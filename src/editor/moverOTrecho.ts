/* Mover o trecho para cima ou para baixo, como no Word (19/12, "editor de verdade"; P12 do teste de uso, 19/12/2026):
   o trecho do cursor, ou os trechos que a seleção toca, vão para antes do trecho de cima ou depois do de baixo, com o
   cursor junto, num passo do desfazer. Nas Colunas, a linha inteira (`moverADivisao`). O Alt+Shift+↑ e ↓ da folha
   (`TeclasDaFolha`) e o menu do clique direito usam este. */
import type { Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { moverADivisao, visaoDe } from './colunas';

export function moverOTrecho(editor: Editor, sentido: -1 | 1): boolean {
  if (!editor.isEditable) return false;
  if (visaoDe(editor) === 'colunas' && moverADivisao(editor, sentido)) return true;
  const { doc, selection } = editor.state;
  const indice = (pos: number) => Math.min(doc.childCount - 1, doc.resolve(Math.min(pos, doc.content.size)).index(0));
  const a = indice(selection.from);
  const b = indice(Math.max(selection.from, selection.to - 1));
  const vizinho = sentido < 0 ? a - 1 : b + 1;
  if (vizinho < 0 || vizinho >= doc.childCount) return true;
  const inicio = (i: number) => {
    let p = 0;
    for (let k = 0; k < i; k++) p += doc.child(k).nodeSize;
    return p;
  };
  const blocos = [];
  for (let k = a; k <= b; k++) blocos.push(doc.child(k));
  const de = inicio(a);
  const ate = inicio(b + 1);
  const outro = doc.child(vizinho).nodeSize;
  const tr = editor.state.tr.delete(de, ate);
  tr.insert(sentido < 0 ? inicio(vizinho) : de + outro, blocos);
  const desloca = sentido < 0 ? -outro : outro;
  tr.setSelection(TextSelection.create(tr.doc, selection.from + desloca, selection.to + desloca)).scrollIntoView();
  editor.view.dispatch(tr);
  return true;
}
