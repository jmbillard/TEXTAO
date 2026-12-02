import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Node as PMNode } from '@tiptap/pm/model';
import { listarMarcas } from './extensoes';
import { antesNoTexto, CLASSE_DO_MUDOU, TEXTO_DO_MUDOU, textoDaMarca, textoNovoDaArte, type MarcaDaArte } from '../modelo/arteNoTexto';
import { CLASSE_DO_RISCADO } from './comentarios';

/* A marca "mudou no Trello" no texto da revisão (#340): a arte que mudou no Trello (ou no card) e reescreveu o roteiro
   ganha, logo depois do trecho sublinhado, a marca "mudou" (#364: a mesma `EtiquetaMudou` do card e do Hoje),
   com quem, quando e o nome de antes na dica. #371: e, logo antes do trecho, o nome de antes riscado (o riscado do
   controle de alterações das sugestões, `CLASSE_DO_RISCADO`), igual para qualquer origem: a lista do card, o Trello e
   a lista da própria revisão ('revisao', só nesta página e sem a marca "mudou": quem renomeou está aqui). Só
   decoração: não entra no texto nem na sala. */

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
          el.setAttribute('contenteditable', 'false');
          return el;
        },
        { side: -1, key: `antes:${m.id}:${antes}:${dela.quando}`, marks: [], ignoreSelection: true },
      ),
    );
    if (dela.deOnde === 'revisao') continue;
    decos.push(
      Decoration.widget(
        m.to,
        () => {
          const el = document.createElement('span');
          // #364: a marca "mudou" do Hoje (a `EtiquetaMudou`), com o de onde, quem e quando na dica
          el.className = `cu-conversa-novos arte-mudou-no-texto ${CLASSE_DO_MUDOU}`;
          el.textContent = TEXTO_DO_MUDOU;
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
