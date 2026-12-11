// `npm run e2e:tudo` (#555): todas as baterias `e2e:*` do package.json, várias ao mesmo tempo, cada uma com a pasta
// temporária dela (TMPDIR), e a tabela de tempos no fim. A saída é 0 só quando todas passam.
//   E2E_SO=conversa      só as baterias com esse texto no nome (vários, separados por vírgula)
//   E2E_JUNTAS=3         quantas ao mesmo tempo (o padrão é 3)
//   E2E_ECO=1            repete a saída de cada bateria, com o nome na frente
// Precisa do Playwright com o Chromium: NODE_PATH=$(npm root -g) npm run e2e:tudo
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { orquestrar } = require('./orquestrador.cjs');

const { scripts } = require('../../package.json');
const EXCLUIDAS = new Set(['e2e:tudo']);
const filtros = (process.env.E2E_SO ?? '').split(',').map((f) => f.trim()).filter(Boolean);
const nomes = Object.keys(scripts)
  .filter((n) => n.startsWith('e2e:') && !EXCLUIDAS.has(n))
  .map((n) => n.slice(4))
  .filter((n) => !filtros.length || filtros.some((f) => n.includes(f)));

if (!nomes.length) {
  console.error(`E2E_SO=${process.env.E2E_SO}: nenhuma bateria com esse nome.`);
  process.exit(2);
}

// A mais pesada primeiro, para a cauda da rodada não esperar por ela.
const PRIMEIRAS = ['producoes', 'escrita', 'card-texto', 'menus-sem-sombra', 'configuracao', 'lista-reescreve', 'pauta'];
// As baterias em partes (#456, #556): cada uma já roda as partes dela em processos, `PARALELO` ao mesmo tempo.
const EM_PARTES = new Set(['producoes', 'card-texto', 'conversa', 'escrita', 'fila', 'cadastros']);
nomes.sort((a, b) => (PRIMEIRAS.includes(b) ? 1 : 0) - (PRIMEIRAS.includes(a) ? 1 : 0) || PRIMEIRAS.indexOf(a) - PRIMEIRAS.indexOf(b));

const limite = Math.max(1, Number(process.env.E2E_JUNTAS) || 3);
const itens = nomes.map((nome) => {
  let pasta;
  return {
    nome,
    comando: `npm run --silent e2e:${nome}`,
    shell: true,
    // As baterias em partes rodam as partes em paralelo; dentro do `tudo` elas vão uma de cada vez, para não somar processos.
    env: { ...(EM_PARTES.has(nome) ? { PARALELO: '1' } : {}) },
    antes() {
      pasta = mkdtempSync(join(tmpdir(), `tudo-e2e-${nome}-`));
      this.env.TMPDIR = pasta;
    },
    depois() {
      rmSync(pasta, { recursive: true, force: true });
    },
  };
});

orquestrar(itens, { limite, eco: process.env.E2E_ECO === '1', rotulo: 'bateria' }).then(({ ruins }) => {
  if (ruins.length) console.error(`\nFalharam: ${ruins.map((r) => r.nome).join(', ')}. Para repetir uma: npm run e2e:${ruins[0].nome}`);
  process.exit(ruins.length ? 1 : 0);
});
