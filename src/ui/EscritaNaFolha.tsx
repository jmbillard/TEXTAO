import { useCliqueNoVazio } from './cliqueNoVazio';
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type MouseEvent as EventoDoMouse, type MutableRefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/core';
import type { NoJSON } from '../modelo/tipos';
import { TextSelection } from '@tiptap/pm/state';
import type { Slice } from '@tiptap/pm/model';
import { moverOTrecho } from '../editor/moverOTrecho';
import { celulaNoCursor, criarArteDoAudio, escreverNoOutroLado, ladoNoCursor, moverParaAOutraColuna, NO_OUTRO_LADO, novaDivisao, pareceLetreiro, selecaoNoAudio } from '../editor/colunas';
import { SelecaoDaColuna } from '../editor/selecaoDaColuna';
import { abrirBarraNoCursor, aceitarPalpiteDeArte, aplicarComando, TIPOS_DA_CELULA, palpiteDeArteEm, programaDaEscrita, recusarPalpiteDeArte, arteNoSelecionadoOuNoTrecho, barraNoCursor, darTipoNaSelecao, darTipoNoCursor, definirTipo, tipoDoNo, trechoNoCursor, trechosDaSelecao, type PonteDaEscrita } from '../editor/escrita';
import { listarMarcas, marcaEm } from '../editor/extensoes';
import { CICLO_DOS_TIPOS, COMANDO_DO_COMENTARIO, COMANDOS_DA_BARRA, comandosQueBatem, ESCOLHAS_DO_COMENTARIO, type EscolhaDoComentario, nomeDoArquivo, SOBRE_O_TIPO, type ComandoDaBarra, type FichaNoTexto, type TipoDoTrecho, timecodesDoTrecho } from '../modelo/trecho';
import { Icone, Selo, type NomeIcone } from './icones';
import { MenuDeContexto, type ItemDoMenu } from './MenuDeContexto';
import { SugestoesEmBotoes } from './pecas';
import { PopoverMarca } from './TelaEditor';
import { ATALHO_DE_COMENTAR, atalho, copiarTexto, ehMac, semMovimento } from './util';
import { ImagemEmTelaCheia } from './ImagemEmTelaCheia';
import { arquivosDoRoteiro, caminhoNaTela } from '../modelo/materialDoRoteiro';
import { EVENTO_DA_ORIGEM_DO_TC } from '../modelo/arquivoAdicionado';
import { chaveDoTcSemArquivo } from '../editor/tcSemArquivo';
import { usePeDaTela, useTecladoNaTela } from './tecladoNaTela';

/* Escrever na folha (#190, spec #186): o que a folha de escrita mostra por cima do editor. A margem dos tipos à
   esquerda (o rótulo de cada trecho, com o "?" do palpite, que se troca no clique ou no Tab), o menu do "/", o balão
   das fichas (timecode e arquivo, com o copiar) e o balão da arte (o mesmo `PopoverMarca` da revisão). A lista das
   artes mora no `LadoDaEscrita` e o rodapé no `RodapeDaEscrita`. O teclado e o texto ficam na extensão `Escrita`
   (`editor/escrita.ts`); esta tela fala com ela pela ponte. */

/** O ícone de cada tipo do trecho e de cada comando do "/". */
export const ICONE_DO_TIPO: Record<TipoDoTrecho, NomeIcone> = {
  locucao: 'fala',
  arte: 'arte',
  sonora: 'aspas',
  edicao: 'edicao',
  trilha: 'sonoplastia',
  locutor: 'locutor',
  producao: 'producao',
  locacao: 'pino',
  comentario: 'recado',
  texto: 'texto',
};
const ICONE_DA_FICHA: Record<string, NomeIcone> = { timecode: 'timecode', arquivo: 'pasta', comentario: 'comentario' };
const iconeDoComando = (c: ComandoDaBarra): NomeIcone => (c.tipo ? ICONE_DO_TIPO[c.tipo] : (ICONE_DA_FICHA[c.id] ?? 'arquivo'));

/** Redesenha a cada mudança do editor (o texto, a seleção). */
export function useVersaoDoEditor(editor: Editor | null) {
  const [versao, mudar] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!editor) return;
    editor.on('transaction', mudar);
    return () => void editor.off('transaction', mudar);
  }, [editor]);
  return versao;
}

/** Onde um ponto da tela fica dentro da folha (o corpo, que é a referência dos balões). */
const naFolha = (corpo: HTMLElement | null, x: number, y: number) => {
  const r = corpo?.getBoundingClientRect();
  return r ? { x: x - r.left, y: y - r.top } : { x, y };
};

/* ---------- a margem dos tipos ---------- */

interface TrechoNaMargem {
  chave: number;
  pos: number;
  tipo: TipoDoTrecho;
  confirmado: boolean;
  top: number;
  /** nas colunas (#193), o rótulo fica no começo do trecho, na coluna dele; no texto, na margem (0) */
  left: number;
  vazio: boolean;
}

/** A identidade de cada trecho na margem: o elemento do parágrafo, que o editor mantém enquanto o trecho existe. Assim,
    o rótulo do trecho que desce (um Enter acima dele) desliza junto, e só o do trecho novo aparece. */
let proximaChave = 1;
const CHAVES = new WeakMap<Element, number>();
const chaveDe = (el: Element) => {
  let k = CHAVES.get(el);
  if (!k) CHAVES.set(el, (k = proximaChave++));
  return k;
};

/** Onde o elemento fica dentro do corpo pelo lugar dele na página, sem a animação do momento (o FLIP das colunas move
    o trecho com `transform`; o rótulo vai direto ao lugar final e desliza na transição dele). */
function noCorpo(el: HTMLElement, corpo: HTMLElement): { x: number; y: number } {
  let x = 0;
  let y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== corpo) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  if (n === corpo) return { x, y };
  const r = el.getBoundingClientRect();
  const b = corpo.getBoundingClientRect();
  return { x: r.left - b.left, y: r.top - b.top };
}

function trechosNaMargem(editor: Editor, corpo: HTMLElement): TrechoNaMargem[] {
  const out: TrechoNaMargem[] = [];
  editor.state.doc.forEach((no, pos) => {
    if (no.type.name !== 'paragraph') return;
    const el = editor.view.nodeDOM(pos);
    if (!(el instanceof HTMLElement)) return;
    const onde = noCorpo(el, corpo);
    const estilo = getComputedStyle(el);
    const linha = parseFloat(estilo.lineHeight) || 28;
    // o rótulo (20 px) no meio da primeira linha do trecho
    const top = onde.y + (parseFloat(estilo.paddingTop) || 0) + (linha - 20) / 2;
    // nas colunas (#193), o trecho tem a coluna dele (a decoração `data-coluna`): o rótulo vai junto
    const left = el.dataset.coluna ? Math.round(onde.x) : 0;
    out.push({ chave: chaveDe(el), pos, ...tipoDoNo(no), top: Math.round(top), left, vazio: !no.textContent.trim() });
  });
  return out;
}

