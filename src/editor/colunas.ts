import { Extension, type Editor } from '@tiptap/core';
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import type { Node as PMNode } from '@tiptap/pm/model';
import { alturasDaPilha, colunaDoTipo, COMANDOS_DA_BARRA, gradeDasColunas, palpiteDoTipo, timecodesDoTrecho, type TipoDoTrecho } from '../modelo/trecho';
import { caminhoDoIcone } from '../ui/icones';
import { pluginDaSelecao, SelecaoDaColuna } from './selecaoDaColuna';
import { aplicarComando, barraNoCursor, chaveDaCelulaNova, palpiteNaColuna, TIPOS_DA_CELULA, tipoDoNo, type CelulaNova } from './escrita';
import { acharAncora, manterAncora } from './ancora';
import { textoNoEditor } from './textoDoParagrafo';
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
   cruzado escreve do outro lado, na mesma altura, e, na Folha, o TC da sonora aparece no vídeo da linha, na altura da
   linha da sonora em que ele está (na tela, ele fica inteiro na fala: B-S9, a auditoria de 22/12/2026).

   Dentro da divisão, cada lado é uma pilha de trechos, e cada trecho pode guardar um degrau (`degrau`): as alturas do
   outro lado que ele pula para começar ao lado do trecho que está ali. O menu cruzado, o "Mover para" e o clique numa
   altura vazia escrevem na altura certa sem partir a divisão; o que o menu cruzado cria fica ligado à origem (o
   `vinculo`), com a marca do elo nela. */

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
  const out: { pos: number; fim: number; no: PMNode; tipo: TipoDoTrecho; divisao: boolean; texto: string }[] = [];
  state.doc.forEach((no, pos) => {
    if (no.type.name === 'paragraph') out.push({ pos, fim: pos + no.nodeSize, no, tipo: tipoDoNo(no).tipo, divisao: no.attrs.divisao === true, texto: textoNoEditor(no) });
  });
  return out;
}

const celulaVazia = (linha: number, coluna: string, vao: number) => () => {
  const el = document.createElement('div');
  el.className = 'celula-vazia';
  el.dataset.coluna = coluna;
  el.style.gridRow = `${linha} / span ${vao}`;
  // a linha da grade também num atributo: o CSS que tira o fio da primeira linha não depende de como o navegador escreve o
  // style (19/12/2026, Jean: a linha dupla embaixo de Vídeo)
  el.dataset.linha = String(linha);
  el.contentEditable = 'false';
  el.title = coluna === 'video' ? 'Clique para escrever no vídeo desta linha' : 'Clique para escrever no áudio desta linha';
  return el;
};

/** O TC da sonora no vídeo da mesma linha: a ficha inteira (HH:MM:SS:FF), com a origem embaixo. Cada TC fica na altura
    da linha da sonora em que ele está (`alinharOsTcs`); o relógio que ficou na fala é o par dele (`data-par`). */
const tcNoVideo = (linha: number, vao: number, pos: number, tcs: ReturnType<typeof timecodesDoTrecho>) => () => {
  const el = document.createElement('div');
  el.className = 'tc-no-video';
  el.dataset.coluna = 'video';
  el.style.gridRow = `${linha} / span ${vao}`;
  // a linha da grade também num atributo: o CSS que tira o fio da primeira linha não depende de como o navegador escreve o
  // style (19/12/2026, Jean: a linha dupla embaixo de Vídeo)
  el.dataset.linha = String(linha);
  el.contentEditable = 'false';
  tcs.forEach((t, i) => {
    const linhaDoTc = document.createElement('span');
    linhaDoTc.className = 'tc-no-video-linha';
    const ficha = document.createElement('span');
    ficha.className = 'ficha-do-texto ficha-do-texto-timecode';
    ficha.dataset.tipoFicha = 'timecode';
    ficha.dataset.ficha = t.tc;
    ficha.dataset.par = `tc:${pos}:${i}`;
    ficha.textContent = t.tc;
    ficha.title = `TC ${t.tc}${t.origem ? ` · ${t.origem}` : ''} (a sonora ao lado, nesta altura)`;
    linhaDoTc.append(ficha);
    if (t.origem) {
      const origem = document.createElement('small');
      origem.textContent = t.origem;
      linhaDoTc.append(origem);
    }
    el.append(linhaDoTc);
  });
  return el;
};

const SVG = 'http://www.w3.org/2000/svg';
const NOME_DO_TIPO: Partial<Record<TipoDoTrecho, string>> = { arte: 'à arte', edicao: 'à edição', producao: 'à produção', comentario: 'ao recado', locucao: 'à locução', sonora: 'à sonora', trilha: 'à trilha', locutor: 'ao recado ao locutor' };

