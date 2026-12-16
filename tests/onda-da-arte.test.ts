import { describe, expect, it } from 'vitest';
import { cssDaOnda, ONDA_ESTICADA, ONDA_PARADA, svgDaOnda } from '../src/ui/ondaDaArte';

describe('a onda da marca com pontuação sobrando (#343)', () => {
  it('o hover só estica a onda na horizontal: a altura é a mesma e o traço não escala', () => {
    const css = cssDaOnda(['b5', 'b9'], 'rgb(154 75 18)');
    expect(ONDA_ESTICADA).toBeGreaterThan(ONDA_PARADA);
    expect(css).toContain(`--onda:${ONDA_PARADA}px`);
    expect(css).toContain(`:is(:hover,.acesa){--onda:${ONDA_ESTICADA}px}`);
    expect(css).toContain('[data-id="b5"],[data-id="b9"]');
    expect(css).toContain('text-decoration:none');
    expect(css).toContain('background-size:0% 100%,var(--onda) var(--onda-h)');
    expect(css).toContain('background-size var(--medio)');
    expect(css).toMatch(/prefers-reduced-motion:reduce\)\{[^}]*transition:none/);
  });

  it('o SVG leva a cor do tema e o traço sem escala', () => {
    const svg = decodeURIComponent(svgDaOnda('rgb(154 75 18)'));
    expect(svg).toContain("stroke='rgb(154 75 18)'");
    expect(svg).toContain("vector-effect='non-scaling-stroke'");
    expect(svg).toContain("preserveAspectRatio='none'");
  });
});
