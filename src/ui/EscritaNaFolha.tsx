import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type MouseEvent as EventoDoMouse, type MutableRefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { abrirBarraNoCursor, aceitarPalpiteDeArte, aplicarComando, palpiteDeArteEm, programaDaEscrita, recusarPalpiteDeArte, arteNoSelecionadoOuNoTrecho, barraNoCursor, darTipoNaSelecao, darTipoNoCursor, definirTipo, tipoDoNo, trechoNoCursor, trechosDaSelecao, type PonteDaEscrita } from '../editor/escrita';
import { listarMarcas, marcaEm, type MarcaNoDoc } from '../editor/extensoes';
import { chaveDeArte } from '../modelo/diferencas';
import { CICLO_DOS_TIPOS, COMANDO_DO_COMENTARIO, COMANDOS_DA_BARRA, comandosQueBatem, ESCOLHAS_DO_COMENTARIO, type EscolhaDoComentario, contagemDoTexto, duracaoLegivel, artesDoTexto, nomeDoArquivo, SOBRE_O_TIPO, type ComandoDaBarra, type FichaNoTexto, type TipoDoTrecho } from '../modelo/trecho';
import { nomesDosTipos, normalizarSubtipo, type NoJSON } from '../modelo/tipos';
import { Atalhos } from './Atalhos';
import { ArtesQueRecolhem } from './ArtesQueRecolhem';
import { Icone, Selo, type NomeIcone } from './icones';
import { MenuDeContexto, type ItemDoMenu } from './MenuDeContexto';
import { PopoverMarca } from './TelaEditor';
import { ATALHO_DE_COMENTAR, atalho, copiarTexto, semMovimento } from './util';
import { Vagas } from './vagas';
import { useTecladoNaTela } from './tecladoNaTela';

