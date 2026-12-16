/* A grade dos pontos da folha (#460): o passo é a entrelinha (o CSS); a fase nasce no começo do texto e na linha de base
   da primeira linha, para cada linha de texto cair numa fileira de pontos. Regra pura, sem DOM. */

/** A linha de base da primeira linha, a partir do alto da caixa da linha: a fonte fica no meio da entrelinha (o que
    sobra se divide em cima e embaixo), e a base fica a uma subida (ascent) do alto da fonte. */
export const linhaDeBase = ({ entrelinha, subida, descida }: { entrelinha: number; subida: number; descida: number }): number => (entrelinha - subida - descida) / 2 + subida;

/** No pixel do aparelho: a medida que caiu entre dois pixels não alterna entre os dois vizinhos. */
export const noPixel = (v: number, densidade: number): number => +(Math.round(v * densidade) / densidade).toFixed(3);
