// @vitest-environment node
/* O contraste do texto de apoio (#266): o --tinta3 (as datas, as contagens, os estados) e a tinta do laranja
   (--ultra-tinta, o "hoje" e o "você" à mão) passam de 4,5:1 sobre os fundos do app, no claro e no escuro. A conta é a
   da WCAG; os valores vêm dos tokens de estilos.css, então um tema novo (#265) cai aqui se ficar abaixo. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(__dirname, '..', 'src', 'estilos.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Os tokens de um bloco (o :root do claro, o do escuro escolhido no perfil). */
function tokens(seletor: RegExp): Record<string, string> {
  const bloco = seletor.exec(css)?.[1] ?? '';
  return Object.fromEntries([...bloco.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1], m[2].toLowerCase()]));
}
const CLARO = tokens(/^:root \{([\s\S]*?)\n\}/m);
const ESCURO = tokens(/^:root\[data-theme='dark'\] \{([\s\S]*?)\n\}/m);

function luz(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contraste = (a: string, b: string) => {
  const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('o contraste do texto de apoio (#266)', () => {
  for (const [nome, t] of [['claro', CLARO], ['escuro', ESCURO]] as const) {
    it(`no ${nome}, o --tinta3 e o --ultra-tinta passam de 4,5:1 sobre a mesa, o papel, o cartão, o neutro e o laranja suave`, () => {
      for (const texto of ['tinta3', 'ultra-tinta'])
        for (const fundo of ['mesa', 'papel', 'cartao', 'neutro', 'ultra-suave']) {
          expect(t[texto], `--${texto}`).toBeTruthy();
          expect(contraste(t[texto], t[fundo]), `--${texto} sobre --${fundo}`).toBeGreaterThanOrEqual(4.5);
        }
    });
  }

  it('o escuro que segue o sistema tem o mesmo --tinta3 do escolhido no perfil', () => {
    const sistema = /prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme='light'\]\) \{([\s\S]*?)\n {2}\}/.exec(css)?.[1] ?? '';
    expect(/--tinta3:\s*(#\w+)/.exec(sistema)?.[1]).toBe(ESCURO.tinta3);
  });
});
