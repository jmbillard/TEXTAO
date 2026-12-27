/* A seleção em dia antes de cada tecla. O ProseMirror só fica sabendo que o cursor ou a seleção mudou pelo
   `selectionchange`, que o navegador manda depois da tecla que mudou. Numa máquina lenta, com digitação rápida, a tecla
   seguinte chega antes dele, e o atalho agia sobre a seleção antiga: o Ctrl+U marcava 18 das 19 letras, e o Enter partia o
   trecho onde o cursor estava antes. Aqui a seleção do navegador é lida no começo do `keydown`, na captura da janela, antes
   de qualquer atalho (os do editor e os que a tela ouve na captura do documento). */
import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';

/**
 * Lê já o que o `selectionchange` leria. O ProseMirror não tem caminho público para isso: o `flush` do observador dele é a
 * mesma leitura do evento. Montar a seleção à mão (`posAtDOM` e `setSelection`) perderia o que ela já trata: a seleção de
 * nó, a da coluna, o foco fora do editor e a seleção que não mudou, que não gera transação.
 */
function lerASelecao(view: EditorView) {
  (view as unknown as { domObserver: { flush: () => void } }).domObserver.flush();
}

export const SelecaoEmDia = Extension.create({
  name: 'selecaoEmDia',
  addProseMirrorPlugins: () => [
    new Plugin({
      key: new PluginKey('selecaoEmDia'),
      view: (view) => {
        const antesDaTecla = (e: KeyboardEvent) => {
          // na composição (o acento, o IME, o 229 do teclado do celular), quem dita a hora de ler é o ProseMirror
          if (e.isComposing || view.composing || e.keyCode === 229 || !view.dom.contains(e.target as Node)) return;
          lerASelecao(view);
        };
        window.addEventListener('keydown', antesDaTecla, true);
        return { destroy: () => window.removeEventListener('keydown', antesDaTecla, true) };
      },
    }),
  ],
});
