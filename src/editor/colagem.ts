import { Extension } from '@tiptap/core';
import { Fragment, Slice, type Node as PMNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, type Transaction } from '@tiptap/pm/state';
import { ySyncPluginKey } from 'y-prosemirror';
import { htmlDaPlanilha, textoDaPlanilha } from '../importar/planilhaColada';
import { prefixoDoTipo, tipoDoTrecho } from '../modelo/trecho';
import type { NoJSON } from '../modelo/tipos';

/* Colar na folha de escrita (#195, spec #186): o texto do Word colado no meio do roteiro também adivinha os tipos, pela
   mesma regra da fila. O `prepararColagem` (o mesmo da revisão) já põe a arte no que vem sublinhado; aqui:

   - linha a linha: a quebra de linha do Word (Shift+Enter) vira um trecho novo, como a fila lê o arquivo;
   - a planilha de decupagem (#592): cada linha dela vira uma linha de texto, com o TC, quem fala e a fala;
   - o trecho colado que a arte (ou a etiqueta copiada da revisão) cobre inteiro chega com o tipo confirmado; o resto
     fica com o palpite, que a escrita refaz sozinha (`Escrita`).

   O texto colado na folha ainda vazia é outra coisa: começa o roteiro pela leitura inteira da fila
   (`comecoDoColado`, em `TelaDeEscrita`). */

/** Parte os trechos colados nas quebras de linha: cada linha é um trecho, com os atributos do de origem. */
export function colagemLinhaALinha(slice: Slice): Slice {
  const filhos: PMNode[] = [];
  let mudou = false;
  slice.content.forEach((no) => {
    if (no.type.name !== 'paragraph' || !no.content.childCount) return void filhos.push(no);
    let pedaco: PMNode[] = [];
    const pedacos: PMNode[][] = [];
    no.content.forEach((filho) => {
      if (filho.type.name === 'hardBreak') {
        pedacos.push(pedaco);
        pedaco = [];
      } else pedaco.push(filho);
    });
    pedacos.push(pedaco);
    if (pedacos.length > 1) mudou = true;
    for (const p of pedacos) filhos.push(no.type.create(no.attrs, Fragment.from(p), no.marks));
  });
  // #610: só linhas em branco: nada a colar (a fatia vazia aberta dos dois lados quebrava a colagem)
  if (!filhos.length) return Slice.empty;
  return mudou ? new Slice(Fragment.from(filhos), slice.openStart, slice.openEnd) : slice;
}

/** O que não aparece e o Word deixa nas linhas em branco: os espaços, o espaço duro, o de largura zero e o Tab. */
const INVISIVEL = /[\s\u00a0\u200b-\u200d\u2060\ufeff]/g;

/**
 * P13 (teste de uso, 19/12/2026): o texto colado do Word chega limpo. A linha em branco (também a de espaço invisível)
 * não vira trecho; o Tab, e os espaços em fila que o Word põe no lugar dele, viram um espaço só; e o espaço do começo
 * da linha sai. O prefixo do tipo ("LOC:"…) fica com o `ColagemNaEscrita`, depois de colar (a primeira linha entra no
 * trecho onde está o cursor, com o tipo dele).
 */
export function colagemLimpa(slice: Slice): Slice {
  const filhos: PMNode[] = [];
  let mudou = false;
  slice.content.forEach((no, _p, i) => {
    if (no.type.name !== 'paragraph') return void filhos.push(no);
    const soTexto = no.content.childCount > 0 && [...Array(no.content.childCount).keys()].every((i) => ['text', 'hardBreak'].includes(no.content.child(i).type.name));
    const vazio = !no.content.childCount || (soTexto && !no.textContent.replace(INVISIVEL, ''));
    if (vazio && slice.content.childCount > 1) return void (mudou = true);
    // o texto: o Tab e a fila de espaços viram um espaço; sem o espaço do começo
    const pedacos: PMNode[] = [];
    // a primeira linha aberta entra no meio de uma linha que já existe: o espaço dela fica (é o espaço entre as palavras)
    let comeco = !(i === 0 && slice.openStart > 0);
    no.content.forEach((filho) => {
      if (!filho.isText) {
        comeco = false;
        return void pedacos.push(filho);
      }
      let t = filho.text!.replace(/[\t\u00a0 ]{2,}|\t/g, ' ');
      if (comeco) t = t.replace(/^[\s\u00a0\u200b-\u200d\u2060\ufeff]+/, '');
      if (t) comeco = false;
      if (t !== filho.text) mudou = true;
      if (t) pedacos.push(no.type.schema.text(t, filho.marks));
    });
    filhos.push(no.type.create(no.attrs, Fragment.from(pedacos), no.marks));
  });
  // #610: só linhas em branco: nada a colar (a fatia vazia aberta dos dois lados quebrava a colagem)
  if (!filhos.length) return Slice.empty;
  return mudou ? new Slice(Fragment.from(filhos), filhos.length === slice.content.childCount ? slice.openStart : Math.min(slice.openStart, 1), filhos.length === slice.content.childCount ? slice.openEnd : Math.min(slice.openEnd, 1)) : slice;
}

