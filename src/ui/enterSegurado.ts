/** Quanto depois do primeiro um Enter ainda é o toque duplo. */
const TOQUE_DUPLO_MS = 500;

/** O Enter que levou a pessoa ao texto não abre trechos vazios nele: as repetições dele até ela soltar e o segundo Enter
    de um toque duplo ficam de fora. Qualquer outra tecla encerra. */
export function largarOEnterSegurado() {
  const comecou = performance.now();
  let soltou = false;
  // pela hora da tecla: montar a folha pode segurar a página por mais tempo que o toque duplo
  const passou = (e: KeyboardEvent) => e.timeStamp - comecou >= TOQUE_DUPLO_MS;
  const tecla = (e: KeyboardEvent) => {
    // sem o soltar (a tecla solta fora da página), o Enter novo depois do toque duplo é da pessoa
    if (e.key !== 'Enter' || (e.repeat ? soltou : passou(e))) return parar();
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) parar();
  };
  const aoSoltar = (e: KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    soltou = true;
    if (passou(e)) parar();
  };
  const parar = () => {
    window.removeEventListener('keydown', tecla, true);
    window.removeEventListener('keyup', aoSoltar, true);
  };
  window.addEventListener('keydown', tecla, true);
  window.addEventListener('keyup', aoSoltar, true);
}
