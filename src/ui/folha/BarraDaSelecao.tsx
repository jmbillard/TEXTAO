/* A barra da seleção no computador (o pedido de 19/12). Ao selecionar um trecho, uma barrinha surge no pé da parte
   visível da folha (P24 do teste de uso: antes, logo acima da seleção), com as ações favoritas do menu do clique
   direito. Cada botão chama a mesma função que o item do menu chama (`acoesDoTexto`, #612). O lápis no fim escolhe
   quais ações ficam na barra (até seis, guardadas neste navegador), e o "···" abre o menu inteiro ali mesmo. No
   celular, o app já tem a barra da seleção no pé da tela (a `BarraDoPolegar`); esta é a do mouse. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icone } from '../icones';
import type { NomeIcone } from '../icones';
import type { Editor } from '@tiptap/core';
import { useFolha, type FolhaAberta } from './folhaAberta';
import { copiarNoTexto, fichaNoTexto, marcarComoArte, moverDeColuna, moverNoTexto, outroLado, recortarNoTexto, temSelecao, tipoNoTexto } from '../acoesDoTexto';
import type { TipoDoTrecho } from '../../modelo/trecho';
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
  /** o que ela faz: a mesma função do item do menu da folha */
  fazer: (editor: Editor, folha: FolhaAberta) => void;
  /** vale aqui? (o mover de coluna só nas Colunas) */
  vale?: (editor: Editor) => boolean;
}

const doTipo = (tipo: TipoDoTrecho) => (editor: Editor) => tipoNoTexto(editor, tipo);

