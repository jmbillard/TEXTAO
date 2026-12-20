import { Extension, type Editor } from '@tiptap/core';
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import type { Node as PMNode } from '@tiptap/pm/model';
import { ySyncPluginKey } from 'y-prosemirror';
import { listarMarcas, marcaEm, marcarArte } from './extensoes';
import { barraNoTexto, ehTipoDoTrecho, emPalpite, fichasDoTexto, nomeDoArquivo, palpiteDoTipo, palpitesDeArte, type PalpiteDeArte, tipoVizinho, type ComandoDaBarra, type FichaNoTexto, type TipoDoTrecho } from '../modelo/trecho';
import { novoId } from '../modelo/tipos';
import { arquivosDosTextos, caminhoNaTela } from '../modelo/materialDoRoteiro';
import { pluginDoTcSemArquivo } from './tcSemArquivo';

/* Escrever na folha (#190, spec #186): o teclado e o texto do editor de escrita. É o mesmo documento da revisão (o
   schema de `extensoesDoRoteiro`); esta extensão só entra na folha de escrita (`TelaDeEscrita`) e faz:

   - o palpite do tipo do trecho, refeito enquanto se digita, até a pessoa confirmar (o "?" da margem);
   - o trecho do tipo arte coberto pela marca `Arte` (uma só, com o tipo da arte opcional), para a lista, a fila e o
     .docx lerem a arte como leem a arte marcada no meio da frase;
   - Tab e Shift+Tab, que confirmam ou trocam o tipo; Ctrl+U, que marca a arte no selecionado ou no trecho todo; o
     Enter no fim do trecho, que abre um trecho novo sem tipo (o palpite);
   - o palpite de arte (#464): o trecho com LOGO, ASSINA, CARTELA… ganha um tracejado que sugere sublinhar; o Tab dentro
     dele (ou o balão) sublinha, e a recusa fica guardada no trecho;
   - as fichas de timecode, de arquivo e do corte da edição ("/edit/", #462), que o texto vira sozinho quando o cursor sai delas (só aparência: o texto fica
     como foi digitado).

   O que é tela (a margem, o menu do "/", os balões) fica em `ui/EscritaNaFolha.tsx`, e fala com a extensão pela
   `PonteDaEscrita`. */

/** O que a extensão pede à tela. Tudo opcional: sem tela, a extensão só faz o palpite e as fichas. */
export interface PonteDaEscrita {
  /** o menu aberto (o do "/") consome as teclas dele: setas, Enter, Tab e Esc. true: a tecla foi dele */
  teclaNoMenu?: (e: KeyboardEvent) => boolean;
  /**
   * Gancho das sugestões de arte (uma leva seguinte da spec #186): Tab aceita a sugestão do trecho, quando há uma, e só
   * sem ela troca o tipo. true: havia uma sugestão e ela foi aceita.
   */
  aceitarSugestao?: () => boolean;
  /** o clique numa ficha (o cursor não entra nela: abre o balão com o caminho inteiro e o copiar) */
  abrirFicha?: (f: { tipo: FichaNoTexto['tipo']; texto: string; el: HTMLElement }) => void;
  /** o "falta a pasta" depois do nome do arquivo: o campo para colar o caminho (`pos` é onde o nome começa) */
  pedirCaminho?: (p: { pos: number; nome: string; el: HTMLElement }) => void;
  /** um clique no texto, com o cursor já no lugar (abre o balão da arte, como na revisão); `alvo`, onde foi o clique */
  aoClicar?: (pos: number, alvo: EventTarget | null) => void;
  /** o Ctrl+Enter, que abre o Enviar (#194); sem ele, o Ctrl+Enter é a quebra de linha do editor. true: abriu */
  enviar?: () => boolean;
  /** P8: o Tab num trecho de tipo já escolhido abre o menu do tipo (com os números) em vez de trocar. true: abriu */
  abrirOTipo?: (pos: number) => boolean;
}

/** O texto do trecho com a quebra de linha e a imagem valendo um caractere cada: as posições batem com as do editor. */
const textoDoNo = (p: PMNode) => p.textBetween(0, p.content.size, '\n', '\n');

/** O trecho (parágrafo) onde está o cursor: a posição dele e o nó. */
export function trechoNoCursor(state: EditorState): { pos: number; no: PMNode } | null {
  const { $from } = state.selection;
  if ($from.parent.type.name !== 'paragraph') return null;
  return { pos: $from.before($from.depth), no: $from.parent };
}

/** O tipo que o trecho mostra: o guardado ou, sem ele, o palpite pelo texto. O tipo guardado que não existe (o dado
    ruim, #436) aparece como texto comum, sem confirmar: a folha abre, e o que o roteiro guarda fica como está até
    alguém dar um tipo ao trecho. */
export const tipoDoNo = (p: PMNode): { tipo: TipoDoTrecho; confirmado: boolean } =>
  !p.attrs.tipo ? { tipo: palpiteDoTipo(textoDoNo(p)), confirmado: false } : ehTipoDoTrecho(p.attrs.tipo) ? { tipo: p.attrs.tipo, confirmado: p.attrs.confirmado === true } : { tipo: 'texto', confirmado: false };

