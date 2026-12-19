/* Peça nova (só teclado, nada na tela): mover o trecho para cima ou para baixo, como no Word (19/12, "editor de verdade").
   Alt+Shift+↑ e Alt+Shift+↓ (Option+Shift no Mac) levam o trecho do cursor, ou os trechos que a seleção toca, para antes
   do trecho de cima ou depois do de baixo, com o cursor junto. É um passo só do desfazer. Vale no Texto; nas Colunas,
   o lugar do trecho na grade é do vídeo e do áudio, e a tecla não faz nada. Mexe no editor de verdade da folha. */
import { useEffect } from 'react';
import { pecaNova } from '../base/pecaNova';
import './dockDoEditor.css';

interface No {
  nodeSize: number;
  childCount: number;
  child: (i: number) => No;
}
interface Transacao {
  delete: (de: number, ate: number) => Transacao;
  insert: (pos: number, nos: No[]) => Transacao;
  setSelection: (s: unknown) => Transacao;
  scrollIntoView: () => Transacao;
  doc: No;
}
interface Editor {
  state: { doc: No; selection: { from: number; to: number; constructor: { create: (doc: No, de: number, ate: number) => unknown } }; tr: Transacao };
  view: { dispatch: (tr: Transacao) => void };
  isEditable: boolean;
}

/** o índice do trecho de primeiro nível que contém a posição, e onde ele começa */
function trechoEm(doc: No, pos: number) {
  let inicio = 0;
  for (let i = 0; i < doc.childCount; i++) {
    const fim = inicio + doc.child(i).nodeSize;
    if (pos < fim || i === doc.childCount - 1) return { i, inicio };
    inicio = fim;
  }
  return { i: 0, inicio: 0 };
}
const inicioDe = (doc: No, i: number) => {
  let p = 0;
  for (let k = 0; k < i; k++) p += doc.child(k).nodeSize;
  return p;
};

function mover(editor: Editor, sentido: -1 | 1): boolean {
  const { doc, selection } = editor.state;
  const a = trechoEm(doc, selection.from);
  const b = trechoEm(doc, Math.max(selection.from, selection.to - 1));
  const vizinho = sentido < 0 ? a.i - 1 : b.i + 1;
  if (vizinho < 0 || vizinho >= doc.childCount) return true;
  const blocos: No[] = [];
  for (let k = a.i; k <= b.i; k++) blocos.push(doc.child(k));
  const de = a.inicio;
  const ate = inicioDe(doc, b.i + 1);
  const outro = doc.child(vizinho).nodeSize;
  let tr = editor.state.tr.delete(de, ate);
  // depois do delete: o vizinho de cima continua no lugar; o de baixo subiu "tamanho"
  const alvo = sentido < 0 ? inicioDe(doc, vizinho) : de + outro;
  tr = tr.insert(alvo, blocos);
  const desloca = sentido < 0 ? -outro : outro;
  const Sel = selection.constructor;
  tr = tr.setSelection(Sel.create(tr.doc, selection.from + desloca, selection.to + desloca)).scrollIntoView();
  editor.view.dispatch(tr);
  return true;
}

function Teclas({ artigo }: { artigo: HTMLElement }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!e.altKey || !e.shiftKey || e.metaKey || e.ctrlKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      const texto = artigo.querySelector<HTMLElement & { editor?: Editor }>('.ProseMirror');
      const editor = texto?.editor;
      if (!texto || !editor?.isEditable || !texto.contains(document.activeElement)) return;
      if (artigo.dataset.visao === 'colunas') return;
      e.preventDefault();
      e.stopPropagation();
      mover(editor, e.key === 'ArrowUp' ? -1 : 1);
    };
    document.addEventListener('keydown', tecla, true);
    return () => document.removeEventListener('keydown', tecla, true);
  }, [artigo]);
  return null;
}

export const TeclasDaFolha = pecaNova('TeclasDaFolha', Teclas, { como: 'span' });
