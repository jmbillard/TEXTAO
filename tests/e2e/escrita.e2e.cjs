// A escrita de roteiros (#556): a folha, a revisão que volta, o envio e o perfil, uma parte cada.
// Um arquivo por parte na pasta `escrita/` (o que antes era uma bateria `e2e:<nome>` inteira); a montagem do servidor é de cada parte.
//   NODE_PATH=$(npm root -g) npm run e2e:escrita               todas as partes, cada uma num processo (PARALELO=n ao mesmo tempo)
//   NODE_PATH=$(npm root -g) PARTE=nome npm run e2e:escrita    só uma parte: escrever, escrever-celular, menus, comecar, escrever-juntos, colunas, divisoes, comentarios, sugestoes, aprovacao, enviar, artes-recolher, roteiros, textura, perfil, troca-da-folha, pontos-e-mapa, claquete, palpites, edicao, decupagem, decupagem-colada, arremates, folha-e-toque, dock, arquivos, data-da-claquete, claquete-cortada, teclas-rapidas, mesmo-paragrafo, depois-do-enter
// Veja `tests/e2e/em-partes.cjs`.
const { emPartes } = require('./em-partes.cjs');

emPartes({
  bateria: 'escrita',
  entrada: __filename,
  pasta: `${__dirname}/escrita`,
  partes: ['escrever', 'escrever-celular', 'menus', 'comecar', 'escrever-juntos', 'colunas', 'divisoes', 'comentarios', 'sugestoes', 'aprovacao', 'enviar', 'artes-recolher', 'roteiros', 'textura', 'perfil', 'troca-da-folha', 'pontos-e-mapa', 'claquete', 'palpites', 'edicao', 'decupagem', 'decupagem-colada', 'arremates', 'folha-e-toque', 'dock', 'arquivos', 'data-da-claquete', 'claquete-cortada', 'teclas-rapidas', 'mesmo-paragrafo', 'depois-do-enter'],
});
