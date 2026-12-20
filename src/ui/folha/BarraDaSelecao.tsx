/* Peça nova: a barra da seleção no computador (o pedido de 19/12). Ao selecionar um trecho, uma barrinha surge no pé
   da parte visível da folha (P24 do teste de uso: antes, logo acima da seleção), com as ações favoritas do menu do clique direito. Cada botão faz exatamente o que o item do menu faz: a
   barra abre o menu da folha de verdade, sem mostrá-lo, e escolhe o item. O lápis no fim escolhe quais ações ficam na
   barra (até seis, guardadas neste navegador), e o "···" abre o menu inteiro ali mesmo. No celular, o app já tem a
   barra da seleção no pé da tela (a `BarraDoPolegar`); esta é a do mouse. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icone } from '../icones';
import type { NomeIcone } from '../icones';
import { pecaNova } from './pecaNova';
import { atalho } from '../util';
import './dockDoEditor.css';

interface Acao {
  id: string;
  nome: string;
  icone: NomeIcone;
  /** a cor do tipo, como no menu */
  tipo?: string;
  /** os tipos e os recados vão pelo rótulo (como na barra do polegar do celular); as ações, pelo ícone */
  rotulo?: string;
  dica?: string;
  /** o item do menu da folha que a ação escolhe */
  achar?: (menu: HTMLElement) => HTMLButtonElement | null;
  /** ou a tecla que ela aperta na folha (as ações que ainda não estão no menu) */
  tecla?: KeyboardEventInit;
}

const itens = (menu: HTMLElement) => [...menu.querySelectorAll<HTMLButtonElement>('button.menu-item')];
const texto = (b: HTMLElement) => b.querySelector('.menu-texto')?.textContent?.trim() ?? '';
/** o item da ação (fora da grade dos tipos), pelo nome */
const peloNome = (nome: string | ((t: string) => boolean)) => (menu: HTMLElement) =>
  itens(menu).find((b) => !b.hasAttribute('data-escolha-tipo') && (typeof nome === 'string' ? texto(b) === nome : nome(texto(b)))) ?? null;
/** o item da grade dos tipos */
const doTipo = (tipo: string) => (menu: HTMLElement) => menu.querySelector<HTMLButtonElement>(`[data-escolha-tipo='${tipo}']`);

const ACOES: Acao[] = [
  { id: 'arte', nome: 'Marcar como arte', icone: 'arte', tipo: 'arte', dica: `O selecionado vira arte, no meio da frase (${atalho('Mod-u')})`, achar: peloNome('Marcar como arte') },
  { id: 'comentar', nome: 'Comentar o selecionado', icone: 'comentario', dica: `Um comentário para a equipe; não vai no Enviar (${atalho('Mod-Alt-m')})`, achar: peloNome('Comentar') },
  { id: 'recado-design', nome: 'Recado para o design', icone: 'recado', tipo: 'comentario', rotulo: 'p/ Design', dica: 'O trecho vira Design: o recado que o design lê; vai no Enviar', achar: doTipo('comentario') },
  { id: 'recado-edicao', nome: 'Recado para a edição', icone: 'edicao', tipo: 'edicao', rotulo: 'p/ Edição', dica: 'O trecho vira Edição: o recado que a edição lê; vai no Enviar', achar: doTipo('edicao') },
  // 19/12 (Jean): o "p/ Locução" é o tipo Para o locutor, o mesmo do menu do tipo
  { id: 'locutor', nome: 'Recado para o locutor', icone: 'locutor', tipo: 'locutor', rotulo: 'p/ Locução', dica: 'O trecho vira Para o locutor: o jeito de ler; vai no Enviar', achar: doTipo('locutor') },
  { id: 'timecode', nome: 'Transformar em timecode', icone: 'timecode', tipo: 'edicao', dica: 'O selecionado vira a ficha do timecode', achar: peloNome('Timecode') },
  { id: 'arquivo', nome: 'Transformar em arquivo na rede', icone: 'arquivo', dica: 'O selecionado vira a ficha do caminho na rede', achar: peloNome('Arquivo na rede') },
  { id: 'copiar', nome: 'Copiar', icone: 'copiar', dica: `Copiar (${atalho('Mod-c')})`, achar: peloNome('Copiar') },
  { id: 'recortar', nome: 'Recortar', icone: 'cortavel', dica: `Recortar (${atalho('Mod-x')})`, achar: peloNome('Recortar') },
  { id: 'mover', nome: 'Mover para a outra coluna', icone: 'direita', dica: 'Nas colunas: o selecionado vai para o vídeo ou o áudio, na mesma altura', achar: peloNome((t) => t.startsWith('Mover para o')) },
  { id: 'subir', nome: 'Subir o trecho', icone: 'subirTrecho', dica: 'O trecho vai para antes do de cima (Alt+Shift+↑)', tecla: { key: 'ArrowUp', altKey: true, shiftKey: true } },
  { id: 'descer', nome: 'Descer o trecho', icone: 'descerTrecho', dica: 'O trecho vai para depois do de baixo (Alt+Shift+↓)', tecla: { key: 'ArrowDown', altKey: true, shiftKey: true } },
  { id: 'buscar', nome: 'Buscar o selecionado', icone: 'lupa', dica: `Busca o selecionado e substitui (${atalho('Mod-f')})`, tecla: { key: 'f', ctrlKey: true } },
  { id: 'locucao', nome: 'Trecho de locução', icone: 'fala', tipo: 'locucao', rotulo: 'LOC', achar: doTipo('locucao') },
  { id: 'sonora', nome: 'Trecho de sonora', icone: 'aspas', tipo: 'sonora', rotulo: 'SONORA', achar: doTipo('sonora') },
  { id: 'trecho-arte', nome: 'Trecho de arte', icone: 'arte', tipo: 'arte', rotulo: 'ARTE', dica: 'O trecho todo vai para a lista da arte', achar: doTipo('arte') },
  { id: 'trilha', nome: 'Trecho de trilha', icone: 'sonoplastia', tipo: 'trilha', rotulo: 'TRILHA', achar: doTipo('trilha') },
  { id: 'producao', nome: 'Trecho de produção', icone: 'producao', tipo: 'producao', rotulo: 'PRODUÇÃO', achar: doTipo('producao') },
  { id: 'locacao', nome: 'Trecho de locação', icone: 'pino', tipo: 'locacao', rotulo: 'LOCAÇÃO', achar: doTipo('locacao') },
];
const MAXIMO = 6;
const COMECO = ['arte', 'comentar', 'recado-design', 'recado-edicao', 'locutor'];
const GUARDA = 'pr-favoritos-da-barra';