/** As marcas de arte que cobrem o trecho inteiro do tipo arte saem quando ele deixa de ser arte. */
function tirarArteDoTrecho(tr: Transaction, pos: number, no: PMNode) {
  tr.removeMark(pos + 1, pos + 1 + no.content.size, no.type.schema.marks.arte);
}

/**
 * Dá o tipo ao trecho em `pos`. `confirmado` false volta ao palpite (o tipo é refeito pelo texto). Sair do tipo arte
 * tira a marca da arte do trecho; entrar nele a põe (pelo `appendTransaction`).
 */
export function definirTipo(editor: Editor, pos: number, tipo: TipoDoTrecho | null, confirmado = true): boolean {
  const no = editor.state.doc.nodeAt(pos);
  if (!no || no.type.name !== 'paragraph') return false;
  const tr = editor.state.tr;
  tipoNaTransacao(tr, pos, no, tipo, confirmado);
  editor.view.dispatch(tr);
  return true;
}

function tipoNaTransacao(tr: Transaction, pos: number, no: PMNode, tipo: TipoDoTrecho | null, confirmado: boolean) {
  const novo = confirmado && tipo ? tipo : palpiteDoTipo(textoDoNo(no));
  if (tipoDoNo(no).tipo === 'arte' && novo !== 'arte') tirarArteDoTrecho(tr, pos, no);
  tr.setNodeMarkup(pos, undefined, { ...no.attrs, tipo: novo, confirmado: !!(confirmado && tipo) });
}

/** Os trechos (parágrafos) que a seleção toca, na ordem do texto; sem seleção, o do cursor. A seleção presa a uma
    coluna (#193) tem um pedaço por trecho: só os daquele lado. */
export function trechosDaSelecao(state: EditorState): { pos: number; no: PMNode }[] {
  const achados: { pos: number; no: PMNode }[] = [];
  for (const r of state.selection.ranges)
    state.doc.nodesBetween(r.$from.pos, r.$to.pos, (no, pos) => {
      if (no.type.name !== 'paragraph') return true;
      if (!achados.some((t) => t.pos === pos)) achados.push({ pos, no });
      return false;
    });
  return achados.sort((a, b) => a.pos - b.pos);
}

/** O tipo escolhido no menu da folha (#460) vai para cada trecho da seleção, numa transação só (um passo do desfazer). */
export function darTipoNaSelecao(editor: Editor, tipo: TipoDoTrecho): boolean {
  const trechos = trechosDaSelecao(editor.state);
  if (!trechos.length) return false;
  const tr = editor.state.tr;
  for (const t of trechos) tipoNaTransacao(tr, tr.mapping.map(t.pos), tr.doc.nodeAt(tr.mapping.map(t.pos)) ?? t.no, tipo, true);
  editor.view.dispatch(tr);
  return true;
}

/** As posições dos trechos em palpite (o "?" da margem), na ordem do texto. */
export function trechosEmPalpiteNoDoc(doc: PMNode): number[] {
  const out: number[] = [];
  doc.descendants((no, pos) => {
    if (no.type.name !== 'paragraph') return true;
    if (emPalpite(tipoDoNo(no), textoDoNo(no))) out.push(pos);
    return false;
  });
  return out;
}

/** O "Confirmar todos" (D2a, #460): cada trecho em palpite fica com o tipo que mostra, numa transação só (um passo do
    desfazer). Devolve quantos confirmou. */
export function confirmarOsPalpites(editor: Editor): number {
  const posicoes = trechosEmPalpiteNoDoc(editor.state.doc);
  if (!posicoes.length) return 0;
  const tr = editor.state.tr;
  for (const pos of posicoes) {
    const no = tr.doc.nodeAt(pos);
    if (no) tr.setNodeMarkup(pos, undefined, { ...no.attrs, tipo: tipoDoNo(no).tipo, confirmado: true });
  }
  editor.view.dispatch(tr);
  return posicoes.length;
}

/** Os trechos vazios (sem nada além de espaços) que saem ao mandar (P2 do teste de uso, 19/12/2026), num passo do
    desfazer. O único trecho de uma célula (ou do documento) fica: a coluna não existe sem ele. Devolve quantos saíram. */
export function tirarTrechosVazios(editor: Editor): number {
  const vazio = (no: PMNode) => no.type.name === 'paragraph' && !no.textContent.trim() && !no.content.content.some((f) => !f.isText);
  const saem: { pos: number; tam: number }[] = [];
  // os filhos de cada bloco que não é trecho: o documento (começa em 0) e as células das colunas (em pos + 1)
  const olharOsFilhos = (pai: PMNode, inicio: number) => {
    const vazios: { pos: number; tam: number }[] = [];
    pai.forEach((f, desloc) => vazio(f) && vazios.push({ pos: inicio + desloc, tam: f.nodeSize }));
    saem.push(...(vazios.length === pai.childCount ? vazios.slice(1) : vazios));
  };
  const doc = editor.state.doc;
  olharOsFilhos(doc, 0);
  doc.descendants((no, pos) => {
    if (no.isTextblock) return false;
    if (no.type.name === 'celula') olharOsFilhos(no, pos + 1);
    return true;
  });
  if (!saem.length) return 0;
  const tr = editor.state.tr;
  for (const v of saem.sort((x, y) => y.pos - x.pos)) tr.delete(v.pos, v.pos + v.tam);
  editor.view.dispatch(tr);
  return saem.length;
}

