/* As tabelas do Teable (#76): o PROMeiro acha cada uma pelo nome na base escolhida, e o nome dela no Postgres vem do
   próprio Teable (o dbTableName). Aqui fica o mapa "tabela → colunas que o código usa", num lugar só: as da API (o
   nome do campo, com que o PROMeiro grava e lê pela API) e as do Postgres (o dbFieldName, com que o SQL lê). Os dois
   nomes podem diferir; a conferência olha os dois. Quem mexer num SELECT ou numa gravação atualiza este mapa.
   O mesmo módulo serve ao servidor e ao navegador: só sintaxe que o Node apaga. */
import { casar, nomeComparavel } from './ligarPeloNome.ts';

export interface TabelaDoPROMeiro {
  /** o nome esperado na base (é também a chave da tabela no código) */
  nome: string;
  /** como a tela chama */
  titulo: string;
  /** a variável do id da tabela na API (o Portainer ou o salvo vale antes do nome); '' = só o Postgres */
  variavel: string;
  /** os nomes de campo que o PROMeiro usa pela API (gravar, ler com fieldKeyType=name) */
  api: readonly string[];
  /** as colunas que o SQL lê no Postgres (o dbFieldName) */
  pg: readonly string[];
  /** a tabela que, faltando, não tira nada do ar (não vira aviso) */
  opcional?: boolean;
}

