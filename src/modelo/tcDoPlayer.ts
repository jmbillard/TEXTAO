/* O TC do player da Decupagem (#460, peça nova DecupagemDoZero): o tempo do vídeo como HH:MM:SS:QQ e o TC escrito à mão
   de volta em segundos. O protótipo e a peça contam 30 quadros, sem o drop frame. */

/** Os quadros por segundo do TC. */
export const QUADROS = 30;

const dois = (n: number) => String(n).padStart(2, '0');

/** O TC do momento, em segundos: HH:MM:SS:QQ. */
export function tcDoPlayer(seg: number): string {
  const q = Math.max(0, Math.round(seg * QUADROS));
  return `${dois(Math.floor(q / (3600 * QUADROS)))}:${dois(Math.floor(q / (60 * QUADROS)) % 60)}:${dois(Math.floor(q / QUADROS) % 60)}:${dois(q % QUADROS)}`;
}

/**
 * O TC escrito à mão, em segundos. Com separador (00:01:02:03, 1:02:03, 1:02), as partes da direita são os segundos e os
 * quadros como no relógio; um número só, sem separador, se lê da direita para a esquerda, como no Premiere e no Avid
 * (P27 do teste de uso, 20/12: "400" é 00:00:04:00, "0000400" também, "10000" é 00:01:00:00). Sem ler, null.
 */
export function segundosDoTcEscrito(tc: string): number | null {
  const t = tc.trim();
  if (!t) return null;
  if (/^\d{1,8}$/.test(t)) {
    const d = t.padStart(8, '0');
    const [h, m, s, q] = [0, 2, 4, 6].map((i) => Number(d.slice(i, i + 2)));
    return h * 3600 + m * 60 + s + q / QUADROS;
  }
  const p = t.split(/[:;.]/).map((x) => (x === '' ? NaN : Number(x)));
  if (p.length > 4 || p.some((n) => !Number.isFinite(n))) return null;
  const [h, m, s, q] = p.length === 4 ? p : p.length === 3 ? [0, ...p] : [0, ...p, 0];
  return h * 3600 + m * 60 + s + q / QUADROS;
}
