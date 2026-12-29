// O mapa de tela para baterias (#557, a proposta em docs/testes/levantamento-e2e.md). Diz, para cada tela, os arquivos
// que a desenham e as baterias `e2e:*` que a visitam, e escolhe, a partir dos arquivos mexidos, as baterias da rodada
// curta (`npm run e2e:mexidas`). O `tests/mapa-e2e.test.ts` confere o mapa: quem renomear ou apagar uma bateria, ou criar
// um arquivo em `src/ui`, vê a falha ali e acerta este arquivo no mesmo commit.
const { readdirSync, readFileSync } = require('node:fs');
const { join, resolve } = require('node:path');

const RAIZ = resolve(__dirname, '../..');
const PASTA_UI = 'src/ui';
const arquivosDaUi = readdirSync(join(RAIZ, PASTA_UI)).map((n) => `${PASTA_UI}/${n}`);

/** Os arquivos de `src/ui` pelo nome sem extensão, sem distinguir maiúscula: `ui('Hoje')` dá `Hoje.tsx` e `hoje.css`. */
function ui(...nomes) {
  return nomes.flatMap((nome) => {
    const achados = arquivosDaUi.filter((a) => a.slice(PASTA_UI.length + 1).replace(/\.[^.]+$/, '').toLowerCase() === nome.toLowerCase());
    if (!achados.length) throw new Error(`mapa.cjs: nenhum arquivo de ${PASTA_UI} chamado "${nome}"`);
    return achados;
  });
}

/**
 * Cada tela: `fontes` (arquivos, ou pastas terminadas em `/`) e `baterias` (o nome depois de `e2e:` no package.json).
 * Um arquivo pode estar em mais de uma tela; uma bateria também.
 */