/** O programa que a extensão sabe (o da claquete), para a arte marcada fora do teclado (o menu da folha). */
export const programaDaEscrita = (editor: Editor): string =>
  (editor.extensionManager.extensions.find((e) => e.name === 'escrita')?.options as { programa?: () => string } | undefined)?.programa?.() ?? '';

/** Tab (1) e Shift+Tab (-1): o palpite se confirma no primeiro Tab; o tipo confirmado troca pelo vizinho no ciclo. */
export function confirmarOuTrocar(editor: Editor, sentido: 1 | -1): boolean {
  const t = trechoNoCursor(editor.state);
  if (!t) return false;
  const { tipo, confirmado } = tipoDoNo(t.no);
  return definirTipo(editor, t.pos, sentido === 1 && !confirmado ? tipo : tipoVizinho(tipo, sentido));
}

/**
 * Ctrl+U: com seleção, a arte no selecionado (no meio da frase), como na revisão. Sem seleção: dentro de uma arte da
 * frase, desmarca ela; senão, o trecho todo vira (ou deixa de ser) do tipo arte.
 */
export function arteNoSelecionadoOuNoTrecho(editor: Editor, programa = ''): boolean {
  const { selection } = editor.state;
  if (!selection.empty) return marcarArte(editor, undefined, programa);
  const t = trechoNoCursor(editor.state);
  if (!t) return false;
  const ehArte = tipoDoNo(t.no).tipo === 'arte';
  if (!ehArte) {
    const m = marcaEm(editor, selection.from);
    if (m?.nome === 'arte') {
      const tr = editor.state.tr;
      for (const x of listarMarcas(editor.state.doc, 'arte').filter((x) => x.id === m.id)) tr.removeMark(x.from, x.to, editor.schema.marks.arte);
      editor.view.dispatch(tr);
      return true;
    }
  }
  return ehArte ? definirTipo(editor, t.pos, null, false) : definirTipo(editor, t.pos, 'arte');
}

/** O toque num tipo da barra do celular (#198): o trecho do cursor ganha o tipo (o palpite do mesmo tipo se confirma). */
export function darTipoNoCursor(editor: Editor, tipo: TipoDoTrecho): boolean {
  const t = trechoNoCursor(editor.state);
  if (!t) return false;
  const atual = tipoDoNo(t.no);
  if (atual.confirmado && atual.tipo === tipo) return true;
  return definirTipo(editor, t.pos, tipo);
}

/** O botão "/" do celular (#198): o "/" no cursor, como se digitado, com um espaço antes no meio da palavra (o "/" só
    abre o menu no começo do trecho ou depois de um espaço). */
export function abrirBarraNoCursor(editor: Editor): boolean {
  const { selection } = editor.state;
  const { $from } = selection;
  if ($from.parent.type.name !== 'paragraph') return false;
  const antes = $from.parent.textBetween(0, $from.parentOffset, '\n', '\n');
  const texto = !antes || /\s$/.test(antes) ? '/' : ' /';
  editor.view.dispatch(editor.state.tr.insertText(texto, selection.from, selection.to).scrollIntoView());
  return true;
}

/** O "/" antes do cursor, com o que se digitou depois dele: de `from` (o "/") até `to` (o cursor). */
export interface BarraNoCursor {
  q: string;
  from: number;
  to: number;
}

export function barraNoCursor(state: EditorState): BarraNoCursor | null {
  const { selection } = state;
  if (!selection.empty) return null;
  const { $from } = selection;
  if ($from.parent.type.name !== 'paragraph') return null;
  const q = barraNoTexto($from.parent.textBetween(0, $from.parentOffset, '\n', '\n'));
  return q === null ? null : { q, from: $from.pos - q.length - 1, to: $from.pos };
}

/** Um timecode para preencher, já selecionado: digitar troca ele todo. */
const TIMECODE_VAZIO = '00:00:00:00';

/** Faz o comando do "/": tira o "/…" do texto e dá o tipo ao trecho, ou põe a ficha para preencher. */
export function aplicarComando(editor: Editor, comando: ComandoDaBarra, barra: BarraNoCursor): boolean {
  const { state } = editor;
  const tr = state.tr.delete(barra.from, barra.to);
  if (comando.id === 'timecode') {
    tr.insertText(TIMECODE_VAZIO, barra.from);
    tr.setSelection(TextSelection.create(tr.doc, barra.from, barra.from + TIMECODE_VAZIO.length));
  } else if (comando.id === 'arquivo') {
    tr.insertText('\\\\', barra.from);
  }
  editor.view.dispatch(tr.scrollIntoView());
  if (comando.tipo) {
    const t = trechoNoCursor(editor.state);
    if (t) definirTipo(editor, t.pos, comando.tipo);
  }
  return true;
}

