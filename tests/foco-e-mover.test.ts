// @vitest-environment node
/* #625 (auditoria de UI): o foco do teclado no progresso da claquete fica com o contorno da base, e o "Mover para…" é um
   ícone do conjunto do app, no cinza dos ícones de ação (antes, o glifo ⇄ apagado). O contraste está em
   contraste-dos-tokens.test.ts. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ler = (arquivo: string) => readFileSync(join(__dirname, '..', 'src', arquivo), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('o foco e o "Mover para…" (#625)', () => {
  it('o progresso da claquete não tira o contorno do foco', () => {
    const regras = [...ler('ui/escrita.css').matchAll(/([^{}]*progresso-da-claquete[^{}]*)\{([^{}]*)\}/g)];
    expect(regras.length).toBeGreaterThan(0);
    expect(regras.filter((m) => /outline:\s*(none|0)\b/.test(m[2])).map((m) => m[1].trim())).toEqual([]);
  });

  it('o "Mover para…" é o ícone "mover", sem o glifo ⇄', () => {
    for (const arquivo of ['ui/ColunaDaPauta.tsx', 'ui/MontarPauta.tsx', 'ui/Hoje.tsx']) expect(ler(arquivo), arquivo).not.toMatch(/['"]⇄['"]|>⇄</);
    expect(ler('ui/ColunaDaPauta.tsx')).toContain('nome="mover"');
  });

  it('o ícone do "Mover para…" não é apagado por opacidade e leva o --tinta2', () => {
    const regras = [...(ler('ui/montarPauta.css') + ler('ui/hoje.css')).matchAll(/([^{}]*mover-menu[^{}]*)\{([^{}]*)\}/g)];
    expect(regras.filter((m) => /(^|;)\s*opacity:\s*0?\./.test(m[2])).map((m) => m[1].trim())).toEqual([]);
    expect(ler('ui/montarPauta.css')).toMatch(/\.coluna-destino\.mover-menu \.escolha-no-balao \{[^}]*color: var\(--tinta2\)/);
  });
});
