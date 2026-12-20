/* O pacote inicial (#477, #610): a casca do app não importa, sem ser sob demanda, o editor (o TipTap e o ProseMirror) nem
   o Yjs; eles chegam com as telas que os usam (`telasSobDemanda`). Segue os imports estáticos a partir de src/main.tsx;
   os `import type` e os `import()` ficam de fora, como no empacotador. */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..', 'src');
const IMPORT = /^(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?'([^']+)';/gm;

function arquivoDe(base: string): string | null {
  for (const ext of ['', '.ts', '.tsx', '/index.ts', '/index.tsx']) if (existsSync(base + ext) && /\.tsx?$/.test(base + ext)) return base + ext;
  return null;
}

function pacotesDoInicio(): Set<string> {
  const vistos = new Set<string>();
  const pacotes = new Set<string>();
  const fila = [join(SRC, 'main.tsx')];
  while (fila.length) {
    const f = fila.pop()!;
    if (vistos.has(f)) continue;
    vistos.add(f);
    for (const [, de] of readFileSync(f, 'utf8').matchAll(IMPORT)) {
      if (!de.startsWith('.')) {
        pacotes.add(de.startsWith('@') ? de.split('/').slice(0, 2).join('/') : de.split('/')[0]);
        continue;
      }
      const alvo = arquivoDe(resolve(dirname(f), de));
      if (alvo) fila.push(alvo);
    }
  }
  return pacotes;
}

describe('o pacote inicial', () => {
  it('não leva o editor nem o Yjs', () => {
    const pacotes = pacotesDoInicio();
    expect(pacotes.has('react')).toBe(true);
    expect([...pacotes].filter((p) => /^@tiptap\/|^prosemirror|^yjs$|^y-/.test(p))).toEqual([]);
  });
});
