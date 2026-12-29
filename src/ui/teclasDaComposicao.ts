const DA_COMPOSICAO = ['Escape', 'Enter', 'ArrowUp', 'ArrowDown'];

/**
 * O Esc e o Enter que cancelam ou confirmam um acento em composição, e as setas entre as sugestões dele, são do campo:
 * nenhuma escuta do app os recebe, e o navegador segue com o acento. Vale para todo campo, de hoje e de depois. No Safari,
 * a tecla que encerra a composição já chega sem o `isComposing`, com o código 229; no texto rico, o ProseMirror conta com
 * ela.
 */
export function guardarAsTeclasDaComposicao() {
  addEventListener(
    'keydown',
    (e) => {
      if (!DA_COMPOSICAO.includes(e.key)) return;
      const doSafari = e.keyCode === 229 && !(e.target instanceof HTMLElement && e.target.isContentEditable);
      if (e.isComposing || doSafari) e.stopImmediatePropagation();
    },
    true,
  );
}