const TELAS = {
  hoje: {
    fontes: ui('Hoje', 'GrupoDoHoje', 'SuaSemana', 'EscalaNoHoje', 'FilaZerada', 'filaZerada', 'Comemoracao', 'regrasDaComemoracao', 'SemanaDaEscala', 'semanaDaEscala', 'focoDoItem'),
    baterias: ['hoje', 'usabilidade'],
  },
  producoes: {
    fontes: ui(
      'Producoes', 'QuadroDasProducoes', 'JuntarNoArrasto', 'miraDoArrasto', 'levarOCard', 'Dock', 'porCima', 'DockDasProducoes', 'CargaNaBarra', 'BuscaDasProducoes', 'CargaDasProducoes', 'CardResumido', 'ArteDaProducao',
      'PrazoDaProducao', 'adiantarProducao', 'useMedia', 'movimentoDasProducoes', 'focoDoItem', 'FilmeDoCard', 'cardUniversal', 'GrifoDaPrioridade', 'passadaDoGrifo', 'trocaDoFogo', 'fogo',
      'PedidoAvulso', 'EscolhaDaProducao', 'escolhaDaProducao', 'ordemPelaAlca', 'arrastar', 'Etiquetas', 'etiquetasQueCabem', 'EtiquetaDaCampanha', 'SeloDaPraca',
    ),
    baterias: ['producoes', 'quadro-das-producoes', 'arrastar-para-juntar', 'producoes-da-edicao', 'busca-do-card', 'nascimento-da-producao', 'ver-como', 'usabilidade', 'cadastros', 'enfeites', 'apagar-do-card', 'iniciais', 'pecas-que-se-cobrem'],
  },
  card: {
    fontes: ui(
      'ProducaoAberta', 'CardAberto', 'voltarFecha', 'ConversaDoCard', 'TextoDoCard', 'DescricaoDoCard', 'AnexosDoCard', 'ArquivosDaConversa', 'MensagemDeVoz', 'ImagemEmTelaCheia',
      'LinhaDoTempoDoCard', 'VersoesDaClaquete', 'CodigoDasVersoes', 'pecasDoCard', 'cabecaDoCard', 'artesDoCard', 'apagarDoCard', 'EntreCards', 'entreCards', 'ConfirmarJuntar', 'JanelaDoDialogo', 'janelaDoDialogo', 'EscolhaDaProducao', 'escolhaDaProducao', 'useDicasNoCard',
      'Dica', 'TextoParaLer', 'BarraDasArtes', 'BolinhasDaArte', 'CaminhosDaArte', 'CampoDeCaminho', 'MarcaDoPalpite', 'marcaDoPalpite', 'ArtesQueRecolhem', 'arteAcesa', 'semRolagemLateral', 'Riscado', 'riscos', 'ValorDoSeletor',
    ),
    baterias: [
      'abrir-o-card', 'card-texto', 'volta-da-revisao', 'cabeca-elastico', 'card-tela-cheia', 'conversa', 'dica', 'designer-do-card', 'designer-da-arte', 'seletor-do-card',
      'arte-do-trello', 'apagar-do-card', 'juntar-cards', 'arrastar-para-juntar', 'fora-do-texto', 'sem-rolagem-lateral', 'botoes-de-icone', 'temas', 'ficha', 'lista-reescreve', 'dividir-arte', 'iniciais',
    ],
  },
  revisao: {
    fontes: ui(
      'TelaEditor', 'desfazerOMandar', 'InformacoesDaRevisao', 'Comparar', 'PerguntaDaLiberacao', 'LadoALado', 'Minimapa', 'MinimapaDoRoteiro', 'ondaDaArte', 'CadeadoDoTexto', 'VersaoDoTexto', 'ListaDeAchados', 'LinhaDoTempo',
      'redatorDaRevisao', 'sugestoesDaRevisao', 'trocaDoRoteiro', 'trocaDaFolha', 'versoesMontadas', 'VisorDocx', 'VisorOriginal', 'VisorPdf', 'DecupagemDoRoteiro', 'decupagemNaLateral', 'LinkQuebrado',
      'linkQuebrado', 'gradeDosPontos', 'pontosDaFolha', 'aoVivo', 'salaAoVivo', 'Cena', 'AprovacaoDoRoteiro', 'Compartilhar', 'DiaVazio', 'irAoTrecho', 'guardadoNoNavegador',
    ).concat(['src/tour/']),
    baterias: [
      'tour', 'ao-vivo', 'editor', 'claquete-sem-sobrepor', 'cadeado', 'faixa-de-leitura', 'proximo', 'visor', 'minimapa', 'troca-do-original', 'revisao-no-topo', 'historico',
      'lista-reescreve', 'revisao-do-bbb', 'linha-do-tempo-da-escrita', 'sugestoes-fundo', 'volta-da-revisao', 'fora-do-texto', 'designer-do-card', 'roteiro-pela-pauta',
      'dividir-arte',
    ],
  },
  escrita: {
    fontes: ui(
      'TelaDeEscrita', 'desfazerOMandar', 'Dock', 'porCima', 'EscritaNaFolha', 'CabecaDaFolha', 'ClaqueteNoTitulo', 'ConviteDaFolha', 'LadoDaEscrita', 'artesNaLista', 'ProgressoDaClaquete', 'ReguaDoTempo', 'LinhaDosPalpites', 'ResumoDoMandar', 'RodapeDaEscrita', 'ModoDeLeitura', 'MaterialDoRoteiro', 'materialDoRoteiro', 'DialogoDoArquivo', 'EtapaDaClaquete', 'etapaDaClaquete', 'TelaDaEtapa', 'VeuDaTroca', 'enterSegurado', 'telasDaEscrita', 'claqueteDaEtapa', 'FolhasA4', 'MeusRoteiros', 'BotaoNovoRoteiro', 'ComecarDeFora', 'EnviarDaEscrita', 'ComentariosDaFolha', 'comentariosDoRoteiro', 'FioDoComentario', 'AprovacaoDoRoteiro', 'ColarDaPlanilha', 'useMedia',
      'TexturaDoPapel', 'ForaDaFolha', 'gradeDosPontos', 'pontosDaFolha', 'aprovacao', 'comentarios', 'enviar', 'escrita', 'exportarDocx', 'descartarRoteiro', 'roteiroAberto', 'editorDoRoteiro', 'lateralDoRoteiro', 'areas', 'SeletorDeArea', 'colunaQueCabe', 'cliqueNoVazio', 'ColunaDaPauta', 'DecupagemDoRoteiro', 'decupagemNaLateral', 'docDoEditor', 'irAoTrecho', 'guardadoNoNavegador',
    ).concat(['src/editor/', 'src/ui/folha']),
    baterias: [
      'folha-alinhada', 'escrita', 'quem-esta-junto', 'pecas-que-se-cobrem', 'areas', 'hoje', 'nascimento-da-producao', 'linha-do-tempo-da-escrita', 'abas-do-topo', 'roteiro-pela-pauta',
    ],
  },
  fila: {
    fontes: ui('AgendaNaSanfona', 'topoDaAgenda', 'useAbaDaAgenda', 'useProducoesNaAgenda', 'fila', 'BancoDeAtracoes', 'BancoDaConfiguracao', 'sanfona', 'andamento', 'Andamento', 'agendaNaSanfona', 'buscaDoCardNaTela', 'ImportarAcervo'),
    baterias: ['agenda', 'troca-de-semana', 'banco-de-atracoes', 'filmes-agenda', 'busca-do-card', 'tour', 'escrita', 'areas', 'fila'],
  },
  pauta: {
    fontes: ui(
      'Pauta', 'PautaNaSanfona', 'ColunaDaPauta', 'MesaDaPauta', 'AusenciasDaPauta', 'ParaEscalarNaPauta', 'pecasDaPauta', 'trocaDaPauta', 'trocaDeSemana', 'LugarGuardado', 'SanfonaDaSemana', 'SanfonaNoComputador',
      'paginaDaPauta', 'pecasDoDiaDaPauta', 'ListaParaEscalar', 'CartaoComFios', 'cartaoComFios', 'diaDaPauta',
      'ConferirPauta', 'JuntosNoDia', 'gestoDaSemana',
    ),
    baterias: ['pauta', 'troca-de-semana', 'pauta-sem-teable', 'roteiro-pela-pauta', 'nascimento-da-producao', 'producoes-da-edicao', 'areas', 'temas', 'iniciais'],
  },
  'montar-a-pauta': {
    fontes: ui('MontarPauta', 'PosicaoDoDia', 'SeletorDeDias', 'EstadoDoDia', 'CartaoComFios', 'acoesFixas', 'avisosDaPautaPorGravar'),
    baterias: ['montar-pauta', 'montar-pauta-juntos', 'troca-de-semana', 'pauta-sem-teable', 'hoje'],
  },
  campanhas: {
    fontes: ui('Campanhas', 'GanttDaCampanha', 'PosterDaCampanha', 'PosteresDaPrevia'),
    baterias: ['campanhas', 'gantt', 'pauta', 'temas'],
  },
  filmes: {
    fontes: ui('Filmes', 'FilmesCelular', 'SequenciaDeFilmes', 'ResumoDosCards', 'CriacaoDosCards', 'FichaDoFilmeNaPrevia', 'BarraDaFileira', 'CartaoDaVagaDoPoster', 'AgendaDeFilmes', 'GradeDoBanco', 'FilmesDaConfiguracao', 'useAnoDoFilme', 'musicaDeEspera').concat(['src/filmes/']),
    baterias: ['filmes', 'previa', 'quem-esta-junto', 'filmes-agenda', 'banco-de-filmes', 'producoes', 'areas'],
  },
  configuracao: {
    fontes: ui(
      'Configuracao', 'AtracoesDaConfiguracao', 'CartaoDoTeamsDaConfiguracao', 'ColunaDaConfiguracao', 'PaginaDasPreferencias', 'EscalaDaArteDaConfiguracao', 'EtiquetasDaConfiguracao', 'HistoricoDaConfiguracao',
      'PapeisDaConfiguracao', 'PautaEEscalaDaConfiguracao', 'PessoasDaConfiguracao', 'PortainerDaConfiguracao', 'SistemaDaConfiguracao', 'TeamsDaConfiguracao', 'TrelloEPracasDaConfiguracao',
      'TurnosDaConfiguracao', 'ViradaDaConfiguracao', 'estadoDaConfiguracao', 'FichaDaAtracao', 'ImagemDaAtracao', 'cadastroDeAtracao', 'CadastrosDaEquipe', 'Padeiros', 'PadeirosDaConfiguracao',
      'IlhasNosCadastros', 'CampoDaIlha', 'pecasDosCadastros', 'pecasDaConfiguracao', 'CorrecaoDeGrafia', 'SenhaDaRede', 'ProtecaoDaTela', 'TelaDeEspera', 'PessoasDaDemo', 'correcoes', 'SeloDaPraca',
    ),
    baterias: ['configuracao', 'cadastros', 'ficha', 'entrar', 'padeiros', 'correcoes', 'hoje', 'temas', 'ver-como', 'montar-pauta'],
  },
  pendencias: {
    fontes: ui('Pendencias', 'pendencias', 'AtracaoComFalta', 'atracaoComFalta', 'Falta', 'falta', 'useMedia', 'ComparacaoDosCards', 'comparacaoDosCards', 'CartaoDaManutencao', 'cartaoDaManutencao', 'ConfirmarApagar', 'confirmarApagar', 'DialogoRecriar', 'dialogoRecriar', 'ProducaoComFalta', 'passoDasPendencias', 'cadastroDeAtracao', 'marcar', 'BlocoDasProducoes', 'EntreCards', 'entreCards', 'ConfirmarJuntar', 'JanelaDoDialogo', 'janelaDoDialogo', 'EscolhaDaProducao', 'escolhaDaProducao', 'focoDoItem'),
    baterias: ['pendencias', 'pendencias-atracoes', 'pendencias-producoes', 'juntar-cards'],
  },
  vitrine: {
    fontes: ['src/ui/vitrine/'].concat(ui('Vitrine')),
    baterias: ['vitrine-fiel', 'menus-sem-sombra', 'sugestoes-fundo', 'sem-sublinhado', 'seletor-do-card'],
  },
  'topo-e-perfil': {
    fontes: ui('BuscaDaTela', 'BuscaNaLupa', 'Apelido', 'EstiloVisual', 'tema', 'EscolhaDoTema', 'Atalhos', 'MenuDoPerfil', 'caminhosDoMenu', 'larguraDaBarra'),
    baterias: ['recuo-da-barra', 'busca-no-topo', 'menu-do-topo', 'escrita', 'temas'],
  },
  enfeites: {
    fontes: ui('Enfeites', 'regrasDosEnfeites'),
    baterias: ['enfeites'],
  },
  prototipo: {
    fontes: ['scripts/prototipo.mjs', 'prototipos/'],
    baterias: ['prototipo'],
  },
};

