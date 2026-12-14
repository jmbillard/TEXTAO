// A conversa do card (#556): o formato, as imagens, a voz, a transcrição e o teclado, uma parte cada.
// Um arquivo por parte na pasta `conversa/` (o que antes era uma bateria `e2e:<nome>` inteira); a montagem do servidor é de cada parte.
//   NODE_PATH=$(npm root -g) npm run e2e:conversa               todas as partes, cada uma num processo (PARALELO=n ao mesmo tempo)
//   NODE_PATH=$(npm root -g) PARTE=nome npm run e2e:conversa    só uma parte: conversa-no-card, imagem-na-conversa, voz-na-conversa, conversa-com-teclado, transcricao-da-voz
// Veja `tests/e2e/em-partes.cjs`.
const { emPartes } = require('./em-partes.cjs');

emPartes({
  bateria: 'conversa',
  entrada: __filename,
  pasta: `${__dirname}/conversa`,
  partes: ['conversa-no-card', 'imagem-na-conversa', 'voz-na-conversa', 'conversa-com-teclado', 'transcricao-da-voz'],
});
