import { Extension, type Editor } from '@tiptap/core';
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import type { Node as PMNode } from '@tiptap/pm/model';
import { colunaDoTipo, COMANDOS_DA_BARRA, gradeDasColunas, palpiteDoTipo, timecodesDoTrecho, type TipoDoTrecho } from '../modelo/trecho';
import { aplicarComando, barraNoCursor, chaveDaCelulaNova, palpiteNaColuna, TIPOS_DA_CELULA, tipoDoNo, type CelulaNova } from './escrita';
import { acharAncora, manterAncora } from './ancora';
import { DURACAO_DA_TROCA } from '../modelo/trocaDaFolha';

/* As colunas da folha de escrita (#193, spec #186): o mesmo documento, visto como roteiro de TV, vídeo | áudio. Não há
   documento à parte: cada trecho ganha, por decoração, o lugar dele na grade (a regra pura `gradeDasColunas`, a mesma
   dos grupos do .docx), e a coluna sem trecho no grupo ganha uma célula vazia. Por isso editar nas colunas é editar o
   texto, também na sala ao vivo (a decoração é de cada um; o documento é o da sala).

   A troca de visão e o trecho que muda de coluna enquanto se digita (o palpite que vira sonora, o Tab no tipo) andam
   até o lugar novo numa animação FLIP; com o movimento reduzido, vão direto. #393: no mesmo vocabulário da troca Coluna ⇄
   Página da revisão: no tempo dela (cerca de 380 ms, com a cascata curta), na curva do app, e com a rolagem ancorada no
   trecho que estava à vista (ele não sai do lugar da tela; as linhas se rearrumam em volta).

   #460: cada grupo é uma divisão, e a divisão nova nasce onde se pede (a "Nova divisão aqui", o Ctrl+Shift+Enter e o
   Alt+clique): o trecho guarda a `divisao`, e o vídeo e o áudio começam juntos nele. O Enter desce a linha dentro da
   célula; a célula vazia aceita o clique, e o trecho que nasce ali fica na coluna dela até o cursor sair. O menu
   cruzado escreve do outro lado, na mesma altura (a divisão se parte ali), e o TC da sonora aparece no vídeo da linha. */

export type Visao = 'texto' | 'colunas';

interface Estado {
  ativo: boolean;
  decos: DecorationSet;
  /** a grade em texto, para saber quando um trecho mudou de lugar */
  assinatura: string;
}

const chave = new PluginKey<Estado>('colunasDaEscrita');

/** Os trechos da folha (os parágrafos do primeiro nível), com a posição e o tipo. */
function trechos(state: EditorState) {
  const out: { pos: number; fim: number; tipo: TipoDoTrecho; divisao: boolean; texto: string }[] = [];
  state.doc.forEach((no, pos) => {
    if (no.type.name === 'paragraph') out.push({ pos, fim: pos + no.nodeSize, tipo: tipoDoNo(no).tipo, divisao: no.attrs.divisao === true, texto: no.textBetween(0, no.content.size, '\n', '\n') });
  });
  return out;
}

const celulaVazia = (linha: number, coluna: string, vao: number) => () => {
  const el = document.createElement('div');
  el.className = 'celula-vazia';
  el.dataset.coluna = coluna;
  el.style.gridRow = `${linha} / span ${vao}`;
  el.contentEditable = 'false';
  el.title = coluna === 'video' ? 'Clique para escrever no vídeo desta linha' : 'Clique para escrever no áudio desta linha';
  return el;
};

