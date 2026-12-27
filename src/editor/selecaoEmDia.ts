/* A seleção em dia antes de cada tecla. O ProseMirror só fica sabendo que o cursor ou a seleção mudou pelo
   `selectionchange`, que o navegador manda depois da tecla que mudou. Numa máquina lenta, com digitação rápida, a tecla
   seguinte chega antes dele, e o atalho agia sobre a seleção antiga: o Ctrl+U marcava 18 das 19 letras, e o Enter partia o
   trecho onde o cursor estava antes. Aqui a seleção do navegador é lida no começo do `keydown`, na captura da janela, antes
   de qualquer atalho (os do editor e os que a tela ouve na captura do documento). */
import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { yCursorPluginKey } from 'y-prosemirror';
import type { Sala } from '../dados/colaboracao';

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

/**
 * Na sala, a mudança do colega também chega antes do `selectionchange`. O y-prosemirror guarda a seleção que o editor
 * conhece, redesenha e a devolve ao navegador: a seta ou o End que já andou voltava atrás, e o texto entrava no lugar
 * antigo. A seleção é lida logo antes dos dois redesenhos: o do texto do colega e o do cursor dele.
 */
export const SelecaoNaSala = Extension.create<{ sala: Sala | null }, { pararDeAvisar?: () => void }>({
  name: 'selecaoNaSala',
  addOptions: () => ({ sala: null }),
  addStorage: () => ({}),
  onCreate() {
    const { view } = this.editor;
    const ler = () => {
      if (!view.composing) lerASelecao(view);
    };
    // antes de a mensagem entrar no documento: lida já dentro da transação do Yjs, a mudança daqui passaria por remota
    this.storage.pararDeAvisar = this.options.sala?.antesDeReceber(ler);
    const despachar = view.props.dispatchTransaction!;
    view.setProps({
      dispatchTransaction: (tr) => {
        const cursores = tr.getMeta(yCursorPluginKey);
        if (!cursores) return despachar.call(view, tr);
        ler();
        // a transação veio com a seleção de antes da leitura: refeita sobre o estado de agora
        despachar.call(view, view.state.tr.setMeta(yCursorPluginKey, cursores));
      },
    });
  },
  onDestroy() {
    this.storage.pararDeAvisar?.();
  },
});
