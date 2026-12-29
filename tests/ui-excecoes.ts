/* As exceções conhecidas das regras de UI (#447): o que já existia quando a checagem entrou e quebra a regra. A checagem
   (`tests/regras-de-ui.test.ts`) só falha com coisa nova: cada arquivo tem um teto (`max`), e passar dele é achado novo.
   Consertou uma? Baixe o teto (ou tire a linha). Cada exceção diz o motivo, para ninguém copiar o jeito. */

export interface ExcecaoDeArquivo {
  max: number;
  motivo: string;
}

/** Cor literal (hex, rgb, hsl) fora da definição dos tokens de `estilos.css` e `estilosVisuais.css`, por arquivo. */
export const CORES_SOLTAS_CONHECIDAS: Record<string, ExcecaoDeArquivo> = {
  'src/estilos.css': { max: 60, motivo: 'regras com cor própria: a folha branca fixa dos textos do documento (#fff, #111), o texto #fff sobre o --ultra e o desenho dos .mini; migrar para tokens aos poucos' },
  'src/ui/claquete.css': { max: 42, motivo: 'a claquete é um objeto preto com a ripa colorida: as cores não mudam com o tema (saiu do estilos.css no #619, com as cores de antes)' },
  'src/estilosVisuais.css': { max: 67, motivo: 'a paleta de cada estilo visual (Gradientes, Careta, Retrô, Cyberpunk) vive nas regras do estilo, fora de variáveis' },
  'src/ui/cursores.tsx': { max: 73, motivo: 'as cores dos cursores de cada pessoa e os desenhos dos cursores (a paleta de quem escreve junto não é a do tema)' },
  'src/ui/etiquetaDaCampanha.css': { max: 18, motivo: 'a paleta das etiquetas de campanha (uma cor por campanha, a mesma nos dois temas)' },
  'src/ui/escrita.css': { max: 13, motivo: 'tokens locais da folha de escrita (a folha é branca ou preta fixa, nos dois temas)' },
  'src/ui/linkQuebrado.css': { max: 12, motivo: 'tokens locais da página do link quebrado (a cena tem paleta própria)' },
  'src/ui/comentarios.css': { max: 10, motivo: 'o grifo amarelo dos comentários e o texto #fff sobre as bolinhas coloridas das pessoas' },
  'src/ui/cardUniversal.css': { max: 7, motivo: 'a bolinha da pessoa (--cor): letra #fff no claro, #15130f e mistura com #fff no escuro' },
  'src/ui/enfeites.css': { max: 6, motivo: 'os enfeites de fim de ano (luzes, neve) têm paleta própria' },
  'src/ui/areas.css': { max: 4, motivo: '#000 só de máscara (mask-image com esmaecer): conta o alfa, não é cor' },
  'src/ui/producoes.css': { max: 4, motivo: '#000 só de máscara (mask-image com esmaecer): conta o alfa, não é cor' },
  'src/ui/sanfona.css': { max: 4, motivo: '#000 só de máscara (mask-image com esmaecer): conta o alfa, não é cor' },
  'src/ui/cardAberto.css': { max: 3, motivo: 'o véu atrás do card aberto (--card-aberto-veu): preto com alfa, definido no próprio arquivo' },
  'src/ui/ausenciasDaPauta.css': { max: 1, motivo: 'preto com alfa na mistura do fundo do diálogo' },
  'src/ui/janelaDoDialogo.css': { max: 1, motivo: 'preto com alfa na mistura do véu do diálogo (saiu do estilos.css, #604; era do dialogoRecriar.css, #495)' },
  'src/ui/montarPauta.css': { max: 1, motivo: 'letra #fff sobre a bolinha colorida da pessoa' },
  'src/ui/telaDeEspera.css': { max: 1, motivo: 'o mostrador do elevador é fixo nos dois temas (#264)' },
  'src/ui/FilaZerada.tsx': { max: 1, motivo: 'a máscara do desenho da cena (traço #fff na máscara SVG)' },
};

/** "Unha": o que já existe e não é item com faixa de estado. */
export const UNHAS_CONHECIDAS: Record<string, ExcecaoDeArquivo> = {
  'src/estilos.css': { max: 3, motivo: 'o cursor de quem escreve junto (o border-left de 2px é o próprio cursor), o desenho .mini do rodapé (miniatura do tipo de arte, com a faixa no desenho) e o triângulo da vinheta (o border-left de 6px é o truque do triângulo)' },
};

