import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Node as PMNode } from '@tiptap/pm/model';
import { listarMarcas } from './extensoes';
import { antesNoTexto, textoDaMarca, textoNovoDaArte, type MarcaDaArte } from '../modelo/arteNoTexto';
import { CLASSE_DO_RISCADO } from './comentarios';

/* A arte renomeada no texto da revisão (#340, #371): logo antes do trecho sublinhado, o nome de antes riscado (o
   riscado do controle de alterações das sugestões, `CLASSE_DO_RISCADO`), igual para qualquer origem: a lista do card,
   o Trello e a lista da própria revisão ('revisao'). De onde, quem, quando e o nome de antes vão na dica do riscado.
   #391: a marca "mudou" que vinha depois do trecho virou só essa dica (o riscado já mostra a troca; a lista das artes
   e o Hoje seguem com a marca). Só decoração: não entra no texto nem na sala. */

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
    const { dica } = textoDaMarca(dela);
    const antes = antesNoTexto(dela);
    decos.push(
      Decoration.widget(
        m.from,
        () => {
          const el = document.createElement('del');
          el.className = `${CLASSE_DO_RISCADO} arte-antes-no-texto`;
          el.textContent = antes;
          el.title = dica;
          el.dataset.deOnde = dela.deOnde;
          el.setAttribute('contenteditable', 'false');
          return el;
        },
        { side: -1, key: `antes:${m.id}:${antes}:${dela.deOnde}:${dela.quando}`, marks: [], ignoreSelection: true },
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