/** O workspace Decupagem está escolhido na Dock (o atributo que a Dock põe na raiz). */
function useWorkspaceDecupagem(): boolean {
  const [sim, setSim] = useState(() => document.documentElement.dataset.prWorkspace === 'decupagem');
  useEffect(() => {
    const o = new MutationObserver(() => setSim(document.documentElement.dataset.prWorkspace === 'decupagem'));
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-pr-workspace'] });
    return () => o.disconnect();
  }, []);
  return sim;
}

// o navegador que não guarda (a janela anônima cheia, o armazenamento bloqueado) não quebra a troca; vale até recarregar
export function guardarFavoritos(lista: string[]) {
  try {
    localStorage.setItem(GUARDA, JSON.stringify(lista));
  } catch {
    // sem armazenamento
  }
}

function lerFavoritos(): string[] {
  try {
    const l = JSON.parse(localStorage.getItem(GUARDA) ?? 'null');
    if (Array.isArray(l)) {
      const lista = l.filter((id) => ACOES.some((a) => a.id === id)).slice(0, MAXIMO);
      // o "p/ Locução" (19/12) entra uma vez nas favoritas já guardadas, se couber; depois, só tira quem quiser
      if (!localStorage.getItem(`${GUARDA}.locucao`)) {
        localStorage.setItem(`${GUARDA}.locucao`, '1');
        if (!lista.includes('locutor') && lista.length < MAXIMO) lista.push('locutor');
        localStorage.setItem(GUARDA, JSON.stringify(lista));
      }
      return lista;
    }
  } catch {
    /* sem o guardado, o começo */
  }
  return COMECO;
}

/** o retângulo da seleção, quando ela é um trecho (não só o cursor) dentro do texto que se escreve */
function selecaoNoTexto(texto: HTMLElement): DOMRect | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  if (!texto.contains(sel.anchorNode) || !texto.contains(sel.focusNode)) return null;
  if (texto.getAttribute('contenteditable') !== 'true') return null;
  const r = sel.getRangeAt(0).getBoundingClientRect();
  return r.width || r.height ? r : null;
}