/** O TC da sonora no vídeo da mesma linha: a ficha inteira (HH:MM:SS:FF), com a origem embaixo. */
const tcNoVideo = (linha: number, vao: number, tcs: ReturnType<typeof timecodesDoTrecho>) => () => {
  const el = document.createElement('div');
  el.className = 'tc-no-video';
  el.dataset.coluna = 'video';
  el.style.gridRow = `${linha} / span ${vao}`;
  el.contentEditable = 'false';
  for (const t of tcs) {
    const linhaDoTc = document.createElement('span');
    linhaDoTc.className = 'tc-no-video-linha';
    const ficha = document.createElement('span');
    ficha.className = 'ficha-do-texto ficha-do-texto-timecode';
    ficha.dataset.tipoFicha = 'timecode';
    ficha.dataset.ficha = t.tc;
    ficha.textContent = t.tc;
    ficha.title = `TC ${t.tc}${t.origem ? ` · ${t.origem}` : ''} (a sonora ao lado)`;
    linhaDoTc.append(ficha);
    if (t.origem) {
      const origem = document.createElement('small');
      origem.textContent = t.origem;
      linhaDoTc.append(origem);
    }
    el.append(linhaDoTc);
  }
  return el;
};

function decorar(state: EditorState, ativo: boolean): Estado {
  if (!ativo) return { ativo, decos: DecorationSet.empty, assinatura: '' };
  const lista = trechos(state);
  const { lugares, vazios } = gradeDasColunas(
    lista.map((t) => t.tipo),
    lista.map((t) => t.divisao),
  );
  const tcs = lista.map((t, i) => (lugares[i].coluna === 'audio' ? timecodesDoTrecho(t.texto) : []));
  // as linhas da grade com o TC de uma sonora: o vídeo ali abre o lugar do TC (na Folha)
  const linhasComTc = new Set<number>();
  tcs.forEach((x, i) => {
    if (x.length) for (let k = 0; k < lugares[i].vao; k++) linhasComTc.add(lugares[i].linha + k);
  });
  const decos = lista.map((t, i) => {
    const l = lugares[i];
    const comTc = l.coluna === 'video' && Array.from({ length: l.vao }, (_, k) => l.linha + k).some((k) => linhasComTc.has(k));
    return Decoration.node(t.pos, t.fim, {
      'data-coluna': l.coluna,
      class: ['na-grade', l.abre ? 'abre' : '', l.fecha ? 'fecha' : '', comTc ? 'com-tc' : ''].filter(Boolean).join(' '),
      style: `grid-row: ${l.linha} / span ${l.vao}`,
    });
  });
  for (const v of vazios)
    decos.push(Decoration.widget(lista[v.depoisDo].fim, celulaVazia(v.linha, v.coluna, v.vao), { side: 1, key: `vazio:${v.linha}:${v.coluna}:${v.vao}`, ignoreSelection: true }));
  lista.forEach((t, i) => {
    const l = lugares[i];
    if (!tcs[i].length) return;
    const chave = `tc:${l.linha}:${l.vao}:${tcs[i].map((x) => x.origem + x.tc).join(',')}`;
    decos.push(Decoration.widget(t.pos, tcNoVideo(l.linha, l.vao, tcs[i]), { side: -1, key: chave, ignoreSelection: true }));
    // na fala fica só o relógio: o TC foi para o vídeo
    for (const x of tcs[i]) decos.push(Decoration.inline(t.pos + 1 + x.ini, t.pos + 1 + x.fim, { class: 'tc-no-video-ja' }));
  });
  return { ativo, decos: DecorationSet.create(state.doc, decos), assinatura: JSON.stringify([lugares, vazios]) };
}

/* ---------- o FLIP ---------- */

const semMovimento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Onde cada trecho (e cada célula vazia) está na tela agora, com a animação que estiver no meio. */
const medir = (view: EditorView) => new Map([...view.dom.children].filter((el): el is HTMLElement => el instanceof HTMLElement).map((el) => [el, el.getBoundingClientRect()] as const));

