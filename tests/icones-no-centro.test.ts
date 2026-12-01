/* Os ícones da biblioteca com o desenho no centro do quadro (#298): no botão redondo ou na pílula, o ícone sozinho fica
   torto quando a tinta está fora do centro do viewBox 24 (o cadeado do #290, o brilho do #301). Mede a caixa do
   desenho de cada ícone (o caminho, sem o traço: o traço soma meia largura dos dois lados e não move o centro) e confere
   o centro dela contra o (12, 12) do quadro, com folga de 0,25 unidade. */
import { describe, expect, it } from 'vitest';
import { NOMES_DOS_ICONES, caminhoDoIcone } from '../src/ui/icones';

type Ponto = [number, number];
/** Quantos pontos cada curva ou arco ganha na medida: de sobra para 0,25 unidade num quadro de 24. */
const AMOSTRAS = 400;

/** A caixa (x0, y0, x1, y1) de um caminho SVG: as retas pelos pontos, as curvas e os arcos pelas amostras. */
export function caixaDoCaminho(d: string): [number, number, number, number] {
  const fichas = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  const pontos: Ponto[] = [];
  let i = 0;
  let cmd = '';
  let x = 0, y = 0, x0 = 0, y0 = 0;
  // o último controle (para o S e o T)
  let cx = 0, cy = 0, ultimo = '';
  const num = () => Number(fichas[i++]);
  const curva = (f: (t: number) => Ponto) => {
    for (let k = 1; k <= AMOSTRAS; k++) pontos.push(f(k / AMOSTRAS));
  };
  const cubica = (a: Ponto, b: Ponto, c: Ponto, e: Ponto) =>
    curva((t) => {
      const u = 1 - t;
      return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * e[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * e[1]];
    });
  const quadratica = (a: Ponto, b: Ponto, e: Ponto) =>
    curva((t) => {
      const u = 1 - t;
      return [u * u * a[0] + 2 * u * t * b[0] + t * t * e[0], u * u * a[1] + 2 * u * t * b[1] + t * t * e[1]];
    });
  /** O arco do SVG (da ponta ao centro, como na especificação, F.6.5). */
  const arco = (rx: number, ry: number, giro: number, grande: number, horario: number, ex: number, ey: number) => {
    if (rx === 0 || ry === 0) return pontos.push([ex, ey]);
    const fi = (giro * Math.PI) / 180;
    const [cs, sn] = [Math.cos(fi), Math.sin(fi)];
    const dx = (x - ex) / 2, dy = (y - ey) / 2;
    const x1 = cs * dx + sn * dy, y1 = -sn * dx + cs * dy;
    rx = Math.abs(rx);
    ry = Math.abs(ry);
    const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
    if (lambda > 1) {
      rx *= Math.sqrt(lambda);
      ry *= Math.sqrt(lambda);
    }
    const num2 = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
    const coef = (grande === horario ? -1 : 1) * Math.sqrt(Math.max(0, num2 / (rx * rx * y1 * y1 + ry * ry * x1 * x1)));
    const cx1 = (coef * rx * y1) / ry, cy1 = (-coef * ry * x1) / rx;
    const ccx = cs * cx1 - sn * cy1 + (x + ex) / 2, ccy = sn * cx1 + cs * cy1 + (y + ey) / 2;
    const ang = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    const t1 = ang(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
    let dt = ang((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
    if (!horario && dt > 0) dt -= 2 * Math.PI;
    if (horario && dt < 0) dt += 2 * Math.PI;
    curva((t) => {
      const a = t1 + dt * t;
      return [ccx + rx * Math.cos(a) * cs - ry * Math.sin(a) * sn, ccy + rx * Math.cos(a) * sn + ry * Math.sin(a) * cs];
    });
  };
  while (i < fichas.length) {
    if (/[a-zA-Z]/.test(fichas[i])) cmd = fichas[i++];
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    const C = cmd.toUpperCase();
    let controle: Ponto | null = null;
    if (C === 'M') {
      x = ox + num();
      y = oy + num();
      [x0, y0] = [x, y];
      pontos.push([x, y]);
      cmd = rel ? 'l' : 'L';
    } else if (C === 'L') {
      x = ox + num();
      y = oy + num();
      pontos.push([x, y]);
    } else if (C === 'H') {
      x = ox + num();
      pontos.push([x, y]);
    } else if (C === 'V') {
      y = oy + num();
      pontos.push([x, y]);
    } else if (C === 'C' || C === 'S') {
      const b: Ponto = C === 'C' ? [ox + num(), oy + num()] : /[CS]/.test(ultimo) ? [2 * x - cx, 2 * y - cy] : [x, y];
      const c: Ponto = [ox + num(), oy + num()];
      const e: Ponto = [ox + num(), oy + num()];
      cubica([x, y], b, c, e);
      controle = c;
      [x, y] = e;
    } else if (C === 'Q' || C === 'T') {
      const b: Ponto = C === 'Q' ? [ox + num(), oy + num()] : /[QT]/.test(ultimo) ? [2 * x - cx, 2 * y - cy] : [x, y];
      const e: Ponto = [ox + num(), oy + num()];
      quadratica([x, y], b, e);
      controle = b;
      [x, y] = e;
    } else if (C === 'A') {
      const [rx, ry, giro, grande, horario] = [num(), num(), num(), num(), num()];
      const ex = ox + num(), ey = oy + num();
      arco(rx, ry, giro, grande, horario, ex, ey);
      [x, y] = [ex, ey];
    } else if (C === 'Z') {
      [x, y] = [x0, y0];
    } else throw new Error(`comando desconhecido no caminho: ${cmd}`);
    if (controle) [cx, cy] = controle;
    ultimo = C;
  }
  const xs = pontos.map((p) => p[0]), ys = pontos.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** O deslocamento do centro do desenho em relação ao centro do quadro, em unidades do viewBox. */
const desvio = (d: string) => {
  const [x0, y0, x1, y1] = caixaDoCaminho(d);
  return [(x0 + x1) / 2 - 12, (y0 + y1) / 2 - 12].map((v) => Math.round(v * 100) / 100);
};

describe('a caixa do caminho', () => {
  it('mede retas, curvas e arcos', () => {
    expect(caixaDoCaminho('M4 11a7 7 0 1 0 14 0a7 7 0 1 0 -14 0').map((v) => Math.round(v * 100) / 100)).toEqual([4, 4, 18, 18]);
    expect(caixaDoCaminho('M5 4h14v10H5z')).toEqual([5, 4, 19, 14]);
    expect(caixaDoCaminho('M0 0C0 10 10 10 10 0').map((v) => Math.round(v * 100) / 100)).toEqual([0, 0, 10, 7.5]);
  });
});

describe('os ícones no centro do quadro (#298)', () => {
  it('a biblioteca inteira, com folga de 0,25 unidade', () => {
    expect(NOMES_DOS_ICONES.length).toBeGreaterThan(50);
    const fora = NOMES_DOS_ICONES.map((n) => [n, ...desvio(caminhoDoIcone(n))] as const).filter(([, dx, dy]) => Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25);
    expect(fora).toEqual([]);
  });
});