export const TABELAS_DO_TEABLE: readonly TabelaDoPROMeiro[] = [
  {
    nome: 'atracoes',
    titulo: 'Atrações',
    variavel: 'TEABLE_CADASTRO',
    // cadastros.mjs (criar, ler; a atração nova do projeto do Padeiro, #144, grava as pastas em projeto e output),
    // vocabulario.mjs (a categoria)
    api: ['atracao', 'categoria', 'acervo', 'projeto_win', 'output_win', 'projeto', 'output'],
    // vocabulario.mjs, trello.mjs (acharAtracao), acervo.mjs, exibicao.mjs (as sessões)
    pg: ['atracao', 'categoria', 'pattern', 'projeto_win', 'output_win', 'acervo'],
  },
  { nome: 'KEY_atracoes', titulo: 'Keys das atrações', variavel: 'TEABLE_ATRACOES', api: ['key', 'atracoes'], pg: [] },
  {
    nome: 'redatores',
    titulo: 'Redatores',
    variavel: 'TEABLE_REDATORES',
    // trello.mjs (a opção nova do redator), cadastros.mjs, vocabulario.mjs
    api: ['redator', 'redator_ID', 'customField_ID'],
    pg: ['redator', 'key', 'redator_ID', 'customField_ID'],
  },
  { nome: 'KEY_redatores', titulo: 'Keys dos redatores', variavel: 'TEABLE_KEY_REDATORES', api: ['key', 'redator'], pg: [] },
  { nome: 'editores', titulo: 'Editores', variavel: 'TEABLE_EDITORES', api: ['editor', 'editor_ID', 'customField_ID'], pg: ['editor', 'editor_ID', 'customField_ID'] },
  { nome: 'KEY_editores', titulo: 'Keys dos editores', variavel: 'TEABLE_KEY_EDITORES', api: ['key', 'editor'], pg: [] },
  // configuracao-pessoas.mjs (#77): quem entrou e quem saiu do quadro, cadastrar como designer e marcar inativo
  { nome: 'designers', titulo: 'Designers', variavel: '', api: ['designer', 'status', 'email', 'designer_ID'], pg: [] },
  // projetos-recentes.mjs: o login da máquina ou a sigla → o designer, para o nome nos projetos recentes do Padeiro
  { nome: 'KEY_designers', titulo: 'Keys dos designers', variavel: '', api: [], pg: ['key', 'designer'], opcional: true },
  {
    nome: 'ARTE_producao',
    titulo: 'Produção da arte',
    variavel: 'TEABLE_ARTE_PRODUCAO',
    // trello.mjs (o registro do envio e a versão nova)
    api: ['claquete', 'artes_quantidade', 'artes', 'artes_existentes', 'doc', 'redator', 'card_ID', 'data_entrada', 'texto', 'atracao', 'editor', 'key', 'filme', 'praca', 'prioridade', 'workflow', 'urgencia', 'complexidade', 'uso_IA'],
    // trello.mjs (andamento, duplicadas, já entrou hoje, a carga das Produções), acervo.mjs, redator.mjs. Os designers
    // não estão aqui: vêm do campo de lista ou de link que a descoberta acha (colunasDosDesigners, #176)
    pg: ['card_ID', 'claquete', 'key', 'status', 'data_entrada', 'artes_quantidade', 'artes', 'texto', 'doc', 'redator', 'editor', 'entregue', 'data_entrega', 'praca', 'arquivado', 'filme', 'atracao', 'complexidade'],
  },
  // pauta.mjs e vocabulario.mjs (quem está com a claquete); pauta.mjs (a Semana da pauta, #94)
  { nome: 'EDICAO_producao', titulo: 'Pauta da edição', variavel: 'TEABLE_PAUTA', api: ['key', 'data', 'editor', 'claquete'], pg: ['key', 'editor', 'data', 'expediente_inicio', 'expediente_fim', 'anotacao', 'alterado_em'], opcional: true },
  {
    nome: 'ARTES_acervo',
    titulo: 'Acervo',
    variavel: 'TEABLE_ACERVO',
    // acervo.mjs (gravar, tipar, renomear), importacao-do-acervo
    api: ['arte', 'tipo', 'complexidade', 'uso_IA', 'atracao', 'claquete', 'filme', 'caminho'],
    // acervo.mjs, filmes.mjs (as artes do filme)
    pg: ['arte', 'tipo', 'atracao', 'claquete', 'filme', 'caminho'],
  },
  // trello.mjs (a prioridade ALTA)
  { nome: 'prioridade', titulo: 'Prioridade', variavel: '', api: [], pg: ['key', 'claquete', 'data'] },
  {
    nome: 'filmes',
    titulo: 'Filmes',
    variavel: 'TEABLE_FILMES',
    // exibicao.mjs (o filme novo, o ano, o pôster)
    api: ['titulo', 'cadastrado_em', 'ano_de_producao', 'poster'],
    // exibicao.mjs, filmes.mjs (a conferência), trello.mjs (os filmes recentes do Padeiro, #142: o nome_da_pasta)
    pg: ['titulo', 'ano_de_producao', 'projeto_win', 'projeto_mac', 'output_win', 'output_mac', 'poster', 'nome_da_pasta'],
  },
  // projeto-do-padeiro.mjs (#144): o registro de cada projeto criado, aberto ou alterado pelo Padeiro (o que o fluxo
  // "PROMO - PROJETO" do n8n gravava)
  {
    nome: 'projetos',
    titulo: 'Projetos do Padeiro',
    variavel: '',
    api: ['aep', 'atracao', 'tipo', 'pasta', 'output', 'filme_ano', 'designer_login', 'designer_sigla', 'momento', 'card_ID', 'versao', 'data'],
    // caminhos-da-arte.mjs (#202): a pasta de saída e o projeto de cada Produção, pelo card; projetos-recentes.mjs: os
    // projetos recentes d'O PROJETISTA (quem e quando)
    pg: ['card_ID', 'aep', 'output', 'data', 'designer_login', 'designer_sigla', 'momento'],
  },
  {
    nome: 'exibicoes',
    titulo: 'Exibições',
    variavel: 'TEABLE_EXIBICOES',
    // exibicao.mjs (a exibição de cada card de filme)
    api: ['exibicao', 'data_de_exibicao', 'card_ID', 'link', 'inedito', 'output', 'criado_em', 'artes', 'artes_existentes', 'filme', 'sessao'],
    // trello.mjs (também a carga das Produções), exibicao.mjs, acervo.mjs, filmes.mjs
    pg: ['card_ID', 'sessao', 'exibicao', 'labels', 'filme', 'data_de_exibicao', 'link', 'inedito', 'output', 'artes', 'artes_existentes'],
  },
  // indice-do-buscar.mjs (#143): as pastas citadas no Teams, para o índice do buscar do Padeiro. Quem grava é o fluxo
  // PROMO: MENSAGENS NO TEAMS do n8n; sem a tabela, o índice vem sem o teams
  { nome: 'mensagens', titulo: 'Mensagens do Teams', variavel: '', api: [], pg: ['receivedDateTime', 'from', 'jobTitle', 'groupID', 'messageID', 'content'], opcional: true },
];