/** Leva cada elemento de onde estava (`antes`) ao lugar novo, como se andasse até lá. */
function animar(antes: Map<HTMLElement, DOMRect>) {
  if (semMovimento()) return;
  let i = 0;
  for (const [el, a] of antes) {
    if (!el.isConnected || typeof el.animate !== 'function') continue;
    el.getAnimations().forEach((x) => x.cancel());
    const d = el.getBoundingClientRect();
    const dx = a.left - d.left;
    const dy = a.top - d.top;
    if (Math.abs(dx) + Math.abs(dy) < 1) continue;
    // a cascata curta: a troca inteira (o atraso do último e o andar dele) cabe no tempo da troca da folha
    el.animate([{ transform: `translate(${dx}px, ${dy}px)`, opacity: 0.85 }, { transform: 'none', opacity: 1 }], {
      duration: DURACAO_DA_TROCA - 80,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      delay: Math.min(80, i++ * 6),
      fill: 'backwards',
    });
  }
}

/**
 * Troca a visão da folha. `junto` roda logo depois da troca, ainda antes da animação (a tela que muda junto, com o
 * `flushSync` do React), para o FLIP medir o lugar final de tudo.
 */
export function mudarVisao(editor: Editor, visao: Visao, junto?: () => void) {
  const { view } = editor;
  if ((chave.getState(view.state)?.ativo ?? false) === (visao === 'colunas')) return junto?.();
  const antes = medir(view);
  const ancora = acharAncora([...view.dom.children].filter((el): el is HTMLElement => el instanceof HTMLElement));
  view.dispatch(view.state.tr.setMeta(chave, visao === 'colunas').setMeta('addToHistory', false));
  junto?.();
  // o trecho à vista fica no lugar da tela (a rolagem anda o tanto que ele andou); o FLIP parte de onde cada um estava
  // na tela, e o trecho à vista, que não andou, fica parado
  manterAncora(ancora);
  animar(antes);
}

/** A visão de agora. */
export const visaoDe = (editor: Editor): Visao => (chave.getState(editor.state)?.ativo ? 'colunas' : 'texto');

/* ---------- as divisões (#460) ---------- */

type Lado = 'video' | 'audio';
interface NoDaDivisao {
  no: PMNode;
  pos: number;
}
/** Uma divisão das colunas: os trechos do vídeo e os do áudio, na ordem, com a posição (a regra de `gruposDasColunas`). */
interface Divisao {
  video: NoDaDivisao[];
  audio: NoDaDivisao[];
}

const outroLado = (lado: Lado): Lado => (lado === 'video' ? 'audio' : 'video');
const ladoDoNo = (no: PMNode | null | undefined): Lado | null => {
  if (no?.type.name !== 'paragraph') return null;
  const c = colunaDoTipo(tipoDoNo(no).tipo);
  return c === 'linha' ? null : c;
};

function divisoesDoDoc(doc: PMNode): Divisao[] {
  const out: Divisao[] = [];
  let atual: Divisao | null = null;
  doc.forEach((no, pos) => {
    const lado = ladoDoNo(no);
    if (!lado) return void (atual = null);
    if (!atual || no.attrs.divisao === true || (lado === 'video' && atual.audio.length)) out.push((atual = { video: [], audio: [] }));
    atual[lado].push({ no, pos });
  });
  return out;
}

/** A divisão do trecho em `pos`, o lado dele e a altura (o lugar dele na pilha do lado). */
function ondeEsta(doc: PMNode, pos: number): { divisao: Divisao; lado: Lado; altura: number } | null {
  for (const divisao of divisoesDoDoc(doc))
    for (const lado of ['video', 'audio'] as const) {
      const altura = divisao[lado].findIndex((x) => x.pos === pos);
      if (altura >= 0) return { divisao, lado, altura };
    }
  return null;
}

const ini = (d: Divisao) => Math.min(...[...d.video, ...d.audio].map((x) => x.pos));
const fim = (d: Divisao) => Math.max(...[...d.video, ...d.audio].map((x) => x.pos + x.no.nodeSize));
const primeiro = (d: Divisao) => [...d.video, ...d.audio].sort((a, b) => a.pos - b.pos)[0];
const comDivisao = (no: PMNode, divisao: boolean) => (!!no.attrs.divisao === divisao ? no : no.type.create({ ...no.attrs, divisao: divisao || null }, no.content, no.marks));

