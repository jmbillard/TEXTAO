/* A coluna lateral que gruda no alto e rola por dentro (o Montar a pauta, #332): a altura que cabe na janela, de onde
   ela começa até o pé, para o último cartão aparecer inteiro sem rolar a página; e a reserva, o lugar que ela ocupa na
   página, que não muda com a rolagem (a página não cresce nem encolhe enquanto se rola). */

/** A folga em cima e embaixo (o `top` do sticky). */
export const FOLGA_DA_COLUNA = 12;
/** A coluna nunca fica mais baixa que isto (com a janela muito baixa, a altura de sempre). */
export const MINIMO_DA_COLUNA = 240;

export function alturaDaColuna({ topo, janela, conteudo, folga = FOLGA_DA_COLUNA }: { topo: number; janela: number; conteudo: number; folga?: number }): { maxima: number; reserva: number } {
  const deSempre = Math.max(0, janela - 2 * folga);
  const cabe = janela - Math.max(folga, topo) - folga;
  const maxima = Math.round(Math.min(deSempre, Math.max(MINIMO_DA_COLUNA, cabe)));
  return { maxima, reserva: Math.round(Math.min(conteudo, deSempre)) };
}
