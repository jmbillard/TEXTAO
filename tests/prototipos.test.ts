// A checagem do protótipo (#446): o protótipo só usa as peças do app (src/ui) e as peças novas marcadas.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { RAIZ, checarPrototipo, classesDoApp } from '../scripts/checar-prototipo.mjs';

const classes = classesDoApp();
const criados: string[] = [];
const MANIFESTO = JSON.stringify({ nome: 'teste', telas: [{ id: 'a', rotulo: 'A' }] });
const MAIN_BOM = `import { createRoot } from 'react-dom/client';
import { Vazio } from '../../src/ui/pecas';
import type { CardDaProducao } from '../../src/modelo/producoesPorPraca';
import { Resumo } from './novas/Resumo';
export type X = CardDaProducao;
createRoot(document.getElementById('raiz')!).render(<div className="pagina"><Vazio>nada</Vazio><Resumo /></div>);
`;
const NOVA_BOA = `import { pecaNova } from '../../base/PecaNova';
import './Resumo.css';
export interface Conta { n: number }
export const Resumo = pecaNova('Resumo', function Resumo() { return <p className="pr-resumo" style={{ gap: 4 }}>oi</p>; });
`;

/** Um protótipo de mentira em prototipos/.teste-<n>/ (fora do git), com os arquivos dados por cima dos bons. */
function prototipo(arquivos: Record<string, string>) {
  const dir = join(RAIZ, 'prototipos', `.teste-${process.pid}-${criados.length}`);
  criados.push(dir);
  const todos = { 'manifesto.json': MANIFESTO, 'main.tsx': MAIN_BOM, 'novas/Resumo.tsx': NOVA_BOA, 'novas/Resumo.css': '.pr-resumo { color: var(--tinta); }', ...arquivos };
  for (const [nome, texto] of Object.entries(todos)) {
    mkdirSync(dirname(join(dir, nome)), { recursive: true });
    writeFileSync(join(dir, nome), texto);
  }
  return checarPrototipo(dir, { classes });
}

afterEach(() => {
  for (const d of criados.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('a checagem do protótipo (#446)', () => {
  it('o exemplo passa: só peças do app e a peça nova marcada', () => {
    expect(checarPrototipo(join(RAIZ, 'prototipos', 'exemplo'), { classes })).toEqual([]);
  });

  it('o protótipo de peças reais e peça nova marcada passa', () => {
    expect(prototipo({})).toEqual([]);
  });

  it('falha com a peça desenhada à mão fora de novas/', () => {
    const p = prototipo({
      'main.tsx': MAIN_BOM.replace('<Vazio>nada</Vazio>', '<span className="pilula-inventada" style={{ color: "red" }}>x</span><svg />'),
    });
    expect(p.join('\n')).toMatch(/a classe "pilula-inventada" não existe no app/);
    expect(p.join('\n')).toMatch(/style à mão/);
    expect(p.join('\n')).toMatch(/<svg> à mão/);
  });

  it('falha com className montado numa expressão fora de novas/', () => {
    expect(prototipo({ 'main.tsx': MAIN_BOM.replace('className="pagina"', 'className={`pagina ${"x"}`}') }).join('\n')).toMatch(/className montado numa expressão/);
  });

  it('falha com CSS ou import de fora de src/ui fora de novas/', () => {
    const p = prototipo({ 'main.tsx': `import './meu.css';\nimport { lerCatalogo } from '../../src/modelo/vitrine';\nimport x from 'lodash';\n${MAIN_BOM}`, 'meu.css': '.pr-x {}' });
    const t = p.join('\n');
    expect(t).toMatch(/meu\.css: CSS fora de novas\//);
    expect(t).toMatch(/importa o CSS/);
    expect(t).toMatch(/importa "..\/..\/src\/modelo\/vitrine", fora de src\/ui/);
    expect(t).toMatch(/importa o pacote "lodash"/);
  });

  it('com o servidor de mentira, os dados usam as regras de src/modelo; a tela, não', () => {
    const regra = `import { atrasou } from '../../src/modelo/prazo';\n`;
    expect(prototipo({ 'servidor.ts': regra })).toEqual([]);
    expect(prototipo({ 'dados.ts': regra }).join('\n')).toMatch(/dados\.ts: importa/);
    expect(prototipo({ 'servidor.ts': '', 'main.tsx': `${regra}${MAIN_BOM}` }).join('\n')).toMatch(/main\.tsx: importa/);
    expect(prototipo({ 'servidor.ts': `import { lerRoteiros } from '../../src/dados/armazenamento';\n` }).join('\n')).toMatch(/servidor\.ts: importa/);
  });

  it('falha com a peça nova sem a marca (sem pecaNova)', () => {
    const p = prototipo({ 'novas/Resumo.tsx': `export function Resumo() { return <p>oi</p>; }\nexport default Resumo;\n` });
    expect(p).toHaveLength(2);
    expect(p[0]).toMatch(/sem pecaNova\(\.\.\.\): a peça nova precisa da marca/);
  });

  it('falha com a classe da peça nova sem o prefixo pr-', () => {
    expect(prototipo({ 'novas/Resumo.css': '.resumo { color: var(--tinta); }' }).join('\n')).toMatch(/a classe \.resumo da peça nova precisa do prefixo pr-/);
  });
});