/** O vídeo logo depois de `pos` que se juntaria à divisão de cima (ela passou a acabar no vídeo) ganha a divisão. */
function guardarASeguinte(tr: Transaction, pos: number) {
  const seguinte = tr.doc.nodeAt(pos);
  const antes = tr.doc.resolve(pos).nodeBefore;
  if (ladoDoNo(seguinte) === 'video' && ladoDoNo(antes) === 'video' && !seguinte!.attrs.divisao) tr.setNodeMarkup(pos, undefined, { ...seguinte!.attrs, divisao: true });
}

/**
 * Parte a divisão na altura `altura`: o que está nela ou abaixo, dos dois lados, vai para uma divisão nova, e o vídeo e
 * o áudio começam juntos ali. Devolve onde cada trecho foi parar, ou null quando não há o que partir (nada em cima ou
 * nada embaixo).
 */
function partir(tr: Transaction, divisao: Divisao, altura: number): Map<number, number> | null {
  const cima = [...divisao.video.slice(0, altura), ...divisao.audio.slice(0, altura)];
  const baixo = [...divisao.video.slice(altura), ...divisao.audio.slice(altura)];
  if (!cima.length || !baixo.length) return null;
  const abria = primeiro(divisao).no.attrs.divisao === true;
  const ordem = [...cima, ...baixo];
  const nos = ordem.map((x, i) => comDivisao(x.no, i === 0 ? abria : i === cima.length));
  const de = ini(divisao);
  const novaPos = new Map<number, number>();
  let p = de;
  ordem.forEach((x, i) => {
    novaPos.set(x.pos, p);
    p += nos[i].nodeSize;
  });
  tr.replaceWith(de, fim(divisao), nos);
  guardarASeguinte(tr, p);
  return novaPos;
}

const emColunas = (editor: Editor) => chave.getState(editor.state)?.ativo === true;

/** O trecho do cursor nas colunas, com o lado (vídeo ou áudio); fora das colunas, ou na locação, null. */
export function ladoNoCursor(editor: Editor): Lado | null {
  if (!emColunas(editor)) return null;
  const { $from } = editor.state.selection;
  return $from.depth < 1 ? null : ladoDoNo($from.node(1));
}

