// Os 5 estilos no Hoje (#554). Cada parte do `e2e:hoje` passa por aqui no fim do roteiro dela:
// - dentro da parte, só o Clássico no claro (`completa: false`), porque o Hoje desse papel já é conferido nele;
// - na volta do `e2e:temas`, no modo visual, as 10 combinações (`completa: true`), uma vez por papel, pela função
//   `rodar({ soOsEstilos: true })` que cada parte exporta: monta o palco dela e vai direto a esta volta.
const assert = require('node:assert/strict');
const { ESTILOS } = require('../variantes.cjs');

const TEMAS = ['claro', 'escuro'];

/** As combinações de estilo e tema: as 10, ou só o Clássico no claro. */
const combinacoes = (completa) => (completa ? ESTILOS.flatMap((estilo) => TEMAS.map((tema) => ({ estilo, tema }))) : [{ estilo: 'classico', tema: 'claro' }]);

/**
 * Para cada combinação, guarda o estilo da pessoa, abre o Hoje e chama `conferir`; no fim volta ao Clássico.
 * `como(email)(caminho, init)` é a chamada à API da pessoa; `abrir(tema)` devolve `{ ctx, p, erros }`.
 */
async function percorrerOsEstilos({ completa, como, email, abrir, conferir }) {
  const guardar = async (estilo) => assert.equal((await como(email)('/eu/preferencias', { method: 'PUT', body: JSON.stringify({ 'tema.estilo': estilo }) })).status, 200);
  for (const { estilo, tema } of combinacoes(completa)) {
    await guardar(estilo);
    const { ctx, p, erros } = await abrir(tema);
    assert.equal(await p.evaluate(() => document.documentElement.getAttribute('data-estilo')), estilo === 'classico' ? null : estilo);
    await conferir(p, { estilo, tema });
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  await guardar('classico');
}

module.exports = { percorrerOsEstilos, combinacoes };