/** Enter no fim do trecho abre um trecho novo sem tipo: o palpite começa de novo. No meio, parte o trecho em dois do
    mesmo tipo (o padrão do editor). */
function enterNoFim(editor: Editor): boolean {
  const { selection } = editor.state;
  if (!selection.empty || selection.$from.parent.type.name !== 'paragraph' || selection.$from.parentOffset < selection.$from.parent.content.size) return false;
  return editor.chain().splitBlock().updateAttributes('paragraph', { tipo: null, confirmado: null, semPalpiteDeArte: null, coluna: null }).run();
}

/* ---------- o palpite e a arte do trecho ---------- */

/** A célula nova das colunas (#460): o trecho que nasceu do clique numa célula vazia, enquanto o cursor está nele. O
    palpite dele fica na coluna da célula (o vídeo digitado não pula para o áudio). Quem guarda é a extensão das colunas. */
export interface CelulaNova {
  pos: number;
  coluna: 'video' | 'audio';
}
export const chaveDaCelulaNova = new PluginKey<CelulaNova | null>('celulaNova');
/** Os tipos que a célula nova oferece em cada coluna; o palpite que não está entre eles vira o primeiro. */
export const TIPOS_DA_CELULA: Record<'video' | 'audio', readonly TipoDoTrecho[]> = {
  video: ['edicao', 'arte', 'producao', 'comentario'],
  audio: ['locucao', 'sonora', 'trilha', 'locutor'],
};
/** O palpite do trecho na coluna da célula. */
export const palpiteNaColuna = (palpite: TipoDoTrecho, coluna: 'video' | 'audio'): TipoDoTrecho => (TIPOS_DA_CELULA[coluna].includes(palpite) ? palpite : TIPOS_DA_CELULA[coluna][0]);

/** Refaz o palpite dos trechos não confirmados e cobre de arte o trecho do tipo arte. */
function arrumar(state: EditorState): Transaction | null {
  let tr: Transaction | null = null;
  const arte = state.schema.marks.arte;
  const celula = chaveDaCelulaNova.getState(state);
  state.doc.descendants((no, pos) => {
    if (no.type.name !== 'paragraph') return true;
    let { tipo } = no.attrs;
    if (no.attrs.confirmado !== true) {
      let palpite = palpiteDoTipo(textoDoNo(no));
      // a célula nova e o trecho escrito numa coluna (#460): o palpite fica na coluna dele
      const coluna = celula?.pos === pos ? celula.coluna : no.attrs.coluna;
      if (coluna === 'video' || coluna === 'audio') palpite = palpiteNaColuna(palpite, coluna);
      if (palpite !== tipo || no.attrs.confirmado !== false) (tr ??= state.tr).setNodeMarkup(pos, undefined, { ...no.attrs, tipo: palpite, confirmado: false });
      tipo = palpite;
    }
    if (tipo === 'arte' && no.textContent.trim()) {
      let attrs: Record<string, unknown> | null = null;
      let falta = false;
      no.forEach((filho) => {
        if (!filho.isText) return;
        const m = filho.marks.find((x) => x.type === arte);
        if (m && !attrs) attrs = m.attrs;
        if (!m || m.attrs.id !== (attrs as Record<string, unknown> | null)?.id) falta = true;
      });
      if (falta) (tr ??= state.tr).addMark(pos + 1, pos + 1 + no.content.size, arte.create(attrs ?? { id: novoId(), subtipo: '', grupo: null, obs: '', sugerido: false }));
    }
    return false;
  });
  return tr;
}

/* ---------- o palpite de arte (#464) ---------- */

/** Os palpites de arte do trecho: nenhum no trecho do tipo arte, no que o redator recusou e onde já há arte sublinhada. */
export function palpitesDoNo(no: PMNode): PalpiteDeArte[] {
  if (no.type.name !== 'paragraph' || no.attrs.semPalpiteDeArte || tipoDoNo(no).tipo === 'arte') return [];
  const arte = no.type.schema.marks.arte;
  return palpitesDeArte(textoDoNo(no)).filter((p) => !no.rangeHasMark(p.ini, p.fim, arte));
}

/** O palpite de arte em `pos` (dentro dele ou nas pontas): onde está no documento e o trecho dele. */
export function palpiteDeArteEm(state: EditorState, pos: number): (PalpiteDeArte & { de: number; ate: number; trecho: number }) | null {
  const $p = state.doc.resolve(Math.min(Math.max(pos, 0), state.doc.content.size));
  if ($p.parent.type.name !== 'paragraph') return null;
  const trecho = $p.before($p.depth);
  const p = palpitesDoNo($p.parent).find((x) => $p.parentOffset >= x.ini && $p.parentOffset <= x.fim);
  return p ? { ...p, de: trecho + 1 + p.ini, ate: trecho + 1 + p.fim, trecho } : null;
}

