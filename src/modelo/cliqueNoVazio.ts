/* O clique no vazio da folha (19/12/2026, Jean: "o cursor de texto idealmente deveria iniciar no final da linha digitada
   ou começar uma nova linha"; e nas Colunas, o vão entre dois trechos da mesma coluna): como num editor de texto, o
   clique fora das letras leva o cursor ao trecho mais perto. A regra pura, sobre as caixas dos trechos na tela. */

export interface CaixaDoTrecho {
  topo: number;
  base: number;
  esq: number;
  dir: number;
}

export type OndeOCliqueCai =
  /** na altura de um trecho (na margem dele, à direita da linha): o ponto, trazido para dentro da caixa */
  | { trecho: number; x: number; y: number }
  /** no vão embaixo de um trecho (o vão da coluna, nas Colunas): o fim dele */
  | { trecho: number; fim: true }
  /** embaixo de tudo: uma linha nova no fim do texto */
  | { linhaNova: true };

/** O vão embaixo do último trecho que ainda conta como "no fim dele", antes de virar a linha nova. */
export const FOLGA_DO_FIM = 12;

const dentroDe = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * Onde o clique em (x, y) põe o cursor. A coluna do clique é a dos trechos que estão na mesma faixa horizontal (nas
 * Colunas, o vídeo ou o áudio; no Texto, todos); fora de todas, a coluna mais perto. Na altura de um trecho, o ponto
 * dele; no vão embaixo de um, o fim dele; acima do primeiro, o começo; embaixo de tudo, uma linha nova.
 */
export function ondeOCliqueCai(x: number, y: number, caixas: readonly CaixaDoTrecho[]): OndeOCliqueCai | null {
  if (!caixas.length) return null;
  const todas = caixas.map((c, i) => ({ c, i }));
  const distancia = (c: CaixaDoTrecho) => (x < c.esq ? c.esq - x : x > c.dir ? x - c.dir : 0);
  const menor = Math.min(...todas.map(({ c }) => distancia(c)));
  const coluna = todas.filter(({ c }) => distancia(c) === menor);
  const naAltura = coluna.find(({ c }) => y >= c.topo && y <= c.base);
  if (naAltura) return { trecho: naAltura.i, x: dentroDe(x, naAltura.c.esq + 1, naAltura.c.dir - 1), y: dentroDe(y, naAltura.c.topo + 1, naAltura.c.base - 1) };
  const ultimaBase = Math.max(...caixas.map((c) => c.base));
  if (y > ultimaBase + FOLGA_DO_FIM) return { linhaNova: true };
  const acima = coluna.filter(({ c }) => c.base < y).sort((a, b) => b.c.base - a.c.base)[0];
  if (acima) return { trecho: acima.i, fim: true };
  const primeiro = [...coluna].sort((a, b) => a.c.topo - b.c.topo)[0];
  return { trecho: primeiro.i, x: dentroDe(x, primeiro.c.esq + 1, primeiro.c.dir - 1), y: primeiro.c.topo + 1 };
}
