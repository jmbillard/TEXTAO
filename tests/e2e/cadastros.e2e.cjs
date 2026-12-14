// Os cadastros sem o Teable (#556): a ficha e as pessoas, e os complementos do cadastro, uma parte cada.
// Um arquivo por parte na pasta `cadastros/` (o que antes era uma bateria `e2e:<nome>` inteira); a montagem do servidor é de cada parte.
//   NODE_PATH=$(npm root -g) npm run e2e:cadastros               todas as partes, cada uma num processo (PARALELO=n ao mesmo tempo)
//   NODE_PATH=$(npm root -g) PARTE=nome npm run e2e:cadastros    só uma parte: sem-teable, complementos
// Veja `tests/e2e/em-partes.cjs`.
const { emPartes } = require('./em-partes.cjs');

emPartes({
  bateria: 'cadastros',
  entrada: __filename,
  pasta: `${__dirname}/cadastros`,
  partes: ['sem-teable', 'complementos'],
});