/** Aceitar o palpite (o Tab dentro dele, ou o balão): o trecho é sublinhado como arte, como no Ctrl+U. */
export function aceitarPalpiteDeArte(editor: Editor, pos?: number, programa = ''): boolean {
  const { selection } = editor.state;
  if (pos == null && !selection.empty) return false;
  const p = palpiteDeArteEm(editor.state, pos ?? selection.from);
  if (!p) return false;
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, p.de, p.ate)));
  marcarArte(editor, undefined, programa);
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, Math.min(p.ate, editor.state.doc.content.size))));
  return true;
}

/** Recusar o palpite do trecho em `pos`: some, e não volta naquele trecho (fica guardado nele). */
export function recusarPalpiteDeArte(editor: Editor, pos: number): boolean {
  const p = palpiteDeArteEm(editor.state, pos);
  if (!p) return false;
  const no = editor.state.doc.nodeAt(p.trecho)!;
  editor.view.dispatch(editor.state.tr.setNodeMarkup(p.trecho, undefined, { ...no.attrs, semPalpiteDeArte: true }));
  return true;
}

/* ---------- as fichas ---------- */

/** O caminho quebra depois de cada barra (`<wbr>`), e não no meio do nome: o caminho na rede de uma pasta funda cabe na
    caixa sem vazar. Só dos elementos de decoração: o texto do roteiro não muda. */
function quebrasDoCaminho(caminho: string, inicio: number): Decoration[] {
  const quebras: Decoration[] = [];
  for (let i = 0; i < caminho.length - 1; i++) {
    if (caminho[i] !== '/' && caminho[i] !== '\\') continue;
    const em = inicio + i + 1;
    quebras.push(Decoration.widget(em, () => document.createElement('wbr'), { side: -1, key: `quebra:${em}`, ignoreSelection: true }));
  }
  return quebras;
}

/** As fichas do texto como decoração. A que já era ficha e o cursor (ou a seleção) toca guarda a cara de ficha, com o
    contorno de "em edição" (`ficha-em-edicao`): o texto não troca de fonte nem pula ao clicar. A que está sendo
    digitada só vira ficha quando o cursor sai dela. O arquivo mostra o caminho inteiro, com a pasta mais clara. E o
    tracejado do palpite de arte (#464). */
/** As fichas de um trecho e o que só depende do texto (as quebras do caminho, os palpites de arte, as pastas propostas). */
interface FichasDoDoc {
  fichas: { a: number; b: number; attrs: Record<string, string>; pastaAte: number | null }[];
  fixas: Decoration[];
}
/* Lidas uma vez por documento: a seleção que anda só refaz o "em edição" das fichas, sem passar o `arquivosDosTextos`
   no texto todo. O pedido do caminho entra na chave só pelo "tem ou não tem" (ele chama a ponte da folha). */
const fichasLidas = new WeakMap<PMNode, { comPedido: boolean; lidas: FichasDoDoc }>();

function fichasDoDoc(doc: PMNode, pedirCaminho: PonteDaEscrita['pedirCaminho'] | null): FichasDoDoc {
  const ja = fichasLidas.get(doc);
  if (ja && ja.comPedido === (pedirCaminho !== null)) return ja.lidas;
  const lidas: FichasDoDoc = { fichas: [], fixas: [] };
  const textos: { pos: number; texto: string }[] = [];
  doc.descendants((no, pos) => {
    if (!no.isTextblock) return true;
    const texto = textoDoNo(no);
    if (no.type.name === 'paragraph') textos.push({ pos, texto });
    for (const f of fichasDoTexto(texto)) {
      const a = pos + 1 + f.ini;
      const b = pos + 1 + f.fim;
      if (f.tipo === 'arquivo') lidas.fixas.push(...quebrasDoCaminho(f.texto, a));
      const ini = f.tipo === 'arquivo' ? f.texto.lastIndexOf(nomeDoArquivo(f.texto)) : 0;
      lidas.fichas.push({ a, b, attrs: { class: `ficha-do-texto ficha-do-texto-${f.tipo}`, 'data-ficha': f.completo ?? f.texto, 'data-tipo-ficha': f.tipo }, pastaAte: ini > 0 ? a + ini : null });
    }
    // o palpite de arte (#464): o tracejado que sugere sublinhar. A Dica (#502) vai direto no `data-dica`: um `title` na
    // decoração seria trocado pela Dica e reposto pelo ProseMirror, sem fim, e a página trava
    for (const p of palpitesDoNo(no)) lidas.fixas.push(Decoration.inline(pos + 1 + p.ini, pos + 1 + p.fim, { class: 'palpite-de-arte', 'data-dica': DICA_DO_PALPITE, 'aria-description': DICA_DO_PALPITE }));
    return false;
  });
  lidas.fixas.push(...pastasPropostas(textos, pedirCaminho));
  fichasLidas.set(doc, { comPedido: pedirCaminho !== null, lidas });
  return lidas;
}

