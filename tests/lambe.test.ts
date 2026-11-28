import { describe, expect, it } from 'vitest';
import { BORDA_LISA, MORDIDA_PX, TRECHOS, lambeDe, rasgo, sorteio } from '../src/ui/lambe';

/* O lambe-lambe da agenda de filmes (#184, #208): o cartaz de cada pôster sai de um sorteio fixo, com rotação pequena,
   a borda rasgada que se vê (pouca, só na borda), nenhum canto dobrado e o amassado num recorte próprio. */

const pontos = (clip: string) => clip.slice('polygon('.length, -1).split(',');
const fundos = (clip: string) => [...clip.matchAll(/([\d.]+)px/g)].map((m) => Number(m[1]));

describe('o lambe-lambe da agenda de filmes (#184, #208)', () => {
  it('o mesmo pôster é sempre o mesmo cartaz; outro pôster, outro cartaz', () => {
    expect(lambeDe('recFilmeFicticio1|recEx01')).toEqual(lambeDe('recFilmeFicticio1|recEx01'));
    expect(lambeDe('recFilmeFicticio1|recEx01').clip).not.toBe(lambeDe('recFilmeFicticio2|recEx02').clip);
  });

  it('a rotação e o desnível são pequenos, em muitos pôsteres', () => {
    for (let k = 0; k < 300; k++) {
      const l = lambeDe(`recFicticio${k}`);
      expect(Math.abs(l.rot)).toBeLessThanOrEqual(1.6);
      expect(Math.abs(l.y)).toBeLessThanOrEqual(3);
      expect(['', 'topo-meio', 'topo-esq', 'topo-dir']).toContain(l.fita);
    }
  });

  it('o rasgo é pouco e só na borda, mas se vê: o serrilhado e umas mordidas, sem canto cortado (sem dobra)', () => {
    let comMordida = 0;
    for (let k = 0; k < 200; k++) {
      const clip = rasgo(sorteio(`recFicticio${k}`));
      const px = fundos(clip);
      expect(px.length).toBe(TRECHOS * 4);
      expect(Math.max(...px)).toBeLessThanOrEqual(MORDIDA_PX);
      // pouco: a maior parte da borda é o serrilhado fino
      expect(px.filter((v) => v > 2).length).toBeLessThan(px.length / 4);
      if (px.some((v) => v >= MORDIDA_PX / 2)) comMordida++;
      expect(clip).toMatch(/^polygon\(0% [\d.]+px,/);
    }
    expect(comMordida).toBeGreaterThan(190);
  });

  it('a borda lisa tem os mesmos pontos da rasgada (o hover estica o papel numa transição), todos na beirada', () => {
    expect(pontos(BORDA_LISA).length).toBe(pontos(rasgo(sorteio('recFicticio'))).length);
    expect(fundos(BORDA_LISA).every((v) => v === 0)).toBe(true);
  });

  it('o amassado tem um recorte, um giro e uma escala próprios em cada cartaz', () => {
    const vistos = new Set<string>();
    for (let k = 0; k < 50; k++) {
      const a = lambeDe(`recFicticio${k}|recEx${k}`).amassado;
      expect(a.escala).toBeGreaterThanOrEqual(1);
      expect(a.escala).toBeLessThanOrEqual(1.6);
      expect(a.giro).toBeGreaterThanOrEqual(0);
      expect(a.giro).toBeLessThanOrEqual(360);
      vistos.add(JSON.stringify(a));
    }
    expect(vistos.size).toBe(50);
  });
});
