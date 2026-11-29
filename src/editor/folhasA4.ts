/* As quebras das páginas A4 no editor (#257): vãos (decorações de widget) antes dos blocos que passam para a página
   seguinte. Só de ver: o documento não muda, e os vãos andam junto com o texto (o mapeamento das decorações) até a
   próxima medida, feita fora da digitação. */
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { EditorView } from '@tiptap/pm/view';

/** Uma quebra posta no documento: a posição antes do bloco e a altura do vão. */
export interface QuebraNoDoc {
  pos: number;
  altura: number;
}

export const CHAVE_DAS_FOLHAS = new PluginKey<DecorationSet>('folhasA4');

const vao = (altura: number) => () => {
  const el = document.createElement('div');
  el.className = 'quebra-de-folha';
  el.setAttribute('aria-hidden', 'true');
  el.contentEditable = 'false';
  el.style.height = `${altura}px`;
  return el;
};

export function pluginDasFolhas() {
  return new Plugin<DecorationSet>({
    key: CHAVE_DAS_FOLHAS,
    state: {
      init: () => DecorationSet.empty,
      apply(tr, antes) {
        const novas = tr.getMeta(CHAVE_DAS_FOLHAS) as QuebraNoDoc[] | undefined;
        if (novas) return DecorationSet.create(tr.doc, novas.map((q) => Decoration.widget(q.pos, vao(q.altura), { side: -1, key: `quebra-${q.pos}-${q.altura}`, ignoreSelection: true })));
        return antes.map(tr.mapping, tr.doc);
      },
    },
    props: { decorations: (estado) => CHAVE_DAS_FOLHAS.getState(estado) },
  });
}

/** As quebras de agora, para não mandar a mesma de novo. */
export function quebrasAgora(view: EditorView): QuebraNoDoc[] {
  const set = CHAVE_DAS_FOLHAS.getState(view.state);
  return (set?.find() ?? []).map((d) => ({ pos: d.from, altura: parseFloat(String((d.spec as { key?: string }).key ?? '').split('-')[2] ?? '0') }));
}

/** Os blocos de cima do documento: a posição de cada um e o elemento dele na tela. */
export function blocosDoTexto(view: EditorView): { pos: number; el: HTMLElement }[] {
  const blocos: { pos: number; el: HTMLElement }[] = [];
  view.state.doc.forEach((_no, pos) => {
    const el = view.nodeDOM(pos);
    if (el instanceof HTMLElement) blocos.push({ pos, el });
  });
  return blocos;
}

/** Põe as quebras (sem entrar no histórico nem no documento compartilhado: é só de ver). */
export function porAsQuebras(view: EditorView, quebras: QuebraNoDoc[]) {
  const tr = view.state.tr.setMeta(CHAVE_DAS_FOLHAS, quebras).setMeta('addToHistory', false);
  view.dispatch(tr);
}
