/* Onde está a tinta de cada letra dentro da caixa dela, para o `TextoDaBolinha` centrar o que se vê, e não a caixa. Os
   números saem dos arquivos das fontes (Inter no peso 600 e Chakra Petch 600), em milésimos do corpo: [o branco à
   esquerda, o branco à direita]. Na Silkscreen os dois lados são iguais em todas as letras. */
type Brancos = Record<string, [number, number]>;

const INTER: Brancos = {
  A: [24, 24], B: [73, 45], C: [50, 47], D: [73, 51], E: [73, 58], F: [73, 49], G: [50, 53], H: [73, 73], I: [73, 73], J: [38, 73],
  K: [73, 26], L: [73, 40], M: [73, 73], N: [73, 73], O: [50, 50], P: [73, 44], Q: [50, 55], R: [73, 24], S: [46, 46], T: [40, 40],
  U: [73, 73], V: [24, 24], W: [24, 24], X: [26, 26], Y: [24, 24], Z: [56, 56], a: [37, 67], b: [67, 43], c: [43, 42], d: [43, 67],
  e: [43, 41], f: [10, 12], g: [43, 67], h: [67, 67], i: [57, 57], j: [-20, 57], k: [67, 7], l: [67, 68], m: [67, 67], n: [67, 67],
  o: [43, 44], p: [67, 43], q: [43, 67], r: [67, 20], s: [43, 41], t: [10, 18], u: [67, 67], v: [19, 19], w: [22, 21], x: [24, 24],
  y: [19, 19], z: [59, 60], '?': [39, 48], '+': [91, 91], '–': [0, 0],
  0: [50, 50], 1: [46, 73], 2: [62, 60], 3: [52, 51], 4: [52, 49], 5: [51, 50], 6: [50, 50], 7: [40, 40], 8: [50, 50], 9: [50, 50],
};

/** Os algarismos de largura fixa do Inter (`tabular-nums`), que as contagens usam: o "1" tem pé. */
const INTER_TABULAR: Brancos = {
  '+': [78, 79], 0: [53, 53], 1: [94, 75], 2: [73, 72], 3: [55, 58], 4: [41, 41], 5: [66, 70], 6: [54, 54], 7: [76, 76], 8: [54, 54], 9: [54, 54],
};

/** No Cyberpunk, a Chakra Petch só escreve números nas bolinhas. */
const CHAKRA: Brancos = {
  '+': [45, 45], 0: [60, 60], 1: [30, 75], 2: [40, 40], 3: [40, 55], 4: [15, 15], 5: [50, 50], 6: [60, 50], 7: [10, 30], 8: [55, 55], 9: [55, 60],
};

/** O sinal sozinho não tem a altura das maiúsculas: a distância da linha de base ao meio dele. */
const MEIO_DO_SINAL: Record<string, number> = { '+': 0.288, '–': 0.303 };

const semAcento = (letra: string) => letra.normalize('NFD')[0];

function desvio(brancos: Brancos, texto: string): number {
  const letras = [...texto];
  const esquerda = brancos[semAcento(letras[0] ?? '')]?.[0];
  const direita = brancos[semAcento(letras.at(-1) ?? '')]?.[1];
  return esquerda === undefined || direita === undefined ? 0 : (direita - esquerda) / 2000;
}

/** Quanto andar com o texto para o meio da tinta cair no meio da caixa, em `em`, e o meio da altura do sinal sozinho. */
export function tintaDaBolinha(texto: string): { inter: number; tabular: number; chakra: number; meioDoSinal?: number } {
  return { inter: desvio(INTER, texto), tabular: desvio(INTER_TABULAR, texto), chakra: desvio(CHAKRA, texto), meioDoSinal: MEIO_DO_SINAL[texto] };
}
