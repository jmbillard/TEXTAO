import { Plugin, PluginKey, Selection, SelectionRange, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import { DOMSerializer, Fragment, Slice, type Node as PMNode, type ResolvedPos } from '@tiptap/pm/model';
import type { Mappable } from '@tiptap/pm/transform';
import { colunaDoTipo } from '../modelo/trecho';
import { tipoDoNo } from './escrita';

/* A seleção presa à coluna (#460). Nas colunas, a folha continua um documento só (os trechos em ordem, o vídeo e o
   áudio intercalados). A seleção que começa num lado fica nele: são vários pedaços, um por trecho daquele lado, e só
   eles aparecem destacados e são copiados, recortados ou marcados (o Ctrl+U marca cada pedaço). O destaque é desenhado
   pela folha; a seleção do navegador some, como na seleção de células de uma tabela. */

type Lado = 'video' | 'audio';

const ladoDoParagrafo = (no: PMNode): Lado | null => {
  if (no.type.name !== 'paragraph') return null;
  const c = colunaDoTipo(tipoDoNo(no).tipo);
  return c === 'linha' ? null : c;
};

/** Os pedaços de `coluna` entre `a` e `b`, um por trecho daquele lado. */
function pedacosDaColuna(doc: PMNode, a: number, b: number, coluna: Lado) {
  const from = Math.min(a, b);
  const to = Math.max(a, b);
  const out: SelectionRange[] = [];
  doc.forEach((no, pos) => {
    if (pos + no.nodeSize < from || pos > to || ladoDoParagrafo(no) !== coluna) return;
    const ini = Math.max(from, pos + 1);
    const fim = Math.min(to, pos + 1 + no.content.size);
    if (fim > ini) out.push(new SelectionRange(doc.resolve(ini), doc.resolve(fim)));
  });
  return out;
}

export class SelecaoDaColuna extends Selection {
  coluna: Lado;
  /** a coluna inteira (o primeiro Ctrl+A); o segundo seleciona o roteiro todo */
  tudo: boolean;
  constructor($anchor: ResolvedPos, $head: ResolvedPos, coluna: Lado, ranges: SelectionRange[], tudo = false) {
    super($anchor, $head, ranges);
    this.coluna = coluna;
    this.tudo = tudo;
  }
  static criar(doc: PMNode, anchor: number, head: number, coluna: Lado, tudo = false): SelecaoDaColuna | null {
    const r = pedacosDaColuna(doc, anchor, head, coluna);
    return r.length ? new SelecaoDaColuna(doc.resolve(anchor), doc.resolve(head), coluna, r, tudo) : null;
  }
  map(doc: PMNode, mapping: Mappable): Selection {
    const a = mapping.map(this.anchor);
    const h = mapping.map(this.head);
    return SelecaoDaColuna.criar(doc, a, h, this.coluna, this.tudo) ?? TextSelection.near(doc.resolve(Math.min(a, doc.content.size)));
  }
  eq(o: Selection): boolean {
    return o instanceof SelecaoDaColuna && o.anchor === this.anchor && o.head === this.head && o.coluna === this.coluna;
  }
  /** Só o texto da coluna: um parágrafo por pedaço, com o tipo de cada trecho. */
  content() {
    const nos = this.ranges.map((r) => r.$from.parent.copy(r.$from.parent.content.cut(r.$from.parentOffset, r.$to.parentOffset)));
    return new Slice(Fragment.from(nos), 1, 1);
  }
  /** O texto copiado: os pedaços, um por linha. */
  texto() {
    return this.ranges.map((r) => r.$from.doc.textBetween(r.$from.pos, r.$to.pos, '\n', '\n')).join('\n');
  }
  toJSON() {
    return { type: 'coluna', anchor: this.anchor, head: this.head, coluna: this.coluna };
  }
  static fromJSON(doc: PMNode, json: { anchor: number; head: number; coluna: Lado }) {
    return SelecaoDaColuna.criar(doc, json.anchor, json.head, json.coluna) ?? TextSelection.create(doc, json.anchor);
  }
}
// o destaque é a decoração; a seleção do navegador fica escondida
(SelecaoDaColuna.prototype as unknown as { visible: boolean }).visible = false;
try {
  Selection.jsonID('coluna', SelecaoDaColuna as never);
} catch {
  // já registrada (o módulo recarregado no desenvolvimento)
}

/** Onde o mouse está durante o arraste, para trazer a seleção de volta à coluna de origem. */
let ponteiro = { x: 0, y: 0, apertado: false };

/** A posição na coluna `coluna` na altura `y`: no trecho daquele lado que está nessa altura (ou no último acima dela). */
function naColunaNaAltura(view: EditorView, coluna: Lado, y: number, anchor: number) {
  let melhor: { el: HTMLElement; pos: number } | null = null;
  for (const el of view.dom.querySelectorAll<HTMLElement>(`:scope > p[data-coluna="${coluna}"]`)) if (el.getBoundingClientRect().top <= y) melhor = { el, pos: view.posAtDOM(el, 0) - 1 };
  const no = melhor && view.state.doc.nodeAt(melhor.pos);
  if (!melhor || !no) return null;
  const r = melhor.el.getBoundingClientRect();
  if (y <= r.bottom) {
    const p = view.posAtCoords({ left: r.left + parseFloat(getComputedStyle(melhor.el).paddingLeft) + 2, top: y });
    if (p && p.pos > melhor.pos && p.pos < melhor.pos + no.nodeSize) return p.pos;
  }
  return melhor.pos < anchor ? melhor.pos + 1 : melhor.pos + no.nodeSize - 1;
}

function copiarDaColuna(view: EditorView, e: ClipboardEvent, recortar: boolean) {
  const s = view.state.selection;
  if (!(s instanceof SelecaoDaColuna) || !e.clipboardData) return false;
  e.preventDefault();
  const caixa = document.createElement('div');
  caixa.append(DOMSerializer.fromSchema(view.state.schema).serializeFragment(s.content().content));
  e.clipboardData.clearData();
  e.clipboardData.setData('text/html', caixa.innerHTML);
  e.clipboardData.setData('text/plain', s.texto());
  if (recortar) view.dispatch(view.state.tr.deleteSelection().scrollIntoView().setMeta('uiEvent', 'cut'));
  return true;
}

const naGrade = (view: EditorView) => getComputedStyle(view.dom).display === 'grid';

/** O plugin da seleção presa à coluna; `ativo` diz se a folha está nas colunas. */
export const pluginDaSelecao = (ativo: () => boolean) =>
  new Plugin({
    key: new PluginKey('selecaoDaColuna'),
    view: (view) => {
      // o arraste continua na coluna de origem mesmo quando o navegador para de estender a seleção dele (ela some da
      // tela e o ProseMirror a reescreve): cada passo do mouse leva a ponta até a altura dele, naquela coluna
      const arrastar = () => {
        const s = view.state.selection;
        if (!(s instanceof SelecaoDaColuna) || s.tudo || !ativo()) return;
        const dentro = view.posAtCoords({ left: ponteiro.x, top: ponteiro.y });
        const $dentro = dentro && view.state.doc.resolve(dentro.pos);
        const el = $dentro && $dentro.depth >= 1 && ladoDoParagrafo($dentro.parent) === s.coluna ? (view.nodeDOM($dentro.before(1)) as HTMLElement | null) : null;
        const caixa = el?.getBoundingClientRect();
        const naMesma = !!caixa && ponteiro.x >= caixa.left && ponteiro.x <= caixa.right && ponteiro.y >= caixa.top && ponteiro.y <= caixa.bottom;
        const head = naMesma && dentro ? dentro.pos : naColunaNaAltura(view, s.coluna, ponteiro.y, s.anchor);
        if (head === null || head === s.head) return;
        const nova = SelecaoDaColuna.criar(view.state.doc, s.anchor, head, s.coluna);
        if (nova) view.dispatch(view.state.tr.setSelection(nova));
      };
      const mover = (e: PointerEvent) => {
        ponteiro = { x: e.clientX, y: e.clientY, apertado: (e.buttons & 1) === 1 };
        if (e.type === 'pointermove' && ponteiro.apertado) arrastar();
      };
      document.addEventListener('pointerdown', mover, true);
      document.addEventListener('pointermove', mover, true);
      document.addEventListener('pointerup', mover, true);
      return {
        destroy: () => {
          document.removeEventListener('pointerdown', mover, true);
          document.removeEventListener('pointermove', mover, true);
          document.removeEventListener('pointerup', mover, true);
        },
      };
    },
    props: {
      createSelectionBetween(view, $anchor, $head) {
        if (!ativo() || !naGrade(view)) return null;
        if ($anchor.depth < 1 || $head.depth < 1 || $anchor.before(1) === $head.before(1)) return null;
        const coluna = ladoDoParagrafo($anchor.parent);
        if (!coluna) return null;
        let head = $head.pos;
        // o mouse passou para a outra coluna (ou para uma linha inteira): a seleção continua na de origem, na altura dele
        const caixa = (view.nodeDOM($anchor.before(1)) as HTMLElement | null)?.getBoundingClientRect();
        const doHead = (view.nodeDOM($head.before(1)) as HTMLElement | null)?.getBoundingClientRect();
        const fora = !!caixa && ponteiro.apertado && (ponteiro.x < caixa.left || ponteiro.x > caixa.right || (!!doHead && (ponteiro.y < doHead.top || ponteiro.y > doHead.bottom)));
        if (ladoDoParagrafo($head.parent) !== coluna || fora) head = (ponteiro.apertado ? naColunaNaAltura(view, coluna, ponteiro.y, $anchor.pos) : null) ?? head;
        return SelecaoDaColuna.criar(view.state.doc, $anchor.pos, head, coluna);
      },
      decorations(state) {
        const s = state.selection;
        if (!(s instanceof SelecaoDaColuna)) return null;
        return DecorationSet.create(
          state.doc,
          s.ranges.map((r) => Decoration.inline(r.$from.pos, r.$to.pos, { class: 'selecao-da-coluna' })),
        );
      },
      handleKeyDown(view, e) {
        // Ctrl+A (⌘A) numa coluna: só a coluna; o segundo, o roteiro todo
        if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'a' || !ativo()) return false;
        const s = view.state.selection;
        if (s instanceof SelecaoDaColuna && s.tudo) return false;
        const coluna = s instanceof SelecaoDaColuna ? s.coluna : s.$head.depth >= 1 ? ladoDoParagrafo(s.$head.parent) : null;
        const sel = coluna && SelecaoDaColuna.criar(view.state.doc, 0, view.state.doc.content.size, coluna, true);
        if (!sel) return false;
        view.dispatch(view.state.tr.setSelection(sel));
        return true;
      },
      handleDOMEvents: {
        copy: (view, e) => copiarDaColuna(view, e, false),
        cut: (view, e) => copiarDaColuna(view, e, true),
      },
    },
  });
