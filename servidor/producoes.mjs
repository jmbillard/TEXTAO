/*
 * As Produções (#86, ADR 0006) no SQLite do PROMeiro: o trabalho da arte de uma claquete numa praça, com id próprio.
 * O card do Trello (card_id) e o registro da produção da arte no Teable (teable_registro) são só referências, as duas
 * opcionais; o Roteiro e o filme ligados também.
 *
 * O SQL é o comum ao SQLite e ao Postgres (para a troca futura): texto, inteiro, CHECK, UNIQUE, REFERENCES e
 * INSERT … ON CONFLICT … DO UPDATE; o id é um UUID gerado aqui, as datas são texto ISO, as listas são texto JSON lido
 * aqui (sem json_extract) e o booleano é 0/1.
 *
 * A carga inicial lê a produção da arte INTEIRA (todas as linhas: abertas e arquivadas, com e sem card, filmes
 * incluídos; nada do Trello) e grava uma Produção por linha, pela chave natural (o registro do Teable): rodar de novo
 * atualiza, não duplica, e a Produção guarda o seu id. Roda na subida, quando não há nenhuma Produção, e quando um
 * administrador pede "recarregar". As Produções carregadas entram com o estado de agora, sem eventos passados.
 *
 * A releitura (só com o aviso do Trello desligado, TRELLO_AVISO=0; #375) mantém em dia: de minuto em minuto, o servidor relê as linhas da produção da arte que o Teable mudou desde a última vez (__last_modified_time) e
 * passa cada uma por `reler`: a linha nova vira Produção ("criada"), e o que mudou na que já existe vira evento
 * (src/modelo/eventosDoTeable.ts) e muda a Produção. A chave do evento (registro + tipo + campo + valor + quando) não
 * repete. O aviso do Trello (#87, #88) fica ligado por padrão (#375): ligado, ele é a fonte, e a releitura não roda.
 *
 * Os eventos (#87) são a memória da Produção: o que o aviso do Trello disse que aconteceu (criada, mudou de etapa,
 * arquivada, desarquivada), com quem e quando (a data da ação no Trello) e o id da ação do Trello, único: o mesmo
 * aviso duas vezes não vira dois eventos. O aviso muda a etapa da Produção, a não ser que chegue atrasado (mais velho
 * que o último evento dela): esse entra no histórico e não volta a etapa. O tipo, o antes e o depois são texto livre
 * (sem CHECK).
 *
 * #88: o designer que entra ou sai (designers), a arte marcada ou desmarcada no checklist (artes_marcadas), a praça
 * mudada no campo do card e a entrega concluída (a etapa Entregue) também mudam a Produção; a prioridade, a
 * complexidade e o prazo de entrega do card ficam só no histórico (a Produção não os guarda). O "atrasado" é contado
 * dentro da mesma família: a etapa com a etapa, o mesmo designer com ele, a mesma arte com ela, o mesmo campo com ele.
 */
import { randomUUID } from 'node:crypto';
import { ETAPAS, producaoDaLinha } from '../src/modelo/producao.ts';
import { etapaPeloCard } from '../src/modelo/avisoDoTrello.ts';
import { autoriaDosEventos } from '../src/modelo/autoriaDoTrello.ts';
import { ignorarCard } from '../src/modelo/ignorarCard.ts';
import { normalizarPraca, pracasRegistradas, reconhecerPraca } from '../src/modelo/pracas.ts';
import { nomeComparavel } from '../src/modelo/ligarPeloNome.ts';
import { porNaArte, tirarDaArte, tirarDoCard } from '../src/modelo/designerDaArte.ts';
import { bateNosCampos, palavrasDaBusca } from '../src/modelo/buscaDasProducoes.ts';
import { separarPessoas } from '../src/modelo/pessoas.ts';
import { eventosDaReleitura, nivelDaComplexidade } from '../src/modelo/eventosDoTeable.ts';
import { eventosDoCardDeFilme } from '../src/modelo/cardsDeFilme.ts';
import { artesAgrupadas, artesDaProducao } from './trello.mjs';
import { semOTipo } from '../src/modelo/arteNoTexto.ts';
import { casarPeloTexto } from '../src/modelo/checklistDoCard.ts';
import { chaveDeArte } from '../src/modelo/diferencas.ts';
import { dataDaClaquete, vocabularioRegistrado } from '../src/modelo/vocabularios.ts';
import { codigosRegistrados } from '../src/modelo/codigosDeVersao.ts';
import { criarLeituraGuardada } from './leitura-guardada.mjs';
import { hojeEmSaoPaulo, prazoDoDiaDeAntes } from '../src/modelo/prazo.ts';
import { prazoSugerido } from '../src/modelo/prazoSugerido.ts';
import { diaNoAr } from './api-das-producoes.mjs';
import { diaNaAgenda } from '../src/modelo/agendaDaProducao.ts';
import { letraEVersaoDoRoteiro, marcaDaLetraEVersao } from '../src/modelo/letraEVersao.ts';
import { fogoNoNivel } from './artes.mjs';
import { usoDeIaNoNivel } from '../src/modelo/usoDeIa.ts';
import { NIVEIS, acompanhar, semODesigner } from './marcas-das-artes.mjs';
import { ehAlta, lerAjuste, prioridadeQueVale } from '../src/modelo/prioridade.ts';
import { lerAjusteDosCaminhos } from '../src/modelo/caminhosDoCard.ts';
import { ehAlteracao } from '../src/modelo/alteracoes.ts';
import { artesPorVersao } from '../src/modelo/transformacoes.ts';

