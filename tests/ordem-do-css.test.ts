/* A ordem da cascata (#477): com as telas sob demanda, o CSS segue num pedaço só, na ordem de src/estilosNaOrdem.ts.
   Todo .css importado pelas peças e telas tem de estar na lista (senão a ordem dele fica por conta do empacotador), e
   a lista não guarda arquivo que sumiu. O do visor de .docx fica fora: desce com ele. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = join(__dirname, '..');
const SRC = join(RAIZ, 'src');
const listar = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? listar(join(dir, n)) : [join(dir, n)]));
const NA_ORDEM = join(SRC, 'estilosNaOrdem.ts');
const daLista = [...readFileSync(NA_ORDEM, 'utf8').matchAll(/^import '(\.[^']+\.css)';$/gm)].map((m) => relative(RAIZ, resolve(SRC, m[1])));
// o main.tsx importa a base antes da lista; o visor de .docx desce com ele
const FORA = new Set(['src/estilos.css', 'src/estilosVisuais.css', 'src/ui/VisorDocx.css']);

describe('a ordem do CSS (#477)', () => {
  it('todo .css importado em src está na lista de src/estilosNaOrdem.ts', () => {
    const importados = new Set<string>();
    for (const f of listar(SRC).filter((f) => /\.(tsx?|mts)$/.test(f) && f !== NA_ORDEM))
      for (const m of readFileSync(f, 'utf8').matchAll(/^import '(\.[^']+\.css)';/gm)) importados.add(relative(RAIZ, resolve(dirname(f), m[1])));
    const fora = [...importados].filter((c) => !FORA.has(c) && !daLista.includes(c)).sort();
    expect(fora, 'ponha o import no src/estilosNaOrdem.ts, no ponto da cascata em que ele deve valer').toEqual([]);
  });

  it('a lista não repete nem guarda arquivo que sumiu', () => {
    expect(daLista.length).toBeGreaterThan(40);
    expect(new Set(daLista).size).toBe(daLista.length);
    expect(daLista.filter((c) => !existsSync(join(RAIZ, c)))).toEqual([]);
  });
});
