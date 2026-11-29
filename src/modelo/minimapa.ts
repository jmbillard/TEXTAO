/* O minimapa do roteiro (#257): o texto em miniatura, como o do VS Code. Cada linha do texto na tela vira uma fileira
   de tracinhos, um por palavra; a escala cabe o texto inteiro na altura que há. Regra pura, sem tela (o desenho mede
   e chama estas contas). */

/** Um pedaço de texto numa linha da tela: a caixa (relativa ao começo do texto) e o texto que cai nela. */
export interface TrechoNaLinha {
  x: number;
  y: number;
  w: number;
  h: number;
  texto: string;
}

/** Um tracinho do desenho, já na escala do mapa. */
export interface Tracinho {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Reparte os caracteres de um nó de texto pelas linhas em que ele quebrou (as caixas que o navegador dá), na proporção
 * da largura de cada uma; a soma é o texto inteiro.
 */
export function repartirPelasLinhas(texto: string, larguras: readonly number[]): string[] {
  const total = larguras.reduce((t, l) => t + l, 0);
  if (!larguras.length) return [];
  if (!total) return larguras.map((_, i) => (i === 0 ? texto : ''));
  const partes: string[] = [];
  let ini = 0;
  let acumulado = 0;
  larguras.forEach((l, i) => {
    acumulado += l;
    const fim = i === larguras.length - 1 ? texto.length : Math.round((acumulado / total) * texto.length);
    partes.push(texto.slice(ini, fim));
    ini = fim;
  });
  return partes;
}

/**
 * Os tracinhos de um trecho, um por palavra, na escala (`sx` na largura, `sy` na altura): a palavra ocupa a parte da
 * largura da caixa que os caracteres dela ocupam no trecho; a altura é a do meio da linha (metade), nunca menos de 1px.
 */
export function tracinhosDoTrecho(t: TrechoNaLinha, sx: number, sy = sx): Tracinho[] {
  const n = t.texto.length;
  if (!n || t.w <= 0) return [];
  const h = Math.max(1, t.h * sy * 0.5);
  const y = (t.y + t.h * 0.25) * sy;
  const saida: Tracinho[] = [];
  const palavra = /\S+/g;
  for (let m = palavra.exec(t.texto); m; m = palavra.exec(t.texto)) {
    const x = (t.x + (m.index / n) * t.w) * sx;
    const w = Math.max(0.6, (m[0].length / n) * t.w * sx);
    saida.push({ x, y, w, h });
  }
  return saida;
}

/**
 * A escala do mapa: a largura do texto cabe na do mapa (`x`); na altura (`y`), a mesma, ou menor quando o texto não
 * cabe na altura que há (o roteiro longo achata as linhas, mas o desenho continua na largura toda, legível). Nunca
 * aumenta.
 */
export function escalaDoMapa(texto: { largura: number; altura: number }, mapa: { largura: number; altura: number }): { x: number; y: number } {
  if (texto.largura <= 0 || texto.altura <= 0) return { x: 0, y: 0 };
  const x = Math.min(1, mapa.largura / texto.largura);
  return { x, y: Math.min(x, mapa.altura / texto.altura) };
}

const limitar = (x: number) => Math.max(0, Math.min(1, x));

/**
 * O trecho do texto à vista, de 0 a 1: `topo` é o alto do texto na janela (negativo depois de rolar), `altura` a dele e
 * `visivel` a altura da janela, a partir de `inicio` (o que fica preso em cima, o topo da página).
 */
export function janelaDoTexto({ topo, altura, visivel, inicio = 0 }: { topo: number; altura: number; visivel: number; inicio?: number }): { ini: number; fim: number } {
  if (altura <= 0) return { ini: 0, fim: 1 };
  return { ini: limitar((inicio - topo) / altura), fim: limitar((visivel - topo) / altura) };
}

/** Quanto rolar a página (a mais ou a menos) para o ponto `p` (0 a 1) do texto ficar no meio do que está à vista. */
export function rolagemParaOPonto({ p, topo, altura, visivel, inicio = 0 }: { p: number; topo: number; altura: number; visivel: number; inicio?: number }): number {
  return topo + limitar(p) * altura - (inicio + visivel) / 2;
}
