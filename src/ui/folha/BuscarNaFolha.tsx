/* Peça nova: o buscar e substituir da folha (19/12, "tudo funcionando como um editor de texto de verdade"). O Ctrl+F
   (Cmd+F) com o cursor na folha abre a caixa no alto da folha, à direita; o Ctrl+Shift+H (Cmd+Shift+H) já abre com o
   substituir. Acha sem caixa e sem acento ("sabado" acha "SÁBADO"), marca todos os achados no texto e leva ao atual
   (Enter, Shift+Enter, as setas). Substituir troca o atual; Substituir todos troca tudo numa transação só (um Ctrl+Z
   desfaz tudo). Num achado em caixa alta (a locução), o substituto vai em caixa alta também. O Esc fecha e devolve o
   cursor à folha, no achado. Mexe no editor de verdade da folha (o TipTap que o app já monta). */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as TeclaNoCampo } from 'react';
import { createPortal } from 'react-dom';
import { Icone } from '../icones';
import { semAcento } from '../../modelo/vocabularios';
import { pecaNova } from './pecaNova';
import { atalho } from '../util';
import './dockDoEditor.css';

/* o pouco do TipTap e do ProseMirror que a peça usa (o editor que a folha guarda no elemento dela) */
interface No {
  isText: boolean;
  isTextblock: boolean;
  text?: string;
  nodeSize: number;
  forEach: (f: (filho: No, offset: number) => void) => void;
}
interface Editor {
  state: { doc: No & { descendants: (f: (no: No, pos: number) => boolean | void) => void }; selection: { from: number; to: number }; tr: Transacao };
  view: { dispatch: (tr: Transacao) => void; domAtPos: (pos: number) => { node: Node; offset: number }; focus: () => void; dom: HTMLElement };
  commands: { setTextSelection: (r: { from: number; to: number }) => boolean; scrollIntoView: () => boolean; focus: () => boolean };
  on: (e: 'update' | 'selectionUpdate', f: () => void) => void;
  off: (e: 'update' | 'selectionUpdate', f: () => void) => void;
}
interface Transacao {
  insertText: (texto: string, de: number, ate: number) => Transacao;
  delete: (de: number, ate: number) => Transacao;
  scrollIntoView: () => Transacao;
}
interface Achado {
  de: number;
  ate: number;
  texto: string;
}

const simples = (c: string) => {
  const s = semAcento(c);
  return s.length === 1 ? s : c.toLowerCase();
};

/** Os achados no documento: trecho a trecho, sem caixa e sem acento, sem atravessar uma ficha ou uma imagem. Cada
    caractere do texto plano guarda o lugar do caractere de onde veio, no documento e no texto: o emoji ocupa duas
    posições, e a letra pode mudar de tamanho na caixa baixa (#610). */
export function acharNaFolha(editor: Editor, busca: string): Achado[] {
  const alvo = [...busca].map(simples).join('');
  if (!alvo.trim()) return [];
  const achados: Achado[] = [];
  editor.state.doc.descendants((no, pos) => {
    if (!no.isTextblock) return true;
    // o texto do trecho; o que não é texto (ficha, imagem) vira uma quebra
    let plano = '';
    let original = '';
    const origem: { de: number; ate: number; oDe: number; oAte: number }[] = [];
    const juntar = (c: string, feito: string, de: number) => {
      for (let k = 0; k < feito.length; k++) origem.push({ de, ate: de + c.length, oDe: original.length, oAte: original.length + c.length });
      plano += feito;
      original += c;
    };
    no.forEach((filho, offset) => {
      const inicio = pos + 1 + offset;
      if (!filho.isText || !filho.text) return juntar('\n', '\n', inicio);
      let u = 0;
      for (const c of filho.text) {
        juntar(c, simples(c), inicio + u);
        u += c.length;
      }
    });
    for (let i = plano.indexOf(alvo); i >= 0; i = plano.indexOf(alvo, i + alvo.length)) {
      const primeiro = origem[i];
      const ultimo = origem[i + alvo.length - 1];
      achados.push({ de: primeiro.de, ate: ultimo.ate, texto: original.slice(primeiro.oDe, ultimo.oAte) });
    }
    return false;
  });
  return achados;
}