/**
 * As baterias que passam por muitas telas e não pertencem a uma só: ficam fora da rodada curta e só rodam na completa.
 * (`temas`, `busca-no-topo`, `sem-sublinhado` e `producoes` também passam por muitas, mas estão numa tela e rodam com ela.)
 */
const TRANSVERSAIS = ['demonstracao', 'sem-rede', 'espacos', 'tour-das-telas', 'teclado'];

/** Entradas `e2e:*` do `package.json` que não são baterias de tela. */
const NAO_SAO_BATERIA = ['tudo', 'mexidas'];

/**
 * O desenho e a lógica comuns de `src/ui`, que valem para todas as telas: mexer num deles leva à rodada completa.
 * Tudo o que está em `src/` fora de `src/ui` (o modelo, os dados, o `estilos.css`), no `servidor/` e nos arquivos de
 * montagem também leva à completa, sem precisar de lista.
 */
const COMUNS = ui(
  'BalaoAoPassar', 'BalaoDeEscolha', 'BalaoDeInfo', 'BalaoLigar', 'Biblioteca', 'CaixaQueSobe', 'IconeDoSeletor', 'MenuDeContexto', 'cursores', 'depoisDoClique', 'desfazer', 'faixa', 'gestoNaLista',
  'icones', 'msDoToken', 'noPe', 'pecas', 'Claquete', 'ponteiros', 'prenderOTab', 'Presentes', 'RecomecarADemo', 'RoteiroDaDemonstracao', 'setaCurva', 'tecladoNaTela', 'teclasDaComposicao', 'telasSobDemanda', 'TextoDaBolinha', 'topoQueVolta', 'TituloDaPagina', 'tituloDaPagina', 'util', 'vagas', 'volta',
);