/** O `SeletorComIcones` com mais de 3 opções (contadas sem rodar): nenhum hoje (o Estilo foi para a `EscolhaNoBalao`). */
export const SELETORES_COM_MAIS_DE_TRES_CONHECIDOS: Record<string, ExcecaoDeArquivo> = {};

/** A escolha de uma feita à mão, com botões de texto. */
export const ESCOLHAS_A_MAO_CONHECIDAS: Record<string, ExcecaoDeArquivo> = {
  'src/ui/IlhasNosCadastros.tsx': { max: 1, motivo: 'o Tipo da ilha, de antes da regra' },
};

/** Check verde: nenhum hoje. */
export const CHECKS_VERDES_CONHECIDOS: Record<string, ExcecaoDeArquivo> = {};

/** O risco à mão fora da barra do topo (o `Rabisco`, o `<svg>` de risco ou traço e o `Riscado` que não é o do texto
    riscado): só os anotados abaixo. */
export const RABISCOS_FORA_DO_TOPO_CONHECIDOS: Record<string, ExcecaoDeArquivo> = {
  'src/ui/cena.tsx': { max: 1, motivo: 'a frase à mão da cena de entrada ("Só o admin, aqui", "Quem você vai ser?", "Oi, Convidado!") e das festas: não é tela de trabalho (#635)' },
  'src/ui/FilaZerada.tsx': { max: 1, motivo: 'o risco de "Fila em dia" é o fim da festa da fila zerada, não um destaque de tela (#635)' },
  'src/ui/Filmes.tsx': { max: 1, motivo: 'o X à mão da sessão cancelada na prévia: diz que o filme caiu, como o Riscado, não enfeita título (#635)' },
};

/** Componentes exportados de `src/ui` que não têm linha no catálogo, por arquivo. Telas e seções de tela não são peças
    reaproveitadas; as peças sem linha estão marcadas e devem entrar no catálogo (e na Vitrine). */
