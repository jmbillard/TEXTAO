// Os atalhos do `SO=`: cada um roda só um pedaço da bateria, num servidor só, como antes da divisão em partes (#456).
// Além destes, `SO=<nome de um passo>` (o mesmo nome do `DESDE=`) roda aquele passo sozinho.
// `F` são as funções dos passos de todas as partes; `c`, o contexto da montagem (producoes/comum.cjs).
module.exports = {
  // o espaço na Produzindo e o acabamento filmado
  acabamento: async (c, F) => {
    await F.produzindoComEspaco(c.navegador, c.url, c.db, c.api);
    await F.filmarOAcabamento(c.navegador, c.url, c.api);
  },
  // o topo (#168): a fila e as Produções no computador, a troca entre as telas e o vídeo dela
  topo: async (c, F) => {
    await F.noComputador(c.navegador, c.url, 'light', c.chamadasAoTrello);
    await F.entradaNoCelular(c.navegador, c.url);
    await F.topoEntreAsTelas(c.navegador, c.url);
  },
  tablet: (c, F) => F.noTablet(c.navegador, c.url),
  // o recolher e o abrir a Produção (#113), depois dos botões e do arrastar: a Produção aberta é a Novela que eles
  // deixam de volta na Entrada, com o que a Lia fez na linha do tempo (#307)
  recolher: async (c, F) => {
    await F.osBotoes(c.navegador, c.url, c.chamadasAoTrello);
    await F.arrastarEDesfazer(c.navegador, c.url, c.chamadasAoTrello, c.trelloFalso);
    await F.recolherEAbrir(c.navegador, c.url, c.chamadasAoTrello, c.db);
  },
  // os botões da etapa e o arrastar (o Entregar e o card em 2º na saída do Trello, #348)
  botoes: async (c, F) => {
    await F.osBotoes(c.navegador, c.url, c.chamadasAoTrello);
    await F.arrastarEDesfazer(c.navegador, c.url, c.chamadasAoTrello, c.trelloFalso);
  },
  campanhas: (c, F) => F.asCampanhas(c.navegador, c.url, c.chamadasAoTrello, c.db),
  // o filtro por campanha (#179) e o vídeo dele
  filtro: (c, F) => F.oFiltroDaCampanha(c.navegador, c.url, c.chamadasAoTrello, c.db, c.api),
  // o card aberto universal (#233)
  universal: async (c, F) => {
    await F.oCardUniversal(c.navegador, c.url, c.db, c.api, c.trelloFalso, c.chamadasAoTrello);
    await F.osCaminhosEditaveis(c.navegador, c.url, c.db);
    await F.aConversa(c.navegador, c.url, c.db, c.api, c.chamadasAoTrello);
    await F.oLigarDaAtracao(c.navegador, c.url, c.db, c.api);
  },
  // o ligar uma atração do card (#351)
  ligar: (c, F) => F.oLigarDaAtracao(c.navegador, c.url, c.db, c.api),
  // os caminhos do card editáveis (#249)
  caminhos: (c, F) => F.osCaminhosEditaveis(c.navegador, c.url, c.db),
  // a conversa do card (#246)
  conversa: (c, F) => F.aConversa(c.navegador, c.url, c.db, c.api, c.chamadasAoTrello),
  // a linha do tempo do card aberto (#295), com as capturas em FOTOS_295 (com ANTES=1, só elas)
  tempo: (c, F) => F.aLinhaDoTempo(c.navegador, c.url, c.db),
  // a revisão informativa (#240), com o checklist e o texto (só aqui: a bateria inteira não passa o `itensDe`)
  revisao: (c, F) => F.aRevisaoInformativa(c.navegador, c.url, c.db, c.api, c.chamadasAoTrello, c.itensDe),
  // a prioridade à mão (#247): o menu do clique direito (e do segurar) nas Produções, no card aberto, na Fila e na revisão
  prioridade: (c, F) => F.aPrioridadeAMao(c.navegador, c.url, c.db, c.naPrioridade),
  prazo: (c, F) => F.oPrazo(c.navegador, c.url, c.chamadasAoTrello, c.db),
  // o prazo sugerido (#293), com as capturas em CAPTURAS_293
  'prazo-sugerido': (c, F) => F.oPrazoSugerido(c.navegador, c.url, c.chamadasAoTrello, c.db),
  // os blocos dos filmes e dos VTs e os filtros "sem designer" e "meus cards" (#217)
  'filmes-e-vts': (c, F) => F.filmesEVtsEFiltros(c.navegador, c.url, c.db, c.api),
  // o filtro das prioridades (#285)
  prioridades: (c, F) => F.oFiltroDasPrioridades(c.navegador, c.url, c.db, c.api),
  // o aviso dos filtros que escondem tudo (#317), com as capturas em CAPTURAS_317
  aviso: (c, F) => F.oAvisoDosFiltros(c.navegador, c.url, c.db, c.api),
  // a pilha das recolhidas e as divisórias recolhíveis (#284), com as capturas em CAPTURAS_284
  pilha: (c, F) => F.aPilhaEAsDivisorias(c.navegador, c.url, c.db, c.api),
  // o arrumar as praças (#159)
  arrumar: (c, F) => F.arrumarAsPracas(c.navegador, c.url),
  // as visões por designer e por atração (#223)
  visoes: (c, F) => F.asVisoes(c.navegador, c.url, c.db, c.api),
  // o cadastrar no ligar da claquete (#281)
  claquete: (c, F) => F.oCadastrarNaClaquete(c.navegador, c.url, c.db, c.api),
  // a lista de atrações por cima e o cadastrar do card (#281)
  atracao: (c, F) => F.aAtracaoPorCima(c.navegador, c.url, c.db, c.api),
  // a cabeça do Kanban, a Lista, o nome longo e os Filmes e os VTs por designer (#350)
  producoes350: (c, F) => F.asProducoesDo350(c.navegador, c.url, c.db, c.api),
  // o espaço e a busca (#161; #350: na visualização escolhida)
  busca: (c, F) => F.espacoEBusca(c.navegador, c.url, c.db, c.api, c.chamadasAoTrello),
  // o balão das campanhas do card aberto (#350), com as capturas em CAPTURAS_350
  'balao-campanha': (c, F) => F.oBalaoDaCampanha(c.navegador, c.url, c.db, c.api),
  // as capturas do #282, do #283, do #289, do #294 e do #296 (com ANTES=1, as do código de antes), em FOTOS_282 etc.
  fotos282: (c, F) => F.asFotosDo282(c.navegador, c.url, c.db, c.app),
  fotos283: (c, F) => F.asFotosDo283(c.navegador, c.url, c.db, c.api, c.chamadasAoTrello, c.app),
  fotos289: (c, F) => F.asFotosDo289(c.navegador, c.url, c.db),
  fotos294: (c, F) => F.asFotosDo294(c.navegador, c.url, c.db),
  fotos296: (c, F) => F.asFotosDo296(c.navegador, c.url, c.db),
  // o rascunho do Pedido avulso que não se perde (#289)
  rascunho: (c, F) => F.oRascunhoDoPedido(c.navegador, c.url, c.db),
  pedido: (c, F) => F.oPedidoAvulso(c.navegador, c.url, c.db, c.chamadasAoTrello, c.cardsCriados, c.itensDe),
  // o jogo único das capturas do card aberto (#260), nas pastas de FOTOS (ou de CAPTURAS)
  fotos: (c, F) => F.oJogoDeFotos(c.navegador, c.url, c.db, c.api, c.itensDe),
  // as praças todas abertas e as colunas grandes e compactas (#412), com as capturas em CAPTURAS_412
  colunas412: (c, F) => F.asColunasDo412(c.navegador, c.url, c.db, c.api),
  // os três tamanhos de card e o título curto numa linha (#440), com as capturas em CAPTURAS_440
  tamanhos440: (c, F) => F.osTamanhosDo440(c.navegador, c.url, c.db, c.api),
  // a largura da coluna seguindo o tamanho dos cards (#450), com as capturas em CAPTURAS_450 (a bateria inteira não a roda:
  // o #454 trocou as larguras por fixas)
  largura450: (c, F) => F.aLarguraDoTamanhoDo450(c.navegador, c.url, c.db, c.api),
  // a troca de tamanho das colunas quadro a quadro (#452), com as capturas em CAPTURAS_452
  troca452: (c, F) => F.aTrocaDeTamanhoDo452(c.navegador, c.url, c.db, c.api),
  // as larguras das colunas e das praças (#454), com as capturas em CAPTURAS_454
  largura454: (c, F) => F.aLarguraFixaDoTamanhoDo454(c.navegador, c.url, c.db, c.api),
  // as Produções na C3 (#402), com as capturas em CAPTURAS_402
  c3: (c, F) => F.aC3(c.navegador, c.url, c.db, c.api, c.chamadasAoTrello),
  // o card aberto (#160) e o vídeo dele
  'card-aberto': async (c, F) => {
    await F.oCardAberto(c.navegador, c.url, c.chamadasAoTrello, c.db);
    await F.filmarOCardAberto(c.navegador, c.url, c.db);
  },
};
