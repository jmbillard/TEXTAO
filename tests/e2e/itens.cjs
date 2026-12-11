// Os itens do orquestrador para as baterias `e2e:*` do package.json (#555, #557): cada uma num processo, com a pasta
// temporária (TMPDIR) dela. Quem usa: `tudo.cjs` (a rodada completa) e `mexidas.cjs` (a rodada curta).
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const EM_PARTES = new Set(['producoes', 'card-texto', 'conversa', 'escrita', 'fila', 'cadastros']);

/**
 * @param {string[]} nomes as baterias, sem o `e2e:`
 * @param {object} [env] variáveis a mais para todas (o `E2E_MODO` da rodada, por exemplo)
 */
function itensDasBaterias(nomes, env = {}) {
  return nomes.map((nome) => {
    let pasta;
    return {
      nome,
      comando: `npm run --silent e2e:${nome}`,
      shell: true,
      // As baterias em partes (#456, #556) já rodam as partes delas em paralelo; dentro de uma rodada vão uma parte de cada vez, para não somar processos.
      env: { ...env, ...(EM_PARTES.has(nome) ? { PARALELO: '1' } : {}) },
      antes() {
        pasta = mkdtempSync(join(tmpdir(), `tudo-e2e-${nome}-`));
        this.env.TMPDIR = pasta;
      },
      depois() {
        rmSync(pasta, { recursive: true, force: true });
      },
    };
  });
}

module.exports = { itensDasBaterias };
