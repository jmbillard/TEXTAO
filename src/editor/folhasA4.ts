/* As quebras das páginas A4 no editor (#257): vãos (decorações de widget) antes dos blocos que passam para a página
   seguinte. Só de ver: o documento não muda, e os vãos andam junto com o texto (o mapeamento das decorações) até a
   próxima medida, feita fora da digitação. */
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { EditorView } from '@tiptap/pm/view';

/** Uma quebra posta no documento: a posição antes do bloco e a altura do vão. Nas Colunas (19/12/2026, Jean: "não faz
    sentido ter a opção de imprimir e não ver como fica na tela"), a quebra não é um vão solto, que viraria uma célula da
    grade: cada bloco da faixa que passa para a página seguinte ganha a margem em cima (`blocos`, as posições deles), e
    a faixa toda desce junto, vídeo e áudio. */
export interface QuebraNoDoc {
  pos: number;
  altura: number;
  blocos?: number[];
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
        if (novas)
          return DecorationSet.create(
            tr.doc,
            novas.flatMap((q) =>
              q.blocos
                ? q.blocos.flatMap((b) => {
                    const no = tr.doc.nodeAt(b);
                    return no ? [Decoration.node(b, b + no.nodeSize, { style: `margin-top: ${q.altura}px`, 'data-quebra-de-folha': '' }, { quebra: q, primeiro: b === q.blocos![0] })] : [];
                  })
                : [Decoration.widget(q.pos, vao(q.altura), { side: -1, key: `quebra-${q.pos}-${q.altura}`, ignoreSelection: true, quebra: q })],
            ),
          );
        return antes.map(tr.mapping, tr.doc);
      },
    },
    props: { decorations: (estado) => CHAVE_DAS_FOLHAS.getState(estado) },
  });
}

/** As quebras de agora, para não mandar a mesma de novo. */
export function quebrasAgora(view: EditorView): QuebraNoDoc[] {
  const set = CHAVE_DAS_FOLHAS.getState(view.state);
  return (set?.find() ?? [])
    .filter((d) => (d.spec as { primeiro?: boolean }).primeiro !== false)
    .map((d) => {
      const q = (d.spec as { quebra?: QuebraNoDoc }).quebra;
      return { pos: d.from, altura: q?.altura ?? 0, ...(q?.blocos ? { blocos: q.blocos } : {}) };
    });
}

/** As faixas da grade das Colunas: os blocos que começam na mesma linha da grade, juntos com os que atravessam linhas
    (uma célula que ocupa duas linhas leva as duas para a mesma faixa). Cada faixa, com os blocos dela, na ordem. */
export function faixasDaGrade(blocos: readonly { pos: number; el: HTMLElement }[]): { pos: number; el: HTMLElement }[][] {
  const linhas = blocos.map((b) => {
    const cs = getComputedStyle(b.el);
    const ini = parseInt(b.el.style.gridRowStart || cs.gridRowStart, 10);
    const fim = cs.gridRowEnd.startsWith('span') ? ini + (parseInt(cs.gridRowEnd.slice(4), 10) || 1) : parseInt(cs.gridRowEnd, 10) || ini + 1;
    return { b, ini: Number.isFinite(ini) ? ini : NaN, fim };
  });
  // sem linha da grade (o texto corrido), cada bloco é uma faixa
  if (linhas.some((l) => Number.isNaN(l.ini))) return blocos.map((b) => [b]);
  const ordem = [...linhas].sort((a, b) => a.ini - b.ini || a.b.pos - b.b.pos);
  const faixas: { fim: number; blocos: { pos: number; el: HTMLElement }[] }[] = [];
  for (const l of ordem) {
    const ultima = faixas[faixas.length - 1];
    if (ultima && l.ini < ultima.fim) {
      ultima.blocos.push(l.b);
      ultima.fim = Math.max(ultima.fim, l.fim);
    } else faixas.push({ fim: l.fim, blocos: [l.b] });
  }
  return faixas.map((f) => f.blocos);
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