/** As ajudas do `tests/e2e/` que toda bateria usa: mexer num delas leva à rodada completa. O `chegar.cjs` começa pelo `abrir-o-card`. */
const AJUDAS = ['chegar.cjs', 'variantes.cjs', 'coerencia.cjs', 'aprovado.cjs', 'docx-inventado.cjs', 'tours-das-telas.cjs', 'em-partes.cjs', 'dia.cjs', 'meio-dia.cjs', 'no-pe.cjs'];
const PRIMEIRA_DA_AJUDA = { 'chegar.cjs': 'abrir-o-card' };

/** Os arquivos que são só de uma bateria (a conferência que ela chama): mexeu neles, roda a bateria. */
const MODULOS_DE_BATERIA = { 'raio-e-risco.cjs': 'temas' };

/** Os arquivos de bateria que nenhum script do `package.json` roda (o levantamento os chama de órfãos). */
const ORFAOS = [];
/** O que não pode mudar o resultado de uma bateria: os órfãos, documentos, vitest, configurações e as ferramentas do próprio e2e. */
const SEM_EFEITO = new RegExp((ORFAOS.length ? `^tests/e2e/(${ORFAOS.join('|')})\\.e2e\\.cjs$|` : '') + /^(docs\/|\.claude\/|\.github\/|scripts\/(?!prototipo\.mjs)|tests\/(?!e2e\/)|tests\/e2e\/(mapa|orquestrador|tudo|mexidas|itens)\.cjs$|package(-lock)?\.json$|oxlint\.config\.ts$|tsconfig\.json$|Dockerfile|docker-compose|stack\.env|LICENSE|COMMERCIAL)|\.md$/.source);