/* Escrever na folha (#190, spec #186): o que a folha de escrita mostra por cima do editor. A margem dos tipos à
   esquerda (o rótulo de cada trecho, com o "?" do palpite, que se troca no clique ou no Tab), o menu do "/", o balão
   das fichas (timecode e arquivo, com o copiar), o balão da arte (o mesmo `PopoverMarca` da revisão), a lista das
   artes ao lado e o rodapé com os números e os atalhos. O teclado e o texto ficam na extensão `Escrita`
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
  comentario: 'comentario',
  texto: 'texto',
};
const ICONE_DA_FICHA: Record<string, NomeIcone> = { timecode: 'relogio', comentario: 'comentario' };
const iconeDoComando = (c: ComandoDaBarra): NomeIcone => (c.tipo ? ICONE_DO_TIPO[c.tipo] : (ICONE_DA_FICHA[c.id] ?? 'arquivo'));

/** Redesenha a cada mudança do editor (o texto, a seleção). */
function useVersaoDoEditor(editor: Editor | null) {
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

function MargemDosTipos({ editor, escreve, abrir, aberto }: { editor: Editor; escreve: boolean; abrir: (t: TrechoNaMargem, el: HTMLElement) => void; aberto: number | null }) {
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
      {trechos.map((t) => {
        const sobre = SOBRE_O_TIPO[t.tipo];
        const dica = `${sobre.nome}${t.confirmado ? '' : ', adivinhado pelo texto'}${escreve ? '. Clique para trocar (ou Tab no trecho)' : ''}`;
        return (
          <button
            key={t.chave}
            type="button"
            className={`tipo-na-margem${t.confirmado ? '' : ' palpite'}${t.pos === noCursor ? ' no-cursor' : ''}${t.vazio && t.tipo === 'texto' && !t.confirmado ? ' vazio' : ''}`}
            data-tipo={t.tipo}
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
              {!t.confirmado && <i aria-hidden="true">?</i>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** O menu do tipo, aberto no clique da margem: os tipos na ordem do Tab, com os números, e a volta ao palpite. */
function MenuDoTipo({ editor, pos, x, y, fechar }: { editor: Editor; pos: number; x: number; y: number; fechar: () => void }) {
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
    <div className="menu menu-do-tipo" role="menu" aria-label="Tipo do trecho" style={{ left: x, top: y }} onMouseDown={(e) => e.preventDefault()}>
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
    </div>
  );
}

/* ---------- o menu do "/" ---------- */

/** O que se digitou marcado no nome do comando (o começo que bate). */
function Marcado({ texto, q }: { texto: string; q: string }) {
  const n = q.length;
  const bate = n && texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().startsWith(q.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase());
  return bate ? (
    <>
      <mark>{texto.slice(0, n)}</mark>
      {texto.slice(n)}
    </>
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
      atalho: c.id === COMANDO_DO_COMENTARIO.id ? <Icone nome="direita" tam={14} traco={1.9} /> : `/${c.id}`,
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

/** Cola o que está na área de transferência como se fosse o Ctrl+V: com a formatação (o HTML) ou só o texto. */
async function colar(editor: Editor, soOTexto: boolean) {
  try {
    if (!soOTexto && navigator.clipboard.read) {
      for (const item of await navigator.clipboard.read()) {
        if (item.types.includes('text/html')) return void editor.view.pasteHTML(await (await item.getType('text/html')).text());
      }
    }
    const texto = await navigator.clipboard.readText();
    if (texto) editor.view.pasteText(texto);
  } catch {
    // sem permissão de ler a área de transferência: o Ctrl+V continua valendo
  }
}

/**
 * O menu do PROMeiro no lugar do menu do navegador, no clique direito na folha (e no "mais" da barra da seleção): o
 * recortar, copiar e colar; o que se marca no selecionado (ou no texto, sem seleção); o tipo dos trechos que a seleção
 * toca, um tipo por linha, com a linha que diz o que ele faz; e o selecionar tudo.
 */
function MenuDaFolha({ editor, x, y, paraCima, fechar, comentar }: { editor: Editor; x: number; y: number; paraCima?: boolean; fechar: () => void; comentar: () => void }) {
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
  const podeColar = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText;
  const itens: ItemDoMenu[] = [
    { nome: 'Recortar', icone: 'cortavel', atalho: atalho('Mod-x'), desligado: !sel, dica: sel ? undefined : SEM_SELECAO, fazer: noTexto(() => document.execCommand('cut')) },
    { nome: 'Copiar', icone: 'copiar', atalho: atalho('Mod-c'), desligado: !sel, dica: sel ? undefined : SEM_SELECAO, fazer: noTexto(() => document.execCommand('copy')) },
    { nome: 'Colar', icone: 'colar', atalho: atalho('Mod-v'), desligado: !podeColar, fazer: noTexto(() => void colar(editor, false)) },
    { nome: 'Colar sem formatação', icone: 'texto', atalho: atalho('Mod-Shift-v'), desligado: !podeColar, dica: 'Só o texto: sem a arte do sublinhado', fazer: noTexto(() => void colar(editor, true)) },
    { nome: 'Arte', icone: 'arte', tipo: 'arte', atalho: atalho('Mod-u'), separar: true, grupo: sel ? 'Marcar o selecionado' : 'No texto', dica: sel ? 'A arte no meio da frase' : 'O trecho todo vira (ou deixa de ser) arte', fazer: noTexto(() => arteNoSelecionadoOuNoTrecho(editor, programaDaEscrita(editor))) },
    { nome: 'Comentar', icone: 'comentario', tipo: 'ficha', atalho: ATALHO_DE_COMENTAR, desligado: !sel, dica: sel ? 'A conversa no trecho; não vai no Enviar' : SEM_SELECAO, fazer: noTexto(comentar) },
    { nome: 'Timecode', icone: 'relogio', tipo: 'edicao', dica: sel ? 'Troca o selecionado pela ficha do timecode' : 'Põe a ficha do timecode no cursor', fazer: ficha('timecode') },
    { nome: 'Arquivo na rede', icone: 'arquivo', tipo: 'ficha', dica: sel ? 'Troca o selecionado pelo caminho da rede' : 'Põe o caminho da rede no cursor', fazer: ficha('arquivo') },
    ...CICLO_DOS_TIPOS.map(
      (t, i): ItemDoMenu => ({
        nome: SOBRE_O_TIPO[t].nome,
        icone: ICONE_DO_TIPO[t],
        tipo: t,
        separar: i === 0,
        grupo: i === 0 ? (trechos.length > 1 ? `Tipo dos ${trechos.length} trechos` : 'Tipo do trecho') : undefined,
        marcado: t === um,
        palpite: t === um && palpite,
        explica: SOBRE_O_TIPO[t].dica,
        dados: { 'data-escolha-tipo': t },
        fazer: noTexto(() => darTipoNaSelecao(editor, t)),
      }),
    ),
    { nome: 'Selecionar tudo', icone: 'selecionarTudo', atalho: atalho('Mod-a'), separar: true, fazer: noTexto(() => editor.commands.selectAll()) },
  ];
  return <MenuDeContexto x={x} y={y} rotulo="Texto" itens={itens} ladrilho paraCima={paraCima} alinhar={paraCima ? 'direita' : 'esquerda'} classe="menu-da-folha" fechar={fechar} />;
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
      <div className="menu-cab-escrita">
        <span>Recado para…</span>
        <span>vai no Enviar</span>
      </div>
      {recados.map(item)}
      <div className="menu-sep" />
      {ESCOLHAS_DO_COMENTARIO.filter((e) => !e.tipo).map((e) => item(e, recados.length))}
    </div>
  );
}

/* ---------- o balão da ficha ---------- */

function BalaoDaFicha({ ficha, x, y }: { ficha: { tipo: FichaNoTexto['tipo']; texto: string }; x: number; y: number }) {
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
      <div className="popover-acoes">
        <button type="button" className={`botao${arquivo ? ' primario' : ''}`} onClick={() => void copiar()} aria-live="polite">
          <Icone nome="copiar" tam={14} traco={2} />
          {copiado === 'sim' ? 'Copiado' : copiado === 'nao' ? 'Não consegui copiar' : arquivo ? 'Copiar o caminho' : 'Copiar'}
        </button>
      </div>
    </div>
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
}: {
  editor: Editor;
  escreve: boolean;
  ponte: MutableRefObject<PonteDaEscrita>;
  arteAberta: string | null;
  abrirArte: (id: string | null) => void;
  /** abre o fio do comentário (#192) no trecho selecionado: o mesmo do botão Comentar e do Ctrl+Alt+M */
  comentarOTexto: () => void;
}) {
  useVersaoDoEditor(editor);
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
  const [menuDaFolha, setMenuDaFolha] = useState<{ x: number; y: number; paraCima?: boolean } | null>(null);
  useEffect(() => {
    if (!escreve) return;
    const dom = editor.view.dom;
    const clique = (e: MouseEvent) => {
      e.preventDefault();
      const p = editor.view.posAtCoords({ left: e.clientX, top: e.clientY });
      const { from, to } = editor.state.selection;
      if (p && (from === to || p.pos < from || p.pos > to)) editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, p.pos)));
      setMenuDaFolha({ x: e.clientX, y: e.clientY });
    };
    const pedido = (e: Event) => setMenuDaFolha({ ...(e as CustomEvent<{ x: number; y: number }>).detail, paraCima: true });
    dom.addEventListener('contextmenu', clique);
    dom.addEventListener(ABRIR_O_MENU_DA_FOLHA, pedido);
    return () => {
      dom.removeEventListener('contextmenu', clique);
      dom.removeEventListener(ABRIR_O_MENU_DA_FOLHA, pedido);
    };
  }, [editor, escreve]);
  const fecharOMenuDaFolha = useCallback(() => {
    // o Esc (e a escolha) devolve o foco ao texto; o clique fora deixa o foco ir aonde ele foi
    if (document.activeElement?.closest('.menu-da-folha')) editor.view.focus();
    setMenuDaFolha(null);
  }, [editor]);

  // o menu do tipo (clique na margem) e os balões
  const [menuDoTipo, setMenuDoTipo] = useState<{ pos: number; x: number; y: number } | null>(null);
  const [ficha, setFicha] = useState<{ tipo: FichaNoTexto['tipo']; texto: string; x: number; y: number } | null>(null);
  const [palpite, setPalpite] = useState<{ pos: number; texto: string; x: number; y: number } | null>(null);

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
    abrirFicha: ({ tipo, texto, el }) => {
      const r = el.getBoundingClientRect();
      const p = naFolha(corpo(), r.left, r.bottom);
      abrirArte(null);
      setFicha({ tipo, texto, x: Math.max(0, p.x - 6), y: p.y + 8 });
    },
    aoClicar: (pos) => {
      setFicha(null);
      const m = escreve && editor.state.selection.empty ? marcaEm(editor, pos) : null;
      abrirArte(m?.nome === 'arte' ? m.id : null);
      // #464: o clique no palpite de arte abre o balão dele, embaixo do começo do trecho
      const p = escreve && editor.state.selection.empty && m?.nome !== 'arte' ? palpiteDeArteEm(editor.state, pos) : null;
      if (!p) return setPalpite(null);
      const ini = editor.view.coordsAtPos(p.de);
      const fim = editor.view.coordsAtPos(p.ate);
      const onde = naFolha(corpo(), ini.left, Math.max(ini.bottom, fim.bottom));
      setPalpite({ pos, texto: p.texto, x: Math.max(0, onde.x - 6), y: onde.y + 8 });
    },
    // #190 deixa o gancho: quando as sugestões de arte entrarem, o Tab aceita a sugestão do trecho antes de trocar o tipo
    aceitarSugestao: () => false,
  };

  // Esc e o clique fora fecham os balões (o clique no texto decide sozinho, pelo aoClicar)
  useEffect(() => {
    if (!ficha && !arteAberta && !menuDoTipo && !palpite) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setFicha(null);
      setPalpite(null);
      abrirArte(null);
    };
    const fora = (e: PointerEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo.closest('.popover, .menu, .tipo-na-margem, .ficha-do-texto, .artes-da-escrita')) return;
      setMenuDoTipo(null);
      setFicha(null);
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
  }, [ficha, arteAberta, menuDoTipo, palpite, abrirArte]);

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
      // sem lugar embaixo, o menu abre para cima do cursor: o pé é o rodapé fixo, a barra do polegar (#198) ou a janela
      const pe = Math.min(innerHeight, ...[...document.querySelectorAll('.rodape-da-escrita, .barra-do-polegar')].map((e) => e.getBoundingClientRect().top).filter((t) => t > 0)) - 8;
      const embaixo = pe - c.bottom - 6;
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
        aberto={menuDoTipo?.pos ?? null}
        abrir={(t, el) => {
          if (menuDoTipo?.pos === t.pos) return setMenuDoTipo(null);
          const r = el.getBoundingClientRect();
          const p = naFolha(corpo(), r.left, r.bottom);
          setMenuDoTipo({ pos: t.pos, x: p.x, y: p.y + 6 });
        }}
      />
      {menuDoTipo && <MenuDoTipo key={menuDoTipo.pos} editor={editor} pos={menuDoTipo.pos} x={menuDoTipo.x} y={menuDoTipo.y} fechar={() => setMenuDoTipo(null)} />}
      {menuDaFolha && <MenuDaFolha editor={editor} x={menuDaFolha.x} y={menuDaFolha.y} paraCima={menuDaFolha.paraCima} fechar={fecharOMenuDaFolha} comentar={comentarOTexto} />}
      {escolha && <MenuDoComentario x={escolha.x} y={escolha.y} acima={escolha.acima} escolher={escolherNoComentario} />}
      {menuAberto && barra && posDaBarra && <MenuDaBarra q={barra.q} lista={lista} ativo={Math.min(ativo, lista.length - 1)} x={posDaBarra.x} y={posDaBarra.y} acima={posDaBarra.acima} alturaMaxima={posDaBarra.alturaMaxima} escolher={escolherComando} apontar={setAtivo} />}
      {ficha && <BalaoDaFicha key={ficha.texto} ficha={ficha} x={ficha.x} y={ficha.y} />}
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
                  <Icone nome="subir" tam={17} traco={2} />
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

/* ---------- a lista das artes ao lado ---------- */

interface ArteNaLista {
  ordem: number;
  texto: string;
  vezes: number;
  marca: MarcaNoDoc | null;
  onde: string;
  subtipo: string;
}

/** As artes do texto (numeradas, sem repetir) com a primeira marca de cada uma: onde ela está e o tipo da arte. */
function artesNaLista(editor: Editor): ArteNaLista[] {
  const marcas = listarMarcas(editor.state.doc, 'arte');
  return artesDoTexto(editor.getJSON() as NoJSON).map((a) => {
    const k = chaveDeArte(a.texto);
    const marca = marcas.find((m) => chaveDeArte(m.texto) === k) ?? null;
    let onde = '';
    if (marca) {
      const $m = editor.state.doc.resolve(marca.from);
      const tipo = $m.parent.type.name === 'paragraph' ? tipoDoNo($m.parent).tipo : 'texto';
      onde = tipo === 'arte' ? 'trecho de arte' : tipo === 'texto' ? 'marcada no texto' : `marcada na ${SOBRE_O_TIPO[tipo].nome.toLowerCase()}`;
    }
    return { ...a, marca, onde, subtipo: normalizarSubtipo(marca?.attrs.subtipo) };
  });
}

/** A lista das artes ao lado da folha, como a da revisão: numeradas e sem repetir, no `ArtesQueRecolhem` (recolhe pelo
    cabeçalho e pelo Ctrl+Alt+A, como a da revisão). O clique leva à arte no texto e abre o balão dela (o tipo da arte,
    opcional, e a observação). */
export function ArtesDaEscrita({ editor, escreve, abrirArte, arteAberta }: { editor: Editor; escreve: boolean; abrirArte: (id: string | null) => void; arteAberta: string | null }) {
  useVersaoDoEditor(editor);
  const artes = artesNaLista(editor);
  const ir = (a: ArteNaLista) => {
    if (!a.marca) return;
    editor.chain().setTextSelection(a.marca.to).scrollIntoView().run();
    const el = editor.view.domAtPos(a.marca.from).node;
    (el instanceof HTMLElement ? el : el.parentElement)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (escreve) abrirArte(a.marca.id);
  };
  return (
    <ArtesQueRecolhem className="artes-da-escrita" n={artes.length} extra={<span className="rotulo">vão para a arte</span>}>
      <ol className="artes so-lista">
        <Vagas
          itens={artes}
          chave={(a) => chaveDeArte(a.texto)}
          como="li"
          vazio={
            <p className="suave pequeno artes-da-escrita-vazio">
              {escreve ? (
                <>
                  Selecione um trecho e use <kbd>{atalho('Mod-u')}</kbd>: a arte aparece aqui.
                </>
              ) : (
                'Nenhuma arte no texto ainda.'
              )}
            </p>
          }
        >
          {(a) => (
            <div className={`arte-da-escrita${a.marca && a.marca.id === arteAberta ? ' ativa' : ''}`}>
              <button type="button" className="arte-linha" onClick={() => ir(a)}>
                <span className="b">{a.ordem}</span>
                <span className="txt">
                  <b>{a.texto}</b>
                  <span className={a.subtipo ? '' : 'pede'}>
                    {[a.onde, a.subtipo ? nomesDosTipos(a.marca?.attrs.subtipo) : 'sem tipo', a.vezes > 1 ? `${a.vezes} vezes` : ''].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </button>
            </div>
          )}
        </Vagas>
      </ol>
      {/* em leitura, sem o atalho de escrever */}
      <p className="artes-da-escrita-nota suave pequeno">{escreve ? <>As artes saem do texto: o trecho de arte e o que você marca com {atalho('Mod-u')}.</> : 'As artes saem do texto: o trecho de arte e o sublinhado.'}</p>
    </ArtesQueRecolhem>
  );
}

/* ---------- o rodapé ---------- */

const numero = (n: number) => n.toLocaleString('pt-BR');

/** O rodapé da folha, o mesmo da revisão (`estatisticas`): as palavras, as da locução, o tempo de leitura e as artes; e
    os atalhos à vista, com o cartão "?". */
export function RodapeDaEscrita({ editor, escreve = true, comenta = true }: { editor: Editor; escreve?: boolean; comenta?: boolean }) {
  useVersaoDoEditor(editor);
  const doc = editor.getJSON() as NoJSON;
  const c = contagemDoTexto(doc);
  const nArtes = artesDoTexto(doc).length;
  return (
    <>
      <footer className="estatisticas rodape-da-escrita" aria-label="Números do roteiro">
        <span>
          <b>{numero(c.palavras)}</b> {c.palavras === 1 ? 'palavra' : 'palavras'}
        </span>
        <span>
          <b>{numero(c.locucao)}</b> na locução
        </span>
        <span className="tempo">
          ≈ <b>{duracaoLegivel(c.segundos)}</b> de leitura
        </span>
        <span>
          <b>{nArtes}</b> {nArtes === 1 ? 'arte' : 'artes'}
        </span>
        {/* os atalhos à vista: em leitura (quem só lê, o envio aberto pela Pauta), só os que valem nela; o comentar, para
            quem pode comentar */}
        <span className="dir atalhos-da-escrita">
          {escreve && (
            <>
              <span>
                <kbd>/</kbd> comandos
              </span>
              <span>
                <kbd>Tab</kbd> confirma ou troca o tipo
              </span>
              <span>
                <kbd>{atalho('Mod-u')}</kbd> arte
              </span>
            </>
          )}
          {comenta && (
            <span>
              <kbd>{ATALHO_DE_COMENTAR}</kbd> comenta
            </span>
          )}
          <span>
            <kbd>{atalho('Mod-Shift-l')}</kbd> Folha
          </span>
          <span>
            <kbd>?</kbd> atalhos
          </span>
        </span>
      </footer>
      <Atalhos tela={escreve ? 'escrita' : 'leitura'} comenta={comenta} />
    </>
  );
}