const emCaixaAlta = (t: string) => /\p{L}/u.test(t) && t === t.toUpperCase() && t !== t.toLowerCase();

/** O achado na tela: a página (ou a caixa que rola em volta da folha) anda até ele ficar no meio, quando está fora da
    vista ou coberto pela caixa da busca. */
function mostrarNaTela(editor: Editor, a: Achado, caixa: Element | null) {
  let rect: DOMRect;
  try {
    const { node, offset } = editor.view.domAtPos(a.de);
    const r = document.createRange();
    r.setStart(node, offset);
    r.collapse(true);
    rect = r.getBoundingClientRect();
    if (!rect.height) rect = (node instanceof Element ? node : node.parentElement)!.getBoundingClientRect();
  } catch {
    return;
  }
  const alto = Math.max(16, caixa?.getBoundingClientRect().bottom ?? 0) + 16;
  if (rect.top >= alto && rect.bottom <= innerHeight - 48) return;
  let rolo: HTMLElement | null = editor.view.dom.parentElement;
  while (rolo && rolo !== document.body) {
    const o = getComputedStyle(rolo).overflowY;
    if ((o === 'auto' || o === 'scroll') && rolo.scrollHeight > rolo.clientHeight) break;
    rolo = rolo.parentElement;
  }
  const passo = rect.top - (alto + innerHeight) / 2;
  const jeito: ScrollBehavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  if (rolo && rolo !== document.body) rolo.scrollBy({ top: passo, behavior: jeito });
  else scrollBy({ top: passo, behavior: jeito });
}