function Barra({ artigo }: { artigo: HTMLElement }) {
  const raiz = useRef<HTMLDivElement>(null);
  const [onde, setOnde] = useState<{ x: number; y: number; embaixo: boolean; noPe?: boolean } | null>(null);
  const [favoritos, setFavoritos] = useState<string[]>(lerFavoritos);
  const [escolhendo, setEscolhendo] = useState(false);
  const arrastando = useRef(false);
  const calada = useRef(false);

  const medir = useCallback(() => {
    const texto = artigo.querySelector<HTMLElement>('.ProseMirror');
    // o menu da folha à vista (o clique direito) já mostra tudo: a barra sai
    const menuAberto = !!document.querySelector('.menu-da-folha') && !document.documentElement.hasAttribute('data-pr-pela-barra');
    // no celular, a seleção já tem a barra do polegar no pé da tela: esta ficava por cima do "mais" dela
    const doPolegar = !!document.querySelector('.barra-do-polegar');
    const r = texto && !arrastando.current && !calada.current && !menuAberto && !doPolegar ? selecaoNoTexto(texto) : null;
    if (!r) {
      setOnde(null);
      setEscolhendo(false);
      return;
    }
    const altura = raiz.current?.offsetHeight || 40;
    // P24 (teste de uso, 19/12/2026): no computador, a barra fica presa no pé da parte visível da folha, sempre no
    // mesmo lugar (como a do polegar do celular), e não em cima da linha de cima da seleção, onde engolia os cliques.
    // Se a seleção mesma está lá embaixo, ela sobe para o alto da parte visível
    const folha = artigo.getBoundingClientRect();
    const pe = Math.min(folha.bottom, document.querySelector('.rodape-da-escrita')?.getBoundingClientRect().top ?? innerHeight, innerHeight);
    const alto = Math.max(folha.top, 0);
    const x = Math.min(Math.max(folha.left + folha.width / 2, 180), innerWidth - 180);
    if (r.bottom > pe - altura - 20) setOnde({ x, y: alto + 12, embaixo: true });
    else setOnde({ x, y: pe - 12, embaixo: false, noPe: true });
  }, [artigo]);

  useEffect(() => {
    let quadro = 0;
    const depois = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(medir);
    };
    const desce = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('.pr-barra-selecao')) return;
      calada.current = false;
      if ((e.target as HTMLElement).closest('.ProseMirror')) {
        arrastando.current = true;
        setOnde(null);
      }
    };
    const sobe = () => {
      arrastando.current = false;
      depois();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && raiz.current?.isConnected && onde) calada.current = true;
      else if (!e.key.startsWith('Shift') && e.key !== 'Escape') calada.current = false;
      depois();
    };
    document.addEventListener('selectionchange', depois);
    document.addEventListener('mousedown', desce, true);
    document.addEventListener('mouseup', sobe, true);
    document.addEventListener('keyup', tecla, true);
    addEventListener('scroll', depois, true);
    addEventListener('resize', depois);
    return () => {
      cancelAnimationFrame(quadro);
      document.removeEventListener('selectionchange', depois);
      document.removeEventListener('mousedown', desce, true);
      document.removeEventListener('mouseup', sobe, true);
      document.removeEventListener('keyup', tecla, true);
      removeEventListener('scroll', depois, true);
      removeEventListener('resize', depois);
    };
  }, [medir, onde]);

  // a peça marcada (o contorno tracejado) anda junto com a barra; escondida, ela sai do Tab e do leitor de tela
  useLayoutEffect(() => {
    raiz.current?.toggleAttribute('inert', !onde);
    const caixa = raiz.current?.parentElement;
    if (!caixa) return;
    caixa.toggleAttribute('data-pr-visivel', !!onde);
    caixa.toggleAttribute('data-pr-embaixo', !!onde?.embaixo);
    caixa.toggleAttribute('data-pr-no-pe', !!onde?.noPe);
    if (onde) {
      caixa.style.left = `${onde.x}px`;
      caixa.style.top = `${onde.y}px`;
    }
  }, [onde]);

  const fazer = (acao: Acao) => {
    const texto = artigo.querySelector<HTMLElement>('.ProseMirror');
    const sel = window.getSelection();
    if (!texto || !sel?.rangeCount) return;
    if (acao.tecla) {
      texto.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...acao.tecla }));
      return void requestAnimationFrame(medir);
    }
    if (!acao.achar) return;
    const r = sel.getRangeAt(0).getClientRects()[0] ?? sel.getRangeAt(0).getBoundingClientRect();
    const html = document.documentElement;
    // o menu de verdade, aberto no meio do selecionado (a seleção fica) e sem aparecer
    html.setAttribute('data-pr-pela-barra', '');
    texto.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + Math.min(r.width / 2, 8), clientY: r.top + r.height / 2 }));
    let voltas = 0;
    const escolher = () => {
      const menu = document.querySelector<HTMLElement>('.menu-da-folha');
      const item = menu && acao.achar?.(menu);
      if (!menu && voltas++ < 10) return void requestAnimationFrame(escolher);
      if (item && !item.disabled) item.click();
      else {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        menu?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        dispatchEvent(new CustomEvent('pr-avisar', { detail: `${acao.nome}: não vale aqui` }));
      }
      requestAnimationFrame(() => {
        html.removeAttribute('data-pr-pela-barra');
        medir();
      });
    };
    requestAnimationFrame(escolher);
  };

  const abrirOMenu = () => {
    const texto = artigo.querySelector<HTMLElement>('.ProseMirror');
    const r = raiz.current?.getBoundingClientRect();
    if (!texto || !r) return;
    setOnde(null);
    // sem lugar em cima, o menu desce a partir do pé da barra e do selecionado, sem cobrir nenhum dos dois
    const sel = window.getSelection();
    const doSelecionado = sel && sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect().bottom : 0;
    texto.dispatchEvent(new CustomEvent('abrir-menu-da-folha', { detail: { x: r.right, y: r.top - 6, embaixo: Math.max(r.bottom, doSelecionado) + 6 } }));
  };

  const trocar = (id: string) =>
    setFavoritos((l) => {
      const novo = l.includes(id) ? l.filter((x) => x !== id) : l.length < MAXIMO ? [...l, id] : l;
      guardarFavoritos(novo);
      return novo;
    });

  // no workspace Decupagem (Jean, 19/12), a barra só oferece o timecode e o arquivo na rede
  const naDecupagem = useWorkspaceDecupagem();
  const naBarra = naDecupagem ? ACOES.filter((a) => a.id === 'timecode' || a.id === 'arquivo') : favoritos.map((id) => ACOES.find((a) => a.id === id)!).filter(Boolean);
  return (
    <div ref={raiz} className="pr-barra-selecao" role="toolbar" aria-label="O trecho selecionado" hidden={!onde} onMouseDown={(e) => e.preventDefault()}>
      {/* os ícones primeiro e os "p/" depois, com o fio entre eles (19/12, Jean) */}
      {[naBarra.filter((a) => !a.rotulo), naBarra.filter((a) => a.rotulo)].map((grupo, g) =>
        grupo.map((a, i) => [
          g === 1 && i === 0 && naBarra.some((x) => !x.rotulo) ? <span key="fio-dos-rotulos" className="pr-barra-fio" aria-hidden="true" /> : null,
          <button key={a.id} type="button" className="pr-barra-acao" data-tipo={a.tipo} data-pr-rotulo={a.rotulo ? '' : undefined} aria-label={a.nome} title={a.dica ? `${a.nome}: ${a.dica}` : a.nome} onClick={() => fazer(a)}>
            {a.rotulo ?? <Icone nome={a.icone} tam={15} traco={2} />}
          </button>,
        ]),
      )}
      <span className="pr-barra-fio" aria-hidden="true" />
      <button type="button" className="pr-barra-acao" aria-label="Ajustar as ações da barra" title={`Ajustar as ações da barra: escolher até ${MAXIMO}`} aria-expanded={escolhendo} onClick={() => setEscolhendo((v) => !v)}>
        <Icone nome="ajustes" tam={15} traco={2} />
      </button>
      <button type="button" className="pr-barra-acao" aria-label="Mais ações" title="Mais ações: o menu do clique direito" onClick={abrirOMenu}>
        <span aria-hidden="true">···</span>
      </button>
      {escolhendo && (
        <div className="menu pr-barra-escolha" role="group" aria-label="As ações da barra">
          <div className="pr-barra-escolha-lista">
          {ACOES.map((a) => {
            const marcada = favoritos.includes(a.id);
            const cheia = !marcada && favoritos.length >= MAXIMO;
            return (
              <button key={a.id} type="button" className="menu-item pr-barra-opcao" data-tipo={a.tipo} aria-pressed={marcada} disabled={cheia} title={cheia ? `A barra já tem ${MAXIMO}: tire uma antes` : a.dica} onClick={() => trocar(a.id)}>
                <span className={`menu-ico${a.tipo ? ' cor' : ''}`} data-tipo={a.tipo} data-pr-rotulo={a.rotulo ? '' : undefined}>
                  {a.rotulo ?? <Icone nome={a.icone} tam={14} traco={2} />}
                </span>
                <span className="menu-texto">{a.nome}</span>
                {/* a bolinha desenhada em vetor: com a sombra de dentro, o contorno saía mais grosso de um lado (19/12) */}
                <svg className="pr-barra-marca" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <circle cx="5" cy="5" r="4.25" />
                </svg>
              </button>
            );
          })}
          </div>
        </div>
      )}
    </div>
  );
}

export const BarraDaSelecao = pecaNova('BarraDaSelecao', Barra);
