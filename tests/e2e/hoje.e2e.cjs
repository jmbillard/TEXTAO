// O Hoje numa bateria só, em partes (#554): `npm run e2e:hoje`.
//
// Cada parte é o Hoje de um papel, com o servidor, o Teable e o Trello de mentira e as pessoas dela, num arquivo da
// pasta `hoje/` (a lista está em `hoje/partes.cjs`). Rodada inteira (sem nada), este arquivo sobe cada parte num
// processo, várias ao mesmo tempo, e no fim diz quantos "ok" saíram e quanto cada parte levou:
//   NODE_PATH=$(npm root -g) npm run e2e:hoje
// Com PARTE=nome (ou nome,nome), só essas partes: PARTE=editor, PARTE=designer,escala.
// Com PARALELO=n, quantas partes ao mesmo tempo (o padrão é o número de processadores menos um, no máximo 3).
// Com CAPTURAS=pasta, grava as capturas de cada parte (e liga o modo visual). Com E2E_MODO=visual, o claro e o escuro
// também no celular, onde a parte os tem. Com SO=antes, só as capturas de como a tela está, sem as conferências.
//
// Os 5 estilos, no claro e no escuro, não moram aqui: cada parte confere o Clássico no claro, e as 10 combinações do
// Hoje de cada papel rodam na volta do `e2e:temas` no modo visual (`E2E_MODO=visual npm run e2e:temas`; veja o
// `hoje/estilos.cjs`).
const { cpus } = require('node:os');
const { join } = require('node:path');
const { PARTES } = require('./hoje/partes.cjs');
const { orquestrar } = require('./orquestrador.cjs');

const pedidas = (process.env.PARTE ?? '').split(',').map((p) => p.trim()).filter(Boolean);
const desconhecidas = pedidas.filter((p) => !PARTES.some((x) => x.nome === p));
if (desconhecidas.length) {
  console.error(`PARTE=${desconhecidas.join(',')}: não conheço. As partes: ${PARTES.map((p) => p.nome).join(', ')}.`);
  process.exit(2);
}
const alvo = pedidas.length ? PARTES.filter((p) => pedidas.includes(p.nome)) : PARTES;
const limite = Math.max(1, Number(process.env.PARALELO) || Math.min(3, cpus().length - 1));

void (async () => {
  const itens = alvo.map((p) => ({ nome: p.nome, comando: process.execPath, args: [join(__dirname, 'hoje', p.arquivo)] }));
  const { ruins } = await orquestrar(itens, { limite, rotulo: 'parte' });
  if (ruins.length) console.error(`\nFalharam: ${ruins.map((r) => r.nome).join(', ')}. Para repetir uma: PARTE=${ruins[0].nome} npm run e2e:hoje.`);
  process.exit(ruins.length ? 1 : 0);
})();
