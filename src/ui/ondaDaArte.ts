/* A onda da marca com pontuação sobrando (#343), no texto da revisão. Era o `text-decoration: wavy`, que escala com a
   espessura: no hover, o traço grosso engordava e a onda crescia junto. Agora é um fundo em SVG: no hover, a onda só
   se estica na horizontal (o comprimento de onda cresce, as ondulações ficam menos frequentes); a altura e a espessura
   do traço ficam as mesmas (`non-scaling-stroke`). O SVG não lê variável de CSS: a cor da falta é lida do tema. */
import { useSyncExternalStore } from 'react';

/** O comprimento de onda parado e o do hover (px): no hover, as ondulações ficam pela metade. */
export const ONDA_PARADA = 9;
export const ONDA_ESTICADA = 18;
/** A altura da onda (px) e a espessura do traço. */
const ALTURA = 6;
const ESPESSURA = 1.6;

/** O SVG de uma ondulação inteira, na cor dada: estica na horizontal sem engordar o traço. */
export function svgDaOnda(cor: string): string {
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 ${ALTURA}' preserveAspectRatio='none'>` +
    `<path d='M-1 3 C2 0.3 5 0.3 8 3 S14 5.7 17 3' fill='none' stroke='${cor}' stroke-width='${ESPESSURA}' vector-effect='non-scaling-stroke'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** O CSS da onda para as marcas dadas: no lugar do sublinhado, o fundo em SVG; o hover e a arte acesa esticam. */
export function cssDaOnda(ids: readonly string[], cor: string): string {
  const marcas = `.texto u.arte:is(${ids.map((id) => `[data-id="${CSS.escape(id)}"]`).join(',')})`;
  return (
    `${marcas}{--onda:${ONDA_PARADA}px;--onda-h:${ALTURA}px;text-decoration:none;padding-bottom:3px;` +
    `background-image:linear-gradient(color-mix(in srgb,var(--ultra) 26%,transparent),color-mix(in srgb,var(--ultra) 26%,transparent)),${svgDaOnda(cor)};` +
    `background-repeat:no-repeat,repeat-x;background-position:0 0,0 100%;background-size:0% 100%,var(--onda) var(--onda-h);` +
    `transition:color var(--medio) var(--suave),text-decoration-color var(--medio) var(--suave),background-size var(--medio) var(--suave)}` +
    `${marcas}:is(:hover,.acesa){--onda:${ONDA_ESTICADA}px}` +
    `@media (prefers-reduced-motion:reduce){${marcas}{transition:none}}`
  );
}

const lerCor = () => getComputedStyle(document.documentElement).getPropertyValue('--falta').trim() || 'currentColor';

function assinarTema(f: () => void) {
  const o = new MutationObserver(f);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-estilo'] });
  const esquema = matchMedia('(prefers-color-scheme: dark)');
  esquema.addEventListener?.('change', f);
  return () => {
    o.disconnect();
    esquema.removeEventListener?.('change', f);
  };
}

/** A cor da falta no tema de agora (claro, escuro, estilo visual). */
export function useCorDaFalta(): string {
  return useSyncExternalStore(assinarTema, lerCor, () => 'currentColor');
}