export const SEM_LINHA_NO_CATALOGO: Record<string, { motivo: string; nomes: string[] }> = {
  'src/ui/AgendaDeFilmes.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['AgendaDeFilmes'] },
  'src/ui/Andamento.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['PaginaDoAndamento'] },
  'src/ui/Apelido.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['SufixoDaClaquete'] },
  'src/ui/BalaoDeInfo.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['IconeDoBalao'] },
  'src/ui/BancoDaConfiguracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['EstadoDoBanco', 'TamanhosDoBancoNaTela'] },
  'src/ui/Biblioteca.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['Biblioteca'] },
  'src/ui/BuscaDaTela.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['ProvedorDaBuscaDaTela'] },
  'src/ui/BuscaDasProducoes.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['AchadoDaProducao'] },
  'src/ui/CabecaDaFolha.tsx': { motivo: 'seção da folha de escrita, saiu da TelaDeEscrita (#460); não é peça reaproveitada', nomes: ['CabecaDaFolha'] },
  'src/ui/Pendencias.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['Pendencias'] },
  'src/ui/CadastrosDaEquipe.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['AbaDosCadastros'] },
  'src/ui/CadeadoDoTexto.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['CadeadoDoTexto'] },
  'src/ui/Campanhas.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['ListaDasCampanhas', 'PaginaDaCampanha'] },
  'src/ui/CampoDaIlha.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['CampoDaIlha'] },
  'src/ui/CardAberto.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['ExpandirOCardAberto'] },
  'src/ui/CargaDasProducoes.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['CargaDasProducoes'] },
  'src/ui/CartaoDoTeamsDaConfiguracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['EstadoDoCartao', 'ListaDosHorarios'] },
  'src/ui/CodigoDasVersoes.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['SufixoDasVersoes', 'NomeComVersoes'] },
  'src/ui/ColarDaPlanilha.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['ColarDaPlanilha'] },
  'src/ui/ColunaDaPauta.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['SoParaLer'] },
  'src/ui/Comemoracao.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['Comemoracao'] },
  'src/ui/ComentariosDaFolha.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['ComentariosDaFolha'] },
  'src/ui/Comparar.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['Comparar'] },
  'src/ui/ConferirPauta.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['ConferirODia', 'DiaPublicado'] },
  'src/ui/Configuracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['Configuracao'] },
  'src/ui/CorrecaoDeGrafia.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['PaginaDaCorrecaoDeGrafia'] },
  'src/ui/DiaVazio.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['DiaVazio'] },
  'src/ui/EnviarDaEscrita.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['PainelDoEnviar', 'EnviosDaEscrita'] },
  'src/ui/EscritaNaFolha.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['EscritaNaFolha'] },
  'src/ui/EtiquetasDaConfiguracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['SecaoDasEtiquetasDaEdicao'] },
  'src/ui/FichaDaAtracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['TiposDoAcervo', 'ListaDoAcervo', 'SecaoAcervo', 'FichaNoCelular'] },
  'src/ui/FilaZerada.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['TituloEmDia', 'CenaDaFilaZerada'] },
  'src/ui/Filmes.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['Filmes', 'AvisoDoPreparo', 'Titulo'] },
  'src/ui/FilmesCelular.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['EntradaDoCelular'] },
  'src/ui/FilmesDaConfiguracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['SecaoDosFilmes', 'PaginaDosFilmes', 'EscolherNosFilmes'] },
  'src/ui/HistoricoDaConfiguracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['PaginaDoHistorico'] },
  'src/ui/Hoje.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['Hoje'] },
  'src/ui/IlhasNosCadastros.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['ListaDasIlhas'] },
  'src/ui/ImportarAcervo.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['AreaDeImportar', 'ImportarNoComputador', 'ConferenciaDaImportacao', 'NaoVoltaram', 'ResultadoDaImportacaoNaTela', 'HistoricoDasImportacoes', 'RegrasDaAtracaoNaFicha'] },
  'src/ui/JuntosNoDia.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['QuemMaisEsta', 'MarcasDosOutros'] },
  'src/ui/LadoALado.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['LadoALado'] },
  'src/ui/LadoDaEscrita.tsx': { motivo: 'seção da folha de escrita, saiu da TelaDeEscrita e da EscritaNaFolha (#460); não é peça reaproveitada', nomes: ['LadoDaEscrita'] },
  'src/ui/MesaDaPauta.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['ContaDoDia'] },
  'src/ui/MeusRoteiros.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['MeusRoteiros'] },
  'src/ui/ModoDeLeitura.tsx': { motivo: 'seção da folha de escrita, saiu da TelaDeEscrita (#460); não é peça reaproveitada', nomes: ['AvisoDeLeitura'] },
  'src/ui/MontarPauta.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['MontarPauta'] },
  'src/ui/Padeiros.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['ListaDePadeiros'] },
  'src/ui/PadeirosDaConfiguracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['PaginaDosPadeiros'] },
  'src/ui/ParaEscalarNaPauta.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['ParaEscalarNaPauta'] },
  'src/ui/Pauta.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['Pauta'] },
  'src/ui/PautaEEscalaDaConfiguracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['SecaoDosTurnos', 'NomesQueAPautaNaoReconhece', 'PaginaDaEdicao', 'PaginaDoDesign'] },
  'src/ui/PautaNaSanfona.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['DiaAbertoDaPauta', 'DiaFechadoDaPauta'] },
  'src/ui/PessoasDaConfiguracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['PaginaDasPessoas'] },
  'src/ui/PortainerDaConfiguracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['PaginaDoPortainer'] },
  'src/ui/PosteresDaPrevia.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['PosteresDaPrevia'] },
  'src/ui/PrazoDaProducao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['PrazoDoCardNaTela'] },
  'src/ui/Producoes.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['Producoes'] },
  'src/ui/RodapeDaEscrita.tsx': { motivo: 'seção da folha de escrita, saiu da EscritaNaFolha (#460); não é peça reaproveitada', nomes: ['RodapeDaEscrita'] },
  'src/ui/SenhaDaRede.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['SenhaDaRede'] },
  'src/ui/SequenciaDeFilmes.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['SequenciaDeFilmes'] },
  'src/ui/SistemaDaConfiguracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['AvisoDoTopo', 'SecaoDasConexoes', 'DialogoDeTrocar', 'AvisoDoTrelloCurto', 'PaginaDoSistema'] },
  'src/ui/TeamsDaConfiguracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['PaginaDoTeams'] },
  'src/ui/TelaDeEscrita.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['TelaDeEscrita'] },
  'src/ui/TrelloEPracasDaConfiguracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['SecaoDasPracas', 'SecaoDoCard', 'EscolherNoCard', 'Escolher', 'PaginaDoTrello'] },
  'src/ui/ViradaDaConfiguracao.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['ChaveDaVirada'] },
  'src/ui/VisorDocx.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['VisorDocx'] },
  'src/ui/VisorPdf.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['VisorPdf'] },
  'src/ui/Vitrine.tsx': { motivo: 'tela ou seção de tela, não é peça reaproveitada', nomes: ['Vitrine'] },
  'src/ui/cursores.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['Cursor', 'DesenhosDeCursor'] },
  'src/ui/icones.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['Selo'] },
  'src/ui/pecas.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['TextoDaClaquete', 'MenuDeOpcoes', 'PalpiteAMao'] },
  'src/ui/pecasDaPauta.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['Versoes', 'ProducaoDaClaquete', 'TextoDaClaquete', 'CopiaDeReserva'] },
  'src/ui/pecasDosCadastros.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['LinhaDoTotal', 'Remover', 'AcervoNaLista'] },
  'src/ui/ponteiros.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['Ponteiros'] },
  'src/ui/setaCurva.tsx': { motivo: 'peça reaproveitável sem linha no catálogo: catalogar (e pôr na Vitrine)', nomes: ['SetaCurva', 'SetaCurvaEm'] },
};