/** As baterias do `package.json`, com o arquivo de cada uma: `{ nome: 'tests/e2e/x.e2e.cjs' }`. */
function bateriasDoPackage() {
  const { scripts } = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8'));
  const baterias = {};
  for (const [chave, comando] of Object.entries(scripts)) {
    if (!chave.startsWith('e2e:') || NAO_SAO_BATERIA.includes(chave.slice(4))) continue;
    baterias[chave.slice(4)] = (comando.match(/tests\/e2e\/[\w./-]+\.cjs/) ?? [''])[0];
  }
  return baterias;
}

const ehVisual = (arquivo) => /\.css$/.test(arquivo) || (/^src\/.*\.tsx$/.test(arquivo)) || /^(src\/fontes|public)\//.test(arquivo);
const dentro = (arquivo, fonte) => (fonte.endsWith('/') ? arquivo.startsWith(fonte) : arquivo === fonte);

/**
 * A rodada curta para um diff.
 * @param {string[]} arquivos os caminhos mexidos, relativos à raiz do repositório
 * @returns {{ baterias: string[], completa: boolean, visual: boolean, primeira?: string, porArquivo: Record<string, string>, ignorados: string[] }}
 *   `porArquivo` diz por que cada arquivo pesou (a tela, a bateria, ou o motivo da completa).
 */
function escolher(arquivos, { baterias: doPackage = bateriasDoPackage() } = {}) {
  const todas = Object.keys(doPackage);
  const escolhidas = new Set();
  const porArquivo = {};
  const ignorados = [];
  let completa = false;
  let primeira;
  let visual = false;
  const arquivoDeBateria = (arquivo) => todas.find((n) => doPackage[n] === arquivo || (arquivo.startsWith(`tests/e2e/${n}/`) && doPackage[n].endsWith(`/${n}.e2e.cjs`)));

  for (const arquivo of arquivos) {
    if (ehVisual(arquivo)) visual = true;
    const ajuda = AJUDAS.find((a) => arquivo === `tests/e2e/${a}`);
    if (ajuda) {
      completa = true;
      primeira = primeira ?? PRIMEIRA_DA_AJUDA[ajuda];
      porArquivo[arquivo] = 'ajuda de todas as baterias';
      continue;
    }
    const propria = arquivoDeBateria(arquivo) ?? todas.find((n) => n === MODULOS_DE_BATERIA[arquivo.replace('tests/e2e/', '')]);
    if (propria) {
      escolhidas.add(propria);
      porArquivo[arquivo] = `a própria bateria ${propria}`;
      continue;
    }
    const telas = Object.entries(TELAS).filter(([, t]) => t.fontes.some((f) => dentro(arquivo, f)));
    if (telas.length) {
      for (const [, t] of telas) t.baterias.forEach((b) => escolhidas.add(b));
      porArquivo[arquivo] = `tela ${telas.map(([n]) => n).join(', ')}`;
      continue;
    }
    if (SEM_EFEITO.test(arquivo)) {
      ignorados.push(arquivo);
      continue;
    }
    completa = true;
    porArquivo[arquivo] = COMUNS.includes(arquivo) ? 'peça comum de src/ui' : 'fora do mapa das telas (modelo, dados, servidor, montagem)';
  }

  const lista = completa ? todas : todas.filter((n) => escolhidas.has(n));
  if (primeira && lista.includes(primeira)) lista.splice(lista.indexOf(primeira), 1);
  return { baterias: primeira ? [primeira, ...lista] : lista, completa, visual, primeira, porArquivo, ignorados };
}

module.exports = { MODULOS_DE_BATERIA, ORFAOS, TELAS, TRANSVERSAIS, NAO_SAO_BATERIA, COMUNS, AJUDAS, SEM_EFEITO, bateriasDoPackage, escolher, RAIZ, arquivosDaUi };
