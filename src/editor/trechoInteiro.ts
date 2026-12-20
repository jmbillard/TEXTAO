/* O trecho inteiro no recortar, copiar e colar (P12 do teste de uso, 19/12/2026: "recortar e colar deixa linha vazia e
   gruda o parágrafo no vizinho"). A seleção que pega trechos inteiros, do começo do primeiro ao fim do último (o triplo
   clique), vai com o trecho: o tipo junto e, colada, vira trechos próprios (no começo de uma linha, antes dela). O
   recortar dela não deixa a linha vazia para trás. */
import { Extension } from '@tiptap/core';
import { Plugin, PluginKey, TextSelection, type EditorState } from '@tiptap/pm/state';
import { Slice } from '@tiptap/pm/model';

const chave = new PluginKey('trechoInteiro');

/** A seleção de texto que vai do começo de um trecho ao fim de outro (ou do mesmo): o começo e o fim deles. */
export function trechosInteiros(state: EditorState): { de: number; ate: number } | null {
  const sel = state.selection;
  if (!(sel instanceof TextSelection) || sel.empty) return null;
  const { $from, $to } = sel;
  if ($from.parent.type.name !== 'paragraph' || $to.parent.type.name !== 'paragraph' || $from.depth !== $to.depth) return null;
  if ($from.parentOffset !== 0 || $to.parentOffset !== $to.parent.content.size) return null;
  // os dois no mesmo pai (o documento ou a mesma célula)
  if ($from.node($from.depth - 1) !== $to.node($to.depth - 1)) return null;
  return { de: $from.before($from.depth), ate: $to.after($to.depth) };
}

export const TrechoInteiro = Extension.create({
  name: 'trechoInteiro',
  addProseMirrorPlugins() {
    let cortado: number | null = null;
    return [
      new Plugin({
        key: chave,
        props: {
          // o que vai para a área de transferência: os trechos fechados, com o tipo
          transformCopied: (slice, view) => {
            const inteiros = trechosInteiros(view.state);
            return inteiros ? new Slice(view.state.doc.slice(inteiros.de, inteiros.ate).content, 0, 0) : slice;
          },
          handleDOMEvents: {
            cut: (view) => {
              cortado = trechosInteiros(view.state)?.de ?? null;
              return false;
            },
          },
        },
        // o recortar dos trechos inteiros deixa o primeiro vazio no lugar: ele sai também
        appendTransaction: (trs, _antes, state) => {
          if (cortado === null || !trs.some((t) => t.getMeta('uiEvent') === 'cut')) return null;
          const pos = cortado;
          cortado = null;
          const no = state.doc.nodeAt(pos);
          const $p = state.doc.resolve(pos);
          if (no?.type.name !== 'paragraph' || no.content.size || $p.parent.childCount < 2) return null;
          return state.tr.delete(pos, pos + no.nodeSize);
        },
      }),
    ];
  },
});
