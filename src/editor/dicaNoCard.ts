import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Node as PMNode } from '@tiptap/pm/model';
import { listarMarcas } from './extensoes';
import { dicaDaMarca, textoDaDica, type DicaNoCard } from '../modelo/copiaDasArtes';

/* A dica de leitura "no card: X" (#487, ADR 0014, regra 2): na revisão e na escrita, logo depois do trecho sublinhado da
   arte cujo nome no card é diferente do nome no roteiro, o nome do card, discreto e só de leitura. A mesma letra do
   rótulo discreto das `ArtesForaDoCard` (`cu-fora-rotulo`, o nome em `b`), sem selo nem etiqueta. Só decoração: não
   entra no texto nem na sala; some quando o card e o roteiro voltam a ter o mesmo nome. Ela substitui o riscado do
   nome de antes (#371), que saiu com a ponte de volta ao roteiro. */

export const CLASSE_DA_DICA = 'dica-no-card';

const chave = new PluginKey<DecorationSet>('dicaNoCard');

function decorar(doc: PMNode, dicas: readonly DicaNoCard[]): DecorationSet {
  if (!dicas.length) return DecorationSet.empty;
  const decos: Decoration[] = [];
  for (const m of listarMarcas(doc, 'arte')) {
    const d = dicaDaMarca(m.texto, dicas);
    if (!d) continue;
    decos.push(
      Decoration.widget(
        m.to,
        () => {
          const el = document.createElement('span');
          el.className = `cu-fora-rotulo ${CLASSE_DA_DICA}`;
          el.append('no card: ');
          const nome = document.createElement('b');
          nome.textContent = d.card;
          el.append(nome);
          el.title = `O nome desta arte no card é outro: ${d.card}. O roteiro não muda.`;
          el.setAttribute('aria-label', textoDaDica(d));
          el.setAttribute('contenteditable', 'false');
          return el;
        },
        { side: 1, key: `dica:${m.id}:${d.card}`, marks: [], ignoreSelection: true },
      ),
    );
  }
  return DecorationSet.create(doc, decos);
}

/** `dicas()` dá as de agora; quem as muda chama `redecorarDicasNoCard(editor)`. */
export const DicasNoCard = Extension.create<{ dicas: () => readonly DicaNoCard[] }>({
  name: 'dicasNoCard',
  addOptions: () => ({ dicas: () => [] }),
  addProseMirrorPlugins() {
    const dicas = () => this.options.dicas();
    return [
      new Plugin<DecorationSet>({
        key: chave,
        state: {
          init: (_, state) => decorar(state.doc, dicas()),
          apply: (tr, antigo) => (tr.docChanged || tr.getMeta(chave) ? decorar(tr.doc, dicas()) : antigo),
        },
        props: { decorations: (state) => chave.getState(state) },
      }),
    ];
  },
});

/** As dicas mudaram: decora de novo, sem mexer no texto. */
export function redecorarDicasNoCard(view: { state: { tr: { setMeta: (k: PluginKey, v: unknown) => unknown } }; dispatch: (tr: never) => void }) {
  view.dispatch(view.state.tr.setMeta(chave, true) as never);
}