function MargemDosTipos({ editor, escreve, palpites, abrir, aberto }: { editor: Editor; escreve: boolean; palpites: boolean; abrir: (t: TrechoNaMargem, el: HTMLElement) => void; aberto: number | null }) {
  const versao = useVersaoDoEditor(editor);
  const [trechos, setTrechos] = useState<TrechoNaMargem[]>([]);
  const [medida, remedir] = useReducer((n: number) => n + 1, 0);
  const corpo = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    corpo.current = editor.view.dom.closest('.folha-escrita-corpo');
    if (!corpo.current) return;
    const novos = trechosNaMargem(editor, corpo.current);
    setTrechos((velhos) => (JSON.stringify(velhos) === JSON.stringify(novos) ? velhos : novos));
  }, [editor, versao, medida]);
  // a largura muda a quebra das linhas: a margem acompanha
  useEffect(() => {
    const ro = new ResizeObserver(remedir);
    ro.observe(editor.view.dom);
    void document.fonts?.ready.then(remedir);
    return () => ro.disconnect();
  }, [editor]);
  const noCursor = trechoNoCursor(editor.state)?.pos;
  return (
    <div className="margem-dos-tipos" aria-label="O tipo de cada trecho">
      {/* o último aprovado (a edição, #460) não tem palpite: o tipo vale como está */}
      {(palpites ? trechos : trechos.map((x) => ({ ...x, confirmado: true }))).map((t) => {
        const sobre = SOBRE_O_TIPO[t.tipo];
        // P41 (teste de uso, 19/12/2026): "Texto sem tipo, adivinhado pelo texto" dizia duas coisas opostas
        const dica = !escreve
          ? sobre.nome
          : t.confirmado
            ? `${sobre.nome}. Clique para trocar (ou Tab no trecho)`
            : t.tipo === 'texto'
              ? 'Tipo ainda não escolhido. Clique para escolher (ou Tab)'
              : `Parece ${sobre.nome.toLowerCase()}. Tab confirma`;
        return (
          <button
            key={t.chave}
            type="button"
            className={`tipo-na-margem${t.confirmado ? '' : ' palpite'}${t.pos === noCursor ? ' no-cursor' : ''}${t.vazio && t.tipo === 'texto' && !t.confirmado ? ' vazio' : ''}`}
            data-tipo={t.tipo}
            data-pos={t.pos}
            style={{ transform: `translate(${t.left}px, ${t.top}px)` }}
            disabled={!escreve}
            aria-haspopup="menu"
            aria-expanded={aberto === t.pos}
            aria-label={`Tipo do trecho: ${dica}`}
            title={dica}
            // o clique não tira o cursor do texto
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => abrir(t, e.currentTarget)}
          >
            {/* a troca do tipo reescreve o rótulo (o que muda é a chave de dentro) */}
            <span key={`${t.tipo}:${t.confirmado}`} className="tipo-na-margem-nome">
              {sobre.rotulo}
              {/* o "texto" não é palpite de nada: sem o "?" */}
              {!t.confirmado && t.tipo !== 'texto' && <i aria-hidden="true">?</i>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** O menu do tipo, aberto no clique da margem: os tipos na ordem do Tab, com os números, e a volta ao palpite. */
function MenuDoTipo({ editor, pos, ancora, fechar }: { editor: Editor; pos: number; ancora: DOMRect; fechar: () => void }) {
  // P10 (teste de uso, 19/12/2026): no corpo da página, por cima de tudo (antes, a lista Tempo de trás pegava o clique);
  // abre para cima quando não cabe embaixo e nunca passa da altura da janela (rola por dentro)
  const eu = useRef<HTMLDivElement>(null);
  const [lugar, setLugar] = useState<{ top: number; maxHeight: number } | null>(null);
  useLayoutEffect(() => {
    const h = eu.current?.scrollHeight ?? 0;
    const embaixo = innerHeight - ancora.bottom - 12;
    const emCima = ancora.top - 12;
    if (h <= embaixo || embaixo >= emCima) setLugar({ top: ancora.bottom + 6, maxHeight: embaixo });
    else setLugar({ top: Math.max(8, ancora.top - 6 - Math.min(h, emCima)), maxHeight: emCima });
  }, [ancora]);
  const no = editor.state.doc.nodeAt(pos);
  const atual = no ? tipoDoNo(no) : null;
  const [ativo, setAtivo] = useState(() => Math.max(0, CICLO_DOS_TIPOS.indexOf(atual?.tipo ?? 'texto')));
  const escolher = useCallback(
    (tipo: TipoDoTrecho | null) => {
      definirTipo(editor, pos, tipo, tipo !== null);
      fechar();
      editor.commands.focus();
    },
    [editor, pos, fechar],
  );
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const n = CICLO_DOS_TIPOS.length;
      if (/^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        return escolher(CICLO_DOS_TIPOS[(Number(e.key) + n - 1) % n]);
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setAtivo((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + n) % n);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        escolher(CICLO_DOS_TIPOS[ativo]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        fechar();
        editor.commands.focus();
      }
    };
    // antes do editor: as teclas são do menu enquanto ele está aberto
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [ativo, escolher, fechar, editor]);
  if (!atual) return null;
  return (
    createPortal(
    <div ref={eu} className="menu menu-do-tipo menu-do-tipo-solto" role="menu" aria-label="Tipo do trecho" style={{ left: Math.max(8, Math.min(ancora.left, innerWidth - 260)), top: lugar?.top ?? ancora.bottom + 6, maxHeight: lugar?.maxHeight, visibility: lugar ? undefined : 'hidden' }} onMouseDown={(e) => e.preventDefault()}>
      <div className="menu-cab-escrita">
        <span>Tipo do trecho</span>
        <span>{atual.confirmado ? 'escolhido' : 'adivinhado'}</span>
      </div>
      {CICLO_DOS_TIPOS.map((t, i) => (
        <button
          key={t}
          type="button"
          role="menuitemradio"
          aria-checked={atual.tipo === t && atual.confirmado}
          className={`menu-item${i === ativo ? ' ativo' : ''}`}
          data-tipo={t}
          onMouseEnter={() => setAtivo(i)}
          onClick={() => escolher(t)}
        >
          <Selo nome={ICONE_DO_TIPO[t]} />
          <span className="menu-texto">
            <strong>{SOBRE_O_TIPO[t].nome}</strong>
          </span>
          {atual.tipo === t && <span className="menu-sugerido">{atual.confirmado ? 'agora' : 'palpite'}</span>}
          <kbd className="menu-atalho">{(i + 1) % 10}</kbd>
        </button>
      ))}
      {atual.confirmado && (
        <>
          <div className="menu-sep" />
          <button type="button" role="menuitem" className="menu-item" onClick={() => escolher(null)}>
            <Selo nome="lapis" />
            <span className="menu-texto">
              <strong>Deixar o PROMeiro adivinhar</strong>
              <small>volta ao palpite pelo texto, com o “?”</small>
            </span>
          </button>
        </>
      )}
    </div>,
    document.body,
  )
  );
}

/* ---------- o menu do "/" ---------- */

/** O que se digitou marcado no nome do comando (o começo que bate). */
function Marcado({ texto, q }: { texto: string; q: string }) {
  const n = q.length;
  const bate = n && texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().startsWith(q.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase());
  // num span só: dentro da coluna do item, a parte que bate e o resto ficam na mesma linha
  return bate ? (
    <span>
      <mark>{texto.slice(0, n)}</mark>
      {texto.slice(n)}
    </span>
  ) : (
    <>{texto}</>
  );
}

/** A altura que o menu do "/" pode tomar, para ver se cabe embaixo do cursor. */
const ALTURA_DO_MENU = 320;

/** Os grupos do menu do "/": os tipos, as fichas e o recado e, no fim, sem título, o texto sem tipo. */
const grupoDoComando = (c: ComandoDaBarra) => (c.id === 'texto' ? 'fim' : c.tipo ? 'tipo' : 'texto');
const TITULO_DO_GRUPO: Record<string, string | undefined> = { tipo: 'Tipo do trecho', texto: 'No texto' };

/** O menu do "/" (#460): a mesma peça do menu de contexto, como lista. A busca à vista no topo, os grupos com título
    (sem título quando filtra), uma linha por comando com o "/id" na ponta e, no pé, a dica do ativo e as teclas. */
function MenuDaBarra({ q, lista, ativo, x, y, acima, alturaMaxima, escolher, apontar }: { q: string; lista: ComandoDaBarra[]; ativo: number; x: number; y: number; acima?: boolean; alturaMaxima?: number; escolher: (c: ComandoDaBarra) => void; apontar: (i: number) => void }) {
  let anterior: string | null = null;
  const itens: ItemDoMenu[] = lista.map((c) => {
    const grupo = grupoDoComando(c);
    const abre = !q && grupo !== anterior;
    const separar = abre && anterior !== null;
    anterior = grupo;
    return {
      nome: c.nome,
      texto: <Marcado texto={c.nome} q={q} />,
      icone: iconeDoComando(c),
      tipo: c.tipo ?? 'ficha',
      dica: c.dica,
      atalho: c.id === COMANDO_DO_COMENTARIO.id ? <Icone nome="direita" tam={14} traco={1.9} /> : <code>/{c.id}</code>,
      separar,
      grupo: abre ? TITULO_DO_GRUPO[grupo] : undefined,
      dados: { 'data-comando': c.id },
      fazer: () => escolher(c),
    };
  });
  const atual = lista[ativo];
  return (
    <MenuDeContexto
      x={x}
      y={y}
      rotulo="Comandos"
      itens={itens}
      ativo={ativo}
      apontar={apontar}
      ladrilho
      alturaMaxima={alturaMaxima}
      classe={`menu-da-barra${acima ? ' acima' : ''}`}
      topo={
        <div className="menu-busca">
          <Icone nome="lupa" tam={15} traco={1.9} />
          <b>/{q}</b>
          <small>{q ? `${lista.length} de ${COMANDOS_DA_BARRA.length}` : 'digite para filtrar'}</small>
        </div>
      }
      pe={
        atual && (
          <div className="menu-pe">
            <span>{atual.dica}</span>
            <kbd>↑↓ · Enter · Esc</kbd>
          </div>
        )
      }
    />
  );
}

/* ---------- o menu da folha (o clique direito, #460) ---------- */

/** O evento com que a barra da seleção do celular abre o menu da folha (o "mais"), no ponto dado. */
export const ABRIR_O_MENU_DA_FOLHA = 'abrir-menu-da-folha';

const SEM_SELECAO = 'Selecione o texto antes';

/** O nome curto de cada tipo, na grade do menu da folha (a variante B do protótipo). */
const NOME_CURTO: Record<TipoDoTrecho, string> = { locucao: 'Locução', arte: 'Arte', sonora: 'Sonora', edicao: 'Edição', trilha: 'Trilha', locutor: 'Locutor', producao: 'Produção', locacao: 'Locação', comentario: 'Design', texto: 'Sem tipo' };

/** O último copiado ou recortado na folha, guardado no app: o colar do menu usa ele quando o navegador não deixa ler a
    área de transferência (ou quando ela ainda tem o mesmo texto). */
let prancheta: { texto: string; pedaco: Slice | null } = { texto: '', pedaco: null };
const guardarNaPrancheta = (editor: Editor) => {
  const sel = editor.state.selection;
  if (sel.empty) return;
  // a seleção presa a uma coluna guarda só os pedaços dela (o vídeo ou o áudio), não o que fica entre eles
  if (sel instanceof SelecaoDaColuna) prancheta = { texto: sel.texto(), pedaco: sel.content() };
  else prancheta = { texto: editor.state.doc.textBetween(sel.from, sel.to, '\n', '\n'), pedaco: editor.state.doc.slice(sel.from, sel.to) };
};

/** Cola como se fosse o Ctrl+V: com a formatação (o HTML) ou só o texto. Sem a área de transferência, a prancheta. */
async function colar(editor: Editor, soOTexto: boolean) {
  try {
    if (!soOTexto && navigator.clipboard.read) {
      for (const item of await navigator.clipboard.read()) {
        if (!item.types.includes('text/html')) continue;
        const html = await (await item.getType('text/html')).text();
        const texto = item.types.includes('text/plain') ? await (await item.getType('text/plain')).text() : '';
        if (!prancheta.pedaco || texto !== prancheta.texto) return void editor.view.pasteHTML(html);
      }
    }
    const texto = await navigator.clipboard.readText();
    if (texto && texto !== prancheta.texto) return void editor.view.pasteText(texto);
  } catch {
    // sem permissão de ler a área de transferência: vale o que foi copiado aqui
  }
  if (!prancheta.texto) return;
  if (soOTexto || !prancheta.pedaco) editor.view.pasteText(prancheta.texto);
  else editor.view.dispatch(editor.state.tr.replaceSelection(prancheta.pedaco).scrollIntoView());
}

/**
 * O menu do PROMeiro no lugar do menu do navegador, no clique direito na folha (e no "mais" da barra da seleção): o
 * recortar, copiar e colar; o que se marca no selecionado (ou no texto, sem seleção); o tipo dos trechos que a seleção
 * toca, um tipo por linha, com a linha que diz o que ele faz; e o selecionar tudo.
 */
function MenuDaFolha({ editor, x, y, yEmbaixo, paraCima, toque, fechar, comentar }: { editor: Editor; x: number; y: number; yEmbaixo?: number; paraCima?: boolean; toque?: boolean; fechar: () => void; comentar: () => void }) {
  const { selection, doc } = editor.state;
  const sel = !selection.empty && doc.textBetween(selection.from, selection.to, ' ').trim().length > 0;
  const trechos = trechosDaSelecao(editor.state);
  const tipos = [...new Set(trechos.map((t) => tipoDoNo(t.no).tipo))];
  const um = tipos.length === 1 ? tipos[0] : null;
  const palpite = !!um && trechos.some((t) => !tipoDoNo(t.no).confirmado);
  // o texto volta a ter o foco antes de cada ação: o copiar e o recortar valem para a seleção dele
  const noTexto = (f: () => void) => () => {
    editor.view.focus();
    f();
  };
  const ficha = (id: string) =>
    noTexto(() => {
      const comando = COMANDOS_DA_BARRA.find((c) => c.id === id);
      const { from, to } = editor.state.selection;
      if (comando) aplicarComando(editor, comando, { from, to, q: '' });
    });
  const copiar = () => {
    guardarNaPrancheta(editor);
    document.execCommand('copy');
  };
  const recortar = () => {
    guardarNaPrancheta(editor);
    if (!document.execCommand('cut')) editor.view.dispatch(editor.state.tr.deleteSelection());
  };
  // nas colunas (#460): mover para o outro lado, a divisão nova e o que se cria na outra coluna, na mesma linha
  const lado = ladoNoCursor(editor);
  const outro = lado === 'video' ? 'audio' : lado === 'audio' ? 'video' : null;
  const nomeDoOutro = outro === 'video' ? 'vídeo' : 'áudio';
  const doAudio = sel && !!selecaoNoAudio(editor);
  // P34 (teste de uso, 19/12/2026): o tipo do trecho no topo, numerado (antes, no fim, só rolando o menu)
  const itens: ItemDoMenu[] = [
    ...CICLO_DOS_TIPOS.map(
      (t, i): ItemDoMenu => ({
        nome: SOBRE_O_TIPO[t].nome,
        curto: NOME_CURTO[t],
        grade: true,
        icone: ICONE_DO_TIPO[t],
        tipo: t,
        grupo: i === 0 ? (trechos.length > 1 ? `Tipo dos ${trechos.length} trechos` : 'Tipo do trecho') : undefined,
        // P34: os números escolhem com o menu aberto, como no menu do tipo da margem
        atalho: String((i + 1) % 10),
        marcado: t === um,
        palpite: t === um && palpite,
        explica: SOBRE_O_TIPO[t].dica,
        dados: { 'data-escolha-tipo': t },
        fazer: noTexto(() => darTipoNaSelecao(editor, t)),
      }),
    ),
    { nome: 'Recortar', icone: 'cortavel', basico: true, separar: true, atalho: atalho('Mod-x'), desligado: !sel, dica: sel ? undefined : SEM_SELECAO, fazer: noTexto(recortar) },
    { nome: 'Copiar', icone: 'copiar', basico: true, atalho: atalho('Mod-c'), desligado: !sel, dica: sel ? undefined : SEM_SELECAO, fazer: noTexto(copiar) },
    { nome: 'Colar', icone: 'colar', basico: true, atalho: atalho('Mod-v'), fazer: noTexto(() => void colar(editor, false)) },
    { nome: 'Colar sem formatação', icone: 'texto', basico: true, atalho: atalho('Mod-Shift-v'), dica: 'Só o texto: sem a arte do sublinhado', fazer: noTexto(() => void colar(editor, true)) },
    // P34: "Marcar como arte" (o pedaço do texto), para não repetir o "Arte" do tipo. P35 (teste de uso, 20/12/2026,
    // Jean: "marcar a arte no texto cria uma cópia dela na coluna de vídeo, ao lado da locução"): no áudio das colunas,
    // o selecionado vira uma arte no vídeo, na mesma altura, e o áudio fica igual (antes era o "Criar arte com este texto",
    // um item à parte)
    {
      nome: 'Marcar como arte',
      icone: 'arte',
      tipo: 'arte',
      atalho: atalho('Mod-u'),
      separar: true,
      grupo: sel ? 'Marcar o selecionado' : 'No texto',
      dica: doAudio ? 'Uma cópia do selecionado vira arte no vídeo, ao lado; o áudio fica igual' : sel ? 'A arte no meio da frase' : 'O trecho todo vira (ou deixa de ser) arte',
      fazer: noTexto(() => (doAudio ? criarArteDoAudio(editor) : arteNoSelecionadoOuNoTrecho(editor, programaDaEscrita(editor)))),
    },
    // P32 (teste de uso, 19/12/2026): sem seleção, comenta o trecho inteiro do cursor (como a Arte)
    { nome: 'Comentar', icone: 'comentario', tipo: 'ficha', atalho: ATALHO_DE_COMENTAR, dica: sel ? 'A conversa no trecho; não vai no Enviar' : 'A conversa no trecho todo; não vai no Enviar', fazer: noTexto(comentar) },
    { nome: 'Timecode', icone: 'timecode', tipo: 'edicao', dica: sel ? 'Troca o selecionado pela ficha do timecode' : 'Põe a ficha do timecode no cursor', fazer: ficha('timecode') },
    { nome: 'Arquivo na rede', icone: 'pasta', tipo: 'ficha', dica: sel ? 'Troca o selecionado pelo caminho da rede' : 'Põe o caminho da rede no cursor', fazer: ficha('arquivo') },
    ...(outro
      ? ([
          { nome: `Mover para o ${nomeDoOutro}`, icone: 'moverColuna', dica: sel ? 'O selecionado vai para a outra coluna, na mesma altura' : 'O trecho vai para a outra coluna, na mesma altura', fazer: noTexto(() => moverParaAOutraColuna(editor)) },
          { nome: 'Nova divisão aqui', icone: 'divisao', atalho: atalho('Mod-Shift-Enter'), dica: 'O vídeo e o áudio começam juntos aqui (o Enter só desce a linha)', fazer: noTexto(() => novaDivisao(editor)) },
          ...NO_OUTRO_LADO[outro].map(
            (o, i): ItemDoMenu => ({
              // P34: "Criar arte", não "Arte": o nome do tipo é o da grade
              nome: `Criar ${o.nome === 'Design' ? 'recado para o design' : o.nome.toLowerCase()}`,
              icone: o.id === 'timecode' ? 'timecode' : o.id === 'arquivo' ? 'pasta' : ICONE_DO_TIPO[o.tipo],
              tipo: o.tipo,
              separar: i === 0,
              grupo: i === 0 ? `No ${nomeDoOutro} desta linha` : undefined,
              dica: `Cria ${o.nome.toLowerCase()} na coluna do ${nomeDoOutro}, na mesma linha`,
              dados: { 'data-no-outro-lado': o.id },
              fazer: noTexto(() => escreverNoOutroLado(editor, o)),
            }),
          ),
        ] satisfies ItemDoMenu[])
      : []),
    // P12: mover o trecho, o mesmo Alt+Shift+↑ e ↓ da folha (nas Colunas, a linha inteira)
    { nome: 'Subir o trecho', icone: 'subirTrecho', atalho: atalho('Alt-Shift-↑'), separar: true, fazer: noTexto(() => moverOTrecho(editor, -1)) },
    { nome: 'Descer o trecho', icone: 'descerTrecho', atalho: atalho('Alt-Shift-↓'), fazer: noTexto(() => moverOTrecho(editor, 1)) },
    { nome: 'Selecionar tudo', icone: 'selecionarTudo', atalho: atalho('Mod-a'), separar: true, fazer: noTexto(() => editor.commands.selectAll()) },
  ];
  // P34: com o menu aberto, os números escolhem o tipo (1 a 9 e 0, na ordem da grade)
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!/^[0-9]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      const n = CICLO_DOS_TIPOS.length;
      editor.view.focus();
      darTipoNaSelecao(editor, CICLO_DOS_TIPOS[(Number(e.key) + n - 1) % n]);
      fechar();
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [editor, fechar]);
  return <MenuDeContexto x={x} y={y} rotulo="Texto" itens={itens} ladrilho paraCima={paraCima} yEmbaixo={yEmbaixo} folhaDeBaixo={toque} alinhar={paraCima ? 'direita' : 'esquerda'} classe="menu-da-folha" fechar={fechar} />;
}

/* ---------- a escolha do tipo na célula nova das colunas (#460) ---------- */

/** O trecho que nasceu numa célula vazia (ou que mudou de coluna), já com texto: a escolha do tipo, com os tipos da
    coluna, logo embaixo dele. O sublinhado é o palpite (o Tab confirma); o clique escolhe outro. */
function EscolhaDaCelula({ editor }: { editor: Editor }) {
  const celula = celulaNoCursor(editor);
  const no = celula ? editor.state.doc.nodeAt(celula.pos) : null;
  if (!celula || !no?.textContent.trim() || no.attrs.confirmado === true) return null;
  const el = editor.view.nodeDOM(celula.pos);
  const corpo = editor.view.dom.closest<HTMLElement>('.folha-escrita-corpo');
  if (!(el instanceof HTMLElement) || !corpo) return null;
  // logo abaixo da última linha escrita (o trecho estica até o fim da linha da grade, que pode passar da tela)
  const linhas = document.createRange();
  linhas.selectNodeContents(el);
  const rects = linhas.getClientRects();
  const ultima = rects[rects.length - 1] ?? el.getBoundingClientRect();
  const onde = naFolha(corpo, rects[0]?.left ?? ultima.left, ultima.bottom);
  const atual = tipoDoNo(no).tipo;
  return (
    <div className="menu menu-do-tipo escolha-da-celula" role="menu" aria-label="Tipo do trecho" style={{ left: onde.x - 4, top: onde.y + 6 }} onMouseDown={(e) => e.preventDefault()}>
      {TIPOS_DA_CELULA[celula.coluna].map((t) => (
        <button key={t} type="button" role="menuitemradio" aria-checked={false} className={`menu-item${t === atual ? ' ativo' : ''}`} data-tipo={t} onClick={() => definirTipo(editor, celula.pos, t)}>
          <Selo nome={ICONE_DO_TIPO[t]} />
          <span className="menu-texto">{SOBRE_O_TIPO[t].nome}</span>
        </button>
      ))}
      <small className="escolha-da-celula-tecla">
        <kbd>Tab</kbd> confirma
      </small>
    </div>
  );
}

/* ---------- a sugestão da arte a partir do áudio (#460) ---------- */

/** A seleção no áudio que parece letreiro (curta, em caixa alta ou com reticências) ganha, logo embaixo, "Criar arte no
    vídeo?". Aparece um instante depois que a seleção para (não enquanto o mouse está apertado) e some quando ela muda
    ou a folha rola. */
function SugestaoDaArte({ editor }: { editor: Editor }) {
  const [aqui, setAqui] = useState<{ x: number; y: number; texto: string } | null>(null);
  useEffect(() => {
    let t = 0;
    let apertado = false;
    const olhar = () => {
      window.clearTimeout(t);
      setAqui(null);
      t = window.setTimeout(() => {
        if (apertado || editor.isDestroyed) return;
        const sel = selecaoNoAudio(editor);
        if (!sel || !pareceLetreiro(sel.texto)) return;
        const { ranges } = editor.state.selection;
        const c = editor.view.coordsAtPos(ranges[ranges.length - 1].$to.pos);
        setAqui({ x: Math.max(8, Math.min(c.left - 20, innerWidth - 240)), y: c.bottom + 6, texto: sel.texto });
      }, 350);
    };
    // o toque na própria sugestão não conta (ele escolhe)
    const naSugestao = (e: Event) => e.target instanceof Element && !!e.target.closest('.sugestao-da-arte');
    const baixo = (e: PointerEvent) => {
      if (naSugestao(e)) return;
      apertado = true;
      setAqui(null);
    };
    const cima = (e: PointerEvent) => {
      if (naSugestao(e)) return;
      apertado = false;
      olhar();
    };
    const rolou = () => setAqui(null);
    // a seleção presa à coluna não aparece no navegador: a troca vem pelo editor
    editor.on('selectionUpdate', olhar);
    document.addEventListener('pointerdown', baixo, true);
    document.addEventListener('pointerup', cima, true);
    addEventListener('scroll', rolou, true);
    return () => {
      window.clearTimeout(t);
      editor.off('selectionUpdate', olhar);
      document.removeEventListener('pointerdown', baixo, true);
      document.removeEventListener('pointerup', cima, true);
      removeEventListener('scroll', rolou, true);
    };
  }, [editor]);
  if (!aqui) return null;
  return createPortal(
    <div className="sugestao-da-arte" style={{ left: aqui.x, top: aqui.y }} onPointerDown={(e) => (e.preventDefault(), e.stopPropagation())}>
      <SugestoesEmBotoes
        rotulo="Criar arte com o texto selecionado"
        pergunta="Letreiro?"
        opcoes={[{ valor: 'arte', nome: 'Criar arte no vídeo', dica: `Um trecho de arte no vídeo, na mesma altura: "${aqui.texto.slice(0, 60)}"` }]}
        escolher={() => {
          criarArteDoAudio(editor);
          setAqui(null);
        }}
      />
    </div>,
    document.body,
  );
}

/* ---------- a escolha do "/comentario" ---------- */

/** O trecho com texto mais perto antes de `pos` (o de cima do trecho vazio), para o comentário ter o que grifar. */
function trechoComTextoAntes(editor: Editor, pos: number): ReturnType<typeof trechoNoCursor> {
  const achados: NonNullable<ReturnType<typeof trechoNoCursor>>[] = [];
  editor.state.doc.forEach((no, p) => {
    if (p <= pos && no.type.name === 'paragraph' && no.textContent.trim()) achados.push({ pos: p, no });
  });
  return achados.at(-1) ?? null;
}

/**
 * O que o "/comentario" pergunta: o recado (o aviso dentro do texto, que vai no Enviar) para a edição, a produção ou a
 * arte, ou o comentário sobre o texto (o fio, que não vai). O menu do "/" de sempre, com as setas, o Enter, os números
 * e o Esc.
 */
function MenuDoComentario({ x, y, acima, escolher }: { x: number; y: number; acima?: boolean; escolher: (e: EscolhaDoComentario | null) => void }) {
  const [ativo, setAtivo] = useState(0);
  const n = ESCOLHAS_DO_COMENTARIO.length;
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = Number(e.key);
      if (/^[1-9]$/.test(e.key) && k <= n) {
        e.preventDefault();
        e.stopPropagation();
        return escolher(ESCOLHAS_DO_COMENTARIO[k - 1]);
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || (e.key === 'Tab' && !e.shiftKey)) {
        e.preventDefault();
        e.stopPropagation();
        setAtivo((i) => (i + (e.key === 'ArrowUp' ? -1 : 1) + n) % n);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        escolher(ESCOLHAS_DO_COMENTARIO[ativo]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        escolher(null);
      } else if (e.key.length === 1 || e.key === 'Backspace') {
        // digitar segue no texto: a escolha fecha
        escolher(null);
      }
    };
    // antes do editor: as teclas são da escolha enquanto ela está aberta
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [ativo, n, escolher]);
  useEffect(() => {
    const fora = (e: PointerEvent) => !(e.target as HTMLElement).closest('.menu-do-comentario') && escolher(null);
    window.addEventListener('pointerdown', fora, true);
    return () => window.removeEventListener('pointerdown', fora, true);
  }, [escolher]);
  const item = (e: EscolhaDoComentario, i: number) => (
    <button
      key={e.id}
      type="button"
      role="menuitem"
      className={`menu-item alto${i === ativo ? ' ativo' : ''}`}
      data-escolha={e.id}
      data-tipo={e.tipo}
      onMouseEnter={() => setAtivo(i)}
      onClick={() => escolher(e)}
    >
      <Selo nome={e.tipo ? ICONE_DO_TIPO[e.tipo] : 'comentario'} />
      <span className="menu-texto">
        <strong>{e.nome}</strong>
        <small>{e.dica}</small>
      </span>
      <kbd className="menu-atalho">{i + 1}</kbd>
    </button>
  );
  const recados = ESCOLHAS_DO_COMENTARIO.filter((e) => e.tipo);
  return (
    <div className={`menu menu-da-barra menu-do-comentario${acima ? ' acima' : ''}`} role="menu" aria-label="Recado ou comentário" style={{ left: x, top: y }} onMouseDown={(e) => e.preventDefault()}>
      {/* 19/12/2026: sem texto explicativo fixo (pedido do usuário); o "vai no Enviar" vai para a dica */}
      <div className="menu-cab-escrita" title="O recado vai no Enviar, junto com o roteiro">
        <span>Recado para…</span>
      </div>
      {recados.map(item)}
      <div className="menu-sep" />
      {ESCOLHAS_DO_COMENTARIO.filter((e) => !e.tipo).map((e) => item(e, recados.length))}
    </div>
  );
}

/* ---------- o balão da ficha ---------- */

function BalaoDaFicha({ ficha, x, y, semArquivo }: { ficha: { tipo: FichaNoTexto['tipo']; texto: string }; x: number; y: number; /** o TC que perdeu o arquivo de origem e os arquivos que ficaram na lista (19/12/2026) */ semArquivo?: { tc: string; opcoes: string[] } }) {
  const [copiado, setCopiado] = useState<'sim' | 'nao' | null>(null);
  useEffect(() => {
    if (!copiado) return;
    const t = setTimeout(() => setCopiado(null), 1800);
    return () => clearTimeout(t);
  }, [copiado]);
  const copiar = () => copiarTexto(ficha.texto).then(() => setCopiado('sim'), () => setCopiado('nao'));
  const arquivo = ficha.tipo === 'arquivo';
  // o corte da edição (#462) só explica: não há o que copiar
  if (ficha.tipo === 'corte')
    return (
      <div className="popover balao-da-ficha" role="dialog" aria-label="Corte da edição" style={{ left: x, top: y }} data-ficha={ficha.tipo}>
        <span className="rotulo">Corte da edição</span>
        <h3>{ficha.texto}</h3>
        <span className="suave">Aqui a edição corta para outro trecho do material; o que vem depois do ponto é a imagem.</span>
      </div>
    );
  return (
    <div className="popover balao-da-ficha" role="dialog" aria-label={arquivo ? 'Arquivo na rede' : 'Timecode'} style={{ left: x, top: y }} data-ficha={ficha.tipo}>
      <span className="rotulo">{arquivo ? 'Arquivo na rede' : 'Timecode'}</span>
      <h3>{arquivo ? nomeDoArquivo(ficha.texto) : ficha.texto}</h3>
      {arquivo && <code className="balao-da-ficha-caminho">{ficha.texto}</code>}
      <span className="suave">{arquivo ? 'A edição abre direto do servidor.' : 'O ponto do material, para a edição achar.'}</span>
      {/* o arquivo de origem saiu da lista e ficaram outros (Jean, 19/12: "o timecode precisa perguntar qual material
          será agora"): um botão para cada arquivo; o escolhido vira a origem do TC e a marca sai */}
      {semArquivo && semArquivo.opcoes.length > 0 && (
        <div className="balao-da-ficha-origem" role="group" aria-label="De qual material é este TC agora">
          <span className="rotulo">De qual material agora?</span>
          {semArquivo.opcoes.map((nome) => (
            <button key={nome} type="button" className="botao balao-da-ficha-opcao" onClick={() => dispatchEvent(new CustomEvent(EVENTO_DA_ORIGEM_DO_TC, { detail: { tc: semArquivo.tc, arquivo: nome } }))}>
              <Icone nome="arquivo" tam={14} traco={2} />
              <span>{nome}</span>
            </button>
          ))}
        </div>
      )}
      <div className="popover-acoes">
        <button type="button" className={`botao${arquivo ? ' primario' : ''}`} onClick={() => void copiar()} aria-live="polite">
          <Icone nome="copiar" tam={14} traco={2} />
          {copiado === 'sim' ? 'Copiado' : copiado === 'nao' ? 'Não consegui copiar' : arquivo ? 'Copiar o caminho' : 'Copiar'}
        </button>
      </div>
    </div>
  );
}

/** O TC do balão, se ele está marcado sem arquivo de origem, e os arquivos que ainda estão no roteiro. */
function tcSemArquivoNoBalao(editor: Editor, texto: string): { tc: string; opcoes: string[] } | undefined {
  const tc = timecodesDoTrecho(texto)[0]?.tc;
  const estado = chaveDoTcSemArquivo.getState(editor.state);
  if (!tc || !estado?.lista.some((x) => x.tc === tc)) return undefined;
  // a lista de Arquivos que a lateral mandou (com os registrados fora do texto); sem ela, os caminhos do texto
  return { tc, opcoes: estado.opcoes.length ? estado.opcoes : [...new Set(arquivosDoRoteiro(editor.getJSON() as NoJSON).map((a) => a.nome))] };
}

/* ---------- o balão do caminho (#460) ---------- */

/** O caminho colado ("C:\\…", o do Finder, entre aspas): sem as aspas e sem o espaço em volta da barra. */
const caminhoColado = (v: string) => caminhoNaTela(v.trim().replace(/^["'“”]+|["'“”]+$/g, ''));
/** Onde se copia o caminho completo, no sistema de quem escreve. */
const DICA_DO_CAMINHO = ehMac ? 'No Finder, ⌥⌘C copia o caminho do arquivo; cole aqui.' : 'Shift + clique direito no arquivo → Copiar como caminho; cole aqui.';

/** O "falta a pasta": o campo para colar o caminho inteiro do arquivo; ele entra no lugar do nome. */
function BalaoDoCaminho({ nome, x, y, usar, fechar }: { nome: string; x: number; y: number; usar: (caminho: string) => void; fechar: () => void }) {
  const [valor, setValor] = useState('');
  const [erro, setErro] = useState('');
  return (
    <form
      className="popover balao-da-ficha balao-do-caminho"
      role="dialog"
      aria-label={`O caminho de ${nome}`}
      style={{ left: x, top: y }}
      onKeyDown={(e) => e.key === 'Escape' && (e.preventDefault(), e.stopPropagation(), fechar())}
      onSubmit={(e) => {
        e.preventDefault();
        const caminho = caminhoColado(valor);
        if (!/[\\/]/.test(caminho)) return setErro('Cole o caminho inteiro, com as pastas.');
        usar(caminho);
      }}
    >
      <span className="rotulo">Falta a pasta</span>
      <label>
        <h3>{nome}</h3>
        <input className="campo" autoFocus value={valor} placeholder={ehMac ? '/Volumes/…' : '\\\\servidor\\… ou M:\\…'} spellCheck={false} autoComplete="off" aria-label={`O caminho de ${nome}`} onChange={(e) => (setValor(e.target.value), setErro(''))} />
      </label>
      <span className="suave" role={erro ? 'alert' : undefined}>
        {erro || DICA_DO_CAMINHO}
      </span>
      <div className="popover-acoes">
        <button type="submit" className="botao primario">
          Usar o caminho
        </button>
        <button type="button" className="botao" onClick={fechar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

/* ---------- o balão do palpite de arte (#464) ---------- */

/** O palpite de arte: o trecho que parece arte, com o sublinhar e o "não é arte" (que some com o palpite do trecho). */
function BalaoDoPalpite({ texto, x, y, sublinhar, recusar }: { texto: string; x: number; y: number; sublinhar: () => void; recusar: () => void }) {
  return (
    <div className="popover balao-da-ficha" role="dialog" aria-label="Parece arte" style={{ left: x, top: y }} data-ficha="palpite-de-arte">
      <span className="rotulo">Parece arte</span>
      <h3>{texto}</h3>
      <span className="suave">Sublinhado, vai para a lista da arte. O Tab dentro do trecho também sublinha.</span>
      <div className="popover-acoes">
        <button type="button" className="botao primario" onClick={sublinhar}>
          <Icone nome="arte" tam={14} traco={2} />
          Sublinhar
        </button>
        <button type="button" className="botao" onClick={recusar}>
          Não é arte
        </button>
      </div>
    </div>
  );
}

/* ---------- a folha: margem, menus e balões ---------- */

/**
 * O que a escrita mostra dentro da folha (no corpo, `data-margem="tipos"`): a margem, o menu do "/", o menu do tipo e os
 * balões. Liga a ponte da extensão `Escrita` a cada desenho.
 */
export function EscritaNaFolha({
  editor,
  escreve,
  ponte,
  arteAberta,
  abrirArte,
  comentarOTexto,
  palpites = true,
}: {
  editor: Editor;
  escreve: boolean;
  /** sem eles, a margem mostra o tipo sem o "?" (o último aprovado, que a edição lê) */
  palpites?: boolean;
  ponte: MutableRefObject<PonteDaEscrita>;
  arteAberta: string | null;
  abrirArte: (id: string | null) => void;
  /** abre o fio do comentário (#192) no trecho selecionado: o mesmo do botão Comentar e do Ctrl+Alt+M */
  comentarOTexto: () => void;
}) {
  useVersaoDoEditor(editor);
  // o clique no vazio da folha leva o cursor ao trecho mais perto (19/12/2026)
  useCliqueNoVazio(escreve ? editor : null);
  const pe = usePeDaTela();
  const corpo = useCallback(() => editor.view.dom.closest<HTMLElement>('.folha-escrita-corpo'), [editor]);

  // o "/": abre quando ele é digitado e fica enquanto o que vem depois for só letras
  const [barraEm, setBarraEm] = useState<number | null>(null);
  const [ativo, setAtivo] = useState(0);
  useEffect(() => {
    const aoMudar = ({ transaction }: { transaction: { docChanged: boolean } }) => {
      const b = barraNoCursor(editor.state);
      setBarraEm((em) => (b && transaction.docChanged && b.q === '' ? b.from : b && b.from === em ? em : null));
    };
    editor.on('transaction', aoMudar);
    return () => void editor.off('transaction', aoMudar);
  }, [editor]);
  const barra = barraEm !== null ? barraNoCursor(editor.state) : null;
  const lista = barra && barra.from === barraEm ? comandosQueBatem(barra.q) : [];
  const menuAberto = escreve && !!barra && lista.length > 0;
  useEffect(() => setAtivo(0), [barra?.q]);
  // o "/comentario" pergunta qual dos dois (o recado ou o comentário), no mesmo lugar do menu do "/"
  const [escolha, setEscolha] = useState<{ x: number; y: number; acima?: boolean } | null>(null);
  const escolherComando = (c: ComandoDaBarra) => {
    if (!barra) return;
    const onde = posDaBarra;
    setBarraEm(null);
    aplicarComando(editor, c, barra);
    if (c.id === COMANDO_DO_COMENTARIO.id) setEscolha(onde ?? { x: 0, y: 0 });
  };
  const escolherNoComentario = (e: EscolhaDoComentario | null) => {
    setEscolha(null);
    if (!e) return void editor.commands.focus();
    const t = trechoNoCursor(editor.state);
    if (e.tipo) {
      if (t) definirTipo(editor, t.pos, e.tipo);
      return void editor.commands.focus();
    }
    // o comentário sobre o texto: o trecho todo (ou, vazio, o de cima) é o grifo do fio
    const alvo = t && t.no.textContent.trim() ? t : trechoComTextoAntes(editor, t?.pos ?? 0);
    if (!alvo) return void editor.commands.focus();
    editor.chain().focus().setTextSelection({ from: alvo.pos + 1, to: alvo.pos + 1 + alvo.no.content.size }).run();
    comentarOTexto();
  };

  // o menu da folha (#460): o clique direito (e o segurar, no toque) no texto abre o menu do PROMeiro; o clique fora da
  // seleção põe o cursor ali, como nos editores de texto. A barra da seleção do celular abre o mesmo menu pelo "mais"
  const [menuDaFolha, setMenuDaFolha] = useState<{ x: number; y: number; embaixo?: number; paraCima?: boolean; toque: boolean } | null>(null);
  useEffect(() => {
    if (!escreve) return;
    const dom = editor.view.dom;
    // no toque (ou na janela estreita), o menu é a folha de baixo
    const toque = () => matchMedia('(pointer: coarse)').matches || innerWidth <= 600;
    const clique = (e: MouseEvent) => {
      e.preventDefault();
      const p = editor.view.posAtCoords({ left: e.clientX, top: e.clientY });
      const { from, to } = editor.state.selection;
      const dentro = !!p && from !== to && p.pos >= from && p.pos <= to;
      if (p && !dentro) editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, p.pos)));
      // o clique direito no selecionado (19/12/2026, o polimento do menu): o menu abre embaixo da última linha da
      // seleção, ou em cima da primeira, sem cobrir o que vai ser marcado
      let lugar: { y: number; embaixo?: number } = { y: e.clientY };
      if (dentro) {
        try {
          lugar = { y: editor.view.coordsAtPos(from).top - 6, embaixo: editor.view.coordsAtPos(to, -1).bottom + 6 };
        } catch {
          // fora do texto: fica no clique
        }
      }
      setMenuDaFolha({ x: e.clientX, ...lugar, toque: toque() });
    };
    const pedido = (e: Event) => setMenuDaFolha({ ...(e as CustomEvent<{ x: number; y: number; embaixo?: number }>).detail, paraCima: true, toque: toque() });
    // o Ctrl+C e o Ctrl+X da folha também vão para a prancheta do app
    const guardar = () => guardarNaPrancheta(editor);
    dom.addEventListener('contextmenu', clique);
    dom.addEventListener(ABRIR_O_MENU_DA_FOLHA, pedido);
    dom.addEventListener('copy', guardar);
    dom.addEventListener('cut', guardar);
    return () => {
      dom.removeEventListener('contextmenu', clique);
      dom.removeEventListener(ABRIR_O_MENU_DA_FOLHA, pedido);
      dom.removeEventListener('copy', guardar);
      dom.removeEventListener('cut', guardar);
    };
  }, [editor, escreve]);
  const fecharOMenuDaFolha = useCallback(() => {
    // o Esc (e a escolha) devolve o foco ao texto; o clique fora deixa o foco ir aonde ele foi
    if (document.activeElement?.closest('.menu-da-folha')) editor.view.focus();
    setMenuDaFolha(null);
  }, [editor]);

  // o menu do tipo (clique na margem) e os balões
  const [menuDoTipo, setMenuDoTipo] = useState<{ pos: number; ancora: DOMRect } | null>(null);
  const [ficha, setFicha] = useState<{ tipo: FichaNoTexto['tipo']; texto: string; x: number; y: number } | null>(null);
  const [palpite, setPalpite] = useState<{ pos: number; texto: string; x: number; y: number } | null>(null);
  const [caminhoPedido, setCaminhoPedido] = useState<{ pos: number; nome: string; x: number; y: number } | null>(null);
  const usarOCaminho = (caminho: string) => {
    const p = caminhoPedido;
    setCaminhoPedido(null);
    if (!p || editor.state.doc.textBetween(p.pos, p.pos + p.nome.length) !== p.nome) return;
    editor.view.dispatch(editor.state.tr.insertText(caminho, p.pos, p.pos + p.nome.length));
    editor.view.focus();
  };

  // a imagem do roteiro (#460): o clique amplia, na tela cheia, com as outras imagens do texto nas setas
  const [imagemAberta, setImagemAberta] = useState<string | null>(null);
  useEffect(() => {
    const dom = editor.view.dom;
    const clique = (e: MouseEvent) => {
      const img = (e.target as HTMLElement | null)?.closest<HTMLImageElement>('img.imagem-roteiro');
      if (!img || e.button !== 0 || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return;
      setImagemAberta(String([...dom.querySelectorAll('img.imagem-roteiro')].indexOf(img)));
    };
    dom.addEventListener('click', clique);
    return () => dom.removeEventListener('click', clique);
  }, [editor]);
  const imagensDoTexto = imagemAberta === null ? [] : [...editor.view.dom.querySelectorAll<HTMLImageElement>('img.imagem-roteiro')].map((img, i) => ({ id: String(i), nome: `Referência ${i + 1}`, caminho: img.src }));

  ponte.current = {
    teclaNoMenu: (e) => {
      if (!menuAberto) return false;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        setAtivo((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + lista.length) % lista.length);
        return true;
      }
      if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) {
        escolherComando(lista[Math.min(ativo, lista.length - 1)]);
        return true;
      }
      if (e.key === 'Escape') {
        setBarraEm(null);
        return true;
      }
      return false;
    },
    pedirCaminho: ({ pos, nome, el }) => {
      const r = el.getBoundingClientRect();
      const p = naFolha(corpo(), r.left, r.bottom);
      setFicha(null);
      setCaminhoPedido({ pos, nome, x: Math.max(0, p.x - 6), y: p.y + 8 });
    },
    abrirFicha: ({ tipo, texto, el }) => {
      const r = el.getBoundingClientRect();
      const p = naFolha(corpo(), r.left, r.bottom);
      abrirArte(null);
      setFicha({ tipo, texto, x: Math.max(0, p.x - 6), y: p.y + 8 });
    },
    aoClicar: (pos, alvo) => {
      setFicha(null);
      const m = escreve && editor.state.selection.empty ? marcaEm(editor, pos) : null;
      // o toque no trecho comentado ou sugerido abre o balão dele, por cima da folha (sem a margem): o da arte o cobriria
      const naNota = alvo instanceof Element && !!alvo.closest('.comentario-trecho, .sugestao-inserido');
      abrirArte(m?.nome === 'arte' && !naNota ? m.id : null);
      // #464: o clique no palpite de arte abre o balão dele, embaixo do começo do trecho
      const p = escreve && editor.state.selection.empty && m?.nome !== 'arte' ? palpiteDeArteEm(editor.state, pos) : null;
      if (!p) return setPalpite(null);
      const ini = editor.view.coordsAtPos(p.de);
      const fim = editor.view.coordsAtPos(p.ate);
      const onde = naFolha(corpo(), ini.left, Math.max(ini.bottom, fim.bottom));
      setPalpite({ pos, texto: p.texto, x: Math.max(0, onde.x - 6), y: onde.y + 8 });
    },
    abrirOTipo: (pos) => {
      const el = editor.view.dom.closest('.folha-escrita')?.querySelector<HTMLElement>(`.tipo-na-margem[data-pos="${pos}"]`);
      if (!el || !escreve) return false;
      setMenuDoTipo({ pos, ancora: el.getBoundingClientRect() });
      return true;
    },
    // #190 deixa o gancho: quando as sugestões de arte entrarem, o Tab aceita a sugestão do trecho antes de trocar o tipo
    aceitarSugestao: () => false,
  };

  // P37 (teste de uso, 20/12/2026): a imagem colada não fica embaixo do balão da arte (o clique na arte, para pôr o
  // cursor, o abria): o balão fecha, e a folha rola até a imagem que entrou
  useEffect(() => {
    const dom = editor.view.dom;
    const colou = (e: ClipboardEvent) => {
      const dados = e.clipboardData;
      const temImagem = !!dados && ([...dados.files].some((f) => f.type.startsWith('image/')) || /<img\b/i.test(dados.getData('text/html')));
      if (!temImagem) return;
      abrirArte(null);
      setTimeout(() => {
        if (editor.isDestroyed) return;
        const { node } = editor.view.domAtPos(editor.state.selection.from);
        const perto = node instanceof Element ? node : node.parentElement;
        const img = perto?.closest('p')?.querySelector('img.imagem-roteiro');
        img?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }, 60);
    };
    dom.addEventListener('paste', colou);
    return () => dom.removeEventListener('paste', colou);
  }, [editor, abrirArte]);

  // Esc e o clique fora fecham os balões (o clique no texto decide sozinho, pelo aoClicar)
  useEffect(() => {
    if (!ficha && !arteAberta && !menuDoTipo && !palpite && !caminhoPedido) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setFicha(null);
      setCaminhoPedido(null);
      setPalpite(null);
      abrirArte(null);
    };
    const fora = (e: PointerEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo.closest('.popover, .menu, .tipo-na-margem, .ficha-do-texto, .artes-da-escrita')) return;
      setMenuDoTipo(null);
      setFicha(null);
      setCaminhoPedido(null);
      if (!alvo.closest('.texto-escrita')) {
        abrirArte(null);
        setPalpite(null);
      }
    };
    window.addEventListener('keydown', tecla);
    window.addEventListener('pointerdown', fora, true);
    return () => {
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('pointerdown', fora, true);
    };
  }, [ficha, arteAberta, menuDoTipo, palpite, caminhoPedido, abrirArte]);

  const marca = useMemo(() => (arteAberta ? (listarMarcas(editor.state.doc, 'arte').find((m) => m.id === arteAberta) ?? null) : null), [editor, arteAberta, editor.state.doc]); // eslint-disable-line react-hooks/exhaustive-deps
  const posDaMarca = (() => {
    if (!marca) return null;
    try {
      const c = editor.view.coordsAtPos(marca.from);
      const p = naFolha(corpo(), c.left, c.bottom);
      return { x: Math.max(0, p.x - 8), y: p.y + 8 };
    } catch {
      return null;
    }
  })();
  const posDaBarra = (() => {
    if (!menuAberto || !barra) return null;
    try {
      const c = editor.view.coordsAtPos(barra.from);
      // sem lugar embaixo, o menu abre para cima do cursor: o pé é o rodapé fixo, a barra do polegar (#198) ou o teclado
      const embaixo = pe - 8 - c.bottom - 6;
      const acima = embaixo < ALTURA_DO_MENU && c.top - 6 - 8 > embaixo;
      const alturaMaxima = Math.max(160, Math.min(400, acima ? c.top - 14 : embaixo));
      return { ...naFolha(corpo(), c.left - 10, acima ? c.top - 6 : c.bottom + 6), acima, alturaMaxima };
    } catch {
      return null;
    }
  })();

  return (
    <>
      <MargemDosTipos
        editor={editor}
        escreve={escreve}
        palpites={palpites}
        aberto={menuDoTipo?.pos ?? null}
        abrir={(t, el) => {
          if (menuDoTipo?.pos === t.pos) return setMenuDoTipo(null);
          setMenuDoTipo({ pos: t.pos, ancora: el.getBoundingClientRect() });
        }}
      />
      {menuDoTipo && <MenuDoTipo key={menuDoTipo.pos} editor={editor} pos={menuDoTipo.pos} ancora={menuDoTipo.ancora} fechar={() => setMenuDoTipo(null)} />}
      {menuDaFolha && <MenuDaFolha editor={editor} x={menuDaFolha.x} y={menuDaFolha.y} yEmbaixo={menuDaFolha.embaixo} paraCima={menuDaFolha.paraCima} toque={menuDaFolha.toque} fechar={fecharOMenuDaFolha} comentar={comentarOTexto} />}
      {escreve && <EscolhaDaCelula editor={editor} />}
      {escreve && <SugestaoDaArte editor={editor} />}
      {escolha && <MenuDoComentario x={escolha.x} y={escolha.y} acima={escolha.acima} escolher={escolherNoComentario} />}
      {menuAberto && barra && posDaBarra && <MenuDaBarra q={barra.q} lista={lista} ativo={Math.min(ativo, lista.length - 1)} x={posDaBarra.x} y={posDaBarra.y} acima={posDaBarra.acima} alturaMaxima={posDaBarra.alturaMaxima} escolher={escolherComando} apontar={setAtivo} />}
      {ficha && <BalaoDaFicha key={ficha.texto} ficha={ficha} x={ficha.x} y={ficha.y} semArquivo={escreve && ficha.tipo === 'timecode' ? tcSemArquivoNoBalao(editor, ficha.texto) : undefined} />}
      {caminhoPedido && <BalaoDoCaminho key={caminhoPedido.pos} nome={caminhoPedido.nome} x={caminhoPedido.x} y={caminhoPedido.y} usar={usarOCaminho} fechar={() => (setCaminhoPedido(null), editor.view.focus())} />}
      {imagemAberta !== null && imagensDoTexto.length > 0 && <ImagemEmTelaCheia imagens={imagensDoTexto} aberta={imagemAberta} fechar={() => setImagemAberta(null)} />}
      {palpite && (
        <BalaoDoPalpite
          key={palpite.pos}
          texto={palpite.texto}
          x={palpite.x}
          y={palpite.y}
          sublinhar={() => {
            setPalpite(null);
            aceitarPalpiteDeArte(editor, palpite.pos);
            editor.commands.focus();
          }}
          recusar={() => {
            setPalpite(null);
            recusarPalpiteDeArte(editor, palpite.pos);
            editor.commands.focus();
          }}
        />
      )}
      {marca && posDaMarca && <PopoverMarca editor={editor} marca={marca} x={posDaMarca.x} y={posDaMarca.y} fechar={() => abrirArte(null)} />}
    </>
  );
}

/* ---------- a barra do polegar, no celular (#198) ---------- */

/** O Enviar na barra do polegar: abre o painel (#194), que cresce do botão. */
export interface EnviarDaBarra {
  abrir: (origem: HTMLElement) => void;
  pode: boolean;
  /** já foi enviado uma vez: o botão diz "Enviar a versão nova" */
  enviado: boolean;
  /** o que o botão diz no lugar do Enviar (#425: "Mandar para aprovar") */
  rotulo?: string;
  /** o nome curto à vista no botão (#590: "Mandar"); sem ele, "Enviar" */
  nome?: string;
}

/**
 * No celular, a margem dos tipos sai e a escrita vem para o pé da tela, ao alcance do polegar, acima do teclado
 * (`useTecladoNaTela`): os tipos (o do trecho do cursor aceso, com o "?" do palpite), o "/" (o menu dos comandos), a
 * Arte (o Ctrl+U) e o Enviar. Com um trecho selecionado, é a barra da seleção (#460): os tipos dos trechos selecionados,
 * a Arte, o comentar (a folha de baixo do #192) e o "mais", que abre o menu da folha. Os toques não tiram o foco do texto: o teclado fica aberto. Quem só lê tem só o Comentar. Vai para o corpo da página: a
 * folha que anima prenderia o `position: fixed`.
 */
export function BarraDoPolegar({ editor, escreve, pronto, programa, comentar, enviar }: { editor: Editor; escreve: boolean; pronto: boolean; programa: () => string; comentar: () => void; enviar?: EnviarDaBarra }) {
  useVersaoDoEditor(editor);
  const teclado = useTecladoNaTela(true);
  const barra = useRef<HTMLDivElement>(null);
  const caixaDosTipos = useRef<HTMLDivElement>(null);
  const trecho = trechoNoCursor(editor.state);
  const atual = trecho ? tipoDoNo(trecho.no) : null;
  const selecao = !editor.state.selection.empty;
  const pode = escreve && pronto;

  // o tipo aceso fica à vista na faixa dos tipos (só ela rola para o lado, nunca a página)
  useLayoutEffect(() => {
    const caixa = caixaDosTipos.current;
    const el = caixa?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!caixa || !el) return;
    const esq = el.offsetLeft - caixa.offsetLeft;
    if (esq >= caixa.scrollLeft && esq + el.offsetWidth <= caixa.scrollLeft + caixa.clientWidth) return;
    const alvo = esq - (caixa.clientWidth - el.offsetWidth) / 2;
    if (typeof caixa.scrollTo === 'function') caixa.scrollTo({ left: alvo, behavior: semMovimento() ? 'auto' : 'smooth' });
    else caixa.scrollLeft = alvo;
  }, [atual?.tipo, selecao]);

  // o cursor não se esconde atrás da barra nem do teclado: o editor rola com essa folga embaixo
  useEffect(() => {
    if (editor.isDestroyed) return;
    const antes = editor.options.editorProps;
    const altura = barra.current?.offsetHeight ?? 0;
    // (o limiar decide quando rolar; a margem, quanto)
    const folga = { top: 16, bottom: altura + teclado + 16, left: 5, right: 5 };
    editor.setOptions({ editorProps: { ...antes, scrollThreshold: folga, scrollMargin: folga } });
    // o teclado que abre não esconde o cursor
    if (teclado && editor.isFocused) editor.commands.scrollIntoView();
    return () => {
      if (!editor.isDestroyed) editor.setOptions({ editorProps: antes });
    };
  }, [editor, teclado, selecao]);

  const comentarBotao = (
    <button type="button" className="botao polegar-comentar" onClick={comentar} aria-keyshortcuts="Control+Alt+M">
      <Icone nome="comentario" tam={15} traco={2} />
      <span>Comentar</span>
    </button>
  );
  // #460: com um trecho selecionado, a barra vira a barra da seleção: os tipos valem para os trechos que a seleção toca,
  // e as ações são a Arte, o comentar e o "mais" (o menu da folha)
  const daSelecao = escreve && selecao;
  const trechos = daSelecao ? trechosDaSelecao(editor.state) : [];
  const tiposDaSelecao = [...new Set(trechos.map((t) => tipoDoNo(t.no).tipo))];
  const tipoAceso = daSelecao ? (tiposDaSelecao.length === 1 ? tiposDaSelecao[0] : null) : (atual?.tipo ?? null);
  const palpiteAceso = daSelecao ? trechos.some((t) => !tipoDoNo(t.no).confirmado) : !!atual && !atual.confirmado;
  const darTipo = (t: TipoDoTrecho) => (daSelecao ? darTipoNaSelecao(editor, t) : darTipoNoCursor(editor, t));
  const abrirOMenu = (e: EventoDoMouse<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    editor.view.dom.dispatchEvent(new CustomEvent(ABRIR_O_MENU_DA_FOLHA, { detail: { x: r.right, y: r.top - 6 } }));
  };
  return createPortal(
    <div
      ref={barra}
      className={`barra-do-polegar${escreve ? '' : ' so-comentar'}${daSelecao ? ' barra-da-selecao' : ''}${teclado ? ' com-teclado' : ''}`}
      role="toolbar"
      aria-label={daSelecao ? 'O trecho selecionado' : escreve ? 'Escrever' : 'Comentar'}
      style={teclado ? { bottom: `${teclado}px` } : undefined}
      // o toque não tira o foco do texto: o teclado fica aberto
      onMouseDown={(e) => e.preventDefault()}
    >
      {!escreve ? (
        <>
          <span className="polegar-dica">{selecao ? 'O trecho selecionado' : 'Selecione um trecho para comentar.'}</span>
          {comentarBotao}
        </>
      ) : (
        <>
          <div className="polegar-tipos" ref={caixaDosTipos} role="group" aria-label={trechos.length > 1 ? `O tipo dos ${trechos.length} trechos` : 'O tipo do trecho'}>
            {CICLO_DOS_TIPOS.map((t) => {
              const aceso = tipoAceso === t;
              const palpite = aceso && palpiteAceso;
              return (
                <button
                  key={t}
                  type="button"
                  className={`polegar-tipo${palpite ? ' palpite' : ''}`}
                  data-tipo={t}
                  aria-pressed={aceso}
                  aria-label={`${SOBRE_O_TIPO[t].nome}${palpite ? ', adivinhado pelo texto: toque para confirmar' : ''}`}
                  disabled={!pode || (!daSelecao && !trecho)}
                  onClick={() => darTipo(t)}
                >
                  {SOBRE_O_TIPO[t].rotulo}
                  {palpite && <i aria-hidden="true">?</i>}
                </button>
              );
            })}
          </div>
          <span className="polegar-acoes" key={daSelecao ? 'selecao' : 'cursor'}>
            {!daSelecao && (
              <button type="button" className="polegar-acao polegar-barra" aria-label="Comandos (/)" title="Comandos: o mesmo que digitar /" disabled={!pode} onClick={() => abrirBarraNoCursor(editor)}>
                <code aria-hidden="true">/</code>
              </button>
            )}
            <button
              type="button"
              className="polegar-acao polegar-arte"
              aria-pressed={!daSelecao && atual?.tipo === 'arte'}
              title={daSelecao ? 'Marcar o selecionado como arte' : 'O trecho todo vira arte (ou deixa de ser)'}
              disabled={!pode}
              onClick={() => arteNoSelecionadoOuNoTrecho(editor, programa())}
            >
              Arte
            </button>
            {daSelecao ? (
              <>
                <button type="button" className="polegar-acao polegar-comentar-icone" aria-label="Comentar o trecho" title="Comentar o trecho" aria-keyshortcuts="Control+Alt+M" onClick={comentar}>
                  <Icone nome="comentario" tam={17} traco={2} />
                </button>
                <button type="button" className="polegar-acao polegar-mais" aria-label="Mais ações do trecho" title="Mais ações do trecho" aria-haspopup="menu" onClick={abrirOMenu}>
                  <span aria-hidden="true">···</span>
                </button>
              </>
            ) : (
              enviar && (
                <button type="button" className="botao primario polegar-enviar" aria-label={enviar.rotulo ?? (enviar.enviado ? 'Enviar a versão nova' : 'Enviar para a fila')} title={enviar.rotulo ?? (enviar.enviado ? 'Enviar a versão nova' : 'Enviar para a fila')} disabled={!enviar.pode} onClick={(e) => enviar.abrir(e.currentTarget)}>
                  <Icone nome="enviar" tam={17} traco={2} />
                  <span>{enviar.nome ?? 'Enviar'}</span>
                </button>
              )
            )}
          </span>
        </>
      )}
    </div>,
    document.body,
  );
}
