import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';

/* O cursor do texto com 2 px (#460). O navegador não deixa mudar a largura do cursor (o `caret-color` só muda a cor),
   então o nativo fica transparente no texto do roteiro e um traço de 2 px é desenhado no lugar dele, pela posição que
   o ProseMirror dá (`coordsAtPos`), na cor do texto ali. Com seleção, na composição (os acentos do teclado) e fora do
   editor, volta o nativo. Pisca como o do sistema; com o movimento reduzido, fica parado (o CSS). */

/** A classe no <html> enquanto o traço está à vista: o cursor nativo do texto fica transparente. */
const COM_CURSOR = 'com-cursor-do-texto';

function cursorNaTela(view: EditorView) {
  const traco = document.createElement('div');
  traco.className = 'cursor-do-texto';
  traco.setAttribute('aria-hidden', 'true');
  let visto = '';
  let quadro = 0;
  const esconder = () => {
    traco.remove();
    document.documentElement.classList.remove(COM_CURSOR);
    visto = '';
  };
  const desenhar = () => {
    quadro = 0;
    const { selection } = view.state;
    if (!view.editable || !view.hasFocus() || !selection.empty || view.composing) return esconder();
    let c: { left: number; top: number; bottom: number };
    try {
      c = view.coordsAtPos(selection.head);
    } catch {
      return esconder();
    }
    const no = view.domAtPos(selection.head).node;
    const el = no.nodeType === 1 ? (no as HTMLElement) : no.parentElement;
    const cor = el ? getComputedStyle(el).color : '';
    if (!traco.isConnected) document.body.append(traco);
    document.documentElement.classList.add(COM_CURSOR);
    const chave = `${Math.round(c.left)}:${Math.round(c.top + scrollY)}:${Math.round(c.bottom - c.top)}:${cor}`;
    if (chave !== visto) {
      // mudou de lugar: o traço reaparece aceso (o piscar recomeça), como o nativo
      traco.style.transform = `translate(${c.left - 1 + scrollX}px, ${c.top + scrollY}px)`;
      traco.style.height = `${Math.max(12, c.bottom - c.top)}px`;
      traco.style.background = cor || 'var(--tinta)';
      traco.classList.remove('piscando');
      void traco.offsetWidth;
      traco.classList.add('piscando');
      visto = chave;
    }
    // o texto se mexe sem transação (a margem, as fontes, a rolagem de uma caixa): o traço acompanha enquanto há foco
    quadro = requestAnimationFrame(desenhar);
  };
  const pedir = () => {
    if (!quadro) quadro = requestAnimationFrame(desenhar);
  };
  view.dom.addEventListener('focus', pedir);
  view.dom.addEventListener('blur', pedir);
  view.dom.addEventListener('compositionstart', pedir);
  view.dom.addEventListener('compositionend', pedir);
  pedir();
  return {
    update: pedir,
    destroy() {
      cancelAnimationFrame(quadro);
      view.dom.removeEventListener('focus', pedir);
      view.dom.removeEventListener('blur', pedir);
      view.dom.removeEventListener('compositionstart', pedir);
      view.dom.removeEventListener('compositionend', pedir);
      esconder();
    },
  };
}

export const CursorDoTexto = Extension.create({
  name: 'cursorDoTexto',
  addProseMirrorPlugins: () => [new Plugin({ key: new PluginKey('cursorDoTexto'), view: cursorNaTela })],
});