/** O campo do pôster na tabela filmes (TEABLE_FILMES_POSTER): o de anexo com este nome. */
export const CAMPO_DO_POSTER = 'poster';

/** Uma tabela da base como a API do Teable lista. */
export interface TabelaLida {
  id: string;
  nome: string;
  /** "bseXXX.nome_no_postgres" */
  dbTableName: string;
}
/** Um campo como a API do Teable lista. */
export interface CampoLido {
  name: string;
  dbFieldName: string;
  type?: string;
  id?: string;
  /** o campo de link: o id da tabela a que liga (options.foreignTableId) */
  ligaA?: string;
}

/** O campo de texto dos designers na produção da arte: os nomes juntados por vírgula (o de antes, para o Metabase). */
export const CAMPO_DOS_DESIGNERS = 'designers';

/** Onde a produção da arte tem os designers: a lista (o link ou a lista) e o texto juntado, que fica de reserva. */
export interface ColunasDosDesigners {
  /** o nome no Postgres do campo de lista ou de link ('' sem ele) */
  lista: string;
  /** o nome no Postgres do texto juntado ('' sem ele) */
  texto: string;
}

// os tipos do Teable que guardam uma lista de nomes (o link guarda { id, title } de cada um)
const DE_LISTA = new Set(['link', 'user', 'multipleSelect']);

/**
 * #176: os designers da produção da arte vêm do campo de lista ou de link, não do texto com os nomes juntados (que era
 * para o Metabase). A lista é o link para a tabela designers; sem ele, o campo de lista ou de link chamado designer(s).
 * O texto (o campo designers que não é de lista) fica de reserva, para a linha com a lista vazia. Sem nenhum dos dois
 * (os campos não foram lidos), vale o texto, como antes.
 * @param campos os campos da ARTE_producao, como a descoberta leu
 * @param idDosDesigners o id da tabela designers na API ('' quando não achou)
 */
export function colunasDosDesigners(campos: readonly CampoLido[] | undefined, idDosDesigners: string): ColunasDosDesigners {
  const lidos = campos ?? [];
  const chamado = (c: CampoLido) => /^DESIGNERS?$/.test(nomeComparavel(c.name));
  const deLista = (c: CampoLido) => DE_LISTA.has(c.type ?? '');
  const lista = (idDosDesigners && lidos.find((c) => c.type === 'link' && c.ligaA === idDosDesigners)) || lidos.find((c) => deLista(c) && chamado(c));
  const texto = lidos.find((c) => c !== lista && !deLista(c) && nomeComparavel(c.name) === nomeComparavel(CAMPO_DOS_DESIGNERS));
  if (!lista && !texto) return { lista: '', texto: CAMPO_DOS_DESIGNERS };
  return { lista: lista?.dbFieldName ?? '', texto: texto?.dbFieldName ?? '' };
}

export interface TabelaLigada {
  nome: string;
  /** o id na API ('' = não ligada) */
  id: string;
  /** o nome no Postgres (sem o esquema) e o esquema, do dbTableName */
  pg: string;
  esquema: string;
  /** o nome lido agora no Teable */
  nomeLido: string;
  /** 'variavel': o id do Portainer ou do salvo; 'lembrado': o da última descoberta (renomeada no Teable); 'nome': achada pelo nome */
  como: 'variavel' | 'lembrado' | 'nome' | '';
  problema: '' | 'nenhum' | 'dobro';
  candidatos: string[];
  /** a variável tem um id que não está nesta base (ficou de outra base): não vale */
  variavelFora?: boolean;
}