export const ACOES: Acao[] = [
  { id: 'arte', nome: 'Marcar como arte', icone: 'arte', tipo: 'arte', dica: `O selecionado vira arte, no meio da frase (${atalho('Mod-u')})`, fazer: marcarComoArte },
  { id: 'comentar', nome: 'Comentar o selecionado', icone: 'comentario', dica: `Um comentário para a equipe; não vai no Enviar (${atalho('Mod-Alt-m')})`, fazer: (editor, folha) => (editor.view.focus(), folha.comentarOTexto()) },
  { id: 'recado-design', nome: 'Recado para o design', icone: 'recado', tipo: 'comentario', rotulo: 'p/ Design', dica: 'O trecho vira Design: o recado que o design lê; vai no Enviar', fazer: doTipo('comentario') },
  { id: 'recado-edicao', nome: 'Recado para a edição', icone: 'edicao', tipo: 'edicao', rotulo: 'p/ Edição', dica: 'O trecho vira Edição: o recado que a edição lê; vai no Enviar', fazer: doTipo('edicao') },
  // 19/12 (Jean): o "p/ Locução" é o tipo Para o locutor, o mesmo do menu do tipo
  { id: 'locutor', nome: 'Recado para o locutor', icone: 'locutor', tipo: 'locutor', rotulo: 'p/ Locução', dica: 'O trecho vira Para o locutor: o jeito de ler; vai no Enviar', fazer: doTipo('locutor') },
  { id: 'timecode', nome: 'Transformar em timecode', icone: 'timecode', tipo: 'edicao', dica: 'O selecionado vira a ficha do timecode', fazer: (editor) => fichaNoTexto(editor, 'timecode') },
  { id: 'arquivo', nome: 'Transformar em arquivo na rede', icone: 'arquivo', dica: 'O selecionado vira a ficha do caminho na rede', fazer: (editor) => fichaNoTexto(editor, 'arquivo') },
  { id: 'copiar', nome: 'Copiar', icone: 'copiar', dica: `Copiar (${atalho('Mod-c')})`, fazer: copiarNoTexto, vale: temSelecao },
  { id: 'recortar', nome: 'Recortar', icone: 'cortavel', dica: `Recortar (${atalho('Mod-x')})`, fazer: recortarNoTexto, vale: temSelecao },
  { id: 'mover', nome: 'Mover para a outra coluna', icone: 'direita', dica: 'Nas colunas: o selecionado vai para o vídeo ou o áudio, na mesma altura', fazer: moverDeColuna, vale: (editor) => !!outroLado(editor) },
  { id: 'subir', nome: 'Subir o trecho', icone: 'subirTrecho', dica: 'O trecho vai para antes do de cima (Alt+Shift+↑)', fazer: (editor) => moverNoTexto(editor, -1) },
  { id: 'descer', nome: 'Descer o trecho', icone: 'descerTrecho', dica: 'O trecho vai para depois do de baixo (Alt+Shift+↓)', fazer: (editor) => moverNoTexto(editor, 1) },
  { id: 'buscar', nome: 'Buscar o selecionado', icone: 'lupa', dica: `Busca o selecionado e substitui (${atalho('Mod-f')})`, fazer: (_, folha) => folha.busca.abrir() },
  { id: 'locucao', nome: 'Trecho de locução', icone: 'fala', tipo: 'locucao', rotulo: 'LOC', fazer: doTipo('locucao') },
  { id: 'sonora', nome: 'Trecho de sonora', icone: 'aspas', tipo: 'sonora', rotulo: 'SONORA', fazer: doTipo('sonora') },
  { id: 'trecho-arte', nome: 'Trecho de arte', icone: 'arte', tipo: 'arte', rotulo: 'ARTE', dica: 'O trecho todo vai para a lista da arte', fazer: doTipo('arte') },
  { id: 'trilha', nome: 'Trecho de trilha', icone: 'sonoplastia', tipo: 'trilha', rotulo: 'TRILHA', fazer: doTipo('trilha') },
  { id: 'producao', nome: 'Trecho de produção', icone: 'producao', tipo: 'producao', rotulo: 'PRODUÇÃO', fazer: doTipo('producao') },
  { id: 'locacao', nome: 'Trecho de locação', icone: 'pino', tipo: 'locacao', rotulo: 'LOCAÇÃO', fazer: doTipo('locacao') },
];
const MAXIMO = 6;
const COMECO = ['arte', 'comentar', 'recado-design', 'recado-edicao', 'locutor'];
const GUARDA = 'promeiro:escrita.favoritos-da-barra';
/** A chave do protótipo (#610): lida quando a nova ainda não tem nada; grava-se só na nova. */
const GUARDA_ANTES = 'pr-favoritos-da-barra';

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
    const l = JSON.parse(localStorage.getItem(GUARDA) ?? localStorage.getItem(GUARDA_ANTES) ?? 'null');
    if (Array.isArray(l)) {
      const lista = l.filter((id) => ACOES.some((a) => a.id === id)).slice(0, MAXIMO);
      // o "p/ Locução" (19/12) entra uma vez nas favoritas já guardadas, se couber; depois, só tira quem quiser
      if (!localStorage.getItem(`${GUARDA}.locucao`) && !localStorage.getItem(`${GUARDA_ANTES}.locucao`)) {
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

/** Onde a barra fica: presa no pé da parte visível da folha ou, com a seleção lá embaixo, no alto dela. */
export function ondeFicaABarra(folha: DOMRect, selecao: DOMRect, alturaDaBarra: number, alturaDoRodape: number, janela: { largura: number; altura: number }): { x: number; y: number; embaixo: boolean; noPe?: boolean } {
  const pe = Math.min(folha.bottom, janela.altura - alturaDoRodape, janela.altura);
  const alto = Math.max(folha.top, 0);
  const x = Math.min(Math.max(folha.left + folha.width / 2, 180), janela.largura - 180);
  return selecao.bottom > pe - alturaDaBarra - 20 ? { x, y: alto + 12, embaixo: true } : { x, y: pe - 12, embaixo: false, noPe: true };
}

const alturaDoRodape = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--altura-do-rodape')) || 0;

type Lugar = ReturnType<typeof ondeFicaABarra>;

export function BarraDaSelecao() {
  const folha = useFolha();
  const { editor, artigo, workspace, polegar, avisar, selecaoAVista, menu } = folha;
  const raiz = useRef<HTMLDivElement>(null);
  // o lugar fica depois que a barra some, para ela sumir onde estava (o esmaecer), sem voltar ao canto da tela
  const [lugar, setLugar] = useState<Lugar | null>(null);
  const [visivel, setVisivel] = useState(false);
  const [favoritos, setFavoritos] = useState<string[]>(lerFavoritos);
  const [escolhendo, setEscolhendo] = useState(false);
  const arrastando = useRef(false);
  const calada = useRef(false);
  // no celular, a seleção já tem a barra do polegar no pé da tela (quando ela está montada): esta ficava por cima do
  // "mais" dela; o menu da folha à vista (o clique direito) já mostra tudo
  const calar = polegar || !!menu.lugar;

  const medir = useCallback(() => {
    const texto = editor.isDestroyed ? null : editor.view.dom;
    const r = texto && artigo && !arrastando.current && !calada.current && !calar ? selecaoNoTexto(texto) : null;
    if (!r || !artigo) {
      setVisivel(false);
      setEscolhendo(false);
      return;
    }
    // P24 (teste de uso, 19/12/2026): no computador, a barra fica presa no pé da parte visível da folha, sempre no
    // mesmo lugar (como a do polegar do celular), e não em cima da linha de cima da seleção, onde engolia os cliques.
    // Se a seleção mesma está lá embaixo, ela sobe para o alto da parte visível
    setLugar(ondeFicaABarra(artigo.getBoundingClientRect(), r, raiz.current?.offsetHeight || 40, alturaDoRodape(), { largura: innerWidth, altura: innerHeight }));
    setVisivel(true);
  }, [editor, artigo, calar]);

  useEffect(() => {
    let quadro = 0;
    const depois = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(medir);
    };
    const desce = (e: MouseEvent) => {
      if (raiz.current?.contains(e.target as Node)) return;
      calada.current = false;
      if (!editor.isDestroyed && editor.view.dom.contains(e.target as Node)) {
        arrastando.current = true;
        setVisivel(false);
      }
    };
    const sobe = () => {
      arrastando.current = false;
      depois();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && visivel) calada.current = true;
      else if (!e.key.startsWith('Shift') && e.key !== 'Escape') calada.current = false;
      depois();
    };
    // o menu da folha que fecha (ou a barra do polegar que sai) devolve a barra à seleção que ficou
    depois();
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
  }, [medir, visivel, editor]);

  useLayoutEffect(() => {
    selecaoAVista.current = visivel;
  }, [visivel, selecaoAVista]);

  const fazer = (acao: Acao) => {
    if (editor.isDestroyed) return;
    if (acao.vale && !acao.vale(editor)) return avisar(`${acao.nome}: não vale aqui`);
    acao.fazer(editor, folha);
    requestAnimationFrame(medir);
  };

  const abrirOMenu = () => {
    const r = raiz.current?.getBoundingClientRect();
    if (editor.isDestroyed || !r) return;
    setVisivel(false);
    // sem lugar em cima, o menu desce a partir do pé da barra e do selecionado, sem cobrir nenhum dos dois
    const sel = window.getSelection();
    const doSelecionado = sel && sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect().bottom : 0;
    menu.abrir({ x: r.right, y: r.top - 6, embaixo: Math.max(r.bottom, doSelecionado) + 6, paraCima: true });
  };

  const trocar = (id: string) =>
    setFavoritos((l) => {
      const novo = l.includes(id) ? l.filter((x) => x !== id) : l.length < MAXIMO ? [...l, id] : l;
      guardarFavoritos(novo);
      return novo;
    });

  // no workspace Decupagem (Jean, 19/12), a barra só oferece o timecode e o arquivo na rede
  const naBarra = workspace === 'decupagem' ? ACOES.filter((a) => a.id === 'timecode' || a.id === 'arquivo') : favoritos.map((id) => ACOES.find((a) => a.id === id)!).filter(Boolean);
  return (
    // escondida, ela sai do Tab e do leitor de tela (o inert), mas fica no lugar para esmaecer
    <div
      ref={raiz}
      className="barra-selecao"
      role="toolbar"
      aria-label="O trecho selecionado"
      inert={!visivel || undefined}
      data-visivel={visivel ? '' : undefined}
      data-embaixo={lugar?.embaixo ? '' : undefined}
      data-no-pe={lugar?.noPe ? '' : undefined}
      style={lugar ? { left: lugar.x, top: lugar.y } : undefined}
      onMouseDown={(e) => e.preventDefault()}
    >
      {/* os ícones primeiro e os "p/" depois, com o fio entre eles (19/12, Jean) */}
      {[naBarra.filter((a) => !a.rotulo), naBarra.filter((a) => a.rotulo)].map((grupo, g) =>
        grupo.map((a, i) => [
          g === 1 && i === 0 && naBarra.some((x) => !x.rotulo) ? <span key="fio-dos-rotulos" className="barra-selecao-fio" aria-hidden="true" /> : null,
          <button key={a.id} type="button" className="barra-selecao-acao" data-tipo={a.tipo} data-com-rotulo={a.rotulo ? '' : undefined} aria-label={a.nome} title={a.dica ? `${a.nome}: ${a.dica}` : a.nome} onClick={() => fazer(a)}>
            {a.rotulo ?? <Icone nome={a.icone} tam={15} traco={2} />}
          </button>,
        ]),
      )}
      <span className="barra-selecao-fio" aria-hidden="true" />
      <button type="button" className="barra-selecao-acao" aria-label="Ajustar as ações da barra" title={`Ajustar as ações da barra: escolher até ${MAXIMO}`} aria-expanded={escolhendo} onClick={() => setEscolhendo((v) => !v)}>
        <Icone nome="ajustes" tam={15} traco={2} />
      </button>
      <button type="button" className="barra-selecao-acao" aria-label="Mais ações" title="Mais ações: o menu do clique direito" onClick={abrirOMenu}>
        <span aria-hidden="true">···</span>
      </button>
      {escolhendo && (
        <div className="menu barra-selecao-escolha" role="group" aria-label="As ações da barra">
          <div className="barra-selecao-escolha-lista">
          {ACOES.map((a) => {
            const marcada = favoritos.includes(a.id);
            const cheia = !marcada && favoritos.length >= MAXIMO;
            return (
              <button key={a.id} type="button" className="menu-item barra-selecao-opcao" data-tipo={a.tipo} aria-pressed={marcada} disabled={cheia} title={cheia ? `A barra já tem ${MAXIMO}: tire uma antes` : a.dica} onClick={() => trocar(a.id)}>
                <span className={`menu-ico${a.tipo ? ' cor' : ''}`} data-tipo={a.tipo} data-com-rotulo={a.rotulo ? '' : undefined}>
                  {a.rotulo ?? <Icone nome={a.icone} tam={14} traco={2} />}
                </span>
                <span className="menu-texto">{a.nome}</span>
                {/* a bolinha desenhada em vetor: com a sombra de dentro, o contorno saía mais grosso de um lado (19/12) */}
                <svg className="barra-selecao-marca" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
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

