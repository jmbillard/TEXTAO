// Duas versões do app lado a lado: `NODE_PATH=$(npm root -g) npm run medir:comparar -- <worktree A> <worktree B>`.
//
// Monta o `dist/` de cada worktree (cada uma com o seu node_modules) e roda as jornadas de scripts/medir-jornadas.cjs com o
// medidor e a massa daqui, alternando A e B rodada a rodada. Grava um .md (e o .json ao lado) em docs/medicoes/.
// Opções: as das jornadas (RODADAS, SO, APARELHOS, SAIDA…) e SEM_BUILD=1 (usa o `dist/` que já está lá).
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const versoes = process.argv.slice(2).map((v) => path.resolve(v));
if (versoes.length !== 2 || !versoes.every((v) => fs.existsSync(path.join(v, 'package.json')))) {
  console.error('Uso: npm run medir:comparar -- <worktree A> <worktree B>');
  process.exit(2);
}
if (!process.env.SEM_BUILD)
  for (const raiz of versoes) {
    execSync('node scripts/preparar-ocr.mjs', { cwd: raiz, stdio: 'inherit' });
    execSync('npx vite build', { cwd: raiz, stdio: 'inherit' });
  }
[process.env.RAIZ, process.env.COMPARAR] = versoes;
process.env.JORNADAS = '1';
process.env.SEM_BUILD = '1';
require('./medir-telas.cjs');
