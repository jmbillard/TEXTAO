/* O lambe-lambe da agenda de filmes (#184, com os ajustes do #208): cada pôster é um cartaz colado no muro, com uma
   rotação pequena, a borda rasgada (pouca, só na borda, mas que se vê: um serrilhado fino e umas mordidas), às vezes um
   pedaço de fita e o papel amassado por cima, num recorte, giro e escala próprios. Sem dobra, sem canto descolando.
   Tudo sai de um sorteio fixo pelo pôster: desenhar de novo (trocar de semana, voltar da busca) não muda o cartaz.
   Aqui só a conta, sem tela. */

/** Um sorteio fixo pela semente: a mesma semente dá sempre a mesma sequência, de 0 a 1. */
export function sorteio(semente: string): () => number {
  let s = 0;
  for (const ch of semente) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** O serrilhado fino da borda, no máximo, em px; a mordida, no máximo; e em quantos trechos cada lado se divide. */
export const SERRILHA_PX = 1.4;
export const MORDIDA_PX = 4.5;
export const TRECHOS = 24;

/**
 * A borda rasgada: o polígono do clip-path, sempre com 4 × `trechos` pontos (o mesmo número da borda lisa, para o
 * hover esticar o papel numa transição). Cada ponto entra um serrilhado fino; de vez em quando, uma mordida mais funda,
 * de um ponto só. Sem canto cortado (nada de dobra). Com `rnd` sempre 0, sai a borda lisa.
 * @param rnd o sorteio do pôster
 */
export function rasgo(rnd: () => number, serrilha = SERRILHA_PX, mordida = MORDIDA_PX, trechos = TRECHOS): string {
  const p: string[] = [];
  const j = () => {
    const fino = rnd() * serrilha;
    // uma mordida a cada ~9 pontos, entre metade e o máximo
    return (rnd() > 0.89 ? mordida * (0.5 + rnd() * 0.5) : fino).toFixed(2);
  };
  const pct = (k: number) => +((k / trechos) * 100).toFixed(3);
  for (let k = 0; k < trechos; k++) p.push(`${pct(k)}% ${j()}px`); // em cima
  for (let k = 0; k < trechos; k++) p.push(`calc(100% - ${j()}px) ${pct(k)}%`); // à direita
  for (let k = 0; k < trechos; k++) p.push(`${+(100 - pct(k)).toFixed(3)}% calc(100% - ${j()}px)`); // embaixo
  for (let k = 0; k < trechos; k++) p.push(`${j()}px ${+(100 - pct(k)).toFixed(3)}%`); // à esquerda
  return `polygon(${p.join(',')})`;
}

/** A borda lisa, com os mesmos pontos da rasgada: o cartaz esticado do hover. */
export const BORDA_LISA = rasgo(() => 0);

/** Onde a fita prende o cartaz (ou nenhuma). */
export type FitaDoLambe = '' | 'topo-meio' | 'topo-esq' | 'topo-dir';

/** O papel amassado por cima do pôster: o recorte (em %), o giro (graus) e a escala, diferentes em cada cartaz. */
export interface Amassado {
  x: number;
  y: number;
  giro: number;
  escala: number;
}

export interface Lambe {
  /** a rotação, em graus (de -1,6 a 1,6: pequena) */
  rot: number;
  /** o desnível, em px (de -3 a 3: os cartazes não ficam em fila perfeita) */
  y: number;
  fita: FitaDoLambe;
  clip: string;
  amassado: Amassado;
}

/** O cartaz de um pôster: a rotação, o desnível, a fita, a borda rasgada e o amassado, sempre os mesmos para a mesma
    semente. */
export function lambeDe(semente: string): Lambe {
  const r = sorteio(semente);
  const rot = +(r() * 3.2 - 1.6).toFixed(2);
  const y = Math.round(r() * 6 - 3);
  const fita = r() < 0.5 ? (['topo-meio', 'topo-esq', 'topo-dir'] as const)[Math.floor(r() * 3)] : '';
  const clip = rasgo(r);
  const amassado = { x: Math.round(r() * 100), y: Math.round(r() * 100), giro: Math.round(r() * 360), escala: +(1 + r() * 0.6).toFixed(2) };
  return { rot, y, fita, clip, amassado };
}