/** A marca do elo, no fim do trecho de onde o menu cruzado criou o outro: o clique leva ao trecho criado. */
const marcaDoElo = (vinculo: string, tipo: TipoDoTrecho) => () => {
  const el = document.createElement('span');
  el.className = 'marca-do-elo';
  el.dataset.par = vinculo;
  el.dataset.tipo = tipo;
  el.contentEditable = 'false';
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  const rotulo = `Ligado ${NOME_DO_TIPO[tipo] ?? 'a um trecho'} na coluna do ${colunaDoTipo(tipo) === 'video' ? 'vídeo' : 'áudio'}`;
  el.title = rotulo;
  el.setAttribute('aria-label', rotulo);
  const svg = document.createElementNS(SVG, 'svg');
  for (const [k, v] of Object.entries({ width: '13', height: '13', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2.2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  const traco = document.createElementNS(SVG, 'path');
  traco.setAttribute('d', caminhoDoIcone('elo'));
  svg.append(traco);
  el.append(svg);
  return el;
};

const degrauDo = (no: PMNode): number => (typeof no.attrs.degrau === 'number' && no.attrs.degrau > 0 ? no.attrs.degrau : 0);

function decorar(state: EditorState, ativo: boolean): Estado {
  if (!ativo) return { ativo, decos: DecorationSet.empty, assinatura: '' };
  const lista = trechos(state);
  const { lugares, vazios } = gradeDasColunas(
    lista.map((t) => t.tipo),
    lista.map((t) => t.divisao),
    lista.map((t) => degrauDo(t.no)),
  );
  // só o TC da sonora vai para o vídeo: o TC no meio de outro trecho (a indicação "[12:19 Porta…]") fica no texto
  const tcs = lista.map((t, i) => (lugares[i].coluna === 'audio' && t.tipo === 'sonora' ? timecodesDoTrecho(t.texto) : []));
  // as linhas da grade com o TC de uma sonora: o vídeo ali abre o lugar do TC (na Folha)
  const linhasComTc = new Set<number>();
  tcs.forEach((x, i) => {
    if (x.length) for (let k = 0; k < lugares[i].vao; k++) linhasComTc.add(lugares[i].linha + k);
  });
  // os vínculos que ainda têm os dois lados
  const criados = new Map<string, PMNode>();
  for (const t of lista) if (t.no.attrs.vinculo && !t.no.attrs.origemDoVinculo) criados.set(t.no.attrs.vinculo, t.no);
  const decos = lista.map((t, i) => {
    const l = lugares[i];
    const comTc = l.coluna === 'video' && Array.from({ length: l.vao }, (_, k) => l.linha + k).some((k) => linhasComTc.has(k));
    const par = t.no.attrs.vinculo && !t.no.attrs.origemDoVinculo && lista.some((o) => o.no.attrs.origemDoVinculo && o.no.attrs.vinculo === t.no.attrs.vinculo) ? { 'data-par': t.no.attrs.vinculo } : {};
    return Decoration.node(t.pos, t.fim, {
      'data-coluna': l.coluna,
      class: ['na-grade', l.abre ? 'abre' : '', l.fecha ? 'fecha' : '', comTc ? 'com-tc' : ''].filter(Boolean).join(' '),
      style: `grid-row: ${l.linha} / span ${l.vao}`,
      'data-linha': String(l.linha),
      ...par,
    });
  });
  for (const v of vazios)
    decos.push(Decoration.widget(lista[v.depoisDo].fim, celulaVazia(v.linha, v.coluna, v.vao), { side: 1, key: `vazio:${v.linha}:${v.coluna}:${v.vao}`, ignoreSelection: true }));
  lista.forEach((t, i) => {
    const l = lugares[i];
    const criado = t.no.attrs.origemDoVinculo ? criados.get(t.no.attrs.vinculo) : undefined;
    if (criado) decos.push(Decoration.widget(t.fim - 1, marcaDoElo(t.no.attrs.vinculo, tipoDoNo(criado).tipo), { side: 1, key: `elo:${t.no.attrs.vinculo}:${tipoDoNo(criado).tipo}`, ignoreSelection: true }));
    if (!tcs[i].length) return;
    const chave = `tc:${l.linha}:${l.vao}:${t.pos}:${tcs[i].map((x) => x.origem + x.tc).join(',')}`;
    decos.push(Decoration.widget(t.pos, tcNoVideo(l.linha, l.vao, t.pos, tcs[i]), { side: -1, key: chave, ignoreSelection: true }));
    // na fala fica só o relógio: o TC foi para o vídeo
    tcs[i].forEach((x, k) => decos.push(Decoration.inline(t.pos + 1 + x.ini, t.pos + 1 + x.fim, { class: 'tc-no-video-ja', 'data-par': `tc:${t.pos}:${k}` })));
  });
  return { ativo, decos: DecorationSet.create(state.doc, decos), assinatura: JSON.stringify([lugares, vazios]) };
}

/* ---------- o TC na altura da linha da sonora ---------- */

/**
 * Cada TC do vídeo na altura da linha da sonora em que ele está: o meio da ficha no meio do relógio que ficou na fala.
 * Medido sem as transformações (a troca de visão anima os trechos). Não passa por cima do rótulo do tipo do vídeo que
 * começa na mesma linha (desce para baixo dele) nem do TC de cima. Sem o relógio (o cursor na ficha), fica onde estava.
 */
export function alinharOsTcs(dom: HTMLElement) {
  const tcs = [...dom.querySelectorAll<HTMLElement>(':scope > .tc-no-video')];
  // fora da Folha, o TC fica só na fala (B-S9): nada a alinhar
  if (tcs[0] && !tcs[0].offsetParent) return;
  if (getComputedStyle(dom).display !== 'grid') {
    for (const w of tcs) for (const l of w.querySelectorAll<HTMLElement>(':scope > .tc-no-video-linha')) l.style.top = '';
    return;
  }
  // primeiro todas as medidas, depois todas as escritas: o navegador refaz o layout uma vez só
  const base = tcs[0]?.offsetParent;
  const topo = (el: HTMLElement) => {
    let y = 0;
    for (let e: Element | null = el; e instanceof HTMLElement && e !== base; e = e.offsetParent) y += e.offsetTop;
    return y;
  };
  const rotulos = tcs.length ? [...dom.querySelectorAll<HTMLElement>(':scope > p[data-coluna="video"]')].map((p) => topo(p) + parseFloat(getComputedStyle(p).paddingTop)) : [];
  const medidas = tcs.map((w) => ({
    topoDoTc: topo(w),
    linhas: [...w.querySelectorAll<HTMLElement>(':scope > .tc-no-video-linha')].flatMap((l) => {
      const ficha = l.firstElementChild as HTMLElement | null;
      const par = ficha?.dataset.par;
      const relogio = par ? dom.querySelector<HTMLElement>(`.tc-no-video-ja[data-par="${CSS.escape(par)}"]`) : null;
      if (!ficha || !relogio) return [];
      return [{ l, altura: l.offsetHeight, ficha: ficha.offsetHeight, meio: topo(relogio) + relogio.offsetHeight / 2 }];
    }),
  }));
  for (const { topoDoTc, linhas } of medidas) {
    let baixo = -Infinity;
    for (const { l, altura, ficha, meio: meioDoRelogio } of linhas) {
      let meio = meioDoRelogio - ficha / 2;
      // o rótulo do tipo do vídeo ocupa o alto da primeira linha dele
      const rotulo = rotulos.find((r) => meio + ficha > r - 2 && meio < r + ALTURA_DO_ROTULO + 2);
      if (rotulo !== undefined) meio = rotulo + ALTURA_DO_ROTULO + 4;
      const top = Math.round(Math.max(meio - topoDoTc, baixo + 4, 0));
      if (l.style.top !== `${top}px`) l.style.top = `${top}px`;
      baixo = top + altura;
    }
  }
}
/** A altura do rótulo do tipo na margem (`.tipo-na-margem`). */
const ALTURA_DO_ROTULO = 20;

/* ---------- o vínculo: acender os dois lados ---------- */

let parAceso: string | null = null;
/** Acende os dois lados de um vínculo (o elo e o trecho criado; o relógio da fala e o TC do vídeo): uma regra só, fora
    do editor, para não mexer nos nós do ProseMirror. */
export function acenderOPar(par: string | null) {
  if (par === parAceso) return;
  parAceso = par;
  let st = document.getElementById('par-aceso') as HTMLStyleElement | null;
  if (!st) {
    st = document.createElement('style');
    st.id = 'par-aceso';
    document.head.append(st);
  }
  const q = par ? CSS.escape(par) : '';
  st.textContent = par
    ? `.texto-escrita .marca-do-elo[data-par="${q}"] { color: var(--c); background: color-mix(in srgb, var(--c) 14%, transparent); opacity: 1; }
.texto-escrita .ficha-do-texto[data-par="${q}"], .texto-escrita .tc-no-video-ja[data-par="${q}"] { box-shadow: 0 0 0 2px color-mix(in srgb, var(--edicao) 45%, transparent); }
.folha-escrita .texto-escrita[data-visao='colunas'] > p.na-grade[data-par="${q}"][data-coluna] { background-color: color-mix(in srgb, var(--c) 8%, transparent); border-radius: 8px; }`
    : '';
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
  const blocos = [...view.dom.children].filter((el): el is HTMLElement => el instanceof HTMLElement);
  // o trecho do cursor, se está na tela; senão, o do meio da tela (o que se lê), não o do alto
  let doCursor: HTMLElement | null = null;
  try {
    const { node } = view.domAtPos(view.state.selection.from);
    const el = node instanceof HTMLElement ? node : node.parentElement;
    doCursor = blocos.find((b) => b === el || b.contains(el)) ?? null;
  } catch {
    // sem posição: o do meio
  }
  const ancora = acharAncora(blocos, { preferido: doCursor, noMeio: true });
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
    // a regra de `gruposDasColunas`: o vídeo depois do áudio entra no grupo que ainda não tem vídeo (P35)
    if (!atual || no.attrs.divisao === true || (lado === 'video' && atual.audio.length && atual.video.length)) out.push((atual = { video: [], audio: [] }));
    atual[lado].push({ no, pos });
  });
  return out;
}

/** As alturas (os degraus) de um lado da divisão. */
const alturas = (lista: readonly NoDaDivisao[]) => alturasDaPilha(lista.map((x) => degrauDo(x.no)));

/** A divisão do trecho em `pos`, o lado dele, o lugar dele na pilha do lado e a altura em que ele começa. */
function ondeEsta(doc: PMNode, pos: number): { divisao: Divisao; lado: Lado; k: number; altura: number } | null {
  for (const divisao of divisoesDoDoc(doc))
    for (const lado of ['video', 'audio'] as const) {
      const k = divisao[lado].findIndex((x) => x.pos === pos);
      if (k >= 0) return { divisao, lado, k, altura: alturas(divisao[lado])[k] };
    }
  return null;
}

const ini = (d: Divisao) => Math.min(...[...d.video, ...d.audio].map((x) => x.pos));
const fim = (d: Divisao) => Math.max(...[...d.video, ...d.audio].map((x) => x.pos + x.no.nodeSize));
const primeiro = (d: Divisao) => [...d.video, ...d.audio].sort((a, b) => a.pos - b.pos)[0];
/** O mesmo trecho com outra divisão e outro degrau (o texto fica igual). */
const comLugar = (no: PMNode, divisao: boolean, degrau: number) =>
  !!no.attrs.divisao === divisao && degrauDo(no) === degrau ? no : no.type.create({ ...no.attrs, divisao: divisao || null, degrau: degrau || null }, no.content, no.marks);

/**
 * P12 (teste de uso, 19/12/2026): nas Colunas, o Alt+Shift+↑ e ↓ movem a linha inteira (a divisão do cursor, com o vídeo
 * e o áudio) para antes da de cima ou depois da de baixo, num passo do desfazer. Cada divisão que muda de lugar abre com
 * a marca de divisão, para não se juntar à vizinha. Fora de uma divisão (um trecho de linha inteira), false.
 */
export function moverADivisao(editor: Editor, sentido: -1 | 1): boolean {
  const { state } = editor;
  const { $from, from, to } = state.selection;
  const pos = $from.depth >= 1 ? $from.before(1) : from;
  const ds = divisoesDoDoc(state.doc);
  const k = ds.findIndex((d) => pos >= ini(d) && pos < fim(d));
  if (k < 0) return false;
  const j = k + sentido;
  if (j < 0 || j >= ds.length) return true;
  const [a, b] = sentido < 0 ? [ds[j], ds[k]] : [ds[k], ds[j]];
  // só vizinhas de verdade (sem um trecho de linha inteira no meio)
  if (fim(a) !== ini(b)) return true;
  const nos = (d: Divisao) =>
    [...d.video, ...d.audio]
      .sort((x, y) => x.pos - y.pos)
      .map((x, i) => (i === 0 ? comLugar(x.no, true, degrauDo(x.no)) : x.no));
  const tr = state.tr.replaceWith(ini(a), fim(b), [...nos(b), ...nos(a)]);
  // a divisão de depois continua separada da que agora acaba antes dela
  const seguinte = tr.doc.resolve(fim(b)).nodeAfter;
  if (seguinte && ladoDoNo(seguinte) && !seguinte.attrs.divisao) tr.setNodeMarkup(fim(b), undefined, { ...seguinte.attrs, divisao: true });
  const desloca = sentido < 0 ? -(fim(a) - ini(a)) : fim(b) - ini(b);
  tr.setSelection(TextSelection.create(tr.doc, from + desloca, to + desloca)).scrollIntoView();
  editor.view.dispatch(tr);
  return true;
}

/** O vídeo logo depois de `pos` que se juntaria à divisão de cima (ela passou a acabar no vídeo) ganha a divisão. */
function guardarASeguinte(tr: Transaction, pos: number) {
  const seguinte = tr.doc.nodeAt(pos);
  const antes = tr.doc.resolve(pos).nodeBefore;
  if (ladoDoNo(seguinte) === 'video' && ladoDoNo(antes) === 'video' && !seguinte!.attrs.divisao) tr.setNodeMarkup(pos, undefined, { ...seguinte!.attrs, divisao: true });
}

/**
 * Parte a divisão na altura `altura`: o que começa nela ou abaixo, dos dois lados, vai para uma divisão nova, e o vídeo
 * e o áudio começam juntos ali (o degrau de quem desce conta do alto da divisão nova). Devolve onde cada trecho foi
 * parar, ou null quando não há o que partir (nada em cima ou nada embaixo).
 */
function partir(tr: Transaction, divisao: Divisao, altura: number): Map<number, number> | null {
  const dV = alturas(divisao.video);
  const dA = alturas(divisao.audio);
  const cima = [...divisao.video.filter((_, n) => dV[n] < altura), ...divisao.audio.filter((_, n) => dA[n] < altura)];
  const baixoV = divisao.video.map((x, n) => ({ x, d: dV[n] })).filter((y) => y.d >= altura);
  const baixoA = divisao.audio.map((x, n) => ({ x, d: dA[n] })).filter((y) => y.d >= altura);
  if (!cima.length || (!baixoV.length && !baixoA.length)) return null;
  const abria = primeiro(divisao).no.attrs.divisao === true;
  const desce = (lista: { x: NoDaDivisao; d: number }[], abre: boolean) => lista.map((y, n) => ({ x: y.x, no: n === 0 ? comLugar(y.x.no, abre, y.d - altura) : y.x.no }));
  const ordem = [...cima.map((x, i) => ({ x, no: i === 0 ? comLugar(x.no, abria, degrauDo(x.no)) : x.no })), ...desce(baixoV, true), ...desce(baixoA, !baixoV.length)];
  const de = ini(divisao);
  const novaPos = new Map<number, number>();
  let p = de;
  for (const o of ordem) {
    novaPos.set(o.x.pos, p);
    p += o.no.nodeSize;
  }
  tr.replaceWith(
    de,
    fim(divisao),
    ordem.map((o) => o.no),
  );
  guardarASeguinte(tr, p);
  return novaPos;
}

/**
 * Põe `novo` no lado `lado` da divisão, começando na altura `altura`, sem partir a divisão: se a altura já tem trecho
 * desse lado, ele entra logo depois dele. Os de baixo ficam na altura deles quando o degrau dá para isso. Devolve a
 * posição do trecho novo.
 */
function criarNaAltura(tr: Transaction, divisao: Divisao, lado: Lado, altura: number, novo: PMNode): number {
  const meus = divisao[lado];
  const d = alturas(meus);
  let i = -1;
  d.forEach((x, n) => x <= altura && (i = n));
  const alvo = i >= 0 && d[i] === altura ? altura + 1 : altura;
  const p1 = primeiro(divisao);
  const ultimoVideo = divisao.video.at(-1);
  const pos = i >= 0 ? meus[i].pos + meus[i].no.nodeSize : lado === 'video' || !ultimoVideo ? p1.pos : ultimoVideo.pos + ultimoVideo.no.nodeSize;
  const levaADivisao = pos === p1.pos && p1.no.attrs.divisao === true;
  const prox = meus[i + 1];
  // as trocas de atributo não mudam as posições: o de baixo guarda a altura, e a divisão passa para o trecho novo
  if (prox) tr.setNodeMarkup(prox.pos, undefined, { ...prox.no.attrs, degrau: Math.max(0, d[i + 1] - alvo - 1) || null, divisao: prox === p1 && levaADivisao ? null : prox.no.attrs.divisao });
  if (levaADivisao && prox !== p1) tr.setNodeMarkup(p1.pos, undefined, { ...p1.no.attrs, divisao: null });
  tr.insert(pos, novo.type.create({ ...novo.attrs, divisao: levaADivisao || null, degrau: alvo - (i >= 0 ? d[i] : -1) - 1 || null }, novo.content, novo.marks));
  return pos;
}

/**
 * Tira o trecho em `pos` sem mexer no lugar dos outros: o de baixo, do mesmo lado, herda a altura dele (o degrau dos
 * dois, mais um), e a divisão passa para o seguinte.
 */
function tirarDaPilha(tr: Transaction, pos: number) {
  const no = tr.doc.nodeAt(pos);
  if (!no) return;
  const onde = ondeEsta(tr.doc, pos);
  const prox = onde?.divisao[onde.lado][onde.k + 1];
  if (prox) tr.setNodeMarkup(prox.pos, undefined, { ...prox.no.attrs, degrau: degrauDo(prox.no) + degrauDo(no) + 1 });
  const abria = no.attrs.divisao === true || (!!onde && primeiro(onde.divisao).pos === pos && !!ladoDoNo(tr.doc.resolve(pos).nodeBefore));
  tr.delete(pos, pos + no.nodeSize);
  const seguinte = tr.doc.nodeAt(pos);
  if (abria && ladoDoNo(seguinte)) tr.setNodeMarkup(pos, undefined, { ...seguinte!.attrs, divisao: true });
}

/** Os trechos vazios (sem nada além de espaços) que saem ao mandar (P2 do teste de uso, 19/12/2026), num passo do
    desfazer. O único trecho de uma célula (ou do documento) fica: a coluna não existe sem ele. Devolve quantos saíram. */
export function tirarTrechosVazios(editor: Editor): number {
  const vazio = (no: PMNode) => no.type.name === 'paragraph' && !no.textContent.trim() && !no.content.content.some((f) => !f.isText);
  const saem: { pos: number }[] = [];
  // os filhos de cada bloco que não é trecho: o documento (começa em 0) e as células das colunas (em pos + 1)
  const olharOsFilhos = (pai: PMNode, inicio: number) => {
    const vazios: { pos: number }[] = [];
    pai.forEach((f, desloc) => vazio(f) && vazios.push({ pos: inicio + desloc }));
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
  // #610: nas Colunas, o de baixo guarda a altura e a divisão do que sai (`tirarDaPilha`)
  for (const v of saem.sort((x, y) => y.pos - x.pos)) tirarDaPilha(tr, v.pos);
  editor.view.dispatch(tr);
  return saem.length;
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
  // P11 (teste de uso, 19/12/2026): a linha nova leva o tipo da de cima só como palpite ("LOC?"), preso à coluna, e o
  // que se escreve refaz o palpite; o Tab confirma. Antes, nascia confirmada (a trilha virava SONORA, o GC, EDIÇÃO)
  // no meio do trecho, o resto é o mesmo texto e fica como estava
  const $c = tr.selection.$from;
  const novo = $c.parentOffset === $c.parent.content.size;
  tr.split(tr.selection.from, 1, [{ type: state.schema.nodes.paragraph, attrs: { ...$from.parent.attrs, tipo, confirmado: novo ? false : $from.parent.attrs.confirmado, coluna: novo ? ladoDoNo($from.parent) : $from.parent.attrs.coluna, divisao: null, degrau: null, vinculo: null, origemDoVinculo: null, semPalpiteDeArte: null } }]);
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

/** A altura do clique na divisão: a do trecho mais baixo, dos dois lados, que começa acima do clique. */
function alturaNoClique(view: EditorView, divisao: Divisao, y: number): number {
  let altura = 0;
  for (const lado of ['video', 'audio'] as const) {
    const d = alturas(divisao[lado]);
    divisao[lado].forEach((x, n) => {
      const el = view.nodeDOM(x.pos) as HTMLElement | null;
      if (el && topoNaGrade(view, el) <= y + 1) altura = Math.max(altura, d[n]);
    });
  }
  return altura;
}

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
  // no vão: a divisão do último trecho que começa acima do clique
  const divisao = divisoesDoDoc(view.state.doc)
    .filter((d) => [...d.video, ...d.audio].some((x) => {
      const el = view.nodeDOM(x.pos) as HTMLElement | null;
      return !!el && topoNaGrade(view, el) <= e.clientY + 1;
    }))
    .at(-1);
  if (!divisao) return false;
  const altura = alturaNoClique(view, divisao, e.clientY);
  const naAltura = (['video', 'audio'] as const).flatMap((lado) => {
    const d = alturas(divisao[lado]);
    return divisao[lado].filter((_, n) => d[n] === altura).map((x) => view.nodeDOM(x.pos) as HTMLElement);
  });
  const meio = Math.max(...naAltura.map((el) => topoNaGrade(view, el) + el.offsetHeight / 2));
  const tr = view.state.tr;
  if (partir(tr, divisao, altura + (naAltura.length && e.clientY > meio ? 1 : 0))) view.dispatch(tr);
  view.focus();
  return true;
}

/** O que sai da origem quando o trecho muda de coluna: o trecho inteiro ou só um pedaço do texto dele. */
type Tirar = 'trecho' | { from: number; to: number };
let vez = 0;
const novoVinculo = () => `elo-${Date.now().toString(36)}-${++vez}`;

/** O trecho novo do outro lado, na altura do trecho em `pos` (sem partir a divisão). Com `tirar`, a origem sai (o
    "Mover para"; o trecho que fica sem texto some); com `celula`, a escolha do tipo abre para o trecho novo; com
    `vinculo`, os dois ficam ligados (o menu cruzado). */
function criarNoOutroLado(editor: Editor, pos: number, novo: (lado: Lado) => PMNode, { tirar, celula = false, vinculo = false }: { tirar?: Tirar; celula?: boolean; vinculo?: boolean } = {}): number | null {
  const tr = editor.state.tr;
  if (tirar && tirar !== 'trecho') tr.delete(tirar.from, tirar.to);
  const onde = ondeEsta(tr.doc, pos);
  if (!onde) return null;
  const lado = outroLado(onde.lado);
  let no = novo(lado);
  if (vinculo) {
    const id = novoVinculo();
    tr.setNodeMarkup(pos, undefined, { ...tr.doc.nodeAt(pos)!.attrs, vinculo: id, origemDoVinculo: true });
    no = no.type.create({ ...no.attrs, vinculo: id }, no.content, no.marks);
  }
  const k0 = tr.steps.length;
  let em = criarNaAltura(tr, onde.divisao, lado, onde.altura, no);
  const origem = tr.mapping.slice(k0).map(pos, 1);
  const velho = tr.doc.nodeAt(origem);
  if (tirar === 'trecho' || (tirar && velho && !velho.textContent.trim())) {
    const k1 = tr.steps.length;
    tirarDaPilha(tr, origem);
    em = tr.mapping.slice(k1).map(em);
  }
  const criado = tr.doc.nodeAt(em)!;
  tr.setSelection(TextSelection.create(tr.doc, em + 1 + criado.content.size));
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
    { id: 'recado', nome: 'Design', tipo: 'comentario' },
  ],
  audio: [
    { id: 'locucao', nome: 'Locução', tipo: 'locucao' },
    { id: 'sonora', nome: 'Sonora', tipo: 'sonora' },
    { id: 'trilha', nome: 'Trilha', tipo: 'trilha' },
    { id: 'locutor', nome: 'Para o locutor', tipo: 'locutor' },
  ],
};

/** O menu cruzado: cria o item na outra coluna, na altura do trecho do cursor, ligado a ele; o Timecode e o Arquivo já
    vêm com a ficha para preencher. */
export function escreverNoOutroLado(editor: Editor, item: NoOutroLado): boolean {
  const { $from } = editor.state.selection;
  if (!ladoNoCursor(editor)) return false;
  const { paragraph } = editor.state.schema.nodes;
  const em = criarNoOutroLado(editor, $from.before(1), () => paragraph.create({ tipo: item.tipo, confirmado: true }), { vinculo: true });
  if (em === null) return false;
  const comando = COMANDOS_DA_BARRA.find((c) => c.id === item.id && !c.tipo);
  if (comando) aplicarComando(editor, comando, { from: em + 1, to: em + 1, q: '' });
  return true;
}

/** O clique no elo: o cursor vai para o fim do trecho criado do outro lado. */
function irAoPar(editor: Editor, par: string): boolean {
  let em = -1;
  editor.state.doc.forEach((no, pos) => {
    if (no.attrs.vinculo === par && !no.attrs.origemDoVinculo) em = pos + no.nodeSize - 1;
  });
  if (em < 0) return false;
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, em)).scrollIntoView());
  editor.view.focus();
  return true;
}