/** O Enter nas colunas: desce a linha dentro da célula (o trecho novo fica do mesmo tipo, na mesma coluna). */
function enterNaCelula(editor: Editor): boolean {
  const { state } = editor;
  const { $from } = state.selection;
  if ($from.depth < 1 || !ladoDoNo($from.parent)) return false;
  const tr = state.tr.deleteSelection();
  const { tipo } = tipoDoNo($from.parent);
  tr.split(tr.selection.from, 1, [{ type: state.schema.nodes.paragraph, attrs: { ...$from.parent.attrs, tipo, confirmado: true, divisao: null, semPalpiteDeArte: null } }]);
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

/** A divisão nova no cursor ("Nova divisão aqui", Ctrl+Shift+Enter): no meio do trecho, ele se parte antes; o vídeo e
    o áudio começam juntos no trecho do cursor. */
export function novaDivisao(editor: Editor): boolean {
  if (!ladoNoCursor(editor)) return false;
  if (editor.state.selection.$from.parentOffset > 0) enterNaCelula(editor);
  const { $from } = editor.state.selection;
  const pos = $from.before(1);
  const onde = ondeEsta(editor.state.doc, pos);
  const tr = editor.state.tr;
  const novaPos = onde && partir(tr, onde.divisao, onde.altura);
  if (!novaPos) return true;
  tr.setSelection(TextSelection.create(tr.doc, novaPos.get(pos)! + 1 + $from.parentOffset));
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

/** O topo do trecho na grade, sem a animação do FLIP (o `transform` não conta no `offsetTop`). */
const topoNaGrade = (view: EditorView, el: HTMLElement) => view.dom.getBoundingClientRect().top + el.offsetTop - (el.offsetParent === view.dom ? 0 : view.dom.offsetTop);

/** O Alt+clique: no texto de um trecho, ele se parte no ponto clicado; no vão, a divisão se parte na altura do clique
    (embaixo dos trechos daquela altura, se o clique foi na metade de baixo deles). */
function divisaoNoClique(editor: Editor, e: MouseEvent): boolean {
  const { view } = editor;
  const p = (e.target as HTMLElement).closest?.('.texto-escrita > p');
  const ponto = view.posAtCoords({ left: e.clientX, top: e.clientY });
  if (p && ponto) {
    const r = document.createRange();
    r.selectNodeContents(p);
    if (e.clientY <= r.getBoundingClientRect().bottom + 2) {
      view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, ponto.pos)));
      view.focus();
      return novaDivisao(editor);
    }
  }
  // no vão: a divisão do último trecho que começa acima do clique, e a altura do mais baixo dela que começa acima
  let achado: { divisao: Divisao; altura: number; els: HTMLElement[] } | null = null;
  for (const divisao of divisoesDoDoc(view.state.doc))
    for (const lado of ['video', 'audio'] as const)
      divisao[lado].forEach((x, altura) => {
        const el = view.nodeDOM(x.pos) as HTMLElement | null;
        if (!el || topoNaGrade(view, el) > e.clientY + 1) return;
        if (!achado || achado.divisao !== divisao || altura > achado.altura) achado = { divisao, altura, els: [] };
      });
  if (!achado) return false;
  const { divisao, altura } = achado as { divisao: Divisao; altura: number };
  const naAltura = (['video', 'audio'] as const).flatMap((lado) => (divisao[lado][altura] ? [view.nodeDOM(divisao[lado][altura].pos) as HTMLElement] : []));
  const meio = Math.max(...naAltura.map((el) => topoNaGrade(view, el) + el.offsetHeight / 2));
  const tr = view.state.tr;
  if (partir(tr, divisao, altura + (e.clientY > meio ? 1 : 0))) view.dispatch(tr);
  view.focus();
  return true;
}

/** Insere o trecho novo no topo do `lado` da divisão (o vídeo abre a divisão e leva a marca dela; o áudio vem depois do
    último vídeo). Devolve a posição do trecho novo. */
function inserirNoTopo(tr: Transaction, divisao: Divisao, lado: Lado, novo: PMNode): number {
  if (lado === 'audio') {
    const ultimo = divisao.video.at(-1);
    const pos = ultimo ? ultimo.pos + ultimo.no.nodeSize : ini(divisao);
    tr.insert(pos, novo);
    return pos;
  }
  const p1 = primeiro(divisao);
  const pos = p1.pos;
  if (p1.no.attrs.divisao) {
    tr.setNodeMarkup(pos, undefined, { ...p1.no.attrs, divisao: null });
    tr.insert(pos, comDivisao(novo, true));
  } else tr.insert(pos, novo);
  return pos;
}

/** O que sai da origem quando o trecho muda de coluna: o trecho inteiro ou só um pedaço do texto dele. */
type Tirar = 'trecho' | { from: number; to: number };

/** O trecho novo do outro lado, na altura do trecho em `pos` (a divisão se parte ali: os dois começam juntos). Com
    `tirar`, a origem sai (o "Mover para"); com `celula`, o trecho novo fica na coluna até o cursor sair dele. */