/** As marcas no texto pela API de destaques do navegador (sem mexer no documento); sem ela, só o atual, pela seleção. */
const DESTAQUES = (globalThis as { CSS?: { highlights?: Map<string, unknown> } }).CSS?.highlights;
const Destaque = (globalThis as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
function marcar(editor: Editor, achados: Achado[], atual: number) {
  if (!DESTAQUES || !Destaque) return;
  const faixa = (a: Achado) => {
    try {
      const de = editor.view.domAtPos(a.de);
      const ate = editor.view.domAtPos(a.ate);
      const r = document.createRange();
      r.setStart(de.node, de.offset);
      r.setEnd(ate.node, ate.offset);
      return r;
    } catch {
      return null;
    }
  };
  const todos = achados.map(faixa).filter((r): r is Range => !!r);
  DESTAQUES.set('pr-busca', new Destaque(...todos));
  const r = achados[atual] && faixa(achados[atual]);
  if (r) DESTAQUES.set('pr-busca-atual', new Destaque(r));
  else DESTAQUES.delete('pr-busca-atual');
}
const desmarcar = () => {
  DESTAQUES?.delete('pr-busca');
  DESTAQUES?.delete('pr-busca-atual');
};

function Buscar({ artigo }: { artigo: HTMLElement }) {
  const [aberta, setAberta] = useState(false);
  const [trocando, setTrocando] = useState(false);
  const [busca, setBusca] = useState('');
  const [troca, setTroca] = useState('');
  const [atual, setAtual] = useState(0);
  // o achado que a página já mostrou: editar o texto com a busca aberta não rola de novo
  const mostrado = useRef('');
  const [versao, setVersao] = useState(0);
  const campo = useRef<HTMLInputElement>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const fecharAgora = useRef<() => void>(() => undefined);
  // na Dock aberta, a busca abre dentro dela, embaixo do Buscar, sem cobrir nada da folha (Jean, 19/12: "buscar ainda
  // está cagado"); sem a Dock aberta (estreita, celular), fica presa no alto da folha, à direita
  const [lugar, setLugar] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!aberta) return;
    let quadro = 0;
    const achar = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => setLugar(document.querySelector<HTMLElement>('[data-pr-busca-lugar]')));
    };
    achar();
    const o = new MutationObserver(achar);
    o.observe(document.body, { childList: true, subtree: true });
    return () => {
      o.disconnect();
      cancelAnimationFrame(quadro);
    };
  }, [aberta]);
  useLayoutEffect(() => {
    const caixa = raiz.current?.parentElement;
    if (!caixa || !aberta || lugar) return;
    const por = () => {
      // presa à coluna do texto, nunca sobre a lateral (Jean, 19/12: a caixa cobria a claquete)
      const r = artigo.getBoundingClientRect();
      const texto = artigo.querySelector('.ProseMirror')?.getBoundingClientRect();
      const lado = artigo.parentElement?.querySelector(':scope > aside')?.getBoundingClientRect();
      const topo = document.querySelector('.escrita-barra')?.getBoundingClientRect().bottom ?? 56;
      // a lateral só conta quando está à direita do texto (P9, teste de uso: com a folha rolada, o "aside" achado era outro,
      // à esquerda, e a caixa abria fora da tela)
      const ladoADireita = lado && lado.width && texto && lado.left > texto.left ? lado.left - 16 : Infinity;
      const direita = Math.max(332, Math.min(texto?.right ?? r.right - 12, r.right - 12, ladoADireita));
      // P9: no alto da parte visível da folha (com a página rolada, a barra do alto sai da tela e a caixa ia junto)
      caixa.style.top = `${Math.max(r.top, topo, 0) + 10}px`;
      caixa.style.left = `${direita}px`;
    };
    por();
    addEventListener('scroll', por, true);
    addEventListener('resize', por);
    return () => {
      removeEventListener('scroll', por, true);
      removeEventListener('resize', por);
    };
  }, [aberta, artigo, lugar]);
  const editor = useCallback(() => (artigo.querySelector('.ProseMirror') as (HTMLElement & { editor?: Editor }) | null)?.editor ?? null, [artigo]);

  const abrir = useCallback(
    (comTroca: boolean) => {
      const ed = editor();
      const { from, to } = ed?.state.selection ?? { from: 0, to: 0 };
      // a seleção curta, de uma linha, vira a busca
      if (ed && to > from && to - from < 60) {
        const sel = window.getSelection()?.toString() ?? '';
        if (sel && !sel.includes('\n')) setBusca(sel);
      }
      setAberta(true);
      setTrocando((v) => v || comTroca);
      // P9 (teste de uso, 19/12/2026): o Ctrl+Shift+H abre com o cursor no "Substituir por"; o Ctrl+F, no buscar, selecionado
      requestAnimationFrame(() => {
        campo.current?.select();
        const alvo = comTroca ? raiz.current?.querySelector<HTMLInputElement>('input[aria-label="Substituir por"]') : campo.current;
        alvo?.focus();
        if (comTroca) alvo?.select();
      });
    },
    [editor],
  );
  // o Ctrl+F e o Ctrl+Shift+H da folha; e o Buscar da Dock (o evento pr-buscar)
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      // P9: de qualquer lugar da tela da folha (o foco no corpo da página também), menos de outro campo de digitar
      const alvo = e.target as HTMLElement | null;
      const deOutroCampo = !!alvo?.closest?.('input, textarea, select') && !alvo.closest('.pr-busca');
      if (!mod || e.altKey || deOutroCampo || !artigo.isConnected) return;
      // pela tecla física também (no Mac com o teclado de outra língua, o "f" pode vir com outra letra)
      const k = e.code === 'KeyF' ? 'f' : e.code === 'KeyH' ? 'h' : e.key.toLowerCase();
      // o Substituir é só o Ctrl+Shift+H (no Mac, o Cmd+H esconde o navegador)
      if (k !== 'f' && !(k === 'h' && e.shiftKey)) return;
      e.preventDefault();
      abrir(k === 'h');
    };
    const pedido = (e: Event) => ((e as CustomEvent<boolean | undefined>).detail === false ? fecharAgora.current() : abrir(false));
    document.addEventListener('keydown', tecla, true);
    addEventListener('pr-buscar', pedido);
    return () => {
      document.removeEventListener('keydown', tecla, true);
      removeEventListener('pr-buscar', pedido);
    };
  }, [artigo, abrir]);
  // a Dock acende o Buscar enquanto a caixa está aberta
  useEffect(() => void dispatchEvent(new CustomEvent('pr-busca', { detail: aberta })), [aberta]);

  // o texto mudou: os achados de novo
  useEffect(() => {
    const ed = editor();
    if (!ed || !aberta) return;
    const mudou = () => setVersao((v) => v + 1);
    ed.on('update', mudou);
    return () => ed.off('update', mudou);
  }, [aberta, editor]);

  const ed = aberta ? editor() : null;
  const achados = ed ? acharNaFolha(ed, busca) : [];
  const n = achados.length;
  const i = n ? Math.min(atual, n - 1) : 0;

  useLayoutEffect(() => {
    if (!ed || !aberta) return desmarcar();
    marcar(ed, achados, i);
    // a página rola até o achado atual, também enquanto se digita (Jean, 19/12: "não tem scroll da página para mostrar
    // o termo buscado na tela"): no meio da janela, só quando ele está fora da vista ou embaixo da caixa da busca
    const chave = `${busca}|${i}`;
    if (n && mostrado.current !== chave) mostrarNaTela(ed, achados[i], campo.current?.closest('.pr-busca') ?? null);
    mostrado.current = n ? chave : '';
    return desmarcar;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberta, busca, i, versao, n]);

  const ir = (para: number) => {
    if (!ed || !n) return;
    const j = (para + n) % n;
    setAtual(j);
    const a = achados[j];
    ed.commands.setTextSelection({ from: a.de, to: a.ate });
    // a rolagem até ele vem do efeito do achado atual
    campo.current?.focus();
  };
  const trocarUm = () => {
    if (!ed || !n) return;
    const a = achados[i];
    const novo = emCaixaAlta(a.texto) ? troca.toUpperCase() : troca;
    const tr = novo ? ed.state.tr.insertText(novo, a.de, a.ate) : ed.state.tr.delete(a.de, a.ate);
    ed.view.dispatch(tr.scrollIntoView());
  };
  const trocarTodos = () => {
    if (!ed || !n) return;
    let tr = ed.state.tr;
    // de trás para a frente: as posições de antes continuam valendo
    for (const a of [...achados].reverse()) {
      const novo = emCaixaAlta(a.texto) ? troca.toUpperCase() : troca;
      tr = novo ? tr.insertText(novo, a.de, a.ate) : tr.delete(a.de, a.ate);
    }
    ed.view.dispatch(tr);
    dispatchEvent(new CustomEvent('pr-avisar', { detail: `${n} ${n === 1 ? 'troca' : 'trocas'}. ${atalho('Mod-z')} desfaz todas.` }));
  };
  const fechar = () => {
    setAberta(false);
    desmarcar();
    const e = editor();
    if (!e) return;
    if (n) e.commands.setTextSelection({ from: achados[i].de, to: achados[i].ate });
    e.commands.focus();
    // P6 (teste de uso, 19/12/2026): o achado que fica selecionado continua com o destaque dele enquanto a seleção
    // existir, para ninguém digitar por cima sem ver
    if (n) {
      const a = achados[i];
      requestAnimationFrame(() => marcar(e, [a], 0));
      const soltar = () => {
        desmarcar();
        e.off('selectionUpdate', soltar);
        e.off('update', soltar);
      };
      setTimeout(() => (e.on('selectionUpdate', soltar), e.on('update', soltar)), 0);
    }
  };
  fecharAgora.current = fechar;
  // P9: o Esc fecha também com o foco fora da caixa, na folha ou no corpo da página (o "Todos" que fica apagado depois
  // de trocar tudo solta o foco no corpo)
  useEffect(() => {
    if (!aberta) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // o editor cancela todo Esc: do texto, vale quando não há menu nem balão aberto
      const doTexto = !!(e.target as HTMLElement).closest?.('.ProseMirror') && !document.querySelector('[role="menu"], [role="listbox"], [role="dialog"], .balao-comentario.escrevendo');
      if (e.defaultPrevented && !doTexto) return;
      const a = document.activeElement;
      if (a && a !== document.body && !raiz.current?.contains(a) && !artigo.contains(a)) return;
      if (raiz.current?.contains(a)) return; // o da caixa trata ele mesmo
      fecharAgora.current();
    };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [aberta, artigo]);
  const teclaNoCampo = (e: TeclaNoCampo<HTMLInputElement>) => {
    if (e.key === 'Escape') return (e.preventDefault(), fechar());
    if (e.key === 'Enter' && e.currentTarget === campo.current) return (e.preventDefault(), ir(e.shiftKey ? i - 1 : i + 1));
    if (e.key === 'Enter') return (e.preventDefault(), e.metaKey || e.ctrlKey ? trocarTodos() : trocarUm());
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.currentTarget === campo.current) return (e.preventDefault(), ir(e.key === 'ArrowUp' ? i - 1 : i + 1));
  };

  const caixa = (
    <div
      ref={raiz}
      className={lugar ? 'pr-busca pr-busca-na-dock' : 'pr-busca'}
      role="search"
      aria-label="Buscar na folha"
      hidden={!aberta}
      data-pr-aberta={aberta ? '' : undefined}
      // P9: o Esc fecha com o foco em qualquer lugar da caixa (antes, só nos campos: depois do "Todos", não fechava)
      onKeyDown={(e) => e.key === 'Escape' && !e.defaultPrevented && (e.preventDefault(), fechar())}
    >
      {/* o campo é o da lupa do app (a BuscaNaLupa): o mesmo desenho, sem a borda laranja */}
      <label className="busca lupa aberta pr-busca-rotulo">
        <Icone nome="lupa" tam={15} traco={2} />
        <input
          ref={campo}
          type="search"
          aria-label="Buscar"
          placeholder="Buscar no roteiro"
          value={busca}
          spellCheck={false}
          onChange={(e) => (setBusca(e.target.value), setAtual(0))}
          onKeyDown={teclaNoCampo}
        />
      </label>
      <div className="pr-busca-linha">
        <span className="pr-busca-conta" aria-live="polite" title="Sem caixa e sem acento">
          {busca.trim() ? (n ? `${i + 1} de ${n}` : 'nada') : ''}
        </span>
        <button type="button" className="botao-icone pequeno" aria-label="O anterior" title="O anterior (Shift+Enter)" disabled={!n} onClick={() => ir(i - 1)}>
          <Icone nome="cima" tam={15} traco={2} />
        </button>
        <button type="button" className="botao-icone pequeno" aria-label="O próximo" title="O próximo (Enter)" disabled={!n} onClick={() => ir(i + 1)}>
          <Icone nome="baixo" tam={15} traco={2} />
        </button>
        <span className="pr-busca-espaco" />
        <button type="button" className="botao-texto pr-busca-texto" aria-expanded={trocando} title={`Substituir (${atalho('Mod-Shift-h')})`} onClick={() => setTrocando((v) => !v)}>
          Substituir
        </button>
        <button type="button" className="botao-icone pequeno" aria-label="Fechar" title="Fechar (Esc)" onClick={fechar}>
          <Icone nome="fechar" tam={14} traco={2} />
        </button>
      </div>
      {trocando && (
        <>
          <label className="busca aberta pr-busca-rotulo">
            <Icone nome="lapis" tam={15} traco={2} />
            <input type="text" aria-label="Substituir por" placeholder="Substituir por" value={troca} spellCheck={false} onChange={(e) => setTroca(e.target.value)} onKeyDown={teclaNoCampo} />
          </label>
          <div className="pr-busca-linha pr-busca-troca">
            <button type="button" className="botao pr-busca-trocar" disabled={!n} title="Troca o achado atual (Enter)" onClick={trocarUm}>
              Substituir
            </button>
            <button type="button" className="botao pr-busca-trocar" disabled={!n} title={`Troca todos de uma vez; ${atalho('Mod-z')} desfaz (${atalho('Mod-Enter')})`} onClick={trocarTodos}>
              Todos
            </button>
          </div>
        </>
      )}
    </div>
  );
  // P9 (teste de uso, 19/12/2026): sem a Dock aberta, a caixa mora no corpo da página, fora da folha (que anima com
  // transform e prendia o position: fixed nela: com a página rolada, a caixa saía da tela)
  return createPortal(lugar ? caixa : <div className="pr-busca-solta">{caixa}</div>, lugar ?? document.body);
}

export const BuscarNaFolha = pecaNova('BuscarNaFolha', Buscar);