/** O texto selecionado no áudio (de um trecho, ou os pedaços da seleção presa à coluna) e o trecho onde ele começa,
    para o "Marcar como arte" no áudio (P35). */
export function selecaoNoAudio(editor: Editor): { texto: string; pos: number } | null {
  const s = editor.state.selection;
  if (s.empty || !emColunas(editor)) return null;
  const { $from } = s.ranges[0];
  if ($from.depth < 1 || ladoDoNo($from.parent) !== 'audio') return null;
  if (!(s instanceof SelecaoDaColuna) && (s.$to.depth < 1 || ladoDoNo(s.$to.parent) !== 'audio')) return null;
  const texto = (s instanceof SelecaoDaColuna ? s.texto() : editor.state.doc.textBetween(s.from, s.to, ' ', ' ')).replace(/\s+/g, ' ').trim();
  return texto ? { texto, pos: $from.before(1) } : null;
}

/** Parece letreiro (a sugestão "Criar arte no vídeo?"): curto, em caixa alta, ou com reticências no fim. */
export function pareceLetreiro(texto: string): boolean {
  const letras = texto.replace(/[^\p{L}]/gu, '');
  const caixaAlta = letras.length >= 3 && letras === letras.toLocaleUpperCase('pt-BR');
  return (texto.length <= 48 && texto.split(/\s+/).length <= 7) || caixaAlta || /(\.\.\.|…)\s*$/.test(texto);
}