function criarNoOutroLado(editor: Editor, pos: number, novo: (lado: Lado) => PMNode, { tirar, celula = false }: { tirar?: Tirar; celula?: boolean } = {}): number | null {
  const tr = editor.state.tr;
  if (tirar && tirar !== 'trecho') tr.delete(tirar.from, tirar.to);
  const onde = ondeEsta(tr.doc, pos);
  if (!onde) return null;
  const lado = outroLado(onde.lado);
  const aqui = (onde.altura > 0 ? partir(tr, onde.divisao, onde.altura)?.get(pos) : undefined) ?? pos;
  const depois = ondeEsta(tr.doc, aqui)!;
  const no = novo(lado);
  let em = inserirNoTopo(tr, depois.divisao, lado, no);
  if (tirar === 'trecho') {
    const origem = em <= aqui ? aqui + no.nodeSize : aqui;
    const velho = tr.doc.nodeAt(origem)!;
    tr.delete(origem, origem + velho.nodeSize);
    if (origem < em) em -= velho.nodeSize;
    const seguinte = tr.doc.nodeAt(origem);
    if (velho.attrs.divisao && ladoDoNo(seguinte)) tr.setNodeMarkup(origem, undefined, { ...seguinte!.attrs, divisao: true });
  }
  tr.setSelection(TextSelection.create(tr.doc, em + 1 + no.content.size));
  if (celula) tr.setMeta(chaveDaCelulaNova, { pos: em, coluna: lado } satisfies CelulaNova);
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
  return em;
}

/** O que o menu cruzado cria na outra coluna, na mesma linha ("No vídeo desta linha", "No áudio desta linha"). */
export interface NoOutroLado {
  id: string;
  nome: string;
  tipo: TipoDoTrecho;
}
export const NO_OUTRO_LADO: Record<Lado, readonly NoOutroLado[]> = {
  video: [
    { id: 'arte', nome: 'Arte', tipo: 'arte' },
    { id: 'edicao', nome: 'Edição', tipo: 'edicao' },
    { id: 'producao', nome: 'Produção', tipo: 'producao' },
    { id: 'timecode', nome: 'Timecode', tipo: 'edicao' },
    { id: 'arquivo', nome: 'Arquivo na rede', tipo: 'edicao' },
    { id: 'recado', nome: 'Recado', tipo: 'comentario' },
  ],
  audio: [
    { id: 'locucao', nome: 'Locução', tipo: 'locucao' },
    { id: 'sonora', nome: 'Sonora', tipo: 'sonora' },
    { id: 'trilha', nome: 'Trilha', tipo: 'trilha' },
    { id: 'locutor', nome: 'Para o locutor', tipo: 'locutor' },
  ],
};

/** O menu cruzado: cria o item na outra coluna, na altura do trecho do cursor; o Timecode e o Arquivo já vêm com a
    ficha para preencher. */
export function escreverNoOutroLado(editor: Editor, item: NoOutroLado): boolean {
  const { $from } = editor.state.selection;
  if (!ladoNoCursor(editor)) return false;
  const { paragraph } = editor.state.schema.nodes;
  const em = criarNoOutroLado(editor, $from.before(1), () => paragraph.create({ tipo: item.tipo, confirmado: true }));
  if (em === null) return false;
  const comando = COMANDOS_DA_BARRA.find((c) => c.id === item.id && !c.tipo);
  if (comando) aplicarComando(editor, comando, { from: em + 1, to: em + 1, q: '' });
  return true;
}

/** O texto selecionado no áudio (dentro de um trecho só), para a "Criar arte com este texto". */
export function selecaoNoAudio(editor: Editor): string | null {
  const s = editor.state.selection;
  if (s.empty || !emColunas(editor) || s.$from.parent !== s.$to.parent || ladoDoNo(s.$from.parent) !== 'audio') return null;
  const texto = editor.state.doc.textBetween(s.from, s.to, ' ').replace(/\s+/g, ' ').trim();
  return texto || null;
}

/** "Criar arte com este texto": um trecho de arte no vídeo, na altura do áudio selecionado, com o texto dele (o áudio
    fica como estava). */
export function criarArteDoAudio(editor: Editor): boolean {
  const texto = selecaoNoAudio(editor);
  if (!texto) return false;
  const { schema } = editor.state;
  return criarNoOutroLado(editor, editor.state.selection.$from.before(1), () => schema.nodes.paragraph.create({ tipo: 'arte', confirmado: true }, schema.text(texto))) !== null;
}

