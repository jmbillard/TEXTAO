/** O que recebe o foco pelo Tab dentro da caixa, na ordem da página: o que não está desligado, escondido ou fora do Tab. */
const FOCAVEL = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [contenteditable="true"], [tabindex]';
export function focaveis(caixa: HTMLElement): HTMLElement[] {
  return [...caixa.querySelectorAll<HTMLElement>(FOCAVEL)].filter((el) => {
    if ((el as HTMLButtonElement).disabled || el.tabIndex < 0 || el.closest('[inert], [hidden], [aria-hidden="true"]')) return false;
    // no navegador, o que não está à vista (display: none, visibility: hidden) fica fora do Tab
    return typeof el.checkVisibility === 'function' ? el.checkVisibility({ visibilityProperty: true } as CheckVisibilityOptions) : true;
  });
}

/**
 * O Tab anda só dentro da caixa: do último volta ao primeiro, do primeiro (ou do `comeco`) vai ao último; no meio, o
 * navegador anda sozinho. Devolve se levou o foco.
 * @param comeco o elemento que recebe o foco quando a caixa abre (padrão: a própria caixa); sem nada focável, o foco fica nele
 * @param trazer com o foco fora da caixa, traz para ela; sem ele, o Tab de fora (um balão no corpo da página) segue o dele
 */
export function prenderOTab(e: { shiftKey: boolean; preventDefault: () => void }, caixa: HTMLElement, { comeco = caixa, trazer = false }: { comeco?: HTMLElement; trazer?: boolean } = {}): boolean {
  const agora = document.activeElement;
  const dentro = caixa.contains(agora);
  if (!dentro && !trazer) return false;
  const lista = focaveis(caixa);
  const [primeiro, ultimo] = [lista[0] ?? comeco, lista.at(-1) ?? comeco];
  const naPonta = e.shiftKey ? agora === primeiro || agora === comeco : agora === ultimo;
  if (dentro && !naPonta && lista.length) return false;
  e.preventDefault();
  (e.shiftKey ? ultimo : primeiro).focus();
  return true;
}