/** O "Marcar como arte" no áudio (P35; antes, "Criar arte com este texto"): um trecho de arte no vídeo, na altura do áudio selecionado, com o texto dele (o áudio
    fica como estava). */
export function criarArteDoAudio(editor: Editor): boolean {
  const sel = selecaoNoAudio(editor);
  if (!sel) return false;
  const { schema } = editor.state;
  return criarNoOutroLado(editor, sel.pos, () => schema.nodes.paragraph.create({ tipo: 'arte', confirmado: true }, schema.text(sel.texto))) !== null;
}

/** "Mover para o vídeo/áudio": o selecionado (ou o trecho inteiro) vai para a outra coluna, na mesma altura, com o
    palpite do tipo preso a ela (o "?" fica até alguém confirmar); a escolha do tipo abre enquanto o cursor está nele. */
export function moverParaAOutraColuna(editor: Editor): boolean {
  if (!ladoNoCursor(editor)) return false;
  const { selection, doc, schema } = editor.state;
  const pos = selection.$from.before(1);
  const inteiro = selection.empty || selection.$from.parent !== selection.$to.parent;
  const conteudo = inteiro ? doc.nodeAt(pos)!.content : selection.$from.parent.slice(selection.$from.parentOffset, selection.$to.parentOffset).content;
  const texto = conteudo.textBetween(0, conteudo.size, ' ');
  const tirar: Tirar = inteiro ? 'trecho' : { from: selection.from, to: selection.to };
  return criarNoOutroLado(editor, pos, (lado) => schema.nodes.paragraph.create({ tipo: palpiteNaColuna(palpiteDoTipo(texto), lado), confirmado: false, coluna: lado }, conteudo), { tirar, celula: true }) !== null;
}