/** "bseXXX.nome" → { esquema: 'bseXXX', pg: 'nome' } (sem aspas). */
function doDbTableName(v: string) {
  const limpo = String(v ?? '').replace(/["'`]/g, '').trim();
  const i = limpo.lastIndexOf('.');
  return i < 0 ? { esquema: '', pg: limpo } : { esquema: limpo.slice(0, i), pg: limpo.slice(i + 1) };
}

/**
 * Liga cada tabela do PROMeiro a uma tabela da base: o id da variável (se está na base), senão o lembrado da última
 * descoberta (renomear no Teable não quebra), senão o nome (achou uma só). O nome no Postgres é o dela no Teable.
 * @param configurados { [nome]: id } das variáveis (o Portainer ou o salvo); lembrados { [nome]: id } da última vez
 */
export function ligarAsTabelas(lidas: readonly TabelaLida[], { configurados = {}, lembrados = {} }: { configurados?: Record<string, string>; lembrados?: Record<string, string> }): TabelaLigada[] {
  const naBase = (id: string | undefined) => (id ? lidas.find((t) => t.id === id) : undefined);
  return TABELAS_DO_TEABLE.map((t) => {
    const variavel = configurados[t.nome] ?? '';
    const porVariavel = naBase(variavel);
    const porLembrado = naBase(lembrados[t.nome]);
    const achado = casar(lidas, (l) => nomeComparavel(l.nome) === nomeComparavel(t.nome));
    const doNome = achado.como === 'um' ? naBase(achado.id) : undefined;
    const escolhida = porVariavel ?? porLembrado ?? doNome;
    // o lembrado que o nome ainda acha é "achado pelo nome"; só o renomeado no Teable fica "lembrado"
    const como: TabelaLigada['como'] = porVariavel ? 'variavel' : porLembrado && porLembrado !== doNome ? 'lembrado' : escolhida ? 'nome' : '';
    return {
      nome: t.nome,
      id: escolhida?.id ?? '',
      ...(escolhida ? doDbTableName(escolhida.dbTableName) : { esquema: '', pg: '' }),
      nomeLido: escolhida?.nome ?? '',
      como,
      problema: escolhida ? '' : achado.como === 'dobro' ? 'dobro' : 'nenhum',
      candidatos: !escolhida && achado.como === 'dobro' ? achado.ids : [],
      ...(variavel && !porVariavel ? { variavelFora: true } : {}),
    };
  });
}

/** As colunas que o código usa e a tabela não tem: pelo nome do campo (API) e pelo dbFieldName (Postgres). */
export function colunasQueFaltam(tabela: TabelaDoPROMeiro, campos: readonly CampoLido[]): { api: string[]; pg: string[] } {
  const nomes = new Set(campos.map((c) => c.name));
  const doPg = new Set(campos.map((c) => c.dbFieldName));
  return { api: tabela.api.filter((n) => !nomes.has(n)), pg: tabela.pg.filter((n) => !doPg.has(n)) };
}

export interface AvisoDasTabelas {
  tabela: string;
  texto: string;
}

/**
 * O aviso do topo da Configuração: a tabela que não foi achada (ou está em dobro) e a coluna que o código usa e a
 * tabela não tem. `campos`: os campos lidos de cada tabela ligada (a tabela sem campos lidos não é conferida).
 */
export function avisosDasTabelas(ligadas: readonly TabelaLigada[], campos: Record<string, readonly CampoLido[] | undefined>): AvisoDasTabelas[] {
  const avisos: AvisoDasTabelas[] = [];
  for (const l of ligadas) {
    const t = TABELAS_DO_TEABLE.find((x) => x.nome === l.nome);
    if (!t) continue;
    if (!l.id) {
      if (l.problema === 'dobro') avisos.push({ tabela: t.nome, texto: `Há duas tabelas ${t.nome} na base (renomeie uma no Teable)` });
      else if (!t.opcional) avisos.push({ tabela: t.nome, texto: `Não achei a tabela ${t.nome} na base` });
      continue;
    }
    const lidos = campos[l.nome];
    if (!lidos) continue;
    const { api, pg } = colunasQueFaltam(t, lidos);
    const todas = [...new Set([...api, ...pg])];
    if (!todas.length) continue;
    const onde = (c: string) => (api.includes(c) && pg.includes(c) ? 'na API e no Postgres' : api.includes(c) ? 'na API' : 'no Postgres');
    const lados = [...new Set(todas.map(onde))];
    avisos.push({
      tabela: t.nome,
      texto:
        lados.length === 1
          ? `${t.titulo} sem a${todas.length > 1 ? 's colunas' : ' coluna'} ${todas.join(', ')} (${lados[0]})`
          : `${t.titulo} sem as colunas ${todas.map((c) => `${c} (${onde(c)})`).join(', ')}`,
    });
  }
  return avisos;
}
