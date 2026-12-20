/* Os passos do desfazer (P14 do teste de uso, 19/12/2026: "um Ctrl+Z desfez a colagem inteira junto com o que veio
   depois", e quatro desfizeram troca de tipo, negrito e separação de uma vez). Cada colagem, recorte, soltar, troca de
   tipo, marca (negrito, itálico, arte) e Enter é um passo do desfazer só dele; a digitação continua agrupada pela pausa.
   Vale para o histórico do editor sozinho (o `closeHistory`) e para o da sala (o `stopCapturing` do desfazer do Yjs). */
import { Extension } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state';
import { ReplaceStep } from '@tiptap/pm/transform';
import { ySyncPluginKey, yUndoPluginKey } from 'y-prosemirror';

const chave = new PluginKey('passosDoDesfazer');
const DE_FORA = new Set(['paste', 'cut', 'drop']);

/** A mudança que é um passo só dela: a colagem, o recorte e o soltar, e a que não é só digitar (o tipo, as marcas). */
export function ehPassoSozinho(tr: Transaction): boolean {
  if (!tr.docChanged) return false;
  if (DE_FORA.has(tr.getMeta('uiEvent'))) return true;
  return tr.steps.some((s) => !(s instanceof ReplaceStep));
}

const desfazerDaSala = (state: EditorState) => (yUndoPluginKey.getState(state) as { undoManager?: { stopCapturing: () => void } } | undefined)?.undoManager;

export const PassosDoDesfazer = Extension.create({
  name: 'passosDoDesfazer',
  addProseMirrorPlugins() {
    // quantas das próximas mudanças começam um passo novo: a colagem fecha a seguinte (a digitação depois dela); o Enter,
    // ele mesmo e a seguinte
    let fechar = 0;
    let estado: EditorState | null = null;
    // as mudanças que um plugin anexa (o palpite do tipo, por exemplo) passam pelo filtro durante a da pessoa, antes de
    // ganhar a marca de anexadas: vão no mesmo passo dela
    let aplicando = false;
    return [
      new Plugin({
        key: chave,
        props: {
          handleKeyDown: (_view, e) => {
            if (e.key === 'Enter' && !e.isComposing && !e.ctrlKey && !e.metaKey) fechar = 2;
            return false;
          },
        },
        view: (view) => {
          estado = view.state;
          return {
            update: (v) => {
              estado = v.state;
              aplicando = false;
            },
          };
        },
        filterTransaction: (tr) => {
          // as mudanças que vêm de outro lugar (a sala, as anexadas por um plugin) não mexem nos passos
          if (aplicando || !tr.docChanged || tr.getMeta('appendedTransaction') || tr.getMeta('addToHistory') === false || tr.getMeta(ySyncPluginKey)) return true;
          aplicando = true;
          queueMicrotask(() => (aplicando = false));
          const sozinho = ehPassoSozinho(tr);
          if (sozinho || fechar > 0) {
            closeHistory(tr);
            if (estado) desfazerDaSala(estado)?.stopCapturing();
          }
          fechar = sozinho ? 1 : Math.max(0, fechar - 1);
          return true;
        },
      }),
    ];
  },
});