/** Escreve na altura `altura` do lado `lado` da divisão: o cursor vai para um trecho que nasce ali, com o palpite preso
    à coluna. Se a pessoa sai sem escrever, ele some e os outros voltam ao lugar. */
function escreverNaAltura(editor: Editor, divisao: Divisao, lado: Lado, altura: number): boolean {
  const { view } = editor;
  const tr = view.state.tr;
  const em = criarNaAltura(tr, divisao, lado, altura, view.state.schema.nodes.paragraph.create({ tipo: TIPOS_DA_CELULA[lado][0], confirmado: false, coluna: lado }));
  // no desfazer, como qualquer trecho novo: o Ctrl+Z tira o escrito e a célula (e devolve a altura do de baixo)
  tr.setSelection(TextSelection.create(tr.doc, em + 1)).setMeta(chaveDaCelulaNova, { pos: em, coluna: lado } satisfies CelulaNova);
  view.dispatch(tr);
  view.focus();
  return true;
}

/** O clique na célula vazia: o trecho nasce na altura do clique, na coluna dela. */
function escreverNaCelula(editor: Editor, cel: HTMLElement, y: number): boolean {
  const { view } = editor;
  // a célula vem logo depois do último trecho da divisão dela
  const depois = view.posAtDOM(cel, 0);
  const divisao = divisoesDoDoc(view.state.doc).find((d) => fim(d) === depois);
  if (!divisao) return false;
  return escreverNaAltura(editor, divisao, cel.dataset.coluna as Lado, alturaNoClique(view, divisao, y));
}

