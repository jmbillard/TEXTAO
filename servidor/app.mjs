// Servidor do PROMeiro: API + arquivos estáticos, com SQLite (node:sqlite, sem dependências).
// Cada roteiro pertence a um e-mail. Só o dono vê e edita; se marcar como público, os outros leem.
import { DatabaseSync } from 'node:sqlite';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { BACKUPS_DE_FABRICA, esvaziarYdocsParados, estadoDoBackup, limparHistoricos, tamanhosDoBanco } from './manutencao-do-banco.mjs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { createHash, randomUUID, webcrypto } from 'node:crypto';
import { memoDoTextoDasVersoes } from './texto-das-versoes.mjs';
import { WebSocketServer } from 'ws';
import * as Y from 'yjs';
import * as sinc from 'y-protocols/sync';
import * as presenca from 'y-protocols/awareness';
import * as cod from 'lib0/encoding';
import * as dec from 'lib0/decoding';
import { criarVocabulario } from './vocabulario.mjs';
import { abrirPg, criarPauta } from './pauta.mjs';
import { criarCargaDaPauta } from './pauta-do-promeiro.mjs';
import { criarCorrecoes, GRUPOS as GRUPOS_DAS_CORRECOES, TIPO_DA_PAUTA, propostasParaAplicar } from './correcoes.mjs';
import { criarRegistroDeCorrecoes, idsParaDesfazer } from './registro-de-correcoes.mjs';
import { casaComOTermo, termoDaBusca } from '../src/modelo/correcaoDeGrafia.ts';
import { criarAtracoesParecidas, idsDoGrupo } from './atracoes-parecidas.mjs';
import { criarJuntarAtracoes, TIPO_DAS_ATRACOES } from './juntar-atracoes.mjs';
import { chaveNoDia, claquetesParaEscolher, codigoDasVersoes, colunasDoDia, comOCardDeOutraPraca, cruzarComAProducao, diaDaPautaAgora, diasDoCard, lerVersoesConhecidas, linhaDaPauta, diaEmSaoPaulo, diaOuHoje, diasDaSemana, diaVizinho, ehChaveDaPauta, ehDaPessoa, recadoDoDia, ehFiltroDaPauta, filtrarAPauta, ordemDosEditores, PARA_ESCALAR_DIAS, paraEscalar, pertoDoDia, producoesComDia, recusaDaPreferenciaDaPauta, resumoDaPauta, resumoDaProducao, segundaDaSemana, soAsQueCasam, temLugarNaPauta } from '../src/modelo/pauta.ts';
import { criarConfiguracao } from './configuracao.mjs';
import { criarDescoberta, envDosModulos, mesmasTabelas, tabelaNoPg } from './tabelas-do-teable.mjs';
import { criarCache } from './cache.mjs';
import { artesAgrupadas, chaveDaAtracao, criarTrello, nivelDeComplexidade, SEM_CAMINHO } from './trello.mjs';
import { criarCadastros, normalizarKey } from './cadastros.mjs';
import { criarArmazemDosCadastros, vocabularioDoCadastro } from './cadastro-do-promeiro.mjs';
import { pastasQuePodeMudar } from '../src/modelo/atracoesDaConfiguracao.ts';
import { mudancaValida, mudarOsTrechos } from '../src/modelo/trechosDaDecupagem.ts';
import { criarAcervo } from './acervo.mjs';
import { criarMarcasNoAcervo } from './marcas-no-acervo.mjs';
import { escolhasDoPedido, regrasDasDecisoes } from './importacao-do-acervo.mjs';
import { criarImportacoes, criarTabelaDasImportacoes } from './importacoes.mjs';
import { criarRegrasDaAtracao, criarTabelaDasRegras } from './regras-da-atracao.mjs';
import { criarSubpastasDaSaida } from './subpastas-da-saida.mjs';
import { criarImagensDasAtracoes } from './imagens-das-atracoes.mjs';
import { criarNomeDaAtracao } from './nome-da-atracao.mjs';
import { criarPastasDosFilmes } from './pastas-dos-filmes.mjs';
import { criarCaminhosDaFicha } from './caminhos-da-ficha-do-filme.mjs';
import { criarEspelhoDosFilmes } from './espelho-dos-filmes.mjs';
import { CAMPOS_DO_ESPELHO, ligarOEspelho, nomesDoEspelho, textoDoProblemaDoEspelho } from '../src/modelo/espelhoDosFilmes.ts';
import { criarRedatorProvavel } from './redator.mjs';
import { criarFilmes } from './filmes.mjs';
import { criarProducoesLocais } from './producoes-locais.mjs';
import { criarDuplicadasDasPendencias, ignoradosAntes } from './duplicadas-das-pendencias.mjs';
import { criarCopiaDoCard } from './copia-do-card.mjs';
import { criarFilmeDoAnexo } from './filme-do-anexo.mjs';
import { LEITURA_VELHA, criarChecklistDoCard } from './checklist-do-card.mjs';
import { criarTempos, limiteDosTempos } from './tempos.mjs';
import { criarMudancaDeArte } from './mudanca-de-arte.mjs';
import { ESPERA_DO_TRELLO_MS, criarApagarDoCard } from './apagar-do-card.mjs';
import { criarEnvioSegurado, ESPERA_DO_DESLIGAR_MS, ESPERA_DO_ENVIO_MS, TENTAR_DE_NOVO_MS } from './envio-segurado.mjs';
import { criarJuntarCards } from './juntar-cards.mjs';
import { criarLeituraDoBancoInteiro } from './leitura-guardada.mjs';
import { criarPendencias } from './pendencias.mjs';
import { criarSemCadastro, sugerirAtracao } from './sem-cadastro.mjs';
import { json, lerCorpo, LIMITE_CORPO, semVariaveis } from './http.mjs';
import { ENVIO_HERDADO, criarProducoes } from './producoes.mjs';
import { apagarMiniaturasOrfas, criarMiniaturasDoApp, metaSemAsMiniaturas } from './miniaturas.mjs';
import { ROTA_PUBLICA, criarAnexos, idDoCaminho, pedacoPedido, posterPublico } from './anexos.mjs';
import { RecusaDoFilme, criarEdicaoDoFilme, criarHistoricoDosFilmes } from './edicao-do-filme.mjs';
import { LIMITE_DO_LOTE, POSTERES_POR_LOTE, ROTA_DOS_POSTERES, conferirPosteres, receberPosteres } from './posteres-da-previa.mjs';
import { criarMudancas } from './mudancas.mjs';
import { criarAprovacao } from './aprovacao-do-roteiro.mjs';
import { ehAcaoDaAprovacao, faltaParaMandar, motivoDaFalta, motivoLimpo, paraAprovar, podeNaAprovacao, vaiParaAFila } from '../src/modelo/aprovacao.ts';
import { RECUPERACAO, ROTA_DO_AVISO, acoesDesde, assinaturaConfere, avisoLigado, avisoNaTela, enderecoDoAviso, faltasDoAviso, garantirWebhook, lerCorpoDoAviso, listasDoQuadro, quadroDoAviso, segredoDoAviso } from './aviso-do-trello.mjs';
import { eventosDoAviso, leituraDoAviso } from '../src/modelo/avisoDoTrello.ts';
import { conectoresDe } from './conectores.mjs';
import { membroDoTokenDaConfiguracao } from '../src/modelo/autoriaDoTrello.ts';
import { ehSessaoDaTarde } from './exibicao.mjs';
// a chave da claquete é a do navegador (a mesma da "versão nova" na fila): o módulo é lido pelo Node sem os tipos
import { chaveDoArquivo, registrarVocabulario } from '../src/modelo/vocabularios.ts';
import { atracaoPelaEstrutura } from '../src/modelo/estruturaDaClaquete.ts';
import { chaveSemPraca, pracaComDe, pracaDaSigla, pracaNaLinha, pracaPadrao, pracasDaConfiguracao, pracasDoTrello, pracasParaONavegador, pracasRegistradas, semAPracaPadrao, semPracaNoFim, siglasDasPracas } from '../src/modelo/pracas.ts';
import { NA_ANTERIOR, SUBSTITUIU, acertarNArtesUmaVez, conteudoEscrito, metaNaDeAgora, soUmTrechoAMais, artesComOEstado, artesParaOCardDoTexto, contarArtes, espalhadasDoTexto, foraDoCardDoTexto, fogoNoNivel, itensDoTexto, semAsIguais, soOTexto, textoDaVersao, textoDoRoteiro, versoesLidas } from './artes.mjs';
import { nivelDeUsoDeIa, usoDeIaNoNivel } from '../src/modelo/usoDeIa.ts';
import { completarAsPracasSemOpcao, conferirSecaoPracas, criarOpcoesDasNovas, lerOQuadro, lerQuadro, lerSecaoPracas, mudancasDaSecao, pracasSalvas, secaoDoPedido } from './configuracao-pracas.mjs';
import { criarPessoas } from './configuracao-pessoas.mjs';
import { TIPOS_COM_EMAIL, criarLigacaoDePessoas } from './ligacao-de-pessoas.mjs';
import { criarAcessoDaDemo } from './demonstracao.mjs';
import { criarNomesNovos, nomeNovoDoPedido } from './nomes-novos.mjs';
import { criarPreferencias } from './preferencias.mjs';
import { ESTADOS_DA_EDICAO, chaveDaEditada, criarEditadas } from './editadas.mjs';
import { criarVersoesMontadas } from './versoesMontadas.mjs';
import { estadoPelasVersoes } from '../src/modelo/transformacoes.ts';
import { ORDEM_DAS_VERSOES } from '../src/modelo/pauta.ts';
import { NOTA_MAXIMA, criarNotasDasAlteracoes } from './notas-das-alteracoes.mjs';
import { criarConversaDoCard } from './conversa-do-card.mjs';
import { criarTranscricaoDaVoz } from './transcricao-da-voz.mjs';
import { criarAvisosDoHoje } from './avisos-do-hoje.mjs';
import { criarCardsAbertos } from './cards-abertos.mjs';
import { areaDoComentario, avisosDaConversa, podeMexerNoComentario } from '../src/modelo/comentariosDoCard.ts';
import { criarEtiquetas } from './etiquetas.mjs';
import { automaticasDaArte, escolhasDaArte, etiquetaComparavel, etiquetasDaArte, recusaDaListaDaEdicao, tomDaCorDoTrello } from '../src/modelo/etiquetas.ts';
import { comOPrefixo, ehAlteracao, recusaDoTamanho, semEspacoSobrando, semOPrefixo } from '../src/modelo/alteracoes.ts';
import { LIMITE_DO_ANEXO, nomeDoAnexo, recusaDoAnexo, tamanhoEscrito, tipoAceito } from '../src/modelo/anexosDoCard.ts';
import { ARQUIVOS_POR_COMENTARIO, LIMITE_DO_ARQUIVO_DA_CONVERSA, abreNaPagina, mimeNaConversa, recusaDaDuracao, recusaDoArquivoDaConversa } from '../src/modelo/arquivosDaConversa.ts';
import { criarClaquetes } from './claquetes.mjs';
import { criarClaquetesDoTitulo } from './claquetes-do-titulo.mjs';
import { CHAVE_DO_CODIGO_DAS_VERSOES, recusaDoCodigoDasVersoes, versoesDaChamada } from '../src/modelo/versoesDoRoteiro.ts';
import { criarAreas, deTodos, dosMeusRoteiros } from './areas.mjs';
import { descarteDoEscrito, emBranco, metaDoNovo, regraDoEscrito, temTexto, tituloLimpo } from '../src/modelo/escrito.ts';
import { eventosDaEscrita } from '../src/modelo/escritaNaLinhaDoTempo.ts';
import { ancoraDe, ancoraValida, equipesComoQuem, mencoesDoTexto, podeResolver, quemAvisar, textoDoComentario } from '../src/modelo/comentarios.ts';
import { criarComentarios, criarTabelasDosComentarios } from './comentarios.mjs';
import { criarMensagensDoComentario, ehAcaoDaMensagem } from './mensagens-do-comentario.mjs';
import { ID_DA_SUGESTAO, SUGESTOES_POR_PEDIDO, sugeridoValido } from '../src/modelo/sugestoes.ts';
import { ehDia as ehDiaDoPrazo } from '../src/modelo/prazo.ts';
import { docDaSala, porOLugarDoTexto, salaComTexto, salaIntocada, salaPreenchida } from './doc-da-sala.mjs';
import { marcaDaLetraEVersao } from '../src/modelo/letraEVersao.ts';
import { marcarOsTrechosNaSala } from './arte-na-sala.mjs';
import { NIVEIS, guardado, nivelDaArte } from './marcas-das-artes.mjs';
import { dicasNoCard, origemDaArte } from '../src/modelo/copiaDasArtes.ts';
import { semOTipo } from '../src/modelo/arteNoTexto.ts';
import { andamentoDaArte, docParaAFila, envioDaAprovacao, escritoComAsMarcas, letraEVersaoDaFoto, metaDoEscritoEnviado, motivoDoEnvio, ORIGEM_DO_ENVIO, roteiroDaFila, textoDoMotivo } from './envio-do-escrito.mjs';
import { criarEscala, posicoesDoPedido, recadoDoPedido } from './escala.mjs';
import { juntarODia } from '../src/modelo/juntarODia.ts';
import { criarIlhas } from './ilhas.mjs';
import { criarEscalaDaArte } from './escala-da-arte.mjs';
import { diasEscritos, ehDaArte, excecaoDoPedido, nomeDaExcecao, padraoDoPedido, turnoDaArteNoDia } from '../src/modelo/escalaDaArte.ts';
import { diasQueSupervisiona, rodizioDoPedido, trocaDoPedido } from '../src/modelo/supervisaoDoPlantao.ts';
import { ilhasOcupadas } from '../src/modelo/ilhas.ts';
import { conferirTurnos, turnosArrumados, turnosDaConfiguracao, turnosDoDia } from '../src/modelo/turnos.ts';
import { codigosArrumados, codigosDaConfiguracao, codigosRegistrados, conferirCodigos, registrarCodigosDeVersao, VARIAVEL_DOS_CODIGOS } from '../src/modelo/codigosDeVersao.ts';
import { CABECALHO_DA_CHAVE, criarPadeiros } from './padeiros.mjs';
import { DIAS_ANTES, DIAS_ANTES_DA_AGENDA, DIAS_DEPOIS, agendaDeFilmes, bancoDeFilmes, exibicoesDoFilme, diaEmBrasilia, filmesRecentes, horaDeBrasilia, somarDias } from './filmes-recentes.mjs';
import { DIAS_DO_TRELLO, criarIndiceDoBuscar, dasAtracoes, doTrello, montarIndice } from './indice-do-buscar.mjs';
import { criarProjetoDoPadeiro } from './projeto-do-padeiro.mjs';
import { criarCaminhosDaArte } from './caminhos-da-arte.mjs';
import { criarProjetosRecentes } from './projetos-recentes.mjs';
import { mapaDeNomes, projetosRecentes } from '../src/modelo/projetosRecentes.ts';
import { designerSugerido } from '../src/modelo/padeiros.ts';
import { ausenciaDoPedido, criarAusencias } from './ausencias.mjs';
import { foraNaPauta, motivoDaAusencia } from '../src/modelo/ausencias.ts';
import { criarDistribuicao, soOGravado } from './distribuir.mjs';
import { diasDoRepetir, ehDeOndeRepetir, opcoesDoRepetir, repetirODia } from '../src/modelo/repetir.ts';
import { conferirODia, pendenciasQueFicaram } from '../src/modelo/conferenciaDaEscala.ts';
import { asSubstituidas, comORascunho, juntarAPublicada } from '../src/modelo/pautaPublicada.ts';
import { claquetesPorPraca, dizTodas, separarLinhas, separarPosicoes } from '../src/modelo/pautaPorPraca.ts';
import { claquetesMexidas, DIAS_DA_CONTINUIDADE, historicoDaPauta, tirarDemanda } from '../src/modelo/distribuir.ts';
import { areaDaChaveDeExibicao, ehArea, ehAreaDosRoteiros, ehExibicao } from '../src/modelo/areas.ts';
import { cicloDoRoteiro } from '../src/modelo/cicloDoRoteiro.ts';
import { CHAVE_DA_AGENDA_DE_FILMES, recusaDaFormaDaAgenda } from '../src/modelo/agendaDeFilmes.ts';
import { CHAVE_DOS_GRUPOS_RECOLHIDOS, recusaDosGruposRecolhidos } from '../src/modelo/gradeDoBanco.ts';
import { CHAVE_DA_LISTA_DE_ARTES, recusaDaListaDeArtes } from '../src/modelo/listaDeArtes.ts';
import { CHAVE_DA_COLUNA, podeSalvarSecoes, recusaDaColuna, veSecoesDaPauta } from '../src/modelo/paginasDaConfiguracao.ts';
import { oQuePodeNoMontar, recusaDaAcaoNoMontar, recusaDoDiaNoMontar, veOMotivoDaAusencia } from '../src/modelo/permissoesDoMontar.ts';
import { cardDeFilmeEntra, cardDeFilmePelaPraca, exibicaoDoCard, producaoDoCardDeFilme } from '../src/modelo/cardsDeFilme.ts';
import { DIAS_DOS_PROXIMOS, alteracoesParaORedator, ausenciasQueChegaram, blocosDoHoje, noArHoje, blocoPendencias, cardsDoHoje, cardsQueMudaram, semDesignerNoHoje, edicaoDoDia, equipeDoDia, panoramaDoDia, pautaDeAmanha, pautaDoEditor, roteirosDoRedator, trabalhoDaEquipe } from '../src/modelo/hoje.ts';
import { veAsPendencias } from '../src/modelo/pendencias.ts';
import { DIAS_DOS_AVISOS, alteracoesParaAvisar, avisosDoHoje, versoesParaAvisar } from '../src/modelo/avisosDoHoje.ts';
import { CHAVE_DOS_DIAS_DA_AGENDA, recusaDosDiasDaAgenda } from '../src/modelo/agendaNaSanfona.ts';
import { CHAVE_DAS_COLUNAS_RECOLHIDAS, CHAVE_DA_ORDEM_DOS_CARDS, CHAVE_DO_QUADRO, recusaDaOrdemDosCards, recusaDasColunasRecolhidas, recusaDoQuadro } from '../src/modelo/quadroDasProducoes.ts';
import { CHAVE_DA_ORDEM, CHAVES_DOS_BLOCOS_POR_PRACA, CHAVE_DAS_PRACAS_DESLIGADAS, recusaDasPracasDesligadas, DIAS_DO_ENTREGUE, blocosDasProducoes, diaDoPrazo, recusaDaOrdem } from '../src/modelo/producoesPorPraca.ts';
import { SEM_LIGACAO, SEM_LIGACAO_DO_ADMIN, criarEtapaDaProducao } from './etapa-da-producao.mjs';
import { criarCardDaProducao } from './card-da-producao.mjs';
import { criarFilaDasArtes } from './fila-das-artes.mjs';
import { chaveDoRascunho, criarPedidoAvulso } from './pedido-avulso.mjs';
import { SEM_PERMISSAO_DA_PRIORIDADE, criarPrioridade } from './prioridade.mjs';
import { CHAVE_DOS_FILTROS, recusaDosFiltros } from '../src/modelo/filmesEVts.ts';
import { CHAVE_DAS_SECOES, recusaDasSecoesDoCard } from '../src/modelo/secoesDoCard.ts';
import { redesConhecidas } from '../src/modelo/caminhosDaArte.ts';
import { caminhosDigitados, caminhosDoCard, lerAjusteDosCaminhos, pastasDaAtracao, raizesDasPastas } from '../src/modelo/caminhosDoCard.ts';
import { CHAVE_DA_VISAO, recusaDaVisao } from '../src/modelo/visoesDasProducoes.ts';
import { chaveQueValida } from '../src/modelo/preferenciasDaEdicao.ts';
import { CHAVE_DO_GANTT, recusaDoGantt } from '../src/modelo/ganttDaCampanha.ts';
import { CHAVE_DO_AGRUPAMENTO_DO_TEMPO, recusaDoAgrupamentoDoTempo } from '../src/modelo/gruposDaLinhaDoTempo.ts';
import { CHAVE_DO_TEMPO_DA_REVISAO, recusaDoTempoDaRevisao } from '../src/modelo/tempoDaRevisao.ts';
import { CHAVE_DA_FOLHA, recusaDaFolha } from '../src/modelo/folhaDoRoteiro.ts';
import { CHAVE_DA_TEXTURA, recusaDaTextura } from '../src/modelo/texturaDoPapel.ts';
import { CHAVE_DO_ESTILO, recusaDoEstilo } from '../src/modelo/estiloVisual.ts';
import { SEM_PAPEL as SEM_PAPEL_NAS_CAMPANHAS, criarCampanhas } from './campanhas.mjs';
import { criarForaDoAr, lerOQuadroComCopia, recusaForaDoAr } from './configuracao-fora-do-ar.mjs';
import { listaDoPortainer } from './configuracao-portainer.mjs';
import { criarCartaoDoTeams } from './cartao-do-teams.mjs';
import { QUEM_ENVIA, chaveDoPlantao, criarCartaoDoPlantao, plantaoQueComecaEm, quandoDoPlantao, retratoDoPlantao } from './cartao-do-plantao.mjs';
import { CARTOES_DO_TEAMS, criarWebhooksDoTeams } from './webhooks-do-teams.mjs';
import { criarCartaoDosFilmes } from './cartao-dos-filmes.mjs';
import { LIMITE_DA_FOTO, ROTA_DA_FOTO, criarFotosDaEdicao, fotoDoPedido, tokenBearerConfere } from './foto-da-edicao.mjs';
import { caminhoDaApiDaEscala, ehDaApi, escalaDaApi, metodosDe, oQueOTokenPode, porDoPedido, quemMudou } from './api-da-escala-da-arte.mjs';
import { ROTA_DAS_PRODUCOES, criarLimiteDePedidos, designersDaPeca, emSaoPaulo, temposDaLinhaDoTempo, margemDaConsulta, periodoDoPedido, producoesDoPeriodo } from './api-das-producoes.mjs';
import { SEM_ESCALA, diariasDaPeca } from '../src/modelo/diarias.ts';
import { LIMITE_DA_PREVIA, ROTA_DA_PREVIA, linkDaAbaFilmes, previaDoPedido } from './previa-por-email.mjs';
import { diferencasDaFoto, lerAFoto } from '../src/modelo/fotoDaPlanilha.ts';
import { designNaPauta, escalaNaPauta, foraPelaPlanilha, naEscala } from '../src/modelo/escalaNaPauta.ts';
import { diaDaArte, diaDaEdicao, diasDaMinhaEscala, ehEquipeDaEscala, equipesDaEscala, minhaEscala, ordemDaEquipe } from '../src/modelo/minhaEscala.ts';
import { demandasQueEntram } from '../src/modelo/colarDaPlanilha.ts';
import { conferirHorarios, horariosArrumados, horariosDaConfiguracao } from '../src/modelo/horariosDoCartao.ts';
import { criarAndamento } from './andamento.mjs';
import { administradoresSalvos } from '../src/modelo/pessoas.ts';
import { ADMIN, CONVIDADO, PERMISSOES, PRODUTOR_DA_EDICAO, leOsRoteirosDeTodos, pode, podeEditarOTexto, podeMexerNaArte, recusaDaClaquete, recusaDaPraca, semPlantaoDe, semPontoDe } from '../src/modelo/papeis.ts';
import { CABECALHO_DO_VER_COMO, PARAMETRO_DO_VER_COMO, papeisParaVer, papelVisto, permissoesVistas } from '../src/modelo/verComo.ts';
import { criarPapeis } from './papeis.mjs';
import { areasDaPessoa, areaDeEntrada } from '../src/modelo/areas.ts';
import { nomeComparavel } from '../src/modelo/ligarPeloNome.ts';
import { chaveDeArte } from '../src/modelo/diferencas.ts';
import { lembrarPeloTexto } from '../src/modelo/lembrar.ts';
import { confirmaATroca, conexoesDaTela, lerQuadros, mudancasDaBaseNova, religarNoQuadroNovo } from './configuracao-conexoes.mjs';
import { VARIAVEIS_DO_CARD, cardDoPedido, conferirSecaoDoCard, mudancasDoCard, secaoDoCard } from './configuracao-card.mjs';
import { cardDaConfiguracao } from '../src/modelo/ligarOCard.ts';
import { conferirAVolta, descreverMudanca, secoesDe } from './configuracao-historico.mjs';
import { CHAVE_DA_VIRADA, criarPautaNoTeable } from './pauta-no-teable.mjs';
import { SENHA_MINIMA, confereSenha, cookieDaSessao, criarLimite, criarSessoes, hashDaSenha, sessaoDoPedido } from './acesso-local.mjs';
import { criarCadastrosDesfaziveis } from './cadastros-desfaziveis.mjs';
import { VARIAVEIS_DOS_FILMES, conferirSecaoDosFilmes, filmesDoPedido, filmesSalvos, migracaoDoIgnorar, mudancasDosFilmes, secaoDosFilmes, sessoesDoCadastro } from './configuracao-filmes.mjs';

const MSG_SINC = 0;
const MSG_PRESENCA = 1;
/** Só na sala do Roteiro escrito no PROMeiro (#191): a sala gravou, com o vetor de estado e o retrato do que gravou. É a
    marca de salvo da folha de escrita (src/dados/colaboracao.ts lê). */
const MSG_GRAVADO = 4;

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.ico': 'image/x-icon',
};
const INTERVALO_VERSAO_MS = 5 * 60 * 1000;
/** As páginas úteis de uma prévia de filmes, no máximo (a mensal tem umas 10; acima disto, não é a prévia). */
const PAGINAS_DA_PREVIA = 60;
/** Arquivo original do roteiro (docx, rtf, pdf): guardado para o PDF do card do Trello. */
const LIMITE_ORIGINAL = 30 * 1024 * 1024;
// uma página da prévia: a imagem, o PDF e os recortes dos pôsteres, em base64
const LIMITE_PAGINA = 24 * 1024 * 1024;
const ID_VALIDO = /^[\w-]{6,80}$/;
/** O roteiro de exemplo do tour da revisão vive só no navegador: um id com este prefixo nunca é gravado nem vai ao Trello. */
const PREFIXO_DO_TOUR = 'tour-';
/** O nome de uma tela do tour das telas (#434): só letras minúsculas e hífen. */
const TELA_DO_TOUR = /^[a-z][a-z-]{0,39}$/;
const RECUSA_DO_TOUR = { erro: 'Este é o roteiro de exemplo do tour: ele não é gravado nem vai ao Trello.' };

const nomeDoEmail = (email) =>
  email.split('@')[0].split(/[._-]+/).filter(Boolean).map((p) => p[0].toUpperCase() + p.slice(1)).join(' ');

export function abrirBanco(caminho) {
  const db = new DatabaseSync(caminho);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS roteiros (
      id TEXT PRIMARY KEY,
      dono_email TEXT NOT NULL,
      dono_nome TEXT NOT NULL,
      publico INTEGER NOT NULL DEFAULT 0,
      meta TEXT NOT NULL,
      doc TEXT NOT NULL,
      n_artes INTEGER NOT NULL DEFAULT 0,
      revisao INTEGER NOT NULL DEFAULT 1,
      origem TEXT,
      criado_em TEXT NOT NULL,
      atualizado_em TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS roteiros_dono ON roteiros (dono_email, atualizado_em);
    CREATE INDEX IF NOT EXISTS roteiros_publico ON roteiros (publico, atualizado_em);
    CREATE TABLE IF NOT EXISTS versoes (
      roteiro_id TEXT NOT NULL REFERENCES roteiros (id) ON DELETE CASCADE,
      n INTEGER NOT NULL,
      criado_em TEXT NOT NULL,
      por_email TEXT NOT NULL,
      por_nome TEXT NOT NULL,
      motivo TEXT NOT NULL,
      meta TEXT NOT NULL,
      doc TEXT NOT NULL,
      PRIMARY KEY (roteiro_id, n)
    );
    -- última leitura boa do que vem do Teable, para quando ele estiver fora do ar
    CREATE TABLE IF NOT EXISTS teable_copia (
      chave TEXT PRIMARY KEY,
      dados TEXT NOT NULL,
      em TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS usuarios (
      email TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      visto_em TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS compartilhamentos (
      roteiro_id TEXT NOT NULL REFERENCES roteiros (id) ON DELETE CASCADE,
      email TEXT NOT NULL,
      PRIMARY KEY (roteiro_id, email)
    );
    CREATE INDEX IF NOT EXISTS compartilhamentos_email ON compartilhamentos (email);
    -- o arquivo que subiu, como veio: vira o PDF anexado ao card do Trello
    CREATE TABLE IF NOT EXISTS originais (
      roteiro_id TEXT PRIMARY KEY REFERENCES roteiros (id) ON DELETE CASCADE,
      nome TEXT NOT NULL,
      tipo TEXT NOT NULL,
      dados BLOB NOT NULL,
      em TEXT NOT NULL
    );
    -- o que aconteceu ao mandar para o Trello
    CREATE TABLE IF NOT EXISTS envios (
      roteiro_id TEXT PRIMARY KEY REFERENCES roteiros (id) ON DELETE CASCADE,
      estado TEXT NOT NULL,
      card_id TEXT,
      url TEXT,
      erro TEXT,
      avisos TEXT,
      em TEXT NOT NULL,
      por_email TEXT,
      por_nome TEXT
    );
  `);
  // colunas que chegaram depois da primeira versão do banco
  const tem = (tabela, coluna) => db.prepare(`PRAGMA table_info(${tabela})`).all().some((c) => c.name === coluna);
  if (!tem('compartilhamentos', 'pode_editar')) db.exec('ALTER TABLE compartilhamentos ADD COLUMN pode_editar INTEGER NOT NULL DEFAULT 0');
  if (!tem('roteiros', 'ydoc')) db.exec('ALTER TABLE roteiros ADD COLUMN ydoc BLOB');
  // quem mexeu por último no roteiro depois que ele chegou: aparece na fila como "revisado por"
  // a cor de destaque que a pessoa escolheu (grifo, orelha, cursor); vazio = a sorteada pelo e-mail
  if (!tem('usuarios', 'cor')) db.exec('ALTER TABLE usuarios ADD COLUMN cor TEXT');
  // quando a pessoa viu o tour da revisão (terminou, pulou ou disse "Agora não"); vazio = ainda não viu
  if (!tem('usuarios', 'tour_revisao_em')) db.exec('ALTER TABLE usuarios ADD COLUMN tour_revisao_em TEXT');
  // os tours de tela que a pessoa já viu (#434): a lista dos nomes das telas, em JSON; vazio = nenhum
  if (!tem('usuarios', 'tours_das_telas')) db.exec('ALTER TABLE usuarios ADD COLUMN tours_das_telas TEXT');
  // a senha da rede local (#213): só o hash scrypt com sal ("scrypt$N$r$p$sal$hash"); vazio = sem senha
  if (!tem('usuarios', 'senha')) db.exec('ALTER TABLE usuarios ADD COLUMN senha TEXT');
  if (!tem('roteiros', 'revisado_email')) db.exec('ALTER TABLE roteiros ADD COLUMN revisado_email TEXT; ALTER TABLE roteiros ADD COLUMN revisado_nome TEXT');
  // acervo de artes: as artes novas de cada envio e a atração, para entrarem no acervo quando o card sair
  // o texto do original com o sublinhado do redator, trecho a trecho: é dele que sai o PDF do card sem o Stirling
  if (!tem('originais', 'texto')) db.exec('ALTER TABLE originais ADD COLUMN texto TEXT');
  if (!tem('envios', 'artes_novas')) db.exec('ALTER TABLE envios ADD COLUMN artes_novas TEXT; ALTER TABLE envios ADD COLUMN atracao TEXT; ALTER TABLE envios ADD COLUMN acervo_em TEXT');
  // #645: o envio que não terminou, em JSON: { oque, itens, card, praca, por } (ver `ficouNoMeio`); vazio = terminou
  if (!tem('envios', 'no_meio')) db.exec('ALTER TABLE envios ADD COLUMN no_meio TEXT');
  // a data de exibição: numa sessão de filme, é ela que diz qual filme (pelo log do bot)
  if (!tem('envios', 'exibicao')) db.exec('ALTER TABLE envios ADD COLUMN exibicao TEXT');
  // as versões da chamada lidas nas artes do roteiro (#120), em JSON, refeitas a cada gravação: a fila as mostra
  if (!tem('roteiros', 'versoes_lidas')) db.exec('ALTER TABLE roteiros ADD COLUMN versoes_lidas TEXT');
  // o Roteiro escrito no PROMeiro (#189): o estado dele ('sendo-escrito'; o Enviar, #194, traz o 'enviado'), guardado
  // só pelo servidor; NULL no roteiro que chegou de fora
  if (!tem('roteiros', 'escrito')) db.exec('ALTER TABLE roteiros ADD COLUMN escrito TEXT');
  // o Enviar (#194): o roteiro da fila que saiu de um Roteiro escrito no PROMeiro aponta o escrito (a cópia do último
  // envio, que a fila e a Pauta leem); NULL nos outros
  if (!tem('roteiros', 'escrito_de')) db.exec('ALTER TABLE roteiros ADD COLUMN escrito_de TEXT');
  db.exec('CREATE INDEX IF NOT EXISTS roteiros_escrito_de ON roteiros (escrito_de)');
  // o primeiro envio do card (quem criou a Produção, na tela de produções): pelo card, sem ler os envios todos
  db.exec('CREATE INDEX IF NOT EXISTS envios_card ON envios (card_id)');
  // keys que alguém marcou como "não é atração" na aba Sem cadastro: não voltam para a lista
  db.exec('CREATE TABLE IF NOT EXISTS keys_ignoradas (key TEXT PRIMARY KEY, por TEXT, em TEXT)');
  // cards de filme cujas artes já foram para o acervo do filme (uma vez só, como os roteiros); o card da semana da
  // Sessão da Tarde vai uma vez por filme: a chave é "card|filme"
  db.exec('CREATE TABLE IF NOT EXISTS filmes_no_acervo (card TEXT PRIMARY KEY, em TEXT)');
  // a lápide do roteiro apagado: quem abre o link dele fica sabendo o que houve. "leitores" são os e-mails que podiam
  // ler o roteiro (o dono e quem recebeu): no modo privado, só eles (ou todos, se era público) veem a lápide
  db.exec(`CREATE TABLE IF NOT EXISTS apagados (
    id TEXT PRIMARY KEY, claquete TEXT NOT NULL, por_nome TEXT NOT NULL, por_email TEXT NOT NULL, em TEXT NOT NULL,
    publico INTEGER NOT NULL DEFAULT 0, leitores TEXT NOT NULL DEFAULT '[]'
  )`);
  // para onde vai o que ainda chegar do apagado (JSON): a versão nova no lugar dele, quem podia editá-lo e as marcas dos
  // textos que ninguém acabou de escrever
  if (!tem('apagados', 'sucessao')) db.exec('ALTER TABLE apagados ADD COLUMN sucessao TEXT');
  // o roteiro que este substituiu na fila, até ele ser apagado
  if (!tem('roteiros', 'no_lugar_de')) db.exec('ALTER TABLE roteiros ADD COLUMN no_lugar_de TEXT');
  db.exec('CREATE INDEX IF NOT EXISTS roteiros_no_lugar_de ON roteiros (no_lugar_de) WHERE no_lugar_de IS NOT NULL');
  // de onde veio o que ficou para trás (o roteiro e a troca) e de qual aba
  if (!tem('versoes', 'origem')) db.exec('ALTER TABLE versoes ADD COLUMN origem TEXT; ALTER TABLE versoes ADD COLUMN aba TEXT');
  db.exec('CREATE INDEX IF NOT EXISTS versoes_origem ON versoes (roteiro_id, origem) WHERE origem IS NOT NULL');
  // as trocas de antes de a leitura dizer o número delas: a aba e o .json sem número podem ter partido de uma dessas
  if (!tem('versoes', 'antes_do_numero')) {
    db.exec('ALTER TABLE versoes ADD COLUMN antes_do_numero INTEGER');
    db.prepare('UPDATE versoes SET antes_do_numero = 1 WHERE motivo = ?').run(SUBSTITUIU);
  }
  // o histórico das importações do acervo por CSV, para desfazer e retomar (#61)
  criarTabelaDasImportacoes(db);
  // as regras desta atração: as decisões da conferência lembradas para as próximas importações (#63)
  criarTabelaDasRegras(db);
  // os comentários do Roteiro escrito no PROMeiro e os avisos de cada pessoa (#192)
  criarTabelasDosComentarios(db);
  // a conta das artes pela lista sem repetição, uma vez: os roteiros guardados antes dela contavam as repetidas
  acertarNArtesUmaVez(db);
  return db;
}

/* ---------- quem está pedindo ---------- */

let chaves = { em: 0, lista: [] };
async function validarJwt(token, dominio, aud) {
  const [c, p, a] = token.split('.');
  if (!c || !p || !a) return null;
  const de64 = (s) => Buffer.from(s, 'base64url');
  const cab = JSON.parse(de64(c));
  const corpo = JSON.parse(de64(p));
  if (Date.now() - chaves.em > 3600_000) {
    const r = await fetch(`https://${dominio}/cdn-cgi/access/certs`);
    chaves = { em: Date.now(), lista: (await r.json()).keys ?? [] };
  }
  const jwk = chaves.lista.find((k) => k.kid === cab.kid);
  if (!jwk) return null;
  const chave = await webcrypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await webcrypto.subtle.verify('RSASSA-PKCS1-v1_5', chave, de64(a), Buffer.from(`${c}.${p}`));
  const auds = [].concat(corpo.aud ?? []);
  if (!ok || !auds.includes(aud) || corpo.exp * 1000 < Date.now() || !corpo.email) return null;
  return corpo.email;
}

/** Para o diagnóstico: por que o login do Cloudflare Access foi aceito ou recusado (sem expor o token). */
async function diagnosticarLogin(req, env, opcoes) {
  const h = req.headers;
  const token = h['cf-access-jwt-assertion'] ? String(h['cf-access-jwt-assertion']) : '';
  const d = {
    // sem ACCESS_TEAM_DOMAIN e ACCESS_AUD, ninguém entra pelo Access (#213): o cabeçalho de e-mail sozinho não vale
    modo: env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD ? 'Access com assinatura (ACCESS_TEAM_DOMAIN + ACCESS_AUD)' : opcoes?.teste ? 'modo de teste (cabeçalho e perfil local)' : 'sem o Access: só a senha da rede local',
    ACCESS_TEAM_DOMAIN: env.ACCESS_TEAM_DOMAIN || '(vazia)',
    ACCESS_AUD: env.ACCESS_AUD ? `${String(env.ACCESS_AUD).slice(0, 8)}… (${String(env.ACCESS_AUD).length} caracteres)` : '(vazia)',
    PERFIL_LOCAL: env.PERFIL_LOCAL ?? '(vazia)',
    recebeuToken: !!token,
    recebeuEmailDoAccess: !!h['cf-access-authenticated-user-email'],
  };
  if (token) {
    try {
      const corpo = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url'));
      const auds = [].concat(corpo.aud ?? []);
      Object.assign(d, {
        tokenEmissor: corpo.iss ?? '',
        tokenAud: auds.map((x) => `${String(x).slice(0, 8)}…`),
        audBate: !!env.ACCESS_AUD && auds.includes(env.ACCESS_AUD),
        dominioBate: !!env.ACCESS_TEAM_DOMAIN && String(corpo.iss ?? '').includes(String(env.ACCESS_TEAM_DOMAIN).replace(/^https?:\/\//, '').replace(/\/+$/, '')),
        expirado: corpo.exp * 1000 < Date.now(),
      });
    } catch {
      d.token = 'não consegui ler o token';
    }
  }
  if (env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD && token) {
    try {
      d.assinatura = (await validarJwt(token, env.ACCESS_TEAM_DOMAIN, env.ACCESS_AUD)) ? 'aceita' : 'recusada (aud, validade ou chave)';
    } catch (e) {
      d.assinatura = `erro ao conferir: ${e instanceof Error ? e.message : e}`;
    }
  }
  d.reconhecido = (await identificar(req, env, opcoes))?.email ?? null;
  return d;
}

/**
 * Quem pede (#213, ADR 0010). Ordem: 1) Cloudflare Access, só com a assinatura do JWT (`Cf-Access-Jwt-Assertion`)
 * conferida (ACCESS_TEAM_DOMAIN + ACCESS_AUD): o cabeçalho de e-mail sozinho não vale, porque qualquer um na rede local
 * pode forjá-lo; 2) a sessão local (o cookie de quem entrou com e-mail e senha); 3) só no modo de teste (NODE_ENV=test,
 * os e2e ou DESENVOLVIMENTO=1 fora da produção): o cabeçalho do Access sem JWT e o perfil local (PERFIL_LOCAL=1).
 * @param o.teste o modo de teste; o.sessoes as sessões locais (servidor/acesso-local.mjs)
 */
async function identificar(req, env, { teste = false, sessoes = null } = {}) {
  const h = req.headers;
  const token = h['cf-access-jwt-assertion'];
  if (token && env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD) {
    const email = await validarJwt(String(token), env.ACCESS_TEAM_DOMAIN, env.ACCESS_AUD).catch(() => null);
    // o JWT que não confere não cai para os outros caminhos
    return email ? { email: email.toLowerCase(), nome: nomeDoEmail(email), origem: 'acesso' } : null;
  }
  const sessao = sessoes?.ler(sessaoDoPedido(req));
  if (sessao) return { email: sessao.email, nome: nomeDoEmail(sessao.email), origem: 'senha', sessao: sessaoDoPedido(req), marca: sessao.marca };
  if (!teste) return null;
  if (h['cf-access-authenticated-user-email']) {
    const email = String(h['cf-access-authenticated-user-email']).toLowerCase();
    return { email, nome: nomeDoEmail(email), origem: 'acesso' };
  }
  if (env.PERFIL_LOCAL === '1') {
    // o WebSocket do navegador não envia cabeçalhos próprios; nesse caso o perfil vem na URL
    const url = new URL(req.url, 'http://x').searchParams;
    const email = h['x-perfil-email'] ? decodeURIComponent(String(h['x-perfil-email'])) : url.get('email');
    if (!email || !/^[^@\s]+@[^@\s]+$/.test(email)) return null;
    const nome = h['x-perfil-nome'] ? decodeURIComponent(String(h['x-perfil-nome'])) : (url.get('nome') ?? '');
    return { email: email.toLowerCase(), nome: nome.trim() || nomeDoEmail(email), origem: 'local' };
  }
  return null;
}

/* ---------- keys sem cadastro ---------- */

const semAcentoMin = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * A atração que a claquete reconhece pelas keys dos cadastros, com a regra do navegador (`acharPrograma`): a estrutura
 * da claquete (#448), a key mais longa no começo da cabeça, fora do parêntese (também depois da praça escrita na frente,
 * "RIO"); sem key, o nome da atração (8 letras ou mais) na cabeça. O que só está dentro do parêntese não decide.
 * @param programas [{ nome, chaves }]  @returns o nome, ou '' se nenhuma reconhece
 */
export function atracaoPelaClaquete(claquete, programas, pracas = pracasRegistradas()) {
  let lidas = atracoesLidas.get(programas);
  // os códigos de versão também decidem: o parêntese que é código não é complemento
  if (lidas?.pracas !== pracas || lidas.codigos !== codigosRegistrados()) atracoesLidas.set(programas, (lidas = { pracas, codigos: codigosRegistrados(), ler: lembrarPeloTexto((c) => atracaoPelaEstrutura(c, programas, pracas).naCabeca[0] ?? '') }));
  return lidas.ler(String(claquete ?? ''));
}
/* a atração de cada claquete, lembrada por lista de atrações: a mesma claquete é lida em toda tela */
const atracoesLidas = new WeakMap();

/** A recusa de quem não é da arte, na tela e na API da escala da arte (#385). */
const NAO_E_DA_ARTE = 'Essa pessoa não é da arte (o papel Designer ou o Produtor do design).';

/* ---------- utilidades HTTP ---------- */

/**
 * O pedido é de um caminho fora do login (o do Padeiro, #137; o do pôster público, #145)? Vale o que o Bypass do Access
 * pode ter deixado passar: o caminho como veio (com %2e%2e, barras repetidas ou outra caixa, que o endereço já arrumado
 * esconderia: /api/publico/%2e%2e/roteiros vira /api/roteiros) e o arrumado, os dois sem a barra no fim
 * (/api/padeiro, /api/padeiros…). Nada disso pode chegar às rotas com login, onde o cabeçalho do Access que veio junto
 * valeria.
 * @param prefixo o caminho fora do login, sem a barra no fim e em minúsculas
 */
function debaixoDoCaminho(prefixo, cru, caminho) {
  const comeco = (c) => c.replace(/\/+/g, '/').toLowerCase().startsWith(prefixo);
  let veio = String(cru ?? '').split(/[?#]/)[0];
  try {
    veio = decodeURIComponent(veio);
  } catch {
    /* um % solto: vale o que veio */
  }
  return comeco(veio) || comeco(String(caminho ?? ''));
}

/** O JSON em gzip de qualquer tamanho, para quem aceita: o índice do buscar do Padeiro (#143) e a API das Produções. */
const jsonComprimido = (req, res, status, corpo) => json(res, status, corpo, { gzip: true });
/** Corpo binário (o arquivo original). Grande demais: o resto é lido e descartado, sem derrubar a conexão,
    para a resposta 413 chegar a quem enviou. */
const lerBinario = (req, limite) =>
  new Promise((ok, erro) => {
    const grandeDemais = () => Object.assign(new Error(`Arquivo grande demais para guardar (até ${Math.round(limite / 1048576)} MB).`), { status: 413 });
    if (Number(req.headers['content-length']) > limite) {
      req.resume();
      return erro(grandeDemais());
    }
    const partes = [];
    let total = 0;
    req.on('data', (p) => {
      total += p.length;
      if (total <= limite) partes.push(p);
    });
    req.on('end', () => (total > limite ? erro(grandeDemais()) : ok(Buffer.concat(partes))));
    req.on('error', erro);
  });

/**
 * Recebe o arquivo do corpo (o nome em x-arquivo, até LIMITE_DO_ANEXO), conferido pela regra de quem recebe (o anexo do
 * card, o arquivo da conversa): { nome, dados } ou a recusa { status, corpo }.
 */
async function lerArquivoDoCorpo(req, { recusar, grandeDemais }) {
  let nome = '';
  try {
    nome = nomeDoAnexo(decodeURIComponent(String(req.headers['x-arquivo'] ?? '')));
  } catch {
    return { recusa: { status: 400, corpo: { erro: 'O nome do arquivo veio malformado.' } } };
  }
  let dados;
  try {
    dados = await lerBinario(req, LIMITE_DO_ANEXO);
  } catch (e) {
    if (e?.status === 413) return { recusa: { status: 413, corpo: { erro: grandeDemais(nome || 'O arquivo') } } };
    throw e;
  }
  const recusa = recusar({ nome, tamanho: dados.length, inicio: dados.subarray(0, 1024) });
  return recusa ? { recusa: { status: 400, corpo: { erro: recusa } } } : { nome, dados };
}

/** As marcas da arte que a meta do Roteiro guarda (#147, #548): o fogo, na `complexidade` (2 | 3; a BAIXA não é
    guardada), e o uso de IA, no `usoDeIa` (1 a 4; a sem IA não é guardada), cada uma com a regra do clique. */
const MARCAS_NO_ROTEIRO = {
  fogo: { ...NIVEIS.fogo, noNivel: fogoNoNivel },
  ia: { ...NIVEIS.ia, noNivel: usoDeIaNoNivel },
};

/** O que muda entre o fogo e o uso de IA nas rotas (#548): o tipo do evento, os níveis que o pedido aceita e os textos. */
const MARCAS_NA_TELA = {
  fogo: { tipo: 'fogo', niveis: [1, 2, 3], erroDoNivel: 'O nível do fogo é 1, 2 ou 3.', nome: 'o fogo' },
  ia: { tipo: 'ia', niveis: [0, 1, 2, 3, 4], erroDoNivel: 'O nível do uso de IA é de 0 a 4.', nome: 'o uso de IA' },
};

/** O JSON guardado numa coluna, ou `vazio` quando ele não se lê. */
function lerJSON(texto, vazio) {
  try {
    return JSON.parse(texto) ?? vazio;
  } catch {
    return vazio;
  }
}

/**
 * Copia os metadados para o mapa "meta" do documento compartilhado do roteiro. Devolve false, sem mexer, quando o
 * documento nunca recebeu metadados (o editor os preenche ao abrir).
 */
export function copiarMetaParaYdoc(doc, meta) {
  const m = doc.getMap('meta');
  if (!m.size) return false;
  doc.transact(() => {
    for (const [k, v] of Object.entries(meta)) if (JSON.stringify(m.get(k)) !== JSON.stringify(v)) m.set(k, v);
    for (const k of [...m.keys()]) if (!(k in meta)) m.delete(k);
  });
  return true;
}

/* ---------- aplicação ---------- */

/**
 * Como cada módulo nasce da configuração de agora. Cada um pode ser trocado em criarApp por uma fábrica
 * (env, deps) => módulo, que é chamada de novo quando a configuração muda, ou por um módulo pronto, que fica o mesmo.
 */
const FABRICAS = {
  trello: (env, { abrirPg, anexos, local, fichas }) => criarTrello(env, { abrirPg, anexos, local, fichas }),
  acervo: (env, { abrirPg, trello, buscar, fichas }) => criarAcervo(env, { abrirPg, buscar, fichas, artesDoCard: (card) => trello.artesDoCard?.(card) ?? [] }),
  // o cadastro do PROMeiro (#423): designers, editores, redatores e atrações no SQLite; o Teable conectado recebe a cópia
  cadastros: (env, { vocabulario, local, buscar }) => criarCadastros(env, { vocabulario, local, buscar }),
  redatorProvavel: (env, { abrirPg }) => criarRedatorProvavel(env, { abrirPg }),
  duplicadas: (env, { trello, local, ignoradoAntes, apagados }) => criarDuplicadasDasPendencias({ trello, local, ignoradoAntes, apagados }),
  // a aba Filmes nasce uma vez (a fila de leitura da prévia não para); na mudança, só o envio e a conferência mudam
  filmes: (env, { db, trello, abrirPg, anexos }) => criarFilmes(env, { db, pasta: env.FILMES_PASTA, trello, abrirPg, anexos }),
};
/** Os módulos que são refeitos quando a configuração muda (e fechados, os antigos, quando terminam o que faziam). */
const RECRIADOS = ['edicaoDoFilme', 'trello', 'acervo', 'vocabulario', 'pauta', 'cadastros', 'redatorProvavel', 'duplicadas', 'correcoes', 'juntarAtracoes', 'indiceDoBuscar', 'caminhosDaArte', 'projetosRecentes'];
const fazer = (f, env, deps) => (typeof f === 'function' ? f(env, deps) : f);

/** De quanto em quanto tempo o servidor olha os membros do quadro (a seção Pessoas, #77): uma vez por dia. */
const UM_DIA = 24 * 60 * 60 * 1000;

/** De quanto em quanto tempo o servidor confere se o webhook do quadro (#87) existe e está ativo: uma vez por hora. */
const UMA_HORA = 60 * 60 * 1000;
/** De quanto em quanto tempo o servidor olha o que mudou no banco (#344): as telas abertas sabem em até isto. */
const OLHAR_AS_MUDANCAS_MS = 250;
/** #499: quanto a conferência do card (a leitura no Trello) espera depois do aviso do item do checklist que já foi direto
    às artes: os avisos seguidos do mesmo card (os itens criados um atrás do outro) entram nela. */
export const ESPERA_DA_CONFERENCIA_MS = 1500;
/** #499: a leitura do card que ainda não mostra as ações do aviso relê uma vez, depois disto. */
export const RELEITURA_DA_VELHA_MS = 4000;

/** A releitura da produção da arte (ADR 0006): de minuto em minuto, até 2000 linhas por vez, nunca antes de 30 dias,
    e cada vez desde 2 minutos antes da modificação mais nova da anterior (a marca fica guardada no SQLite). */
const UM_MINUTO = 60 * 1000;
/** De quanto em quanto tempo a cópia dos cadastros que falhou é tentada de novo (#432). Três tentativas sem sucesso
    (TENTATIVAS_ATE_PRESA) e ela fica presa: a Configuração avisa. */
const REENVIO_DOS_CADASTROS = 5 * UM_MINUTO;
const LIMITE_DA_RELEITURA = 2000;
const JANELA_DA_RELEITURA = 30 * UM_DIA;
const MARGEM_DA_RELEITURA = 2 * 60 * 1000;
const MARCA_DA_RELEITURA = 'releitura-da-producao';

/** Os dias de claquetes recentes que a conferência das praças conta (os mesmos da aba Sem cadastro). */
const DIAS_DA_CONTAGEM = 90;

/**
 * @param env as variáveis do Portainer; o que foi salvo na configuração do PROMeiro vale por cima delas
 * @param abrirPg abre o Postgres do Teable (os módulos abrem cada um a sua conexão, na primeira consulta)
 * @param agendar (f, ms) repete f de ms em ms (a verificação diária dos membros do quadro); os testes trocam
 * @param esperaDoAviso quanto esperar, na subida, antes de conferir o webhook do quadro (#87): o Trello confere o
 *   endereço com um HEAD ao registrar, e o servidor precisa já estar ouvindo
 * @param recuperacao os limites da recuperação do que faltou (#88): { porPagina, paginas, dias }; os testes trocam
 * @param buscarNoN8n o fetch da transcrição da mensagem de voz (#531, N8N_VOZ_TRANSCREVER); os testes trocam pelo n8n falso
 * @param buscarNoTeams o fetch do cartão da pauta no Teams (#135); relogio () => o instante de agora, para os horários
 *   dele: os testes trocam pelo Teams falso e por um relógio parado
 */
export function criarApp({ db, env: portainer = process.env, estaticos = null, cache = criarCache(portainer), configuracao = criarConfiguracao(db, portainer), abrirPg: abrir = abrirPg, buscarNoTeable = fetch, buscarNoGitHub = fetch, agendar = (f, ms) => setInterval(f, ms), esperaDoAviso = 5000, esperaDoAcervo = 5000, recuperacao: limitesDaRecuperacao = {}, buscarNoTeams = fetch, buscarNoN8n = fetch, relogio = () => new Date(), backup = null, teste = process.env.NODE_ENV === 'test', esperaDoApagar = ESPERA_DO_TRELLO_MS, esperaDoEnvio = ESPERA_DO_ENVIO_MS, demo = null, sessoes: sessoesDeFora = null, tempos: temposDeFora = null, esperaDaConferencia = teste ? 0 : ESPERA_DA_CONFERENCIA_MS, releituraDaVelha = teste ? 50 : RELEITURA_DA_VELHA_MS, ...modulos }) {
  // #499: o tempo de cada trecho das leituras lentas no log (servidor/tempos.mjs, o PROMEIRO_TEMPOS); nos testes, só com
  // o PROMEIRO_TEMPOS posto
  const tempos = temposDeFora ?? criarTempos({ limite: teste && !portainer.PROMEIRO_TEMPOS ? Infinity : limiteDosTempos(portainer) });
  const fabricas = { ...FABRICAS };
  // o cadastro do PROMeiro (#423): o mesmo armazém em todas as gerações da configuração
  const armazemDosCadastros = criarArmazemDosCadastros(db);
  /** As atrações do cadastro do PROMeiro: [{ nome, noTeable (o id da ficha lá, ou ''), projeto, saida (as pastas no Windows) }]. */
  const nomesDasFichas = () => {
    const campoDoNome = configuracao.valores().TEABLE_CAMPO_NOME || 'atracao';
    const texto = (v) => String(v ?? '').trim();
    // o campo do caminho pode ter espaço no nome ("projeto win", #241)
    return armazemDosCadastros.registros('atracoes').map(({ f, noTeable }) => ({ nome: texto(f[campoDoNome]), noTeable, projeto: texto(f.projeto_win ?? f['projeto win']), saida: texto(f.output_win ?? f['output win']) }));
  };
  // a carga inicial da pauta do Teable no PROMeiro (#424): a mesma em todas as gerações da configuração
  const cargaDaPauta = criarCargaDaPauta(db);
  for (const [nome, m] of Object.entries(modulos)) if (m !== undefined && m !== null) fabricas[nome] = m;
  // cópia local do Teable: o que foi lido por último continua valendo com ele fora do ar, mesmo depois de reiniciar
  const importacoes = criarImportacoes(db);
  const regrasDaAtracao = criarRegrasDaAtracao(db);
  // as subpastas do output de cada atração (#249): o padrão que o card mostra embaixo do output
  const subpastasDaSaida = criarSubpastasDaSaida(db);
  const imagensDasAtracoes = criarImagensDasAtracoes(db);
  // as pastas dos filmes seguem os tokens do dia
  const referenciasDosCaminhos = criarLeituraDoBancoInteiro(db, () => [new Date().toLocaleDateString('sv')]);
  /** Os digitados à mão nos cards e as pastas dos filmes. A falha da leitura sobe: o resultado dela não se guarda. */
  const lerCaminhosDosCardsEDosFilmes = () =>
    referenciasDosCaminhos.ler('cards e filmes', () => {
      const digitados = caminhosDigitados(db.prepare('SELECT caminhos_a_mao FROM producoes WHERE caminhos_a_mao IS NOT NULL AND apagada IS NULL LIMIT 1000').all().map((l) => lerAjusteDosCaminhos(l.caminhos_a_mao)));
      // #518: os caminhos que valem (os gravados são os da última sincronização com o espelho)
      const filmes = pastasDosFilmes.todas(2000).flatMap((l) => [l.projeto, l.saida]);
      return [...digitados, ...filmes];
    });
  /** Os caminhos que o PROMeiro conhece fora do cadastro das atrações (#294), para o autocompletar. Só o que está
      gravado; sem a tabela, nada. */
  const caminhosDosCardsEDosFilmes = () => {
    try {
      return lerCaminhosDosCardsEDosFilmes();
    } catch {
      return [];
    }
  };
  /** As pastas de quem vai ao card (#312): as do filme ligado à Produção, gravadas na tabela dos filmes, com `doFilme`
      (o projeto é a pasta, como na ficha); senão, as da atração. #390 (ADR 0011): a regra é uma só, aqui (o navegador
      segue o que vem): as do filme valem no card do próprio filme (o da prévia) e no card cuja atração tem o acervo
      "do filme" (ou que não tem atração no cadastro). Com o acervo próprio (a Sessão da Tarde) ou sem acervo, ficam as
      da atração; o filme continua ligado (o pôster). */
  const pastasDaProducao = async (id, daAtracao, producao = producoes.uma(id), lerCadastro = (filme) => pastasDosFilmes.lerCadastro([filme])) => {
    const filme = producao?.filmeId;
    if (pastasSaoDoFilme(producao, daAtracao)) {
      // #518: pelo título e pelo ano do cadastro agora
      const p = pastasDosFilmes.das([filme], await lerCadastro(filme))[filme];
      return { saida: p?.saida.caminho ?? '', projeto: p?.projeto.caminho ?? '', doFilme: true };
    }
    return daAtracao ? pastasDoCard(daAtracao) : null;
  };
  /** As redes das pastas (`\\servidor\volume`), para o `/Volumes/…` sair no Windows: as das atrações e, no volume que
      nenhuma usa, as dos projetos do Padeiro, as digitadas nos cards e as dos filmes. */
  const redesDasPastas = async (cadastro) => {
    const dasAtracoes = cadastro.map((a) => Object.values(a.caminhos ?? {}));
    const doPadeiro = await geracao.caminhosDaArte.pastasConhecidas();
    try {
      return referenciasDosCaminhos.ler(JSON.stringify([dasAtracoes, doPadeiro]), () => redesConhecidas(dasAtracoes, [...doPadeiro, ...lerCaminhosDosCardsEDosFilmes()]));
    } catch {
      return redesConhecidas(dasAtracoes, doPadeiro);
    }
  };
  /**
   * #458: os caminhos do card como texto, só para a busca da lupa achar o card por um pedaço deles (as bases, o output da
   * arte, as subpastas e o projeto, no Windows e no Mac): a mesma regra do card aberto (`caminhosDoCard`), pelas pastas
   * da atração ou do filme e pelo ajuste à mão. O caminho que não se sabe inteiro fica de fora. O card não muda: ganha `caminhos`.
   */
  const comOsCaminhosDaBusca = async (cards, cadastro) => {
    const raizes = raizesDasPastas(cadastro.map((a) => pastasDaAtracao(a.caminhos ?? {})));
    const daAtracaoDe = new Map(cadastro.map((a) => [nomeComparavel(a.nome), a]));
    const lidas = producoes.dasVarias(cards.map((c) => c.id));
    const atracaoDo = (c) => (c.atracao ? (daAtracaoDe.get(nomeComparavel(c.atracao)) ?? null) : null);
    // o cadastro dos filmes de todos os cards numa ida só ao Teable, junto com as redes
    const doFilme = cards.map((c) => lidas.get(c.id)).filter((p, i) => pastasSaoDoFilme(p, atracaoDo(cards[i])));
    const [caminhosDeRede, filmes] = await Promise.all([redesDasPastas(cadastro), pastasDosFilmes.lerCadastro(doFilme.map((p) => p.filmeId))]);
    const filmeDoCadastro = new Map(filmes.map((l) => [String(l.__id), [l]]));
    return Promise.all(
      cards.map(async (c) => {
        try {
          const daAtracao = atracaoDo(c);
          const producao = lidas.get(c.id) ?? null;
          const pastas = await pastasDaProducao(c.id, daAtracao, producao, (filme) => filmeDoCadastro.get(String(filme)) ?? []);
          const ajuste = producao?.caminhosAMao ?? null;
          const textos = new Set();
          for (const sistema of ['win', 'mac']) {
            const r = caminhosDoCard({ claquete: c.claquete ?? '', pastas, raizes, sistema, contexto: { atracao: c.atracao ?? '', tipo: daAtracao?.categoria ?? '', praca: c.praca ?? '' }, ajuste, caminhosDeRede });
            for (const k of [r.bases, r.saida, r.projeto, ...r.subpastas.map((s) => s.caminho)]) {
              // só o caminho inteiro: a pasta pela metade (a raiz e o "atração" que falta) é de todos e não acha ninguém
              if (k.completo && k.texto) textos.add(k.texto);
            }
          }
          return textos.size ? { ...c, caminhos: [...textos] } : c;
        } catch (e) {
          console.warn(`[busca] os caminhos do card ${c.id} não entraram na busca: ${e instanceof Error ? e.message : e}`);
          return c;
        }
      }),
    );
  };
  /**
   * #458: a resposta do Hoje com os `caminhos` da busca em todo card que ela carrega (os Meus cards, o Chegou, a pauta do
   * Editor, o No ar, o Panorama, a edição…), sem mexer nos objetos de origem. O card é o `CardDaProducao`: tem o id, a
   * claquete, os designers, as artes e a etapa.
   */
  const comOsCaminhosNoHoje = async (resposta, cadastro) => {
    const ehCard = (x) => !!x && typeof x === 'object' && !Array.isArray(x) && typeof x.id === 'string' && typeof x.claquete === 'string' && Array.isArray(x.designers) && !!x.artes && typeof x.artes === 'object' && 'etapa' in x;
    const achados = new Map();
    const colher = (x) => {
      if (Array.isArray(x)) return x.forEach(colher);
      if (!x || typeof x !== 'object') return;
      if (ehCard(x)) achados.set(x.id, x);
      Object.values(x).forEach(colher);
    };
    colher(resposta);
    if (!achados.size) return resposta;
    const prontos = new Map((await comOsCaminhosDaBusca([...achados.values()], cadastro)).map((c) => [c.id, c.caminhos]));
    const refazer = (x) => {
      if (Array.isArray(x)) return x.map(refazer);
      if (!x || typeof x !== 'object') return x;
      const feito = Object.fromEntries(Object.entries(x).map(([k, v]) => [k, refazer(v)]));
      return ehCard(x) && prontos.get(x.id) ? { ...feito, caminhos: prontos.get(x.id) } : feito;
    };
    return refazer(resposta);
  };
  /** A regra do acervo (#390, ADR 0011), uma só para o card, o Hoje e o "pronto para abrir" do Padeiro (#397): as
      pastas do filme valem quando a Produção está ligada a um filme do cadastro e é o card do próprio filme (o da
      prévia), ou a atração tem o acervo "do filme", ou não tem atração no cadastro. */
  const pastasSaoDoFilme = (producao, daAtracao) => !!producao?.filmeId && (!!producao.daPrevia || !daAtracao || daAtracao.acervo === 'filme');
  /** As pastas da atração no card (#233), com as subpastas do output dela (#249), só quando tem. */
  const pastasDoCard = (a) => {
    const subpastas = subpastasDaSaida.de(a.id);
    return { ...pastasDaAtracao(a.caminhos ?? {}), ...(subpastas.length ? { subpastas } : {}) };
  };
  // os casos que a tela antiga das Duplicadas ignorou (#66), lidos uma vez: o mesmo em todas as gerações da configuração
  const ignoradoAntes = ignoradosAntes(db);
  // #399: o membro do Trello dono do token (o id), da configuração ou do próprio token (descobrirOMembroDoToken)
  let membroDoToken = { token: '', id: membroDoTokenDaConfiguracao(configuracao.valores()) || null };
  // as Produções (#86): o trabalho da arte com id próprio do PROMeiro, no SQLite
  // #408: quem fez a ação do Trello, pelo id do membro, com o nome do cadastro (a tabela designers da última verificação)
  const producoes = criarProducoes(db, { marcarNoRoteiro, membroDoToken: () => membroDoToken.id, pessoasDoTrello: () => pessoas.guardada()?.designers ?? [], comTrello: () => conectoresDe(env).trello });
  // a complexidade e o uso de IA mudados no card vão também ao acervo que ele já levou
  const marcasDoAcervo = criarMarcasNoAcervo(db, {
    acervo: () => acervo,
    // o envio que ainda não foi, ou os cards de filme no meio da passada deles
    aindaVaiEntrar: (card) => registrandoFilmes || !!db.prepare("SELECT 1 FROM envios WHERE card_id = ? AND estado = 'enviado' AND artes_novas IS NOT NULL AND acervo_em IS NULL").get(card),
    espera: esperaDoAcervo,
  });
  // #355: a pergunta de V2, o "já entrou hoje" e as Duplicadas leem primeiro as Produções (o Teable de reserva)
  const producoesLocais = criarProducoesLocais(db);
  // pegar, entregar e voltar para a Entrada (o Sair do card e o Reabrir, #567) pela tela de produções (#110): o Trello só escrito, a Produção na hora
  const etapaDaProducao = criarEtapaDaProducao({ producoes });
  // o card aberto da tela de produções (#160): o prazo, a atração, os designers e as artes
  const cardDaProducao = criarCardDaProducao({ producoes });
  const naVezDaArte = criarFilaDasArtes({ producoes });
  // o Pedido avulso na Entrada (#211): juntar a uma Produção ou criar o card novo, e o desfazer
  const pedidoAvulso = criarPedidoAvulso({ db, producoes });
  // a prioridade à mão (#247): o clique direito no título, nos Roteiros e nas Produções
  const prioridade = criarPrioridade({ db, producoes });
  // as Campanhas (#178): os conjuntos de Produções com um nome, no SQLite (no backup); nada vai ao Trello nem ao Teable
  const campanhas = criarCampanhas(db, { producoes });
  // os comentários do Roteiro escrito no PROMeiro (#192): os fios e os avisos, no SQLite
  const comentarios = criarComentarios(db);
  // a aprovação do roteiro escrito no PROMeiro (#425): os passos de cada um, no SQLite
  const aprovacao = criarAprovacao(db);
  // os anexos guardados pelo PROMeiro (#90): o PDF do roteiro do envio e os pôsteres dos filmes, no SQLite (no backup)
  const anexos = criarAnexos(db, { buscar: buscarNoTeable });
  // o histórico das mudanças dos filmes pela ficha (#216): quem mudou o quê e quando, e o pôster de antes
  const historicoDosFilmes = criarHistoricoDosFilmes(db);
  /* O que o PROMeiro guarda de um card, para a cópia do card que sai do Trello (#67): a cópia leva os envios dos roteiros, a lista
     dos anexos (o PDF continua guardado, pelo id) e as Produções com a linha do tempo; o envio do roteiro passa ao card
     que fica (e volta, se o apagar parar antes do DELETE). Recriar da cópia (#68) desfaz isso: o envio e o PDF guardado
     voltam a apontar para o card novo. Nada lido do Trello. */
  const doCardNoPROMeiro = {
    envios: db.prepare('SELECT roteiro_id, estado, card_id, url, em, por_nome FROM envios WHERE card_id = ? ORDER BY em'),
    anexos: db.prepare('SELECT id, tipo, chave, nome, mime, em FROM anexos WHERE card = ? ORDER BY em'),
    mudar: db.prepare('UPDATE envios SET card_id = ?, url = ? WHERE roteiro_id = ? AND card_id = ?'),
    devolver: db.prepare('UPDATE envios SET card_id = ?, url = ? WHERE roteiro_id = ?'),
    ligarPdf: db.prepare("UPDATE anexos SET card = ? WHERE tipo = 'roteiro' AND id = ? AND card = ?"),
  };
  const emTransacao = (f) => {
    db.exec('BEGIN');
    try {
      f();
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  };
  const promeiroDoCard = {
    doCard: (card) => ({
      roteiros: doCardNoPROMeiro.envios.all(card).map((e) => ({ id: String(e.roteiro_id), estado: e.estado, card: e.card_id, url: e.url ?? null, em: e.em, por: e.por_nome ?? '' })),
      anexos: doCardNoPROMeiro.anexos.all(card).map((a) => ({ id: a.id, tipo: a.tipo, chave: a.chave, nome: a.nome, mime: a.mime, em: a.em })),
      producoes: producoes.buscar({ card }),
    }),
    reapontar: (roteiros, card, url = `https://trello.com/c/${card}`) => emTransacao(() => roteiros.forEach((r) => doCardNoPROMeiro.mudar.run(card, url, r.id, r.card))),
    devolver: (roteiros) => emTransacao(() => roteiros.forEach((r) => doCardNoPROMeiro.devolver.run(r.card, r.url, r.id))),
    /** O PDF do roteiro mais recente da lista dos anexos da cópia que o PROMeiro ainda guarda: { id, nome, dados } ou null. */
    pdfDe: (lista) => {
      for (const a of [...lista].filter((x) => x.tipo === 'roteiro').sort((x, y) => String(y.em).localeCompare(String(x.em)))) {
        const pdf = anexos.pdf(a.id);
        if (pdf) return { id: a.id, nome: pdf.nome, dados: pdf.dados };
      }
      return null;
    },
    /** A ligação dos PDFs guardados com o card da Produção passa de um card a outro. */
    religarPdfs: (ids, de, para) => emTransacao(() => ids.forEach((id) => doCardNoPROMeiro.ligarPdf.run(para, id, de))),
  };
  // a cópia do card que sai do Trello e o Recriar dela (#67, #68), com o registro no SQLite
  const copiaDoCard = criarCopiaDoCard({ db, trello: () => geracao.trello, acervo: () => geracao.acervo, promeiro: promeiroDoCard });
  // as importações que estão sendo desfeitas ou retomadas agora (o segundo clique espera o primeiro)
  const mexendoNaImportacao = new Set();
  const lerCopia = db.prepare('SELECT dados, em FROM teable_copia WHERE chave = ?');
  const gravarCopia = db.prepare('INSERT OR REPLACE INTO teable_copia (chave, dados, em) VALUES (?, ?, ?)');
  const copia = {
    ler: (chave) => {
      const l = lerCopia.get(chave);
      return l ? { dados: JSON.parse(l.dados), em: l.em } : null;
    },
    guardar: (chave, dados) => gravarCopia.run(chave, JSON.stringify(dados), new Date().toISOString()),
  };
  // o Trello e o Teable fora do ar (#79): desde quando cada um não responde (guardado: vale depois de reiniciar)
  const fora = criarForaDoAr(copia);
  // o Andamento do projeto (#92): o GitHub lido com o GITHUB_TOKEN, guardado alguns minutos e, a última leitura, na cópia
  const andamentoDoProjeto = criarAndamento({ copia, buscar: buscarNoGitHub });

  /* ---------- os módulos da configuração de agora ---------- */
  // as tabelas do Teable (#76): achadas pelo nome na base; a última descoberta fica guardada (vale com o Teable fora)
  const descoberta = criarDescoberta({ copia, buscar: buscarNoTeable });
  let tabelas = descoberta.guardada(configuracao.valores());
  /** Uma geração: os módulos feitos de uma configuração, e quantos pedidos ainda estão usando ela. */
  function montar(valores) {
    const env = envDosModulos(valores, tabelas);
    // as praças da configuração (a coleção salva ou as de fábrica): o servidor passa estas a cada reconhecimento
    const g = { env, pracas: pracasDaConfiguracao(env), emCurso: 0, drenou: null };
    // o universo dos códigos de versão (#442): a leitura das versões no servidor usa o da configuração de agora
    registrarCodigosDeVersao(codigosDaConfiguracao(env));
    g.trello = fazer(fabricas.trello, env, { abrirPg: abrir, anexos, local: producoesLocais, fichas: nomesDasFichas });
    g.acervo = fazer(fabricas.acervo, env, { abrirPg: abrir, trello: g.trello, buscar: buscarNoTeable, fichas: nomesDasFichas });
    // #423: sem o Teable, o reconhecimento lê o cadastro do PROMeiro
    g.vocabulario = criarVocabulario(env, fetch, cache, copia, null, abrir, () => vocabularioDoCadastro(armazemDosCadastros, env));
    g.pauta = criarPauta(env, g.vocabulario, abrir, cache, copia, cargaDaPauta);
    // a correção de grafia (#114): a pauta inteira, lida do Postgres do Teable; aplicar e desfazer pela API (#115)
    g.correcoes = criarCorrecoes(env, abrir, { buscar: buscarNoTeable });
    // o índice do buscar do Padeiro (#143): os filmes e as mensagens do Teams, do Postgres do Teable (só leitura)
    g.indiceDoBuscar = criarIndiceDoBuscar(env, { abrirPg: abrir });
    // os caminhos da arte (#202): o output e o projeto de cada Produção, do registro do projeto do Padeiro (só leitura)
    g.caminhosDaArte = criarCaminhosDaArte(env, { abrirPg: abrir });
    // os projetos recentes d'O PROJETISTA: o registro do projeto e as keys dos designers (só leitura)
    g.projetosRecentes = criarProjetosRecentes(env, { abrirPg: abrir, buscar: buscarNoTeable });
    // editar o filme pela ficha (#216): o Teable (o cadastro dos filmes e o vínculo da exibição) e a cópia do PROMeiro
    g.edicaoDoFilme = criarEdicaoDoFilme(env, { abrirPg: abrir, trello: g.trello, anexos, producoes, historico: historicoDosFilmes });
    g.cadastros = fazer(fabricas.cadastros, env, { vocabulario: g.vocabulario, local: armazemDosCadastros, buscar: buscarNoTeable });
    // juntar atrações (#117): as fichas e as keys no cadastro do PROMeiro, que copia para o Teable (#432); o acervo, os
    // roteiros e os filmes no Teable (só na base do PROMeiro), pelo caminho das Duplicadas para o acervo
    g.juntarAtracoes = criarJuntarAtracoes(env, { buscar: buscarNoTeable, abrir, acervo: g.acervo, regras: regrasDaAtracao, cadastro: g.cadastros.doPROMeiro ?? null, nomes: () => nomeDaAtracao });
    g.redatorProvavel = fazer(fabricas.redatorProvavel, env, { abrirPg: abrir });
    g.duplicadas = fazer(fabricas.duplicadas, env, { trello: g.trello, local: producoesLocais, ignoradoAntes, apagados: copiaDoCard.apagados });
    return g;
  }
  // #282, uma vez só: a coleção de praças salva antes ganha os Filmes e os VTs (sem opção no Trello)
  try {
    completarAsPracasSemOpcao(db, configuracao);
  } catch (e) {
    console.warn(`[configuração] não completei as praças com os Filmes e os VTs: ${e instanceof Error ? e.message : e}`);
  }
  let geracao = montar(configuracao.valores());
  let { env, pracas, trello, acervo, vocabulario, pauta, cadastros, redatorProvavel, duplicadas } = geracao;
  const filmes = fazer(fabricas.filmes, env, { db, trello, abrirPg: abrir, anexos });
  // a tabela dos filmes do PROMeiro (#312): o Projeto e o Output de cada filme, gravados, e a regra dos caminhos dos filmes
  // #315: o espelho do Projeto e do Output nos dois campos de texto da tabela filmes do Teable (ligados na Configuração)
  const espelhoDosFilmes = criarEspelhoDosFilmes(db, {
    campos: () => env.espelhoDosFilmes,
    escrever: (registros) => {
      if (!trello.teableAtualizarVarios) throw new Error('o PROMeiro está sem a escrita no Teable');
      return trello.teableAtualizarVarios(trello.config?.teable?.filmes, registros);
    },
    todas: () => pastasDosFilmes.todas(),
  });
  const pastasDosFilmes = criarPastasDosFilmes(db, {
    lerFilmes: async (ids) => (await trello.filmesParaAsPastas?.(ids)) ?? [],
    aoGravar: (linhas) => void espelhoDosFilmes.espelhar(linhas),
  });
  // a ficha da agenda e a lista do Padeiro com os caminhos da tabela dos filmes, e o caminho à mão da ficha (#518)
  const caminhosDaFicha = criarCaminhosDaFicha({ pastasDosFilmes, historicoDosFilmes, nomeDaPessoa: (email) => nomeDaPessoa(email), json, lerCorpo });
  const { comAsPastasGravadas } = caminhosDaFicha;

  /* Os nomes conhecidos para o histórico (#78): o último quadro lido (as listas, os campos, as opções e as
     etiquetas) e os nomes dos quadros e das bases que o PROMeiro já leu. */
  const conhecidos = { quadro: null, quadros: new Map(), bases: new Map() };
  const conhecerQuadro = (lido) => {
    if (lido?.quadro) {
      conhecidos.quadro = lido.quadro;
      if (lido.quadro.nome) conhecidos.quadros.set(lido.quadro.id, lido.quadro.nome);
    }
    return lido;
  };
  const conhecer = (mapa, itens) => {
    for (const x of itens ?? []) if (x?.id && x.nome) mapa.set(x.id, x.nome);
    return itens;
  };
  const nomeDoUsuario = db.prepare('SELECT nome FROM usuarios WHERE email = ?');
  const nomesDasContas = db.prepare("SELECT email, nome FROM usuarios WHERE nome <> ''");
  /** O nome de quem já entrou no PROMeiro ou, senão, o da tabela designers (a última verificação); ou o e-mail. */
  const nomeDaPessoa = (email) => {
    const e = String(email ?? '').trim().toLowerCase();
    const designer = () => pessoas.guardada()?.designers?.find((d) => String(d.email ?? '').trim().toLowerCase() === e)?.nome;
    return nomeDoUsuario.get(e)?.nome || designer() || email;
  };
  /**
   * Muda a configuração e ela vale na hora, sem reiniciar: os módulos são refeitos com os valores novos, e o próximo
   * pedido já usa eles. O que estava em curso (um envio ao Trello, os filmes que estão indo) termina com a
   * configuração antiga; depois disso os módulos antigos são fechados (e a conexão deles com o Postgres).
   * A fila de leitura da prévia dos filmes continua a mesma.
   * @param mudancas { NOME: 'valor' | null } (null volta ao Portainer)
   * @param voltouDe a linha do histórico de que esta gravação voltou; quadro o quadro lido, para os nomes do histórico
   * @returns { valores, antigaFechada }: os valores novos, e a promessa de quando a configuração antiga foi fechada
   */
  function mudarConfiguracao(mudancas, { por = '', voltouDe = null, quadro = null } = {}) {
    const antes = configuracao.valores().TEABLE_PG_ESQUEMA;
    // o histórico (#78): toda gravação entra, com os nomes do quadro lido por último (ou o dado por quem grava)
    const descrever = (a, d, nomes) => descreverMudanca(a, d, nomes, { quadro: quadro ?? conhecidos.quadro, nomeDaPessoa, nomeDoQuadro: (id) => conhecidos.quadros.get(id) ?? '', nomeDaBase: (id) => conhecidos.bases.get(id) ?? '' });
    const valores = configuracao.salvar(mudancas, { por, voltouDe, descrever });
    // a base trocou: as tabelas guardadas são da outra (a descoberta nova vem em seguida)
    if (valores.TEABLE_PG_ESQUEMA !== antes) tabelas = descoberta.guardada(valores);
    const r = trocarGeracao(valores);
    if (valores.TEABLE_PG_ESQUEMA !== antes) void redescobrir();
    return r;
  }
  /** Refaz os módulos com estes valores (a configuração salva e as tabelas descobertas de agora). */
  function trocarGeracao(valores) {
    const velha = geracao;
    geracao = montar(valores);
    ({ env, pracas, trello, acervo, vocabulario, pauta, cadastros, redatorProvavel, duplicadas } = geracao);
    // o token ou o membro configurado trocou: o membro do token é outro (#399)
    if (String(velha.env.TRELLO_TOKEN ?? '') !== String(env.TRELLO_TOKEN ?? '') || membroDoTokenDaConfiguracao(velha.env) !== membroDoTokenDaConfiguracao(env)) void descobrirOMembroDoToken();
    // o quadro trocou: o webhook vai para o novo (o do quadro antigo sai)
    if (String(velha.env.TRELLO_QUADRO ?? '').trim() !== String(env.TRELLO_QUADRO ?? '').trim()) void garantirOAviso();
    const filmesVelho = filmes.reconfigurar?.(env, { trello }) ?? null;
    // a lista de atrações guardada é da configuração antiga: a próxima leitura vai ao Teable
    void Promise.resolve(cache.guardar('vocabulario', null, 1)).catch(() => {});
    return { valores, antigaFechada: aposentar(velha, filmesVelho) };
  }
  /**
   * Descobre de novo as tabelas na base (na partida, ao abrir a Configuração, ao trocar a base). Se mudou o id ou o
   * nome no Postgres de alguma, os módulos são refeitos (vale na hora, como salvar a configuração). Com o Teable fora,
   * vale a última descoberta, e uma nova tentativa fica marcada para daqui a alguns minutos.
   */
  let descobrindo = null;
  let tentarDeNovo = null;
  function redescobrir() {
    descobrindo ??= (async () => {
      const daBase = (v) => String(v.TEABLE_PG_ESQUEMA ?? '').trim();
      for (;;) {
        const base = daBase(configuracao.valores());
        const d = await descoberta.descobrir(configuracao.valores()).catch(() => null);
        // a base trocou enquanto lia: descobre de novo, na nova
        if (daBase(configuracao.valores()) !== base) continue;
        if (d === null) return null;
        const muda = !mesmasTabelas(d, tabelas);
        tabelas = d;
        if (d.foraDoAr) fora.caiu('teable', d.foraDoAr);
        else fora.voltou('teable');
        // sem esperar a geração antiga fechar: quem pediu a descoberta pode ser um pedido dela
        if (muda) trocarGeracao(configuracao.valores());
        clearTimeout(tentarDeNovo);
        if (d.foraDoAr) (tentarDeNovo = setTimeout(() => void redescobrir(), 5 * 60_000)).unref?.();
        return d;
      }
    })().finally(() => (descobrindo = null));
    return descobrindo;
  }
  const primeiraDescoberta = redescobrir();

  /**
   * A correção de grafia das atrações (#116), só para administradores: GET /api/correcoes/atracoes?pagina= devolve uma
   * página dos grupos de fichas que parecem a mesma atração, cada ficha com quantas artes do acervo, Produções e regras
   * tem; POST /api/correcoes/atracoes/nao-sao-a-mesma { ids } guarda "não são a mesma" para as fichas de um grupo (nada
   * é gravado no Teable); POST /api/correcoes/atracoes/juntar { ids, fica, nome } junta o grupo (#117) na ficha que fica,
   * com o nome final, e responde o id da junção no registro das correções (para desfazer).
   */
  async function rotaDasAtracoesParecidas(req, res, eu, caminho) {
    const marcar = caminho.endsWith('/nao-sao-a-mesma');
    const juntar = caminho.endsWith('/juntar');
    if (req.method !== (marcar || juntar ? 'POST' : 'GET')) return json(res, 405, { erro: 'Método não permitido.' });
    if (!pode(eu, 'manutencao')) return json(res, 403, { erro: 'Quem não tem a permissão de manutenção não vê a correção de grafia.' });
    const corpo = marcar || juntar ? ((await lerCorpo(req)) ?? {}) : null;
    const ids = corpo ? idsDoGrupo(corpo.ids) : null;
    if (corpo && !ids) return json(res, 400, { erro: 'Quais fichas do grupo?' });
    if (juntar) return juntarAtracoes(res, eu, ids, corpo);
    const lido = await cadastros.ler();
    if (!lido.ligado) return json(res, 503, { erro: 'Os cadastros de atrações ainda não estão ligados. Fale com o administrador.' });
    const fichas = lido.atracoes.map(({ id, nome, categoria }) => ({ id, nome, categoria }));
    if (marcar) {
      const grupo = atracoesParecidas.naoSaoAMesma(fichas, ids, eu.email);
      if (!grupo) return json(res, 409, { erro: 'O grupo mudou desde que a tela leu as atrações. Leia de novo.' });
      console.log(`[correcoes] ${eu.email} disse que não são a mesma: ${grupo.fichas.map((f) => f.nome).join(', ')}`);
      return json(res, 200, { ok: true });
    }
    const busca = new URL(req.url, 'http://x').searchParams;
    const pagina = /^\d{1,5}$/.test(busca.get('pagina') ?? '') ? Math.max(1, Number(busca.get('pagina'))) : 1;
    // as Produções pela atração do Roteiro ou pela key da claquete, com as keys destas fichas
    const programas = lido.atracoes.map((a) => ({ nome: a.nome, chaves: a.keys.map((k) => k.key) }));
    const artes = acervo.ligado ? await acervo.totaisPorFicha().catch((e) => (console.warn(`[correcoes] não li o acervo: ${e instanceof Error ? e.message : e}`), null)) : null;
    const contas = { artes, producoes: producoes.porAtracao((claquete) => atracaoPelaClaquete(claquete, programas, pracas)), regras: regrasDaAtracao.porAtracao() };
    // ?busca= (#277): só os grupos com uma ficha que casa
    return json(res, 200, atracoesParecidas.grupos(fichas, contas, pagina, termoDaBusca(busca.get('busca'))));
  }

  /** As fichas sendo juntadas agora (dois pedidos ao mesmo tempo não juntam a mesma ficha duas vezes). */
  const juntando = new Set();
  /** Depois de juntar ou desfazer: os cadastros e o reconhecimento das atrações leem de novo (#432: juntar grava no
      cadastro do PROMeiro, que copia para o Teable; nada volta de lá). */
  const depoisDeJuntar = async () => {
    await cadastros.ler(true).catch(() => {});
    await vocabulario.renovar?.(null).catch(() => {});
    acervo.esquecerAcervos?.();
  };
  /**
   * Juntar atrações (#117): o grupo tem de ser o que a tela mostra agora (as mesmas fichas, lidas de novo do Teable), a
   * ficha que fica é dele e o nome final não é de outra atração. Só na base do PROMeiro (de outra, 409).
   */
  async function juntarAtracoes(res, eu, ids, corpo) {
    const nome = String(corpo.nome ?? '').replace(/\s+/g, ' ').trim();
    if (!nome || nome.length > 80) return json(res, 400, { erro: 'Qual o nome final da atração? (até 80 letras)' });
    if (typeof corpo.fica !== 'string' || !ids.includes(corpo.fica)) return json(res, 400, { erro: 'A ficha que fica tem de ser do grupo.' });
    const junta = geracao.juntarAtracoes;
    const escrita = junta.escrita();
    if (!escrita.pode) return json(res, 409, { erro: escrita.aviso });
    if (ids.some((id) => juntando.has(id))) return json(res, 409, { erro: 'Já há uma junção destas fichas em curso.' });
    ids.forEach((id) => juntando.add(id));
    try {
      const lido = await cadastros.ler(true);
      if (!lido.ligado) return json(res, 503, { erro: 'Os cadastros de atrações ainda não estão ligados. Fale com o administrador.' });
      const fichas = lido.atracoes.map(({ id, nome: n, categoria }) => ({ id, nome: n, categoria }));
      if (!atracoesParecidas.grupoAtual(fichas, ids)) return json(res, 409, { erro: 'O grupo mudou desde que a tela leu as atrações. Leia de novo.' });
      const outra = lido.atracoes.find((a) => !ids.includes(a.id) && a.nome.toLowerCase() === nome.toLowerCase());
      if (outra) return json(res, 409, { erro: `${outra.nome} é o nome de outra atração.` });
      const doGrupo = (id) => lido.atracoes.find((a) => a.id === id);
      const r = await junta.juntar({ fica: doGrupo(corpo.fica), saem: ids.filter((id) => id !== corpo.fica).map(doGrupo), nome, por: eu.email, registro: registroDeCorrecoes, fichas: fichas.map((f) => f.nome), quem: porDe(eu), atracaoDaClaquete: await atracaoDaClaqueteAgora() });
      await depoisDeJuntar();
      // a imagem da que sai vai para a que fica; se as duas têm, fica a da que fica (#516)
      if (r.ok) for (const id of ids) if (id !== corpo.fica) imagensDasAtracoes.passar(id, corpo.fica);
      if (!r.ok) {
        console.warn(`[correcoes] ${eu.email} não juntou ${ids.join(', ')}: ${r.erro}`);
        const nao = r.naoDesfeito.length ? ` Não consegui desfazer: ${r.naoDesfeito.join('; ')}.` : ' O que tinha sido feito foi desfeito.';
        return json(res, 502, { erro: `Parei ao ${r.erro}. Nada foi juntado.${nao}`, naoDesfeito: r.naoDesfeito });
      }
      console.log(`[correcoes] ${eu.email} juntou atrações: ${r.resumo}`);
      return json(res, 200, { registro: r.registro, fica: corpo.fica, nome, resumo: r.resumo, passaram: r.passaram });
    } finally {
      ids.forEach((id) => juntando.delete(id));
    }
  }

  /**
   * Aplicar e desfazer a correção de grafia (#115), só para administradores:
   * - POST /api/correcoes/pauta/aplicar { propostas: [{ id, de, mudouEm }] } grava as marcadas no Teable (só na base do
   *   PROMeiro; de outra base, 409) e responde quantas deram certo e quantas falharam (a linha que mudou desde a proposta);
   * - GET /api/correcoes/registro?pagina= lista as correções aplicadas (a mais recente primeiro), com o nome de quem aplicou;
   * - POST /api/correcoes/desfazer { ids } desfaz as correções do registro, com a conferência de "mudou desde então".
   */
  async function rotaDoRegistroDeCorrecoes(req, res, eu, caminho) {
    const ler = caminho === '/api/correcoes/registro';
    if (req.method !== (ler ? 'GET' : 'POST')) return json(res, 405, { erro: 'Método não permitido.' });
    if (!pode(eu, 'manutencao')) return json(res, 403, { erro: 'Quem não tem a permissão de manutenção não aplica nem desfaz a correção de grafia.' });
    if (ler) {
      const busca = new URL(req.url, 'http://x').searchParams;
      const pagina = /^\d{1,5}$/.test(busca.get('pagina') ?? '') ? Math.max(1, Number(busca.get('pagina'))) : 1;
      // ?busca= (#277): pela claquete de antes e de depois, pelo editor, pelo resumo da junção e por quem aplicou
      const termo = termoDaBusca(busca.get('busca'));
      const casa = termo ? (c) => casaComOTermo(termo, c.antes?.claquete, c.depois?.claquete, c.detalhes?.editor, c.detalhes?.resumo, nomeDaPessoa(c.por)) : null;
      const lido = registroDeCorrecoes.listar(pagina, casa);
      const nomes = (c) => ({ ...c, porNome: nomeDaPessoa(c.por), ...(c.desfeita ? { desfeita: { ...c.desfeita, porNome: nomeDaPessoa(c.desfeita.por) } } : {}) });
      return json(res, 200, { ...lido, itens: lido.itens.map(nomes) });
    }
    const corpo = (await lerCorpo(req)) ?? {};
    if (caminho === '/api/correcoes/desfazer') {
      const ids = idsParaDesfazer(corpo.ids);
      if (!ids) return json(res, 400, { erro: 'Quais correções desfazer?' });
      const r = await registroDeCorrecoes.desfazer(ids, eu.email);
      console.log(`[correcoes] ${eu.email} desfez ${r.certas.length} correção(ões)${r.falhas.length ? `; ${r.falhas.length} não` : ''}`);
      return json(res, 200, r);
    }
    const pedidas = propostasParaAplicar(corpo.propostas);
    if (!pedidas) return json(res, 400, { erro: 'Quais propostas aplicar? (de 1 a 100)' });
    const correcoes = geracao.correcoes;
    const escrita = correcoes.escrita();
    if (!escrita.pode) return json(res, 409, { erro: escrita.aviso });
    const r = await correcoes.aplicar(pedidas, eu.email, registroDeCorrecoes);
    console.log(`[correcoes] ${eu.email} aplicou ${r.certas.length} correção(ões) na pauta${r.falhas.length ? `; ${r.falhas.length} falharam` : ''}`);
    return json(res, 200, r);
  }

  /* ---------- a seção Pessoas (#77): os designers da produção da arte × a tabela designers (nada do Trello) ---------- */
  // #423: os designers vivem no cadastro do PROMeiro; as novidades comparam com os designers das Produções do PROMeiro
  const designersDasProducoes = db.prepare('SELECT designers, COALESCE(entrada_em, criada_em) AS quando FROM producoes WHERE apagada IS NULL AND COALESCE(entrada_em, criada_em) >= ?');
  const daProducao = (desde) => designersDasProducoes.all(desde).flatMap((l) => (JSON.parse(l.designers || '[]') ?? []).map((nome) => ({ nome: String(nome), ultima: l.quando })));
  const pessoas = criarPessoas({ db, copia, buscar: buscarNoTeable, armazem: armazemDosCadastros, daProducao });
  // ligar pessoa e cadastro pelo e-mail (#106): as sugestões "É" e o "Não é" guardado
  const ligacaoDePessoas = criarLigacaoDePessoas({ db });
  // as atrações parecidas da correção de grafia (#116): o "não são a mesma" guardado
  const atracoesParecidas = criarAtracoesParecidas({ db });
  // o registro da correção de grafia (#115): cada correção aplicada, para desfazer; cada tipo dá o seu desfazer (a
  // pauta e juntar atrações, #117)
  const registroDeCorrecoes = criarRegistroDeCorrecoes({
    db,
    desfazedores: {
      [TIPO_DA_PAUTA]: (c) => geracao.correcoes.desfazer(c),
      [TIPO_DAS_ATRACOES]: async (c, por) => {
        const r = await geracao.juntarAtracoes.desfazer(c, { quem: { email: por, nome: nomeDaPessoa(por) }, atracaoDaClaquete: await atracaoDaClaqueteAgora() });
        await depoisDeJuntar();
        return r;
      },
    },
  });
  // as preferências de cada pessoa (#101), no SQLite: a última área usada, o arranjo da Pauta…
  const preferencias = criarPreferencias(db);
  // a claquete editada, marcada por quem editou no card aberto (#233)
  const editadas = criarEditadas(db);
  // as versões montadas (#407): por Produção e versão, no PROMeiro
  const versoesMontadas = criarVersoesMontadas(db);
  /** O último evento da versão que ainda não foi desfeito (#407): o desfazer da letra aponta para ele. */
  const ultimaDaVersao = db.prepare("SELECT id FROM eventos WHERE producao_id = ? AND tipo = 'versao-montada' AND campo = ? AND desfaz IS NULL ORDER BY quando DESC, anotado_em DESC LIMIT 1");
  /**
   * Muda as versões da Produção (#407): cada letra que mudou de fato vira um evento na linha do tempo ("montou a versão
   * H"); `desfazendo` marca o evento como o desfazer do último daquela letra. Devolve as letras que mudaram.
   */
  const mudarAsVersoes = ({ producao, letras, montada, quem, desfazendo = false }) => {
    const mudaram = letras.filter((versao) => versoesMontadas.mudar({ producao, versao, montada, email: quem.email }) !== montada);
    for (const versao of mudaram) {
      const desfaz = desfazendo ? (ultimaDaVersao.get(producao, versao)?.id ?? null) : null;
      producoes.doPROMeiro(producao, [{ tipo: 'versao-montada', campo: versao, antes: montada ? null : 'montada', depois: montada ? 'montada' : null }], quem, { desfaz });
    }
    return mudaram;
  };
  // as notas das alterações do card aberto (#234)
  const notasDasAlteracoes = criarNotasDasAlteracoes(db);
  // a conversa do card aberto universal (#246): os comentários da Produção, só no PROMeiro
  const conversaDoCard = criarConversaDoCard(db, { ondeEsta: (id) => juntarCards.ondeEsta(id) });
  // a transcrição da mensagem de voz (#531): o áudio vai ao fluxo do n8n (N8N_VOZ_TRANSCREVER) e o texto volta para a mensagem
  const transcricaoDaVoz = criarTranscricaoDaVoz({ env: portainer, conversa: conversaDoCard, buscar: buscarNoN8n });
  // os Avisos do Hoje (#270): os tirados no × de cada pessoa
  const avisosTirados = criarAvisosDoHoje(db);
  // a marca "mudou" do Hoje (#271): quando cada pessoa abriu cada card
  const cardsAbertos = criarCardsAbertos(db);
  // as etiquetas do card (#237): as da arte (postas e tiradas no PROMeiro, e as automáticas) e as da edição
  const etiquetas = criarEtiquetas(db);
  /** As etiquetas da arte da Produção no card: as do Trello (o status lido), as postas e tiradas no PROMeiro e as
      automáticas pela regra (src/modelo/etiquetas.ts). `artesDe` (opcional): as artes e a etapa já lidas de uma vez
      (producoes.artesDeVarias, a lista inteira), sem ler a janela de cada card. */
  const etiquetasDaProducao = (card, artesDe = null) => {
    const janela = artesDe ? null : producoes.naJanela(card.id);
    const j = artesDe ? artesDe.get(card.id) : janela && { artes: janela.artes, etapa: janela.producao.etapa };
    const automaticas = j ? automaticasDaArte({ artes: j.artes, etapa: j.etapa }) : [];
    return etiquetasDaArte({ status: String(card.marcador ?? '').split(', ').filter(Boolean), ...etiquetas.daArte(card.id), automaticas });
  };
  /**
   * As automáticas da arte, de novo, depois de uma mudança (as artes, a etapa): a que entrou e a que saiu viram eventos
   * do sistema na linha do tempo e vão ao card do Trello quando a etiqueta existe no quadro (sem criar nada; sem ela,
   * ficam só no PROMeiro). O Trello que falha não muda nada aqui.
   */
  /** As etiquetas do quadro do Trello (#237: as escolhas da arte e o id de cada uma), lidas no máximo a cada 10 minutos;
      sem o Trello, as da última leitura do quadro (as Conexões), ou nenhuma. Não marca o Trello fora do ar. */
  let etiquetasLidas = { em: 0, lista: [] };
  async function etiquetasDoQuadro() {
    if (Date.now() - etiquetasLidas.em < 600_000) return etiquetasLidas.lista;
    let lista = conhecidos.quadro?.etiquetas ?? null;
    try {
      if (trello?.config?.chave && trello?.config?.token) {
        const { quadro } = await lerOQuadro(trello, env);
        if (quadro) lista = conhecerQuadro({ quadro }).quadro.etiquetas;
      }
    } catch (e) {
      console.warn(`[etiquetas] não li as etiquetas do quadro: ${e instanceof Error ? e.message : e}`);
    }
    etiquetasLidas = { em: Date.now(), lista: lista ?? [] };
    return etiquetasLidas.lista;
  }
  async function sincronizarAutomaticas(id) {
    const j = producoes.naJanela(id);
    if (!j) return;
    const agora = automaticasDaArte({ artes: j.artes, etapa: j.producao.etapa });
    const antes = etiquetas.automaticas(id) ?? [];
    const entraram = agora.filter((n) => !antes.includes(n));
    const sairam = antes.filter((n) => !agora.includes(n));
    etiquetas.guardarAutomaticas(id, agora);
    if (!entraram.length && !sairam.length) return;
    producoes.doPROMeiro(id, [...entraram.map((n) => ({ tipo: 'etiqueta', campo: n, antes: null, depois: 'automatica' })), ...sairam.map((n) => ({ tipo: 'etiqueta', campo: n, antes: 'automatica', depois: null }))], { email: '', nome: '' });
    const cardId = j.producao.cardId;
    if (!cardId || !trello?.config?.chave || !trello?.config?.token) return;
    const doQuadro = (await etiquetasDoQuadro());
    const idDe = (n) => doQuadro.find((e) => etiquetaComparavel(e.nome) === etiquetaComparavel(n))?.id;
    for (const [n, poe] of [...entraram.map((n) => [n, true]), ...sairam.map((n) => [n, false])]) {
      const e = idDe(n);
      if (!e) continue;
      try {
        await (poe ? trello.porEtiquetaNoCard(cardId, e) : trello.tirarEtiquetaDoCard(cardId, e));
      } catch (erro) {
        console.warn(`[etiquetas] a automática ${n} não foi ao Trello: ${erro instanceof Error ? erro.message : erro}`);
      }
    }
  }
  // a Claquete com id (ADR 0015, #492), no SQLite: o apelido (#120) mora nela, só para mostrar; o envio continua com a
  // claquete original
  // #334: a claquete como a planilha da edição a escreve (a linha da pauta com a mesma chave): as versões da chamada
  // vêm dela quando ninguém as deu à mão; o nome da claquete não dá versão
  const planilhaDe = (claquete) => pauta?.claqueteDaPlanilha?.(claquete) ?? '';
  const claquetes = criarClaquetes(db, () => pracas, planilhaDe);
  const claquetesDoTitulo = criarClaquetesDoTitulo(db);
  /** O card da tela de produções com as versões da chamada (#121), prontas: as à mão no apelido da Claquete (#152, #492),
      ou as da planilha da edição (#334), ou as do roteiro dele; o dia das etiquetas sem data na claquete é o da
      exibição (#222: o prazo é o deadline, não o dia em que vai ao ar). */
  const comAsVersoes = (card, campanhasDe = campanhas.daProducao, artesDe = null) => {
    if (!card) return card;
    const doRoteiro = claquetes.roteiroDaProducao(card.id);
    // as versões lidas vão junto (#154): a Produção aberta edita as versões à mão e refaz a conta na hora; e as
    // campanhas da Produção (#178), a primeira ligada primeiro (a etiqueta do card)
    const planilha = planilhaDe(card.claquete ?? '');
    return { ...card, versoesLidas: doRoteiro.lidas, ...(planilha ? { planilha } : {}), versoesDaChamada: versoesDaChamada({ ...doRoteiro, claquete: semPracaNoFim(card.claquete ?? '', pracas), planilha, dia: card.exibe ?? '' }), campanhas: campanhasDe(card.id), etiquetas: etiquetasDaProducao(card, artesDe) };
  };
  /** O card da tela com as versões e as campanhas, para a lista inteira: as campanhas lidas de uma vez. */
  const comAsVersoesDeTodos = (cards) => {
    const campanhasDe = campanhas.porProducao();
    // as artes de todos os cards numa leitura (as etiquetas automáticas), em vez da janela de cada um
    const artesDe = producoes.artesDeVarias(cards.map((c) => c.id));
    return cards.map((c) => comAsVersoes(c, campanhasDe, artesDe));
  };
  /**
   * A página da campanha (#180), para qualquer pessoa logada: GET /api/campanhas/<id> (a página). Para o administrador,
   * a coordenação, o designer e o redator: POST …/nome { nome } (renomear), POST …/producoes { producoes: [ids], liga }
   * (ligar ou tirar várias) e o pôster (#256: PUT …/poster, POST …/poster/tirar e …/poster/desfazer; o GET …/poster
   * é de todos). Só o administrador e quem criou: POST …/apagar e …/desfazer-apagar. Só o PROMeiro: nada vai ao Trello
   * nem ao Teable (a Pauta é só lida).
   */
  async function rotaDaCampanha(req, res, eu, id, acao) {
    const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
    const atracaoDaClaquete = (claquete) => atracaoPelaClaquete(claquete, programas, pracas);
    const papel = await papelNasCampanhas(eu);
    const ctx = {
      ...papel,
      admin: pode(eu, 'apagar'),
      // o designer de quem vê: o card aberto muda a atração, o prazo, os designers e as artes (#160)
      designer: pessoas.designerDoEmail(eu.email)?.nome ?? null,
      cardDe: (pid) => comAsVersoes(producoes.daCampanha(pid, atracaoDaClaquete)),
      candidatas: () => comAsVersoesDeTodos(producoes.naTela(new Date(Date.now() - DIAS_DO_ENTREGUE * 86_400_000).toISOString(), atracaoDaClaquete)),
      pautaDe: pautaDasProducoes,
      pessoas: pessoasDosCards,
    };
    if (acao === 'poster' && req.method === 'GET') {
      // o pôster da campanha (#256), para qualquer pessoa logada; sem ele, 404 (a tela mostra o megafone)
      const img = campanhas.poster(id);
      if (!img) return json(res, 404, { erro: 'Essa campanha não tem pôster.' });
      res.writeHead(200, { 'content-type': img.mime, 'content-length': img.dados.length, 'cache-control': 'private, max-age=86400' });
      return res.end(img.dados);
    }
    if (acao.startsWith('poster')) {
      // trocar (PUT …/poster { mime, dados (base64) }), tirar (POST …/poster/tirar) e desfazer (POST …/poster/desfazer
      // { mudanca }) o pôster: os mesmos papéis de ligar. Só o PROMeiro: nada vai ao Trello nem ao Teable
      const esperado = acao === 'poster' ? 'PUT' : 'POST';
      if (req.method !== esperado) return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, acao === 'poster' ? 8 * 1024 * 1024 : 4096, acao === 'poster' ? 'Pôster' : 'Pedido')) ?? {};
      const r =
        acao === 'poster'
          ? campanhas.trocarPoster(id, { mime: corpo.mime, dados: typeof corpo.dados === 'string' ? Buffer.from(corpo.dados, 'base64') : Buffer.alloc(0) }, ctx)
          : acao === 'poster/tirar'
            ? campanhas.tirarPoster(id, ctx)
            : campanhas.desfazerPoster(id, corpo.mudanca, ctx);
      return json(res, r.status, r.corpo);
    }
    if (!acao) {
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const p = await campanhas.pagina(id, ctx);
      return p ? json(res, 200, p) : json(res, 404, { erro: 'Essa campanha não existe mais.' });
    }
    if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
    const corpo = (await lerCorpo(req, 64 * 1024, 'Pedido')) ?? {};
    const r =
      acao === 'nome' ? await campanhas.renomear(id, corpo.nome, ctx) : acao === 'producoes' ? await campanhas.varias(id, corpo, ctx) : acao === 'apagar' ? campanhas.apagar(id, ctx) : await campanhas.desfazerApagar(id, ctx);
    return json(res, r.status, r.corpo);
  }

  /** Quantos dias da Pauta a página da campanha lê, no máximo (#180). */
  const DIAS_DA_PAUTA_DA_CAMPANHA = 42;
  /**
   * As claquetes da Pauta das Produções (#180, a página da campanha): a mesma junção da Pauta (a do Teable e
   * a publicada no PROMeiro) e o mesmo cruzamento com a Produção (`cruzarComAProducao`). Os dias: da entrada mais velha
   * ao prazo ou à exibição mais longe (no máximo os últimos 42). Com a Pauta fora do ar, só a publicada, e o motivo em `erro`.
   * @returns { linhas: [{ producao, dia, editor, claquete, turno }], escritas: [{ dia, texto }], as claquetes todas dos dias, erro? }
   */
  async function pautaDasProducoes(cards) {
    const ids = new Set(cards.map((c) => c.id));
    const naPauta = producoes.naPautaPorId(ids);
    const hoje = diaEmSaoPaulo(Date.now());
    const inicios = naPauta.map((p) => (p.entradaEm ? diaEmSaoPaulo(Date.parse(p.entradaEm)) : hoje));
    // o fim: o dia mais longe de cada card, entre o prazo e a exibição (#222: o prazo é só o definido; a Pauta é das exibições)
    const fins = cards.map((c) => [c.prazo ? diaDoPrazo(c.prazo) : '', c.exibe ?? ''].sort().at(-1) || hoje);
    const ate = [...fins, ...inicios].sort().at(-1) ?? hoje;
    let de = [...inicios, ...fins].sort()[0] ?? hoje;
    if (Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`) >= DIAS_DA_PAUTA_DA_CAMPANHA * 86_400_000) de = diaVizinho(ate, 1 - DIAS_DA_PAUTA_DA_CAMPANHA);
    const dias = [de];
    while (dias.at(-1) < ate) dias.push(diaVizinho(dias.at(-1), 1));
    const { linhas: lidas, erro } = await pautaJuntaNosDias(dias);
    // a linha que ficou com o card de outra praça pode ser de uma Produção que não foi pedida: confere com todas
    const soDelas = cruzarComAProducao(lidas, naPauta, semPracaDaPauta, pracas);
    const todas = soDelas.some((l) => comOCardDeOutraPraca(l, pracas)) ? new Map(cruzarNosDias(lidas, dias).map((l) => [l.id, l])) : null;
    const linhas = soDelas.map((l) => (todas && comOCardDeOutraPraca(l, pracas) ? todas.get(l.id) : l)).flatMap((l) =>
      (l.producoes ?? []).filter((p) => ids.has(p.id)).map((p) => ({ producao: p.id, dia: l.dia, editor: l.editor, claquete: l.texto, ...(l.nome ? { nome: l.nome } : {}), ...(l.dePracas ? { dePracas: true } : {}), turno: l.turno })),
    );
    const escritas = lidas.filter((l) => l.tipo === 'claquete').map(({ dia, texto }) => ({ dia, texto }));
    return erro ? { linhas, escritas, erro } : { linhas, escritas };
  }

  /**
   * O andamento da Agenda com as campanhas de cada card (#181): as das Produções do roteiro e do card dele, só
   * no PROMeiro; e o prazo, o id e o card da Produção do card (#222, #241; #455: o `CardDaProducao` das Produções, o card
   * compacto da coluna, com a atração pela claquete). O andamento lido (guardado por 30 s pelo trello.mjs) não
   * muda: sai uma cópia. O card sem o andamento da produção da arte (o Teable fora do ar) ganha um andamento vazio, que
   * não muda a etapa nem as datas.
   */
  function comAsCampanhasNaAgenda(dados, enviados, dosRoteiros, atracaoDaClaquete) {
    const campanhasDe = campanhas.porRoteiroECard();
    const saida = { ...dados };
    const vazio = { status: [], designers: [], entregue: false, entrega: null };
    // #455: o card da Produção vai junto (o mesmo das Produções, para o card compacto da coluna): as campanhas e as artes
    // de todos lidas de uma vez
    const daProducao = enviados.map((l) => dosRoteiros.doRoteiro(l.id));
    const ids = daProducao.filter((p) => p?.id).map((p) => p.id);
    const campanhasDaProducao = ids.length ? campanhas.porProducao() : null;
    const artesDe = ids.length ? producoes.artesDeVarias(ids) : null;
    const cards = producoes.variasNaTela(ids, atracaoDaClaquete);
    for (const [i, l] of enviados.entries()) {
      const daqui = campanhasDe(l.id, l.envio_card);
      if (daqui.length) saida[l.id] = { ...(saida[l.id] ?? vazio), campanhas: daqui };
      // o prazo da Produção do card (#222), pela ligação de sempre (o card do envio ou o Roteiro): por entrega, o card
      // que não saiu fica no dia dele
      // e o id dela (#241): o "abrir o card completo" do card resumido abre o card universal da Produção
      const producao = daProducao[i];
      if (producao?.prazoEm) saida[l.id] = { ...(saida[l.id] ?? vazio), prazo: producao.prazoEm };
      if (producao?.id) {
        const card = comAsVersoes(cards.get(producao.id), campanhasDaProducao, artesDe);
        saida[l.id] = { ...(saida[l.id] ?? vazio), producao: producao.id, ...(card ? { card } : {}) };
      }
    }
    return saida;
  }
  /** Quem cria, liga e tira Produções das campanhas (#178): o administrador, a coordenação, o designer e o redator. O
      nome de quem fez é o do cadastro de designer ou de redator ou, sem eles, o do login. */
  async function papelNasCampanhas(eu) {
    const designer = pessoas.designerDoEmail(eu.email);
    // o nome do cadastro de redator, só para o nome de quem fez (#203: o que cada um pode vem do papel)
    const redator = designer ? null : (await areas.quemE(eu.email, cadastros)).redator;
    const podeMudar = pode(eu, 'campanhas');
    return { podeMudar, quem: { email: eu.email, nome: designer?.nome || redator?.nome || eu.nome } };
  }
  // as áreas de trabalho (#101): quem é quem pelo e-mail nos cadastros
  const areas = criarAreas();
  // #281: o desfazer do cadastro de uma atração (quem cadastrou, sem a permissão de apagar) e o que ela ganhou nesse meio-tempo
  const cadastrosDesfaziveis = criarCadastrosDesfaziveis();
  // montar a pauta (#123): o papel de coordenação e o rascunho do dia, no SQLite (nada vai ao Teable)
  const escala = criarEscala(db);
  // os papéis e as pessoas do PROMeiro (#203, ADR 0009): no SQLite, independentes do Teable
  // (a chave-mestra é a do Portainer; a dos Cadastros é a mesma na partida, e os testes dão a ela)
  const papeis = criarPapeis(db, { env: () => ({ CADASTRO_ADMINS: [env.CADASTRO_ADMINS, cadastros?.chaveMestra?.()].filter(Boolean).join(',') }), relogio });
  // o cadastro das ilhas (#124), também no SQLite: a montagem da pauta é quem usa
  const ilhas = criarIlhas(db);
  // a escala da arte (#224): o padrão de cada designer e as exceções, também no SQLite
  const escalaDaArte = criarEscalaDaArte(db, { relogio });
  // o caminho do Padeiro (#137): a chave do Padeiro (só o hash), no SQLite
  const padeiros = criarPadeiros(db);
  // o projeto criado, aberto ou alterado no Padeiro (#144), no lugar do fluxo "PROMO - PROJETO" do n8n
  // #423: o designer inativo volta aos ativos no cadastro do PROMeiro
  const projetoDoPadeiro = criarProjetoDoPadeiro({ buscar: buscarNoTeable, reativar: (registro) => pessoas.mudarDesigner(env, registro, { ativo: true }) });
  // as ausências com período (#128) e as demandas para distribuir, no SQLite, junto da escala
  const ausencias = criarAusencias(db, { editores: () => armazemDosCadastros.registros('editores').map((l) => String(l.f.editor ?? '').trim()).filter(Boolean) });
  // os nomes novos da pauta (#132), pendentes nos Cadastros
  const nomesNovos = criarNomesNovos(db);
  // a coluna lateral (#126): "Para distribuir", mover a demanda e escalar quem está sem escala
  // o Produtor só mexe nas claquetes da praça dele (#212): toda gravação da coluna lateral passa pela conferência do
  // pedido de agora (pracaDoPedido, posta só em volta da chamada, que não espera nada)
  let pracaDoPedido = null;
  const escalaDaColuna = {
    ...escala,
    gravarDia: (dia, posicoes, ...resto) => (pracaDoPedido?.(dia, escala.lerDia(dia).posicoes, posicoes), escala.gravarDia(dia, posicoes, ...resto)),
    gravarDias: (dias, ...resto) => {
      for (const { dia, posicoes } of dias) pracaDoPedido?.(dia, escala.lerDia(dia).posicoes, posicoes);
      escala.gravarDias(dias, ...resto);
    },
  };
  /**
   * As claquetes de vários dias, a partir do `primeiro`: `chaveDe(texto, dia, escrita)`, a chave (chaveNoDia), e
   * `porPraca(texto, dia)`, as de uma "PRACAS", uma por card (src/modelo/pautaPorPraca.ts; [] nas outras). Uma lista de
   * Produções só para o período: montar o índice delas é o que custa.
   */
  const claquetesDosDias = (primeiro) => {
    const chaves = new Map();
    return {
      chaveDe: (texto, dia, escrita) => {
        if (!chaves.has(dia)) chaves.set(dia, chaveNoDia(producoesPerto(primeiro), dia, semPracaDaPauta, pracas));
        return chaves.get(dia)(texto, escrita);
      },
      porPraca: (texto, dia) => (dizTodas(texto) ? claquetesPorPraca(texto, dia, producoesPerto(primeiro), semPracaDaPauta, pracas) : []),
    };
  };
  const chaveNaPauta = (dia) => {
    const { chaveDe } = claquetesDosDias(dia);
    return (texto, escrita) => chaveDe(texto, dia, escrita);
  };
  const porPraca = (texto, dia) => claquetesDosDias(dia).porPraca(texto, dia);
  const distribuicao = criarDistribuicao(db, escalaDaColuna, chaveNaPauta, porPraca, (dia, posicoes, por) => gravarAsSeparadas(dia, posicoes, por));
  // o cartão da pauta no Teams (#135): nos horários da Configuração e ao republicar; o último envio fica no SQLite
  // os endereços do Teams (#388): um por cartão, guardados no PROMeiro (a TEAMS_PAUTA_URL do Portainer migra uma vez)
  const webhooksDoTeams = criarWebhooksDoTeams({ db, portainer, enviar: buscarNoTeams, relogio });
  const cartaoDoTeams = criarCartaoDoTeams({ db, escala, ilhas, valores: () => configuracao.valores(), endereco: () => webhooksDoTeams.endereco('pauta'), enviar: buscarNoTeams, relogio, comoNaTela });
  // o cartão do plantão da arte (#389): na véspera, pelo endereço do cartão do plantão, só o plantão confirmado
  const cartaoDoPlantao = criarCartaoDoPlantao({
    db,
    endereco: () => webhooksDoTeams.endereco('plantao'),
    plantao: (dia) => plantaoDaArte(dia),
    anotar: (linhas) => configuracao.anotar(linhas, { por: QUEM_ENVIA }),
    link: () => {
      const b = String(configuracao.valores().PROMEIRO_URL ?? '').trim().replace(/\/+$/, '');
      return b ? `${b}/#/semana` : '';
    },
    enviar: buscarNoTeams,
    relogio,
  });
  // o cartão da prévia de filmes (#396): a prévia nova que chega por e-mail avisa no Teams pelo endereço do cartão dos
  // filmes (no lugar do n8n), com o template do n8n
  const cartaoDosFilmes = criarCartaoDosFilmes({
    endereco: () => webhooksDoTeams.endereco('filmes'),
    link: () => linkDaAbaFilmes(env),
    anotar: (linhas, o) => configuracao.anotar(linhas, o),
    enviar: buscarNoTeams,
    relogio,
  });
  // a semana lado a lado com a planilha (#133): a foto crua das abas, que o n8n manda, no SQLite (só quando a aba muda)
  const fotosDaEdicao = criarFotosDaEdicao(db, { agora: relogio });
  // a API das Produções (#185): os pedidos com o token certo, por minuto
  const limiteDaApi = criarLimiteDePedidos({ agora: relogio });
  // a API da escala da arte (#385): os pedidos com um token certo, por minuto, à parte dos da API das Produções
  const limiteDaApiDaEscala = criarLimiteDePedidos({ agora: relogio });
  // a virada (#134): com a chave da Configuração ligada, publicar grava o dia na pauta do Teable (o vínculo de
  // cada item com o registro fica no SQLite); os editores do cadastro dão o link, e o Postgres, as linhas do dia
  const pautaNoTeable = criarPautaNoTeable(db, {
    escala,
    env: () => env,
    buscar: buscarNoTeable,
    editores: async () => {
      const lido = await cadastros.ler();
      if (!lido?.ligado) throw new Error('não li os editores do cadastro');
      return lido.editores;
    },
    // o que publicar pode apagar do dia no Teable (#199, ADR 0008): só as claquetes que a publicação põe no lugar delas
    // e as que quem monta a pauta viu e tirou; a tarefa, a claquete sem card, a info e o aviso que já estão lá ficam
    idsDoDia: async (dia, publicada, { nossos, jaGravado, mostradas }) => {
      const lido = await pauta.dia(dia);
      if (lido.origem !== 'banco') return null;
      const { chaveDe, porPraca: separar } = claquetesDosDias(dia);
      const deFora = lido.linhas.filter((l) => l.id && !nossos.has(l.id));
      const substituidas = new Set(asSubstituidas(deFora, publicada, chaveDe, separar, { soIguais: jaGravado }));
      return deFora.filter((l) => substituidas.has(l) || mostradas.has(l.id)).map((l) => l.id);
    },
  });
  /**
   * "Para escalar" (#424, src/modelo/pauta.ts paraEscalar): as Produções que entraram nos últimos dias e ainda não têm
   * dia. Tem dia a que casa com uma linha da pauta perto de hoje: o rascunho e o "Para distribuir" do Montar, os dias
   * publicados e a pauta lida (a do Teable conectado, ou a da carga inicial sem ele, a não ser nos dias em que vale o publicado).
   */
  /** `comDia`: as claquetes que têm dia, do dia da pauta em diante, e ainda estão sem editor, como as linhas da Pauta de quem a
      monta. */
  async function claquetesParaEscalar() {
    const hoje = diaEmSaoPaulo();
    const primeiro = diaVizinho(hoje, -(PARA_ESCALAR_DIAS + 7));
    const ultimo = diaVizinho(hoje, 21);
    const desde = new Date(Date.parse(`${hoje}T12:00:00Z`) - PARA_ESCALAR_DIAS * 86_400_000).toISOString();
    const ps = comAsVersoesLidas(producoes.naPauta(desde));
    const diasPublicados = escala.publicadas(primeiro, ultimo);
    const publicadas = diasPublicados.flatMap((p) => p.posicoes.flatMap((pos) => pos.demandas.map((d) => ({ dia: p.dia, texto: d.texto }))));
    // no dia em que vale o publicado, a Pauta não mostra a linha de fora que ele não tem: ela não conta como dia
    const valem = comAsQueValem(diasPublicados);
    const soPublicado = new Set(valem.filter((p) => p.vale).map((p) => p.dia));
    const textos = [...escala.demandasNoPeriodo(primeiro, ultimo), ...distribuicao.doPeriodo(primeiro, ultimo), ...publicadas];
    const dosDias = claquetesDosDias(primeiro);
    const linhas = comoLinhas(textos, dosDias.porPraca);
    let deFora = [];
    try {
      const dias = Array.from({ length: Math.round((Date.parse(ultimo) - Date.parse(primeiro)) / 86_400_000) + 1 }, (_, i) => diaVizinho(primeiro, i));
      deFora = (await pauta.dias(dias)).linhas;
      linhas.push(...separarLinhas(deFora.filter((l) => !soPublicado.has(l.dia)), dosDias.porPraca, dosDias.chaveDe));
    } catch (e) {
      // sem a pauta do Teable, vale o que o PROMeiro tem
      console.error('[pauta] o "para escalar" sem a pauta do Teable:', e instanceof Error ? e.message : e);
    }
    const comDia = producoesComDia(cruzarComAProducao(linhas, producoesPerto(primeiro), semPracaDaPauta, pracas));
    // as que já têm dia, do dia da pauta em diante, o mesmo "hoje" da tela: ele vira às 6h, e não à meia-noite
    const daPauta = diaDaPautaAgora();
    const daqui = Array.from({ length: Math.round((Date.parse(ultimo) - Date.parse(daPauta)) / 86_400_000) + 1 }, (_, i) => diaVizinho(daPauta, i));
    const adiante = new Set(daqui);
    const juntas = juntarPorPraca(deFora, valem, dosDias);
    const daquiEmDiante = comORascunhoDosDias(juntas.filter((l) => adiante.has(l.dia)), daqui, valem.filter((p) => adiante.has(p.dia)), dosDias);
    const cruzadas = cruzarNosDias(daquiEmDiante, [primeiro]);
    return {
      claquetes: claquetesParaATela(paraEscalar(ps, hoje, semPracaDaPauta, { comDia, pracas })),
      comDia: soAsQueCasam(cruzadas.filter((l) => !l.editor)).linhas.filter((l) => l.tipo === 'claquete'),
    };
  }
  /** Com a virada ligada, guarda as claquetes do Teable que quem monta a pauta vê: as que têm card, nos dias em que ele ainda
      manda. No dia que o PROMeiro já gravou, a do Teable não aparece. */
  function lembrarAsMostradas(doTeable) {
    if (!pautaNoTeable.ligada() || !doTeable.length) return;
    const dias = doTeable.map((l) => l.dia).sort();
    const gravados = pautaNoTeable.gravados(dias[0], dias.at(-1));
    const { porPraca: separar } = claquetesDosDias(dias[0]);
    pautaNoTeable.mostrou(cruzarNosDias(doTeable, dias).filter((l) => l.id && !gravados.has(l.dia) && (temLugarNaPauta(l) || separar(l.texto, l.dia).length)));
  }
  /** Os dias publicados, com a marca dos que valem por cima do Teable: os que ele já recebeu ou, sem ele (#424), todos. */
  function comAsQueValem(publicadas) {
    if (!publicadas.length) return [];
    const gravados = pautaNoTeable.gravados(publicadas[0].dia, publicadas.at(-1).dia);
    return publicadas.map((p) => (gravados.has(p.dia) || pauta.doPROMeiro ? { ...p, vale: true } : p));
  }
  /** A pauta de fora com os dias publicados (juntarAPublicada), cada "PRACAS" separada em uma claquete por card. */
  function juntarPorPraca(deFora, publicadas, dosDias) {
    const separadas = publicadas.map((p) => separada(p, dosDias));
    const publicados = separadas.flatMap((p) => p.posicoes.flatMap((x) => x.demandas.map((d) => ({ dia: p.dia, texto: d.texto }))));
    return juntarAPublicada(separarLinhas(deFora, dosDias.porPraca, dosDias.chaveDe, publicados), separadas, dosDias.chaveDe);
  }
  /** O dia com cada "PRACAS" das posições separada. */
  const separada = (dia, dosDias, naLista) => ({ ...dia, posicoes: separarPosicoes(dia.posicoes, dia.dia, dosDias.porPraca, dosDias.chaveDe, { naLista }) });
  /** A pauta destes dias como quem a monta a vê, com o que o rascunho mudou (comORascunho). */
  function comORascunhoDosDias(linhas, dias, publicadas, dosDias) {
    const publicadaDe = new Map(publicadas.map((p) => [p.dia, separada(p, dosDias)]));
    const rascunhos = dias.map((dia) => ({ dia, posicoes: separada({ dia, posicoes: escala.lerDia(dia).posicoes }, dosDias, distribuicao.paraDistribuir(dia).map((d) => d.texto)).posicoes, paraDistribuir: distribuicao.paraDistribuirPorPraca(dia), publicada: publicadaDe.get(dia) ?? null }));
    // a do Teable que voltou a valer (publicada com ele no mesmo dia, antes da virada) aparece de novo
    const levadas = escala.levadas(dias[0], dias.at(-1)).filter((x) => !publicadaNoTeable(x, publicadaDe.get(x.dia)));
    return comORascunho(linhas, rascunhos, { ondeEsta: distribuicao.ondeEsta, ehLevada: escala.ehLevada, levadas, chaveDe: dosDias.chaveDe });
  }
  /** No dia em que o Teable manda, a publicada com a mesma claquete perde para a linha dele (juntarAPublicada): a mudança
      que já foi publicada não a tira mais. A que a publicação ainda tem com o editor de antes espera a próxima. */
  function publicadaNoTeable({ demanda, editor }, publicada) {
    return !!publicada && !publicada.vale && publicada.posicoes.some((p) => nomeComparavel(p.editor) !== nomeComparavel(editor) && p.demandas.some((d) => d.id === demanda));
  }
  /** Cada Produção com as versões lidas do roteiro dela, para o código das versões (#152). */
  function comAsVersoesLidas(ps) {
    const lidas = claquetes.lidasDasProducoes(ps.map((p) => p.id));
    return ps.map((p) => (lidas.has(p.id) ? { ...p, versoesLidas: lidas.get(p.id) } : p));
  }
  /** As claquetes para escolher com a grafia da planilha da edição (#334), de onde também saem as versões, e só com o
      que a tela usa. */
  function claquetesParaATela(escolhas) {
    return escolhas.map(({ entradaEm: _e, versoesLidas, comApelido, ...c }) => {
      const planilha = planilhaDe(c.claquete);
      return { ...c, ...(versoesLidas.length ? { versoesLidas } : {}), ...(c.producoes.length > 1 ? { comApelido } : {}), ...(planilha ? { planilha } : {}) };
    });
  }
  /** As Produções que a Pauta cruza perto do dia (#96, #199): as que entraram nos 120 dias antes dele, ou depois. Os
      dias de agora e os que vêm usam a mesma lista: montar o índice dela é o que custa. */
  function producoesPerto(dia) {
    const deAgora = diaVizinho(diaEmSaoPaulo(), -28);
    return producoes.naPautaRepartida(desdeOCruzamento(dia < deAgora ? dia : deAgora));
  }
  /** O instante de 120 dias antes do dia: de quando o cruzamento da Pauta lê as Produções. */
  function desdeOCruzamento(dia) {
    return new Date(Date.parse(`${dia}T12:00:00Z`) - 120 * 86_400_000).toISOString();
  }
  /** Os textos ({ dia, texto }) como linhas da pauta, cada "PRACAS" separada. */
  function comoLinhas(textos, separar) {
    return textos.flatMap((t) => comAsDePraca(t.texto, t.dia, separar).map((claquete, i) => linhaDaPauta({ id: String(i), claquete, data: t.dia }))).filter(Boolean);
  }
  /** As linhas destes dias, seguidos, com a Produção de cada uma. */
  const cruzarNosDias = (linhas, dias) => cruzarComAProducao(linhas, producoesPerto(dias[0]), semPracaDaPauta, pracas);
  /** A chave sem a praça do fim, a mesma do cruzamento da Pauta. */
  function semPracaDaPauta(chave) {
    return chaveSemPraca(chave, pracas);
  }
  /** Estes textos como linhas da pauta do dia, pelo mesmo cruzamento da Pauta (com a claquete do roteiro, #515), na
      ordem; null no texto que não é linha (o vazio). */
  function cruzadasNoDia(textos, dia) {
    const linhas = textos.map((t, i) => linhaDaPauta({ id: String(i), claquete: String(t ?? ''), data: dia }));
    const porId = new Map(cruzarComAProducao(linhas.filter(Boolean), producoesPerto(dia), semPracaDaPauta, pracas).map((l) => [l.id, l]));
    return textos.map((_, i) => porId.get(String(i)) ?? null);
  }
  /** As posições publicadas de um dia como a Pauta as lê agora: cada "PRACAS" separada, e cada claquete com o `nome` que
      aparece na tela. */
  function comoNaTela(dia, posicoes) {
    const separadas = separarPosicoes(posicoes, dia, porPraca, chaveNaPauta(dia));
    const linhas = cruzadasNoDia(separadas.flatMap((p) => p.demandas.map((d) => d.texto)), dia);
    let i = 0;
    return separadas.map((p) => ({ ...p, demandas: p.demandas.map(({ id, texto }) => ({ id, texto, nome: linhas[i++]?.nome ?? texto })) }));
  }
  /** O texto ou, numa "PRACAS", o de cada claquete dela. */
  function comAsDePraca(texto, dia, separar = porPraca) {
    const partes = separar(texto, dia);
    return partes.length ? partes.map((p) => p.texto) : [texto];
  }
  /** A claquete com o nome do card dela no dia: a de SP termina em "SP", mesmo quando quem a mandou não escreveu. */
  function comONomeDoCard(texto, dia) {
    return cruzadasNoDia([texto], dia)[0]?.nome ?? texto;
  }
  /**
   * O nome de cada um destes textos, os do dia inteiro, com a praça do card dele ("Feira 28/12" → "Feira 28/12 SP"), só
   * dos que mudam. A linha com o card de outra praça só ganha o nome quando é, sem dúvida, a dona dele: ela não escreve
   * outra praça ("Rede"), e nenhuma outra linha da pauta quer o card, no dia (nem a que escreve igual) ou nos outros em que
   * ele cabe.
   * @param emVolta a de `emVoltaDe`; null ou undefined, a pauta em volta não foi lida: na dúvida, fica como está escrita
   */
  function nomesComAPraca(textos, dia, emVolta) {
    const unicos = [...new Set(textos)];
    const cruzadas = cruzadasNoDia(unicos, dia);
    const chaveDe = chaveNaPauta(dia);
    const vezes = new Map();
    for (const t of textos) vezes.set(t, (vezes.get(t) ?? 0) + 1);
    const cardDe = (l) => l?.producoes?.[0]?.id ?? l?.cardDeOutra;
    const semDuvida = (l) => {
      const card = cardDe(l);
      const quer = (o) => cardDe(o) === card || (o.tipo === 'claquete' && chaveDe(o.texto) === chaveDe(l.texto));
      if (cruzadas.reduce((n, o) => n + (o && quer(o) ? vezes.get(o.texto) ?? 1 : 0), 0) > 1) return false;
      const outra = (o) => quer(o) && (o.dia !== dia || chaveDe(o.texto, true) !== chaveDe(l.texto, true));
      return !!emVolta && semAPracaPadrao(lerVersoesConhecidas(l.texto, dia).semVersao, pracas) === lerVersoesConhecidas(l.texto, dia).semVersao && !emVolta.some(outra);
    };
    const vale = (l) => l?.nome && pracaNaLinha(l.semVersao, pracas) && (!comOCardDeOutraPraca(l, pracas) || semDuvida(l));
    return new Map(cruzadas.flatMap((l, i) => (vale(l) && l.nome !== unicos[i] ? [[unicos[i], l.nome]] : [])));
  }
  /**
   * As outras linhas da pauta nos dias em que cabem os cards que estas linhas pegaram de outra praça (`diasDoCard`), já
   * cruzadas, contando cada dia com rascunho como ele fica publicado: publicar não muda a resposta. A linha do Teable que
   * manda no dia continua, também no próprio dia. undefined quando nenhuma pegou, e ninguém as leu; null com a pauta fora
   * do ar.
   */
  async function emVoltaDe(dia, textos) {
    const emprestadas = cruzadasNoDia(textos, dia).filter((l) => l && comOCardDeOutraPraca(l, pracas));
    if (!emprestadas.length) return undefined;
    const pontas = emprestadas.flatMap((l) => diasDoCard(l.producoes[0]) ?? [diaVizinho(dia, -90), diaVizinho(dia, 90)]).sort();
    const dias = [pontas[0]];
    while (dias.at(-1) < pontas.at(-1)) dias.push(diaVizinho(dias.at(-1), 1));
    const { linhas, erro } = await pautaJuntaNosDias(dias);
    if (erro) return null;
    const rascunhos = [...escala.demandasNoPeriodo(dias[0], dias.at(-1)), ...distribuicao.doPeriodo(dias[0], dias.at(-1))];
    const comRascunho = new Set(rascunhos.map((t) => t.dia));
    const publicarTroca = !!pauta.doPROMeiro || pautaNoTeable.ligada();
    const ficam = linhas.filter((l) => !comRascunho.has(l.dia) || (!publicarTroca && !l.id.startsWith('promeiro:')));
    return cruzarNosDias([...ficam, ...comoLinhas(rascunhos.filter((t) => t.dia !== dia), claquetesDosDias(dia).porPraca)], [dia]);
  }
  /**
   * O dia do Montar como a Pauta o mostra: cada "PRACAS" separada em uma claquete por card, e cada claquete com o nome do
   * card dela, nas posições e em "Para distribuir".
   * @param emVolta a de `emVoltaDe`
   */
  function comAsPracas(posicoes, lista, dia, emVolta) {
    const separadas = soOGravado(separarPosicoes(posicoes, dia, porPraca, chaveNaPauta(dia), { naLista: distribuicao.paraDistribuir(dia).map((d) => d.texto) }));
    const nomes = nomesComAPraca([...separadas.flatMap((p) => p.demandas), ...lista].map((d) => d.texto), dia, emVolta);
    const comONome = (d) => (nomes.has(d.texto) ? { ...d, texto: nomes.get(d.texto) } : d);
    return { posicoes: separadas.map((p) => ({ ...p, demandas: p.demandas.map(comONome) })), lista: lista.map(comONome) };
  }
  /** A `emVoltaDe` do rascunho do dia, com as posições da foto da planilha (`outras`), se vierem. */
  function emVoltaDoRascunho(dia, outras = []) {
    return emVoltaDe(dia, [...escala.lerDia(dia).posicoes, ...outras].flatMap((p) => p.demandas).concat(distribuicao.paraDistribuir(dia)).flatMap((d) => comAsDePraca(d.texto, dia)));
  }
  /** O rascunho gravado do dia como `comAsPracas`. */
  const rascunhoComAsPracas = (dia, emVolta) => comAsPracas(escala.lerDia(dia).posicoes, distribuicao.paraDistribuirPorPraca(dia), dia, emVolta);
  /** Grava o rascunho do dia como o Montar o mostra, antes de o mudar ou publicar: publicada, a linha diz de qual card é. */
  function escreverAsPracas(dia, por, emVolta) {
    const gravadas = escala.lerDia(dia).posicoes;
    const { posicoes, lista } = rascunhoComAsPracas(dia, emVolta);
    distribuicao.escreverNaLista(dia, lista, por);
    if (posicoes.some((p, i) => p.demandas.length !== gravadas[i].demandas.length || p.demandas.some((d, k) => d.texto !== gravadas[i].demandas[k].texto))) gravarAsSeparadas(dia, posicoes, por);
  }
  /** Grava o dia em que uma "PRACAS" virou uma claquete por card. A marca e as etiquetas dela passam às que saíram dela:
      a que está escrita à parte tem as suas. */
  function gravarAsSeparadas(dia, posicoes, por) {
    const depois = new Map(posicoes.flatMap((p) => p.demandas.map((d) => [d.id, d.texto])));
    const marcadas = marcadasNoDia(dia);
    for (const { id, texto } of escala.lerDia(dia).posicoes.flatMap((p) => p.demandas)) {
      const partes = marcadas.has(chaveDaEditada(texto)) ? porPraca(texto, dia) : [];
      const dela = partes.map((p) => depois.get(`${id}${p.sufixo}`)).filter(Boolean);
      if (dela.length) levarAMarca(dia, chaveDaEditada(texto), dela.map(chaveDaEditada));
    }
    escala.gravarDia(dia, posicoes, por);
  }
  /**
   * Com que nome a marca de editada (ou as etiquetas) de uma linha está guardada, entre os `nomes` marcados no dia: o que
   * ela escreve; o da "PRACAS" de onde ela saiu; ou, se nenhuma linha do dia o escreve, o que ela tinha antes de ganhar a
   * praça do card, ou depois.
   * @param l { dia, texto, nome?, dePracas? }; escritas as claquetes do dia como estão escritas (`chaveDaEditada`)
   */
  function nomeDaMarca(l, nomes, escritas, dosDias = claquetesDosDias(l.dia)) {
    const agora = chaveDaEditada(l.texto);
    if (nomes.includes(agora)) return agora;
    return nomes.find((de) => {
      const partes = dosDias.porPraca(de, l.dia);
      if (partes.length) return !!l.dePracas && partes.some((p) => chaveDaEditada(p.texto) === agora);
      return !escritas.has(de) && (chaveDaEditada(comONomeDoCard(de, l.dia)) === agora || (!!l.nome && chaveDaEditada(l.nome) === de));
    });
  }
  /** As marcas de editada e as etiquetas dos dias, pela claquete da linha ({ dia, texto, nome?, dePracas? }), também quando
      o nome dela mudou desde que foi marcada. `linhas`, as claquetes todas destes dias ({ dia, texto }). */
  function marcasDosDias(de, ate, linhas) {
    const dosDias = claquetesDosDias(de);
    const escritas = new Map();
    const pelosNomes = (marcas) => {
      const nomesDe = new Map();
      for (const k of marcas.keys()) nomesDe.set(k.slice(0, 10), [...(nomesDe.get(k.slice(0, 10)) ?? []), k.slice(11)]);
      return (l) => {
        const nomes = nomesDe.get(l.dia);
        if (!nomes) return undefined;
        if (!escritas.has(l.dia)) escritas.set(l.dia, new Set(linhas.filter((x) => x.dia === l.dia).map((x) => chaveDaEditada(x.texto))));
        const nome = nomeDaMarca(l, nomes, escritas.get(l.dia), dosDias);
        return nome === undefined ? undefined : marcas.get(`${l.dia}|${nome}`);
      };
    };
    return { edicaoDe: pelosNomes(editadas.doPeriodo(de, ate)), etiquetasDe: pelosNomes(etiquetas.daEdicaoNoPeriodo(de, ate)) };
  }
  /** Os nomes em que o dia guarda marcas e etiquetas. */
  const marcadasNoDia = (dia) => new Set([...editadas.doPeriodo(dia, dia).keys(), ...etiquetas.daEdicaoNoPeriodo(dia, dia).keys()].map((k) => k.slice(11)));
  /** As claquetes do dia, as da pauta e as do rascunho, como `nomeDaMarca` as lê. */
  async function claquetesDoDia(dia) {
    const { linhas } = await pautaJuntaNosDias([dia]);
    // a do rascunho que a publicação tem é a mesma linha, com o nome que ela ganhou ao gravar
    const publicadas = new Set(linhas.map((l) => l.id));
    const doRascunho = separada({ dia, posicoes: escala.lerDia(dia).posicoes }, claquetesDosDias(dia))
      .posicoes.flatMap((p) => p.demandas)
      .filter((d) => !publicadas.has(`promeiro:${d.id}`))
      .map((d) => ({ dia, texto: d.texto, ...(d.deTodas ? { dePracas: true } : {}) }));
    return [...linhas.filter((l) => l.tipo === 'claquete'), ...doRascunho];
  }
  /** Antes de mudar a marca ou uma etiqueta da claquete do dia: as que estão guardadas com outro nome dela passam ao de
      agora. As da "PRACAS" passam a cada uma das claquetes que saíram dela: mudar uma não muda a outra. Devolve a claquete
      como o dia a escreve agora. */
  async function comAsMarcasNoNome(dia, claquete) {
    const marcadas = marcadasNoDia(dia);
    if (!marcadas.size) return claquete;
    const linhas = await claquetesDoDia(dia);
    const escritas = new Set(linhas.map((l) => chaveDaEditada(l.texto)));
    const nome = comONomeDoCard(claquete, dia);
    const texto = !escritas.has(chaveDaEditada(claquete)) && escritas.has(chaveDaEditada(nome)) ? nome : claquete;
    const agora = chaveDaEditada(texto);
    const daPracas = linhas.filter((l) => l.dePracas);
    const linha = { dia, texto, nome, ...(daPracas.some((l) => chaveDaEditada(l.texto) === agora) ? { dePracas: true } : {}) };
    for (const de of marcadas) {
      if (de === agora || nomeDaMarca(linha, [de], escritas) !== de) continue;
      const partes = new Set(porPraca(de, dia).map((p) => chaveDaEditada(p.texto)));
      levarAMarca(dia, de, partes.size ? [...new Set(daPracas.map((l) => chaveDaEditada(l.texto)))].filter((p) => partes.has(p)) : [agora]);
    }
    return texto;
  }
  function levarAMarca(dia, de, para) {
    editadas.levar(dia, de, para);
    etiquetas.levarNaEdicao(dia, de, para);
  }
  /** Publicado o dia, a marca e as etiquetas da linha que ganhou a praça do card passam ao nome de agora. */
  async function levarAsMarcas(dia) {
    const marcadas = marcadasNoDia(dia);
    if (!marcadas.size) return;
    const escritas = new Set((await pautaJuntaNosDias([dia])).linhas.map((l) => chaveDaEditada(l.texto)));
    for (const de of marcadas) {
      const para = porPraca(de, dia).length ? de : chaveDaEditada(comONomeDoCard(de, dia));
      if (para !== de && !escritas.has(de) && escritas.has(para)) levarAMarca(dia, de, [para]);
    }
  }
  /** Quais destes textos são claquetes que casam com uma Produção no dia (#199), pelo mesmo cruzamento da Pauta. */
  function casamNoDia(textos, dia) {
    return cruzadasNoDia(textos, dia).map((l) => !!l && temLugarNaPauta(l));
  }
  /**
   * As praças de cada claquete no dia (#212), as das Produções que casam com ela pelo mesmo cruzamento da Pauta (sem
   * as vazias): `[]` é a claquete sem Produção, ou com a Produção sem praça. Só as claquetes; o resto fica de fora.
   */
  function pracasDasClaquetes(textos, dia) {
    const unicos = [...new Set(textos.map((t) => String(t ?? '').trim()).filter(Boolean))];
    const linhas = unicos.map((t, i) => linhaDaPauta({ id: String(i), claquete: t, data: dia })).filter((l) => l?.tipo === 'claquete');
    if (!linhas.length) return new Map();
    const cruzadas = cruzarComAProducao(linhas, producoesPerto(dia), semPracaDaPauta, pracas);
    return new Map(cruzadas.map((l) => [unicos[Number(l.id)], [...new Set((l.producoes ?? []).map((p) => p.praca).filter(Boolean))].sort()]));
  }
  /** Por que a pessoa não pode mexer nestas claquetes (#212), na primeira recusada, ou null. Quem tem todas as praças
      não é conferido (nem lê as Produções). */
  function recusaNasClaquetes(eu, textos, dia) {
    if (!eu.pracas || !textos.length) return null;
    for (const [texto, pracasDela] of pracasDasClaquetes(textos, dia)) {
      const motivo = recusaDaClaquete(eu, pracasDela);
      if (motivo) return `A claquete ${texto} ${motivo}.`;
    }
    return null;
  }
  /** O lugar do pedido, { dia, editor } ('' é sem editor); undefined no inválido. */
  function lugarNaPauta(v) {
    if (typeof v?.dia !== 'string' || diaOuHoje(v.dia, '') !== v.dia || !v.dia || typeof v.editor !== 'string') return undefined;
    return { dia: v.dia, editor: v.editor.trim().slice(0, 80) };
  }
  /** A claquete está neste lugar na pauta de fora do PROMeiro (o Teable, ou a carga inicial)? No dia em que vale o
      publicado, as linhas de fora não contam. */
  async function naPautaDeFora({ dia, editor }, claquete) {
    const valeOPublicado = escala.publicadas(dia, dia).length > 0 && (pauta.doPROMeiro || pautaNoTeable.gravados(dia, dia).has(dia));
    if (valeOPublicado) return false;
    const { chaveDe, porPraca: separar } = claquetesDosDias(dia);
    const linhas = separarLinhas((await pauta.dia(dia)).linhas, separar, chaveDe);
    return linhas.some((l) => l.tipo !== 'aviso' && nomeComparavel(l.editor) === nomeComparavel(editor) && chaveDe(l.texto, dia) === chaveDe(claquete, dia));
  }
  /** Lança (403) quando, de um dia para o outro, mudou uma claquete que a pessoa não pode mexer (#212). */
  function conferirAsClaquetes(eu, dia, antes, depois) {
    const motivo = recusaNasClaquetes(eu, claquetesMexidas(antes, depois).map((c) => c.texto), dia);
    if (motivo) throw Object.assign(new Error(motivo), { status: 403 });
  }
  /** Roda a ação da coluna lateral conferindo, em cada gravação do dia, as claquetes que a pessoa mexeu (#212). */
  function naPracaDe(eu, acao) {
    pracaDoPedido = eu.pracas ? (dia, antes, depois) => conferirAsClaquetes(eu, dia, antes, depois) : null;
    try {
      return acao();
    } finally {
      pracaDoPedido = null;
    }
  }
  // o mesmo agendador leva o cartão da pauta e o do plantão (#389)
  const conferenciaDoCartao = agendar(() => (cartaoDoTeams.conferir(), cartaoDoPlantao.conferir()), 30 * 1000);
  conferenciaDoCartao?.unref?.();
  /**
   * A semeadura dos papéis (#203), uma vez só: quem o PROMeiro reconhecia antes ganha o papel de antes, pelo e-mail
   * (os administradores salvos na tela, a coordenação, os designers ativos da tabela designers e os redatores e editores
   * dos cadastros). Depois dela, o Teable não é mais lido para os papéis (ADR 0009). Com os cadastros ligados e fora do
   * ar, espera a próxima tentativa (a cada pedido, no máximo uma vez por minuto): sem eles, ninguém ganharia o seu.
   */
  let tentouSemearEm = 0;
  async function semearOsPapeis() {
    if (papeis.semeado() || Date.now() - tentouSemearEm < 60_000) return;
    tentouSemearEm = Date.now();
    try {
      const lido = cadastros.ligado ? await cadastros.ler() : { ligado: false };
      if (cadastros.ligado && !lido?.ligado) return;
      const verificacao = pessoas.guardada();
      const comEmail = (lista) => (lista ?? []).filter((c) => c?.email).map((c) => ({ email: c.email, nome: c.nome ?? '' }));
      // a coordenação marcada nos Cadastros (#123), na tabela de antes, que sai depois da semeadura
      const temCoordenacao = !!db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'coordenacao'").get();
      const coordenacao = temCoordenacao ? db.prepare('SELECT email FROM coordenacao').all().map((l) => l.email) : [];
      const contagem = papeis.semear({
        admins: administradoresSalvos(env),
        coordenacao,
        designers: comEmail((verificacao?.designers ?? []).filter((d) => d.ativo !== false)),
        redatores: comEmail(lido.redatores),
        editores: (lido.editores ?? []).filter((c) => c?.email).map((c) => ({ email: c.email, nome: c.nome ?? '', praca: c.praca ?? '' })),
        usuarios: q.todosOsUsuarios.all(),
      });
      if (!contagem) return;
      console.log(`[papéis] a semeadura deu o papel de antes a cada um: ${Object.entries(contagem).map(([p, n]) => `${n} ${p}`).join(', ') || 'ninguém'}`);
      // quem é quem fica só nos papéis: a coordenação e os administradores salvos de antes saem
      if (temCoordenacao) db.exec('DROP TABLE coordenacao');
      if (administradoresSalvos(env).length) mudarConfiguracao({ ADMINISTRADORES: null }, { por: '' });
    } catch (e) {
      console.warn(`[papéis] a semeadura fica para depois: ${e instanceof Error ? e.message : e}`);
    }
  }
  /** As pessoas fictícias da demonstração (#428), cada uma com o papel dela, na primeira subida do banco: quem já está
      nas pessoas fica como está (o administrador da demonstração pode ter mudado o papel). */
  function porAsPessoasDaDemo() {
    if (!demo) return;
    const ja = new Set(papeis.pessoas().map((p) => p.email));
    for (const p of demo.pessoas) {
      if (p.email === demo.admin) papeis.entrou(p.email, p.nome);
      else if (!ja.has(p.email)) papeis.atribuir(p.email, p.papel, demo.admin, p.nome);
    }
  }
  /** O papel e as permissões de quem pede (#203), no próprio `eu`: quem entra pela primeira vez fica registrado como
      Convidado (esperando um papel). */
  async function comPapel(eu) {
    await semeadura;
    if (!papeis.semeado()) await semearOsPapeis();
    papeis.entrou(eu.email, eu.nome);
    // #467: o nome do cadastro (Pessoas e papéis) vale mais que o do login: é o que as versões, os cursores e o criadoPor levam
    eu.nome = nomeDoUsuario.get(eu.email)?.nome || eu.nome;
    return Object.assign(eu, papeis.daPessoa(eu.email));
  }
  /* ---------- o acesso pela rede local (#213, ADR 0010) ---------- */
  // as sessões e o limite de tentativas ficam na memória: reiniciar desloga, e nada disso vai para o banco
  // na demonstração (#428), as sessões vêm de fora: continuam valendo quando ela recomeça
  const sessoes = sessoesDeFora ?? criarSessoes();
  const limite = criarLimite();
  /* A demonstração (#428, servidor/demonstracao.mjs): só com `demo` (DEMO=1). Quem pede é a pessoa fictícia da sessão
     da demonstração, e nenhum outro caminho de entrada vale (nem o Access como identidade, nem a senha da rede local,
     nem o modo de teste). O JWT do Access conferido só dispensa a senha da demonstração. */
  const acessoDaDemo = demo
    ? criarAcessoDaDemo({
        demo,
        sessoes,
        limite,
        json,
        lerCorpo,
        passouPeloAccess: async (req) => {
          const token = req.headers['cf-access-jwt-assertion'];
          return !!(token && env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD && (await validarJwt(String(token), env.ACCESS_TEAM_DOMAIN, env.ACCESS_AUD).catch(() => null)));
        },
      })
    : null;
  const senhaDe = db.prepare('SELECT senha FROM usuarios WHERE email = ?');
  const gravarSenha = db.prepare("INSERT INTO usuarios (email, nome, visto_em, senha) VALUES (?, '', '', ?) ON CONFLICT (email) DO UPDATE SET senha = excluded.senha");
  const ehAdministrador = (email) => papeis.daPessoa(email).papel.id === ADMIN;
  /** O Administrador agindo como ele mesmo: no "ver como" (#404), o que é só dele (apagar o comentário dos outros) não vale. */
  const administraDeVerdade = (eu) => !eu.verComo && ehAdministrador(eu.email);
  /** Quem vê as Pendências e as portas delas (#594, #595): a regra do modelo, com a demonstração desta instância. */
  const veAsPendenciasDe = (eu) => veAsPendencias({ administradorDeVerdade: administraDeVerdade(eu), demonstracao: !!demo });
  /**
   * O "ver como" do Administrador (#276, #404, src/modelo/verComo.ts), em todas as rotas e no tempo real: com o papel
   * pedido (o cabeçalho, ou `ver-como` na URL do WebSocket, que não leva cabeçalho), quem pede fica com as permissões
   * que tem e o papel visto também tem, nunca uma a mais; o e-mail e as praças continuam os dele (as ações ficam com o
   * nome dele). Só o Administrador (pelo papel) pede. Devolve a recusa ({ status, erro }) ou null.
   */
  function comOVerComo(eu, pedido) {
    if (!eu || typeof pedido !== 'string' || !pedido) return null;
    const visto = papelVisto(eu, pedido, papeisParaVer(papeis.papeis()));
    if ('erro' in visto) return visto;
    eu.permissoes = permissoesVistas(eu.permissoes ?? [], visto.papel.permissoes);
    eu.verComo = visto.papel.id;
    return null;
  }
  /** O "ver como" da URL do WebSocket (#404): a recusa vira a linha de status da resposta ao upgrade, ou null. */
  const verComoDoTempoReal = (eu, req) => {
    const r = comOVerComo(eu, new URL(req.url, 'http://x').searchParams.get(PARAMETRO_DO_VER_COMO));
    return r ? (r.status === 400 ? '400 Bad Request' : '403 Forbidden') : null;
  };
  /** Quem pede, com o papel. A sessão local de quem deixou de ser Administrador é fechada: volta à tela de entrar. */
  async function quemPede(req) {
    if (acessoDaDemo) {
      const pessoa = acessoDaDemo.identificar(req);
      if (!pessoa) return null;
      const { sessao, ...eu } = pessoa;
      Object.defineProperty(eu, 'sessao', { value: sessao, enumerable: false });
      return comPapel(eu);
    }
    const eu = await identificar(req, env, { teste, sessoes });
    if (!eu) return null;
    // a sessão vale enquanto a pessoa é Administrador e a senha é a mesma com que entrou
    if (eu.origem === 'senha' && (!ehAdministrador(eu.email) || senhaDe.get(eu.email)?.senha !== eu.marca)) {
      sessoes.fechar(eu.sessao);
      return null;
    }
    const sessao = eu.sessao;
    delete eu.sessao;
    delete eu.marca;
    if (sessao) Object.defineProperty(eu, 'sessao', { value: sessao, enumerable: false });
    if (eu.origem === 'senha') eu.nome = nomeDoUsuario.get(eu.email)?.nome || eu.nome;
    return comPapel(eu);
  }
  const ERRO_DO_LOGIN = 'E-mail ou senha não conferem, ou essa conta não entra pela rede local.';
  const ipDe = (req) => String(req.socket?.remoteAddress ?? '');
  /** POST /api/entrar { email, senha } e POST /api/sair. */
  async function rotaDoAcessoLocal(req, res, caminho, eu) {
    if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
    if (caminho === '/api/sair') {
      const id = sessaoDoPedido(req);
      if (id) sessoes.fechar(id);
      res.setHeader('set-cookie', cookieDaSessao(req, null));
      return json(res, 200, { ok: true });
    }
    const corpo = (await lerCorpo(req).catch(() => ({}))) ?? {};
    const email = String(corpo.email ?? '').trim().toLowerCase().slice(0, 200);
    const senha = String(corpo.senha ?? '').slice(0, 500);
    const chaves = [`ip:${ipDe(req)}`, `email:${email}`];
    const falta = limite.falta(chaves);
    if (falta > 0) {
      const s = Math.ceil(falta / 1000);
      res.setHeader('retry-after', String(s));
      return json(res, 429, { erro: `Muitas tentativas. Tente de novo em ${s > 90 ? `${Math.ceil(s / 60)} minutos` : `${s} segundos`}.`, espera: s });
    }
    await semeadura;
    // a tentativa conta antes da conta (os pedidos em paralelo não passam do limite); a certa zera
    limite.errou(chaves);
    // a conta é feita sempre (com ou sem senha guardada): a resposta e o tempo não dizem se o e-mail existe
    const confere = await confereSenha(senha, email ? senhaDe.get(email)?.senha ?? null : null);
    const guardada = email ? senhaDe.get(email)?.senha : null;
    if (!confere || !ehAdministrador(email)) {
      console.warn(`[acesso local] entrada recusada de ${ipDe(req) || 'IP desconhecido'}`);
      return json(res, 401, { erro: ERRO_DO_LOGIN });
    }
    limite.acertou(chaves);
    if (eu?.sessao) sessoes.fechar(eu.sessao);
    const id = sessoes.abrir(email, guardada);
    res.setHeader('set-cookie', cookieDaSessao(req, id, sessoes.prazo));
    console.log(`[acesso local] ${email} entrou pela rede local`);
    return json(res, 200, { ok: true });
  }
  /** A senha do próprio administrador (Configuração › Pessoas): GET se tem, PUT { atual, nova } define ou troca, DELETE apaga. */
  async function rotaDaSenha(req, res, eu) {
    const guardada = senhaDe.get(eu.email)?.senha ?? null;
    if (req.method === 'GET') return json(res, 200, { tem: !!guardada, minimo: SENHA_MINIMA });
    if (req.method !== 'PUT' && req.method !== 'DELETE') return json(res, 405, { erro: 'Método não permitido.' });
    const corpo = (await lerCorpo(req).catch(() => ({}))) ?? {};
    if (req.method === 'PUT') {
      const nova = String(corpo.nova ?? '');
      if (nova.length < SENHA_MINIMA) return json(res, 400, { erro: `A senha precisa de ${SENHA_MINIMA} caracteres ou mais.` });
      if (nova.length > 200) return json(res, 400, { erro: 'A senha passa de 200 caracteres.' });
      // trocar pede a senha atual (com o mesmo limite de tentativas do entrar)
      if (guardada) {
        const chaves = [`troca:${eu.email}`];
        if (limite.falta(chaves) > 0) return json(res, 429, { erro: 'Muitas tentativas. Espere um pouco para tentar de novo.' });
        if (!(await confereSenha(String(corpo.atual ?? ''), guardada))) {
          limite.errou(chaves);
          return json(res, 403, { erro: 'A senha atual não confere.' });
        }
        limite.acertou(chaves);
      }
      gravarSenha.run(eu.email, await hashDaSenha(nova));
    } else gravarSenha.run(eu.email, null);
    // as outras sessões desta conta saem (a desta tela fica)
    sessoes.fecharDe(eu.email, eu.sessao ?? null);
    console.log(`[acesso local] ${eu.email} ${req.method === 'PUT' ? (guardada ? 'trocou' : 'definiu') : 'apagou'} a senha da rede local`);
    return json(res, 200, { tem: req.method === 'PUT', minimo: SENHA_MINIMA });
  }
  /** Por que a pessoa não pode mexer nesta Produção pela praça (#203: a praça fica na pessoa), ou null. */
  const pracaDaProducao = db.prepare('SELECT praca FROM producoes WHERE id = ?');
  const recusaNaPraca = (eu, permissao, producao) => {
    const praca = typeof producao === 'string' ? pracaDaProducao.get(producao)?.praca : '';
    const motivo = recusaDaPraca(eu, permissao, praca);
    return motivo ? `Essa Produção é ${pracaComDe(praca)}: mexer nela é ${motivo}.` : null;
  };
  /**
   * #395: o designer do card (o nome do cadastro de designer de quem pede entre os designers da Produção) mexe em tudo o
   * que é do card, mesmo sem a permissão de atribuir arte e fora das praças dele. Responde o designer, ou null.
   */
  const designerDoCard = (eu, producao) => {
    const d = pessoas.designerDoEmail(eu.email);
    const p = d && typeof producao === 'string' && producao.trim() ? producoes.uma(producao.trim().slice(0, 100)) : null;
    return p && podeMexerNaArte({ podeAtribuir: false, voce: d.nome, designers: p.designers }) ? d : null;
  };
  /** #395: mexer no que é do card: quem atribui arte na praça da Produção, ou o designer do card. */
  const podeNoCard = (eu, producao) => (pode(eu, 'producoes') && !recusaNaPraca(eu, 'producoes', producao)) || !!designerDoCard(eu, producao);
  /** O que o Convidado recebe em toda rota que não é pública: ele só vê a tela de espera. */
  const RECUSA_DO_CONVIDADO = { erro: 'Você ainda não tem acesso ao PROMeiro: o pedido chegou ao administrador.', convidado: true };
  /** As áreas da pessoa (#101) pelas permissões do papel dela (#203): a Redator com "escrever roteiros", a Editor com
      "editar chamadas" e as três com "roteiros de todos"; a de entrada e as preferências guardadas. */
  const daPessoa = (eu) => {
    const minhas = areasDaPessoa({ admin: pode(eu, 'roteiros-de-todos'), redator: pode(eu, 'escrever'), editor: pode(eu, 'editar') });
    const prefs = preferencias.ler(eu.email);
    return { areas: minhas, area: areaDeEntrada(prefs.area, minhas), preferencias: prefs };
  };
  /** Olha a produção da arte e a tabela designers, com os módulos de agora (nunca lança: o erro vem no resultado). */
  // a última verificação desta partida (com o erro e o que não respondeu); sem nenhuma, a guardada
  let ultimaVerificacao = null;
  const ultimaDasPessoas = () => ultimaVerificacao ?? pessoas.guardada();
  const verificarPessoas = async () => {
    const r = await pessoas.verificar(trello, env);
    // #79: o Teable fora do ar fica marcado (desde quando); respondeu, volta. As Pessoas não leem o Trello (ADR 0006)
    for (const servico of ['teable'])
      if (r.falhou?.includes(servico)) fora.caiu(servico, r.motivo);
      else if (r.falhou) fora.voltou(servico);
    ultimaVerificacao = r;
    return r;
  };
  // na partida (depois de achar as tabelas) e uma vez por dia, sem depender de alguém abrir a Configuração
  // a carga inicial do cadastro do PROMeiro (#423): com o Teable conectado, uma vez, na primeira subida
  // a carga inicial da pauta (#424): com o Postgres do Teable conectado, a pauta recente vem para o PROMeiro, uma vez
  const pautaCarregada = primeiraDescoberta
    .then(() => pauta.carregar?.())
    .then((n) => n !== null && n !== undefined && console.log(`[pauta] a carga inicial trouxe ${n} linha(s) da pauta do Teable para o PROMeiro`))
    .catch((e) => console.warn(`[pauta] a carga inicial do Teable não rodou: ${e instanceof Error ? e.message : e}`));
  const cargaDosCadastros = primeiraDescoberta.then(() => cadastros.carregar?.()).catch((e) => console.warn(`[cadastros] a carga inicial do Teable não rodou: ${e instanceof Error ? e.message : e}`));
  // a carga inicial das Produções (#86): na subida, só quando não há nenhuma (depois de achar as tabelas); de novo,
  // pela rota do administrador. Quem mantém em dia é a releitura da produção da arte (logo abaixo), de minuto em minuto
  const cargaInicial = primeiraDescoberta
    .then(() => (producoes.vazia() ? producoes.carregar(trello, pracas) : null))
    .catch((e) => console.warn(`[producoes] a carga inicial não rodou: ${e instanceof Error ? e.message : e}`));
  // as novidades das Pessoas (#423) comparam com as Produções do PROMeiro: a verificação espera as duas cargas
  const primeiraVerificacao = Promise.all([cargaDosCadastros, cargaInicial]).then(() => verificarPessoas()).catch(() => null);
  // a semeadura dos papéis (#203) espera a verificação das pessoas da partida (a tabela designers guardada)
  const semeadura = primeiraVerificacao.then(() => semearOsPapeis()).then(() => porAsPessoasDaDemo());
  const verificacaoDiaria = agendar(() => verificarPessoas(), UM_DIA);
  verificacaoDiaria?.unref?.();
  /** A fila de reenvio da cópia dos cadastros (#432): o que não chegou ao Teable vai sozinho quando ele volta. */
  const reenviarOsCadastros = () =>
    geracao.cadastros.reenviar?.().catch((e) => (console.warn(`[cadastros] o reenvio da cópia não rodou: ${e instanceof Error ? e.message : e}`), geracao.cadastros.estadoDaFila?.())) ?? Promise.resolve(null);
  const reenvioDosCadastros = agendar(() => reenviarOsCadastros(), REENVIO_DOS_CADASTROS);
  reenvioDosCadastros?.unref?.();

  /* ---------- a releitura da produção da arte (ADR 0006): os eventos da Produção nascem do Teable ---------- */
  // só com o aviso do Trello desligado (TRELLO_AVISO=0, pedido explícito; #375): de minuto em minuto, as linhas que o
  // Teable mudou desde a última releitura (__last_modified_time) são comparadas com as Produções guardadas. Com o
  // aviso ligado (o padrão, #322), a releitura não roda: os eventos vêm de uma fonte só, o Trello
  let relendo = null;
  let ultimaReleitura = null;
  let cargaFeita = false;
  /** Relê as linhas mudadas desde a marca guardada (nunca antes da janela) e anota o que mudou. Sem nenhuma Produção,
      faz a carga inteira no lugar. Nunca lança. @returns { em, desde, lidas, novas, mudadas, anotados } ou null */
  function relerAProducao() {
    relendo ??= (async () => {
      // com o aviso do Trello ligado (TRELLO_AVISO), a fonte dos eventos é ele: uma fonte por vez
      if (!cargaFeita || !trello.producaoAlteradaDesde || avisoLigado(env)) return null;
      const inicio = Date.now();
      const janela = new Date(inicio - JANELA_DA_RELEITURA).toISOString();
      const guardada = copia.ler(MARCA_DA_RELEITURA)?.dados?.ate ?? null;
      const desde = guardada && guardada > janela ? guardada : janela;
      try {
        // nenhuma Produção e nenhuma carga que deu certo (a da subida falhou: o Teable estava fora): a carga inteira
        if (producoes.vazia() && !producoes.contagem().ultimaCarga) {
          const carga = await producoes.carregar(trello, pracas);
          if (carga) passarOsFogos();
          if (carga) copia.guardar(MARCA_DA_RELEITURA, { ate: new Date(inicio - MARGEM_DA_RELEITURA).toISOString() });
          return carga ? (ultimaReleitura = { em: new Date(inicio).toISOString(), desde, lidas: carga.linhas, novas: carga.novas, mudadas: carga.atualizadas, anotados: 0 }) : null;
        }
        const linhas = await trello.producaoAlteradaDesde(desde, LIMITE_DA_RELEITURA);
        if (!linhas) return null;
        const r = producoes.reler(linhas, pracas);
        passarOsFogos();
        // a próxima continua da modificação mais nova lida, com uma margem (a linha relida de novo, igual, não muda
        // nada); no limite, dela mesma, para andar
        const maisNova = linhas.reduce((m, l) => (l.modificadoEm && l.modificadoEm > m ? l.modificadoEm : m), '');
        const ate = !maisNova ? desde : linhas.length >= LIMITE_DA_RELEITURA ? maisNova : new Date(Math.max(Date.parse(desde), Date.parse(maisNova) - MARGEM_DA_RELEITURA)).toISOString();
        copia.guardar(MARCA_DA_RELEITURA, { ate });
        ultimaReleitura = { em: new Date(inicio).toISOString(), desde, ...r };
        if (r.novas || r.anotados) console.log(`[producoes] releitura do Teable: ${r.lidas} linhas mudadas, ${r.novas} Produções novas, ${r.anotados} eventos`);
        return ultimaReleitura;
      } catch (e) {
        console.warn(`[producoes] não consegui reler a produção da arte: ${e instanceof Error ? e.message : e}`);
        return null;
      }
    })().finally(() => (relendo = null));
    return relendo;
  }
  // depois da carga inicial (a releitura não cria Produção antes dela: a carga só roda com nenhuma) e de minuto em minuto
  const releituraPronta = cargaInicial.then(() => {
    cargaFeita = true;
    return relerAProducao();
  });
  const releitura = agendar(() => relerAProducao(), UM_MINUTO);
  releitura?.unref?.();

  /* ---------- o checklist do card (#255): as artes da Produção seguem o nome e a marca do Trello ---------- */
  // ao abrir o card e a cada 5 minutos, as Produções abertas com card (e as entregues há pouco), uma por vez: só leitura
  // #283: o card do filme anexado ao card da atração da sessão vira o vínculo (o pôster), na mesma leitura do card
  const filmeDoAnexo = criarFilmeDoAnexo({ producoes, trello: () => trello });
  // a mudança de arte (#338): a Produção, a linha do tempo, o nome do item no checklist e a coluna das artes do Teable
  const mudancaDeArte = criarMudancaDeArte({
    producoes,
    trello: () => trello,
    notas: notasDasAlteracoes,
    async artesNoTeable(cardId, { artes, quantidade }) {
      const tabela = trello?.config?.teable?.producao;
      if (!tabela || !trello.producaoDosCards || !trello.teableAtualizar) return 'a produção da arte não está configurada';
      const linha = ((await trello.producaoDosCards([cardId])) ?? []).find((l) => l.card === cardId);
      if (!linha) return 'fora';
      await trello.teableAtualizar(tabela, linha.registro, { artes: artes.join(' | '), artes_quantidade: quantidade });
      return '';
    },
  });
  // as leituras do card esperam a junção em andamento (#495): o checklist pela metade não vira evento do Trello
  const checklistDoCard = criarChecklistDoCard({ producoes, trello: () => trello, anexados: filmeDoAnexo.ligar, mudanca: mudancaDeArte, juncao: { emCurso: (id) => juntarCards.emCurso(id), parada: (id) => juntarCards.parada(id), vez: (id) => juntarCards.vez(id) } });
  /** O texto do Roteiro mudou (#338): as Produções dele recebem a mudança de arte na hora, com quem mudou. */
  const textoMudou = (roteiroId, quem) => {
    for (const pid of producoes.idsDoRoteiro(roteiroId)) void checklistDoCard.sincronizar(pid, { quem: quem ? { email: quem.email, nome: quem.nome || quem.email } : null, soTexto: true });
  };
  // apagar no card aberto (#297): o Trello espera o desfazer; o que esperava numa queda do servidor volta a esperar
  // a lixeira das Duplicadas: depois do desfazer, o acervo passa para a que fica e o card sai do Trello (a linha, o n8n tira)
  const linhaDoTeable = () => {
    const t = geracao.trello?.config?.teable;
    return {
      pode: !!(t?.url && t.token && t.producao && geracao.trello.apagarLinhaDaProducao),
      apagarLinha: (registro) => geracao.trello.apagarLinhaDaProducao(registro),
      religarAcervo: ({ de, para }) => geracao.acervo?.religar?.({ de, para }) ?? [],
    };
  };
  const apagarDoCard = criarApagarDoCard({ producoes, copia: copiaDoCard, teable: linhaDoTeable, prazoMs: esperaDoApagar });
  apagarDoCard.retomar();
  // juntar cards (#495): o Trello tudo ou nada, antes do PROMeiro; o desfazer volta os dois
  const juntarCards = criarJuntarCards({
    db,
    producoes,
    anexos,
    notas: notasDasAlteracoes,
    conversa: { ...conversaDoCard, mudou: (ids) => ids.forEach((id) => void cache.publicar(FILA, { tipo: 'comentarios', id: `card:${id}`, por: '' }).catch(() => {})) },
    trello: () => trello,
    pracas: () => pracas,
    designers: () => pessoas.designersAtivos(),
    depois: sincronizarAutomaticas,
    marcasDe: (id) => {
      const artes = artesDaCopia(id, producoes.naJanela(id));
      const marcadas = (marca, semMarca) => Object.fromEntries(artes.filter((a) => a[marca] > semMarca).map((a) => [chaveDeArte(a.nome), a[marca]]));
      return { fogo: marcadas('fogo', 1), ia: marcadas('ia', 0) };
    },
    noRoteiro: {
      marcada: (roteiro, marca, chave) => MARCAS_NO_ROTEIRO[marca].marcada(fogoNoRoteiro(roteiro, chave, { gravar: false, marca })?.antes),
      desmarcar: (roteiro, marca, chave) => fogoNoRoteiro(roteiro, chave, { nivel: marca === 'ia' ? 0 : 1, marca }),
    },
    noTeable: { atracoes: () => atracoesDoCadastro(), ligar: (card, mudanca) => projetoDoPadeiro.ligarAAtracao(env, trello, card, mudanca) },
    tela: {
      pode: (eu) => pode(eu, 'producoes'),
      recusaNaPraca: (eu, id) => recusaNaPraca(eu, 'producoes', id),
      // a regra do prazo do card aberto (#222): a permissão na praça dele, ou quem criou a Produção
      podePrazo: (eu, id) => {
        const p = producoes.umaNaTela(id, () => '');
        return !!p && (pode(eu, 'prazo', p.praca) || p.criadaPor === eu.email.trim().toLowerCase());
      },
      porDe: (eu) => porDe(eu),
      async leitura() {
        const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
        return { atracaoDaClaquete: (claquete) => atracaoPelaClaquete(claquete, programas, pracas), keysDe: (atracao) => programas.find((p) => p.nome === atracao)?.chaves ?? [] };
      },
      apelidoDe: (id) => claquetes.roteiroDaProducao(id).apelido,
      claqueteDe: (id) => claquetes.claqueteDaProducao(id),
      umCard: (card) => comAsVersoes(card),
      cards: (cards) => comAsVersoesDeTodos(cards),
      pessoas: pessoasDosCards,
      mudou: () => avisarAsTelas(),
    },
  });
  void juntarCards.retomar();
  const retomadaDoJuntar = agendar(() => juntarCards.retomar(), UM_MINUTO);
  retomadaDoJuntar?.unref?.();
  /** Quem fez, como o Registro e o apagar guardam: o nome de designer, se a pessoa é uma. */
  const porDe = (eu) => ({ email: eu.email, nome: pessoas.designerDoEmail(eu.email)?.nome || eu.nome || eu.email });
  /** O Sem cadastro (a Configuração › Atrações e a aba Atrações das Pendências, servidor/sem-cadastro.mjs). */
  const lerSemCadastro = criarSemCadastro({
    claquetesDaFila: (desde) => q.claquetesDaFila.all(desde).map((l) => ({ claquete: String(l.claquete ?? ''), em: String(l.em ?? '') })),
    claquetesDaProducao: async (dias) => (await trello.claquetesRecentes?.(dias)) ?? [],
    programas: async () => (await vocabulario.ler()).programas ?? [],
    ignoradas: () => new Set(q.ignoradas.all().map((l) => l.key)),
    pracas,
  });
  const leituraDasPendencias = criarPendencias({
    db,
    casosDasDuplicadas: async () => (geracao.duplicadas.ligado ? geracao.duplicadas.casosPendentes() : null),
    cardParaRecriar: copiaDoCard.cardParaRecriar,
    // a lixeira das Duplicadas confere no Trello o card que sai e o que fica (#604)
    cardNoTrello: async (card) => (geracao.trello?.ligado && geracao.trello.cardNoTrello ? geracao.trello.cardNoTrello(card) : null),
    producoes,
    apagarDoCard,
    juntarCards,
    // #597: as Produções sem atração, com a atração lida como na tela; ligar é a rota do card aberto
    atracaoDaClaquete: atracaoDaClaqueteAgora,
    ligarAtracao: (corpo, quem) => ligarAtracaoNaProducao(corpo, quem),
    cadastrouAgora: (nome, email) => cadastrosDesfaziveis.cadastrouAgora(nome, email),
    // #598: o redator das Produções sem redator vai para o Roteiro ligado, como a revisão grava
    metaDoRoteiro,
    roteiroMudou: (id, quem) => {
      if (!q.um.get(id)?.escrito) avisarFila('alterado', id, quem);
      avisarAsTelas();
    },
    veAsPendencias: veAsPendenciasDe,
    porDe,
    relogio,
    pessoas: pessoasDosCards,
    atracoes: { cadastros: () => cadastros, semCadastro: async () => (await lerSemCadastro()).keys, pracas: () => pracas },
  });
  const leituraDosChecklists = agendar(() => releituraPronta.then(() => checklistDoCard.releitura()), 5 * UM_MINUTO);
  leituraDosChecklists?.unref?.();

  /* ---------- os cards de filme (#239): o PROMeiro grava a Produção de cada card de filme do Trello ---------- */
  // os cards de filme não entram na produção da arte (ADR 0001), e o n8n só registrava lá a claquete das atrações com
  // filmes: o card de filme em produção não aparecia nas Produções. O PROMeiro lê a lista dos filmes (a exceção do ADR
  // 0006, o andamento dos cards de filme) a cada 5 minutos e grava a Produção de cada card de filme ativo, sem
  // duplicar a que a produção da arte já tem. Nada muda no Trello nem no Teable
  let lendoOsFilmes = null;
  let ultimaDosFilmes = null;
  /** Lê os cards de filme e grava as Produções deles. Nunca lança. @returns { em, lidos, novas, mudadas, anotados } ou null */
  function lerOsCardsDeFilme() {
    lendoOsFilmes ??= (async () => {
      if (!trello.cardsDeFilme) return null;
      const quando = new Date().toISOString();
      try {
        const cfg = trello.config ?? {};
        const saidas = [...pracas.map((p) => p.saida), cfg.entregues].filter(Boolean);
        // #365: card de filme é o que tem a etiqueta dos Filmes, em qualquer lista (o que já saiu para uma saída e é
        // Produção vem pelo id, abaixo)
        const lidos = await trello.cardsDeFilme((card) => !saidas.includes(String(card.idList ?? '')) && cardDeFilmePelaPraca(card, pracas));
        if (!lidos) return null;
        const regras = {
          lista: cfg.filmes?.lista ?? '',
          saidas,
          campoPraca: cfg.campos?.praca ?? '',
          pracaDosFilmes: cfg.filmes?.praca ?? '',
          campoPrioridade: cfg.campos?.prioridade ?? '',
          prioridadeAlta: cfg.prioridadeAlta ?? '',
          pracas,
          designerDoMembro: (() => {
            const porMembro = new Map(pessoas.designersAtivos().filter((d) => d.membro).map((d) => [d.membro, d.nome]));
            return (m) => porMembro.get(m) ?? null;
          })(),
          hoje: new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10),
        };
        const naLista = new Set(lidos.cards.map((c) => String(c.id)));
        // as Produções de filme que saíram da lista (entregues, devolvidas a uma praça, arquivadas): lidas uma a uma
        const desde = new Date(Date.now() - DIAS_DO_ENTREGUE * 86_400_000).toISOString();
        const sairam = await trello.cardsDeFilmePorId(producoes.cardsDeFilmeAbertos(desde).filter((id) => !naLista.has(id)));
        const itens = [...lidos.cards, ...sairam].map((card) => {
          const exibicao = exibicaoDoCard(card, lidos.exibicoes, lidos.filmes);
          // #365: a etiqueta posta depois converte a Produção comum do card em card de filme
          return { producao: producaoDoCardDeFilme(card, exibicao, regras), criar: cardDeFilmeEntra(card, exibicao, regras), deFilme: cardDeFilmePelaPraca(card, pracas) };
        });
        const r = producoes.dosCardsDeFilme(itens, quando);
        if (r.novas || r.anotados) console.log(`[producoes] cards de filme: ${r.lidos} lidos, ${r.novas} Produções novas, ${r.anotados} eventos`);
        return (ultimaDosFilmes = { em: quando, ...r });
      } catch (e) {
        console.warn(`[producoes] não consegui ler os cards de filme: ${e instanceof Error ? e.message : e}`);
        return null;
      }
    })().finally(() => (lendoOsFilmes = null));
    return lendoOsFilmes;
  }
  /** A leitura dos cards de filme está ligada: o Trello e a lista dos filmes configurados (a leitura lê o quadro, #365). */
  const podeLerOsFilmes = () => !!(trello.cardsDeFilme && trello.config?.chave && trello.config?.token && trello.config?.filmes?.lista);
  /** #355: a leitura dos cards de filme agora (o card de filme novo do aviso); com uma em curso, outra logo depois. */
  let filmesDeNovo = null;
  function lerOsCardsDeFilmeAgora() {
    if (!lendoOsFilmes) return lerOsCardsDeFilme();
    filmesDeNovo ??= lendoOsFilmes.then(() => {
      filmesDeNovo = null;
      return lerOsCardsDeFilme();
    });
    return filmesDeNovo;
  }
  // depois da primeira releitura (a carga do Teable vem antes: o card que ela tem não duplica) e a cada 5 minutos
  const cardsDeFilmeProntos = releituraPronta.then(() => primeiraVerificacao).then(() => lerOsCardsDeFilme());
  const leituraDosFilmes = agendar(() => lerOsCardsDeFilme(), 5 * UM_MINUTO);
  // #312: os filmes que já existem ganham as pastas na tabela dos filmes, uma vez (com o Teable fora, na próxima partida)
  const pastasDosFilmesProntas = primeiraDescoberta
    .then(() => pastasDosFilmes.preencherUmaVez())
    .then((n) => n && console.log(`[filmes] ${n} filmes ganharam o Projeto e o Output na tabela dos filmes (#312)`))
    .catch((e) => console.warn(`[filmes] não preenchi as pastas dos filmes: ${e instanceof Error ? e.message : e}`))
    // #315: com os campos do espelho ligados, todos os filmes vão ao Teable uma vez (com o Teable fora, na próxima)
    .then(() => espelhoDosFilmes.espelharTodosSePreciso());
  leituraDosFilmes?.unref?.();

  /* ---------- o aviso do Trello (#87): o webhook do quadro e a fila do que chegou ---------- */
  let garantindo = null;
  let faltasAvisadas = '';
  /** Confere o webhook do PROMeiro no quadro (registra, liga de novo, tira o do quadro antigo). Nunca lança. */
  function garantirOAviso() {
    garantindo ??= (async () => {
      // ligado por padrão (#375): só com TRELLO_AVISO=0 nenhum webhook é registrado nem conferido
      if (!avisoLigado(env)) {
        if (faltasAvisadas !== 'desligado') console.log('[aviso do trello] desligado (TRELLO_AVISO=0): os eventos vêm da releitura do Teable');
        faltasAvisadas = 'desligado';
        return null;
      }
      const faltam = faltasDoAviso(env);
      if (faltam.length) {
        // o log diz o que falta uma vez (e de novo se mudar), não a cada hora
        if (faltam.join() !== faltasAvisadas) console.log(`[aviso do trello] ligado, sem o webhook: falta ${faltam.join(', ')}`);
        faltasAvisadas = faltam.join();
        return null;
      }
      faltasAvisadas = '';
      try {
        const r = await garantirWebhook(trello.webhooks, { callbackURL: enderecoDoAviso(env), quadro: listasDoQuadro(env).quadro });
        if (r.feito !== 'existe') console.log(`[aviso do trello] webhook do quadro ${r.feito === 'criado' ? 'registrado' : 'ligado de novo'}`);
        return r;
      } catch (e) {
        console.warn(`[aviso do trello] não consegui conferir o webhook: ${e instanceof Error ? e.message : e}`);
        return null;
      }
    })().finally(() => (garantindo = null));
    return garantindo;
  }
  /**
   * O membro do Trello dono do token (#399): quase tudo o que acontece no quadro é automação e chega no nome dele, e a
   * linha do tempo mostra "automação do Trello" (src/modelo/autoriaDoTrello.ts). Vale o TRELLO_MEMBRO_DO_TOKEN da
   * configuração; sem ele, o próprio token diz (members/me), na subida (depois do webhook) e quando o token troca. Sem o Trello, ou com ele
   * fora, fica sem: os nomes aparecem como vieram (salvo a automação). Nunca lança.
   */
  let descobrindoOMembro = null;
  function descobrirOMembroDoToken() {
    descobrindoOMembro = (async () => {
      const token = String(env.TRELLO_TOKEN ?? '');
      const configurado = membroDoTokenDaConfiguracao(env);
      if (configurado) return void (membroDoToken = { token, id: configurado });
      if (membroDoToken.token === token && membroDoToken.id) return;
      membroDoToken = { token, id: null };
      // sem o aviso do Trello (ou sem o quadro), nenhuma ação do quadro chega: nada a perguntar
      if (!avisoLigado(env) || !listasDoQuadro(env).quadro || !trello.config?.chave || !trello.config?.token || !trello.ler) return;
      try {
        const eu = await trello.ler('/members/me', { fields: 'id' });
        const id = typeof eu?.id === 'string' ? eu.id.trim().slice(0, 100) : '';
        if (id && String(env.TRELLO_TOKEN ?? '') === token) membroDoToken = { token, id };
      } catch (e) {
        console.warn(`[aviso do trello] não consegui saber o membro do token: ${e instanceof Error ? e.message : e}`);
      }
    })();
    return descobrindoOMembro;
  }
  let esperaDoWebhook = null;
  const avisoPronto = new Promise((ok) => {
    esperaDoWebhook = setTimeout(() => void garantirOAviso().then(ok), esperaDoAviso);
    esperaDoWebhook.unref?.();
  });
  // depois do webhook, como a recuperação: na subida, o próprio token diz quem é o dono (#399)
  const membroDoTokenPronto = avisoPronto.then(() => descobrirOMembroDoToken());
  // os avisos aceitos (e o que a recuperação leu) são processados um de cada vez, na ordem em que chegaram
  let filaDosAvisos = Promise.resolve();
  const naFilaDosAvisos = (f) => (filaDosAvisos = filaDosAvisos.then(f));

  /* ---------- o que a tradução lê do quadro (#88): as listas, os campos ligados e os designers ---------- */
  // os campos personalizados do quadro lidos por último (o nome de cada opção); sem eles, os nomes de fábrica
  let camposDoQuadro = [];
  const quadroDeAgora = () => quadroDoAviso(env, { camposDoQuadro, designers: pessoas.guardada()?.designers ?? [] });

  /* ---------- o aviso em dia com as Produções (#322): a leitura do card e as telas avisadas ---------- */
  /**
   * As ações do Trello (do aviso ao vivo ou da recuperação) nas Produções, pela tradução do aviso. O que a ação não traz
   * inteiro (o checklist mudado, o card novo, o card do filme anexado) pede uma leitura do card, na fila dos avisos. As
   * telas abertas são avisadas quando alguma Produção mudou. Corre dentro da fila dos avisos.
   * @returns { anotados, repetidos, ignorados }
   */
  async function aplicarAsAcoes(acoes, doQuadro, pracasDeAgora, { criar, tempos: t = null, chegou = null }) {
    // #495: o eco do que a junção em andamento escreve no Trello espera ela gravar no PROMeiro
    await juntarCards.emCurso();
    // #608: o que uma junção escreveu no Trello, ainda voltando ou já desfeita, não muda os cards: nem o eco do próprio
    // PROMeiro, nem o arquivamento, que chega atrasado e tiraria o card da tela sem o conteúdo no outro
    const daJuncao = (a, ev) =>
      juntarCards.voltando(ev.cardId) ? ev.tipo === 'arquivada' || !membroDoToken.id || ecoDoPROMeiro(a) : ev.tipo === 'arquivada' && juntarCards.arquivouAtrasado(ev.cardId, ev.quando);
    const eventos = acoes.flatMap((a) => eventosDoAviso(a, doQuadro).filter((ev) => !daJuncao(a, ev)));
    // #355: o card novo que é card de filme (pela regra das praças) nasce já como card de filme, pela leitura dos cards
    // de filme (as regras dele), agora: o "criada" do aviso não faz a Produção comum
    const deFilme = await cardsNovosDeFilme(eventos, criar, pracasDeAgora);
    const pode = (ev) => (typeof criar === 'function' ? criar(ev) : criar);
    const r = producoes.anotar(eventos, pracasDeAgora, { criar: deFilme.size ? (ev) => !deFilme.has(ev.cardId) && pode(ev) : criar });
    t?.marcar('anotar');
    let artesNaHora = 0;
    for (const acao of acoes) {
      const leitura = leituraDoAviso(acao, doQuadro);
      if (leitura && !deFilme.has(leitura.cardId)) artesNaHora += await lerOCardDepois(acao, leitura, chegou);
    }
    if (artesNaHora) t?.marcar('artes');
    // #365: a etiqueta dos Filmes posta depois num card que é Produção comum: a leitura dos cards de filme a converte
    const virou = podeLerOsFilmes() && eventos.some((ev) => ev.tipo === 'etiqueta' && ev.depois && cardDeFilmePelaPraca({ labels: [{ name: ev.campo }] }, pracasDeAgora) && producoes.doAviso({ card: ev.cardId })?.daPrevia === false);
    if (deFilme.size || virou) lerOsCardsDeFilmeAgora();
    if (r.anotados || artesNaHora) avisarAsTelas(t);
    return { ...r, avisou: !!(t && (r.anotados || artesNaHora)) };
  }
  /**
   * #355: os cards novos destas ações que seriam Produção nova (o "criada" que cria, sem Produção do card) e que são
   * cards de filme pela regra das praças (o nome e as etiquetas, lidos do card: a ação de criar não traz as etiquetas).
   * O card que não dá para ler segue como antes (a Produção comum). Nunca lança.
   */
  async function cardsNovosDeFilme(eventos, criar, pracasDeAgora) {
    const deFilme = new Set();
    if (!trello.ler || !podeLerOsFilmes()) return deFilme;
    const novos = [...new Set(eventos.filter((ev) => ev.tipo === 'criada' && (typeof criar === 'function' ? criar(ev) : criar) && !producoes.doAviso({ card: ev.cardId })).map((ev) => ev.cardId))];
    for (const cardId of novos) {
      try {
        const lido = await trello.ler(`/cards/${encodeURIComponent(cardId)}`, { fields: 'name,labels' });
        if (lido && typeof lido === 'object' && cardDeFilmePelaPraca(lido, pracasDeAgora)) deFilme.add(cardId);
      } catch (e) {
        console.warn(`[aviso do trello] não li o card novo ${String(cardId).slice(0, 40)}: ${e instanceof Error ? e.message : e}`);
      }
    }
    return deFilme;
  }
  // as leituras pedidas e ainda não feitas, por card: os avisos seguidos do mesmo card (os itens do checklist que o envio
  // cria um a um) viram uma leitura só
  const leiturasPedidas = new Map();
  // #499: as conferências marcadas para daqui a pouco (a espera junta os avisos seguidos; a leitura velha relê depois)
  const conferenciasMarcadas = new Set();
  /** Põe a leitura do card na fila dos avisos daqui a `ms` (0: já). */
  function lerOCardEm(cardId, ms) {
    if (!ms) return void naFilaDosAvisos(() => lerOCard(cardId));
    let espera = null;
    const marcada = new Promise((ok) => {
      espera = setTimeout(() => {
        conferenciasMarcadas.delete(marcada);
        const pedida = leiturasPedidas.get(cardId);
        if (pedida?.espera === espera) pedida.espera = null;
        ok(naFilaDosAvisos(() => lerOCard(cardId)));
      }, ms);
      espera.unref?.();
    });
    conferenciasMarcadas.add(marcada);
    return espera;
  }
  /**
   * #499: a ação do item do checklist que o próprio PROMeiro fez (o eco do espelho: o membro do token, sem app de
   * automação) não vai direto às artes: o PROMeiro já tem a mudança, e o eco atrasado (depois de um desfazer) a desfaria.
   * Fica para a leitura do card, como antes.
   */
  const ecoDoPROMeiro = (acao) => !!membroDoToken.id && String(acao?.idMemberCreator ?? acao?.memberCreator?.id ?? '') === membroDoToken.id && !acao?.appCreator;
  /**
   * Pede a leitura do card depois da ação. #499: a ação do item do checklist (o novo, o renomeado, o apagado) vai direto
   * às artes (checklistDoCard.pelasAcoes), e a leitura do card vira a conferência, daqui a ESPERA_DA_CONFERENCIA_MS (os
   * avisos seguidos do mesmo card se juntam nela). @returns quantas mudanças nas artes valeram na hora
   */
  async function lerOCardDepois(acao, { cardId, checklist, cardNovo, anexados, grade = false, anexoTirado = null }, chegou = null) {
    let pedida = leiturasPedidas.get(cardId);
    // #347: a ação do checklist traz a hora e o membro do Trello da mudança do item
    const doItem = checklist && acao?.data?.checkItem ? [acao] : [];
    if (pedida) {
      pedida.checklist ||= checklist;
      pedida.acoes.push(...doItem);
      // a releitura da leitura velha não aceita por cima das ações novas: elas também esperam a leitura que as mostre
      if (doItem.length) pedida.relida = false;
      pedida.cardNovo ??= cardNovo ? acao : null;
      for (const a of anexados) pedida.anexados.add(a);
      pedida.grade ||= grade;
      if (anexoTirado) pedida.tirados = [...(pedida.tirados ?? []), ...anexoTirado];
    } else {
      // #499: a leitura conta desde o primeiro aviso que a pediu
      pedida = { checklist, cardNovo: cardNovo ? acao : null, anexados: new Set(anexados), grade, tirados: anexoTirado ? [...anexoTirado] : null, acoes: doItem, chegou, depois: [], soNaHora: true, espera: null, nova: true };
      leiturasPedidas.set(cardId, pedida);
    }
    // #499: o item do checklist direto nas artes, sem esperar a leitura do card
    let n = 0;
    const naHora = doItem.length && !cardNovo && !ecoDoPROMeiro(acao) ? producoes.doAviso({ card: cardId }) : null;
    const feito = naHora ? await checklistDoCard.pelasAcoes(naHora.id, doItem) : null;
    if (feito) {
      n = feito.n;
      pedida.depois.push(feito.depois);
    } else pedida.soNaHora = false;
    // a leitura: já, como antes; ou, quando tudo o que ela traria já foi direto às artes, a conferência daqui a pouco
    const so = pedida.soNaHora && !pedida.cardNovo && !pedida.anexados.size && !pedida.grade && !pedida.tirados;
    if (pedida.nova) {
      pedida.nova = false;
      pedida.espera = lerOCardEm(cardId, so ? esperaDaConferencia : 0) ?? null;
    } else if (!so && pedida.espera) {
      // o que não foi direto não espera a conferência
      clearTimeout(pedida.espera);
      pedida.espera = null;
      lerOCardEm(cardId, 0);
    }
    return n;
  }
  /** A leitura pedida do card: o card novo inteiro, o filme anexado, o checklist. Nunca lança. */
  async function lerOCard(cardId) {
    const pedida = leiturasPedidas.get(cardId);
    // a leitura já feita (a conferência marcada que foi adiantada) não lê de novo
    if (!pedida || pedida.espera) return;
    leiturasPedidas.delete(cardId);
    const p = pedida ? producoes.doAviso({ card: cardId }) : null;
    if (!p) return;
    let mudou = false;
    // #499: o tempo da leitura pedida pelo aviso, desde o primeiro aviso até o "mudou"
    const t = tempos.comecar(pedida.relida ? 'conferência do card (de novo)' : 'leitura do card pelo aviso', pedida.chegou);
    t.marcar('espera');
    try {
      // #499: o que as ações já puseram nas artes vai ao Trello (os irmãos do renomeado) e ao Teable
      for (const depois of pedida.depois) await t.medir('teable', depois());
      if (pedida.cardNovo) mudou = (await t.medir('card novo', completarOCardNovo(pedida.cardNovo, cardId))) || mudou;
      if (pedida.anexados.size) mudou = (await t.medir('filme', filmeDoAnexo.ligar(p.id, [...pedida.anexados]))) || mudou;
      if (pedida.checklist) {
        const n = await checklistDoCard.sincronizar(p.id, { forcar: true, acoes: pedida.acoes, tempos: t, aceitarVelha: !!pedida.relida });
        // #499: o item novo do checklist não vira evento (nada no log dos avisos); aqui fica a prova de que o aviso chegou e foi lido
        console.log(`[aviso do trello] checklist lido por ${pedida.acoes.length} aviso(s) de item: ${n === null ? 'não leu' : n === LEITURA_VELHA ? 'o Trello ainda não mostra as ações (relê daqui a pouco)' : `${n} mudança(s) nas artes`}`);
        // #499: a leitura que ainda não mostra as ações do aviso relê uma vez, daqui a pouco (aí, o Trello de agora vale)
        if (n === LEITURA_VELHA && !leiturasPedidas.has(cardId)) {
          leiturasPedidas.set(cardId, { checklist: true, cardNovo: null, anexados: new Set(), grade: false, tirados: null, acoes: pedida.acoes, chegou: pedida.chegou, depois: [], soNaHora: false, espera: null, nova: false, relida: true });
          leiturasPedidas.get(cardId).espera = lerOCardEm(cardId, releituraDaVelha);
        }
        mudou = (typeof n === 'number' && n > 0) || mudou;
      }
      // #324: o anexo tirado (o pôster do filme sai) e o filme pela grade (o card novo, o nome mudado); o anexo manda
      if (pedida.tirados) mudou = (await filmeDoAnexo.anexoTirado(p.id, pedida.tirados)) || mudou;
      if (pedida.grade) mudou = (await filmeDoAnexo.pelaGrade(p.id)) || mudou;
    } catch (e) {
      console.warn(`[aviso do trello] não li o card ${String(cardId).slice(0, 40)}: ${e instanceof Error ? e.message : e}`);
    }
    if (mudou) avisarAsTelas(t);
    else t.fim('nada mudou');
  }
  /**
   * O card novo nasce com etiquetas e membros que não vêm em ação nenhuma (o envio põe as etiquetas na criação): lidos
   * do card, viram as mesmas ações do Trello (pôr a etiqueta, entrar o membro), com o id da criação, e passam pela mesma
   * tradução. @returns se alguma Produção mudou
   */
  async function completarOCardNovo(criacao, cardId) {
    if (!trello.ler || !trello.config?.chave || !trello.config?.token) return false;
    const lido = await trello.ler(`/cards/${encodeURIComponent(cardId)}`, { fields: 'labels,idMembers', members: 'true', member_fields: 'fullName,username' });
    if (!lido || typeof lido !== 'object') return false;
    const comum = { date: criacao.date, idMemberCreator: criacao.idMemberCreator, memberCreator: criacao.memberCreator };
    const dados = { board: criacao.data?.board, card: { id: cardId } };
    const membros = (Array.isArray(lido.members) ? lido.members : []).filter((m) => m?.id && (!Array.isArray(lido.idMembers) || lido.idMembers.includes(m.id)));
    const acoes = [
      ...(Array.isArray(lido.labels) ? lido.labels : []).filter((e) => e?.id).map((e) => ({ ...comum, id: `${criacao.id}:etiqueta:${e.id}`, type: 'addLabelToCard', data: { ...dados, label: { id: e.id, name: e.name, color: e.color } } })),
      ...membros.map((m) => ({ ...comum, id: `${criacao.id}:membro:${m.id}`, type: 'addMemberToCard', data: { ...dados, idMember: m.id, member: { id: m.id, name: m.fullName || m.username } } })),
    ];
    return acoes.length ? producoes.anotar(acoes.flatMap((a) => eventosDoAviso(a, quadroDeAgora())), pracas, { criar: false }).anotados > 0 : false;
  }
  // as telas abertas releem quando o aviso mudou alguma Produção (#344: o canal único "mudou", servidor/mudancas.mjs,
  // que pega a mudança de qualquer origem; aqui, só não espera a próxima olhada)
  let avisoDasTelas = null;
  // #499: as medidas que fecham quando o "mudou" sai
  const medidasDoMudou = [];
  function avisarAsTelas(medida = null) {
    if (medida) medidasDoMudou.push(medida);
    if (avisoDasTelas) return;
    avisoDasTelas = setTimeout(() => {
      avisoDasTelas = null;
      olharAsMudancas();
      for (const m of medidasDoMudou.splice(0)) {
        m.marcar('mudou');
        m.fim();
      }
    }, 0);
    avisoDasTelas.unref?.();
  }

  /** #354: a recuperação cria a Produção do card do PROMeiro e a do card criado numa lista de entrada. */
  const criarNaRecuperacao = (ev) => ev.depois === 'entrada' || producoes.doEnvio(ev.cardId);
  /**
   * #354: a Produção do card que o envio acabou de criar, na hora (sem esperar o aviso nem o Teable), pela mesma
   * tradução do aviso: a criação do card como o Trello a avisaria (o nome, a lista), com a praça do envio. O aviso do
   * card, quando chegar, só confirma. Sem o quadro configurado, nada (como o aviso). @returns se criou
   */
  function producaoDoEnvio(card, praca) {
    const doQuadro = quadroDeAgora();
    const criacao = { id: `envio:${card.id}`, type: 'createCard', date: new Date().toISOString(), data: { board: { id: doQuadro.quadro }, card: { id: card.id, name: card.nome }, list: { id: card.lista } } };
    const eventos = eventosDoAviso(criacao, doQuadro).map((ev) => (ev.tipo === 'criada' && praca ? { ...ev, praca } : ev));
    const r = producoes.anotar(eventos, pracas, { criar: true });
    if (r.anotados) avisarAsTelas();
    return r.anotados > 0;
  }

  /* ---------- recuperar o que faltou (#88): as ações do quadro desde o último evento ---------- */
  const limites = { ...RECUPERACAO, ...limitesDaRecuperacao };
  // desde quando ler: na subida, o evento mais novo guardado (antes de chegar qualquer aviso novo); depois, o começo
  // da última recuperação que deu certo, com uma margem. Nunca antes da janela (limites.dias)
  let desdeAMarca = producoes.ultimoEvento();
  const MARGEM = 5 * 60 * 1000;
  let recuperando = null;
  let ultimaRecuperacao = null;
  /**
   * Lê as ações do quadro desde a marca (só os tipos que a tradução lê, paginando até o limite) e anota pela mesma
   * tradução do aviso, na fila dos avisos: o id da ação não repete, então o que já chegou pelo aviso não duplica.
   * #354: cria a Produção do card que faltou só quando ele é do PROMeiro (o envio guardado aponta para ele) ou foi
   * criado numa lista de entrada que o aviso conhece (a mesma tradução: o "criada" na Entrada); os outros cards novos
   * do quadro (muito card avulso) continuam fora.
   * Nunca lança. @returns { desde, lidas, paginas, noLimite, anotados, repetidos, ignorados } ou null (sem o Trello)
   */
  function recuperarOQueFaltou() {
    recuperando ??= (async () => {
      const quadro = listasDoQuadro(env).quadro;
      if (!avisoLigado(env)) return null;
      if (!quadro || !trello.config?.chave || !trello.config?.token || !trello.ler) return null;
      const inicio = Date.now();
      const janela = new Date(inicio - limites.dias * UM_DIA).toISOString();
      const desde = desdeAMarca && desdeAMarca > janela ? desdeAMarca : janela;
      try {
        // os nomes das opções dos campos (prioridade, complexidade, praça): sem o quadro, ficam os de antes
        const campos = await Promise.resolve(trello.ler(`/boards/${encodeURIComponent(quadro)}/customFields`)).catch(() => null);
        if (Array.isArray(campos)) camposDoQuadro = campos;
        const { acoes, paginas, noLimite } = await acoesDesde(trello, { quadro, desde, porPagina: limites.porPagina, paginas: limites.paginas });
        const doQuadro = quadroDeAgora();
        const pracasDeAgora = pracas;
        const r = await naFilaDosAvisos(() => aplicarAsAcoes(acoes, doQuadro, pracasDeAgora, { criar: criarNaRecuperacao }));
        desdeAMarca = new Date(inicio - MARGEM).toISOString();
        ultimaRecuperacao = { em: new Date(inicio).toISOString(), desde, lidas: acoes.length, paginas, noLimite, ...r };
        if (r.anotados || noLimite) console.log(`[aviso do trello] recuperei ${r.anotados} eventos de ${acoes.length} ações desde ${desde}${noLimite ? ` (parei no limite de ${paginas} páginas: as mais velhas ficaram de fora)` : ''}`);
        return ultimaRecuperacao;
      } catch (e) {
        console.warn(`[aviso do trello] não consegui recuperar as ações do quadro: ${e instanceof Error ? e.message : e}`);
        return null;
      }
    })().finally(() => (recuperando = null));
    return recuperando;
  }
  // na subida (depois do webhook, da carga inicial e das Pessoas) e de hora em hora, junto da conferência do webhook
  const recuperacaoPronta = Promise.all([avisoPronto, cargaInicial, primeiraVerificacao]).then(() => recuperarOQueFaltou());
  const conferenciaDoAviso = agendar(() => garantirOAviso().then(() => recuperarOQueFaltou()), UMA_HORA);
  conferenciaDoAviso?.unref?.();
  /**
   * A rota do aviso (pública: a única fora do Cloudflare Access). HEAD responde 200 (o Trello confere o endereço
   * assim); POST só com a assinatura certa, e responde 200 antes de processar.
   */
  async function rotaDoAviso(req, res) {
    // desligado (TRELLO_AVISO=0, pedido explícito; #375): a rota não existe
    if (!avisoLigado(env)) {
      req.resume();
      return json(res, 404, { erro: 'Não encontrado.' });
    }
    if (req.method === 'HEAD') {
      res.writeHead(200, { 'cache-control': 'no-store' });
      return res.end();
    }
    if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
    const segredo = segredoDoAviso(env);
    const callbackURL = enderecoDoAviso(env);
    const corpo = await lerCorpoDoAviso(req);
    if (!segredo || !callbackURL) return json(res, 503, { erro: 'O aviso do Trello não está configurado.' });
    if (!assinaturaConfere(corpo, req.headers['x-trello-webhook'], segredo, callbackURL)) {
      console.warn('[aviso do trello] aviso recusado: assinatura ausente ou errada');
      return json(res, 401, { erro: 'Assinatura inválida.' });
    }
    json(res, 200, { ok: true });
    // #499: o tempo do aviso, desde a chegada até o "mudou" sair para as telas
    const chegou = tempos.agora();
    // a configuração de quando chegou: o quadro (listas, campos, designers) e as praças
    const doQuadro = quadroDeAgora();
    const pracasDeAgora = pracas;
    naFilaDosAvisos(async () => {
      let acao = null;
      try {
        acao = JSON.parse(corpo.toString('utf8'))?.action ?? null;
        const t = tempos.comecar(`aviso ${String(acao?.type ?? '?').slice(0, 40)}`, chegou);
        t.marcar('fila');
        const r = await aplicarAsAcoes([acao], doQuadro, pracasDeAgora, { criar: true, tempos: t, chegou });
        // sem o "mudou" agora, a medida fecha aqui; com ele, quando ele sai (avisarAsTelas)
        if (!r.avisou) t.fim();
        if (r.anotados || r.ignorados) console.log(`[aviso do trello] ${String(acao?.type ?? '?').slice(0, 40)}: ${r.anotados} anotados, ${r.repetidos} repetidos, ${r.ignorados} fora do domínio`);
      } catch (e) {
        // só o tipo e o id da ação: o corpo não vai para o log
        console.warn(`[aviso do trello] não processei ${String(acao?.type ?? 'o aviso').slice(0, 40)} ${String(acao?.id ?? '').slice(0, 40)}: ${e instanceof Error ? e.message : e}`);
      }
    });
  }
  async function aposentar(velha, filmesVelho) {
    if (velha.emCurso) await new Promise((ok) => (velha.drenou = ok));
    await Promise.all([
      filmesVelho?.fechar(),
      // o módulo pronto que veio de fora é o mesmo nas duas gerações: esse fica aberto
      ...RECRIADOS.filter((n) => velha[n] !== geracao[n]).map((n) => velha[n]?.parar?.()),
    ]);
  }
  const q = {
    lista: db.prepare(
      `SELECT id, dono_email, dono_nome, publico, meta, n_artes, versoes_lidas, atualizado_em, revisado_email, revisado_nome, escrito, escrito_de, criado_em,
              EXISTS (SELECT 1 FROM compartilhamentos c WHERE c.roteiro_id = roteiros.id) AS compartilhado,
              EXISTS (SELECT 1 FROM compartilhamentos c WHERE c.roteiro_id = roteiros.id AND c.email = ?) AS convidado,
              COALESCE((SELECT pode_editar FROM compartilhamentos c WHERE c.roteiro_id = roteiros.id AND c.email = ?), 0) AS pode_editar,
              e.estado AS envio_estado, e.card_id AS envio_card, e.url AS envio_url, e.erro AS envio_erro, e.em AS envio_em, e.por_nome AS envio_por, e.no_meio AS envio_no_meio,
              EXISTS (SELECT 1 FROM originais o WHERE o.roteiro_id = roteiros.id) AS tem_original
       FROM roteiros LEFT JOIN envios e ON e.roteiro_id = roteiros.id
       WHERE dono_email = ? OR publico = 1 OR id IN (SELECT roteiro_id FROM compartilhamentos WHERE email = ?)
       ORDER BY atualizado_em DESC LIMIT 2000`,
    ),
    listaTudo: db.prepare(
      `SELECT id, dono_email, dono_nome, publico, meta, n_artes, versoes_lidas, atualizado_em, revisado_email, revisado_nome, escrito, escrito_de, criado_em,
              EXISTS (SELECT 1 FROM compartilhamentos c WHERE c.roteiro_id = roteiros.id) AS compartilhado,
              EXISTS (SELECT 1 FROM compartilhamentos c WHERE c.roteiro_id = roteiros.id AND c.email = ?) AS convidado,
              COALESCE((SELECT pode_editar FROM compartilhamentos c WHERE c.roteiro_id = roteiros.id AND c.email = ?), 0) AS pode_editar,
              e.estado AS envio_estado, e.card_id AS envio_card, e.url AS envio_url, e.erro AS envio_erro, e.em AS envio_em, e.por_nome AS envio_por, e.no_meio AS envio_no_meio,
              EXISTS (SELECT 1 FROM originais o WHERE o.roteiro_id = roteiros.id) AS tem_original
       FROM roteiros LEFT JOIN envios e ON e.roteiro_id = roteiros.id
       ORDER BY atualizado_em DESC LIMIT 2000`,
    ),
    original: db.prepare('SELECT nome, tipo, dados, texto FROM originais WHERE roteiro_id = ?'),
    guardarTextoOriginal: db.prepare('UPDATE originais SET texto = ? WHERE roteiro_id = ?'),
    guardarOriginal: db.prepare('INSERT OR REPLACE INTO originais (roteiro_id, nome, tipo, dados, em) VALUES (?, ?, ?, ?, ?)'),
    infoOriginal: db.prepare('SELECT nome, tipo, length(dados) AS tamanho, em FROM originais WHERE roteiro_id = ?'),
    envio: db.prepare('SELECT estado, card_id, url, erro, avisos, em, por_email, por_nome, no_meio FROM envios WHERE roteiro_id = ?'),
    // o ciclo do roteiro (#102): quando o roteiro chegou à fila
    chegou: db.prepare('SELECT criado_em FROM roteiros WHERE id = ?'),
    guardarArtesNovas: db.prepare('UPDATE envios SET artes_novas = ?, atracao = ?, exibicao = ?, acervo_em = NULL WHERE roteiro_id = ?'),
    paraOAcervo: db.prepare(
      `SELECT e.roteiro_id, e.card_id, e.artes_novas, e.atracao, e.exibicao, json_extract(r.meta, '$.claquete') AS claquete
       FROM envios e LEFT JOIN roteiros r ON r.id = e.roteiro_id
       WHERE e.estado = 'enviado' AND e.artes_novas IS NOT NULL AND e.acervo_em IS NULL AND e.card_id IS NOT NULL`,
    ),
    noAcervo: db.prepare('UPDATE envios SET acervo_em = ?, atracao = ? WHERE roteiro_id = ?'),
    enviosNoMeio: db.prepare(`SELECT * FROM envios WHERE estado = 'enviando' OR (no_meio IS NOT NULL AND estado <> '${ENVIO_HERDADO}')`),
    marcarNoMeio: db.prepare('UPDATE envios SET no_meio = ? WHERE roteiro_id = ?'),
    marcarEnvio: db.prepare('INSERT OR REPLACE INTO envios (roteiro_id, estado, card_id, url, erro, avisos, em, por_email, por_nome) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    // as da fila, das mais novas para as mais velhas (a contagem das claquetes que mudariam de praça, #73)
    claquetesRecentesDaFila: db.prepare("SELECT json_extract(meta, '$.claquete') AS claquete FROM roteiros WHERE atualizado_em >= ? AND escrito IS NULL ORDER BY atualizado_em DESC, rowid DESC"),
    claquetesDaFila: db.prepare("SELECT json_extract(meta, '$.claquete') AS claquete, atualizado_em AS em FROM roteiros WHERE atualizado_em >= ? AND escrito IS NULL"),
    ignoradas: db.prepare('SELECT key FROM keys_ignoradas'),
    filmeNoAcervo: db.prepare('SELECT 1 FROM filmes_no_acervo WHERE card = ?'),
    filmeFoiAoAcervo: db.prepare('INSERT OR IGNORE INTO filmes_no_acervo (card, em) VALUES (?, ?)'),
    ignorar: db.prepare('INSERT OR REPLACE INTO keys_ignoradas (key, por, em) VALUES (?, ?, ?)'),
    designorar: db.prepare('DELETE FROM keys_ignoradas WHERE key = ?'),
    escritoDe: db.prepare('SELECT escrito_de FROM roteiros WHERE id = ?'),
    um: db.prepare('SELECT id, dono_email, dono_nome, publico, meta, doc, n_artes, revisao, origem, escrito, escrito_de, criado_em, atualizado_em, revisado_email, revisado_nome, ydoc IS NOT NULL AS tem_ydoc FROM roteiros WHERE id = ?'),
    // o Roteiro que começa a ser escrito no PROMeiro (#189): visível para a equipe e sendo escrito
    inserirEscrito: db.prepare(
      `INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, n_artes, revisao, origem, escrito, criado_em, atualizado_em)
       VALUES (?, ?, ?, 1, ?, ?, ?, 1, ?, 'sendo-escrito', ?, ?)`,
    ),
    ydoc: db.prepare('SELECT ydoc FROM roteiros WHERE id = ?'),
    salvarYdoc: db.prepare('UPDATE roteiros SET ydoc = ? WHERE id = ?'),
    conteudo: db.prepare('UPDATE roteiros SET meta = ?, doc = ?, n_artes = ?, atualizado_em = ? WHERE id = ?'),
    // o fogo da arte pela janela do After (#147): só a meta muda
    soMeta: db.prepare('UPDATE roteiros SET meta = ?, atualizado_em = ? WHERE id = ?'),
    // a marca na Produção já Entregue não muda a data do Roteiro (a ordem da Fila e o que conta os recentes dela)
    soMetaSemData: db.prepare('UPDATE roteiros SET meta = ? WHERE id = ?'),
    revisou: db.prepare('UPDATE roteiros SET revisado_email = ?, revisado_nome = ? WHERE id = ?'),
    versoesLidas: db.prepare('UPDATE roteiros SET versoes_lidas = ? WHERE id = ?'),
    limparYdoc: db.prepare('UPDATE roteiros SET ydoc = NULL WHERE id = ?'),
    inserir: db.prepare(
      `INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, n_artes, revisao, origem, criado_em, atualizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ),
    atualizar: db.prepare('UPDATE roteiros SET publico = ?, meta = ?, doc = ?, n_artes = ?, revisao = ?, atualizado_em = ? WHERE id = ?'),
    apagar: db.prepare('DELETE FROM roteiros WHERE id = ?'),
    gravarLapide: db.prepare('INSERT OR REPLACE INTO apagados (id, claquete, por_nome, por_email, em, publico, leitores, sucessao) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    lapide: db.prepare('SELECT claquete, por_nome, por_email, em, publico, leitores, sucessao FROM apagados WHERE id = ?'),
    vivosDesde: db.prepare("SELECT id, json_extract(meta, '$.claquete') AS claquete FROM roteiros WHERE atualizado_em >= ? AND escrito IS NULL ORDER BY atualizado_em DESC"),
    // a última do texto de agora: o que ficou para trás não conta
    ultimaVersao: db.prepare(`SELECT criado_em, meta, doc FROM versoes WHERE roteiro_id = ? AND motivo <> '${NA_ANTERIOR}' ORDER BY n DESC LIMIT 1`),
    proximoN: db.prepare('SELECT COALESCE(MAX(n), 0) + 1 AS n FROM versoes WHERE roteiro_id = ?'),
    // o que alguém escreveu na versão que saiu do lugar
    oQueFicouDa: db.prepare('SELECT n, por_email, aba, meta, doc FROM versoes WHERE roteiro_id = ? AND origem = ? ORDER BY n'),
    guardarOQueFicou: db.prepare('INSERT INTO versoes (roteiro_id, n, criado_em, por_email, por_nome, motivo, meta, doc, origem, aba) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    levarOQueFicou: db.prepare(`INSERT INTO versoes (roteiro_id, n, criado_em, por_email, por_nome, motivo, meta, doc, origem, aba)
      SELECT ?, ? - 1 + ROW_NUMBER() OVER (ORDER BY n), criado_em, por_email, por_nome, motivo, meta, doc, origem, aba FROM versoes WHERE roteiro_id = ? AND motivo = ?`),
    trocaSeguinte: db.prepare('SELECT MIN(n) AS n FROM versoes WHERE roteiro_id = ? AND motivo = ? AND n > ?'),
    primeiraDaTroca: db.prepare(`SELECT meta, doc FROM versoes WHERE roteiro_id = ? AND n >= ? AND n < ? AND motivo <> '${NA_ANTERIOR}' ORDER BY n LIMIT 1`),
    ultimaDaTroca: db.prepare(`SELECT meta, doc FROM versoes WHERE roteiro_id = ? AND n >= ? AND n < ? AND motivo <> '${NA_ANTERIOR}' ORDER BY n DESC LIMIT 1`),
    ficouNoLugarDe: db.prepare('UPDATE roteiros SET no_lugar_de = ? WHERE id = ?'),
    substitutaDe: db.prepare('SELECT id FROM roteiros WHERE no_lugar_de = ?'),
    trocarVersao: db.prepare('UPDATE versoes SET criado_em = ?, meta = ?, doc = ? WHERE roteiro_id = ? AND n = ?'),
    // o roteiro como foi importado: é dele que sai o PDF do card (a revisão não entra no anexo)
    trocaDo: db.prepare('SELECT MAX(n) AS n FROM versoes WHERE roteiro_id = ? AND motivo = ?'),
    trocaSemNumero: db.prepare('SELECT MAX(n) AS n FROM versoes WHERE roteiro_id = ? AND motivo = ? AND antes_do_numero = 1 AND criado_em <= ?'),
    primeiraVersao: db.prepare('SELECT meta, doc FROM versoes WHERE roteiro_id = ? ORDER BY n ASC LIMIT 1'),
    novaVersao: db.prepare('INSERT INTO versoes (roteiro_id, n, criado_em, por_email, por_nome, motivo, meta, doc) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    // as últimas 200 (e a de antes delas), em ordem crescente (#401: a lista compara o texto de cada uma com o da anterior)
    // (#506: sem o JSON: o texto de cada uma é lembrado, `textoDasVersoes`, e o JSON só é lido na primeira vez)
    versoesParaALista: db.prepare('SELECT * FROM (SELECT n, criado_em, por_email, por_nome, motivo FROM versoes WHERE roteiro_id = ? ORDER BY n DESC LIMIT 201) ORDER BY n ASC'),
    versao: db.prepare('SELECT * FROM versoes WHERE roteiro_id = ? AND n = ?'),
    // o Enviar (#194): a cópia do último envio na fila, as fotos dos envios e o escrito que passa a enviado
    copiaDoEscrito: db.prepare('SELECT id, meta, doc FROM roteiros WHERE escrito_de = ? ORDER BY criado_em DESC LIMIT 1'),
    inserirCopia: db.prepare(
      `INSERT INTO roteiros (id, dono_email, dono_nome, publico, meta, doc, n_artes, revisao, origem, escrito_de, criado_em, atualizado_em)
       VALUES (?, ?, ?, 1, ?, ?, ?, 1, ?, ?, ?, ?)`,
    ),
    // a edição pela Pauta (#197): o texto do último envio, a foto dele
    ultimaFotoDoEscrito: db.prepare("SELECT n, criado_em, por_email, por_nome, motivo, meta, doc FROM versoes WHERE roteiro_id = ? AND (motivo = 'enviado' OR motivo LIKE 'enviado: %') ORDER BY n DESC LIMIT 1"),
    fotosDoEscrito: db.prepare("SELECT n, criado_em, por_email, por_nome, motivo, meta FROM versoes WHERE roteiro_id = ? AND (motivo = 'enviado' OR motivo LIKE 'enviado: %') ORDER BY n DESC LIMIT 200"),
    marcarEnviado: db.prepare("UPDATE roteiros SET escrito = 'enviado', meta = ?, atualizado_em = ? WHERE id = ?"),
    verUsuario: db.prepare(
      `INSERT INTO usuarios (email, nome, visto_em) VALUES (?, ?, ?)
       ON CONFLICT (email) DO UPDATE SET nome = CASE WHEN nome = '' THEN excluded.nome ELSE nome END, visto_em = excluded.visto_em`,
    ),
    // quem já entrou (o adicionado antes de entrar, #203, tem visto_em vazio)
    usuarios: db.prepare("SELECT email, nome FROM usuarios WHERE email <> ? AND visto_em <> '' ORDER BY nome COLLATE NOCASE LIMIT 1000"),
    todosOsUsuarios: db.prepare("SELECT email, nome FROM usuarios WHERE visto_em <> '' ORDER BY nome COLLATE NOCASE LIMIT 1000"),
    cores: db.prepare("SELECT email, cor FROM usuarios WHERE cor IS NOT NULL AND cor <> '' LIMIT 2000"),
    mudarCor: db.prepare('UPDATE usuarios SET cor = ? WHERE email = ?'),
    tourDe: db.prepare('SELECT tour_revisao_em FROM usuarios WHERE email = ?'),
    viuTour: db.prepare('UPDATE usuarios SET tour_revisao_em = ? WHERE email = ?'),
    toursDasTelasDe: db.prepare('SELECT tours_das_telas FROM usuarios WHERE email = ?'),
    viuToursDasTelas: db.prepare('UPDATE usuarios SET tours_das_telas = ? WHERE email = ?'),
    compartilhadoCom: db.prepare('SELECT email, pode_editar FROM compartilhamentos WHERE roteiro_id = ? ORDER BY email'),
    temAcesso: db.prepare('SELECT pode_editar FROM compartilhamentos WHERE roteiro_id = ? AND email = ?'),
    limparCompartilhamento: db.prepare('DELETE FROM compartilhamentos WHERE roteiro_id = ?'),
    compartilhar: db.prepare('INSERT OR REPLACE INTO compartilhamentos (roteiro_id, email, pode_editar) VALUES (?, ?, ?)'),
  };

  // Por enquanto a ferramenta é da Arte: todo mundo que entra vê e edita todos os roteiros.
  // ACESSO=privado volta ao modelo em que cada um só vê os seus e os que recebeu.
  const aberto = env.ACESSO !== 'privado';

  /** Quem tem "escrever nos roteiros da equipe" (#203; antes, a coordenação e o administrador) escreve no Roteiro escrito
      no PROMeiro que vê (#189). Quem não tem papel (a pessoa citada num comentário) não. */
  const coordenaOuAdministra = (eu) => pode(eu, 'escrever-da-equipe');
  /** Quem aprova roteiros (#425) lê o escrito que já foi mandado para aprovação, também o fechado. */
  const aprovaEste = (eu, id, estados = null) => pode(eu, 'aprovar-roteiro') && !!(estados ? estados[id] : aprovacao.deUm(id));

  /** O que esta pessoa pode fazer com o roteiro: o dono tudo; quem recebeu, ler ou editar; os demais, ler se for de todos.
      O Roteiro escrito no PROMeiro (#189) segue a regra dele (regraDoEscrito), sempre, também com o servidor aberto. */
  const acesso = (id, eu) => {
    const linha = q.um.get(id);
    if (!linha) return { linha: null, meu: false, editar: false, ler: false };
    const meu = linha.dono_email === eu.email;
    const parte = meu ? null : q.temAcesso.get(id, eu.email);
    if (linha.escrito) {
      const r = regraDoEscrito({ autor: meu, convite: parte ? (parte.pode_editar ? 'escrever' : 'ler') : null, visivel: !!linha.publico, coordenaOuAdministra: coordenaOuAdministra(eu), aprovaEsteRoteiro: aprovaEste(eu, id) });
      return { linha, meu, editar: r.escrever, ler: r.ler };
    }
    // revisar o roteiro da fila pede a permissão (#203); quem não tem lê o que leria
    const podia = aberto || meu || !!parte?.pode_editar;
    const editar = podia && pode(eu, 'revisar');
    return { linha, meu, editar, ler: podia || !!parte || !!linha.publico };
  };
  // as miniaturas dos Arquivos da escrita (21/12/2026): a migração das antigas e o envio
  const miniaturas = criarMiniaturasDoApp({ db, Y, idValido: ID_VALIDO, anexos, acesso, lerBinario, criarLimite: (porMinuto) => criarLimiteDePedidos({ porMinuto, agora: relogio }) });

  /** As linhas dos roteiros que esta pessoa vê: a fila (sem o roteiro sendo escrito, #189) ou os escritos no PROMeiro
      que a regra do escrito deixa ler. */
  const linhasPara = (eu, { escritos = false } = {}) => {
    const todas = escritos || aberto ? q.listaTudo.all(eu.email, eu.email) : q.lista.all(eu.email, eu.email, eu.email, eu.email);
    // o escrito não entra na fila, nem depois do Enviar: quem está nela é a cópia do último envio (#194)
    if (!escritos) return todas.filter((l) => !l.escrito);
    const forte = coordenaOuAdministra(eu);
    const estados = aprovacao.estados();
    return todas.filter((l) => l.escrito && regraDoEscrito({ ...conviteDaLinha(l, eu, forte), aprovaEsteRoteiro: aprovaEste(eu, l.id, estados) }).ler);
  };
  /** O que a regra do escrito lê de uma linha da lista (o convite de ler ou de escrever, pela linha). */
  const conviteDaLinha = (l, eu, forte) => ({
    autor: l.dono_email === eu.email,
    convite: l.dono_email === eu.email || !l.convidado ? null : l.pode_editar ? 'escrever' : 'ler',
    visivel: !!l.publico,
    coordenaOuAdministra: forte,
  });

  /** O `ler` do `acesso`, pela linha (com `convidado` e `pode_editar` de quem pede), sem outra consulta por roteiro: os
      estados da aprovação são lidos uma vez. */
  const leDaLinha = (eu) => {
    const forte = coordenaOuAdministra(eu);
    const estados = aprovacao.estados();
    return (l) => (l.escrito ? regraDoEscrito({ ...conviteDaLinha(l, eu, forte), aprovaEsteRoteiro: aprovaEste(eu, l.id, estados) }).ler : aberto || l.dono_email === eu.email || !!l.convidado || !!l.publico);
  };

  /** Os roteiros que esta pessoa vê, como a fila os recebe (o mesmo para "meus roteiros", #101). Com `escritos`, os
      Roteiros escritos no PROMeiro que ela lê (#189), no mesmo formato, com o estado e se ela escreve neles. Com
      `soSemCard`, só os que ainda não foram ao Trello (o que a Fila conta sai deles). */
  const resumosPara = (eu, { escritos = false, soSemCard = false } = {}) => {
    // cada roteiro na Claquete dele (#492) antes de ler os apelidos
    claquetes.acertar();
    const forte = escritos ? coordenaOuAdministra(eu) : false;
    // os avisos de comentário ainda não vistos (#192): a bolinha na lista de "Roteiros"
    const avisos = escritos ? comentarios.naoVistos(eu.email) : {};
    // a aprovação dos escritos (#425): o estado na lista (a bolinha do "para aprovar" e do "para corrigir")
    // #645: o que espera o prazo do desfazer aparece como sendo mandado
    const esperando = envioSegurado.todos();
    const estadosDaAprovacao = escritos ? aprovacao.estados() : {};
    // #266: o Novo roteiro em branco (sem título e sem texto) não entra nas listas até a pessoa escrever; quem o
    // começou o tem aberto na folha, e ele some sozinho quando ela sai
    const emBrancoAinda = (l) => l.escrito === 'sendo-escrito' && !tituloLimpo(JSON.parse(l.meta)?.titulo) && emBranco(JSON.parse(l.meta), JSON.parse(q.um.get(l.id)?.doc ?? 'null'));
    const etapaDaProducaoHerdada = (l) => {
      const etapa = producoes.doRoteiro({ roteiro: l.id, card: l.envio_card })?.etapa;
      return ['entrada', 'produzindo', 'entregue'].includes(etapa) ? { etapaDaProducao: etapa } : {};
    };
    const temCard = (l) => l.envio_estado === 'enviado' || l.envio_estado === 'duplicado';
    return linhasPara(eu, { escritos }).filter((l) => (!escritos || !emBrancoAinda(l)) && !(soSemCard && temCard(l))).map((l) => {
      const meta = JSON.parse(l.meta);
      const lidas = l.versoes_lidas ? JSON.parse(l.versoes_lidas) : [];
      const planilha = planilhaDe(String(meta?.claquete ?? ''));
      return {
        id: l.id, meta: metaSemAsMiniaturas(meta), nArtes: l.n_artes, versoesLidas: lidas, atualizadoEm: l.atualizado_em,
        ...(planilha ? { planilha } : {}),
        // as versões da chamada do card da agenda (#121), prontas: as à mão (#152) ou o código do apelido, as da
        // planilha da edição (#334) ou as do roteiro
        versoesDaChamada: (() => {
          // o apelido pela Claquete do roteiro (#492)
          const a = claquetes.doRoteiro(l.id);
          return versoesDaChamada({ lidas, claquete: String(meta?.claquete ?? ''), planilha, apelido: a.apelido, mao: a.mao, dia: String(meta?.dataExibicao ?? '') });
        })(),
        dono: { nome: nomeDoUsuario.get(l.dono_email)?.nome || l.dono_nome, email: l.dono_email }, publico: !!l.publico, meu: l.dono_email === eu.email,
        compartilhado: !!l.compartilhado,
        podeEditar: l.escrito ? regraDoEscrito(conviteDaLinha(l, eu, forte)).escrever : (aberto || l.dono_email === eu.email || !!l.pode_editar) && pode(eu, 'revisar'),
        ...(l.escrito ? { escrito: l.escrito, criadoEm: l.criado_em, convidado: l.dono_email !== eu.email && !!l.convidado, ...(avisos[l.id] ? { avisos: avisos[l.id] } : {}), ...(estadosDaAprovacao[l.id] ? { aprovacao: estadosDaAprovacao[l.id] } : {}) } : {}),
        // o roteiro da fila que saiu do Enviar (#194): o escrito de onde veio ("escrito no PROMeiro")
        ...(l.escrito_de ? { escritoDe: l.escrito_de } : {}),
        revisadoPor: l.revisado_email ? { nome: l.revisado_nome, email: l.revisado_email } : null,
        ...(esperando.has(l.id) ? { trello: { estado: 'enviando', ...esperando.get(l.id) } } : l.envio_estado ? { trello: { estado: l.envio_estado, card: l.envio_card || undefined, url: l.envio_url ?? undefined, erro: l.envio_erro ?? undefined, em: l.envio_em, por: l.envio_por ?? undefined, ...(l.envio_no_meio && l.envio_estado === ENVIO_HERDADO ? { incompleto: true } : {}) } } : {}),
        // #571: a etapa da Produção que a cópia herdou e que espera a revisão: entregue, a Fila não a conta mais
        ...(l.envio_estado === ENVIO_HERDADO ? etapaDaProducaoHerdada(l) : {}),
        temOriginal: !!l.tem_original,
        ...(aberto && !l.escrito ? { aberto: true } : {}),
      };
    });
  };

  /* ---------- edição simultânea ---------- */

  const salas = new Map(); // id → { doc, presenca, conexoes: Map<ws, { eu, editar, clientes:Set }>, gravar }
  /* Montar a pauta: duas pessoas ao mesmo tempo (#131). A sala de colaboração de um dia de montar a pauta é a mesma do
     editor de roteiros, com o id `montar-AAAA-MM-DD`: só a coordenação entra, a presença (quem está e em que campo) é
     repassada como no editor, e nada dela é guardado (o dia fica no SQLite da escala). O documento compartilhado só
     leva o aviso de que o dia mudou: `dia.versao`, a versão de montar a pauta, que só cresce; quem está na sala lê o
     dia de novo e junta com o que tem (src/modelo/juntarODia.ts). */
  const SALA_DO_DIA = /^montar-(\d{4}-\d{2}-\d{2})$/;
  // começa da hora da partida, para não voltar depois de reiniciar
  let versaoDoMontar = Date.now();
  /** Algum dia de montar a pauta mudou: a versão cresce e as salas abertas dos dias ficam sabendo (devolve a nova). */
  function mudouOMontar() {
    versaoDoMontar++;
    for (const [id, sala] of salas) if (SALA_DO_DIA.test(id)) sala.doc.getMap('dia').set('versao', versaoDoMontar);
    return versaoDoMontar;
  }
  // id → { ate, aba }: a aba que abriu primeiro preenche o documento compartilhado. A vez é da aba (o cabeçalho
  // x-aba-do-editor), não da leitura: o modo estrito do React e o recarregar leem duas vezes na mesma aba, e a segunda
  // leitura, a que fica com a folha, esperava 20 s a vez que a primeira reservou e largou (#183)
  const reservas = new Map();

  const enviar = (ws, encoder) => {
    if (ws.readyState === 1) ws.send(cod.toUint8Array(encoder), { binary: true });
  };
  function abrirSala(id) {
    let sala = salas.get(id);
    if (sala) return sala;
    const doc = new Y.Doc();
    const doDia = SALA_DO_DIA.test(id);
    const guardado = doDia ? null : q.ydoc.get(id)?.ydoc;
    if (guardado) {
      Y.applyUpdate(doc, guardado);
      // grava já: o servidor que cai antes da gravação poria outro lugar ao voltar, ao lado do que as abas receberam
      if (porOLugarDoTexto(doc, () => new Y.XmlText())) q.salvarYdoc.run(Y.encodeStateAsUpdate(doc), id);
    }
    // as miniaturas antigas sobem antes de alguém sincronizar (quem chega já recebe a referência)
    if (!doDia) miniaturas.migrar(id, doc);
    const pres = new presenca.Awareness(doc);
    pres.setLocalState(null);
    sala = { doc, presenca: pres, conexoes: new Map(), prazo: null, autor: null };
    const gravar = () => {
      sala.prazo = null;
      if (sala.encerrada) return;
      // a sala em que ninguém escreveu nada (quem abriu saiu antes de a folha ser preenchida) não grava: o documento
      // vazio guardado contava como preenchido, e a folha ficava vazia para todos, até para o dono (#623)
      if (salaIntocada(doc)) return;
      q.salvarYdoc.run(Y.encodeStateAsUpdate(doc), id);
      gravarOEscrito(id, sala);
    };
    sala.gravar = gravar;
    doc.on('update', (atualizacao, origem) => {
      // quem mudou o texto por último assina a gravação do roteiro escrito (#191)
      const de = sala.conexoes.get(origem);
      if (de) Object.assign(sala, { autor: de.eu, abaDoAutor: de.aba });
      const e = cod.createEncoder();
      cod.writeVarUint(e, MSG_SINC);
      sinc.writeUpdate(e, atualizacao);
      for (const ws of sala.conexoes.keys()) if (ws !== origem) enviar(ws, e);
      if (!doDia && !sala.prazo) sala.prazo = setTimeout(gravar, 1500);
    });
    pres.on('update', ({ added, updated, removed }, origem) => {
      const con = sala.conexoes.get(origem);
      if (con) {
        for (const c of [...added, ...updated]) con.clientes.add(c);
        for (const c of removed) con.clientes.delete(c);
      }
      const e = cod.createEncoder();
      cod.writeVarUint(e, MSG_PRESENCA);
      cod.writeVarUint8Array(e, presenca.encodeAwarenessUpdate(pres, [...added, ...updated, ...removed]));
      for (const ws of sala.conexoes.keys()) enviar(ws, e);
    });
    salas.set(id, sala);
    return sala;
  }
  /**
   * O Roteiro escrito no PROMeiro se salva pela sala (#191), não pelo PUT: cada gravação da sala leva o texto e os
   * metadados dela para o roteiro (o JSON que a lista, o histórico e o Enviar leem), com a mesma regra do PUT (sendo
   * escrito, o status é o de rascunho; as versões lidas nas artes; a versão a cada 5 min), e avisa quem está na sala até
   * onde gravou (MSG_GRAVADO, a marca de salvo da folha). O roteiro de fora segue salvando pelo PUT.
   */
  function gravarOEscrito(id, sala) {
    const linha = q.um.get(id);
    if (!linha?.escrito || !salaPreenchida(sala.doc)) return;
    const mapa = sala.doc.getMap('meta');
    // a sala sem o texto leva só os metadados: o vazio nunca passa por cima do texto guardado (#623)
    const r = { meta: { ...JSON.parse(linha.meta), ...(mapa.toJSON()) }, doc: salaComTexto(sala.doc) ? docDaSala(sala.doc) : JSON.parse(linha.doc) };
    if (linha.escrito === 'sendo-escrito') r.meta.status = 'rascunho';
    // depois do Enviar, a claquete, a letra e a versão são do envio (#194): só o próximo Enviar as muda
    else r.meta = metaDoEscritoEnviado(r.meta, JSON.parse(linha.meta));
    if (r.meta.programa) r.meta.programa = nomeDaAtracao.programaDoSalvamento(id, r.meta.programa);
    const meta = JSON.stringify(r.meta);
    const doc = JSON.stringify(r.doc);
    if (meta !== linha.meta || doc !== linha.doc) {
      const agora = new Date().toISOString();
      q.conteudo.run(meta, doc, linha.n_artes, agora, id);
      q.versoesLidas.run(JSON.stringify(versoesLidas(r.meta, r.doc)), id);
      cadastrosDesfaziveis.roteiroMudou(id, JSON.parse(linha.meta)?.programa ?? '', r.meta?.programa ?? '');
      versionar(id, sala.autor ?? { email: linha.dono_email, nome: linha.dono_nome }, meta, doc, '', agora);
      // #425: o texto do aprovado que mudou volta para aprovação
      if (doc !== linha.doc) textoDoAprovadoMudou(id, r.doc, sala.autor ?? { email: linha.dono_email, nome: linha.dono_nome }, r.meta, linha.doc);
    }
    for (const ws of sala.conexoes.keys()) dizerOGravado(ws, sala.doc);
  }
  /** Diz à aba até onde a sala está gravada. */
  function dizerOGravado(ws, doc) {
    const e = cod.createEncoder();
    cod.writeVarUint(e, MSG_GRAVADO);
    cod.writeVarUint8Array(e, Y.encodeStateVector(doc));
    // o vetor não conta o que se apagou: o retrato conta (#650)
    cod.writeVarUint8Array(e, Y.encodeSnapshot(Y.snapshot(doc)));
    enviar(ws, e);
  }
  /**
   * O documento compartilhado do roteiro já foi preenchido: o da sala aberta ou o guardado. O guardado sem nada (a sala
   * que fechou antes de alguém preenchê-la, gravada assim antes do #623) conta como vazio: a próxima aba o preenche.
   */
  function salaDoRoteiroPreenchida(id) {
    const sala = salas.get(id);
    if (sala) return salaPreenchida(sala.doc);
    const guardado = q.ydoc.get(id)?.ydoc;
    if (!guardado) return false;
    const doc = new Y.Doc();
    Y.applyUpdate(doc, guardado);
    const preenchida = salaPreenchida(doc);
    doc.destroy();
    return preenchida;
  }
  /* O caminho dos comentários ao vivo (#192): eles moram na mesma sala, num mapa à parte ("comentarios", id → comentário),
     para chegarem a quem está no roteiro na hora. Quem só comenta não escreve pela sala (o servidor descarta), então o
     comentário entra por uma rota e o servidor o põe na sala com `naSala`: aberta, todos recebem; fechada, fica no
     estado guardado para a próxima abertura. */
  /**
   * Muda o documento compartilhado do roteiro pelo servidor: o da sala aberta (quem está nela recebe na hora) ou o
   * guardado. `mudar(doc)` faz a mudança (numa transação).
   */
  function naSala(id, mudar) {
    const sala = salas.get(id);
    if (sala) return void sala.doc.transact(() => mudar(sala.doc));
    const doc = new Y.Doc();
    const guardado = q.ydoc.get(id)?.ydoc;
    if (guardado) Y.applyUpdate(doc, guardado);
    doc.transact(() => mudar(doc));
    q.salvarYdoc.run(Y.encodeStateAsUpdate(doc), id);
    doc.destroy();
  }
  /**
   * O trecho do tipo arte do escrito sem a marca (o texto gravado antes da folha cobri-lo) ganha a marca de verdade,
   * com um id novo (#377): na sala aberta (quem está na folha recebe na hora), no estado guardado e no JSON. O id do
   * número do parágrafo (`docParaAFila`) mudaria quando o redator insere parágrafos antes. Nunca lança.
   * @param novoId o id da marca nova, pelo texto do trecho (#387: o Enviar passa os ids que deu à cópia)
   */
  function marcarOsTrechosDoEscrito(id, novoId = () => randomUUID()) {
    try {
      const linha = q.um.get(id);
      if (!linha?.escrito) return;
      const sala = salas.get(id);
      let doc = null;
      if (sala && salaPreenchida(sala.doc)) {
        if (marcarOsTrechosNaSala(sala.doc, novoId)) doc = docDaSala(sala.doc);
      } else if (!sala && linha.tem_ydoc) {
        const y = new Y.Doc();
        Y.applyUpdate(y, q.ydoc.get(id).ydoc);
        if (salaPreenchida(y) && marcarOsTrechosNaSala(y, novoId)) {
          q.salvarYdoc.run(Y.encodeStateAsUpdate(y), id);
          doc = docDaSala(y);
        }
        y.destroy();
      }
      if (!doc) {
        const r = escritoComAsMarcas(JSON.parse(linha.doc), novoId);
        if (r.mudou) doc = r.doc;
      }
      // o JSON acompanha (a marca não muda o texto: não é versão nova)
      if (doc) q.conteudo.run(linha.meta, JSON.stringify(doc), linha.n_artes, linha.atualizado_em, id);
    } catch (e) {
      console.warn(`[sugestoes] a marca dos trechos de arte não foi ao escrito ${id}: ${e instanceof Error ? e.message : e}`);
    }
  }
  /**
   * A cópia das artes do card como as telas mostram (#160, #487): o nome, os itens, feita, o fogo e o nome de origem (o
   * nome no roteiro; sem ele, a arte não tem vínculo com o roteiro: a de fora do texto, a alteração, o card sem roteiro).
   * O fogo da arte renomeada no card, sem marca no nome novo, é o da arte do roteiro (o roteiro não é reescrito). Com
   * `eu`, a alteração que ele incluiu vem com `incluidaPorVoce` (#605: quem edita chamadas edita o texto dela).
   * @param j a Produção de producoes.naJanela
   */
  function artesDaCopia(id, j, eu = null) {
    const fogo = j ? fogoDasArtes(j) : () => null;
    const ia = j ? iaDasArtes(j) : () => 0;
    const origens = producoes.origensDasArtes(id) ?? {};
    // #541: os designers de cada arte
    const designers = producoes.designersDasArtes(id);
    const donos = eu?.email ? producoes.quemIncluiu(id) : null;
    const suas = (a) => !!donos && ehAlteracao(a.nome) && donos.get(chaveDeArte(a.nome)) === eu.email.toLowerCase();
    return (j?.artes ?? []).map((a) => {
      const origem = origemDaArte(a.itens ?? [a.nome], origens);
      const deles = designers[chaveDeArte(a.nome)];
      return { nome: a.nome, itens: a.itens, feita: a.feita, fogo: fogo(a, origem), ia: ia(a, origem), ...(origem ? { origem } : {}), ...(deles?.length ? { designers: deles } : {}), ...(suas(a) ? { incluidaPorVoce: true } : {}) };
    });
  }
  /** Copia os metadados para o documento compartilhado do roteiro (na memória, se a sala estiver aberta, ou no banco). */
  /**
   * #281: o desfazer do cadastro de uma atração devolve o que a ganhou nesse meio-tempo (`volta`, de
   * cadastrosDesfaziveis.desfazer): as Produções ligadas pelo card voltam à atração de antes (pelo mesmo ligar do card,
   * com o Teable e a linha do tempo) e os roteiros voltam ao programa de antes. Um roteiro que aponta para a atração e
   * não foi anotado (gravado por outro caminho) fica sem atração: ela não existia antes do cadastro.
   */
  /** A leitura da atração pela claquete (`atracaoPelaClaquete`) com o vocabulário de agora. */
  async function atracaoDaClaqueteAgora() {
    const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
    return (claquete) => atracaoPelaClaquete(claquete, programas, pracas);
  }
  /**
   * Liga (ou desliga, com '', ou volta à de antes de escolher, com null) a atração de uma Produção, como o card aberto
   * (#160): o Teable, o evento na linha do tempo e o card. A Produção que ganha uma atração recém-cadastrada fica anotada
   * para o desfazer do cadastro (#281). Sem `ctx`, o de quem pede. Quem assina é o designer ligado ao e-mail; o
   * Administrador sem a ligação assina com o nome dele (como quem marca a arte, #339), no card aberto e nas Pendências.
   */
  async function ligarAtracaoNaProducao(corpo, eu, ctx = null) {
    const daClaquete = ctx ? null : await atracaoDaClaqueteAgora();
    const base = ctx ?? { trello, email: eu.email, designer: pessoas.designerDoEmail(eu.email), aTela: (id) => comAsVersoes(producoes.umaNaTela(id, daClaquete)) };
    const designer = base.designer ?? (administraDeVerdade(eu) ? { nome: eu.nome || eu.email, membro: '' } : null);
    const antes = typeof corpo?.producao === 'string' ? (producoes.uma(corpo.producao.trim())?.atracao ?? null) : null;
    const r = await cardDaProducao.atracao(corpo, {
      ...base,
      designer,
      atracoes: (await atracoesDoCadastro()).map((a) => ({ nome: a.nome, id: a.id })),
      // o link `atracao` da linha do card no Teable (#173), pela escrita do projeto do Padeiro (#144)
      atracaoNoTeable: (cardId, mudanca) => projetoDoPadeiro.ligarAAtracao(env, trello, cardId, mudanca),
    });
    if (r.status === 200) cadastrosDesfaziveis.producaoMudou(String(corpo.producao).trim(), antes, typeof corpo.atracao === 'string' ? corpo.atracao : null);
    return r;
  }
  async function voltarDoCadastro(volta, eu) {
    if (!volta) return;
    for (const pr of volta.producoes) {
      const r = await ligarAtracaoNaProducao({ producao: pr.id, atracao: pr.antes }, eu).catch((e) => ({ status: 500, corpo: { erro: String(e) } }));
      if (r.status !== 200) console.warn(`[cadastros] o desfazer de ${volta.nome} não voltou a Produção ${pr.id}: ${r.corpo?.erro ?? r.status}`);
    }
    const antes = new Map(volta.roteiros.map((x) => [x.id, x.antes]));
    const mesma = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
    const comONome = db.prepare('SELECT id, meta FROM roteiros WHERE meta LIKE ?').all(`%${volta.nome.replace(/[%_]/g, '')}%`);
    for (const linha of comONome) {
      const meta = JSON.parse(linha.meta);
      if (!mesma(meta.programa, volta.nome)) continue;
      meta.programa = antes.get(linha.id) ?? '';
      q.soMeta.run(JSON.stringify(meta), new Date().toISOString(), linha.id);
      // a sala aberta (ou guardada) também: senão a próxima gravação traria a atração de volta
      metaNoYdoc(linha.id, meta);
    }
    console.log(`[cadastros] ${eu.email} desfez o cadastro de ${volta.nome}: ${comONome.length} roteiro(s), ${volta.producoes.length} Produção(ões) de volta`);
  }
  function metaNoYdoc(id, meta) {
    const sala = salas.get(id);
    let doc = sala?.doc;
    if (!doc) {
      const guardado = q.ydoc.get(id)?.ydoc;
      if (!guardado) return;
      doc = new Y.Doc();
      Y.applyUpdate(doc, guardado);
    }
    if (copiarMetaParaYdoc(doc, meta) && !sala) q.salvarYdoc.run(Y.encodeStateAsUpdate(doc), id);
  }
  /** O nome da atração nos cards e no resto que o guarda: segue a ficha que muda de nome e a junção de atrações. */
  const nomeDaAtracao = criarNomeDaAtracao({
    db,
    producoes,
    regras: regrasDaAtracao,
    temFicha: (nome) => nomesDasFichas().some((f) => f.nome === nome),
    documentos: {
      aberto: (id) => salas.has(id),
      programa: (id) => salas.get(id)?.doc.getMap('meta').get('programa'),
      mudarPrograma(id, ehDela, nome) {
        const sala = salas.get(id);
        const doc = sala?.doc ?? new Y.Doc();
        if (!sala) {
          const guardado = q.ydoc.get(id)?.ydoc;
          if (!guardado) return;
          Y.applyUpdate(doc, guardado);
        }
        const meta = doc.getMap('meta');
        if (!ehDela(meta.get('programa'))) return;
        meta.set('programa', nome);
        if (!sala) q.salvarYdoc.run(Y.encodeStateAsUpdate(doc), id);
      },
    },
  });
  /** #548: as marcas de uso de IA da meta do Roteiro ({ chave: 1 a 4 }); {} sem o Roteiro ou sem marca. */
  function usoDeIaDoRoteiro(id) {
    try {
      const m = id ? JSON.parse(q.um.get(id)?.meta ?? '{}') : {};
      return m?.usoDeIa && typeof m.usoDeIa === 'object' ? m.usoDeIa : {};
    } catch {
      return {};
    }
  }
  /**
   * O fogo da arte mudado pela janela do After (#147): com `nivel` (1, 2 ou 3), a arte fica nesse nível (repetir não
   * muda nada); sem ele, sobe um nível, como o clique no fogo do editor (subirComplexidade). Pelo caminho do editor: a
   * complexidade no mapa "meta" do documento compartilhado (o da sala aberta, que quem está no editor vê na hora, ou o
   * guardado) e na meta do roteiro no banco; a BAIXA não é guardada. Com o documento, vale o que ele tem agora. Com
   * `gravar: false` (a ação atrasada), só diz o que seria. Com `seVago` (o fogo que passa da Produção, #174), a arte que
   * o Roteiro já marcou fica como está. Com `marca: 'ia'` (#548), o uso de IA da arte (`usoDeIa` na meta, de 0 a 4),
   * pelo mesmo caminho.
   * @returns { antes, depois } (os níveis), ou null sem o roteiro
   */
  function fogoNoRoteiro(id, chave, { nivel: desejado = null, gravar = true, seVago = false, marca = 'fogo', semData = false } = {}) {
    const { campo, noNivel, marcada } = MARCAS_NO_ROTEIRO[marca];
    const lidas = marcasDaMeta(id, campo, { semData });
    if (!lidas) return null;
    const { marcas } = lidas;
    // #174: o fogo que passa da Produção não pisa no que o Roteiro já marcou
    if (seVago && marcada(marcas[chave])) return { antes: marcas[chave], depois: marcas[chave] };
    const { marcas: novas, antes, depois } = noNivel(marcas, chave, desejado);
    if (gravar) lidas.gravar(novas);
    return { antes, depois };
  }
  /**
   * A meta do Roteiro como a revisão a vê agora (#598): a do banco com a do documento compartilhado por cima (o da sala
   * aberta ou o guardado, quando ele tem metadados), e o texto guardado. `gravar(parte)` junta só as chaves de `parte`
   * (undefined apaga) na meta do banco e no mapa "meta" do documento, numa transação: o resto do que quem está com o
   * roteiro aberto mudou fica como está. Com `semData`, a data do roteiro no banco fica a de antes. null sem o roteiro.
   * @returns { meta, banco, mapa (o do documento; null sem metadados nele), doc, gravar }
   */
  function metaDoRoteiro(id, { semData = false } = {}) {
    const linha = q.um.get(id);
    if (!linha) return null;
    const banco = lerJSON(linha.meta, {});
    const sala = salas.get(id);
    let ydoc = sala?.doc;
    if (!ydoc) {
      const guardado = q.ydoc.get(id)?.ydoc;
      if (guardado) Y.applyUpdate((ydoc = new Y.Doc()), guardado);
    }
    const m = ydoc?.getMap('meta');
    const mapa = m?.size ? m.toJSON() : null;
    const gravar = (parte) => {
      for (const [k, v] of Object.entries(parte)) {
        if (v === undefined) delete banco[k];
        else banco[k] = v;
      }
      if (semData) q.soMetaSemData.run(JSON.stringify(banco), id);
      else q.soMeta.run(JSON.stringify(banco), new Date().toISOString(), id);
      if (!mapa) return;
      ydoc.transact(() => Object.entries(parte).forEach(([k, v]) => (v === undefined ? m.delete(k) : m.set(k, v))));
      // a sala aberta grava sozinha (o documento mudou); a fechada, aqui
      if (!sala) q.salvarYdoc.run(Y.encodeStateAsUpdate(ydoc), id);
    };
    return { meta: { ...banco, ...mapa }, banco, mapa, doc: lerJSON(linha.doc, { type: 'doc', content: [] }), gravar };
  }
  /**
   * As marcas de um campo da meta do Roteiro (a `complexidade`, o `usoDeIa`): as do documento compartilhado, quando ele
   * tem metadados, ou as da meta no banco. `gravar(novas)` grava nos dois (null ou vazio apaga o campo). null sem o roteiro.
   */
  function marcasDaMeta(id, campo, opcoes) {
    const lida = metaDoRoteiro(id, opcoes);
    if (!lida) return null;
    const atual = (lida.mapa ?? lida.banco)[campo];
    const gravar = (novas) => lida.gravar({ [campo]: novas && Object.keys(novas).length ? novas : undefined });
    return { marcas: atual && typeof atual === 'object' ? atual : {}, gravar };
  }
  /** O fogo ou o uso de IA (`marca`) das artes do card que mudaram de nome, na meta do Roteiro: { chave: nível, ou null
      para tirar } (servidor/marcas-das-artes.mjs). */
  function marcarNoRoteiro(id, marca, niveis) {
    const lidas = marcasDaMeta(id, MARCAS_NO_ROTEIRO[marca].campo);
    lidas?.gravar(Object.fromEntries(Object.entries({ ...lidas.marcas, ...niveis }).filter(([, nivel]) => nivel !== null)));
  }
  function fecharSala(id, motivo, filtro = () => true) {
    const sala = salas.get(id);
    if (!sala) return;
    for (const [ws, con] of sala.conexoes) if (filtro(con)) ws.close(4001, motivo);
  }

  /** Qual texto o roteiro guarda: o número da versão que tomou o lugar da anterior por último (0 sem nenhuma). Quem abre
      recebe, e devolve ao salvar e ao entrar na sala: o que partiu de outro texto não vai por cima deste. */
  const trocaDo = (id) => q.trocaDo.get(id, SUBSTITUIU).n ?? 0;
  /**
   * De qual troca partiu o texto que chega sem o número dela: a última de antes de o número existir.
   * @param em a hora do texto (`atualizadoEm`): a da exportação no .json, a de agora na aba aberta antes da atualização
   */
  const trocaSemNumero = (id, em) => q.trocaSemNumero.get(id, SUBSTITUIU, typeof em === 'string' && em ? em : new Date().toISOString()).n ?? 0;
  /** O documento da sala não vale mais (o roteiro foi apagado, ou uma versão nova tomou o lugar do texto): quem está nela
      sai de vez e lê o roteiro de novo, e nada do que ainda chegar dela se grava. */
  function encerrarSala(id) {
    reservas.delete(id);
    const sala = salas.get(id);
    if (!sala) return;
    sala.encerrada = true;
    salas.delete(id);
    for (const ws of sala.conexoes.keys()) ws.close(...DOCUMENTO_TROCADO);
  }

  /* ---------- fila ao vivo ---------- */

  // Quem está com a fila aberta recebe um aviso quando um roteiro chega, muda ou sai.
  // Com Redis, o aviso passa por ele e chega a quem estiver em qualquer instância.
  const naFila = new Map(); // ws → { eu, vivo }
  const FILA = 'fila';
  const pessoasNaFila = () => [...new Map([...naFila.values()].filter((c) => !c.so).map(({ eu }) => [eu.email, { nome: eu.nome, email: eu.email }])).values()];
  /** O que chega a quem escuta em silêncio (`?so=comentarios`, sem contar como presença na fila): os avisos dos
      comentários (#192), da folha de escrita e da bolinha do topo, e o das Produções mudadas pelo Trello (#322). */
  const EM_SILENCIO = new Set(['comentarios', 'avisos', 'producoes', 'mudou', 'pong']);
  /** Em qual roteiro o aviso toca: o id, ou a ficha sob o ponteiro. */
  const roteiroDoAviso = (dado) => dado.id ?? (typeof dado.ancora === 'string' && dado.ancora.startsWith('ficha:') ? dado.ancora.slice(6) : null);
  const paraTodos = (dado) => {
    const msg = JSON.stringify(dado);
    const id = roteiroDoAviso(dado);
    for (const [ws, c] of naFila) {
      if (ws.readyState !== 1) continue;
      // quem escuta em silêncio recebe só esses; a fila não os recebe (nada nela muda com eles)
      if (!!c.so !== EM_SILENCIO.has(dado.tipo)) continue;
      // no modo privado, ninguém fica sabendo de roteiro que não pode ler (o aviso de apagado só leva o id)
      // os comentários (#192) são do Roteiro escrito, que segue a regra dele também com o servidor aberto
      // a conversa do card (#246, o id `card:<Produção>`) é de todos que entram: não é roteiro
      const doCard = typeof id === 'string' && id.startsWith('card:');
      if ((!aberto || EM_SILENCIO.has(dado.tipo)) && id && !doCard && dado.tipo !== 'apagado' && !acesso(id, c.eu).ler) continue;
      ws.send(msg);
    }
  };
  cache.assinar(FILA, paraTodos);
  /** #586: o aviso de que a demonstração recomeça, a todas as conexões; espera ele sair (até 1 s), porque o recomeço
      derruba as conexões e o que ainda estiver no caminho se perde. */
  const avisarQueRecomeca = (eu) => {
    const msg = JSON.stringify({ tipo: 'demo-recomecou', por: eu.nome });
    const saidas = [...naFila.keys()].filter((ws) => ws.readyState === 1).map((ws) => new Promise((ok) => ws.send(msg, () => ok())));
    return Promise.race([Promise.all(saidas), new Promise((ok) => setTimeout(ok, 1000))]);
  };
  /* ---------- o que mudou no banco (#344): o evento único "mudou", com os ids, para as telas abertas ---------- */
  // as mudanças de qualquer origem (o aviso do Trello, outra pessoa, o Padeiro, a releitura) anotadas pelos gatilhos do
  // SQLite; de tempo em tempo, quem está com uma tela aberta recebe o que mudou e relê só o que depende disso
  // (os gatilhos nascem no fim da criação, com todas as tabelas já criadas)
  let mudancas = null;
  function olharAsMudancas() {
    let aviso = null;
    try {
      aviso = mudancas?.novas() ?? null;
    } catch (e) {
      const motivo = e instanceof Error ? e.message : String(e);
      // o banco já fechou (o servidor descendo): para de olhar, sem barulho
      if (/finalized|not open|closed/i.test(motivo)) return clearInterval(olharDeTempoEmTempo);
      console.warn(`[mudanças] não consegui olhar: ${motivo}`);
    }
    if (!aviso) return;
    // #352: com o aviso do Trello ligado, a Produção que mudou (entregue) leva as artes do envio ao acervo, sem esperar
    // alguém abrir a agenda
    if (aviso.producoes && avisoLigado(env) && acervo.ligado && acervo.grava) void registrarNoAcervo();
    void cache.publicar(FILA, { tipo: 'mudou', ...aviso }).catch(() => {});
    // a aba aberta antes desta versão do PROMeiro ouve só o aviso das Produções (#322)
    if (aviso.producoes) void cache.publicar(FILA, { tipo: 'producoes' }).catch(() => {});
  }
  const olharDeTempoEmTempo = setInterval(olharAsMudancas, OLHAR_AS_MUDANCAS_MS);
  olharDeTempoEmTempo.unref?.();
  const avisarFila = (tipo, id, eu) => void cache.publicar(FILA, { tipo, id, por: eu.email }).catch(() => {});
  // túneis e proxies derrubam conexão parada: um ping a cada 25 s mantém a fila viva e descarta quem sumiu
  // vale também para quem está num roteiro: notebook fechado não fica "vendo" para sempre
  const batimento = setInterval(() => {
    const todas = [...naFila, ...[...salas.values()].flatMap((s) => [...s.conexoes])];
    for (const [ws, c] of todas) {
      if (!c.vivo) ws.terminate();
      else {
        c.vivo = false;
        ws.ping();
      }
    }
  }, 25_000);
  batimento.unref?.();
  /** Quem está com cada roteiro aberto agora (nesta instância), sem repetir a pessoa de duas abas. */
  const quemNoRoteiro = (id) => {
    const sala = salas.get(id);
    if (!sala) return [];
    return [...new Map([...sala.conexoes.values()].map(({ eu }) => [eu.email, { nome: eu.nome, email: eu.email }])).values()];
  };
  const avisarNoRoteiro = (id) => void cache.publicar(FILA, { tipo: 'no-roteiro', id, pessoas: quemNoRoteiro(id) }).catch(() => {});

  // ponteiros do mouse: passam pelo mesmo caminho, mas só valem para quem está na fila agora
  const PONTEIROS = 'ponteiros';
  cache.assinar(PONTEIROS, paraTodos);
  const num = (v) => (Number.isFinite(v) ? Math.max(-0.5, Math.min(1.5, v)) : null);
  // onde está o ponteiro de cada um: quem chega (ou reconecta) já vê quem está parado na tela, sem esperar que mexa
  const ultimosPonteiros = new Map(); // email → aviso
  cache.assinar(PONTEIROS, (dado) => {
    if (dado?.tipo !== 'ponteiro') return;
    if (dado.saiu) ultimosPonteiros.delete(dado.por);
    else ultimosPonteiros.set(dado.por, dado);
  });

  function entrarNaFila(ws, eu, so = false) {
    naFila.set(ws, { eu, vivo: true, so });
    // #586: a rodada da demonstração; a página que ficou aberta durante um recomeço vê que ela mudou
    if (so) ws.send(JSON.stringify({ tipo: 'versao', versao: mudancas.versao() }));
    if (demo?.rodada) ws.send(JSON.stringify({ tipo: 'demo-rodada', rodada: demo.rodada }));
    if (so) {
      // só escuta os avisos dos comentários: nada de presença nem de ponteiro
      ws.on('error', () => {});
      ws.on('pong', () => {
        const c = naFila.get(ws);
        if (c) c.vivo = true;
      });
      ws.on('close', () => naFila.delete(ws));
      // #344: o batimento da aba (a conexão que caiu sem fechar, como a do notebook que dormiu, não fica muda)
      ws.on('message', (dados) => {
        if (dados.length <= 40 && String(dados) === '{"tipo":"ping"}' && ws.readyState === 1) ws.send('{"tipo":"pong"}');
      });
      return;
    }
    ws.on('message', (dados) => {
      if (dados.length > 400) return;
      let m;
      try {
        m = JSON.parse(String(dados));
      } catch {
        return;
      }
      if (m?.tipo !== 'ponteiro') return;
      const fx = num(m.fx);
      const fy = num(m.fy);
      const fora = m.saiu === true || fx === null || fy === null || typeof m.ancora !== 'string';
      void cache
        .publicar(PONTEIROS, fora ? { tipo: 'ponteiro', por: eu.email, nome: eu.nome, saiu: true } : { tipo: 'ponteiro', por: eu.email, nome: eu.nome, ancora: m.ancora.slice(0, 80), fx, fy, ...(m.parado === true ? { parado: true } : {}), ...(/^[a-z-]{1,24}$/.test(m.cursor ?? '') ? { cursor: m.cursor } : {}) })
        .catch(() => {});
    });
    // quem chega na fila já vê os ponteiros parados e quem está revisando o quê
    for (const aviso of ultimosPonteiros.values())
      if (aviso.por !== eu.email && ws.readyState === 1 && (aberto || !roteiroDoAviso(aviso) || acesso(roteiroDoAviso(aviso), eu).ler)) ws.send(JSON.stringify(aviso));
    for (const id of salas.keys()) {
      if (SALA_DO_DIA.test(id)) continue;
      const pessoas = quemNoRoteiro(id);
      if (pessoas.length && ws.readyState === 1) ws.send(JSON.stringify({ tipo: 'no-roteiro', id, pessoas }));
    }
    // erro de protocolo (mensagem grande demais, quadro inválido): só esta conexão cai, o servidor continua
    ws.on('error', (e) => console.warn(`[fila] conexão de ${eu.email} encerrada: ${e.message}`));
    ws.on('pong', () => {
      const c = naFila.get(ws);
      if (c) c.vivo = true;
    });
    ws.on('close', () => {
      naFila.delete(ws);
      paraTodos({ tipo: 'presenca', pessoas: pessoasNaFila() });
      // com outra aba da mesma pessoa ainda aberta, o ponteiro dela continua
      if (![...naFila.values()].some((c) => c.eu.email === eu.email))
        void cache.publicar(PONTEIROS, { tipo: 'ponteiro', por: eu.email, nome: eu.nome, saiu: true }).catch(() => {});
    });
    paraTodos({ tipo: 'presenca', pessoas: pessoasNaFila() });
  }

  // uma mensagem de edição simultânea nunca chega perto disso (o roteiro inteiro cabe em 2 MB); acima, a conexão fecha
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 * 1024 });
  /** Conexão em tempo real só do próprio site: outra página aberta no navegador não pode falar em nome da pessoa.
      CONFERIR_ORIGEM=0 desliga a conferência (para um proxy que reescreva o endereço). */
  const origemConfere = (req) => {
    const origem = req.headers.origin;
    if (!origem || env.CONFERIR_ORIGEM === '0') return true;
    try {
      const host = new URL(origem).host.toLowerCase();
      return [req.headers.host, req.headers['x-forwarded-host']].some((h) => typeof h === 'string' && h.split(',')[0].trim().toLowerCase() === host);
    } catch {
      return false;
    }
  };

  async function upgrade(req, socket, head) {
    const recusar = (codigo) => {
      socket.write(`HTTP/1.1 ${codigo}\r\nConnection: close\r\n\r\n`);
      socket.destroy();
    };
    // enquanto o login é conferido ninguém mais ouve a conexão: a que cai nessa hora derrubaria o servidor
    socket.on('error', () => socket.destroy());
    try {
      if (!URL.canParse(req.url, 'http://x')) return recusar('400 Bad Request');
      if (!origemConfere(req)) {
        console.error(`[tempo real] conexão recusada: origem ${req.headers.origin} não é ${req.headers['x-forwarded-host'] ?? req.headers.host}`);
        return recusar('403 Forbidden');
      }
      const caminho = new URL(req.url, 'http://x').pathname;
      if (caminho === '/api/eventos') {
        const eu = await quemPede(req);
        if (!eu) return recusar('401 Unauthorized');
        const recusaDoVerComo = verComoDoTempoReal(eu, req);
        if (recusaDoVerComo) return recusar(recusaDoVerComo);
        // o Convidado (#203) não recebe nada: a tela de espera lê o /api/eu de tempo em tempo
        if (!pode(eu, 'ver')) return recusar('403 Forbidden');
        const so = new URL(req.url, 'http://x').searchParams.get('so') === 'comentarios';
        return wss.handleUpgrade(req, socket, head, (ws) => entrarNaFila(ws, eu, so));
      }
      const m = /^\/api\/colab\/([\w-]{6,80})$/.exec(caminho);
      if (!m) return recusar('404 Not Found');
      const eu = await quemPede(req);
      if (!eu) return recusar('401 Unauthorized');
      const recusaDoVerComo = verComoDoTempoReal(eu, req);
      if (recusaDoVerComo) return recusar(recusaDoVerComo);
      if (!pode(eu, 'ver')) return recusar('403 Forbidden');
      // a sala de um dia de montar a pauta (#131): só a coordenação, sempre editando
      const doDia = SALA_DO_DIA.exec(m[1]);
      if (doDia) {
        if (!oQuePodeNoMontar(eu.permissoes).entra || diaOuHoje(doDia[1], '') !== doDia[1]) return recusar('404 Not Found');
        return wss.handleUpgrade(req, socket, head, (ws) => conectar(ws, m[1], eu, true));
      }
      // quem saiu sem rede volta só para entregar o que escreveu (`fecharSala`, no navegador). O texto é de quem digitou:
      // com outra pessoa na sessão, espera a dona voltar
      const params = new URL(req.url, 'http://x').searchParams;
      const autor = params.get('entrega');
      if (autor !== null && autor.toLowerCase() !== eu.email.toLowerCase()) return recusar('403 Forbidden');
      const a = acesso(m[1], eu);
      const apagado = !a.linha && !!lapideDe(m[1], eu);
      if (!a.ler && !apagado) return recusar('404 Not Found');
      const troca = params.get('troca');
      const trocaDeAgora = apagado ? 0 : trocaDo(m[1]);
      const trocado = apagado || (troca !== null && Number(troca) !== trocaDeAgora);
      // a aba do editor (a mesma do cabeçalho da leitura): a vez de preencher que ela segura cai quando ela sai (#623)
      const aba = String(params.get('aba') ?? '').slice(0, 64);
      const entrega = autor === null ? null : { troca: Number(troca ?? trocaSemNumero(m[1])), lido: params.get('lido'), aba };
      const semDocumento = !!entrega && !salas.has(m[1]) && !q.ydoc.get(m[1])?.ydoc;
      if (trocado || semDocumento) return wss.handleUpgrade(req, socket, head, (ws) => (entrega && (apagado || a.editar) ? receberOQueFicou(ws, m[1], eu, entrega) : ws.close(...DOCUMENTO_TROCADO)));
      // a aba de antes de a troca ter número só entra se vier sem nada: o documento dela pode ser o do texto anterior
      const semNumero = troca === null && trocaDeAgora > 0;
      wss.handleUpgrade(req, socket, head, (ws) => conectar(ws, m[1], eu, a.editar, { aba, entrega, semNumero }));
    } catch {
      recusar('500 Internal Server Error');
    }
  }
  /**
   * O fechamento de quem está com um documento que não é mais o do roteiro: ele foi apagado, ou uma versão nova tomou o
   * lugar do texto. Na faixa 4400-4499, o y-websocket não tenta de novo.
   */
  const DOCUMENTO_TROCADO = [4404, 'o documento é outro'];
  /** O roteiro foi apagado, sem versão nova que fique com o texto entregue: quem o escreveu fica com ele na tela. */
  const TEXTO_SEM_ROTEIRO = [4410, 'o roteiro foi apagado'];
  /** Não deu para receber agora: o y-websocket conecta de novo daqui a pouco. */
  const DE_NOVO = [4001, 'tente de novo'];
  /** Os dois saíram do mesmo documento: há o que alguém escreveu nos dois. Cada documento novo começa com autores novos. */
  const mesmoDocumento = (doc, vetor) => {
    const daqui = Y.decodeStateVector(Y.encodeStateVector(doc));
    return [...vetor.keys()].some((autor) => daqui.has(autor));
  };
  /** Alguém está para preencher a sala vazia: a aba que tem a vez, ou outra que já entrou para editar. */
  const salaPorPreencher = (id, ws) =>
    (reservas.get(id)?.ate ?? 0) > Date.now() || [...(salas.get(id)?.conexoes ?? [])].some(([outra, con]) => outra !== ws && con.editar);
  /** Preenche a sala vazia com o que a pessoa entregou, e grava na hora. */
  function preencherComAEntrega(id, eu, aba, estado) {
    const sala = abrirSala(id);
    Object.assign(sala, { autor: eu, abaDoAutor: aba });
    Y.applyUpdate(sala.doc, estado);
    clearTimeout(sala.prazo);
    sala.gravar();
    if (sala.conexoes.size) return;
    sala.doc.destroy();
    salas.delete(id);
  }
  /**
   * A entrega sem o documento de onde ela saiu: pede o texto inteiro e decide. Sem troca, o documento só não tinha sido
   * gravado, ou a limpeza o esvaziou: o texto volta para a sala, se o roteiro é o que a pessoa leu ou se o texto dela é
   * o dele com um trecho a mais. Senão, vai para o histórico (o da versão nova, se o roteiro saiu da fila). O que não deu
   * para receber ou gravar fica para a próxima tentativa.
   * @param entrega { troca, lido, aba } do roteiro de onde o texto partiu
   */
  function receberOQueFicou(ws, id, eu, entrega) {
    const prazo = setTimeout(() => ws.close(...DE_NOVO), 10_000);
    ws.on('close', () => clearTimeout(prazo));
    ws.on('error', (e) => console.warn(`[colab] ${id}: entrega de ${eu.email} encerrada: ${e.message}`));
    ws.binaryType = 'arraybuffer';
    ws.on('message', (dados) => {
      const doc = new Y.Doc();
      try {
        const d = dec.createDecoder(new Uint8Array(dados));
        if (dec.readVarUint(d) !== MSG_SINC || dec.readVarUint(d) !== sinc.messageYjsSyncStep2) return;
        const estado = dec.readVarUint8Array(d);
        Y.applyUpdate(doc, estado);
        const linha = q.um.get(id);
        const escrito = { meta: { ...JSON.parse(linha?.meta ?? '{}'), ...doc.getMap('meta').toJSON() }, doc: docDaSala(doc) };
        const de = { id, troca: entrega.troca, aba: entrega.aba };
        if (!linha) {
          const nova = historicoParaOApagado(id, eu);
          if (nova) guardarOQueFicou(nova, eu, escrito, de);
          const novidade = !nova && salaComTexto(doc) && !sucessaoDe(id)?.jaTinha.includes(marcaDoConteudo(conteudoEscrito(escrito.meta, escrito.doc)));
          return ws.close(...(novidade ? TEXTO_SEM_ROTEIRO : DOCUMENTO_TROCADO));
        }
        const cabeNaSala = salaComTexto(doc) && entrega.troca === trocaDo(id) && !salaDoRoteiroPreenchida(id);
        if (cabeNaSala && salaPorPreencher(id, ws)) return ws.close(...DE_NOVO);
        if (cabeNaSala && (linha.atualizado_em === entrega.lido || soUmTrechoAMais(soOTexto(JSON.parse(linha.doc)), soOTexto(escrito.doc)))) preencherComAEntrega(id, eu, entrega.aba, estado);
        else if (salaComTexto(doc)) guardarOQueFicou(id, eu, escrito, de);
        ws.close(...DOCUMENTO_TROCADO);
      } catch (erro) {
        console.error('colab:', erro.message);
        ws.close(...DE_NOVO);
      } finally {
        doc.destroy();
      }
    });
    const e = cod.createEncoder();
    cod.writeVarUint(e, MSG_SINC);
    sinc.writeSyncStep1(e, new Y.Doc());
    enviar(ws, e);
  }
  function conectar(ws, id, eu, editar, { aba = '', entrega = null, semNumero = false } = {}) {
    const sala = abrirSala(id);
    const con = { eu, editar, aba, clientes: new Set(), vivo: true };
    sala.conexoes.set(ws, con);
    const doDia = SALA_DO_DIA.test(id);
    if (!doDia) avisarNoRoteiro(id);
    ws.on('pong', () => (con.vivo = true));
    ws.on('error', (e) => console.warn(`[colab] ${id}: conexão de ${eu.email} encerrada: ${e.message}`));
    ws.binaryType = 'arraybuffer';

    // a entrega começa dizendo o que tem (o syncStep1), antes de mandar qualquer texto: é a hora de conferir
    let conferida = !entrega && !semNumero;
    let recusada = false;
    ws.on('message', (dados) => {
      if (recusada || sala.encerrada) return;
      try {
        if (!conferida) {
          const d = dec.createDecoder(new Uint8Array(dados));
          const vetor = dec.readVarUint(d) === MSG_SINC && dec.readVarUint(d) === sinc.messageYjsSyncStep1 ? Y.decodeStateVector(dec.readVarUint8Array(d)) : new Map();
          recusada = (!!entrega || vetor.size > 0) && !mesmoDocumento(sala.doc, vetor);
          if (recusada) return entrega && editar ? receberOQueFicou(ws, id, eu, entrega) : ws.close(...DOCUMENTO_TROCADO);
          conferida = true;
        }
        const d = dec.createDecoder(new Uint8Array(dados));
        const tipo = dec.readVarUint(d);
        if (tipo === MSG_SINC) {
          const e = cod.createEncoder();
          cod.writeVarUint(e, MSG_SINC);
          if (editar) sinc.readSyncMessage(d, e, sala.doc, ws);
          // quem só lê recebe o documento, mas o que enviar de alteração é descartado
          else if (dec.readVarUint(d) === sinc.messageYjsSyncStep1) sinc.readSyncStep1(d, e, sala.doc);
          if (cod.length(e) > 1) enviar(ws, e);
        } else if (tipo === MSG_PRESENCA) {
          presenca.applyAwarenessUpdate(sala.presenca, dec.readVarUint8Array(d), ws);
        }
      } catch (erro) {
        console.error('colab:', erro.message);
      }
    });
    ws.on('close', () => {
      presenca.removeAwarenessStates(sala.presenca, [...con.clientes], null);
      sala.conexoes.delete(ws);
      // a aba que tinha a vez de preencher saiu sem preencher: a vez fica livre na hora, e quem abre depois (o dono, que
      // abre depois de quem só lê) preenche sem esperar os 20 s da reserva (#623)
      const aindaNaSala = [...sala.conexoes.values()].some((c) => c.aba === con.aba);
      if (!sala.encerrada && con.aba && !aindaNaSala && reservas.get(id)?.aba === con.aba && !salaPreenchida(sala.doc)) reservas.delete(id);
      if (!doDia) avisarNoRoteiro(id);
      if (!sala.conexoes.size) {
        if (sala.prazo) clearTimeout(sala.prazo);
        if (q.um.get(id)) sala.gravar();
        sala.doc.destroy();
        if (!sala.encerrada) salas.delete(id);
      }
    });

    const e = cod.createEncoder();
    cod.writeVarUint(e, MSG_SINC);
    sinc.writeSyncStep1(e, sala.doc);
    enviar(ws, e);
    // o texto desta aba que já está gravado (o Novo roteiro nasce com ele; a conexão caiu antes do aviso) não muda a
    // sala, e nenhuma gravação nova o diria
    if (!sala.prazo && q.um.get(id)?.escrito && salaPreenchida(sala.doc)) dizerOGravado(ws, sala.doc);
    const estados = [...sala.presenca.getStates().keys()];
    if (estados.length) {
      const p = cod.createEncoder();
      cod.writeVarUint(p, MSG_PRESENCA);
      cod.writeVarUint8Array(p, presenca.encodeAwarenessUpdate(sala.presenca, estados));
      enviar(ws, p);
    }
  }

  const paraFora = (l, eu) => ({
    id: l.id,
    meta: JSON.parse(l.meta),
    doc: JSON.parse(l.doc),
    revisao: l.revisao,
    origem: l.origem ?? undefined,
    criadoEm: l.criado_em,
    atualizadoEm: l.atualizado_em,
    criadoPor: { nome: nomeDoUsuario.get(l.dono_email)?.nome || l.dono_nome, email: l.dono_email }, // #467: o do cadastro
    publico: !!l.publico,
    meu: l.dono_email === eu.email,
    // o Roteiro escrito no PROMeiro (#189): o estado; a regra de quem escreve é a dele, não a do servidor aberto
    ...(l.escrito ? { escrito: l.escrito } : aberto ? { aberto: true } : {}),
    // a aprovação do escrito (#425): o estado e quem pode aprovar (a faixa da página)
    ...(l.escrito ? { aprovacao: aprovacao.deUm(l.id), podeAprovar: pode(eu, 'aprovar-roteiro') } : {}),
    // o roteiro da fila que saiu do Enviar (#194): o escrito de onde veio
    ...(l.escrito_de ? { escritoDe: l.escrito_de } : {}),
    // o arquivo que subiu, para baixar de novo
    ...(() => {
      const o = q.infoOriginal.get(l.id);
      return o ? { original: { nome: o.nome, tipo: o.tipo, tamanho: o.tamanho, em: o.em } } : {};
    })(),
    // só o dono sabe com quem compartilhou
    ...(l.dono_email === eu.email ? { compartilhadoCom: q.compartilhadoCom.all(l.id).map((c) => ({ email: c.email, editar: !!c.pode_editar })) } : {}),
  });

  /** Quem vê as versões guardadas do roteiro (o acesso de `acesso`): no modo privado o histórico é do dono, mostra o
      caminho todo do texto; #377: e de quem revisa; o escrito, de quem o lê. A revisão e o texto do card (#408). */
  const veAsVersoes = (a) => (a.linha?.escrito ? a.ler : a.meu || aberto || a.editar);
  /** As versões guardadas do roteiro como a linha do tempo as lista, a mais nova primeiro (#401: sem a "editou o texto"
      igual à anterior; a 201ª, a mais antiga, só serve de comparação para a seguinte). */
  function versoesDaLista(id) {
    const lidas = q.versoesParaALista.all(id).map((v) => ({ ...v, texto: textoDasVersoes.marca(id, v, () => q.versao.get(id, v.n)) }));
    // #417: a cópia do Enviar de um escrito: a "criação" dela é o texto escrito no PROMeiro (a frase diz "criou o texto")
    const doEscrito = !!q.escritoDe.get(id)?.escrito_de;
    return semAsIguais(lidas).filter((v) => lidas.length <= 200 || v !== lidas[0]).reverse().map((v) => versaoNaLista(v, doEscrito));
  }
  const versaoNaLista = (v, doEscrito) => ({ n: v.n, criadoEm: v.criado_em, por: { nome: v.por_nome, email: v.por_email }, motivo: v.motivo, ...(doEscrito ? { doEscrito: true } : {}) });
  /** #512: só a primeira de `versoesDaLista` (a mais nova que a linha do tempo lista), para o texto do card: a mesma regra
      (#401), mas o texto só é tirado das versões do fim até achar a que fica (em geral, a última e a de antes dela), e
      não das 201. null sem nenhuma. */
  function versaoMaisNovaDaLista(id) {
    const lidas = q.versoesParaALista.all(id);
    const marca = (v) => textoDasVersoes.marca(id, v, () => q.versao.get(id, v.n));
    // a 201ª, a mais antiga, só serve de comparação (como na lista)
    for (let i = lidas.length - 1; i >= (lidas.length > 200 ? 1 : 0); i--) {
      const v = lidas[i];
      if (v.motivo === NA_ANTERIOR) continue;
      if (i > 0 && v.motivo.trim() === 'edição' && marca(v) === marca(lidas[i - 1])) continue;
      return versaoNaLista(v, !!q.escritoDe.get(id)?.escrito_de);
    }
    return null;
  }
  /** #506: o texto de cada versão guardada, tirado uma vez só (a versão não muda): a marca dele, para comparar. */
  const textoDasVersoes = memoDoTextoDasVersoes({ calcular: textoGuardado });
  /** O texto corrido de uma versão guardada (o JSON da meta e do doc), o mesmo que o "ver" compara; null se não lê. */
  function textoGuardado(meta, doc) {
    try {
      return textoDaVersao(JSON.parse(meta), JSON.parse(doc));
    } catch {
      return null;
    }
  }

  /**
   * Guarda uma versão quando faz sentido: a primeira, a cada 5 min de edição, ou num marco (exportou, restaurou). #508:
   * a cópia do texto não é a versão do roteiro; exportar sem mudar o texto não guarda cópia.
   * #427: a primeira versão do Roteiro escrito no PROMeiro é a da primeira letra digitada ("começou", por quem
   * digitou), não a da criação vazia; e a primeira edição depois da reprovação fica guardada na hora ("corrigiu"), para
   * a linha do tempo contar a correção.
   */
  function versionar(id, eu, meta, doc, motivo, agora) {
    const ultima = q.ultimaVersao.get(id);
    if (ultima && ultima.meta === meta && ultima.doc === doc && motivo !== SUBSTITUIU) return;
    const escrito = !!q.um.get(id)?.escrito;
    if (!ultima && escrito && !temTexto(JSON.parse(doc))) return;
    const reprovadoEm = ultima && escrito && !motivo ? aprovacao.paraCorrigirDesde(id) : null;
    const corrigiu = !!reprovadoEm && Date.parse(ultima.criado_em) <= Date.parse(reprovadoEm);
    if (ultima && !motivo && !corrigiu && Date.parse(agora) - Date.parse(ultima.criado_em) < INTERVALO_VERSAO_MS) return;
    // #401: a edição que não muda o texto (a meta que o app preenche sozinho, a marca de uma arte) não vira versão.
    // #508: exportar também não: a cópia só fica quando o texto mudou desde a última
    if (ultima && (!motivo || motivo === 'exportou') && textoGuardado(ultima.meta, ultima.doc) === textoGuardado(meta, doc)) return;
    q.novaVersao.run(id, q.proximoN.get(id).n, agora, eu.email, eu.nome, motivo || (corrigiu ? 'corrigiu' : ultima ? 'edição' : escrito ? 'começou' : 'criação'), meta, doc);
  }

  const conteudoGuardado = (v) => conteudoEscrito(JSON.parse(v.meta), JSON.parse(v.doc));
  const mesmoConteudo = (a, b) => a.meta === b.meta && a.doc === b.doc;
  const marcaDoConteudo = (c) => createHash('sha256').update(c.meta).update('\n').update(c.doc).digest('base64');

  /**
   * O que alguém escreveu na versão que saiu do lugar vai para o histórico do roteiro de agora, com o nome de quem
   * escreveu, quando não está nele nem é o texto de onde a pessoa partiu. Dois textos só viram um quando são a mesma
   * aba, na mesma troca, e o novo é o guardado com um trecho a mais no mesmo lugar: nada do guardado se perde. A aba
   * de antes da atualização não diz qual é: vale a última guardada sem aba, da mesma pessoa.
   * @param quem { email, nome }
   * @param escrito { meta, doc } de quem escreveu
   * @param de { id, troca, aba } de onde ele partiu: o roteiro (este ou o anterior, já apagado), a troca e a aba
   * @param agora { meta, doc } do roteiro, em JSON
   */
  function guardarOQueFicou(id, quem, escrito, de, agora = q.um.get(id)) {
    const conteudo = conteudoEscrito(escrito.meta, escrito.doc);
    if (mesmoConteudo(conteudo, conteudoGuardado(agora))) return;
    const partiu = de.id === id ? versoesDaTroca(id, de.troca).some((v) => mesmoConteudo(conteudo, conteudoGuardado(v))) : sucessaoDe(de.id)?.jaTinha.includes(marcaDoConteudo(conteudo));
    if (partiu) return;
    const origem = `${de.id}:${de.troca}`;
    let anterior = null;
    for (const v of q.oQueFicouDa.iterate(id, origem)) {
      const guardado = conteudoGuardado(v);
      if (mesmoConteudo(conteudo, guardado)) return;
      if ((v.aba ?? '') !== (de.aba ?? '') || v.por_email !== quem.email) continue;
      if (conteudo.meta === guardado.meta && soUmTrechoAMais(guardado.doc, conteudo.doc)) anterior = v.n;
      else if (!de.aba) anterior = null;
    }
    const em = new Date().toISOString();
    const meta = JSON.stringify(metaNaDeAgora(escrito.meta, JSON.parse(agora.meta)));
    const doc = JSON.stringify(escrito.doc);
    if (anterior) q.trocarVersao.run(em, meta, doc, id, anterior);
    else q.guardarOQueFicou.run(id, q.proximoN.get(id).n, em, quem.email, quem.nome, NA_ANTERIOR, meta, doc, origem, de.aba || null);
  }
  /** A primeira e a última versão de uma troca: o texto de onde a pessoa partiu é uma delas. */
  const versoesDaTroca = (id, troca) => {
    const ate = q.trocaSeguinte.get(id, SUBSTITUIU, troca).n ?? Number.MAX_SAFE_INTEGER;
    return [q.primeiraDaTroca.get(id, troca, ate), q.ultimaDaTroca.get(id, troca, ate)].filter(Boolean);
  };

  /**
   * O texto do roteiro que sai do lugar, com quem mexeu nele por último: o da sala, quando ela tem o que ainda não foi
   * salvo, ou o do banco. null quando ninguém mexeu.
   */
  function oTextoQueSai(linha) {
    const doBanco = { meta: JSON.parse(linha.meta), doc: JSON.parse(linha.doc) };
    const revisou = linha.revisado_email ? { email: linha.revisado_email, nome: linha.revisado_nome } : null;
    const sala = salas.get(linha.id);
    const de = { id: linha.id, troca: trocaDo(linha.id), aba: sala?.abaDoAutor };
    if (sala && salaComTexto(sala.doc)) {
      const daSala = { meta: { ...doBanco.meta, ...sala.doc.getMap('meta').toJSON() }, doc: docDaSala(sala.doc) };
      if (!mesmoConteudo(conteudoEscrito(daSala.meta, daSala.doc), conteudoGuardado(linha))) return { quem: sala.autor ?? revisou ?? { email: linha.dono_email, nome: linha.dono_nome }, escrito: daSala, de };
    }
    return revisou && { quem: revisou, escrito: doBanco, de };
  }

  /**
   * Apaga o roteiro e deixa a lápide. Com a versão nova no lugar dele (`substituta`), o que se escreveu nele vai antes
   * para o histórico dela, e a lápide guarda para onde vai o que ainda chegar de quem está com ele aberto ou sem rede.
   */
  function apagarComLapide(linha, eu, substituta = null) {
    const { id } = linha;
    const versoes = [q.primeiraVersao.get(id), ...versoesDaTroca(id, trocaDo(id))].filter(Boolean);
    const [original, primeira = original] = versoes;
    const convidados = q.compartilhadoCom.all(id);
    const partida = [original, primeira].filter(Boolean).map(conteudoGuardado).map(marcaDoConteudo);
    const sucessao = { substituta, jaTinha: partida, editores: [linha.dono_email, ...convidados.filter((c) => c.pode_editar).map((c) => c.email)] };
    const lapidar = () => q.gravarLapide.run(id, String(JSON.parse(linha.meta)?.claquete ?? ''), eu.nome, eu.email, new Date().toISOString(), linha.publico ? 1 : 0, JSON.stringify([linha.dono_email, ...convidados.map((c) => c.email)]), JSON.stringify(sucessao));
    lapidar();
    const nova = noLugarDe(id);
    if (nova) {
      const sai = oTextoQueSai(linha);
      if (sai) guardarOQueFicou(nova, sai.quem, sai.escrito, sai.de);
      q.levarOQueFicou.run(nova, q.proximoN.get(nova).n, id, NA_ANTERIOR);
    }
    // o texto que estava salvo ao apagar também não é novidade de ninguém
    sucessao.jaTinha.push(marcaDoConteudo(conteudoGuardado(linha)));
    lapidar();
    q.apagar.run(id);
  }
  const sucessaoDe = (id) => JSON.parse(q.lapide.get(id)?.sucessao ?? 'null');
  /** O roteiro vivo que ficou no lugar do apagado (a nova também pode ter sido substituída); null sem nenhum. */
  function noLugarDe(id) {
    for (let vez = 0; vez < 200; vez++) {
      const substituta = sucessaoDe(id)?.substituta;
      if (!substituta) return null;
      if (q.um.get(substituta)) return substituta;
      id = substituta;
    }
    return null;
  }
  /** O roteiro cujo histórico recebe o que esta pessoa escreveu no apagado: só o de quem podia editar. */
  const historicoParaOApagado = (id, eu) => (pode(eu, 'revisar') && (aberto || sucessaoDe(id)?.editores.includes(eu.email)) ? noLugarDe(id) : null);

  /**
   * O roteiro `para` fica no lugar do `de` nas Produções dele, e a versão nova vai para a linha do tempo delas (#508): o
   * "herdar" da Fila, o reenvio (#338) e a resposta "é v2" (#515), que passa só a `producao` do card. Sem `de` (a
   * Produção do card ainda sem roteiro, que o envio liga), só a versão.
   */
  function passarORoteiroComAVersao(de, para, eu, producao) {
    const metaAntes = de ? JSON.parse(q.um.get(de)?.meta ?? 'null') : null;
    if (de) producoes.passarORoteiro(de, para, producao);
    anotarAVersaoDoRoteiro(para, metaAntes, JSON.parse(q.um.get(para)?.meta ?? 'null'), eu);
  }

  /**
   * #508: a versão do roteiro (a letra e a versão, `marcaDaLetraEVersao`) que mudou vai para a linha do tempo de cada
   * Produção ligada a ele, com quem e quando: a versão nova que ficou com o card ('nova') ou a resposta "já foi liberada
   * para exibição?" corrigida ('corrigida'). A V1 vai escrita. Fora de transação (o `doPROMeiro` abre a dele).
   * @param roteiroId o roteiro que está ligado às Produções agora
   */
  function anotarAVersaoDoRoteiro(roteiroId, metaAntes, metaDepois, eu, campo = 'nova') {
    try {
      const antes = marcaDaLetraEVersao(letraEVersaoDaFoto(metaAntes)) || 'V1';
      const depois = marcaDaLetraEVersao(letraEVersaoDaFoto(metaDepois)) || 'V1';
      if (antes === depois) return;
      for (const p of producoes.idsDoRoteiro(roteiroId)) producoes.doPROMeiro(p, [{ tipo: 'versao-do-roteiro', campo, antes, depois }], { email: eu.email, nome: eu.nome ?? eu.email });
    } catch (e) {
      console.warn(`[linha do tempo] não anotei a versão do roteiro ${roteiroId}: ${e instanceof Error ? e.message : e}`);
    }
  }

  /**
   * #427: a escrita e a aprovação do Roteiro escrito no PROMeiro, como eventos da linha do tempo da Produção que nasceu
   * dele (as versões guardadas, o mandou, o reprovou com o motivo e a conta dos comentários, o reenviou). A Produção de
   * um roteiro de fora, ou sem roteiro, não tem nenhum.
   */
  function eventosDoEscritoDaProducao(producao) {
    try {
      const copia = producoes.uma(producao)?.roteiroId;
      const escrito = copia ? q.escritoDe.get(copia)?.escrito_de : null;
      if (!escrito) return [];
      return eventosDaEscrita({ versoes: versoesDaLista(escrito), passos: aprovacao.passos(escrito), comentarios: comentarios.doRoteiro(escrito) });
    } catch (e) {
      console.warn(`[linha do tempo] não li a escrita da Produção ${producao}: ${e instanceof Error ? e.message : e}`);
      return [];
    }
  }

  /** A lápide do roteiro apagado, para quem podia lê-lo. */
  function lapideDe(id, eu) {
    const l = q.lapide.get(id);
    return l && (aberto || l.publico || l.por_email === eu.email || JSON.parse(l.leitores).includes(eu.email)) ? l : null;
  }

  /** O link de um roteiro que não existe mais: 410 com a lápide (a claquete, quem apagou, quando e, se houver, a
      versão nova), para quem podia lê-lo; 404 para os outros e para o que nunca existiu. */
  function lapide(res, id, eu) {
    const l = lapideDe(id, eu);
    if (!l) return json(res, 404, { erro: 'Roteiro não encontrado.' });
    const nova = noLugarDe(id);
    // sem ter sido substituído, a versão nova é o roteiro vivo (e legível) com a mesma chave da claquete, dos últimos 3 meses, como na fila
    const chave = chaveDoArquivo(l.claquete);
    const limite = new Date(Date.now() - 92 * 86_400_000).toISOString();
    const substituto = nova && acesso(nova, eu).ler ? nova : chave ? q.vivosDesde.all(limite).find((r) => r.id !== id && chaveDoArquivo(r.claquete ?? '') === chave && acesso(r.id, eu).ler)?.id : undefined;
    return json(res, 410, { claquete: l.claquete, por: l.por_nome, em: l.em, ...(substituto ? { substituto } : {}), ...(historicoParaOApagado(id, eu) ? { guardado: true } : {}) });
  }

  /** Envios em andamento, para o mesmo roteiro não virar dois cards. */
  const enviando = new Set();
  /** Os mesmos, pela promessa: a versão nova e o desligar esperam o envio terminar. */
  const enviosEmCurso = new Map();
  /** O que o envio grava não se perde com outro processo com o banco na mão: tenta de novo até conseguir. */
  async function comOBanco(gravar) {
    for (;;) {
      try {
        return gravar();
      } catch (e) {
        if (!/database is (locked|busy)/i.test(String(e?.message))) throw e;
        await new Promise((ok) => setTimeout(ok, TENTAR_DE_NOVO_MS));
      }
    }
  }
  const noMeioDe = (e) => JSON.parse(e?.no_meio ?? 'null');
  /**
   * #645: anota o envio que começa (ou o card que acabou de nascer), com o que falta saber para completá-lo depois.
   * @param noMeio { oque: 'envio' | 'aprovacao' (o card é novo) | 'atualizando' (o card já existia), itens: as artes do
   *   texto que vai, card: { id, url, nome, lista }, praca, por: quem aprovou, desde: a hora do
   *   primeiro reenvio ao card }
   */
  function anotarNoMeio(id, eu, estado, card, noMeio, em) {
    q.marcarEnvio.run(id, estado, card?.id ?? null, card?.url ?? null, null, '[]', em, eu.email, eu.nome);
    q.marcarNoMeio.run(JSON.stringify(noMeio), id);
  }
  /**
   * #645: o envio parou no meio (a queda do servidor, o erro depois de o card nascer). Com o card conhecido, o roteiro
   * fica com ele e volta a pedir o Enviar, que completa o mesmo card (`levarAoTrello`); sem saber do card, vira erro.
   * @returns o que contar a quem mandou
   */
  function ficouNoMeio(id, motivo) {
    const e = q.envio.get(id);
    if (!e) return { estado: 'erro', erro: motivo };
    const m = noMeioDe(e);
    const deQuem = [e.em, e.por_email, e.por_nome];
    if (!e.card_id && m?.oque !== 'atualizando') {
      q.marcarEnvio.run(id, 'erro', null, null, motivo.slice(0, 500), null, ...deQuem);
      return { estado: 'erro', erro: motivo };
    }
    const avisos = ['o envio parou no meio, confira o card e envie de novo para completar'];
    q.marcarEnvio.run(id, ENVIO_HERDADO, e.card_id, e.url, null, JSON.stringify(avisos), ...deQuem);
    q.marcarNoMeio.run(JSON.stringify(m ?? { oque: 'atualizando' }), id);
    try {
      // a Produção do card novo, com as artes que iam, sem esperar o aviso do Trello
      if (m?.card?.nome && m.card.lista) producaoDoEnvio(m.card, m.praca);
      if (e.card_id) producoes.ligarORoteiroDoCard(e.card_id);
      if (m?.card) producoes.artesDoEnvio(e.card_id, m.itens);
    } catch (erro) {
      console.warn(`[trello] a Produção do envio de ${id}, que parou no meio, fica para o aviso do Trello: ${erro instanceof Error ? erro.message : erro}`);
    }
    return { estado: 'enviado', url: e.url ?? undefined, avisos };
  }
  /** A versão nova que fica com o envio da anterior fica também com o que faltou dele. */
  const herdarOEnvio = (id, e, estado = e.estado) => {
    q.marcarEnvio.run(id, estado, e.card_id, e.url, estado === e.estado ? e.erro : null, e.avisos, e.em, null, e.por_nome);
    q.marcarNoMeio.run(e.no_meio, id);
  };
  /** #645: o Enviar que espera o prazo do desfazer. */
  const envioSegurado = criarEnvioSegurado({
    db,
    esperaMs: esperaDoEnvio,
    mudou: (id, eu) => avisarFila('alterado', id, eu),
    mandar: async ({ id, eu, meta, doc, corpo }) => {
      try {
        return await enviarAgora(eu, id, { ...q.um.get(id), meta, doc }, corpo);
      } catch (e) {
        const erro = e instanceof Error ? e.message : String(e);
        console.error(`[roteiros] o envio de ${id} não saiu: ${erro}`);
        try {
          // o herdado e o que já nasceu seguem com o estado deles
          await comOBanco(() => !q.envio.get(id) && q.marcarEnvio.run(id, 'erro', null, null, erro.slice(0, 500), null, new Date().toISOString(), eu.email, eu.nome));
          avisarFila('alterado', id, eu);
        } catch (e2) {
          console.error(`[roteiros] não anotei o erro do envio de ${id}: ${e2 instanceof Error ? e2.message : e2}`);
        }
        return { status: 500, corpo: { estado: 'erro', erro } };
      }
    },
  });
  // o servidor caiu no meio do envio
  for (const e of q.enviosNoMeio.all()) envioSegurado.contar(e.roteiro_id, e.por_email, ficouNoMeio(e.roteiro_id, 'o servidor reiniciou no meio do envio: confira no Trello antes de mandar de novo'));
  envioSegurado.retomar();

  /** O envio de um roteiro que vai ser substituído termina antes: a versão nova herda o card, em vez de criar outro. */
  async function terminarOEnvio(id) {
    if (envioSegurado.de(id)) await envioSegurado.executar(id);
    await enviosEmCurso.get(id)?.catch(() => {});
    // o card que ainda não leu o texto fica com o desta versão: a nova desce a partir dele
    const l = q.um.get(id);
    for (const pid of l ? producoes.idsDoRoteiro(id) : [])
      if (!producoes.textoDe(pid, { comHerdado: true })?.visto) checklistDoCard.guardarOTexto(pid, itensDoTexto(JSON.parse(l.meta), JSON.parse(l.doc)), l.atualizado_em);
  }

  /** Por que o Desfazer do Enviar não valeu, como a tela diz a quem pediu. */
  function porQueNaoDesfez(id, eu) {
    const espera = envioSegurado.de(id);
    if (espera) return `${espera.por} mandou este roteiro: só quem mandou desfaz.`;
    if (enviando.has(id)) return 'Não deu mais tempo de desfazer: o roteiro está sendo enviado agora.';
    const e = q.envio.get(id);
    if (e?.estado === 'erro') return `Não há o que desfazer: o envio não saiu (${e.erro}).`;
    if (e?.estado === 'duplicado') return e.por_email === eu.email ? 'Não há o que desfazer: este roteiro já estava no Trello, e nenhum card novo nasceu.' : `Não há o que desfazer: ${e.por_nome} marcou que este roteiro já está no Trello.`;
    if (e?.estado === 'enviado') return 'Não deu mais tempo de desfazer: o roteiro já foi enviado.';
    return 'Não há o que desfazer: este roteiro não foi enviado.';
  }

  async function rotaDoTrello(req, res, eu, id, oque) {
    if (!ID_VALIDO.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
    const { linha: atual, editar: podeEditar, ler: podeLer } = acesso(id, eu);
    if (!atual || !podeLer) return json(res, 404, { erro: 'Roteiro não encontrado.' });
    // o roteiro sendo escrito (#189) não está na fila: ele chega ao Trello (e à Produção, e à Pauta) só pelo Enviar (#194)
    // depois do Enviar (#194), quem vai é o roteiro da fila (a cópia do último envio), nunca o escrito
    if (oque === 'trello' && atual.escrito) return json(res, 409, { erro: atual.escrito === 'sendo-escrito' ? 'Este roteiro ainda está sendo escrito: ele vai para a fila pelo Enviar.' : 'Este roteiro vai pela fila: quem vai ao Trello é o último envio dele.' });

    if (oque === 'original' && req.method === 'GET') {
      // baixar o arquivo como subiu: quem lê o roteiro pode baixar
      const o = q.original.get(id);
      if (!o) return json(res, 404, { erro: 'O arquivo original deste roteiro não foi guardado.' });
      const ascii = o.nome.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
      res.writeHead(200, {
        'content-type': o.tipo || 'application/octet-stream',
        'content-length': o.dados.length,
        'content-disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(o.nome)}`,
        'cache-control': 'private, no-store',
      });
      return res.end(Buffer.from(o.dados));
    }
    if (oque === 'pdf') {
      // o roteiro em PDF, como vai para o card (para comparar com o que já está no Trello)
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req)) ?? {};
      const o = q.original.get(id);
      const artes = Array.isArray(corpo.artes) ? corpo.artes.slice(0, 200).map((a) => ({ texto: String(a?.texto ?? a ?? '').slice(0, 500), tipo: String(a?.tipo ?? '').slice(0, 40) })) : [];
      try {
        const v1 = q.primeiraVersao.get(id);
        const pdf = await trello.pdfDoRoteiro({ meta: JSON.parse(atual.meta), doc: JSON.parse(atual.doc), ...(v1 ? { docOriginal: JSON.parse(v1.doc), metaOriginal: JSON.parse(v1.meta) } : {}), ...(o?.texto ? { textoOriginal: JSON.parse(o.texto) } : {}), original: o ? { nome: o.nome, tipo: o.tipo, dados: Buffer.from(o.dados) } : null }, artes);
        res.writeHead(200, { 'content-type': 'application/pdf', 'content-length': pdf.dados.length, 'cache-control': 'private, no-store' });
        return res.end(Buffer.from(pdf.dados));
      } catch (e) {
        return json(res, 422, { erro: `Não consegui montar o PDF: ${e instanceof Error ? e.message : e}` });
      }
    }
    if (!podeEditar) return json(res, 403, { erro: 'Só quem pode editar o roteiro mexe no original e manda ele adiante.' });
    if (oque === 'original-texto') {
      if (req.method !== 'PUT') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req)) ?? {};
      const pars = Array.isArray(corpo.pars)
        ? corpo.pars.slice(0, 5000).map((par) => (Array.isArray(par) ? par.slice(0, 500).filter((r) => r && typeof r.t === 'string').map((r) => ({ t: r.t.slice(0, 5000), ...(r.u ? { u: 1 } : {}), ...(r.b ? { b: 1 } : {}), ...(r.i ? { i: 1 } : {}) })) : []))
        : null;
      if (!pars) return json(res, 400, { erro: 'Faltou o texto.' });
      if (!q.original.get(id)) return json(res, 404, { erro: 'O arquivo original deste roteiro não foi guardado.' });
      q.guardarTextoOriginal.run(JSON.stringify(pars), id);
      return json(res, 200, { ok: true });
    }
    if (oque === 'original') {
      if (req.method !== 'PUT') return json(res, 405, { erro: 'Método não permitido.' });
      const dados = await lerBinario(req, LIMITE_ORIGINAL);
      if (!dados.length) return json(res, 400, { erro: 'Arquivo vazio.' });
      let nome = 'roteiro';
      try {
        nome = decodeURIComponent(String(req.headers['x-arquivo'] || 'roteiro')).replace(/[\u0000-\u001f/\\]/g, '_').slice(0, 200);
      } catch {
        /* nome malformado: fica o padrão */
      }
      const tipo = String(req.headers['content-type'] || 'application/octet-stream').slice(0, 100);
      q.guardarOriginal.run(id, nome, tipo, dados, new Date().toISOString());
      return json(res, 200, { ok: true });
    }

    if (req.method === 'GET') {
      const espera = envioSegurado.de(id);
      if (espera) return json(res, 200, { estado: 'enviando', em: espera.em, por: espera.por });
      const e = q.envio.get(id);
      return json(res, 200, e ? { estado: e.estado, url: e.url, erro: e.erro, avisos: JSON.parse(e.avisos || '[]'), em: e.em, por: e.por_nome, volta: envioSegurado.voltaDe(id, eu) } : null);
    }
    if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
    const corpo = (await lerCorpo(req)) ?? {};
    // versão nova que substitui outra: o card que a anterior já tinha passa a ser desta
    if (typeof corpo.herdarDe === 'string') {
      if (!ID_VALIDO.test(corpo.herdarDe) || !acesso(corpo.herdarDe, eu).editar) return json(res, 404, { erro: 'Roteiro anterior não encontrado.' });
      // ADR 0015: a versão nova entra na Claquete da anterior (o apelido segue), com ou sem card
      claquetes.herdar(id, corpo.herdarDe);
      await terminarOEnvio(corpo.herdarDe);
      const e = q.envio.get(corpo.herdarDe);
      // #340: com card, igual ao reenvio do escrito (#347): a nova fica com o card e com a Produção (o "herdado") e entra
      // na Fila; o card e o Trello só mudam quando a revisão envia
      if (e && comCardHerdado(e)) {
        herdarOEnvio(id, e, ENVIO_HERDADO);
        // #508: a versão nova que ficou com o card, na linha do tempo dele
        passarORoteiroComAVersao(corpo.herdarDe, id, eu);
        avisarFila('alterado', id, eu);
      } else if (e) herdarOEnvio(id, e);
      return json(res, 200, { herdado: !!e });
    }
    // "é o mesmo roteiro que já está na produção": liga ao card que já existe, sem mandar nada
    if (corpo.jaEsta && typeof corpo.jaEsta.card === 'string' && /^[0-9a-zA-Z]{8,32}$/.test(corpo.jaEsta.card)) {
      envioSegurado.largar(id);
      q.marcarEnvio.run(id, 'duplicado', corpo.jaEsta.card, `https://trello.com/c/${corpo.jaEsta.card}`, null, null, new Date().toISOString(), eu.email, eu.nome);
      avisarFila('alterado', id, eu);
      return json(res, 200, { estado: 'duplicado', url: `https://trello.com/c/${corpo.jaEsta.card}` });
    }
    // #645: o Enviar espera o prazo do desfazer aqui; o Desfazer solta, e nada saiu
    if (corpo.desfazer === true) {
      if (!envioSegurado.desfazer(id, eu)) return json(res, 409, { erro: porQueNaoDesfez(id, eu) });
      console.log(`[roteiros] ${eu.email} desfez o envio de ${id}`);
      return json(res, 200, { desfeito: true });
    }
    const espera = envioSegurado.de(id);
    // o mesmo pedido outra vez (a rede que caiu na resposta) não começa outra espera
    if (espera && corpo.segurar === true && espera.email === eu.email) return json(res, 200, { estado: 'enviando' });
    if (espera || enviando.has(id)) return json(res, 409, { erro: 'Este roteiro já está sendo enviado.' });
    // "enviando" sem envio nenhum em curso: não prende a pessoa, que confere antes de mandar de novo
    if (q.envio.get(id)?.estado === 'enviando') {
      const parou = ficouNoMeio(id, 'o envio parou no meio: confira no Trello antes de mandar de novo');
      avisarFila('alterado', id, eu);
      if (parou.erro) return json(res, 409, { erro: parou.erro });
    }
    const recusa = jaEnviado(q.envio.get(id), corpo);
    if (recusa) return json(res, recusa.status, recusa.corpo);
    if (corpo.segurar === true) {
      const { artes, texto, deNovo } = corpo;
      envioSegurado.segurar(id, eu, { meta: atual.meta, doc: atual.doc, corpo: { artes, texto, deNovo } });
      return json(res, 200, { estado: 'enviando' });
    }
    const feito = await enviarAgora(eu, id, atual, corpo);
    return json(res, feito.status, feito.corpo);
  }

  /** O roteiro que já foi não vai de novo (sem o `deNovo`); o herdado vai, ao card que já existe. */
  const jaEnviado = (e, corpo) =>
    e?.estado === 'enviado' && !corpo.deNovo ? { status: 409, corpo: { erro: trello.ligado ? 'Este roteiro já está no Trello.' : 'Este roteiro já está na Produção.', url: e.url } } : null;

  /** O Enviar da revisão, sem espera. @returns { status, corpo } */
  function enviarAgora(eu, id, atual, corpo) {
    const indo = levarAoTrello(eu, id, atual, corpo);
    // o segundo pedido só ouve que o primeiro está indo
    if (enviosEmCurso.has(id)) return indo;
    enviosEmCurso.set(id, indo);
    // #645: o roteiro mexido na espera ou com o envio no meio: a mudança desce para o card agora
    return indo.then((r) => (r.corpo.estado === 'enviado' && textoMudou(id, null), r)).finally(() => enviosEmCurso.delete(id));
  }

  async function levarAoTrello(eu, id, atual, corpo) {
    const antes = q.envio.get(id);
    // #347: o reenvio que ficou com o card (o "herdado"): a revisão envia as artes ao card que já existe
    // #426: a cópia do aprovado sem o Trello: a Produção nasceu sem card, e a revisão leva as artes a ela
    // #645: o card novo que ficou pela metade: o mesmo envio de novo, que completa o card
    const parou = antes?.estado === ENVIO_HERDADO && antes.card_id && trello.ligado ? noMeioDe(antes) : null;
    const completar = parou && parou.oque !== 'atualizando' ? { id: antes.card_id, url: antes.url, em: antes.em } : null;
    if (!completar && antes?.estado === ENVIO_HERDADO && (antes.card_id || producoes.idsDoRoteiro(id).length)) return enviarAoCardHerdado(eu, id, antes, atual, corpo);
    const recusa = jaEnviado(antes, corpo);
    if (recusa) return recusa;
    // #584 (ADR 0013): sem o Trello, o Enviar do roteiro de fora faz a Produção nascer no PROMeiro, como a aprovação
    if (!trello.ligado) return enviarSemOTrello(eu, id, antes, atual, corpo);
    if (enviando.has(id)) return { status: 409, corpo: { erro: 'Este roteiro já está sendo enviado.' } };
    enviando.add(id);
    const agora = new Date().toISOString();
    const [meta, doc] = [JSON.parse(atual.meta), JSON.parse(atual.doc)];
    const itens = itensDoTexto(meta, doc);
    const doCard = (card) => producoes.idsDoRoteiro(id).filter((pid) => producoes.cardsDe([pid])[pid] === card);
    let noMeio = parou ?? { oque: 'envio', itens };
    let acabou = false;
    const anotar = (card) => anotarNoMeio(id, eu, completar ? 'enviado' : 'enviando', card, noMeio, agora);
    try {
      await comOBanco(() => anotar(completar));
      avisarFila('alterado', id, eu);
      if (completar) {
        producoes.ligarORoteiroDoCard(completar.id);
        // o que mudou no roteiro desde o envio que parou desce como sempre: o que o design já mudou no card fica
        for (const pid of doCard(completar.id)) {
          await comOBanco(() => checklistDoCard.guardarOTexto(pid, parou.itens, agora));
          await checklistDoCard.sincronizar(pid, { forcar: true, quem: { email: eu.email, nome: eu.nome || eu.email } });
        }
      }
      const o = q.original.get(id);
      const base = env.PROMEIRO_URL ? env.PROMEIRO_URL.replace(/\/+$/, '') : '';
      const v1 = q.primeiraVersao.get(id);
      const r = await trello.enviar({
        meta,
        doc,
        ...(v1 ? { docOriginal: JSON.parse(v1.doc), metaOriginal: JSON.parse(v1.meta) } : {}),
        ...(o?.texto ? { textoOriginal: JSON.parse(o.texto) } : {}),
        artes: Array.isArray(corpo.artes)
          ? corpo.artes.slice(0, 200).map((a) => (typeof a === 'string' ? a.slice(0, 500) : { texto: String(a?.texto ?? '').slice(0, 500), tipo: String(a?.tipo ?? '').slice(0, 40), existe: !!a?.existe, complexidade: nivelDeComplexidade(a?.complexidade), usoDeIa: nivelDeUsoDeIa(a?.usoDeIa) }))
          : [],
        texto: typeof corpo.texto === 'string' ? corpo.texto.slice(0, 200_000) : '',
        original: o ? { nome: o.nome, tipo: o.tipo, dados: Buffer.from(o.dados) } : null,
        endereco: base ? `${base}/#/r/${id}` : '',
        roteiro: id,
        ...(completar ? { completar } : {}),
        aoCriarOCard: ({ praca, ...card }) => {
          noMeio = { ...noMeio, itens, card, praca };
          void comOBanco(() => !acabou && anotar(card)).catch((e) => console.warn(`[trello] não anotei o card de ${id} no meio do envio: ${e instanceof Error ? e.message : e}`));
        },
      });
      acabou = true;
      const estado = r.duplicado ? 'duplicado' : 'enviado';
      await comOBanco(() => guardarOEnvio(r, estado));
      if (completar) {
        const pids = doCard(r.card.id);
        if (!pids.length) r.avisos.push('confira o checklist do card: a Produção dele ainda não chegou');
        for (const pid of pids) {
          await mudancaDeArte.completarOChecklist(pid);
          if (parou.oque === 'aprovacao' && parou.por) await comOBanco(() => producoes.anotarAAprovacao(pid, 'aprovou', parou.por));
        }
        await comOBanco(() => q.marcarNoMeio.run(null, id));
      }
      if (r.avisos?.length) console.warn(`[trello] ${id}: ${r.avisos.join(' · ')}`);
      return { status: 200, corpo: { estado, url: r.card?.url, avisos: r.avisos ?? [] } };
    } catch (e) {
      acabou = true;
      const erro = e instanceof Error ? e.message : String(e);
      console.error(`[trello] ${id}: ${erro}`);
      const parou = await comOBanco(() => ficouNoMeio(id, erro));
      return { status: parou.estado === 'erro' ? 422 : 200, corpo: parou };
    } finally {
      enviando.delete(id);
      avisarFila('alterado', id, eu);
    }

    /** O fim do envio, no banco: pode rodar de novo inteiro, se o banco estava ocupado no meio. */
    function guardarOEnvio(r, estado) {
      q.marcarEnvio.run(id, estado, r.card?.id ?? null, r.card?.url ?? null, null, JSON.stringify(r.avisos ?? []), new Date().toISOString(), eu.email, eu.nome);
      if (completar) q.marcarNoMeio.run(JSON.stringify(noMeio), id);
      // #354: a Produção do card novo nasce agora, pelo card que o envio criou (o aviso dele só confirma)
      if (estado === 'enviado' && r.card?.id && r.card.nome && r.card.lista) producaoDoEnvio(r.card, r.praca);
      // #515: a resposta "é v2" (o card que já existe recebe este roteiro): a Produção do card passa para ele (ou, sem
      // roteiro, liga a ele logo abaixo), e a versão nova vai para a linha do tempo do card (#508)
      const daV2 = r.v2 && r.card?.id ? producoes.roteiroDoCard(r.card.id) : null;
      // #322: o aviso do card novo chega antes de o envio terminar: a Produção dele ganha o Roteiro agora
      if (r.card?.id) producoes.ligarORoteiroDoCard(r.card.id);
      if (daV2 && daV2.roteiro !== id) passarORoteiroComAVersao(daV2.roteiro, id, eu, daV2.producao);
      // #324: as artes e a quantidade do envio na Produção do card, na hora (sem ler de volta a coluna do Teable)
      if (r.card?.id && Array.isArray(r.artes) && producoes.artesDoEnvio(r.card.id, r.artes)) avisarAsTelas();
      // #645: o que o card tem do roteiro é o que foi enviado; a próxima mudança do texto parte daí
      if (estado === 'enviado' && r.card?.id) for (const pid of doCard(r.card.id)) checklistDoCard.guardarOTexto(pid, itens, new Date().toISOString());
      // os membros que o card ganhou do card do filme (#282): os designers da Produção (pelo nome do cadastro do designer)
      if (r.card?.id && r.membros?.length) {
        const porMembro = new Map(pessoas.designersAtivos().filter((d) => d.membro).map((d) => [d.membro, d.nome]));
        producoes.designersDoEnvio(r.card.id, r.membros.map((m) => porMembro.get(m.id) || m.nome));
      }
      // o que entra no acervo da atração quando o card sair: só as artes novas (as que já existiam, não), com o tipo (sigla),
      // a complexidade (1–3; a sem marca, 1) e o uso de IA (#548, 0–4)
      if (estado === 'enviado' && Array.isArray(corpo.artes))
        q.guardarArtesNovas.run(JSON.stringify(corpo.artes.filter((a) => a && !a.existe).map((a) => ({ texto: String(a?.texto ?? a).slice(0, 500), tipos: (Array.isArray(a?.tipos) ? a.tipos : a?.tipo ? [a.tipo] : []).map((t) => String(t).slice(0, 40)).slice(0, 12), complexidade: nivelDeComplexidade(a?.complexidade), usoDeIa: nivelDeUsoDeIa(a?.usoDeIa) }))), String(JSON.parse(atual.meta).programa ?? '').slice(0, 200), String(JSON.parse(atual.meta).dataExibicao ?? '').slice(0, 10) || null, id);
      // as que quem revisa confirmou que já existem (✓) entram no acervo da atração agora (ou no do filme do dia, numa
      // sessão): da próxima vez que ela pedir a mesma arte, já vem riscada. As que já estavam lá não repetem
      if (estado === 'enviado' && Array.isArray(corpo.artes) && acervo.ligado && acervo.grava) {
        const metaAtual = JSON.parse(atual.meta);
        const existentes = corpo.artes
          .filter((a) => a && typeof a === 'object' && a.existe && String(a.texto ?? '').trim())
          .map((a) => ({ texto: String(a.texto).slice(0, 500), tipos: (Array.isArray(a.tipos) ? a.tipos : a.tipo ? [a.tipo] : []).map((t) => String(t).slice(0, 40)).filter(Boolean).slice(0, 12) }));
        if (existentes.length)
          void acervo
            .registrar({ atracao: String(metaAtual.programa ?? ''), data: String(metaAtual.dataExibicao ?? '').slice(0, 10), artes: existentes })
            .then((n) => n && console.log(`[acervo] ${metaAtual.programa}: ${n} ${n === 1 ? 'arte confirmada' : 'artes confirmadas'} na revisão`))
            .catch((e) => console.warn(`[acervo] não guardei as confirmadas de ${id}: ${e instanceof Error ? e.message : e}`));
      }
    }
  }

  /** A Produção sem card de um roteiro (#426, #584): a praça dele (sem ela, a padrão), a claquete, a atração e a data. */
  const daProducaoSemCard = (meta) => ({
    claquete: String(meta.claquete),
    praca: (pracaDaSigla(pracas, String(meta.praca ?? '')) ?? pracaPadrao(pracas))?.sigla ?? '',
    atracao: String(meta.programa ?? '') || null,
    exibicao: /^\d{4}-\d{2}-\d{2}$/.test(String(meta.dataExibicao ?? '')) ? meta.dataExibicao : null,
  });

  /**
   * O Enviar da revisão sem o Trello (#584, ADR 0013): o roteiro de fora vira Produção no PROMeiro, sem card, na Entrada
   * da praça, com as artes do texto revisado, como o aprovado na escrita (#426). Nada falha nem avisa por falta do
   * Trello. O que já tem a Produção (o enviar de novo) leva as artes a ela, como o reenvio herdado.
   */
  async function enviarSemOTrello(eu, id, antes, atual, corpo) {
    if (producoes.idsDoRoteiro(id).length) return enviarAoCardHerdado(eu, id, { card_id: null, url: null, avisos: '[]', ...antes }, atual, corpo);
    if (enviando.has(id)) return { status: 409, corpo: { erro: 'Este roteiro já está sendo enviado.' } };
    enviando.add(id);
    try {
      const meta = JSON.parse(atual.meta);
      const quem = { email: eu.email, nome: eu.nome || eu.email };
      const pid = producoes.criarSemCard({ ...daProducaoSemCard(meta), artes: itensDoTexto(meta, JSON.parse(atual.doc)), roteiro: id, quem });
      q.marcarEnvio.run(id, 'enviado', null, null, null, '[]', new Date().toISOString(), eu.email, eu.nome);
      avisarAsTelas();
      console.log(`[roteiros] ${eu.email} enviou ${id}: a Produção ${pid} nasceu sem card`);
      return { status: 200, corpo: { estado: 'enviado', avisos: [], nasceu: true } };
    } finally {
      enviando.delete(id);
      avisarFila('alterado', id, eu);
    }
  }

  /** O envio anterior deixa o card para a cópia nova (#347): enviado, já ligado a um card que existe, ou herdado. */
  const comCardHerdado = (e) => !!e?.card_id && (e.estado === 'enviado' || e.estado === 'duplicado' || e.estado === ENVIO_HERDADO);

  /**
   * O Enviar da revisão de um reenvio (#347): a V2 ou a letra nova que ficou com o card do envio anterior. Nenhum card
   * novo: o texto revisado chega ao card que já existe pela mudança de arte (servidor/mudanca-de-arte.mjs), com o nome de
   * quem enviou: a Produção, o nome do item no checklist do Trello, o item novo e a coluna das artes do Teable. Nada
   * novo no fluxo do Trello.
   */
  async function enviarAoCardHerdado(eu, id, e, atual, corpo = {}) {
    if (enviando.has(id)) return { status: 409, corpo: { erro: 'Este roteiro já está sendo enviado.' } };
    enviando.add(id);
    const parou = !!e.no_meio;
    const desde = noMeioDe(e)?.desde ?? new Date().toISOString();
    const guardados = parou ? '[]' : (e.avisos ?? '[]');
    try {
      await comOBanco(() => anotarNoMeio(id, eu, 'enviado', { id: e.card_id, url: e.url }, { oque: 'atualizando', desde }, new Date().toISOString()));
      const jaTem = e.card_id && trello.jaNoCard ? await trello.jaNoCard(e.card_id, parou ? desde : null) : null;
      // a Produção do card que ainda não estava ligada a esta cópia (o card visto depois do reenvio) passa a estar
      if (!producoes.idsDoRoteiro(id).length && e.card_id) producoes.ligarORoteiroDoCard(e.card_id);
      const quem = { email: eu.email, nome: eu.nome || eu.email };
      // #487: o texto revisado desce para a cópia das artes do card (a intocada atualiza, a mexida avisa, a nova entra, a
      // que saiu fica se feita e some se não)
      for (const pid of producoes.idsDoRoteiro(id)) {
        await checklistDoCard.sincronizar(pid, { quem, soTexto: true });
        // #645: o reenvio que parou no meio mudou as artes daqui, e nem todas chegaram ao card
        if (parou && jaTem?.fora !== 'apagado') await mudancaDeArte.completarOChecklist(pid);
        if (jaTem?.fora) producoes.marcarForaDoTrello(pid, jaTem.fora);
      }
      avisarAsTelas();
      // #340: como o fluxo antigo (o atualizarCard), o card ganha o PDF da versão nova e o comentário de quem enviou
      const avisos = [];
      const semOCard = jaTem?.fora === 'apagado';
      if (semOCard) avisos.push('o card foi apagado no Trello, e a versão nova ficou só no PROMeiro');
      else if (e.card_id) avisos.push(...(await versaoNovaNoCard(e.card_id, id, atual, corpo, quem, parou ? jaTem : null)));
      if (jaTem?.fora === 'arquivado') avisos.push('o card está arquivado no Trello');
      await comOBanco(() => q.marcarEnvio.run(id, 'enviado', e.card_id, e.url, null, guardados, new Date().toISOString(), eu.email, eu.nome));
      console.log(`[roteiros] ${eu.email} enviou a revisão de ${id} ${e.card_id ? 'ao card que já existia' : 'à Produção (sem card)'}`);
      return { status: 200, corpo: { estado: 'enviado', url: semOCard ? undefined : (e.url ?? undefined), avisos, ...(semOCard ? { semOCard } : {}) } };
    } catch (erro) {
      const motivo = erro instanceof Error ? erro.message : String(erro);
      console.error(`[trello] ${id}: ${motivo}`);
      return { status: 200, corpo: await comOBanco(() => ficouNoMeio(id, motivo)) };
    } finally {
      enviando.delete(id);
      avisarFila('alterado', id, eu);
    }
  }

  /**
   * A versão nova no card que já existe (#340): o PDF dela anexado e o comentário "V2 enviada por Fulano", o que o envio
   * antigo de uma versão nova fazia (o atualizarCard do servidor/trello.mjs). Nada novo no fluxo do Trello. Nunca
   * lança: o que o Trello recusa vira aviso.
   * @param jaTem no reenvio que parou no meio, o que o card já recebeu dele (trello.jaNoCard), que não vai de novo
   * @returns os avisos
   */
  async function versaoNovaNoCard(card, id, linha, corpo, quem, jaTem = null) {
    if (!trello.ligado || !trello.pdfDoRoteiro || !linha) return [];
    const avisos = [];
    const meta = JSON.parse(linha.meta);
    const marca = marcaDaLetraEVersao(letraEVersaoDaFoto(meta)) || 'Versão nova';
    try {
      const o = q.original.get(id);
      const v1 = q.primeiraVersao.get(id);
      const artes = Array.isArray(corpo.artes) ? corpo.artes.slice(0, 200).map((a) => (typeof a === 'string' ? a.slice(0, 500) : { texto: String(a?.texto ?? '').slice(0, 500), tipo: String(a?.tipo ?? '').slice(0, 40) })) : [];
      const pdf = await trello.pdfDoRoteiro(
        { meta, doc: JSON.parse(linha.doc), ...(v1 ? { docOriginal: JSON.parse(v1.doc), metaOriginal: JSON.parse(v1.meta) } : {}), ...(o?.texto ? { textoOriginal: JSON.parse(o.texto) } : {}), original: o ? { nome: o.nome, tipo: o.tipo, dados: Buffer.from(o.dados) } : null },
        artes,
      );
      const nome = pdf?.nome.replace(/(\.pdf)$/i, ` ${marca}$1`);
      if (pdf && !jaTem?.anexos.includes(nome)) await trello.anexarNoCard(card, { nome, mime: 'application/pdf', dados: pdf.dados });
    } catch (e) {
      avisos.push(`anexar o roteiro novo: ${e instanceof Error ? e.message : e}`);
    }
    try {
      if (!jaTem?.comentarios.some((c) => c.startsWith(`${marca} enviada por `))) await trello.comentar(card, `${marca} enviada por ${quem.nome}`);
    } catch (e) {
      avisos.push(`comentar no card: ${e instanceof Error ? e.message : e}`);
    }
    if (avisos.length) console.warn(`[trello] ${id}: ${avisos.join(' · ')}`);
    return avisos;
  }

  /* ---------- a aprovação do roteiro escrito no PROMeiro (#425) ---------- */

  /** O texto do escrito aprovado mudou (a sala ou o PUT): volta para aprovação, por quem mudou. A Produção que nasceu
      da aprovação fica onde está, e a linha do tempo dela conta (#426). */
  function textoDoAprovadoMudou(id, doc, quem, meta, docAntes = null) {
    try {
      // P18 (teste de uso, 19/12/2026): em aprovação, o texto que passa a ser (ou deixa de ser) o mandado avisa as telas
      // abertas do roteiro (a faixa de quem aprova diz "mudou depois de mandar"); o texto não anota mudança sozinho
      if (docAntes && aprovacao.mudouDepoisDeMandar(id, JSON.parse(docAntes)) !== aprovacao.mudouDepoisDeMandar(id, doc)) void cache.publicar(FILA, { tipo: 'mudou', roteiros: [id] }).catch(() => {});
      if (!aprovacao.textoGravado(id, doc, quem, meta)) return;
      console.log(`[aprovação] o texto de ${id} mudou depois de aprovado (${quem.email}): voltou para aprovação`);
      const copia = q.copiaDoEscrito.get(id);
      const ids = copia ? producoes.idsDoRoteiro(copia.id) : [];
      for (const pid of ids) producoes.anotarAAprovacao(pid, 'mudou', quem);
      if (ids.length) avisarAsTelas();
    } catch (e) {
      console.warn(`[aprovação] ${id}: ${e instanceof Error ? e.message : e}`);
    }
  }

  /**
   * A aprovação do roteiro: GET …/roteiros-escritos/<id>/aprovacao → { aprovacao, passos, podeAprovar }; POST
   * { acao: 'mandar' | 'aprovar' | 'reprovar', motivo? }. Manda quem escreve o roteiro (qualquer redator dele); aprova e
   * reprova quem tem "aprovar roteiro". Reprovar aceita um motivo, e nada é obrigatório: os comentários presos ao texto
   * são os de sempre (#192). Aprovar faz a Produção nascer (#426).
   * #433: mandar pede o título e a praça (sem um deles, 409 com o motivo e `falta`); a primeira aprovação pede a praça
   * (a do roteiro ou a que o aprovador trocou, em `conferida.praca`); a reaprovação (o texto mudou depois de aprovado)
   * pede `liberada`, a resposta de "já foi liberada para exibição?" (não: V2; sim: a letra B), e não muda a praça.
   */
  async function rotaDaAprovacao(req, res, eu, id) {
    if (!ID_VALIDO.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
    const { linha, editar, ler } = acesso(id, eu);
    if (!linha || !ler) return json(res, 404, { erro: 'Roteiro não encontrado.' });
    if (!linha.escrito) return json(res, 409, { erro: 'Este roteiro chegou de fora: ele não passa pela aprovação.' });
    const aprova = pode(eu, 'aprovar-roteiro');
    // #460: para quem aprova, o que ele leu antes desta volta (a faixa marca o que mudou desde então)
    if (req.method === 'GET') {
      // P18: o texto de agora (o da sala aberta, ou o gravado) diz se mudou depois de mandar
      const sala = salas.get(id);
      const docAgora = sala && salaPreenchida(sala.doc) ? docDaSala(sala.doc) : JSON.parse(linha.doc);
      const a = aprovacao.deUm(id);
      return json(res, 200, { aprovacao: a && { ...a, mudouDepoisDeMandar: aprovacao.mudouDepoisDeMandar(id, docAgora) }, passos: aprovacao.passos(id), podeAprovar: aprova, ...(aprova ? { leitura: aprovacao.leitura(id) } : {}) });
    }
    if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
    const corpo = (await lerCorpo(req)) ?? {};
    const acao = corpo.acao;
    // #645: o Desfazer do Mandar para aprovar e do Reprovar. O aprovar não entra: a Produção já nasceu
    if (acao === 'desfazer') {
      const r = aprovacao.desfazer(id, eu);
      if ('erro' in r) return json(res, 409, { erro: r.erro, aprovacao: aprovacao.deUm(id) });
      console.log(`[aprovação] ${eu.email} desfez o último passo do roteiro ${id}`);
      return json(res, 200, { aprovacao: r.aprovacao, podeAprovar: aprova });
    }
    if (!ehAcaoDaAprovacao(acao)) return json(res, 400, { erro: 'Diga o que fazer: mandar, aprovar ou reprovar.' });
    if (!podeNaAprovacao(acao, { escreve: editar, aprova })) return json(res, 403, { erro: acao === 'mandar' ? 'Só quem escreve o roteiro o manda para aprovação.' : 'Só quem tem a permissão de aprovar roteiro aprova e reprova.' });
    // o mandar e o aprovar guardam o texto: com a sala aberta, ela grava agora, para o passo (e a cópia da fila) levar o
    // texto que está na folha, e não o da última gravação
    const sala = acao === 'reprovar' ? null : salas.get(id);
    if (sala && salaPreenchida(sala.doc)) {
      clearTimeout(sala.prazo);
      sala.gravar();
    }
    const gravada = sala ? q.um.get(id) : linha;
    const doc = JSON.parse(gravada.doc);
    const meta = JSON.parse(gravada.meta);
    if (acao === 'mandar' && emBranco(meta, doc)) return json(res, 409, { erro: 'O roteiro está em branco: escreva antes de mandar para aprovação.' });
    const siglas = siglasDasPracas(pracas);
    if (acao === 'mandar') {
      // #433: o título e a praça como estão agora (na sala aberta, o que ela diz: o título e a praça andam por ela)
      if (sala && salaPreenchida(sala.doc)) Object.assign(meta, sala.doc.getMap('meta').toJSON());
      const falta = faltaParaMandar(meta, siglas);
      if (falta.length) return json(res, 409, { erro: motivoDaFalta(falta), falta, aprovacao: aprovacao.deUm(id) });
    }
    let conferida = corpo.conferida && typeof corpo.conferida === 'object' ? { ...corpo.conferida } : null;
    const reaprovacao = acao === 'aprovar' && !!q.fotosDoEscrito.get(id);
    if (acao === 'aprovar' && aprovacao.deUm(id)?.estado === 'em-aprovacao') {
      // #433: a praça que o aprovador trocou só vale se for uma das registradas, e só até a primeira aprovação (a
      // Produção nasce na Entrada dela e fica lá)
      const trocada = typeof conferida?.praca === 'string' ? pracaDaSigla(pracasDoTrello(pracas), conferida.praca.trim())?.sigla : undefined;
      if (conferida) delete conferida.praca;
      if (reaprovacao) {
        if (typeof corpo.liberada !== 'boolean') return json(res, 400, { erro: 'Responda se a chamada já foi liberada para exibição.', aprovacao: aprovacao.deUm(id) });
      } else {
        if (trocada) conferida = { ...conferida, praca: trocada };
        if (!trocada && faltaParaMandar({ titulo: 'x', praca: meta.praca }, siglas).length) return json(res, 409, { erro: 'Falta a praça: escolha a praça do roteiro antes de aprovar.', falta: ['praca'], aprovacao: aprovacao.deUm(id) });
      }
    }
    // #460: a praça que vale no aprovar é a que o aprovador trocou (a meta guardada com o passo)
    const metaDoPasso = acao === 'aprovar' && typeof conferida?.praca === 'string' ? { ...meta, praca: conferida.praca } : meta;
    const feito = aprovacao.agir(id, acao, eu, { doc, meta: metaDoPasso, motivo: motivoLimpo(corpo.motivo) });
    if ('erro' in feito) return json(res, 409, { erro: feito.erro, aprovacao: aprovacao.deUm(id) });
    console.log(`[aprovação] ${eu.email} ${acao === 'mandar' ? 'mandou para aprovação' : acao === 'aprovar' ? 'aprovou' : 'reprovou'} o roteiro ${id}`);
    if (acao !== 'aprovar') return json(res, 200, { aprovacao: feito.aprovacao, podeAprovar: aprova });
    // #426: aprovado, a Produção nasce (e o roteiro vai para a fila). O que falhar não desfaz a aprovação: fica o aviso
    const nasceu = await nascerNaAprovacao(id, eu, conferida, reaprovacao ? corpo.liberada : undefined);
    return json(res, 200, { aprovacao: feito.aprovacao, podeAprovar: aprova, ...('erro' in nasceu ? { aviso: `A Produção não nasceu: ${nasceu.erro}` } : nasceu) });
  }

  /**
   * O que a aprovação faz nascer (#426, ADR 0013), por um caminho só: o envio para a fila (a cópia que a arte revisa,
   * `gravarOEnvio`, com a claquete proposta) e a Produção, na Entrada da praça e no "para escalar" da Pauta (sem dia).
   * Com o Trello, o card nasce na entrada da praça (o envio de sempre, `trello.enviar`), e a Produção nasce por ele; a
   * cópia fica "herdada" (o card já existe; a revisão leva as artes a ele). Sem o Trello (ou com ele recusando), a
   * Produção nasce só no PROMeiro, sem card, sem erro; o aviso só quando o Trello está ligado e falhou. A reaprovação
   * (o texto mudou depois de aprovado) troca a cópia pela versão nova, que fica com a Produção que já existe: nenhuma
   * outra nasce, e o card fica onde está. Nunca lança.
   * #433: a reaprovação leva a resposta de "já foi liberada para exibição?" (`liberada`): não, a versão seguinte (V2);
   * sim, a letra seguinte (B), a regra do Enviar. E o Trello que responde "duplicado" (a claquete já entrou hoje por
   * outro caminho): o roteiro se liga à Produção do card que já existe, e nenhuma outra nasce; sem essa Produção no
   * PROMeiro, nasce sem card, com o aviso.
   * @param conferida o que o navegador conferiu (a claquete, a atração, a data, o editor, a praça), opcional
   * @param liberada a resposta da liberação, na reaprovação
   * @returns { producao: { id, nova, ligada? }, fila: id da cópia, aviso? } ou { erro }
   */
  async function nascerNaAprovacao(id, eu, conferida = null, liberada = undefined) {
    const quem = { email: eu.email, nome: eu.nome || eu.email };
    try {
      const linha = q.um.get(id);
      const voc = await Promise.resolve(vocabulario.ler?.()).catch(() => null);
      if (voc) registrarVocabulario(voc);
      const corpo = envioDaAprovacao({ meta: JSON.parse(linha.meta), doc: JSON.parse(linha.doc), conferida });
      const reenvio = !!q.fotosDoEscrito.get(id);
      // #433: a versão nova do aprovado segue a resposta de "já foi liberada para exibição?": V2 (não) ou a letra B (sim)
      const feito = await gravarOEnvio(id, eu, { ...corpo, ...(reenvio ? { liberada: liberada === true } : {}) });
      if (feito.status !== 201) return { erro: feito.corpo.erro };
      const copia = feito.corpo.copia.id;
      avisarAsTelas();
      const ja = producoes.idsDoRoteiro(copia);
      if (ja.length) {
        const marca = marcaDaLetraEVersao(letraEVersaoDaFoto(feito.corpo.copia.meta)) || '';
        for (const pid of ja) producoes.anotarAAprovacao(pid, 'reaprovou', quem, marca || null);
        return { producao: { id: ja[0], nova: false }, fila: copia };
      }
      // #645: o envio da aprovação conta como os outros: o desligar espera, e ninguém manda a cópia no meio dele
      const nascendo = nascerACopia(id, copia, eu, quem);
      enviando.add(copia);
      enviosEmCurso.set(copia, nascendo);
      return await nascendo.finally(() => {
        enviando.delete(copia);
        enviosEmCurso.delete(copia);
        avisarFila('alterado', copia, eu);
      });
    } catch (e) {
      console.error(`[aprovação] a Produção de ${id} não nasceu: ${e instanceof Error ? e.stack : e}`);
      return { erro: e instanceof Error ? e.message : String(e) };
    }
  }

  /** A Produção da cópia que a aprovação pôs na Fila, com o card do Trello ou sem ele (ver `nascerNaAprovacao`). */
  async function nascerACopia(id, copia, eu, quem) {
    const atual = q.um.get(copia);
    const meta = JSON.parse(atual.meta);
    const doc = JSON.parse(atual.doc);
    const itens = itensDoTexto(meta, doc);
    let aviso = '';
    let comCard = false;
    if (trello.ligado && trello.enviar) {
      const agora = new Date().toISOString();
      let noMeio = { oque: 'aprovacao', itens, por: quem };
      let acabou = false;
      try {
        await comOBanco(() => anotarNoMeio(copia, eu, 'enviando', null, noMeio, agora));
        const base = env.PROMEIRO_URL ? env.PROMEIRO_URL.replace(/\/+$/, '') : '';
        const r = await trello.enviar({ meta, doc, artes: artesParaOCardDoTexto(meta, doc), texto: textoDoRoteiro(meta, doc), original: null, endereco: base ? `${base}/#/r/${id}` : '', roteiro: copia,
          aoCriarOCard: ({ praca, ...card }) => {
            noMeio = { ...noMeio, card, praca };
            void comOBanco(() => !acabou && anotarNoMeio(copia, eu, 'enviando', card, noMeio, agora)).catch((e) => console.warn(`[trello] não anotei o card de ${copia} no meio do envio: ${e instanceof Error ? e.message : e}`));
          },
        });
        acabou = true;
        // #433: "duplicado" (a claquete já entrou hoje por outro caminho): o card que já existe é o da Produção de hoje
        const jaExiste = r.duplicado ? producoesLocais.deHojeComCard(String(meta.claquete)) : null;
        if (r.duplicado && !jaExiste) throw new Error('a claquete já entrou hoje no Trello por outro caminho, e o PROMeiro não achou o card dela');
        if (jaExiste) {
          await comOBanco(() => q.marcarEnvio.run(copia, ENVIO_HERDADO, jaExiste.card, `https://trello.com/c/${jaExiste.card}`, null, JSON.stringify(r.avisos ?? []), new Date().toISOString(), eu.email, eu.nome));
          // a Produção sem roteiro fica com este; a que já tem o dela continua com ele (a cópia fica com o card)
          producoes.ligarORoteiroDoCard(jaExiste.card);
          // o card e as artes dele ficam como estão (o Trello ganha): a revisão leva o que mudar, como em toda ligação
          producoes.anotarAAprovacao(jaExiste.id, 'aprovou', quem);
          avisarAsTelas();
          avisarFila('alterado', copia, eu);
          console.log(`[aprovação] ${meta.claquete} já estava no Trello: o roteiro ${id} ficou ligado ao card que já existe`);
          return { producao: { id: jaExiste.id, nova: false, ligada: true }, fila: copia };
        }
        if (!r.card?.id) throw new Error('o Trello não devolveu o card');
        await comOBanco(() => {
          q.marcarEnvio.run(copia, ENVIO_HERDADO, r.card.id, r.card.url ?? null, null, JSON.stringify(r.avisos ?? []), new Date().toISOString(), eu.email, eu.nome);
          if (r.card.nome && r.card.lista) producaoDoEnvio(r.card, r.praca);
          producoes.ligarORoteiroDoCard(r.card.id);
          if (Array.isArray(r.artes)) producoes.artesDoEnvio(r.card.id, r.artes);
        });
        comCard = true;
        if (r.avisos?.length) console.warn(`[trello] ${copia}: ${r.avisos.join(' · ')}`);
      } catch (e) {
        acabou = true;
        if (noMeio.card) {
          await comOBanco(() => ficouNoMeio(copia, ''));
          comCard = true;
          aviso = 'O envio ao Trello parou no meio: confira o card e envie pela Fila para completar.';
        } else aviso = `A Produção ficou só no PROMeiro, sem card: ${e instanceof Error ? e.message : e}`.replace(/\.?$/, '.');
        console.warn(`[aprovação] o card de ${meta.claquete} não foi criado no Trello: ${e instanceof Error ? e.message : e}`);
      }
    }
    let pid = producoes.idsDoRoteiro(copia)[0] ?? null;
    if (pid) {
      await comOBanco(() => producoes.mudancaDeArte(pid, { deOnde: 'roteiro', quando: new Date().toISOString() }, { textoVisto: itens }));
      await comOBanco(() => producoes.anotarAAprovacao(pid, 'aprovou', quem));
    } else {
      pid = await comOBanco(() => producoes.criarSemCard({ ...daProducaoSemCard(meta), artes: itens, roteiro: copia, quem, aprovou: true }));
      if (!comCard) await comOBanco(() => q.marcarEnvio.run(copia, ENVIO_HERDADO, null, null, null, '[]', new Date().toISOString(), eu.email, eu.nome));
    }
    avisarAsTelas();
    avisarFila('alterado', copia, eu);
    console.log(`[aprovação] a Produção de ${meta.claquete} nasceu na aprovação de ${id} (${producoes.uma(pid)?.cardId ? 'com o card do Trello' : 'sem card'})`);
    return { producao: { id: pid, nova: true }, fila: copia, ...(aviso ? { aviso } : {}) };
  }

  /** Os roteiros em aprovação que esta pessoa aprova (o "Para aprovar" do Hoje), do que espera há mais tempo ao mais novo. */
  function paraAprovarNoHoje(eu) {
    if (!pode(eu, 'aprovar-roteiro')) return [];
    const estados = aprovacao.estados();
    const ids = Object.entries(estados).filter(([, e]) => e === 'em-aprovacao').map(([id]) => id);
    const lista = ids.flatMap((id) => {
      const { linha, ler } = acesso(id, eu);
      if (!linha?.escrito || !ler) return [];
      const meta = JSON.parse(linha.meta);
      return [{ id, titulo: String(meta?.titulo ?? ''), claquete: String(meta?.claquete ?? ''), atracao: String(meta?.programa ?? ''), praca: String(meta?.praca ?? ''), aprovacao: aprovacao.deUm(id) }];
    });
    return paraAprovar(lista);
  }

  /** Os avisos da aprovação (#425), para a bolinha laranja do caminho dos Roteiros: quantos esperam esta pessoa aprovar
      e quantos voltaram para ela corrigir (os que ela escreve e dos quais é redatora: a autora, a convidada que escreve
      e quem já mandou). */
  function avisosDaAprovacao(eu) {
    const estados = aprovacao.estados();
    const mandou = aprovacao.mandadosPor(eu.email);
    let aprovar = 0;
    let corrigir = 0;
    for (const [id, estado] of Object.entries(estados)) {
      if (estado === 'em-aprovacao' && pode(eu, 'aprovar-roteiro') && acesso(id, eu).ler) aprovar++;
      if (estado === 'para-corrigir') {
        const a = acesso(id, eu);
        if (a.editar && (a.meu || mandou.has(id) || q.temAcesso.get(id, eu.email)?.pode_editar)) corrigir++;
      }
    }
    return { aprovar, corrigir };
  }

  /* ---------- o Enviar do Roteiro escrito no PROMeiro (#194) ---------- */

  /** Envios em andamento, por escrito: dois Enviar ao mesmo tempo não viram duas cópias na fila. */
  const enviandoEscrito = new Set();

  /** Os envios de um escrito (as fotos, do mais novo ao mais velho) e o roteiro da fila do último, com o card e o
      andamento da arte (pela Produção ligada a ele, pelo card ou pelo roteiro). */
  function enviosDoEscrito(id, eu) {
    const envios = q.fotosDoEscrito.all(id).map((v) => {
      const meta = JSON.parse(v.meta);
      return { n: v.n, em: v.criado_em, por: { nome: v.por_nome, email: v.por_email }, motivo: textoDoMotivo(v.motivo), claquete: String(meta.claquete ?? ''), ...letraEVersaoDaFoto(meta) };
    });
    const copia = q.copiaDoEscrito.get(id);
    if (!copia || !acesso(copia.id, eu).ler) return { envios, fila: null };
    const e = q.envio.get(copia.id);
    // #347: o reenvio herdado já tem o card (só espera a revisão)
    const noTrello = e?.estado === 'enviado' || e?.estado === 'duplicado' || e?.estado === ENVIO_HERDADO;
    const producao = producoes.doRoteiro({ roteiro: copia.id, card: noTrello ? e.card_id : null });
    const meta = JSON.parse(copia.meta);
    return {
      envios,
      fila: {
        id: copia.id,
        claquete: String(meta.claquete ?? ''),
        ...(e ? { trello: { estado: e.estado, url: e.url ?? undefined } } : {}),
        designers: producao?.designers ?? [],
        andamento: andamentoDaArte(producao),
      },
    };
  }

  /**
   * O último envio do Roteiro escrito no PROMeiro, para a edição ler pela Pauta (#197): GET
   * …/roteiros-escritos/<id>/ultimo-envio → { envio, roteiro, comenta, escreve, decupa, emAprovacao }. O texto é o da foto do último Enviar
   * (a versão que vale), nunca o texto vivo. Lê quem lê o escrito e também quem lê a cópia desse envio na fila (ela é de
   * toda a equipe): fechado pela redatora, o envio ainda abre pela Pauta, mas sem os comentários, que são do escrito
   * (`comenta`). `escreve`: a pessoa escreve no roteiro (a folha oferece o texto de agora). `decupa` (#621): ela grava os
   * trechos da Decupagem.
   */
  async function rotaDoUltimoEnvio(req, res, eu, id) {
    if (!ID_VALIDO.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
    if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
    const { linha, editar, ler } = acesso(id, eu);
    const copia = linha?.escrito ? q.copiaDoEscrito.get(id) : null;
    if (!linha?.escrito || !(ler || (copia && acesso(copia.id, eu).ler))) return json(res, 404, { erro: 'Roteiro não encontrado.' });
    const foto = q.ultimaFotoDoEscrito.get(id);
    if (!foto) return json(res, 404, { erro: 'Este roteiro ainda não foi enviado: a edição lê a partir do primeiro Enviar.' });
    const meta = JSON.parse(foto.meta);
    // #621: os trechos da Decupagem são os do roteiro de agora, e não os da foto (a edição pela Pauta grava neles)
    const { decupagem } = metaDoRoteiro(id).meta;
    if (Array.isArray(decupagem)) meta.decupagem = decupagem;
    else delete meta.decupagem;
    return json(res, 200, {
      envio: { n: foto.n, em: foto.criado_em, por: { nome: foto.por_nome, email: foto.por_email }, motivo: textoDoMotivo(foto.motivo), claquete: String(meta.claquete ?? ''), ...letraEVersaoDaFoto(meta) },
      roteiro: { id, meta, doc: JSON.parse(foto.doc), revisao: 1, criadoEm: linha.criado_em, atualizadoEm: foto.criado_em, criadoPor: { nome: nomeDoUsuario.get(linha.dono_email)?.nome || linha.dono_nome, email: linha.dono_email }, publico: !!linha.publico, meu: false, escrito: linha.escrito, semSala: true },
      comenta: ler,
      escreve: editar,
      // #621: grava os trechos da Decupagem (quem escreve e a edição do roteiro)
      decupa: await gravaOsTrechos(id, eu, editar),
      // #460: o texto mudou depois de aprovado e espera a aprovação; ele chega à edição quando for aprovado
      emAprovacao: aprovacao.deUm(id)?.estado === 'em-aprovacao',
    });
  }

  /**
   * #621: a pessoa é a edição deste roteiro escrito: o cadastro de editor ligado ao e-mail dela tem o nome do editor
   * gravado no roteiro (ou na cópia do último envio) ou do editor que a Pauta escalou para a Produção dessa cópia. Com a
   * Pauta fora do ar, vale só o editor gravado.
   */
  async function ehDaEdicaoDoRoteiro(id, eu) {
    const editor = (await areas.quemE(eu.email, cadastros)).editor?.nome;
    if (!editor) return false;
    const copia = q.copiaDoEscrito.get(id);
    const metaDaCopia = copia ? lerJSON(copia.meta, {}) : {};
    if ([metaDoRoteiro(id)?.meta.editor, metaDaCopia.editor].some((nome) => typeof nome === 'string' && ehDaPessoa(nome, editor))) return true;
    const producao = copia ? producoes.doRoteiro({ roteiro: copia.id, card: q.envio.get(copia.id)?.card_id ?? null }) : null;
    if (!producao) return false;
    try {
      const exibe = /^\d{4}-\d{2}-\d{2}$/.test(metaDaCopia.dataExibicao ?? '') ? metaDaCopia.dataExibicao : null;
      const { linhas } = await pautaDasProducoes([{ id: producao.id, prazo: null, exibe }]);
      return linhas.some((l) => l.editor && ehDaPessoa(l.editor, editor));
    } catch (e) {
      console.error('[decupagem] o editor da Pauta:', e instanceof Error ? e.message : e);
      return false;
    }
  }
  /** #621: quem grava os trechos da Decupagem do roteiro escrito: quem escreve nele e a edição dele. */
  const gravaOsTrechos = async (id, eu, editar) => editar || (await ehDaEdicaoDoRoteiro(id, eu));

  /**
   * Os trechos da Decupagem gravados pela edição que abre o roteiro pela Pauta (#621): POST { mudancas: [...] } →
   * { decupagem }. Esse caminho não tem sala: cada mudança (marcar, apagar, mudar o aproveitar ou a nota, pelo id) passa
   * pelos trechos guardados de agora, e só o campo `decupagem` grava, no banco e no mapa "meta" do documento (o da sala
   * aberta, que quem está nela recebe na hora). O texto e o resto da meta ficam como estão. Grava quem escreve no roteiro
   * e a edição dele (`gravaOsTrechos`); quem só lê recebe 403.
   */
  async function rotaDosTrechos(req, res, eu, id) {
    if (!ID_VALIDO.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
    if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
    const { linha, editar, ler } = acesso(id, eu);
    // quem lê o último envio, como na rota dele: também pela cópia na fila (o escrito fechado pela redatora)
    const copia = linha?.escrito ? q.copiaDoEscrito.get(id) : null;
    if (!linha?.escrito || !(ler || (copia && acesso(copia.id, eu).ler))) return json(res, 404, { erro: 'Roteiro não encontrado.' });
    if (!(await gravaOsTrechos(id, eu, editar))) return json(res, 403, { erro: 'Só quem escreve o roteiro e a edição dele guardam os trechos da Decupagem.' });
    const pedidas = (await lerCorpo(req))?.mudancas;
    const mudancas = Array.isArray(pedidas) && pedidas.length <= 500 ? pedidas.map(mudancaValida) : [];
    if (!mudancas.length || mudancas.includes(null)) return json(res, 400, { erro: 'Mudança nos trechos inválida.' });
    const lida = metaDoRoteiro(id);
    const antes = Array.isArray(lida.meta.decupagem) ? lida.meta.decupagem : [];
    const decupagem = mudancas.reduce(mudarOsTrechos, antes);
    if (JSON.stringify(decupagem) !== JSON.stringify(antes)) lida.gravar({ decupagem });
    return json(res, 200, { decupagem });
  }

  /**
   * O Enviar: POST { roteiro: { meta, doc }, liberada?, motivo?, copia? }. O navegador manda o texto da folha e a meta já
   * pelo caminho da fila (a claquete conferida, a atração, o editor da pauta, as artes que já existem); o servidor, numa
   * transação, grava a foto do envio no escrito (versoes, motivo "enviado"), põe na fila a cópia do envio (um roteiro
   * comum, `escrito_de` = o escrito) e passa o escrito a enviado, com a claquete. No reenvio (pede `liberada`, a resposta
   * de "já foi liberada para exibição?"), a cópia nova substitui a anterior como a versão nova de hoje: fica com o
   * trabalho da revisão, a letra ou a versão seguinte e o card do Trello, e a anterior sai da fila (com a lápide).
   */
  async function rotaDoEnviar(req, res, eu, id, oque) {
    if (!ID_VALIDO.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
    const { linha, editar, ler } = acesso(id, eu);
    if (!linha || !ler) return json(res, 404, { erro: 'Roteiro não encontrado.' });
    if (!linha.escrito) return json(res, 409, { erro: 'Este roteiro chegou de fora: ele já está na fila.' });
    if (oque === 'envios') return req.method === 'GET' ? json(res, 200, enviosDoEscrito(id, eu)) : json(res, 405, { erro: 'Método não permitido.' });
    if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
    if (!editar) return json(res, 403, { erro: 'Só quem escreve o roteiro o envia.' });
    // #426: só o aprovado vai para a fila (a aprovação já o põe lá); o enviado antes da aprovação segue com o Enviar
    if (!vaiParaAFila({ estado: aprovacao.deUm(id)?.estado ?? null, enviado: linha.escrito === 'enviado' })) return json(res, 409, { erro: 'O roteiro vai para a fila quando é aprovado: mande para aprovar.', aprovacao: aprovacao.deUm(id) });
    const feito = await gravarOEnvio(id, eu, (await lerCorpo(req)) ?? {});
    return json(res, feito.status, feito.corpo);
  }

  /**
   * O envio do escrito para a fila (#194), o mesmo do Enviar e da aprovação (#426): grava a foto, põe a cópia na fila
   * (no reenvio, no lugar da anterior, com o card e a Produção dela) e passa o escrito a enviado. Quem pode, e quando,
   * fica com quem chama. @returns { status, corpo }
   */
  async function gravarOEnvio(id, eu, corpo) {
    const linha = q.um.get(id);
    const editar = acesso(id, eu).editar;
    const recusa = (status, erro) => ({ status, corpo: { erro } });
    const r = corpo.roteiro;
    if (!r || typeof r.meta !== 'object' || !r.meta || r.doc?.type !== 'doc') return recusa(400, 'Roteiro inválido.');
    if (!String(r.meta.claquete ?? '').trim()) return recusa(400, 'Falta a claquete.');
    const ultimaFoto = q.fotosDoEscrito.get(id);
    if (ultimaFoto && typeof corpo.liberada !== 'boolean') return recusa(400, 'Responda se a chamada já foi liberada para exibição.');
    const novo = typeof corpo.copia === 'string' && corpo.copia ? corpo.copia : randomUUID();
    if (!ID_VALIDO.test(novo) || novo.startsWith(PREFIXO_DO_TOUR)) return recusa(400, 'Identificador inválido.');
    if (q.um.get(novo) || q.lapide.get(novo)) return recusa(409, 'Esse roteiro já existe.');
    if (enviandoEscrito.has(id)) return recusa(409, 'Este roteiro já está sendo enviado.');
    enviandoEscrito.add(id);
    try {
      const copiaDeAntes = q.copiaDoEscrito.get(id);
      if (copiaDeAntes) await terminarOEnvio(copiaDeAntes.id);
      const agora = new Date().toISOString();
      const anteriorLinha = q.copiaDoEscrito.get(id);
      const anterior = anteriorLinha ? { meta: JSON.parse(anteriorLinha.meta), doc: JSON.parse(anteriorLinha.doc) } : null;
      const meta = { ...r.meta, claquete: String(r.meta.claquete).trim().slice(0, 300) };
      // #387: o trecho do tipo arte sem a marca ganha o id real já no Enviar, o mesmo na cópia e no escrito (estável desde
      // o primeiro envio)
      const idsNovos = new Map();
      const comAsMarcas = escritoComAsMarcas(r.doc, (texto) => {
        const novoId = randomUUID();
        idsNovos.set(texto, [...(idsNovos.get(texto) ?? []), novoId]);
        return novoId;
      }).doc;
      const nova = roteiroDaFila({ id: novo, meta, doc: comAsMarcas, anterior, ultimo: ultimaFoto ? JSON.parse(ultimaFoto.meta) : null, liberada: !!corpo.liberada, agora });
      const metaJ = JSON.stringify(nova.meta);
      const docJ = JSON.stringify(nova.doc);
      // a conta das artes da cópia é a do servidor: a herança da anterior pode tirar artes da lista
      const nArtes = contarArtes(nova.meta, nova.doc);
      const metaDoEscrito = metaDoEscritoEnviado(JSON.parse(linha.meta), nova.meta);
      const herdado = anteriorLinha ? q.envio.get(anteriorLinha.id) : null;
      const { n } = q.proximoN.get(id);
      db.exec('BEGIN');
      try {
        q.inserirCopia.run(novo, linha.dono_email, linha.dono_nome, metaJ, docJ, nArtes, ORIGEM_DO_ENVIO, id, agora, agora);
        q.versoesLidas.run(JSON.stringify(versoesLidas(nova.meta, nova.doc)), novo);
        versionar(novo, eu, metaJ, docJ, 'criação', agora);
        // a anterior: o card passa para a nova (o herdarDe de hoje) e ela sai da fila, com a lápide
        if (anteriorLinha) {
          // #347: com card, a nova fica com ele, mas entra na Fila (pede a revisão): o texto dela só chega ao card e ao
          // Trello quando a revisão envia (o "herdado"); sem card, como a anterior estava
          // #426: a Produção que nasceu na aprovação, sem card (sem o Trello), também fica com a nova, que pede a revisão
          if (herdado && (comCardHerdado(herdado) || producoes.idsDoRoteiro(anteriorLinha.id).length)) herdarOEnvio(novo, herdado, ENVIO_HERDADO);
          else if (herdado) herdarOEnvio(novo, herdado);
          // #338: a Produção do card passa para a cópia nova na hora (a chave estrangeira soltaria o vínculo ao apagar).
          // #347: só o vínculo: o card e o Trello não mudam no reenvio. #508: a versão nova, na linha do tempo do card
          passarORoteiroComAVersao(anteriorLinha.id, novo, eu);
          apagarComLapide(q.um.get(anteriorLinha.id), eu, novo);
        }
        // a foto do envio, com o motivo, no escrito; e o escrito passa a enviado, com a claquete conferida
        q.novaVersao.run(id, n, agora, eu.email, eu.nome, motivoDoEnvio(corpo.motivo), metaJ, docJ);
        q.marcarEnviado.run(JSON.stringify(metaDoEscrito), agora, id);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      // a sala do escrito fica sabendo da claquete (quem está nela vê na hora; a guardada recebe para a próxima abertura)
      metaNoYdoc(id, metaDoEscrito);
      // #387: o escrito guarda o id real de cada marca de arte que ainda não tinha (o mesmo da cópia, pelo texto do trecho)
      marcarOsTrechosDoEscrito(id, (texto) => idsNovos.get(texto)?.shift() ?? randomUUID());
      if (anteriorLinha) {
        encerrarSala(anteriorLinha.id);
        avisarFila('apagado', anteriorLinha.id, eu);
      }
      avisarFila('criado', novo, eu);
      console.log(`[roteiros] ${eu.email} enviou o roteiro ${id} (envio ${n}) para a fila como ${novo}`);
      return {
        status: 201,
        corpo: {
          copia: { ...paraFora(q.um.get(novo), eu), podeEditar: acesso(novo, eu).editar },
          envio: { n, claquete: nova.meta.claquete, ...letraEVersaoDaFoto(nova.meta) },
          cardHerdado: !!herdado && comCardHerdado(herdado),
          substituiu: anteriorLinha?.id ?? null,
          escrito: { ...paraFora(q.um.get(id), eu), podeEditar: editar },
        },
      };
    } finally {
      enviandoEscrito.delete(id);
    }
  }

  /** Card de filme que saiu (finalizado ou entregue): as artes dele entram no acervo do filme, uma vez só. */
  let registrandoFilmes = false;
  async function filmesNoAcervo(filmes) {
    if (registrandoFilmes || !acervo.ligado || !acervo.grava) return;
    registrandoFilmes = true;
    try {
      for (const f of filmes) {
        const saiu = f.entregue || f.status.some((s) => /FINALIZADO/i.test(s));
        // o card da semana da Sessão da Tarde junta vários filmes: o registro é por filme (card + filme), não por card.
        // A exibição da Sessão da Tarde sem artes (a do n8n) tem uma arte só: o título do filme
        const daTarde = ehSessaoDaTarde(f.sessao);
        const artes = daTarde && !f.artes.length && !f.existentes?.length && f.titulo ? [String(f.titulo).toUpperCase()] : f.artes;
        const chave = daTarde ? `${f.card}|${f.filme}` : f.card;
        if (!saiu || !f.card || !artes.length || (daTarde && !f.filme) || q.filmeNoAcervo.get(chave)) continue;
        try {
          // a complexidade e o uso de IA que alguém marcou no card vão junto; a arte sem marca entra sem eles
          const doCard = niveisNoAcervo(producoes.doRoteiro({ roteiro: null, card: f.card })?.id);
          const marcadas = artes.map((texto) => {
            const n = doCard.get(chaveDeArte(texto));
            return n && (n.complexidade > 1 || n.usoDeIa) ? { texto, complexidade: n.complexidade > 1 ? n.complexidade : null, usoDeIa: n.usoDeIa } : texto;
          });
          const n = await acervo.registrar({ atracao: f.sessao, data: f.data, card: f.card, artes: marcadas });
          q.filmeFoiAoAcervo.run(chave, new Date().toISOString());
          if (n) console.log(`[acervo] ${f.titulo}: ${n} ${n === 1 ? 'arte nova' : 'artes novas'} do card ${f.card}`);
        } catch (erro) {
          console.warn(`[acervo] não registrei o filme ${f.titulo}: ${erro instanceof Error ? erro.message : erro}`);
        }
      }
    } finally {
      registrandoFilmes = false;
      // a arte que já estava no acervo não muda no registro: a marca anotada vai agora
      void marcasDoAcervo.levar();
    }
  }
  // os cards de filme que saíram (finalizados ou entregues) levam as artes ao acervo do filme. A fila não mostra mais
  // os filmes (ela é a revisão dos roteiros), então o servidor confere sozinho: 1 min depois de subir e de 10 em 10 min
  // (a condição é olhada a cada vez: a configuração pode mudar com o servidor de pé)
  /** #352: com o aviso do Trello ligado, o andamento do card de filme que já é Produção vem dela (não do Trello). */
  const andamentoDosFilmes = () => (avisoLigado(env) ? { doPROMeiro: (card) => producoes.andamentoDoCard(card) } : undefined);
  {
    const conferirFilmes = () => {
      // as marcas que o acervo ainda não recebeu (o banco fora, o servidor reiniciado)
      if (acervo.ligado && acervo.grava) void marcasDoAcervo.levar();
      if (!(trello.filmesProximos && acervo.ligado && acervo.grava)) return;
      void trello.filmesProximos(14, andamentoDosFilmes()).then(filmesNoAcervo).catch((e) => console.warn(`[filmes] ${e instanceof Error ? e.message : e}`));
    };
    setTimeout(conferirFilmes, 60_000).unref?.();
    setInterval(conferirFilmes, 600_000).unref?.();
  }
  // a prévia toda enviada há mais de 60 dias é apagada (o registro e as imagens): 1 min depois de subir e de 6 em 6 h
  if (filmes.ligado && filmes.apagarVencidas) {
    const apagarPrevias = () => void filmes.apagarVencidas().catch((e) => console.warn(`[filmes] ${e instanceof Error ? e.message : e}`));
    setTimeout(apagarPrevias, 60_000).unref?.();
    setInterval(apagarPrevias, 6 * 3_600_000).unref?.();
  }

  /**
   * A atração dos envios que saíram sem ela na ficha (#54): a ligada na produção da arte do card (uma leitura para
   * todos) e, sem link, a que a claquete reconhece pelas keys de agora (o vocabulário que o servidor já guarda).
   * Só é chamada com envios assim; sem nenhum, não lê nada. @returns (envio) => nome, ou ''
   */
  async function atracoesSemFicha(envios) {
    if (!envios.length) return () => '';
    const ligadas = trello.atracoesDosCards
      ? await trello.atracoesDosCards(envios.map((e) => e.card_id)).catch((erro) => (console.warn(`[acervo] não li a atração na produção da arte: ${erro instanceof Error ? erro.message : erro}`), {}))
      : {};
    const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
    return (e) => ligadas[e.card_id] || atracaoPelaClaquete(e.claquete ?? '', programas, pracas);
  }

  let registrando = false;
  /* O card cuja atração não está nos cadastros (o 422 do acervo) não é tentado de novo a cada leitura do andamento (a
     agenda de cada pessoa, a cada poucos segundos), o que enchia o log: ele espera o cadastro das atrações mudar (a
     assinatura com os nomes e os ids de lá), e o aviso sai uma vez por card. Fica na memória: subir de novo tenta outra vez. */
  const semAtracaoNoAcervo = new Map();
  const assinaturaDasAtracoes = async () => {
    const lido = await cadastros.ler().catch(() => null);
    // a ficha que chega ao Teable ganha o id de lá, sem mudar de nome
    const noTeable = nomesDasFichas().map((f) => f.noTeable);
    return [...(lido?.atracoes ?? []).map((a) => nomeComparavel(a.nome ?? '')), ...noTeable].sort().join('|');
  };
  /** O envio saiu (entregue ou FINALIZADO)? Com o aviso do Trello ligado (#352), pela Produção do PROMeiro (Entregue);
      sem ela, ou com o aviso desligado, pelo andamento lido (a produção da arte). */
  function saiuParaOAcervo(e, andamento) {
    const p = avisoLigado(env) ? producoes.doRoteiro({ roteiro: e.roteiro_id, card: e.card_id }) : null;
    if (p) return p.etapa === 'entregue';
    const a = andamento[e.roteiro_id];
    return !!a && (a.entregue || a.status.some((s) => /FINALIZADO/i.test(s)));
  }
  async function registrarNoAcervo(andamento = {}) {
    if (registrando) return;
    registrando = true;
    try {
      const sairam = q.paraOAcervo.all().filter((e) => saiuParaOAcervo(e, andamento));
      const atracaoDe = await atracoesSemFicha(sairam.filter((e) => !e.atracao));
      // a assinatura do cadastro, lida só quando algum card espera por ele
      const assinatura = sairam.some((e) => semAtracaoNoAcervo.has(e.card_id)) ? await assinaturaDasAtracoes() : null;
      for (const e of sairam) {
        // a atração da ficha; sem ela, a ligada na produção da arte ou a que a claquete reconhece; sem nenhuma, espera
        const atracao = e.atracao || atracaoDe(e);
        if (!atracao) continue;
        const esperando = semAtracaoNoAcervo.get(e.card_id);
        if (esperando && esperando.atracao === atracao && esperando.assinatura === assinatura) continue;
        try {
          // a complexidade e o uso de IA são os de agora no card (o card aberto e a janela do After os marcam depois do
          // envio); a arte que não está nele (ou sem Produção) leva os do Roteiro e, sem marca, os do envio
          const doCard = niveisNoAcervo(producoes.doRoteiro({ roteiro: e.roteiro_id, card: e.card_id })?.id);
          const usoDeIa = usoDeIaDoRoteiro(e.roteiro_id);
          const artes = JSON.parse(e.artes_novas)
            .map((x) => (typeof x === 'string' ? { texto: x } : x))
            .map((x) => {
              const chave = chaveDeArte(String(x?.texto ?? ''));
              return { ...x, ...(doCard.get(chave) ?? { complexidade: nivelDeComplexidade(x?.complexidade), usoDeIa: nivelDeUsoDeIa(usoDeIa[chave] ?? x?.usoDeIa) }) };
            });
          const n = await acervo.registrar({ atracao, data: e.exibicao, card: e.card_id, artes });
          q.noAcervo.run(new Date().toISOString(), atracao, e.roteiro_id);
          void marcasDoAcervo.levar(e.card_id);
          semAtracaoNoAcervo.delete(e.card_id);
          if (n) console.log(`[acervo] ${atracao}: ${n} ${n === 1 ? 'arte nova' : 'artes novas'} do card ${e.card_id}`);
        } catch (erro) {
          const semCadastro = erro?.status === 422;
          if (semCadastro) semAtracaoNoAcervo.set(e.card_id, { atracao, assinatura: assinatura ?? (await assinaturaDasAtracoes()) });
          // a atração fora dos cadastros avisa uma vez por card; o resto (o Teable fora) avisa como antes
          if (!semCadastro || !esperando)
            console.warn(`[acervo] não registrei o card ${e.card_id}: ${erro instanceof Error ? erro.message : erro}${semCadastro ? ' (tento de novo quando o cadastro das atrações mudar)' : ''}`);
        }
      }
    } finally {
      registrando = false;
    }
  }

  /**
   * Montar a pauta (#123), só para a coordenação: GET /api/montar-pauta?dia= (sem ele, amanhã, em São Paulo) lê o
   * rascunho do dia, com as abas da semana (o estado de cada dia), os turnos e a lista dos editores cadastrados; PUT
   * { posicoes, recado } troca o rascunho do dia inteiro (o horário e a claquete vão para o padrão; os avisos de cada
   * posição e o recado do dia, #125, como foram escritos) e devolve o mesmo que o GET.
   * Conferir e publicar (#127), todos POST e devolvendo o mesmo que o GET: /conferida { chave, certo } dispensa (ou
   * reabre) uma pendência da conferência; /publicar publica o rascunho gravado, mesmo com pendências, e guarda quantas
   * "para olhar" ficaram; /desfazer tira a última publicação. Fica no SQLite do PROMeiro; com a chave da virada ligada
   * (#134), publicar e desfazer também deixam o dia no Teable igual à publicação que vale (`noTeable` diz como foi).
   * O rascunho nunca vai ao Teable. Os turnos são os da Configuração (#124) e, no fim, os que saíram
   * dela e ainda têm posição no dia; a ilha sai do cadastro das ilhas (a que já estava na posição continua, mesmo
   * removida do cadastro); vêm junto as ilhas, a de costume de cada editor e as ilhas ocupadas naquele turno.
   * A coluna lateral (#126), todos POST e devolvendo o mesmo que o GET (que traz também a lista "Para distribuir"):
   * /para-distribuir { texto } junta a lista escrita ou colada (uma claquete por linha); /levar { id, posicao, antesDe }
   * leva uma claquete da lista para a posição; /mover { demanda, posicao, antesDe } move a demanda; /devolver
   * { demanda } a devolve para a lista; /escalar { editor, posicao } ou { editor, turno, id? } escala quem está sem escala
   * (numa posição, ou numa nova do turno, com o id que a tela já mostrou, #131), e recusa quem está fora no dia.
   * Distribuir sozinho (#151): /distribuir põe a lista "Para distribuir" inteira nos editores escalados (e não fora) do
   * rascunho, numa gravação só, e devolve também `distribuidas` (cada claquete com a posição, o editor, o motivo e de
   * quem era); /desfazer-distribuicao { itens: [{ id, deQuem }] } as devolve para a lista, de uma vez.
   * Duas pessoas ao mesmo tempo (#131): o PUT com `base` ({ posicoes, recado }, o dia como a pessoa o leu) junta o que
   * ela mudou desde a base com o que está gravado (src/modelo/juntarODia.ts); toda resposta traz a `versao` e toda
   * mudança avisa a sala do dia (`montar-AAAA-MM-DD`).
   * Repetir (#129): POST /repetir { de } copia para o dia vazio a escala do mesmo dia na semana passada ('semana-passada'),
   * a de ontem ('ontem') ou, em cada dia vazio da semana, a do mesmo dia na semana passada ('semana-inteira'): a ilha
   * (a que ainda está no cadastro), o editor, o horário e as tarefas, nunca as claquetes, os avisos nem o recado. Quem
   * está fora no dia de destino vira vaga, com o motivo. Devolve o mesmo que o GET e `repetido`, um item por dia
   * preenchido, com as vagas. O dia vazio vem com `repetir`, o que cada opção traz (null no dia que já tem escala).
   * O colar da planilha (#130) é lido no navegador; o GET traz as keys de cada editor (`apelidos`) para ele reconhecer
   * o apelido da planilha, e o aplicar usa o PUT e as ausências.
   */
  /**
   * A escala dos dias para a Pauta (o mock-up aprovado: "06:00–15:00 · AVID 30 · manhã"): a ilha, o turno e
   * quem divide a ilha de cada editor (src/modelo/escalaNaPauta.ts) e quem a planilha diz que está fora. Enquanto a
   * montagem vem da planilha, as posições saem da foto que o n8n manda (#133), lida pelo colar da planilha (lerAFoto);
   * no dia publicado que vale (#134), da escala publicada. Sem foto e sem publicação, nada. Só lê.
   * @returns { escala, foraDaPlanilha: [{ dia, fora }], conhecidos: os dias que têm escala (a publicada ou a foto lida) }
   */
  async function escalaDaPauta(dias, publicadas) {
    const valem = new Map(publicadas.filter((p) => p.vale).map((p) => [p.dia, p]));
    const fotos = dias.map((dia) => [dia, valem.has(dia) ? null : fotosDaEdicao.doDia(dia)]);
    if (!valem.size && !fotos.some(([, f]) => f)) return { escala: [], foraDaPlanilha: [], conhecidos: [] };
    const turnos = turnosDaConfiguracao(configuracao.valores());
    const todas = ilhas.todas();
    const porDia = [];
    const foraDaPlanilha = [];
    let ctx = null;
    for (const [dia, foto] of fotos) {
      if (valem.has(dia)) {
        porDia.push({ dia, posicoes: valem.get(dia).posicoes });
        continue;
      }
      if (!foto) continue;
      try {
        ctx ??= { editores: (await areas.nomesDosCadastros(cadastros)).editor, apelidos: await areas.apelidosDosEditores(cadastros), ilhas: todas };
        const lida = lerAFoto(foto.linhas, { ...ctx, dia, turnos }, []);
        porDia.push({ dia, posicoes: lida.posicoes });
        foraDaPlanilha.push({ dia, fora: lida.fora });
      } catch (e) {
        // sem os cadastros (o Teable fora do ar), a Pauta sai sem a ilha: não é motivo para falhar
        console.error('[pauta] não deu para ler a foto da planilha de', dia, e.message);
      }
    }
    return { escala: escalaNaPauta(porDia, { ilhas: todas, turnos }), foraDaPlanilha, conhecidos: porDia.map((d) => d.dia) };
  }

  /**
   * A semana lado a lado com a planilha (#133), só para a coordenação: GET /api/montar-pauta/foto?dia= (sem ele, amanhã)
   * devolve a foto mais nova da planilha para o dia ({ aba, lidaEm, recebidaEm, confirmadaEm, todasAsAbas, linhas,
   * mesclas }, ou null), o que o colar da planilha (#130) leu dela (`daFoto`: as posições e quem está fora) e as
   * diferenças com o rascunho gravado, posição por posição (diferencasDaFoto). Só lê.
   */
  async function rotaDaFotoDoDia(req, res, eu) {
    if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
    // a foto da planilha (#133) só se lê: quem monta a pauta ou a Escala da edição (#373)
    if (!oQuePodeNoMontar(eu.permissoes).entra) return json(res, 403, { erro: 'Só quem monta a pauta ou a Escala da edição (o Produtor) vê e muda o rascunho.' });
    const pedido = new URL(req.url, 'http://x').searchParams.get('dia') ?? '';
    const dia = pedido ? diaOuHoje(pedido, '') : diaVizinho(diaDaPautaAgora(), 1);
    if (!dia) return json(res, 400, { erro: 'Dia inválido.' });
    const foto = fotosDaEdicao.doDia(dia);
    if (!foto) return json(res, 200, { dia, foto: null, daFoto: null, diferencas: null });
    const emVolta = await emVoltaDoRascunho(dia);
    const { posicoes } = rascunhoComAsPracas(dia, emVolta);
    const ctx = {
      dia,
      turnos: turnosDoDia(turnosDaConfiguracao(configuracao.valores()), posicoes),
      editores: (await areas.nomesDosCadastros(cadastros)).editor,
      apelidos: await areas.apelidosDosEditores(cadastros),
      ilhas: ilhas.todas(),
    };
    const lida = lerAFoto(foto.linhas, ctx, posicoes);
    // da planilha, só o que casa com uma Produção conta (#199, a mesma regra do colar): a tarefa e a claquete sem
    // Produção não entram no Montar, e não são diferença
    const textos = [...new Set(lida.posicoes.flatMap((p) => p.demandas.map((d) => d.texto)))];
    const casam = new Map(casamNoDia(textos, dia).map((c, i) => [textos[i], c]));
    const queEntram = lida.posicoes.map((p) => ({ ...p, demandas: demandasQueEntram(p.demandas.map((d) => d.texto), (t) => !!casam.get(t)).entram.map((i) => p.demandas[i]) }));
    // a claquete que o Montar já tem, com o nome que ele lhe deu, não é diferença
    const naTela = (ps) => comoNaTela(dia, ps).flatMap((p) => p.demandas);
    const doMontar = new Map(naTela(posicoes).map((d) => [d.nome, d.texto]));
    const comONomeDoMontar = new Map(naTela(queEntram).filter((d) => doMontar.has(d.nome)).map((d) => [d.texto, doMontar.get(d.nome)]));
    const separadas = comAsPracas(queEntram, [], dia, await emVoltaDoRascunho(dia, queEntram)).posicoes;
    const daFoto = { ...lida, posicoes: separadas.map((p) => ({ ...p, demandas: p.demandas.map((d) => ({ ...d, texto: comONomeDoMontar.get(d.texto) ?? d.texto })) })) };
    const foraNoPromeiro = ausencias.noPeriodo(dia, dia).map((a) => a.editor);
    const diferencas = diferencasDaFoto(posicoes, daFoto.posicoes, { dia, foraNoPromeiro, foraNaPlanilha: daFoto.fora, ilhas: ctx.ilhas });
    return json(res, 200, { dia, foto, daFoto, diferencas });
  }

  /**
   * As claquetes do Montar a pauta (#199, ADR 0008), só para a coordenação. GET /api/montar-pauta/claquetes?dia= (sem
   * ele, amanhã) devolve `claquetes`, as das Produções perto do dia que ainda não estão nele (claquetesParaEscolher), e
   * `paraDistribuir` (a etapa, as praças e o Trello de cada item da lista, pelo id), `producoesDoDia` (o Montar cruza com elas o que está escrito), `deFora`, o que o Teable tem no dia e não casa com
   * uma Produção (as tarefas e as claquetes sem Produção, que a Pauta não mostra e a publicação não apaga), ou null com
   * o Postgres fora do ar (o motivo em `erroDeFora`).
   * POST /api/montar-pauta/casam?dia= { textos } diz quais casam ({ casam: [bool] }): o colar da planilha (#130) só põe
   * no rascunho o que casa.
   */
  async function rotaDasClaquetesDoMontar(req, res, eu, caminho) {
    const ehCasam = caminho.endsWith('/casam');
    if (req.method !== (ehCasam ? 'POST' : 'GET')) return json(res, 405, { erro: 'Método não permitido.' });
    if (!pode(eu, 'pauta')) return json(res, 403, { erro: 'Só quem monta a pauta (o Produtor) vê e muda o rascunho.' });
    const pedido = new URL(req.url, 'http://x').searchParams.get('dia') ?? '';
    const dia = pedido ? diaOuHoje(pedido, '') : diaVizinho(diaDaPautaAgora(), 1);
    if (!dia) return json(res, 400, { erro: 'Dia inválido.' });
    if (ehCasam) {
      const { textos } = (await lerCorpo(req, 256 * 1024, 'Pedido')) ?? {};
      if (!Array.isArray(textos) || textos.length > 2000) return json(res, 400, { erro: 'Faltam as claquetes.' });
      return json(res, 200, { casam: casamNoDia(textos.map((t) => String(t ?? '').slice(0, 200)), dia) });
    }
    const ps = comAsVersoesLidas(producoesPerto(dia));
    const emVolta = await emVoltaDoRascunho(dia);
    const { posicoes, lista: naLista } = rascunhoComAsPracas(dia, emVolta);
    const noDiaTextos = [...posicoes.flatMap((p) => p.demandas.map((d) => d.texto)), ...naLista.map((d) => d.texto)];
    const noDia = producoesComDia(
      cruzarComAProducao(
        noDiaTextos.map((t, i) => linhaDaPauta({ id: String(i), claquete: t, data: dia })).filter(Boolean),
        ps,
        semPracaDaPauta,
        pracas,
      ),
    );
    const escolhas = claquetesParaATela(claquetesParaEscolher(ps, dia, semPracaDaPauta, { noDia, pracas }));
    // as de "Para distribuir" saem de `claquetes`, mas a coluna mostra a etapa e as praças delas também
    const paraDistribuir = Object.fromEntries(
      cruzarComAProducao(naLista.map((d) => linhaDaPauta({ id: d.id, claquete: d.texto, data: dia })).filter(Boolean), ps, semPracaDaPauta, pracas).flatMap(({ id, producoes: dela }) => {
        const resumo = resumoDaProducao(dela);
        return resumo ? [[id, { etapa: resumo.etapa, pracas: [...resumo.pracas].sort() }]] : [];
      }),
    );
    let deFora = null;
    let erroDeFora;
    try {
      const doTeable = await pauta.dia(dia);
      deFora = soAsQueCasam(cruzarNosDias(doTeable.linhas, [dia])).deFora;
    } catch (e) {
      erroDeFora = e instanceof Error ? e.message : 'A Pauta não respondeu.';
    }
    // as Produções vão junto: o Montar cruza com elas o que está escrito no dia, para o código das versões. O Roteiro
    // conta no cruzamento do texto sem data (#515), que também casa com a Produção de data no nome ("11 10" e "11/10").
    // A arquivada vai marcada: não separa a claquete de código solto (chaveNoDia)
    const producoesDoDia = ps.filter(pertoDoDia(dia)).map(({ id, claquete, praca, entradaEm, versoesLidas, roteiro, etapa }) => ({ id, claquete, praca, entradaEm, versoesLidas, roteiro, ...(etapa === 'arquivada' ? { etapa } : {}) }));
    return jsonComprimido(req, res, 200, { dia, claquetes: escolhas, paraDistribuir, producoesDoDia, deFora, ...(erroDeFora ? { erroDeFora } : {}) });
  }

  async function rotaDeMontarAPauta(req, res, eu, acao = '') {
    const metodos = acao ? ['POST'] : ['GET', 'PUT'];
    if (!metodos.includes(req.method)) return json(res, 405, { erro: 'Método não permitido.' });
    // a pauta e a Escala da edição (#373): as duas entram; cada ação é de uma delas (o PUT confere o que mudou)
    if (!oQuePodeNoMontar(eu.permissoes).entra) return json(res, 403, { erro: 'Só quem monta a pauta ou a Escala da edição (o Produtor) vê e muda o rascunho.' });
    const recusaDaAcao = recusaDaAcaoNoMontar(eu.permissoes, acao);
    if (recusaDaAcao) return json(res, 403, { erro: recusaDaAcao });
    const pedido = new URL(req.url, 'http://x').searchParams.get('dia') ?? '';
    const dia = pedido ? diaOuHoje(pedido, '') : diaVizinho(diaDaPautaAgora(), 1);
    if (!dia) return json(res, 400, { erro: 'Dia inválido.' });
    const editores = (await areas.nomesDosCadastros(cadastros)).editor.sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const turnos = turnosDaConfiguracao(configuracao.valores());
    let repetido;
    let distribuidas;
    let escolhida;
    // lida antes: do pedido inteiro até gravar, nada espera
    const emVolta = req.method === 'GET' ? undefined : await emVoltaDoRascunho(dia);
    // abrir o dia para montar conta como ver o que o Teable tem nele: a linha que chegar depois não sai ao publicar
    if (req.method === 'GET' && pautaNoTeable.ligada()) await pauta.dia(dia).then((lido) => lembrarAsMostradas(lido.linhas), () => {});
    try {
      if (req.method === 'PUT') {
        const corpo = (await lerCorpo(req)) ?? {};
        // a ilha juntada (#165) vale pela que ficou: a tela aberta antes de juntar ainda manda a que saiu
        const juntadas = ilhas.juntadas();
        const naQueFicou = (lista) => (Array.isArray(lista) ? lista.map((p) => (p && typeof p === 'object' && typeof p.ilha === 'string' && juntadas[p.ilha] ? { ...p, ilha: juntadas[p.ilha] } : p)) : lista);
        if (corpo && typeof corpo === 'object') {
          corpo.posicoes = naQueFicou(corpo.posicoes);
          if (corpo.base && typeof corpo.base === 'object') corpo.base.posicoes = naQueFicou(corpo.base.posicoes);
        }
        escreverAsPracas(dia, eu.email, emVolta);
        // o que está gravado agora, lido depois do pedido chegar inteiro (o que vem daqui até gravar não espera nada)
        const gravado = escala.lerDia(dia);
        const antes = gravado.posicoes;
        // a ilha do cadastro; a que saiu dele, só na posição que já a tinha
        const cadastradas = new Set(ilhas.todas().map((i) => i.id));
        const validos = {
          turnos: new Set(turnosDoDia(turnos, antes).map((t) => t.id)),
          ilhaVale: (ilha, posicao) => cadastradas.has(ilha) || antes.some((p) => p.id === posicao && p.ilha === ilha),
        };
        // o recado do dia (#125): sem ele no pedido, fica o que estava
        const recado = typeof corpo === 'object' && 'recado' in corpo ? recadoDoPedido(corpo.recado) : undefined;
        let posicoes = posicoesDoPedido(corpo.posicoes, dia, validos);
        let recadoGravado = recado;
        // duas pessoas ao mesmo tempo (#131): com a base (o dia como a pessoa o leu), o que ela mudou desde a base vai
        // por cima do que está gravado agora, sem desfazer o que a outra fez; sem a base, troca o dia inteiro
        const deBase = corpo?.base;
        if (deBase !== undefined) {
          if (!deBase || typeof deBase !== 'object' || !Array.isArray(deBase.posicoes)) throw Object.assign(new Error('Base do dia inválida.'), { status: 400 });
          // a base só serve para comparar: vale o formato, com qualquer turno e ilha (o que a pessoa leu pode ter mudado)
          const qualquer = { turnos: { has: (t) => typeof t === 'string' && t.length > 0 }, ilhaVale: () => true };
          const baseDoDia = { posicoes: posicoesDoPedido(deBase.posicoes, dia, qualquer), recado: recadoDoPedido(deBase.recado) };
          const juntado = juntarODia(baseDoDia, { posicoes, recado: recado ?? baseDoDia.recado }, { posicoes: antes, recado: gravado.recado ?? '' }, dia, { ilhas: ilhas.todas() });
          posicoes = posicoesDoPedido(juntado.posicoes, dia, validos);
          recadoGravado = juntado.recado;
        }
        // cada um só muda a sua parte (#373): sem a Escala da edição, as posições ficam; sem a pauta, as claquetes, os
        // avisos e o recado
        const recusaDoDia = recusaDoDiaNoMontar(eu.permissoes, { posicoes: antes, recado: gravado.recado ?? '' }, { posicoes, recado: recadoGravado ?? gravado.recado ?? '' });
        if (recusaDoDia) throw Object.assign(new Error(recusaDoDia), { status: 403 });
        // o Produtor só mexe nas claquetes da praça dele (#212): pôr, tirar, mover e as infos, comparando com o gravado
        conferirAsClaquetes(eu, dia, antes, posicoes);
        escala.gravarDia(dia, posicoes, eu.email, recadoGravado);
      }
      if (acao === 'conferida') {
        const { chave, certo } = (await lerCorpo(req)) ?? {};
        escala.conferida(dia, chave, !!certo, eu.email);
      }
      if (acao === 'publicar') {
        escreverAsPracas(dia, eu.email, emVolta);
        const { posicoes, dispensadas, publicacao } = escala.lerDia(dia);
        escala.publicar(dia, pendenciasQueFicaram(conferirODia({ dia, posicoes, editores, turnos: turnosDoDia(turnos, posicoes) }), dispensadas), eu.email);
        await levarAsMarcas(dia);
        console.log(`[montar-pauta] ${eu.email} publicou ${dia}`);
        // com a chave da virada ligada (#134), o dia vai ao Teable; o erro fica no dia, a publicação vale mesmo assim
        await pautaNoTeable.gravar(dia);
        // republicar o dia que já foi ao Teams manda a "pauta alterada" (#135), sem segurar a resposta
        if (publicacao) void cartaoDoTeams.republicado(dia);
      }
      if (acao === 'repetir') {
        const { de } = (await lerCorpo(req)) ?? {};
        if (!ehDeOndeRepetir(de)) throw Object.assign(new Error('Repetir de onde?'), { status: 400 });
        repetido = repetirAEscala(dia, de, eu.email);
        console.log(`[montar-pauta] ${eu.email} repetiu a escala em ${repetido.map((r) => r.destino).join(', ')}`);
      }
      if (acao === 'desfazer') {
        escala.desfazer(dia);
        console.log(`[montar-pauta] ${eu.email} desfez a publicação de ${dia}`);
        // o Teable volta para a publicação anterior, ou o dia sai dele (#134, com a chave ligada)
        await pautaNoTeable.gravar(dia);
      }
      if (acao === 'distribuir') {
        // distribuir sozinho (#151): pela continuidade nos 14 dias antes do dia, pela carga e pelo sorteio; só quem está
        // escalado e não está fora recebe. Nada é publicado: as claquetes vão para o rascunho
        // só as claquetes que a pessoa pode mexer (#212): as de outras praças ficam na lista
        const historico = await historicoDaContinuidade(dia);
        escreverAsPracas(dia, eu.email, emVolta);
        const pracasDaLista = eu.pracas ? pracasDasClaquetes(distribuicao.paraDistribuir(dia).map((d) => d.texto), dia) : new Map();
        const podeMexer = (texto) => !pracasDaLista.has(texto.trim()) || !recusaDaClaquete(eu, pracasDaLista.get(texto.trim()));
        distribuidas = naPracaDe(eu, () => distribuicao.distribuir(dia, { historico, fora: ausencias.noPeriodo(dia, dia).map((a) => a.editor), sortear: Math.random, podeMexer }, eu.email));
        console.log(`[montar-pauta] ${eu.email} distribuiu ${distribuidas.length} claquete(s) em ${dia}`);
      }
      if (acao === 'desfazer-distribuicao') {
        const { itens } = (await lerCorpo(req)) ?? {};
        escreverAsPracas(dia, eu.email, emVolta);
        naPracaDe(eu, () => distribuicao.recolher(dia, itens, eu.email));
      }
      if (acao === 'escolher') {
        // escolher uma claquete das Produções (#199, ADR 0008): só a que casa com uma Produção entra, em "Para
        // distribuir" ou, com `posicao`, direto na posição
        const corpo = (await lerCorpo(req)) ?? {};
        if (typeof corpo.claquete !== 'string' || !corpo.claquete.trim()) throw Object.assign(new Error('Falta a claquete.'), { status: 400 });
        if (!casamNoDia([corpo.claquete], dia)[0]) throw Object.assign(new Error('Essa claquete não casa com nenhuma Produção: a Pauta só mostra as que casam.'), { status: 422 });
        const recusa = recusaNasClaquetes(eu, [corpo.claquete], dia);
        if (recusa) throw Object.assign(new Error(recusa), { status: 403 });
        escreverAsPracas(dia, eu.email, emVolta);
        escolhida = naPracaDe(eu, () => distribuicao.escolher(dia, comONomeDoCard(corpo.claquete, dia), { posicao: corpo.posicao ?? null, antesDe: corpo.antesDe ?? null, id: corpo.id ?? null }, eu.email));
      }
      if (['para-distribuir', 'levar', 'mover', 'devolver', 'escalar'].includes(acao)) {
        const corpo = (await lerCorpo(req)) ?? {};
        escreverAsPracas(dia, eu.email, emVolta);
        if (acao === 'para-distribuir') {
          const recusa = typeof corpo.texto === 'string' ? recusaNasClaquetes(eu, corpo.texto.split(/\r?\n/), dia) : null;
          if (recusa) throw Object.assign(new Error(recusa), { status: 403 });
          distribuicao.acrescentar(dia, corpo.texto, eu.email);
        }
        // levar, mover e devolver gravam o dia: a conferência das praças (#212) vê a claquete que entrou, mudou ou saiu
        if (acao === 'levar') naPracaDe(eu, () => distribuicao.levar(dia, corpo.id, corpo.posicao, corpo.antesDe, eu.email));
        if (acao === 'mover') naPracaDe(eu, () => distribuicao.mover(dia, corpo.demanda, corpo.posicao, corpo.antesDe, eu.email));
        if (acao === 'devolver') naPracaDe(eu, () => distribuicao.devolver(dia, corpo.demanda, eu.email));
        if (acao === 'escalar') {
          const foraNoDia = ausencias.noPeriodo(dia, dia);
          const fora = (nome) => {
            const a = foraNoDia.find((x) => nomeComparavel(x.editor) === nomeComparavel(nome));
            return a ? motivoDaAusencia(a) : '';
          };
          distribuicao.escalar(dia, corpo, { turnos: turnosDoDia(turnos, escala.lerDia(dia).posicoes), fora }, eu.email);
        }
      }
    } catch (e) {
      return json(res, e.status ?? 400, { erro: e instanceof Error ? e.message : 'Pedido inválido.' });
    }
    if (req.method !== 'GET') mudouOMontar();
    const depois = await emVoltaDoRascunho(dia);
    // a versão vai junto do dia lido no mesmo instante (#131): quem está na sala sabe se já tem o mais novo
    const versao = versaoDoMontar;
    const gravado = escala.lerDia(dia);
    const { posicoes, lista: paraDistribuir } = rascunhoComAsPracas(dia, depois);
    const lido = { ...gravado, posicoes };
    const semana = escala.estados(diasDaSemana(segundaDaSemana(dia)));
    return json(res, 200, {
      dia,
      ...lido,
      versao,
      semana,
      // o que cada opção do Repetir traz (#129), só no dia vazio
      repetir: lido.estado === 'vazio' ? await opcoesDoDiaVazio(dia, semana) : null,
      ...(repetido ? { repetido } : {}),
      // a escolhida que já estava no dia: com quem, para a tela avisar
      ...(escolhida?.jaNoDia ? { jaNoDia: escolhida.jaNoDia } : {}),
      // depois de distribuir (#151): cada claquete com a posição, o editor, o motivo e de quem era (para o desfazer)
      ...(distribuidas ? { distribuidas } : {}),
      turnos: turnosDoDia(turnos, lido.posicoes),
      editores,
      // as keys dos editores, para reconhecer o apelido no colar da planilha (#130)
      apelidos: await areas.apelidosDosEditores(cadastros),
      ilhas: ilhas.todas(),
      costume: ilhas.deCostume(dia),
      ocupadas: ilhasOcupadas(lido.posicoes, ilhas.sala()),
      paraDistribuir,
      // as praças de cada claquete do dia (#212), para a tela mostrar só para ler as de outras praças; só para quem não
      // tem todas (quem tem mexe em tudo)
      ...(eu.pracas ? { pracasDasClaquetes: Object.fromEntries(pracasDasClaquetes([...lido.posicoes.flatMap((p) => p.demandas.map((d) => d.texto)), ...paraDistribuir.map((d) => d.texto)], dia)) } : {}),
      // a virada (#134): a chave, quando o dia foi gravado no Teable e o erro da última vez
      noTeable: pautaNoTeable.estado(dia),
    });
  }

  /**
   * O histórico da continuidade do distribuir (#151): as claquetes da pauta dos 14 dias antes do dia, com o editor, da
   * mesma junção da Pauta (a do Teable e a publicada no PROMeiro, src/modelo/pautaPublicada.ts). Com o Teable
   * fora do ar (e sem a cópia local), só a publicada.
   */
  async function historicoDaContinuidade(dia) {
    const dias = Array.from({ length: DIAS_DA_CONTINUIDADE }, (_, i) => diaVizinho(dia, i - DIAS_DA_CONTINUIDADE));
    const { linhas, erro } = await pautaJuntaNosDias(dias);
    if (erro) console.error('[montar-pauta] sem a pauta do Teable para distribuir:', erro);
    return historicoDaPauta(linhas);
  }

  /**
   * As linhas da Pauta de alguns dias seguidos, na junção da Pauta (a do Teable e a publicada no PROMeiro,
   * src/modelo/pautaPublicada.ts): o histórico do distribuir (#151) e a página da campanha (#180). Com o Teable fora do
   * ar (e sem a cópia local), só a publicada, e o motivo em `erro`.
   */
  async function pautaJuntaNosDias(dias) {
    let erro;
    const doTeable = await pauta.dias(dias).then(
      (r) => r.linhas,
      (e) => ((erro = e instanceof Error ? e.message : 'A Pauta não respondeu.'), []),
    );
    return { linhas: juntarPorPraca(doTeable, comAsQueValem(escala.publicadas(dias[0], dias.at(-1))), claquetesDosDias(dias[0])), ...(erro ? { erro } : {}) };
  }

  /**
   * "Meus roteiros" do Redator ou do Editor (#101), o mesmo para a rota e para o Hoje do Redator (#273): os roteiros
   * guardados no PROMeiro em que a pessoa é o redator (ou o editor), cada um com o ciclo (#102), quem da arte está com
   * ele, as artes (#104) e a Produção ligada. Com `de` (o administrador, #105), os de todos ou os de uma pessoa.
   */
  async function meusRoteirosDaArea(eu, area, de = null) {
    const nome = (await areas.quemE(eu.email, cadastros))[area]?.nome ?? null;
    // cada um com o ciclo (#102): o estado e os passos com data, e quem da arte está com ele (os designers da Produção)
    const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); // AAAA-MM-DD no horário de Brasília
    // e as artes do roteiro aberto (#104): as da revisão e as do designer, com o estado, pela Produção
    const artesDe = (r, producao) => {
      try {
        return artesComOEstado(r.meta, JSON.parse(q.um.get(r.id)?.doc ?? 'null') ?? { type: 'doc', content: [] }, producao);
      } catch (e) {
        console.warn(`[meus-roteiros] as artes de ${r.id}: ${e instanceof Error ? e.message : e}`);
        return { lista: [], aProduzir: r.nArtes ?? 0, entregues: 0 };
      }
    };
    const comOCiclo = (r) => {
      // #347: o reenvio herdado segue no card de antes, que continua na produção
      const enviado = r.trello?.estado === 'enviado' || r.trello?.estado === 'duplicado' || r.trello?.estado === ENVIO_HERDADO ? r.trello : null;
      const producao = producoes.doRoteiro({ roteiro: r.id, card: enviado?.card });
      // o Roteiro sendo escrito (#189) ainda não chegou à fila: o ciclo está no Escrevendo, desde que ele começou
      // #425: a aprovação do escrito (o próprio, ou o de onde a cópia do envio saiu)
      const doEscrito = r.escrito ? r.id : (r.escritoDe ?? null);
      const ap = doEscrito ? aprovacao.deUm(doEscrito) : null;
      const escrito = r.escrito ? { escrito: r.escrito, escritoEm: r.criadoEm ?? null } : ap ? { escrito: 'enviado' } : {};
      const chegouEm = r.escrito === 'sendo-escrito' ? null : (q.chegou.get(r.id)?.criado_em ?? null);
      const fatosDaAprovacao = ap ? { aprovacao: { estado: ap.estado, desde: ap.desde, mandouEm: ap.mandou?.em ?? null, reprovouEm: ap.reprovou?.em ?? null, aprovouEm: ap.aprovou?.em ?? null } } : {};
      const fatos = { chegouEm, enviadoEm: enviado?.em ?? null, producao, dataExibicao: r.meta?.dataExibicao, ...escrito, ...fatosDaAprovacao };
      return { ...r, ciclo: cicloDoRoteiro(fatos, hoje), daArte: producao?.designers ?? [], artes: artesDe(r, producao), producao: producao?.id ?? null, ...(ap ? { aprovacaoDoEscrito: ap } : {}) };
    };
    // no Redator, os Roteiros sendo escritos no PROMeiro (#189) entram no Escrevendo: os que a pessoa lê, para o
    // administrador; os dela (do autor), para os outros, também sem cadastro de redator (a coordenação, #189)
    const escritos = area === 'redator' ? resumosPara(eu, { escritos: true }).filter((r) => r.escrito === 'sendo-escrito') : [];
    if (de !== null) {
      const todos = deTodos([...resumosPara(eu), ...escritos], area, de || 'todos', (await areas.nomesDosCadastros(cadastros))[area]);
      return { area, nome, de: de || 'todos', pessoas: todos.pessoas, roteiros: await comOEditorDaPauta(todos.roteiros.map(comOCiclo), area) };
    }
    // #425: também os de que a pessoa é redatora sem ser a autora: a convidada que escreve e quem já mandou para aprovação
    const mandou = area === 'redator' ? aprovacao.mandadosPor(eu.email) : new Set();
    const meusEscritos = escritos.filter((r) => r.meu || (r.convidado && r.podeEditar) || mandou.has(r.id));
    const todos = resumosPara(eu);
    const daFila = nome ? dosMeusRoteiros(todos, area, nome) : [];
    // o último envio de um Roteiro que a pessoa escreveu (#194) é dela no Redator, também sem o cadastro de redator
    if (area === 'redator') for (const r of todos) if (r.escritoDe && r.meu && !daFila.some((x) => x.id === r.id)) daFila.push(r);
    // o último envio abre o escrito (#194): ele leva a bolinha dos avisos do escrito, os comentários e as sugestões
    // da revisão (#196) que chegaram depois do Enviar
    const avisosDosEscritos = area === 'redator' && daFila.some((r) => r.escritoDe) ? comentarios.naoVistos(eu.email) : {};
    const comAviso = (r) => (r.escritoDe && avisosDosEscritos[r.escritoDe] ? { ...r, avisos: avisosDosEscritos[r.escritoDe] } : r);
    return { area, nome, roteiros: await comOEditorDaPauta([...meusEscritos, ...daFila.map(comAviso)].map(comOCiclo), area) };
  }

  /**
   * Quem a Pauta escalou para a Produção do roteiro (#589): no Redator, o roteiro sem o editor gravado ganha os editores
   * das claquetes da Produção dele na Pauta (a do Teable e a publicada no PROMeiro, `pautaDasProducoes`), em
   * `editoresNaPauta`. Sem a Pauta, fica como está.
   */
  async function comOEditorDaPauta(roteiros, area) {
    const sem = area === 'redator' ? roteiros.filter((r) => r.producao && !r.meta?.editor) : [];
    if (!sem.length) return roteiros;
    try {
      const exibe = (r) => (/^\d{4}-\d{2}-\d{2}$/.test(r.meta?.dataExibicao ?? '') ? r.meta.dataExibicao : null);
      const { linhas } = await pautaDasProducoes(sem.map((r) => ({ id: r.producao, prazo: null, exibe: exibe(r) })));
      const porProducao = new Map();
      for (const l of linhas) if (l.editor) porProducao.set(l.producao, [...new Set([...(porProducao.get(l.producao) ?? []), l.editor])]);
      return roteiros.map((r) => (sem.includes(r) && porProducao.has(r.producao) ? { ...r, editoresNaPauta: porProducao.get(r.producao) } : r));
    } catch (e) {
      console.error('[meus-roteiros] o editor da Pauta:', e instanceof Error ? e.message : e);
      return roteiros;
    }
  }

  /**
   * Os blocos do Redator no Hoje (#273, `roteirosDoRedator` em src/modelo/hoje.ts), dos "Meus roteiros" do Redator: o
   * que ele está escrevendo, o que voltou para ele (o comentário mais novo ainda não visto no Roteiro escrito, e as
   * alterações pedidas por outra pessoa na Produção do roteiro, dos últimos dias, ainda por fazer) e o resto do ciclo.
   * Só o que o PROMeiro guarda: nada do Trello.
   */
  async function roteirosDoRedatorNoHoje(eu, nomes) {
    const { nome, roteiros } = await meusRoteirosDaArea(eu, 'redator');
    const naoVistos = comentarios.ultimosNaoVistos(eu.email);
    const dasProducoes = new Set(roteiros.map((r) => r.producao).filter(Boolean));
    const desde = new Date(Date.now() - DIAS_DOS_AVISOS * 86_400_000).toISOString();
    const eventos = dasProducoes.size ? producoes.incluidasDesde(desde).filter((e) => dasProducoes.has(e.producao)) : [];
    const artes = (id) => producoes.naJanela(id)?.artes.map((a) => ({ nome: a.nome, feita: !!a.feita })) ?? null;
    const alteracoes = alteracoesParaORedator(eventos, { email: eu.email, nomes: [...nomes, nome ?? ''], artes });
    const naTela = roteiros.map((r) => {
      const escrito = r.escrito ? r.id : (r.escritoDe ?? null);
      const comentario = escrito ? naoVistos[escrito] : undefined;
      const alteracao = r.producao ? alteracoes[r.producao] : undefined;
      const agora = r.ciclo.passos.find((p) => p.situacao === 'agora');
      // #425: o reprovado volta para o redator, com a marca "para corrigir": quem reprovou, o motivo e quando
      const rep = r.ciclo.estado === 'corrigir' ? r.aprovacaoDoEscrito?.reprovou : null;
      return {
        id: r.id,
        escrito,
        claquete: String(r.meta?.claquete ?? ''),
        titulo: String(r.meta?.titulo ?? ''),
        atracao: String(r.meta?.programa ?? ''),
        praca: String(r.meta?.praca ?? ''),
        estado: r.ciclo.estado,
        quando: r.ciclo.estado === 'escrevendo' ? r.atualizadoEm : (agora?.quando ?? null),
        producao: r.producao ?? null,
        ...(comentario ? { comentario } : {}),
        ...(alteracao ? { alteracao } : {}),
        ...(rep ? { reprovacao: { quem: { nome: rep.nome, email: rep.email }, texto: rep.motivo, quando: rep.em, n: 1 } } : {}),
      };
    });
    return { redator: nome, ...roteirosDoRedator(naTela) };
  }

  /**
   * Os blocos do Produtor do design no Hoje (#274, src/modelo/hoje.ts): o Panorama (`panoramaDoDia`: as Produções da
   * tela, da equipe inteira, e as entregues desde a meia-noite de São Paulo; o card seu e o do Sem designer, `semDesigner`,
   * marcados para a linha curta), A equipe hoje (`equipeDoDia`: as pessoas da arte pelo nome de designer, a escala da
   * arte de hoje, a carga e o trabalho; o total, `trabalhoDaEquipe`, conta cada card uma vez, #573) e os designers
   * ativos do cadastro, para o Atribuir. Só o que o PROMeiro guarda.
   */
  function coordenacaoDoDesign(designer, eu, semDesigner, atracaoDaClaquete) {
    const hoje = diaEmSaoPaulo(Date.now());
    const todos = comAsVersoesDeTodos(producoes.naTela(new Date(`${hoje}T00:00:00-03:00`).toISOString(), atracaoDaClaquete));
    const daArte = pessoasDaArte().map((p) => ({ email: p.email, nome: pessoas.designerDoEmail(p.email)?.nome ?? p.nome }));
    const equipe = equipeDoDia(daArte, todos, { dia: hoje, escala: escalaDaArteComPonto(hoje, hoje), turnos: turnosDaConfiguracao(configuracao.valores(), 'arte'), eu: eu.email });
    const designers = pessoas
      .designersAtivos()
      .map((d) => d.nome)
      .sort((a, b) => a.localeCompare(b, 'pt-BR'));
    return { panorama: panoramaDoDia(todos, { designer, hoje, semDesigner }), equipe, totalDaEquipe: trabalhoDaEquipe(todos), designers };
  }

  /**
   * As claquetes da Pauta já ligadas à Produção (a da praça da claquete, como nas Produções da edição), pelo mesmo
   * cruzamento da Pauta: uma por linha, com o dia, o editor ('' sem editor) e o turno. Para a pauta do Editor (#272) e
   * Hoje na edição (#275) no Hoje.
   */
  async function posicoesDaPauta(lidas, dias) {
    const cruzadas = cruzarNosDias(lidas, dias);
    return soAsQueCasam(cruzadas).linhas.flatMap((l) => {
      const p = l.tipo === 'claquete' ? l.producoes?.[0] : null;
      return p ? [{ producao: p.id, dia: l.dia, editor: l.editor ?? '', turno: l.turno }] : [];
    });
  }

  /**
   * A pauta do Editor no Hoje (#272, `pautaDoEditor` em src/modelo/hoje.ts): as posições dele de hoje até os próximos
   * dias, pela mesma junção da Pauta (a do Teable e a publicada) e o mesmo cruzamento com a Produção (a da praça da
   * claquete, como nas Produções da edição), unidas às Produções em que ele é o editor gravado. Junto, o recado do dia
   * (o aviso sem editor) e a ilha de hoje (a escala, como na Minha pauta da Pauta). Com a Pauta fora do ar, só as
   * Produções do nome dele e o motivo em `erro`.
   * @param fora os cards que já estão nos outros blocos da pessoa
   */
  async function pautaDoEditorNoHoje(editor, fora, atracaoDaClaquete) {
    // as posições, o recado e a ilha pelo dia da pauta (vira às 6h); o dia em que vai ao ar, pelo calendário
    const hoje = diaEmSaoPaulo(Date.now());
    const hojeDaPauta = diaDaPautaAgora();
    const dias = Array.from({ length: DIAS_DOS_PROXIMOS + 1 }, (_, i) => diaVizinho(hojeDaPauta, i));
    const { linhas: lidas, erro } = await pautaJuntaNosDias(dias);
    const posicoes = (await posicoesDaPauta(lidas, dias)).filter((p) => ehDaPessoa(p.editor, editor));
    // as Produções do nome dele (as da tela, com as entregues da última semana) e as da pauta, cada uma uma vez
    const gravadas = producoes.naTela(new Date(Date.now() - 7 * 86_400_000).toISOString(), atracaoDaClaquete);
    const jaLidas = new Set(gravadas.map((c) => c.id));
    const daPauta = [...new Set(posicoes.map((p) => p.producao))].filter((id) => !jaLidas.has(id)).map((id) => producoes.umaNaTela(id, atracaoDaClaquete)).filter(Boolean);
    const r = pautaDoEditor({ posicoes, cards: comAsVersoesDeTodos([...gravadas, ...daPauta]), editor, hoje, diaDaPauta: hojeDaPauta, fora });
    const gravados = pautaNoTeable.gravados(hojeDaPauta, hojeDaPauta);
    const publicadas = escala.publicadas(hojeDaPauta, hojeDaPauta).map((p) => (gravados.has(p.dia) ? { ...p, vale: true } : p));
    const ilha = naEscala((await escalaDaPauta([hojeDaPauta], publicadas).catch(() => ({ escala: [] }))).escala, hojeDaPauta, editor)?.ilha ?? '';
    return { editor, hoje: r.hoje, proximos: r.proximos, turno: r.turno, ilha, recado: recadoDoDia(lidas, hojeDaPauta), ...(erro ? { erro } : {}) };
  }

  /**
   * O bloco Pendências do Hoje (#276, #595, `blocoPendencias` em src/modelo/hoje.ts): as listas da tela Pendências com
   * itens (só de quem vê as Pendências, pela mesma leitura da rota, sem o Trello), as pessoas esperando o OK e as com o
   * OK sem função (as Pessoas da Configuração), quem tem um papel que mistura o Redator (#326), as novidades nas Pessoas
   * (o pontinho do menu do perfil), o Teable e o Trello fora do ar e os cadastros que o Teable recusou. O que não
   * responde fica de fora, sem derrubar o Hoje. Só lê.
   */
  async function blocoPendenciasNoHoje(eu) {
    const lista = papeis.pessoas().map((p) => ({ email: p.email, nome: p.nome || nomeDoUsuario.get(p.email)?.nome || '', grupo: p.grupo, entrouEm: p.entrouEm, mistura: p.mistura }));
    let novidades = 0;
    try {
      novidades = estadoDasPessoas(eu, pessoas.guardada()).novidades.length;
    } catch (e) {
      console.error('[inicio] as novidades nas Pessoas:', e instanceof Error ? e.message : e);
    }
    // #595: as listas das Pendências, só de quem as vê; a leitura das Duplicadas fica guardada por alguns minutos, e a
    // primeira, demorada, não segura o Hoje (fica para a próxima)
    let comPendencias = [];
    if (veAsPendenciasDe(eu)) {
      try {
        comPendencias = (await Promise.race([leituraDasPendencias.portas(), new Promise((ok) => setTimeout(() => ok(null), 4000).unref?.())])) ?? [];
      } catch (e) {
        console.error('[inicio] as Pendências:', e instanceof Error ? e.message : e);
      }
    }
    const foraDoAr = ['teable', 'trello'].map((s) => fora.estado(s)).filter(Boolean);
    let recusados = [];
    try {
      recusados = cadastros.estadoDaFila?.().recusados ?? [];
    } catch (e) {
      console.error('[inicio] os cadastros recusados:', e instanceof Error ? e.message : e);
    }
    return blocoPendencias({ pessoas: lista, novidades, pendencias: comPendencias, foraDoAr, recusados });
  }

  /**
   * Os blocos do Produtor da edição no Hoje (#275, src/modelo/hoje.ts), para quem monta a pauta. **Hoje na edição**
   * (`edicaoDoDia`): a pauta de hoje inteira, pela mesma junção e o mesmo cruzamento com a Produção da Pauta (a do
   * Teable e a publicada), e as Produções que vão ao ar hoje: as de arte atrasada e as claquetes que sobraram sem
   * editor; o card que já mora noutro bloco da pessoa (`ondeMora`) vira a linha curta. **Amanhã** (`pautaDeAmanha`): o
   * rascunho do Montar (o estado, as claquetes, as sem editor, quem está fora) e as claquetes sem Produção (as de fora
   * no Teable e as do rascunho que não casam, a mesma regra do Montar). **As ausências que chegaram**
   * (`ausenciasQueChegaram`), com o nome de quem marcou. Com a Pauta fora do ar, a edição de hoje só com o que vai ao ar
   * e o motivo em `erro`. Só lê; nada vai ao Trello.
   */
  async function coordenacaoDaEdicao(eu, ondeMora, atracaoDaClaquete) {
    const hoje = diaEmSaoPaulo(Date.now());
    const hojeDaPauta = diaDaPautaAgora();
    const amanha = diaVizinho(hojeDaPauta, 1);
    const { linhas: lidas, erro } = await pautaJuntaNosDias([hojeDaPauta]);
    const posicoes = await posicoesDaPauta(lidas, [hojeDaPauta]);
    const naTela = producoes.naTela(new Date(Date.now() - 7 * 86_400_000).toISOString(), atracaoDaClaquete);
    const jaLidas = new Set(naTela.map((c) => c.id));
    const daPauta = [...new Set(posicoes.map((p) => p.producao))].filter((id) => !jaLidas.has(id)).map((id) => producoes.umaNaTela(id, atracaoDaClaquete)).filter(Boolean);
    const edicao = edicaoDoDia({ posicoes, cards: comAsVersoesDeTodos([...naTela, ...daPauta]), hoje, diaDaPauta: hojeDaPauta, ondeMora });
    // amanhã: o rascunho do Montar e o que fica de fora (as claquetes sem Produção)
    const lido = escala.lerDia(amanha);
    const paraDistribuir = distribuicao.paraDistribuir(amanha);
    // as claquetes do rascunho como a Pauta as lê: com data no nome, ou a claquete do roteiro (#515)
    const demandas = [...lido.posicoes.flatMap((p) => p.demandas.map((d) => d.texto)), ...paraDistribuir.map((d) => d.texto)];
    const cruzadas = cruzadasNoDia(demandas, amanha);
    const claquetes = new Set(demandas.filter((_, i) => cruzadas[i]?.tipo === 'claquete'));
    const semProducaoNoRascunho = demandas.filter((_, i) => cruzadas[i]?.tipo === 'claquete' && !temLugarNaPauta(cruzadas[i]));
    let deFora = [];
    try {
      const doTeable = await pauta.dia(amanha);
      deFora = soAsQueCasam(cruzarNosDias(doTeable.linhas, [amanha])).deFora.filter((f) => f.tipo === 'claquete').map((f) => f.texto);
    } catch (e) {
      console.error('[inicio] a pauta de amanhã no Teable:', e instanceof Error ? e.message : e);
    }
    const amanhaNaPauta = pautaDeAmanha({ dia: amanha, estado: lido.estado, posicoes: lido.posicoes, paraDistribuir, ausencias: ausencias.noPeriodo(amanha, amanha), ehClaquete: (texto) => claquetes.has(texto), semProducao: [...deFora, ...semProducaoNoRascunho] });
    return { edicao: { ...edicao, ...(erro ? { erro } : {}) }, amanha: amanhaNaPauta, ausencias: ausenciasQueChegaramNoHoje(eu, hoje) };
  }

  /** As ausências que chegaram (#275), com o nome de quem marcou: o bloco Ausências do Hoje, de quem monta a pauta ou
      tem a Escala da edição (#380). */
  function ausenciasQueChegaramNoHoje(eu, hoje = diaEmSaoPaulo(Date.now())) {
    const quem = (email) => (email ? (pessoas.designerDoEmail(email)?.nome ?? nomeDoEmail(email)) : '');
    return ausenciasQueChegaram(ausencias.historico(null), { hoje, eu: eu.email }).map(({ apagadaEm: _a, ...a }) => ({ ...a, por: quem(a.por) }));
  }

  /**
   * A escala da edição nos dias (#320), para a Minha escala e a escala da equipe do Hoje: a da Pauta (`escalaDaPauta`, a
   * publicada que vale ou a foto da planilha) e quem está fora (as ausências do PROMeiro e a planilha). Devolve o dia de
   * cada editor (`diaDaEdicao`) e os nomes que aparecem nos dias. O motivo da ausência só com `comMotivo` (a coordenação,
   * ou a própria pessoa); senão, "ausente". Só lê.
   */
  async function escalaDaEdicaoNosDias(dias, comMotivo) {
    const gravados = pautaNoTeable.gravados(dias[0], dias.at(-1));
    const publicadas = escala.publicadas(dias[0], dias.at(-1)).map((p) => (gravados.has(p.dia) ? { ...p, vale: true } : p));
    const daEscala = await escalaDaPauta(dias, publicadas).catch(() => ({ escala: [], foraDaPlanilha: [], conhecidos: [] }));
    const fora = foraPelaPlanilha(foraNaPauta(ausencias.noPeriodo(dias[0], dias.at(-1)), dias, comMotivo), daEscala.foraDaPlanilha);
    const conhecidos = new Set([...daEscala.conhecidos, ...fora.map((f) => f.dia)]);
    const nomes = [];
    for (const n of [...daEscala.escala.map((e) => e.editor), ...fora.map((f) => f.editor)]) if (n && !nomes.some((x) => nomeComparavel(x) === nomeComparavel(n))) nomes.push(n.trim());
    const diasDe = (editor) =>
      dias.map((dia) => {
        const f = fora.find((x) => x.dia === dia && nomeComparavel(x.editor) === nomeComparavel(editor));
        return diaDaEdicao({ dia, naEscala: naEscala(daEscala.escala, dia, editor), fora: f ? (f.motivo ?? 'ausente') : null, conhecido: conhecidos.has(dia) });
      });
    return { nomes, diasDe };
  }

  /**
   * A Minha escala do Hoje (#320, `minhaEscala` em src/modelo/minhaEscala.ts): os 21 dias a partir de hoje (#323), até o
   * domingo da última semana (#328, os plantões dela também), a escala
   * da arte de quem é da arte (pelo e-mail) e a da edição do editor ligado, cada uma com os dias e os plantões neles; a que
   * não tem escala nenhuma não vem. As equipes (`equipesDaEscala`) são as das abas da escala da equipe. Só lê.
   */
  async function minhaEscalaNoHoje(eu, editor) {
    const dias = diasDaMinhaEscala(diaEmSaoPaulo(Date.now()));
    const minhas = [];
    if (pode(eu, 'producoes') && pessoasDaArte().some((p) => p.email === eu.email)) {
      const daArte = escalaDaArteComPonto(dias[0], dias.at(-1));
      const turnos = turnosDaConfiguracao(configuracao.valores(), 'arte');
      const m = minhaEscala(dias.map((dia) => diaDaArte(turnoDaArteNoDia(eu.email, dia, daArte, turnos), dia)));
      // #384: os dias em que a pessoa supervisiona o plantão (o sábado antes do primeiro dia, junto, pelo domingo)
      const supervisiona = m ? diasQueSupervisiona(eu.email, m.dias.map((d) => d.dia), escalaDaArte.supervisao(diaVizinho(dias[0], -1), dias.at(-1))) : [];
      if (m) minhas.push({ equipe: 'arte', ...m, ...(supervisiona.length ? { supervisiona } : {}) });
    }
    if (editor) {
      const m = minhaEscala((await escalaDaEdicaoNosDias(dias, true)).diasDe(editor));
      if (m) minhas.push({ equipe: 'edicao', ...m });
    }
    return minhas.length ? { equipes: equipesDaEscala(['producoes', 'editar'].filter((p) => pode(eu, p))), minhas } : null;
  }

  /**
   * A escala da equipe (#320), por cima do Hoje: GET /api/inicio/escala?equipe=arte|edicao&semana= (qualquer dia dela;
   * sem ele, esta) devolve a semana de segunda a domingo, uma linha por pessoa (você primeiro) com o dia de cada uma
   * (`EscalaDaEquipe`). A da arte: as pessoas da arte pelo nome de designer e a escala da arte (todos veem, como na
   * Configuração). A da edição: os editores que aparecem na semana (a escala da Pauta e quem está fora) e você; o motivo
   * de quem está fora, só para a coordenação (a mesma regra da Pauta) e no seu. Só lê.
   */
  async function rotaDaEscalaDaEquipe(req, res, eu) {
    if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
    const busca = new URL(req.url, 'http://x').searchParams;
    const equipe = busca.get('equipe');
    if (!ehEquipeDaEscala(equipe)) return json(res, 400, { erro: 'A equipe é arte ou edicao.' });
    const semana = segundaDaSemana(busca.get('semana') ?? '');
    const dias = diasDaSemana(semana);
    if (equipe === 'arte') {
      const daArte = escalaDaArteComPonto(dias[0], dias[6]);
      const turnos = turnosDaConfiguracao(configuracao.valores(), 'arte');
      const pessoasDaEscala = pessoasDaArte().map((p) => ({ email: p.email, nome: pessoas.designerDoEmail(p.email)?.nome ?? p.nome }));
      const linhas = ordemDaEquipe(pessoasDaEscala, (p) => p.email === eu.email).map((p) => ({ nome: p.nome, voce: p.email === eu.email, dias: dias.map((dia) => diaDaArte(turnoDaArteNoDia(p.email, dia, daArte, turnos), dia)) }));
      return json(res, 200, { equipe, semana, dias, linhas });
    }
    const editor = (await areas.quemE(eu.email, cadastros).catch(() => null))?.editor?.nome ?? null;
    // o motivo, de quem monta a pauta ou tem a Escala da edição (#380)
    const daSemana = await escalaDaEdicaoNosDias(dias, veOMotivoDaAusencia(eu.permissoes));
    const meus = editor ? await escalaDaEdicaoNosDias(dias, true) : null;
    const ehEu = (nome) => !!editor && nomeComparavel(nome) === nomeComparavel(editor);
    const nomes = editor && !daSemana.nomes.some(ehEu) ? [editor, ...daSemana.nomes] : daSemana.nomes;
    const linhas = ordemDaEquipe(nomes, ehEu).map((nome) => ({ nome, voce: ehEu(nome), dias: (ehEu(nome) ? meus : daSemana).diasDe(nome) }));
    return json(res, 200, { equipe, semana, dias, linhas });
  }

  /**
   * As opções do Repetir no dia vazio (#129) e, de cada dia de origem sem escala no PROMeiro, se a Pauta tem linhas dele
   * (#630, A-F9: o dia veio da planilha, e o Repetir só copia a escala montada aqui). Sem a Pauta, nenhum.
   */
  async function opcoesDoDiaVazio(dia, semana) {
    const opcoes = opcoesDoRepetir(dia, semana, escala.quantas);
    const semEscala = [opcoes.semanaPassada, opcoes.ontem].filter((o) => !o.posicoes).map((o) => o.origem);
    if (!semEscala.length) return opcoes;
    const lidas = await pauta.dias(semEscala).catch(() => ({ linhas: [] }));
    const comLinhas = new Set(lidas.linhas.map((l) => l.dia));
    const daPlanilha = semEscala.filter((d) => comLinhas.has(d));
    return daPlanilha.length ? { ...opcoes, daPlanilha } : opcoes;
  }

  /**
   * Repetir (#129): a escala de outro dia nos dias de destino, cada um gravado como rascunho. Lança (400) o dia que já
   * tem escala e a origem sem nada montado; na semana inteira, esses dias ficam de fora (e lança se nenhum sobrar).
   */
  function repetirAEscala(dia, de, por) {
    const semana = escala.estados(diasDaSemana(segundaDaSemana(dia)));
    const recusa = (mensagem) => Object.assign(new Error(mensagem), { status: 400 });
    const dias = diasDoRepetir(dia, de, semana);
    if (de !== 'semana-inteira') {
      if (escala.lerDia(dia).estado !== 'vazio') throw recusa('O dia já tem escala: o Repetir só preenche o dia vazio.');
      if (!escala.quantas(dias[0].origem)) throw recusa(`Nada montado em ${Number(dias[0].origem.slice(8))}/${Number(dias[0].origem.slice(5, 7))} para repetir.`);
    }
    const comOrigem = dias.filter((r) => escala.quantas(r.origem) > 0);
    if (!comOrigem.length) throw recusa('Nada montado na semana passada para repetir nos dias vazios.');
    const cadastradas = new Set(ilhas.todas().map((i) => i.id));
    return comOrigem.map(({ origem, destino }) => {
      const { posicoes, vagas } = repetirODia(escala.lerDia(origem).posicoes, destino, ausencias.noPeriodo(destino, destino), (prefixo) => `${prefixo}-${randomUUID()}`, { ilhaVale: (id) => cadastradas.has(id) });
      escala.gravarDia(destino, posicoes, por, undefined);
      return { origem, destino, posicoes: posicoes.length, vagas };
    });
  }

  /** Quem não bate ponto (#383): os e-mails das pessoas cujo papel tem a marca desligada. */
  const semPontoDaArte = () => semPontoDe(papeis.pessoas(), papeis.papeis());
  /** Quem não faz plantão (#394): os e-mails das pessoas cujo papel tem a marca "Faz plantão" desligada. */
  const semPlantaoDaArte = () => semPlantaoDe(papeis.pessoas(), papeis.papeis());
  /** A escala da arte do período (`escalaDaArte.escala`) com quem não bate ponto (#383): essas pessoas têm só os dias.
      #394: com quem não faz plantão e a supervisão do plantão (supervisionar num dia de folga conta como trabalhado; o
      sábado antes do domingo do começo vai junto, a chave do fim de semana é o sábado). */
  const escalaDaArteComPonto = (de, ate, semPonto = semPontoDaArte(), semPlantao = semPlantaoDaArte()) => ({ ...escalaDaArte.escala(de, ate), semPonto, semPlantao, turnosDePlantao: turnosDaConfiguracao(configuracao.valores(), 'plantao'), supervisao: escalaDaArte.supervisao(diaVizinho(de, -1), ate) });

  /** O plantão da arte que começa no dia (#389: o fim de semana pelo sábado, ou o feriado), com o retrato (o supervisor
      e quem trabalha em cada dia, com o horário) e se está confirmado; null quando nenhum começa ali. */
  function plantaoDaArte(dia) {
    const supervisao = escalaDaArte.supervisao(diaVizinho(dia, -1), diaVizinho(dia, 1));
    const p = plantaoQueComecaEm(dia, supervisao.trocas);
    if (!p) return null;
    const escalaDoPlantao = escalaDaArteComPonto(p.dias[0], p.dias.at(-1));
    const retrato = retratoDoPlantao({ plantao: p, pessoas: pessoasDaArte(), escala: escalaDoPlantao, turnos: turnosDaConfiguracao(configuracao.valores(), 'arte'), supervisao });
    return { ...p, retrato, confirmado: !!escalaDaArte.confirmacao(p.chave) };
  }

  /** As pessoas da arte (#224): o papel Designer ou um que herda dele, com o nome (o da ligação, ou o do cadastro), pelo
      nome. A escala da arte e A equipe hoje do Hoje (#274) leem daqui. */
  function pessoasDaArte() {
    const todosOsPapeis = papeis.papeis();
    return papeis
      .pessoas()
      .filter((p) => ehDaArte(p.papel, todosOsPapeis))
      .map((p) => ({ email: p.email, nome: nomeDaPessoa(p.email) === p.email ? p.nome || p.email : nomeDaPessoa(p.email) }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }

  /**
   * A escala da arte (#224), no SQLite do PROMeiro. GET ?semana= (qualquer dia dela; sem ele, hoje) para qualquer pessoa
   * logada: as pessoas da arte (o papel Designer ou um que herda dele), os turnos da arte, o padrão de todos, as exceções
   * que tocam a semana e se a pessoa pode mudar. GET /dia?email=&dia= responde, pela mesma função das diárias (#225),
   * se a pessoa trabalhou no dia, em que turno e de que hora a que hora. Com a permissão "escala da arte": PUT /padrao
   * { email, turno, dias }; POST /excecoes { email, tipo, de, ate?, turno?, observacao? } (a de um dia troca a do mesmo
   * dia); DELETE /excecoes/:id tira e POST /excecoes/:id/voltar devolve (o desfazer). Vai ao histórico da Configuração.
   */
  async function rotaDaEscalaDaArte(req, res, eu, caminho) {
    const turnos = turnosDaConfiguracao(configuracao.valores(), 'arte');
    const daArte = pessoasDaArte;
    const podeMudar = pode(eu, 'escala-arte');
    const busca = new URL(req.url, 'http://x').searchParams;
    if (caminho === '/api/escala-da-arte') {
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const semana = segundaDaSemana(busca.get('semana') ?? '');
      const dias = diasDaSemana(semana);
      // #384: a supervisão do plantão da semana (o rodízio e as trocas à mão)
      // #389: os plantões confirmados da semana (quem confirmou, pelo nome; a API, "API")
      // #396: a API com o `por`, "Nome (pela API)"
      const confirmacoes = escalaDaArte.confirmacoes(dias[0], dias[6]).map((c) => ({ ...c, quem: c.por ? quemMudou(c.por, nomeDaPessoa) : c.por }));
      return json(res, 200, { semana, pessoas: daArte(), turnos, ...escalaDaArteComPonto(dias[0], dias[6]), supervisao: { ...escalaDaArte.supervisao(dias[0], dias[6]), confirmacoes }, podeMudar });
    }
    if (caminho === '/api/escala-da-arte/dia') {
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const dia = busca.get('dia') ?? '';
      if (diaOuHoje(dia, '') !== dia) return json(res, 400, { erro: 'Falta o dia (AAAA-MM-DD).' });
      return json(res, 200, turnoDaArteNoDia(busca.get('email') ?? '', dia, escalaDaArteComPonto(dia, dia), turnos));
    }
    if (!podeMudar) return json(res, 403, { erro: 'Quem não tem a permissão da escala da arte não muda a escala.' });
    const escrita = escritaDaEscalaDaArte(eu.email);
    if (caminho === '/api/escala-da-arte/padrao') {
      if (req.method !== 'PUT') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      const pessoa = escrita.daPessoaDaArte(corpo.email);
      if (!pessoa) return json(res, 404, { erro: NAO_E_DA_ARTE });
      const r = padraoDoPedido(corpo, turnos, { semPonto: semPontoDaArte().includes(pessoa.email) });
      if ('erro' in r) return json(res, 400, { erro: r.erro });
      const { antes, depois } = escalaDaArte.mudarPadrao(pessoa.email, r.padrao, eu.email);
      // #383: quem não bate ponto tem só os dias
      const nomeDoTurno = (id) => turnos.find((t) => t.id === id)?.nome ?? id ?? '';
      const texto = (p) => (p?.turno ? `${nomeDoTurno(p.turno)}, ${diasEscritos(p.dias)}` : p?.dias?.length && semPontoDaArte().includes(pessoa.email) ? diasEscritos(p.dias) : 'sem padrão');
      if (texto(antes) !== texto(depois)) configuracao.anotar([{ oque: `Escala do design · ${pessoa.nome}`, antes: texto(antes), depois: texto(depois) }], { por: eu.email });
      return json(res, 200, { padrao: depois, antes });
    }
    if (caminho === '/api/escala-da-arte/supervisao' || caminho.startsWith('/api/escala-da-arte/supervisao/')) return rotaDaSupervisao(req, res, caminho, escrita);
    const daExcecao = /^\/api\/escala-da-arte\/excecoes(?:\/([\w-]{1,40})(\/voltar)?)?$/.exec(caminho);
    if (!daExcecao) return json(res, 404, { erro: 'Não encontrado.' });
    const [, id, voltar] = daExcecao;
    if (!id) {
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      return json(res, ...escrita.marcarExcecao((await lerCorpo(req, 4096, 'Pedido')) ?? {}));
    }
    if (voltar) {
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      return json(res, ...escrita.voltarExcecao(id));
    }
    if (req.method !== 'DELETE') return json(res, 405, { erro: 'Método não permitido.' });
    return json(res, ...escrita.apagarExcecao(id));
  }

  /**
   * A supervisão do plantão da arte (#384), com a permissão "escala da arte" (quem chama já conferiu): PUT
   * /supervisao { ordem, inicio } grava o rodízio (as pessoas marcadas, na ordem, e o início); POST /supervisao/trocas
   * { dia, email } troca o supervisor de um fim de semana (o dia vira o sábado) ou põe o de um feriado (a do mesmo dia
   * é trocada); DELETE /supervisao/trocas/:id tira e POST /supervisao/trocas/:id/voltar devolve (o desfazer). As regras
   * ficam em src/modelo/supervisaoDoPlantao.ts. Vai ao histórico da Configuração.
   */
  async function rotaDaSupervisao(req, res, caminho, escrita) {
    if (caminho === '/api/escala-da-arte/supervisao') {
      if (req.method !== 'PUT') return json(res, 405, { erro: 'Método não permitido.' });
      return json(res, ...escrita.mudarRodizio((await lerCorpo(req, 8192, 'Pedido')) ?? {}));
    }
    // #389: o "Confirmar plantão" (POST { dia }) e o desfazer dele (DELETE /confirmacoes/:chave)
    const daConfirmacao = /^\/api\/escala-da-arte\/supervisao\/confirmacoes(?:\/(\d{4}-\d{2}-\d{2}))?$/.exec(caminho);
    if (daConfirmacao) {
      const [, chave] = daConfirmacao;
      if (req.method !== (chave ? 'DELETE' : 'POST')) return json(res, 405, { erro: 'Método não permitido.' });
      return json(res, ...(chave ? escrita.desconfirmarPlantao(chave) : escrita.confirmarPlantao((await lerCorpo(req, 4096, 'Pedido')) ?? {})));
    }
    const daTroca = /^\/api\/escala-da-arte\/supervisao\/trocas(?:\/([\w-]{1,40})(\/voltar)?)?$/.exec(caminho);
    if (!daTroca) return json(res, 404, { erro: 'Não encontrado.' });
    const [, id, voltar] = daTroca;
    if (!id) {
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      return json(res, ...escrita.marcarTroca((await lerCorpo(req, 4096, 'Pedido')) ?? {}));
    }
    if (voltar) {
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      return json(res, ...escrita.voltarTroca(id));
    }
    if (req.method !== 'DELETE') return json(res, 405, { erro: 'Método não permitido.' });
    return json(res, ...escrita.apagarTroca(id));
  }

  /**
   * As escritas da escala da arte (as exceções, #224, e a supervisão do plantão, #384), as mesmas na tela e na API da
   * escala da arte (#385): cada uma confere o pedido pelas regras de src/modelo (escalaDaArte.ts e
   * supervisaoDoPlantao.ts), grava e anota no histórico da Configuração em nome de `por` (o e-mail de quem mudou na
   * tela, ou "API"). Quem chama já conferiu a permissão. Cada uma devolve [status, corpo].
   */
  function escritaDaEscalaDaArte(por) {
    const turnos = turnosDaConfiguracao(configuracao.valores(), 'arte');
    const dePlantao = turnosDaConfiguracao(configuracao.valores(), 'plantao');
    const daPessoaDaArte = (email) => pessoasDaArte().find((p) => p.email === String(email ?? '').trim().toLowerCase());
    const nome = (email) => daPessoaDaArte(email)?.nome ?? email;
    const diaCurto = (d) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;
    const nomeDoTurno = (id) => turnos.find((t) => t.id === id)?.nome ?? id ?? '';
    const nomeDoTurnoDaExcecao = (x) => (x.tipo === 'plantao' ? (dePlantao.find((t) => t.id === x.turno)?.nome ?? (x.horario || nomeDoTurno(x.turno))) : nomeDoTurno(x.turno));
    const escrita = (x) => `${nomeDaExcecao(x.tipo)}${x.turno || x.horario ? ` (${nomeDoTurnoDaExcecao(x)})` : ''} ${x.de === x.ate ? diaCurto(x.de) : `${diaCurto(x.de)} a ${diaCurto(x.ate)}`}`;
    const anotar = (oque, antes, depois) => configuracao.anotar([{ oque, antes, depois }], { por });
    const daEscala = (email) => `Escala do design · ${nome(email)}`;
    const SUPERVISAO = 'Escala do design · Supervisão do plantão';
    const daTroca = (t) => `${nome(t.email)} em ${diaCurto(t.dia)}`;
    /** #389: o plantão do dia (o fim de semana ou o feriado), ou null. */
    const plantaoDoDia = (dia) => {
      const chave = chaveDoPlantao(dia);
      return plantaoQueComecaEm(chave, escalaDaArte.supervisao(diaVizinho(chave, -1), diaVizinho(chave, 1)).trocas);
    };
    const confirmar = (p) => escalaDaArte.confirmar(p.chave, por) && anotar(SUPERVISAO, '—', `plantão de ${quandoDoPlantao(p)} confirmado`);
    /** #389: a escrita pela API (o plantão marcado, mudado ou tirado, e a troca da supervisão) confirma o plantão dos
        dias que ela toca. A tela confirma só pelo "Confirmar plantão". */
    const confirmaPelaApi = (...dias) => {
      if (!ehDaApi(por)) return;
      for (const d of new Set(dias)) {
        const p = plantaoDoDia(d);
        if (p) confirmar(p);
      }
    };
    /** Os dias de uma exceção de plantão (as outras não confirmam nada). */
    const diasDoPlantao = (x) => {
      if (x?.tipo !== 'plantao') return [];
      const dias = [];
      for (let d = x.de; d <= x.ate && dias.length < 31; d = diaVizinho(d, 1)) dias.push(d);
      return dias;
    };
    /** O pedido da exceção conferido para a pessoa: { pessoa, excecao } ou [status, corpo] da recusa. */
    const conferir = (corpo) => {
      const pessoa = daPessoaDaArte(corpo.email);
      if (!pessoa) return [404, { erro: NAO_E_DA_ARTE }];
      const r = excecaoDoPedido(corpo, turnos, { semPonto: semPontoDaArte().includes(pessoa.email), semPlantao: semPlantaoDaArte().includes(pessoa.email), turnosDePlantao: dePlantao });
      return 'erro' in r ? [400, { erro: r.erro }] : { pessoa, excecao: r.excecao };
    };
    return {
      daPessoaDaArte,
      marcarExcecao(corpo) {
        const c = conferir(corpo);
        if (Array.isArray(c)) return c;
        const feito = escalaDaArte.marcar(c.pessoa.email, c.excecao, por);
        anotar(daEscala(c.pessoa.email), '—', escrita(feito.excecao));
        confirmaPelaApi(...diasDoPlantao(feito.excecao));
        return [201, feito];
      },
      /** Muda a exceção (#385, só a API): o mesmo pedido de marcar (sem o e-mail, vale o da exceção); a de antes sai. */
      mudarExcecao(id, corpo) {
        const x = escalaDaArte.uma(id);
        if (!x || x.apagada) return [404, { erro: 'Essa exceção não existe.' }];
        const c = conferir({ ...corpo, email: corpo.email ?? x.email });
        if (Array.isArray(c)) return c;
        const feito = escalaDaArte.trocar(id, c.pessoa.email, c.excecao, por);
        anotar(daEscala(c.pessoa.email), escrita(x), escrita(feito.excecao));
        confirmaPelaApi(...diasDoPlantao(x), ...diasDoPlantao(feito.excecao));
        const { apagada: _a, ...antes } = x;
        return [200, { ...feito, antes }];
      },
      apagarExcecao(id) {
        const x = escalaDaArte.uma(id);
        if (!x) return [404, { erro: 'Essa exceção não existe.' }];
        escalaDaArte.apagar(id, por);
        anotar(daEscala(x.email), escrita(x), '—');
        confirmaPelaApi(...diasDoPlantao(x));
        return [200, { ok: true }];
      },
      voltarExcecao(id) {
        const x = escalaDaArte.uma(id);
        if (!x) return [404, { erro: 'Essa exceção não existe.' }];
        escalaDaArte.voltar(id);
        anotar(daEscala(x.email), '—', escrita(x));
        return [200, { excecao: escalaDaArte.uma(id) }];
      },
      mudarRodizio(corpo) {
        const r = rodizioDoPedido(corpo, pessoasDaArte().map((p) => p.email));
        if ('erro' in r) return [400, { erro: r.erro }];
        const { antes, depois } = escalaDaArte.mudarRodizio(r.rodizio, por);
        const texto = (x) => (x.ordem.length ? `${x.ordem.map(nome).join(', ')}${x.inicio ? `, a partir de ${diaCurto(x.inicio)}` : ''}` : 'ninguém');
        if (texto(antes) !== texto(depois)) anotar(SUPERVISAO, texto(antes), texto(depois));
        return [200, { rodizio: depois, antes }];
      },
      marcarTroca(corpo) {
        const r = trocaDoPedido(corpo, escalaDaArte.rodizio().ordem);
        if ('erro' in r) return [400, { erro: r.erro }];
        const feito = escalaDaArte.marcarTroca(r.troca, por);
        anotar(SUPERVISAO, '—', daTroca(feito.troca));
        confirmaPelaApi(feito.troca.dia);
        return [201, feito];
      },
      apagarTroca(id) {
        const t = escalaDaArte.umaTroca(id);
        if (!t) return [404, { erro: 'Essa troca não existe.' }];
        escalaDaArte.apagarTroca(id, por);
        anotar(SUPERVISAO, daTroca(t), '—');
        confirmaPelaApi(t.dia);
        return [200, { ok: true }];
      },
      voltarTroca(id) {
        const t = escalaDaArte.umaTroca(id);
        if (!t) return [404, { erro: 'Essa troca não existe.' }];
        escalaDaArte.voltarTroca(id);
        anotar(SUPERVISAO, '—', daTroca(t));
        return [200, { troca: escalaDaArte.umaTroca(id) }];
      },
      /** O "Confirmar plantão" da tela (#389): o plantão do dia (o fim de semana ou o feriado) fica confirmado. */
      confirmarPlantao(corpo) {
        const dia = String(corpo?.dia ?? '');
        if (diaOuHoje(dia, '') !== dia) return [400, { erro: 'Falta o dia (AAAA-MM-DD).' }];
        const p = plantaoDoDia(dia);
        if (!p) return [400, { erro: 'Esse dia não tem plantão: só o fim de semana e o feriado (o dia com o supervisor do feriado).' }];
        confirmar(p);
        return [201, { confirmacao: escalaDaArte.confirmacao(p.chave) }];
      },
      /** O desfazer do "Confirmar plantão": o plantão volta a rascunho. */
      desconfirmarPlantao(chave) {
        const c = escalaDaArte.confirmacao(chave);
        if (!c) return [404, { erro: 'Esse plantão não está confirmado.' }];
        escalaDaArte.desconfirmar(chave);
        const p = plantaoDoDia(chave) ?? { dias: [chave] };
        anotar(SUPERVISAO, `plantão de ${quandoDoPlantao(p)} confirmado`, '—');
        return [200, { ok: true }];
      },
    };
  }

  /**
   * O cadastro das ilhas (#124), no SQLite do PROMeiro: GET para qualquer pessoa logada (com o que ela pode fazer);
   * POST { tipo, numero, nome } cadastra e PUT /:id muda, com a permissão das ilhas (a mesma sala de outra é recusada,
   * #165); DELETE /:id tira (as posições que já tinham a ilha continuam com ela), também com ela (#218: antes, do
   * "apagar"). As repetidas de antes da regra vêm com quantas posições têm (`usos`); POST /juntar { fica, sai } junta a
   * que sai na que fica, com a permissão das ilhas, depois da conferência na tela.
   */
  async function rotaDasIlhas(req, res, eu, caminho) {
    const id = decodeURIComponent(caminho.slice('/api/cadastros/ilhas/'.length));
    const podeCadastrar = pode(eu, 'ilhas');
    try {
      if (caminho === '/api/cadastros/ilhas') {
        if (req.method === 'GET') return json(res, 200, { ilhas: ilhas.todas(), podeCadastrar, podeRemover: podeCadastrar, usos: ilhas.usos() });
        if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
        if (!podeCadastrar) return json(res, 403, { erro: 'Quem não tem a permissão das ilhas não cadastra ilhas.' });
        const ilha = ilhas.criar((await lerCorpo(req)) ?? {}, eu.email);
        console.log(`[cadastros] ${eu.email} cadastrou a ilha ${ilha.tipo} ${ilha.numero}`);
        return json(res, 201, { ilha });
      }
      if (caminho === '/api/cadastros/ilhas/juntar') {
        if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
        if (!podeCadastrar) return json(res, 403, { erro: 'Quem não tem a permissão das ilhas não junta ilhas.' });
        const { fica, sai } = (await lerCorpo(req)) ?? {};
        const r = ilhas.juntar(String(fica ?? ''), String(sai ?? ''), eu.email);
        console.log(`[cadastros] ${eu.email} juntou a ilha ${sai} na ${fica} (${r.posicoes} posições)`);
        return json(res, 200, r);
      }
      if (req.method === 'PUT') {
        if (!podeCadastrar) return json(res, 403, { erro: 'Quem não tem a permissão das ilhas não muda ilhas.' });
        return json(res, 200, { ilha: ilhas.mudar(id, (await lerCorpo(req)) ?? {}, eu.email) });
      }
      if (req.method === 'DELETE') {
        if (!podeCadastrar) return json(res, 403, { erro: 'Quem não tem a permissão das ilhas não remove ilhas.' });
        ilhas.remover(id);
        console.log(`[cadastros] ${eu.email} removeu a ilha ${id}`);
        return json(res, 200, { ok: true });
      }
      return json(res, 405, { erro: 'Método não permitido.' });
    } catch (e) {
      return json(res, e.status ?? 400, { erro: e instanceof Error ? e.message : 'Pedido inválido.' });
    }
  }

  /**
   * A aba Padeiros dos Cadastros (#137), só para administradores. GET /api/cadastros/padeiros: os Padeiros (usuário,
   * computador, sistema, sigla, estado, designer ligado, a sugestão pela sigla e o último aviso) e os designers
   * cadastrados ativos (a tabela designers da última verificação das Pessoas). POST …/<id>/ligar { designer: registro }
   * liga a chave (ou troca o designer); POST …/<id>/revogar revoga. A chave nunca sai daqui.
   */
  async function rotaDosPadeiros(req, res, eu, caminho) {
    if (!pode(eu, 'cadastros')) return json(res, 403, { erro: 'Quem não cuida dos cadastros não vê nem muda os Padeiros.' });
    const ativos = (pessoas.guardada()?.designers ?? []).filter((d) => d.ativo !== false && d.nome && d.registro);
    const designers = ativos.map((d) => ({ registro: d.registro, nome: d.nome })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    if (caminho === '/api/cadastros/padeiros') {
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const lista = padeiros.lista();
      // o pedido novo do mesmo computador sugere o designer da chave que ele vai trocar; o resto, o da sigla
      const daChaveDeAntes = (p) => ativos.find((d) => d.registro === lista.find((x) => x.id === p.substitui)?.designer?.registro);
      const comSugestao = lista.map((p) => {
        const s = p.estado === 'pendente' ? ((p.substitui && daChaveDeAntes(p)) || designerSugerido(p.sigla, p.usuario, ativos)) : null;
        return { ...p, sugestao: s ? { registro: s.registro, nome: s.nome } : null };
      });
      return json(res, 200, { padeiros: comSugestao, designers });
    }
    const [, id, acao] = /^\/api\/cadastros\/padeiros\/([\w-]{1,64})\/(ligar|revogar)$/.exec(caminho) ?? [];
    if (!id) return json(res, 404, { erro: 'Não encontrado.' });
    if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
    try {
      if (acao === 'revogar') {
        const feito = padeiros.revogar(id, eu.email);
        console.log(`[padeiros] ${eu.email} revogou a chave de ${feito.usuario} em ${feito.computador}`);
        return json(res, 200, { padeiro: feito });
      }
      const registro = String(((await lerCorpo(req)) ?? {}).designer ?? '');
      const designer = designers.find((d) => d.registro === registro);
      if (!designer) return json(res, 400, { erro: 'Escolha um designer cadastrado (e ativo) na tabela designers.' });
      const feito = padeiros.ligar(id, designer, eu.email);
      console.log(`[padeiros] ${eu.email} ligou a chave de ${feito.usuario} em ${feito.computador} a ${designer.nome}`);
      return json(res, 200, { padeiro: feito });
    } catch (e) {
      if (!e.status) throw e;
      return json(res, e.status, { erro: e.message });
    }
  }

  /**
   * As ausências (#128), só para a coordenação. GET /api/montar-pauta/ausencias?dia= é o painel do dia (as ausências
   * que valem a partir da semana dele, as do dia, a oferta de tirar quem continua num dia publicado e as demandas para
   * distribuir); /ausencias/onde?editor=&de=&ate= diz onde a pessoa está escalada no período, antes de marcar;
   * /ausencias/historico?editor= tem também as apagadas. Os POST devolvem o painel: /ausencias { editor, tipo, de,
   * ate, observacao } marca (e, nos rascunhos, a posição vira vaga; volta também `marcada` e `escalada`);
   * /ausencias/apagar { id }; /tirar { editor } tira a pessoa do dia (as demandas vão para distribuir);
   * /para-distribuir/tirar { id } tira a demanda da lista. Nada vai ao Teable.
   */
  async function rotaDasAusencias(req, res, eu, acao) {
    const leitura = ['ausencias', 'ausencias/onde', 'ausencias/historico'].includes(acao) && req.method === 'GET';
    if (!leitura && req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
    if (!oQuePodeNoMontar(eu.permissoes).entra) return json(res, 403, { erro: 'Só quem monta a pauta ou a Escala da edição (o Produtor da edição) vê as ausências da escala da edição.' });
    // ler, as duas; marcar, apagar e tirar do dia, a Escala da edição; tirar a claquete da lista, a pauta (#373)
    const recusaDaAcao = leitura ? null : recusaDaAcaoNoMontar(eu.permissoes, acao);
    if (recusaDaAcao) return json(res, 403, { erro: recusaDaAcao });
    const busca = new URL(req.url, 'http://x').searchParams;
    const dia = diaOuHoje(busca.get('dia') ?? '', '') || diaVizinho(diaDaPautaAgora(), 1);
    try {
      if (acao === 'ausencias/onde') return json(res, 200, { escalada: ausencias.onde(busca.get('editor'), busca.get('de'), busca.get('ate')) });
      if (acao === 'ausencias/historico') return json(res, 200, { historico: ausencias.historico(busca.get('editor')) });
      let marcou = {};
      if (req.method === 'POST') {
        const corpo = (await lerCorpo(req)) ?? {};
        if (acao === 'ausencias') {
          marcou = ausencias.marcar(ausenciaDoPedido(corpo), eu.email);
          console.log(`[montar-pauta] ${eu.email} marcou uma ausência (${marcou.marcada.de} a ${marcou.marcada.ate})`);
        }
        if (acao === 'ausencias/apagar') ausencias.apagar(corpo.id, eu.email);
        if (acao === 'tirar') {
          ausencias.tirar(dia, corpo.editor, eu.email);
          console.log(`[montar-pauta] ${eu.email} tirou uma pessoa de ${dia}`);
        }
        if (acao === 'para-distribuir/tirar') {
          // tirar da lista também é mexer na claquete (#212)
          const item = distribuicao.paraDistribuir(dia).find((d) => d.id === corpo.id);
          const recusa = item ? recusaNasClaquetes(eu, [item.texto], dia) : null;
          if (recusa) throw Object.assign(new Error(recusa), { status: 403 });
          ausencias.distribuida(dia, corpo.id);
        }
        // a ausência muda os rascunhos e a caixa "Fora": quem está na sala de um dia lê de novo (#131)
        mudouOMontar();
      }
      return json(res, 200, { ...ausencias.painel(dia, segundaDaSemana(dia)), ...marcou });
    } catch (e) {
      return json(res, e.status ?? 400, { erro: e instanceof Error ? e.message : 'Pedido inválido.' });
    }
  }

  /** As pastas da atração que a pessoa muda (#220), pela área dela. */
  const minhasPastas = (eu) => pastasQuePodeMudar(['producoes', 'editar', 'configuracao'].filter((p) => pode(eu, p)));

  /** O endereço de uma tabela do Teable para abrir no navegador (o TEABLE_LINK, ou o TEABLE_URL); vazio sem ela. */
  function linkDaTabelaNoTeable(tabela) {
    const base = String(env.TEABLE_LINK || env.TEABLE_URL || '').trim().replace(/\/+$/, '');
    const esquema = String(env.TEABLE_PG_ESQUEMA ?? '').trim();
    return base && esquema && tabela ? `${base}/base/${encodeURIComponent(esquema)}/${encodeURIComponent(tabela)}` : '';
  }

  /**
   * Os designers do cadastro do PROMeiro (#423), em /api/cadastros/designers: POST { nome, email?, membro? } cadastra
   * (a permissão de cadastrar), PATCH /:id { nome?, ativo?, membro? } muda (cadastrar) e { email } liga ao login (quem
   * cuida dos cadastros), DELETE /:id tira (a permissão de apagar). O Teable conectado recebe a cópia. Depois, as
   * novidades das Pessoas são vistas de novo (quem entrou e agora está no cadastro sai delas).
   */
  async function rotaDosDesigners(req, res, eu, id) {
    if (id && !/^rec\w{1,40}$/.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
    const depois = async (feito, oque) => {
      console.log(`[cadastros] ${eu.email} ${oque}`);
      await verificarPessoas().catch(() => null);
      return json(res, 200, feito);
    };
    if (req.method === 'POST' && !id) {
      if (!pode(eu, 'cadastrar')) return json(res, 403, { erro: 'Quem não tem a permissão de cadastrar não cadastra.' });
      const corpo = (await lerCorpo(req)) ?? {};
      if ((corpo.email ?? '') !== '' && !pode(eu, 'cadastros')) return json(res, 403, { erro: 'Quem não cuida dos cadastros não liga o e-mail.' });
      const feito = await pessoas.novoDesigner(env, { nome: corpo.nome, email: corpo.email ?? '', membro: corpo.membro ?? '' });
      return depois(feito, `cadastrou designer: ${feito.nome}`);
    }
    if (req.method === 'PATCH' && id) {
      const corpo = (await lerCorpo(req)) ?? {};
      if ('email' in corpo && !pode(eu, 'cadastros')) return json(res, 403, { erro: 'Quem não cuida dos cadastros não muda o e-mail deles.' });
      if (['nome', 'ativo', 'membro'].some((k) => k in corpo) && !pode(eu, 'cadastrar')) return json(res, 403, { erro: 'Quem não tem a permissão de cadastrar não muda o cadastro.' });
      const pedido = Object.fromEntries(['nome', 'email', 'ativo', 'membro'].filter((k) => k in corpo).map((k) => [k, k === 'ativo' ? corpo[k] !== false : corpo[k]]));
      const { antes, depois: novo } = await pessoas.mudarDesigner(env, id, pedido);
      return depois({ ...novo, antes }, `mudou o designer ${novo.nome}: ${Object.keys(pedido).join(', ')}`);
    }
    if (req.method === 'DELETE' && id) {
      if (!pode(eu, 'apagar')) return json(res, 403, { erro: 'Quem não tem a permissão de apagar não remove cadastros.' });
      const antes = await pessoas.removerDesigner(env, id);
      return depois({ ok: true, antes }, `removeu o designer ${antes.nome}`);
    }
    return json(res, 405, { erro: 'Método não permitido.' });
  }

  /**
   * Os membros do quadro do Trello (#432), para escolher o membro na linha do designer (é ele que o Pegar põe no card):
   * GET /api/cadastros/membros-do-trello responde { ligado, membros: [{ id, nome, usuario }] }. Sem o Trello conectado
   * (a chave, o token e o quadro), { ligado: false }, e a tela não mostra o campo.
   */
  async function rotaDosMembrosDoTrello(req, res, eu) {
    if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
    if (!pode(eu, 'cadastrar')) return json(res, 403, { erro: 'Quem não tem a permissão de cadastrar não escolhe o membro do Trello.' });
    const quadro = listasDoQuadro(env).quadro;
    if (!quadro || !trello.config?.chave || !trello.config?.token || !trello.ler) return json(res, 200, { ligado: false, membros: [] });
    try {
      const lidos = await trello.ler(`/boards/${encodeURIComponent(quadro)}/members`, { fields: 'fullName,username' });
      const membros = (Array.isArray(lidos) ? lidos : [])
        .map((m) => ({ id: String(m.id ?? ''), nome: String(m.fullName ?? '').trim() || String(m.username ?? ''), usuario: String(m.username ?? '') }))
        .filter((m) => m.id)
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
      return json(res, 200, { ligado: true, membros });
    } catch (e) {
      console.warn(`[cadastros] não li os membros do quadro: ${e instanceof Error ? e.message : e}`);
      return json(res, 502, { erro: 'Não consegui ler os membros do quadro do Trello.' });
    }
  }

  /** Cadastros de atrações, redatores e editores: todos cadastram; só CADASTRO_ADMINS removem. */
  async function rotaDosCadastros(req, res, eu, caminho) {
    const partes = caminho.split('/').slice(3); // [tipo, id, 'keys', keyId]
    const [tipo, id, sub, keyId] = partes;
    const REC = /^rec\w{1,40}$/;
    const singular = { atracoes: 'atracao', redatores: 'redator', editores: 'editor' }[tipo];
    try {
      if (!partes.length || !partes[0]) {
        if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
        const forcar = new URL(req.url, 'http://x').searchParams.has('renovar');
        const lido = await cadastros.ler(forcar);
        // podeApagar: remover cadastros e keys (#203, a permissão de apagar); cuida: o e-mail, as sugestões "É Fulana, dos
        // redatores?" (#106) e os nomes novos da pauta (#132); podeCadastrar: cadastrar e dar keys
        // coordenacao: os e-mails de quem tem o papel de Produtor da edição (#215; antes, a coordenação, #123), nos Editores
        const cuida = pode(eu, 'cadastros');
        return json(res, 200, {
          ...lido,
          // as subpastas do output de cada atração (#249) e a imagem dela (#514), só na que tem
          ...(lido.atracoes ? { atracoes: imagensDasAtracoes.nasAtracoes(subpastasDaSaida.nasAtracoes(lido.atracoes)) } : {}),
          podeApagar: pode(eu, 'apagar'),
          podeCuidar: cuida,
          podeCadastrar: pode(eu, 'cadastrar'),
          podeMarcarProdutor: pode(eu, 'configuracao'),
          sugestoes: cuida ? ligacaoDePessoas.sugestoes(q.todosOsUsuarios.all(), lido) : [],
          coordenacao: papeis.comOPapel(PRODUTOR_DA_EDICAO),
          // os nomes novos da pauta: o aviso da Pauta e escala (#220), também para quem monta a pauta
          nomesNovos: (cuida || pode(eu, 'pauta')) && lido.ligado ? nomesNovos.pendentes(lido.editores) : [],
          // as pastas que a pessoa muda na ficha da atração (#220): o Projeto é do design; o Output, do design e da edição
          minhasPastas: minhasPastas(eu),
          // onde abrir a tabela dos editores no Teable (#220: os nomes novos da pauta viram aviso, e as keys ficam lá)
          teableEditores: linkDaTabelaNoTeable(env.TEABLE_EDITORES),
          // os designers do cadastro do PROMeiro (#423): o e-mail liga a pessoa ao cadastro (é ele que deixa pegar)
          designers: pessoas.designers(),
          // as pastas dos projetos que o Padeiro registrou: as referências do autocompletar dos caminhos (#244)
          pastasDoPadeiro: await geracao.caminhosDaArte.pastasConhecidas(),
          // as mesmas do card, para a ficha trocar o `/Volumes/…`
          caminhosDeRede: await redesDasPastas(lido.atracoes ?? []),
        });
      }
      if (tipo === 'atracoes' && id === 'ficar-com' && !sub) {
        // a key em duas atrações (#220): POST { key, atracao } deixa a key só nesta atração
        if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
        if (!pode(eu, 'cadastrar')) return json(res, 403, { erro: 'Quem não tem a permissão de cadastrar não resolve o conflito das keys.' });
        const corpo = (await lerCorpo(req)) ?? {};
        if (!REC.test(String(corpo.atracao ?? ''))) return json(res, 400, { erro: 'Identificador inválido.' });
        const feito = await cadastros.ficarComAKey(corpo.key, corpo.atracao);
        console.log(`[cadastros] ${eu.email} deixou a key ${feito.key} só em ${feito.ficou} (saiu de ${feito.sairam.join(', ')})`);
        return json(res, 200, feito);
      }
      if (tipo === 'coordenacao' && !id) {
        // o papel de Produtor da edição (#215; antes, a marca da coordenação, #123), pela Configuração: POST { email } dá o papel,
        // DELETE ?email= tira (a pessoa vira Editor, o papel de quem está nos Editores). No SQLite do PROMeiro
        if (!pode(eu, 'configuracao')) return json(res, 403, { erro: 'Quem não tem a Configuração não muda os papéis.' });
        const email = req.method === 'DELETE' ? new URL(req.url, 'http://x').searchParams.get('email') : req.method === 'POST' ? ((await lerCorpo(req)) ?? {}).email : null;
        if (email === null) return json(res, 405, { erro: 'Método não permitido.' });
        const tirando = req.method === 'DELETE';
        if (tirando && papeis.daPessoa(email).papel.id !== PRODUTOR_DA_EDICAO) return json(res, 200, { ok: true, coordenacao: papeis.comOPapel(PRODUTOR_DA_EDICAO) });
        const feito = papeis.atribuir(email, tirando ? 'editor' : PRODUTOR_DA_EDICAO, eu.email);
        anotarOPapel(eu, feito);
        console.log(`[cadastros] ${eu.email} ${tirando ? 'tirou' : 'deu'} o papel de Produtor da edição ${tirando ? 'de' : 'a'} ${feito.email}`);
        return json(res, 200, { ok: true, coordenacao: papeis.comOPapel(PRODUTOR_DA_EDICAO) });
      }
      if (tipo === 'nao-e' && !id) {
        // "Não é" (#106): guardado no SQLite, a sugestão não volta; DELETE desfaz
        if (!pode(eu, 'cadastros')) return json(res, 403, { erro: 'Quem não cuida dos cadastros não liga pessoas e cadastros.' });
        const de = req.method === 'DELETE' ? Object.fromEntries(new URL(req.url, 'http://x').searchParams) : req.method === 'POST' ? ((await lerCorpo(req)) ?? {}) : null;
        if (!de) return json(res, 405, { erro: 'Método não permitido.' });
        if (!TIPOS_COM_EMAIL.includes(de.tipo) || !REC.test(String(de.id ?? '')) || !String(de.email ?? '').includes('@')) return json(res, 400, { erro: 'Faltam o cadastro e o e-mail.' });
        if (req.method === 'POST') ligacaoDePessoas.naoE(de.tipo, de.id, de.email, eu.email);
        else ligacaoDePessoas.desfazer(de.tipo, de.id, de.email);
        console.log(`[cadastros] ${eu.email} ${req.method === 'POST' ? 'disse que não é' : 'desfez o "não é" de'} ${de.email} (${de.tipo} ${de.id})`);
        return json(res, 200, { ok: true });
      }
      if (tipo === 'nomes-novos' && ['ligar', 'ignorar'].includes(id) && !sub) {
        // o nome novo da pauta (#132), só por administradores: POST /ligar { nome, editor } liga ao editor que já existe
        // (o nome vira key dele, no Teable, e a escala passa a ter o nome do cadastro); POST /ignorar { nome } o tira
        // da lista, DELETE /ignorar?nome= o traz de volta. Cadastrar como editor novo é o POST /editores de sempre
        if (!pode(eu, 'cadastros')) return json(res, 403, { erro: 'Quem não cuida dos cadastros não liga os nomes novos da pauta.' });
        if (id === 'ignorar') {
          const pedido = req.method === 'DELETE' ? new URL(req.url, 'http://x').searchParams.get('nome') : req.method === 'POST' ? ((await lerCorpo(req)) ?? {}).nome : undefined;
          if (pedido === undefined) return json(res, 405, { erro: 'Método não permitido.' });
          const nome = nomeNovoDoPedido(pedido);
          if (req.method === 'POST') nomesNovos.ignorar(nome, eu.email);
          else nomesNovos.desfazer(nome);
          console.log(`[cadastros] ${eu.email} ${req.method === 'POST' ? 'ignorou' : 'desfez o ignorar d'}o nome novo ${nome}`);
          return json(res, 200, { ok: true });
        }
        if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
        const corpo = (await lerCorpo(req)) ?? {};
        const nome = nomeNovoDoPedido(corpo.nome);
        const editor = (await cadastros.ler(true)).editores.find((e) => e.id === corpo.editor);
        if (!editor) return json(res, 400, { erro: 'Escolha um editor cadastrado.' });
        // o nome vira key do editor (a key da pauta), para ser reconhecido; a que já é dele não é gravada de novo
        if (!editor.keys.some((k) => k.key === normalizarKey(nome))) await cadastros.novaKey('editor', editor.id, nome);
        const trocas = nomesNovos.ligar(nome, editor.nome);
        console.log(`[cadastros] ${eu.email} ligou o nome novo ${nome} a ${editor.nome} (${trocas} na escala)`);
        if (trocas) mudouOMontar();
        return json(res, 200, { ok: true, nome: editor.nome, trocas });
      }
      if (tipo === 'designers' && (!sub || !id)) return await rotaDosDesigners(req, res, eu, id);
      if (tipo === 'membros-do-trello' && !id) return await rotaDosMembrosDoTrello(req, res, eu);
      if (!singular) return json(res, 404, { erro: 'Não encontrado.' });
      // cadastrar (atração, redator, editor, a key e o acervo da atração) pede a permissão (#203)
      if (['POST', 'PATCH'].includes(req.method) && !(req.method === 'PATCH' && tipo !== 'atracoes') && !pode(eu, 'cadastrar')) return json(res, 403, { erro: 'Quem não tem a permissão de cadastrar não cadastra.' });
      if (req.method === 'POST' && !id) {
        const corpo = (await lerCorpo(req)) ?? {};
        const feito =
          tipo === 'atracoes' ? await cadastros.novaAtracao(corpo) : tipo === 'redatores' ? await cadastros.novoRedator(corpo) : await cadastros.novoEditor(corpo);
        if (tipo === 'atracoes') acervo.esquecerAcervos?.();
        console.log(`[cadastros] ${eu.email} cadastrou ${singular}: ${feito.nome}`);
        // #281: quem cadastrou a atração agora (do card, do pedido avulso, da revisão) desfaz pela caixinha do desfazer
        if (tipo === 'atracoes' && feito?.id) cadastrosDesfaziveis.cadastrou(feito.id, feito.nome, eu.email);
        return json(res, 200, feito);
      }
      if (id && !REC.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
      if (tipo === 'atracoes' && id && sub === 'imagem') {
        // a imagem própria da atração (#514), no SQLite do PROMeiro (o Teable não tem o campo): GET …/imagem (de
        // qualquer pessoa logada; sem ela, 404 e a tela mostra a capa reserva); quem cadastra troca (PUT …/imagem { mime,
        // dados (base64) }), tira (POST …/imagem/tirar) e desfaz (POST …/imagem/desfazer { mudanca })
        if (req.method === 'GET' && !keyId) {
          const img = imagensDasAtracoes.imagem(id);
          if (!img) return json(res, 404, { erro: 'Essa atração não tem imagem.' });
          res.writeHead(200, { 'content-type': img.mime, 'content-length': img.dados.length, 'cache-control': 'private, max-age=86400' });
          return res.end(img.dados);
        }
        const esperado = !keyId ? 'PUT' : ['tirar', 'desfazer'].includes(keyId) ? 'POST' : null;
        if (!esperado || req.method !== esperado) return json(res, 405, { erro: 'Método não permitido.' });
        if (!pode(eu, 'cadastrar')) return json(res, 403, { erro: 'Quem não tem a permissão de cadastrar não muda a imagem da atração.' });
        const corpo = (await lerCorpo(req, !keyId ? 8 * 1024 * 1024 : 4096, !keyId ? 'Imagem' : 'Pedido')) ?? {};
        const lido = await cadastros.ler();
        if (!(lido.atracoes ?? []).some((a) => a.id === id)) return json(res, 404, { erro: 'Essa atração não está no cadastro.' });
        const r = !keyId
          ? imagensDasAtracoes.trocar(id, { mime: corpo.mime, dados: typeof corpo.dados === 'string' ? Buffer.from(corpo.dados, 'base64') : Buffer.alloc(0) }, eu.email)
          : keyId === 'tirar'
            ? imagensDasAtracoes.tirar(id, eu.email)
            : imagensDasAtracoes.desfazer(id, corpo.mudanca, eu.email);
        if (r.status === 200) console.log(`[cadastros] ${eu.email} ${!keyId ? 'trocou a imagem' : keyId === 'tirar' ? 'tirou a imagem' : 'desfez a mudança da imagem'} de ${id}`);
        return json(res, r.status, r.corpo);
      }
      if (tipo === 'atracoes' && id && sub === 'subpastas') {
        // as subpastas do output da atração (#249): PUT { subpastas: [{ rotulo, caminho, solta? }] } (a vazia tira todas),
        // de quem muda o Output (o design e a edição, #220). No SQLite do PROMeiro: o Teable não tem o campo
        if (req.method !== 'PUT') return json(res, 405, { erro: 'Método não permitido.' });
        if (!minhasPastas(eu).includes('output')) return json(res, 403, { erro: 'Só o design e a edição mudam as subpastas do output da atração.' });
        const corpo = (await lerCorpo(req, 16_384, 'Pedido')) ?? {};
        if (!Array.isArray(corpo.subpastas)) return json(res, 400, { erro: 'As subpastas vão numa lista, com o rótulo e o caminho.' });
        const lido = await cadastros.ler();
        if (!(lido.atracoes ?? []).some((a) => a.id === id)) return json(res, 404, { erro: 'Essa atração não está no cadastro.' });
        const subpastas = subpastasDaSaida.gravar(id, corpo.subpastas, eu.email);
        console.log(`[cadastros] ${eu.email} mudou as subpastas do output de ${id}: ${subpastas.map((x) => x.rotulo).join(', ') || '(nenhuma)'}`);
        return json(res, 200, { id, subpastas });
      }
      if (req.method === 'PATCH' && tipo === 'atracoes' && id && !sub) {
        const corpo = (await lerCorpo(req)) ?? {};
        if (!('acervo' in corpo)) {
          // a ficha da atração (#220): o nome, a categoria e as pastas da área de quem muda
          const atracaoDaClaquete = corpo.nome === undefined ? null : await atracaoDaClaqueteAgora();
          const aoRenomear = ({ de, para, outras, categoria }) => {
            const abertos = nomeDaAtracao.renomear({ ficha: id, de, para, outras, categoria, quem: porDe(eu), atracaoDaClaquete });
            return () => {
              abertos();
              cadastrosDesfaziveis.renomeou(id, de, para);
            };
          };
          const feito = await cadastros.mudarAtracao(id, { nome: corpo.nome, categoria: corpo.categoria, campos: corpo.campos }, { pastas: minhasPastas(eu), aoRenomear });
          if (corpo.nome !== undefined) acervo.esquecerAcervos?.();
          console.log(`[cadastros] ${eu.email} mudou a atração ${feito.nome}: ${Object.keys(corpo).filter((k) => ['nome', 'categoria', 'campos'].includes(k)).join(', ')}`);
          return json(res, 200, feito);
        }
        const feito = await cadastros.mudarAcervo(id, corpo.acervo);
        acervo.esquecerAcervos?.();
        console.log(`[cadastros] ${eu.email} mudou o acervo de ${feito.nome}: ${feito.acervo}`);
        return json(res, 200, feito);
      }
      if (req.method === 'PATCH' && tipo !== 'atracoes' && id && !sub) {
        // o e-mail do login no cadastro (#106): à mão ou pelo "É"; o desfazer grava o de antes
        const corpo = (await lerCorpo(req)) ?? {};
        if (!('email' in corpo)) return json(res, 405, { erro: 'Método não permitido.' });
        if (!pode(eu, 'cadastros')) return json(res, 403, { erro: 'Quem não cuida dos cadastros não muda o e-mail deles.' });
        const feito = await cadastros.mudarEmail(singular, id, corpo.email);
        console.log(`[cadastros] ${eu.email} mudou o e-mail de ${feito.nome}: ${feito.antes || '(nenhum)'} → ${feito.email || '(nenhum)'}`);
        return json(res, 200, feito);
      }
      if (req.method === 'POST' && sub === 'keys' && !keyId) {
        const corpo = (await lerCorpo(req)) ?? {};
        const feito = await cadastros.novaKey(singular, id, corpo.key);
        console.log(`[cadastros] ${eu.email} deu a key ${feito.key} para ${id}`);
        return json(res, 200, feito);
      }
      if (req.method === 'DELETE') {
        // #281: sem o apagar, só o desfazer do cadastro que a própria pessoa acabou de fazer; o desfazer devolve o que
        // ganhou a atração nesse meio-tempo (os roteiros e as Produções voltam ao de antes)
        const desfazendo = tipo === 'atracoes' && !sub && cadastrosDesfaziveis.podeDesfazer(id, eu.email);
        if (!pode(eu, 'apagar') && !desfazendo) return json(res, 403, { erro: 'Quem não tem a permissão de apagar não remove cadastros.' });
        if (desfazendo) await voltarDoCadastro(cadastrosDesfaziveis.desfazer(id), eu);
        else if (tipo === 'atracoes' && !sub) cadastrosDesfaziveis.esquecer(id);
        if (sub === 'keys') {
          if (!REC.test(keyId ?? '')) return json(res, 400, { erro: 'Identificador inválido.' });
          await cadastros.remover({ atracao: 'keyAtracao', redator: 'keyRedator', editor: 'keyEditor' }[singular], keyId);
        } else {
          await cadastros.remover(singular, id);
          // a atração removida leva a imagem dela (#516)
          if (tipo === 'atracoes' && !sub) imagensDasAtracoes.apagar(id);
        }
        console.log(`[cadastros] ${eu.email} removeu ${sub === 'keys' ? `a key ${keyId}` : `${singular} ${id}`}`);
        return json(res, 200, { ok: true });
      }
      return json(res, 405, { erro: 'Método não permitido.' });
    } catch (e) {
      return json(res, e.status && e.status < 600 ? e.status : 422, { erro: e instanceof Error ? e.message : 'Não consegui falar com o banco de dados. Tente de novo em instantes.' });
    }
  }

  /**
   * As claquetes recentes para a conferência das praças (#73): as dos roteiros que passaram pelo PROMeiro (a fila) e as
   * da produção da arte (todo card que entrou, também pelo n8n), sem repetir, das mais novas para as mais velhas. A
   * produção fora do ar não impede a conferência: conta só a fila.
   */
  async function claquetesParaConferir(dias = DIAS_DA_CONTAGEM) {
    const desde = new Date(Date.now() - dias * 86_400_000).toISOString();
    const daFila = q.claquetesRecentesDaFila.all(desde).map((l) => String(l.claquete ?? ''));
    const daProducao = ((await trello.claquetesRecentes?.(dias).catch(() => [])) ?? []).sort((a, b) => String(b.em).localeCompare(String(a.em))).map((l) => l.claquete);
    return { dias, claquetes: [...daFila, ...daProducao].filter((c) => c.trim()) };
  }

  /** O quadro do Trello de agora, com a cópia da última leitura (#79): com o Trello fora, valem os nomes dela. */
  const lerOQuadroDeAgora = () => lerOQuadroComCopia(trello, env, { copia, fora }).then(conhecerQuadro);
  /** O Teable fora do ar, como a tela lê: desde quando, e de quando são as tabelas que valem. */
  const teableForaDoAr = () => {
    const f = tabelas?.foraDoAr ? fora.estado('teable') : null;
    return f && { servico: f.servico, desde: f.desde, lidoEm: tabelas.em ?? '' };
  };

  /**
   * As seções da tela de Configuração como a tela lê, com o quadro do Trello lido uma vez só. Com o Trello fora do ar
   * (#79), Praças, Card e Filmes vêm com o salvo e os nomes da última leitura, `foraDoAr` (desde quando) e nada ligado
   * de novo pelo nome: a proposta é o salvo, e salvar é recusado até ele voltar.
   */
  /** O que é da página Pauta e escala (#218), que quem monta a pauta vê sem a Configuração inteira: não depende do
      Trello, nem trava com ele fora. */
  function secoesDaPauta() {
    const salvos = configuracao.salvos();
    return {
      // os turnos (#124)
      turnos: { salvo: turnosDaConfiguracao(configuracao.valores()), deFabrica: !salvos.has('TURNOS') },
      // os turnos da arte (#175): as mesmas regras, guardados à parte
      turnosDaArte: { salvo: turnosDaConfiguracao(configuracao.valores(), 'arte'), deFabrica: !salvos.has('TURNOS_DA_ARTE') },
      // os turnos de plantão da arte (#384): os horários do plantão, ainda em teste; as mesmas regras
      turnosDePlantao: { salvo: turnosDaConfiguracao(configuracao.valores(), 'plantao'), deFabrica: !salvos.has('TURNOS_DE_PLANTAO_DA_ARTE') },
      // o cartão da pauta no Teams (#135): os horários, o segredo que falta no Portainer e o último envio
      teams: { horarios: horariosDaConfiguracao(configuracao.valores()), deFabrica: !salvos.has('TEAMS_HORARIOS'), ...cartaoDoTeams.secao() },
      // o universo dos códigos de versão (#442): todos da página leem; só o admin muda
      versoes: { salvo: codigosDaConfiguracao(configuracao.valores()), deFabrica: !salvos.has(VARIAVEL_DOS_CODIGOS) },
    };
  }

  async function lerAsSecoes() {
    const [lido, doCadastro] = await Promise.all([lerOQuadroDeAgora(), sessoesDoCadastro(cadastros)]);
    const salvos = configuracao.salvos();
    // o que a tela mostra do Trello fora do ar (o motivo fica no log)
    const trelloForaDoAr = lido.foraDoAr && { servico: lido.foraDoAr.servico, desde: lido.foraDoAr.desde, lidoEm: lido.foraDoAr.lidoEm };
    const travada = (secao) => {
      const comErro = lido.erro ? { ...secao, erro: lido.erro } : secao;
      return trelloForaDoAr ? { ...comErro, proposta: comErro.salvo, foraDoAr: trelloForaDoAr } : comErro;
    };
    // a migração da etiqueta IGNORAR (#214): a sessão ligada a ela perde a ligação, uma vez, com o quadro lido de agora
    const limpeza = lido.quadro && !lido.foraDoAr ? migracaoDoIgnorar(env, lido.quadro, { pracas, sessoes: doCadastro.sessoes, primeiraVez: !VARIAVEIS_DOS_FILMES.some((n) => salvos.has(n)) }) : null;
    if (limpeza) {
      mudarConfiguracao(limpeza, { por: 'migração #214 (etiqueta IGNORAR)', quadro: lido.quadro });
      console.log('[configuração] a etiqueta IGNORAR saiu das sessões dos filmes (#214)');
      return lerAsSecoes();
    }
    const card = secaoDoCard(env, lido.quadro, { primeiraVez: !VARIAVEIS_DO_CARD.some((n) => salvos.has(n)) });
    const filmes = secaoDosFilmes(env, lido.quadro, { primeiraVez: !VARIAVEIS_DOS_FILMES.some((n) => salvos.has(n)), pracas, sessoes: doCadastro.sessoes, erroDasSessoes: doCadastro.erro });
    const daPraca = await lerSecaoPracas(trello, env, lido);
    const teable = teableForaDoAr();
    return {
      ...secoesDaPauta(),
      // a virada (#134): a chave e se a tabela da pauta foi achada na base
      virada: secaoDaVirada(),
      // o banco e o backup (#205): o tamanho do arquivo e os backups, com o aviso sem o destino fora da máquina
      banco: secaoDoBanco(),
      // o aviso do Trello (#386): ligado sem o webhook, o Sistema diz o que falta (nada volta a ler do Teable)
      avisoDoTrello: avisoNaTela(env, lido.quadro),
      // o cartão do plantão (#389): o aviso do card que não saiu (falta confirmar, ou o Teams recusou)
      plantao: { aviso: cartaoDoPlantao.secao().aviso },
      // a fila de reenvio da cópia dos cadastros (#432): o Sistema avisa quando ela fica presa
      ...(cadastros.teable || cadastros.estadoDaFila?.().pendentes ? { copiaDosCadastros: cadastros.estadoDaFila() } : {}),
      pracas: travada(daPraca),
      card: travada(card),
      filmes: travada(filmes),
      conexoes: {
        ...conexoesDaTela(lido, tabelas, env),
        // #436 (ADR 0013): os conectores configurados; sem um deles, o Sistema não fala dele nem avisa
        conectores: conectoresDe(env),
        ...(trelloForaDoAr ? { trelloForaDoAr } : {}),
        ...(teable ? { teableForaDoAr: teable } : {}),
      },
    };
  }

  /**
   * Trocar o quadro do Trello ou a base do Teable (#76): o nome do novo, digitado, confirma. O quadro novo fica salvo
   * (TRELLO_QUADRO) e as seções são ligadas de novo pelo nome nele; a base nova (TEABLE_PG_ESQUEMA) tem as tabelas
   * descobertas de novo. Devolve as seções, com as exceções do que o nome não achou.
   */
  async function trocarAConexao(res, eu, corpo) {
    const confirmacao = String(corpo?.confirmacao ?? '');
    const id = String(corpo?.quadro ?? corpo?.base ?? '').trim();
    if (!id || !/^[\w-]{1,64}$/.test(id) || (corpo.quadro !== undefined) === (corpo.base !== undefined)) return json(res, 400, { erro: 'Diga o quadro ou a base nova.' });
    // com o serviço fora do ar (#79), a troca é recusada: sem ler o novo, nada é ligado de novo pelo nome
    const ouForaDoAr = async (servico, ler) => {
      try {
        return { lidos: await ler() };
      } catch (e) {
        return { recusa: recusaForaDoAr(fora.caiu(servico, e instanceof Error ? e.message : String(e))) };
      }
    };
    if (corpo.quadro !== undefined) {
      const quadros = await ouForaDoAr('trello', () => lerQuadros(trello));
      if (quadros.recusa) return json(res, 503, { erro: quadros.recusa });
      const novo = conhecer(conhecidos.quadros, quadros.lidos).find((q) => q.id === id);
      if (!novo) return json(res, 404, { erro: 'Esse quadro não está entre os que o token do Trello enxerga.' });
      if (!confirmaATroca(confirmacao, novo.nome)) return json(res, 422, { erro: `Para trocar, digite o nome do quadro novo: ${novo.nome}.` });
      if (novo.id === String(env.TRELLO_QUADRO ?? '').trim()) return json(res, 200, await lerAsSecoes());
      const velho = (await lerOQuadro(trello, env).catch(() => null))?.quadro ?? null;
      const quadroNovo = await lerQuadro(trello, { ...env, TRELLO_QUADRO: id }, []);
      const { sessoes } = await sessoesDoCadastro(cadastros);
      mudarConfiguracao({ TRELLO_QUADRO: id, ...religarNoQuadroNovo(env, quadroNovo, velho, { sessoes }) }, { por: eu.email, quadro: velho });
      console.log(`[configuração] ${eu.email} trocou o quadro do Trello para "${novo.nome}": tudo ligado de novo pelo nome`);
    } else {
      const bases = await ouForaDoAr('teable', () => descoberta.bases(configuracao.valores()));
      if (bases.recusa) return json(res, 503, { erro: bases.recusa });
      const nova = conhecer(conhecidos.bases, bases.lidos).find((b) => b.id === id);
      if (!nova) return json(res, 404, { erro: 'Essa base não está entre as que o token do Teable enxerga.' });
      if (!confirmaATroca(confirmacao, nova.nome)) return json(res, 422, { erro: `Para trocar, digite o nome da base nova: ${nova.nome}.` });
      if (nova.id !== String(env.TEABLE_PG_ESQUEMA ?? '').trim()) {
        mudarConfiguracao(mudancasDaBaseNova(id, configuracao.salvos()), { por: eu.email });
        await redescobrir();
        console.log(`[configuração] ${eu.email} trocou a base do Teable para "${nova.nome}": tabelas achadas de novo pelo nome`);
      }
    }
    return json(res, 200, await lerAsSecoes());
  }

  /**
   * O histórico (#78) e, para cada linha, se dá para voltar: os valores de antes dela passam pela mesma conferência da
   * seção que ela mexe (com o quadro do Trello que valeria, os quadros e as bases que o token enxerga, as sessões do
   * cadastro e quem está voltando). As leituras são feitas uma vez só para todas as linhas.
   */
  function lerParaVoltar() {
    const uma = (f) => {
      let p = null;
      return () => (p ??= f().catch(() => null));
    };
    const lidos = new Map();
    return {
      quadros: uma(async () => conhecer(conhecidos.quadros, await lerQuadros(trello))),
      bases: uma(async () => conhecer(conhecidos.bases, await descoberta.bases(configuracao.valores()))),
      sessoes: uma(async () => (await sessoesDoCadastro(cadastros)).sessoes),
      quadro(alvo) {
        const chave = String(alvo.TRELLO_QUADRO ?? '').trim();
        if (!lidos.has(chave)) lidos.set(chave, lerOQuadro(trello, alvo).catch((e) => ({ quadro: null, erro: `não consegui ler o quadro do Trello (${e instanceof Error ? e.message : e}).` })));
        return lidos.get(chave);
      },
    };
  }
  /** Os valores que valeriam voltando à linha, e a conferência deles. */
  async function aVoltaDe(entrada, eu, leitura) {
    const mudancas = Object.fromEntries(entrada.mudancas.map((m) => [m.nome, m.antes]));
    const nomes = Object.keys(mudancas);
    const alvo = configuracao.simular(mudancas);
    const s = secoesDe(nomes);
    const doQuadro = s.pracas || s.card || s.filmes;
    const [quadros, bases, sessoes, lido] = await Promise.all([
      s.quadro ? leitura.quadros() : null,
      s.base ? leitura.bases() : null,
      s.filmes ? leitura.sessoes() : null,
      doQuadro ? leitura.quadro(alvo) : null,
    ]);
    return { mudancas, lido, voltar: conferirAVolta(configuracao.valores(), alvo, nomes, { lido, quadros, bases, sessoes, eu: eu.email }) };
  }
  async function historicoDaTela(eu) {
    const leitura = lerParaVoltar();
    return Promise.all(
      configuracao.historico({ limite: 50 }).map(async (e) => ({
        id: e.id,
        em: e.em,
        por: e.por,
        // #396: a escrita pela API da escala com o `por` diz "Nome (pela API)"
        quem: e.por ? quemMudou(e.por, nomeDaPessoa) : 'sistema',
        linhas: e.linhas,
        voltouDe: e.voltouDe,
        voltar: (await aVoltaDe(e, eu, leitura)).voltar,
      })),
    );
  }
  /** Voltar a uma linha: aplica na hora os valores de antes dela (se a conferência passa) e entra no histórico. */
  async function voltarNoHistorico(res, eu, corpo) {
    const entrada = configuracao.entradaDoHistorico(Number(corpo?.id));
    if (!entrada) return json(res, 404, { erro: 'Essa linha não está no histórico.' });
    const { mudancas, lido, voltar } = await aVoltaDe(entrada, eu, lerParaVoltar());
    if (!voltar.pode) return json(res, 422, { erro: `Não dá para voltar: ${voltar.motivo}` });
    mudarConfiguracao(mudancas, { por: eu.email, voltouDe: entrada.id, quadro: lido?.quadro ?? null });
    console.log(`[configuração] ${eu.email} voltou à linha ${entrada.id} do histórico (${entrada.linhas.map((l) => l.oque).join(', ')})`);
    // as praças de agora vão junto: o navegador reconhece a praça da claquete com elas
    return json(res, 200, { entradas: await historicoDaTela(eu), pracas: pracasParaONavegador(pracas), codigosDeVersao: codigosDaConfiguracao(env) });
  }

  /**
   * A tela de Configuração (#72), só para administradores: GET lê as seções Praças, Card (#74) e Filmes (#75) (o salvo,
   * o que o nome liga, o estado de cada ligação e as listas, campos e etiquetas do quadro); POST conferir
   * { pracas?, card?, filmes? } confere sem salvar nada; POST salvar { pracas?, card?, filmes? } confere de novo e, sem
   * erro, salva na configuração viva (vale na hora: o próximo card de filme já sai com a lista, a praça e as
   * etiquetas novas). Vem só
   * a seção que mudou; as duas juntas passam ou não passam juntas. Com erro, 422 e nada salvo.
   * A conferência das praças conta as claquetes recentes que mudariam de praça; a praça nova (#73) ganha a opção no
   * campo Praça do Trello depois da conferência e antes de salvar: se o Trello recusa, 502 e nada salvo. No card, a
   * opção que não é do campo ligado (o campo foi trocado) sai e o nome liga a do campo novo, antes da conferência.
   */
  /** O banco e o backup (#205), leve (sem o dbstat): o tamanho do arquivo e o estado do backup, ou null sem backup. */
  const secaoDoBanco = () => {
    const pragma = (p) => Number(Object.values(db.prepare(`PRAGMA ${p}`).get() ?? {})[0] ?? 0);
    return { bytes: pragma('page_count') * pragma('page_size'), backup: backup?.pasta ? estadoDoBackup({ pasta: backup.pasta, fora: backup.fora ?? '', manter: backup.manter ?? BACKUPS_DE_FABRICA }) : null };
  };
  const secaoDaVirada = () => ({ ligada: pautaNoTeable.ligada(), tabela: pautaNoTeable.temTabela() });
  /**
   * A chave da virada (#134), POST /api/configuracao/virada { ligada }: liga (ou desliga) a gravação da pauta publicada
   * no Teable. Vale na hora e entra no histórico; não grava nada agora (só a próxima publicação vai). Ligar sem a tabela
   * da pauta na base é recusado. Devolve { virada }.
   */
  function mudarAVirada(res, eu, corpo) {
    if (typeof corpo?.ligada !== 'boolean') return json(res, 400, { erro: 'Diga se a chave fica ligada ou desligada.' });
    if (corpo.ligada && !pautaNoTeable.temTabela()) return json(res, 422, { erro: 'A tabela da pauta (EDICAO_producao) não foi achada na base do Teable: nada foi ligado.' });
    mudarConfiguracao({ [CHAVE_DA_VIRADA]: corpo.ligada ? '1' : '0' }, { por: eu.email });
    console.log(`[configuração] ${eu.email} ${corpo.ligada ? 'ligou' : 'desligou'} a gravação da pauta no Teable (a virada)`);
    return json(res, 200, { virada: secaoDaVirada() });
  }

  /** O espelho dos filmes como a tela lê (#315): cada campo (o nome salvo, o campo achado e o problema), os nomes
      sugeridos e a última vez que todos os filmes foram ao Teable. */
  const secaoDoEspelho = () => ({
    campos: Object.values(ligarOEspelho(nomesDoEspelho(configuracao.valores()), tabelas?.camposDosFilmes ?? null)),
    sugeridos: Object.fromEntries(CAMPOS_DO_ESPELHO.map((c) => [c.id, c.sugerido])),
    inteiro: espelhoDosFilmes.estado().inteiro,
  });
  /**
   * O espelho dos caminhos dos filmes no Teable (#315), na Configuração › Filmes. GET: a seção. PUT { projeto, saida }
   * (os nomes dos campos; '' desliga): lê de novo os campos da tabela filmes e confere (o campo existe e é de texto);
   * o que não passa é recusado (422) e nada muda. O que passa é salvo (com o nome do campo como está no Teable, no
   * histórico da Configuração), e todos os filmes vão ao Teable uma vez, em seguida. Mudar é de quem tem a permissão de
   * filmes, como a regra dos caminhos.
   */
  async function rotaDoEspelhoDosFilmes(req, res, eu) {
    if (req.method === 'GET') return json(res, 200, secaoDoEspelho());
    if (req.method !== 'PUT') return json(res, 405, { erro: 'Método não permitido.' });
    if (!pode(eu, 'filmes')) return json(res, 403, { erro: 'Quem não tem a permissão de filmes não liga o espelho dos filmes.' });
    const corpo = await lerCorpo(req, 4096, 'Pedido').catch(() => null);
    const nomes = {};
    for (const c of CAMPOS_DO_ESPELHO) {
      const v = corpo?.[c.id];
      if (v !== undefined && (typeof v !== 'string' || v.trim().length > 120)) return json(res, 400, { erro: 'O nome do campo vai em texto (até 120 letras).' });
      nomes[c.id] = v === undefined ? nomesDoEspelho(configuracao.valores())[c.id] : v.trim();
    }
    await redescobrir();
    const ligado = ligarOEspelho(nomes, tabelas?.camposDosFilmes ?? null);
    const recusados = Object.values(ligado).filter((l) => l.problema);
    if (recusados.length) {
      const rotulo = (id) => CAMPOS_DO_ESPELHO.find((c) => c.id === id).rotulo;
      return json(res, 422, { erro: recusados.map((l) => `${rotulo(l.id)}: "${l.nome}" ${textoDoProblemaDoEspelho(l)}.`).join(' '), campos: Object.values(ligado) });
    }
    // desligar grava o vazio (o null voltaria ao Portainer)
    const mudancas = Object.fromEntries(CAMPOS_DO_ESPELHO.map((c) => [c.variavel, ligado[c.id].campo]));
    const antes = nomesDoEspelho(configuracao.valores());
    if (CAMPOS_DO_ESPELHO.some((c) => antes[c.id] !== (ligado[c.id].campo || ''))) {
      mudarConfiguracao(mudancas, { por: eu.email });
      const como = (l) => (l.campo ? `"${l.campo}"` : 'desligado');
      console.log(`[configuração] ${eu.email} mudou o espelho dos filmes no Teable: Projeto ${como(ligado.projeto)}, Output ${como(ligado.saida)}`);
    }
    void espelhoDosFilmes.espelharTodosSePreciso();
    return json(res, 200, secaoDoEspelho());
  }

  /**
   * Os endereços do Teams (#388), um por cartão: GET os cartões (só se há endereço salvo, quem salvou e quando, nunca o
   * endereço), PUT { cartao, endereco } grava ('' tira) e POST …/teste { cartao } posta o cartão de prova. Quem muda é
   * quem tem a permissão daquele cartão (a pauta, os filmes, a escala da arte); o administrador, todos. Valem na hora,
   * sem a barra de salvar, e entram no Histórico da Configuração sem o endereço.
   */
  async function rotaDoTeams(req, res, eu, caminho) {
    const admin = pode(eu, 'configuracao');
    const podeMudar = (c) => admin || pode(eu, c.permissao);
    if (!CARTOES_DO_TEAMS.some(podeMudar)) return json(res, 403, { erro: 'Os endereços do Teams são de quem tem a pauta, os filmes ou a escala da arte.' });
    const teste = caminho.endsWith('/teste');
    if (!(teste ? ['POST'] : ['GET', 'PUT']).includes(req.method)) return json(res, 405, { erro: 'Método não permitido.' });
    // quem salvou, pelo nome (o migrado diz que veio do Portainer)
    // #389: o do plantão traz a hora (na véspera), o último envio e o aviso do card que não saiu
    const cartoes = () => webhooksDoTeams.secao(podeMudar).map((c) => (admin ? c : { ...c, por: semVariaveis(c.por) })).map((c) => ({ ...c, quem: c.por ? (c.por.includes('@') ? nomeDaPessoa(c.por) : c.por) : null, ...(c.cartao === 'plantao' ? cartaoDoPlantao.secao() : {}) }));
    if (req.method === 'GET') return json(res, 200, { cartoes: cartoes() });
    const corpo = (await lerCorpo(req, 64 * 1024, 'O endereço').catch(() => null)) ?? {};
    const cartao = CARTOES_DO_TEAMS.find((c) => c.id === corpo.cartao);
    if (!cartao) return json(res, 404, { erro: 'Esse cartão do Teams não existe.' });
    if (!podeMudar(cartao)) return json(res, 403, { erro: `O endereço do ${cartao.nome.toLowerCase()} é de quem tem a permissão dele.` });
    if (teste) {
      const r = await webhooksDoTeams.testar(cartao.id);
      console.log(`[teams] ${eu.email} mandou o teste do ${cartao.nome.toLowerCase()}: ${r.ok ? 'chegou' : `não foi (${r.erro})`}`);
      return json(res, 200, r);
    }
    // #389: a hora do cartão do plantão (na véspera), só dele
    if (corpo.hora !== undefined) {
      if (cartao.id !== 'plantao') return json(res, 400, { erro: 'Só o cartão do plantão tem a hora aqui.' });
      const antes = cartaoDoPlantao.hora();
      try {
        if (cartaoDoPlantao.mudarHora(corpo.hora, { por: eu.email })) configuracao.anotar([{ oque: `Teams: ${cartao.nome} (a hora, na véspera)`, antes, depois: cartaoDoPlantao.hora() }], { por: eu.email });
      } catch (e) {
        return json(res, e.status ?? 500, { erro: e.message });
      }
      return json(res, 200, { cartoes: cartoes() });
    }
    if (typeof corpo.endereco !== 'string') return json(res, 400, { erro: 'Falta o endereço.' });
    const tinha = !!webhooksDoTeams.endereco(cartao.id);
    let mudou;
    try {
      mudou = webhooksDoTeams.salvar(cartao.id, corpo.endereco, { por: eu.email });
    } catch (e) {
      return json(res, e.status ?? 500, { erro: e.message });
    }
    if (mudou) {
      const tem = !!webhooksDoTeams.endereco(cartao.id);
      configuracao.anotar([{ oque: `Teams: ${cartao.nome}`, antes: tinha ? 'um endereço' : '—', depois: tem ? (tinha ? 'outro endereço' : 'um endereço') : '—' }], { por: eu.email });
      console.log(`[teams] ${eu.email} ${tem ? 'salvou' : 'tirou'} o endereço do ${cartao.nome.toLowerCase()}`);
    }
    return json(res, 200, { cartoes: cartoes() });
  }

  async function rotaDaConfiguracao(req, res, eu, caminho) {
    const acao = caminho.slice('/api/configuracao'.length);
    const leituras = ['', '/quadros', '/bases', '/historico', '/portainer', '/banco'];
    if (![...leituras, '/conferir', '/salvar', '/trocar', '/voltar', '/virada'].includes(acao)) return json(res, 404, { erro: 'Não encontrado.' });
    if (req.method !== (leituras.includes(acao) ? 'GET' : 'POST')) return json(res, 405, { erro: 'Método não permitido.' });
    // quem não é administrador (#218) vê só os turnos e o cartão do Teams, e salva cada um pela sua permissão (#373): os
    // turnos da edição pela Escala da edição, os da arte pela escala da arte, o cartão do Teams pela pauta
    const soAPauta = !pode(eu, 'configuracao') && veSecoesDaPauta(eu.permissoes ?? []);
    if (soAPauta && !acao) return json(res, 200, { ...secoesDaPauta(), parcial: true });
    const corpoDaPauta = soAPauta && ['/conferir', '/salvar'].includes(acao) ? await lerCorpo(req).catch(() => null) : null;
    if (!pode(eu, 'configuracao') && !(corpoDaPauta && podeSalvarSecoes(corpoDaPauta, eu.permissoes ?? []))) return json(res, 403, { erro: soAPauta ? 'Você muda só o que é seu: os turnos da edição (Escala da edição), os da arte (escala da arte) e o cartão do Teams (pauta).' : 'Só administradores veem e mudam a Configuração.' });
    try {
      if (!acao) {
        // abrir a Configuração descobre as tabelas de novo (com o Teable fora, vale a última descoberta)
        await redescobrir();
        return json(res, 200, await lerAsSecoes());
      }
      if (acao === '/quadros') return json(res, 200, { quadros: conhecer(conhecidos.quadros, await lerQuadros(trello)) });
      if (acao === '/bases') return json(res, 200, { bases: conhecer(conhecidos.bases, await descoberta.bases(configuracao.valores())) });
      if (acao === '/historico') return json(res, 200, { entradas: await historicoDaTela(eu) });
      // "Pode apagar do Portainer" (#79): o que já tem valor salvo na tela (ou não é mais lido), o que ainda não e o que fica
      // o tamanho de cada tabela e de cada chave da cópia do Teable (#205), para medir antes de cortar
      if (acao === '/banco') return json(res, 200, { ...tamanhosDoBanco(db), ...secaoDoBanco() });
      if (acao === '/portainer') return json(res, 200, listaDoPortainer({ portainer, salvos: configuracao.salvos(), valores: configuracao.valores(), descoberta: tabelas }));
      const corpo = corpoDaPauta ?? (await lerCorpo(req).catch(() => null));
      if (acao === '/trocar') return await trocarAConexao(res, eu, corpo);
      if (acao === '/voltar') return await voltarNoHistorico(res, eu, corpo);
      if (acao === '/virada') return mudarAVirada(res, eu, corpo);
      if (corpo?.pracas === undefined && corpo?.card === undefined && corpo?.filmes === undefined && corpo?.turnos === undefined && corpo?.turnosDaArte === undefined && corpo?.turnosDePlantao === undefined && corpo?.teams === undefined && corpo?.versoes === undefined) return json(res, 400, { erro: 'Nada veio para conferir.' });
      // os turnos (#124): sem o Trello; vindo só eles, o quadro nem é lido
      if (corpo.turnos !== undefined && !Array.isArray(corpo.turnos)) return json(res, 400, { erro: 'Os turnos vieram incompletos.' });
      const turnosNovos = corpo.turnos === undefined ? null : turnosArrumados(corpo.turnos.slice(0, 20));
      const dosTurnos = turnosNovos && conferirTurnos(turnosNovos, turnosDaConfiguracao(configuracao.valores()));
      // os turnos da arte (#175): as mesmas regras, também sem o Trello
      if (corpo.turnosDaArte !== undefined && !Array.isArray(corpo.turnosDaArte)) return json(res, 400, { erro: 'Os turnos da arte vieram incompletos.' });
      const daArteNovos = corpo.turnosDaArte === undefined ? null : turnosArrumados(corpo.turnosDaArte.slice(0, 20));
      const dosDaArte = daArteNovos && conferirTurnos(daArteNovos, turnosDaConfiguracao(configuracao.valores(), 'arte'), 'arte');
      // os turnos de plantão da arte (#384): as mesmas regras, também sem o Trello
      if (corpo.turnosDePlantao !== undefined && !Array.isArray(corpo.turnosDePlantao)) return json(res, 400, { erro: 'Os turnos de plantão vieram incompletos.' });
      const dePlantaoNovos = corpo.turnosDePlantao === undefined ? null : turnosArrumados(corpo.turnosDePlantao.slice(0, 20));
      const dosDePlantao = dePlantaoNovos && conferirTurnos(dePlantaoNovos, turnosDaConfiguracao(configuracao.valores(), 'plantao'), 'plantao');
      const comOsTurnos = { ...(turnosNovos ? { TURNOS: JSON.stringify(turnosNovos) } : {}), ...(daArteNovos ? { TURNOS_DA_ARTE: JSON.stringify(daArteNovos) } : {}), ...(dePlantaoNovos ? { TURNOS_DE_PLANTAO_DA_ARTE: JSON.stringify(dePlantaoNovos) } : {}) };
      const nomesDosTurnos = [turnosNovos && 'os turnos da edição', daArteNovos && 'os turnos da arte', dePlantaoNovos && 'os turnos de plantão'];
      // os horários do cartão do Teams (#135): também sem o Trello
      if (corpo.teams !== undefined && !Array.isArray(corpo.teams)) return json(res, 400, { erro: 'Os horários do cartão vieram incompletos.' });
      const horariosNovos = corpo.teams === undefined ? null : horariosArrumados(corpo.teams.slice(0, 40));
      const dosHorarios = horariosNovos && conferirHorarios(horariosNovos, horariosDaConfiguracao(configuracao.valores()));
      // o universo dos códigos de versão (#442): também sem o Trello
      if (corpo.versoes !== undefined && !Array.isArray(corpo.versoes)) return json(res, 400, { erro: 'Os códigos de versão vieram incompletos.' });
      const codigosNovos = corpo.versoes === undefined ? null : codigosArrumados(corpo.versoes.slice(0, 40));
      const dosCodigos = codigosNovos && conferirCodigos(codigosNovos, codigosDaConfiguracao(configuracao.valores()));
      const comOsCodigos = codigosNovos ? { [VARIAVEL_DOS_CODIGOS]: JSON.stringify(codigosNovos) } : {};
      const semTrello = corpo.pracas === undefined && corpo.card === undefined && corpo.filmes === undefined;
      if (semTrello) {
        const partes = [dosTurnos, dosDaArte, dosDePlantao, dosHorarios, dosCodigos].filter(Boolean);
        const conferencia = partes.length === 1 ? partes[0] : { ok: partes.every((c) => c.ok), itens: partes.flatMap((c) => c.itens), muda: partes.flatMap((c) => c.muda) };
        if (acao === '/conferir') return json(res, 200, conferencia);
        if (!conferencia.ok) return json(res, 422, { erro: 'A conferência não passou: nada foi salvo.', conferencia });
        mudarConfiguracao({ ...comOsTurnos, ...(horariosNovos ? { TEAMS_HORARIOS: JSON.stringify(horariosNovos) } : {}), ...comOsCodigos }, { por: eu.email });
        console.log(`[configuração] ${eu.email} salvou ${[...nomesDosTurnos, horariosNovos && 'os horários do cartão do Teams', codigosNovos && 'os códigos de versão'].filter(Boolean).join(' e ')}: ${conferencia.muda.map((m) => m.oque).join(', ') || 'sem mudança'}`);
        return json(res, 200, soAPauta ? { ...secoesDaPauta(), parcial: true } : await lerAsSecoes());
      }
      const pracas = corpo.pracas === undefined ? null : secaoDoPedido(corpo);
      if (corpo.pracas !== undefined && !pracas) return json(res, 400, { erro: 'As praças vieram incompletas.' });
      const card = corpo.card === undefined ? null : cardDoPedido(corpo);
      if (corpo.card !== undefined && !card) return json(res, 400, { erro: 'O card veio incompleto.' });
      const filmesNovos = corpo.filmes === undefined ? null : filmesDoPedido(corpo);
      if (corpo.filmes !== undefined && !filmesNovos) return json(res, 400, { erro: 'Os filmes vieram incompletos.' });
      const lido = await lerOQuadroDeAgora();
      // com o Trello fora do ar (#79), Praças, Card e Filmes ficam travados: nada é conferido nem salvo
      if (lido.foraDoAr) return json(res, 503, { erro: recusaForaDoAr(lido.foraDoAr) });
      const daPraca = pracas && (await conferirSecaoPracas(trello, env, pracas, await claquetesParaConferir(), lido));
      const doCard = card && conferirSecaoDoCard(env, lido.quadro, card);
      // a praça dos filmes é uma das praças que vão valer: as do pedido, quando as praças mudam junto
      const sessoes = filmesNovos && (await sessoesDoCadastro(cadastros)).sessoes;
      const dosFilmes = filmesNovos && conferirSecaoDosFilmes(env, lido.quadro, filmesNovos, { pracas: pracas ? pracas.pracas : geracao.pracas, sessoes });
      const partes = [daPraca, doCard?.conferencia, dosFilmes, dosTurnos, dosDaArte, dosDePlantao, dosHorarios, dosCodigos].filter(Boolean);
      const conferencia = {
        ok: partes.every((c) => c.ok),
        itens: partes.flatMap((c) => c.itens),
        muda: partes.flatMap((c) => c.muda),
        ...(daPraca?.claquetes ? { claquetes: daPraca.claquetes } : {}),
      };
      if (acao === '/conferir') return json(res, 200, conferencia);
      if (!conferencia.ok) return json(res, 422, { erro: 'A conferência não passou: nada foi salvo.', conferencia });
      // a opção da praça nova no campo Praça: só depois da conferência; se o Trello recusa, nada é salvo
      let completa = null;
      if (pracas)
        try {
          completa = await criarOpcoesDasNovas(trello, env, pracas);
        } catch (e) {
          console.warn(`[configuração] a opção da praça nova não foi criada: ${e instanceof Error ? e.message : e}`);
          return json(res, 502, { erro: `Não consegui criar a opção da praça nova no campo Praça do Trello: nada foi salvo. (${e instanceof Error ? e.message : e})` });
        }
      // o ligado à mão é um só (LIGADO_A_MAO): a seção que não veio fica com o que já estava salvo
      const aMao = [
        ...(completa ? completa.secao.aMao : pracasSalvas(env).aMao),
        ...(doCard ? doCard.secao.aMao : cardDaConfiguracao(env).aMao),
        ...(filmesNovos ? filmesNovos.aMao : filmesSalvos(env, geracao.pracas, []).aMao),
      ];
      mudarConfiguracao(
        {
          ...(completa ? mudancasDaSecao(completa.secao) : {}),
          ...(doCard ? mudancasDoCard(doCard.secao) : {}),
          ...(filmesNovos ? mudancasDosFilmes(filmesNovos) : {}),
          ...comOsTurnos,
          ...(horariosNovos ? { TEAMS_HORARIOS: JSON.stringify(horariosNovos) } : {}),
          ...comOsCodigos,
          LIGADO_A_MAO: JSON.stringify(aMao),
        },
        { por: eu.email, quadro: lido.quadro },
      );
      const criadas = completa?.criadas.length ? ` (opção criada no Trello: ${completa.criadas.join(', ')})` : '';
      console.log(`[configuração] ${eu.email} salvou ${[pracas && 'as praças', card && 'o card', filmesNovos && 'os filmes', ...nomesDosTurnos, horariosNovos && 'os horários do cartão do Teams', codigosNovos && 'os códigos de versão'].filter(Boolean).join(' e ')}: ${conferencia.muda.map((m) => m.oque).join(', ') || 'sem mudança'}${criadas}`);
      return json(res, 200, await lerAsSecoes());
    } catch (e) {
      console.warn(`[configuração] ${e instanceof Error ? e.message : e}`);
      return json(res, 502, { erro: `Não consegui ler o quadro do Trello ou salvar: ${e instanceof Error ? e.message : e}` });
    }
  }

  /** Pessoas com o Trello ou o Teable fora do ar (#79): qual (ou os dois) e desde quando (a primeira falha). */
  function foraDasPessoas(verificacao) {
    const caidos = (verificacao?.falhou ?? []).map((s) => fora.estado(s)).filter(Boolean);
    if (!caidos.length) return null;
    return { servico: caidos.map((f) => f.servico).join(' e '), desde: caidos.map((f) => f.desde).sort()[0] };
  }

  /**
   * A seção Pessoas como a tela lê: as pessoas do PROMeiro com o papel de cada uma (#203: quem espera um papel no topo),
   * os papéis, os administradores (a chave-mestra marcada), quem já entrou (para escolher), as novidades da produção da
   * arte (as pendentes e as ignoradas), quando foi a verificação e o erro dela. Cada novidade diz se a pessoa é
   * administradora (pelo e-mail da tabela, do Trello ou de quem entrou com o mesmo nome).
   */
  function estadoDasPessoas(eu, verificacao) {
    const foraDoAr = foraDasPessoas(verificacao);
    const usuarios = q.todosOsUsuarios.all();
    // o nome de cada pessoa: o guardado nos papéis, o de quem já entrou no PROMeiro ou o da tabela designers (pelo e-mail)
    const designers = (verificacao?.designers ?? []).filter((d) => d.email && d.nome).map((d) => ({ email: d.email, nome: d.nome }));
    const nomeDe = (email, guardado = '') => guardado || [...usuarios, ...designers].find((u) => u.email === email)?.nome || '';
    const lista = papeis.pessoas().map((p) => ({ ...p, nome: nomeDe(p.email, p.nome), eu: p.email === eu.email }));
    const administradores = lista.filter((p) => p.papel === ADMIN).map((p) => ({ email: p.email, nome: p.nome, mestra: p.mestra }));
    administradores.sort((x, y) => (x.nome || x.email).localeCompare(y.nome || y.email, 'pt-BR'));
    const doPapel = new Map(lista.map((p) => [p.email, p.papel]));
    const peloNome = (nome) => usuarios.find((u) => nomeComparavel(u.nome) === nomeComparavel(nome))?.email ?? '';
    const comoATelaVe = (n) => {
      const email = n.tipo === 'entrou' ? pessoas.emailDe(n) || peloNome(n.nome) : n.email;
      const admin = !!email && doPapel.get(email) === ADMIN;
      return { ...n, emailSugerido: email, administrador: admin, salvo: admin && !lista.find((p) => p.email === email)?.mestra };
    };
    const { pendentes, ignoradas } = pessoas.separar(verificacao?.novidades ?? []);
    return {
      eu: eu.email,
      papeis: papeis.papeis(),
      // as praças da Configuração, para escolher as de cada pessoa (as do Trello: a sem opção, #282, é só um bloco)
      pracas: pracasDoTrello(pracas).map((p) => p.sigla).filter(Boolean),
      pessoas: lista,
      administradores,
      quemJaEntrou: usuarios.filter((u) => !administradores.some((a) => a.email === u.email)).map((u) => ({ email: u.email, nome: u.nome })),
      // #176: quem apareceu na produção e já é administrador sai da lista (tornar admin a tira, como cadastrar)
      novidades: pendentes.map(comoATelaVe).filter((n) => !(n.tipo === 'entrou' && n.administrador)),
      ignoradas: ignoradas.map(comoATelaVe),
      verificadoEm: verificacao?.em ?? '',
      // #219: onde abrir a tabela designers no Teable (o TEABLE_LINK, o endereço no navegador, ou o TEABLE_URL)
      teable: linkDosDesigners(),
      // #423: quantos designers, editores e redatores há no cadastro do PROMeiro (o número da aba Cadastros)
      cadastros: ['designers', 'editores', 'redatores'].reduce((n, t) => n + armazemDosCadastros.quantos(t), 0),
      ...(verificacao?.erro ? { erro: verificacao.erro } : {}),
      ...(foraDoAr ? { foraDoAr } : {}),
    };
  }

  /** O endereço da tabela designers no Teable, para abrir no navegador (#219); vazio sem a base ou a tabela. */
  function linkDosDesigners() {
    const base = String(env.TEABLE_LINK || env.TEABLE_URL || '').trim().replace(/\/+$/, '');
    const esquema = String(env.TEABLE_PG_ESQUEMA ?? '').trim();
    const tabela = env.tabelas?.designers?.id ?? '';
    return base && esquema && tabela ? `${base}/base/${encodeURIComponent(esquema)}/${encodeURIComponent(tabela)}` : '';
  }

  /** O papel dado entra no histórico da Configuração (#203): quem, quando, o antigo → o novo, pelos nomes. */
  function anotarOPapel(eu, { email, antes, depois }) {
    const nomeDoPapel = (id) => (id ? (papeis.umPapel(id)?.nome ?? id) : 'nenhum (não tinha entrado)');
    if (antes === depois) return;
    configuracao.anotar([{ oque: `Pessoas · papel de ${nomeDaPessoa(email)}`, antes: nomeDoPapel(antes), depois: nomeDoPapel(depois) }], { por: eu.email });
  }
  /** Uma mudança nos papéis entra no histórico (criar, renomear, mudar a permissão, apagar). */
  const anotarNosPapeis = (eu, oque, antes, depois) => configuracao.anotar([{ oque: `Papéis · ${oque}`, antes, depois }], { por: eu.email });

  /**
   * Os papéis (#203), na Configuração, só para administradores. GET: os papéis, cada um com as permissões e quantas
   * pessoas têm. POST { acao }: "criar" { nome, permissoes? }, "renomear" { papel, nome }, "permissao" { papel,
   * permissao, liga }, "base" { papel, base } (o papel de base, #215: null tira), "ponto" { papel, liga } (a marca "bate
   * ponto", #383), "plantao" { papel, liga } (a marca "faz plantão", #394) e "apagar" { papel } (os fixos e a
   * base de outro não saem; quem tinha volta a esperar como Convidado). Cada um
   * vale na hora para todo mundo e entra no histórico. Responde { papeis, papel? }.
   */
  async function rotaDosPapeis(req, res, eu) {
    if (req.method === 'GET') return json(res, 200, { papeis: papeis.papeis() });
    if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
    const corpo = (await lerCorpo(req, 8192, 'Pedido').catch(() => null)) ?? {};
    const acao = String(corpo.acao ?? '');
    const id = String(corpo.papel ?? '');
    try {
      let papel = null;
      if (acao === 'criar') {
        papel = papeis.criar({ nome: corpo.nome, permissoes: corpo.permissoes, herda: corpo.base ?? null }, eu.email);
        anotarNosPapeis(eu, papel.nome, '—', 'criado');
      } else if (acao === 'ponto') {
        // #383: a marca "bate ponto" do papel
        const r = papeis.mudarPonto(id, corpo.liga === true);
        papel = r.papel;
        if (r.antes !== papel.batePonto) anotarNosPapeis(eu, `${papel.nome} · bate ponto`, r.antes ? 'bate ponto' : 'sem ponto', papel.batePonto ? 'bate ponto' : 'sem ponto');
      } else if (acao === 'plantao') {
        // #394: a marca "faz plantão" do papel
        const r = papeis.mudarPlantao(id, corpo.liga === true);
        papel = r.papel;
        if (r.antes !== papel.fazPlantao) anotarNosPapeis(eu, `${papel.nome} · faz plantão`, r.antes ? 'faz plantão' : 'sem plantão', papel.fazPlantao ? 'faz plantão' : 'sem plantão');
      } else if (acao === 'renomear') {
        const r = papeis.renomear(id, corpo.nome);
        papel = r.papel;
        if (r.antes !== papel.nome) anotarNosPapeis(eu, 'nome', r.antes, papel.nome);
      } else if (acao === 'permissao') {
        const antes = papeis.umPapel(id);
        papel = papeis.mudarPermissao(id, String(corpo.permissao ?? ''), corpo.liga === true);
        if (antes && antes.permissoes.includes(corpo.permissao) !== (corpo.liga === true)) anotarNosPapeis(eu, `${papel.nome} · ${PERMISSOES.find((p) => p.id === corpo.permissao)?.nome ?? corpo.permissao}`, corpo.liga === true ? 'não pode' : 'pode', corpo.liga === true ? 'pode' : 'não pode');
      } else if (acao === 'base') {
        const r = papeis.mudarBase(id, corpo.base ?? null);
        papel = r.papel;
        const nomeDe = (b) => (b ? `tudo do ${papeis.umPapel(b)?.nome ?? b}, e mais` : 'sem base');
        if (r.antes !== papel.herda) anotarNosPapeis(eu, `${papel.nome} · papel de base`, nomeDe(r.antes), nomeDe(papel.herda));
      } else if (acao === 'apagar') {
        const nome = papeis.umPapel(id)?.nome ?? id;
        const n = papeis.apagar(id);
        anotarNosPapeis(eu, nome, n ? `com ${n === 1 ? '1 pessoa' : `${n} pessoas`}` : 'sem ninguém', 'apagado');
      } else return json(res, 400, { erro: 'Ação desconhecida.' });
      // quem está com o PROMeiro aberto relê o que pode
      void cache.publicar(FILA, { tipo: 'papel' }).catch(() => {});
      console.log(`[papéis] ${eu.email} ${acao} ${papel?.id ?? id}`);
      return json(res, 200, { papeis: papeis.papeis(), ...(papel ? { papel } : {}) });
    } catch (e) {
      if (!e.status) throw e;
      return json(res, e.status, { erro: e.message });
    }
  }

  /**
   * A seção Pessoas da Configuração (#77), só para administradores. GET verifica de novo (os designers da produção da
   * arte × a tabela designers, os dois no Teable) e devolve o estado. POST { acao, chave?, email?, papel? }: "papel"
   * dá o papel à pessoa (#203: uma pessoa, um papel; ninguém muda o próprio, a chave-mestra não muda e sempre sobra um
   * administrador); "administrador" é o mesmo com o papel de administrador, e "tirar" deixa a pessoa Convidada;
   * "grupo" (#219) muda o papel ou as praças de várias de uma vez ({ mudancas: [{ email, papel? , pracas? }] }, tudo
   * ou nada); "ignorar" e "desfazer" as novidades da produção (ignorar vale só para a novidade de agora: 404 se não é
   * mais). Cadastrar como designer e marcar inativo saíram (#219): a tabela designers só se muda no Teable.
   */
  async function rotaDasPessoas(req, res, eu) {
    if (req.method === 'GET') return json(res, 200, estadoDasPessoas(eu, await verificarPessoas()));
    if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
    const corpo = (await lerCorpo(req).catch(() => null)) ?? {};
    const acao = String(corpo.acao ?? '');
    const chave = String(corpo.chave ?? '').slice(0, 200);
    if (acao === 'ok' || acao === 'ignorarPessoa' || acao === 'voltarPessoa') {
      // o Convidado que espera (#203): dar o OK (vê tudo, sem mexer), ignorar (sai dos grupos) ou desfazer o ignorar
      try {
        if (acao === 'ok') papeis.darOk(String(corpo.email ?? ''), eu.email, String(corpo.nome ?? ''));
        else papeis.ignorar(String(corpo.email ?? ''), acao === 'voltarPessoa');
      } catch (e) {
        if (!e.status) throw e;
        return json(res, e.status, { erro: e.message });
      }
      if (acao === 'ok') configuracao.anotar([{ oque: `Pessoas · OK de ${nomeDaPessoa(String(corpo.email).trim().toLowerCase())}`, antes: 'esperando', depois: 'vê o PROMeiro' }], { por: eu.email });
      void cache.publicar(FILA, { tipo: 'papel', email: String(corpo.email ?? '').trim().toLowerCase() }).catch(() => {});
      console.log(`[pessoas] ${eu.email} ${{ ok: 'deu o OK a', ignorarPessoa: 'ignorou', voltarPessoa: 'trouxe de volta' }[acao]} ${String(corpo.email ?? '').trim().toLowerCase()}`);
      return json(res, 200, estadoDasPessoas(eu, ultimaDasPessoas()));
    }
    if (acao === 'pracas' || acao === 'adicionar') {
      // as praças da pessoa (#203: null é todas) e adicionar alguém antes de entrar, pelo e-mail, com o OK, o papel e
      // as praças: quando ela entrar, já cai com isso
      const email = String(corpo.email ?? '');
      try {
        if (acao === 'adicionar') {
          if (corpo.papel && corpo.papel !== CONVIDADO) anotarOPapel(eu, papeis.atribuir(email, String(corpo.papel), eu.email, String(corpo.nome ?? '')));
          else {
            // o Convidado, com o OK (vê tudo) ou sem ele (espera)
            papeis.atribuir(email, CONVIDADO, eu.email, String(corpo.nome ?? ''));
            if (corpo.ok) papeis.darOk(email, eu.email);
            else papeis.tirarOk(email);
          }
        }
        if (acao === 'pracas' || corpo.pracas !== undefined) {
          const feito = papeis.mudarPracas(email, corpo.pracas ?? null, String(corpo.nome ?? ''));
          const texto = (l) => (l ? l.join(', ') : 'todas');
          if (texto(feito.antes) !== texto(feito.depois)) configuracao.anotar([{ oque: `Pessoas · praças de ${nomeDaPessoa(feito.email)}`, antes: texto(feito.antes), depois: texto(feito.depois) }], { por: eu.email });
        }
      } catch (e) {
        if (!e.status) throw e;
        return json(res, e.status, { erro: e.message });
      }
      console.log(`[pessoas] ${eu.email} ${acao === 'adicionar' ? 'adicionou' : 'mudou as praças de'} ${email.trim().toLowerCase()}`);
      return json(res, 200, estadoDasPessoas(eu, ultimaDasPessoas()));
    }
    if (acao === 'papel' || acao === 'administrador' || acao === 'tirar') {
      const papel = acao === 'administrador' ? ADMIN : acao === 'tirar' ? CONVIDADO : String(corpo.papel ?? '');
      if (acao === 'tirar' && papeis.daPessoa(String(corpo.email ?? '')).papel.id !== ADMIN) return json(res, 422, { erro: 'Essa pessoa não é administradora.' });
      let feito;
      try {
        feito = papeis.atribuir(String(corpo.email ?? ''), papel, eu.email, String(corpo.nome ?? ''));
      } catch (e) {
        if (!e.status) throw e;
        return json(res, e.status, { erro: e.message });
      }
      // tornar administrador quem entrou: o e-mail fica lembrado (pela chave) para o cadastro de designer
      const entrou = chave.startsWith('entrou:') ? (pessoas.guardada()?.novidades ?? []).find((n) => n.chave === chave) : null;
      if (entrou) pessoas.lembrarEmail(entrou.chave, feito.email);
      anotarOPapel(eu, feito);
      // quem está na tela de espera (ou com o PROMeiro aberto) recebe o papel novo ao vivo
      void cache.publicar(FILA, { tipo: 'papel', email: feito.email }).catch(() => {});
      console.log(`[pessoas] ${eu.email} deu o papel ${feito.depois} a ${feito.email} (antes: ${feito.antes ?? 'nenhum'})`);
      return json(res, 200, estadoDasPessoas(eu, ultimaDasPessoas()));
    }
    if (acao === 'desfazer') {
      pessoas.desfazer(chave);
      return json(res, 200, estadoDasPessoas(eu, ultimaDasPessoas()));
    }
    if (acao === 'grupo') {
      // a ação em grupo (#219): o papel ou as praças de várias pessoas, cada uma com o seu valor (a volta do desfazer
      // também vem assim); tudo ou nada
      const mudancas = Array.isArray(corpo.mudancas) ? corpo.mudancas.slice(0, 500) : [];
      if (!mudancas.length || mudancas.some((m) => !m || typeof m !== 'object' || !m.email || (m.papel === undefined && m.pracas === undefined))) return json(res, 400, { erro: 'Diga quem muda e o quê (o papel ou as praças).' });
      let feitos;
      try {
        feitos = papeis.emGrupo(mudancas, eu.email);
      } catch (e) {
        if (!e.status) throw e;
        return json(res, e.status, { erro: e.message });
      }
      const texto = (l) => (l ? l.join(', ') : 'todas');
      for (const f of feitos) {
        if ('depois' in f && typeof f.depois === 'string') anotarOPapel(eu, f);
        else if (texto(f.antes) !== texto(f.depois)) configuracao.anotar([{ oque: `Pessoas · praças de ${nomeDaPessoa(f.email)}`, antes: texto(f.antes), depois: texto(f.depois) }], { por: eu.email });
        void cache.publicar(FILA, { tipo: 'papel', email: f.email }).catch(() => {});
      }
      console.log(`[pessoas] ${eu.email} mudou ${mudancas.length} de uma vez`);
      return json(res, 200, estadoDasPessoas(eu, ultimaDasPessoas()));
    }
    // #219: cadastrar como designer e marcar inativo saíram do PROMeiro (a tabela designers só se muda no Teable)
    if (acao !== 'ignorar') return json(res, 400, { erro: 'Ação desconhecida.' });
    const agora = await verificarPessoas();
    const novidade = agora.novidades.find((n) => n.chave === chave);
    if (!novidade) return json(res, 404, { erro: 'Essa pessoa não é mais novidade.' });
    pessoas.ignorar(novidade, eu.email);
    console.log(`[pessoas] ${eu.email} ignorou ${novidade.nome}`);
    return json(res, 200, estadoDasPessoas(eu, agora));
  }

  /**
   * As Produções (#86), só para administradores, para conferir a carga: GET /api/producoes dá quantas há em cada etapa
   * (e com card, Roteiro e filme) e a última carga desta partida; com ?card= ou ?registro=, as Produções daquele card
   * ou daquele registro do Teable. POST /api/producoes/recarregar roda a carga, só com o PROMeiro vazio (#375): com
   * Produções guardadas, quem as mantém em dia é o aviso do Trello, e a carga do Teable é recusada (409).
   */
  const MOTIVO_DO_RECARREGAR = 'Com Produções guardadas, a carga do Teable não roda: quem as mantém em dia é o aviso do Trello. Ela só serve para começar do zero, com o PROMeiro vazio.';
  async function rotaDasProducoes(req, res, eu, caminho) {
    const recarregar = caminho === '/api/producoes/recarregar';
    if (req.method !== (recarregar ? 'POST' : 'GET')) return json(res, 405, { erro: 'Método não permitido.' });
    if (!pode(eu, 'manutencao')) return json(res, 403, { erro: recarregar ? 'Quem não tem a manutenção não recarrega as Produções.' : 'Quem não tem a manutenção não vê as Produções inteiras.' });
    const ligado = !!trello.temProducao;
    if (recarregar) {
      if (!ligado) return json(res, 404, { erro: 'A produção da arte do Teable não está configurada.' });
      if (!producoes.vazia()) return json(res, 409, { erro: MOTIVO_DO_RECARREGAR });
      try {
        console.log(`[producoes] ${eu.email} pediu a carga de novo`);
        const carga = await producoes.carregar(trello, pracas);
        passarOsFogos();
        return json(res, 200, carga);
      } catch (e) {
        console.warn(`[producoes] ${e instanceof Error ? e.message : e}`);
        return json(res, 502, { erro: `Não consegui ler a produção da arte: ${e instanceof Error ? e.message : e}` });
      }
    }
    const busca = new URL(req.url, 'http://x').searchParams;
    const card = (busca.get('card') ?? '').trim().slice(0, 100);
    const registro = (busca.get('registro') ?? '').trim().slice(0, 100);
    if (card || registro) return json(res, 200, { producoes: producoes.buscar({ card, registro }) });
    return json(res, 200, { ligado, ...producoes.contagem(), podeRecarregar: ligado && producoes.vazia(), ultimaReleitura, ultimaRecuperacao });
  }


  /* ---------- aba Filmes: as prévias de filmes ---------- */
  // Quem está em cada prévia: a tela aberta avisa a cada poucos segundos (e diz o card em que mexe); quem para de
  // avisar (a aba fechou, o notebook dormiu) sai sozinho. Fica na memória desta instância, como a sala de um roteiro.
  const naPrevia = new Map(); // id → Map<email, { nome, email, card, em }>
  const PRESENCA_MS = Math.max(1000, Number(env.FILMES_PRESENCA_MS ?? 12_000) || 12_000);
  /** Quem está na prévia agora, sem a própria pessoa. */
  const pessoasNaPrevia = (id, eu) => {
    const gente = naPrevia.get(id);
    if (!gente) return [];
    for (const [email, p] of gente) if (Date.now() - p.em > PRESENCA_MS) gente.delete(email);
    if (!gente.size) naPrevia.delete(id);
    return [...gente.values()].filter((p) => p.email !== eu.email).sort((a, b) => a.em - b.em);
  };
  const umCard = (c) => (c && Number.isInteger(c.numero) && Number.isInteger(c.i) && c.numero > 0 && c.i >= 0 && c.i < 100 ? { numero: c.numero, i: c.i } : null);

  /** O que não está ligado nos Filmes: o administrador lê o que falta; os outros, o que fazer. */
  const filmesDesligados = (res, eu, detalhe, simples) => json(res, 503, { erro: pode(eu, 'configuracao') ? detalhe : `${simples} Fale com o administrador.`, desligada: true });

  async function previas(req, res, caminho, eu) {
    // mexer nas prévias pede "revisar e enviar filmes" (#203); ler e a presença, não
    if (req.method !== 'GET' && !caminho.endsWith('/presenca') && !pode(eu, 'filmes')) return json(res, 403, { erro: 'Quem não revisa filmes só vê as prévias.' });
    if (!filmes.ligado) return filmesDesligados(res, eu, `A aba Filmes está desligada: falta ${filmes.faltando.join(', ')}.`, 'A aba Filmes ainda não está ligada.');
    if (caminho === '/api/filmes/previas' && req.method === 'GET')
      return json(res, 200, (await filmes.listar()).map((p) => ({ ...p, pessoas: pessoasNaPrevia(p.id, eu).map(({ nome, email }) => ({ nome, email })) })));
    const presenca = /^\/api\/filmes\/previas\/([\w-]{6,80})\/presenca$/.exec(caminho);
    if (presenca && req.method === 'POST') {
      const id = presenca[1];
      const versao = filmes.versao(id);
      if (versao === null) return json(res, 404, { erro: 'Prévia não encontrada.' });
      const corpo = (await lerCorpo(req)) ?? {};
      if (corpo.saiu === true) naPrevia.get(id)?.delete(eu.email);
      else {
        if (!naPrevia.has(id)) naPrevia.set(id, new Map());
        naPrevia.get(id).set(eu.email, { nome: eu.nome, email: eu.email, card: umCard(corpo.card), em: Date.now() });
      }
      return json(res, 200, { versao, pessoas: pessoasNaPrevia(id, eu).map(({ nome, email, card }) => ({ nome, email, card })) });
    }
    if (caminho === '/api/filmes/previas' && req.method === 'POST') {
      const { nome, hash, paginas } = (await lerCorpo(req)) ?? {};
      if (typeof nome !== 'string' || typeof hash !== 'string' || !/^[\w-]{6,128}$/.test(hash) || !Array.isArray(paginas) || !paginas.length || !paginas.every((n) => Number.isInteger(n) && n > 0))
        return json(res, 400, { erro: 'Faltam o nome, a impressão do PDF ou as páginas.' });
      // o limite é dito antes de subir: cortar as páginas fazia a subida parar no meio (V7)
      if (paginas.length > PAGINAS_DA_PREVIA)
        return json(res, 400, { erro: `A prévia tem ${paginas.length} páginas úteis, e o limite é de ${PAGINAS_DA_PREVIA} páginas. Confira se é o PDF certo.` });
      return json(res, 200, filmes.criar({ nome: nome.slice(0, 200), hash, paginas }, eu));
    }
    const umFilme = /^\/api\/filmes\/previas\/([\w-]{6,80})\/paginas\/(\d{1,3})\/filmes\/(\d{1,2})$/.exec(caminho);
    if (umFilme && req.method === 'PATCH') {
      const [, id, numero, i] = umFilme;
      const r = await filmes.mudar(id, Number(numero), Number(i), (await lerCorpo(req)) ?? {});
      return r.erro ? json(res, r.status ?? 400, { erro: r.erro }) : json(res, 200, r);
    }
    // acrescentar um filme à página, ou pôr de volta o que foi tirado (V3/V4)
    const naPagina = /^\/api\/filmes\/previas\/([\w-]{6,80})\/paginas\/(\d{1,3})\/filmes$/.exec(caminho);
    if (naPagina && req.method === 'POST') {
      const r = await filmes.porNaPagina(naPagina[1], Number(naPagina[2]), (await lerCorpo(req)) ?? {});
      return r.erro ? json(res, r.status ?? 400, { erro: r.erro }) : json(res, 200, r);
    }
    // o PDF inteiro da prévia que chegou por e-mail (#157): o navegador baixa para preparar
    const doPdf = /^\/api\/filmes\/previas\/([\w-]{6,80})\/pdf$/.exec(caminho);
    if (doPdf && req.method === 'GET') {
      const dados = filmes.pdf(doPdf[1]);
      if (!dados) return json(res, 404, { erro: 'Esta prévia não tem o PDF inteiro guardado.' });
      res.writeHead(200, { 'content-type': 'application/pdf', 'content-length': dados.length, 'cache-control': 'private, no-store' });
      return res.end(dados);
    }
    const daPagina = /^\/api\/filmes\/previas\/([\w-]{6,80})\/paginas\/(\d{1,3})(?:\/(imagem|poster\/(\d{1,3})|reler))?$/.exec(caminho);
    if (daPagina) {
      const [, id, numero, extra, k] = daPagina;
      if (!extra && req.method === 'PUT') {
        const corpo = (await lerCorpo(req, LIMITE_PAGINA, 'Página')) ?? {};
        const r = filmes.receberPagina(id, Number(numero), corpo);
        return r.erro ? json(res, r.status ?? 400, { erro: r.erro }) : json(res, 200, { ok: true });
      }
      if (extra === 'reler' && req.method === 'POST') {
        const r = filmes.reler(id, Number(numero));
        return r.erro ? json(res, r.status ?? 400, { erro: r.erro }) : json(res, 200, { ok: true });
      }
      if (extra && req.method === 'GET') {
        const img = filmes.imagem(id, Number(numero), k ? Number(k) : 0);
        if (!img) return json(res, 404, { erro: 'Imagem não encontrada.' });
        res.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': img.length, 'cache-control': 'private, max-age=86400' });
        return res.end(img);
      }
    }
    const envio = /^\/api\/filmes\/previas\/([\w-]{6,80})\/enviar$/.exec(caminho);
    if (envio && req.method === 'POST') {
      const r = await filmes.enviar(envio[1], eu);
      if (r.desligada) return filmesDesligados(res, eu, r.erro, 'O envio ainda não está ligado.');
      if (r.erro) return json(res, r.status ?? 400, { erro: r.erro });
      if (r.enviando) console.log(`[filmes] ${eu.email} mandou ${r.enviando} ${r.enviando === 1 ? 'filme' : 'filmes'} para o Trello`);
      return json(res, 200, r);
    }
    const umaPrevia = /^\/api\/filmes\/previas\/([\w-]{6,80})$/.exec(caminho);
    if (umaPrevia && req.method === 'GET') {
      const p = await filmes.abrir(umaPrevia[1]);
      if (!p) return json(res, 404, { erro: 'Prévia não encontrada.' });
      // o que falta no envio é nome de variável: só o administrador lê (#627)
      return json(res, 200, pode(eu, 'configuracao') ? p : { ...p, envio: { ...p.envio, faltando: [] } });
    }
    return json(res, 404, { erro: 'Não encontrado.' });
  }

  /** Os tours de tela que a pessoa já viu (#434), na ordem em que viu. Na demonstração, nenhum: o "visto" é do
      visitante, no navegador dele, e não da pessoa fictícia (#579). */
  const toursDasTelasDe = (email) => {
    if (demo) return [];
    try {
      const lista = JSON.parse(q.toursDasTelasDe.get(email)?.tours_das_telas || '[]');
      return Array.isArray(lista) ? lista.filter((t) => typeof t === 'string') : [];
    } catch {
      return [];
    }
  };
  const relatosDoNavegador = [];
  async function api(req, res, caminho) {
    const eu = await quemPede(req);
    // a demonstração (#428): a entrada dela no lugar da entrada da rede local; sem DEMO=1, as rotas não existem
    if (caminho === '/api/demo/entrar' || caminho === '/api/demo/sair') return acessoDaDemo ? acessoDaDemo.rota(req, res, caminho) : json(res, 404, { erro: 'Não encontrado.' });
    if (acessoDaDemo && (caminho === '/api/entrar' || caminho === '/api/sair')) return json(res, 404, { erro: 'Não encontrado.' });
    if (caminho === '/api/demo/recomecar') {
      if (!demo) return json(res, 404, { erro: 'Não encontrado.' });
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      if (!eu) return json(res, 401, { erro: 'Entre na demonstração para recomeçar.' });
      // só o Administrador, como ele mesmo (o "ver como" não recomeça)
      if (req.headers[CABECALHO_DO_VER_COMO] || !administraDeVerdade(eu)) return json(res, 403, { erro: 'Recomeçar a demonstração é só do administrador.' });
      if (!demo.recomecar) return json(res, 503, { erro: 'Esta demonstração não sabe recomeçar.' });
      console.log(`[demonstração] ${eu.email} pediu para recomeçar`);
      // a resposta sai antes: recomeçar fecha este app. #586: antes de fechar, o aviso a quem está dentro
      res.on('finish', () => void avisarQueRecomeca(eu).then(() => demo.recomecar()).catch((e) => console.error('[demonstração] o recomeçar falhou:', e)));
      return json(res, 202, { ok: true });
    }
    if (caminho === '/api/entrar' || caminho === '/api/sair') return rotaDoAcessoLocal(req, res, caminho, eu);
    // o "ver como" do Administrador (#276, src/modelo/verComo.ts): com o cabeçalho, o pedido vale com as permissões que
    // ele tem e o papel visto também tem, nunca uma a mais; a resposta e a ação são as do papel visto. Só o Administrador
    // (pelo papel) pede; o /api/eu sempre responde com as de verdade (o navegador nunca perde as dele ao sair)
    if (caminho !== '/api/eu') {
      const recusa = comOVerComo(eu, req.headers[CABECALHO_DO_VER_COMO]);
      if (recusa) return json(res, recusa.status, { erro: recusa.erro });
    }
    // #643: quem não administra não lê nome de variável no erro nem no aviso da resposta
    res.semVariaveis = !eu || !pode(eu, 'configuracao');
    if (caminho === '/api/eu') {
      if (eu) {
        // quem entra passa a constar na lista de pessoas com quem se pode compartilhar
        q.verUsuario.run(eu.email, eu.nome, new Date().toISOString());
        const tour = { revisao: q.tourDe.get(eu.email)?.tour_revisao_em ?? null };
        const toursDasTelas = toursDasTelasDe(eu.email);
        // as praças vão junto: o navegador reconhece a praça da claquete com elas (sem os ids do Trello)
        // admin: o menu do perfil mostra a Configuração (só para administradores: a chave-mestra ou o salvo na tela);
        // novidades: quantas há no quadro (o pontinho no menu), da última verificação, sem ir ao Trello
        // o papel e as permissões (#203): o navegador esconde o que a pessoa não pode; sem "ver", a tela de espera.
        // admin (a Configuração) e coordenacao (montar a pauta) ficam pelos navegadores abertos de antes
        const admin = pode(eu, 'configuracao');
        // novidades: o pontinho do menu do perfil (as da produção da arte e quem espera um papel)
        const novidades = admin ? estadoDasPessoas(eu, pessoas.guardada()).novidades.length + papeis.esperando() : undefined;
        // as áreas de trabalho (#101), pelas permissões do papel; a de entrada e as preferências
        const dela = pode(eu, 'ver') ? daPessoa(eu) : { areas: [], area: 'designer', preferencias: {} };
        // os papéis do "ver como" (#276), só para o Administrador: cada um com tudo o que pode, para o seletor
        const verComo = eu.papel?.id === ADMIN ? { papeisParaVer: papeisParaVer(papeis.papeis()) } : {};
        // minhasPracas: as praças da pessoa (#203, null é todas); `pracas` são as da Configuração
        return json(res, 200, { ...eu, versao: mudancas.versao(), minhasPracas: eu.pracas ?? null, trello: trello.ligado, conectores: conectoresDe(env), filmes: filmes.ligado, tour, toursDasTelas, pracas: pode(eu, 'ver') ? pracasParaONavegador(pracas) : [], codigosDeVersao: codigosDaConfiguracao(env), admin, coordenacao: pode(eu, 'pauta'), ...(admin ? { novidades } : {}), ...verComo, ...dela, ...(acessoDaDemo ? { demo: await acessoDaDemo.estado(req) } : {}) });
      }
      // sem login: o navegador pode se apresentar com o perfil local, se o modo de teste permitir; senão, a tela de
      // entrar da rede local (#213). Quem trouxe um JWT do Access que não conferiu fica com o aviso de sempre
      if (acessoDaDemo) return json(res, 200, { email: null, perfilLocal: false, entrar: false, demo: await acessoDaDemo.estado(req) });
      const perfilLocal = teste && env.PERFIL_LOCAL === '1';
      return json(res, 200, { email: null, perfilLocal, entrar: !perfilLocal && !req.headers['cf-access-jwt-assertion'] });
    }
    if (caminho === '/api/diagnostico/navegador' && req.method === 'POST') {
      // o navegador conta o que tinha quando um roteiro chegou sem atração (os últimos 10 ficam no diagnóstico)
      const corpo = (await lerCorpo(req).catch(() => ({}))) ?? {};
      relatosDoNavegador.unshift({ em: new Date().toISOString(), quem: eu?.email ?? null, ...Object.fromEntries(Object.entries(corpo ?? {}).slice(0, 12).map(([k, v]) => [k, String(v).slice(0, 300)])) });
      relatosDoNavegador.length = Math.min(relatosDoNavegador.length, 10);
      return json(res, 200, { ok: true });
    }
    if (caminho === '/api/diagnostico') {
      // para conferir de fora, direto no navegador (o domínio já fica atrás do Cloudflare Access; aqui não há
      // segredo, só contagens e nomes de tabela): a versão no ar, a lista de atrações e a busca de uma claquete
      const claquete = (new URL(req.url, 'http://x').searchParams.get('claquete') ?? 'CHEF(MANUT) C').slice(0, 200);
      // &renovar=1: lê o Teable agora, sem o cache (para descartar uma lista velha guardada)
      const voc = new URL(req.url, 'http://x').searchParams.get('renovar') ? await vocabulario.renovar() : await vocabulario.ler();
      // a mesma regra do navegador: a key no começo da claquete (sem acento, pontuação vira espaço)
      const normal = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const n = normal(claquete);
      const naLista = (voc.programas ?? [])
        .filter((p) => (p.chaves ?? []).some((c) => n === normal(c) || n.startsWith(normal(c) + ' ')))
        .map((p) => ({ nome: p.nome, chaves: p.chaves }));
      let compilado = null;
      try {
        compilado = estaticos ? (await import('node:fs')).statSync(join(estaticos, 'index.html')).mtime.toISOString() : null;
      } catch {}
      return json(res, 200, {
        compilado,
        login: await diagnosticarLogin(req, env, { teste, sessoes }),
        vocabulario: vocabulario.estado?.() ?? null,
        // o que o navegador acharia com a lista que recebe (vazio aqui = a lista não tem a key desta claquete)
        naListaDoNavegador: naLista,
        relatosDoNavegador,
        exemplo: (voc.programas ?? []).filter((p) => /chef|eliana/i.test(p.nome)).map((p) => ({ nome: p.nome, chaves: p.chaves })),
        atracao: trello.diagnosticarAtracao ? await trello.diagnosticarAtracao(claquete) : null,
        postgres: { esquema: env.TEABLE_PG_ESQUEMA || '', atracoes: tabelaNoPg(env, 'atracoes'), url: env.TEABLE_PG_URL ? 'configurada' : 'faltando' },
      });
    }
    if (!eu) return json(res, 401, { erro: 'Entre com a sua conta para ver os roteiros.' });
    // o Convidado (#203) não vê nada: toda rota que não é pública recusa
    if (!pode(eu, 'ver')) return json(res, 403, RECUSA_DO_CONVIDADO);

    if (caminho === '/api/conferencia') {
      // ponta a ponta no ambiente de verdade, depois de cada deploy: só lê, nada é criado nem alterado
      const itens = [];
      itens.push({ item: 'Login (Cloudflare Access)', ok: eu.origem === 'acesso', detalhe: `${eu.email} (${eu.origem})` });
      const voc = await vocabulario.renovar?.().catch(() => null) ?? (await vocabulario.ler());
      const ev = vocabulario.estado?.() ?? {};
      itens.push({ item: 'Atrações e keys', ok: (voc.programas?.length ?? 0) > 0 && ev.origem !== 'cópia local antiga', detalhe: `${voc.programas?.length ?? 0} atrações (${ev.comKeys ?? '?'} com key), pelo ${ev.origem || 'cache'}${ev.erroPg ? ` · erro no Postgres: ${ev.erroPg}` : ''}${ev.erroApi ? ` · erro na API: ${ev.erroApi}` : ''}` });
      itens.push({ item: 'Redatores e editores', ok: (voc.redatores?.length ?? 0) > 0 && (voc.editores?.length ?? 0) > 0, detalhe: `${voc.redatores?.length ?? 0} redatores, ${voc.editores?.length ?? 0} editores` });
      // a API do Teable: o token lê cada tabela em que o app grava
      const base = (env.TEABLE_URL || '').replace(/\/+$/, '');
      for (const [nome, id] of Object.entries({ TEABLE_CADASTRO: env.TEABLE_CADASTRO, TEABLE_ATRACOES: env.TEABLE_ATRACOES, TEABLE_REDATORES: env.TEABLE_REDATORES, TEABLE_KEY_REDATORES: env.TEABLE_KEY_REDATORES, TEABLE_EDITORES: env.TEABLE_EDITORES, TEABLE_KEY_EDITORES: env.TEABLE_KEY_EDITORES, TEABLE_ARTE_PRODUCAO: env.TEABLE_ARTE_PRODUCAO, TEABLE_ACERVO: env.TEABLE_ACERVO, TEABLE_PAUTA: env.TEABLE_PAUTA })) {
        if (!id) {
          itens.push({ item: `API do Teable: ${nome}`, ok: nome === 'TEABLE_PAUTA', detalhe: 'não configurada' });
          continue;
        }
        try {
          const r = await fetch(`${base}/api/table/${encodeURIComponent(id)}/field`, { headers: { authorization: `Bearer ${env.TEABLE_TOKEN}` }, signal: AbortSignal.timeout(8000) });
          itens.push({ item: `API do Teable: ${nome}`, ok: r.ok, detalhe: r.ok ? `${(await r.json()).length} campos` : `respondeu ${r.status}${r.status === 401 || r.status === 403 ? ' (o token não tem acesso a esta tabela)' : ''}` });
        } catch (e) {
          itens.push({ item: `API do Teable: ${nome}`, ok: false, detalhe: e instanceof Error ? e.message : String(e) });
        }
      }
      itens.push({ item: 'Acervo de artes', ok: acervo.ligado && acervo.grava, detalhe: acervo.ligado ? (acervo.grava ? 'lê e grava' : 'só lê (falta TEABLE_ACERVO)') : 'desligado (falta a tabela ARTES_acervo na base do Teable)' });
      if (trello.conferir) itens.push(...(await trello.conferir()));
      // o reconhecimento de atração com dados reais: a mesma regra do navegador (key no começo; senão, o nome no meio)
      if (trello.ultimasClaquetes) {
        try {
          const achar = (claquete) => atracaoPelaClaquete(claquete, voc.programas ?? [], pracas);
          const casos = await trello.ultimasClaquetes(500);
          const errados = casos.map((c) => ({ ...c, achou: achar(c.claquete) })).filter((c) => c.achou !== c.atracao);
          const pct = casos.length ? Math.round((100 * (casos.length - errados.length)) / casos.length) : 0;
          itens.push({ item: 'Reconhecimento de atração (últimas claquetes reais)', ok: casos.length > 0 && pct >= 90, detalhe: `${casos.length - errados.length} de ${casos.length} iguais ao Teable (${pct}%)`, diferentes: errados.slice(0, 25).map((c) => `${c.claquete} → ${c.achou || 'nada'} (Teable: ${c.atracao})`) });
        } catch (e) {
          itens.push({ item: 'Reconhecimento de atração (últimas claquetes reais)', ok: false, detalhe: e instanceof Error ? e.message : String(e) });
        }
      }
      const falhas = itens.filter((i) => !i.ok).length;
      return json(res, 200, { resumo: falhas ? `${falhas} de ${itens.length} itens com problema` : `tudo certo (${itens.length} itens)`, quando: new Date().toISOString(), itens });
    }
    // quem está com cada roteiro aberto agora (as salas de edição simultânea desta instância, como o "no-roteiro" da
    // fila): o editor consulta na hora de escolher o próximo, para não mandar a pessoa para o roteiro de um colega
    if (caminho === '/api/no-roteiro') {
      const salasAbertas = [...salas.keys()].map((id) => [id, quemNoRoteiro(id)]).filter(([id, pessoas]) => pessoas.length && acesso(id, eu).ler);
      return json(res, 200, Object.fromEntries(salasAbertas));
    }
    if (caminho === '/api/usuarios') return json(res, 200, q.usuarios.all(eu.email));
    if (caminho === '/api/cores') return json(res, 200, q.cores.all());
    if (caminho === '/api/apelidos') {
      // o apelido da Claquete (#120, ADR 0015): qualquer pessoa logada lê; quem revisa dá, troca e tira o apelido ("voltar
      // ao original", o apelido vazio) e as versões à mão (#152, as vazias voltam ao valor inicial); o que não vem no
      // pedido fica como está. O alvo é o roteiro (que a pessoa lê) ou a Produção: os dois dão o id da Claquete deles.
      // A claquete pelo nome não é alvo: a linha da pauta sem Produção não tem apelido
      const lidos = () => claquetes.todos((id) => acesso(id, eu).ler);
      if (req.method === 'GET') return json(res, 200, lidos());
      if (req.method !== 'PUT') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'revisar')) return json(res, 403, { erro: 'Quem não revisa roteiros não dá o apelido.' });
      const corpo = (await lerCorpo(req).catch(() => null)) ?? {};
      let claquete;
      if (typeof corpo.roteiro === 'string') {
        const { linha, ler } = ID_VALIDO.test(corpo.roteiro) ? acesso(corpo.roteiro, eu) : { linha: null, ler: false };
        if (!linha || !ler) return json(res, 404, { erro: 'Roteiro não encontrado.' });
        claquete = claquetes.claqueteDoRoteiro(corpo.roteiro);
      } else if (typeof corpo.producao === 'string') {
        claquete = claquetes.claqueteDaProducao(corpo.producao.slice(0, 100));
        if (claquete === null) return json(res, 404, { erro: 'Produção não encontrada.' });
      } else return json(res, 400, { erro: 'Falta o roteiro ou a Produção.' });
      const recusa = claquetes.gravar(claquete, { apelido: corpo.apelido, versoes: corpo.versoes }, eu);
      if (recusa) return json(res, 400, { erro: recusa });
      // os colegas com a fila aberta passam a ver o apelido na hora
      void cache.publicar(FILA, { tipo: 'apelido', por: eu.email }).catch(() => {});
      return json(res, 200, lidos());
    }
    if (caminho === '/api/eu/cor') {
      if (req.method !== 'PUT') return json(res, 405, { erro: 'Método não permitido.' });
      const cor = String((await lerCorpo(req))?.cor ?? '').toLowerCase();
      if (cor && !/^#[0-9a-f]{6}$/.test(cor)) return json(res, 400, { erro: 'Cor inválida.' });
      q.verUsuario.run(eu.email, eu.nome, new Date().toISOString());
      q.mudarCor.run(cor || null, eu.email);
      // os colegas com a fila aberta passam a ver a cor nova na hora
      void cache.publicar(FILA, { tipo: 'cor', por: eu.email, cor }).catch(() => {});
      return json(res, 200, { ok: true, cor });
    }
    if (caminho === '/api/eu/preferencias') {
      // as preferências da pessoa (#101), uma chave por vez ou várias: { area: 'redator' } ou a exibição de uma área dos
      // roteiros (#103): { 'exibicao.redator': 'quadro' }, ou a visão e os arranjos da Pauta (#98), que é de
      // todo mundo: { 'pauta.visao': 'dia' }, ou as praças desligadas nas Produções (#607), também de todo mundo:
      // { 'producoes.pracasDesligadas': ['RJ'] },
      // a forma de ver a agenda de filmes (#169): { 'filmes.agenda': 'sessao' }, e a lista das artes recolhida ao lado do
      // texto: { 'artes.recolhida': true }.
      // Cada chave é conferida aqui; uma ruim recusa o pedido inteiro
      if (req.method !== 'PUT') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req).catch(() => null)) ?? {};
      const entradas = Object.entries(typeof corpo === 'object' && !Array.isArray(corpo) ? corpo : {});
      if (!entradas.length) return json(res, 400, { erro: 'Nenhuma preferência para guardar.' });
      const minhas = daPessoa(eu).areas;
      for (const [recebida, valor] of entradas) {
        // os blocos por praça das Produções, que saíram: a aba aberta antes da troca ainda manda as escolhas deles
        if (CHAVES_DOS_BLOCOS_POR_PRACA.has(recebida)) continue;
        // as das Produções da edição ('producoes.edicao.*') têm o formato das da arte
        const chave = chaveQueValida(recebida);
        if (ehChaveDaPauta(chave)) {
          const recusa = recusaDaPreferenciaDaPauta(chave, valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DO_CODIGO_DAS_VERSOES) {
          // "Mostrar o código das versões" (#152), de todo mundo, para o PROMeiro todo
          const recusa = recusaDoCodigoDasVersoes(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DA_AGENDA_DE_FILMES) {
          // a forma de ver a agenda de filmes (#169), de todo mundo: { 'filmes.agenda': 'data' | 'sessao' }
          const recusa = recusaDaFormaDaAgenda(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DOS_GRUPOS_RECOLHIDOS) {
          // os grupos recolhidos do banco em grade (#514), de todo mundo: { 'banco.recolhidos': { filmes: [...], atracoes: [...] } }
          const recusa = recusaDosGruposRecolhidos(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DA_COLUNA) {
          // a coluna das páginas da Configuração recolhida (#218): { 'configuracao.recolhida': true | false }
          const recusa = recusaDaColuna(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DA_LISTA_DE_ARTES) {
          // a lista das artes ao lado do texto recolhida (a da folha de escrita e a da revisão), de todo mundo:
          // { 'artes.recolhida': true | false }
          const recusa = recusaDaListaDeArtes(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DOS_FILTROS) {
          // os filtros "sem designer" e "meus cards" da tela de produções (#217), de todo mundo:
          // { 'producoes.filtros': { semDesigner, meus } }
          const recusa = recusaDosFiltros(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DAS_SECOES) {
          // as seções do card aberto universal que a pessoa abriu ou fechou (#233), por função:
          // { 'card.secoes': { designer: { artes: false }, editor: { tempo: true } } }
          const recusa = recusaDasSecoesDoCard(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DO_GANTT) {
          // a escala e o agrupamento do Gantt da campanha (#256), de todo mundo:
          // { 'campanha.gantt': { escala: dia | semana, agrupamento: praca | atracao | pessoa } }
          const recusa = recusaDoGantt(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DO_AGRUPAMENTO_DO_TEMPO) {
          // o agrupamento da linha do tempo (#403), de todo mundo: { 'card.tempo.agrupar': etapa | data }
          const recusa = recusaDoAgrupamentoDoTempo(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DO_TEMPO_DA_REVISAO) {
          // a linha do tempo da lateral da revisão aberta (#414), de todo mundo: { 'revisao.tempo.aberta': true | false }
          const recusa = recusaDoTempoDaRevisao(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DA_FOLHA) {
          // a folha do editor do roteiro (#257), de todo mundo: { 'roteiro.folha': unica | a4 }
          const recusa = recusaDaFolha(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DA_TEXTURA) {
          // a textura do papel (#262), de todo mundo, no perfil: { 'papel.textura': com | sem }
          const recusa = recusaDaTextura(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DO_ESTILO) {
          // o tema visual (#265), de todo mundo, no perfil: { 'tema.estilo': classico | gradientes | careta | retro | cyber }
          const recusa = recusaDoEstilo(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DA_VISAO) {
          // a visão da tela de produções (#223), de todo mundo: { 'producoes.visao': { visao, layout } }
          const recusa = recusaDaVisao(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DOS_DIAS_DA_AGENDA) {
          // a chave antiga dos dias da Agenda abertos ou fechados (#413), que a tela de agora (#455, as colunas) não usa:
          // a aba aberta antes da troca ainda a manda
          const recusa = recusaDosDiasDaAgenda(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DAS_COLUNAS_RECOLHIDAS) {
          // as colunas do quadro recolhidas ou abertas pela pessoa: { 'producoes.colunasRecolhidas': { 'promeiro:pracas/entregue': false } }
          const recusa = recusaDasColunasRecolhidas(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DO_QUADRO || chave === CHAVE_DA_ORDEM_DOS_CARDS) {
          // o quadro das Produções (#520), por pessoa: a opção das colunas, o subgrupo, a ordem dos conjuntos e as etapas
          // automáticas desligadas; e a ordem livre dos cards de cada coluna
          const recusa = chave === CHAVE_DO_QUADRO ? recusaDoQuadro(valor) : recusaDaOrdemDosCards(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        if (chave === CHAVE_DA_ORDEM || chave === CHAVE_DAS_PRACAS_DESLIGADAS) {
          // a ordem das praças arrumada arrastando os blocos de antes (#159) e as praças desligadas no filtro da Dock (#607): a
          // lista das siglas
          const recusa = chave === CHAVE_DA_ORDEM ? recusaDaOrdem(valor) : recusaDasPracasDesligadas(valor);
          if (recusa) return json(res, 400, { erro: recusa });
          continue;
        }
        const daExibicao = areaDaChaveDeExibicao(chave);
        if (daExibicao) {
          if (!ehExibicao(valor)) return json(res, 400, { erro: 'Exibição desconhecida: escolha por dia, quadro ou por estado.' });
          // como a área: a exibição da área que a pessoa não tem não é guardada
          if (!minhas.includes(daExibicao)) return json(res, 400, { erro: `Você não tem a área ${daExibicao}.` });
          continue;
        }
        if (chave !== 'area') return json(res, 400, { erro: `Preferência desconhecida: ${chave}.` });
        if (!ehArea(valor)) return json(res, 400, { erro: 'Área desconhecida.' });
        if (!minhas.includes(valor)) return json(res, 400, { erro: `Você não tem a área ${valor}.` });
      }
      q.verUsuario.run(eu.email, eu.nome, new Date().toISOString());
      for (const [chave, valor] of entradas) if (!CHAVES_DOS_BLOCOS_POR_PRACA.has(chave)) preferencias.gravar(eu.email, chave, valor);
      return json(res, 200, { ok: true, preferencias: preferencias.ler(eu.email) });
    }
    const daAprovacao = /^\/api\/roteiros-escritos\/([^/]+)\/aprovacao$/.exec(caminho);
    if (daAprovacao) return rotaDaAprovacao(req, res, eu, daAprovacao[1]);
    const doEnviar = /^\/api\/roteiros-escritos\/([^/]+)\/(enviar|envios|ultimo-envio)$/.exec(caminho);
    if (doEnviar?.[2] === 'ultimo-envio') return rotaDoUltimoEnvio(req, res, eu, doEnviar[1]);
    const dosTrechos = /^\/api\/roteiros-escritos\/([^/]+)\/decupagem$/.exec(caminho);
    if (dosTrechos) return rotaDosTrechos(req, res, eu, dosTrechos[1]);
    if (doEnviar) return rotaDoEnviar(req, res, eu, doEnviar[1], doEnviar[2]);
    // o título da folha é a claquete (#460): as claquetes que já existem, para o autocompletar e o "a partir do último"
    if (caminho === '/api/claquetes-do-titulo' && req.method === 'GET') return json(res, 200, { claquetes: claquetesDoTitulo.ler(eu.email, leDaLinha(eu)) });
    if (caminho === '/api/roteiros-escritos') {
      // os Roteiros escritos no PROMeiro (#189): GET, os que a pessoa lê (a lista de "Roteiros", com as abas); POST
      // { id?, titulo?, meta? }, o Novo roteiro, que nasce sendo escrito, visível para a equipe e com a pessoa de redatora
      // (a meta: a da etapa da claquete, só os campos de fora). Aberto
      // de um arquivo ou colado (#195), também { doc, meta, origem, nArtes }: o texto já lido no navegador, com os tipos
      // e as artes, e da meta só os campos de fora (metaDeFora)
      // quem começa é quem tem "escrever roteiros" (#203); o nome do cadastro de redator, quando há, vai de redator
      const eRedator = await areas.quemE(eu.email, cadastros);
      const comecar = pode(eu, 'escrever');
      if (req.method === 'GET') return json(res, 200, { podeComecar: comecar, roteiros: resumosPara(eu, { escritos: true }) });
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      if (!comecar) return json(res, 403, { erro: 'Quem começa um roteiro é quem tem a permissão de escrever roteiros.' });
      const corpo = (await lerCorpo(req)) ?? {};
      // a folha aberta antes de o roteiro nascer é de quem a começou: com outra pessoa na sessão, espera a dona voltar
      if (typeof corpo.de === 'string' && corpo.de.toLowerCase() !== eu.email.toLowerCase()) return json(res, 403, { erro: `Quem começou este roteiro foi ${corpo.de}. Entre de novo com esse e-mail para salvar.` });
      const id = typeof corpo.id === 'string' && corpo.id ? corpo.id : randomUUID();
      if (!ID_VALIDO.test(id) || id.startsWith(PREFIXO_DO_TOUR)) return json(res, 400, { erro: 'Identificador inválido.' });
      if (q.um.get(id) || q.lapide.get(id)) return json(res, 409, { erro: 'Esse roteiro já existe.' });
      const agora = new Date().toISOString();
      const deFora = corpo.doc !== undefined;
      if (deFora && (corpo.doc?.type !== 'doc' || !Array.isArray(corpo.doc.content) || !corpo.doc.content.length)) return json(res, 400, { erro: 'Roteiro inválido.' });
      // a meta: a lida do arquivo (de fora) ou a da etapa da claquete do app de mesa (a atração, a praça, a data, a
      // duração e a classificação); nos dois, só os campos de fora (metaDeFora)
      const meta = metaDoNovo(tituloLimpo(corpo.titulo), eRedator.redator?.nome ?? eu.nome, corpo.meta);
      const doc = deFora ? corpo.doc : { type: 'doc', content: [{ type: 'paragraph' }] };
      const origem = deFora && typeof corpo.origem === 'string' && corpo.origem.trim() ? corpo.origem.trim().slice(0, 255) : null;
      const nArtes = deFora && Number.isInteger(corpo.nArtes) && corpo.nArtes >= 0 ? corpo.nArtes : 0;
      q.inserirEscrito.run(id, eu.email, eu.nome, JSON.stringify(meta), JSON.stringify(doc), nArtes, origem, agora, agora);
      versionar(id, eu, JSON.stringify(meta), JSON.stringify(doc), deFora ? (origem ? 'começou do arquivo' : 'começou do colado') : 'começou', agora);
      console.log(`[roteiros] ${eu.email} começou o roteiro ${id}${deFora ? (origem ? ' de um arquivo' : ' de um texto colado') : ''}`);
      // a folha da etapa da claquete já está aberta com a sala dela: quem abre o roteiro agora entra no mesmo documento
      if (!deFora && typeof corpo.sala === 'string') preencherComAEntrega(id, eu, '', Buffer.from(corpo.sala, 'base64'));
      return json(res, 201, { ...paraFora(q.um.get(id), eu), podeEditar: true });
    }
    if (caminho === '/api/meus-roteiros') {
      // "meus roteiros" do Redator e do Editor (#101): os roteiros guardados no PROMeiro em que a pessoa é o redator
      // ou o editor, pelo nome do cadastro ligado ao e-mail dela. Nada é lido do Trello
      const area = new URL(req.url, 'http://x').searchParams.get('area');
      if (!ehAreaDosRoteiros(area)) return json(res, 400, { erro: 'Escolha a área: redator ou editor.' });
      // quem lê os roteiros de todos (#105, e a equipe de arte) pede "de=todos" ou "de=<nome>"; para os outros, recusado
      const de = new URL(req.url, 'http://x').searchParams.get('de');
      if (de !== null && !leOsRoteirosDeTodos(eu)) return json(res, 403, { erro: 'Só quem vê os roteiros de todos pede "de todos".' });
      return json(res, 200, await meusRoteirosDaArea(eu, area, de));
    }
    if (caminho === '/api/eu/tour') {
      // a pessoa viu o tour da revisão: o convite não aparece mais, em nenhum navegador
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const agora = new Date().toISOString();
      q.verUsuario.run(eu.email, eu.nome, agora);
      // o tour de uma tela (#434), `{ tela }` ou `{ telas }`: entra na lista da pessoa, e o da revisão fica como está
      const corpo = (await lerCorpo(req).catch(() => null)) ?? {};
      if (corpo.tela !== undefined || corpo.telas !== undefined) {
        const novas = corpo.telas !== undefined ? corpo.telas : [corpo.tela];
        if (!Array.isArray(novas) || !novas.length || novas.length > 40 || !novas.every((t) => typeof t === 'string' && TELA_DO_TOUR.test(t))) return json(res, 400, { erro: 'Tela do tour inválida.' });
        if (demo) return json(res, 200, { ok: true, toursDasTelas: [] });
        const vistas = [...new Set([...toursDasTelasDe(eu.email), ...novas])];
        q.viuToursDasTelas.run(JSON.stringify(vistas), eu.email);
        return json(res, 200, { ok: true, toursDasTelas: vistas });
      }
      q.viuTour.run(agora, eu.email);
      return json(res, 200, { ok: true, tour: { revisao: agora } });
    }
    if (caminho === '/api/vocabulario') return json(res, 200, await vocabulario.ler());
    if (caminho === '/api/producao/pdf') {
      // o PDF anexado ao card que já está na produção da arte (baixado do Trello só quando alguém compara)
      const claquete = (new URL(req.url, 'http://x').searchParams.get('claquete') ?? '').slice(0, 200);
      try {
        const pdf = await trello.pdfDaProducao(claquete);
        if (!pdf) return json(res, 404, { erro: 'O card não tem o roteiro em PDF.' });
        res.writeHead(200, { 'content-type': 'application/pdf', 'content-length': pdf.dados.length, 'cache-control': 'private, max-age=300' });
        return res.end(pdf.dados);
      } catch (e) {
        console.warn(`[producao] PDF: ${e instanceof Error ? e.message : e}`);
        return json(res, 422, { erro: 'Não consegui baixar o PDF do card.' });
      }
    }
    if (caminho === '/api/atracao') {
      // a atração pela claquete, direto das keys do Teable: para quando a lista do navegador não reconhece
      const claquete = (new URL(req.url, 'http://x').searchParams.get('claquete') ?? '').slice(0, 200);
      return json(res, 200, { atracao: claquete && trello.atracaoDaClaquete ? await trello.atracaoDaClaquete(claquete) : '' });
    }
    if (caminho === '/api/producao') {
      // a claquete já está na produção da arte? (para perguntar se o roteiro novo é uma v2)
      const claquete = (new URL(req.url, 'http://x').searchParams.get('claquete') ?? '').slice(0, 200);
      return json(res, 200, await trello.naProducao(claquete).catch((e) => (console.warn(`[producao] ${e instanceof Error ? e.message : e}`), null)));
    }
    if (caminho === '/api/redator-provavel') {
      // o roteiro chegou sem redator: quem escreveu as últimas claquetes da atração, na mesma praça (a sugestão do
      // histórico). Sem o Postgres do Teable, vazio: o app segue com a sugestão do texto, se houver
      const busca = new URL(req.url, 'http://x').searchParams;
      const atracao = (busca.get('atracao') ?? '').slice(0, 200);
      const praca = (busca.get('praca') ?? '').slice(0, 20);
      return json(res, 200, { redator: await redatorProvavel.provavel(atracao, praca) });
    }
    if (caminho === '/api/acervo') {
      // as artes que a atração já tem prontas (as do acervo), para marcar na revisão; numa sessão, as do filme do dia
      const busca = new URL(req.url, 'http://x').searchParams;
      const atracao = (busca.get('atracao') ?? '').slice(0, 200);
      const data = (busca.get('data') ?? '').slice(0, 10);
      if (!acervo.ligado) return json(res, 200, { ligado: false, artes: [] });
      return json(res, 200, { ligado: true, podeZerar: pode(eu, 'acervo'), artes: await acervo.paraRevisao(atracao, data).catch((e) => (console.warn(`[acervo] ${e instanceof Error ? e.message : e}`), [])) });
    }
    if (caminho === '/api/acervo/totais') {
      // a lista de atrações nos Cadastros: quantas artes cada uma tem no acervo
      if (!acervo.ligado) return json(res, 200, { ligado: false, totais: {} });
      try {
        return json(res, 200, { ligado: true, totais: await acervo.totais() });
      } catch (e) {
        return json(res, 502, { erro: `Não consegui ler o acervo: ${e instanceof Error ? e.message : e}` });
      }
    }
    if (caminho === '/api/acervo/atracao') {
      // a ficha da atração nos Cadastros: o acervo dela linha a linha, com o total e a contagem por tipo (só consulta)
      const atracao = (new URL(req.url, 'http://x').searchParams.get('atracao') ?? '').slice(0, 200);
      if (!acervo.ligado) return json(res, 200, { ligado: false, acervo: 'proprio', podeZerar: false, total: 0, porTipo: [], artes: [] });
      try {
        return json(res, 200, { ligado: true, podeZerar: pode(eu, 'acervo'), ...(await acervo.fichaDa(atracao)) });
      } catch (e) {
        return json(res, 502, { erro: `Não consegui ler o acervo: ${e instanceof Error ? e.message : e}` });
      }
    }
    if (caminho === '/api/acervo/importar/previa' || caminho === '/api/acervo/importar') {
      // a importação do acervo por CSV (ADR 0005): a prévia classifica, o gravar grava o que a conferência decidiu.
      // Só administradores (CADASTRO_ADMINS) e só atração de acervo próprio.
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'acervo')) return json(res, 403, { erro: 'Quem não tem a permissão do acervo não importa o acervo.' });
      if (!acervo.ligado || !acervo.grava) return json(res, 503, { erro: 'O acervo de artes não está configurado para gravar. Fale com o administrador.' });
      const corpo = (await lerCorpo(req, LIMITE_CORPO, 'CSV')) ?? {};
      const atracao = typeof corpo.atracao === 'string' ? corpo.atracao.trim().slice(0, 200) : '';
      if (!atracao) return json(res, 400, { erro: 'Qual atração?' });
      try {
        const qual = await acervo.acervoDe(atracao);
        if (qual !== 'proprio') return json(res, 422, { erro: `${atracao} não tem acervo próprio: a importação é só para atração de acervo próprio.` });
        if (typeof corpo.csv !== 'string' || !corpo.csv.trim()) return json(res, 400, { erro: 'O CSV veio vazio.' });
        if (caminho === '/api/acervo/importar/previa') {
          const arquivo = typeof corpo.arquivo === 'string' ? corpo.arquivo.slice(0, 200) : '';
          // os avisos (#62): a pasta de output e o já importado, pelo histórico desta atração
          return json(res, 200, { atracao, arquivo, ...(await acervo.previaDaImportacao(atracao, corpo.csv, regrasDaAtracao.daAtracao(atracao), { arquivo, historico: importacoes.historicoDe(atracao) })) });
        }
        // o gravar recebe o mesmo CSV e as escolhas da conferência, e classifica de novo contra o acervo relido; o
        // registro de cada passo vai para o histórico (#61), para desfazer e para retomar se parar no meio. O CSV de
        // fora da pasta de output da atração só grava com confirmouAtracao (#62)
        const arquivo = String(corpo.arquivo ?? '').slice(0, 200) || 'CSV';
        const id = randomUUID();
        const quem = { atracao, por: eu, arquivo, em: new Date().toISOString() };
        const anotar = (registro) => importacoes.anotar(id, quem, registro);
        // "lembrar as decisões nas próximas desta atração" (#63): só com a opção marcada
        const escolhas = escolhasDoPedido(corpo.escolhas);
        let lembradas = 0;
        const lembrar =
          corpo.lembrar === true
            ? (linhas) => {
                lembradas = regrasDaAtracao.lembrar(atracao, regrasDasDecisoes({ linhas, escolhas }), eu.nome);
              }
            : undefined;
        try {
          const { registro, ...feito } = await acervo.gravarImportacao(atracao, corpo.csv, escolhas, { anotar, regras: regrasDaAtracao.daAtracao(atracao), lembrar, confirmouAtracao: corpo.confirmouAtracao === true });
          console.log(
            `[acervo] ${eu.email} importou ${arquivo} em ${atracao}: ${feito.novas} novas, ${feito.ganharamTipo} ganharam o tipo, ${feito.renomeadas.length} renomeadas (${feito.antes} → ${feito.depois})`,
          );
          return json(res, 200, { ...feito, importacao: registro ? id : null, lembradas });
        } catch (e) {
          if (!e?.interrompida) throw e;
          console.warn(`[acervo] a importação de ${arquivo} em ${atracao} parou no meio: ${e.message}`);
          return json(res, 502, { erro: e.message, importacao: id });
        }
      } catch (e) {
        if (e?.status === 422) return json(res, 422, { erro: e.message });
        return json(res, 502, { erro: `Não consegui ${caminho.endsWith('previa') ? 'ler o acervo' : 'gravar no acervo'}: ${e instanceof Error ? e.message : e}` });
      }
    }
    if (caminho === '/api/acervo/regras' || caminho === '/api/acervo/regras/apagar') {
      // as regras desta atração (#63): as decisões lembradas, para ver e apagar a lembrada errada. Só administradores.
      if (!pode(eu, 'acervo')) return json(res, 403, { erro: 'Quem não tem a permissão do acervo não vê nem apaga as regras da atração.' });
      if (caminho === '/api/acervo/regras') {
        if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
        const atracao = (new URL(req.url, 'http://x').searchParams.get('atracao') ?? '').trim().slice(0, 200);
        return json(res, 200, { regras: atracao ? regrasDaAtracao.lista(atracao) : [] });
      }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req)) ?? {};
      const apagada = Number.isInteger(corpo.id) ? regrasDaAtracao.apagar(corpo.id) : null;
      if (!apagada) return json(res, 404, { erro: 'Essa regra não está mais na atração.' });
      console.log(`[acervo] ${eu.email} apagou a regra de ${apagada.atracao}: ${apagada.motivo}`);
      return json(res, 200, { apagada: corpo.id });
    }
    if (caminho === '/api/acervo/importacoes' && req.method === 'GET') {
      // o histórico das importações da atração (a ficha): quando, o arquivo, quem e +N; todos veem, só administradores
      // desfazem e retomam
      const atracao = (new URL(req.url, 'http://x').searchParams.get('atracao') ?? '').slice(0, 200);
      return json(res, 200, { importacoes: atracao ? importacoes.lista(atracao, { admin: pode(eu, 'acervo') }) : [] });
    }
    if (caminho === '/api/acervo/importacoes/desfazer' || caminho === '/api/acervo/importacoes/retomar') {
      // desfazer (apaga as criadas, devolve o tipo e o nome antigos; a linha mexida depois não volta) ou retomar a
      // gravação interrompida, por 7 dias. Só administradores.
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const desfazer = caminho.endsWith('desfazer');
      if (!pode(eu, 'acervo')) return json(res, 403, { erro: `Quem não tem a permissão do acervo não ${desfazer ? 'desfaz' : 'retoma'} a importação.` });
      if (!acervo.ligado || !acervo.grava) return json(res, 503, { erro: 'O acervo de artes não está configurado para gravar. Fale com o administrador.' });
      const corpo = (await lerCorpo(req)) ?? {};
      const linha = typeof corpo.id === 'string' ? importacoes.uma(corpo.id) : null;
      if (!linha) return json(res, 404, { erro: 'Essa importação não está no histórico.' });
      const estado = importacoes.estado(linha);
      if (estado === 'desfeita') return json(res, 409, { erro: 'Essa importação já foi desfeita.' });
      if (!desfazer && estado !== 'interrompida') return json(res, 409, { erro: 'Essa importação já foi gravada inteira.' });
      if (!importacoes.noPrazo(linha)) return json(res, 422, { erro: `Passou o prazo: a importação só pode ser ${desfazer ? 'desfeita' : 'retomada'} até 7 dias depois.` });
      if (mexendoNaImportacao.has(linha.id)) return json(res, 409, { erro: 'Essa importação já está sendo desfeita ou retomada.' });
      mexendoNaImportacao.add(linha.id);
      const quem = { atracao: linha.atracao, por: { email: linha.por_email, nome: linha.por_nome }, arquivo: linha.arquivo, em: linha.em };
      try {
        if (desfazer) {
          const feito = await acervo.desfazerImportacao(linha.registro);
          // o registro guarda os ids que o desfazer achou (do lote que falhou no meio)
          importacoes.anotar(linha.id, quem, linha.registro);
          importacoes.desfeita(linha.id, eu.nome, feito.naoVoltaram);
          console.log(`[acervo] ${eu.email} desfez a importação de ${linha.arquivo} em ${linha.atracao}: ${feito.apagadas} apagadas, ${feito.devolvidas} devolvidas, ${feito.naoVoltaram.length} não voltaram`);
          return json(res, 200, { ...feito, antes: linha.registro.antes });
        }
        const feito = await acervo.retomarImportacao(linha.registro, { anotar: (registro) => importacoes.anotar(linha.id, quem, registro) });
        console.log(`[acervo] ${eu.email} retomou a importação de ${linha.arquivo} em ${linha.atracao}`);
        return json(res, 200, { ...feito, importacao: linha.id });
      } catch (e) {
        if (e?.interrompida) return json(res, 502, { erro: e.message, importacao: linha.id });
        return json(res, 502, { erro: `Não consegui ${desfazer ? 'desfazer' : 'retomar'} a importação: ${e instanceof Error ? e.message : e}` });
      } finally {
        mexendoNaImportacao.delete(linha.id);
      }
    }
    if (caminho === '/api/acervo/zerar') {
      // pacote gráfico novo: as artes da atração deixam de valer. Só administradores (CADASTRO_ADMINS).
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'acervo')) return json(res, 403, { erro: 'Quem não tem a permissão do acervo não troca o pacote gráfico.' });
      const corpo = (await lerCorpo(req)) ?? {};
      if (typeof corpo.atracao !== 'string' || !corpo.atracao.trim()) return json(res, 400, { erro: 'Qual atração?' });
      try {
        const n = await acervo.zerar(corpo.atracao.trim());
        console.log(`[acervo] ${eu.email} trocou o pacote gráfico de ${corpo.atracao}: ${n} artes deixaram de valer`);
        return json(res, 200, { zeradas: n });
      } catch (e) {
        return json(res, 422, { erro: e instanceof Error ? e.message : String(e) });
      }
    }
    if (caminho === '/api/andamento') {
      // como anda, na produção da arte, o que já foi para o Trello, e quais roteiros (enviados ou na fila de revisão)
      // estão na lista de prioridade; só dos roteiros que a pessoa vê
      const linhas = linhasPara(eu);
      // #347: o reenvio herdado segue no card de antes, que continua na produção
      const enviado = (l) => l.envio_estado === 'enviado' || l.envio_estado === 'duplicado' || l.envio_estado === ENVIO_HERDADO;
      const itens = linhas.map((l) => ({ id: l.id, card: l.envio_card, claquete: JSON.parse(l.meta).claquete ?? '', ...(enviado(l) ? {} : { naFila: true }) }));
      // a prioridade que vale (#247): a da lista do e-mail, ou o ajuste à mão enquanto a lista não muda a claquete
      // #352: com o aviso do Trello ligado, o andamento de cada enviado é o da Produção do PROMeiro (ao vivo), pela
      // mesma ligação do prazo e do id dela (o card do envio ou o Roteiro); o Teable só enquanto ela não existe
      const enviados = linhas.filter(enviado);
      const dosRoteiros = producoes.dosRoteiros(enviados.map((l) => ({ roteiro: l.id, card: l.envio_card })));
      const doPROMeiro = avisoLigado(env) ? (i) => dosRoteiros.andamento(i.id) : null;
      const dados = prioridade.noAndamento(await trello.andamento(itens, doPROMeiro ? { doPROMeiro } : undefined), itens);
      // card que saiu (finalizado ou entregue): as artes novas dele entram no acervo da atração, uma vez só
      if (acervo.ligado && acervo.grava) void registrarNoAcervo(dados);
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const daAgenda = comAsCampanhasNaAgenda(dados, enviados, dosRoteiros, (claquete) => atracaoPelaClaquete(claquete, programas, pracas));
      // #458: o card da Produção leva os caminhos, para a lupa da Agenda achar por um pedaço deles
      const comCard = Object.entries(daAgenda).filter(([, a]) => a?.card);
      if (comCard.length) {
        const cadastro = await atracoesDoCadastro();
        const prontos = await comOsCaminhosDaBusca(comCard.map(([, a]) => a.card), cadastro);
        comCard.forEach(([id, a], i) => (daAgenda[id] = { ...a, card: prontos[i] }));
      }
      return json(res, 200, daAgenda);
    }
    // a miniatura de um arquivo dos Arquivos da escrita (21/12/2026): servidor/miniaturas.mjs
    if (caminho === '/api/miniaturas' && req.method === 'POST') return miniaturas.receber(req, res, eu);
    if ((caminho === ROTA_DOS_POSTERES || caminho === `${ROTA_DOS_POSTERES}/conferir`) && req.method === 'POST') {
      // os pôsteres das prévias postos à mão: o pacote sobe pela Configuração (a seção Filmes), em lotes, e cada pôster
      // vira a cópia do PROMeiro (origem "previa"). /conferir é a prévia: quais já têm cópia. Só administradores
      if (!pode(eu, 'configuracao')) return json(res, 403, { erro: 'Só administradores sobem os pôsteres das prévias.' });
      const conferir = caminho.endsWith('/conferir');
      const corpo = await lerCorpo(req, conferir ? 256 * 1024 : LIMITE_DO_LOTE, 'Pacote');
      const r = conferir ? conferirPosteres(anexos, corpo) : receberPosteres(anexos, corpo);
      if (!r) return json(res, 400, { erro: conferir ? 'A lista dos filmes veio mal formada.' : `O lote veio vazio ou mal formado (até ${POSTERES_POR_LOTE} pôsteres por vez).` });
      if (!conferir) console.log(`[pôster] ${eu.email} subiu ${r.gravados.length} pôster(es) das prévias${r.recusados.length ? `; ${r.recusados.length} recusado(s)` : ''}`);
      return json(res, 200, r);
    }
    const posterDe = /^\/api\/filmes\/poster\/(rec[A-Za-z0-9]{6,32})$/.exec(caminho);
    if (posterDe && req.method === 'GET') {
      // o pôster do filme (#90): a cópia guardada pelo PROMeiro; sem ela, o do Teable (campo poster da tabela de
      // filmes), que vira a cópia. Sem os dois, 404 (e o "não tem" fica guardado, sem ir ao Teable a cada pedido)
      return servirPoster(res, await anexos.poster(posterDe[1], env), 'private');
    }
    const doAnexo = idDoCaminho(caminho);
    if (doAnexo && req.method === 'GET') {
      // o anexo do card aberto (#235): a imagem e o PDF abrem no navegador; os outros documentos, baixados. O tipo é o
      // da extensão (o PROMeiro conferiu ao guardar), sem o navegador adivinhar. Serve por pedaços (o Range), que o
      // player do áudio pede (#529)
      const servir = (a, abre, guardar = 'private, max-age=31536000, immutable') => {
        const ascii = a.nome.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
        const cabecalhos = {
          'content-type': a.mime,
          'content-disposition': `${abre ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(a.nome)}`,
          'x-content-type-options': 'nosniff',
          'cache-control': guardar,
          'accept-ranges': 'bytes',
        };
        const pedaco = pedacoPedido(req.headers.range, a.dados.length);
        if (pedaco === 'fora') {
          res.writeHead(416, { ...cabecalhos, 'content-range': `bytes */${a.dados.length}` });
          return res.end();
        }
        if (pedaco) {
          res.writeHead(206, { ...cabecalhos, 'content-length': pedaco.fim - pedaco.inicio + 1, 'content-range': `bytes ${pedaco.inicio}-${pedaco.fim}/${a.dados.length}` });
          return res.end(a.dados.subarray(pedaco.inicio, pedaco.fim + 1));
        }
        res.writeHead(200, { ...cabecalhos, 'content-length': a.dados.length });
        return res.end(a.dados);
      };
      const doCard = anexos.arquivoDoCard(doAnexo);
      if (doCard) return servir(doCard, /^image\/|^application\/pdf$/.test(doCard.mime));
      // o arquivo da conversa do card (#526): a imagem e o PDF abrem na página, como nos anexos do card, e o áudio, para o
      // player tocar (#529); o resto, só para baixar (#527: o SVG, o HTML e o tipo desconhecido foram guardados como
      // application/octet-stream). O do comentário apagado, não (a resposta não pode ficar guardada: o desfazer devolve)
      const daConversa = conversaDoCard.arquivo(doAnexo);
      if (daConversa) return servir(daConversa, abreNaPagina(daConversa.mime), 'private, no-cache');
      // a miniatura de um arquivo dos Arquivos da escrita: o conteúdo não muda (a chave é ele)
      const miniatura = anexos.miniatura(doAnexo);
      if (miniatura) return servir(miniatura, true);
      // o PDF do roteiro que foi ao card (#90), pelo endereço fixo que a produção da arte guarda; o id não muda
      const pdf = anexos.pdf(doAnexo);
      if (!pdf) return json(res, 404, { erro: 'Este PDF não está guardado no PROMeiro.' });
      const ascii = pdf.nome.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
      res.writeHead(200, {
        'content-type': pdf.mime,
        'content-length': pdf.dados.length,
        'content-disposition': `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(pdf.nome)}`,
        'cache-control': 'private, max-age=31536000, immutable',
      });
      return res.end(pdf.dados);
    }
    if (caminho.startsWith('/api/filmes/previas')) return previas(req, res, caminho, eu);
    if (caminho === '/api/filmes/cadastro' || caminho.startsWith('/api/filmes/cadastro/') || caminho.startsWith('/api/filmes/exibicoes/')) return rotaDaEdicaoDoFilme(req, res, caminho, eu);
    const doFilme = /^\/api\/filmes\/pastas\/(rec[A-Za-z0-9]{6,32})$/.exec(caminho);
    if (doFilme) return caminhosDaFicha.rotaDoCaminhoAMao(req, res, doFilme[1], eu);
    if (caminho === '/api/filmes/regra-dos-caminhos') {
      // #312: a regra dos caminhos dos filmes (o Projeto e o Output, com os tokens), na Configuração › Filmes. Ler é de
      // quem está logado; mudar, de quem tem a permissão de filmes. #518: o automático de todos os filmes acompanha
      if (req.method === 'GET') return json(res, 200, { regra: pastasDosFilmes.regra() });
      if (req.method !== 'PUT') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'filmes')) return json(res, 403, { erro: 'Quem não tem a permissão de filmes não muda a regra dos caminhos dos filmes.' });
      const corpo = await lerCorpo(req, 4096, 'Pedido').catch(() => null);
      try {
        const completados = pastasDosFilmes.mudarRegra(corpo, eu.email);
        console.log(`[filmes] ${eu.email} mudou a regra dos caminhos dos filmes (o caminho de ${completados} filmes mudou)`);
        return json(res, 200, { regra: pastasDosFilmes.regra(), completados });
      } catch (e) {
        return json(res, 400, { erro: e instanceof Error ? e.message : 'A regra não é válida.' });
      }
    }
    if (caminho === '/api/filmes/espelho-no-teable') return rotaDoEspelhoDosFilmes(req, res, eu);
    if ((caminho === '/api/filmes/agenda' || caminho === '/api/filmes/banco') && req.method === 'GET') {
      // a agenda de filmes da aba Filmes (#169): a leitura dos filmes recentes do Padeiro (#142), com todas as exibições
      // de cada filme, o pôster pelo caminho com login e a Produção do card da exibição. Nada do Trello. Com o Postgres
      // do Teable fora (ou sem as tabelas), 503. O banco de filmes (#420) é a mesma leitura com o cadastro inteiro
      const doBanco = caminho === '/api/filmes/banco';
      const hoje = diaEmBrasilia(new Date());
      let linhas;
      try {
        linhas = await trello.linhasDosFilmesRecentes?.(somarDias(hoje, -DIAS_ANTES_DA_AGENDA), somarDias(hoje, DIAS_DEPOIS), { todosOsFilmes: doBanco });
      } catch (e) {
        console.warn(`[filmes] não li a agenda de filmes: ${e instanceof Error ? e.message : e}`);
        return json(res, 503, { erro: 'O PROMeiro não conseguiu ler os filmes agora.' });
      }
      if (!linhas) return filmesDesligados(res, eu, 'O PROMeiro está sem as tabelas exibicoes e filmes do Teable.', doBanco ? 'O banco de filmes ainda não está ligado.' : 'A agenda de filmes ainda não está ligada.');
      const poster = (filme, temNoTeable) => (temNoTeable || anexos.temPoster(filme) ? posterDoFilme(filme) : null);
      const producao = (card) => {
        const p = producoes.doAviso({ card });
        return p ? { id: p.id, etapa: p.etapa, designers: p.designers } : null;
      };
      return json(res, 200, { hoje, filmes: (doBanco ? bancoDeFilmes : agendaDeFilmes)({ ...comAsPastasGravadas(linhas), hoje, poster, producao }) });
    }
    if (caminho.startsWith('/api/filmes/todas-as-exibicoes/') && req.method === 'GET') {
      // o "ver todas" da ficha do filme (#420): o histórico inteiro das exibições de um filme, lido só quando a pessoa
      // pede, com a Produção de cada card. Nada do Trello. Com o Postgres do Teable fora (ou sem a tabela), 503
      const filme = decodeURIComponent(caminho.slice('/api/filmes/todas-as-exibicoes/'.length));
      if (!/^rec[A-Za-z0-9]{3,40}$/.test(filme)) return json(res, 400, { erro: 'Filme inválido.' });
      let linhas;
      try {
        linhas = await trello.linhasDasExibicoesDoFilme?.(filme);
      } catch (e) {
        console.warn(`[filmes] não li as exibições do filme: ${e instanceof Error ? e.message : e}`);
        return json(res, 503, { erro: 'O PROMeiro não conseguiu ler as exibições agora.' });
      }
      if (!linhas) return filmesDesligados(res, eu, 'O PROMeiro está sem a tabela exibicoes do Teable.', 'As exibições ainda não estão ligadas.');
      const producao = (card) => {
        const p = producoes.doAviso({ card });
        return p ? { id: p.id, etapa: p.etapa, designers: p.designers } : null;
      };
      return json(res, 200, { exibicoes: exibicoesDoFilme({ exibicoes: linhas, filme, producao }) });
    }
    if (caminho === '/api/filmes' && req.method === 'GET') {
      // os filmes dos próximos dias, com o andamento do card (a mesma produção da arte das claquetes)
      const filmes = await trello.filmesProximos?.(14, andamentoDosFilmes()).catch((e) => (console.warn(`[filmes] ${e instanceof Error ? e.message : e}`), [])) ?? [];
      void filmesNoAcervo(filmes);
      return json(res, 200, filmes);
    }
    if (caminho === '/api/cadastros/sugerir' && req.method === 'GET') {
      // a key de uma claquete e a atração parecida, para ligar sem sair da revisão
      const claquete = String(new URL(req.url, 'http://x').searchParams.get('claquete') ?? '').slice(0, 200);
      const key = semAcentoMin(chaveDaAtracao(claquete, pracas)).toUpperCase();
      const voc = await vocabulario.ler();
      return json(res, 200, { key, sugestao: key ? sugerirAtracao(key, voc.programas ?? []) : '' });
    }
    if (caminho === '/api/cadastros/sem-cadastro' && req.method === 'GET') {
      // as keys que aparecem nas claquetes dos últimos 90 dias (produção e fila) e não são de nenhuma atração.
      // Com ?com=reconhecidas, vem também quantas claquetes têm atração (e uma amostra): { keys, reconhecidas }.
      // Sem pedir, a resposta continua a lista de keys (uma aba aberta com o app antigo segue funcionando).
      const r = await lerSemCadastro();
      const comReconhecidas = new URL(req.url, 'http://x').searchParams.get('com') === 'reconhecidas';
      return json(res, 200, comReconhecidas ? r : r.keys);
    }
    if (caminho.startsWith('/api/cadastros/ignorar') && !pode(eu, 'cadastrar')) return json(res, 403, { erro: 'Quem não tem a permissão de cadastrar não ignora keys.' });
    if (caminho === '/api/cadastros/ignorar' && req.method === 'POST') {
      const { key } = (await lerCorpo(req).catch(() => ({}))) ?? {};
      if (!key || typeof key !== 'string') return json(res, 400, { erro: 'Falta a key.' });
      q.ignorar.run(key.trim().toUpperCase().slice(0, 80), eu.email, new Date().toISOString());
      return json(res, 200, { ok: true });
    }
    if (caminho.startsWith('/api/cadastros/ignorar/') && req.method === 'DELETE') {
      q.designorar.run(decodeURIComponent(caminho.slice('/api/cadastros/ignorar/'.length)).toUpperCase());
      return json(res, 200, { ok: true });
    }
    if (caminho === '/api/configuracao/pessoas') {
      if (!pode(eu, 'configuracao')) return json(res, 403, { erro: 'Só administradores veem e mudam as pessoas.' });
      return rotaDasPessoas(req, res, eu);
    }
    if (caminho === '/api/configuracao/senha') {
      if (!pode(eu, 'configuracao')) return json(res, 403, { erro: 'Só administradores têm senha para a rede local.' });
      return rotaDaSenha(req, res, eu);
    }
    if (caminho === '/api/configuracao/papeis') {
      if (!pode(eu, 'configuracao')) return json(res, 403, { erro: 'Só administradores veem e mudam os papéis.' });
      return rotaDosPapeis(req, res, eu);
    }
    if (caminho === '/api/configuracao/teams' || caminho === '/api/configuracao/teams/teste') return rotaDoTeams(req, res, eu, caminho);
    if (caminho === '/api/configuracao' || caminho.startsWith('/api/configuracao/')) return rotaDaConfiguracao(req, res, eu, caminho);
    if (caminho === '/api/andamento-do-projeto') {
      // o Andamento do projeto (#92), só para administradores (a mesma regra do app); ?deNovo=1 vai ao GitHub
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'configuracao')) return json(res, 403, { erro: 'Só administradores veem o Andamento.' });
      const deNovo = new URL(req.url, 'http://x').searchParams.get('deNovo') === '1';
      return json(res, 200, await andamentoDoProjeto.ler(configuracao.valores(), { deNovo }));
    }
    if (caminho === '/api/producoes/por-praca') {
      // a tela de produções (#109): para qualquer pessoa logada (é o trabalho que a equipe toda vê no Trello), as
      // Produções abertas num bloco por praça, na ordem das praças da Configuração; o Entregue, só os dos últimos dias.
      // Só o que o PROMeiro guarda (e o vocabulário, para a atração pela claquete): nada do Trello
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const desde = new Date(Date.now() - DIAS_DO_ENTREGUE * 86_400_000).toISOString();
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const cards = await comOsCaminhosDaBusca(comAsVersoesDeTodos(producoes.naTela(desde, (claquete) => atracaoPelaClaquete(claquete, programas, pracas))), await atracoesDoCadastro());
      // quem está logado e o designer dele (#110): sem a ligação, vê a tela, mas não pega, e a tela diz a quem pedir
      const designer = pessoas.designerDoEmail(eu.email);
      const voce = designer ? { designer: designer.nome } : { designer: null, porQue: administraDeVerdade(eu) ? SEM_LIGACAO_DO_ADMIN : SEM_LIGACAO };
      const blocos = blocosDasProducoes(cards, pracas);
      return json(res, 200, { entregueDias: DIAS_DO_ENTREGUE, blocos, voce, pessoas: await pessoasDosCards(blocos) });
    }
    if (caminho === '/api/producoes/agenda') {
      // a Agenda da Fila: todas as Produções que caem entre `de` e `ate` pelo critério (src/modelo/agendaDaProducao.ts),
      // de todas as praças, como a tela Produções que se abre pela Fila (a por-praca). Nada do Trello
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const busca = new URL(req.url, 'http://x').searchParams;
      const criterio = busca.get('criterio') ?? 'exibicao';
      if (!['exibicao', 'entrada', 'entrega'].includes(criterio) || !busca.get('de') || !busca.get('ate')) return json(res, 400, { erro: 'Mande de, ate (AAAA-MM-DD) e o critério (exibicao, entrada ou entrega).' });
      const { de, ate } = periodoDoPedido(busca);
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const lidas = producoes.naAgenda({ de, ate, criterio, atracaoDaClaquete: (claquete) => atracaoPelaClaquete(claquete, programas, pracas) });
      const cards = await comOsCaminhosDaBusca(comAsVersoesDeTodos(lidas.cards.map((c) => c.andamento.card)), await atracoesDoCadastro());
      return json(res, 200, { ha: lidas.ha, cards: lidas.cards.map((c, i) => ({ ...c, andamento: { ...c.andamento, card: cards[i] } })) });
    }
    if (caminho === '/api/inicio/aberto') {
      // a marca "mudou" do Hoje (#271): o card aberto universal (de qualquer tela) manda { producao } ao abrir e ao fechar;
      // fica guardado por pessoa quando ela viu o card. Só o que o PROMeiro guarda: nada do Trello
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 1024, 'Pedido')) ?? {};
      const id = typeof corpo.producao === 'string' ? corpo.producao.trim() : '';
      if (!id) return json(res, 400, { erro: 'Falta a Produção.' });
      if (!producoes.uma(id)) return json(res, 404, { erro: 'Produção não encontrada.' });
      cardsAbertos.abrir(eu.email, id);
      return json(res, 200, { ok: true });
    }
    if (caminho === '/api/inicio/escala') return rotaDaEscalaDaEquipe(req, res, eu);
    if (caminho === '/api/inicio/avisos') {
      // os Avisos do Hoje (#270, src/modelo/avisosDoHoje.ts), para todos: as menções na conversa do card, as alterações
      // pedidas e a versão nova do roteiro (#572) nos cards em que a pessoa é designer, dos últimos dias, sem os tirados
      // no ×. O POST { id } tira (o ×) e { id, voltar: true } devolve (o desfazer). Só o que o PROMeiro guarda: nada do
      // Trello
      if (req.method === 'POST') {
        const corpo = (await lerCorpo(req, 1024, 'Pedido')) ?? {};
        const id = typeof corpo.id === 'string' ? corpo.id.trim() : '';
        if (!/^(mencao|alteracao|versao):[\w-]{1,80}$/.test(id)) return json(res, 400, { erro: 'Falta o aviso.' });
        if (corpo.voltar === true) avisosTirados.voltar(eu.email, id);
        else avisosTirados.dispensar(eu.email, id);
        return json(res, 200, { ok: true });
      }
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const desde = new Date(Date.now() - DIAS_DOS_AVISOS * 86_400_000).toISOString();
      // a Produção apagada no card aberto (#297) não traz aviso
      const claquete = (id) => {
        const p = producoes.uma(id);
        return p && !p.apagada ? p.claquete : null;
      };
      const mencoes = conversaDoCard
        .mencoesDe(eu.email, desde)
        .map((m) => ({ ...m, claquete: claquete(m.producao), doPedido: pedidoAvulso.ehAvisoDoPedido(m.comentario) }))
        .filter((m) => m.claquete !== null);
      const designer = pessoas.designerDoEmail(eu.email)?.nome ?? null;
      const alteracoes = alteracoesParaAvisar(producoes.incluidasDesde(desde), { email: eu.email, designer, producao: (id) => producoes.uma(id) });
      const versoes = versoesParaAvisar(producoes.versoesDesde(desde), { email: eu.email, designer, producao: (id) => producoes.uma(id) });
      return json(res, 200, { avisos: avisosDoHoje({ mencoes, alteracoes, versoes, dispensados: avisosTirados.dispensados(eu.email) }) });
    }
    if (caminho === '/api/inicio') {
      // o Hoje (#269, src/modelo/hoje.ts): os blocos do Designer, para quem atribui arte. Os Meus cards (os dele, ainda
      // por entregar) com as artes do checklist e o que o caminho do output pede (as pastas da atração, o ajuste do card e
      // a categoria), e o que Chegou (a Entrada sem designer, nas praças em que ele pega) com quando entrou. Os do Editor
      // (#272), para quem edita: o recado do dia, a pauta dele (o hoje e os próximos dias, a união da pauta com as
      // Produções em que ele é o editor gravado) com o turno e a ilha de hoje e o que o caminho do output pede. Os do
      // Redator (#273), para quem escreve: Escrevendo, Voltou para você e O resto do ciclo. Os do Produtor do design (#274),
      // para quem atribui arte e cuida da escala da arte: o Panorama, A equipe hoje e os designers do Atribuir. Os do
      // Produtor da edição (#275), para quem monta a pauta: Hoje na edição, Amanhã e as ausências que chegaram. Só o que
      // o PROMeiro guarda (e a Pauta, como a tela da Pauta lê): nada do Trello
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const designer = pode(eu, 'producoes') ? (pessoas.designerDoEmail(eu.email)?.nome ?? null) : null;
      const editor = pode(eu, 'editar') ? ((await areas.quemE(eu.email, cadastros).catch(() => null))?.editor?.nome ?? null) : null;
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const atracaoDaClaquete = (claquete) => atracaoPelaClaquete(claquete, programas, pracas);
      const cadastro = await atracoesDoCadastro();
      const raizes = raizesDasPastas(cadastro.map((a) => pastasDaAtracao(a.caminhos ?? {})));
      const caminhosDeRede = await redesDasPastas(cadastro);
      const escreve = pode(eu, 'escrever');
      // a Minha escala (#320): a semana e os próximos plantões, da escala da arte e da edição; sem escala, nada
      const comEscala = await minhaEscalaNoHoje(eu, editor).catch((e) => (console.error('[inicio] a minha escala:', e.message), null));
      const escalaNoHoje = comEscala ? { escala: comEscala } : {};
      // os do Produtor da edição (#275): de quem monta a pauta
      const montaAPauta = pode(eu, 'pauta');
      // o bloco Pendências (#276, #595), de quem cuida da Configuração; o No ar hoje, de quem vê e não tem bloco de trabalho
      const blocos = blocosDoHoje(eu.permissoes ?? []).colunas.flat();
      const doBlocoPendencias = blocos.includes('pendencias') ? { pendencias: await blocoPendenciasNoHoje(eu) } : {};
      const noAr = blocos.includes('noar') ? { noAr: comAsVersoesDeTodos(noArHoje(producoes.naTela(new Date(Date.now() - 86_400_000).toISOString(), atracaoDaClaquete), diaEmSaoPaulo(Date.now()))) } : {};
      // as Ausências (#380): também de quem tem só a Escala da edição, sem Hoje na edição nem Amanhã
      const veAusencias = blocos.includes('ausencias');
      // os do Produtor do design (#274) vêm pela permissão, com ou sem o nome de designer (#624: o Administrador e a
      // Produtora sem linha na tabela de designers também distribuem a arte)
      const coordenaAArte = pode(eu, 'producoes') && pode(eu, 'escala-arte');
      // #636: o Chegou também vem pela permissão; sem o nome de designer (a Designer recém-chegada, o "ver como"), a
      // Entrada sem designer nas praças em que a pessoa pega, nunca um "nada" que não contou
      const atribuiArte = pode(eu, 'producoes');
      if (!atribuiArte && !editor && !escreve && !montaAPauta && !veAusencias) return json(res, 200, await comOsCaminhosNoHoje({ voce: { designer: null, editor: null }, meus: [], chegou: [], extras: {}, raizes, caminhosDeRede, mudou: [], pessoas: await pessoasDosCards([escalaNoHoje, doBlocoPendencias, noAr]), ...escalaNoHoje, ...doBlocoPendencias, ...noAr }, cadastro));
      /** O que o caminho do output pede (o copiar dos itens do Designer e do Editor): as pastas, a categoria e o ajuste. */
      const caminhosDe = async (c) => {
        const daAtracao = c.atracao ? cadastro.find((a) => nomeComparavel(a.nome) === nomeComparavel(c.atracao)) : null;
        return { pastas: await pastasDaProducao(c.id, daAtracao), categoria: daAtracao?.categoria ?? '', ajusteDosCaminhos: producoes.uma(c.id)?.caminhosAMao ?? null };
      };
      const pega = (praca) => pode(eu, 'producoes', praca);
      const naoEntregues = atribuiArte ? comAsVersoesDeTodos(producoes.naTela(new Date().toISOString(), atracaoDaClaquete).filter((c) => c.etapa !== 'entregue')) : [];
      const { meus, chegou } = designer ? cardsDoHoje(naoEntregues, { designer, pega }) : { meus: [], chegou: atribuiArte ? semDesignerNoHoje(naoEntregues, pega) : [] };
      const extras = {};
      for (const c of meus) {
        extras[c.id] = { artesDoCard: artesDaCopia(c.id, producoes.naJanela(c.id)), ...(await caminhosDe(c)) };
      }
      for (const c of chegou) extras[c.id] = { entradaEm: producoes.daCampanha(c.id)?.entradaEm ?? null };
      // a pauta do Editor (#272): sem repetir o card que já está nos blocos do Designer
      const daPauta = editor ? await pautaDoEditorNoHoje(editor, new Set([...meus, ...chegou].map((c) => c.id)), atracaoDaClaquete) : null;
      for (const c of daPauta ? [...daPauta.hoje.map((i) => i.card), ...daPauta.proximos.map((i) => i.card)] : []) extras[c.id] ??= await caminhosDe(c);
      // os do Produtor do design (#274), para quem atribui arte e cuida da escala da arte: o Panorama da equipe inteira
      // (as Produções da tela e as entregues hoje), A equipe hoje pela escala da arte e os designers do Atribuir
      const coordena = coordenaAArte ? coordenacaoDoDesign(designer, eu, new Set(chegou.map((c) => c.id)), atracaoDaClaquete) : null;
      // os do Produtor da edição (#275): o card que já mora inteiro noutro bloco da pessoa vira a linha curta
      const ondeMora = new Map([
        ...(coordena ? coordena.panorama.atrasadas.filter((a) => !a.curta).map((a) => [a.card.id, 'panorama']) : []),
        ...(daPauta ? daPauta.hoje.map((i) => [i.card.id, 'pauta']) : []),
        ...chegou.map((c) => [c.id, coordena ? 'semdesigner' : 'chegou']),
        ...meus.map((c) => [c.id, 'meus']),
      ]);
      const daEdicao = montaAPauta ? await coordenacaoDaEdicao(eu, ondeMora, atracaoDaClaquete) : veAusencias ? { ausencias: ausenciasQueChegaramNoHoje(eu) } : null;
      const naTela = [...meus, ...chegou, ...(coordena ? coordena.panorama.atrasadas.filter((a) => !a.curta).map((a) => a.card) : []), ...(daPauta ? [...daPauta.hoje.map((i) => i.card), ...daPauta.proximos.map((i) => i.card)] : []), ...(daEdicao?.edicao ? daEdicao.edicao.atrasadas.filter((a) => !a.curta).map((a) => a.card) : [])];
      // os do Redator (#273): o que ele escreve, o que voltou para ele e o resto do ciclo (a marca "mudou" pela Produção)
      const roteiros = escreve ? await roteirosDoRedatorNoHoje(eu, [designer ?? '', editor ?? '', eu.nome ?? '']) : null;
      const dosRoteiros = roteiros ? [...roteiros.voltou, ...roteiros.ciclo].map((r) => r.producao).filter(Boolean) : [];
      // a marca "mudou" (#271): os cards dos blocos que outra pessoa mudou depois da última vez que esta pessoa os abriu;
      // #572: no card dela que ela nunca abriu, depois que ela entrou nele (a linha do tempo inteira, onde está a entrada)
      const abertos = cardsAbertos.abertos(eu.email, [...naTela.map((c) => c.id), ...dosRoteiros]);
      const dela = designer ? naTela.filter((c) => !abertos[c.id] && c.designers.some((d) => nomeComparavel(d) === nomeComparavel(designer))).map((c) => c.id) : [];
      const mudancas = [...Object.entries(abertos).flatMap(([id, em]) => producoes.mudancasDepoisDe(id, em)), ...[...new Set(dela)].flatMap((id) => producoes.mudancasDepoisDe(id))];
      const mudou = cardsQueMudaram(mudancas, { abertos, eu: { email: eu.email, nomes: [designer ?? '', editor ?? '', eu.nome ?? ''] } });
      // o Para aprovar (#425): os roteiros em aprovação, para quem aprova
      const aprovar = pode(eu, 'aprovar-roteiro') ? { paraAprovar: paraAprovarNoHoje(eu) } : {};
      return json(res, 200, await comOsCaminhosNoHoje({ voce: { designer, editor }, meus, chegou, extras, raizes, caminhosDeRede, mudou, pessoas: await pessoasDosCards([meus, chegou, extras, daPauta, roteiros, coordena, daEdicao, escalaNoHoje, doBlocoPendencias, aprovar]), ...aprovar, ...(daPauta ? { pauta: daPauta } : {}), ...(roteiros ? { roteiros } : {}), ...(coordena ?? {}), ...(daEdicao ?? {}), ...escalaNoHoje, ...doBlocoPendencias }, cadastro));
    }
    if (caminho === '/api/producoes/busca') {
      // a busca da tela de produções (#161): para qualquer pessoa logada, ?q=<termo>&pagina=<n, de 0>, no histórico
      // todo (também os entregues que a tela já não mostra), pela claquete, pela atração e pelas pessoas, em páginas.
      // Só o que o PROMeiro guarda: nada do Trello
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const busca = new URL(req.url, 'http://x').searchParams;
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      // também pelo nome das campanhas da Produção (#181)
      const campanhasDe = campanhas.porProducao();
      const r = producoes.naBusca((busca.get('q') ?? '').slice(0, 100), { pagina: busca.get('pagina') ?? 0, atracaoDaClaquete: (claquete) => atracaoPelaClaquete(claquete, programas, pracas), campanhasDe, apelidoDe: (id) => claquetes.roteiroDaProducao(id).apelido, keysDe: (atracao) => programas.find((p) => p.nome === atracao)?.chaves ?? [] });
      const artesDe = producoes.artesDeVarias(r.cards.map((c) => c.id));
      return json(res, 200, { ...r, cards: r.cards.map((c) => comAsVersoes(c, campanhasDe, artesDe)) });
    }
    // pegar, entregar e mexer no card aberto das Produções pedem a permissão (#203), além do designer ligado; a arte
    // também é de quem edita chamadas, só para incluir a alteração (#234), e do designer do card (#395: tudo o que é do
    // card, menos os designers; as rotas conferem o card)
    if (['/api/producoes/etapa', '/api/producoes/desfazer', '/api/producoes/atracao', '/api/producoes/designer', '/api/producoes/arte', '/api/producoes/fogo', '/api/producoes/ia'].includes(caminho) && req.method === 'POST' && !pode(eu, 'producoes') && !(caminho === '/api/producoes/arte' && pode(eu, 'editar')) && !(caminho !== '/api/producoes/designer' && pessoas.designerDoEmail(eu.email)))
      return json(res, 403, { erro: 'Quem não tem a permissão de atribuir arte não mexe nas Produções.' });
    if (caminho === '/api/producoes/etapa') {
      // pegar, voltar para a Entrada (#110) e entregar (#111), para quem está ligado a um designer: { producao, etapa
      // (produzindo, entrada ou entregue) }. Entregar não confere as artes (#382: Entregue vale como pronto). Escreve no
      // Trello (o membro do card, mover de lista), nunca lê; nada vai ao Teable
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      // a praça (#203): mexer na Produção vale só nas praças da pessoa; #395: o designer do card, no card dele
      const doCard = designerDoCard(eu, corpo.producao);
      if (!pode(eu, 'producoes') && !doCard) return json(res, 403, { erro: 'Quem não tem a permissão de atribuir arte não mexe nas Produções.' });
      const naPraca = doCard ? null : recusaNaPraca(eu, 'producoes', corpo.producao);
      if (naPraca) return json(res, 403, { erro: naPraca });
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const aTela = (id) => comAsVersoes(producoes.umaNaTela(id, (claquete) => atracaoPelaClaquete(claquete, programas, pracas)));
      const r = await etapaDaProducao.mudar({ producao: corpo.producao, etapa: corpo.etapa, arrasto: corpo.arrasto === true }, { trello, pracas, email: eu.email, designer: pessoas.designerDoEmail(eu.email), aTela });
      // as automáticas da arte (#237): a Entregue tira o "Em aprovação"
      if (r.status === 200 && r.corpo.feito) await sincronizarAutomaticas(String(corpo.producao));
      return json(res, r.status, r.corpo);
    }
    if (caminho === '/api/producoes/desfazer') {
      // desfazer (#112): a ação contrária da última mudança da etapa de quem pede, naquele card ({ producao }), gravada
      // como eventos novos. Só se ninguém mudou a etapa depois; escreve no Trello, nunca lê; nada vai ao Teable
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      // a praça (#203): mexer na Produção vale só nas praças da pessoa; #395: o designer do card, no card dele
      const doCard = designerDoCard(eu, corpo.producao);
      if (!pode(eu, 'producoes') && !doCard) return json(res, 403, { erro: 'Quem não tem a permissão de atribuir arte não mexe nas Produções.' });
      const naPraca = doCard ? null : recusaNaPraca(eu, 'producoes', corpo.producao);
      if (naPraca) return json(res, 403, { erro: naPraca });
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const aTela = (id) => comAsVersoes(producoes.umaNaTela(id, (claquete) => atracaoPelaClaquete(claquete, programas, pracas)));
      const r = await etapaDaProducao.desfazer({ producao: corpo.producao }, { trello, pracas, email: eu.email, designer: pessoas.designerDoEmail(eu.email), aTela });
      if (r.status === 200 && r.corpo.feito) await sincronizarAutomaticas(String(corpo.producao));
      return json(res, r.status, r.corpo);
    }
    if (caminho === '/api/producoes/apagar' || caminho === '/api/producoes/devolver') {
      // apagar no card aberto (#297): { producao, trello } apaga no PROMeiro (e, com trello, o card sai do Trello depois
      // do desfazer, e o apagar vira um passo nos Resolvidos de quem apagou, #604); { producao } em /devolver é o
      // desfazer. Quem mexe nos cards da praça (a permissão de atribuir arte, na praça da Produção)
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'producoes')) return json(res, 403, { erro: 'Quem não tem a permissão de atribuir arte não apaga cards.' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      const id = typeof corpo.producao === 'string' ? corpo.producao.trim().slice(0, 100) : '';
      if (!id) return json(res, 400, { erro: 'Falta a Produção.' });
      const naPraca = recusaNaPraca(eu, 'producoes', id);
      if (naPraca) return json(res, 403, { erro: naPraca });
      const r = caminho === '/api/producoes/apagar' ? await leituraDasPendencias.apagarNoCard(id, corpo.trello === true, eu) : apagarDoCard.desfazer(id, { por: porDe(eu) });
      return json(res, r.status, r.corpo);
    }
    // juntar cards (#495): a rota mora no módulo (servidor/juntar-cards.mjs)
    if (juntarCards.caminhos.includes(caminho)) return juntarCards.rota(req, res, eu, caminho);
    if (caminho === '/api/producoes/aberta') {
      // abrir a Produção na tela de produções (#113): a linha do tempo, as artes do checklist e o link do card no Trello,
      // para qualquer pessoa logada (é o trabalho que a equipe toda vê no card). Antes, o checklist do card é lido (#255):
      // o nome e a marca das artes seguem o Trello
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      // #441: com `sincronizar=0`, responde na hora com o que o PROMeiro já sabe, sem esperar o checklist do Trello (o
      // card aparece com as artes; a leitura de sempre, logo depois, traz o que mudou lá)
      const busca = new URL(req.url, 'http://x').searchParams;
      const id = (busca.get('producao') ?? '').trim().slice(0, 100);
      if (!id) return json(res, 400, { erro: 'Falta a Produção.' });
      // #499: com `so=artes`, só a lista das artes (artesNaTela), do banco, em poucos ms
      if (busca.get('so') === 'artes') {
        const leve = artesNaTela(id, eu);
        return leve ? json(res, 200, leve) : json(res, 404, { erro: 'Essa Produção não existe mais.' });
      }
      const rapida = busca.get('sincronizar') === '0';
      // #499: o tempo de cada trecho, no log quando a leitura passa do limite
      const t = tempos.comecar('/aberta');
      if (!rapida) {
        await checklistDoCard.sincronizar(id, { tempos: t });
        t.marcar('sincronizar');
      }
      const aberta = await abertaNaTela(id, eu, t);
      t.marcar('aberta');
      t.fim(rapida ? 'rápida' : 'inteira');
      return aberta ? json(res, 200, aberta) : json(res, 404, { erro: 'Essa Produção não existe mais.' });
    }
    if (caminho === '/api/producoes/texto') {
      // #408 (a C do #409): o texto do roteiro no card aberto, só para ler: o documento de agora (o da sala, quando ela
      // está aberta e preenchida) e a versão guardada mais nova (#512: só ela, a da linha curta do card, pela mesma regra
      // da linha do tempo da revisão; a lista inteira fica em /api/roteiros/:id/versoes). Para quem lê o roteiro; a
      // Produção sem roteiro ligado responde { roteiro: null }
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const busca = new URL(req.url, 'http://x').searchParams;
      const id = (busca.get('producao') ?? '').trim().slice(0, 100);
      if (!id) return json(res, 400, { erro: 'Falta a Produção.' });
      const p = producoes.uma(id);
      if (!p) return json(res, 404, { erro: 'Essa Produção não existe mais.' });
      const roteiro = p.roteiroId ? String(p.roteiroId) : '';
      const a = roteiro ? acesso(roteiro, eu) : null;
      if (!a?.linha) return json(res, 200, { roteiro: null });
      if (!a.ler) return json(res, 403, { erro: 'Você não tem acesso a este roteiro.' });
      const sala = salas.get(roteiro);
      const naSala = sala && salaPreenchida(sala.doc) ? { meta: { ...JSON.parse(a.linha.meta), ...sala.doc.getMap('meta').toJSON() }, doc: docDaSala(sala.doc) } : null;
      const versao = veAsVersoes(a) ? versaoMaisNovaDaLista(roteiro) : null;
      return json(res, 200, { roteiro, meta: naSala?.meta ?? JSON.parse(a.linha.meta), doc: naSala?.doc ?? JSON.parse(a.linha.doc), versao });
    }
    if (caminho === '/api/producoes/campanha') {
      // as campanhas pelo card aberto (#178), para o administrador, a coordenação, o designer e o redator: ligar { producao,
      // campanha (o id), liga: true }, tirar { producao, campanha, liga: false } ou criar e ligar { producao, nova (o
      // nome) }. Só o PROMeiro: nada vai ao Trello nem ao Teable. Responde { feito, producao, aberta }, como o card aberto
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      // a praça (#203): mexer na Produção vale só nas praças da pessoa
      const naPraca = recusaNaPraca(eu, 'campanhas', corpo.producao);
      if (naPraca) return json(res, 403, { erro: naPraca });
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const aTela = (id) => comAsVersoes(producoes.umaNaTela(id, (claquete) => atracaoPelaClaquete(claquete, programas, pracas)));
      const r = campanhas.naProducao(corpo, { ...(await papelNasCampanhas(eu)), aTela });
      if (r.status !== 200) return json(res, r.status, r.corpo);
      return json(res, 200, { ...r.corpo, aberta: await abertaNaTela(r.corpo.producao?.id ?? corpo.producao, eu) });
    }
    if (caminho === '/api/campanhas') {
      // as campanhas (#178): GET ?q=<termo> para qualquer pessoa logada, com quantas Produções cada uma tem (sem as
      // arquivadas) e quando foi mexida por último; POST { nome } cria (o administrador, a coordenação, o designer e o
      // redator), e o nome que já existe devolve a que existe. Só o PROMeiro
      // (#180: e se quem pede cria, para o "+ Nova campanha" da lista)
      if (req.method === 'GET') return json(res, 200, { campanhas: campanhas.lista((new URL(req.url, 'http://x').searchParams.get('q') ?? '').slice(0, 100)), voce: { podeMudar: (await papelNasCampanhas(eu)).podeMudar } });
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const papel = await papelNasCampanhas(eu);
      if (!papel.podeMudar) return json(res, 403, { erro: SEM_PAPEL_NAS_CAMPANHAS });
      const r = campanhas.criar(((await lerCorpo(req, 4096, 'Pedido')) ?? {}).nome, papel.quem);
      return r.erro ? json(res, 400, { erro: r.erro }) : json(res, r.nova ? 201 : 200, r);
    }
    const daCampanha = /^\/api\/campanhas\/([^/]+)(?:\/(nome|producoes|apagar|desfazer-apagar|poster|poster\/tirar|poster\/desfazer))?$/.exec(caminho);
    if (daCampanha) return rotaDaCampanha(req, res, eu, decodeURIComponent(daCampanha[1]), daCampanha[2] ?? '');
    if (caminho === '/api/producoes/prazo') {
      // o prazo da Produção (#222): { producao, prazo (o instante ISO, com dia e hora; null tira) }. Para quem tem a
      // permissão do prazo (na praça da Produção) ou criou a Produção; não pede o designer ligado. O PROMeiro grava, e o
      // due do card no Trello recebe o mesmo dia e hora (a falha dele vem no `aviso`); nada vai ao Teable. Responde
      // como o card aberto: { feito, producao, aberta, aviso? }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const aTela = (id) => comAsVersoes(producoes.umaNaTela(id, (claquete) => atracaoPelaClaquete(claquete, programas, pracas)));
      const r = await cardDaProducao.prazo(corpo, { trello, email: eu.email, nome: pessoas.designerDoEmail(eu.email)?.nome || eu.nome || eu.email, podePrazo: (praca) => pode(eu, 'prazo', praca), aTela });
      if (r.status !== 200) return json(res, r.status, r.corpo);
      return json(res, 200, { ...r.corpo, aberta: await abertaNaTela(r.corpo.producao?.id ?? corpo.producao, eu) });
    }
    if (caminho === '/api/producoes/caminhos') {
      // os caminhos do card ajustados à mão, só neste card (#249): { producao, qual (bases, saida, projeto ou
      // subpastas), valor (null volta ao da atração) }. Para quem mexe na Produção, na praça dela (o editor só lê). Só
      // o PROMeiro: nada vai ao Trello nem ao Teable. Responde como o card aberto: { feito, producao, aberta }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 16_384, 'Pedido')) ?? {};
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const aTela = (id) => comAsVersoes(producoes.umaNaTela(id, (claquete) => atracaoPelaClaquete(claquete, programas, pracas)));
      // #395: o designer do card também
      const doCard = !!designerDoCard(eu, corpo.producao);
      const r = await cardDaProducao.caminhos(corpo, { email: eu.email, nome: pessoas.designerDoEmail(eu.email)?.nome || eu.nome || eu.email, pode: (praca) => doCard || pode(eu, 'producoes', praca), aTela });
      if (r.status !== 200) return json(res, r.status, r.corpo);
      return json(res, 200, { ...r.corpo, aberta: await abertaNaTela(r.corpo.producao?.id ?? corpo.producao, eu) });
    }
    if (caminho === '/api/producoes/filme') {
      // o Filme do card (#441): { producao, filme: { id?, titulo } | null }, na Produção de uma sessão de filme. Para quem
      // mexe na Produção (na praça dela) e o designer do card. Só o PROMeiro: nada vai ao Trello nem ao Teable. Responde
      // como o card aberto: { feito, producao, aberta }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const aTela = (id) => comAsVersoes(producoes.umaNaTela(id, (claquete) => atracaoPelaClaquete(claquete, programas, pracas)));
      const doCard = !!designerDoCard(eu, corpo.producao);
      const r = await cardDaProducao.filme(corpo, { email: eu.email, nome: pessoas.designerDoEmail(eu.email)?.nome || eu.nome || eu.email, pode: (praca) => doCard || pode(eu, 'producoes', praca), aTela });
      if (r.status !== 200) return json(res, r.status, r.corpo);
      return json(res, 200, { ...r.corpo, aberta: await abertaNaTela(r.corpo.producao?.id ?? corpo.producao, eu) });
    }
    if (caminho === '/api/producoes/descricao') {
      // a Descrição do card (#253): { producao, descricao (markdown; "" tira) }. Para quem mexe na Produção ou edita as
      // chamadas, na praça dela. Só o PROMeiro: nada vai ao Trello (nem vem de lá). Responde como o card aberto:
      // { feito, producao, antes (o texto de antes, para o desfazer), aberta }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 128 * 1024, 'Pedido')) ?? {};
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const aTela = (id) => comAsVersoes(producoes.umaNaTela(id, (claquete) => atracaoPelaClaquete(claquete, programas, pracas)));
      // #395: o designer do card também
      const doCard = designerDoCard(eu, corpo.producao);
      const quem = pode(eu, 'producoes') || doCard ? pessoas.designerDoEmail(eu.email)?.nome : (await areas.quemE(eu.email, cadastros).catch(() => null))?.editor?.nome;
      const r = await cardDaProducao.descricao(corpo, { email: eu.email, nome: quem || eu.nome || eu.email, pode: (praca) => !!doCard || pode(eu, 'producoes', praca) || pode(eu, 'editar', praca), aTela });
      if (r.status !== 200) return json(res, r.status, r.corpo);
      return json(res, 200, { ...r.corpo, aberta: await abertaNaTela(r.corpo.producao?.id ?? corpo.producao, eu) });
    }
    if (caminho === '/api/prioridade') {
      // a prioridade à mão (#247): { roteiro } ou { producoes: [ids] }, e { com: true | false }. Para quem tem a
      // permissão de atribuir arte e mudar a prioridade, na praça. O PROMeiro grava (e a linha do tempo), e o campo
      // Prioridade do card no Trello recebe a ALTA ou vazio (a falha dele vem no `aviso`). Responde { alta, feito, aviso? }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'producoes')) return json(res, 403, { erro: SEM_PERMISSAO_DA_PRIORIDADE });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      const roteiroDe = (id) => {
        const l = q.um.get(id);
        if (!l) return null;
        let meta = {};
        try {
          meta = JSON.parse(l.meta) ?? {};
        } catch {}
        return { claquete: String(meta.claquete ?? ''), praca: String(meta.praca ?? '') };
      };
      const r = await prioridade.mudar(corpo, { trello, email: eu.email, nome: pessoas.designerDoEmail(eu.email)?.nome || eu.nome || eu.email, pode: (praca) => pode(eu, 'producoes', praca), roteiroDe });
      return json(res, r.status, r.corpo);
    }
    /** Espelha o anexo do card nos anexos do card do Trello (#235); a falha fica guardada com o motivo e vira o aviso. */
    const espelharOAnexo = async (p, a) => {
      if (!p.cardId) return '';
      try {
        if (!trello?.config?.chave || !trello?.config?.token) throw new Error('o Trello não está configurado');
        const arquivo = anexos.arquivoDoCard(a.id);
        anexos.noTrello(a.id, { trello: await trello.anexarNoCard(p.cardId, { nome: arquivo.nome, mime: arquivo.mime, dados: arquivo.dados }) });
        return '';
      } catch (e) {
        const motivo = e instanceof Error ? e.message : String(e);
        anexos.noTrello(a.id, { falha: motivo });
        return `O anexo ${a.nome} ficou só no PROMeiro: o Trello não recebeu (${motivo}).`;
      }
    };
    const arquivoDoCorpo = (req) => lerArquivoDoCorpo(req, { recusar: recusaDoAnexo, grandeDemais: (nome) => `${nome} é grande demais: o anexo vai até ${tamanhoEscrito(LIMITE_DO_ANEXO)}.` });
    const doPedido = /^\/api\/producoes\/pedido(?:\/(sugestoes|desfazer|rascunho|anexo|anexo\/tirar))?$/.exec(caminho);
    if (doPedido) {
      // o Pedido avulso na Entrada (#211), para quem tem a permissão "pedir arte" (na praça; o servidor confere):
      //   GET  …/pedido → { atracoes: [{ nome, chaves }], pracas (as siglas em que a pessoa pede), praca (a dela) }
      //   GET  …/pedido/sugestoes?praca&atracao&claquete&exibe&artes → { parecidas (cards da tela), igual, prazoSugerido? (#293) }
      //   POST …/pedido { acao: 'juntar', producao, artes, classificacao } ou { acao: 'criar', claquete, praca, artes,
      //        classificacao, atracao?, prazo? } → { pedido, producao, frase, aviso? }
      //   POST …/pedido/desfazer { pedido } → { desfeito, producao, aviso? }
      if (!pode(eu, 'pedir-arte')) return json(res, 403, { erro: 'Pedir arte sem roteiro é de quem tem a permissão "pedir arte": o redator continua pela Fila.' });
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const atracaoDaClaquete = (claquete) => atracaoPelaClaquete(claquete, programas, pracas);
      const aTela = (id) => comAsVersoes(producoes.umaNaTela(id, atracaoDaClaquete));
      const nome = pessoas.designerDoEmail(eu.email)?.nome || (await areas.quemE(eu.email, cadastros).catch(() => null))?.editor?.nome || eu.nome || eu.email;
      const ctx = { trello, pracas, email: eu.email, nome, pode: (praca) => pode(eu, 'pedir-arte', praca), aTela, atracaoDaClaquete, etiquetasDoQuadro };
      const o = doPedido[1] ?? '';
      const doRascunho = chaveDoRascunho(eu.email);
      const oRascunho = () => {
        const r = pedidoAvulso.rascunhoDe(eu.email);
        return r && { ...r, anexos: anexos.doCard(doRascunho) };
      };
      if (req.method === 'GET' && !o) {
        // as praças do Trello em que a pessoa pede e, depois delas, as sem opção no Trello (#282: os Filmes, os VTs), que
        // ficam com a praça que a claquete diz (o servidor confere ao criar)
        const doTrello = pracasDoTrello(pracas).filter((x) => pode(eu, 'pedir-arte', x.sigla)).map((x) => x.sigla);
        const minhas = doTrello.length ? [...doTrello, ...pracas.filter((x) => x.semOpcao).map((x) => x.sigla)] : [];
        return json(res, 200, { atracoes: programas.map((x) => ({ nome: x.nome, chaves: x.chaves ?? [] })), pracas: minhas, nomes: Object.fromEntries(pracas.filter((x) => x.semOpcao).map((x) => [x.sigla, x.nome])), praca: eu.pracas?.length === 1 ? eu.pracas[0] : (doTrello.length === 1 ? doTrello[0] : ''), rascunho: oRascunho() });
      }
      // o rascunho (#289): PUT { rascunho, voltar? (os anexos do descarte desfeito) } guarda (o vazio apaga); DELETE
      // descarta, com os anexos (tirados: o desfazer devolve), e responde o que foi descartado
      if (o === 'rascunho') {
        if (req.method === 'DELETE') {
          const r = pedidoAvulso.rascunhoDe(eu.email);
          const tirados = anexos.doCard(doRascunho).map((a) => a.id);
          for (const id of tirados) anexos.tirarDoCard(id);
          pedidoAvulso.apagarRascunho(eu.email);
          return json(res, 200, { rascunho: r, anexos: tirados });
        }
        if (req.method !== 'PUT') return json(res, 405, { erro: 'Método não permitido.' });
        const corpo = (await lerCorpo(req, 16_384, 'Rascunho')) ?? {};
        for (const id of Array.isArray(corpo.voltar) ? corpo.voltar.slice(0, 50) : []) if (anexos.umDoCard(id)?.producao === doRascunho) anexos.voltarDoCard(id);
        pedidoAvulso.guardarRascunho(eu.email, corpo.rascunho, anexos.doCard(doRascunho).length);
        return json(res, 200, { rascunho: oRascunho() });
      }
      // os anexos do rascunho (#289): incluir (POST …/pedido/anexo, o arquivo no corpo e o nome em x-arquivo) e tirar
      // ({ anexo }); ficam no PROMeiro, ligados à pessoa, até o pedido ser salvo
      if (o === 'anexo' || o === 'anexo/tirar') {
        if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
        if (o === 'anexo/tirar') {
          const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
          const a = anexos.umDoCard(String(corpo.anexo ?? ''));
          if (!a || a.producao !== doRascunho) return json(res, 404, { erro: 'Esse anexo não está no seu pedido.' });
          anexos.tirarDoCard(a.id);
          return json(res, 200, { ok: true });
        }
        const recebido = await arquivoDoCorpo(req);
        if (recebido.recusa) return json(res, recebido.recusa.status, recebido.recusa.corpo);
        const novo = anexos.guardarDoCard({ producao: doRascunho, nome: recebido.nome, mime: tipoAceito(recebido.nome).mime, dados: recebido.dados, quem: nome });
        const { producao: _p, card: _c, trello: _t, tirado: _x, ...comoMostra } = anexos.umDoCard(novo.id);
        return json(res, 200, { anexo: comoMostra });
      }
      if (req.method === 'GET' && o === 'sugestoes') {
        const b = new URL(req.url, 'http://x').searchParams;
        const r = pedidoAvulso.sugestoes({ praca: (b.get('praca') ?? '').slice(0, 20), atracao: (b.get('atracao') ?? '').slice(0, 120), claquete: (b.get('claquete') ?? '').slice(0, 120) }, { atracaoDaClaquete, pracas });
        // o prazo sugerido (#293) pela exibição que a pessoa escreveu na claquete, e as artes do rascunho
        const exibe = b.get('exibe') ?? '';
        const prazoSugerido = ehDiaDoPrazo(exibe) ? producoes.sugerirPrazo({ praca: b.get('praca') ?? '', artes: Number(b.get('artes') ?? '') || null, exibe }) : null;
        return json(res, 200, { parecidas: r.parecidas.map((c) => comAsVersoes(c)), igual: r.igual, ...(prazoSugerido ? { prazoSugerido } : {}) });
      }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 16_384, 'Pedido')) ?? {};
      if (o === 'desfazer') {
        const r = await pedidoAvulso.desfazer(corpo, ctx);
        if (r.status !== 200) return json(res, r.status, r.corpo);
        // o aviso ao designer sai junto
        if (r.corpo.comentario) conversaDoCard.apagar(r.corpo.comentario, { email: eu.email }, new Date().toISOString());
        if (r.corpo.producao?.id) await sincronizarAutomaticas(r.corpo.producao.id);
        console.log(`[pedido] ${eu.email} desfez o pedido ${String(corpo.pedido)} (${r.corpo.desfeito})`);
        return json(res, 200, { ...r.corpo, producao: r.corpo.producao?.id ? aTela(r.corpo.producao.id) : null });
      }
      let r;
      if (corpo.acao === 'juntar') r = await pedidoAvulso.juntar(corpo, ctx);
      else if (corpo.acao === 'criar') r = await pedidoAvulso.criar(corpo, { ...ctx, atracoes: programas });
      else return json(res, 400, { erro: 'O pedido é juntar ou criar.' });
      if (r.status !== 200 && r.status !== 201) return json(res, r.status, r.corpo);
      const id = r.corpo.producao?.id;
      // o rascunho (#289) vira o pedido: os anexos já enviados passam para a Produção (e o card do Trello, como o
      // incluir do card aberto), e o rascunho some
      const salva = id ? producoes.uma(id) : null;
      if (salva) {
        const avisos = [];
        for (const a of anexos.doCard(doRascunho)) {
          if (!anexos.passarParaAProducao(a.id, doRascunho, salva.id, salva.cardId)) continue;
          producoes.doPROMeiro(salva.id, [{ tipo: 'anexo-incluido', campo: a.nome, antes: null, depois: a.nome }], { email: eu.email, nome });
          const aviso = await espelharOAnexo(salva, a);
          if (aviso) avisos.push(aviso);
        }
        if (avisos.length) r.corpo.aviso = [r.corpo.aviso, ...avisos].filter(Boolean).join(' ');
      }
      pedidoAvulso.apagarRascunho(eu.email);
      // as automáticas da arte (#237): a Alteração que entrou (ou a solta, no card novo) põe a "Alteração"
      if (id) await sincronizarAutomaticas(id);
      // o aviso ao designer (#246, como numa menção): quem já está na Produção juntada recebe a bolinha no topo
      if (corpo.acao === 'juntar' && id) {
        const p = producoes.uma(id);
        const emails = pessoas.designersAtivos().filter((d) => d.email && (p?.designers ?? []).some((n) => nomeComparavel(n) === nomeComparavel(d.nome))).map((d) => d.email.toLowerCase());
        const avisos = avisosDaConversa({ autor: eu.email, citadas: emails });
        if (avisos.length) {
          const comentario = conversaDoCard.criar({ producao: id, autor: { email: eu.email, nome }, papel: await papelDe(eu.email), texto: pedidoAvulso.fraseDoAviso(r.corpo.itens ?? [], corpo.classificacao), avisos, em: new Date().toISOString() });
          pedidoAvulso.comComentario(r.corpo.pedido, comentario.id);
          void cache.publicar(FILA, { tipo: 'comentarios', id: `card:${id}`, por: eu.email }).catch(() => {});
        }
      }
      console.log(`[pedido] ${eu.email} ${corpo.acao === 'juntar' ? 'juntou um pedido a' : 'criou pelo pedido'} ${r.corpo.producao?.claquete ?? id}${r.corpo.aviso ? ` (${r.corpo.aviso})` : ''}`);
      return json(res, r.status, { ...r.corpo, producao: id ? aTela(id) : null, aberta: id ? await abertaNaTela(id, eu) : null });
    }
    const doCardAberto = /^\/api\/producoes\/(atracao|designer|designer-da-arte|arte|fogo|ia)$/.exec(caminho);
    if (doCardAberto) {
      // o card aberto (#160), para quem está ligado a um designer: a atração { producao,
      // atracao ('' desliga) }, o designer { producao, designer, entra }, a arte { producao, arte, acao (marcar,
      // desmarcar, apagar, voltar, incluir) }, o fogo { producao, arte, nivel? }, o uso de IA (#548, como o fogo) e o
      // designer da arte (#541) { producao, arte, designer, entra }. Escreve no Trello (o membro,
      // o checklist; a única leitura é a do checklist do card que muda), grava os eventos; só a atração vai ao Teable (#173,
      // o link da linha do card na produção da arte). Responde
      // { feito, producao (o card da tela), aberta (como /api/producoes/aberta) }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      // a atração, os designers e as artes são de quem mexe nas Produções (#233: o editor vê o card só para ler); quem
      // edita chamadas inclui alteração (#234), e só isso
      // #364, #395: o designer do card mexe nas artes, no fogo e na atração do card dele, mesmo sem a permissão de
      // atribuir arte; os designers do card continuam pedindo a permissão. #541: o designer da arte é como as artes
      // a complexidade e o uso de IA são do designer do card também quando ele atribui arte em outra praça
      const dasMarcas = doCardAberto[1] === 'fogo' || doCardAberto[1] === 'ia';
      const doCard = (dasMarcas || !pode(eu, 'producoes')) && doCardAberto[1] !== 'designer' ? designerDoCard(eu, corpo.producao) : null;
      const soAlteracao = !doCard && !pode(eu, 'producoes') && pode(eu, 'editar') && doCardAberto[1] === 'arte';
      if (!pode(eu, 'producoes') && !soAlteracao && !doCard) return json(res, 403, { erro: 'Mexer no card da Produção é de quem atribui arte: o seu papel só vê.' });
      // a praça (#203): mexer na Produção vale só nas praças da pessoa (o designer do card, no card dele)
      const naPraca = doCard ? null : recusaNaPraca(eu, 'producoes', corpo.producao);
      if (naPraca) return json(res, 403, { erro: naPraca });
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const aTela = (id) => comAsVersoes(producoes.umaNaTela(id, (claquete) => atracaoPelaClaquete(claquete, programas, pracas)));
      // quem só inclui alteração (o editor) assina com o nome do cadastro de editor, sem a ligação de designer
      const comoEditor = soAlteracao ? { nome: (await areas.quemE(eu.email, cadastros).catch(() => null))?.editor?.nome || eu.nome || eu.email, membro: '' } : null;
      // #339: marcar a arte na lista, a complexidade e o uso de IA são de quem atribui arte (o administrador também), mesmo
      // sem a ligação de designer: assina com o nome da pessoa
      const marca = (dasMarcas || (doCardAberto[1] === 'arte' && ['marcar', 'desmarcar'].includes(corpo.acao))) && pode(eu, 'producoes');
      const comoQuemAtribui = marca ? { nome: eu.nome || eu.email, membro: '' } : null;
      const ctx = { trello, pracas, email: eu.email, designer: comoEditor ?? pessoas.designerDoEmail(eu.email) ?? comoQuemAtribui, aTela, soAlteracao };
      const o = doCardAberto[1];
      let r;
      if (o === 'atracao') r = await ligarAtracaoNaProducao(corpo, eu, ctx);
      else if (o === 'designer') r = await cardDaProducao.designer(corpo, { ...ctx, designers: pessoas.designersAtivos() });
      else
        r = await naVezDaArte(String(corpo.producao).trim(), [corpo.alteracao === true ? comOPrefixo(String(corpo.arte ?? '')) : corpo.arte], () => {
          if (o === 'designer-da-arte') return cardDaProducao.designerDaArte(corpo, { ...ctx, designers: pessoas.designersAtivos() });
          return o === 'arte' ? cardDaProducao.arte(corpo, ctx) : fogoNaTela(corpo, ctx, o === 'ia' ? 'ia' : 'fogo');
        });
      // a arte que já está na Produção: a recusa leva o card de agora, para a tela seguir com ela
      if (o === 'arte' && corpo.acao === 'incluir' && r.status === 409) return json(res, 409, { ...r.corpo, aberta: await abertaNaTela(corpo.producao, eu) });
      if (r.status !== 200) return json(res, r.status, r.corpo);
      // #347: a arte do pedido apagada, devolvida (o desfazer) ou incluída também regrava a coluna das artes e a quantidade
      // no Teable (só as do pedido: a alteração tem a lista dela e não vai à coluna)
      if (o === 'arte' && ['apagar', 'voltar', 'incluir'].includes(corpo.acao) && r.corpo.feito?.eventos?.length && corpo.alteracao !== true && !ehAlteracao(String(corpo.arte ?? ''))) {
        const avisos = await mudancaDeArte.noTeable(r.corpo.producao?.id ?? String(corpo.producao));
        if (avisos.length && !r.corpo.aviso) r.corpo.aviso = avisos[0];
      }
      // as automáticas da arte (#237): marcar a última arte põe o "Em aprovação"; a alteração, a "Alteração"
      if (o === 'arte') await sincronizarAutomaticas(r.corpo.producao?.id ?? String(corpo.producao));
      return json(res, 200, { ...r.corpo, aberta: await abertaNaTela(r.corpo.producao?.id ?? corpo.producao, eu) });
    }
    if (caminho === '/api/producoes' || caminho === '/api/producoes/recarregar') return rotaDasProducoes(req, res, eu, caminho);
    if (caminho === '/api/linha-do-tempo') {
      // a Linha do tempo (#89): para qualquer pessoa logada, porque é só a leitura do trabalho (quando entrou, quem
      // pegou, quando saiu), o mesmo que a equipe toda vê no card do Trello; sem os ids do Trello. As Produções inteiras
      // (a carga, os ids) continuam só para administradores, em /api/producoes
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const busca = new URL(req.url, 'http://x').searchParams;
      const card = (busca.get('card') ?? '').trim().slice(0, 100);
      const producao = (busca.get('producao') ?? '').trim().slice(0, 100);
      if (!card && !producao) return json(res, 400, { erro: 'Falta o card ou a Produção.' });
      return json(res, 200, producoes.linhaDoTempo({ card, producao }));
    }
    if (leituraDasPendencias.caminhos.includes(caminho)) return leituraDasPendencias.rota(req, res, eu, caminho);
    if (caminho === '/api/cadastros/ilhas' || caminho.startsWith('/api/cadastros/ilhas/')) return rotaDasIlhas(req, res, eu, caminho);
    if (caminho === '/api/escala-da-arte' || caminho.startsWith('/api/escala-da-arte/')) return rotaDaEscalaDaArte(req, res, eu, caminho);
    if (caminho === '/api/cadastros/padeiros' || caminho.startsWith('/api/cadastros/padeiros/')) return rotaDosPadeiros(req, res, eu, caminho);
    if (caminho === '/api/cadastros' || caminho.startsWith('/api/cadastros/')) return rotaDosCadastros(req, res, eu, caminho);
    if (caminho === '/api/pauta/semana' || caminho === '/api/pauta/dia') {
      // a Semana (#94) e o Dia (#97) da Pauta, para qualquer pessoa logada: lidos do Postgres do Teable (só
      // leitura), nada do Trello. Na Semana, ?inicio= é qualquer dia dela; no Dia, ?dia= (sem eles, hoje, em São Paulo).
      // Com o banco fora do ar, da última cópia local (#99: `origem` e `copiaEm` dizem)
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const busca = new URL(req.url, 'http://x').searchParams;
      const ehDia = caminho === '/api/pauta/dia';
      const doTeable = ehDia ? await pauta.dia(diaOuHoje(busca.get('dia') ?? '')) : await pauta.semana(segundaDaSemana(busca.get('inicio') ?? ''));
      // o dia publicado no PROMeiro (#127) entra junto (a regra em src/modelo/pautaPublicada.ts): antes da virada, a do
      // Teable fica inteira e do publicado entra só o que o Teable ainda não tem no dia; depois (#134), no dia que o
      // PROMeiro gravou no Teable vale o publicado, e as linhas do Teable daquele dia (o espelho) saem
      const dias = ehDia ? [doTeable.dia] : doTeable.dias;
      // sem o Teable (#424), o PROMeiro manda: o dia publicado vale inteiro, por cima do que a carga inicial trouxe
      const publicadas = comAsQueValem(escala.publicadas(dias[0], dias.at(-1)));
      if (pode(eu, 'pauta')) lembrarAsMostradas(doTeable.linhas);
      const dosDias = claquetesDosDias(dias[0]);
      const juntas = juntarPorPraca(doTeable.linhas, publicadas, dosDias);
      const s = { ...doTeable, linhas: juntas, editores: ehDia ? colunasDoDia(juntas).map((c) => c.editor) : ordemDosEditores(juntas) };
      // a claquete com a produção da arte (#96): as Produções do PROMeiro (sem ler o Teable de novo), pela chave, com a
      // tolerância da busca do editor (sem a versão, sem a praça)
      const desde = new Date(Date.parse(`${s.inicio ?? s.dia}T12:00:00Z`) - 120 * 86_400_000).toISOString();
      // cada Produção com as versões lidas do roteiro dela (#152), o valor inicial da claquete sem código no nome, e as
      // campanhas dela (#181): a etiqueta da claquete sai deste cruzamento, a claquete não guarda nada
      const campanhasDe = campanhas.porProducao();
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const daPauta = producoes.naPauta(desde, (claquete) => atracaoPelaClaquete(claquete, programas, pracas));
      // as versões montadas de cada Produção (#407): a Pauta mostra cada letra com a edição e a arte
      const montadasDe = versoesMontadas.todas();
      // #424: quem monta a pauta vê cada claquete onde o rascunho a põe (comORascunho), marcada "no rascunho"
      const comAsDoRascunho = pode(eu, 'pauta') ? comORascunhoDosDias(s.linhas, dias, publicadas, dosDias) : s.linhas;
      // cruza com a lista repartida entre os pedidos: o índice dela já está montado, e a atração não entra no cruzamento
      const cruzadasSo = cruzarNosDias(comAsDoRascunho, dias);
      // o que é caro de ler vai só nas Produções que casaram (o cruzamento não olha nada disso)
      const achadas = new Set(cruzadasSo.flatMap((l) => l.producoes ?? []).map((p) => p.id));
      const casaram = new Map(daPauta.filter((p) => achadas.has(p.id)).map((p) => [p.id, p]));
      // os caminhos da arte (#202): pelo card de cada Produção, no registro do projeto do Padeiro; sem projeto, nada
      const cardDe = producoes.cardsDe([...casaram.keys()]);
      const caminhosDe = await geracao.caminhosDaArte.dosCards(Object.values(cardDe));
      for (const [id, p] of casaram) {
        const { lidas } = claquetes.roteiroDaProducao(id);
        const caminhos = caminhosDe[cardDe[id]];
        const montadas = montadasDe.get(id);
        casaram.set(id, { ...p, ...(lidas.length ? { versoesLidas: lidas } : {}), campanhas: campanhasDe(id), ...(caminhos ? { caminhos } : {}), ...(montadas?.length ? { montadas } : {}) });
      }
      const cruzadas = cruzadasSo.map((l) => (l.producoes ? { ...l, producoes: l.producoes.map((p) => casaram.get(p.id)) } : l));
      // só as claquetes que casam com uma Produção (#199, ADR 0008): a tarefa e a claquete sem Produção ficam no
      // Teable, fora da tela; a info e o aviso (e o recado do dia) ficam. Os editores saem do que ficou
      // a claquete marcada como editada no card (#233) vai com a marca: ela vale mais que a estimativa da tela
      // as etiquetas da edição da claquete (#237) também
      const { edicaoDe, etiquetasDe } = marcasDosDias(dias[0], dias.at(-1), cruzadas);
      const linhas = soAsQueCasam(cruzadas).linhas.map((l) => {
        const estado = l.tipo === 'claquete' ? edicaoDe(l) : null;
        const postas = l.tipo === 'claquete' ? etiquetasDe(l) : null;
        const comEtiquetas = postas ? { ...l, etiquetas: postas } : l;
        return estado === 'editada' ? { ...comEtiquetas, editada: true } : estado === 'editando' ? { ...comEtiquetas, editando: true } : comEtiquetas;
      });
      const naTela = { ...s, editores: ehDia ? colunasDoDia(linhas).map((c) => c.editor) : ordemDosEditores(linhas) };
      // os filtros pessoais (#99): "Só as minhas" pelo editor ligado ao e-mail (#106), "Com arte minha" pelo designer
      // do e-mail (#110); o resumo, da pauta inteira, só para administradores
      const voce = { editor: (await areas.quemE(eu.email, cadastros)).editor?.nome ?? null, designer: pessoas.designerDoEmail(eu.email)?.nome ?? null };
      const filtro = ehFiltroDaPauta(busca.get('filtro')) ? busca.get('filtro') : null;
      const vistas = filtro ? filtrarAPauta(linhas, filtro, voce) : linhas;
      const editores = !filtro ? naTela.editores : ehDia ? colunasDoDia(vistas).map((c) => c.editor) : ordemDosEditores(vistas);
      // o resumo do administrador olha a pauta inteira, com o que ficou de fora
      const resumo = pode(eu, 'manutencao') ? { resumo: resumoDaPauta(cruzadas, s.alteradoEm) } : {};
      // quem está fora (#128): todos veem "fora"; o motivo e a observação, só quem monta a pauta ou tem a Escala da
      // edição (#380) e os administradores; e quem a planilha diz que está fora (DM, folga, férias), sem o motivo, junto
      // das ausências do PROMeiro
      const daEscala = await escalaDaPauta(dias, publicadas);
      const fora = foraPelaPlanilha(foraNaPauta(ausencias.noPeriodo(dias[0], dias.at(-1)), dias, veOMotivoDaAusencia(eu.permissoes)), daEscala.foraDaPlanilha);
      // a ilha, o turno e quem divide a ilha de cada editor em cada dia (o mock-up), da planilha ou da escala publicada;
      // os turnos da edição (#392), para a Pauta pôr no turno quem não está na escala
      const turnos = turnosDaConfiguracao(configuracao.valores());
      // a escala do design, com o nome que as Produções usam; o motivo da ausência, só para quem administra
      const doDesign = pessoasDaArte().map((p) => ({ email: p.email, nome: pessoas.designerDoEmail(p.email)?.nome ?? p.nome }));
      const design = designNaPauta(dias, doDesign, escalaDaArteComPonto(dias[0], dias.at(-1)), turnosDaConfiguracao(configuracao.valores(), 'arte'), { comMotivo: pode(eu, 'configuracao') });
      // #402: as pessoas com o e-mail do cadastro (a cor da bolinha do editor no card das Produções da edição, a mesma do
      // card aberto)
      const pessoasDaPauta = await pessoasDosCards([vistas, editores, naTela]);
      return json(res, 200, { ...naTela, editores, linhas: vistas, filtro, voce, fora, escala: daEscala.escala, design, turnos, pessoas: pessoasDaPauta, ...resumo });
    }
    const doAnexoDoCard = /^\/api\/producoes\/anexo(?:\/(tirar|voltar|trello|da-conversa))?$/.exec(caminho);
    if (doAnexoDoCard) {
      // os anexos do card aberto (#235): incluir (POST /api/producoes/anexo?producao=<id>, o arquivo no corpo e o nome em
      // x-arquivo), tirar, voltar (o desfazer) e tentar de novo o Trello ({ producao, anexo }). Quem mexe na Produção (na
      // praça). O PROMeiro guarda primeiro (no banco: entra no backup) e o card do Trello recebe a cópia nos anexos dele;
      // o Trello que falha deixa o anexo só no PROMeiro, com o motivo. #530: …/anexo/da-conversa { producao, arquivo } põe
      // no card a cópia de um arquivo da conversa, ligada a ele: pôr de novo não duplica (o tirado volta). Responde
      // { anexo?, aberta, aviso? }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const o = doAnexoDoCard[1] ?? 'incluir';
      const corpo = o === 'incluir' ? { producao: new URL(req.url, 'http://x').searchParams.get('producao') ?? '' } : ((await lerCorpo(req, 4096, 'Pedido')) ?? {});
      // os anexos do Pedido avulso (#211): quem pediu há pouco anexa na Produção do pedido, sem mexer nas outras
      const doPedidoRecente = o === 'incluir' && pode(eu, 'pedir-arte') && pedidoAvulso.recenteDe(String(corpo.producao ?? ''), eu.email);
      // #395: o designer do card também, no card dele
      const doCard = !pode(eu, 'producoes') && !doPedidoRecente && !!designerDoCard(eu, corpo.producao);
      if (!pode(eu, 'producoes') && !doPedidoRecente && !doCard) return json(res, 403, { erro: 'Os anexos do card são de quem mexe na Produção: o seu papel só vê.' });
      const naPraca = doCard ? null : recusaNaPraca(eu, doPedidoRecente ? 'pedir-arte' : 'producoes', corpo.producao);
      if (naPraca) return json(res, 403, { erro: naPraca });
      const p = typeof corpo.producao === 'string' && corpo.producao ? producoes.uma(corpo.producao.trim().slice(0, 100)) : null;
      if (!p) return json(res, 404, { erro: 'Essa Produção não existe mais.' });
      const quem = { email: eu.email, nome: pessoas.designerDoEmail(eu.email)?.nome || eu.nome || eu.email };
      const semTrello = !trello?.config?.chave || !trello?.config?.token;
      const espelhar = (a) => espelharOAnexo(p, a);
      let aviso = '';
      let anexo;
      if (o === 'incluir') {
        const recebido = await arquivoDoCorpo(req);
        if (recebido.recusa) return json(res, recebido.recusa.status, recebido.recusa.corpo);
        const { nome, dados } = recebido;
        const novo = anexos.guardarDoCard({ producao: p.id, card: p.cardId, nome, mime: tipoAceito(nome).mime, dados, quem: quem.nome });
        producoes.doPROMeiro(p.id, [{ tipo: 'anexo-incluido', campo: novo.nome, antes: null, depois: novo.nome }], quem);
        aviso = await espelhar(novo);
        anexo = anexos.umDoCard(novo.id);
      } else if (o === 'da-conversa') {
        const arquivo = conversaDoCard.arquivoDoComentario(p.id, String(corpo.arquivo ?? ''));
        if (!arquivo) return json(res, 404, { erro: 'Esse arquivo não está mais na conversa.' });
        const ja = anexos.daConversaNoCard(p.id, arquivo.id);
        if (ja?.tirado) {
          anexos.voltarDoCard(ja.id);
          producoes.doPROMeiro(p.id, [{ tipo: 'anexo-incluido', campo: ja.nome, antes: null, depois: ja.nome }], quem);
          if (!ja.trello) aviso = await espelhar(ja);
        } else if (!ja) {
          const novo = anexos.guardarDoCard({ producao: p.id, card: p.cardId, nome: arquivo.nome, mime: arquivo.mime, dados: arquivo.dados, quem: quem.nome, daConversa: arquivo.id });
          producoes.doPROMeiro(p.id, [{ tipo: 'anexo-incluido', campo: novo.nome, antes: null, depois: novo.nome }], quem);
          console.log(`[conversa] ${eu.email} pôs ${arquivo.nome} no card de ${p.id}`);
          aviso = await espelhar(novo);
        }
        anexo = anexos.daConversaNoCard(p.id, arquivo.id);
      } else {
        const a = anexos.umDoCard(String(corpo.anexo ?? ''));
        if (!a || a.producao !== p.id) return json(res, 404, { erro: 'Esse anexo não está nesta Produção.' });
        if (o === 'tirar') {
          if (!a.tirado) {
            anexos.tirarDoCard(a.id);
            producoes.doPROMeiro(p.id, [{ tipo: 'anexo-tirado', campo: a.nome, antes: a.nome, depois: null }], quem);
            if (a.trello && a.card) {
              try {
                if (semTrello) throw new Error('o Trello não está configurado');
                await trello.tirarAnexoDoCard(a.card, a.trello);
                anexos.noTrello(a.id, {});
              } catch (e) {
                aviso = `O anexo ${a.nome} saiu do PROMeiro, mas continua no card do Trello: o Trello recusou (${e instanceof Error ? e.message : e}).`;
              }
            }
          }
        } else if (o === 'voltar') {
          if (a.tirado) {
            anexos.voltarDoCard(a.id);
            producoes.doPROMeiro(p.id, [{ tipo: 'anexo-incluido', campo: a.nome, antes: null, depois: a.nome }], quem);
            // o espelho que ficou no Trello (a falha ao tirar) continua lá; o que saiu vai de novo
            if (!a.trello) aviso = await espelhar(a);
          }
        } else {
          if (a.tirado) return json(res, 404, { erro: 'Esse anexo foi tirado do card.' });
          if (!a.trello) aviso = await espelhar(a);
        }
        anexo = anexos.umDoCard(a.id);
      }
      const { producao: _p, card: _c, trello: _t, tirado: _x, ...comoMostra } = anexo;
      return json(res, 200, { anexo: comoMostra, aberta: await abertaNaTela(p.id, eu), ...(aviso ? { aviso } : {}) });
    }
    if (caminho === '/api/producoes/etiqueta') {
      // a etiqueta da arte (#237): { producao, etiqueta (o nome, uma do quadro do Trello), poe }. Quem atribui arte (na
      // praça). O PROMeiro grava primeiro; o card do Trello recebe a etiqueta do quadro (sem criar nenhuma), e o Trello
      // que falha só traz o aviso. As automáticas e o IGNORAR não se escolhem. Responde { feito, producao, aberta, aviso? }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      // #395: o designer do card também, no card dele
      const doCard = !pode(eu, 'producoes') && !!designerDoCard(eu, corpo.producao);
      if (!pode(eu, 'producoes') && !doCard) return json(res, 403, { erro: 'As etiquetas da arte são de quem atribui arte ou do designer do card.' });
      const naPraca = doCard ? null : recusaNaPraca(eu, 'producoes', corpo.producao);
      if (naPraca) return json(res, 403, { erro: naPraca });
      const p = typeof corpo.producao === 'string' ? producoes.uma(corpo.producao.trim().slice(0, 100)) : null;
      if (!p || p.arquivada) return json(res, 404, { erro: 'Essa Produção não está mais na tela.' });
      if (typeof corpo.poe !== 'boolean') return json(res, 400, { erro: 'Falta dizer se a etiqueta entra (true) ou sai (false).' });
      const doQuadro = (await etiquetasDoQuadro());
      const escolha = escolhasDaArte(doQuadro).find((e) => etiquetaComparavel(e.nome) === etiquetaComparavel(String(corpo.etiqueta ?? '')));
      if (!escolha) return json(res, 400, { erro: 'Essa etiqueta não é uma escolha: só as do quadro do Trello, sem as automáticas.' });
      const quem = { email: eu.email, nome: pessoas.designerDoEmail(eu.email)?.nome || eu.nome || eu.email };
      etiquetas.mudarArte(p.id, escolha.nome, corpo.poe, eu.email);
      producoes.doPROMeiro(p.id, [{ tipo: 'etiqueta', campo: escolha.nome, antes: corpo.poe ? null : 'posta', depois: corpo.poe ? 'posta' : null }], quem);
      let aviso = '';
      const trelloFeito = [];
      if (p.cardId) {
        try {
          if (!trello?.config?.chave || !trello?.config?.token) throw new Error('o Trello não está configurado');
          await (corpo.poe ? trello.porEtiquetaNoCard(p.cardId, escolha.id) : trello.tirarEtiquetaDoCard(p.cardId, escolha.id));
          trelloFeito.push(corpo.poe ? 'etiqueta-posta' : 'etiqueta-tirada');
        } catch (e) {
          aviso = `A etiqueta mudou só no PROMeiro: o Trello recusou (${e instanceof Error ? e.message : e}).`;
        }
      }
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      return json(res, 200, { feito: { eventos: ['etiqueta'], trello: trelloFeito }, producao: comAsVersoes(producoes.umaNaTela(p.id, (claquete) => atracaoPelaClaquete(claquete, programas, pracas))), aberta: await abertaNaTela(p.id, eu), ...(aviso ? { aviso } : {}) });
    }
    if (caminho === '/api/pauta/etiqueta') {
      // a etiqueta da edição (#237), na claquete daquela posição da Pauta: { producao, dia, claquete, etiqueta (o id na
      // lista), poe }. Quem edita chamadas; as automáticas não se põem à mão. Só no PROMeiro, com a linha do tempo da
      // Produção. Responde { ok, aberta }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'editar')) return json(res, 403, { erro: 'As etiquetas da edição são de quem edita as chamadas.' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      const dia = typeof corpo.dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(corpo.dia) ? corpo.dia : '';
      const claquete = typeof corpo.claquete === 'string' ? corpo.claquete.trim().slice(0, 300) : '';
      const producao = typeof corpo.producao === 'string' ? corpo.producao.trim().slice(0, 100) : '';
      const etiqueta = etiquetas.listaDaEdicao().find((e) => e.id === corpo.etiqueta);
      if (!dia || !claquete || typeof corpo.poe !== 'boolean') return json(res, 400, { erro: 'Falta o dia, a claquete ou se a etiqueta entra.' });
      if (!etiqueta || etiqueta.automatica) return json(res, 400, { erro: 'Essa etiqueta não é uma escolha da edição.' });
      if (producao && !producoes.uma(producao)) return json(res, 404, { erro: 'Essa Produção não existe mais.' });
      etiquetas.mudarEdicao({ dia, claquete: await comAsMarcasNoNome(dia, claquete), etiqueta: etiqueta.id, poe: corpo.poe, email: eu.email });
      const nome = (await areas.quemE(eu.email, cadastros).catch(() => null))?.editor?.nome || eu.nome || eu.email;
      if (producao) producoes.doPROMeiro(producao, [{ tipo: 'etiqueta-da-edicao', campo: etiqueta.nome, antes: corpo.poe ? null : dia, depois: corpo.poe ? dia : null }], { email: eu.email, nome });
      return json(res, 200, { ok: true, aberta: producao ? await abertaNaTela(producao, eu) : null });
    }
    if (caminho === '/api/etiquetas-da-arte') {
      // as escolhas das etiquetas da arte (#237): as do quadro do Trello (lidas no máximo a cada 10 minutos), sem o
      // IGNORAR, sem as da etapa e sem as automáticas, com o tom da cor na paleta do app
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      return json(res, 200, { escolhas: escolhasDaArte(await etiquetasDoQuadro()).map((e) => ({ nome: e.nome, tom: tomDaCorDoTrello(e.cor) })) });
    }
    if (caminho === '/api/etiquetas-da-edicao') {
      // a lista das etiquetas da edição (#237): GET para quem está logado; PUT { lista } para quem monta a pauta
      if (req.method === 'GET') return json(res, 200, { lista: etiquetas.listaDaEdicao() });
      if (req.method !== 'PUT') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'pauta')) return json(res, 403, { erro: 'A lista das etiquetas da edição é de quem monta a pauta.' });
      const corpo = (await lerCorpo(req, 16384, 'Pedido')) ?? {};
      const lista = Array.isArray(corpo.lista) ? corpo.lista.map((e) => ({ id: String(e?.id ?? '').slice(0, 60), nome: String(e?.nome ?? '').trim(), cor: e?.cor, ...(e?.automatica ? { automatica: true } : {}) })) : null;
      const recusa = lista ? recusaDaListaDaEdicao(lista) : 'Falta a lista.';
      if (recusa) return json(res, 400, { erro: recusa });
      // as automáticas continuam automáticas (a regra depende delas), quem quer que mande
      const iniciais = new Map(etiquetas.listaDaEdicao().filter((e) => e.automatica).map((e) => [e.id, true]));
      etiquetas.salvarListaDaEdicao(lista.map((e) => ({ ...e, ...(iniciais.has(e.id) ? { automatica: true } : {}) })));
      return json(res, 200, { lista: etiquetas.listaDaEdicao() });
    }
    // a conversa do card aberto universal (#246)
    const daConversa = /^\/api\/producoes\/([^/]+)\/conversa(?:\/(visto|arquivo)|\/([\w-]{6,80})\/(editar|apagar|voltar))?$/.exec(caminho);
    if (daConversa) return rotaDaConversa(req, res, eu, decodeURIComponent(daConversa[1]), daConversa[2] ?? daConversa[4], daConversa[3]);
    if (caminho === '/api/producoes/arte-em-duvida') {
      // "qual arte é esta?" (#347): a arte do texto mudada que não casou sozinha com nenhuma do card (duas ou mais
      // parecidas, sem nome de antes). { producao, texto (o nome no texto), arte (a do card que é ela), desfazer? }: a
      // arte do card ganha o nome do texto pela mudança de arte (a Produção, o checklist do Trello, a coluna do Teable e
      // a linha do tempo), com quem apontou; o desfazer devolve o nome de antes e a pergunta. Os dois são de quem mexe
      // nas Produções. Responde { ok, aviso?, aberta }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      const producao = typeof corpo.producao === 'string' ? corpo.producao.trim().slice(0, 100) : '';
      // #395: o designer do card também responde, no card dele
      const doCard = !pode(eu, 'producoes') && !!designerDoCard(eu, producao);
      if (!pode(eu, 'producoes') && !doCard) return json(res, 403, { erro: 'Mexer nas artes é de quem atribui arte ou do designer do card.' });
      if (!producao || !producoes.uma(producao)) return json(res, 404, { erro: 'Essa Produção não existe mais.' });
      const naPraca = doCard ? null : recusaNaPraca(eu, 'producoes', producao);
      if (naPraca) return json(res, 403, { erro: naPraca });
      const [texto, arte] = [corpo.texto, corpo.arte].map((x) => (typeof x === 'string' ? x.trim().slice(0, 500) : ''));
      if (!texto || !arte) return json(res, 400, { erro: 'Falta a arte do texto e a do card.' });
      const quem = { email: eu.email, nome: eu.nome || eu.email };
      const k = chaveDeArte;
      return naVezDaArte(producao, [texto, arte], async () => {
        const artes = producoes.uma(producao)?.artes ?? [];
        let feito;
        if (corpo.desfazer === true) {
          // o desfazer: a arte volta ao nome de antes, e a pergunta volta
          const atual = artes.find((a) => k(a) === k(texto));
          if (!atual || artes.some((a) => k(a) === k(arte))) return json(res, 409, { erro: 'Essa arte já mudou de novo: não dá para desfazer.' });
          const desfaz = producoes.ultimaApontada(producao, arte, atual);
          feito = await mudancaDeArte.aplicar(producao, { deOnde: 'lista', quem, quando: new Date().toISOString(), renomear: [{ antes: atual, depois: arte }], desfaz });
          // a pergunta como estava (a tela a guardou para o desfazer): as opções valem só as que o card ainda tem
          const opcoes = Array.isArray(corpo.opcoes) ? corpo.opcoes.filter((o) => typeof o === 'string').map((o) => o.slice(0, 500)).slice(0, 20) : [];
          producoes.semDuvida(producao, texto, { texto, antes: typeof corpo.antes === 'string' ? corpo.antes.slice(0, 500) : '', opcoes: opcoes.length ? opcoes : [arte], quem, quando: new Date().toISOString() });
        } else {
          const duvida = producoes.artesEmDuvida(producao).find((d) => k(d.texto) === k(texto));
          const daCard = duvida?.opcoes.find((o) => k(o) === k(arte));
          if (!duvida || !daCard) return json(res, 409, { erro: 'Essa pergunta já foi respondida.' });
          feito = await mudancaDeArte.aplicar(producao, { deOnde: 'lista', quem, quando: new Date().toISOString(), renomear: [{ antes: daCard, depois: duvida.texto }], apontou: true });
          producoes.semDuvida(producao, texto);
        }
        avisarAsTelas();
        return json(res, 200, { ok: true, ...(feito.avisos?.length ? { aviso: feito.avisos[0] } : {}), aberta: await abertaNaTela(producao, eu) });
      });
    }
    if (caminho === '/api/producoes/renomear-arte') {
      // a arte renomeada na lista (#339), da revisão ou do card aberto: { producao, arte (o nome no card), nome (o novo),
      // desfazer? }. Muda só a cópia das artes do card (#487, ADR 0014: o roteiro não é reescrito) e vai ao Trello, ao
      // Teable e à linha do tempo pela mudança de arte. É também o "usar a do roteiro" (o nome de origem de volta). Quem
      // atribui arte na praça (o administrador também) e o designer do card. O desfazer devolve o nome de antes, marcado
      // como desfeito. Responde { ok, aviso?, aberta }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      const producao = typeof corpo.producao === 'string' ? corpo.producao.trim().slice(0, 100) : '';
      const p = producao ? producoes.uma(producao) : null;
      if (!p || p.arquivada) return json(res, 404, { erro: 'Essa Produção não existe mais.' });
      const designer = pessoas.designerDoEmail(eu.email);
      const mexe = podeMexerNaArte({ podeAtribuir: pode(eu, 'producoes') && !recusaNaPraca(eu, 'producoes', p.id), voce: designer?.nome ?? null, designers: p.designers });
      const [arte, nome] = [corpo.arte, corpo.nome].map((x) => (typeof x === 'string' ? semEspacoSobrando(x) : ''));
      // #605: quem edita chamadas edita o texto da alteração que ele incluiu
      const incluiu = () => producoes.quemIncluiu(p.id).get(chaveDeArte(arte)) === eu.email.toLowerCase();
      if (!podeEditarOTexto({ mexe, edita: pode(eu, 'editar'), alteracao: ehAlteracao(arte), incluiu: !mexe && incluiu() }))
        return json(res, 403, { erro: 'Mexer nas artes é de quem atribui arte, do designer do card e do administrador; quem edita chamadas muda só a alteração que incluiu.' });
      if (!arte || !chaveDeArte(nome)) return json(res, 400, { erro: 'Falta a arte e o nome novo.' });
      const grande = recusaDoTamanho(nome);
      if (grande) return json(res, 400, { erro: grande });
      // #605: a alteração também se edita na lista, e continua alteração (com o prefixo); a arte não vira alteração
      if (ehAlteracao(arte) !== ehAlteracao(nome)) return json(res, 400, { erro: 'A arte não vira alteração, nem a alteração vira arte.' });
      return naVezDaArte(p.id, [arte, nome], async () => {
        const k = chaveDeArte;
        const artes = producoes.uma(p.id)?.artes ?? [];
        // #364: a linha da arte de vários tipos ("HOJE", com os itens "HOJE (RDP)" e "HOJE (CRT)") renomeia os itens dela
        const grupo = artesAgrupadas(artes).find((g) => g.itens.length > 1 && k(g.nome) === k(arte) && !artes.some((a) => k(a) === k(arte)));
        const atual = grupo ? grupo.nome : (artes.find((a) => a === arte) ?? artes.find((a) => k(a) === k(arte)));
        if (!atual) return json(res, 404, { erro: 'Essa arte não está mais na Produção.' });
        if (atual !== nome) {
          if (k(atual) !== k(nome) && (artes.some((a) => k(a) === k(nome)) || artesAgrupadas(artes).some((g) => k(g.nome) === k(nome)))) return json(res, 409, { erro: ehAlteracao(nome) ? `O card já tem a alteração ${semOPrefixo(nome)}.` : `O card já tem a arte ${nome}.` });
          const quem = { email: eu.email, nome: designer?.nome || eu.nome || eu.email };
          const renomear = grupo ? grupo.itens.map((i) => ({ antes: i, depois: `${nome} (${/\(([^()]*)\)\s*$/.exec(i)?.[1] ?? ''})` })) : [{ antes: atual, depois: nome }];
          const desfaz = corpo.desfazer === true && !grupo ? producoes.ultimaApontada(p.id, nome, atual) : null;
          const r = await mudancaDeArte.aplicar(p.id, { deOnde: 'lista', quem, quando: new Date().toISOString(), renomear, desfaz });
          avisarAsTelas();
          if (r.avisos.length) return json(res, 200, { ok: true, aviso: r.avisos.join(' '), aberta: await abertaNaTela(p.id, eu) });
        }
        return json(res, 200, { ok: true, aberta: await abertaNaTela(p.id, eu) });
      });
    }
    if (caminho === '/api/producoes/nota') {
      // a nota de uma alteração (#234), no balão de comentário da escrita: { producao, arte (o nome no checklist, com o
      // prefixo), texto }. Escreve quem atribui arte e quem edita chamadas. Só no PROMeiro. Responde { ok, aberta }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const corpo = (await lerCorpo(req, 8192, 'Pedido')) ?? {};
      const producao = typeof corpo.producao === 'string' ? corpo.producao.trim().slice(0, 100) : '';
      // #395: o designer do card também
      const doCard = !pode(eu, 'producoes') && !!designerDoCard(eu, producao);
      if (!pode(eu, 'producoes') && !pode(eu, 'editar') && !doCard) return json(res, 403, { erro: 'A nota da alteração é de quem atribui arte, de quem edita as chamadas ou do designer do card.' });
      const arte = typeof corpo.arte === 'string' ? corpo.arte.trim() : '';
      const texto = typeof corpo.texto === 'string' ? corpo.texto.trim() : '';
      if (!producao || !producoes.uma(producao)) return json(res, 404, { erro: 'Essa Produção não existe mais.' });
      if (!ehAlteracao(arte)) return json(res, 400, { erro: 'A nota é de uma alteração.' });
      if (!(producoes.naJanela(producao)?.artes ?? []).some((a) => chaveDeArte(a.nome) === chaveDeArte(arte))) return json(res, 404, { erro: 'Essa alteração não está na Produção.' });
      if (!texto) return json(res, 400, { erro: 'A nota está vazia.' });
      if (texto.length > NOTA_MAXIMA) return json(res, 400, { erro: `A nota tem no máximo ${NOTA_MAXIMA} letras.` });
      const quem = await areas.quemE(eu.email, cadastros).catch(() => null);
      const designer = pessoas.designerDoEmail(eu.email);
      const nome = designer?.nome || quem?.editor?.nome || eu.nome || eu.email;
      const papel = pode(eu, 'producoes') || doCard ? 'arte' : 'edição';
      notasDasAlteracoes.escrever({ producao, arte, autor: { email: eu.email, nome }, papel, texto });
      return json(res, 200, { ok: true, aberta: await abertaNaTela(producao, eu) });
    }
    if (caminho === '/api/pauta/para-escalar') {
      // "para escalar" (#424): as Produções sem dia na pauta, para quem monta a pauta levar para o dia e o editor
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'pauta')) return json(res, 403, { erro: 'O "para escalar" é de quem monta a pauta (o Produtor).' });
      return json(res, 200, await claquetesParaEscalar());
    }
    if (caminho === '/api/pauta/escalar') {
      // levar uma claquete do "para escalar" para o dia e o editor, na própria Pauta (#424): { claquete, dia, editor }. A
      // claquete entra no fim da posição do editor, só no rascunho do dia (o mesmo "escolher" do Montar a pauta): a
      // publicação, o histórico e o Teams não mudam (decisão do usuário); quem monta a pauta a vê "no rascunho" e
      // publica no Montar. Quem monta a pauta, na praça. O editor sem posição no rascunho é recusado (409). Responde
      // { ok, dia, editor, demanda } (o id da demanda é o do desfazer). A claquete que já estava no dia vem com demanda
      // null e jaNoDia { editor }; a que veio de "Para distribuir", com daLista { deQuem }, que o desfazer manda de volta.
      // Com `de` { dia, editor } ('' é sem editor), a claquete que já tem dia muda de lugar: sai de lá e entra aqui, com as
      // infos dela, numa gravação só; se ela não está mais em `de`, 409. Vem com `volta`, que o desfazer manda de volta
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'pauta')) return json(res, 403, { erro: 'Pôr a claquete no dia é de quem monta a pauta (o Produtor).' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      const dia = typeof corpo.dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(corpo.dia) ? corpo.dia : '';
      const claquete = typeof corpo.claquete === 'string' ? corpo.claquete.trim().slice(0, 200) : '';
      const editor = typeof corpo.editor === 'string' ? corpo.editor.trim().slice(0, 80) : '';
      if (!dia || !claquete || !editor) return json(res, 400, { erro: 'Falta a claquete, o dia ou o editor.' });
      const de = corpo.de === undefined || corpo.de === null ? null : lugarNaPauta(corpo.de);
      if (de === undefined) return json(res, 400, { erro: 'Lugar de origem inválido.' });
      if (!casamNoDia([claquete], dia)[0]) return json(res, 422, { erro: 'Essa claquete não casa com nenhuma Produção: a Pauta só mostra as que casam.' });
      const recusa = recusaNasClaquetes(eu, [claquete], dia);
      if (recusa) return json(res, 403, { erro: recusa });
      // a linha que só está no Teable ou na carga inicial; depois daqui, nada espera até gravar
      const foraDoRascunho = de ? await naPautaDeFora(de, claquete) : false;
      const escrita = nomesComAPraca([claquete], dia, await emVoltaDe(dia, [claquete])).get(claquete) ?? claquete;
      const posicao = escala.lerDia(dia).posicoes.find((p) => p.editor && nomeComparavel(p.editor) === nomeComparavel(editor));
      if (!posicao) return json(res, 409, { erro: `${editor} não está escalado neste dia: escale no Montar a pauta.` });
      let demanda;
      let daLista;
      let volta;
      try {
        const escolhida = naPracaDe(eu, () => (de ? distribuicao.mudarDeLugar(escrita, de, { dia, posicao: posicao.id }, { foraDoRascunho }, eu.email) : distribuicao.escolher(dia, escrita, { posicao: posicao.id }, eu.email)));
        if (escolhida.jaNoDia) return json(res, 200, { ok: true, dia, editor: posicao.editor, demanda: null, ...escolhida });
        daLista = escolhida.daLista;
        volta = escolhida.volta;
        demanda = escala.lerDia(dia).posicoes.find((p) => p.id === posicao.id)?.demandas.find((d) => d.id === escolhida.id);
      } catch (e) {
        return json(res, e.status ?? 400, { erro: e instanceof Error ? e.message : 'Pedido inválido.' });
      }
      console.log(`[pauta] ${eu.email} pôs ${claquete} com ${posicao.editor} no rascunho de ${dia}${de ? ` (era de ${de.editor || 'ninguém'} em ${de.dia})` : ''}`);
      mudouOMontar();
      return json(res, 200, { ok: true, dia, editor: posicao.editor, demanda, ...(daLista ? { daLista } : {}), ...(volta ? { volta } : {}) });
    }
    if (caminho === '/api/pauta/escalar/desfazer') {
      // o desfazer da levada do "para escalar" (#424): { dia, demanda } tira a claquete do rascunho, e ela volta ao
      // "para escalar"; com `daLista`, volta para o "Para distribuir" do dia, onde estava. Com `volta` e o `editor` que a
      // recebeu, a que mudou de lugar volta para onde estava; se ela já não está com ele, 409. Quem monta a pauta, na praça
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'pauta')) return json(res, 403, { erro: 'Desfazer é de quem monta a pauta (o Produtor).' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      const dia = typeof corpo.dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(corpo.dia) ? corpo.dia : '';
      const demanda = typeof corpo.demanda === 'string' ? corpo.demanda : '';
      if (!dia || !demanda) return json(res, 400, { erro: 'Falta o dia ou a claquete.' });
      if (corpo.volta) {
        try {
          naPracaDe(eu, () => distribuicao.devolverAoLugar({ dia, demanda, editor: String(corpo.editor ?? '') }, corpo.volta, eu.email));
        } catch (e) {
          return json(res, e.status ?? 400, { erro: e instanceof Error ? e.message : 'Pedido inválido.' });
        }
        console.log(`[pauta] ${eu.email} desfez a mudança de lugar de uma claquete no rascunho de ${dia}`);
        mudouOMontar();
        return json(res, 200, { ok: true });
      }
      const tirada = tirarDemanda(escala.lerDia(dia).posicoes, demanda);
      if (!tirada) return json(res, 404, { erro: 'Essa claquete não está mais no rascunho.' });
      try {
        naPracaDe(eu, () => {
          if (corpo.daLista) distribuicao.recolher(dia, [{ id: demanda, deQuem: corpo.daLista.deQuem }], eu.email);
          else escalaDaColuna.gravarDia(dia, tirada.posicoes, eu.email);
        });
      } catch (e) {
        return json(res, e.status ?? 400, { erro: e instanceof Error ? e.message : 'Pedido inválido.' });
      }
      console.log(`[pauta] ${eu.email} desfez ${tirada.demanda.texto} no rascunho de ${dia}`);
      mudouOMontar();
      return json(res, 200, { ok: true });
    }
    if (caminho === '/api/pauta/editada') {
      // o estado da edição da claquete (#233): quem edita chamadas muda, no card aberto, o da claquete daquela posição da
      // Pauta: { producao, dia, claquete, estado: 'entrada' | 'editando' | 'editada' } (ou, o "Entregar", editada: true |
      // false), com `versoes` (as letras da claquete, #407: o "Entregar" monta todas e sair da editada desmarca
      // todas). Fica no PROMeiro (nada vai ao Trello nem ao Teable) e entra na linha do tempo da Produção. Responde
      // { ok, antes, mudaram, montadas, aberta } (o estado de antes e as letras que mudaram de fato, para o desfazer, e
      // a Produção aberta, com a linha do tempo). #418: o desfazer manda `desfazer: true` com o estado de antes e, em
      // `versoes`, só as letras que mudaram: cada letra volta como estava, e o evento dela aponta para o que desfaz
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'editar')) return json(res, 403, { erro: 'Marcar a claquete como editada é de quem edita as chamadas.' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      const dia = typeof corpo.dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(corpo.dia) ? corpo.dia : '';
      const claquete = typeof corpo.claquete === 'string' ? corpo.claquete.trim().slice(0, 300) : '';
      const producao = typeof corpo.producao === 'string' ? corpo.producao.trim().slice(0, 100) : '';
      const estado = ESTADOS_DA_EDICAO.includes(corpo.estado) ? corpo.estado : typeof corpo.editada === 'boolean' ? (corpo.editada ? 'editada' : 'entrada') : '';
      if (!dia || !claquete || !estado) return json(res, 400, { erro: 'Falta o dia, a claquete ou o estado da edição.' });
      if (producao && !producoes.uma(producao)) return json(res, 404, { erro: 'Essa Produção não existe mais.' });
      // as versões da claquete (#407): o "Entregar" monta todas; sair da editada ("Desmarcar editada") desmarca todas
      const versoes = Array.isArray(corpo.versoes) ? ORDEM_DAS_VERSOES.filter((l) => corpo.versoes.includes(l)) : [];
      const antes = editadas.mudar({ dia, claquete: await comAsMarcasNoNome(dia, claquete), producao: producao || null, email: eu.email, estado });
      const nome = (await areas.quemE(eu.email, cadastros).catch(() => null))?.editor?.nome || eu.nome || eu.email;
      if (producao && antes !== estado) producoes.doPROMeiro(producao, [{ tipo: 'editada', campo: dia, antes, depois: estado }], { email: eu.email, nome });
      const mudaram = producao && versoes.length && (estado === 'editada' || antes === 'editada') ? mudarAsVersoes({ producao, letras: versoes, montada: estado === 'editada', quem: { email: eu.email, nome }, desfazendo: corpo.desfazer === true }) : [];
      return json(res, 200, { ok: true, antes, ...(producao && versoes.length ? { mudaram, montadas: versoesMontadas.daProducao(producao) } : {}), aberta: producao ? await abertaNaTela(producao, eu) : null });
    }
    if (caminho === '/api/pauta/versao') {
      // a versão montada (#407, ADR 0012): o editor da claquete (ou quem monta a pauta, na praça) marca, com um toque na
      // letra da Pauta, a versão da chamada como montada: { producao, versao, montada, dia, claquete, versoes (as letras
      // da claquete), edicao? (o desfazer devolve o estado de antes da posição) }. Fica no PROMeiro, por Produção e
      // versão; a editada da posição (#233) acompanha: só editada com todas as versões montadas, editando enquanto falta
      // alguma, com o evento na linha do tempo. Nada vai ao Trello nem ao Teable. Responde { ok, antes, edicaoAntes,
      // edicao, montadas }
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'editar') && !pode(eu, 'pauta')) return json(res, 403, { erro: 'Marcar a versão como montada é do editor da claquete ou de quem monta a pauta.' });
      const corpo = (await lerCorpo(req, 4096, 'Pedido')) ?? {};
      const letras = ORDEM_DAS_VERSOES;
      const dia = typeof corpo.dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(corpo.dia) ? corpo.dia : '';
      const claquete = typeof corpo.claquete === 'string' ? corpo.claquete.trim().slice(0, 300) : '';
      const producao = typeof corpo.producao === 'string' ? corpo.producao.trim().slice(0, 100) : '';
      const versao = letras.includes(corpo.versao) ? corpo.versao : '';
      const versoes = Array.isArray(corpo.versoes) && corpo.versoes.every((l) => letras.includes(l)) ? letras.filter((l) => corpo.versoes.includes(l)) : null;
      if (!dia || !claquete || !producao || !versao || !versoes || typeof corpo.montada !== 'boolean') return json(res, 400, { erro: 'Falta a Produção, o dia, a claquete, a versão ou as versões da claquete.' });
      if (!versoes.includes(versao)) return json(res, 400, { erro: `A claquete não tem a versão ${versao}.` });
      if (!producoes.uma(producao)) return json(res, 404, { erro: 'Essa Produção não existe mais.' });
      const naPraca = pode(eu, 'editar') ? null : recusaNaPraca(eu, 'pauta', producao);
      if (naPraca) return json(res, 403, { erro: naPraca });
      const nome = (await areas.quemE(eu.email, cadastros).catch(() => null))?.editor?.nome || eu.nome || eu.email;
      const quem = { email: eu.email, nome };
      // o desfazer da letra (o `edicao` de antes vem junto) aponta para o evento que ele desfaz
      const desfazendo = ESTADOS_DA_EDICAO.includes(corpo.edicao);
      const antes = versoesMontadas.daProducao(producao).includes(versao);
      mudarAsVersoes({ producao, letras: [versao], montada: corpo.montada, quem, desfazendo });
      const montadas = versoesMontadas.daProducao(producao);
      const naMarca = await comAsMarcasNoNome(dia, claquete);
      const edicaoAntes = editadas.estado(dia, naMarca);
      const edicao = desfazendo ? corpo.edicao : estadoPelasVersoes(edicaoAntes, versoes.map((letra) => ({ letra, montada: montadas.includes(letra) }))).estado;
      if (edicao !== edicaoAntes) {
        editadas.mudar({ dia, claquete: naMarca, producao, email: eu.email, estado: edicao });
        producoes.doPROMeiro(producao, [{ tipo: 'editada', campo: dia, antes: edicaoAntes, depois: edicao }], quem);
      }
      return json(res, 200, { ok: true, antes, edicaoAntes, edicao, montadas });
    }
    if (caminho === '/api/montar-pauta') return rotaDeMontarAPauta(req, res, eu);
    if (caminho === '/api/montar-pauta/foto') return rotaDaFotoDoDia(req, res, eu);
    const acaoDasAusencias = /^\/api\/montar-pauta\/(ausencias|ausencias\/onde|ausencias\/historico|ausencias\/apagar|tirar|para-distribuir\/tirar)$/.exec(caminho);
    if (acaoDasAusencias) return rotaDasAusencias(req, res, eu, acaoDasAusencias[1]);
    if (caminho === '/api/montar-pauta/claquetes' || caminho === '/api/montar-pauta/casam') return rotaDasClaquetesDoMontar(req, res, eu, caminho);
    const acaoDoMontar = /^\/api\/montar-pauta\/(conferida|publicar|desfazer|repetir|para-distribuir|levar|mover|devolver|escalar|distribuir|desfazer-distribuicao|escolher)$/.exec(caminho);
    if (acaoDoMontar) return rotaDeMontarAPauta(req, res, eu, acaoDoMontar[1]);
    if (caminho === '/api/correcoes/pauta') {
      // a correção de grafia da Pauta (#114), só para administradores e só leitura: uma página das propostas
      // de um grupo (?grupo=corrigir, o padrão, ou nao-reconhecido; ?pagina= a partir de 1; ?busca=, #277) e quantas há em cada um
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      if (!pode(eu, 'manutencao')) return json(res, 403, { erro: 'Quem não tem a permissão de manutenção não vê a correção de grafia.' });
      const busca = new URL(req.url, 'http://x').searchParams;
      const grupo = GRUPOS_DAS_CORRECOES.includes(busca.get('grupo')) ? busca.get('grupo') : 'corrigir';
      const pagina = /^\d{1,5}$/.test(busca.get('pagina') ?? '') ? Math.max(1, Number(busca.get('pagina'))) : 1;
      // ?busca= (#277): o termo comparável vai ao Postgres, e a página e a contagem respeitam a busca
      return json(res, 200, await geracao.correcoes.propostas({ grupo, pagina, termo: termoDaBusca(busca.get('busca')) }));
    }
    if (caminho === '/api/correcoes/atracoes' || caminho === '/api/correcoes/atracoes/nao-sao-a-mesma' || caminho === '/api/correcoes/atracoes/juntar') return rotaDasAtracoesParecidas(req, res, eu, caminho);
    if (caminho === '/api/correcoes/pauta/aplicar' || caminho === '/api/correcoes/registro' || caminho === '/api/correcoes/desfazer') return rotaDoRegistroDeCorrecoes(req, res, eu, caminho);
    if (caminho === '/api/pauta') return json(res, 200, await pauta.achar(new URL(req.url, 'http://x').searchParams.get('chave')));

    // os comentários do Roteiro escrito no PROMeiro (#192) e os avisos de cada pessoa
    const doComentario = /^\/api\/roteiros\/([^/]+)\/comentarios(?:\/(visto|ancoras)|\/([\w-]{6,80})\/(resolver|reabrir|aceitar|recusar|editar|apagar|desapagar))?$/.exec(caminho);
    if (doComentario) return rotaDosComentarios(req, res, eu, doComentario[1], doComentario[2] ?? doComentario[4], doComentario[3]);
    // a revisão que volta como sugestão (#196): o designer, na cópia da fila, sugere ao escrito
    // #487: a dica de leitura da revisão e da escrita ("no card: X"), a arte que tem outro nome na cópia do card
    const noCard = /^\/api\/roteiros\/([^/]+)\/artes-no-card$/.exec(caminho);
    if (noCard) return rotaDasArtesNoCard(req, res, eu, noCard[1]);
    const daSugestao = /^\/api\/roteiros\/([^/]+)\/sugestoes$/.exec(caminho);
    if (daSugestao) return rotaDasSugestoes(req, res, eu, daSugestao[1]);
    if (caminho === '/api/avisos') {
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      // só os dos roteiros que a pessoa ainda lê
      const porRoteiro = Object.fromEntries(Object.entries(comentarios.naoVistos(eu.email)).filter(([r]) => acesso(r, eu).ler));
      // e os da conversa do card (#246): a menção, por card (o mais recente primeiro), com a claquete para a dica
      const cards = Object.fromEntries(
        conversaDoCard
          .naoVistos(eu.email)
          .map((a) => [a.producao, a.n, producoes.uma(a.producao)])
          .filter(([, , p]) => p)
          .map(([id, n, p]) => [id, { n, claquete: p.claquete ?? '' }]),
      );
      return json(res, 200, { roteiros: porRoteiro, cards, aprovacao: avisosDaAprovacao(eu) });
    }
    /** As Produções do Roteiro (#248): as ligadas a ele e, sem nenhuma, a do card do envio (a ligação de sempre, como a
        Agenda: a Produção que veio da carga do Teable conhece só o card). */
    const producoesDoRoteiro = (id) => {
      const lista = producoes.todasDoRoteiro(id);
      if (lista.length) return lista;
      const card = q.envio.get(id)?.card_id;
      const daqui = card ? producoes.doRoteiro({ roteiro: id, card }) : null;
      return daqui?.id ? [{ id: daqui.id, praca: daqui.praca ?? '' }] : [];
    };
    // o card completo do roteiro sem Produção (#241, a Agenda da fila): a atração pela claquete, as pastas dela no
    // cadastro (o output e o projeto), as raízes (o caminho sem atração) e as pessoas; só para quem lê
    const doCardSemProducao = /^\/api\/roteiros\/([^/]+)\/card$/.exec(caminho);
    if (doCardSemProducao) {
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const id = doCardSemProducao[1];
      if (!ID_VALIDO.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
      const { linha, ler } = acesso(id, eu);
      if (!linha || !ler) return json(res, 404, { erro: 'Roteiro não encontrado.' });
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const atracao = atracaoPelaClaquete(JSON.parse(linha.meta).claquete ?? '', programas, pracas);
      const cadastro = await atracoesDoCadastro();
      const daAtracao = atracao ? cadastro.find((a) => nomeComparavel(a.nome) === nomeComparavel(atracao)) : null;
      return json(res, 200, {
        atracao,
        pastas: daAtracao ? pastasDoCard(daAtracao) : null,
        categoria: daAtracao?.categoria ?? '',
        raizes: raizesDasPastas(cadastro.map((a) => pastasDaAtracao(a.caminhos ?? {}))),
        caminhosDeRede: await redesDasPastas(cadastro),
        pessoas: await pessoasDosCards(JSON.parse(linha.meta)),
      });
    }
    // os caminhos da arte do roteiro aberto (#228): os de cada Produção ligada ao Roteiro, com a praça; só para quem lê
    const dosCaminhos = /^\/api\/roteiros\/([^/]+)\/caminhos$/.exec(caminho);
    if (dosCaminhos) {
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const id = dosCaminhos[1];
      if (!ID_VALIDO.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
      const { linha, ler } = acesso(id, eu);
      if (!linha || !ler) return json(res, 404, { erro: 'Roteiro não encontrado.' });
      const doRoteiro = producoesDoRoteiro(id);
      const cardDe = producoes.cardsDe(doRoteiro.map((p) => p.id));
      const caminhosDe = await geracao.caminhosDaArte.dosCards(Object.values(cardDe));
      return json(res, 200, { producoes: doRoteiro.filter((p) => caminhosDe[cardDe[p.id]]).map((p) => ({ praca: p.praca, caminhos: caminhosDe[cardDe[p.id]] })) });
    }
    // as Produções do Roteiro (#240): a revisão mostra o status, o andamento, as pessoas e as Alterações da Produção
    const dasProducoes = /^\/api\/roteiros\/([^/]+)\/producoes$/.exec(caminho);
    if (dasProducoes) {
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      const id = dasProducoes[1];
      if (!ID_VALIDO.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
      const { linha, ler } = acesso(id, eu);
      if (!linha || !ler) return json(res, 404, { erro: 'Roteiro não encontrado.' });
      return json(res, 200, { producoes: producoesDoRoteiro(id) });
    }
    const extra = /^\/api\/roteiros\/([^/]+)\/(original|original-texto|trello|pdf)$/.exec(caminho);
    if (extra?.[2] === 'trello' && extra[1].startsWith(PREFIXO_DO_TOUR)) return json(res, 400, RECUSA_DO_TOUR);
    if (extra) return rotaDoTrello(req, res, eu, extra[1], extra[2]);
    const m = /^\/api\/roteiros(?:\/([^/]+))?(?:\/versoes(?:\/(\d+))?)?$/.exec(caminho);
    if (!m) return json(res, 404, { erro: 'Não encontrado.' });
    const [, id, nVersao] = m;
    const pedeVersoes = caminho.includes('/versoes');

    if (!id) {
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      // o topo de toda tela conta a fila a cada minuto: pede só os sem card, uma fração da lista
      return json(res, 200, resumosPara(eu, { soSemCard: new URL(req.url, 'http://x').searchParams.get('soSemCard') === '1' }));
    }
    if (!ID_VALIDO.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
    const { linha: atual, meu, editar: podeEditar, ler: podeLer } = acesso(id, eu);

    if (pedeVersoes) {
      // no modo privado o histórico é do dono: mostra o caminho todo do texto, não só o resultado; #377: e de quem revisa
      // (pode editar o roteiro), que vê as versões na linha do tempo (o restaurar continua do dono)
      if (!atual || !veAsVersoes({ linha: atual, meu, editar: podeEditar, ler: podeLer })) return json(res, 404, { erro: 'Roteiro não encontrado.' });
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      if (!nVersao) {
        // #401: a "editou o texto" já gravada com o texto igual ao da anterior sai da lista (continua guardada)
        return json(res, 200, versoesDaLista(id));
      }
      const v = q.versao.get(id, Number(nVersao));
      if (!v) return json(res, 404, { erro: 'Versão não encontrada.' });
      const daVersao = JSON.parse(v.meta);
      if (daVersao.programa) daVersao.programa = nomeDaAtracao.programaDaVersao(daVersao.programa, v.criado_em);
      return json(res, 200, { n: v.n, criadoEm: v.criado_em, meta: daVersao, doc: JSON.parse(v.doc) });
    }

    if (req.method === 'GET') {
      if (!atual) return lapide(res, id, eu);
      // o id existe e não é para esta pessoa: 403 sem dados, para a tela dizer "sem permissão" e não "não existe"
      if (!podeLer) return json(res, 403, { erro: 'Você não tem acesso a este roteiro.' });
      // as miniaturas antigas sobem antes de alguém abrir (quem preenche a sala vazia já leva a referência); a sala
      // preenchida migrou ao abrir
      const salaDeAgora = salas.get(id);
      const lido = !(salaDeAgora && salaPreenchida(salaDeAgora.doc)) && miniaturas.temAntiga(atual.meta) && miniaturas.migrar(id, salaDeAgora?.doc) ? q.um.get(id) : atual;
      const fora = { ...paraFora(lido, eu), podeEditar, troca: trocaDo(id) };
      // #334: a claquete como a planilha da edição a escreve, para as versões do topo do editor
      const planilha = planilhaDe(String(fora.meta?.claquete ?? ''));
      if (planilha) fora.planilha = planilha;
      // o documento compartilhado ainda está vazio: a primeira aba do editor que pode editar o preenche (uma só, por
      // 20 s); quem lê pela API, sem a aba, não preenche sala nenhuma e não segura a vez
      const vazio = !salaDoRoteiroPreenchida(id);
      const aba = String(req.headers['x-aba-do-editor'] ?? '').slice(0, 64);
      const reserva = reservas.get(id);
      const livre = !reserva || reserva.ate <= Date.now() || reserva.aba === aba;
      if (podeEditar && vazio && aba && livre) {
        reservas.set(id, { ate: Date.now() + 20_000, aba });
        fora.semear = true;
      }
      // quem só lê o roteiro com a sala vazia (o Roteiro escrito salvo antes do #191, o de fora com o ydoc parado
      // esvaziado, #205) não espera quem escreve abrir: lê o texto guardado, sem a sala (#194)
      if (!podeEditar && vazio) fora.semSala = true;
      return json(res, 200, fora);
    }
    if (req.method === 'DELETE') {
      // no modo aberto qualquer pessoa apaga; no privado, só quem é dono. O Roteiro escrito no PROMeiro (#231): o autor
      // descarta o próprio enquanto ele não foi enviado, e quem apaga o de outra pessoa (o administrador) apaga qualquer um
      const descarte = atual?.escrito ? descarteDoEscrito({ autor: meu, estado: atual.escrito, apaga: pode(eu, 'apagar') }) : null;
      if (atual?.escrito && !descarte && meu) return json(res, 403, { erro: 'O roteiro já foi enviado: ele está na fila e na pauta. Quem apaga agora é o administrador.' });
      if (!atual || !(atual.escrito ? descarte : (meu || aberto) && pode(eu, 'revisar'))) return json(res, 404, { erro: 'Roteiro não encontrado.' });
      // o em branco que some sozinho quando a pessoa sai dele (#231): só se não há texto nenhum (o da sala, se está aberta,
      // que é o mais novo); o que alguém acabou de escrever não se perde
      if (new URL(req.url, 'http://x').searchParams.get('embranco') === '1') {
        const sala = salas.get(id);
        const agoraNaSala = sala && salaPreenchida(sala.doc) ? { meta: { ...JSON.parse(atual.meta), ...sala.doc.getMap('meta').toJSON() }, doc: docDaSala(sala.doc) } : null;
        const visto = agoraNaSala ?? { meta: JSON.parse(atual.meta), doc: JSON.parse(atual.doc) };
        if (!emBranco(visto.meta, visto.doc)) return json(res, 409, { erro: 'O roteiro não está em branco: ficou.' });
      }
      db.exec('BEGIN');
      try {
        apagarComLapide(atual, eu, q.substitutaDe.get(id)?.id);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      encerrarSala(id);
      if (atual.escrito !== 'sendo-escrito') avisarFila('apagado', id, eu);
      return json(res, 200, { ok: true });
    }
    if (req.method === 'PUT') {
      if (id.startsWith(PREFIXO_DO_TOUR)) return json(res, 400, RECUSA_DO_TOUR);
      // só o dono e quem ele autorizou a editar alteram o roteiro; no escrito no PROMeiro (#189), quem não escreve só lê
      if (atual?.escrito && !podeEditar) return json(res, 403, { erro: `Este roteiro está sendo escrito por ${atual.dono_nome}: você só lê.` });
      if (atual && !podeEditar) return json(res, 403, { erro: pode(eu, 'revisar') ? 'Este roteiro é de outra pessoa. Duplique para editar.' : 'Quem não revisa roteiros só lê.' });
      if (!atual && !pode(eu, 'revisar')) return json(res, 403, { erro: 'Quem não revisa roteiros não sobe roteiro na fila.' });
      const corpo = await lerCorpo(req);
      const r = corpo?.roteiro;
      if (!r || typeof r.meta !== 'object' || r.doc?.type !== 'doc') return json(res, 400, { erro: 'Roteiro inválido.' });
      const de = { id, troca: Number.isInteger(r.troca) ? r.troca : trocaSemNumero(id, r.atualizadoEm), aba: String(req.headers['x-aba-do-editor'] ?? '').slice(0, 64) };
      // o apagado não renasce com o que salva quem ainda estava com ele aberto
      if (!atual && q.lapide.get(id)) {
        const nova = corpo.automatico ? null : historicoParaOApagado(id, eu);
        if (nova) guardarOQueFicou(nova, eu, r, de);
        return lapide(res, id, eu);
      }
      // uma versão nova tomou o lugar do texto de onde este partiu
      if (atual && de.troca !== trocaDo(id)) {
        if (!corpo.automatico) guardarOQueFicou(id, eu, r, de, atual);
        return json(res, 409, { erro: `Este roteiro tem uma versão nova.${Number.isInteger(r.troca) ? '' : ' Recarregue a página para continuar.'}` });
      }
      // sendo escrito, o status é o de rascunho: só o Enviar (#194) o tira dali
      const sendoEscrito = atual?.escrito === 'sendo-escrito';
      if (sendoEscrito) r.meta = { ...r.meta, status: 'rascunho' };
      // o Roteiro escrito no PROMeiro com a sala (aberta ou guardada) se salva por ela (#191): o PUT só muda quem vê, e
      // o texto e os metadados ficam os da sala. Sem sala ainda (o de antes do #191), o PUT salva como antes
      const pelaSala = !!atual?.escrito && (!!atual.tem_ydoc || salas.has(id));
      if (pelaSala) {
        r.meta = JSON.parse(atual.meta);
        r.doc = JSON.parse(atual.doc);
      } else if (atual?.escrito === 'enviado') r.meta = metaDoEscritoEnviado(r.meta, JSON.parse(atual.meta));
      if (atual && r.meta.programa) r.meta = { ...r.meta, programa: nomeDaAtracao.programaDoSalvamento(id, r.meta.programa) };
      const agora = new Date().toISOString();
      const meta = JSON.stringify(r.meta);
      const doc = JSON.stringify(r.doc);
      const nArtes = Number.isInteger(corpo.nArtes) ? corpo.nArtes : 0;
      const publico = r.publico ? 1 : 0;
      const revisao = Number.isInteger(r.revisao) ? r.revisao : 1;
      const motivo = typeof corpo.marco === 'string' ? corpo.marco.slice(0, 40) : '';
      const substitui = !!atual && motivo === SUBSTITUIU;
      let mudouAcesso = false;
      let novoRevisor = false;
      db.exec('BEGIN');
      try {
        if (substitui) {
          // o que se escreveu depois de a troca ler o roteiro
          const sai = oTextoQueSai(atual);
          if (sai) guardarOQueFicou(id, sai.quem, sai.escrito, sai.de, { meta, doc });
          // a que saiu da fila some logo depois: o que se escreveu nela vem para o histórico deste
          const anterior = JSON.parse(atual.meta)?.substitui;
          if (anterior && acesso(anterior, eu).editar) q.ficouNoLugarDe.run(anterior, id);
        }
        // quem edita sem ser dono muda o conteúdo, nunca o compartilhamento
        if (atual && !meu) q.conteudo.run(meta, doc, nArtes, agora, id);
        else if (atual) {
          mudouAcesso = !!atual.publico !== !!publico;
          q.atualizar.run(publico, meta, doc, nArtes, revisao, agora, id);
        }
        else q.inserir.run(id, eu.email, eu.nome, publico, meta, doc, nArtes, revisao, r.origem ?? null, agora, agora);
        // as versões da chamada que as artes do roteiro dizem (#120), pela mesma regra do editor
        q.versoesLidas.run(JSON.stringify(versoesLidas(r.meta, r.doc)), id);
        // #425: o texto do escrito aprovado que mudou (sem a sala) volta para aprovação
        if (atual?.escrito && !pelaSala && atual.doc !== doc) textoDoAprovadoMudou(id, r.doc, eu, r.meta, atual.doc);
        if ((meu || !atual) && Array.isArray(r.compartilhadoCom)) {
          const antes = JSON.stringify(q.compartilhadoCom.all(id));
          q.limparCompartilhamento.run(id);
          for (const c of r.compartilhadoCom.slice(0, 500)) {
            const email = (typeof c === 'string' ? c : c?.email)?.toLowerCase?.();
            if (email && email.includes('@') && email !== eu.email) q.compartilhar.run(id, email, c?.editar ? 1 : 0);
          }
          mudouAcesso ||= antes !== JSON.stringify(q.compartilhadoCom.all(id));
        }
        // o que o app preenche sozinho (a atração reconhecida depois de um cadastro) não é revisão de ninguém; escrever o
        // roteiro também não (o "revisado por" é da fila)
        if (atual && !atual.escrito && !corpo.automatico && (atual.meta !== meta || atual.doc !== doc)) {
          novoRevisor = atual.revisado_email !== eu.email;
          q.revisou.run(eu.email, eu.nome, id);
        }
        // texto trocado por fora da edição simultânea (versão nova do arquivo): o estado guardado da sala ficaria por
        // cima dele na próxima abertura
        if (substitui) q.limparYdoc.run(id);
        // metadados mudados por fora do editor (atração reconhecida num cadastro, "manter as duas"): sem ninguém
        // na sala, o estado guardado dela recebe a mudança, senão a próxima abertura traria os valores antigos de volta
        else if (atual && !pelaSala && atual.meta !== meta && !salas.get(id)?.conexoes.size) metaNoYdoc(id, r.meta);
        versionar(id, eu, meta, doc, motivo, agora);
        db.exec('COMMIT');
        if (substitui) encerrarSala(id);
        // #508: a letra e a versão mudadas no roteiro que já está com o card (a resposta da liberação corrigida, a versão
        // nova que ficou com ele), na linha do tempo do card
        if (atual) {
          const metaAntes = JSON.parse(atual.meta);
          const corrigida = !!metaAntes?.substituiu && !!r.meta?.substituiu && metaAntes.substituiu.liberada !== r.meta.substituiu.liberada;
          anotarAVersaoDoRoteiro(id, metaAntes, r.meta, eu, corrigida ? 'corrigida' : 'nova');
        }
        // #281: o roteiro que ganhou uma atração recém-cadastrada fica anotado para o desfazer do cadastro
        if (atual) cadastrosDesfaziveis.roteiroMudou(id, JSON.parse(atual.meta)?.programa ?? '', r.meta?.programa ?? '');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      // mudou quem pode o quê: os convidados reconectam e passam pela conferência de novo
      if (mudouAcesso) fecharSala(id, 'acesso alterado', (con) => con.eu.email !== eu.email);
      // a fila só precisa saber quando muda o que ela mostra; o texto sendo digitado não conta, e o roteiro sendo
      // escrito (#189) não está nela
      // nem o enviado (#194): na fila está a cópia do último envio
      if (atual?.escrito) return json(res, 200, { ok: true, atualizadoEm: agora });
      // #338: a edição do texto chega ao card na hora, com o nome de quem editou
      if (atual && atual.doc !== doc) textoMudou(id, eu);
      if (!atual) avisarFila('criado', id, eu);
      else if (novoRevisor || atual.meta !== meta || atual.n_artes !== nArtes) avisarFila('alterado', id, eu);
      return json(res, 200, { ok: true, atualizadoEm: agora });
    }
    return json(res, 405, { erro: 'Método não permitido.' });
  }

  /* ---------- os comentários do Roteiro escrito no PROMeiro (#192) ---------- */

  /** O papel de quem comenta, como aparece no balão: a coordenação, a redação, a edição, a arte ou a administração. */
  const papelDe = async (email) => {
    // pelo papel (#203), do SQLite do PROMeiro; o papel criado na tela vai pelo nome
    const { papel } = papeis.daPessoa(email);
    return { produtor: 'produção', 'produtor-edicao': 'produção', redator: 'redação', editor: 'edição', designer: 'arte', admin: 'administração', convidado: 'equipe' }[papel.id] ?? papel.nome.toLowerCase();
  };
  /** Quem a menção @nome acha: os redatores e os editores dos cadastros, os designers da tabela designers e quem já
      entrou no PROMeiro, cada e-mail uma vez (com o nome do cadastro, quando há). */
  const citaveis = async () => {
    const todas = new Map();
    const juntar = (nome, email) => {
      const e = String(email ?? '').trim().toLowerCase();
      if (e && nome && !todas.has(e)) todas.set(e, { nome: String(nome), email: e });
    };
    for (const p of await areas.pessoasDosCadastros(cadastros)) juntar(p.nome, p.email);
    for (const d of pessoas.guardada()?.designers ?? []) if (d.ativo !== false) juntar(d.nome, d.email);
    for (const u of q.usuarios.all('')) juntar(u.nome, u.email);
    return [...todas.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  };
  // as menções e o corrigir e apagar a própria mensagem (#610): mensagens-do-comentario.mjs
  const mensagens = criarMensagensDoComentario({ comentarios, citaveis, papelDe, designers: () => pessoas.guardada()?.designers ?? [], acesso, pode });
  const citadasDoTexto = mensagens.citadasDoTexto;
  /** Os comentários mudaram: quem está no roteiro (e a bolinha de quem foi avisado) fica sabendo na hora. */
  const avisarComentarios = (id, eu) => void cache.publicar(FILA, { tipo: 'comentarios', id, por: eu.email }).catch(() => {});

  /**
   * A conversa do card aberto universal (#246): os comentários da Produção, para quem está logado (todos veem); comenta
   * quem tem a permissão de comentar. Fica só no PROMeiro: nada vai ao Trello.
   *   GET  …/conversa → { comentarios, ultimaVisita (a de quem pede, antes desta), pessoas (quem o @ acha), escreve, admin }
   *   POST …/conversa { texto, fio?, arquivos? } comenta ou responde; avisa os citados (o aviso no topo). 201 { comentario }.
   *        Os `arquivos` são os ids do que a pessoa subiu antes (…/arquivo) para ele; com arquivo, o texto é opcional
   *   POST …/conversa/arquivo (o arquivo no corpo, o nome em x-arquivo; #526): sobe o arquivo do próximo comentário,
   *        conferido pela regra de src/modelo/arquivosDaConversa.ts. 201 { arquivo }. A mensagem de voz (#529) manda a
   *        duração, em ms, em x-duracao.
   *        Com N8N_VOZ_TRANSCREVER, a voz também vai ao n8n e o texto volta para a mensagem (#531)
   *   POST …/conversa/<id>/editar { texto }: só quem escreveu, a qualquer momento (a marca "editado")
   *   POST …/conversa/<id>/apagar | voltar: quem escreveu e o administrador (o voltar é o desfazer)
   *   POST …/conversa/visto: a pessoa abriu a conversa; a visita fica marcada e os avisos dela no card somem
   */
  async function rotaDaConversa(req, res, eu, pedida, acao, cid) {
    // a aba que ainda mostra o card juntado a outro conversa no que ficou (#608)
    let producao = juntarCards.ondeEsta(pedida);
    if (!producao || producao.length > 100 || !producoes.uma(producao)) return json(res, 404, { erro: 'Essa Produção não existe mais.' });
    if ((acao || cid ? ['POST'] : ['GET', 'POST']).indexOf(req.method) < 0) return json(res, 405, { erro: 'Método não permitido.' });
    const agora = relogio().toISOString();
    const avisarAConversa = () => void cache.publicar(FILA, { tipo: 'comentarios', id: `card:${producao}`, por: eu.email }).catch(() => {});
    if (acao === 'visto') {
      const n = conversaDoCard.visto(eu.email, producao, agora);
      if (n) void cache.publicar(FILA, { tipo: 'avisos', id: `card:${producao}`, por: eu.email }).catch(() => {});
      return json(res, 200, { vistos: n });
    }
    if (acao === 'arquivo') {
      if (!pode(eu, 'comentar')) return json(res, 403, { erro: 'Quem não tem a permissão de comentar só lê a conversa.' });
      const recebido = await lerArquivoDoCorpo(req, { recusar: recusaDoArquivoDaConversa, grandeDemais: (nome) => `${nome} é grande demais: a conversa recebe até ${tamanhoEscrito(LIMITE_DO_ARQUIVO_DA_CONVERSA)} por arquivo.` });
      if (recebido.recusa) return json(res, recebido.recusa.status, recebido.recusa.corpo);
      // a mensagem de voz (#529): a duração medida pelo navegador, em ms, no cabeçalho x-duracao
      const comDuracao = req.headers['x-duracao'] !== undefined;
      const duracao = comDuracao ? Math.round(Number(req.headers['x-duracao'])) : null;
      const recusa = comDuracao ? recusaDaDuracao(recebido.nome, duracao) : null;
      if (recusa) return json(res, 400, { erro: recusa });
      producao = juntarCards.ondeEsta(pedida);
      const arquivo = conversaDoCard.guardarArquivo({ producao, nome: recebido.nome, mime: mimeNaConversa(recebido.nome), dados: recebido.dados, quem: eu.email, em: agora, duracao });
      console.log(`[conversa] ${eu.email} subiu ${arquivo.nome} (${tamanhoEscrito(arquivo.tamanho)}) em ${producao}`);
      // a transcrição (#531) segue sozinha: a resposta não espera o n8n, e o aviso ao vivo manda a conversa se reler
      if (comDuracao && transcricaoDaVoz.ligada()) void transcricaoDaVoz.pedir({ id: arquivo.id, nome: arquivo.nome, mime: arquivo.mime, duracao, dados: recebido.dados }, avisarAConversa);
      return json(res, 201, { arquivo });
    }
    if (cid) {
      const c = conversaDoCard.cru(producao, cid);
      if (!c) return json(res, 404, { erro: 'Esse comentário não existe mais.' });
      const autor = c.autor_email === eu.email;
      if (acao === 'editar') {
        if (!podeMexerNoComentario({ acao: 'editar', autor, admin: false })) return json(res, 403, { erro: 'Só quem escreveu edita o comentário.' });
        if (c.apagado_em) return json(res, 404, { erro: 'Esse comentário não existe mais.' });
        const texto = textoDoComentario(((await lerCorpo(req, 64 * 1024, 'Comentário')) ?? {}).texto);
        producao = juntarCards.ondeEsta(pedida);
        if (!texto && !conversaDoCard.um(producao, cid)?.arquivos.length) return json(res, 400, { erro: 'Escreva o comentário.' });
        if (texto !== c.texto) conversaDoCard.editar(cid, texto, agora);
      } else {
        if (!podeMexerNoComentario({ acao: 'apagar', autor, admin: administraDeVerdade(eu) })) return json(res, 403, { erro: 'Só quem escreveu e o administrador apagam o comentário.' });
        if (acao === 'apagar') conversaDoCard.apagar(cid, eu, agora);
        else conversaDoCard.voltar(cid);
      }
      console.log(`[conversa] ${eu.email} ${acao === 'editar' ? 'editou' : acao === 'apagar' ? 'apagou' : 'devolveu'} ${cid} em ${producao}`);
      avisarAConversa();
      return json(res, 200, { comentario: conversaDoCard.um(producao, cid) });
    }
    if (req.method === 'GET')
      return json(res, 200, {
        comentarios: conversaDoCard.daProducao(producao, eu.email),
        ultimaVisita: conversaDoCard.ultimaVisita(eu.email, producao),
        pessoas: await citaveis(),
        escreve: pode(eu, 'comentar'),
        admin: administraDeVerdade(eu),
        eu: eu.email,
      });
    if (!pode(eu, 'comentar')) return json(res, 403, { erro: 'Quem não tem a permissão de comentar só lê a conversa.' });
    const corpo = (await lerCorpo(req, 64 * 1024, 'Comentário')) ?? {};
    // os cards podem ter se juntado (ou se desfeito) enquanto o corpo chegava
    producao = juntarCards.ondeEsta(pedida);
    const texto = textoDoComentario(corpo.texto);
    const arquivos = Array.isArray(corpo.arquivos) ? [...new Set(corpo.arquivos.map(String))] : [];
    if (arquivos.length > ARQUIVOS_POR_COMENTARIO) return json(res, 400, { erro: `Um comentário leva até ${ARQUIVOS_POR_COMENTARIO} arquivos.` });
    if (arquivos.some((a) => !conversaDoCard.arquivoSolto(producao, a, eu.email))) return json(res, 400, { erro: 'Um dos arquivos não está mais aqui: mande de novo.' });
    if (!texto && !arquivos.length) return json(res, 400, { erro: 'Escreva o comentário.' });
    let fio = null;
    if (corpo.fio) {
      const pai = conversaDoCard.cru(producao, String(corpo.fio));
      if (!pai || pai.fio || pai.apagado_em) return json(res, 404, { erro: 'Esse comentário não existe mais.' });
      fio = pai.id;
    }
    const pessoasCitaveis = await citaveis();
    const designer = pessoas.designerDoEmail(eu.email);
    const quem = await areas.quemE(eu.email, cadastros).catch(() => null);
    const papelId = papeis.daPessoa(eu.email).papel.id;
    const nome = designer?.nome || quem?.editor?.nome || pessoasCitaveis.find((p) => p.email === eu.email)?.nome || eu.nome || eu.email;
    const papel = areaDoComentario({ designer: !!designer, editor: !!quem?.editor || papelId === 'editor' || papelId === 'produtor-edicao', papel: await papelDe(eu.email) });
    const avisos = avisosDaConversa({ autor: eu.email, citadas: mencoesDoTexto(texto, pessoasCitaveis).map((p) => p.email) });
    producao = juntarCards.ondeEsta(pedida);
    const comentario = conversaDoCard.criar({ producao, fio, autor: { email: eu.email, nome }, papel, texto, arquivos, avisos, em: agora });
    console.log(`[conversa] ${eu.email} ${fio ? 'respondeu' : 'comentou'} em ${producao}${arquivos.length ? ` (arquivos: ${arquivos.length})` : ''}${avisos.length ? ` (avisos: ${avisos.length})` : ''}`);
    avisarAConversa();
    return json(res, 201, { comentario });
  }

  /**
   * Os comentários de um Roteiro escrito no PROMeiro (#192). Comenta toda pessoa que lê o roteiro (a regra do escrito):
   * também quem só lê o texto, porque os comentários ficam fora do documento.
   *   GET  …/comentarios → { comentarios, novos: { id: motivo } (os avisos não vistos de quem pede), pessoas (quem o
   *        @ acha), escreve }
   *   POST …/comentarios { texto, ancora } comenta o trecho; { texto, fio } responde. Avisa os citados que leem o
   *        roteiro e o autor dele. 201 { comentario }
   *   POST …/comentarios/<id>/resolver | reabrir: quem comentou e quem escreve no roteiro. { comentario }
   *   POST …/comentarios/visto: a pessoa viu o roteiro, os avisos dela nele somem
   *   POST …/comentarios/ancoras { ancoras: { id: ancora } }: quem escreve refaz as âncoras (o trecho mudou)
   */
  async function rotaDosComentarios(req, res, eu, id, acao, cid) {
    if (!ID_VALIDO.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
    const a = acesso(id, eu);
    if (!a.linha?.escrito || !a.ler) return json(res, 404, { erro: 'Roteiro não encontrado.' });
    if ((acao || cid ? ['POST'] : ['GET', 'POST']).indexOf(req.method) < 0) return json(res, 405, { erro: 'Método não permitido.' });
    const agora = relogio().toISOString();
    if (cid) {
      const c = comentarios.um(id, cid);
      // P7 (teste de uso, 19/12/2026): quem escreveu corrige ou apaga a própria mensagem (o comentário ou a resposta)
      if (c && ehAcaoDaMensagem(acao)) {
        const r = await mensagens.mexer({ eu, id, cid, acao, agora, lerTexto: async () => ((await lerCorpo(req, 64 * 1024, 'Comentário')) ?? {}).texto });
        if (r.status === 200) avisarComentarios(id, eu);
        return json(res, r.status, r.corpo);
      }
      // #610: o apagado que ficou no fio por causa das respostas ainda se resolve
      if (!c || c.fio || (c.apagado && !comentarios.temResposta(id, cid))) return json(res, 404, { erro: 'Esse comentário não existe mais.' });
      // a sugestão da revisão (#196) se aceita ou se recusa, por quem escreve (e só ele a reabre, no desfazer)
      if (c.sugestao || acao === 'aceitar' || acao === 'recusar') {
        if (!c.sugestao) return json(res, 400, { erro: 'Isto é um comentário: ele se resolve.' });
        if (acao === 'resolver') return json(res, 400, { erro: 'A sugestão se aceita ou se recusa.' });
        if (!a.editar) return json(res, 403, { erro: 'Só quem escreve no roteiro aceita ou recusa a sugestão.' });
        if (acao === 'reabrir') comentarios.reabrir(cid);
        else if (c.sugestao.decisao) return json(res, 409, { erro: c.sugestao.decisao === 'aceita' ? 'Essa sugestão já foi aceita.' : 'Essa sugestão já foi recusada.' });
        else comentarios.decidir(cid, acao === 'aceitar' ? 'aceita' : 'recusada', eu, agora);
        console.log(`[sugestoes] ${eu.email} ${acao === 'reabrir' ? 'reabriu' : acao === 'aceitar' ? 'aceitou' : 'recusou'} a sugestão ${cid} em ${id}`);
        avisarComentarios(id, eu);
        return json(res, 200, { comentario: comentarios.um(id, cid) });
      }
      if (!podeResolver({ autorDoComentario: c.autor.email === eu.email, escreve: a.editar }))
        return json(res, 403, { erro: 'Só quem comentou e quem escreve no roteiro resolvem o comentário.' });
      if (acao === 'resolver') comentarios.resolver(cid, eu, agora);
      else comentarios.reabrir(cid);
      avisarComentarios(id, eu);
      return json(res, 200, { comentario: comentarios.um(id, cid) });
    }
    if (acao === 'visto') {
      const n = comentarios.visto(eu.email, id, agora);
      if (n) void cache.publicar(FILA, { tipo: 'avisos', id, por: eu.email }).catch(() => {});
      return json(res, 200, { vistos: n });
    }
    if (acao === 'ancoras') {
      if (!a.editar) return json(res, 403, { erro: 'Só quem escreve no roteiro acerta as âncoras.' });
      const corpo = (await lerCorpo(req, 256 * 1024, 'Pedido')) ?? {};
      const ancoras = Object.entries(corpo.ancoras ?? {})
        .slice(0, 500)
        .map(([c, x]) => [String(c), ancoraValida(x)])
        .filter(([, x]) => x);
      return json(res, 200, { mudadas: comentarios.mudarAncoras(id, ancoras) });
    }
    if (req.method === 'GET')
      return json(res, 200, { comentarios: comentarios.doRoteiro(id), novos: comentarios.novos(eu.email, id), pessoas: [...equipesComoQuem(), ...(await citaveis())], escreve: a.editar });
    if (!pode(eu, 'comentar')) return json(res, 403, { erro: 'Quem não tem a permissão de comentar só lê os comentários.' });
    const corpo = (await lerCorpo(req, 64 * 1024, 'Comentário')) ?? {};
    const texto = textoDoComentario(corpo.texto);
    if (!texto) return json(res, 400, { erro: 'Escreva o comentário.' });
    let fio = null;
    let ancora = null;
    if (corpo.fio) {
      const pai = comentarios.um(id, String(corpo.fio));
      // #610: a resposta não traz de volta, como "apagado", o comentário apagado que não tinha resposta
      if (!pai || pai.fio || (pai.apagado && !comentarios.temResposta(id, pai.id))) return json(res, 404, { erro: 'Esse comentário não existe mais.' });
      fio = pai.id;
    } else {
      ancora = ancoraValida(corpo.ancora);
      if (!ancora) return json(res, 400, { erro: 'Selecione o trecho que quer comentar.' });
    }
    // só ganha o aviso quem lê o roteiro: o citado que não vê um roteiro fechado não fica sabendo dele
    const citadas = (await citadasDoTexto(texto)).filter((p) => acesso(id, p).ler);
    const avisos = quemAvisar({ autor: eu.email, donoDoRoteiro: a.linha.dono_email, citadas: citadas.map((p) => p.email) });
    const comentario = comentarios.criar({ roteiro: id, fio, autor: eu, papel: await papelDe(eu.email), texto, ancora, avisos, em: agora });
    console.log(`[comentarios] ${eu.email} ${fio ? 'respondeu' : 'comentou'} em ${id}${avisos.length ? ` (avisos: ${avisos.length})` : ''}`);
    avisarComentarios(id, eu);
    return json(res, 201, { comentario });
  }

  /**
   * A dica de leitura (#487, ADR 0014, regra 2). GET /api/roteiros/<id>/artes-no-card: as artes do roteiro cujo nome na
   * cópia do card é diferente, para a revisão (a cópia da fila) e a escrita (o escrito: a cópia dele) mostrarem "no
   * card: X". Só leitura. → { artes: [{ roteiro, card }] }
   */
  function rotaDasArtesNoCard(req, res, eu, id) {
    if (!ID_VALIDO.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
    if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
    const a = acesso(id, eu);
    if (!a.linha || !a.ler) return json(res, 404, { erro: 'Roteiro não encontrado.' });
    const copia = a.linha.escrito ? (q.copiaDoEscrito.get(id)?.id ?? null) : id;
    const artes = copia ? producoes.idsDoRoteiro(copia).flatMap((pid) => artesDaCopia(pid, producoes.naJanela(pid))) : [];
    return json(res, 200, { artes: dicasNoCard(artes) });
  }

  /**
   * A revisão que volta como sugestão (#196). POST /api/roteiros/<cópia>/sugestoes { lote, sugestoes: [{ id, ancora,
   * texto }] }: quem revisa a cópia da fila de um Roteiro escrito no PROMeiro (`escrito_de`), com o cadeado aberto, manda
   * as mudanças dele como estão agora; elas viram sugestões no escrito, com autor e hora, e o autor do escrito ganha o
   * aviso (a bolinha do #192). A cópia guarda a mudança pelo caminho de sempre (a sala, o PUT): a arte não espera o
   * redator, e o próximo Enviar leva o que ele aceitou. O roteiro de fora não tem escrito: 409.
   * → { decididas: ids (o redator já aceitou ou recusou; quem sugeriu esquece o trecho), escrito }
   */
  async function rotaDasSugestoes(req, res, eu, id) {
    if (!ID_VALIDO.test(id)) return json(res, 400, { erro: 'Identificador inválido.' });
    if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
    const a = acesso(id, eu);
    if (!a.linha || !a.ler) return json(res, 404, { erro: 'Roteiro não encontrado.' });
    if (a.linha.escrito) return json(res, 400, { erro: 'No roteiro escrito, a mudança vai direto no texto.' });
    if (!a.linha.escrito_de) return json(res, 409, { erro: 'Este roteiro chegou de fora: a mudança fica no texto da fila.' });
    if (!a.editar) return json(res, 403, { erro: 'Só quem revisa o roteiro sugere mudanças no texto.' });
    const escrito = q.um.get(a.linha.escrito_de);
    if (!escrito?.escrito) return json(res, 409, { erro: 'O roteiro escrito deste envio não existe mais.' });
    const corpo = (await lerCorpo(req, 512 * 1024, 'Pedido')) ?? {};
    const lote = String(corpo.lote ?? '');
    if (!ID_DA_SUGESTAO.test(lote)) return json(res, 400, { erro: 'Lote inválido.' });
    if (!Array.isArray(corpo.sugestoes) || corpo.sugestoes.length > SUGESTOES_POR_PEDIDO) return json(res, 400, { erro: 'Sugestões inválidas.' });
    const sugestoes = [];
    for (const x of corpo.sugestoes) {
      const ancora = ancoraValida(x?.ancora);
      const texto = sugeridoValido(x?.texto);
      if (!ID_DA_SUGESTAO.test(String(x?.id ?? '')) || !ancora || texto === null) return json(res, 400, { erro: 'Sugestão inválida.' });
      sugestoes.push({ id: String(x.id), ancora, texto });
    }
    const agora = relogio().toISOString();
    const avisos = quemAvisar({ autor: eu.email, donoDoRoteiro: escrito.dono_email, citadas: [] });
    const r = comentarios.sugerir({ roteiro: escrito.id, copia: id, lote, autor: eu, papel: await papelDe(eu.email), sugestoes, avisos, em: agora });
    if (r.novas) console.log(`[sugestoes] ${eu.email} sugeriu ${r.novas} ${r.novas === 1 ? 'mudança' : 'mudanças'} em ${escrito.id} (pela cópia ${id})`);
    avisarComentarios(escrito.id, eu);
    return json(res, 200, { decididas: r.decididas, escrito: escrito.id });
  }

  function arquivo(req, res, caminho) {
    if (!estaticos) return json(res, 404, { erro: 'Não encontrado.' });
    const raiz = resolve(estaticos);
    const nadaAqui = () => (res.writeHead(404, { 'cache-control': 'no-store' }), res.end());
    let pedido;
    try {
      pedido = normalize(decodeURIComponent(caminho));
    } catch {
      return nadaAqui();
    }
    const daBuild = (a) => a.startsWith(join(raiz, 'assets'));
    let alvo = resolve(join(raiz, pedido));
    if (!alvo.startsWith(raiz + sep) || !existsSync(alvo) || statSync(alvo).isDirectory()) {
      // o arquivo de outra versão: com a página no lugar dele, o navegador guardaria o HTML como se fosse o código
      if (daBuild(alvo) || caminho.startsWith('/assets/')) return nadaAqui();
      alvo = join(raiz, 'index.html');
    }
    const ext = extname(alvo);
    // a cópia já comprimida na build (scripts/comprimir-dist.mjs), na melhor que o navegador aceita; sem ela, como está
    const aceita = String(req.headers['accept-encoding'] ?? '');
    const copia = [['br', '.br'], ['gzip', '.gz']].find(([nome, fim]) => new RegExp(`\\b${nome}\\b`, 'i').test(aceita) && existsSync(alvo + fim));
    res.writeHead(200, {
      'content-type': TIPOS[ext] ?? 'application/octet-stream',
      ...(copia ? { 'content-encoding': copia[0] } : {}),
      vary: 'accept-encoding',
      // o motor de OCR (uns 5 MB) fica um dia no navegador; o resto do site é conferido a cada visita
      'cache-control': daBuild(alvo) ? 'public, max-age=31536000, immutable' : alvo.startsWith(join(raiz, 'ocr')) ? 'public, max-age=86400' : 'no-cache',
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(copia ? alvo + copia[1] : alvo).pipe(res);
  }

  /** O pôster (ou o 404 limpo, que o navegador guarda 10 minutos). */
  function servirPoster(res, img, quem) {
    if (!img) {
      res.writeHead(404, { 'cache-control': `${quem}, max-age=600` });
      return res.end();
    }
    res.writeHead(200, { 'content-type': img.mime, 'content-length': img.dados.length, 'cache-control': `${quem}, max-age=86400` });
    return res.end(img.dados);
  }

  /**
   * O que está embaixo de /api/publico/ (#90): fora do login. O pôster com o token certo, para o Padeiro; a foto da
   * planilha da edição (#133) e a prévia de filmes do e-mail (#157), para o n8n; o resto, 404.
   */
  async function rotaPublica(req, res, url) {
    if (req.method === 'POST' && url.pathname === ROTA_DA_FOTO) return rotaDaFoto(req, res);
    if (req.method === 'POST' && url.pathname === ROTA_DA_PREVIA) return rotaDaPrevia(req, res);
    if (req.method === 'GET' && url.pathname === ROTA_DAS_PRODUCOES) return rotaDaApiDasProducoes(req, res, url);
    const daEscala = caminhoDaApiDaEscala(req.url);
    if (daEscala) return rotaDaApiDaEscala(req, res, url, daEscala);
    const rec = req.method === 'GET' ? posterPublico(url.pathname, url.searchParams, env.POSTER_PUBLICO_TOKEN) : null;
    if (!rec) return json(res, 404, { erro: 'Não encontrado.' });
    return servirPoster(res, await anexos.poster(rec, env), 'public');
  }

  /**
   * A foto crua da planilha da edição (#133): POST /api/publico/edicao/foto, com `Authorization: Bearer
   * <EDICAO_FOTO_TOKEN>` e o pacote do n8n (o formato 1, até 1 MB). Guarda só as abas que mudaram desde a última foto
   * delas e responde { gravadas, iguais }. Sem o EDICAO_FOTO_TOKEN, a rota fica desligada (404); sem o token, ou com o
   * errado, 401. O caminho tem de vir exatamente assim (o torto, com %2e%2e ou barras repetidas, é 404).
   */
  async function rotaDaFoto(req, res) {
    const esperado = String(env.EDICAO_FOTO_TOKEN ?? '').trim();
    if (!esperado || String(req.url ?? '').split(/[?#]/)[0] !== ROTA_DA_FOTO) return json(res, 404, { erro: 'Não encontrado.' });
    if (!tokenBearerConfere(req.headers.authorization, esperado)) {
      req.resume();
      return json(res, 401, { erro: 'Token da foto da edição errado.' });
    }
    const foto = fotoDoPedido(await lerCorpo(req, LIMITE_DA_FOTO, 'Foto da planilha'));
    const r = fotosDaEdicao.receber(foto);
    console.log(`[foto da edição] ${r.gravadas} ${r.gravadas === 1 ? 'aba nova' : 'abas novas'}, ${r.iguais} ${r.iguais === 1 ? 'igual' : 'iguais'} (execução ${foto.origem.execucao || '?'})`);
    return json(res, 200, r);
  }

  /**
   * A prévia de filmes que chegou por e-mail (#157): POST /api/publico/filmes/previa, com `Authorization: Bearer
   * <FILMES_PREVIA_TOKEN>` e o multipart do n8n (o campo `pdf`, até 30 MB, e o `chegou_em`). Só guarda o PDF, como prévia
   * por preparar (o navegador prepara ao abrir), e responde { id, existente, nome, link }: o mesmo PDF de novo é
   * `existente: true` e não cria nada. Sem o FILMES_PREVIA_TOKEN, a rota fica desligada (404); sem o token, ou com o
   * errado, 401; com a aba Filmes desligada, 503. O caminho tem de vir exatamente assim (o torto é 404).
   */
  async function rotaDaPrevia(req, res) {
    const esperado = String(env.FILMES_PREVIA_TOKEN ?? '').trim();
    if (!esperado || String(req.url ?? '').split(/[?#]/)[0] !== ROTA_DA_PREVIA) return json(res, 404, { erro: 'Não encontrado.' });
    if (!tokenBearerConfere(req.headers.authorization, esperado)) {
      req.resume();
      return json(res, 401, { erro: 'Token da prévia de filmes errado.' });
    }
    if (!filmes.ligado) {
      req.resume();
      return json(res, 503, { erro: `A aba Filmes está desligada: falta ${filmes.faltando.join(', ')}.` });
    }
    const previa = await previaDoPedido(await lerBinario(req, LIMITE_DA_PREVIA), req.headers['content-type']);
    const r = filmes.receberPorEmail(previa);
    console.log(`[filmes] prévia por e-mail ${r.existente ? 'repetida' : 'nova'}: ${previa.nome} (${Math.round(previa.pdf.length / 1024)} KB)`);
    // #396: a prévia nova avisa no Teams (em fila: a resposta ao n8n não espera o Teams)
    void cartaoDosFilmes.chegou({ ...r, nome: r.nome || previa.nome, chegouEm: previa.chegouEm });
    return json(res, 200, { ...r, link: linkDaAbaFilmes(env) });
  }

  /**
   * As diárias de cada Produção (#225), pela escala da arte de agora (mudou a escala, mudam as diárias): os designers da
   * peça (pelo nome) viram os e-mails das pessoas da arte (o nome do designer na tabela designers, o de quem entrou ou o
   * guardado nos papéis, sem caixa e sem acento); quem não é da arte não conta. A regra é src/modelo/diarias.ts.
   * #366: sem a escala de nenhum designer no período, "sem escala", com os nomes deles (o card os põe no title).
   * @returns (item, tempos) => { valor (as diárias ou "sem escala"), semEscala (os nomes, só no "sem escala") }, ou null
   */
  function diariasNaEscala(agora) {
    const todos = papeis.papeis();
    const emailDe = new Map();
    for (const p of papeis.pessoas().filter((x) => ehDaArte(x.papel, todos)))
      for (const nome of [pessoas.designerDoEmail(p.email)?.nome, nomeDaPessoa(p.email), p.nome]) if (nome && !emailDe.has(nomeComparavel(nome))) emailDe.set(nomeComparavel(nome), p.email);
    const turnos = turnosDaConfiguracao(configuracao.valores(), 'arte');
    const semPonto = semPontoDaArte();
    // #394: lidos uma vez para todas as Produções do pedido
    const semPlantao = semPlantaoDaArte();
    const umDia = (iso) => diaEmSaoPaulo(Date.parse(iso));
    return ({ producao, eventos }, { pegouEm, entregueEm }) => {
      const daArte = designersDaPeca(producao, eventos).filter((n) => emailDe.has(nomeComparavel(n)));
      const designers = [...new Set(daArte.map((n) => emailDe.get(nomeComparavel(n))))];
      if (!pegouEm || !designers.length) return null;
      const ate = entregueEm ?? agora.toISOString();
      const valor = diariasDaPeca({ pegouEm, entregueEm, agora: agora.toISOString(), designers, escala: escalaDaArteComPonto(diaVizinho(umDia(pegouEm), -1), umDia(ate), semPonto, semPlantao), turnos });
      if (valor === null) return null;
      return valor === SEM_ESCALA ? { valor, semEscala: [...new Set(daArte)] } : { valor };
    };
  }

  /** As diárias da API das Produções: o número, ou null (#366: o "sem escala" não é número; a API segue o contrato). */
  const diariasDaApi = (agora) => {
    const contar = diariasNaEscala(agora);
    return (item, tempos) => {
      const d = contar(item, tempos);
      return typeof d?.valor === 'number' ? d.valor : null;
    };
  };

  /**
   * A API das Produções (#185): GET /api/publico/producoes?de=AAAA-MM-DD&ate=AAAA-MM-DD, só de leitura, com
   * `Authorization: Bearer <PRODUCOES_API_TOKEN>`, para o dashboard de um produtor da arte. Responde { periodo,
   * gerado_em, producoes } (servidor/api-das-producoes.mjs), em gzip para quem aceita. Sem o PRODUCOES_API_TOKEN, a
   * rota fica desligada (404); sem o token, ou com o errado, 401; o período errado, 400; passados os pedidos do minuto,
   * 429. O caminho tem de vir exatamente assim (o torto é 404). Não muda nada: nem o fogo passa para o Roteiro.
   */
  async function rotaDaApiDasProducoes(req, res, url) {
    const esperado = String(env.PRODUCOES_API_TOKEN ?? '').trim();
    if (!esperado || String(req.url ?? '').split(/[?#]/)[0] !== ROTA_DAS_PRODUCOES) return json(res, 404, { erro: 'Não encontrado.' });
    if (!tokenBearerConfere(req.headers.authorization, esperado)) return json(res, 401, { erro: 'Token da API das Produções errado.' });
    const limite = limiteDaApi.conta();
    if (!limite.vale) {
      res.setHeader('retry-after', String(limite.espera));
      return json(res, 429, { erro: `Pedidos demais neste minuto: tente de novo em ${limite.espera} s.` });
    }
    const agora = relogio();
    const periodo = periodoDoPedido(url.searchParams, diaEmSaoPaulo(agora));
    const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
    const atracaoDaClaquete = (claquete) => atracaoPelaClaquete(claquete, programas, pracas);
    const campanhasDe = campanhas.porProducao();
    const itens = producoes.candidatasDaApi(margemDaConsulta(periodo)).flatMap((id) => {
      const j = producoes.naJanela(id);
      if (!j) return [];
      return [
        {
          producao: j.producao,
          meta: j.meta,
          artes: artesDaCopia(id, j).map((a) => ({ nome: a.nome, feita: a.feita, fogo: a.fogo, ia: a.ia })),
          atracao: producoes.umaNaTela(id, atracaoDaClaquete)?.atracao ?? '',
          eventos: producoes.linhaDoTempo({ producao: id }).eventos,
          // as campanhas da Produção (#178), a primeira ligada primeiro
          campanhas: campanhasDe(id).map((c) => ({ id: c.id, nome: c.nome })),
        },
      ];
    });
    return jsonComprimido(req, res, 200, { periodo: { de: periodo.de, ate: periodo.ate }, gerado_em: emSaoPaulo(agora.toISOString()), producoes: producoesDoPeriodo(itens, periodo, diariasDaApi(agora)) });
  }

  /**
   * A API da escala da arte (#385, servidor/api-da-escala-da-arte.mjs), fora do login: GET /api/publico/escala-da-arte
   * ?de=&ate= (o período como o da API das Produções) lê com o PRODUCOES_API_TOKEN ou com o ESCALA_DA_ARTE_API_TOKEN;
   * a escrita (POST /excecoes, PUT e DELETE /excecoes/:id, PUT /supervisao, POST /supervisao/trocas, DELETE
   * /supervisao/trocas/:id) só com o ESCALA_DA_ARTE_API_TOKEN, pelas mesmas escritas da tela (escritaDaEscalaDaArte),
   * em nome da origem "API". Sem nenhum dos dois tokens no Portainer, 404; sem o de escrita, a escrita é 404; sem o
   * token, com o errado ou com o de leitura na escrita, 401; o método que não é do caminho, 405; passados os pedidos do
   * minuto, 429.
   */
  async function rotaDaApiDaEscala(req, res, url, daEscala) {
    // a recusa descarta o corpo que veio, sem derrubar a conexão
    const recusar = (status, erro) => {
      req.resume();
      return json(res, status, { erro });
    };
    const tokens = { leitura: env.PRODUCOES_API_TOKEN, escrita: env.ESCALA_DA_ARTE_API_TOKEN };
    const temEscrita = !!String(tokens.escrita ?? '').trim();
    const escreve = req.method !== 'GET';
    if (!temEscrita && (escreve || !String(tokens.leitura ?? '').trim())) return recusar(404, 'Não encontrado.');
    const podeOToken = oQueOTokenPode(req.headers.authorization, tokens);
    if (!podeOToken) return recusar(401, 'Token da API da escala da arte errado.');
    if (!metodosDe(daEscala).includes(req.method)) return recusar(405, 'Método não permitido.');
    if (escreve && podeOToken !== 'escrever') return recusar(401, 'Esse token só lê: a escrita da escala da arte pede o token de escrita.');
    const limite = limiteDaApiDaEscala.conta();
    if (!limite.vale) {
      res.setHeader('retry-after', String(limite.espera));
      return recusar(429, `Pedidos demais neste minuto: tente de novo em ${limite.espera} s.`);
    }
    if (!escreve) {
      const agora = relogio();
      const periodo = periodoDoPedido(url.searchParams, diaEmSaoPaulo(agora));
      return json(res, 200, escalaDaApi({
        periodo,
        geradoEm: emSaoPaulo(agora.toISOString()),
        pessoas: pessoasDaArte(),
        escala: escalaDaArteComPonto(periodo.de, periodo.ate),
        turnos: turnosDaConfiguracao(configuracao.valores(), 'arte'),
        // o sábado antes do domingo do começo, junto (a chave do fim de semana é o sábado)
        supervisao: escalaDaArte.supervisao(diaVizinho(periodo.de, -1), periodo.ate),
      }));
    }
    const { oque, id } = daEscala;
    // o corpo (também o do DELETE, que pode vir vazio), lido uma vez
    const cru = await lerCorpo(req, 8192, 'Pedido');
    const corpo = cru && typeof cru === 'object' && !Array.isArray(cru) ? cru : {};
    // #396: o `por` opcional, o e-mail de quem está mudando (uma pessoa do PROMeiro); sem ele, a origem "API"
    const quem = porDoPedido(corpo, papeis.pessoas().map((p) => p.email));
    if ('erro' in quem) return json(res, 400, { erro: quem.erro });
    const escrita = escritaDaEscalaDaArte(quem.por);
    let feito;
    if (oque === 'excecoes' && !id) feito = escrita.marcarExcecao(corpo);
    else if (oque === 'excecoes' && req.method === 'PUT') feito = escrita.mudarExcecao(id, corpo);
    else if (oque === 'excecoes') feito = escrita.apagarExcecao(id);
    else if (oque === 'supervisao') feito = escrita.mudarRodizio(corpo);
    else if (!id) feito = escrita.marcarTroca(corpo);
    else feito = escrita.apagarTroca(id);
    const [status, resposta] = feito;
    if (status < 300) console.log(`[escala da arte] a API: ${req.method} ${oque}${id ? ` ${id}` : ''}`);
    return json(res, status, resposta);
  }

  /**
   * Editar o filme pela ficha (#216). Para quem está logado: GET /api/filmes/cadastro (o cadastro inteiro, para a busca
   * do filme da exibição: [{ id, titulo, ano }]) e GET /api/filmes/cadastro/<filme> ({ filme: { id, titulo, ano,
   * tituloOriginal (null sem a coluna) }, historico }). Para quem tem a permissão `filmes`: PATCH /api/filmes/cadastro/
   * <filme> { titulo?, ano?, tituloOriginal? } ({ filme, antes }), PUT /api/filmes/cadastro/<filme>/poster { mime,
   * dados (base64) } ({ mudanca, aviso }), POST /api/filmes/cadastro/<filme>/poster/desfazer { mudanca } e PATCH
   * /api/filmes/exibicoes/<exibição> { filme } ({ exibicao, filme, antes }).
   */
  async function rotaDaEdicaoDoFilme(req, res, caminho, eu) {
    const edicao = geracao.edicaoDoFilme;
    const m = /^\/api\/filmes\/(cadastro|exibicoes)(?:\/([^/]+))?(\/poster(?:\/desfazer)?)?$/.exec(caminho);
    if (!m || (m[1] === 'exibicoes' && (!m[2] || m[3]))) return json(res, 404, { erro: 'Não encontrado.' });
    const [, onde, id, poster] = m;
    const metodo = req.method;
    const esperado = onde === 'exibicoes' ? 'PATCH' : !id ? 'GET' : poster === '/poster' ? 'PUT' : poster ? 'POST' : null;
    if (esperado ? metodo !== esperado : metodo !== 'GET' && metodo !== 'PATCH') return json(res, 405, { erro: 'Método não permitido.' });
    if (metodo !== 'GET' && !pode(eu, 'filmes')) return json(res, 403, { erro: 'Quem não tem a permissão de filmes não muda o cadastro dos filmes.' });
    const quem = { email: eu.email, nome: nomeDaPessoa(eu.email) || eu.nome || '' };
    try {
      if (onde === 'cadastro' && !id) return json(res, 200, await edicao.cadastro());
      if (onde === 'exibicoes') {
        const { filme } = (await lerCorpo(req, 4096, 'Pedido').catch(() => ({}))) ?? {};
        const r = await edicao.trocarFilmeDaExibicao(id, String(filme ?? ''), quem);
        console.log(`[filmes] ${eu.email} ligou a exibição ${id} ao filme ${r.filme.id} (antes ${r.antes || 'nenhum'})`);
        return json(res, 200, r);
      }
      if (metodo === 'GET') return json(res, 200, { ...(await edicao.ler(id)), caminhosDeRede: await redesDasPastas(await atracoesDoCadastro()) });
      if (poster === '/poster') {
        const corpo = (await lerCorpo(req, 8 * 1024 * 1024, 'Pôster')) ?? {};
        const dados = typeof corpo.dados === 'string' ? Buffer.from(corpo.dados, 'base64') : Buffer.alloc(0);
        return json(res, 200, await edicao.trocarPoster(id, { mime: String(corpo.mime ?? '').toLowerCase(), dados }, quem));
      }
      if (poster) {
        const { mudanca } = (await lerCorpo(req, 4096, 'Pedido').catch(() => ({}))) ?? {};
        return json(res, 200, await edicao.desfazerPoster(id, mudanca, quem));
      }
      const corpo = (await lerCorpo(req, 16 * 1024, 'Pedido').catch(() => null)) ?? {};
      const mudado = await edicao.mudar(id, corpo, quem);
      // #312, #518: o título ou o ano mudado pela ficha muda o caminho automático do filme na hora
      const pastas = await caminhosDaFicha.refazer(id).catch((e) => console.warn(`[filmes] não regravei as pastas de ${id}: ${e instanceof Error ? e.message : e}`));
      return json(res, 200, pastas ? { ...mudado, pastas } : mudado);
    } catch (e) {
      if (e instanceof RecusaDoFilme) return json(res, e.status, { erro: e.message });
      if (e?.status) return json(res, e.status, { erro: e.message });
      console.warn(`[filmes] a edição do filme falhou: ${e instanceof Error ? e.message : e}`);
      return json(res, 503, { erro: 'O PROMeiro não conseguiu ler o cadastro dos filmes agora.' });
    }
  }

  /** O caminho do pôster com login (o mesmo da prévia, #90), para a agenda de filmes (#169); null com o id torto. */
  const posterDoFilme = (filme) => (/^rec[A-Za-z0-9]{6,32}$/.test(String(filme ?? '')) ? `/api/filmes/poster/${filme}` : null);

  /** O pôster do filme para o Padeiro (#142): o endereço público do PROMeiro (PROMEIRO_URL/api/publico/poster/<filme>?t=
      <POSTER_PUBLICO_TOKEN>), quando o filme tem pôster no Teable ou a cópia guardada pelo PROMeiro; null sem o
      PROMEIRO_URL ou sem o token (o endereço público fica desligado). */
  function posterDoPadeiro(filme, temNoTeable) {
    const base = String(env.PROMEIRO_URL ?? '').trim().replace(/\/+$/, '');
    const token = String(env.POSTER_PUBLICO_TOKEN ?? '').trim();
    if (!base || !token || !/^rec[A-Za-z0-9]{6,32}$/.test(String(filme ?? ''))) return null;
    if (!temNoTeable && !anexos.temPoster(filme)) return null;
    return `${base}/api/publico/poster/${filme}?t=${encodeURIComponent(token)}`;
  }

  /** O Padeiro da chave do pedido, quando ela está ligada a um designer: só a ligada lê (a lista e a Produção) e age
      (#146). Senão, responde a recusa (401 sem a chave ou com a errada; 403 com a pendente, que espera um administrador
      ligar e é o que a janela do After mostra, ou com a revogada, com o estado) e devolve null. */
  function padeiroLigado(req, res) {
    const p = padeiros.daChave(req.headers[CABECALHO_DA_CHAVE]);
    if (!p) json(res, 401, { erro: 'Chave do Padeiro desconhecida: faça o cadastro de novo.' });
    else if (p.estado === 'ligada') return p;
    else json(res, 403, { erro: p.estado === 'pendente' ? 'A chave do Padeiro está aguardando um administrador do PROMeiro ligar ao designer.' : 'A chave do Padeiro foi revogada: faça o cadastro de novo.', estado: p.estado });
    return null;
  }

  /** O designer da chave ligada como a tabela designers diz agora (o membro do Trello vem dela). */
  const designerDoPadeiro = (p) => {
    const doCadastro = (pessoas.guardada()?.designers ?? []).find((d) => d.registro === p.designer.registro);
    return { nome: doCadastro?.nome || p.designer.nome, membro: doCadastro?.idNoTrello || '' };
  };

  /** O login da máquina e a sigla de cada designer → o nome dele no cadastro: primeiro as chaves do Padeiro ligadas (o
      usuário e a sigla de quem pediu), depois as keys dos designers do Teable. */
  const chavesDosDesigners = (keys) => {
    const cadastro = pessoas.guardada()?.designers ?? [];
    const nomeDe = (registro, reserva) => cadastro.find((d) => d.registro === registro)?.nome || reserva;
    const dasChaves = padeiros
      .lista()
      .filter((p) => p.estado === 'ligada' && p.designer)
      .flatMap((p) => [p.usuario, p.sigla].map((chave) => ({ chave, nome: designerDoPadeiro(p).nome })));
    return [...dasChaves, ...keys.map((k) => ({ chave: k.key, nome: nomeDe(k.designer.id, k.designer.title) }))];
  };

  /** As atrações do cadastro (o Teable), para o "pronto para abrir"; [] com o Teable fora (fica "sem atração"). */
  const atracoesDoCadastro = async () => {
    const lido = await cadastros.ler().catch((e) => (console.warn(`[padeiro] não li o cadastro das atrações: ${e instanceof Error ? e.message : e}`), null));
    return lido?.ligado ? lido.atracoes : [];
  };
  /** As pastas do projeto dos filmes do cadastro ({ id: pasta }); {} com o Teable fora (os filmes ficam "sem pasta"). */
  const projetosDosFilmes = async (ids) => {
    try {
      // #312: o projeto da tabela dos filmes (o mesmo do card e da ficha), pelo título do cadastro agora (#518)
      const pastas = pastasDosFilmes.das(ids, await pastasDosFilmes.lerCadastro(ids));
      return Object.fromEntries(Object.entries(pastas).filter(([, p]) => p.projeto.caminho).map(([id, p]) => [id, p.projeto.caminho]));
    } catch (e) {
      console.warn(`[padeiro] não li as pastas dos filmes: ${e instanceof Error ? e.message : e}`);
      return {};
    }
  };
  /** Um caminho de verdade: o que o cadastro escreve quando não sabe o caminho (SEM_CAMINHO) não é pasta. */
  const temCaminho = (v) => !!String(v ?? '').trim() && !SEM_CAMINHO.test(String(v).trim());
  /**
   * O "pronto para abrir" da janela do After (#146): só a pasta do projeto conta (a do output não). A pasta é a que o
   * card mostra, pela regra do acervo (pastasSaoDoFilme, #397, ADR 0011):
   * - com as pastas do filme (o card do próprio filme, a atração de acervo "do filme" ou fora do cadastro), o projeto do
   *   filme (`projetos`, de projetosDosFilmes: o gravado na tabela dos filmes, o mesmo do card): com a pasta, pronto;
   *   sem ela, "sem pasta";
   * - senão, a atração da Produção (a do card da tela de produções; a Sessão da Tarde, de acervo próprio, mesmo ligada
   *   a um filme) no `cadastro`, com a pasta do projeto (o campo de TEABLE_CAMPOS_CAMINHO que é o do projeto:
   *   projeto_win). Sem ela, "sem pasta"; fora do cadastro, "sem atração" (o filme só com o título, "sem pasta").
   * Com a pasta, ela vai junto (`pasta`, o caminho do Windows como está no cadastro): O PROJETISTA abre ou cria o
   * projeto nela, e não na pasta do índice. O Mac não tem um campo à parte na atração: o Padeiro converte o caminho do
   * Windows (o mesmo do card). Sem a pasta, o campo não vai.
   * @param daPrevia o card do próprio filme (o da prévia)
   */
  function prontoParaAbrir({ atracao, filme, ehFilme, daPrevia = false }, { cadastro, projetos }) {
    const comPasta = (pasta) => (temCaminho(pasta) ? { pronto: true, estado: 'pronto para abrir', pasta } : { pronto: false, estado: 'sem pasta' });
    const a = atracao ? cadastro.find((x) => nomeComparavel(x.nome) === nomeComparavel(atracao)) : null;
    if (pastasSaoDoFilme({ filmeId: filme, daPrevia }, a)) return comPasta(projetos[filme]);
    if (a) return comPasta(Object.entries(a.caminhos ?? {}).find(([campo]) => /^projeto/i.test(campo.trim()))?.[1]);
    return ehFilme ? { pronto: false, estado: 'sem pasta' } : { pronto: false, estado: 'sem atração' };
  }

  /** O fogo de cada arte (1 a 3), o mesmo na janela do After (#146) e no card aberto (#160): com Roteiro ligado, o da
      meta dele; sem marca nele, o guardado na Produção (o que ainda não passou para ele); sem nenhum, BAIXA (#174).
      @param j a Produção de producoes.naJanela */
  const fogoDasArtes = (j, marca = 'fogo') => (a, origem) => nivelDaArte(casasDasMarcas(j), marca, a.nome, origem);
  /** Onde moram o fogo e o uso de IA das artes da Produção. */
  const casasDasMarcas = ({ producao, meta, fogos = {}, ias = {}, aParte = {} }) => ({ meta: producao.roteiroId ? meta : {}, daProducao: { fogo: fogos, ia: ias }, aParte });
  /** #548: o uso de IA de cada arte (0 a 4), pelo caminho do fogo; sem marca, sem IA. */
  const iaDasArtes = (j) => fogoDasArtes(j, 'ia');
  /**
   * O fogo da arte mudado (#147, #160, #174): com Roteiro ligado, no Roteiro (fogoNoRoteiro), e a marca dela que a
   * Produção ainda guardava sai; sem ele, na Produção (producoes.fogoNaProducao). Com `nivel`, fica nesse nível; sem
   * ele, sobe um. Com `gravar: false` (a ação atrasada), só diz o que seria. O da arte que não o guarda no nome fica a
   * parte (servidor/marcas-das-artes.mjs).
   * @returns { antes, depois } (1 a 3), ou null sem a Produção ou o Roteiro
   */
  function fogoDaArte(j, nome, { nivel = null, gravar = true, marca = 'fogo' } = {}) {
    const chave = chaveDeArte(nome);
    const semData = j.producao.etapa === 'entregue';
    const casas = casasDasMarcas(j);
    const origem = origemDaArte(j.artes.find((a) => chaveDeArte(a.nome) === chave)?.itens ?? [nome], producoes.origensDasArtes(j.producao.id) ?? {});
    // a arte com o nome de outra, ou que mostra o nível da arte do roteiro com outro nome: o clique não mexe no da outra
    if (casas.aParte[chave] || (origem && chaveDeArte(origem) !== chave && guardado(casas, marca, chaveDeArte(origem)) !== null)) {
      const antes = nivelDaArte(casas, marca, nome, origem);
      const { depois } = MARCAS_NO_ROTEIRO[marca].noNivel({ [chave]: antes }, chave, nivel);
      if (!gravar) return { antes, depois };
      // a parte, o nome deixa de ser lido: as marcas que ele guardava desta arte saem dele e vão junto
      const doNome = casas.aParte[chave] ? [] : Object.keys(NIVEIS).filter((m) => guardado(casas, m, chave) !== null);
      producoes.porAParte(j.producao.id, chave, { ...casas.aParte[chave], ...Object.fromEntries(doNome.map((m) => [m, guardado(casas, m, chave)])), [marca]: depois });
      for (const m of doNome) {
        if (j.producao.roteiroId) fogoNoRoteiro(j.producao.roteiroId, chave, { nivel: NIVEIS[m].semMarca, marca: m, semData });
        producoes.soltarFogos(j.producao.id, chave, m);
      }
      return { antes, depois };
    }
    if (!j.producao.roteiroId) return producoes.fogoNaProducao(j.producao.id, chave, { nivel, gravar, marca });
    // o que a tela mostrava (o da Produção, sem marca no Roteiro) é o ponto de partida do clique
    const herdado = (marca === 'ia' ? j.ias : j.fogos)?.[chave];
    if (herdado && gravar) fogoNoRoteiro(j.producao.roteiroId, chave, { nivel: herdado, seVago: true, marca, semData });
    const n = fogoNoRoteiro(j.producao.roteiroId, chave, { nivel, gravar, marca, semData });
    if (n && gravar) producoes.soltarFogos(j.producao.id, chave, marca);
    return n;
  }

  /** O nome com que a arte do card está no acervo (a chave): o do roteiro, na renomeada, ou o dela; null quando o nome
      dela hoje é o nome do roteiro de outra (a linha de lá é a da outra). */
  function chaveNoAcervo(j, arte, origens) {
    const origemDe = (a) => origemDaArte(a.itens ?? [a.nome], origens);
    const origem = origemDe(arte);
    if (origem) return chaveDeArte(semOTipo(origem));
    const chave = chaveDeArte(arte.nome);
    return j.artes.some((outra) => outra !== arte && chaveDeArte(semOTipo(origemDe(outra) ?? '')) === chave) ? null : chave;
  }
  /** A complexidade e o uso de IA de agora de cada arte da Produção, pela chave com que ela está no acervo. */
  function niveisNoAcervo(producao) {
    const j = producao ? producoes.naJanela(producao) : null;
    if (!j) return new Map();
    const origens = producoes.origensDasArtes(producao) ?? {};
    const [fogo, ia] = [fogoDasArtes(j), iaDasArtes(j)];
    return new Map(
      j.artes.flatMap((a) => {
        const chave = chaveNoAcervo(j, a, origens);
        const origem = origemDaArte(a.itens ?? [a.nome], origens);
        return chave ? [[chave, { complexidade: fogo(a, origem), usoDeIa: ia(a, origem) }]] : [];
      }),
    );
  }
  /** A marca mudada no card vai depois à linha do acervo que ele levou (servidor/marcas-no-acervo.mjs). */
  function marcaNoAcervo(j, arte, marca, nivel) {
    if (!j.producao.cardId || !acervo.ligado || !acervo.grava) return;
    const chave = chaveNoAcervo(j, arte, producoes.origensDasArtes(j.producao.id) ?? {});
    if (chave) marcasDoAcervo.anotar(j.producao.cardId, chave, marca, nivel);
  }

  /**
   * O fogo guardado na Produção passa para o Roteiro ligado depois (#174): o do Roteiro vale; a arte sem marca nele
   * recebe a da Produção, que depois se esvazia. Sem Roteiro ou sem fogo guardado, nada muda. Nunca lança.
   */
  function passarOFogo(id) {
    try {
      const j = producoes.naJanela(id);
      if (!j?.producao.roteiroId) return;
      // #548: o uso de IA passa junto, pelo mesmo caminho
      for (const [marca, marcas] of [['fogo', j.fogos], ['ia', j.ias ?? {}]]) {
        if (!Object.keys(marcas).length) continue;
        for (const [chave, nivel] of Object.entries(marcas)) if (!fogoNoRoteiro(j.producao.roteiroId, chave, { nivel, seVago: true, marca })) return;
        producoes.soltarFogos(id, null, marca);
      }
    } catch (e) {
      console.warn(`[producoes] o fogo de ${id} não passou para o Roteiro: ${e instanceof Error ? e.message : e}`);
    }
  }
  /** Todas as que ainda guardam fogo com o Roteiro já ligado (a carga e a releitura ligam Roteiros). */
  function passarOsFogos() {
    for (const id of producoes.comFogoParaPassar()) passarOFogo(id);
  }

  /**
   * A Produção aberta na tela de produções (#113, #160): a de `producoes.aberta` (a linha do tempo, as artes do
   * checklist, o link do card) e, para o card aberto, as artes como a janela do After mostra (`artesDoCard`: cada arte
   * uma vez, feita ou não, com o fogo de fogoDasArtes), a versão do Roteiro (V1 sem versão nova) e
   * quando ele chegou, e as listas para escolher: os designers ativos e as atrações do cadastro. As campanhas (#178): as
   * da Produção, todas as que existem (para ligar) e se quem pede (`eu`) pode criar, ligar e tirar. null sem a Produção.
   */
  /** As pessoas que um card mostra (#233): o nome, o e-mail (a cor da bolinha) e o papel do balão de cada uma. A lista
      única das cores (#402, 19/12/2026): a mesma nas Produções, no Hoje, na Pauta, na campanha, no card aberto e nas
      Pendências. Quem não está no cadastro, ou está sem e-mail nele, leva o e-mail da conta com o mesmo nome (o que a
      conversa usa), sem papel; o nome de mais de uma conta fica sem e-mail. Das contas fora do cadastro, só vão as que
      aparecem no `daResposta` (os cards e o que mais vai junto). */
  async function pessoasDosCards(daResposta) {
    const lidos = await cadastros.ler().catch(() => null);
    const doCadastro = [
      ...pessoas.designersAtivos().map((d) => ({ nome: d.nome, email: d.email ?? '', papel: 'Designer' })),
      ...(lidos?.editores ?? []).map((e) => ({ nome: e.nome, email: e.email ?? '', papel: 'Editor' })),
      ...(lidos?.redatores ?? []).map((r) => ({ nome: r.nome, email: r.email ?? '', papel: 'Redator' })),
    ];
    const contas = new Map();
    for (const u of nomesDasContas.all()) {
      const chave = nomeComparavel(u.nome);
      contas.set(chave, contas.has(chave) ? null : u);
    }
    const noCadastro = new Set(doCadastro.map((p) => nomeComparavel(p.nome)));
    const foraDoCadastro = new Map([...contas].filter(([chave, u]) => u && !noCadastro.has(chave)));
    const citados = citadas(daResposta, foraDoCadastro);
    return [
      ...doCadastro.map((p) => (p.email ? p : { ...p, email: contas.get(nomeComparavel(p.nome))?.email ?? '' })),
      ...[...foraDoCadastro.values()].filter((u) => citados.has(u)).map((u) => ({ nome: u.nome, email: u.email, papel: '' })),
    ];
  }
  // quase tudo o que o `nomeComparavel` custa numa resposta grande: cada texto é normalizado uma vez só
  const comparados = new Map();
  /** As contas (`nome comparável` → conta) que algum texto da resposta cita. Um nome de pessoa cabe em 120 letras. */
  function citadas(valor, contas, achadas = new Set()) {
    if (!contas.size) return achadas;
    if (typeof valor === 'string') {
      if (valor.length <= 120) {
        let chave = comparados.get(valor);
        if (chave === undefined) {
          if (comparados.size >= 100_000) comparados.clear();
          comparados.set(valor, (chave = nomeComparavel(valor)));
        }
        const conta = contas.get(chave);
        if (conta) achadas.add(conta);
      }
    } else if (valor && typeof valor === 'object') for (const chave in valor) citadas(valor[chave], contas, achadas);
    return achadas;
  }
  /** O Roteiro ligado como o card aberto mostra (#233, #255, #391): a versão, quando chegou, as artes do texto, o selo
      e o tempo. null sem Roteiro. @param roteiro producoes.roteiroDe */
  function roteiroDaAberta(roteiro) {
    return roteiro
      ? {
          versao: Math.max(Number(roteiro.meta.versao) || 1, roteiro.meta.v2De ? 2 : 1),
          em: roteiro.criadoEm,
          // #255: as artes do texto (a conta do checklist), o "N no texto" do card
          ...(Number.isInteger(roteiro.nArtes) ? { artesNoTexto: roteiro.nArtes } : {}),
          // #391: as artes do texto que ficaram fora do checklist (as que já existem e as ✕), com o "N no texto"
          ...(() => {
            const doc = roteiro.doc?.();
            if (doc?.type !== 'doc') return {};
            try {
              return { artesDoTexto: foraDoCardDoTexto(roteiro.meta, doc) };
            } catch (e) {
              console.warn(`[card] não li as artes do texto: ${e instanceof Error ? e.message : e}`);
              return {};
            }
          })(),
          // #233: o selo e o tempo, para quem fecha a chamada (só os que o roteiro diz)
          ...(typeof roteiro.meta.selo === 'string' && roteiro.meta.selo.trim() ? { selo: roteiro.meta.selo.trim() } : {}),
          ...(Number(roteiro.meta.duracaoAlvoSeg) > 0 ? { duracaoAlvoSeg: Number(roteiro.meta.duracaoAlvoSeg), duracaoModo: roteiro.meta.duracaoModo === 'max' ? 'max' : 'fechar' } : {}),
          ...(Number(roteiro.meta.duracaoEstimadaSeg) > 0 ? { duracaoEstimadaSeg: Number(roteiro.meta.duracaoEstimadaSeg) } : {}),
        }
      : null;
  }
  /**
   * #499: a lista das artes leve do card aberto: as artes do card e o que fica em volta delas (a Descrição acima, o Roteiro
   * ligado que decide o arranjo, o designer de quem pede), só do banco, sem nenhuma leitura de rede: o card mostra a lista
   * assim que ela chega, e a leitura rápida e a inteira vêm por cima. null sem a Produção.
   */
  function artesNaTela(id, eu = null) {
    const p = typeof id === 'string' ? producoes.uma(id) : null;
    if (!p) return null;
    return {
      artesDoCard: artesDaCopia(id, producoes.naJanela(id), eu),
      artesEmDuvida: producoes.artesEmDuvida(id),
      descricao: p.descricao ?? '',
      voce: eu?.email ? (pessoas.designerDoEmail(eu.email)?.nome ?? null) : null,
      roteiro: roteiroDaAberta(producoes.roteiroDe(id)),
    };
  }
  /** O card da campanha (o da tela, também o arquivado) como o card da tela: sem a marca de arquivada e a entrada. */
  const semOQueEDaCampanha = (c) => {
    if (!c) return null;
    const { arquivada: _a, entradaEm: _e, ...card } = c;
    return card;
  };
  async function abertaNaTela(id, eu = null, medida = null) {
    // #499: cada leitura que vai à rede com o tempo dela (servidor/tempos.mjs), quando quem pede mede
    const medir = (trecho, promessa) => (medida ? medida.medir(trecho, promessa) : promessa);
    const aberta = typeof id === 'string' ? producoes.aberta(id) : null;
    if (!aberta) return null;
    passarOFogo(id);
    const j = producoes.naJanela(id);
    const roteiro = producoes.roteiroDe(id);
    // os caminhos da arte (#202): o output e o projeto, do registro do projeto do Padeiro pelo card
    const card = producoes.cardsDe([id])[id];
    // #441: as leituras que não dependem uma da outra vão juntas (cada uma pode ir à rede: o Padeiro, o Teable)
    const [caminhosDosCards, programasLidos, cadastro, quemE, pastasConhecidas, papelNasCampanhasDeQuem] = await Promise.all([
      card ? medir('caminhos', geracao.caminhosDaArte.dosCards([card])) : null,
      medir('vocabulario', vocabulario.ler().catch(() => null)),
      medir('atracoes', atracoesDoCadastro()),
      eu?.email ? medir('quemE', areas.quemE(eu.email, cadastros).catch(() => null)) : null,
      medir('pastasConhecidas', geracao.caminhosDaArte.pastasConhecidas()),
      eu ? medir('campanhas', papelNasCampanhas(eu)) : null,
    ]);
    const caminhos = card ? caminhosDosCards[card] : null;
    // o card aberto universal (#233): a Produção como o card da tela (a Pauta abre o mesmo card só pelo id), as pastas
    // da atração (o output e o projeto, por enquanto só pelo cadastro) e as raízes (para o caminho sem atração), as
    // linhas da Pauta em que ela está (a Edição e editor) e as pessoas (o e-mail e o papel do balão de cada uma)
    const programas = programasLidos?.programas ?? [];
    const atracaoDaClaquete = (claquete) => atracaoPelaClaquete(claquete, programas, pracas);
    // a arquivada (o card arquivado no Trello: o entregue da semana na Agenda da Fila) também abre, com o card dela: sem
    // ele, o card aberto ficava para sempre no "Lendo a Produção…"
    const naTela = comAsVersoes(producoes.umaNaTela(id, atracaoDaClaquete) ?? semOQueEDaCampanha(producoes.daCampanha(id, atracaoDaClaquete)));
    const daAtracao = naTela?.atracao ? cadastro.find((a) => nomeComparavel(a.nome) === nomeComparavel(naTela.atracao)) : null;
    // #441: as pastas e a pauta da Produção, também juntas
    const [pastas, pautaLida] = await Promise.all([medir('pastas', pastasDaProducao(id, daAtracao)), naTela ? medir('pauta', pautaDasProducoes([naTela])).catch((e) => ({ erro: e })) : null]);
    const raizes = raizesDasPastas(cadastro.map((a) => pastasDaAtracao(a.caminhos ?? {})));
    let naPauta = [];
    if (naTela) {
      try {
        if (pautaLida?.erro) throw pautaLida.erro;
        const lidas = pautaLida.linhas;
        const doPeriodo = lidas.map((l) => l.dia).sort();
        const { edicaoDe, etiquetasDe } = marcasDosDias(doPeriodo[0] ?? '', doPeriodo.at(-1) ?? '', pautaLida.escritas);
        naPauta = lidas.map(({ dia, editor, claquete, nome, dePracas, turno }) => {
          const edicao = edicaoDe({ dia, texto: claquete, nome, dePracas });
          const postas = etiquetasDe({ dia, texto: claquete, nome, dePracas });
          return { dia, editor, claquete, turno, ...(edicao ? { edicao } : {}), ...(postas ? { etiquetas: postas } : {}) };
        });
      } catch (e) {
        console.warn(`[pauta] não li a pauta da Produção: ${e instanceof Error ? e.message : e}`);
      }
    }
    // as diárias da peça (#225), pela mesma conta da API das Produções; a em andamento conta até agora
    const tempos = j ? temposDaLinhaDoTempo(j.producao, aberta.eventos ?? []) : null;
    const contadas = j && tempos ? diariasNaEscala(new Date())({ producao: j.producao, eventos: aberta.eventos ?? [] }, tempos) : null;
    // #366: sem a escala dos designers, "sem escala" e os nomes deles
    const diarias = contadas == null ? null : { ...contadas, ateAgora: !tempos.entregueEm };
    const resposta = {
      ...aberta,
      // #427: a linha inteira, desde a primeira letra: a escrita e a aprovação do roteiro escrito, antes dos eventos dela
      eventos: [...eventosDoEscritoDaProducao(id), ...(aberta.eventos ?? [])],
      ...(caminhos ? { caminhos } : {}),
      ...(naTela ? { card: naTela } : {}),
      pastas,
      raizes,
      caminhosDeRede: await redesDasPastas(cadastro),
      // a categoria da atração no cadastro (#260: o {categoria} das bases); '' sem atração ou sem categoria
      categoria: daAtracao?.categoria ?? '',
      // os caminhos ajustados à mão neste card (#249): valem sobre os da atração; null sem ajuste
      ajusteDosCaminhos: producoes.uma(id)?.caminhosAMao ?? null,
      // a Descrição do card (#253), em markdown; '' sem ela
      descricao: producoes.uma(id)?.descricao ?? '',
      // #441: a atração é uma sessão de filme (o acervo "do filme" no cadastro, ou a Sessão da Tarde): o card mostra o
      // campo Filme; e o filme da Produção ({ id (null no digitado), titulo, por: 'anexo', 'grade' ou 'mao' }), ou null
      sessaoDeFilme: !!naTela?.atracao && (daAtracao?.acervo === 'filme' || ehSessaoDaTarde(naTela.atracao)),
      filme: (() => {
        const u = producoes.uma(id);
        return u?.filmeId || u?.filmeTitulo ? { id: u.filmeId || null, titulo: u.filmeTitulo || '', por: u.filmePor ?? null } : null;
      })(),
      // as referências do autocompletar dos caminhos do card (#254): os das atrações, as subpastas delas e as pastas dos
      // projetos que o Padeiro registrou (lidas com cache); #294: os digitados nos outros cards e as pastas dos filmes
      caminhosConhecidos: [...new Set([...cadastro.flatMap((a) => Object.values(a.caminhos ?? {})), ...pastasConhecidas, ...caminhosDosCardsEDosFilmes()].map((c) => String(c ?? '').trim()).filter(Boolean))].slice(0, 2000),
      naPauta,
      diarias,
      // as notas das alterações (#234), pela chave da alteração
      notas: notasDasAlteracoes.daProducao(id),
      // os anexos do card (#235), guardados pelo PROMeiro, com o espelho no Trello
      anexos: anexos.doCard(id),
      // a lista das etiquetas da edição (#237); as escolhas da arte são lidas do quadro só quando o balão abre
      etiquetasDaEdicao: etiquetas.listaDaEdicao(),
      // o designer e o editor de quem pede (#233: a Pauta abre o card sem a tela de Produções, que já sabia)
      voce: eu?.email ? (pessoas.designerDoEmail(eu.email)?.nome ?? null) : null,
      voceEditor: quemE?.editor?.nome ?? null,
      // o roteiro para ler (#233, o "Ver o roteiro"): o escrito no PROMeiro (o último envio) ou o que chegou à fila
      ...(() => {
        const daPauta = producoes.naPautaPorId([id])[0];
        return daPauta?.escrito || daPauta?.roteiro ? { ler: { ...(daPauta.escrito ? { escrito: daPauta.escrito } : {}), ...(daPauta.roteiro ? { roteiro: daPauta.roteiro } : {}) } } : {};
      })(),
      // #418: sem a marca "fora do texto": a arte que não está no texto é como as outras. #487: com o nome de origem
      artesDoCard: artesDaCopia(id, j, eu),
      // #347: as artes do texto que não casaram sozinhas com nenhuma do card: "qual arte é esta?"
      artesEmDuvida: producoes.artesEmDuvida(id),
      // a versão do Roteiro, pela regra de versaoDoRoteiro (src/modelo/versoes.ts): V1 sem versão nova
      roteiro: roteiroDaAberta(roteiro),
      designersAtivos: pessoas.designersAtivos().map((d) => d.nome),
      atracoes: cadastro.map((a) => a.nome),
      campanhas: campanhas.daProducao(id),
      todasAsCampanhas: campanhas.lista().map((c) => ({ id: c.id, nome: c.nome })),
      podeLigarCampanhas: papelNasCampanhasDeQuem ? papelNasCampanhasDeQuem.podeMudar : false,
    };
    return { ...resposta, pessoas: await medir('pessoas', pessoasDosCards(resposta)) };
  }

  /** O fogo da arte pelo card aberto (#160): como o da janela do After (fogoDaArte, com ou sem Roteiro), com a origem
      PROMeiro, em qualquer etapa (a Entregue também). Com `marca: 'ia'` (#548), o uso de IA da arte, pelo mesmo caminho e
      com as mesmas recusas. */
  function fogoNaTela({ producao, arte, nivel = null }, { email, designer, aTela }, marca = 'fogo') {
    const { tipo, niveis, erroDoNivel } = MARCAS_NA_TELA[marca];
    if (!designer) return { status: 403, corpo: { erro: SEM_LIGACAO } };
    if (nivel !== null && !niveis.includes(nivel)) return { status: 400, corpo: { erro: erroDoNivel } };
    const j = typeof producao === 'string' ? producoes.naJanela(producao.trim().slice(0, 100)) : null;
    if (!j) return { status: 404, corpo: { erro: 'Essa Produção não está mais na tela.' } };
    const a = typeof arte === 'string' ? j.artes.find((x) => chaveDeArte(x.nome) === chaveDeArte(arte)) : null;
    if (!a) return { status: 404, corpo: { erro: 'Essa arte não está na Produção.' } };
    const n = fogoDaArte(j, a.nome, { nivel, marca });
    if (!n) return { status: 404, corpo: { erro: 'Essa Produção não está mais na tela.' } };
    const mudou = n.antes !== n.depois;
    if (mudou) {
      producoes.doPROMeiro(j.producao.id, [{ tipo, campo: a.nome, antes: String(n.antes), depois: String(n.depois) }], { email, nome: designer.nome });
      marcaNoAcervo(j, a, marca, n.depois);
    }
    return { status: 200, corpo: { feito: { eventos: mudou ? [tipo] : [], trello: [] }, producao: aTela(j.producao.id) } };
  }

  /**
   * A Produção como a janela do After mostra (#146): a praça e a etapa, a claquete, a versão da chamada só como o código
   * (a do card da tela de produções), o "pronto para abrir", os designers (e se o da chave está entre eles) e as artes
   * (`producoes.naJanela`), cada uma com o fogo da complexidade (fogoDasArtes: o do Roteiro ligado ou, sem ele, o da
   * Produção; BAIXA sem marca), se está feita e quem marcou, e a contagem. null sem a Produção (ou arquivada).
   */
  async function producaoDaJanela(id, padeiro) {
    passarOFogo(id);
    const j = producoes.naJanela(id);
    if (!j) return null;
    const { producao: p, artes } = j;
    const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
    const card = comAsVersoes(producoes.umaNaTela(p.id, (claquete) => atracaoPelaClaquete(claquete, programas, pracas)));
    const nome = padeiro.designer ? designerDoPadeiro(padeiro).nome : '';
    // o filme (como o `fil` da lista): o do cadastro ou só o título
    const ehFilme = !!(p.filmeId || p.filmeTitulo);
    const fogo = fogoDasArtes(j);
    const ia = iaDasArtes(j);
    const origens = producoes.origensDasArtes(p.id) ?? {};
    return {
      id: p.id,
      praca: p.praca,
      etapa: p.etapa,
      claquete: p.claquete,
      versao: codigoDasVersoes(card?.versoesDaChamada?.lista ?? []),
      ...prontoParaAbrir(
        { atracao: card?.atracao ?? '', filme: p.filmeId, ehFilme, daPrevia: !!card?.daPrevia },
        { cadastro: await atracoesDoCadastro(), projetos: p.filmeId ? await projetosDosFilmes([p.filmeId]) : {} },
      ),
      designers: p.designers,
      comVoce: !!nome && p.designers.some((d) => nomeComparavel(d) === nomeComparavel(nome)),
      artes: artes.map((a) => {
        const origem = origemDaArte(a.itens ?? [a.nome], origens);
        return { nome: a.nome, fogo: fogo(a, origem), ia: ia(a, origem), feita: a.feita, marcada: a.marcada };
      }),
      contagem: { feitas: artes.filter((a) => a.feita).length, total: artes.length },
    };
  }

  /** O identificador da ação do Padeiro (o aviso, a arte marcada): '' quando não serve. */
  const identificador = (v) => (typeof v === 'string' && /^[\w.:-]{1,100}$/.test(v.trim()) ? v.trim() : '');
  /** A hora da ação do Padeiro (ISO): o relógio adiantado do computador não passa à frente do que acontecer depois;
      null quando não é uma hora. */
  const horaDoPadeiro = (v) => {
    const t = Date.parse(typeof v === 'string' ? v.trim() : '');
    return Number.isNaN(t) ? null : new Date(Math.min(t, Date.now())).toISOString();
  };

  /** O identificador e a hora de uma ação da janela do After (#147), do corpo; sem eles, responde o 400 e devolve null. */
  function pedidoDaJanela(res, corpo) {
    const acao = identificador(corpo.acao);
    const quando = horaDoPadeiro(corpo.feitaEm);
    if (!acao) json(res, 400, { erro: 'Falta o identificador da ação (até 100 letras, números, ponto, dois-pontos, hífen ou sublinhado).' });
    else if (!quando) json(res, 400, { erro: 'Falta a hora da ação (ISO).' });
    else return { acao, quando };
    return null;
  }

  /**
   * O caminho do Padeiro (#137), embaixo de /api/padeiro/: fora do login (o Padeiro roda dentro do After Effects, sem o
   * Cloudflare Access, que tem um Bypass só para este caminho). Só vale a chave do Padeiro no cabeçalho; o cabeçalho do
   * Access, aqui, pode ter vindo de qualquer um e nunca é lido. O que não é uma rota daqui responde 404.
   * - POST /api/padeiro/cadastro { usuario, computador, sistema, sigla } (a única sem chave): 201 { chave, estado }
   * - GET /api/padeiro/eu: { estado, usuario, computador, sigla, designer } da chave; sem ela, ou com a errada, 401
   * - GET /api/padeiro/producoes (#138): { trello: [...] }, as Produções em Entrada e Produzindo no formato `trello` do
   *   Padeiro (producoes.paraOPadeiro), cada uma com o "pronto para abrir" (#146: `pronto`, `estado`), os `designers` e
   *   o `comVoce` (#153: a pessoa da chave está nela), como na rota da Produção. Só a chave
   *   ligada lê; a pendente e a revogada, 403 { erro, estado } (a janela do After mostra só o aviso da pendente)
   * - GET /api/padeiro/producoes/<id> (#146): { producao }, a Produção como a janela do After mostra
   *   (producaoDaJanela). Lê como a lista; a que não existe (ou arquivada), 404
   * - POST /api/padeiro/arte (#146) { acao, feitaEm, producao, arte, feita }: marca (feita: true) ou desmarca a arte da
   *   Produção, só com a chave ligada e só para o designer que está na Produção (senão, 403). `acao` é o identificador
   *   (a repetida responde { repetido: true } e não grava de novo, antes do 403); `feitaEm`, a hora (a atrasada segue
   *   a regra do conflito: vale o mais recente). Responde { feito: { eventos }, producao }
   * - POST /api/padeiro/aviso (#139) { aviso, abertoEm, producao | card | filme }: o aviso do Padeiro, o Produzir feito
   *   ao abrir ou criar o projeto (etapaDaProducao.peloPadeiro). `aviso` é o identificador (o repetido responde
   *   { repetido: true } e não grava de novo); `abertoEm`, a hora da abertura (ISO; a do futuro vale como agora). Só
   *   com a chave ligada, como a lista
   * - As ações da janela do After (#147), só com a chave ligada, no formato da arte: `acao` é o identificador (a repetida
   *   responde { repetido: true, producao } e não grava de novo, antes das recusas de estado, #155; a recusada não o
   *   ocupa) e `feitaEm`, a hora (a atrasada segue a regra do conflito: fica no histórico, e nada vai ao Trello por
   *   ela). Respondem { feito: { eventos, trello }, producao } (a Produção como a janela mostra); o 409 traz a
   *   `producao` também.
   *   - POST /api/padeiro/fogo { acao, feitaEm, producao, arte, nivel? }: o fogo da arte, no Roteiro ligado ou, sem
   *     ele, na Produção (#174), para qualquer designer (fogoDaArte): com `nivel` (1, 2 ou 3), fica nesse nível (à prova
   *     de repetição); sem ele, sobe um nível (1, 2, 3 e volta). O `nivel` que não é 1, 2 ou 3, 400; a Entregue muda como as outras; a arte que
   *     não está na Produção, 404. Gravada a meta, o identificador fica ocupado mesmo se o evento falhar (a nova
   *     tentativa responde { repetido: true } e não muda o nível de novo)
   *   - POST /api/padeiro/ia { acao, feitaEm, producao, arte, nivel? } (#548): o uso de IA da arte, pelo caminho do fogo,
   *     com `nivel` de 0 (sem IA) a 4; sem ele, sobe um nível (do 4, volta a sem IA)
   *   - POST /api/padeiro/entregar { acao, feitaEm, producao }: etapaDaProducao.entregarPeloPadeiro (a Entregue, 409)
   *   - POST /api/padeiro/voltar { acao, feitaEm, producao }: etapaDaProducao.voltarPeloPadeiro (a em Produzindo sem o
   *     designer, 403; a que já está na Entrada, 409)
   *   - POST /api/padeiro/desfazer { acao, feitaEm, producao, desfaz? }: etapaDaProducao.desfazerPeloPadeiro (`desfaz`, o
   *     identificador da ação a desfazer, opcional; sem o que desfazer, 409)
   * - GET /api/padeiro/filmes (#142): { atualizado_em, filmes }, os filmes recentes no formato do fluxo filmes-recentes
   *   do n8n (servidor/filmes-recentes.mjs), com o pôster no endereço público do PROMeiro (posterDoPadeiro). A chave
   *   pendente também lê (o n8n dava a mesma lista sem chave); a revogada, 403; sem a chave, ou com a errada, 401. Com o
   *   Postgres do Teable fora, 503 (o Padeiro volta ao n8n)
   * - POST /api/padeiro/projeto (#144) { momento, atracao, card, designer, versao }: o projeto criado, aberto ou alterado
   *   no Padeiro, o mesmo envio que ia ao fluxo "PROMO - PROJETO" do n8n (docs/webhook-projeto.md do Padeiro), e a
   *   mesma resposta: sempre 200 { itens: [{ codigo, texto }] } (servidor/projeto-do-padeiro.mjs). Só com a chave
   *   ligada; o designer no card é o da chave
   * - GET /api/padeiro/projetos-recentes: { atualizado_em, designers, projetos }, os `.aep` criados ou abertos nos últimos 7 dias,
   *   um por `.aep` (o registro mais novo da tabela `projetos`), com o nome do designer de verdade (pela chave do Padeiro
   *   do mesmo login, ou pelas keys dos designers; sem cadastro, o login). `designers` é o mapa login ou sigla (sem caixa)
   *   → nome, de todas as keys (o Padeiro mostra o nome no lugar do login do metadado do projeto). Lê como os filmes: a pendente também; a
   *   revogada, 403; sem a chave, ou com a errada, 401; com o Postgres do Teable fora ou sem a tabela, 503
   * - POST /api/padeiro/projetos-recentes/sumiu { aep }: o Padeiro viu o `.aep` sumir do disco (a pasta dele lê e o arquivo
   *   não está lá: quem confere é o Padeiro); apaga da tabela `projetos` todos os registros desse `.aep` (a mesma chave
   *   da leitura). Só confere o formato (.aep). A pendente também; a revogada, 403; sem chave, 401; 200 { apagados }
   */
  async function rotaDoPadeiro(req, res, caminho) {
    if (caminho === '/api/padeiro/cadastro' && req.method === 'POST') {
      const feito = padeiros.cadastrar(await lerCorpo(req, 16_384, 'Cadastro'));
      console.log(`[padeiro] cadastro pendente: ${feito.usuario} em ${feito.computador}`);
      return json(res, 201, { chave: feito.chave, estado: feito.estado });
    }
    if (caminho === '/api/padeiro/eu' && req.method === 'GET') {
      const p = padeiros.daChave(req.headers[CABECALHO_DA_CHAVE]);
      if (!p) return json(res, 401, { erro: 'Chave do Padeiro desconhecida: faça o cadastro de novo.' });
      return json(res, 200, { estado: p.estado, usuario: p.usuario, computador: p.computador, sigla: p.sigla, designer: p.designer ? { nome: p.designer.nome } : null });
    }
    if (caminho === '/api/padeiro/filmes' && req.method === 'GET') {
      const p = padeiros.daChave(req.headers[CABECALHO_DA_CHAVE]);
      if (!p) return json(res, 401, { erro: 'Chave do Padeiro desconhecida: faça o cadastro de novo.' });
      if (p.estado === 'revogada') return json(res, 403, { erro: 'A chave do Padeiro foi revogada: faça o cadastro de novo.', estado: p.estado });
      const hoje = diaEmBrasilia(new Date());
      let linhas;
      try {
        linhas = await trello.linhasDosFilmesRecentes?.(somarDias(hoje, -DIAS_ANTES), somarDias(hoje, DIAS_DEPOIS));
      } catch (e) {
        console.warn(`[padeiro] não li os filmes recentes: ${e instanceof Error ? e.message : e}`);
        return json(res, 503, { erro: 'O PROMeiro não conseguiu ler os filmes agora.' });
      }
      if (!linhas) return json(res, 503, { erro: 'O PROMeiro está sem a agenda dos filmes. Fale com o administrador.' });
      // #312: as pastas gravadas na tabela dos filmes, pelo mesmo campo de sempre (projeto e output)
      const filmes = filmesRecentes({ ...comAsPastasGravadas(linhas), hoje, poster: posterDoPadeiro });
      return json(res, 200, { atualizado_em: horaDeBrasilia(), filmes });
    }
    if (caminho === '/api/padeiro/projetos-recentes' && req.method === 'GET') {
      const p = padeiros.daChave(req.headers[CABECALHO_DA_CHAVE]);
      if (!p) return json(res, 401, { erro: 'Chave do Padeiro desconhecida: faça o cadastro de novo.' });
      if (p.estado === 'revogada') return json(res, 403, { erro: 'A chave do Padeiro foi revogada: faça o cadastro de novo.', estado: p.estado });
      let registros, keys;
      try {
        [registros, keys] = await Promise.all([geracao.projetosRecentes.lerRegistros(), geracao.projetosRecentes.lerKeys().catch(() => [])]);
      } catch (e) {
        console.warn(`[padeiro] não li os projetos recentes: ${e instanceof Error ? e.message : e}`);
        return json(res, 503, { erro: 'O PROMeiro não conseguiu ler os projetos recentes agora.' });
      }
      if (!registros) return json(res, 503, { erro: 'O PROMeiro está sem o registro dos projetos. Fale com o administrador.' });
      const chaves = chavesDosDesigners(keys);
      return json(res, 200, { atualizado_em: horaDeBrasilia(), designers: mapaDeNomes(chaves), projetos: projetosRecentes(registros, { chaves }) });
    }
    if (caminho === '/api/padeiro/projetos-recentes/sumiu' && req.method === 'POST') {
      const p = padeiros.daChave(req.headers[CABECALHO_DA_CHAVE]);
      if (!p) return json(res, 401, { erro: 'Chave do Padeiro desconhecida: faça o cadastro de novo.' });
      if (p.estado === 'revogada') return json(res, 403, { erro: 'A chave do Padeiro foi revogada: faça o cadastro de novo.', estado: p.estado });
      const aep = String((await lerCorpo(req, 4096, 'Projeto')).aep ?? '').trim();
      if (!aep || aep.length > 1000 || !/\.aep$/i.test(aep) || /[\u0000-\u001f]/.test(aep)) return json(res, 400, { erro: 'Mande o caminho do .aep.' });
      try {
        const feito = await geracao.projetosRecentes.apagarDoAep(aep);
        if (!feito) return json(res, 503, { erro: 'O PROMeiro está sem o registro dos projetos, ou sem permissão para gravar nele. Fale com o administrador.' });
        console.log(`[padeiro] .aep que sumiu do disco: ${feito.apagados} registro(s) apagado(s)`);
        return json(res, 200, feito);
      } catch (e) {
        console.warn(`[padeiro] não apaguei o .aep que sumiu: ${e instanceof Error ? e.message : e}`);
        return json(res, 503, { erro: 'O PROMeiro não conseguiu apagar o registro agora.' });
      }
    }
    if (caminho === '/api/padeiro/producoes' && req.method === 'GET') {
      const p = padeiroLigado(req, res);
      if (!p) return;
      const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
      const lista = producoes.paraOPadeiro((claquete) => atracaoPelaClaquete(claquete, programas, pracas));
      const [cadastro, projetos] = await Promise.all([atracoesDoCadastro(), projetosDosFilmes(lista.filter((c) => c.fil).map((c) => c.filme))]);
      // #153: se a pessoa da chave está na Produção, como na rota da Produção (a aba "Minhas" sem ler uma a uma)
      const nome = nomeComparavel(designerDoPadeiro(p).nome);
      const comVoce = (c) => !!nome && c.designers.some((d) => nomeComparavel(d) === nome);
      // #397: a Produção ligada a um filme confere a pasta pela atração do card (a Sessão da Tarde, e não o título do
      // filme que o `atr` mostra) e se é o card do próprio filme, como o card aberto
      const doCard = (c) => {
        if (!c.fil) return { atracao: c.atr, daPrevia: false };
        const naTela = producoes.umaNaTela(c.producao, (claquete) => atracaoPelaClaquete(claquete, programas, pracas));
        return { atracao: naTela?.atracao ?? '', daPrevia: !!naTela?.daPrevia };
      };
      return json(res, 200, { trello: lista.map((c) => ({ ...c, comVoce: comVoce(c), ...prontoParaAbrir({ ...doCard(c), filme: c.filme, ehFilme: c.fil }, { cadastro, projetos }) })) });
    }
    const daJanela = /^\/api\/padeiro\/producoes\/([^/]{1,100})$/.exec(caminho);
    if (daJanela && req.method === 'GET') {
      const p = padeiroLigado(req, res);
      if (!p) return;
      const producao = await producaoDaJanela(decodeURIComponent(daJanela[1]), p);
      return producao ? json(res, 200, { producao }) : json(res, 404, { erro: 'Essa Produção não está mais aberta no PROMeiro.' });
    }
    if (caminho === '/api/padeiro/arte' && req.method === 'POST') {
      const p = padeiroLigado(req, res);
      if (!p) return;
      const corpo = (await lerCorpo(req, 4096, 'Arte')) ?? {};
      const acao = identificador(corpo.acao);
      if (!acao) return json(res, 400, { erro: 'Falta o identificador da ação (até 100 letras, números, ponto, dois-pontos, hífen ou sublinhado).' });
      const quando = horaDoPadeiro(corpo.feitaEm);
      if (!quando) return json(res, 400, { erro: 'Falta a hora em que a arte foi marcada (ISO).' });
      if (typeof corpo.feita !== 'boolean') return json(res, 400, { erro: 'Falta dizer se a arte está feita (true ou false).' });
      if (typeof corpo.arte !== 'string' || !corpo.arte.trim()) return json(res, 400, { erro: 'Falta a arte.' });
      const producao = typeof corpo.producao === 'string' ? producoes.uma(corpo.producao.trim().slice(0, 100)) : null;
      if (!producao || producao.arquivada) return json(res, 404, { erro: 'Essa Produção não está mais aberta no PROMeiro.' });
      // #155: a repetida responde antes das recusas de estado (a arte marcada por quem saiu da Produção logo depois)
      if (!padeiros.reservarAviso(p.id, acao, producao.id, quando)) return json(res, 200, { repetido: true, producao: await producaoDaJanela(producao.id, p) });
      const designer = designerDoPadeiro(p);
      if (!producao.designers.some((d) => nomeComparavel(d) === nomeComparavel(designer.nome))) {
        padeiros.soltarAviso(p.id, acao);
        return json(res, 403, { erro: 'Só quem está na Produção marca as artes dela.' });
      }
      let eventos;
      try {
        eventos = producoes.arteDoPadeiro(producao.id, corpo.arte, corpo.feita, { id: `padeiro:${p.id}`, nome: designer.nome }, quando, acao);
      } catch (e) {
        padeiros.soltarAviso(p.id, acao);
        throw e;
      }
      if (!eventos) {
        padeiros.soltarAviso(p.id, acao);
        return json(res, 404, { erro: 'Essa arte não está na Produção.' });
      }
      padeiros.avisou(p.id);
      console.log(`[padeiro] ${p.usuario} em ${p.computador} ${corpo.feita ? 'marcou' : 'desmarcou'} uma arte de ${producao.claquete} (${eventos.join(', ') || 'nada novo'})`);
      return json(res, 200, { feito: { eventos }, producao: await producaoDaJanela(producao.id, p) });
    }
    const daMarca = /^\/api\/padeiro\/(fogo|ia)$/.exec(caminho);
    if (daMarca && req.method === 'POST') {
      const marca = daMarca[1];
      const { tipo, niveis, erroDoNivel, nome } = MARCAS_NA_TELA[marca];
      const p = padeiroLigado(req, res);
      if (!p) return;
      const corpo = (await lerCorpo(req, 4096, 'Fogo')) ?? {};
      const pedido = pedidoDaJanela(res, corpo);
      if (!pedido) return;
      if (typeof corpo.arte !== 'string' || !corpo.arte.trim()) return json(res, 400, { erro: 'Falta a arte.' });
      const nivelPedido = corpo.nivel ?? null;
      if (nivelPedido !== null && !niveis.includes(nivelPedido)) return json(res, 400, { erro: erroDoNivel });
      const j = typeof corpo.producao === 'string' ? producoes.naJanela(corpo.producao.trim().slice(0, 100)) : null;
      if (!j) return json(res, 404, { erro: 'Essa Produção não está mais aberta no PROMeiro.' });
      const id = j.producao.id;
      // #155: a repetida responde antes das recusas de estado (o fogo gravado numa Produção entregue logo depois)
      if (!padeiros.reservarAviso(p.id, pedido.acao, id, pedido.quando)) return json(res, 200, { repetido: true, producao: await producaoDaJanela(id, p) });
      // a recusada não ocupa o identificador
      const recusar = async (status, erro, comAProducao = true) => {
        padeiros.soltarAviso(p.id, pedido.acao);
        return json(res, status, comAProducao ? { erro, producao: await producaoDaJanela(id, p) } : { erro });
      };
      const arte = j.artes.find((a) => chaveDeArte(a.nome) === chaveDeArte(corpo.arte));
      if (!arte) return recusar(404, 'Essa arte não está na Produção.', false);
      const designer = designerDoPadeiro(p);
      // gravada a meta, o identificador fica ocupado: a nova tentativa da fila sem rede não muda o nível de novo
      let gravouAMeta = false;
      try {
        const gravar = !producoes.atrasado(id, { tipo, campo: arte.nome, quando: pedido.quando });
        const nivel = fogoDaArte(j, arte.nome, { nivel: nivelPedido, gravar, marca });
        if (!nivel) return recusar(404, 'Essa Produção não está mais aberta no PROMeiro.', false);
        gravouAMeta = gravar;
        producoes.doPadeiro(id, [{ tipo, campo: arte.nome, antes: String(nivel.antes), depois: String(nivel.depois) }], { id: `padeiro:${p.id}`, nome: designer.nome }, pedido.quando, { acao: pedido.acao });
        if (gravar && nivel.antes !== nivel.depois) marcaNoAcervo(j, arte, marca, nivel.depois);
      } catch (e) {
        if (gravouAMeta) console.warn(`[padeiro] ${nome} de ${j.producao.claquete} foi gravado, mas o evento não: ${e instanceof Error ? e.message : e}`);
        else padeiros.soltarAviso(p.id, pedido.acao);
        throw e;
      }
      padeiros.avisou(p.id);
      console.log(`[padeiro] ${p.usuario} em ${p.computador} mudou ${nome} de uma arte de ${j.producao.claquete}`);
      return json(res, 200, { feito: { eventos: [tipo], trello: [] }, producao: await producaoDaJanela(id, p) });
    }
    const daAcao = /^\/api\/padeiro\/(entregar|voltar|desfazer)$/.exec(caminho);
    if (daAcao && req.method === 'POST') {
      const p = padeiroLigado(req, res);
      if (!p) return;
      const corpo = (await lerCorpo(req, 4096, 'Ação')) ?? {};
      const pedido = pedidoDaJanela(res, corpo);
      if (!pedido) return;
      const producao = typeof corpo.producao === 'string' ? producoes.uma(corpo.producao.trim().slice(0, 100)) : null;
      if (!producao || producao.arquivada) return json(res, 404, { erro: 'Essa Produção não está mais aberta no PROMeiro.' });
      if (!padeiros.reservarAviso(p.id, pedido.acao, producao.id, pedido.quando)) return json(res, 200, { repetido: true, producao: await producaoDaJanela(producao.id, p) });
      const designer = designerDoPadeiro(p);
      const ctx = { trello, pracas, designer, quem: { id: `padeiro:${p.id}`, nome: designer.nome }, quando: pedido.quando, acao: pedido.acao };
      let r;
      try {
        if (daAcao[1] === 'entregar') r = await etapaDaProducao.entregarPeloPadeiro(producao, ctx);
        else if (daAcao[1] === 'voltar') r = await etapaDaProducao.voltarPeloPadeiro(producao, ctx);
        else r = await etapaDaProducao.desfazerPeloPadeiro(producao, { ...ctx, desfaz: identificador(corpo.desfaz) });
      } catch (e) {
        padeiros.soltarAviso(p.id, pedido.acao);
        throw e;
      }
      if (r.status !== 200) {
        padeiros.soltarAviso(p.id, pedido.acao);
        return json(res, r.status, r.status === 409 ? { ...r.corpo, producao: await producaoDaJanela(producao.id, p) } : r.corpo);
      }
      padeiros.avisou(p.id);
      console.log(`[padeiro] ${p.usuario} em ${p.computador}: ${daAcao[1]} ${producao.claquete} (${r.corpo.feito.eventos.join(', ') || 'nada novo'})`);
      return json(res, 200, { feito: r.corpo.feito, producao: await producaoDaJanela(producao.id, p) });
    }
    if (caminho === '/api/padeiro/aviso' && req.method === 'POST') {
      const p = padeiroLigado(req, res);
      if (!p) return;
      const corpo = (await lerCorpo(req, 4096, 'Aviso')) ?? {};
      const texto = (v) => (typeof v === 'string' ? v.trim() : '');
      const aviso = identificador(corpo.aviso);
      if (!aviso) return json(res, 400, { erro: 'Falta o identificador do aviso (até 100 letras, números, ponto, dois-pontos, hífen ou sublinhado).' });
      const quando = horaDoPadeiro(corpo.abertoEm);
      if (!quando) return json(res, 400, { erro: 'Falta a hora da abertura do projeto (ISO).' });
      const qual = { producao: texto(corpo.producao).slice(0, 100), card: texto(corpo.card).slice(0, 100), filme: texto(corpo.filme).slice(0, 100) };
      if (!qual.producao && !qual.card && !qual.filme) return json(res, 400, { erro: 'Falta a Produção (ou o card, ou o filme).' });
      const producao = producoes.doAviso(qual);
      if (!producao) return json(res, 404, { erro: 'Essa Produção não existe no PROMeiro.' });
      if (!padeiros.reservarAviso(p.id, aviso, producao.id, quando)) return json(res, 200, { repetido: true, producao: producao.id });
      const designer = designerDoPadeiro(p);
      let r;
      try {
        r = await etapaDaProducao.peloPadeiro({ producao, quando, acao: aviso }, { trello, designer, quem: { id: `padeiro:${p.id}`, nome: designer.nome } });
      } catch (e) {
        padeiros.soltarAviso(p.id, aviso);
        throw e;
      }
      if (r.status === 200) {
        padeiros.avisou(p.id);
        console.log(`[padeiro] aviso de ${p.usuario} em ${p.computador}: ${producao.claquete} (${r.corpo.eventos.join(', ') || 'nada novo'})`);
      } else padeiros.soltarAviso(p.id, aviso);
      return json(res, r.status, r.corpo);
    }
    if (caminho === '/api/padeiro/buscar' && req.method === 'GET') {
      const p = padeiroLigado(req, res);
      if (!p) return;
      return jsonComprimido(req, res, 200, await indiceDoBuscar());
    }
    if (caminho === '/api/padeiro/projeto' && req.method === 'POST') {
      const p = padeiroLigado(req, res);
      if (!p) return;
      const corpo = await lerCorpo(req, 32_768, 'Projeto');
      const d = designerDoPadeiro(p);
      const naTabela = (pessoas.guardada()?.designers ?? []).find((x) => x.registro === p.designer.registro);
      const { itens, envio } = await projetoDoPadeiro.receber(corpo, { env, cadastros, trello, designer: { ...d, registro: p.designer.registro, inativo: naTabela?.ativo === false } });
      padeiros.avisou(p.id);
      console.log(`[padeiro] projeto de ${p.usuario} em ${p.computador}${envio?.momento ? ` (${envio.momento})` : ''}: ${itens.map((i) => i.codigo).join(', ')}`);
      return json(res, 200, { itens });
    }
    return json(res, 404, { erro: 'Não encontrado.' });
  }

  /**
   * O índice do buscar do Padeiro (#143, servidor/indice-do-buscar.mjs), no formato do fluxo PROMO - BUSCAR do n8n: as
   * atrações do cadastro, as Produções dos últimos 15 dias e, do Postgres do Teable, os filmes e as pastas citadas no
   * Teams. Sem o cadastro das atrações, ou com o Teable fora do ar, 503: o Padeiro fica com o webhook do n8n ou com a
   * cópia que já tem.
   */
  async function indiceDoBuscar() {
    const indisponivel = (motivo) => Object.assign(new Error(`O índice do buscar não está disponível agora: ${motivo}`), { status: 503 });
    const lido = await cadastros.ler().catch((e) => {
      throw indisponivel(e instanceof Error ? e.message : String(e));
    });
    if (!lido?.ligado) throw indisponivel('falta o cadastro das atrações.');
    const doTeable = await geracao.indiceDoBuscar.doTeable().catch((e) => {
      console.warn(`[padeiro] não li o Postgres do Teable para o índice do buscar: ${e instanceof Error ? e.message : e}`);
      throw indisponivel('o banco de dados não respondeu.');
    });
    const programas = (await vocabulario.ler().catch(() => null))?.programas ?? [];
    const desde = new Date(Date.now() - DIAS_DO_TRELLO * 86_400_000).toISOString();
    const lista = producoes.noIndice(desde, (claquete) => atracaoPelaClaquete(claquete, programas, pracas));
    return montarIndice({ teams: doTeable.teams, trello: doTrello(lista, lido.atracoes), atracoes: dasAtracoes(subpastasDaSaida.nasAtracoes(lido.atracoes)), filmes: doTeable.filmes });
  }

  const app = async (req, res) => {
    // `//` e afins não são endereço: sem a recusa aqui, o erro solto derrubaria o servidor
    if (!URL.canParse(req.url, 'http://x')) return json(res, 400, { erro: 'Endereço inválido.' });
    const url = new URL(req.url, 'http://x');
    const caminho = url.pathname;
    // o pedido conta na configuração em que começou: ela só é fechada depois que ele termina
    const g = geracao;
    g.emCurso += 1;
    try {
      // o aviso do Trello (#87) é a única rota fora do login (o Cloudflare Access): confere a assinatura dele
      if (caminho === ROTA_DO_AVISO) await rotaDoAviso(req, res);
      // o que está embaixo dela também pode ter passado pelo Bypass do Access (o caminho cobre os de baixo): não é nada,
      // e nunca chega às rotas com login (o cabeçalho do Access, ali, pode ter vindo de qualquer um)
      else if (caminho.startsWith(`${ROTA_DO_AVISO}/`)) json(res, 404, { erro: 'Não encontrado.' });
      // o pôster público (#90): outra exceção ao Access, só com o token do Padeiro; nada daqui (nem o caminho torto,
      // #145) chega às rotas com login
      else if (debaixoDoCaminho(ROTA_PUBLICA.replace(/\/$/, ''), req.url, caminho)) await rotaPublica(req, res, url);
      // o caminho do Padeiro (#137): também fora do login, só com a chave do Padeiro
      else if (debaixoDoCaminho('/api/padeiro', req.url, caminho)) await rotaDoPadeiro(req, res, caminho);
      else if (caminho.startsWith('/api/')) await api(req, res, caminho);
      else arquivo(req, res, caminho);
    } catch (e) {
      if (!res.headersSent) json(res, e.status ?? 500, { erro: e.status ? e.message : 'Algo deu errado no servidor.' });
      if (!e.status) console.error(e);
    } finally {
      g.emCurso -= 1;
      if (!g.emCurso) g.drenou?.();
    }
  };
  /** Ligue em `server.on('upgrade', app.upgrade)` para a edição simultânea e a fila ao vivo. */
  app.upgrade = upgrade;
  // o caminho dos comentários ao vivo (#192): mudar o documento compartilhado do roteiro pelo servidor
  app.naSala = naSala;
  app.cache = cache;
  app.mudarConfiguracao = mudarConfiguracao;
  /** Os módulos de agora (para os avisos da partida). */
  app.modulos = () => ({ ...geracao, filmes });
  /** A descoberta das tabelas do Teable feita na partida (os testes esperam por ela). */
  app.tabelasProntas = primeiraDescoberta;
  app.pautaCarregada = pautaCarregada;
  /** Descobre as tabelas de novo (ou espera a descoberta que já está indo). */
  app.descobrirAsTabelas = redescobrir;
  /** A verificação dos membros do quadro feita na partida (os testes esperam por ela); e verificar de novo. */
  app.pessoasProntas = primeiraVerificacao;
  /** A semeadura dos papéis da partida (#203; os testes esperam por ela). */
  app.papeisProntos = semeadura;
  app.verificarPessoas = verificarPessoas;
  /** O reenvio da cópia dos cadastros (#432), sem esperar o relógio (os testes). */
  app.reenviarOsCadastros = reenviarOsCadastros;
  app.marcasNoAcervo = () => marcasDoAcervo.levar();
  /** A primeira conferência do webhook do quadro (#87), e conferir de novo; a fila dos avisos aceitos (os testes esperam). */
  app.avisoPronto = avisoPronto;
  /** O membro do token descoberto na subida (#399). */
  app.membroDoTokenPronto = membroDoTokenPronto;
  app.garantirOAviso = garantirOAviso;
  // #499: e as conferências marcadas para daqui a pouco (a espera dos avisos seguidos, a releitura da leitura velha)
  app.avisosEmDia = async () => {
    for (;;) {
      const fila = filaDosAvisos;
      await Promise.all([fila, ...conferenciasMarcadas]);
      if (fila === filaDosAvisos && !conferenciasMarcadas.size) return;
    }
  };
  /** A primeira recuperação do que faltou (#88), e recuperar de novo. */
  app.recuperacaoPronta = recuperacaoPronta;
  app.recuperarOQueFaltou = recuperarOQueFaltou;
  /** A primeira releitura da produção da arte (depois da carga inicial), e reler de novo. */
  app.releituraPronta = releituraPronta;
  // #255: a releitura dos checklists dos cards, sem esperar os 5 minutos (os testes)
  app.retomarOJuntar = () => juntarCards.retomar();
  app.releituraDosChecklists = () => checklistDoCard.releitura();
  app.relerAProducao = relerAProducao;
  /** A primeira leitura dos cards de filme (#239), e ler de novo; a última, para conferir. */
  app.cardsDeFilmeProntos = cardsDeFilmeProntos;
  /** O preenchimento das pastas dos filmes, uma vez (#312). */
  app.pastasDosFilmesProntas = pastasDosFilmesProntas;
  /** O espelho do Projeto e do Output dos filmes no Teable (#315): `ocioso()` espera as escritas em curso. */
  app.espelhoDosFilmes = espelhoDosFilmes;
  app.lerOsCardsDeFilme = lerOsCardsDeFilme;
  app.ultimaDosCardsDeFilme = () => ultimaDosFilmes;
  /** O cartão da pauta no Teams (#135): conferir os horários agora, e esperar os envios em curso. */
  /**
   * A limpeza do banco enxuto (#205), que o servidor roda junto do backup: os históricos que ninguém lê e o ydoc dos
   * roteiros de fora parados. O roteiro com a sala aberta, ou com alguém preenchendo a sala agora, fica como está.
   * Também as miniaturas dos Arquivos da escrita (21/12/2026): as antigas desses roteiros sobem ao banco, e as que
   * ninguém cita saem (servidor/miniaturas.mjs).
   */
  app.limpar = (agora = relogio()) => {
    const ocupado = (id) => salas.has(id) || (reservas.get(id)?.ate ?? 0) > Date.now();
    const historicos = limparHistoricos(db, agora);
    const ydocs = esvaziarYdocsParados(db, { agora, ocupado }).length;
    // as miniaturas antigas dos roteiros sem sala aberta (21/12/2026); a sala aberta migrou ao abrir
    const miniaturasMigradas = miniaturas.comAntiga().filter((id) => !ocupado(id) && miniaturas.migrar(id)).length;
    const salasAbertas = [...salas.values()].map((s) => JSON.stringify(s.doc.getMap('meta').toJSON()));
    const miniaturasOrfas = apagarMiniaturasOrfas(db, { agora, outras: salasAbertas });
    return { ...historicos, ydocs, miniaturasMigradas, miniaturasOrfas };
  };
  app.conferirOCartao = () => cartaoDoTeams.conferir();
  app.cartaoEmDia = () => cartaoDoTeams.emDia();
  app.conferirOPlantao = () => cartaoDoPlantao.conferir();
  app.cartaoDosFilmesEmDia = () => cartaoDosFilmes.emDia();
  // #297: o card apagado sai do Trello já, sem esperar o prazo do desfazer (os testes)
  app.apagarNoTrelloAgora = (id) => apagarDoCard.executar(id);
  // #645: o envio seguro sai já, sem esperar o prazo do desfazer (os testes)
  app.enviarOSeguradoAgora = (id) => envioSegurado.executar(id);
  // #596: um passo com vários registros nos Resolvidos (os testes; nenhuma ação da tela faz um ainda)
  app.registrarPassoDasPendencias = (passo) => leituraDasPendencias.registrar(passo);
  app.fechar = async () => {
    apagarDoCard.parar();
    envioSegurado.parar();
    clearInterval(olharDeTempoEmTempo);
    clearInterval(releitura);
    clearInterval(leituraDosFilmes);
    clearInterval(leituraDosChecklists);
    clearInterval(retomadaDoJuntar);
    clearInterval(batimento);
    clearInterval(verificacaoDiaria);
    clearInterval(reenvioDosCadastros);
    clearInterval(conferenciaDoAviso);
    clearInterval(conferenciaDoCartao);
    clearTimeout(esperaDoWebhook);
    clearTimeout(avisoDasTelas);
    clearTimeout(tentarDeNovo);
    marcasDoAcervo.parar();
    // o envio em curso termina e anota o card antes de o servidor desligar; o que demorar demais, a próxima subida conta
    let desistir;
    await Promise.race([Promise.allSettled(enviosEmCurso.values()), new Promise((ok) => (desistir = setTimeout(ok, ESPERA_DO_DESLIGAR_MS)))]);
    clearTimeout(desistir);
    for (const ws of naFila.keys()) ws.terminate();
    // o que foi digitado nos últimos instantes ainda não foi gravado: grava antes de desligar
    for (const [id, sala] of salas) {
      if (!sala.prazo) continue;
      clearTimeout(sala.prazo);
      if (q.um.get(id)) sala.gravar();
    }
    // o fechar de cada conexão ainda consulta e grava: quem desliga fecha o banco só depois da última
    await Promise.all([...wss.clients].map((ws) => new Promise((ok) => (ws.once('close', ok), ws.terminate()))));
    // com o texto já no banco: um módulo que demora a parar não leva nada junto
    for (const n of RECRIADOS) await geracao[n]?.parar?.();
    await cache.fechar();
  };
  /** O canal das mudanças (#344): a versão de agora e olhar já (os testes). */
  mudancas = criarMudancas(db);
  producoes.guardarPelaVersao(mudancas.versaoDasProducoes);
  app.mudancas = { versao: () => mudancas.versao(), versaoDasProducoes: () => mudancas.versaoDasProducoes(), olhar: olharAsMudancas };
  return app;
}

/* ---------- backup diário (#205: servidor/manutencao-do-banco.mjs) ---------- */

export { fazerBackup } from './manutencao-do-banco.mjs';
