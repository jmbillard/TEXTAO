/* A barra que muda de altura, ou de lugar com a rolagem, medida para a caixinha do desfazer e o aviso solto ficarem
   acima dela (#645): a `--altura-no-pe`, na raiz, de onde o `--altura-do-pe` do estilos.css lê. As barras de altura
   certa ficam só no CSS. */

/** A barra a mais que isto da borda de baixo (a grudada que parou no fim da tabela) não divide o lugar com a caixinha. */
const LONGE_DO_PE = 110;

function medirNoPe(area: HTMLElement | null, barra: () => HTMLElement | null) {
  if (!area || typeof ResizeObserver === 'undefined') return;
  const raiz = document.documentElement;
  const medir = () => {
    const b = barra()?.getBoundingClientRect();
    const altura = b && innerHeight - b.bottom < LONGE_DO_PE ? Math.max(0, Math.round(innerHeight - b.top)) : 0;
    raiz.style.setProperty('--altura-no-pe', `${altura}px`);
  };
  const ro = new ResizeObserver(medir);
  ro.observe(area);
  ro.observe(document.body);
  // na captura: quem rola pode ser uma área de dentro
  addEventListener('scroll', medir, { capture: true, passive: true });
  addEventListener('resize', medir);
  // a barra que entra animando só para no lugar no fim
  addEventListener('animationend', medir);
  return () => {
    ro.disconnect();
    removeEventListener('scroll', medir, { capture: true });
    removeEventListener('resize', medir);
    removeEventListener('animationend', medir);
    raiz.style.removeProperty('--altura-no-pe');
  };
}

/** `ref` da barra. */
export const noPe = (barra: HTMLElement | null) => medirNoPe(barra, () => barra);
/** `ref` do filme da vez na prévia do celular: a barra é o pé do card dele (o Corrigir e o "+ filme"). */
export const fichaNoPe = (filme: HTMLElement | null) => medirNoPe(filme, () => filme?.querySelector<HTMLElement>('.cc-ficha') ?? null);