/** "Mover para o vídeo/áudio": o selecionado (ou o trecho inteiro) vai para a outra coluna, na mesma altura, com o tipo
    do palpite dela; o tipo fica para escolher até o cursor sair. */
export function moverParaAOutraColuna(editor: Editor): boolean {
  if (!ladoNoCursor(editor)) return false;
  const { selection, doc, schema } = editor.state;
  const pos = selection.$from.before(1);
  const inteiro = selection.empty || selection.$from.parent !== selection.$to.parent;
  const conteudo = inteiro ? doc.nodeAt(pos)!.content : selection.$from.parent.slice(selection.$from.parentOffset, selection.$to.parentOffset).content;
  const texto = conteudo.textBetween(0, conteudo.size, ' ');
  const tirar: Tirar = inteiro ? 'trecho' : { from: selection.from, to: selection.to };
  return criarNoOutroLado(editor, pos, (lado) => schema.nodes.paragraph.create({ tipo: palpiteNaColuna(palpiteDoTipo(texto), lado), confirmado: false }, conteudo), { tirar, celula: true }) !== null;
}

/** O clique na célula vazia: o cursor vai para lá, num trecho que nasce no alto dela, na coluna dela. Se a pessoa sai
    sem escrever, ele some. */
function escreverNaCelula(editor: Editor, cel: HTMLElement): boolean {
  const { view } = editor;
  const lado = cel.dataset.coluna as Lado;
  // a célula vem logo depois do último trecho da divisão dela
  const depois = view.posAtDOM(cel, 0);
  const divisao = divisoesDoDoc(view.state.doc).find((d) => fim(d) === depois);
  if (!divisao) return false;
  const tr = view.state.tr;
  const em = inserirNoTopo(tr, divisao, lado, view.state.schema.nodes.paragraph.create({ tipo: TIPOS_DA_CELULA[lado][0], confirmado: false }));
  tr.setSelection(TextSelection.create(tr.doc, em + 1))
    .setMeta(chaveDaCelulaNova, { pos: em, coluna: lado } satisfies CelulaNova)
    .setMeta('addToHistory', false);
  view.dispatch(tr);
  view.focus();
  return true;
}

/** A célula nova (#460): segue o trecho pelas transações; quando o cursor sai dele, o vazio some (e a divisão volta ao
    vizinho) e o escrito fica com o tipo da coluna, confirmado. */
const celulaNova = new Plugin<CelulaNova | null>({
  key: chaveDaCelulaNova,
  state: {
    init: () => null,
    apply: (tr, atual) => {
      const nova = tr.getMeta(chaveDaCelulaNova) as CelulaNova | null | undefined;
      if (nova !== undefined) return nova;
      if (!atual || !tr.docChanged) return atual;
      // pelo lado de dentro do parágrafo: a troca do tipo não conta como apagar
      const r = tr.mapping.mapResult(atual.pos + 1, -1);
      return r.deletedAcross ? null : { ...atual, pos: r.pos - 1 };
    },
  },
  props: {
    // com texto, a célula nova abre o espaço da escolha do tipo embaixo dela
    decorations: (state) => {
      const celula = chaveDaCelulaNova.getState(state);
      const no = celula && state.doc.nodeAt(celula.pos);
      if (!celula || no?.type.name !== 'paragraph' || !no.textContent.trim() || no.attrs.confirmado === true) return null;
      return DecorationSet.create(state.doc, [Decoration.node(celula.pos, celula.pos + no.nodeSize, { class: 'celula-nova' })]);
    },
  },
  appendTransaction: (_trs, _antes, state) => {
    const celula = chaveDaCelulaNova.getState(state);
    if (!celula) return null;
    const no = state.doc.nodeAt(celula.pos);
    const { $from } = state.selection;
    if (no?.type.name !== 'paragraph') return state.tr.setMeta(chaveDaCelulaNova, null);
    if ($from.depth >= 1 && $from.before(1) === celula.pos && no.attrs.confirmado !== true) return null;
    const tr = state.tr.setMeta(chaveDaCelulaNova, null).setMeta('addToHistory', false);
    if (no.attrs.confirmado === true) return tr;
    if (no.content.size) return tr.setNodeMarkup(celula.pos, undefined, { ...no.attrs, confirmado: true });
    tr.delete(celula.pos, celula.pos + no.nodeSize);
    const seguinte = tr.doc.nodeAt(celula.pos);
    if (no.attrs.divisao && ladoDoNo(seguinte)) tr.setNodeMarkup(celula.pos, undefined, { ...seguinte!.attrs, divisao: true });
    return tr;
  },
});

