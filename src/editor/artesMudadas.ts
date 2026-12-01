import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Node as PMNode } from '@tiptap/pm/model';
import { listarMarcas } from './extensoes';
import { textoDaMarca, textoNovoDaArte, type MarcaDaArte } from '../modelo/arteNoTexto';

/* A marca "mudou no Trello" no texto da revisão (#340): a arte que mudou no Trello (ou no card) e reescreveu o roteiro
   ganha, logo depois do trecho sublinhado, a etiqueta dos novos (a mesma `EtiquetaDeNovo` do card, `cu-conversa-novos`),
   com quem, quando e o nome de antes na dica. Só decoração: não entra no texto nem na sala. */

export interface ArteMudadaNoTexto extends MarcaDaArte {
  /** o nome de agora (o do card; o tipo do fim, "(GC)", não está no texto) */
  arte: string;
}

const chave = new PluginKey<DecorationSet>('artesMudadas');

function decorar(doc: PMNode, mudadas: readonly ArteMudadaNoTexto[]): DecorationSet {
  if (!mudadas.length) return DecorationSet.empty;
  const decos: Decoration[] = [];
  for (const m of listarMarcas(doc, 'arte')) {
    const dela = mudadas.find((x) => textoNovoDaArte(m.texto, [{ antes: x.arte, depois: x.arte }]));
    if (!dela) continue;
    const { rotulo, dica } = textoDaMarca(dela);
    decos.push(
      Decoration.widget(
        m.to,
        () => {
          const el = document.createElement('span');
          el.className = 'cu-conversa-novos arte-mudou-no-texto';
          el.textContent = rotulo;
          el.title = dica;
          el.contentEditable = 'false';
          return el;
        },
        { side: 1, key: `mudou:${m.id}:${dela.arte}:${dela.quando}`, marks: [], ignoreSelection: true },
      ),
    );
  }
  return DecorationSet.create(doc, decos);
}

/** `mudadas()` dá as artes marcadas agora; quem as muda chama `redecorarArtesMudadas(editor)`. */
export const ArtesMudadas = Extension.create<{ mudadas: () => readonly ArteMudadaNoTexto[] }>({
  name: 'artesMudadas',
  addOptions: () => ({ mudadas: () => [] }),
  addProseMirrorPlugins() {
    const mudadas = () => this.options.mudadas();
    return [
      new Plugin<DecorationSet>({
        key: chave,
        state: {
          init: (_, state) => decorar(state.doc, mudadas()),
          apply: (tr, antigo) => (tr.docChanged || tr.getMeta(chave) ? decorar(tr.doc, mudadas()) : antigo),
        },
        props: { decorations: (state) => chave.getState(state) },
      }),
    ];
  },
});

/** As marcas mudaram: decora de novo, sem mexer no texto. */
export function redecorarArtesMudadas(view: { state: { tr: { setMeta: (k: PluginKey, v: unknown) => unknown } }; dispatch: (tr: never) => void }) {
  view.dispatch(view.state.tr.setMeta(chave, true) as never);
}
