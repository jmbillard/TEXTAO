// A Fila (#556): a rubrica de quem revisou, a data do fim de semana e a leitura que falhou (#624), uma parte cada.
// Um arquivo por parte na pasta `fila/` (o que antes era uma bateria `e2e:<nome>` inteira); a montagem do servidor é de cada parte.
//   NODE_PATH=$(npm root -g) npm run e2e:fila               todas as partes, cada uma num processo (PARALELO=n ao mesmo tempo)
//   NODE_PATH=$(npm root -g) PARTE=nome npm run e2e:fila    só uma parte: rubrica-da-revisao, data-fim-de-semana, leitura-que-falhou
// Veja `tests/e2e/em-partes.cjs`.
const { emPartes } = require('./em-partes.cjs');

emPartes({
  bateria: 'fila',
  entrada: __filename,
  pasta: `${__dirname}/fila`,
  partes: ['rubrica-da-revisao', 'data-fim-de-semana', 'leitura-que-falhou'],
});