export function criarTabelaDasProducoes(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS producoes (
    id TEXT PRIMARY KEY,
    claquete TEXT NOT NULL,
    praca TEXT NOT NULL DEFAULT '',
    etapa TEXT NOT NULL CHECK (etapa IN (${ETAPAS.map((e) => `'${e}'`).join(', ')})),
    marcador TEXT NOT NULL DEFAULT '',
    designers TEXT NOT NULL DEFAULT '[]',
    artes TEXT NOT NULL DEFAULT '[]',
    artes_marcadas TEXT NOT NULL DEFAULT '[]',
    artes_quantidade INTEGER,
    entrada_em TEXT,
    entrega_em TEXT,
    exibicao_em TEXT,
    card_id TEXT,
    teable_registro TEXT UNIQUE,
    roteiro_id TEXT REFERENCES roteiros (id) ON DELETE SET NULL,
    filme_id TEXT,
    filme_titulo TEXT,
    arquivada INTEGER NOT NULL DEFAULT 0,
    prioridade TEXT,
    complexidade TEXT,
    criada_em TEXT NOT NULL,
    atualizada_em TEXT NOT NULL
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS producoes_card ON producoes (card_id)');
  db.exec('CREATE INDEX IF NOT EXISTS producoes_etapa ON producoes (etapa)');
  // o ciclo do roteiro (#102) procura a Produção pelo Roteiro
  db.exec('CREATE INDEX IF NOT EXISTS producoes_roteiro ON producoes (roteiro_id)');
  db.exec(`CREATE TABLE IF NOT EXISTS eventos (
    id TEXT PRIMARY KEY,
    producao_id TEXT NOT NULL REFERENCES producoes (id) ON DELETE CASCADE,
    tipo TEXT NOT NULL,
    campo TEXT,
    antes TEXT,
    depois TEXT,
    quem_id TEXT,
    quem_nome TEXT,
    quando TEXT NOT NULL,
    trello_acao TEXT UNIQUE,
    chave TEXT,
    anotado_em TEXT NOT NULL
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS eventos_producao ON eventos (producao_id, quando)');
  // as artes incluídas dos últimos dias (#270, os Avisos do Hoje), lidas a cada minuto por quem está no Hoje
  db.exec('CREATE INDEX IF NOT EXISTS eventos_tipo ON eventos (tipo, quando)');
  // as colunas que chegaram com o #88, no banco que já tinha as tabelas (a consulta vazia diz se a coluna existe, sem
  // nada que só o SQLite tenha)
  const tem = (tabela, coluna) => {
    try {
      db.prepare(`SELECT ${coluna} FROM ${tabela} LIMIT 0`).all();
      return true;
    } catch {
      return false;
    }
  };
  if (!tem('producoes', 'artes_marcadas')) db.exec(`ALTER TABLE producoes ADD COLUMN artes_marcadas TEXT NOT NULL DEFAULT '[]'`);
  if (!tem('eventos', 'campo')) db.exec('ALTER TABLE eventos ADD COLUMN campo TEXT');
  // a releitura do Teable: a prioridade e a complexidade guardadas (null: ainda não lidas) e a chave do evento
  if (!tem('producoes', 'prioridade')) db.exec('ALTER TABLE producoes ADD COLUMN prioridade TEXT');
  if (!tem('producoes', 'complexidade')) db.exec('ALTER TABLE producoes ADD COLUMN complexidade TEXT');
  // o ajuste à mão da prioridade (#247): { com, listaEra, em, por } em JSON (src/modelo/prioridade.ts); null sem ajuste.
  // A coluna prioridade continua sendo a que a produção da arte (a lista do e-mail) diz, e a releitura a regrava
  if (!tem('producoes', 'prioridade_a_mao')) db.exec('ALTER TABLE producoes ADD COLUMN prioridade_a_mao TEXT');
  if (!tem('eventos', 'chave')) db.exec('ALTER TABLE eventos ADD COLUMN chave TEXT');
  // a origem do evento (#110): 'PROMeiro' no que foi feito na tela de produções; vazia nos do Teable e do Trello
  if (!tem('eventos', 'origem')) db.exec('ALTER TABLE eventos ADD COLUMN origem TEXT');
  // o desfazer da tela de produções (#112): o id do evento da etapa que o evento desfez; vazio nos outros
  if (!tem('eventos', 'desfaz')) db.exec('ALTER TABLE eventos ADD COLUMN desfaz TEXT');
  // as ações da janela do After (#147): o identificador da ação do Padeiro que gravou o evento (o mesmo nos eventos de
  // uma ação, com o quem_id da chave), para o desfazer achar a última; vazio nos outros
  if (!tem('eventos', 'acao_do_padeiro')) db.exec('ALTER TABLE eventos ADD COLUMN acao_do_padeiro TEXT');
  // #399: o app do Trello que fez a ação (o appCreator: o Butler ou outro app), o sinal da automação; vazio nos outros
  if (!tem('eventos', 'app_do_trello')) db.exec('ALTER TABLE eventos ADD COLUMN app_do_trello TEXT');
  // o card aberto da tela de produções (#160): o que o PROMeiro muda e que vale sobre a produção da arte (a releitura do
  // Teable não apaga): a atração escolhida (null: a de sempre, do Roteiro, do filme ou da claquete; '': desligada), o
  // prazo (#222: o instante ISO, com dia e hora; null: sem prazo, e a exibição nunca é prazo) e as artes apagadas e incluídas (os itens do checklist, em JSON)
  if (!tem('producoes', 'atracao')) db.exec('ALTER TABLE producoes ADD COLUMN atracao TEXT');
  if (!tem('producoes', 'prazo_em')) db.exec('ALTER TABLE producoes ADD COLUMN prazo_em TEXT');
  // os caminhos do card ajustados à mão (#249), só nesta Produção: { bases?, saida?, projeto?, subpastas? } em JSON
  // (src/modelo/caminhosDoCard.ts); null sem ajuste (tudo vem da atração)
  if (!tem('producoes', 'caminhos_a_mao')) db.exec('ALTER TABLE producoes ADD COLUMN caminhos_a_mao TEXT');
  // a Descrição do card (#253), só no PROMeiro (não vai ao Trello nem vem de lá), em markdown; '' sem descrição
  if (!tem('producoes', 'descricao')) db.exec("ALTER TABLE producoes ADD COLUMN descricao TEXT NOT NULL DEFAULT ''");
  // o prazo de verdade (#222): o instante, com dia e hora. O de antes era só o dia (e ia ao Trello às 18h): vira o dia às
  // 18h de São Paulo. Roda em toda partida e só acha o que ainda é só o dia
  for (const l of db.prepare("SELECT id, prazo_em FROM producoes WHERE prazo_em IS NOT NULL AND prazo_em NOT LIKE '%T%'").all())
    db.prepare('UPDATE producoes SET prazo_em = ? WHERE id = ?').run(prazoDoDiaDeAntes(l.prazo_em), l.id);
  if (!tem('producoes', 'artes_apagadas')) db.exec(`ALTER TABLE producoes ADD COLUMN artes_apagadas TEXT NOT NULL DEFAULT '[]'`);
  // o fogo e o uso de IA da arte com o nome de outra, e o que a apagada deixou no nome que outra tomou
  if (!tem('producoes', 'marcas_a_parte')) db.exec(`ALTER TABLE producoes ADD COLUMN marcas_a_parte TEXT NOT NULL DEFAULT '{}'`);
  if (!tem('producoes', 'artes_novas')) db.exec(`ALTER TABLE producoes ADD COLUMN artes_novas TEXT NOT NULL DEFAULT '[]'`);
  // #255: as artes da produção da arte renomeadas (pelo checklist do card ou pelo texto do roteiro): { chave do item
  // original: o nome de agora } em JSON; a releitura do Teable não as desfaz
  if (!tem('producoes', 'artes_renomeadas')) db.exec(`ALTER TABLE producoes ADD COLUMN artes_renomeadas TEXT NOT NULL DEFAULT '{}'`);
  // #255: o checklist do card como estava na última leitura ({ em, itens: [{ id, nome, feito }] }); null: nunca lido
  if (!tem('producoes', 'checklist_visto')) db.exec('ALTER TABLE producoes ADD COLUMN checklist_visto TEXT');
  // #255: as artes do texto do roteiro na última leitura (os itens, em JSON; null: nunca lido) e as que saíram do texto
  // e esperam a confirmação para sair do card (os itens, em JSON)
  if (!tem('producoes', 'texto_visto')) db.exec('ALTER TABLE producoes ADD COLUMN texto_visto TEXT');
  // #418: o "fora do texto" se aposentou; a coluna fica, sem uso, para o banco de antes abrir igual
  if (!tem('producoes', 'fora_do_texto')) db.exec(`ALTER TABLE producoes ADD COLUMN fora_do_texto TEXT NOT NULL DEFAULT '[]'`);
  // a mudança de arte (#338): de onde ela veio ('roteiro', 'lista' ou 'trello') e o tipo, quando quem mudou diz
  // ('alteracao' ou 'acerto', o #341); vazios nos outros eventos
  if (!tem('eventos', 'de_onde')) db.exec('ALTER TABLE eventos ADD COLUMN de_onde TEXT');
  if (!tem('eventos', 'tipo_da_mudanca')) db.exec('ALTER TABLE eventos ADD COLUMN tipo_da_mudanca TEXT');
  // #347: as artes do texto mudadas que não casaram sozinhas com nenhuma do card (na dúvida entre duas ou mais): o card
  // pergunta "qual arte é esta?" ([{ texto, antes, opcoes, quem, quando }], em JSON)
  if (!tem('producoes', 'artes_em_duvida')) db.exec(`ALTER TABLE producoes ADD COLUMN artes_em_duvida TEXT NOT NULL DEFAULT '[]'`);
  // #340: as artes que mudaram no Trello (ou no card) e reescreveram o texto do roteiro, até alguém abrir o roteiro:
  // [{ arte (o nome de agora), antes, deOnde, quem, quando }]. #487 (ADR 0014): o roteiro não é mais reescrito, e a
  // coluna não é mais lida nem escrita; fica guardada, sem migração
  if (!tem('producoes', 'artes_mudadas')) db.exec(`ALTER TABLE producoes ADD COLUMN artes_mudadas TEXT NOT NULL DEFAULT '[]'`);
  // #487 (ADR 0014): o vínculo da cópia das artes do card com o roteiro, o nome de origem de cada item (o nome dele no
  // roteiro): { chave do item do card: o nome de origem } em JSON; null enquanto o card não leu o texto do roteiro
  if (!tem('producoes', 'artes_origem')) db.exec('ALTER TABLE producoes ADD COLUMN artes_origem TEXT');
  // a ordem das artes do card que o texto pediu (a arte dividida: os pedaços no lugar dela), pelas chaves; NULL sem ela
  if (!tem('producoes', 'artes_ordem')) db.exec('ALTER TABLE producoes ADD COLUMN artes_ordem TEXT');
  // o fogo das artes da Produção sem Roteiro (#174): as marcas de complexidade { chave da arte: 2 | 3 } em JSON, como as
  // da meta do Roteiro (a BAIXA não é guardada); quando um Roteiro é ligado, passam para ele (e a coluna se esvazia)
  if (!tem('producoes', 'fogo_das_artes')) db.exec(`ALTER TABLE producoes ADD COLUMN fogo_das_artes TEXT NOT NULL DEFAULT '{}'`);
  // #548: o uso de IA das artes da Produção sem Roteiro, como o fogo: { chave da arte: 1 a 4 } em JSON (a sem IA não é
  // guardada); passa para o Roteiro quando ele for ligado
  if (!tem('producoes', 'ia_das_artes')) db.exec(`ALTER TABLE producoes ADD COLUMN ia_das_artes TEXT NOT NULL DEFAULT '{}'`);
  // #541: os designers da arte, quem foi posto em cada arte do card ({ chave da arte: [nomes] } em JSON); a arte sem
  // ninguém não entra
  if (!tem('producoes', 'designers_das_artes')) db.exec(`ALTER TABLE producoes ADD COLUMN designers_das_artes TEXT NOT NULL DEFAULT '{}'`);
  // os cards de filme (#239): a Produção que o PROMeiro criou do card de filme do Trello (1), que ele mantém em dia
  // pelo card enquanto ela não tem o registro da produção da arte (a carga do Teable adota a que tiver)
  if (!tem('producoes', 'card_de_filme')) db.exec('ALTER TABLE producoes ADD COLUMN card_de_filme INTEGER NOT NULL DEFAULT 0');
  // apagar no card aberto (#297): a Produção apagada no PROMeiro ({ em, por: { email, nome }, trello: null | 'pendente'
  // | 'feito' | 'falhou', registro? } em JSON; null: não apagada) sai de todas as leituras da tela, mas a linha fica
  // (o desfazer só limpa a coluna). A releitura do Teable não mexe nela
  if (!tem('producoes', 'apagada')) db.exec('ALTER TABLE producoes ADD COLUMN apagada TEXT');
  // o card que não está mais no Trello (#297): { como: 'apagado' | 'arquivado', em } em JSON, achado nas leituras que
  // o PROMeiro já faz do card (o checklist); null: no Trello (ou nunca visto fora)
  if (!tem('producoes', 'fora_do_trello')) db.exec('ALTER TABLE producoes ADD COLUMN fora_do_trello TEXT');
  // as etiquetas do card no Trello que o PROMeiro sabe (#282: a regra "tem a etiqueta" das praças sem opção), pelo nome,
  // em JSON: as do card de filme (lidas a cada 5 minutos) e a posta pelo Pedido avulso
  if (!tem('producoes', 'etiquetas_trello')) db.exec(`ALTER TABLE producoes ADD COLUMN etiquetas_trello TEXT NOT NULL DEFAULT '[]'`);
  atracaoDaSessaoNoLugarDoFilme(db);
  semAsDuvidasDaVersao(db);
  // #282: os membros que o card ganhou no envio (os do card do filme, na sessão): viram os designers da Produção quando
  // ela existir (a releitura do Teable a cria), uma vez só
  db.exec('CREATE TABLE IF NOT EXISTS designers_do_envio (card_id TEXT PRIMARY KEY, nomes TEXT NOT NULL, em TEXT NOT NULL)');
  // #324: as artes do envio (os itens do checklist que o PROMeiro criou no card), à espera da Produção do card quando o
  // aviso dele chega depois de o envio terminar
  db.exec('CREATE TABLE IF NOT EXISTS artes_do_envio (card_id TEXT PRIMARY KEY, artes TEXT NOT NULL, em TEXT NOT NULL)');
  // #324: de onde veio o filme do card de atração da sessão: 'anexo' (o card do filme anexado, #283, manda) ou 'grade' (a
  // exibição da sessão no dia); null: o de antes (a carga do Teable)
  if (!tem('producoes', 'filme_por')) db.exec('ALTER TABLE producoes ADD COLUMN filme_por TEXT');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS eventos_chave ON eventos (chave)');
  separarOsDesignersGuardados(db);
}

/**
 * #176: antes, os designers vinham do texto da produção da arte com os nomes juntados (para o Metabase), e a Produção
 * guardava "Ana Prado, Bruno Sá" como um designer só. Agora a leitura vem da lista; os guardados se separam aqui, uma
 * pessoa por nome, para a releitura não ver um designer que saiu e dois que entraram. Roda em toda partida e só grava
 * o que muda (a segunda vez não acha nada). O SQL é portável.
 */
function separarOsDesignersGuardados(db) {
  const lidas = db.prepare("SELECT id, designers FROM producoes WHERE designers LIKE '%,%' OR designers LIKE '%;%' OR designers LIKE '% e %' OR designers LIKE '% E %'").all();
  const mudar = db.prepare('UPDATE producoes SET designers = ? WHERE id = ?');
  const mudadas = [];
  for (const l of lidas) {
    let guardados;
    try {
      guardados = JSON.parse(l.designers ?? '[]');
    } catch {
      continue;
    }
    if (!Array.isArray(guardados)) continue;
    const separados = separarPessoas(guardados.map(String));
    if (JSON.stringify(separados) !== JSON.stringify(guardados)) mudadas.push([JSON.stringify(separados), l.id]);
  }
  if (!mudadas.length) return;
  db.exec('BEGIN');
  try {
    for (const [designers, id] of mudadas) mudar.run(designers, id);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  console.log(`[producoes] os designers de ${mudadas.length} Produções foram separados por pessoa (#176)`);
}

/**
 * #282, uma vez só: o card de atração da sessão (o do IBMS, ligado a um filme) que ficou com o filme como atração ("ESPOSA
 * DE MENTIRINHA (2011)" no lugar da Sessão de Sábado) volta à atração de sempre (a do Roteiro ou a da claquete, que
 * reconhece a sessão pelo começo); o filme fica só como vínculo. O card da prévia (o card de filme) não muda. Nada vai ao
 * Trello.
 */
function atracaoDaSessaoNoLugarDoFilme(db) {
  db.exec('CREATE TABLE IF NOT EXISTS producoes_migracoes (nome TEXT PRIMARY KEY, em TEXT NOT NULL)');
  const nome = 'atracao-da-sessao-282';
  if (db.prepare('SELECT 1 FROM producoes_migracoes WHERE nome = ?').get(nome)) return;
  const linhas = db.prepare("SELECT id, atracao, filme_titulo FROM producoes WHERE card_de_filme = 0 AND atracao IS NOT NULL AND atracao <> '' AND filme_titulo IS NOT NULL").all();
  const semAno = (t) => nomeComparavel(String(t ?? '').replace(/\s*\(\d{4}\)\s*$/, ''));
  const voltar = db.prepare('UPDATE producoes SET atracao = NULL WHERE id = ?');
  let n = 0;
  for (const l of linhas) if (semAno(l.atracao) === semAno(l.filme_titulo)) n += Number(voltar.run(l.id).changes ?? 0);
  db.prepare('INSERT INTO producoes_migracoes (nome, em) VALUES (?, ?)').run(nome, new Date().toISOString());
  if (n) console.log(`[producoes] ${n} cards de sessão voltaram à atração da sessão; o filme ficou como vínculo (#282)`);
}

/**
 * #395, uma vez só: na dúvida entre a versão e uma arte com o mesmo nome ("HOJE"), o PROMeiro não muda nada; as dúvidas
 * desse tipo já gravadas saem (a `daVersao` do #387, dispensada ou não, e a forma do #377: uma opção só e sem `antes`).
 * As outras dúvidas do #347 ficam. Nada vai ao Trello.
 */
function semAsDuvidasDaVersao(db) {
  db.exec('CREATE TABLE IF NOT EXISTS producoes_migracoes (nome TEXT PRIMARY KEY, em TEXT NOT NULL)');
  const nome = 'duvidas-da-versao-395';
  if (db.prepare('SELECT 1 FROM producoes_migracoes WHERE nome = ?').get(nome)) return;
  const daVersao = (d) => !!d && (d.daVersao === true || (Array.isArray(d.opcoes) && d.opcoes.length === 1 && !d.antes));
  const mudar = db.prepare('UPDATE producoes SET artes_em_duvida = ? WHERE id = ?');
  let n = 0;
  for (const l of db.prepare("SELECT id, artes_em_duvida FROM producoes WHERE artes_em_duvida <> '[]'").all()) {
    let v;
    try {
      v = JSON.parse(l.artes_em_duvida);
    } catch {
      continue;
    }
    if (!Array.isArray(v) || !v.some(daVersao)) continue;
    mudar.run(JSON.stringify(v.filter((d) => !daVersao(d))), l.id);
    n++;
  }
  db.prepare('INSERT INTO producoes_migracoes (nome, em) VALUES (?, ?)').run(nome, new Date().toISOString());
  if (n) console.log(`[producoes] as dúvidas da versão saíram de ${n} Produções (#395)`);
}

/** A claquete que nomeia a sessão antes do filme, como a exibição ("SESSÃO DD/MM - TÍTULO"): a sessão é a atração (#312). */
const SESSAO_ANTES_DO_FILME = /\S\s+\d{1,2}\/\d{1,2}\s+-\s+\S/;

/** As etiquetas do card no Trello guardadas na Produção (#282), pelo nome; [] sem nenhuma ou ilegível. */
const etiquetasDaLinha = (l) => {
  try {
    const e = JSON.parse(l?.etiquetas_trello ?? '[]');
    return Array.isArray(e) ? e.map((x) => String(x ?? '').trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
};

/**
 * As marcas de cada arte que a Produção sem Roteiro guarda, até o Roteiro ser ligado: o fogo (#174, { chave: 2 | 3 }; a
 * BAIXA não é guardada) e o uso de IA (#548, { chave: 1 a 4 }; a sem IA não é guardada). `noNivel` é a regra do clique.
 */
const MARCAS_DA_ARTE = {
  fogo: { coluna: 'fogo_das_artes', vale: NIVEIS.fogo.marcada, noNivel: fogoNoNivel },
  ia: { coluna: 'ia_das_artes', vale: NIVEIS.ia.marcada, noNivel: usoDeIaNoNivel },
};

/** As marcas guardadas na Produção (`marca`: 'fogo' ou 'ia'); {} sem nenhuma ou ilegível. */
function marcasDaLinha(l, marca) {
  const { coluna, vale } = MARCAS_DA_ARTE[marca];
  try {
    const f = JSON.parse(l?.[coluna] ?? '{}');
    return f && typeof f === 'object' && !Array.isArray(f) ? Object.fromEntries(Object.entries(f).filter(([, n]) => vale(n))) : {};
  } catch {
    return {};
  }
}

/** O que não cabe no nome da arte (servidor/marcas-das-artes.mjs): { aParte, guardadas }, por chave. */
function marcasAParteDaLinha(l) {
  try {
    const m = JSON.parse(l?.marcas_a_parte ?? '{}') ?? {};
    return { aParte: m.aParte ?? {}, guardadas: m.guardadas ?? {} };
  } catch {
    return { aParte: {}, guardadas: {} };
  }
}

/** Os designers da arte guardados na Produção (#541): { chave da arte: [nomes] }; {} sem nenhum ou ilegível. */
function designersDasArtesDaLinha(l) {
  try {
    const d = JSON.parse(l?.designers_das_artes ?? '{}');
    if (!d || typeof d !== 'object' || Array.isArray(d)) return {};
    return Object.fromEntries(Object.entries(d).filter(([, v]) => Array.isArray(v) && v.length).map(([k, v]) => [k, v.map(String)]));
  } catch {
    return {};
  }
}

/** O designer da arte posto ou tirado no card aberto (#541): `campo` é a arte; `depois`, quem entrou; `antes`, quem saiu. */
const DO_DESIGNER_DA_ARTE = 'designer-da-arte';

/** As famílias de evento: o atrasado só não muda a Produção diante de um mais novo da mesma família. */
const DA_ETAPA = ['criada', 'etapa', 'arquivada', 'desarquivada'];
const DO_DESIGNER = ['designer-entrou', 'designer-saiu'];
const DA_ARTE = ['arte-marcada', 'arte-desmarcada'];
/** O fogo da arte mudado pela janela do After (#147): `campo` é a arte; antes e depois, o nível (1, 2 ou 3). A família
    é a mesma arte. */
const DO_FOGO = 'fogo';
/** O uso de IA da arte mudado (#548), como o fogo: `campo` é a arte; antes e depois, o nível (0 a 4). */
const DO_USO_DE_IA = 'ia';
/** O que o desfazer da janela do After (#147) olha: a etapa e os designers. */
const DO_DESFAZER = [...DA_ETAPA, ...DO_DESIGNER];

/** As artes apagadas e incluídas no card aberto (#160): `campo` é o item do checklist. */
const DAS_ARTES_DO_CARD = ['arte-apagada', 'arte-incluida'];

/** Uma lista guardada em JSON ([] quando não é). */
const lista = (json) => {
  try {
    const l = JSON.parse(json ?? '[]');
    return Array.isArray(l) ? l.map(String) : [];
  } catch {
    return [];
  }
};

/**
 * As artes da Produção (os itens do checklist) como valem agora (#160): as da coluna de artes da produção da arte e as
 * incluídas no card aberto, sem as apagadas nele (comparadas sem caixa, acento e pontuação).
 * @param l a linha do SQLite (artes, artes_novas, artes_apagadas)
 */
export function artesQueValem(l) {
  const apagadas = new Set(lista(l.artes_apagadas).map(chaveDeArte));
  const daColuna = artesDaColuna(l);
  const novas = lista(l.artes_novas).filter((a) => !daColuna.some((x) => chaveDeArte(x) === chaveDeArte(a)));
  return naOrdemPedida([...daColuna, ...novas].filter((a) => !apagadas.has(chaveDeArte(a))), lista(l.artes_ordem));
}

/**
 * As artes na ordem que o texto pediu (`artes_ordem`, as chaves: a arte dividida, os pedaços no lugar dela). A arte fora
 * da ordem pedida (a incluída depois, a renomeada) fica logo depois da que vinha antes dela.
 */
function naOrdemPedida(artes, ordem) {
  if (!ordem.length) return artes;
  const k = chaveDeArte;
  const lugar = new Map(ordem.map((c, i) => [c, i]));
  const out = artes.filter((a) => lugar.has(k(a))).sort((a, b) => lugar.get(k(a)) - lugar.get(k(b)));
  artes.forEach((a, i) => {
    if (lugar.has(k(a))) return;
    const antes = artes.slice(0, i).findLast((x) => out.includes(x));
    out.splice(antes === undefined ? 0 : out.indexOf(antes) + 1, 0, a);
  });
  return out;
}

/** As renomeadas (#255): { chave do item original: o nome de agora }; {} sem nenhuma ou ilegível. O nome vazio é o da
    apagada que deu o nome a outra arte (renomearNaProducao): fica fora da coluna. */
function renomeadasDa(l) {
  try {
    const r = JSON.parse(l?.artes_renomeadas ?? '{}');
    return r && typeof r === 'object' && !Array.isArray(r) ? r : {};
  } catch {
    return {};
  }
}

/** Os itens da coluna de artes da produção da arte com os nomes de agora (#255: os renomeados no checklist do card
    ou no texto do roteiro). */
export function artesDaColuna(l) {
  const r = renomeadasDa(l);
  return lista(l.artes)
    .map((a) => (typeof r[chaveDeArte(a)] === 'string' ? r[chaveDeArte(a)] : a))
    .filter(Boolean);
}

/** A lista guardada em JSON com o item (sem repetir pelo nome comparável) ou sem ele. */
function comOuSem(json, item, com) {
  let lista = [];
  try {
    lista = JSON.parse(json ?? '[]');
  } catch {
    lista = [];
  }
  const chave = nomeComparavel(item);
  const sem = (Array.isArray(lista) ? lista : []).filter((x) => nomeComparavel(String(x)) !== chave);
  return JSON.stringify(com ? [...sem, item] : sem);
}

const COLUNAS = ['claquete', 'praca', 'etapa', 'marcador', 'designers', 'artes', 'artes_quantidade', 'entrada_em', 'entrega_em', 'exibicao_em', 'card_id', 'roteiro_id', 'filme_id', 'filme_titulo', 'arquivada', 'prioridade', 'complexidade', 'etiquetas_trello', 'atualizada_em'];
/** As etiquetas do card (#282) que a linha do Teable traz (o status, que o n8n traz das etiquetas do card): sem nenhuma,
    ficam as que o PROMeiro já sabia (a posta pelo Pedido avulso). */
const ETIQUETAS_DA_LINHA = `etiquetas_trello = CASE WHEN excluded.etiquetas_trello = '[]' THEN producoes.etiquetas_trello ELSE excluded.etiquetas_trello END`;
/** As colunas que a releitura do Teable muda (a exibição, o Roteiro e o filme ficam se a linha não trouxer). */
const DA_RELEITURA = ['claquete', 'praca', 'etapa', 'marcador', 'designers', 'artes', 'artes_quantidade', 'entrada_em', 'entrega_em', 'card_id', 'arquivada', 'prioridade', 'complexidade'];
/** A prioridade e a complexidade como a Produção guarda ('' sem nada; a linha sem a coluna, null). */
const texto = (v) => (v === undefined || v === null ? null : String(v).trim());
/** As colunas da Produção (COLUNAS) de uma linha da produção da arte: a da carga e a da releitura. */
const colunasDa = (p, l, em) => ({ etiquetas_trello: JSON.stringify([...new Set((Array.isArray(l.status) ? l.status : []).map((x) => String(x ?? '').trim()).filter(Boolean))]), claquete: p.claquete, praca: p.praca, etapa: p.etapa, marcador: p.marcador, designers: JSON.stringify(p.designers), artes: JSON.stringify(p.artes), artes_quantidade: p.artesQuantidade, entrada_em: p.entradaEm, entrega_em: p.entregaEm, exibicao_em: p.exibicaoEm, card_id: p.cardId, roteiro_id: p.roteiroId, filme_id: p.filmeId, filme_titulo: p.filmeTitulo, arquivada: p.arquivada ? 1 : 0, prioridade: texto(l.prioridade), complexidade: texto(l.complexidade), atualizada_em: em });

/** A prioridade que vale (#247): a da produção da arte (só a ALTA; a MÉDIA é sem), ou o ajuste à mão enquanto ela não
    muda. */
const altaDaLinha = (l) => prioridadeQueVale(ehAlta(l.prioridade), lerAjuste(l.prioridade_a_mao));
/** As artes a produzir sem repetir (a conta da agenda, `artesDaProducao`); sem a lista, a quantidade da coluna. */
const artesAProduzir = (l) => artesDaProducao(artesQueValem(l).join(' | ')) ?? (lista(l.artes_apagadas).length || lista(l.artes_novas).length ? null : l.artes_quantidade) ?? null;

/** As etiquetas que são a própria etapa (não o marcador): a Produção diz a etapa, e elas seguem a etapa dela. */
const ETIQUETA_DA_ETAPA = /^\s*(PRODUZINDO|FINALIZADO)\s*$/i;

/**
 * O andamento de uma Produção (#352) na forma que a Fila, a Agenda e a revisão já leem (o `/api/andamento`, que antes
 * vinha só da produção da arte no Teable): a Produção do PROMeiro é o dado ao vivo. A etapa é a da Produção: as
 * etiquetas PRODUZINDO e FINALIZADO seguem a etapa (Produzindo leva a PRODUZINDO; Entregue fica com a FINALIZADO
 * que já tinha e é entregue); as outras etiquetas (em aprovação, caiu, aguardando material…) vão como estão. Os
 * designers, as datas e o nome do card são os da Produção; as artes, a conta da agenda (`artesDaProducao`), ausente
 * sem nenhuma (vale a do PROMeiro, como antes).
 * @param l a linha do SQLite
 * @returns { status, designers, entregue, entrega, entrada, claquete?, artes? }
 */
export function andamentoDaProducao(l) {
  const etiquetas = [...new Set(etiquetasDaLinha(l))];
  const daEtapa = (x) => ETIQUETA_DA_ETAPA.test(x);
  const produzindo = l.etapa === 'produzindo';
  const status = etiquetas.filter((x) => !daEtapa(x) || (produzindo && /PRODUZINDO/i.test(x)) || (l.etapa === 'entregue' && /FINALIZADO/i.test(x)));
  if (produzindo && !status.some((x) => /PRODUZINDO/i.test(x))) status.push('PRODUZINDO');
  const artes = artesDaProducao(artesQueValem(l).join(' | '));
  const claquete = String(l.claquete ?? '').trim();
  return {
    status,
    designers: JSON.parse(l.designers ?? '[]'),
    entregue: l.etapa === 'entregue',
    entrega: l.entrega_em ?? null,
    entrada: l.entrada_em ?? null,
    ...(claquete ? { claquete } : {}),
    ...(artes !== null ? { artes } : {}),
  };
}

/** O que as Pendências (#597) leem da Produção, com a atração do Roteiro ligado. */
const DAS_PENDENCIAS = `SELECT p.id, p.claquete, p.praca, p.etapa, p.card_id, p.prazo_em, p.entrega_em, p.atracao, p.filme_titulo, p.roteiro_id, r.meta AS roteiro_meta
  FROM producoes p LEFT JOIN roteiros r ON r.id = p.roteiro_id`;

/** O que o card da tela de produções (#109) lê da Produção, com a atração do Roteiro ligado. */
export const DA_TELA = `SELECT p.id, p.claquete, p.praca, p.etapa, p.complexidade, p.marcador, p.designers, p.artes, p.artes_marcadas, p.artes_novas, p.artes_apagadas, p.artes_renomeadas, p.artes_ordem, p.artes_quantidade, p.designers_das_artes, p.prioridade, p.prioridade_a_mao, p.entrada_em, p.criada_em, p.entrega_em, p.exibicao_em, p.prazo_em, p.atracao, p.card_id, p.fora_do_trello, p.filme_id, p.filme_titulo, p.card_de_filme, p.etiquetas_trello, r.meta AS roteiro_meta, p.roteiro_id,
  -- #571: o envio do Roteiro ligado: "herdado" é a revisão que ainda falta (o "falta revisar" do card)
  (SELECT e.estado FROM envios e WHERE e.roteiro_id = p.roteiro_id) AS envio_do_roteiro,
  -- o primeiro envio do card ou do Roteiro: as duas buscas separadas, cada uma no índice dela (com o OR, o SQLite lia os
  -- envios todos para cada Produção, e a tela de produções levava meio segundo só nisso)
  COALESCE((SELECT x.por_email FROM (SELECT e.por_email, e.em FROM envios e WHERE e.card_id = p.card_id UNION ALL SELECT e.por_email, e.em FROM envios e WHERE e.roteiro_id = p.roteiro_id) x ORDER BY x.em LIMIT 1),
    -- a Produção que nasceu de um Pedido avulso (#211): quem pediu (o +tipo deixa o SQLite ir pelo índice da Produção, não
    -- pelo do tipo, que lê os pedidos de todas)
    (SELECT ev.quem_id FROM eventos ev WHERE ev.producao_id = p.id AND +ev.tipo = 'pedido' AND ev.campo = 'criado' ORDER BY ev.quando LIMIT 1)) AS criada_por
  FROM producoes p LEFT JOIN roteiros r ON r.id = p.roteiro_id`;

/** O que a Pauta (#96) lê da Produção, com o Roteiro ligado. */
const DA_PAUTA = `SELECT p.id, p.claquete, p.praca, p.etapa, p.designers, p.artes, p.artes_marcadas, p.artes_novas, p.artes_apagadas, p.artes_renomeadas, p.artes_ordem, p.artes_quantidade, p.designers_das_artes, p.prioridade, p.prioridade_a_mao, p.entrada_em, p.entrega_em, p.atracao, p.filme_titulo, p.card_de_filme, p.roteiro_id, r.meta AS roteiro_meta,
  -- o Roteiro escrito no PROMeiro (#197): o da cópia ligada; sem ela (a anterior saiu no reenvio e a carga ainda
  -- não religou), o da cópia mais nova enviada ao card
  COALESCE(r.escrito_de, (SELECT r2.escrito_de FROM envios e2 JOIN roteiros r2 ON r2.id = e2.roteiro_id WHERE p.card_id IS NOT NULL AND e2.card_id = p.card_id AND r2.escrito_de IS NOT NULL ORDER BY e2.em DESC LIMIT 1)) AS escrito_de
  FROM producoes p LEFT JOIN roteiros r ON r.id = p.roteiro_id WHERE p.apagada IS NULL`;

/** O evento como a API mostra. */
const doEvento = (e) => ({ tipo: e.tipo, ...(e.campo ? { campo: e.campo } : {}), antes: e.antes ?? null, depois: e.depois ?? null, quem: e.quem_id ? { id: e.quem_id, nome: e.quem_nome ?? '' } : null, quando: e.quando, acao: e.trello_acao ?? null, ...(e.origem ? { origem: e.origem } : {}), ...(e.de_onde ? { deOnde: e.de_onde } : {}), ...(e.tipo_da_mudanca ? { tipoDaMudanca: e.tipo_da_mudanca } : {}), ...(e.desfaz ? { desfez: true } : {}), ...(e.app_do_trello ? { app: e.app_do_trello } : {}) });

/** As artes do checklist da Produção (#111, #113): os itens da coluna de artes, cada um uma vez e na ordem, e se já
    estão nas artes marcadas, comparados sem caixa, acento e pontuação. */
export function artesDoChecklist({ artes, artesMarcadas, etapa = null }) {
  const marcadas = new Set(artesMarcadas.map(chaveDeArte));
  // #255: o card Entregue conta como tudo pronto
  const tudo = etapa === 'entregue';
  const vistas = new Set();
  return artes.flatMap((a) => {
    const k = chaveDeArte(a);
    if (!k || vistas.has(k)) return [];
    vistas.add(k);
    return [{ nome: a.trim(), marcada: tudo || marcadas.has(k) }];
  });
}

/** As artes da Produção como a janela do After e a contagem da tela de produções mostram (#146): cada arte uma vez (a
    de vários tipos junta os itens dela, a regra de `artesDaProducao`), feita quando ela, ou todos os itens dela, estão
    nas artes marcadas. */
export function artesFeitas({ artes, artesMarcadas, etapa = null }) {
  const marcadas = new Set(artesMarcadas.map(chaveDeArte));
  // #255: o card Entregue conta como tudo pronto (os entregues de antes, sem as marcas, aparecem riscados)
  // a marca no nome da arte vale para todos os tipos dela, menos quando um item se chama assim (#608): aí, é só dele
  const naArte = (a) => marcadas.has(chaveDeArte(a.nome)) && !a.itens.some((i) => chaveDeArte(i) === chaveDeArte(a.nome));
  return artesAgrupadas(artes).map((a) => ({ ...a, feita: etapa === 'entregue' || naArte(a) || a.itens.every((i) => marcadas.has(chaveDeArte(i))) }));
}

/** Por quanto tempo o pedido avulso que chegou aparece como "novo" na Entrada (#211). */
const PEDIDO_NOVO_MS = 24 * 3_600_000;

/** Quantas Produções cada página da busca da tela de produções traz (#161). */
export const POR_PAGINA_DA_BUSCA = 30;
/** Quantos dias de entregas o prazo sugerido (#293) lê: os últimos meses, que dizem como a equipe trabalha agora. */
export const DIAS_DO_HISTORICO = 180;

/** A origem dos eventos feitos na tela de produções (#110). */
export const ORIGEM_PROMEIRO = 'PROMeiro';
/** De onde vem o evento da atração renomeada no cadastro. Fica na linha do tempo, mas ninguém mexeu no card: não conta
    como mudança dele (a marca "mudou" do Hoje, o desfazer do juntar cards). */
const DO_CADASTRO = 'cadastro';
/** A origem dos eventos do aviso do Padeiro (#139). */
export const ORIGEM_PADEIRO = 'Padeiro';
/** A origem dos eventos lidos do checklist do card no Trello (#255). */
export const ORIGEM_TRELLO = 'Trello';
/**
 * O estado do envio da cópia do reenvio (#347): a V2 ou a letra nova que ficou com o card do envio anterior, mas que a
 * revisão ainda não enviou. Está na Fila (pede a revisão), e o texto dela só chega ao card quando a revisão envia.
 */
export const ENVIO_HERDADO = 'herdado';
/** De onde vem a mudança de arte (#338): o texto do roteiro, a lista das artes (da revisão ou do card) ou o Trello. */
export const DE_ONDE = Object.freeze({ roteiro: 'roteiro', lista: 'lista', trello: 'trello' });

/** A letra e a versão do Roteiro ligado (#166), como o título mostra ("B", "V2", "B V2"): só quando não é o início
    (a A V1, o roteiro de antes sem letra e a Produção sem roteiro não levam nada). */
function comALetraEVersao(l) {
  let meta = null;
  try {
    meta = JSON.parse(l.roteiro_meta ?? 'null');
  } catch {
    // meta ilegível: sem letra nem versão
  }
  const marca = meta ? marcaDaLetraEVersao(letraEVersaoDoRoteiro(meta)) : '';
  return marca ? { letraEVersao: marca } : {};
}

/**
 * A Produção apagada que ainda conta como a linha da produção da arte (#297, #495): a apagada só no PROMeiro, pela
 * lixeira, conta (a linha ficou no Teable); a que sai do Trello ou do Teable, e a juntada a outro card, não. A mesma
 * regra no SQL (`apagada_conta`, servidor/producoes-locais.mjs) e no JS.
 * @param apagada o apagar guardado (o objeto ou o texto da coluna), ou null
 */
export function apagadaConta(apagada) {
  const a = typeof apagada === 'string' ? lerApagada(apagada) : apagada;
  return !a || (a.como !== 'juntada' && a.trello == null && a.teable == null);
}

/** O apagar do card aberto (#297) guardado na Produção, ou null. */
function lerApagada(texto) {
  if (!texto) return null;
  try {
    const a = JSON.parse(texto);
    return a && typeof a === 'object' ? a : null;
  } catch {
    return null;
  }
}
/** Como o card saiu do Trello (#297): 'apagado' ou 'arquivado'; null no Trello. */
const lerForaDoTrello = (texto) => {
  const como = lerApagada(texto)?.como;
  return como === 'apagado' || como === 'arquivado' || como === 'movido' ? como : null;
};

/** A Produção como a API mostra. */
const daLinha = (l) => ({
  id: l.id,
  claquete: l.claquete,
  praca: l.praca,
  etapa: l.etapa,
  marcador: l.marcador,
  designers: JSON.parse(l.designers),
  // as que valem (#160): sem as apagadas no card aberto, com as incluídas nele
  artes: artesQueValem(l),
  artesMarcadas: JSON.parse(l.artes_marcadas ?? '[]'),
  artesQuantidade: l.artes_quantidade ?? null,
  entradaEm: l.entrada_em ?? null,
  entregaEm: l.entrega_em ?? null,
  exibicaoEm: l.exibicao_em ?? null,
  cardId: l.card_id ?? null,
  teableRegistro: l.teable_registro ?? null,
  roteiroId: l.roteiro_id ?? null,
  filmeId: l.filme_id ?? null,
  filmeTitulo: l.filme_titulo ?? null,
  // #324: de onde veio o filme ('anexo', 'grade' ou null)
  filmePor: l.filme_por ?? null,
  // a regra "tem a etiqueta" das praças sem opção no Trello (#282): as etiquetas do card e o card da prévia
  etiquetasDoTrello: etiquetasDaLinha(l),
  daPrevia: !!l.card_de_filme,
  atracao: l.atracao ?? null,
  prazoEm: l.prazo_em ?? null,
  // a prioridade (#247): a da produção da arte (só a ALTA) e o ajuste à mão
  naLista: ehAlta(l.prioridade),
  prioridadeAMao: lerAjuste(l.prioridade_a_mao),
  // os caminhos ajustados à mão neste card (#249)
  caminhosAMao: lerAjusteDosCaminhos(l.caminhos_a_mao ?? null),
  // a Descrição do card (#253), em markdown
  descricao: l.descricao ?? '',
  // a apagada no card aberto (#297) não está mais na tela: para as rotas, é como a arquivada
  arquivada: !!l.arquivada || !!l.apagada,
  apagada: lerApagada(l.apagada),
  foraDoTrello: lerForaDoTrello(l.fora_do_trello),
  criadaEm: l.criada_em,
  atualizadaEm: l.atualizada_em,
});

/**
 * @param db o SQLite do PROMeiro
 * @returns vazia (nenhuma Produção guardada?), carregar (a carga inicial, uma por vez), contagem (por etapa, para
 *   conferir) e buscar (pelo card ou pelo registro do Teable)
 */
/**
 * @param db o SQLite
 * @param pessoasDoTrello () => os designers do cadastro com o id do membro do Trello ([{ nome, idNoTrello }], #408: quem
 *   fez a ação do Trello aparece com o nome do cadastro)
 * @param membroDoToken () => o id do membro do Trello dono do token (#399: a ação dele e a da automação aparecem como
 *   "automação do Trello", ou com quem fez de verdade); null enquanto não se sabe
 * @param comTrello () => o Trello está configurado (#582)? Sem ele, nenhuma Produção é "sem card": o card não existe
 */
export function criarProducoes(db, { marcarNoRoteiro = null, membroDoToken = () => null, pessoasDoTrello = () => [], comTrello = () => true } = {}) {
  criarTabelaDasProducoes(db);
  const q = {
    total: db.prepare('SELECT COUNT(*) AS n FROM producoes'),
    porEtapa: db.prepare('SELECT etapa, COUNT(*) AS n FROM producoes GROUP BY etapa'),
    contas: db.prepare(
      `SELECT SUM(CASE WHEN card_id IS NOT NULL THEN 1 ELSE 0 END) AS com_card, SUM(CASE WHEN roteiro_id IS NOT NULL THEN 1 ELSE 0 END) AS com_roteiro,
              SUM(CASE WHEN filme_id IS NOT NULL THEN 1 ELSE 0 END) AS com_filme FROM producoes`,
    ),
    existe: db.prepare('SELECT 1 FROM producoes WHERE teable_registro = ?'),
    gravar: db.prepare(
      `INSERT INTO producoes (id, teable_registro, criada_em, ${COLUNAS.join(', ')}) VALUES (?, ?, ?, ${COLUNAS.map(() => '?').join(', ')})
       ON CONFLICT (teable_registro) DO UPDATE SET ${COLUNAS.map((c) => (c === 'roteiro_id' ? 'roteiro_id = COALESCE(excluded.roteiro_id, producoes.roteiro_id)' : c === 'etiquetas_trello' ? ETIQUETAS_DA_LINHA : `${c} = excluded.${c}`)).join(', ')}`,
    ),
    // o envio liga o Roteiro ao card; o mais recente vale (o Roteiro reenviado para o mesmo card)
    envios: db.prepare(`SELECT e.card_id, e.roteiro_id, r.meta FROM envios e JOIN roteiros r ON r.id = e.roteiro_id WHERE e.card_id IS NOT NULL AND e.card_id <> '' ORDER BY e.em`),
    doCard: db.prepare('SELECT * FROM producoes WHERE card_id = ? ORDER BY entrada_em'),
    doRegistro: db.prepare('SELECT * FROM producoes WHERE teable_registro = ?'),
    doId: db.prepare('SELECT * FROM producoes WHERE id = ?'),
    // as artes de várias Produções numa leitura (as etiquetas automáticas da tela de produções, sem ler uma por uma)
    dosIds: db.prepare('SELECT * FROM producoes WHERE id IN (SELECT value FROM json_each(?))'),
    // as Produções com card no Trello (#199): a lista de claquetes do Montar a pauta diz de onde cada uma veio
    // a Pauta (#96): as que entraram desde a data (e as sem data de entrada)
    daPauta: db.prepare(`${DA_PAUTA} AND (p.entrada_em IS NULL OR p.entrada_em >= ?)`),
    // só as pedidas (o card aberto, a campanha), de qualquer data, na ordem da outra
    daPautaPorId: db.prepare(`${DA_PAUTA} AND p.id IN (SELECT value FROM json_each(?)) ORDER BY p.rowid`),
    // a carga adota a Produção que o aviso do Trello criou para o card (ainda sem o registro do Teable): não duplica
    adotar: db.prepare(
      `UPDATE producoes SET teable_registro = ? WHERE id = (SELECT id FROM producoes WHERE card_id = ? AND teable_registro IS NULL ORDER BY criada_em LIMIT 1)`,
    ),
    // a tela de produções (#109): as abertas (Entrada e Produzindo) e as entregues desde a data, sem as arquivadas, com
    // a atração do Roteiro ligado
    naTela: db.prepare(`${DA_TELA} WHERE p.arquivada = 0 AND p.apagada IS NULL AND (p.etapa IN ('entrada', 'produzindo') OR (p.etapa = 'entregue' AND p.entrega_em >= ?))`),
    // as Pendências (#597): as não arquivadas nem apagadas que entraram desde a data, de qualquer etapa
    dasPendencias: db.prepare(`${DAS_PENDENCIAS} WHERE p.arquivada = 0 AND p.apagada IS NULL AND p.etapa != 'arquivada' AND COALESCE(p.entrada_em, p.criada_em) >= ?`),
    umaDasPendencias: db.prepare(`${DAS_PENDENCIAS} WHERE p.id = ?`),
    // a lista do Padeiro (#138): as abertas (Entrada e Produzindo), sem as arquivadas, as mais novas primeiro, com o
    // Roteiro ligado (a atração, o redator e o editor)
    doPadeiro: db.prepare(
      `SELECT p.id, p.claquete, p.praca, p.etapa, p.designers, p.artes, p.artes_marcadas, p.artes_novas, p.artes_apagadas, p.artes_renomeadas, p.artes_ordem, p.atracao, p.entrada_em, p.card_id, p.filme_id, p.filme_titulo, r.meta AS roteiro_meta
       FROM producoes p LEFT JOIN roteiros r ON r.id = p.roteiro_id
       WHERE p.arquivada = 0 AND p.apagada IS NULL AND p.etapa IN ('entrada', 'produzindo') ORDER BY COALESCE(p.entrada_em, p.criada_em) DESC, p.criada_em DESC`,
    ),
    // o índice do buscar do Padeiro (#143): as que entraram desde a data, também as entregues e as arquivadas, as mais
    // novas primeiro, com o Roteiro ligado
    doIndice: db.prepare(
      `SELECT p.id, p.claquete, p.praca, p.etapa, p.designers, p.artes, p.artes_marcadas, p.artes_novas, p.artes_apagadas, p.artes_renomeadas, p.artes_ordem, p.atracao, p.entrada_em, p.card_id, p.filme_id, p.filme_titulo, p.arquivada, r.meta AS roteiro_meta
       FROM producoes p LEFT JOIN roteiros r ON r.id = p.roteiro_id
       WHERE p.apagada IS NULL AND COALESCE(p.entrada_em, p.criada_em) >= ? ORDER BY COALESCE(p.entrada_em, p.criada_em) DESC, p.criada_em DESC`,
    ),
    // o aviso do Padeiro (#139) pelo filme: a Produção mais recente dele, sem as arquivadas
    // editar o filme pela ficha (#216): o título novo do cadastro e o filme trocado da exibição chegam às Produções
    renomearFilme: db.prepare('UPDATE producoes SET filme_titulo = ?, atualizada_em = ? WHERE filme_id = ?'),
    trocarFilmeDoCard: db.prepare('UPDATE producoes SET filme_id = ?, filme_titulo = ?, atualizada_em = ? WHERE card_id = ?'),
    // #283: o filme do card (o vínculo que dá o pôster): o da Produção do card, de preferência a do card de filme
    filmeDoCard: db.prepare("SELECT filme_id, filme_titulo FROM producoes WHERE card_id = ? AND filme_id IS NOT NULL AND filme_id <> '' AND apagada IS NULL ORDER BY card_de_filme DESC, atualizada_em DESC LIMIT 1"),
    // #283: o vínculo do card de atração da sessão ao filme do card anexado (nunca o card de filme, que já é o filme)
    ligarOFilme: db.prepare('UPDATE producoes SET filme_id = ?, filme_titulo = ?, filme_por = ?, atualizada_em = ? WHERE id = ? AND card_de_filme = 0'),
    // #324: o anexo do filme tirado (ou a grade sem um filme só): o card fica sem filme e sem pôster
    desligarOFilme: db.prepare('UPDATE producoes SET filme_id = NULL, filme_titulo = NULL, filme_por = NULL, atualizada_em = ? WHERE id = ? AND card_de_filme = 0'),
    // #324: as artes do envio, guardadas e aplicadas
    guardarArtesDoEnvio: db.prepare('INSERT INTO artes_do_envio (card_id, artes, em) VALUES (?, ?, ?) ON CONFLICT (card_id) DO UPDATE SET artes = excluded.artes, em = excluded.em'),
    artesDoEnvio: db.prepare('SELECT artes FROM artes_do_envio WHERE card_id = ?'),
    tirarArtesDoEnvio: db.prepare('DELETE FROM artes_do_envio WHERE card_id = ? OR em < ?'),
    mudarArtesDoEnvio: db.prepare('UPDATE producoes SET artes = ?, artes_quantidade = ?, atualizada_em = ? WHERE id = ?'),
    daUltimaDoFilme: db.prepare('SELECT id FROM producoes WHERE filme_id = ? AND arquivada = 0 AND apagada IS NULL ORDER BY COALESCE(entrada_em, criada_em) DESC, criada_em DESC LIMIT 1'),
    // a busca da tela de produções (#161): o histórico todo, também os entregues antigos, sem as arquivadas, das mais
    // recentes (pela entrega ou, sem ela, pela entrada) para as mais antigas
    daBusca: db.prepare(`${DA_TELA} WHERE p.arquivada = 0 AND p.apagada IS NULL ORDER BY COALESCE(p.entrega_em, p.entrada_em, p.criada_em) DESC, p.criada_em DESC`),
    // o histórico do prazo sugerido (#293): as entregues dos últimos meses, com a entrega, a exibição e o que as faz
    // parecidas (a praça, a complexidade e as artes)
    historicoDoPrazo: db.prepare(
      `SELECT p.praca, p.complexidade, p.claquete, p.exibicao_em, p.entrada_em, p.criada_em, p.entrega_em, p.artes, p.artes_novas, p.artes_apagadas, p.artes_renomeadas, p.artes_ordem, p.artes_quantidade
       FROM producoes p WHERE p.etapa = 'entregue' AND p.entrega_em IS NOT NULL AND p.entrega_em >= ? AND p.apagada IS NULL`,
    ),
    // a Produção mudada na tela (#110), para a tela mostrar sem reler tudo
    umaNaTela: db.prepare(`${DA_TELA} WHERE p.id = ? AND p.arquivada = 0 AND p.apagada IS NULL`),
    // a Agenda da Fila: só as datas de todas, para escolher as do período antes de montar os cards
    daAgenda: db.prepare(`SELECT id, claquete, etapa, roteiro_id, exibicao_em, entrada_em, criada_em, entrega_em, prazo_em FROM producoes WHERE arquivada = 0 AND apagada IS NULL AND etapa <> 'arquivada'`),
    variasNaTela: db.prepare(`${DA_TELA} WHERE p.id IN (SELECT value FROM json_each(?)) AND p.arquivada = 0 AND p.apagada IS NULL`),
    // a Produção da campanha (#180): como o card da tela, também a arquivada (que continua na campanha)
    umaDaCampanha: db.prepare(`${DA_TELA.replace('r.meta AS roteiro_meta', 'r.meta AS roteiro_meta, p.arquivada, p.criada_em')} WHERE p.id = ? AND p.apagada IS NULL`),
    // a API das Produções (#185): as que podem ter estado no período (com a margem), sem as arquivadas; a regra exata
    // sai da linha do tempo (servidor/api-das-producoes.mjs)
    daApi: db.prepare(
      `SELECT id FROM producoes WHERE arquivada = 0 AND apagada IS NULL AND etapa <> 'arquivada' AND COALESCE(entrada_em, criada_em) < ?
       AND (etapa <> 'entregue' OR entrega_em IS NULL OR entrega_em >= ?)`,
    ),
    // a correção de grafia (#116): todas as Produções, para contar as de cada atração
    paraContar: db.prepare('SELECT p.claquete, r.meta AS roteiro_meta FROM producoes p LEFT JOIN roteiros r ON r.id = p.roteiro_id'),
    /* ---------- os eventos (#87) ---------- */
    eventosDe: db.prepare('SELECT * FROM eventos WHERE producao_id = ? ORDER BY quando, anotado_em'),
    // as artes incluídas desde um instante, nas Produções não arquivadas (#270: as alterações pedidas viram aviso)
    incluidasDesde: db.prepare(
      "SELECT e.id, e.producao_id, e.depois, e.quem_id, e.quem_nome, e.quando FROM eventos e JOIN producoes p ON p.id = e.producao_id WHERE e.tipo = 'arte-incluida' AND e.quando >= ? AND e.desfaz IS NULL AND p.arquivada = 0 AND p.apagada IS NULL ORDER BY e.quando, e.anotado_em",
    ),
    // as versões novas do roteiro desde um instante, nas Produções não arquivadas (#572: a V2 aprovada vira aviso)
    versoesDesde: db.prepare(
      "SELECT e.id, e.producao_id, e.campo, e.depois, e.quem_id, e.quem_nome, e.quando FROM eventos e JOIN producoes p ON p.id = e.producao_id WHERE e.tipo = 'versao-do-roteiro' AND e.quando >= ? AND e.desfaz IS NULL AND p.arquivada = 0 AND p.apagada IS NULL ORDER BY e.quando, e.anotado_em",
    ),
    // as mudanças do card depois de um instante (#271, a marca "mudou" do Hoje), pelo instante em que o PROMeiro soube
    // a marca "mudou" do Hoje (#271): a complexidade e o uso de IA acertados depois da entrega não chamam ninguém
    mudancasDepoisDe: db.prepare(
      `SELECT * FROM eventos e WHERE producao_id = ? AND anotado_em > ? AND de_onde IS NOT ?
        AND NOT (tipo IN ('fogo', 'ia') AND EXISTS (SELECT 1 FROM producoes p WHERE p.id = e.producao_id AND p.etapa = 'entregue' AND e.quando >= p.entrega_em))
       ORDER BY anotado_em`,
    ),
    temAcao: db.prepare('SELECT 1 FROM eventos WHERE trello_acao = ?'),
    // o card pode ter mais de uma Produção (linhas repetidas na produção da arte): vale a mais recente
    daUltimaDoCard: db.prepare('SELECT id FROM producoes WHERE card_id = ? ORDER BY COALESCE(entrada_em, criada_em) DESC, criada_em DESC LIMIT 1'),
    // as mesmas, de muitos cards ou Roteiros numa leitura: a primeira de cada um é a mais recente
    dosCardsJuntos: db.prepare('SELECT * FROM producoes WHERE card_id IN (SELECT value FROM json_each(?)) ORDER BY COALESCE(entrada_em, criada_em) DESC, criada_em DESC'),
    dosRoteirosJuntos: db.prepare('SELECT * FROM producoes WHERE roteiro_id IN (SELECT value FROM json_each(?)) ORDER BY COALESCE(entrada_em, criada_em) DESC, criada_em DESC'),
    // o ciclo do roteiro (#102): a Produção mais recente ligada ao Roteiro (o envio liga pelo card; a carga, pelo Roteiro)
    // os caminhos do roteiro aberto (#228): as Produções ligadas ao Roteiro, fora as arquivadas
    ajustarPrioridade: db.prepare('UPDATE producoes SET prioridade_a_mao = ? WHERE id = ?'),
    todasDoRoteiro: db.prepare('SELECT id, praca FROM producoes WHERE roteiro_id = ? AND arquivada = 0 AND apagada IS NULL ORDER BY praca, id'),
    daUltimaDoRoteiro: db.prepare('SELECT * FROM producoes WHERE roteiro_id = ? ORDER BY COALESCE(entrada_em, criada_em) DESC, criada_em DESC LIMIT 1'),
    // o último evento da mesma família (a etapa; o mesmo designer ou a mesma arte; o mesmo campo)
    ultimoDaEtapa: db.prepare(`SELECT MAX(quando) AS quando FROM eventos WHERE producao_id = ? AND tipo IN (${DA_ETAPA.map(() => '?').join(', ')})`),
    ultimoDoItem: db.prepare('SELECT MAX(quando) AS quando FROM eventos WHERE producao_id = ? AND tipo IN (?, ?) AND COALESCE(depois, antes) = ?'),
    ultimoDoCampo: db.prepare("SELECT MAX(quando) AS quando FROM eventos WHERE producao_id = ? AND tipo = 'campo' AND campo = ?"),
    ultimoDaMarca: db.prepare('SELECT MAX(quando) AS quando FROM eventos WHERE producao_id = ? AND tipo = ? AND campo = ?'),
    // o evento mais novo de todos: a recuperação lê o quadro desde ele
    ultimoDeTodos: db.prepare('SELECT MAX(quando) AS quando FROM eventos'),
    daProducao: db.prepare('SELECT designers, artes, artes_marcadas, artes_novas, artes_apagadas, artes_renomeadas, artes_ordem, checklist_visto, designers_das_artes FROM producoes WHERE id = ?'),
    // #255: as artes renomeadas (o checklist do card ou o texto do roteiro) e o checklist do card como estava na última leitura
    mudarRenomeadas: db.prepare('UPDATE producoes SET artes_renomeadas = ?, artes_novas = ?, artes_marcadas = ?, atualizada_em = ? WHERE id = ?'),
    mudarChecklistVisto: db.prepare('UPDATE producoes SET checklist_visto = ? WHERE id = ?'),
    textoDaProducao: db.prepare('SELECT p.texto_visto, r.meta, r.doc, r.atualizado_em, r.revisado_email, r.revisado_nome, r.dono_email, r.dono_nome, (SELECT e.estado FROM envios e WHERE e.roteiro_id = r.id) AS envio_estado FROM producoes p JOIN roteiros r ON r.id = p.roteiro_id WHERE p.id = ?'),
    mudarTextoVisto: db.prepare('UPDATE producoes SET texto_visto = ? WHERE id = ?'),
    paraOChecklist: db.prepare("SELECT id FROM producoes WHERE ((card_id IS NOT NULL AND card_id <> '') OR roteiro_id IS NOT NULL) AND arquivada = 0 AND apagada IS NULL AND card_de_filme = 0 AND (etapa IN ('entrada', 'produzindo') OR (etapa = 'entregue' AND entrega_em >= ?)) ORDER BY atualizada_em DESC"),
    anotarComOrigem: db.prepare(
      `INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, origem, anotado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ),
    // a mudança de arte (#338): com de onde veio e o tipo
    marcarOApp: db.prepare('UPDATE eventos SET app_do_trello = ? WHERE id = ?'),
    anotarAMudanca: db.prepare(
      `INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, origem, de_onde, tipo_da_mudanca, desfaz, anotado_em) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ),
    // #347: a arte apontada no card ("qual arte é esta?"), para o desfazer marcar o evento que ele desfaz
    ultimaApontada: db.prepare("SELECT id FROM eventos WHERE producao_id = ? AND tipo = 'arte-renomeada' AND de_onde = 'lista' AND antes = ? AND depois = ? AND desfaz IS NULL ORDER BY quando DESC, anotado_em DESC LIMIT 1"),
    mudarArtesEmDuvida: db.prepare('UPDATE producoes SET artes_em_duvida = ? WHERE id = ?'),
    marcarApontada: db.prepare("UPDATE eventos SET campo = 'apontou' WHERE id = ?"),
    mudarOrigens: db.prepare('UPDATE producoes SET artes_origem = ? WHERE id = ?'),
    mudarOrdem: db.prepare('UPDATE producoes SET artes_ordem = ? WHERE id = ?'),
    // os nomes que as artes do card já tiveram e a hora da última mudança de cada uma (#338)
    // #399: com o quem_id, a origem e o app, para a autoria do Trello
    nomesDasArtes: db.prepare("SELECT tipo, campo, antes, depois, quando, de_onde, quem_id, quem_nome, origem, app_do_trello FROM eventos WHERE producao_id = ? AND tipo IN ('arte-renomeada', 'arte-incluida') AND desfaz IS NULL ORDER BY quando, anotado_em"),
    // #605: quem incluiu cada item pelo PROMeiro, seguindo os nomes (também os do desfazer)
    quemIncluiu: db.prepare("SELECT tipo, antes, depois, quem_id, origem, desfaz FROM eventos WHERE producao_id = ? AND tipo IN ('arte-renomeada', 'arte-incluida') ORDER BY quando, anotado_em"),
    // o Teable acompanhou (#338): a coluna das artes passa a ser a lista de agora, sem as renomeadas e as incluídas
    artesAcompanhadas: db.prepare("UPDATE producoes SET artes = ?, artes_quantidade = ?, artes_renomeadas = '{}', artes_novas = ?, atualizada_em = ? WHERE id = ?"),
    // as Produções do Roteiro (#338: a edição do texto chega na hora) e o reenvio que passa o Roteiro para a cópia nova
    idsDoRoteiro: db.prepare('SELECT id FROM producoes WHERE roteiro_id = ? AND arquivada = 0 AND apagada IS NULL'),
    passarORoteiro: db.prepare('UPDATE producoes SET roteiro_id = ?, atualizada_em = ? WHERE roteiro_id = ?'),
    passarORoteiroDaProducao: db.prepare('UPDATE producoes SET roteiro_id = ?, atualizada_em = ? WHERE id = ? AND roteiro_id = ?'),
    mudarFogos: db.prepare('UPDATE producoes SET fogo_das_artes = ?, atualizada_em = ? WHERE id = ?'),
    mudarIas: db.prepare('UPDATE producoes SET ia_das_artes = ?, atualizada_em = ? WHERE id = ?'),
    comFogoParaPassar: db.prepare("SELECT id FROM producoes WHERE roteiro_id IS NOT NULL AND (fogo_das_artes <> '{}' OR ia_das_artes <> '{}')"),
    mudarArtesDoCard: db.prepare('UPDATE producoes SET artes_novas = ?, artes_apagadas = ?, atualizada_em = ? WHERE id = ?'),
    mudarAtracao: db.prepare('UPDATE producoes SET atracao = ?, atualizada_em = ? WHERE id = ?'),
    mudarPrazo: db.prepare('UPDATE producoes SET prazo_em = ?, atualizada_em = ? WHERE id = ?'),
    mudarCaminhos: db.prepare('UPDATE producoes SET caminhos_a_mao = ?, atualizada_em = ? WHERE id = ?'),
    mudarDescricao: db.prepare('UPDATE producoes SET descricao = ?, atualizada_em = ? WHERE id = ?'),
    // #441: o filme escolhido à mão no card aberto (o do banco, com o id, ou o digitado, só o título); null tira
    mudarFilmeAMao: db.prepare('UPDATE producoes SET filme_id = ?, filme_titulo = ?, filme_por = ?, atualizada_em = ? WHERE id = ? AND card_de_filme = 0'),
    // o desfazer do apagar (#160): o último "arte-apagada" do item, que o evento da volta marca como desfeito
    ultimaApagada: db.prepare("SELECT id FROM eventos WHERE producao_id = ? AND tipo = 'arte-apagada' AND antes = ? ORDER BY quando DESC, anotado_em DESC LIMIT 1"),
    roteiroDaProducao: db.prepare('SELECT r.meta, r.doc, r.criado_em, r.n_artes FROM producoes p JOIN roteiros r ON r.id = p.roteiro_id WHERE p.id = ?'),
    mudarDesigners: db.prepare('UPDATE producoes SET designers = ?, atualizada_em = ? WHERE id = ?'),
    mudarMarcasAParte: db.prepare('UPDATE producoes SET marcas_a_parte = ?, atualizada_em = ? WHERE id = ?'),
    levarAsMarcas: db.prepare('UPDATE producoes SET artes_marcadas = ?, artes_origem = ?, designers_das_artes = ?, artes_apagadas = ?, artes_renomeadas = ?, marcas_a_parte = ? WHERE id = ?'),
    mudarDesignersDasArtes: db.prepare('UPDATE producoes SET designers_das_artes = ?, atualizada_em = ? WHERE id = ?'),
    mudarArtesMarcadas: db.prepare('UPDATE producoes SET artes_marcadas = ?, atualizada_em = ? WHERE id = ?'),
    mudarPraca: db.prepare('UPDATE producoes SET praca = ?, atualizada_em = ? WHERE id = ?'),
    // #354: a Produção já tem o "criada" (o envio ou o aviso do card): o outro só confirma
    temCriada: db.prepare("SELECT 1 FROM eventos WHERE producao_id = ? AND tipo = 'criada' LIMIT 1"),
    criarDoAviso: db.prepare(
      `INSERT INTO producoes (id, claquete, praca, etapa, card_id, entrada_em, arquivada, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    ),
    anotar: db.prepare(
      `INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, trello_acao, anotado_em, app_do_trello) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (trello_acao) DO NOTHING`,
    ),
    mudarEtapa: db.prepare(
      `UPDATE producoes SET etapa = ?, arquivada = ?, entrega_em = CASE WHEN ? = 'entregue' AND entrega_em IS NULL THEN ? ELSE entrega_em END, atualizada_em = ? WHERE id = ?`,
    ),
    // a entrega feita na tela (#111) é a de agora, também a de novo depois de voltar para a Entrada
    entregueAgora: db.prepare('UPDATE producoes SET entrega_em = ? WHERE id = ?'),
    /* ---------- a releitura do Teable ---------- */
    // a Produção relida: o que o Teable diz vale; a exibição, o Roteiro e o filme só mudam se a linha trouxer
    relida: db.prepare(
      `INSERT INTO producoes (id, teable_registro, criada_em, ${COLUNAS.join(', ')}) VALUES (?, ?, ?, ${COLUNAS.map(() => '?').join(', ')})
       ON CONFLICT (teable_registro) DO UPDATE SET ${[...DA_RELEITURA.map((c) => `${c} = excluded.${c}`), ...['roteiro_id', 'exibicao_em', 'filme_id', 'filme_titulo'].map((c) => `${c} = COALESCE(excluded.${c}, producoes.${c})`), ETIQUETAS_DA_LINHA, 'atualizada_em = excluded.atualizada_em'].join(', ')}`,
    ),
    // o que foi feito na tela de produções (#110): quem é o e-mail e o nome do designer, sem ação do Trello
    anotarDoPROMeiro: db.prepare(
      `INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, origem, desfaz, anotado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ),
    // a atração que mudou de nome no cadastro
    anotarDoCadastro: db.prepare(
      `INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, origem, de_onde, anotado_em) VALUES (?, ?, 'campo', 'atracao', ?, ?, ?, ?, ?, ?, '${DO_CADASTRO}', ?)`,
    ),
    comAAtracao: db.prepare('SELECT p.id, p.claquete, p.atracao, p.filme_titulo, p.roteiro_id, r.meta AS roteiro_meta FROM producoes p LEFT JOIN roteiros r ON r.id = p.roteiro_id WHERE p.apagada IS NULL'),
    // o desfazer (#112): o último evento da etapa da Produção (de onde vier), as mudanças feitas junto com ele (o mesmo
    // instante e a mesma pessoa) e o instante do último evento do PROMeiro
    ultimaDaEtapa: db.prepare(`SELECT * FROM eventos WHERE producao_id = ? AND tipo IN (${DA_ETAPA.map(() => '?').join(', ')}) ORDER BY quando DESC, anotado_em DESC LIMIT 1`),
    juntoCom: db.prepare('SELECT * FROM eventos WHERE producao_id = ? AND origem = ? AND quem_id = ? AND quando = ? ORDER BY anotado_em'),
    ultimoDoPROMeiro: db.prepare('SELECT MAX(quando) AS quando FROM eventos WHERE producao_id = ? AND origem = ?'),
    // o que o Padeiro fez (#139, #146, #147): com o identificador da ação
    anotarDoPadeiro: db.prepare(
      `INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, origem, desfaz, acao_do_padeiro, anotado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ),
    // o desfazer da janela do After (#147): o último evento da etapa ou dos designers, de onde vier, e os da mesma ação
    ultimoDoDesfazer: db.prepare(`SELECT * FROM eventos WHERE producao_id = ? AND tipo IN (${DO_DESFAZER.map(() => '?').join(', ')}) ORDER BY quando DESC, anotado_em DESC LIMIT 1`),
    daAcao: db.prepare(`SELECT * FROM eventos WHERE producao_id = ? AND quem_id = ? AND acao_do_padeiro = ? AND tipo IN (${DO_DESFAZER.map(() => '?').join(', ')})`),
    // a janela do After (#146): a meta do Roteiro ligado (a complexidade das artes) e quem marcou cada arte, e quando
    metaDoRoteiro: db.prepare('SELECT meta FROM roteiros WHERE id = ?'),
    // #255: as artes que a entrega pela janela do After marcou (o desfazer devolve)
    marcasDaAcao: db.prepare("SELECT depois FROM eventos WHERE producao_id = ? AND quem_id = ? AND acao_do_padeiro = ? AND tipo = 'arte-marcada' ORDER BY anotado_em"),
    // o +tipo: pelo índice da Produção, não pelo do tipo, que lê as artes marcadas de todas
    marcadasDe: db.prepare("SELECT * FROM eventos WHERE producao_id = ? AND +tipo = 'arte-marcada' ORDER BY quando, anotado_em"),
    /* ---------- os cards de filme (#239) ---------- */
    // #365: a Produção comum cujo card ganhou a etiqueta dos Filmes vira card de filme
    virarCardDeFilme: db.prepare('UPDATE producoes SET card_de_filme = 1, atualizada_em = ? WHERE id = ? AND card_de_filme = 0 AND teable_registro IS NULL'),
    // #366: o prazo posto à mão no PROMeiro (o último "campo mudado: prazo") e a Produção do Pedido avulso
    ultimoPrazoAMao: db.prepare("SELECT depois FROM eventos WHERE producao_id = ? AND tipo = 'campo' AND campo = 'prazo' ORDER BY quando DESC, anotado_em DESC LIMIT 1"),
    temPedido: db.prepare("SELECT 1 FROM eventos WHERE producao_id = ? AND tipo = 'pedido' LIMIT 1"),
    tirarPrazoDoDue: db.prepare('UPDATE producoes SET prazo_em = NULL, atualizada_em = ? WHERE id = ?'),
    criarDoCardDeFilme: db.prepare(
      `INSERT INTO producoes (id, claquete, praca, etapa, marcador, designers, artes, artes_marcadas, entrada_em, entrega_em, exibicao_em, card_id, filme_id, filme_titulo, arquivada, prioridade, etiquetas_trello, card_de_filme, criada_em, atualizada_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    ),
    // o que o card diz e que não vira evento: o nome, a praça, as artes do checklist, o filme, a exibição, a prioridade
    // e as etiquetas (#282); o card de vários filmes (#283) perde o filme guardado
    mudarDoCardDeFilme: db.prepare(
      `UPDATE producoes SET claquete = ?, praca = ?, marcador = ?, artes = ?, filme_id = CASE WHEN ? THEN NULL ELSE COALESCE(?, filme_id) END, filme_titulo = CASE WHEN ? THEN NULL ELSE COALESCE(?, filme_titulo) END, exibicao_em = COALESCE(?, exibicao_em), prioridade = ?, etiquetas_trello = ?, atualizada_em = ? WHERE id = ?`,
    ),
    // as Produções dos cards de filme que o PROMeiro mantém e que podem ter saído da lista dos filmes: as abertas e as
    // entregues há pouco (as que a tela ainda mostra)
    cardsDeFilmeAbertos: db.prepare(
      `SELECT card_id FROM producoes WHERE card_de_filme = 1 AND teable_registro IS NULL AND card_id IS NOT NULL AND arquivada = 0 AND apagada IS NULL
       AND (etapa IN ('entrada', 'produzindo') OR (etapa = 'entregue' AND (entrega_em IS NULL OR entrega_em >= ?)))`,
    ),
    /* ---------- os designers do envio (#282) ---------- */
    guardarDesignersDoEnvio: db.prepare('INSERT INTO designers_do_envio (card_id, nomes, em) VALUES (?, ?, ?) ON CONFLICT (card_id) DO UPDATE SET nomes = excluded.nomes, em = excluded.em'),
    designersDoEnvio: db.prepare('SELECT card_id, nomes, em FROM designers_do_envio'),
    tirarDesignersDoEnvio: db.prepare('DELETE FROM designers_do_envio WHERE card_id = ?'),
    /* ---------- o Pedido avulso (#211) ---------- */
    // a Produção que nasce do pedido: na Entrada, com as artes, a atração, o prazo e o card (e a linha do Teable)
    criarDoPedido: db.prepare(
      `INSERT INTO producoes (id, claquete, praca, etapa, artes, artes_quantidade, entrada_em, card_id, teable_registro, atracao, prazo_em, etiquetas_trello, arquivada, criada_em, atualizada_em)
       VALUES (?, ?, ?, 'entrada', ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    ),
    apagarDoPedido: db.prepare('DELETE FROM producoes WHERE id = ?'),
    // #426, #584: a Produção que nasce sem card (a aprovação do escrito, o Enviar do roteiro de fora sem o Trello)
    criarSemCard: db.prepare(
      `INSERT INTO producoes (id, claquete, praca, etapa, artes, artes_quantidade, entrada_em, exibicao_em, card_id, roteiro_id, atracao, texto_visto, arquivada, criada_em, atualizada_em)
       VALUES (?, ?, ?, 'entrada', ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    ),
    /* ---------- apagar no card aberto e o card fora do Trello (#297) ---------- */
    mudarApagada: db.prepare('UPDATE producoes SET apagada = ? WHERE id = ?'),
    /* ---------- juntar cards (#495): o desfazer confere se a Produção mudou depois ---------- */
    // as etiquetas automáticas (as que o próprio PROMeiro acerta depois de toda mudança, sem autor) não contam
    eventosDepois: db.prepare("SELECT COUNT(*) AS n FROM eventos WHERE producao_id = ? AND anotado_em > ? AND NOT (tipo = 'etiqueta' AND COALESCE(quem_id, '') = '') AND de_onde IS NOT ?"),
    apagadasCom: db.prepare("SELECT id, apagada FROM producoes WHERE apagada IS NOT NULL AND apagada LIKE '%\"' || ? || '\"%'"),
    apagadasDesde: db.prepare("SELECT id, card_id, apagada FROM producoes WHERE apagada IS NOT NULL AND json_extract(apagada, '$.em') >= ?"),
    saidaDoTrello: db.prepare('SELECT fora_do_trello FROM producoes WHERE id = ?'),
    mudarForaDoTrello: db.prepare('UPDATE producoes SET fora_do_trello = ? WHERE id = ?'),
    /* ---------- o aviso do Trello em dia (#322) ---------- */
    // o último evento da família, inteiro: o aviso que só repete o estado dela (o espelho do que o PROMeiro fez) não entra
    ultimoDaEtapaInteiro: db.prepare(`SELECT tipo, campo, antes, depois, quando FROM eventos WHERE producao_id = ? AND tipo IN (${DA_ETAPA.map(() => '?').join(', ')}) ORDER BY quando DESC, anotado_em DESC LIMIT 1`),
    ultimoDoItemInteiro: db.prepare('SELECT tipo, campo, antes, depois, quando FROM eventos WHERE producao_id = ? AND tipo IN (?, ?) AND COALESCE(depois, antes) = ? ORDER BY quando DESC, anotado_em DESC LIMIT 1'),
    ultimoDoCampoInteiro: db.prepare("SELECT tipo, campo, antes, depois, quando FROM eventos WHERE producao_id = ? AND tipo = 'campo' AND campo = ? ORDER BY quando DESC, anotado_em DESC LIMIT 1"),
    ultimoDaEtiquetaInteiro: db.prepare("SELECT tipo, campo, antes, depois, quando FROM eventos WHERE producao_id = ? AND tipo = 'etiqueta' AND campo = ? ORDER BY quando DESC, anotado_em DESC LIMIT 1"),
    doCardDoAviso: db.prepare('SELECT etapa, marcador, praca, designers, etiquetas_trello, prazo_em, fora_do_trello, apagada FROM producoes WHERE id = ?'),
    // #325: o eco do que o PROMeiro (ou o Padeiro) escreveu no Trello: o mesmo evento gravado por ele perto da hora da ação
    ecoDoPROMeiro: db.prepare(
      `SELECT 1 FROM eventos WHERE producao_id = ? AND origem IN (?, ?) AND tipo = ? AND COALESCE(campo, '') = ? AND depois IS ? AND COALESCE(depois, antes, '') = ? AND quando BETWEEN ? AND ? LIMIT 1`,
    ),
    etiquetasDoPROMeiro: db.prepare("SELECT campo, depois FROM eventos WHERE producao_id = ? AND origem IN (?, ?) AND tipo = 'etiqueta' AND quando BETWEEN ? AND ?"),
    mudarEtiquetas: db.prepare('UPDATE producoes SET etiquetas_trello = ?, atualizada_em = ? WHERE id = ?'),
    mudarMarcador: db.prepare('UPDATE producoes SET marcador = ?, atualizada_em = ? WHERE id = ?'),
    mudarClaquete: db.prepare('UPDATE producoes SET claquete = ?, atualizada_em = ? WHERE id = ?'),
    mudarPrioridade: db.prepare('UPDATE producoes SET prioridade = ?, atualizada_em = ? WHERE id = ?'),
    mudarComplexidade: db.prepare('UPDATE producoes SET complexidade = ?, atualizada_em = ? WHERE id = ?'),
    // o Roteiro enviado para o card (o envio mais recente), para a Produção que o aviso criou
    envioDoCard: db.prepare('SELECT e.roteiro_id, r.meta FROM envios e JOIN roteiros r ON r.id = e.roteiro_id WHERE e.card_id = ? ORDER BY e.em DESC LIMIT 1'),
    ligarORoteiro: db.prepare('UPDATE producoes SET roteiro_id = ?, exibicao_em = COALESCE(exibicao_em, ?), atualizada_em = ? WHERE id = ? AND roteiro_id IS NULL'),
    // o último evento do pedido na Produção: o "novo" da Entrada (#211)
    ultimoPedido: db.prepare("SELECT campo, quando FROM eventos WHERE producao_id = ? AND +tipo = 'pedido' ORDER BY quando DESC, anotado_em DESC LIMIT 1"),
    // as Produções que a sugestão do pedido lê: as não arquivadas que entraram desde a data, as que ainda vão ao ar e as abertas
    paraOPedido: db.prepare(`${DA_TELA} WHERE p.arquivada = 0 AND p.apagada IS NULL AND (COALESCE(p.entrada_em, p.criada_em) >= ? OR p.exibicao_em >= ? OR p.etapa IN ('entrada', 'produzindo'))`),
    anotarDoTeable: db.prepare(
      `INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, chave, anotado_em) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?)
       ON CONFLICT DO NOTHING`,
    ),
  };

  /** card → { id, exibicao }: o Roteiro guardado que foi enviado para o card, e a data de exibição dele. */
  function roteirosDosCards() {
    const porCard = new Map();
    for (const e of q.envios.all()) {
      let exibicao = null;
      try {
        exibicao = String(JSON.parse(e.meta)?.dataExibicao ?? '').trim() || null;
      } catch {
        // meta ilegível: o Roteiro liga, sem a data
      }
      porCard.set(e.card_id, { id: e.roteiro_id, exibicao });
    }
    return porCard;
  }

  let emCurso = null;
  let ultima = null;

  /**
   * A carga inicial (ou de novo): lê a produção da arte inteira e as exibições dos cards, e grava uma Produção por
   * linha numa transação só. Uma carga por vez: quem pede durante uma recebe o resultado dela.
   * @param trello o módulo de agora (producaoInteira, exibicoesDosCards)
   * @param pracas as praças da configuração de agora
   * @returns { em, linhas, novas, atualizadas } ou null sem a produção da arte configurada; lança com o Teable fora
   */
  function carregar(trello, pracas) {
    emCurso ??= (async () => {
      const linhas = await trello?.producaoInteira?.();
      if (!linhas) return null;
      // as exibições só completam (a data e o filme dos cards de filme): sem elas, a carga segue
      const exibicoes = await Promise.resolve(trello.exibicoesDosCards?.())
        .catch((e) => console.warn(`[producoes] não li as exibições: ${e instanceof Error ? e.message : e}`))
        .then((m) => m ?? new Map());
      const roteiros = roteirosDosCards();
      const em = new Date().toISOString();
      let novas = 0;
      db.exec('BEGIN');
      try {
        for (const l of linhas) {
          // o card que só separa (a etiqueta IGNORAR ou o nome "DIA N", #214) não vira Produção
          if (ignorarCard({ claquete: l.claquete })) continue;
          const p = producaoDaLinha(l, { roteiro: l.card ? roteiros.get(l.card) : null, exibicao: l.card ? exibicoes.get(l.card) : null }, pracas);
          if (p.cardId && !q.existe.get(p.teableRegistro)) q.adotar.run(p.teableRegistro, p.cardId);
          if (!q.existe.get(p.teableRegistro)) novas++;
          const valores = colunasDa(p, l, em);
          q.gravar.run(randomUUID(), p.teableRegistro, em, ...COLUNAS.map((c) => valores[c]));
        }
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      ultima = { em, linhas: linhas.length, novas, atualizadas: linhas.length - novas };
      console.log(`[producoes] carga da produção da arte: ${linhas.length} linhas, ${novas} Produções novas`);
      return ultima;
    })().finally(() => (emCurso = null));
    return emCurso;
  }

  /** Quantas Produções há em cada etapa (e com card, Roteiro e filme), para conferir com a produção da arte. */
  function contagem() {
    const porEtapa = Object.fromEntries(ETAPAS.map((e) => [e, 0]));
    for (const l of q.porEtapa.all()) porEtapa[l.etapa] = Number(l.n);
    const total = Number(q.total.get().n);
    const c = q.contas.get();
    const comCard = Number(c.com_card ?? 0);
    return { total, porEtapa, comCard, semCard: total - comCard, comRoteiro: Number(c.com_roteiro ?? 0), comFilme: Number(c.com_filme ?? 0), carregando: !!emCurso, ultimaCarga: ultima };
  }

  /** O último evento já anotado da família do evento (null sem nenhum). */
  function ultimoDaFamilia(id, ev) {
    if (DO_DESIGNER.includes(ev.tipo)) return q.ultimoDoItem.get(id, ...DO_DESIGNER, ev.depois ?? ev.antes)?.quando ?? null;
    if (DA_ARTE.includes(ev.tipo)) return q.ultimoDoItem.get(id, ...DA_ARTE, ev.depois ?? ev.antes)?.quando ?? null;
    if (DAS_ARTES_DO_CARD.includes(ev.tipo)) return q.ultimoDoItem.get(id, ...DAS_ARTES_DO_CARD, ev.depois ?? ev.antes)?.quando ?? null;
    if (ev.tipo === 'campo') return q.ultimoDoCampo.get(id, ev.campo)?.quando ?? null;
    if (ev.tipo === 'etiqueta') return q.ultimoDaEtiquetaInteiro.get(id, ev.campo)?.quando ?? null;
    if (ev.tipo === 'fora-do-trello') return null;
    if (ev.tipo === DO_FOGO || ev.tipo === DO_USO_DE_IA) return q.ultimoDaMarca.get(id, ev.tipo, ev.campo)?.quando ?? null;
    return q.ultimoDaEtapa.get(id, ...DA_ETAPA)?.quando ?? null;
  }

  /**
   * Renomeia uma arte da Produção (#255): a incluída no card muda na lista dela; a da produção da arte ganha o nome
   * novo nas renomeadas (pela chave do item original, que a releitura do Teable continua trazendo). O nome de uma apagada
   * passa a ser desta arte: a apagada sai da coluna. As marcas vão depois (`levarAsMarcas`).
   * @returns a Produção tinha a arte?
   */
  function renomearNaProducao(id, de, para, em) {
    const a = q.daProducao.get(id);
    if (!a || !chaveDeArte(String(de ?? '')) || !chaveDeArte(String(para ?? ''))) return false;
    const k = chaveDeArte(String(de));
    const kp = chaveDeArte(String(para));
    const novas = lista(a.artes_novas);
    const renomeadas = renomeadasDa(a);
    const comONome = (chave) => lista(a.artes).filter((x) => chaveDeArte(renomeadas[chaveDeArte(x)] ?? x) === chave);
    const naIncluida = novas.findIndex((x) => chaveDeArte(x) === k);
    const [original] = comONome(k);
    if (naIncluida < 0 && !original) return false;
    let apagadas = lista(a.artes_apagadas);
    if (k !== kp && apagadas.some((x) => chaveDeArte(x) === kp)) {
      apagadas = apagadas.filter((x) => chaveDeArte(x) !== kp);
      for (const x of comONome(kp)) renomeadas[chaveDeArte(x)] = '';
    }
    if (naIncluida >= 0) novas[naIncluida] = String(para);
    // de volta ao nome original: sai das renomeadas
    else if (chaveDeArte(original) === kp && original.trim() === String(para).trim()) delete renomeadas[chaveDeArte(original)];
    else renomeadas[chaveDeArte(original)] = String(para);
    q.mudarRenomeadas.run(JSON.stringify(renomeadas), JSON.stringify(novas), a.artes_marcadas, em, id);
    q.mudarArtesDoCard.run(JSON.stringify(novas), JSON.stringify(apagadas), em, id);
    return true;
  }

  /** As artes de uma Produção que os eventos de agora mudam (`comAsMarcas`): { id, passo (null sem mudança ainda) }. */
  let seguindo = null;
  /** A meta do Roteiro ligado ({} sem ele, ou ilegível). */
  function metaDoRoteiroDe(l) {
    try {
      return (l.roteiro_id ? JSON.parse(q.metaDoRoteiro.get(l.roteiro_id)?.meta ?? 'null') : null) ?? {};
    } catch {
      return {};
    }
  }
  const casasDasMarcas = (l) => ({ meta: metaDoRoteiroDe(l), daProducao: { fogo: marcasDaLinha(l, 'fogo'), ia: marcasDaLinha(l, 'ia') }, aParte: marcasAParteDaLinha(l).aParte });

  /**
   * Os eventos que mudam as artes, com as marcas de cada uma (servidor/marcas-das-artes.mjs): `mudar` grava os eventos, e
   * no fim (ou no primeiro que não é de arte, que já usa o nome novo) as marcas acompanham os nomes.
   * @param o.vincular o vínculo novo com o roteiro, antes de acertar o fogo e o uso de IA
   * @param o.doTexto quem deu os nomes foi o texto do roteiro
   * @param o.semNiveis o fogo e o uso de IA são de quem chama (juntar cards)
   * @param o.visto os itens das artes do texto de agora, quando ele mudou
   */
  function comAsMarcas(id, mudar, { vincular: vincularDepois = () => {}, doTexto = false, semNiveis = false, visto = null } = {}) {
    seguindo = { id, passo: null, doTexto, semNiveis, visto };
    try {
      mudar();
      levarAsMarcas(vincularDepois);
    } finally {
      seguindo = null;
    }
  }
  /** O que acompanha as artes nos eventos de agora. */
  function seguirAsArtes(id) {
    if (seguindo?.id !== id) return null;
    if (!seguindo.passo) {
      const origens = origensDasArtes(id) ?? {};
      const l = q.doId.get(id);
      seguindo.passo = acompanhar({ artes: artesQueValem(l), apagadas: lista(l.artes_apagadas), origens, casas: casasDasMarcas(l) });
    }
    return seguindo.passo;
  }
  function levarAsMarcas(vincularDepois = () => {}) {
    const { id, passo, doTexto, semNiveis, visto } = seguindo ?? {};
    if (!passo) return void vincularDepois();
    seguindo.passo = null;
    let l = q.doId.get(id);
    const artes = artesQueValem(l);
    const e = { artes, apagadas: lista(l.artes_apagadas), marcadas: lista(l.artes_marcadas), origens: origensGuardadas(l), designers: designersDasArtesDaLinha(l), ...marcasAParteDaLinha(l) };
    passo.itens(e);
    const renomeadas = renomeadasDa(l);
    // na coluna, a apagada que cedeu o nome sai de vez, e a que o tem de volta fica escondida como as outras
    const chaves = (nomes) => new Set(nomes.map(chaveDeArte));
    const [antes, agora] = [chaves(lista(l.artes_apagadas)), chaves(e.apagadas)];
    for (const a of lista(l.artes)) if (antes.has(chaveDeArte(renomeadas[chaveDeArte(a)] ?? a)) && !agora.has(chaveDeArte(renomeadas[chaveDeArte(a)] ?? a))) renomeadas[chaveDeArte(a)] = '';
    for (const c of agora) if (!antes.has(c) && renomeadas[c] === '') delete renomeadas[c];
    const gravar = () =>
      q.levarAsMarcas.run(JSON.stringify(e.marcadas), e.origens && JSON.stringify(e.origens), JSON.stringify(e.designers), JSON.stringify(e.apagadas), JSON.stringify(renomeadas), JSON.stringify({ aParte: e.aParte, guardadas: e.guardadas }), id);
    gravar();
    const eram = { ...e.origens };
    vincularDepois();
    if (semNiveis) return;
    l = q.doId.get(id);
    e.origens = origensGuardadas(l);
    const casas = { ...casasDasMarcas(l), aParte: e.aParte };
    const doVinculo = l.roteiro_id && e.origens ? passo.vinculos({ ...e, casas }, { eram, visto: visto ?? lista(l.texto_visto) }) : {};
    gravar();
    const textos = l.roteiro_id ? lista(l.texto_visto).flatMap((t) => [chaveDeArte(t), chaveDeArte(semOTipo(t))]) : [];
    const vinculadas = [...Object.values(e.origens ?? {}), ...Object.values(e.guardadas).flatMap((pilha) => pilha.flatMap((x) => x.itens.map((i) => i.origem ?? '')))];
    const niveis = passo.niveis({ artes, origens: origensDasArtes(id) ?? {}, vinculadas, casas, doTexto, textos });
    gravar();
    for (const marca of Object.keys(niveis)) guardarNiveis(l, marca, { ...doVinculo[marca], ...niveis[marca] }, casas);
  }
  /** Os níveis ({ chave: nível, ou null para tirar }) no Roteiro ligado; sem ele, na Produção. */
  function guardarNiveis(l, marca, niveis, casas) {
    const { campo, marcada } = NIVEIS[marca];
    const mudou = (casa) => Object.entries(niveis).filter(([chave, n]) => (marcada(casa?.[chave]) ? casa[chave] : null) !== n);
    const noRoteiro = l.roteiro_id && marcarNoRoteiro;
    if (noRoteiro && mudou(casas.meta[campo]).length) marcarNoRoteiro(l.roteiro_id, marca, niveis);
    const daProducao = Object.fromEntries(Object.entries({ ...casas.daProducao[marca], ...niveis }).filter(([chave, n]) => n !== null && !(noRoteiro && chave in niveis)));
    if (JSON.stringify(daProducao) !== JSON.stringify(casas.daProducao[marca])) gravarMarcas(l.id, marca, daProducao);
  }

  /** O filme do evento "campo: filme" (#441): { id (null no digitado), titulo }, ou null. */
  function filmeDoEvento(texto) {
    try {
      const f = texto ? JSON.parse(texto) : null;
      return f && typeof f.titulo === 'string' && f.titulo ? { id: typeof f.id === 'string' && f.id ? f.id : null, titulo: f.titulo } : null;
    } catch {
      return null;
    }
  }

  /** O que o evento muda na Produção. "criada" de uma que já existia (a carga chegou antes) não muda nada; a
      prioridade, a complexidade e o prazo de entrega ficam só no histórico. */
  function mudarAProducao(id, ev, em, pracas) {
    const atual = () => q.daProducao.get(id) ?? {};
    const deArte = ev.tipo === 'arte-renomeada' || DAS_ARTES_DO_CARD.includes(ev.tipo);
    // os eventos das marcas, dos designers e do resto já falam do nome novo
    if (seguindo?.passo && !deArte) levarAsMarcas();
    const passo = deArte ? seguirAsArtes(id) : null;
    if (['etapa', 'arquivada', 'desarquivada'].includes(ev.tipo)) q.mudarEtapa.run(ev.depois, ev.depois === 'arquivada' ? 1 : 0, ev.depois, ev.quando, em, id);
    else if (DO_DESIGNER.includes(ev.tipo)) {
      q.mudarDesigners.run(comOuSem(atual().designers, ev.depois ?? ev.antes, ev.tipo === 'designer-entrou'), em, id);
      // #541: tirar a pessoa do card tira dela as artes (venha de onde vier: o card aberto, a etapa, o Trello)
      if (ev.tipo === 'designer-saiu' && ev.antes) {
        const r = tirarDoCard(designersDasArtesDaLinha(atual()), String(ev.antes));
        if (r.de.length) q.mudarDesignersDasArtes.run(JSON.stringify(r.artes), em, id);
        // e das que uma apagada deixou guardadas (servidor/marcas-das-artes.mjs)
        const m = marcasAParteDaLinha(q.doId.get(id));
        if (semODesigner(m.guardadas, String(ev.antes))) q.mudarMarcasAParte.run(JSON.stringify(m), em, id);
      }
    } else if (ev.tipo === DO_DESIGNER_DA_ARTE && ev.campo) {
      const artes = designersDasArtesDaLinha(atual());
      const k = chaveDeArte(String(ev.campo));
      const lista = ev.depois ? porNaArte(artes[k] ?? [], String(ev.depois)) : tirarDaArte(artes[k] ?? [], String(ev.antes ?? ''));
      if (lista.length) artes[k] = lista;
      else delete artes[k];
      q.mudarDesignersDasArtes.run(JSON.stringify(artes), em, id);
    }
    else if (DA_ARTE.includes(ev.tipo)) q.mudarArtesMarcadas.run(comOuSem(atual().artes_marcadas, ev.depois ?? ev.antes, ev.tipo === 'arte-marcada'), em, id);
    else if (DAS_ARTES_DO_CARD.includes(ev.tipo)) {
      // #160: a apagada que foi incluída no card sai das incluídas; a da produção da arte entra nas apagadas. A que
      // volta (o desfazer) sai das apagadas; a que não está na produção da arte entra nas incluídas
      const a = atual();
      const item = String(ev.depois ?? ev.antes ?? '');
      const daProducao = artesDaColuna(a).some((x) => chaveDeArte(x) === chaveDeArte(item));
      const apagar = ev.tipo === 'arte-apagada';
      const novas = comOuSem(a.artes_novas, item, !apagar && !daProducao);
      const apagadas = comOuSem(a.artes_apagadas, item, apagar);
      q.mudarArtesDoCard.run(novas, apagadas, em, id);
      if (apagar) passo?.apagou(item);
      else passo?.incluiu(item);
    } else if (ev.tipo === 'arte-renomeada') {
      if (renomearNaProducao(id, ev.antes, ev.depois, em)) passo?.renomeou(ev.antes, ev.depois);
    }
    // a volta (o desfazer das Pendências, o do cadastro) deixa a Produção sem escolha: a atração volta a ser lida
    else if (ev.tipo === 'campo' && ev.campo === 'atracao') q.mudarAtracao.run(ev.volta ? null : (ev.depois ?? ''), em, id);
    else if (ev.tipo === 'campo' && ev.campo === 'claquete' && ev.depois) q.mudarClaquete.run(ev.depois, em, id);
    else if (ev.tipo === 'campo' && ev.campo === 'prazo') q.mudarPrazo.run(ev.depois || null, em, id);
    else if (ev.tipo === 'campo' && ev.campo === 'caminhos') q.mudarCaminhos.run(ev.depois || null, em, id);
    else if (ev.tipo === 'campo' && ev.campo === 'descricao') q.mudarDescricao.run(ev.depois ?? '', em, id);
    else if (ev.tipo === 'campo' && ev.campo === 'filme') {
      // #441: o filme à mão ({ id, titulo } em JSON; o digitado sem id), ou null (tirado)
      const f = filmeDoEvento(ev.depois);
      q.mudarFilmeAMao.run(f?.id ?? null, f?.titulo ?? null, f ? 'mao' : null, em, id);
    }
    // a praça vazia no card não apaga a da Produção (a claquete ainda diz qual é)
    else if (ev.tipo === 'campo' && ev.campo === 'praca' && ev.depois) {
      // só a opção que é uma das praças (pela sigla ou pelo "também lida como"): a desconhecida não vira a padrão
      const sigla = normalizarPraca(ev.depois, pracas);
      const p = pracas.find((x) => x.sigla === sigla);
      const bate = (t) => nomeComparavel(t) === nomeComparavel(ev.depois);
      if (p && (bate(p.sigla) || p.tambem.some(bate))) q.mudarPraca.run(sigla, em, id);
    }
  }

  /** O último evento da família do evento, inteiro (null sem nenhum, e no evento sem família). */
  function ultimoInteiroDaFamilia(id, ev) {
    if (DO_DESIGNER.includes(ev.tipo)) return q.ultimoDoItemInteiro.get(id, ...DO_DESIGNER, ev.depois ?? ev.antes) ?? null;
    if (DA_ARTE.includes(ev.tipo)) return q.ultimoDoItemInteiro.get(id, ...DA_ARTE, ev.depois ?? ev.antes) ?? null;
    if (ev.tipo === 'campo') return q.ultimoDoCampoInteiro.get(id, ev.campo) ?? null;
    if (ev.tipo === 'etiqueta') return q.ultimoDaEtiquetaInteiro.get(id, ev.campo) ?? null;
    if (DA_ETAPA.includes(ev.tipo)) return q.ultimoDaEtapaInteiro.get(id, ...DA_ETAPA) ?? null;
    return null;
  }

  /** O Roteiro enviado para o card (o envio), na Produção que ainda não tem: o texto, a exibição e o editor (#322). */
  function ligarORoteiro(id, cardId, em = new Date().toISOString()) {
    const e = cardId ? q.envioDoCard.get(cardId) : null;
    if (!e?.roteiro_id) return false;
    let exibicao = null;
    try {
      exibicao = String(JSON.parse(e.meta)?.dataExibicao ?? '').trim() || null;
    } catch {
      // meta ilegível: o Roteiro liga, sem a data
    }
    return Number(q.ligarORoteiro.run(e.roteiro_id, exibicao, em, id).changes ?? 0) > 0;
  }

  /**
   * As artes do envio para o card (#324), na Produção dele: a lista e a quantidade (como o envio escrevia na coluna da
   * produção da arte), e a guardada sai. @returns se havia artes guardadas para o card
   */
  function aplicarArtesDoEnvio(id, cardId, em = new Date().toISOString()) {
    const guardada = cardId ? q.artesDoEnvio.get(cardId) : null;
    if (!guardada) return false;
    const artes = lista(guardada.artes);
    q.mudarArtesDoEnvio.run(JSON.stringify(artes), artes.length, em, id);
    // #487: as artes do envio vêm do roteiro: o nome de origem é o nome delas
    vincular(id, artes.map((a) => ({ card: a, origem: a })));
    q.tirarArtesDoEnvio.run(cardId, '');
    return true;
  }

  /** O mesmo instante (o due do card e o prazo, em formas diferentes de escrever)? */
  const mesmoInstante = (a, b) => !!a && !!b && Date.parse(a) === Date.parse(b);

  /**
   * O que o aviso muda além do que os outros eventos mudam (#322; mudarAProducao): a marca "fora do Trello" (#297) do
   * card arquivado (a do apagado é a do evento próprio), as etiquetas do card (#282), a claquete, a prioridade e a
   * complexidade. Depois de um membro ou de uma etiqueta, a etapa e o marcador pela regra da etapa (etapaPeloCard): a
   * etapa que muda vira um evento a mais, da mesma ação.
   */
  function mudarPeloAviso(id, ev, em) {
    const a = q.doCardDoAviso.get(id);
    if (!a) return 0;
    const fora = lerApagada(a.fora_do_trello)?.como ?? null;
    if (ev.tipo === 'arquivada' && fora !== 'apagado') q.mudarForaDoTrello.run(JSON.stringify({ como: 'arquivado', em }), id);
    else if (ev.tipo === 'desarquivada' && fora === 'arquivado') q.mudarForaDoTrello.run(null, id);
    // o card movido de volta ao quadro (#324) volta ao Trello
    else if (ev.tipo === 'criada' && fora === 'movido') q.mudarForaDoTrello.run(null, id);
    else if (ev.tipo === 'etiqueta') q.mudarEtiquetas.run(comOuSem(a.etiquetas_trello, ev.campo, !!ev.depois), em, id);
    else if (ev.tipo === 'campo' && ev.campo === 'prioridade') q.mudarPrioridade.run(ev.depois ?? '', em, id);
    else if (ev.tipo === 'campo' && ev.campo === 'complexidade') q.mudarComplexidade.run(ev.depois ?? '', em, id);
    if (!DO_DESIGNER.includes(ev.tipo) && ev.tipo !== 'etiqueta') return 0;
    const agora = q.doCardDoAviso.get(id);
    const { etapa, marcador } = etapaPeloCard({ etapa: agora.etapa, designers: lista(agora.designers), etiquetas: lista(agora.etiquetas_trello) });
    if (marcador !== (agora.marcador ?? '')) q.mudarMarcador.run(marcador, em, id);
    if (etapa === agora.etapa) return 0;
    const daEtapa = { ...ev, tipo: 'etapa', campo: null, antes: agora.etapa, depois: etapa, acao: `${ev.acao}:etapa` };
    if (atrasado(id, daEtapa)) return 0;
    const n = Number(q.anotar.run(randomUUID(), id, 'etapa', null, agora.etapa, etapa, ev.quem?.id ?? null, ev.quem?.nome ?? null, ev.quando, daEtapa.acao, em, ev.app ?? null).changes ?? 0);
    if (n) mudarAProducao(id, daEtapa, em, []);
    return n;
  }

  /** #325: quanto antes da ação do Trello o PROMeiro pode ter gravado o evento (o relógio do Trello atrasado) e quanto
      depois (o PROMeiro grava só quando o Trello responde; a entrega marca o checklist item por item antes). */
  const ECO_ANTES_MS = 5_000;
  const ECO_DEPOIS_MS = 60_000;

  /**
   * O aviso é o eco do que o próprio PROMeiro (ou o Padeiro) escreveu no Trello (#325)? O Trello data a ação da hora em
   * que fez, um instante ANTES de o PROMeiro gravar o evento dele: o eco chega mais velho que o último da família e, sem
   * isto, entraria no histórico como um evento a mais (e, no desfazer rápido, o eco atrasado também). É eco quando o
   * PROMeiro gravou o mesmo evento (o tipo, o campo, o valor) perto da hora da ação. O due do card é o eco do prazo. O
   * card apagado pelo próprio PROMeiro (#297, o Trello pendente ou feito) é o eco do apagar. A etiqueta vale pelo nome
   * (a automática "Alteração" do PROMeiro é a "ALTERAÇÃO" do quadro). A praça que o card novo recebe e que a Produção já
   * tem não é mudança.
   */
  function ecoDoPROMeiro(id, ev) {
    const atual = q.doCardDoAviso.get(id);
    if (ev.tipo === 'fora-do-trello' && ev.depois === 'apagado') {
      const trello = lerApagada(atual?.apagada)?.trello;
      return trello === 'pendente' || trello === 'feito';
    }
    // o card que saiu ao juntar cards (#495) é arquivado pelo próprio PROMeiro
    if (ev.tipo === 'arquivada' && lerApagada(atual?.apagada)?.como === 'juntada') return true;
    if (ev.tipo === 'campo' && ev.campo === 'praca' && ev.depois && nomeComparavel(ev.depois) === nomeComparavel(atual?.praca ?? '')) return true;
    const t = Date.parse(ev.quando);
    if (Number.isNaN(t)) return false;
    const campo = ev.tipo === 'campo' && ev.campo === 'entrega' ? 'prazo' : (ev.campo ?? '');
    const de = new Date(t - ECO_ANTES_MS).toISOString();
    const ate = new Date(t + ECO_DEPOIS_MS).toISOString();
    if (ev.tipo === 'etiqueta') return q.etiquetasDoPROMeiro.all(id, ORIGEM_PROMEIRO, ORIGEM_PADEIRO, de, ate).some((e) => nomeComparavel(e.campo ?? '') === nomeComparavel(campo) && !!e.depois === !!ev.depois);
    return !!q.ecoDoPROMeiro.get(id, ORIGEM_PROMEIRO, ORIGEM_PADEIRO, ev.tipo, campo, ev.depois ?? null, ev.depois ?? ev.antes ?? '', de, ate);
  }

  /**
   * Anota os eventos do aviso do Trello (src/modelo/avisoDoTrello.ts), numa transação: "criada" faz a Produção do card
   * quando ainda não há nenhuma (a claquete é o nome do card; a praça, a que a claquete indica; o Roteiro, o do envio
   * para o card); os outros só valem para o card que já é Produção (o resto é card fora do domínio e é ignorado). O id
   * da ação do Trello não repete.
   * Com `criar: false`, nem o "criada" faz Produção. `criar` também pode ser a regra de cada "criada" (a recuperação
   * das ações do quadro, #354: só o card do PROMeiro ou o criado numa lista de entrada). O "criada" pode trazer a
   * `praca` (a sigla que o envio escolheu, #354); sem ela, a que a claquete indica. O "criada" na Produção que já tem
   * um (o aviso do card que o envio já criou, ou o envio do card que o aviso já criou) só confirma: conta como repetido,
   * salvo a volta do card movido para outro quadro (#324).
   * Depois de anotado, o evento muda a Produção (se não é atrasado na família dele): a etapa, os designers, as artes
   * marcadas, a praça, e o que só o aviso muda (mudarPeloAviso). O card apagado no Trello ganha a marca "fora do
   * Trello" sempre (#297). O aviso que só repete o último evento da família (o PROMeiro pegou, e o Trello avisa o membro
   * que o próprio PROMeiro pôs) e o due igual ao prazo (o espelho do prazo, #222) não viram evento de novo: contam como
   * repetidos. O eco do que o PROMeiro escreveu no Trello, que o Trello data de um instante antes (ecoDoPROMeiro, #325),
   * também.
   * @returns { anotados, repetidos, ignorados }
   */
  function anotar(eventos, pracas = pracasRegistradas(), { criar = true } = {}) {
    const r = { anotados: 0, repetidos: 0, ignorados: 0 };
    if (!eventos?.length) return r;
    const em = new Date().toISOString();
    db.exec('BEGIN');
    try {
      for (const ev of eventos) {
        if (q.temAcao.get(ev.acao)) {
          r.repetidos++;
          continue;
        }
        let id = q.daUltimaDoCard.get(ev.cardId)?.id;
        if (!id && (ev.tipo !== 'criada' || !(typeof criar === 'function' ? criar(ev) : criar))) {
          r.ignorados++;
          continue;
        }
        if (!id) {
          id = randomUUID();
          const claquete = String(ev.claquete ?? '').trim();
          q.criarDoAviso.run(id, claquete, String(ev.praca ?? '').trim() || reconhecerPraca(claquete, pracas), ev.depois, ev.cardId, ev.quando, em, em);
          ligarORoteiro(id, ev.cardId, em);
          aplicarArtesDoEnvio(id, ev.cardId, em);
          // #354: os designers do envio (os membros do card do filme) que esperavam a Produção do card
          r.anotados += aplicarDesignersDoEnvio(em);
        } else if (ev.tipo === 'criada' && lerApagada(q.doCardDoAviso.get(id)?.fora_do_trello)?.como !== 'movido' && q.temCriada.get(id)) {
          r.repetidos++;
          continue;
        }
        if (ev.tipo === 'campo' && ev.campo === 'entrega' && mesmoInstante(ev.depois, q.doCardDoAviso.get(id)?.prazo_em)) {
          r.repetidos++;
          continue;
        }
        if (ecoDoPROMeiro(id, ev)) {
          r.repetidos++;
          continue;
        }
        const ultimo = ultimoDaFamilia(id, ev);
        const vale = !ultimo || ev.quando >= ultimo;
        const igual = vale && ev.tipo !== 'criada' ? ultimoInteiroDaFamilia(id, ev) : null;
        if (igual && igual.tipo === ev.tipo && (igual.campo ?? null) === (ev.campo ?? null) && (igual.depois ?? null) === (ev.depois ?? null)) {
          r.repetidos++;
          continue;
        }
        q.anotar.run(randomUUID(), id, ev.tipo, ev.campo ?? null, ev.antes ?? null, ev.depois ?? null, ev.quem?.id ?? null, ev.quem?.nome ?? null, ev.quando, ev.acao, em, ev.app ?? null);
        r.anotados++;
        // o card apagado no Trello (#297): a marca, de qualquer jeito (não há volta pelo Trello)
        if (ev.tipo === 'fora-do-trello') q.mudarForaDoTrello.run(JSON.stringify({ como: ev.depois || 'apagado', em }), id);
        // o atrasado (mais velho que o último da família) fica só no histórico
        else if (vale) {
          mudarAProducao(id, ev, em, pracas);
          r.anotados += mudarPeloAviso(id, ev, em);
        }
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    return r;
  }

  /**
   * O que o checklist do card no Trello mudou (#255, src/modelo/checklistDoCard.ts), numa transação: os eventos com a
   * origem Trello e a hora de cada um (a da ação no Trello, quando se sabe; senão, a da leitura), pela regra do
   * conflito (o mais velho que o último da família fica só no histórico: vale a ação mais recente), e o checklist
   * guardado como foi lido. A arte renomeada não tem família: o nome do Trello vale.
   * @param mudancas [{ tipo, antes, depois, item }]
   * @param quandoDe (mudanca) => a hora da mudança (ISO)
   * @param quemDe (mudanca) => { id, nome } do membro do Trello que fez (#347: o da ação do card), ou o "Trello"
   * @returns quantos eventos mudaram a Produção
   */
  function doChecklist(id, mudancas, visto, quandoDe, quemDe = () => ({ id: 'trello', nome: 'Trello' })) {
    const em = new Date().toISOString();
    let mudaram = 0;
    db.exec('BEGIN');
    try {
      comAsMarcas(id, () => {
        for (const ev of mudancas) {
          const quando = quandoDe(ev);
          const vale = ev.tipo === 'arte-renomeada' || !atrasado(id, { ...ev, quando });
          const quem = quemDe(ev);
          const idDoEvento = randomUUID();
          q.anotarAMudanca.run(idDoEvento, id, ev.tipo, ev.antes ?? null, ev.depois ?? null, quem.id, quem.nome, quando, ORIGEM_TRELLO, DE_ONDE.trello, null, null, em);
          // #399: o app do Trello que fez (o Butler), o sinal da automação
          if (quem.app) q.marcarOApp.run(String(quem.app), idDoEvento);
          if (vale) {
            mudarAProducao(id, { ...ev, quando }, em, []);
            mudaram++;
          }
        }
      });
      q.mudarChecklistVisto.run(JSON.stringify(visto), id);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    return mudaram;
  }

  /**
   * A mudança de arte (#337, #338): a operação única que muda as artes da Produção, de onde quer que venha (o roteiro, a
   * lista ou o Trello), numa transação: a arte renomeada, a incluída e a apagada viram eventos com quem mudou, de onde, o
   * tipo (alteração ou acerto, quando quem mudou diz: o #341) e o antes e o depois, e mudam a Produção. #487 (ADR 0014): a
   * descida do roteiro para a cópia do card traz também a mexida que o roteiro mudou (`mantidas`: o card fica, e a linha
   * do tempo diz "o roteiro mudou esta arte para X"), a feita que saiu do roteiro (`sairam`: fica, "saiu do roteiro na
   * V2"), a não feita que saiu (`apagar`: some) e o vínculo de cada arte com o roteiro (`vinculos`, o nome de origem). A
   * mudança da lista e do Trello muda só a cópia: o vínculo acompanha o nome do item. Vindo do roteiro, as artes do texto
   * de agora ficam como o visto. O Trello e o Teable vêm depois, fora da transação (servidor/mudanca-de-arte.mjs).
   * @param pedido { deOnde: 'roteiro' | 'lista' | 'trello', quem: { email, nome } | null, tipo: 'alteracao' | 'acerto' |
   *   null, quando (ISO), renomear: [{ antes, depois }], incluir: [nome], apagar: [nome], mantidas: [{ texto, card }],
   *   sairam: [nome], vinculos: [{ card, origem }], versao (a marca da versão do roteiro, "V2"; '' sem versão), ordem:
   *   [nome] (a ordem das artes do card que o texto pediu, a arte dividida; null sem ela) }
   * @param o.textoVisto os itens das artes do texto de agora (só do roteiro)
   * @returns { renomear, incluir, apagar, ordem } o que mudou a Produção
   */
  function mudancaDeArte(id, { deOnde, quem = null, tipo = null, quando, renomear = [], incluir = [], apagar = [], mantidas = [], sairam = [], vinculos = [], versao = '', duvidas = [], desfaz = null, apontou = false, ordem = null }, { textoVisto } = {}) {
    const em = new Date().toISOString();
    const de = DE_ONDE[deOnde];
    if (!de) throw new Error(`a mudança de arte vem do roteiro, da lista ou do Trello, não de ${deOnde}`);
    const hora = quando || em;
    const origem = de === DE_ONDE.trello ? ORIGEM_TRELLO : ORIGEM_PROMEIRO;
    // #487: o card de antes do #487 ganha o vínculo pela última leitura do texto antes de a cópia mudar
    origensDasArtes(id);
    const anotar = (t, antes, depois) => {
      const ev = randomUUID();
      q.anotarAMudanca.run(ev, id, t, antes, depois, quem?.email ?? (de === DE_ONDE.trello ? 'trello' : null), quem?.nome ?? (de === DE_ONDE.trello ? 'Trello' : null), hora, origem, de, tipo === 'alteracao' || tipo === 'acerto' ? tipo : null, desfaz, em);
      // #340: a resposta ao "qual arte é esta?" é "apontou a arte" na linha do tempo
      if (apontou && t === 'arte-renomeada' && !desfaz) q.marcarApontada.run(ev);
    };
    db.exec('BEGIN');
    try {
      const evs = [...renomear.map((r) => ({ tipo: 'arte-renomeada', antes: r.antes, depois: r.depois })), ...incluir.map((a) => ({ tipo: 'arte-incluida', antes: null, depois: a })), ...apagar.map((a) => ({ tipo: 'arte-apagada', antes: a, depois: null }))];
      // o vínculo com o roteiro: o nome de origem de cada arte (a resposta ao "qual arte é esta?" passa a ser a do texto)
      const vinculo = [...vinculos, ...(apontou && !desfaz ? renomear.map((r) => ({ card: r.depois, origem: r.depois })) : [])];
      comAsMarcas(
        id,
        () => {
          // o vínculo que muda sem mudança nas artes também mexe nas marcas
          if (vinculo.length || sairam.length || textoVisto) seguirAsArtes(id);
          for (const ev of evs) {
            anotar(ev.tipo, ev.antes, ev.depois);
            mudarAProducao(id, { ...ev, quando: hora }, em, []);
          }
        },
        { doTexto: deOnde === 'roteiro' || (apontou && !desfaz), visto: textoVisto, vincular: () => (vinculo.length || sairam.length || apagar.length) && vincular(id, vinculo, [...sairam, ...apagar]) },
      );
      // #487: o roteiro mudou a arte mexida no card: o card fica, e a linha do tempo avisa (o "usar a do roteiro")
      for (const m of mantidas) anotar('arte-mantida', m.texto, m.card);
      // #487: a feita que saiu do roteiro fica no card; a linha do tempo diz em que versão ela saiu
      for (const a of sairam) anotar('arte-saiu', a, versao || null);
      if (textoVisto) q.mudarTextoVisto.run(JSON.stringify(textoVisto), id);
      // a arte dividida no texto: os pedaços no lugar dela
      if (ordem) q.mudarOrdem.run(JSON.stringify(ordem.map((a) => chaveDeArte(String(a)))), id);
      // #347: a dúvida do texto de agora; a que o texto já deixou (o nome mudou de novo) não pergunta mais
      if (textoVisto || duvidas.length) {
        const k = chaveDeArte;
        const doTexto = textoVisto ? new Set(textoVisto.map(k)) : null;
        const novas = new Set(duvidas.map((d) => k(d.texto)));
        const ficam = emDuvidaGuardadas(id).filter((d) => (!doTexto || doTexto.has(k(d.texto))) && !novas.has(k(d.texto)));
        const vindas = duvidas.map((d) => ({ texto: String(d.texto), antes: String(d.antes ?? ''), opcoes: (d.opcoes ?? []).map(String), quem: quem ? { email: quem.email ?? null, nome: quem.nome ?? null } : null, quando: hora }));
        q.mudarArtesEmDuvida.run(JSON.stringify([...ficam, ...vindas]), id);
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    return { renomear, incluir, apagar, ordem };
  }

  /** O vínculo guardado (#487): { chave do item do card: o nome de origem }, ou null (o card que ainda não leu o texto). */
  function origensGuardadas(l) {
    try {
      const o = JSON.parse(l?.artes_origem ?? 'null');
      return o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === 'string')) : null;
    } catch {
      return null;
    }
  }

  /**
   * O vínculo da cópia das artes com o roteiro (#487, ADR 0014): o nome de origem (o nome no roteiro) de cada item do
   * card que veio do roteiro; a arte de fora do texto e a alteração não têm. O card de antes do #487, que ainda não
   * guardava o vínculo, ganha-o na primeira vez, pela regra de casar o texto (`casarPeloTexto`) com a última leitura do
   * texto do roteiro (sem a dúvida, que fica sem vínculo).
   * @returns { item do card: o nome de origem }, ou null sem a leitura do texto (o card sem roteiro)
   */
  function origensDasArtes(id) {
    const l = q.doId.get(id);
    if (!l) return null;
    const k = chaveDeArte;
    let o = origensGuardadas(l);
    if (!o) {
      let visto = null;
      try {
        visto = JSON.parse(l.texto_visto ?? 'null');
      } catch {
        visto = null;
      }
      if (!Array.isArray(visto)) return null;
      const { doCard } = casarPeloTexto(visto.map(String), artesQueValem(l), nomesDasArtes(id).antigos);
      o = {};
      doCard.forEach((a, i) => {
        if (a !== null) o[k(a)] = String(visto[i]);
      });
      q.mudarOrigens.run(JSON.stringify(o), id);
    }
    return Object.fromEntries(artesQueValem(l).flatMap((a) => (typeof o[k(a)] === 'string' ? [[a, o[k(a)]]] : [])));
  }

  /** O vínculo de cada item com o roteiro (#487): `vinculos` [{ card, origem }] passam a valer; os de `sem` saem. */
  function vincular(id, vinculos, sem = []) {
    const l = q.doId.get(id);
    if (!l) return;
    const k = chaveDeArte;
    const o = origensGuardadas(l) ?? {};
    for (const a of sem) delete o[k(String(a))];
    for (const v of vinculos) if (k(String(v.card ?? ''))) o[k(String(v.card))] = String(v.origem);
    q.mudarOrigens.run(JSON.stringify(o), id);
  }

  /**
   * Os nomes das artes do card (#338): os que cada arte de agora já teve (pelas renomeadas, a do Trello, do card e do
   * texto, e pela coluna da produção da arte de antes) e a hora da última mudança do nome dela.
   * @returns { antigos: { nome de agora: [nomes de antes] }, quando: (nome) => ISO | null }
   */
  function nomesDasArtes(id) {
    const l = q.doId.get(id);
    if (!l) return { antigos: {}, apagadas: [], quando: () => null };
    const k = chaveDeArte;
    const antes = new Map();
    const horas = new Map();
    for (const e of q.nomesDasArtes.all(id)) {
      const depois = k(String(e.depois ?? ''));
      if (!depois) continue;
      if (e.tipo === 'arte-renomeada' && e.antes) antes.set(depois, [...(antes.get(depois) ?? []), ...(antes.get(k(e.antes)) ?? []), String(e.antes)]);
      horas.set(depois, String(e.quando));
    }
    const r = renomeadasDa(l);
    for (const original of lista(l.artes)) {
      const agora = r[k(original)];
      if (typeof agora === 'string' && k(agora) !== k(original)) antes.set(k(agora), [...(antes.get(k(agora)) ?? []), original]);
    }
    const antigos = Object.fromEntries(artesQueValem(l).map((a) => [a, [...new Set(antes.get(k(a)) ?? [])]]));
    return { antigos, apagadas: lista(l.artes_apagadas), quando: (nome) => horas.get(k(String(nome ?? ''))) ?? null };
  }

  /**
   * As artes da Produção como a coluna da produção da arte do Teable leva (#338): as que valem, menos as alterações
   * (que têm a lista delas), e a quantidade. @returns { cardId, artes, quantidade } ou null sem card
   */
  function artesParaOTeable(id) {
    const l = q.doId.get(id);
    if (!l?.card_id) return null;
    const artes = artesQueValem(l).filter((a) => !ehAlteracao(a));
    return { cardId: String(l.card_id), artes, quantidade: artes.length };
  }

  /**
   * O Teable acompanhou (#338): a coluna das artes da Produção passa a ser a que foi gravada lá (as renomeadas e as
   * incluídas entram nela), para a releitura do Teable, que traz a coluna de volta, não desfazer nem repetir nada.
   * #347: a apagada fica no lugar dela na coluna daqui (as apagadas a escondem), para o desfazer devolvê-la ao mesmo lugar.
   */
  function teableAcompanhou(id, artes) {
    const l = q.doId.get(id);
    if (!l) return;
    const k = chaveDeArte;
    const apagadas = new Set(lista(l.artes_apagadas).map(k));
    const gravadas = new Set(artes.map(k));
    const daqui = artesDaColuna(l).filter((a) => gravadas.has(k(a)) || apagadas.has(k(a)));
    const coluna = [...daqui, ...artes.filter((a) => !daqui.some((x) => k(x) === k(a)))];
    q.artesAcompanhadas.run(JSON.stringify(coluna), artes.length, JSON.stringify(lista(l.artes_novas).filter((a) => ehAlteracao(a))), new Date().toISOString(), id);
  }

  /** O texto do roteiro ligado (#255): { meta, doc, visto (os itens da última leitura, ou null) }, ou null sem ele. */
  function textoDe(id, { comHerdado = false } = {}) {
    const r = q.textoDaProducao.get(id);
    if (!r) return null;
    // #347: o reenvio (V2 ou letra) que a revisão ainda não enviou: o texto dele ainda não vale para o card (`comHerdado`
    // o traz, com `herdado: true`)
    const herdado = r.envio_estado === ENVIO_HERDADO;
    // #645: com o envio no meio, o texto do card ainda é o que está indo; o que mudou desce quando ele termina
    if ((herdado || r.envio_estado === 'enviando') && !comHerdado) return null;
    try {
      const visto = JSON.parse(r.texto_visto ?? 'null');
      // quem mudou o texto por último (#338): quem revisou (o roteiro de fora, a cópia da fila) ou o dono
      const quem = r.revisado_email ? { email: r.revisado_email, nome: r.revisado_nome || r.revisado_email } : r.dono_email ? { email: r.dono_email, nome: r.dono_nome || r.dono_email } : null;
      return { meta: JSON.parse(r.meta) ?? {}, doc: JSON.parse(r.doc), visto: Array.isArray(visto) ? visto.map(String) : null, quem, em: r.atualizado_em ?? null, ...(herdado ? { herdado: true } : {}) };
    } catch {
      return null;
    }
  }

  /**
   * Quem incluiu cada item do card pelo PROMeiro (#605: quem edita chamadas edita o texto da alteração que incluiu), pela
   * linha do tempo: o e-mail de quem incluiu, no nome de agora (o renomeio leva junto). A devolução do item apagado (o
   * desfazer) não troca quem incluiu. O item do Trello e o do roteiro não têm.
   * @returns Map { chave do nome de agora: e-mail }
   */
  function quemIncluiu(id) {
    const k = chaveDeArte;
    const dono = new Map();
    for (const e of q.quemIncluiu.all(id)) {
      if (!e.depois) continue;
      if (e.tipo === 'arte-incluida') {
        if (e.origem === ORIGEM_PROMEIRO && e.quem_id && !(e.desfaz && dono.has(k(e.depois)))) dono.set(k(e.depois), String(e.quem_id).toLowerCase());
      } else if (e.antes && dono.has(k(e.antes))) {
        const email = dono.get(k(e.antes));
        dono.delete(k(e.antes));
        dono.set(k(e.depois), email);
      }
    }
    return dono;
  }

  /** As dúvidas guardadas (#347), como estão na coluna. */
  function emDuvidaGuardadas(id) {
    try {
      const v = JSON.parse(q.doId.get(id)?.artes_em_duvida ?? '[]');
      return Array.isArray(v) ? v.filter((d) => d && typeof d.texto === 'string' && Array.isArray(d.opcoes)) : [];
    } catch {
      return [];
    }
  }

  /**
   * As artes do texto que o card pergunta "qual arte é esta?" (#347): a arte mudada no texto que não casou sozinha com
   * nenhuma do card (duas ou mais parecidas, sem nome de antes registrado). Só as que ainda valem: o nome do texto que o
   * card ainda não tem, e as opções que o card ainda tem.
   * @returns [{ texto, antes, opcoes }]
   */
  function artesEmDuvida(id) {
    const l = q.doId.get(id);
    if (!l) return [];
    const k = chaveDeArte;
    const valem = artesQueValem(l).filter((a) => !ehAlteracao(a));
    const tem = new Set(valem.map(k));
    return emDuvidaGuardadas(id)
      .filter((d) => !tem.has(k(d.texto)))
      .map((d) => ({ texto: d.texto, antes: d.antes ?? '', opcoes: d.opcoes.map((o) => valem.find((a) => k(a) === k(o))).filter((o) => typeof o === 'string') }))
      .filter((d) => d.opcoes.length);
  }

  /** A dúvida respondida sai (#347, o "qual arte é esta?"); com `volta`, o desfazer a põe de novo. */
  function semDuvida(id, texto, volta = null) {
    const k = chaveDeArte;
    const ficam = emDuvidaGuardadas(id).filter((d) => k(d.texto) !== k(String(texto ?? '')));
    q.mudarArtesEmDuvida.run(JSON.stringify(volta ? [...ficam, volta] : ficam), id);
  }

  /** A dúvida guardada de um nome do texto (#347), ou null. */
  const duvidaDe = (id, texto) => emDuvidaGuardadas(id).find((d) => chaveDeArte(d.texto) === chaveDeArte(String(texto ?? ''))) ?? null;

  /** O checklist do card como estava na última leitura (#255), ou null. */
  function checklistVisto(id) {
    try {
      const v = JSON.parse(q.daProducao.get(id)?.checklist_visto ?? 'null');
      return v && Array.isArray(v.itens) ? v : null;
    } catch {
      return null;
    }
  }

  /** O evento é mais velho que o último já anotado da família dele? */
  function atrasado(id, ev) {
    const ultimo = ultimoDaFamilia(id, ev);
    return !!ultimo && ev.quando < ultimo;
  }

  /**
   * A linha relida que ficou para trás de uma mudança mais nova (#110): a etapa e os designers guardados ficam onde a
   * releitura não trouxe evento deles (o atrasado foi tirado). Muda `valores` (as colunas que a releitura grava).
   */
  function manterOMaisRecente(atual, valores, l, pracas, eventos) {
    const p = producaoDaLinha(l, {}, pracas);
    if (p.etapa !== atual.etapa && !eventos.some((ev) => DA_ETAPA.includes(ev.tipo))) {
      valores.etapa = atual.etapa;
      valores.arquivada = atual.arquivada;
      valores.entrega_em = atual.entrega_em ?? null;
    }
    const nomes = (lista) => new Set(lista.map((x) => nomeComparavel(String(x))));
    const guardados = JSON.parse(atual.designers ?? '[]');
    const [doTeable, daqui] = [nomes(p.designers), nomes(guardados)];
    const comEvento = nomes(eventos.filter((ev) => DO_DESIGNER.includes(ev.tipo)).map((ev) => ev.depois ?? ev.antes));
    // cada designer: o da linha quando ela trouxe o evento dele; senão, o guardado
    const fica = (nome) => (comEvento.has(nomeComparavel(nome)) ? doTeable.has(nomeComparavel(nome)) : daqui.has(nomeComparavel(nome)));
    const designers = [...guardados, ...p.designers].filter((d, i, todos) => fica(d) && todos.findIndex((x) => nomeComparavel(x) === nomeComparavel(d)) === i);
    if (doTeable.size !== designers.length || designers.some((d) => !doTeable.has(nomeComparavel(d)))) valores.designers = JSON.stringify(designers);
  }

  /**
   * O que foi feito na tela de produções (#110), numa transação: os eventos (a etapa, o designer que entrou ou saiu),
   * com quem, agora e a origem PROMeiro, e a Produção mudada na hora. Nada vai ao Teable (a produção da arte continua
   * com o n8n).
   * O desfazer (#112) é a mesma coisa, com `desfaz` (o id do evento da etapa desfeito) em cada evento novo; a entrega
   * que ele traz de volta é a de antes (a guardada), não a de agora.
   * As mudanças de uma vez têm o mesmo instante, sempre depois do último evento do PROMeiro na Produção (o desfazer
   * acha a mudança pelo instante). Dentro da transação de quem chama (#515: o reenvio passa o roteiro e anota a versão
   * na dele), vale como parte dela (o savepoint).
   * @param mudancas [{ tipo: 'etapa' | 'designer-entrou' | 'designer-saiu', antes, depois, por? }]; `por` ({ email, nome })
   *   é o autor daquela mudança, quando não é `quem` (juntar cards, #495: a marca de quem marcou no card que saiu)
   * @param quem { email, nome } (o nome do designer)
   * @returns { em, ids }: o instante e os ids dos eventos, na ordem das mudanças
   */
  function doPROMeiro(id, mudancas, quem, { desfaz = null, semNiveis = false } = {}) {
    let em = new Date().toISOString();
    const ultimo = q.ultimoDoPROMeiro.get(id, ORIGEM_PROMEIRO)?.quando;
    if (ultimo && ultimo >= em) em = new Date(Date.parse(ultimo) + 1).toISOString();
    const ids = [];
    db.exec('SAVEPOINT do_promeiro');
    try {
      comAsMarcas(id, () => {
        for (const { por = quem, ...ev } of mudancas) {
          const novo = randomUUID();
          q.anotarDoPROMeiro.run(novo, id, ev.tipo, ev.campo ?? null, ev.antes ?? null, ev.depois ?? null, por.email, por.nome, em, ORIGEM_PROMEIRO, desfaz, em);
          ids.push(novo);
          mudarAProducao(id, { ...ev, quando: em }, em, []);
          if (ev.tipo === 'etapa' && ev.depois === 'entregue' && !desfaz) q.entregueAgora.run(em, id);
        }
      }, { semNiveis });
      db.exec('RELEASE do_promeiro');
      return { em, ids };
    } catch (e) {
      db.exec('ROLLBACK TO do_promeiro');
      db.exec('RELEASE do_promeiro');
      throw e;
    }
  }

  /**
   * O aviso do Padeiro (#139), numa transação: os eventos (a etapa, o designer que entrou ou "abriu-o-projeto"), com
   * quem (o Padeiro e o nome do designer da chave), a hora da abertura (`quando`) e a origem Padeiro. A regra do
   * conflito é a da releitura e do aviso do Trello: o evento mais velho que o último da mesma família fica só no
   * histórico; os outros mudam a Produção. Nada vai ao Teable.
   * As ações da janela do After (#147) também passam por aqui: o fogo (que fica só no evento; o nível muda fora), a
   * entrega (a data da entrega é a da ação), a volta e o desfazer (`desfaz`: o id do evento desfeito). `acao` é o
   * identificador da ação do Padeiro, o mesmo nos eventos dela.
   * @param mudancas [{ tipo: 'etapa' | 'designer-entrou' | 'designer-saiu' | 'abriu-o-projeto' | 'arte-…' | 'fogo', campo?, antes, depois }]
   * @param quem { id, nome }
   */
  function doPadeiro(id, mudancas, quem, quando, { acao = null, desfaz = null } = {}) {
    const em = new Date().toISOString();
    db.exec('BEGIN');
    try {
      for (const ev of mudancas) {
        const vale = ev.tipo !== 'abriu-o-projeto' && !atrasado(id, { ...ev, quando });
        q.anotarDoPadeiro.run(randomUUID(), id, ev.tipo, ev.campo ?? null, ev.antes ?? null, ev.depois ?? null, quem.id, quem.nome, quando, ORIGEM_PADEIRO, desfaz, acao, em);
        if (vale) mudarAProducao(id, { ...ev, quando }, em, []);
        if (vale && ev.tipo === 'etapa' && ev.depois === 'entregue' && !desfaz) q.entregueAgora.run(quando, id);
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }

  /**
   * A Produção como a janela do After mostra (#146): a Produção, a meta do Roteiro ligado ({} sem ele), o fogo guardado
   * nela (#174: as marcas { chave: 2 | 3 } da Produção sem Roteiro, ou as que ainda não passaram para ele) e as artes de
   * `artesFeitas`, cada feita com quem a marcou por último e quando (null quando o PROMeiro não sabe: a marcada antes
   * dos eventos). null sem a Produção ou arquivada.
   * O uso de IA guardado nela (#548) vem em `ias`, como o fogo, e os de quem tem o nome de outra arte, em `aParte`.
   * @returns { producao, meta, fogos, ias, aParte, artes: [{ nome, itens, feita, marcada: { por, em } | null }] } | null
   */
  function naJanela(id) {
    const l = typeof id === 'string' && id ? q.doId.get(id) : null;
    if (!l || l.arquivada || l.apagada) return null;
    const p = daLinha(l);
    const ultima = new Map();
    // #399: quem marcou pela autoria do Trello (a marca do membro do token é a da automação, ou a de quem fez de verdade)
    for (const e of comAutoria(q.marcadasDe.all(p.id).map(doEvento))) ultima.set(chaveDeArte(String(e.depois ?? '')), { por: e.quem?.nome ?? '', em: e.quando });
    const artes = artesFeitas(p).map((a) => {
      const vezes = a.feita ? [a.nome, ...a.itens].map((x) => ultima.get(chaveDeArte(x))).filter(Boolean) : [];
      return { ...a, marcada: vezes.sort((x, y) => (x.em < y.em ? 1 : -1))[0] ?? null };
    });
    return { producao: p, meta: metaDoRoteiroDe(l), fogos: marcasDaLinha(l, 'fogo'), ias: marcasDaLinha(l, 'ia'), aParte: marcasAParteDaLinha(l).aParte, artes };
  }

  /**
   * As artes (com `feita`) e a etapa de várias Produções numa leitura só, como `naJanela` as conta: o que as etiquetas
   * automáticas do card precisam (a tela de produções inteira, sem ler a janela de cada uma). Sem a Produção, arquivada
   * ou apagada, ela não entra (como o null de `naJanela`).
   * @returns Map id → { artes: [{ nome, itens, feita }], etapa }
   */
  function artesDeVarias(ids) {
    const r = new Map();
    for (const l of q.dosIds.all(JSON.stringify([...new Set(ids)]))) {
      if (l.arquivada || l.apagada) continue;
      const p = daLinha(l);
      r.set(p.id, { artes: artesFeitas(p), etapa: p.etapa });
    }
    return r;
  }

  const gravarMarcas = (id, marca, marcas) => (marca === 'ia' ? q.mudarIas : q.mudarFogos).run(JSON.stringify(marcas ?? {}), new Date().toISOString(), id);

  /**
   * O fogo (#174) ou o uso de IA (#548, `marca: 'ia'`) de uma arte da Produção sem Roteiro, guardado nela, pela regra
   * do Roteiro: com `nivel`, fica nesse nível; sem ele, sobe um. Com `gravar: false` (a ação atrasada), só diz o que
   * seria.
   * @returns { antes, depois } (os níveis), ou null sem a Produção
   */
  function fogoNaProducao(id, chave, { nivel = null, gravar = true, marca = 'fogo' } = {}) {
    const l = q.doId.get(id);
    if (!l) return null;
    const { marcas, antes, depois } = MARCAS_DA_ARTE[marca].noNivel(marcasDaLinha(l, marca), chave, nivel);
    if (gravar) gravarMarcas(id, marca, marcas);
    return { antes, depois };
  }

  /** Esvazia o fogo (ou o uso de IA, `marca: 'ia'`) guardado na Produção (#174): passou para o Roteiro ligado, ou a arte
      mudou nele. Só a arte `chave`, quando dada. */
  function soltarFogos(id, chave = null, marca = 'fogo') {
    const l = q.doId.get(id);
    if (!l) return;
    const atuais = marcasDaLinha(l, marca);
    const resto = chave === null ? {} : Object.fromEntries(Object.entries(atuais).filter(([k]) => k !== chave));
    if (JSON.stringify(resto) !== JSON.stringify(atuais)) gravarMarcas(id, marca, resto);
  }

  /** As Produções com Roteiro ligado que ainda guardam fogo ou uso de IA (#174, #548): ainda têm de passar para ele. */
  const comFogoParaPassar = () => q.comFogoParaPassar.all().map((l) => l.id);

  /**
   * Marca ou desmarca uma arte pela janela do After (#146): os itens dela que mudam (marcar: os que não estão marcados;
   * desmarcar: os marcados, e o nome dela, quando é ele que está), como eventos do aviso do Padeiro (`doPadeiro`, a
   * origem Padeiro, a regra do conflito na família de cada item). Nada vai ao Trello nem ao Teable.
   * @returns os eventos gravados ([] quando a arte já estava assim), ou null quando a Produção não tem essa arte
   */
  function arteDoPadeiro(id, nome, feita, quem, quando, acao = null) {
    const p = q.doId.get(id) ? daLinha(q.doId.get(id)) : null;
    const arte = p && artesFeitas(p).find((a) => chaveDeArte(a.nome) === chaveDeArte(String(nome ?? '')));
    if (!arte) return null;
    const marcadas = new Set(p.artesMarcadas.map(chaveDeArte));
    const desmarcar = [...new Set([arte.nome, ...arte.itens])].filter((x) => marcadas.has(chaveDeArte(x)));
    const itens = feita ? arte.itens.filter((x) => !marcadas.has(chaveDeArte(x))) : desmarcar;
    const mudancas = itens.map((x) => (feita ? { tipo: 'arte-marcada', antes: null, depois: x } : { tipo: 'arte-desmarcada', antes: x, depois: null }));
    if (mudancas.length) doPadeiro(p.id, mudancas, quem, quando, { acao });
    return mudancas.map((m) => m.tipo);
  }

  /**
   * O que muda na Produção quando a arte é marcada, desmarcada, apagada, devolvida ou incluída no card aberto da tela
   * de produções (#160), sem gravar nada: a arte (a de vários tipos é uma só, como na janela do After, `artesFeitas`) e
   * os eventos de cada item dela. Marcar e desmarcar são os da janela; apagar tira todos os itens da arte (a apagada
   * guarda as marcas, para o desfazer); `voltar` (o desfazer do apagar) devolve os itens apagados da arte; `incluir`
   * põe uma arte nova (o nome vira um item).
   * @param acao 'marcar' | 'desmarcar' | 'apagar' | 'voltar' | 'incluir'
   * @returns { arte: { nome, itens, feita }, mudancas: [{ tipo, antes, depois }] } ([] quando já estava assim), ou null
   *   quando a Produção não tem essa arte (ou, no `voltar`, não a tem apagada; no `incluir`, já a tem)
   */
  function mudancasDaArte(id, nome, acao) {
    const l = q.doId.get(id);
    if (!l) return null;
    const p = daLinha(l);
    const k = chaveDeArte(String(nome ?? ''));
    if (!k) return null;
    if (acao === 'incluir') {
      if (artesAgrupadas(p.artes).some((a) => chaveDeArte(a.nome) === k || a.itens.some((i) => chaveDeArte(i) === k))) return null;
      const item = String(nome).trim();
      return { arte: { nome: item, itens: [item], feita: false }, mudancas: [{ tipo: 'arte-incluida', antes: null, depois: item }] };
    }
    if (acao === 'voltar') {
      // as artes de antes do apagar: as da produção da arte e as incluídas, com as apagadas
      const todas = artesAgrupadas([...artesDaColuna(l), ...lista(l.artes_novas), ...lista(l.artes_apagadas)]);
      const arte = todas.find((a) => chaveDeArte(a.nome) === k);
      const apagadas = new Set(lista(l.artes_apagadas).map(chaveDeArte));
      const itens = arte ? arte.itens.filter((i) => apagadas.has(chaveDeArte(i))) : [];
      if (!itens.length) return null;
      return { arte: { ...arte, feita: false }, mudancas: itens.map((i) => ({ tipo: 'arte-incluida', antes: null, depois: i })) };
    }
    const arte = artesFeitas(p).find((a) => chaveDeArte(a.nome) === k);
    if (!arte) return null;
    const marcadas = new Set(p.artesMarcadas.map(chaveDeArte));
    if (acao === 'apagar') return { arte, mudancas: arte.itens.map((i) => ({ tipo: 'arte-apagada', antes: i, depois: null })) };
    const feita = acao === 'marcar';
    const desmarcar = [...new Set([arte.nome, ...arte.itens])].filter((x) => marcadas.has(chaveDeArte(x)));
    const itens = feita ? arte.itens.filter((x) => !marcadas.has(chaveDeArte(x))) : desmarcar;
    return { arte, mudancas: itens.map((x) => (feita ? { tipo: 'arte-marcada', antes: null, depois: x } : { tipo: 'arte-desmarcada', antes: x, depois: null })) };
  }

  /** A Produção do aviso do Padeiro (#139): pelo id dela, pelo card (a mais recente, como o aviso do Trello) ou pelo
      filme (a mais recente, sem as arquivadas). null sem nenhuma. */
  function doAviso({ producao, card, filme }) {
    const id = producao || (card ? q.daUltimaDoCard.get(card)?.id : null) || (filme ? q.daUltimaDoFilme.get(filme)?.id : null);
    const l = id ? q.doId.get(id) : null;
    return l ? daLinha(l) : null;
  }

  /**
   * A última mudança da etapa da Produção (#112), para o desfazer: o evento da etapa mais recente, de onde vier, e as
   * mudanças feitas junto com ele (quando é do PROMeiro). null sem nenhum evento da etapa.
   * @returns { id, tipo, antes, depois, quem, origem, desfaz, quando, junto: [{ tipo, antes, depois }] } ou null
   */
  function ultimaMudanca(id) {
    const e = q.ultimaDaEtapa.get(id, ...DA_ETAPA);
    if (!e) return null;
    const junto = e.origem === ORIGEM_PROMEIRO && e.quem_id ? q.juntoCom.all(id, ORIGEM_PROMEIRO, e.quem_id, e.quando) : [e];
    const doEv = (x) => ({ tipo: x.tipo, antes: x.antes ?? null, depois: x.depois ?? null });
    return { id: e.id, ...doEv(e), quem: e.quem_id ?? null, quemNome: e.quem_nome ?? null, origem: e.origem ?? null, desfaz: e.desfaz ?? null, quando: e.quando, junto: junto.map(doEv) };
  }

  /**
   * A última mudança da etapa ou dos designers da Produção (#147), para o desfazer da janela do After: o evento mais
   * recente dessas famílias, de onde vier, e os da mesma ação do Padeiro (quando é dele). null sem nenhum.
   * @returns { id, quem, origem, acao, desfaz, quando, junto: [{ tipo, antes, depois }] } ou null
   */
  function ultimaDaJanela(id) {
    const e = q.ultimoDoDesfazer.get(id, ...DO_DESFAZER);
    if (!e) return null;
    const doEv = (x) => ({ tipo: x.tipo, antes: x.antes ?? null, depois: x.depois ?? null });
    const junto = e.origem === ORIGEM_PADEIRO && e.quem_id && e.acao_do_padeiro ? q.daAcao.all(id, e.quem_id, e.acao_do_padeiro, ...DO_DESFAZER) : [e];
    // a etapa primeiro, como a ação gravou
    junto.sort((a, b) => Number(b.tipo === 'etapa') - Number(a.tipo === 'etapa'));
    return { id: e.id, quem: e.quem_id ?? null, origem: e.origem ?? null, acao: e.acao_do_padeiro ?? null, desfaz: e.desfaz ?? null, quando: e.quando, junto: junto.map(doEv) };
  }

  /**
   * A releitura da produção da arte (ADR 0006: lê do Teable): cada linha relida é comparada com a Produção guardada
   * (src/modelo/eventosDoTeable.ts), numa transação. A linha nova vira Produção, com o evento "criada"; a que já existe
   * recebe os eventos do que mudou e passa a ser o que o Teable diz (a linha igual não é regravada). A chave do evento
   * não repete: a mesma linha relida duas vezes não duplica.
   * @param linhas as linhas da produção da arte relidas (servidor/trello.mjs, producaoAlteradaDesde)
   * @returns { lidas, novas, mudadas, anotados }
   */
  function reler(linhas, pracas = pracasRegistradas(), agora = new Date().toISOString()) {
    const r = { lidas: linhas?.length ?? 0, novas: 0, mudadas: 0, anotados: 0 };
    if (!linhas?.length) return r;
    const roteiros = roteirosDosCards();
    db.exec('BEGIN');
    try {
      for (const l of linhas) {
        if (!l?.registro || ignorarCard({ claquete: l.claquete })) continue;
        const p = producaoDaLinha(l, { roteiro: l.card ? roteiros.get(l.card) : null }, pracas);
        if (p.cardId && !q.existe.get(p.teableRegistro)) q.adotar.run(p.teableRegistro, p.cardId);
        const atual = q.doRegistro.get(p.teableRegistro);
        const antes = atual ? { etapa: atual.etapa, designers: JSON.parse(atual.designers ?? '[]'), praca: atual.praca, prioridade: atual.prioridade ?? null, complexidade: atual.complexidade ?? null } : null;
        // conflito (#110): o que a linha diz e que é mais velho que o último evento da mesma família (o "pegar" do
        // PROMeiro que o n8n ainda não levou ao Teable) não volta a Produção nem vira evento; vale o mais recente
        const eventos = eventosDaReleitura(antes, l, { pracas, agora }).filter((ev) => !atual || !atrasado(atual.id, ev));
        const valores = colunasDa(p, l, agora);
        if (atual) manterOMaisRecente(atual, valores, l, pracas, eventos);
        // a linha igual à guardada (a releitura pega de novo as do fim da janela) não é regravada
        const igual = atual && DA_RELEITURA.every((c) => (atual[c] ?? null) === (valores[c] ?? null)) && (!valores.filme_id || atual.filme_id === valores.filme_id) && (valores.etiquetas_trello === '[]' || atual.etiquetas_trello === valores.etiquetas_trello);
        if (!igual) {
          q.relida.run(randomUUID(), p.teableRegistro, agora, ...COLUNAS.map((c) => valores[c]));
          if (atual) r.mudadas++;
          else r.novas++;
        }
        const id = atual?.id ?? q.doRegistro.get(p.teableRegistro)?.id;
        for (const ev of eventos) r.anotados += Number(q.anotarDoTeable.run(randomUUID(), id, ev.tipo, ev.campo ?? null, ev.antes ?? null, ev.depois ?? null, ev.quando, ev.chave, agora).changes ?? 0);
      }
      // os designers do envio (#282) da Produção que a releitura acabou de criar
      r.anotados += aplicarDesignersDoEnvio(agora);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    return r;
  }

  /**
   * O prazo de agora foi posto à mão no PROMeiro (#366)? É o do último "campo mudado: prazo" (o card aberto) ou, sem
   * nenhum, o da Produção do Pedido avulso (o prazo do pedido). O resto (o que veio do due do Trello) não é.
   */
  function prazoAMao(l) {
    const ultimo = q.ultimoPrazoAMao.get(l.id);
    if (ultimo) return mesmoInstante(ultimo.depois, l.prazo_em);
    return !!q.temPedido.get(l.id);
  }

  /**
   * Os cards de filme (#239, src/modelo/cardsDeFilme.ts) no SQLite, numa transação. O card que já é Produção da
   * produção da arte (tem o registro do Teable) fica com ela: o Teable manda, e nada duplica. O card de filme que ainda
   * não é Produção vira uma (com `criar`), com o evento "criada". O que o PROMeiro criou acompanha o card: o que mudou
   * (a etapa, os designers, as artes marcadas) vira evento; o due não é prazo (o prazo é o definido no PROMeiro) com a chave do card, e o evento mais velho que o
   * último da mesma família (o "pegar" feito no PROMeiro depois que o Trello foi lido) fica de fora; o resto (o nome, a
   * praça, as artes do checklist, o filme) é o do card. #365: a Produção comum do card (sem o registro do Teable) que
   * ganhou a etiqueta dos Filmes (`deFilme`) vira card de filme, a mesma, e passa a acompanhar o card; #366: o prazo
   * que veio do due do Trello sai (o due não é prazo no card de filme), e o posto à mão no PROMeiro fica (prazoAMao).
   * @param itens [{ producao: ProducaoDoCardDeFilme, criar, deFilme }]
   * @param quando o instante em que o Trello foi lido (ISO)
   * @returns { lidos, novas, mudadas, anotados }
   */
  function dosCardsDeFilme(itens, quando, agora = new Date().toISOString()) {
    const r = { lidos: itens?.length ?? 0, novas: 0, mudadas: 0, anotados: 0 };
    if (!itens?.length) return r;
    db.exec('BEGIN');
    try {
      for (const { producao: p, criar, deFilme } of itens) {
        if (!p?.cardId) continue;
        const atual = q.daUltimaDoCard.get(p.cardId);
        const guardada = atual ? q.doId.get(atual.id) : null;
        const virou = !!guardada && !guardada.teable_registro && !guardada.card_de_filme && !!deFilme;
        if (virou) {
          q.virarCardDeFilme.run(agora, guardada.id);
          guardada.card_de_filme = 1;
          if (guardada.prazo_em && !prazoAMao(guardada)) q.tirarPrazoDoDue.run(agora, guardada.id);
        }
        if (guardada && (guardada.teable_registro || !guardada.card_de_filme)) continue;
        if (!guardada) {
          if (!criar) continue;
          const id = randomUUID();
          q.criarDoCardDeFilme.run(id, p.claquete, p.praca, p.etapa, p.marcador, JSON.stringify(p.designers), JSON.stringify(p.artes), JSON.stringify(p.artesMarcadas), p.entradaEm ?? quando, p.etapa === 'entregue' ? quando : null, p.exibicaoEm, p.cardId, p.filmeId, p.filmeTitulo, p.arquivada ? 1 : 0, p.prioridade, JSON.stringify(p.etiquetas ?? []), agora, agora);
          const em = p.entradaEm ?? quando;
          q.anotarDoTeable.run(randomUUID(), id, 'criada', null, null, p.etapa, em, `trello-filme:${p.cardId}:criada`, agora);
          r.novas++;
          r.anotados++;
          continue;
        }
        const antes = { etapa: guardada.etapa, designers: lista(guardada.designers), artesMarcadas: lista(guardada.artes_marcadas) };
        const eventos = eventosDoCardDeFilme(antes, p, quando).filter((ev) => !atrasado(guardada.id, ev));
        for (const ev of eventos) {
          const n = Number(q.anotarDoTeable.run(randomUUID(), guardada.id, ev.tipo, ev.campo ?? null, ev.antes ?? null, ev.depois ?? null, ev.quando, ev.chave, agora).changes ?? 0);
          r.anotados += n;
          if (n) mudarAProducao(guardada.id, ev, agora, []);
        }
        const mudou = guardada.claquete !== p.claquete || (guardada.praca ?? '') !== p.praca || (guardada.marcador ?? '') !== p.marcador || guardada.artes !== JSON.stringify(p.artes) || (guardada.prioridade ?? null) !== p.prioridade || (p.filmeId && guardada.filme_id !== p.filmeId) || (p.variosFilmes && (guardada.filme_id || guardada.filme_titulo)) || (p.exibicaoEm && guardada.exibicao_em !== p.exibicaoEm) || (guardada.etiquetas_trello ?? '[]') !== JSON.stringify(p.etiquetas ?? []);
        if (mudou) q.mudarDoCardDeFilme.run(p.claquete, p.praca, p.marcador, JSON.stringify(p.artes), p.variosFilmes ? 1 : 0, p.filmeId, p.variosFilmes ? 1 : 0, p.filmeTitulo, p.exibicaoEm, p.prioridade, JSON.stringify(p.etiquetas ?? []), agora, guardada.id);
        if (mudou || eventos.length || virou) r.mudadas++;
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    return r;
  }

  /** Quanto tempo os designers do envio esperam a Produção do card (a releitura do Teable) antes de sair. */
  const ESPERA_DO_ENVIO_MS = 7 * 86_400_000;

  /**
   * Os designers do envio (#282) nas Produções que já existem: cada membro que o card ganhou no envio (o designer do card
   * do filme, na sessão) e que ela ainda não tem entra como designer, com o evento "designer-entrou". O que espera a Produção há mais de uma semana sai. Nada vai ao Trello (o membro já está lá).
   * @returns quantos designers entraram
   */
  function aplicarDesignersDoEnvio(agora = new Date().toISOString()) {
    let n = 0;
    for (const pendente of q.designersDoEnvio.all()) {
      const id = q.daUltimaDoCard.get(pendente.card_id)?.id;
      if (!id) {
        if (Date.parse(agora) - Date.parse(pendente.em) > ESPERA_DO_ENVIO_MS) q.tirarDesignersDoEnvio.run(pendente.card_id);
        continue;
      }
      const tem = lista(q.daProducao.get(id)?.designers);
      for (const nome of lista(pendente.nomes)) {
        if (tem.some((d) => nomeComparavel(d) === nomeComparavel(nome))) continue;
        // no instante em que entra na Produção (depois da linha do Teable que a criou, que ainda não tem o membro): a
        // releitura da mesma linha não o tira
        const ev = { tipo: 'designer-entrou', antes: null, depois: nome, quando: agora, quem: null, acao: `envio-membro:${pendente.card_id}:${nomeComparavel(nome)}` };
        const anotado = Number(q.anotarDoTeable.run(randomUUID(), id, ev.tipo, null, null, nome, ev.quando, ev.acao, agora).changes ?? 0);
        if (anotado && !atrasado(id, ev)) {
          mudarAProducao(id, ev, agora, []);
          // #354: a Produção que o envio criou já nasce com o designer: a regra da etapa do aviso (#322, o designer
          // leva a Produzindo), como o membro que o aviso do card traria (e que, depois disto, chega repetido)
          mudarPeloAviso(id, ev, agora);
          n++;
        }
      }
      q.tirarDesignersDoEnvio.run(pendente.card_id);
    }
    return n;
  }

  /** Os eventos (como doEvento devolve) pela autoria do Trello (#399): a ação de uma automação (feita por um app, ou
      pelo membro do token) leva o nome de quem fez de verdade ou "automação do Trello", com a marca `automacao`. */
  function comAutoria(eventos) {
    const autoria = autoriaDosEventos(eventos, membroDoToken(), pessoasDoTrello());
    return eventos.map((e, i) => {
      const { nome, automacao } = autoria[i];
      const comNome = e.quem && nome !== e.quem.nome ? { ...e, quem: { ...e.quem, nome: nome ?? '' } } : e;
      return automacao ? { ...comNome, automacao: true } : comNome;
    });
  }

  /**
   * #418: o nome de quem fez uma ação do Trello fora da linha do tempo (a marca "mudou" da arte, o histórico do
   * roteiro), pela mesma regra da autoria (`autoriaDosEventos`): o nome do cadastro casado pelo id do membro (#408), e o
   * membro do token ou um app, "automação do Trello" (#399).
   * @param quem { id, nome, app? } o membro da ação, como o Trello manda
   */
  function nomeDoAutorNoTrello(quem) {
    if (!quem) return null;
    return autoriaDosEventos([{ tipo: 'trello', depois: null, quando: '', quem: { id: String(quem.id ?? ''), nome: String(quem.nome ?? '') }, app: quem.app ?? null }], membroDoToken(), pessoasDoTrello())[0].nome;
  }

  /**
   * A Linha do tempo (#89) de uma Produção, pelo id dela ou pelo card (o card com mais de uma: a mais recente, como o
   * aviso). Só o que a leitura precisa, para qualquer pessoa logada: o estado de agora e os eventos em ordem, com o
   * nome de quem fez; sem os ids do Trello (o do membro e o da ação).
   * @returns { producao, eventos }; sem Produção, { producao: null, eventos: [] }
   */
  function linhaDoTempo({ card, producao }) {
    const id = producao || (card ? q.daUltimaDoCard.get(card)?.id : null);
    const l = id ? q.doId.get(id) : null;
    if (!l) return { producao: null, eventos: [] };
    const p = daLinha(l);
    return {
      producao: { id: p.id, claquete: p.claquete, etapa: p.etapa, entradaEm: p.entradaEm, entregaEm: p.entregaEm, artes: p.artes, artesQuantidade: p.artesQuantidade, arquivada: p.arquivada },
      // #403: quem fez sempre que se sabe; o evento gravado só com o nome (sem o id) leva o nome e a marca `quemSemId`
      eventos: (() => {
        const linhas = q.eventosDe.all(l.id);
        return comAutoria(linhas.map(doEvento)).map(({ quem, acao, app, ...e }, i) => {
          const soONome = !quem && !linhas[i].quem_id ? String(linhas[i].quem_nome ?? '').trim() : '';
          return { ...e, quem: quem?.nome || soONome || null, ...(soONome ? { quemSemId: true } : {}) };
        });
      })(),
    };
  }

  /**
   * A Produção aberta na tela de produções (#113): a linha do tempo (o estado de agora e os eventos, como em
   * `linhaDoTempo`), as artes do checklist (marcadas ou não) e o link do card no Trello (o endereço pelo id do card,
   * sem ler o Trello; null sem card). Para qualquer pessoa logada, como a linha do tempo.
   * @returns { producao, eventos, artes, trello } | null sem a Produção
   */
  function aberta(id) {
    const l = id ? q.doId.get(id) : null;
    // a apagada no card aberto (#297) não abre (o desfazer a devolve)
    if (!l || l.apagada) return null;
    const p = daLinha(l);
    // o card fora do Trello (#297): sem o link, com a marca
    const fora = p.cardId && p.foraDoTrello;
    return { ...linhaDoTempo({ producao: l.id }), artes: artesDoChecklist(p), trello: p.cardId && !fora ? `https://trello.com/c/${encodeURIComponent(p.cardId)}` : null, ...(fora ? { foraDoTrello: true } : {}) };
  }

  // as leituras do histórico inteiro, que muitas telas pedem: guardadas enquanto nenhuma Produção, Roteiro ou envio muda
  // (nem as praças, os códigos de versão e as atrações, que leem a data e as versões da claquete)
  const guardada = criarLeituraGuardada(db, () => [pracasRegistradas(), codigosRegistrados(), vocabularioRegistrado()]);

  /**
   * As Produções que entraram desde `desde` (ISO), como a Pauta mostra (#96, src/modelo/pauta.ts,
   * ProducaoNaPauta): as artes a produzir sem repetir (a conta da agenda, `artesDaProducao`; sem a lista, a quantidade
   * da coluna), quantas já estão prontas (marcadas no checklist, a conta da janela do After, #146), a prioridade ALTA
   * da produção da arte, a atração (a escolhida no card aberto, a do Roteiro ou a do filme; sem elas, `atracaoDaClaquete`)
   * e o Roteiro ligado (o mock-up: o roteiro anexado na ficha da claquete).
   * @param atracaoDaClaquete (claquete) => nome, ou ''
   */
  function naPauta(desde, atracaoDaClaquete = null) {
    const hoje = hojeEmSaoPaulo();
    // guardada pelo dia: quem pede "os últimos 120 dias" manda um instante novo a cada vez
    const doDia = String(desde).slice(0, 10);
    const linhas = guardada.ler(`naPauta|${hoje}|${doDia}`, () => q.daPauta.all(doDia).map((l) => comoNaPauta(l, hoje)));
    return linhas.filter((x) => x.naTela.entradaEm === null || x.naTela.entradaEm >= desde).map((x) => comAAtracaoNaPauta(x, atracaoDaClaquete));
  }

  /** A `naPauta` sem a atração da claquete, a mesma lista enquanto nada muda: o cruzamento da Pauta só lê as chaves dela
      uma vez. `desde` precisa ser o mesmo instante para o mesmo dia. */
  const naPautaRepartida = (desde) => guardada.ler(`naPautaRepartida|${hojeEmSaoPaulo()}|${desde}`, () => naPauta(desde));

  /** As Produções pedidas como a `naPauta` mostra, de qualquer data de entrada (o card aberto, a página da campanha). */
  function naPautaPorId(ids) {
    const hoje = hojeEmSaoPaulo();
    return q.daPautaPorId.all(JSON.stringify([...ids])).map((l) => comAAtracaoNaPauta(comoNaPauta(l, hoje), null));
  }

  /** A linha do banco como a pauta mostra (`naTela`), e o que a atração dela lê. O resultado fica guardado (`guardada`):
      só pode depender da linha, do dia (`hoje`) e do que `criarLeituraGuardada` recebe (as praças, os códigos de versão
      e o vocabulário). Nada de outra configuração, de arquivo nem da hora: a tela ficaria com o dado velho, e o teste
      dos gatilhos só vê o que sai do banco. */
  function comoNaPauta(l, hoje) {
    const feitas = artesFeitas({ artes: artesQueValem(l), artesMarcadas: lista(l.artes_marcadas), etapa: l.etapa });
    // as artes de cada versão (#407): a arte que diz a versão ("…HOJE" é a H), pronta ou não
    const porVersao = artesPorVersao(feitas, l.claquete, hoje, l.etapa);
    const naTela = {
      id: l.id,
      claquete: l.claquete,
      praca: l.praca ?? '',
      etapa: l.etapa,
      artes: artesAProduzir(l),
      prontas: feitas.filter((a) => a.feita).length,
      ...(Object.keys(porVersao).length ? { artesPorVersao: porVersao } : {}),
      designers: JSON.parse(l.designers ?? '[]'),
      ...comAsArtesDeCadaUm(l, feitas),
      alta: altaDaLinha(l),
      entradaEm: l.entrada_em ?? null,
      entregaEm: l.entrega_em ?? null,
      ...comALetraEVersao(l),
      ...(l.escrito_de ? { escrito: l.escrito_de } : {}),
    };
    return { naTela, roteiro: l.roteiro_id, atracao: { atracao: l.atracao, filme_titulo: l.filme_titulo, claquete: l.claquete, programa: programaDaLinha(l) } };
  }

  /** Quantas artes são de cada designer (#541), só nas Produções em que alguém foi posto numa arte: a arte de duas
      pessoas conta para as duas, e a sem ninguém, para nenhuma. */
  function comAsArtesDeCadaUm(l, feitas) {
    if (!l.designers_das_artes || l.designers_das_artes === '{}') return {};
    const quem = designersDasArtesDaLinha(l);
    const artesDe = {};
    for (const nome of feitas.flatMap((a) => quem[chaveDeArte(a.nome)] ?? [])) artesDe[nome] = (artesDe[nome] ?? 0) + 1;
    return Object.keys(artesDe).length ? { artesDe } : {};
  }

  /** A Produção da pauta com a atração, por último: ela depende do cadastro, e o resto só do banco. */
  function comAAtracaoNaPauta(x, atracaoDaClaquete) {
    const atracao = atracaoPeloPrograma(x.atracao, x.atracao.programa, atracaoDaClaquete ?? (() => ''));
    return { ...x.naTela, ...(atracao ? { atracao } : {}), ...atracaoDoFilme(x.atracao, x.atracao.programa, atracaoDaClaquete ?? (() => '')), ...(x.roteiro ? { roteiro: x.roteiro } : {}) };
  }

  /**
   * Quantas Produções cada atração tem (a correção de grafia, #116), todas (as arquivadas também): a atração vem do
   * Roteiro ligado ou, sem ele, de `atracaoDaClaquete`.
   * @param atracaoDaClaquete (claquete) => nome, ou ''
   * @returns { [nome da atração]: n }
   */
  function porAtracao(atracaoDaClaquete = () => '') {
    const saida = {};
    for (const l of q.paraContar.all()) {
      let programa = '';
      try {
        programa = String(JSON.parse(l.roteiro_meta ?? 'null')?.programa ?? '').trim();
      } catch {
        // meta ilegível: a atração sai da claquete
      }
      const nome = programa || atracaoDaClaquete(l.claquete);
      if (nome) saida[nome] = (saida[nome] ?? 0) + 1;
    }
    return saida;
  }

  /**
   * As Produções da tela de produções (#109, src/modelo/producoesPorPraca.ts, CardDaProducao): as de Entrada e
   * Produzindo e as entregues desde `desde` (ISO), sem as arquivadas. As artes a produzir são a conta da agenda
   * (`artesDaProducao`; sem a lista, a quantidade da coluna); o prazo é só o definido (#222), com a exibição à parte
   * (`exibe`); o redator e o editor são os do Roteiro ligado. A
   * atração vem do Roteiro ligado, do filme ou, sem os dois, de `atracaoDaClaquete`. Nada do Trello: o card só diz se
   * existe (sem o id).
   * @param atracaoDaClaquete (claquete) => nome, ou ''
   */
  function naTela(desde, atracaoDaClaquete = () => '') {
    return q.naTela.all(desde).map(paraATela(atracaoDaClaquete));
  }

  /** Uma Produção das Pendências: a atração lida como na tela (`atracaoDaLinha`) e a escolhida no card (null: nenhuma) */
  const daPendencia = (atracaoDaClaquete) => (l) => ({
    id: l.id,
    claquete: l.claquete ?? '',
    praca: l.praca ?? '',
    cardId: l.card_id ?? null,
    entrega: (l.etapa === 'entregue' ? l.entrega_em : l.prazo_em) || null,
    atracao: atracaoDaLinha(l, atracaoDaClaquete),
    escolhida: l.atracao ?? null,
    // o Roteiro que ainda está no PROMeiro
    roteiro: l.roteiro_meta != null ? (l.roteiro_id ?? null) : null,
    redator: metaDaLinha(l).redator,
  });

  /**
   * As Produções das Pendências (#597): as não arquivadas nem apagadas que entraram desde `desde` (ISO), de qualquer
   * etapa, com a atração lida como na tela (`atracaoDaLinha`), a entrega (o dia em que saiu ou, antes disso, o prazo) e o
   * Roteiro ligado com o redator dele (#598).
   * @returns [{ id, claquete, praca, cardId, entrega, atracao, escolhida, roteiro, redator }]
   */
  function dasPendencias(desde, atracaoDaClaquete = () => '') {
    return q.dasPendencias.all(desde).map(daPendencia(atracaoDaClaquete));
  }

  /** Uma Produção como `dasPendencias` a lê, de qualquer jeito (arquivada, apagada); null sem ela. */
  function umaDasPendencias(id, atracaoDaClaquete = () => '') {
    const l = q.umaDasPendencias.get(id);
    return l ? daPendencia(atracaoDaClaquete)(l) : null;
  }

  /**
   * As Produções da Agenda da Fila: as que caem entre `de` e `ate` (AAAA-MM-DD, os dois inclusive) pelo critério
   * (`diaNaAgenda`) e as abertas sem data nele (a entregue sem data é história: acumularia para sempre). Cada uma com o card da tela e o andamento, como o /api/andamento dá.
   * @returns { ha (existe alguma Produção), cards: [{ roteiro, andamento }] }
   */
  function naAgenda({ de, ate, criterio, atracaoDaClaquete = () => '' }) {
    const datas = guardada.ler('daAgenda', () => q.daAgenda.all().map((l) => ({ ...l, exibe: diaNoAr(l.exibicao_em, l.claquete, l.entrada_em ?? l.criada_em) || '' })));
    const ids = [];
    for (const l of datas) {
      const dia = diaNaAgenda({ exibicao: l.exibe, entrada: l.entrada_em, entrega: l.entrega_em, prazo: l.prazo_em }, criterio);
      if (dia ? dia >= de && dia <= ate : l.etapa !== 'entregue') ids.push(l.id);
    }
    const tela = paraATela(atracaoDaClaquete);
    const cards = q.variasNaTela.all(JSON.stringify(ids)).map((l) => ({ roteiro: l.roteiro_id ?? null, andamento: { ...andamentoDaProducao(l), prazo: l.prazo_em || null, producao: l.id, card: tela(l) } }));
    return { ha: datas.length > 0, cards };
  }

  /** Uma Produção como o card da tela de produções mostra (a de `naTela`); null sem ela ou arquivada. */
  function umaNaTela(id, atracaoDaClaquete = () => '') {
    const l = q.umaNaTela.get(id);
    return l ? paraATela(atracaoDaClaquete)(l) : null;
  }

  /** Várias Produções como `umaNaTela`, numa leitura só: Map(id → card), sem as que não estão na tela. */
  function variasNaTela(ids, atracaoDaClaquete = () => '') {
    return new Map(q.variasNaTela.all(JSON.stringify([...new Set(ids)])).map(paraATela(atracaoDaClaquete)).map((c) => [c.id, c]));
  }

  /** Uma Produção como o card da tela mostra, também a arquivada (#180: a página da campanha), com `arquivada` e a
      entrada (`entradaEm`, #256); null sem ela. */
  function daCampanha(id, atracaoDaClaquete = () => '') {
    const l = q.umaDaCampanha.get(id);
    // a entrada (#256, o começo da barra do Gantt): a da produção da arte ou, sem ela, a criação no PROMeiro
    return l ? { ...paraATela(atracaoDaClaquete)(l), entradaEm: l.entrada_em ?? l.criada_em ?? null, arquivada: !!l.arquivada || l.etapa === 'arquivada' } : null;
  }

  /**
   * A busca da tela de produções (#161): as Produções do histórico todo (também as entregues há mais de 3 dias, que a
   * tela não mostra; sem as arquivadas) que têm todas as palavras do termo na claquete, na atração ou numa pessoa (os
   * designers, e o redator e o editor do Roteiro ligado) ou no nome de uma campanha dela (#181), cada palavra pelo começo de uma palavra e sem diferença de
   * caixa, acento e pontuação (`nomeComparavel`). As mais recentes primeiro, em páginas de `porPagina`, como o card da
   * tela mostra (o de `naTela`, com o dia da entrega em `entregaEm`).
   * @param campanhasDe (id) => [{ nome }]: as campanhas da Produção (servidor/campanhas.mjs, `porProducao`)
   * @returns { cards, total (as achadas, em todas as páginas), pagina, mais (há a página seguinte) }
   */
  function naBusca(termo, { pagina = 0, porPagina = POR_PAGINA_DA_BUSCA, atracaoDaClaquete = () => '', campanhasDe = () => [], apelidoDe = () => '', keysDe = () => [] } = {}) {
    const n = Math.max(0, Math.floor(Number(pagina)) || 0);
    if (!palavrasDaBusca(termo).length) return { cards: [], total: 0, pagina: 0, mais: false };
    // as palavras são conferidas na linha (a claquete, a atração, as pessoas e as campanhas, como o card mostra), e só
    // os cards da página são montados: montar o card de todo o histórico a cada tecla deixava a busca lenta
    const achadas = q.daBusca.all().filter((l) => {
      const meta = metaDaLinha(l);
      // a regra das palavras é a mesma do navegador (#350: a busca na visualização, src/modelo/buscaDasProducoes.ts)
      // #458: a mesma regra do card em todas as telas: também o apelido da Produção e as keys da atração
      const atracao = atracaoDaLinha(l, atracaoDaClaquete);
      return bateNosCampos(termo, [l.claquete, apelidoDe(l.id), atracao, ...keysDe(atracao), ...JSON.parse(l.designers ?? '[]'), meta.redator, meta.editor, ...campanhasDe(l.id).map((x) => x.nome)]);
    });
    const cards = achadas.slice(n * porPagina, (n + 1) * porPagina).map(paraATela(atracaoDaClaquete));
    return { cards, total: achadas.length, pagina: n, mais: (n + 1) * porPagina < achadas.length };
  }

  /** O redator e o editor do Roteiro ligado ('' sem eles, ou com a meta ilegível). */
  function metaDaLinha(l) {
    try {
      const m = JSON.parse(l.roteiro_meta ?? 'null') ?? {};
      return { redator: String(m.redator ?? '').trim(), editor: String(m.editor ?? '').trim() };
    } catch {
      return { redator: '', editor: '' };
    }
  }

  /** O redator e o editor do Roteiro ligado, para o card (#210): só os que ele diz. */
  function pessoasDoRoteiro(l) {
    const { redator, editor } = metaDaLinha(l);
    return { ...(redator ? { redator } : {}), ...(editor ? { editor } : {}) };
  }

  /** A atração do Roteiro ligado, ou ''. */
  function programaDaLinha(l) {
    try {
      return String(JSON.parse(l.roteiro_meta ?? 'null')?.programa ?? '').trim();
    } catch {
      // meta ilegível: a atração sai da claquete
      return '';
    }
  }

  /**
   * As Produções que mostram a atração, também as entregues e as arquivadas, com de onde o nome sai.
   * @param ehDela (nome) => boolean
   * @returns [{ id, nome, vemDe: 'escolhida' | 'roteiro' | 'filme' | 'claquete', roteiro (o id do Roteiro ligado) }]
   */
  function comAAtracao(ehDela, atracaoDaClaquete) {
    return q.comAAtracao.all().flatMap((l) => {
      const nome = atracaoDaLinha(l, atracaoDaClaquete);
      if (!nome || !ehDela(nome)) return [];
      const vemDe = l.atracao != null ? 'escolhida' : programaDaLinha(l) ? 'roteiro' : ehDela(l.filme_titulo) ? 'filme' : 'claquete';
      return [{ id: l.id, nome, vemDe, roteiro: l.roteiro_id }];
    });
  }

  /** A atração que o card mostra mudou de nome no cadastro: fica na linha do tempo, como a troca da atração. */
  function anotarNomeDaAtracao(id, antes, depois, quem) {
    const em = new Date().toISOString();
    q.anotarDoCadastro.run(randomUUID(), id, antes, depois, quem.email, quem.nome, em, ORIGEM_PROMEIRO, em);
  }

  /** A atração da Produção: a escolhida no card aberto (#160; '' é a desligada) vale sobre as outras; depois a do
      Roteiro ligado; depois a da claquete (`atracaoDaClaquete`: a sessão, pelo começo). No card da sessão e no card do
      filme (o da prévia), o filme é só o vínculo (o pôster e os caminhos do filme, #282, #312): a claquete que nomeia a
      sessão antes do filme ("SESSÃO DE SÁBADO 26/12 - SHREK (2001)") com a sessão fora do cadastro deixa o card sem
      atração, e o seletor oferece cadastrar (#281). Só o card de filme antigo da produção da arte, cuja claquete é o
      próprio filme ("Filme da Tarde 21/11"), fica com o filme. A mesma na tela de produções e na Pauta. */
  function atracaoDaLinha(l, atracaoDaClaquete) {
    return l.atracao ?? atracaoPeloPrograma(l, programaDaLinha(l), atracaoDaClaquete);
  }
  function atracaoPeloPrograma(l, programa, atracaoDaClaquete) {
    if (l.atracao != null) return l.atracao;
    const filme = String(l.filme_titulo ?? '').trim();
    return programa || atracaoDaClaquete(l.claquete) || (SESSAO_ANTES_DO_FILME.test(String(l.claquete ?? '')) ? '' : filme);
  }

  /** A atração é só o título do filme (sem escolha no card, sem a do Roteiro e sem a da claquete): o filme sem sessão. O
      valor segue nos caminhos e na busca; a tela não o mostra como atração. */
  function atracaoDoFilme(l, programa, atracaoDaClaquete) {
    return l.atracao == null && !programa && !atracaoDaClaquete(l.claquete) && !!atracaoPeloPrograma(l, programa, atracaoDaClaquete) ? { atracaoDoFilme: true } : {};
  }

  /** O pedido avulso que acabou de chegar à Produção na Entrada (#211): criado ou juntado nas últimas 24 horas. */
  function pedidoNovo(l) {
    if (l.etapa !== 'entrada') return false;
    const u = q.ultimoPedido.get(l.id);
    return !!u && (u.campo === 'criado' || u.campo === 'juntado') && Date.now() - Date.parse(u.quando) < PEDIDO_NOVO_MS;
  }

  /** O histórico do prazo sugerido (#293, src/modelo/prazoSugerido.ts): as entregues dos últimos `DIAS_DO_HISTORICO`
      dias, com a entrega, a exibição (a mesma do card, `diaNoAr`), a praça, a complexidade e as artes. */
  function historicoDoPrazo() {
    const desde = new Date(Date.now() - DIAS_DO_HISTORICO * 86_400_000).toISOString();
    const lido = guardada.ler(`historicoDoPrazo|${hojeEmSaoPaulo()}`, () =>
      q.historicoDoPrazo.all(desde).flatMap((l) => {
        const exibe = diaNoAr(l.exibicao_em, l.claquete, l.entrada_em ?? l.criada_em);
        return exibe ? [{ praca: l.praca ?? '', complexidade: nivelDaComplexidade(l.complexidade), artes: artesAProduzir(l), entregaEm: l.entrega_em, exibe }] : [];
      }),
    );
    // o que saiu dos 180 dias desde a leitura; sem nada para tirar, o mesmo array (a folga contada fica guardada por ele)
    return lido.every((e) => e.entregaEm >= desde) ? lido : lido.filter((e) => e.entregaEm >= desde);
  }

  /** O prazo sugerido (#293) de um card que ainda não é Produção (o rascunho do Pedido avulso): a praça, as artes e a
      exibição (AAAA-MM-DD); sem a complexidade, vale o grupo da praça. null sem sugestão. */
  function sugerirPrazo({ praca, artes, exibe }) {
    return prazoSugerido({ praca: praca ?? '', complexidade: null, artes: Number.isInteger(artes) && artes > 0 ? artes : null, exibe, prazo: null, etapa: 'entrada' }, historicoDoPrazo(), hojeEmSaoPaulo());
  }

  /** As artes do card da tela: a contagem (#146) e, #402, a lista (o nome e se está feita, pela mesma regra), só com
      artes. Na lista, os designers de cada arte (#541), os mesmos do card aberto. */
  function artesDoCard(l) {
    const feitas = artesFeitas({ artes: artesQueValem(l), artesMarcadas: lista(l.artes_marcadas), etapa: l.etapa });
    const designers = designersDasArtesDaLinha(l);
    const daArte = (a) => {
      const deles = designers[chaveDeArte(a.nome)];
      return { nome: a.nome, feita: a.feita, ...(deles ? { designers: deles } : {}) };
    };
    return { aProduzir: artesAProduzir(l), entregues: feitas.filter((a) => a.feita).length, ...(feitas.length ? { lista: feitas.map(daArte) } : {}) };
  }

  function paraATela(atracaoDaClaquete) {
    // o histórico do prazo sugerido, lido uma vez por leitura (e só quando algum card precisa)
    let historico = null;
    const sugerido = (l, exibe) => {
      if (l.prazo_em || l.etapa === 'entregue' || !exibe) return null;
      historico ??= historicoDoPrazo();
      return prazoSugerido({ praca: l.praca ?? '', complexidade: nivelDaComplexidade(l.complexidade), artes: artesAProduzir(l), exibe, prazo: null, etapa: l.etapa }, historico, hojeEmSaoPaulo());
    };
    return (l) => {
      // o dia em que vai ao ar (#222): a exibição ligada ou a data da claquete; só para mostrar, nunca é prazo
      const exibe = diaNoAr(l.exibicao_em, l.claquete, l.entrada_em ?? l.criada_em);
      // o prazo sugerido (#293): a proposta pela exibição, para aceitar com um toque; nunca é prazo até alguém aceitar
      const sugestao = sugerido(l, exibe);
      return {
        id: l.id,
        claquete: l.claquete,
        atracao: atracaoDaLinha(l, atracaoDaClaquete),
        ...atracaoDoFilme(l, programaDaLinha(l), atracaoDaClaquete),
        praca: l.praca ?? '',
        etapa: l.etapa,
        marcador: l.marcador ?? '',
        designers: JSON.parse(l.designers ?? '[]'),
        // a contagem da janela do After (#146): as artes feitas de cada uma vez, pela mesma regra; #402: e a lista delas
        // (o nome e se está feita), que o card mostra com limite
        artes: artesDoCard(l),
        alta: altaDaLinha(l),
        // o prazo (#222): o deadline que alguém definiu, com dia e hora; sem ele, nenhum. Nem a exibição nem a claquete
        // são prazo: o "atrasou" vem só dele
        prazo: l.prazo_em || null,
        ...(sugestao ? { prazoSugerido: sugestao } : {}),
        // a exibição (#222), à parte e menor: o dia em que vai ao ar (a ligada ou, sem ela, a data da claquete)
        exibe,
        // quem criou a Produção (quem mandou o card pelo PROMeiro): também define o prazo dela (#222)
        ...(l.criada_por ? { criadaPor: String(l.criada_por).trim().toLowerCase() } : {}),
        semCard: !l.card_id && comTrello(),
        // o card que não está mais no Trello (#297): a etiqueta "fora do Trello" no lugar do botão
        ...(l.card_id && lerForaDoTrello(l.fora_do_trello) ? { foraDoTrello: true } : {}),
        // a Produção ligada a um filme (#217): o vínculo do pôster; o bloco vem das praças sem opção no Trello (#282)
        ...(l.filme_id || l.filme_titulo ? { filme: true } : {}),
        // a regra "tem a etiqueta" (#282): as etiquetas do card que o PROMeiro sabe e o card da prévia (o card de filme)
        ...(etiquetasDaLinha(l).length ? { etiquetasDoTrello: etiquetasDaLinha(l) } : {}),
        ...(l.card_de_filme ? { daPrevia: true } : {}),
        // o mini-pôster do filme (#223): o caminho com login, o mesmo da agenda de filmes; sem pôster, a tela esconde
        ...(/^rec[A-Za-z0-9]{6,32}$/.test(String(l.filme_id ?? '')) ? { poster: `/api/filmes/poster/${l.filme_id}`, filmeId: l.filme_id } : {}),
        // o título do filme ligado (#522): o card do filme o escreve com o ano, que a tela lê do cadastro pelo filmeId
        ...(String(l.filme_titulo ?? '').trim() ? { filmeTitulo: String(l.filme_titulo).trim() } : {}),
        entregaEm: l.entrega_em ?? null,
        // o dia em que entrou na Entrada (#284: a divisória da Entrada); sem a entrada da produção da arte, a criação
        entradaEm: l.entrada_em ?? l.criada_em ?? null,
        // o Pedido avulso (#211): o "novo" na Entrada, no dia em que o pedido entrou ou foi juntado
        ...(pedidoNovo(l) ? { pedidoNovo: true } : {}),
        ...comALetraEVersao(l),
        // o redator e o editor do Roteiro ligado (#210), só quando ele diz
        ...pessoasDoRoteiro(l),
        // #571: o Roteiro ligado ainda espera a revisão (o envio herdado): o card diz "falta revisar" e leva a ela
        ...(l.roteiro_id && l.envio_do_roteiro === ENVIO_HERDADO ? { faltaRevisar: String(l.roteiro_id) } : {}),
      };
    };
  }

  /**
   * As Produções para o grupo NO TRELLO do Padeiro (#138), no formato `trello` que ele já entende (o do índice do buscar
   * do n8n, docs/webhook-trello.md do repositório do Padeiro): a claquete (`claq`), o redator e o editor do Roteiro ligado
   * (`red`, `ed`; '' sem ele), o card (`card`; '' sem card), a entrada (`at`, ISO; null sem data), `fim` (sempre false:
   * só as abertas), a atração (`atr`: a do Roteiro, o título do filme ou a da claquete; '' sem nenhuma) e se é filme
   * (`fil`). A mais, que o Padeiro de antes ignora: o filme do cadastro (`filme`, o id; '' sem ele), a praça, a Produção
   * (o id, para o aviso do Padeiro, #139), a etapa e as artes do checklist (`artes`: as feitas e as a fazer, na ordem
   * do checklist) e os designers (`designers`, os nomes da coluna, #153). Nada do Trello.
   * @param atracaoDaClaquete (claquete) => nome, ou ''
   */
  function paraOPadeiro(atracaoDaClaquete = () => '') {
    return q.doPadeiro.all().map((l) => doPadeiroDaLinha(l, atracaoDaClaquete));
  }

  /**
   * O `trello` do índice do buscar do Padeiro (#143): as Produções que entraram desde a data (ISO), as mais novas
   * primeiro, no formato da lista do Padeiro (paraOPadeiro). A Entregue e a arquivada vêm com `fim: true`, como o card
   * FINALIZADO ou arquivado do índice do n8n.
   * @param atracaoDaClaquete (claquete) => nome, ou ''
   */
  function noIndice(desde, atracaoDaClaquete = () => '') {
    return q.doIndice.all(desde).map((l) => ({ ...doPadeiroDaLinha(l, atracaoDaClaquete), fim: l.etapa === 'entregue' || l.etapa === 'arquivada' || !!l.arquivada }));
  }

  /** Uma linha das Produções no formato da lista do Padeiro (paraOPadeiro). */
  function doPadeiroDaLinha(l, atracaoDaClaquete) {
    let meta = {};
    try {
      meta = JSON.parse(l.roteiro_meta ?? 'null') ?? {};
    } catch {
      // meta ilegível: sem redator nem editor, e a atração sai da claquete
    }
    const doMeta = (campo) => String(meta?.[campo] ?? '').trim();
    const artes = artesDoChecklist({ artes: artesQueValem(l), artesMarcadas: lista(l.artes_marcadas), etapa: l.etapa });
    return {
      claq: l.claquete,
      red: doMeta('redator'),
      ed: doMeta('editor'),
      card: l.card_id ?? '',
      at: l.entrada_em ?? null,
      fim: false,
      atr: l.atracao ?? (doMeta('programa') || String(l.filme_titulo ?? '').trim() || atracaoDaClaquete(l.claquete)),
      fil: !!(l.filme_id || l.filme_titulo),
      filme: l.filme_id ?? '',
      praca: l.praca ?? '',
      producao: l.id,
      etapa: l.etapa,
      designers: JSON.parse(l.designers ?? '[]'),
      artes: { feitas: artes.filter((a) => a.marcada).map((a) => a.nome), aFazer: artes.filter((a) => !a.marcada).map((a) => a.nome) },
    };
  }

  /** A linha da Produção do Roteiro: a do card do envio (a mais recente, como o aviso) ou, sem ela, a do Roteiro ligado. */
  function linhaDoRoteiro({ roteiro, card }) {
    const id = card ? q.daUltimaDoCard.get(card)?.id : null;
    return (id ? q.doId.get(id) : null) ?? (roteiro ? q.daUltimaDoRoteiro.get(roteiro) : null);
  }

  /**
   * O que o ciclo do roteiro (#102) lê da Produção do Roteiro: pelo card do envio (o mais recente, como o aviso) ou,
   * sem ele, pelo Roteiro ligado. null sem nenhuma. As artes (a coluna da produção da arte) e as marcadas no checklist
   * são das artes do roteiro aberto (#104).
   * @returns { etapa, entradaEm, entregaEm, designers, artes, artesMarcadas, prazoEm (#222) } | null
   */
  function doRoteiro({ roteiro, card }) {
    return comoDoRoteiro(linhaDoRoteiro({ roteiro, card }));
  }
  function comoDoRoteiro(l) {
    if (!l) return null;
    const p = daLinha(l);
    return { id: l.id, praca: l.praca ?? '', etapa: p.etapa, entradaEm: p.entradaEm, entregaEm: p.entregaEm, designers: p.designers, artes: p.artes, artesMarcadas: p.artesMarcadas, prazoEm: p.prazoEm };
  }

  /** As Produções de muitos Roteiros, pela mesma ligação de `doRoteiro`, lidas de uma vez (a Agenda lê centenas).
      @param pares [{ roteiro, card }]
      @returns { doRoteiro (roteiro) => a de `doRoteiro`, andamento (roteiro) => o andamento dela (#352) }, cada um null
        sem Produção: no andamento, vale a reserva (a produção da arte no Teable) */
  function dosRoteiros(pares) {
    const primeiras = (linhas, coluna) => {
      const por = new Map();
      for (const l of linhas) if (!por.has(l[coluna])) por.set(l[coluna], l);
      return por;
    };
    const cards = pares.map((p) => p.card).filter(Boolean);
    const doCard = cards.length ? primeiras(q.dosCardsJuntos.all(JSON.stringify(cards)), 'card_id') : new Map();
    const semCard = pares.filter((p) => !doCard.has(p.card)).map((p) => p.roteiro);
    const peloRoteiro = semCard.length ? primeiras(q.dosRoteirosJuntos.all(JSON.stringify(semCard)), 'roteiro_id') : new Map();
    const linhas = new Map(pares.map((p) => [p.roteiro, doCard.get(p.card) ?? peloRoteiro.get(p.roteiro) ?? null]));
    return {
      doRoteiro: (roteiro) => comoDoRoteiro(linhas.get(roteiro)),
      andamento: (roteiro) => (linhas.get(roteiro) ? andamentoDaProducao(linhas.get(roteiro)) : null),
    };
  }

  /** O andamento da Produção do card de filme (#352), a mais recente do card, com o "ignorar" (a etiqueta IGNORAR ou o
      separador, como na leitura do card). null sem Produção. */
  function andamentoDoCard(card) {
    const id = card ? q.daUltimaDoCard.get(card)?.id : null;
    const l = id ? q.doId.get(id) : null;
    return l ? { ...andamentoDaProducao(l), ignorar: ignorarCard({ etiquetas: etiquetasDaLinha(l), claquete: l.claquete }) } : null;
  }

  const apagadasCom = (estado) => q.apagadasCom.all(estado).map((l) => ({ id: l.id, apagada: lerApagada(l.apagada) })).filter((x) => x.apagada);

  return {
    /** Os ids das Produções que podem ter estado no período da API das Produções (#185): entraram antes de `antesDe` e
        não foram entregues antes de `desde` (ISO), sem as arquivadas. */
    candidatasDaApi: ({ desde, antesDe }) => q.daApi.all(antesDe, desde).map((l) => l.id),
    linhaDoTempo,
    aberta,
    dosCardsDeFilme,
    /** Os membros que o card ganhou no envio (#282, os do card do filme): viram os designers da Produção do card, agora
        (se ela já existe) ou quando o aviso ou a releitura do Teable a criar. */
    designersDoEnvio(card, nomes, quando = new Date().toISOString()) {
      const limpos = [...new Map((nomes ?? []).map((x) => String(x ?? '').trim()).filter(Boolean).map((x) => [nomeComparavel(x), x])).values()];
      if (!card || !limpos.length) return 0;
      q.guardarDesignersDoEnvio.run(card, JSON.stringify(limpos), quando);
      return aplicarDesignersDoEnvio();
    },
    /** O título do filme mudou no cadastro (#216): as Produções dele ficam com o novo. */
    renomearFilme: (filme, titulo) => void q.renomearFilme.run(titulo, new Date().toISOString(), filme),
    /** A exibição do card passou a outro filme (#216): as Produções do card ficam com ele. */
    trocarFilmeDoCard: (card, filme, titulo) => void (card && q.trocarFilmeDoCard.run(filme, titulo, new Date().toISOString(), card)),
    /** Os cards das Produções de filme que o PROMeiro mantém (#239) e que ainda estão na tela (abertas ou entregues
        desde `desde`): os que saíram da lista dos filmes são lidos um a um. */
    cardsDeFilmeAbertos: (desde) => q.cardsDeFilmeAbertos.all(desde).map((l) => l.card_id),
    doRoteiro,
    dosRoteiros,
    variasNaTela,
    andamentoDoCard,
    naTela,
    naAgenda,
    dasPendencias,
    umaDasPendencias,
    umaNaTela,
    sugerirPrazo,
    daCampanha,
    naBusca,
    paraOPadeiro,
    noIndice,
    doPROMeiro,
    doPadeiro,
    doChecklist,
    checklistVisto,
    mudancaDeArte,
    origensDasArtes,
    /** Os designers da arte da Produção (#541): { chave da arte: [nomes] }. */
    designersDasArtes: (id) => designersDasArtesDaLinha(q.doId.get(id)),
    /** O fogo e o uso de IA guardados na Produção (#174, #548): { fogo, ia }, cada um { chave: nível }. */
    marcasDasArtes: (id) => ({ fogo: marcasDaLinha(q.doId.get(id), 'fogo'), ia: marcasDaLinha(q.doId.get(id), 'ia') }),
    /** Grava o fogo (ou o uso de IA, `marca: 'ia'`) guardado na Produção, inteiro. */
    gravarMarcasDasArtes: gravarMarcas,
    /** Quem marcou cada arte por último, pela autoria do Trello (#399): Map(chave → { email, nome }). */
    quemMarcou: (id) => new Map(comAutoria(q.marcadasDe.all(id).map(doEvento)).filter((e) => e.quem).map((e) => [chaveDeArte(String(e.depois ?? '')), { email: e.quem.id, nome: e.quem.nome }])),
    /** Há evento na Produção anotado depois de `iso` (juntar cards, #495: o desfazer não passa por cima). */
    mudouDepois: (id, iso) => q.eventosDepois.get(id, iso, DO_CADASTRO).n > 0,
    nomeDoAutorNoTrello,
    /** O fogo e o uso de IA (`niveis`) de uma arte que não os guarda no nome (servidor/marcas-das-artes.mjs). */
    porAParte: (id, chave, niveis) => {
      const m = marcasAParteDaLinha(q.doId.get(id));
      m.aParte[chave] = niveis;
      q.mudarMarcasAParte.run(JSON.stringify(m), new Date().toISOString(), id);
    },
    quemIncluiu,
    artesEmDuvida,
    semDuvida,
    duvidaDe,
    /** O evento da arte apontada no card (#347) que o desfazer marca. */
    ultimaApontada: (id, antes, depois) => q.ultimaApontada.get(id, String(antes), String(depois))?.id ?? null,
    nomesDasArtes,
    artesParaOTeable,
    teableAcompanhou,
    /** As Produções do Roteiro (#338), as que não estão arquivadas nem apagadas. */
    idsDoRoteiro: (roteiroId) => (roteiroId ? q.idsDoRoteiro.all(String(roteiroId)).map((l) => String(l.id)) : []),
    /** O reenvio (#338): as Produções do Roteiro de antes passam para a cópia nova, sem soltar o card; com `producao`
        (#515, o "é v2"), só ela. */
    passarORoteiro: (de, para, producao) => Number((producao ? q.passarORoteiroDaProducao.run(String(para), new Date().toISOString(), String(producao), String(de)) : q.passarORoteiro.run(String(para), new Date().toISOString(), String(de))).changes ?? 0),
    /** Guarda o checklist do card como o PROMeiro o deixou (#255: o espelho do texto do roteiro). */
    guardarChecklistVisto: (id, visto) => void q.mudarChecklistVisto.run(JSON.stringify(visto), id),
    textoDe,
    /** As artes que a ação do Padeiro marcou (#255: o desfazer da entrega as devolve). */
    marcasDaAcao: (id, quem, acao) => (quem && acao ? q.marcasDaAcao.all(id, quem, acao).map((l) => l.depois) : []),
    /** A arte já foi marcada ou desmarcada por alguém (#255: a primeira leitura do checklist não desfaz isso)? */
    temMarcaDe: (id, arte) => !!q.ultimoDoItem.get(id, ...DA_ARTE, arte)?.quando,
    /** A última marca da arte (ISO) depois de `desde` (#255: o conflito com o checklist do card), ou null. */
    ultimaMarcaDe: (id, arte) => q.ultimoDoItem.get(id, ...DA_ARTE, arte)?.quando ?? null,
    /** As Produções que acompanham o checklist do card (#255): com card, abertas ou entregues desde `desde`. */
    paraOChecklist: (desde) => q.paraOChecklist.all(desde).map((l) => l.id),
    doAviso,
    naJanela,
    artesDeVarias,
    fogoNaProducao,
    soltarFogos,
    comFogoParaPassar,
    arteDoPadeiro,
    mudancasDaArte,
    /** O id do último "arte-apagada" do item na Produção (#160), ou null. */
    ultimaApagada: (id, item) => q.ultimaApagada.get(id, item)?.id ?? null,
    /** O Roteiro ligado à Produção (#160): a meta (o objeto) e quando foi criado; null sem ele. #391: `doc()` lê o texto
        (só quando pedido; null ilegível). */
    roteiroDe: (id) => {
      const r = q.roteiroDaProducao.get(id);
      if (!r) return null;
      const doc = () => {
        try {
          return JSON.parse(r.doc ?? 'null');
        } catch {
          return null;
        }
      };
      try {
        return { meta: JSON.parse(r.meta) ?? {}, doc, criadoEm: r.criado_em, nArtes: r.n_artes ?? null };
      } catch {
        return { meta: {}, doc, criadoEm: r.criado_em, nArtes: r.n_artes ?? null };
      }
    },
    /** O evento ({ tipo, campo, antes, depois, quando }) é mais velho que o último já anotado da família dele (#139)? */
    atrasado,
    ultimaMudanca,
    ultimaDaJanela,
    /** As mudanças do card depois de `desde` (#271), pelo instante em que o PROMeiro soube (o evento do Trello que chega
        atrasado conta quando chegou): [{ producao, tipo, quem: { email, nome } | null, quando, antes, depois }]. Sem
        `desde`, a linha do tempo inteira (#572: a entrada do designer no card que ele nunca abriu). */
    mudancasDepoisDe: (id, desde) =>
      // #399: quem mudou pela autoria do Trello, com a marca da automação
      ((linhas) => {
        const autoria = comAutoria(linhas.map(doEvento));
        return linhas.map((e, i) => ({ producao: e.producao_id, tipo: e.tipo, quem: e.quem_id || e.quem_nome ? { nome: autoria[i].quem?.nome ?? e.quem_nome ?? '', email: String(e.quem_id ?? '').includes('@') ? e.quem_id : '' } : null, quando: e.anotado_em, antes: e.antes, depois: e.depois, ...(autoria[i].automacao ? { automacao: true } : {}) }));
      })(q.mudancasDepoisDe.all(id, desde ?? '', DO_CADASTRO)),
    /** A Produção pelo id (como a API mostra), ou null. */
    /** As artes incluídas desde `desde` (#270), com quem incluiu (o e-mail, quando veio do PROMeiro): [{ id, producao,
        nome, quem: { nome, email }, quando }]. */
    incluidasDesde: (desde) =>
      q.incluidasDesde.all(desde).map((e) => ({ id: e.id, producao: e.producao_id, nome: e.depois ?? '', quem: { nome: e.quem_nome ?? '', email: String(e.quem_id ?? '').includes('@') ? e.quem_id : '' }, quando: e.quando })),
    /** As versões do roteiro que mudaram no card desde `desde` (#572), com quem: [{ id, producao, campo, depois, quem:
        { nome, email }, quando }]. */
    versoesDesde: (desde) =>
      q.versoesDesde.all(desde).map((e) => ({ id: e.id, producao: e.producao_id, campo: e.campo ?? '', depois: e.depois ?? '', quem: { nome: e.quem_nome ?? '', email: String(e.quem_id ?? '').includes('@') ? e.quem_id : '' }, quando: e.quando })),
    uma: (id) => {
      const l = q.doId.get(id);
      return l ? daLinha(l) : null;
    },
    /** #458: várias Produções numa leitura só (id → a Produção, como `uma`), para a lista inteira não ler uma a uma. */
    dasVarias: (ids) => new Map(q.dosIds.all(JSON.stringify([...new Set(ids)])).map((l) => [l.id, daLinha(l)])),
    naPauta,
    naPautaRepartida,
    naPautaPorId,
    /** Liga a leitura guardada à marca das mudanças (servidor/mudancas.mjs), que nasce depois das Produções. */
    guardarPelaVersao: guardada.ligar,
    /**
     * A Produção nova do Pedido avulso (#211), numa transação: na Entrada, com as artes (os itens do checklist), a
     * atração escolhida (null: a de sempre), o prazo e o card do Trello (e a linha do Teable, quando entrou), e os
     * eventos "criada" e "pedido" (o campo "criado", a classificação), com quem e a origem PROMeiro. `etiquetas`: a do
     * card no Trello posta pelo pedido (#282, a dos Filmes).
     * @returns o id da Produção
     */
    criarDoPedido({ claquete, praca, artes, atracao = null, prazo = null, cardId = null, registro = null, classificacao, quem, etiquetas = [] }) {
      const id = randomUUID();
      const em = new Date().toISOString();
      db.exec('BEGIN');
      try {
        q.criarDoPedido.run(id, claquete, praca, JSON.stringify(artes), artes.length, em, cardId, registro, atracao, prazo, JSON.stringify(etiquetas), em, em);
        q.anotarDoPROMeiro.run(randomUUID(), id, 'criada', null, null, 'entrada', quem.email, quem.nome, em, ORIGEM_PROMEIRO, null, em);
        q.anotarDoPROMeiro.run(randomUUID(), id, 'pedido', 'criado', null, classificacao, quem.email, quem.nome, em, ORIGEM_PROMEIRO, null, em);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return id;
    },
    /**
     * A Produção que nasce no PROMeiro, sem card (ADR 0013), na Entrada da praça, ligada ao roteiro da fila (`roteiro`),
     * com as artes do texto (o visto do texto, para a revisão levar o que mudar). Nasce assim na aprovação do roteiro
     * escrito no PROMeiro (#426, `aprovou`) e, sem o Trello, no Enviar da revisão do roteiro de fora (#584). Os eventos:
     * "criada" e, na aprovação, o "aprovou".
     * @returns o id
     */
    criarSemCard({ claquete, praca, artes, atracao = null, exibicao = null, roteiro, cardId = null, quem, aprovou = false }) {
      const id = randomUUID();
      const em = new Date().toISOString();
      db.exec('BEGIN');
      try {
        q.criarSemCard.run(id, claquete, praca, JSON.stringify(artes), artes.length, em, exibicao, cardId, roteiro, atracao, JSON.stringify(artes), em, em);
        q.anotarDoPROMeiro.run(randomUUID(), id, 'criada', null, null, 'entrada', quem.email, quem.nome, em, ORIGEM_PROMEIRO, null, em);
        if (aprovou) q.anotarDoPROMeiro.run(randomUUID(), id, 'aprovacao', 'aprovou', null, null, quem.email, quem.nome, em, ORIGEM_PROMEIRO, null, em);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return id;
    },
    /**
     * Um passo da aprovação na linha do tempo da Produção (#426): o texto mudado depois de aprovado ("mudou", que volta
     * para aprovação) e a versão nova aprovada ("reaprovou", com a letra e a versão em `depois`). O card fica onde está.
     */
    anotarAAprovacao(id, campo, quem, depois = null) {
      const em = new Date().toISOString();
      q.anotarDoPROMeiro.run(randomUUID(), id, 'aprovacao', campo, null, depois, quem.email, quem.nome ?? quem.email, em, ORIGEM_PROMEIRO, null, em);
    },
    /**
     * Apaga a Produção no card aberto (#297): ela sai de todas as leituras da tela, e a linha fica (com a do Teable).
     * `trello` diz se o card também sai do Trello (depois do desfazer: fica 'pendente'). Pela lixeira das Duplicadas,
     * `teable` ('pendente' ou 'sem-linha') diz que a linha do Teable sai junto, e `fica`, a Produção que recebe o acervo.
     * @returns o apagar guardado, ou null sem a Produção (ou já apagada)
     */
    apagar(id, { quem, trello = false, teable = null, fica = null, como = 'lixeira' }) {
      const l = typeof id === 'string' && id ? q.doId.get(id) : null;
      if (!l || l.apagada) return null;
      const apagada = { em: new Date().toISOString(), por: { email: quem.email, nome: quem.nome }, como, trello: trello ? 'pendente' : null, ...(teable ? { teable } : {}), ...(fica ? { fica } : {}) };
      q.mudarApagada.run(JSON.stringify(apagada), id);
      return apagada;
    },
    /** O desfazer do apagar (#297): a Produção volta como estava (só a marca sai). */
    devolver: (id) => void q.mudarApagada.run(null, id),
    /** Muda o apagar guardado (#297: o Trello feito ou que falhou, com o número do Registro). */
    mudarApagada: (id, apagada) => void q.mudarApagada.run(JSON.stringify(apagada), id),
    /** As apagadas que esperam sair do Trello (#297) ou do Teable (a lixeira das Duplicadas): [{ id, apagada }]. */
    apagadasPendentes: () => apagadasCom('pendente').filter((x) => x.apagada.trello === 'pendente' || x.apagada.teable === 'pendente'),
    /** As apagadas com algum passo do apagar no `estado` ('pendente', 'falhou'…): [{ id, apagada }]; quem chama confere
        qual passo. */
    apagadasCom,
    /** As apagadas desde `iso` (a hora do apagar): [{ id, cardId, apagada }]. */
    apagadasDesde: (iso) => q.apagadasDesde.all(iso).map((l) => ({ id: l.id, cardId: l.card_id ?? null, apagada: lerApagada(l.apagada) })).filter((x) => x.apagada),
    /** A saída do Trello de agora, inteira ({ como, em }), ou null no Trello (#297, #602). */
    saidaDoTrello(id) {
      const texto = typeof id === 'string' && id ? q.saidaDoTrello.get(id)?.fora_do_trello : null;
      return lerForaDoTrello(texto) ? { como: lerForaDoTrello(texto), em: lerApagada(texto).em ?? null } : null;
    },
    /** Liga ao Roteiro do envio a Produção do card que ainda não tem (#322: o aviso do card novo chega antes de o envio
        terminar). @returns se ligou */
    ligarORoteiroDoCard(cardId) {
      const id = cardId ? q.daUltimaDoCard.get(String(cardId))?.id : null;
      return id ? ligarORoteiro(id, String(cardId)) : false;
    },
    /** A Produção do card (a última que entrou) e o Roteiro dela (null sem nenhum); null sem Produção. */
    roteiroDoCard(cardId) {
      const id = cardId ? q.daUltimaDoCard.get(String(cardId))?.id : null;
      return id ? { producao: id, roteiro: q.doId.get(id)?.roteiro_id ?? null } : null;
    },
    /** Marca (ou, com null, desmarca) o card fora do Trello (#297). @returns true quando mudou */
    marcarForaDoTrello(id, como) {
      const l = typeof id === 'string' && id ? q.doId.get(id) : null;
      if (!l || lerForaDoTrello(l.fora_do_trello) === (como ?? null)) return false;
      q.mudarForaDoTrello.run(como ? JSON.stringify({ como, em: new Date().toISOString() }) : null, id);
      return true;
    },
    /** O filme do card do Trello (#283), pela Produção dele: { id, titulo }, ou null sem Produção com filme. */
    filmeDoCard(card) {
      const l = card ? q.filmeDoCard.get(String(card)) : null;
      return l ? { id: String(l.filme_id), titulo: String(l.filme_titulo ?? '') } : null;
    },
    /**
     * O vínculo do card ao filme (#283): o card de atração da sessão com o card do filme anexado no Trello. Só o
     * vínculo (o pôster): a atração e a praça ficam; o card de filme (o da prévia) não muda. Nada vai ao Trello.
     * @returns se mudou
     */
    ligarOFilme(id, filme, por = 'anexo') {
      const l = typeof id === 'string' && id && filme?.id ? q.doId.get(id) : null;
      if (!l || l.card_de_filme || (l.filme_id === filme.id && (l.filme_por ?? null) === por)) return false;
      q.ligarOFilme.run(filme.id, filme.titulo || null, por, new Date().toISOString(), id);
      // só o de onde veio mudou (a grade e o anexo dizem o mesmo filme): o pôster é o mesmo
      return l.filme_id !== filme.id;
    },
    /** #324: o card fica sem filme (o anexo do filme tirado; a grade sem um filme só). @returns se mudou */
    desligarOFilme(id) {
      const l = typeof id === 'string' && id ? q.doId.get(id) : null;
      if (!l || l.card_de_filme || (!l.filme_id && !l.filme_titulo)) return false;
      return Number(q.desligarOFilme.run(new Date().toISOString(), id).changes ?? 0) > 0;
    },
    /**
     * As artes do envio para o card (#324: os itens do checklist que o PROMeiro criou), na hora: na Produção do card,
     * se ela já existe (o aviso chegou antes de o envio terminar); senão, guardadas até o aviso criar a Produção. As
     * guardadas há mais de 30 dias saem (o card que nunca virou Produção).
     * @returns se a Produção mudou
     */
    /** O card foi enviado pelo PROMeiro (#354: o envio guardado aponta para ele)? */
    doEnvio: (cardId) => !!(cardId && q.envioDoCard.get(String(cardId))),
    artesDoEnvio(cardId, artes, em = new Date().toISOString()) {
      const limpas = (Array.isArray(artes) ? artes : []).map((a) => String(a ?? '').trim()).filter(Boolean);
      if (!cardId || !limpas.length) return false;
      q.tirarArtesDoEnvio.run('', new Date(Date.parse(em) - 30 * 24 * 60 * 60 * 1000).toISOString());
      q.guardarArtesDoEnvio.run(String(cardId), JSON.stringify(limpas), em);
      const id = q.daUltimaDoCard.get(String(cardId))?.id;
      return id ? aplicarArtesDoEnvio(id, String(cardId), em) : false;
    },
    /** Apaga a Produção que o Pedido avulso acabou de criar (#211, o desfazer), com os eventos dela. */
    apagarDoPedido: (id) => void q.apagarDoPedido.run(id),
    /**
     * As Produções que a sugestão do Pedido avulso lê (#211, src/modelo/pedidoAvulso.ts): as não arquivadas que
     * entraram desde `desde`, as que ainda vão ao ar (desde `hoje`) e as abertas, como o card da tela, com a entrada.
     */
    paraOPedido(desde, hoje, atracaoDaClaquete = () => '') {
      const aTela = paraATela(atracaoDaClaquete);
      return q.paraOPedido.all(desde, hoje).map((l) => ({ ...aTela(l), entradaEm: l.entrada_em ?? null }));
    },
    /** Guarda o ajuste à mão da prioridade (#247; null tira). */
    ajustarPrioridade: (id, ajuste) => q.ajustarPrioridade.run(ajuste ? JSON.stringify(ajuste) : null, id),
    /** As Produções ligadas ao Roteiro (#228, os caminhos do roteiro aberto), fora as arquivadas: [{ id, praca }]. */
    todasDoRoteiro: (roteiro) => q.todasDoRoteiro.all(roteiro).map((l) => ({ id: l.id, praca: l.praca ?? '' })),
    /** O card de cada Produção pedida que tem card (#202, os caminhos da arte): { id: card }. */
    cardsDe: (ids) => {
      const saida = {};
      for (const id of new Set(ids)) {
        const card = typeof id === 'string' ? q.doId.get(id)?.card_id : null;
        if (card) saida[id] = card;
      }
      return saida;
    },
    porAtracao,
    comAAtracao,
    anotarNomeDaAtracao,
    vazia: () => Number(q.total.get().n) === 0,
    /** A data do evento mais novo (ISO), de onde a recuperação lê o quadro; null sem nenhum. */
    ultimoEvento: () => q.ultimoDeTodos.get()?.quando ?? null,
    anotar,
    reler,
    carregar,
    contagem,
    /** As Produções de um card ou de um registro do Teable, com os eventos de cada uma (do mais velho ao mais novo). */
    buscar: ({ card, registro }) => (card ? q.doCard.all(card) : registro ? q.doRegistro.all(registro) : []).map((l) => ({ ...daLinha(l), eventos: comAutoria(q.eventosDe.all(l.id).map(doEvento)) })),
  };
}
