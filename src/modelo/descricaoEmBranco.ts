/**
 * A Descrição sem nenhuma letra (vazia, só espaços, só quebras ou só os marcadores de uma lista vazia) conta como sem
 * descrição: não se guarda, e o card mostra o "+ descrição" no lugar do bloco (19/12/2026). Sem o editor (o tiptap desce
 * sob demanda, #477): só o markdown guardado.
 */
export function descricaoEmBranco(md: string | null | undefined): boolean {
  const sem = String(md ?? '')
    .replace(/&nbsp;|&#160;/gi, ' ')
    // a linha que é só o marcador da lista (o "-" ou o "1." do item vazio)
    .replace(/^[ \t\u00a0]*(?:[-*+]|\d+[.)])[ \t\u00a0]*$/gm, '')
    // o negrito, o itálico e o código sem nada dentro
    .replace(/(\*\*|__|\*|_|`)\s*\1/g, '');
  return !sem.replace(/[\s\u00a0\\]/g, '');
}

/** A Descrição como se guarda e se mostra: a em branco vira ''. */
export const descricaoOuNada = (md: string | null | undefined): string => (descricaoEmBranco(md) ? '' : (md ?? ''));