function decorarFichas(state: EditorState, pedirCaminho: PonteDaEscrita['pedirCaminho'] | null, antes: DecorationSet = DecorationSet.empty): DecorationSet {
  const { fichas, fixas } = fichasDoDoc(state.doc, pedirCaminho);
  const decos = [...fixas];
  const { from, to } = state.selection;
  for (const { a, b, attrs, pastaAte } of fichas) {
    const emEdicao = from <= b && to >= a;
    if (emEdicao && !antes.find(a, b, (spec) => spec.ficha === true).length) continue;
    decos.push(Decoration.inline(a, b, emEdicao ? { ...attrs, class: `${attrs.class} ficha-em-edicao` } : attrs, { ficha: true }));
    if (pastaAte !== null) decos.push(Decoration.inline(a, pastaAte, { class: 'ficha-do-texto-pasta' }));
  }
  return DecorationSet.create(state.doc, decos);
}

/* ---------- o caminho que se confirma no lugar (#460) ----------
   O arquivo escrito sem a pasta ganha a pasta tirada do roteiro (a regra do Material, `arquivosDosTextos`): ela vem antes
   do nome, apagada, e o pedido vem depois dele, em palavras ("confirmar a pasta"; sem pasta nenhuma para propor, "falta a
   pasta"). O clique na pasta põe o caminho inteiro no texto, com o cursor no ponto do clique: o Enter confirma, o Esc
   volta ao que estava escrito. O clique numa ficha de arquivo também põe o cursor nela, para editar o caminho ali. */

/** O caminho que está sendo editado no lugar: onde ele está e o texto de antes do clique (o Esc volta a ele). */
type EdicaoDoCaminho = { de: number; ate: number; original: string } | null;
const chaveDaEdicao = new PluginKey<EdicaoDoCaminho>('edicaoDoCaminho');

/** O pedido depois do nome: o botão de texto, fora do texto do roteiro. */
function pedidoDoCaminho(rotulo: string, titulo: string, agir: (view: EditorView, fim: number, botao: HTMLElement) => void) {
  return (view: EditorView, getPos: () => number | undefined) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'confirmar-caminho';
    b.contentEditable = 'false';
    b.textContent = rotulo;
    b.title = titulo;
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const fim = getPos();
      if (fim !== undefined) agir(view, fim, b);
    });
    return b;
  };
}

/** Só para ler (`pedirCaminho` nulo: a edição, o aprovado), a pasta proposta aparece antes do nome, sem pedido e sem o
    clique que edita. */
function pastasPropostas(textos: readonly { pos: number; texto: string }[], pedirCaminho: PonteDaEscrita['pedirCaminho'] | null): Decoration[] {
  const decos: Decoration[] = [];
  for (const a of arquivosDosTextos(textos.map((t) => t.texto))) {
    if (a.caminho !== a.nome && !a.aConfirmar) continue;
    const { nome } = a;
    const pos = textos[a.trecho].pos + 1 + a.ini;
    const fim = pos + nome.length;
    if (a.semPasta) {
      if (pedirCaminho === null) continue;
      const pedir = pedidoDoCaminho('falta a pasta', `Colar o caminho de ${nome}`, (_view, depois, botao) => pedirCaminho?.({ pos: depois - nome.length, nome, el: botao }));
      decos.push(Decoration.widget(fim, pedir, { side: 1, key: `sem-pasta:${pos}:${nome}`, ignoreSelection: true, stopEvent: () => true }));
      continue;
    }
    const proposto = a.caminho;
    const prefixo = proposto.slice(0, proposto.length - nome.length);
    const pasta = (view: EditorView, getPos: () => number | undefined) => {
      const s = document.createElement('span');
      s.className = 'ficha-do-texto ficha-do-texto-arquivo ficha-do-texto-pasta caminho-proposto';
      s.contentEditable = 'false';
      s.title = pedirCaminho === null ? 'Pasta tirada do roteiro' : 'Pasta tirada do roteiro. Clique para editar o caminho';
      // a linha quebra depois de cada barra (o <wbr>) e só no aperto no meio do nome
      prefixo.split(/(?<=[\\/])/).forEach((parte, i) => (i && s.append(document.createElement('wbr')), s.append(parte)));
      if (pedirCaminho === null) return s;
      s.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        const p = getPos();
        if (p === undefined || view.state.doc.textBetween(p, p + nome.length) !== nome) return;
        // o ponto do clique dentro da pasta é o mesmo ponto no caminho escrito
        const r = document.caretRangeFromPoint?.(e.clientX, e.clientY);
        let k = e.clientX < s.getBoundingClientRect().left + s.getBoundingClientRect().width / 2 ? 0 : prefixo.length;
        if (r && r.startContainer.nodeType === 3 && s.contains(r.startContainer)) {
          let antes = 0;
          for (const n of s.childNodes) {
            if (n === r.startContainer) break;
            antes += n.textContent?.length ?? 0;
          }
          k = Math.min(prefixo.length, antes + r.startOffset);
        }
        const tr = view.state.tr.insertText(proposto, p, p + nome.length);
        tr.setSelection(TextSelection.create(tr.doc, p + k)).setMeta(chaveDaEdicao, { de: p, ate: p + proposto.length, original: nome });
        view.dispatch(tr);
        view.focus();
      });
      return s;
    };
    decos.push(Decoration.widget(pos, pasta, { side: -1, key: `caminho:${pos}:${proposto}${pedirCaminho === null ? ':ler' : ''}`, ignoreSelection: true, stopEvent: () => true }));
    if (pedirCaminho === null) continue;
    const confirmar = pedidoDoCaminho('confirmar a pasta', `Usar o caminho ${proposto}`, (view, depois) => {
      const p = depois - nome.length;
      if (view.state.doc.textBetween(p, depois) === nome) view.dispatch(view.state.tr.insertText(proposto, p, depois));
    });
    decos.push(Decoration.widget(fim, confirmar, { side: 1, key: `confirmar:${pos}:${proposto}`, ignoreSelection: true, stopEvent: () => true }));
  }
  return decos;
}

