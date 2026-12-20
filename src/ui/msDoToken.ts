/** A duração de um token do movimento (`--rapido`, `--medio`, `--dobra`, `--aceso`) em milissegundos, para o código que
    espera uma animação do CSS acabar: a espera muda junto com o token. */
export function msDoToken(nome: '--rapido' | '--medio' | '--dobra' | '--aceso'): number {
  const v = getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
  const n = parseFloat(v) || 0;
  return v.endsWith('ms') ? n : n * 1000;
}
