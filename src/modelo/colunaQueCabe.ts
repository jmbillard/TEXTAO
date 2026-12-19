/* A coluna lateral que gruda no alto e rola por dentro (o Montar a pauta, #332): a altura que cabe na janela, de onde
   ela começa até o pé, para o último cartão aparecer inteiro sem rolar a página; e a reserva, o lugar que ela ocupa na
   página, que não muda com a rolagem (a página não cresce nem encolhe enquanto se rola). */

/** A folga em cima e embaixo (o `top` do sticky). */
export const FOLGA_DA_COLUNA = 12;
/** A coluna nunca fica mais baixa que isto (com a janela muito baixa, a altura de sempre). */
export const MINIMO_DA_COLUNA = 240;

/** `alto`: onde a coluna gruda (o `top` do sticky; na revisão, embaixo da barra do roteiro, #331); `pe`: o que fica
    livre embaixo. Os dois são a `folga` se a tela não diz outra coisa. */
export function alturaDaColuna({ topo, janela, conteudo, folga = FOLGA_DA_COLUNA, alto = folga, pe = folga }: { topo: number; janela: number; conteudo: number; folga?: number; alto?: number; pe?: number }): { maxima: number; reserva: number } {
  const deSempre = Math.max(0, janela - alto - pe);
  const cabe = janela - Math.max(alto, topo) - pe;
  const maxima = Math.round(Math.min(deSempre, Math.max(MINIMO_DA_COLUNA, cabe)));
  return { maxima, reserva: Math.round(Math.min(conteudo, deSempre)) };
}

/** A coluna mais alta que a janela (19/12): em vez de rolar por dentro (o último cartão ficava cortado no pé), ela anda
    com a página e gruda quando o pé dela chega ao pé da janela. Devolve o `top` do sticky (negativo), ou null quando
    ela cabe e gruda no alto, como sempre. */
export function topoQueMostraOPe({ janela, conteudo, alto = FOLGA_DA_COLUNA, pe = FOLGA_DA_COLUNA }: { janela: number; conteudo: number; alto?: number; pe?: number }): number | null {
  return conteudo + alto + pe > janela ? Math.round(janela - pe - conteudo) : null;
}
