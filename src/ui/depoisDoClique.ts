/* O que muda o layout ao perder o foco espera o clique terminar (#411). Um campo que fecha quando perde o foco (o da
   subpasta nova, vazio) some no pointerdown do clique noutra peça; o que estava embaixo dele sobe (ou, com a área rolada
   até o fim, tudo desce) e o pointerup cai noutro lugar: o clique se perde. Com o botão do ponteiro apertado, `depoisDoClique`
   adia o que muda o layout para depois do pointerup (e do click, que vem logo depois dele); pelo teclado, roda na hora. */

let apertado = false;
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', () => (apertado = true), true);
  const soltou = () => (apertado = false);
  document.addEventListener('pointerup', soltou, true);
  document.addEventListener('pointercancel', soltou, true);
}

/** Roda `f` agora ou, com um clique em andamento (o ponteiro apertado), logo depois que ele termina. */
export function depoisDoClique(f: () => void) {
  if (!apertado) return f();
  const fim = () => {
    window.removeEventListener('pointerup', fim, true);
    window.removeEventListener('pointercancel', fim, true);
    // o click é entregue logo depois do pointerup, na mesma volta: o setTimeout vem depois dele
    setTimeout(f, 0);
  };
  window.addEventListener('pointerup', fim, true);
  window.addEventListener('pointercancel', fim, true);
}
