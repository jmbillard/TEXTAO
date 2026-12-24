import type { Editor } from '@tiptap/core';
import type { Node as NoPM } from '@tiptap/pm/model';
import { semMovimento } from './util';
import { msDoToken } from './msDoToken';

/* Ir ao trecho (#460): um caminho só para a Decupagem, o Material, o Tempo, as Artes e os palpites. */

/** Os trechos do texto (os parágrafos, também os das colunas), cada um com a posição dele, na ordem do `trechosDoDoc`
    (o número do trecho que o modelo dá é o índice aqui). */
export function trechosComPosicao(doc: NoPM): { no: NoPM; onde: number }[] {
  const trechos: { no: NoPM; onde: number }[] = [];
  doc.descendants((no, onde) => {
    if (no.type.name !== 'paragraph') return true;
    trechos.push({ no, onde });
    return false;
  });
  return trechos;
}

/** A posição do trecho de número `n`, ou null. */
export const posDoTrecho = (doc: NoPM, n: number): number | null => trechosComPosicao(doc)[n]?.onde ?? null;

/**
 * Leva a folha até o trecho em `onde` e o realça por um instante. O realce é uma marca por cima da linha, dentro da
 * folha, e não uma classe na linha: no texto que se edita, o ProseMirror redesenha a linha e a tiraria. Com `cursor`, o
 * cursor vai para lá e o texto ganha o foco (`focar: false` deixa o foco onde está, para quem abre um balão em seguida).
 */
export function irAoTrecho(editor: Editor, onde: number, { cursor, focar = true }: { cursor?: number; focar?: boolean } = {}) {
  if (cursor !== undefined) {
    const ir = editor.chain().setTextSelection(cursor);
    (focar ? ir.focus(undefined, { scrollIntoView: false }) : ir).run();
  }
  const el = editor.view.nodeDOM(onde);
  if (!(el instanceof HTMLElement)) return;
  el.scrollIntoView({ block: 'center', behavior: semMovimento() ? 'auto' : 'smooth' });
  // a folha da revisão ou o corpo da folha de escrita (fora do texto que se edita)
  const folha = el.closest<HTMLElement>('.folha, .folha-escrita-corpo') ?? el.parentElement;
  if (!folha) return;
  folha.querySelector(':scope > .linha-realcada')?.remove();
  const r = el.getBoundingClientRect();
  const f = folha.getBoundingClientRect();
  const marca = document.createElement('span');
  marca.className = 'linha-realcada';
  marca.setAttribute('aria-hidden', 'true');
  Object.assign(marca.style, { top: `${r.top - f.top - 2}px`, left: `${r.left - f.left - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 4}px` });
  folha.appendChild(marca);
  setTimeout(() => marca.remove(), msDoToken('--tempo-do-realce'));
}