/** O tipo da célula nova e a coluna, para a escolha que abre embaixo dela. */
export const celulaNoCursor = (editor: Editor): CelulaNova | null => chaveDaCelulaNova.getState(editor.state) ?? null;

export const Colunas = Extension.create<{ inicial: Visao }>({
  name: 'colunasDaEscrita',
  // antes da `Escrita`: o Enter e o Ctrl+Shift+Enter nas colunas são daqui
  priority: 1100,
  // a visão em que a folha abre: o envio que a edição lê pela Pauta (#197) já abre nas colunas
  addOptions: () => ({ inicial: 'texto' as Visao }),
  addProseMirrorPlugins() {
    const inicial = this.options.inicial === 'colunas';
    const { editor } = this;
    return [
      celulaNova,
      new Plugin<Estado>({
        key: chave,
        state: {
          init: (_, state) => decorar(state, inicial),
          apply: (tr, antigo, _velho, novo) => {
            const meta = tr.getMeta(chave) as boolean | undefined;
            const ativo = meta ?? antigo.ativo;
            return meta !== undefined || (ativo && tr.docChanged) ? decorar(novo, ativo) : antigo;
          },
        },
        props: {
          decorations: (state) => chave.getState(state)?.decos,
          // a grade vale já na raiz do editor, no mesmo instante da troca (a medida do FLIP depende disso)
          attributes: (state): Record<string, string> => ({ 'data-visao': chave.getState(state)?.ativo ? 'colunas' : 'texto' }),
          handleKeyDown: (_view, e) => {
            if (!editor.isEditable || !emColunas(editor) || e.key !== 'Enter' || e.altKey || e.isComposing) return false;
            const mod = e.ctrlKey || e.metaKey;
            if (mod && e.shiftKey) return novaDivisao(editor);
            // o Enter do "/" é do menu
            if (mod || e.shiftKey || barraNoCursor(editor.state)) return false;
            return enterNaCelula(editor);
          },
          handleDOMEvents: {
            mousedown: (_view, e) => {
              if (!editor.isEditable || !emColunas(editor) || e.button !== 0) return false;
              const cel = (e.target as HTMLElement).closest?.<HTMLElement>('.celula-vazia');
              if (e.altKey && !e.ctrlKey && !e.metaKey) {
                e.preventDefault();
                return divisaoNoClique(editor, e);
              }
              if (!cel) return false;
              e.preventDefault();
              return escreverNaCelula(editor, cel);
            },
          },
        },
        // nas colunas, o trecho que muda de lugar enquanto se digita (ou chega da sala) anda até o lugar novo
        view: () => {
          let antes = new Map<HTMLElement, DOMRect>();
          let assinatura = '';
          return {
            update: (view) => {
              const st = chave.getState(view.state);
              if (!st?.ativo) {
                antes = new Map();
                assinatura = '';
                return;
              }
              if (assinatura && st.assinatura !== assinatura) animar(antes);
              assinatura = st.assinatura;
              antes = medir(view);
            },
          };
        },
      }),
    ];
  },
});
