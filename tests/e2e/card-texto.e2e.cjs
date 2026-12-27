// O texto do roteiro no card aberto (#556): as baterias que montam a mesma Produção fictícia, uma parte cada.
// Um arquivo por parte na pasta `card-texto/` (o que antes era uma bateria `e2e:<nome>` inteira); a montagem do servidor é de cada parte.
//   NODE_PATH=$(npm root -g) npm run e2e:card-texto               todas as partes, cada uma num processo (PARALELO=n ao mesmo tempo)
//   NODE_PATH=$(npm root -g) PARTE=nome npm run e2e:card-texto    só uma parte: texto-no-card, texto-pronto, texto-largo, descricao-acima-do-roteiro, sem-arquivo-no-card, rolagem-do-card, linha-do-tempo-sobe, roteiro-recolhido-no-celular, foco-no-pe, descricao-rapida
// Veja `tests/e2e/em-partes.cjs`.
const { emPartes } = require('./em-partes.cjs');

emPartes({
  bateria: 'card-texto',
  entrada: __filename,
  pasta: `${__dirname}/card-texto`,
  partes: ['texto-no-card', 'texto-pronto', 'texto-largo', 'descricao-acima-do-roteiro', 'sem-arquivo-no-card', 'rolagem-do-card', 'linha-do-tempo-sobe', 'roteiro-recolhido-no-celular', 'foco-no-pe', 'descricao-rapida'],
  // mede o tempo do primeiro pedido (abaixo de 50 ms): ao lado das outras partes, a conta não é do app
  sozinhas: ['texto-pronto'],
});
