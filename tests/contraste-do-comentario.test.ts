// @vitest-environment node
/* O número do comentário sobre o ponto amarelo (19/12/2026, a análise de UI): no claro, a tinta escura sobre o amarelo;
   no escuro, o papel escuro sobre o amarelo claro. Os dois passam de 4,5:1 (o branco do claro dava 2,57:1). */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ler = (arquivo: string) => readFileSync(join(__dirname, '..', 'src', arquivo), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const estilos = ler('estilos.css');
const comentarios = ler('ui/comentarios.css');
const hex = (bloco: string, nome: string) => new RegExp(`--${nome}:\\s*(#[0-9a-f]{6})`, 'i').exec(bloco)?.[1] ?? '';
const CLARO = /^:root \{([\s\S]*?)\n\}/m.exec(estilos)?.[1] ?? '';
const ESCURO = /^:root\[data-theme='dark'\] \{([\s\S]*?)\n\}/m.exec(estilos)?.[1] ?? '';
const PONTO_CLARO = /^:root \{([\s\S]*?)\n\}/m.exec(comentarios)?.[1] ?? '';
const PONTO_ESCURO = /^:root\[data-theme='dark'\] \{(.*?)\}/m.exec(comentarios)?.[1] ?? '';

function luz(h: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contraste = (a: string, b: string) => {
  const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('o número do comentário sobre o ponto amarelo', () => {
  it('o número usa o token dele, a tinta no claro e o papel no escuro', () => {
    expect(PONTO_CLARO).toContain('--comentario-numero: var(--tinta)');
    expect(PONTO_ESCURO).toContain('--comentario-numero: var(--papel)');
  });
  it('passa de 4,5:1 no claro e no escuro', () => {
    expect(contraste(hex(CLARO, 'tinta'), hex(PONTO_CLARO, 'comentario-ponto'))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(hex(ESCURO, 'papel'), hex(PONTO_ESCURO, 'comentario-ponto'))).toBeGreaterThanOrEqual(4.5);
  });
});
