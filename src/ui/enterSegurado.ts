/** O Enter que levou a pessoa ao texto ainda está apertado: as repetições dele não abrem trechos vazios até ela soltar. */
export function largarOEnterSegurado() {
  const repeticao = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || !e.repeat) return parar();
    e.preventDefault();
    e.stopPropagation();
  };
  const parar = () => {
    window.removeEventListener('keydown', repeticao, true);
    window.removeEventListener('keyup', soltou, true);
  };
  const soltou = (e: KeyboardEvent) => e.key === 'Enter' && parar();
  window.addEventListener('keydown', repeticao, true);
  window.addEventListener('keyup', soltou, true);
}