/** O cursor pula a marca invisível do fim do arquivo, quando há uma. */
function depoisDaFicha(doc: PMNode, ate: number) {
  const prox = ate < doc.content.size ? doc.textBetween(ate, Math.min(doc.content.size, ate + 1)) : '';
  return /[\u2060-\u2064]/.test(prox) ? ate + 1 : ate;
}

/** O Enter e o Esc do caminho editado no lugar; true: a tecla foi dele. */
function teclaNoCaminho(view: EditorView, e: KeyboardEvent): boolean {
  const ed = chaveDaEdicao.getState(view.state);
  if (!ed || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
  if (e.key === 'Escape') {
    const tr = view.state.tr.insertText(ed.original, ed.de, ed.ate);
    tr.setSelection(TextSelection.create(tr.doc, depoisDaFicha(tr.doc, ed.de + ed.original.length))).setMeta(chaveDaEdicao, null);
    view.dispatch(tr);
    e.preventDefault();
    return true;
  }
  if (e.key !== 'Enter') return false;
  // o caminho como ficou, sem espaço em volta da barra
  const agora = view.state.doc.textBetween(ed.de, ed.ate);
  const tr = view.state.tr;
  if (caminhoNaTela(agora) !== agora) tr.insertText(caminhoNaTela(agora), ed.de, ed.ate);
  tr.setSelection(TextSelection.create(tr.doc, depoisDaFicha(tr.doc, tr.mapping.map(ed.ate, 1)))).setMeta(chaveDaEdicao, null);
  view.dispatch(tr);
  e.preventDefault();
  return true;
}

const pluginDaEdicaoDoCaminho = new Plugin<EdicaoDoCaminho>({
  key: chaveDaEdicao,
  state: {
    init: () => null,
    apply(tr, v, _velho, novo) {
      const meta = tr.getMeta(chaveDaEdicao) as EdicaoDoCaminho | undefined;
      if (meta !== undefined) return meta;
      let ed = v && tr.docChanged ? { ...v, de: tr.mapping.map(v.de, -1), ate: tr.mapping.map(v.ate, 1) } : v;
      // o clique numa ficha de arquivo começa a edição dela
      if (!ed && tr.selectionSet && tr.getMeta('pointer') && novo.selection.empty) {
        const h = novo.selection.head;
        const $h = novo.doc.resolve(h);
        const ini = $h.start();
        const f = fichasDoTexto(textoDoNo($h.parent)).find((x) => x.tipo === 'arquivo' && ini + x.ini <= h && h <= ini + x.fim);
        if (f) ed = { de: ini + f.ini, ate: ini + f.fim, original: f.texto };
      }
      // fora do caminho (as marcas invisíveis das pontas contam como dentro), a edição acaba como está
      if (ed && (novo.selection.from < ed.de - 1 || novo.selection.to > ed.ate + 1)) return null;
      return ed;
    },
  },
  props: {
    handleDOMEvents: {
      blur(view) {
        if (chaveDaEdicao.getState(view.state)) view.dispatch(view.state.tr.setMeta(chaveDaEdicao, null).setMeta('addToHistory', false));
        return false;
      },
    },
  },
});

const DICA_DO_PALPITE = 'Parece arte: clique ou Tab para sublinhar';

const chaveDasFichas = new PluginKey<DecorationSet>('fichasDaEscrita');

/** As teclas da escrita, na ordem: o menu aberto, o Ctrl+Enter do Enviar (#194), o Tab (a sugestão, depois o tipo), o Ctrl+U e o Enter no fim. */
function tecla(editor: Editor, ponte: PonteDaEscrita, e: KeyboardEvent, programa: string): boolean {
  if (ponte.teclaNoMenu?.(e)) return true;
  const mod = e.ctrlKey || e.metaKey;
  // P3 (teste de uso, 19/12/2026): o Ctrl+Enter abre o Mandar (ou o Enviar) e nunca mexe no texto; a quebra de linha é só
  // o Shift+Enter (antes, sem o Enviar, ele virava a quebra do editor e apagava o selecionado)
  if (e.key === 'Enter' && mod && !e.shiftKey && !e.altKey) {
    ponte.enviar?.();
    return true;
  }
  if (e.key === 'Tab' && !mod && !e.altKey) {
    // #464: dentro do palpite de arte, o Tab sublinha
    if (!e.shiftKey && (ponte.aceitarSugestao?.() || aceitarPalpiteDeArte(editor, undefined, programa))) return true;
    // P8 (teste de uso, 19/12/2026): no tipo já escolhido, o Tab abre o menu do tipo (Tab e o número resolvem em dois
    // toques; quem esperava o recuo do Word vê o menu e sai com Esc). Antes, trocava pelo próximo tipo sem pedir
    const t = !e.shiftKey ? trechoNoCursor(editor.state) : null;
    if (t && tipoDoNo(t.no).confirmado && ponte.abrirOTipo?.(t.pos)) return true;
    return confirmarOuTrocar(editor, e.shiftKey ? -1 : 1);
  }
  if (mod && !e.shiftKey && !e.altKey && e.code === 'KeyU') return arteNoSelecionadoOuNoTrecho(editor, programa);
  if (e.key === 'Enter' && !mod && !e.shiftKey && !e.altKey) return enterNoFim(editor);
  return false;
}

/**
 * A escrita na folha. Vem antes do `Teclado` da revisão (prioridade alta): o Tab e o Ctrl+U daqui valem na folha.
 * `ponte` é lida a cada uso, para a tela trocar o que oferece sem recriar o editor.
 */
export const Escrita = Extension.create<{ ponte: () => PonteDaEscrita; programa: () => string }>({
  name: 'escrita',
  priority: 1000,
  addOptions: () => ({ ponte: () => ({}), programa: () => '' }),
  addProseMirrorPlugins() {
    const { editor } = this;
    const { ponte, programa } = this.options;
    /** a pasta proposta e o "falta a pasta" são de quem escreve (a edição e o aprovador só leem) */
    const caminhosNoLugar = () => (editor.isEditable ? (p: { pos: number; nome: string; el: HTMLElement }) => ponte().pedirCaminho?.(p) : null);
    return [
      pluginDaEdicaoDoCaminho,
      pluginDoTcSemArquivo,
      new Plugin({
        key: new PluginKey('palpiteDaEscrita'),
        appendTransaction(trs, _antes, state) {
          // o que chega da sala ao vivo já veio arrumado de quem digitou
          if (!trs.some((t) => t.docChanged) || trs.some((t) => t.getMeta(ySyncPluginKey))) return null;
          return arrumar(state);
        },
      }),
      new Plugin<DecorationSet>({
        key: chaveDasFichas,
        state: {
          init: (_, state) => decorarFichas(state, caminhosNoLugar()),
          apply: (tr, antigo, _velho, novo) => (tr.docChanged || tr.selectionSet || tr.getMeta(chaveDasFichas) ? decorarFichas(novo, caminhosNoLugar(), antigo.map(tr.mapping, tr.doc)) : antigo),
        },
        // os pedidos do caminho só valem com o texto editável: quando a folha passa a aceitar escrita (ou deixa), refaz
        view: (v) => {
          let editavel = v.editable;
          return {
            update: (view) => {
              if (view.editable === editavel) return;
              editavel = view.editable;
              queueMicrotask(() => !view.isDestroyed && view.dispatch(view.state.tr.setMeta(chaveDasFichas, true).setMeta('addToHistory', false)));
            },
          };
        },
        props: {
          decorations: (state) => chaveDasFichas.getState(state),
          handleKeyDown: (_view, e) => editor.isEditable && tecla(editor, ponte(), e, programa()),
          handleClick: (_view, pos, e) => {
            ponte().aoClicar?.(pos, e.target);
            return false;
          },
          handleDOMEvents: {
            /* o teclado sai da folha (#266, WCAG 2.1.2): o Esc solta o texto (o cursor some) e o Tab ou o Shift+Tab
               seguinte vão para fora dele, como em qualquer campo, sem a escrita nem as colunas os pegarem. Qualquer
               outra tecla (ou o clique) prende de novo. Um menu aberto trata o Esc antes (e o deixa marcado). */
            keydown: (view, e) => {
              if (teclaNoCaminho(view, e)) return true;
              const solto = view.dom.classList.contains('texto-solto');
              if (e.key === 'Escape' && !e.defaultPrevented) {
                view.dom.classList.add('texto-solto');
                return false;
              }
              if (!solto) return false;
              if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) return true;
              if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) view.dom.classList.remove('texto-solto');
              return false;
            },
            focus: (view) => {
              view.dom.classList.remove('texto-solto');
              return false;
            },
            mousedown: (_view, e) => {
              (_view.dom as HTMLElement).classList.remove('texto-solto');
              // a ficha em edição e, para quem escreve, o arquivo (o caminho se edita no lugar) recebem o cursor; nas
              // outras, o clique abre o balão (o timecode, para copiar)
              const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(_view.editable ? '.ficha-do-texto:not(.ficha-em-edicao):not(.ficha-do-texto-arquivo)' : '.ficha-do-texto');
              const abrir = ponte().abrirFicha;
              if (!el || !abrir || e.button !== 0) return false;
              e.preventDefault();
              abrir({ tipo: el.dataset.tipoFicha as FichaNoTexto['tipo'], texto: el.dataset.ficha ?? '', el });
              return true;
            },
          },
        },
      }),
    ];
  },
});