/** Os trechos tocados pela colagem (ou pelo soltar de um texto), já na posição de agora. */
function faixasColadas(trs: readonly Transaction[]): [number, number][] {
  let faixas: [number, number][] = [];
  for (const tr of trs) {
    faixas = faixas.map(([a, b]) => [tr.mapping.map(a, -1), tr.mapping.map(b, 1)]);
    const evento = tr.getMeta('uiEvent');
    if (!tr.getMeta('paste') && evento !== 'paste' && evento !== 'drop') continue;
    tr.steps.forEach((step, i) => {
      const resto = tr.mapping.slice(i + 1);
      step.getMap().forEach((_a, _b, de, ate) => faixas.push([resto.map(de, -1), resto.map(ate, 1)]));
    });
  }
  return faixas;
}

/** Na colagem, o trecho que as marcas cobrem inteiro ganha o tipo delas, confirmado (o palpite fica com a escrita). */
export const ColagemNaEscrita = Extension.create({
  name: 'colagemNaEscrita',
  addProseMirrorPlugins: () => [
    new Plugin({
      key: new PluginKey('colagemNaEscrita'),
      props: { transformPastedHTML: htmlDaPlanilha, transformPastedText: textoDaPlanilha, transformPasted: (slice) => colagemLimpa(colagemLinhaALinha(slice)) },
      appendTransaction(trs, _antes, state) {
        if (trs.some((t) => t.getMeta(ySyncPluginKey))) return null;
        const faixas = faixasColadas(trs);
        if (!faixas.length) return null;
        let tr: Transaction | null = null;
        // P13 (teste de uso, 19/12/2026): o prefixo no começo de uma linha colada ("LOC:", "SONORA:", "NOTA PROD:"…)
        // vira o tipo confirmado e sai do texto; só na linha que a colagem começou (não no meio de uma que já existia)
        const prefixos: { pos: number; tamanho: number; tipo: string }[] = [];
        for (const [de, ate] of faixas)
          state.doc.nodesBetween(Math.max(0, de), Math.min(state.doc.content.size, ate), (no, pos) => {
            if (no.type.name !== 'paragraph') return true;
            const p = pos + 1 >= de && pos + 1 <= ate ? prefixoDoTipo(no.textContent) : null;
            if (p && no.firstChild?.isText && no.textContent.length > p.tamanho && no.firstChild.text!.length >= p.tamanho) prefixos.push({ pos, tamanho: p.tamanho, tipo: p.tipo });
            return false;
          });
        for (const p of prefixos.sort((a, b) => b.pos - a.pos)) {
          const no = state.doc.nodeAt(p.pos)!;
          (tr ??= state.tr).delete(p.pos + 1, p.pos + 1 + p.tamanho).setNodeMarkup(p.pos, undefined, { ...no.attrs, tipo: p.tipo, confirmado: true });
        }
        const feitos = new Set(prefixos.map((p) => p.pos));
        for (const [de, ate] of faixas)
          state.doc.nodesBetween(Math.max(0, de), Math.min(state.doc.content.size, ate), (no, pos) => {
            if (no.type.name !== 'paragraph') return true;
            if (no.attrs.confirmado === true || feitos.has(pos)) return false;
            // pelas marcas, sem o palpite guardado: a arte ou a etiqueta que cobre o trecho inteiro
            const json = no.toJSON() as NoJSON;
            const lido = tipoDoTrecho({ ...json, attrs: {} });
            if (lido.confirmado) (tr ??= state.tr).setNodeMarkup(tr ? tr.mapping.map(pos) : pos, undefined, { ...no.attrs, tipo: lido.tipo, confirmado: true });
            return false;
          });
        return tr;
      },
    }),
  ],
});