/** Duração solta (`transition`/`animation` com o tempo à mão no CSS; `duration: N` e o estilo em linha no TS e no TSX):
    o movimento anda nos tokens. A checagem ficou global no #619; antes, só olhava alguns arquivos do editor. */
export const DURACOES_SOLTAS_CONHECIDAS: Record<string, ExcecaoDeArquivo> = {
  'src/estilos.css': { max: 136, motivo: 'o movimento reduzido de todo o app (o 0.01ms) e o movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/estilosVisuais.css': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/AprovacaoDoRoteiro.tsx': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/Comemoracao.tsx': { max: 2, motivo: 'cena ou enfeite com o tempo dela (o comentário dos tokens: "as cenas, o que desliza longe, diz o tempo dele"); já existia quando a checagem ficou global (#619)' },
  'src/ui/Configuracao.tsx': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/ConversaDoCard.tsx': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/FilaZerada.tsx': { max: 3, motivo: 'cena ou enfeite com o tempo dela (o comentário dos tokens: "as cenas, o que desliza longe, diz o tempo dele"); já existia quando a checagem ficou global (#619)' },
  'src/ui/Filmes.tsx': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/agendaDeFilmes.css': { max: 7, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/areas.css': { max: 17, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/balaoAoPassar.css': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/balaoDeInfo.css': { max: 4, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/bancoDeAtracoes.css': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/cadeadoDoTexto.css': { max: 9, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/caixaQueSobe.css': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/caminhosDaArte.css': { max: 5, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/campanhas.css': { max: 14, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/cardResumido.css': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/cardUniversal.css': { max: 11, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/comentarios.css': { max: 5, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/configuracao.css': { max: 8, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/correcoes.css': { max: 2, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/cursores.tsx': { max: 1, motivo: 'cena ou enfeite com o tempo dela (o comentário dos tokens: "as cenas, o que desliza longe, diz o tempo dele"); já existia quando a checagem ficou global (#619)' },
  'src/ui/dica.css': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/enfeites.css': { max: 8, motivo: 'cena ou enfeite com o tempo dela (o comentário dos tokens: "as cenas, o que desliza longe, diz o tempo dele"); já existia quando a checagem ficou global (#619)' },
  'src/ui/enviar.css': { max: 6, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/escrita.css': { max: 19, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/etiquetaDaCampanha.css': { max: 4, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/ganttDaCampanha.css': { max: 14, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/gradeDoBanco.css': { max: 2, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/grifoDaPrioridade.css': { max: 2, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/imagemEmTelaCheia.css': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/janelaDoDialogo.css': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/linkQuebrado.css': { max: 10, motivo: 'cena ou enfeite com o tempo dela (o comentário dos tokens: "as cenas, o que desliza longe, diz o tempo dele"); já existia quando a checagem ficou global (#619)' },
  'src/ui/listaDeAchados.css': { max: 2, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/mensagemDeVoz.css': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/minimapa.css': { max: 3, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/pauta.css': { max: 17, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/prazoDaProducao.css': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/producoes.css': { max: 17, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/quadroDasProducoes.css': { max: 2, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/sanfona.css': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/sequenciaDeFilmes.css': { max: 3, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/telaDeEspera.css': { max: 14, motivo: 'cena ou enfeite com o tempo dela (o comentário dos tokens: "as cenas, o que desliza longe, diz o tempo dele"); já existia quando a checagem ficou global (#619)' },
  'src/ui/textoDoCard.css': { max: 2, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/topoDaAgenda.tsx': { max: 2, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/versoesDaClaquete.css': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
  'src/ui/vitrine/vitrine.css': { max: 1, motivo: 'movimento com o tempo à mão de antes da checagem global (#619): passar para os tokens aos poucos' },
};

/** "Teable" ou "Postgres" em texto do código, por arquivo: só a Configuração do administrador explica a cópia no Teable; o resto aqui não chega à equipe. */
export const BANCO_NA_TELA_CONHECIDO: Record<string, ExcecaoDeArquivo> = {
  'servidor/anexos.mjs': { max: 2, motivo: 'o `falhou` do pôster só vai para o log' },
  'servidor/app.mjs': { max: 15, motivo: 'o que só o administrador lê (a escolha da base, a virada da pauta, a carga, o espelho dos filmes, a conferência e o diagnóstico depois do deploy, o `filmesDesligados` dele)' },
  'servidor/cadastro-do-promeiro.mjs': { max: 6, motivo: 'a cópia dos cadastros no Teable: o motivo aparece em Configuração › Sistema, do administrador' },
  'servidor/configuracao-conexoes.mjs': { max: 1, motivo: 'Configuração do administrador' },
  'servidor/configuracao-fora-do-ar.mjs': { max: 1, motivo: 'o nome do serviço, na Configuração do administrador' },
  'servidor/configuracao-historico.mjs': { max: 6, motivo: 'o histórico da Configuração, só do administrador' },
  'servidor/configuracao-pessoas.mjs': { max: 1, motivo: 'Configuração › Pessoas e papéis, só do administrador' },
  'servidor/configuracao-portainer.mjs': { max: 2, motivo: 'o "Pode apagar do Portainer", só do administrador' },
  'servidor/exibicao.mjs': { max: 1, motivo: 'o que falta para ligar os filmes: só o administrador lê' },
  'servidor/partida.mjs': { max: 2, motivo: 'o log da subida do servidor' },
  'servidor/pauta.mjs': { max: 4, motivo: 'o estado do banco da pauta, no log e na conferência do administrador' },
  'servidor/tabelas-do-teable.mjs': { max: 1, motivo: 'a descoberta das tabelas: o log e Configuração › Sistema' },
  'servidor/trello.mjs': { max: 3, motivo: 'a conferência depois do deploy, do administrador' },
  'servidor/vocabulario.mjs': { max: 1, motivo: 'o erro da leitura das atrações, na conferência do administrador' },
  'src/modelo/andamento.ts': { max: 1, motivo: 'o Andamento, só do administrador' },
  'src/modelo/espelhoDosFilmes.ts': { max: 2, motivo: 'o espelho dos filmes: explica a cópia no Teable na Configuração do administrador' },
  'src/modelo/papeis.ts': { max: 1, motivo: 'a dica da semeadura, em Configuração › Pessoas e papéis' },
  'src/modelo/tabelasDoTeable.ts': { max: 3, motivo: 'os avisos das tabelas, em Configuração › Sistema' },
  'src/ui/Andamento.tsx': { max: 1, motivo: 'o Andamento, só do administrador' },
  'src/ui/AtracoesDaConfiguracao.tsx': { max: 1, motivo: 'o aviso do servidor sem o Teable, na versão que só o administrador lê' },
  'src/ui/BancoDaConfiguracao.tsx': { max: 2, motivo: 'Configuração › Sistema, só do administrador' },
  'src/ui/CargaDasProducoes.tsx': { max: 3, motivo: 'a carga, em Configuração › Sistema' },
  'src/ui/FilmesDaConfiguracao.tsx': { max: 7, motivo: 'o espelho dos filmes: explica a cópia no Teable ao administrador' },
  'src/ui/SistemaDaConfiguracao.tsx': { max: 28, motivo: 'Configuração › Sistema, só do administrador: as conexões e a cópia no Teable' },
  'src/ui/ViradaDaConfiguracao.tsx': { max: 5, motivo: 'a virada da pauta, em Configuração › Sistema' },
};
