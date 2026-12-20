import { useEffect } from 'react';
import type { Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { ondeOCliqueCai, type CaixaDoTrecho } from '../modelo/cliqueNoVazio';

/* O clique no vazio da folha (19/12/2026, Jean): a margem dos rótulos, o branco à direita das linhas, o vão entre os
   trechos (nas Colunas, o vão da coluna) e o branco embaixo do texto levam o cursor ao trecho mais perto, como num
   editor de texto; embaixo de tudo, uma linha nova (o Enter do fim do texto). A regra mora em `modelo/cliqueNoVazio`.
   Fica de fora o que tem clique próprio: os botões, os campos, as fichas, as imagens, a célula vazia das Colunas, o
   título e a claquete da folha. */

const COM_CLIQUE_PROPRIO = 'button, a, input, textarea, select, label, [role="button"], [role="menu"], [role="dialog"], [role="listbox"], img, video, .ficha-do-texto, .celula-vazia, .folha-escrita-cabeca, .tc-no-video, [contenteditable="false"]';
/* o que mora na folha mas não é o texto (a revisão termonuclear, 19/12): o balão e a coluna dos comentários e a
   Decupagem da vista Folha. O clique ali seleciona e copia o que está escrito, sem mexer no cursor nem criar trecho. O
   player da Decupagem (`.pr-decup`, #610) também: o clique nele não leva o cursor ao primeiro trecho */
const FORA_DO_TEXTO = '.comentarios-da-folha, .balao-comentario, .decupagem, .pr-decup, table, aside';

/** A caixa do trecho para o clique: na largura dele (a coluna), mas só da primeira à última linha do texto (sem o recuo
    de cima e de baixo, nem o resto da célula esticada das Colunas). Sem texto medido, a caixa inteira. */
export function caixaDoTexto(el: HTMLElement): CaixaDoTrecho {
  const r = el.getBoundingClientRect();
  const linhas = (() => {
    try {
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].filter((l) => l.height > 0);
    } catch {
      return [];
    }
  })();
  if (!linhas.length) return { topo: r.top, base: r.bottom, esq: r.left, dir: r.right };
  return { topo: Math.min(...linhas.map((l) => l.top)), base: Math.max(...linhas.map((l) => l.bottom)), esq: r.left, dir: r.right };
}

/** O clique à direita do fim de uma linha do trecho: a posição do fim dela. Na linha que quebra no espaço, o fim é antes
    do espaço (depois dele, o cursor aparece no começo da linha de baixo). Fora disso, ou nas letras, nada. */
function fimDaLinhaClicada(editor: Editor, el: HTMLElement, x: number, y: number): number | null {
  let linhas: DOMRect[];
  try {
    const range = document.createRange();
    range.selectNodeContents(el);
    linhas = [...range.getClientRects()].filter((l) => l.height > 0 && y >= l.top && y <= l.bottom);
  } catch {
    return null;
  }
  if (!linhas.length) return null;
  const direita = Math.max(...linhas.map((l) => l.right));
  if (x <= direita + 1) return null;
  const topo = Math.min(...linhas.map((l) => l.top));
  const base = Math.max(...linhas.map((l) => l.bottom));
  const { view } = editor;
  const achado = view.posAtCoords({ left: direita - 1, top: (topo + base) / 2 });
  if (!achado) return null;
  const doc = view.state.doc;
  // anda até o último ponto que ainda fica nesta linha
  let pos = achado.pos;
  const naLinha = (p: number) => {
    try {
      const c = view.coordsAtPos(p, 1);
      return c.top < base - 1 && c.bottom > topo + 1;
    } catch {
      return false;
    }
  };
  const fimDoTrecho = doc.resolve(pos).end();
  while (pos < fimDoTrecho && naLinha(pos + 1)) pos++;
  // o espaço da quebra fica depois do cursor
  if (!naLinha(pos) && pos > 0 && /\s/.test(doc.textBetween(pos - 1, pos))) pos--;
  return pos;
}

export function useCliqueNoVazio(editor: Editor | null) {
  useEffect(() => {
    if (!editor) return;
    const texto = editor.view.dom;
    const folha = texto.closest<HTMLElement>('.folha-escrita');
    if (!folha) return;
    const baixo = (e: MouseEvent) => {
      if (e.button !== 0 || e.defaultPrevented || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || !editor.isEditable) return;
      const alvo = e.target instanceof Element ? e.target : null;
      if (!alvo || alvo.closest(COM_CLIQUE_PROPRIO) || alvo.closest(FORA_DO_TEXTO)) return;
      const trechos = [...texto.querySelectorAll<HTMLElement>(':scope > p')];
      const caixas = trechos.map(caixaDoTexto);
      // nas linhas de um trecho, o navegador já põe o cursor; no recuo dele (nas Colunas, a célula esticada até a
      // altura da linha da grade, com o branco embaixo do texto), vale a regra do vazio (Jean, 19/12)
      const noTrecho = alvo.closest('p');
      if (noTrecho && texto.contains(noTrecho)) {
        const c = caixas[trechos.indexOf(noTrecho as HTMLElement)];
        if (!c) return;
        if (e.clientY >= c.topo && e.clientY <= c.base) {
          // à direita do fim de uma linha (19/12/2026, Jean: "parece levar o cursor para o inicio da proxima linha"): o
          // fim daquela linha, também na linha quebrada no meio do trecho; nas letras, o navegador põe o cursor
          const pos = fimDaLinhaClicada(editor, noTrecho as HTMLElement, e.clientX, e.clientY);
          if (pos === null) return;
          e.preventDefault();
          editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, pos)));
          editor.view.focus();
          return;
        }
      }
      const onde = ondeOCliqueCai(e.clientX, e.clientY, caixas);
      if (!onde) return;
      e.preventDefault();
      const { view } = editor;
      const doc = view.state.doc;
      let pos: number;
      if ('linhaNova' in onde) {
        const ultimo = doc.lastChild;
        const fim = doc.content.size - 1;
        view.dispatch(view.state.tr.setSelection(TextSelection.create(doc, fim)));
        view.focus();
        // o último trecho com texto ganha a linha nova pelo Enter do próprio editor (o tipo do trecho seguinte vem dele)
        if (ultimo && ultimo.textContent.trim()) editor.commands.keyboardShortcut('Enter');
        return;
      }
      const el = trechos[onde.trecho];
      const inicio = view.posAtDOM(el, 0);
      const no = doc.resolve(inicio).parent;
      if ('fim' in onde) pos = inicio + no.content.size;
      else pos = view.posAtCoords({ left: onde.x, top: onde.y })?.pos ?? inicio;
      pos = Math.max(0, Math.min(doc.content.size, pos));
      view.dispatch(view.state.tr.setSelection(TextSelection.near(doc.resolve(pos))).scrollIntoView());
      view.focus();
    };
    folha.addEventListener('mousedown', baixo);
    return () => folha.removeEventListener('mousedown', baixo);
  }, [editor]);
}
