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

/** Quanto a mudança do colega espera por uma composição parada: o mesmo prazo com que o ProseMirror desiste dela no Android. */
export const COMPOSICAO_PARADA_MS = 5000;
/** Quanto ela espera, no total, por uma composição que não para. */
export const COMPOSICAO_MAXIMA_MS = 10_000;

/**
 * Na sala, a mudança do colega também chega antes do `selectionchange`. O y-prosemirror guarda a seleção que o editor
 * conhece, redesenha e a devolve ao navegador: a seta ou o End que já andou voltava atrás, e o texto entrava no lugar
 * antigo. A seleção é lida logo antes dos dois redesenhos: o do texto do colega e o do cursor dele.
 *
 * Durante a composição, os dois redesenhos esperam. Se o colega muda o nó de texto em que se compõe, o ProseMirror
 * reescreve o nó (`nodeValue`), e o Chromium larga a composição sem mandar o `compositionend`: a letra acentuada entrava
 * ao lado do acento, em vez de no lugar dele ("´é"). O que se escreve aqui continua saindo. Numa composição emendada na
 * outra, o que esperou entra entre as duas.
 */
export const SelecaoNaSala = Extension.create<{ sala: Sala | null }, { desligar?: () => void }>({
  name: 'selecaoNaSala',
  addOptions: () => ({ sala: null }),
  addStorage: () => ({}),
  onCreate() {
    const { view } = this.editor;
    const { sala } = this.options;
    const ler = () => {
      if (!view.composing) lerASelecao(view);
    };
    // antes de a mensagem entrar no documento: lida já dentro da transação do Yjs, a mudança daqui passaria por remota
    const pararDeAvisar = sala?.antesDeReceber(ler);

    let segurando = false;
    let desde = 0;
    let prazo: ReturnType<typeof setTimeout>;
    const soltar = () => {
      segurando = false;
      sala?.segurar(false);
      view.dispatch(view.state.tr.setMeta(yCursorPluginKey, { awarenessUpdated: true }));
    };
    const aoCompor = () => {
      if (!segurando) desde = Date.now();
      segurando = true;
      sala?.segurar(true);
      clearTimeout(prazo);
      prazo = setTimeout(soltar, Math.min(COMPOSICAO_PARADA_MS, desde + COMPOSICAO_MAXIMA_MS - Date.now()));
    };
    const aoComecar = () => {
      if (segurando) soltar();
      aoCompor();
    };
    // na vez seguinte: ao fim do `compositionend`, o navegador ainda põe o cursor pela conta de letras de antes dele
    const aoTerminar = () => {
      clearTimeout(prazo);
      prazo = setTimeout(soltar);
    };
    // na captura, antes de o ProseMirror entrar na composição nova
    view.dom.addEventListener('compositionstart', aoComecar, true);
    view.dom.addEventListener('compositionupdate', aoCompor);
    view.dom.addEventListener('compositionend', aoTerminar);
    this.storage.desligar = () => {
      clearTimeout(prazo);
      view.dom.removeEventListener('compositionstart', aoComecar, true);
      view.dom.removeEventListener('compositionupdate', aoCompor);
      view.dom.removeEventListener('compositionend', aoTerminar);
      pararDeAvisar?.();
      sala?.segurar(false);
    };

    const despachar = view.props.dispatchTransaction!;
    view.setProps({
      dispatchTransaction: (tr) => {
        const cursores = tr.getMeta(yCursorPluginKey);
        if (!cursores) return despachar.call(view, tr);
        // o cursor de quem digita aponta para letras que ainda não entraram: redesenhado agora, sumiria
        if (segurando) return;
        ler();
        // a transação veio com a seleção de antes da leitura: refeita sobre o estado de agora
        despachar.call(view, view.state.tr.setMeta(yCursorPluginKey, cursores));
      },
    });
  },
  onDestroy() {
    this.storage.desligar?.();
  },
});
