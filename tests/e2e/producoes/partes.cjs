// As partes da bateria das Produções (#456), uma por assunto, na ordem em que o orquestrador as põe na fila (as mais
// demoradas primeiro, para a rodada não terminar esperando uma parte comprida). Cada parte é um arquivo desta pasta
// com `passos` (a ordem da bateria, o nome é o do `DESDE=`) e `funcoes`.
const PARTES = ['card-universal', 'campanhas', 'producoes350-e-c3', 'tamanhos', 'pedido', 'filmes', 'visoes', 'caminhos-e-conversa', 'botoes', 'atracao-por-cima', 'telas', 'prazo', 'prioridade-e-tempo', 'filtros', 'card-aberto', 'espaco', 'cadastros'];

const carregar = (parte) => require(`./${parte}.cjs`);
/** As funções dos passos de todas as partes (para o `SO=`). */
const todasAsFuncoes = () => Object.assign({}, ...PARTES.map((p) => carregar(p).funcoes));
/** A parte que tem o passo, ou `undefined`. */
const parteDoPasso = (passo) => PARTES.find((p) => carregar(p).passos.some(([nome]) => nome === passo));

module.exports = { PARTES, carregar, todasAsFuncoes, parteDoPasso };