/** O clique no vão de um trecho alto, bem abaixo do texto dele e ao lado de um trecho do outro lado que começa mais
    embaixo: o trecho novo nasce ali, na altura daquele. */
function escreverNoVao(editor: Editor, p: HTMLElement, y: number): boolean {
  const { view } = editor;
  const r = document.createRange();
  r.selectNodeContents(p);
  if (y < r.getBoundingClientRect().bottom + 8) return false;
  const onde = ondeEsta(view.state.doc, view.posAtDOM(p, 0) - 1);
  if (!onde) return false;
  const altura = alturaNoClique(view, onde.divisao, y);
  if (altura <= onde.altura) return false;
  return escreverNaAltura(editor, onde.divisao, onde.lado, altura);
}

/** A célula nova (#460): segue o trecho pelas transações; quando o cursor sai dele, o vazio some (e os outros voltam à
    altura de antes) e o escrito fica como está: o tipo em palpite, com o "?", preso à coluna. */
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
    if (no.attrs.confirmado === true || no.content.size) return tr;
    tirarDaPilha(tr, celula.pos);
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
      pluginDaSelecao(() => emColunas(editor)),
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
            // P35 (teste de uso, 20/12/2026): o Ctrl+U no áudio das colunas copia o selecionado para uma arte no vídeo, ao
            // lado, e o áudio fica igual (o "Marcar como arte" do menu faz o mesmo)
            if (editor.isEditable && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'u' && selecaoNoAudio(editor)) {
              e.preventDefault();
              return criarArteDoAudio(editor);
            }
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
              if (cel) {
                e.preventDefault();
                return escreverNaCelula(editor, cel, e.clientY);
              }
              const elo = (e.target as HTMLElement).closest?.<HTMLElement>('.marca-do-elo');
              if (elo) {
                e.preventDefault();
                return irAoPar(editor, elo.dataset.par!);
              }
              const p = (e.target as HTMLElement).closest?.<HTMLElement>('.texto-escrita > p.na-grade');
              if (p && escreverNoVao(editor, p, e.clientY)) {
                e.preventDefault();
                return true;
              }
              return false;
            },
            // passar sobre o elo, o trecho ligado, o relógio da fala ou o TC acende os dois lados
            mouseover: (_view, e) => {
              const el = (e.target as HTMLElement).closest?.<HTMLElement>('[data-par]');
              acenderOPar(el?.dataset.par ?? null);
              return false;
            },
            mouseleave: () => {
              acenderOPar(null);
              return false;
            },
            keydown: (_view, e) => {
              const elo = (e.target as HTMLElement).closest?.<HTMLElement>('.marca-do-elo');
              if (!elo || (e.key !== 'Enter' && e.key !== ' ')) return false;
              e.preventDefault();
              return irAoPar(editor, elo.dataset.par!);
            },
          },
        },
        // nas colunas, o trecho que muda de lugar enquanto se digita (ou chega da sala) anda até o lugar novo
        view: () => {
          let antes = new Map<HTMLElement, DOMRect>();
          let assinatura = '';
          // o TC acompanha a linha da sonora também quando a largura muda (a quebra das linhas muda)
          const tamanho = typeof ResizeObserver === 'function' ? new ResizeObserver(() => alinharOsTcs(editor.view.dom)) : null;
          return {
            update: (view, anterior) => {
              const st = chave.getState(view.state);
              if (!st?.ativo) {
                antes = new Map();
                assinatura = '';
                tamanho?.disconnect();
                return;
              }
              if (assinatura && st.assinatura !== assinatura) animar(antes);
              assinatura = st.assinatura;
              antes = medir(view);
              // só a seleção andou: os TCs ficam onde estão (a largura que muda é com o ResizeObserver)
              if (view.state.doc !== anterior.doc || st !== chave.getState(anterior)) alinharOsTcs(view.dom);
              tamanho?.observe(view.dom);
            },
            destroy: () => {
              tamanho?.disconnect();
              acenderOPar(null);
            },
          };
        },
      }),
    ];
  },
});
