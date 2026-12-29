/*
 * Juntar cards (#495, ADR 0015 item 8; GLOSSARY "Associar e juntar cards"): quem quer um card só junta o card novo no
 * outro da mesma praça.
 *
 * As escolhas (#608, src/modelo/escolhasDoJuntar.ts): as listas juntam ou ficam só as de um card, e os campos vêm de um
 * card só. A tela lê as partes dos dois cards (`partes`) e devolve as escolhas com o `visto`, a marca do que ela leu: se
 * um dos cards mudou depois, nada se junta. Sem escolhas (o PROMeiro aberto com a versão antiga), as listas juntam e os
 * campos ficam os do card que fica. A mesma arte entregue num card e por fazer no outro fica entregue.
 *
 * A junção é uma lista de mudanças no card de destino, a mesma forma do card aberto e do Pedido avulso: as artes do
 * card que sai entram (`arte-incluida`), com o estado e quem fez (`arte-marcada` em nome de quem marcou, ou de quem
 * entregou o card que sai); os designers que faltam entram (`designer-entrou`), com os das artes (`designer-da-arte`); o
 * destino entregue que recebe arte por fazer reabre pela regra do Reabrir (#382, #567), e as artes dele, entregues,
 * ganham a marca (#608); e a linha do tempo registra (`cards-juntados`). A conta é item a item: a arte de outro tipo é
 * outra arte. As escolhas acrescentam a arte apagada e a renomeada, o designer que sai e os campos. O roteiro do card que
 * sai vem com o vínculo das artes, o texto já lido e o envio dele. O anexo que não fica no card vai para a Produção que
 * sai, que é apagada com ele. O fogo, o uso de IA, os anexos, as notas das Alterações e a conversa passam junto. O card
 * que sai é apagado pelo apagar de sempre (`como: 'juntada'`: não conta mais como linha da produção da arte).
 *
 * No Trello, antes do PROMeiro e tudo ou nada (`fazerOsPassos`): os itens no checklist do destino (o checklist que falta é
 * criado uma vez), os membros, o nome, o prazo, o destino reaberto de volta à entrada, a atração na linha do card no
 * Teable, e o card que sai ganha o comentário com o link do destino e é arquivado. O contrário de cada passo, em dados,
 * fica guardado na junção antes dele: a resposta que se perde não deixa o passo sem volta. O card que não está no Trello
 * (sem card, ou fora do Trello) junta só no PROMeiro: nada é comentado nem arquivado.
 *
 * Concorrência: um card que está sendo juntado (como o que sai, ou como o destino) recusa outro juntar e o desfazer até
 * terminar (`ocupadas`), e as leituras do Trello esperam (`emCurso`). Dentro da transação, o plano é refeito: se uma das
 * duas sumiu ou o destino mudou desde o plano, nada se grava e o Trello volta.
 *
 * O desfazer (até DESFAZER_MS, a caixinha de 60 s com a folga da rede) grava as mudanças contrárias com `desfaz`, por
 * `doPROMeiro`, e devolve as colunas do destino como a foto de antes da junção as guardou. Só vale se o destino não mudou
 * depois dela. No Trello, os contrários na ordem inversa; o que o Trello já não tem (404) conta como feito, e o que falhar
 * fica guardado para a próxima tentativa.
 *
 * A junção que não foi até o fim volta no Trello: na hora, na subida e a cada minuto (`retomar`), até conseguir. Enquanto
 * isso, os dois cards não se juntam a outro.
 */
import { createHash, randomUUID } from 'node:crypto';
import { ehAlteracao } from '../src/modelo/alteracoes.ts';
import { chaveDeArte } from '../src/modelo/diferencas.ts';
import { conferirEscolhas } from '../src/modelo/escolhasDoJuntar.ts';
import { destinosDoJuntar, mesmaPraca } from '../src/modelo/juntarCards.ts';
import { nomeComparavel } from '../src/modelo/ligarPeloNome.ts';
import { pracaComDe, pracaDasListas } from '../src/modelo/pracas.ts';
import { PRAZO_DO_APAGAR_MS } from './apagar-do-card.mjs';
import { passosDoChecklist } from './card-da-producao.mjs';
import { passoDoMembro, reabrir } from './etapa-da-producao.mjs';
import { json, lerCorpo } from './http.mjs';
import { NIVEIS } from './marcas-das-artes.mjs';
import { artesFeitas } from './producoes.mjs';
import { artesAgrupadas } from './trello.mjs';

/** Até quando a junção se desfaz: a caixinha (60 s) e a folga da rede. */
export const DESFAZER_MS = PRAZO_DO_APAGAR_MS + 5_000;
/** Os caminhos da rota. */
export const CAMINHOS = ['/api/producoes/juntar', '/api/producoes/juntar/desfazer', '/api/producoes/juntar/partes', '/api/producoes/juntar/pedido'];
/** O maior pedido: as escolhas com as artes renomeadas. */
export const CORPO_DO_JUNTAR = 64 * 1024;
/** As colunas da Produção que a junção muda: a foto delas é o que o desfazer devolve. */
const DA_FOTO = ['claquete', 'claquete_id', 'atracao', 'prazo_em', 'descricao', 'roteiro_id', 'exibicao_em', 'texto_visto', 'etapa', 'entrega_em', 'designers', 'artes_novas', 'artes_apagadas', 'artes_renomeadas', 'artes_marcadas', 'artes_origem', 'artes_ordem', 'artes_em_duvida', 'designers_das_artes', 'fogo_das_artes', 'ia_das_artes', 'marcas_a_parte'];

/** A coluna de cada campo que a junção muda, como na foto. */
const COLUNA_DO_CAMPO = { claquete: 'claquete', atracao: 'atracao', prazo: 'prazo_em', descricao: 'descricao' };

const NAO_ESTA = { status: 404, corpo: { erro: 'Esse card não está mais na tela.' } };
const SEM_PERMISSAO_DO_PRAZO = { status: 403, corpo: { erro: 'Mudar o prazo do card que fica é de quem tem a permissão do prazo ou de quem criou a Produção: nada foi juntado.' } };
const OCUPADA = { status: 409, corpo: { erro: 'Um destes cards está sendo juntado agora. Tente de novo daqui a pouco.' } };
const VOLTANDO = { status: 409, corpo: { erro: 'Um destes cards ainda está voltando no Trello de uma junção que falhou. Tente de novo daqui a pouco.' } };
const motivo = (e) => (e instanceof Error ? e.message : String(e));
/** O Trello ou o banco de dados recusou o pedido em si: repetir não adianta. O excesso (429), o tempo (408) e o acesso (401, 403) passam. */
const naoAceita = (e) => !!e?.recusa || / respondeu 4(?!01|03|08|29)\d\d /.test(motivo(e));
const doBanco = (erro) => erro.includes('banco de dados');
const frase = (erro) => erro.charAt(0).toUpperCase() + erro.slice(1);
/** Quantas recusas seguidas antes de seguir sem aquela volta, com o aviso na Manutenção das Pendências. */
const LIMITE_DE_RECUSAS = 5;
/** Por quanto tempo depois de terminar a junção ainda responde pelo arquivamento atrasado do card que saía. */
const ARQUIVAMENTO_ATRASADO_MS = 24 * 3_600_000;
/** O PROMeiro tem a junção gravada (feita, ou ainda se desfazendo)? */
const gravada = (l) => l.estado === 'feita' || l.estado === 'desfazendo';
/** O que sobrou de uma junção, como a tabela guarda. */
const comoResto = (voltas) => (voltas.length ? JSON.stringify(voltas) : null);
const semTrello = (t) => !t?.config?.chave || !t?.config?.token || !t.arquivarCard;
/** O card que o Trello tem: com card e não fora do Trello. */
const noTrello = (p) => !!p.cardId && !p.foraDoTrello;
const lerJson = (texto, padrao) => {
  try {
    return texto ? JSON.parse(texto) : padrao;
  } catch {
    return padrao;
  }
};

/** O contrário de cada mudança do destino, para o desfazer. */
const CONTRARIO = {
  'arte-incluida': (m) => ({ tipo: 'arte-apagada', antes: m.depois }),
  'arte-marcada': (m) => ({ tipo: 'arte-desmarcada', antes: m.depois }),
  'arte-apagada': (m) => ({ tipo: 'arte-incluida', depois: m.antes }),
  'arte-renomeada': (m) => ({ tipo: 'arte-renomeada', antes: m.depois, depois: m.antes }),
  'designer-entrou': (m) => ({ tipo: 'designer-saiu', antes: m.depois }),
  'designer-saiu': (m) => ({ tipo: 'designer-entrou', depois: m.antes }),
  campo: (m) => ({ tipo: 'campo', campo: m.campo, antes: m.depois, depois: m.antes }),
  'designer-da-arte': (m) => ({ tipo: 'designer-da-arte', campo: m.campo, antes: m.depois, depois: null }),
  etapa: (m) => ({ tipo: 'etapa', antes: m.depois, depois: m.antes }),
};

/**
 * @param deps.db o SQLite do PROMeiro (a tabela `juntadas` é criada aqui)
 * @param deps.producoes o módulo das Produções
 * @param deps.anexos os anexos do card (`doCard`, `umDoCard`, `passarParaAProducao`, `noTrello`)
 * @param deps.notas as notas das Alterações (`passar`, `renomear`, `voltar`)
 * @param deps.marcasDe (id) => o fogo e o uso de IA de cada arte como a tela mostra, só os marcados: { fogo, ia }, por chave
 * @param deps.noRoteiro as marcas que moram no Roteiro (o fogo da Produção passa para ele na leitura, #174): { marcada:
 *   (roteiro, 'fogo' | 'ia', chave) => tem marca, desmarcar: (roteiro, 'fogo' | 'ia', chave) }
 * @param deps.noTeable { atracoes: async () => [{ id, nome }], ligar: async (cardId, { nova, tira, exatos, viu }) } o link da
 *   atração na linha do card (servidor/projeto-do-padeiro.mjs, ligarAAtracao)
 * @param deps.conversa a conversa do card (`passar`, `devolver`; `mudou([ids])` avisa as telas abertas nela)
 * @param deps.trello () => o Trello de agora
 * @param deps.pracas () => as praças da Configuração
 * @param deps.designers () => os designers ativos do cadastro: [{ nome, membro }]
 * @param deps.depois async (id) => o que muda depois no destino (as etiquetas automáticas)
 * @param deps.tela o que a rota lê da tela: { pode(eu), recusaNaPraca(eu, id), podePrazo(eu, id), porDe(eu),
 *   leitura: async () => { atracaoDaClaquete, keysDe }, apelidoDe(id), claqueteDe(id), umCard(card), cards(cards), pessoas: async (o que se mostra) => as
 *   pessoas dos cards, mudou() avisa as telas abertas }
 * @returns { partes, juntar, desfazer, mudouDesde, voltou, ondeEsta, voltando, parada, vez, arquivouAtrasado, avisos,
 *   tentarDeNovo, deixarAssim, deixado, voltarAAvisar, emCurso, retomar, rota, caminhos }
 */
export function criarJuntarCards({ db, producoes, anexos, notas, conversa, trello, pracas, marcasDe, noRoteiro, noTeable, designers = () => [], depois = async () => {}, tela, relogio = () => new Date() }) {
  db.exec(`CREATE TABLE IF NOT EXISTS juntadas (
    id TEXT PRIMARY KEY,
    sai TEXT NOT NULL,
    fica TEXT NOT NULL,
    em TEXT NOT NULL,
    quem_email TEXT NOT NULL,
    quem_nome TEXT NOT NULL,
    estado TEXT NOT NULL,
    plano TEXT NOT NULL,
    voltas TEXT NOT NULL DEFAULT '[]',
    promeiro TEXT,
    desfeita_em TEXT
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS juntadas_sai ON juntadas (sai, em)');
  // #608: a volta que o Trello recusa (quantas vezes seguidas, o que sobrou dela, o porquê e quando se deixou de avisar)
  const colunas = new Set(db.prepare('PRAGMA table_info(juntadas)').all().map((c) => c.name));
  for (const [nome, tipo] of [['tentativas', 'INTEGER NOT NULL DEFAULT 0'], ['resto', 'TEXT'], ['erro', 'TEXT'], ['deixado_em', 'TEXT'], ['terminou_em', 'TEXT']]) if (!colunas.has(nome)) db.exec(`ALTER TABLE juntadas ADD COLUMN ${nome} ${tipo}`);
  const q = {
    criar: db.prepare("INSERT INTO juntadas (id, sai, fica, em, quem_email, quem_nome, estado, plano) VALUES (?, ?, ?, ?, ?, ?, 'juntando', ?)"),
    voltas: db.prepare('UPDATE juntadas SET voltas = ? WHERE id = ?'),
    estado: db.prepare('UPDATE juntadas SET estado = ? WHERE id = ?'),
    feita: db.prepare("UPDATE juntadas SET estado = 'feita', em = ?, promeiro = ? WHERE id = ?"),
    um: db.prepare('SELECT * FROM juntadas WHERE id = ?'),
    desfazendo: db.prepare("UPDATE juntadas SET estado = 'desfazendo', tentativas = 0, plano = json_set(plano, '$.desfazPor', json(?)) WHERE id = ?"),
    desfeita: db.prepare("UPDATE juntadas SET estado = 'desfeita', desfeita_em = ?1, terminou_em = ?1, resto = ?2, erro = ?3 WHERE id = ?4"),
    falhou: db.prepare("UPDATE juntadas SET estado = 'falhou', terminou_em = ?, resto = ?, erro = ? WHERE id = ?"),
    tentou: db.prepare('UPDATE juntadas SET tentativas = ?, erro = ? WHERE id = ?'),
    resto: db.prepare('UPDATE juntadas SET resto = ? WHERE id = ?'),
    restoNovo: db.prepare('UPDATE juntadas SET resto = ?, tentativas = 0, deixado_em = NULL WHERE id = ?'),
    esquecerResto: db.prepare('UPDATE juntadas SET resto = NULL WHERE resto IS NOT NULL AND (sai IN (?1, ?2) OR fica IN (?1, ?2))'),
    comResto: db.prepare('SELECT * FROM juntadas WHERE resto IS NOT NULL AND deixado_em IS NULL ORDER BY em'),
    deixar: db.prepare('UPDATE juntadas SET deixado_em = ? WHERE id = ?'),
    ultimaDoCard: db.prepare('SELECT j.* FROM juntadas j JOIN producoes p ON p.id = j.sai WHERE p.card_id = ? ORDER BY j.em DESC LIMIT 1'),
    ultimaDe: db.prepare('SELECT * FROM juntadas WHERE sai = ? ORDER BY em DESC LIMIT 1'),
    // as que não foram até o fim: a que parou no meio e a que o Trello ainda não deixou voltar
    paradas: db.prepare("SELECT * FROM juntadas WHERE estado IN ('juntando', 'voltando', 'desfazendo') ORDER BY em DESC"),
    paradasDe: db.prepare("SELECT * FROM juntadas WHERE estado IN ('juntando', 'voltando', 'desfazendo') AND (sai IN (?1, ?2) OR fica IN (?1, ?2)) ORDER BY em DESC"),
    voltandoNoCard: db.prepare("SELECT 1 FROM juntadas j JOIN producoes p ON p.id IN (j.sai, j.fica) WHERE j.estado IN ('juntando', 'voltando', 'desfazendo') AND p.card_id = ? LIMIT 1"),
    foto: db.prepare(`SELECT ${DA_FOTO.join(', ')} FROM producoes WHERE id = ?`),
    daClaquete: db.prepare('UPDATE producoes SET claquete_id = ? WHERE id = ?'),
    doRoteiro: db.prepare('UPDATE producoes SET roteiro_id = ?, exibicao_em = COALESCE(exibicao_em, ?), texto_visto = ?, artes_origem = ?, artes_ordem = NULL, artes_em_duvida = ? WHERE id = ?'),
    // os roteiros dos dois cards: o ligado à Produção e os enviados para o card
    roteirosDe: db.prepare("SELECT id, claquete_id FROM roteiros WHERE id = ? OR id IN (SELECT roteiro_id FROM envios WHERE card_id = ? AND card_id <> '')"),
    claqueteDoRoteiro: db.prepare('UPDATE roteiros SET claquete_id = ? WHERE id = ?'),
    enviosDe: db.prepare("SELECT roteiro_id, card_id, url FROM envios WHERE roteiro_id = ? OR (card_id = ? AND card_id <> '')"),
    mudarEnvio: db.prepare('UPDATE envios SET card_id = ?, url = ? WHERE roteiro_id = ?'),
    pdfsDe: db.prepare("SELECT id, card FROM anexos WHERE tipo = 'roteiro' AND card = ?"),
    mudarPdf: db.prepare("UPDATE anexos SET card = ? WHERE tipo = 'roteiro' AND id = ?"),
  };
  const ocupadas = new Set();
  const emAndamento = new Map();
  const vezes = new Map();
  const emVolta = new Set();
  const membroDe = (nome) => designers().find((d) => nomeComparavel(d.nome) === nomeComparavel(nome)) ?? null;
  const agora = () => relogio().toISOString();

  /** Os itens das artes do card, um por um: [{ nome, feita, arte (o nome da arte dele no card, a de vários tipos sem o tipo) }]. */
  function itensDasArtes(p) {
    const marcadas = new Set(p.artesMarcadas.map(chaveDeArte));
    return artesFeitas(p).flatMap((a) => {
      // a marca no nome da arte vale para todos os tipos dela, menos quando um item se chama assim: aí, é dele
      const daArte = marcadas.has(chaveDeArte(a.nome)) && !a.itens.some((nome) => chaveDeArte(nome) === chaveDeArte(a.nome));
      return a.itens.map((nome) => ({ nome, arte: a.nome, feita: p.etapa === 'entregue' || daArte || marcadas.has(chaveDeArte(nome)) }));
    });
  }
  /** A Produção com as partes que a confirmação compara (src/modelo/escolhasDoJuntar.ts). */
  function comPartes(id, atracaoDaClaquete) {
    const p = producoes.uma(id);
    const artes = itensDasArtes(p).map(({ nome, feita }) => ({ nome, feita }));
    const naTela = artesFeitas(p);
    const roteiro = p.roteiroId ? producoes.roteiroDe(id) : null;
    const doCard = producoes.umaNaTela(id, atracaoDaClaquete);
    return {
      id,
      claquete: p.claquete,
      apelido: tela.apelidoDe(id) ?? '',
      praca: p.praca,
      etapa: p.etapa,
      atracao: (doCard?.atracaoDoFilme ? '' : doCard?.atracao) ?? '',
      prazo: p.prazoEm,
      descricao: p.descricao,
      roteiro: p.roteiroId ? { id: String(p.roteiroId), em: roteiro?.criadoEm ?? null, versao: Math.max(Number(roteiro?.meta.versao) || 1, roteiro?.meta.v2De ? 2 : 1) } : null,
      conta: { entregues: naTela.filter((a) => a.feita).length, total: naTela.length },
      artes: artes.filter((a) => !ehAlteracao(a.nome)),
      alteracoes: artes.filter((a) => ehAlteracao(a.nome)),
      anexos: anexos.doCard(id).map(({ id: anexo, nome, mime, tamanho, em, quem, caminho }) => ({ id: anexo, nome, mime, tamanho, em, quem, caminho })),
      designers: p.designers,
    };
  }
  /** A marca do que a tela leu dos dois cards (e dos designers, do fogo e do uso de IA de cada arte), a mesma depois do inverter. */
  const vistoDe = (a, b) =>
    createHash('sha256')
      .update(JSON.stringify([a, b].sort((x, y) => (x.id < y.id ? -1 : 1)).map((x) => [x, producoes.designersDasArtes(x.id), marcasDe(x.id)])))
      .digest('base64url');

  /** Os dois cards que se juntam, ou a recusa. */
  function osDois(producao, destino) {
    if (!producao || !destino) return { recusa: { status: 400, corpo: { erro: 'Falta o card que sai e o de destino.' } } };
    if (producao === destino) return { recusa: { status: 400, corpo: { erro: 'Escolha outro card: um card não se junta nele mesmo.' } } };
    const sai = producoes.uma(producao);
    const fica = producoes.uma(destino);
    if (!sai || !fica || sai.arquivada || fica.arquivada) return { recusa: NAO_ESTA };
    if (!mesmaPraca(sai, fica)) return { recusa: { status: 400, corpo: { erro: `Só se junta na mesma praça: ${sai.claquete} é ${pracaComDe(sai.praca)} e ${fica.claquete}, ${pracaComDe(fica.praca)}.` } } };
    return { sai, fica };
  }

  /** As partes dos dois cards, para a confirmação; `podePrazo`, por card: `eu` muda o prazo dele.
      @returns { status, corpo: { sai, fica, visto, pessoas, podePrazo } | { erro } } */
  async function partes({ producao, destino }, eu) {
    const { recusa: r } = osDois(producao, destino);
    if (r) return r;
    const { atracaoDaClaquete } = await tela.leitura();
    // as pessoas saem dos nomes que os dois cards mostram
    const pessoas = await tela.pessoas([producao, destino].map((id) => comPartes(id, atracaoDaClaquete)));
    // os cards podem ter mudado enquanto as pessoas eram lidas
    const agoraOsDois = osDois(producao, destino);
    if (agoraOsDois.recusa) return agoraOsDois.recusa;
    const [sai, fica] = [comPartes(producao, atracaoDaClaquete), comPartes(destino, atracaoDaClaquete)];
    return { status: 200, corpo: { sai, fica, visto: vistoDe(sai, fica), pessoas, podePrazo: Object.fromEntries([producao, destino].map((id) => [id, tela.podePrazo(eu, id)])) } };
  }

  /** Quem fez cada item das artes do card: quem marcou; a feita sem marca (o card entregue, #382) é de quem entregou. */
  function autoriaDe(p, por) {
    const quemMarcou = producoes.quemMarcou(p.id);
    const u = p.etapa === 'entregue' ? producoes.ultimaMudanca(p.id) : null;
    const entregou = u?.depois === 'entregue' && u.quem ? { email: u.quem, nome: u.quemNome ?? u.quem } : null;
    return ({ nome, arte }) => quemMarcou.get(chaveDeArte(nome)) ?? quemMarcou.get(chaveDeArte(arte)) ?? entregou ?? por;
  }

  /**
   * O que muda nas artes (ou nas alterações) do destino, item a item, pelas escolhas: a arte de outro tipo é outra arte.
   * @returns { apagar: [item], marcar: [{ item, por }], renomear: [{ antes, depois }], incluir: [{ item, nome, feita, por }],
   *   ficam: [{ antes, depois, naFica, naSai }] (cada item que fica, com o nome de antes e o de agora e a arte dele num
   *   card e no outro) }
   */
  function mudancasDaLista(daFica, daSai, { escolha, mudancas, fica, sai, por }) {
    const [naFica, naSai] = [daFica, daSai].map((itens) => new Map(itens.map((a) => [chaveDeArte(a.nome), a])));
    const [autorNaFica, autorNaSai] = [autoriaDe(fica, por), autoriaDe(sai, por)];
    const marcadas = new Set(fica.artesMarcadas.map(chaveDeArte));
    const r = { apagar: [], marcar: [], renomear: [], incluir: [], ficam: [] };
    for (const k of new Set([...naFica.keys(), ...naSai.keys()])) {
      const [a, b] = [naFica.get(k), naSai.get(k)];
      const antes = (a ?? b).nome;
      const depois = Object.hasOwn(mudancas, k) ? mudancas[k] : antes;
      const fora = depois === null || (escolha === 'sai' && !b) || (escolha === 'fica' && !a);
      if (fora) {
        if (a) r.apagar.push(antes);
        continue;
      }
      const feita = !!(a?.feita || b?.feita);
      const autor = a?.feita ? autorNaFica(a) : b ? autorNaSai(b) : por;
      if (!a) r.incluir.push({ item: antes, nome: depois, feita, por: autor });
      else {
        if (feita && !marcadas.has(k)) r.marcar.push({ item: antes, por: autor });
        if (depois !== antes) r.renomear.push({ antes, depois });
      }
      r.ficam.push({ antes, depois, naFica: a?.arte, naSai: b?.arte });
    }
    return r;
  }

  /**
   * O que juntar `sai` em `fica` muda no destino, sem gravar nada.
   * @param o { por, escolhas, artes (as renomeadas e apagadas), partes: { sai, fica } }
   * @returns { sai, fica, partes, escolhas, mudancas, ficam, semMarca (as chaves das artes que saem), incluir: [{ item, nome }], renomear, designersNovos, designersQueSaem,
   *   reabre, claquete, prazo, atracao (undefined: não muda), marcas: { fogo, ia } }
   */
  function plano(sai, fica, { por, escolhas, artes, partes: lidas, atracaoDaClaquete }) {
    const daLista = (id) => escolhas[id] ?? 'juntar';
    const doSai = (id) => escolhas[id] === 'sai';
    const [daFica, daSai] = [itensDasArtes(fica), itensDasArtes(sai)];
    const lista = (id, ehDela, mudancas) => mudancasDaLista(daFica.filter(ehDela), daSai.filter(ehDela), { escolha: daLista(id), mudancas, fica, sai, por });
    const dasArtes = lista('artes', (g) => !ehAlteracao(g.nome), artes);
    const dasAlteracoes = lista('alteracoes', (g) => ehAlteracao(g.nome), {});
    const todas = (campo) => [...dasArtes[campo], ...dasAlteracoes[campo]];
    const [incluir, renomear, ficam] = [todas('incluir'), todas('renomear'), todas('ficam')];
    // as artes como o card vai mostrar: a de vários tipos é uma só, com os itens dela
    const porNome = new Map(ficam.map((x) => [chaveDeArte(x.depois), x]));
    const artesQueFicam = artesAgrupadas(ficam.map((x) => x.depois)).map(({ nome, itens }) => ({ nome, itens: itens.map((i) => porNome.get(chaveDeArte(i))) }));
    const reabre = fica.etapa === 'entregue' && incluir.some((a) => !a.feita);
    // no card que continua Entregue, a arte já conta como feita sem marca (#382)
    const marcar = fica.etapa !== 'entregue' || reabre ? todas('marcar') : [];

    const mesma = (a) => (b) => nomeComparavel(a) === nomeComparavel(b);
    const designersNovos = daLista('designers') === 'fica' ? [] : sai.designers.filter((n) => !fica.designers.some(mesma(n)));
    const designersQueSaem = daLista('designers') === 'sai' ? fica.designers.filter((n) => !sai.designers.some(mesma(n))) : [];
    const noCard = [...fica.designers.filter((n) => !designersQueSaem.includes(n)), ...designersNovos];
    // os designers das artes que entram; na arte dos dois cards, os do que sai só quando ninguém do que fica continua nela
    const [naFica, naSai] = [producoes.designersDasArtes(fica.id), producoes.designersDasArtes(sai.id)];
    const daArte = (mapa, itens, onde) => [...new Set(itens.filter((x) => x[onde]).flatMap((x) => mapa[chaveDeArte(x[onde])] ?? mapa[chaveDeArte(x.antes)] ?? []))].filter((d) => noCard.some(mesma(d)));
    const designersDasArtes = artesQueFicam.flatMap(({ nome, itens }) => {
      const dela = daArte(naFica, itens, 'naFica');
      // o designer já segue o item no nome da arte: pelo nome de sempre, ou pela renomeação do próprio item
      const ja = [...(naFica[chaveDeArte(nome)] ?? []), ...itens.flatMap((x) => (x.naFica && chaveDeArte(x.depois) === chaveDeArte(nome) ? (naFica[chaveDeArte(x.antes)] ?? []) : []))];
      return (dela.length ? dela : daArte(naSai, itens, 'naSai')).filter((d) => !ja.some(mesma(d))).map((d) => ({ tipo: 'designer-da-arte', campo: nome, antes: null, depois: d }));
    });
    // os nomes que deixam de existir no card: o fogo e o uso de IA deles saem
    const nomesDepois = new Set(artesQueFicam.flatMap(({ nome, itens }) => [nome, ...itens.map((x) => x.depois)]).map(chaveDeArte));
    const semMarca = [...new Set(daFica.flatMap((x) => [x.arte, x.nome]).map(chaveDeArte))].filter((x) => !nomesDepois.has(x));

    const claquete = doSai('nome') ? sai.claquete : fica.claquete;
    const prazo = doSai('prazo') ? sai.prazoEm : fica.prazoEm;
    let atracao = doSai('atracao') && lidas.sai.atracao !== lidas.fica.atracao ? lidas.sai.atracao : undefined;
    // o filme não grava o "sem atração": se o nome e o roteiro que ficam ainda dizem a mesma, a escolha não muda nada
    if (atracao === '' && fica.filmeTitulo) {
      const comORoteiro = doSai('roteiro') ? sai : fica;
      const programa = comORoteiro.roteiroId ? String(producoes.roteiroDe(comORoteiro.id)?.meta.programa ?? '').trim() : '';
      if ((programa || atracaoDaClaquete(claquete)) === lidas.fica.atracao) atracao = undefined;
    }
    const campo = (nome, antes, depois) => ((antes ?? '') === (depois ?? '') ? [] : [{ tipo: 'campo', campo: nome, antes: antes || null, depois: depois || null }]);
    const mudancas = [
      ...todas('apagar').map((item) => ({ tipo: 'arte-apagada', antes: item, depois: null })),
      ...marcar.map((a) => ({ tipo: 'arte-marcada', antes: null, depois: a.item, por: a.por })),
      ...renomear.map((a) => ({ tipo: 'arte-renomeada', ...a })),
      ...incluir.flatMap((a) => [{ tipo: 'arte-incluida', antes: null, depois: a.nome }, ...(a.feita ? [{ tipo: 'arte-marcada', antes: null, depois: a.nome, por: a.por }] : [])]),
      ...designersQueSaem.map((nome) => ({ tipo: 'designer-saiu', antes: nome, depois: null })),
      ...designersNovos.map((nome) => ({ tipo: 'designer-entrou', antes: null, depois: nome })),
      ...designersDasArtes,
      ...campo('claquete', fica.claquete, claquete),
      // o filme não fica com a atração vazia, que tiraria o título dos caminhos e da busca: volta a ser lida (`volta`)
      ...campo('atracao', lidas.fica.atracao, atracao ?? lidas.fica.atracao).map((m) => (!m.depois && fica.filmeTitulo ? { ...m, volta: true } : m)),
      ...campo('prazo', fica.prazoEm, prazo),
      ...campo('descricao', fica.descricao, doSai('descricao') ? sai.descricao : fica.descricao),
      ...(doSai('roteiro') ? campo('roteiro', fica.roteiroId, sai.roteiroId) : []),
      ...(reabre ? [reabrir(fica, { trello: null, pracas: [] }).mudanca] : []),
      { tipo: 'cards-juntados', campo: 'recebeu', antes: null, depois: sai.claquete },
    ];
    return { sai, fica, partes: lidas, escolhas, mudancas, ficam, semMarca, incluir, renomear, designersNovos, designersQueSaem, reabre, claquete, prazo, atracao, ...marcasQueFicam({ sai, fica, artes: artesQueFicam, doRoteiro: doSai('roteiro') }) };
  }

  /**
   * O fogo e o uso de IA que o destino passa a guardar: os das artes que entram e, quando o nome ou o roteiro do card
   * muda, os das que ele já tinha (a marca pode morar no roteiro de antes, pelo nome de antes).
   * @param artes as artes que ficam, como o card vai mostrar ([{ nome, itens: os `ficam` da lista }])
   * @returns { marcas, mostram (o nível de cada arte que fica; null sem marca) }
   */
  function marcasQueFicam({ sai, fica, artes, doRoteiro }) {
    const [daFica, daSai] = [marcasDe(fica.id), marcasDe(sai.id)];
    const doItem = (marcas, arte, item) => marcas[chaveDeArte(arte ?? '')] ?? marcas[chaveDeArte(item)];
    const porMarca = Object.fromEntries(
      ['fogo', 'ia'].map((m) => {
        const marcas = {};
        const mostra = {};
        for (const { nome, itens } of artes) {
          const chave = chaveDeArte(nome);
          const primeira = (card, onde) => itens.filter((x) => x[onde]).map((x) => doItem(card[m], x[onde], x.antes)).find((v) => v !== undefined);
          const [ja, vem] = [primeira(daFica, 'naFica'), primeira(daSai, 'naSai')];
          mostra[chave] = ja ?? vem ?? null;
          if (ja === undefined ? vem !== undefined : doRoteiro || daFica[m][chave] !== ja) marcas[chave] = ja ?? vem;
        }
        return [m, { marcas, mostra }];
      }),
    );
    const so = (qual) => Object.fromEntries(Object.entries(porMarca).map(([m, x]) => [m, x[qual]]));
    return { marcas: so('marcas'), mostram: so('mostra') };
  }

  /** O link da atração escolhida na linha do card no Teable: a nova em primeiro, sem a de antes (como o card aberto). */
  async function passoDaAtracao({ fica, partes: p, atracao }) {
    const cadastro = await noTeable.atracoes();
    const idDe = (nome) => (nome ? (cadastro.find((a) => nomeComparavel(a.nome) === nomeComparavel(nome))?.id ?? '') : '');
    const antiga = p.fica.atracao;
    const saiu = (x) => (!!idDe(antiga) && x.id === idDe(antiga)) || (!!antiga && nomeComparavel(x.title ?? '') === nomeComparavel(antiga));
    let links = [];
    const aVolta = (l) => [{ tipo: 'atracao-no-teable', card: fica.cardId, links: l.map((x) => x?.id).filter(Boolean) }];
    return {
      nome: 'atracao-no-teable',
      doTeable: true,
      previa: () => [],
      // os links de antes só se sabem na leitura, logo antes de gravar
      fazer: async (guardar) => {
        const motivoDeNao = await noTeable.ligar(fica.cardId, { nova: idDe(atracao), tira: atracao ? saiu : () => true, viu: (l) => guardar(aVolta((links = l))) });
        if (motivoDeNao && motivoDeNao !== 'fora') console.warn(`[juntar] a atração de ${fica.claquete} não foi ao Teable: ${motivoDeNao}`);
        return !motivoDeNao;
      },
      volta: () => aVolta(links),
    };
  }

  /** Os passos no Trello, cada um com o contrário em dados (`volta()`). */
  async function passosNoTrello(p, t, por) {
    const { sai, fica } = p;
    const passos = [];
    if (noTrello(fica)) {
      const listas = await t.checklistsDoCard(fica.cardId);
      const conhecidas = listas.map((l) => l.id);
      passos.push(...passosDoChecklist(fica, p.mudancas, listas.flatMap((l) => l.itens), t).map((x) => (x.previa ? { ...x, previa: () => x.previa().map((v) => ({ ...v, listas: conhecidas })) } : x)));
      const noCard = p.designersNovos.length || p.designersQueSaem.length ? await t.membrosDoCard(fica.cardId) : [];
      for (const nome of p.designersQueSaem) {
        const membro = membroDe(nome)?.membro;
        if (membro && noCard.includes(membro)) passos.push({ ...passoDoMembro(fica, false, membro, t), volta: () => [{ tipo: 'membro-entrou', card: fica.cardId, membro }] });
      }
      for (const nome of p.designersNovos) {
        const membro = membroDe(nome).membro;
        if (!noCard.includes(membro)) passos.push({ ...passoDoMembro(fica, true, membro, t), volta: () => [{ tipo: 'membro-saiu', card: fica.cardId, membro }] });
      }
      if (p.claquete !== fica.claquete) passos.push({ nome: 'nome-do-card', fazer: () => t.renomearCard(fica.cardId, p.claquete), volta: () => [{ tipo: 'nome-do-card', card: fica.cardId, nome: fica.claquete, posto: p.claquete }] });
      if (p.prazo !== fica.prazoEm) passos.push({ nome: 'prazo-mudou', fazer: () => t.mudarPrazoDoCard(fica.cardId, p.prazo), volta: () => [{ tipo: 'prazo', card: fica.cardId, prazo: fica.prazoEm, posto: p.prazo }] });
      if (p.reabre) {
        const r = reabrir(fica, { trello: t, pracas: pracas() });
        const saida = pracaDasListas(fica, pracas())?.saida ?? '';
        passos.push(r.passo.erro ? r.passo : { ...r.passo, volta: () => (saida ? [{ tipo: 'card-movido', card: fica.cardId, lista: saida }] : []) });
      }
    }
    if (fica.cardId && p.atracao !== undefined) passos.push(await passoDaAtracao(p));
    if (noTrello(sai)) {
      const destino = noTrello(fica) ? `https://trello.com/c/${fica.cardId}` : 'só no PROMeiro, sem card no Trello';
      const texto = `${por.nome} juntou este card a ${p.claquete} pelo PROMeiro (${destino}). As artes estão lá agora.`;
      let acao = null;
      passos.push({
        nome: 'comentario',
        previa: () => [{ tipo: 'comentario-posto', card: sai.cardId, texto }],
        fazer: async () => void (acao = await t.comentar(sai.cardId, texto)),
        volta: () => (acao ? [{ tipo: 'comentario-apagado', acao }] : []),
      });
      passos.push({ nome: 'card-arquivado', fazer: () => t.arquivarCard(sai.cardId, true), volta: () => [{ tipo: 'card-arquivado', card: sai.cardId, arquivar: false }] });
    }
    return passos;
  }

  /** O item apagado do checklist volta, marcado como estava e no lugar dele. O que já voltou numa tentativa que parou no
      meio não entra duas vezes. */
  async function reporItem(t, v) {
    const jaVoltou = (await t.itensDoCard(v.card)).find((i) => i.lista === v.lista && chaveDeArte(i.nome) === chaveDeArte(v.nome));
    const item = jaVoltou ?? (await t.incluirItemNoCard(v.card, v.lista, v.nome, v.feito));
    if (Number.isFinite(v.pos)) await t.posicionarItemDoCard(v.card, item.id, v.pos);
  }

  /** O item que pode ter entrado no checklist (a resposta se perdeu) sai, com o checklist criado só para ele. */
  async function tirarOIncluido(t, v) {
    const novo = (i) => !v.conhecidos.includes(i.id) && chaveDeArte(i.nome) === chaveDeArte(v.nome);
    for (const l of await t.checklistsDoCard(v.card)) {
      if (!v.listas.includes(l.id) && l.itens.every(novo)) await t.apagarChecklist(l.id);
      else for (const i of l.itens.filter(novo)) await t.apagarItemDoCard(l.id, i.id);
    }
  }

  /** O valor que o card que fica volta a ter no Trello: o de antes da junção ou, se mudou no PROMeiro depois dela, o de
      agora. Sem a junção gravada no PROMeiro, vale sempre o de agora. */
  function deVolta(l, { posto }, campo, antes) {
    const agoraNoCard = producoes.uma(l.fica)?.[campo] ?? null;
    return gravada(l) && (posto === undefined || (posto ?? '') === (agoraNoCard ?? '')) ? antes : agoraNoCard;
  }
  /** Põe no card o valor de volta, e de novo se ele mudou no PROMeiro enquanto o Trello gravava. */
  async function porDeVolta(valor, por) {
    for (let i = 0; i < 3; i++) {
      const v = valor();
      await por(v);
      if (valor() === v) return;
    }
  }
  /** O membro está no card do PROMeiro? (sem a junção gravada, é o PROMeiro que diz quem fica no card) */
  const estaNoCard = (l, membro) => (producoes.uma(l.fica)?.designers ?? []).some((nome) => membroDe(nome)?.membro === membro);

  /** Faz um contrário guardado da junção `l` no Trello; o que o Trello já não tem (404) conta como feito. */
  async function aplicar(t, v, l) {
    const etapa = () => producoes.uma(l.fica)?.etapa;
    const feitos = {
      'item-apagado': () => t.apagarItemDoCard(v.lista, v.item),
      'item-incluido': () => tirarOIncluido(t, v),
      'item-posto': () => reporItem(t, v),
      'item-renomeado': () => t.renomearItemDoCard(v.card, v.item, v.nome),
      'checklist-apagado': () => t.apagarChecklist(v.lista),
      'item-marcado': () => t.marcarItemDoCard(v.card, v.item, v.feito),
      'membro-saiu': async () => void ((gravada(l) || !estaNoCard(l, v.membro)) && (await t.sairDoCard(v.card, v.membro))),
      'membro-entrou': async () => void ((gravada(l) || estaNoCard(l, v.membro)) && (await t.entrarNoCard(v.card, v.membro))),
      'nome-do-card': () => porDeVolta(() => deVolta(l, v, 'claquete', v.nome), (nome) => t.renomearCard(v.card, nome)),
      prazo: () => porDeVolta(() => deVolta(l, v, 'prazoEm', v.prazo), (prazo) => t.mudarPrazoDoCard(v.card, prazo)),
      'atracao-no-teable': () => noTeable.ligar(v.card, { exatos: v.links }),
      // a etapa mudada no PROMeiro depois da junção manda: o card não volta para a saída
      'card-movido': async () => void (etapa() === (gravada(l) ? 'entrada' : 'entregue') && (await t.moverCardEmSegundo(v.card, v.lista))),
      'comentario-apagado': () => t.apagarComentario(v.acao),
      'comentario-posto': async () => {
        for (const c of await t.comentariosDoCard(v.card)) if (c.texto === v.texto) await t.apagarComentario(c.id);
      },
      // o card que saiu da tela por outro motivo, depois da junção que não valeu, continua arquivado
      'card-arquivado': async () => void ((gravada(l) || !producoes.uma(l.sai)?.arquivada) && (await t.arquivarCard(v.card, v.arquivar))),
    };
    try {
      await feitos[v.tipo]();
    } catch (e) {
      if (!/^Trello respondeu 404 /.test(motivo(e))) throw e;
    }
  }

  /**
   * Os contrários guardados da junção `l`, na ordem inversa; o que falhou (e o resto) fica guardado por `guardar`.
   * @param o.pular o que o Trello recusa fica para o fim, e os outros seguem
   * @returns { erro ('' sem ele), recusado (o Trello não aceita, e repetir não adianta), sobram }
   */
  async function voltarNoTrello(l, voltas, t, { pular = false, guardar = (v) => q.voltas.run(JSON.stringify(v), l.id) } = {}) {
    const faltam = [...voltas];
    const recusados = [];
    let erro = '';
    while (faltam.length) {
      const v = faltam.pop();
      try {
        await aplicar(t, v, l);
      } catch (e) {
        erro = motivo(e);
        const recusado = naoAceita(e);
        if (!pular || !recusado) {
          const sobram = [...recusados, ...faltam, v];
          guardar(sobram);
          return { erro, recusado, sobram };
        }
        recusados.unshift(v);
      }
      guardar([...recusados, ...faltam]);
    }
    return { erro, recusado: !!recusados.length, sobram: recusados };
  }

  /** Ocupa os cards durante `f` (as leituras do Trello esperam por `emCurso`), ou recusa quando um já está ocupado. */
  async function ocupando(ids, f) {
    if (ids.some((x) => ocupadas.has(x))) return OCUPADA;
    for (const x of ids) {
      ocupadas.add(x);
      vezes.set(x, vez(x) + 1);
    }
    const feito = f();
    for (const x of ids) emAndamento.set(x, feito);
    try {
      return await feito;
    } finally {
      for (const x of ids) {
        ocupadas.delete(x);
        if (emAndamento.get(x) === feito) emAndamento.delete(x);
      }
    }
  }

  /**
   * Junta `producao` (o card que sai) em `destino`. Quem chama confere a permissão.
   * @param pedido { producao, destino, escolhas?, artes?, visto?, pedido? (o id do pedido na tela) }: as escolhas e as artes renomeadas e apagadas
   *   (src/modelo/escolhasDoJuntar.ts) e a marca do que a tela leu; sem as escolhas, o padrão
   * @param ctx { por: { email, nome } de quem junta, eu: quem pede, para a permissão do prazo }
   * @returns { status, corpo: { feito, producao, destino (o id), em } | { erro } }
   */
  function juntar(pedido, ctx) {
    const { recusa: r } = osDois(pedido.producao, pedido.destino);
    if (r) return Promise.resolve(r);
    return ocupando([pedido.producao, pedido.destino], () => juntarJa(pedido, ctx));
  }

  async function juntarJa({ producao, destino, escolhas, artes, visto, pedido }, { por, eu }) {
    for (const l of q.paradasDe.all(producao, destino)) if (await voltarAParada(l)) return VOLTANDO;
    const { atracaoDaClaquete } = await tela.leitura();
    const { sai, fica, recusa: r } = osDois(producao, destino);
    if (r) return r;
    const lidas = { sai: comPartes(producao, atracaoDaClaquete), fica: comPartes(destino, atracaoDaClaquete) };
    const comEscolhas = escolhas !== undefined || artes !== undefined;
    if (comEscolhas && visto !== vistoDe(lidas.sai, lidas.fica)) return { status: 409, corpo: { erro: 'Um dos cards mudou enquanto a janela estava aberta: nada foi juntado. Confira as escolhas e junte de novo.' } };
    const conferidas = conferirEscolhas({ escolhas, artes }, lidas.fica, lidas.sai);
    if ('erro' in conferidas) return { status: 400, corpo: conferidas };
    if (conferidas.escolhas.prazo === 'sai' && sai.prazoEm !== fica.prazoEm && !tela.podePrazo(eu, fica.id)) return SEM_PERMISSAO_DO_PRAZO;
    const p = { ...plano(sai, fica, { por, ...conferidas, partes: lidas, atracaoDaClaquete }), visto: vistoDe(lidas.sai, lidas.fica) };
    // o designer que entra no card do Trello precisa do membro (a mesma regra do card aberto)
    if (noTrello(fica)) {
      const semMembro = p.designersNovos.find((n) => !membroDe(n)?.membro);
      if (semMembro) return { status: 403, corpo: { erro: `O cadastro de ${semMembro} não tem o id do membro no Trello, e ${fica.claquete} tem card. Peça a um administrador do PROMeiro para completar o cadastro (Configuração · Pessoas).` } };
    }
    const t = trello();
    const comTrello = noTrello(sai) || noTrello(fica);
    if (comTrello && semTrello(t)) return { status: 503, corpo: { erro: 'O Trello não está configurado: nada mudou.' } };
    const id = randomUUID();
    q.criar.run(id, sai.id, fica.id, agora(), por.email, por.nome, JSON.stringify({ mudancas: p.mudancas, sai: sai.claquete, fica: fica.claquete, pedido }));
    const voltas = [];
    if (comTrello || p.atracao !== undefined) {
      const erro = await fazerOsPassos(id, voltas, () => passosNoTrello(p, t, por));
      if (erro) return { status: 502, corpo: { erro: `${erro}. ${await desistir(id, voltas)}` } };
    }
    try {
      gravar(id, p, { por, atracaoDaClaquete, voltas });
    } catch (e) {
      // nada foi gravado no PROMeiro: o Trello volta
      const resto = await desistir(id, voltas);
      if (e?.recusa) return { ...e.recusa, corpo: { erro: `${e.message} ${resto}` } };
      console.warn(`[juntar] não gravei a junção de ${sai.claquete} em ${fica.claquete}: ${motivo(e)}`);
      return { status: 500, corpo: { erro: `Não deu para juntar: ${motivo(e)}. ${resto}` } };
    }
    console.log(`[juntar] ${por.email} juntou ${sai.claquete} em ${fica.claquete} (${p.incluir.length} arte(s))`);
    conversa.mudou([sai.id, fica.id]);
    await depois(fica.id);
    return { status: 200, corpo: { feito: true, producao: sai.id, destino: fica.id, em: q.ultimaDe.get(sai.id).em } };
  }

  /**
   * Faz os passos em ordem. O contrário de cada um fica guardado na junção antes dele (o `previa`), porque o Trello pode
   * fazer e a resposta se perder; feito, vale o contrário exato. A recusa do Trello (4xx) diz que o passo não foi feito.
   * @returns '' ou o erro de quem recusou
   */
  async function fazerOsPassos(id, voltas, montar) {
    const guardar = () => q.voltas.run(JSON.stringify(voltas), id);
    let recusou = 'Trello';
    let antes = 0;
    try {
      const passos = await montar();
      const semLista = passos.find((x) => x.erro);
      if (semLista) return semLista.erro.replace(/: nada mudou\.$/, '');
      for (const passo of passos) {
        recusou = passo.doTeable ? 'banco de dados' : 'Trello';
        antes = voltas.length;
        const previa = (v) => (voltas.splice(antes, Infinity, ...v), guardar());
        previa(passo.previa?.() ?? passo.volta());
        try {
          const feito = await passo.fazer(previa);
          previa(feito === false ? [] : passo.volta());
        } catch (e) {
          if ((e?.recusa || / respondeu 4\d\d /.test(motivo(e))) && !passo.emPartes) previa([]);
          throw e;
        }
      }
      return '';
    } catch (e) {
      return recusou === 'banco de dados' ? frase(motivo(e)) : `O Trello recusou: ${motivo(e)}`;
    }
  }

  /** A junção que não foi até o fim: o que ela fez no Trello volta agora ou, se ele não deixar, na próxima `retomar`.
      @returns a frase de como ficou */
  async function desistir(id, voltas) {
    q.voltas.run(JSON.stringify(voltas), id);
    q.estado.run('voltando', id);
    const erro = await voltarAParada(q.um.get(id));
    if (!erro) return 'Nada mudou.';
    console.warn(`[juntar] a junção ${id} não voltou: ${erro}`);
    const onde = lerJson(q.um.get(id).voltas, []).every((v) => v.tipo === 'atracao-no-teable') ? 'banco de dados' : 'Trello';
    return `No PROMeiro nada mudou, mas o ${onde} ainda não voltou ao que era: o PROMeiro continua tentando.`;
  }

  const recusa = (erro) => Object.assign(new Error(erro), { recusa: { status: 409, corpo: { erro } } });

  /** O checklist visto (#255) com o que a junção escreveu no Trello: a leitura seguinte não toma isso por mudança de lá. */
  function vistoComAsVoltas(visto, voltas) {
    const itens = new Map(visto.itens.map((i) => [i.id, i]));
    for (const v of voltas) {
      if (v.tipo === 'item-apagado') itens.set(v.item, { id: v.item, nome: v.nome, feito: v.feito });
      else if (v.tipo === 'item-posto') itens.delete(v.item);
      else if (v.tipo === 'item-renomeado' && itens.has(v.item)) itens.set(v.item, { ...itens.get(v.item), nome: v.agora });
      else if (v.tipo === 'item-marcado' && itens.has(v.item)) itens.set(v.item, { ...itens.get(v.item), feito: !v.feito });
    }
    return { ...visto, itens: [...itens.values()] };
  }

  /** O roteiro do card que sai no destino: o vínculo das artes e o texto já lido vão junto (sem eles, a leitura seguinte
      do texto mexeria nas artes escolhidas), e o envio e o PDF passam a ser do card que fica. */
  function trazerORoteiro({ sai, fica, incluir, renomear }) {
    const origensDaSai = producoes.origensDasArtes(sai.id);
    const daSai = q.foto.get(sai.id);
    const novoNome = new Map([...renomear.map((a) => [chaveDeArte(a.antes), a.depois]), ...incluir.map((a) => [chaveDeArte(a.item), a.nome])]);
    const origens = origensDaSai && Object.fromEntries(Object.entries(origensDaSai).map(([item, origem]) => [chaveDeArte(novoNome.get(chaveDeArte(item)) ?? item), origem]));
    q.doRoteiro.run(sai.roteiroId, sai.exibicaoEm, daSai.texto_visto, origens ? JSON.stringify(origens) : null, daSai.artes_em_duvida, fica.id);
    for (const e of q.enviosDe.all(sai.roteiroId, fica.cardId)) {
      const card = e.roteiro_id === sai.roteiroId ? fica.cardId : sai.cardId;
      q.mudarEnvio.run(card, card ? `https://trello.com/c/${card}` : null, e.roteiro_id);
    }
    const [pdfsDaFica, pdfsDaSai] = [q.pdfsDe.all(fica.cardId), q.pdfsDe.all(sai.cardId)];
    for (const a of pdfsDaFica) q.mudarPdf.run(sai.cardId, a.id);
    if (fica.cardId) for (const a of pdfsDaSai) q.mudarPdf.run(fica.cardId, a.id);
  }

  /** O fogo e o uso de IA das artes que ficam, no nome de agora; o nome de antes e a apagada ficam sem marca. */
  function gravarAsMarcas(id, p) {
    const guardadas = producoes.marcasDasArtes(id);
    for (const m of ['fogo', 'ia']) {
      const ficam = Object.entries(guardadas[m]).filter(([k]) => !p.semMarca.includes(k));
      const novas = { ...Object.fromEntries(ficam), ...p.marcas[m] };
      if (JSON.stringify(novas) !== JSON.stringify(guardadas[m])) producoes.gravarMarcasDasArtes(id, m, novas);
    }
    // o nome que já tem o nível de outra arte (a apagada, a do roteiro): o desta fica a parte
    const mostra = marcasDe(id);
    for (const chave of Object.keys(p.mostram.fogo)) {
      const [fogo, ia] = ['fogo', 'ia'].map((m) => p.mostram[m][chave] ?? null);
      if ((mostra.fogo[chave] ?? null) !== fogo || (mostra.ia[chave] ?? null) !== ia) producoes.porAParte(id, chave, { fogo: fogo ?? NIVEIS.fogo.semMarca, ia: ia ?? NIVEIS.ia.semMarca });
    }
  }

  /** Os anexos de cada card no lugar escolhido: os que ficam no destino, e os que não ficam na Produção que sai.
      @returns os que mudaram: [{ id, de, card, trello }], como estavam */
  function mudarOsAnexos({ sai, fica, escolhas }) {
    const escolha = escolhas.anexos ?? 'juntar';
    const passar = ({ id }, de, para) => {
      const { card, trello: espelho } = anexos.umDoCard(id);
      anexos.passarParaAProducao(id, de.id, para.id, noTrello(para) ? para.cardId : null);
      // o espelho no Trello fica no card de antes: no outro, o anexo está só no PROMeiro
      if (espelho) anexos.noTrello(id, { trello: null });
      return { id, de: de.id, para: para.id, card, trello: espelho };
    };
    const entram = escolha === 'fica' ? [] : anexos.doCard(sai.id);
    const saem = escolha === 'sai' ? anexos.doCard(fica.id) : [];
    return [...entram.map((a) => passar(a, sai, fica)), ...saem.map((a) => passar(a, fica, sai))];
  }

  /** O PROMeiro, numa transação: as partes lidas de novo conferem que nada mudou; depois as mudanças, o roteiro, as marcas,
      os anexos, as notas e o card que sai apagado. A foto do destino antes e depois fica na junção, para o desfazer. */
  function gravar(id, p, { por, atracaoDaClaquete, voltas }) {
    db.exec('BEGIN');
    try {
      const { sai, fica, recusa: r } = osDois(p.sai.id, p.fica.id);
      if (r) throw recusa('Um dos cards saiu da tela enquanto juntava: nada mudou.');
      if (vistoDe(comPartes(sai.id, atracaoDaClaquete), comPartes(fica.id, atracaoDaClaquete)) !== p.visto) throw recusa(`${fica.claquete} mudou enquanto juntava: nada mudou. Tente de novo.`);
      const doSai = (parte) => p.escolhas[parte] === 'sai';
      const antes = q.foto.get(fica.id);
      const roteiros = [...q.roteirosDe.all(fica.roteiroId, fica.cardId), ...q.roteirosDe.all(sai.roteiroId, sai.cardId)];
      const envios = [...q.enviosDe.all(fica.roteiroId, fica.cardId), ...q.enviosDe.all(sai.roteiroId, sai.cardId)];
      const pdfs = [...q.pdfsDe.all(fica.cardId), ...q.pdfsDe.all(sai.cardId)];
      const visto = producoes.checklistVisto(fica.id);

      const doDestino = producoes.doPROMeiro(fica.id, p.mudancas, por, { semNiveis: true });
      let { em } = doDestino;
      if (doSai('nome')) q.daClaquete.run(tela.claqueteDe(sai.id), fica.id);
      if (doSai('roteiro')) trazerORoteiro(p);
      if (doSai('nome') || doSai('roteiro')) {
        // o roteiro que fica no card é da Claquete dele: solta, a leitura seguinte poderia levar o card para a do roteiro
        const { roteiro_id: roteiro, claquete_id: claquete } = q.foto.get(fica.id);
        if (roteiro) q.claqueteDoRoteiro.run(claquete, roteiro);
      }
      // vale a atração escolhida: o que o card passa a mostrar (lida do nome e do roteiro novos, ou o "sem atração" de um dos
      // dois) é conferido com ela. No filme não se grava o "sem atração", para o título não sair dos caminhos e da busca
      let trocaDeAtracao = null;
      if (p.atracao !== undefined || doSai('nome') || doSai('roteiro')) {
        const escolhida = p.atracao ?? p.partes.fica.atracao;
        const naTela = producoes.umaNaTela(fica.id, atracaoDaClaquete);
        const aVista = (naTela?.atracaoDoFilme ? '' : naTela?.atracao) ?? '';
        if (aVista !== escolhida && (escolhida || !producoes.uma(fica.id).filmeTitulo)) {
          const troca = { tipo: 'campo', campo: 'atracao', antes: aVista || null, depois: escolhida || null };
          ({ em } = producoes.doPROMeiro(fica.id, [troca], por));
          // o desfazer registra a volta ao que o card mostrava antes de juntar, não ao que o nome novo leria
          if (p.partes.fica.atracao !== escolhida) trocaDeAtracao = { ...troca, antes: p.partes.fica.atracao || null };
        }
      }
      gravarAsMarcas(fica.id, p);
      const osAnexos = mudarOsAnexos(p);
      const dasNotas = notas.passar(sai.id, fica.id, p.ficam.filter((x) => x.naSai).flatMap((x) => [x.antes, x.naSai]));
      const conversaEm = agora();
      const soltos = conversa.passar({ juntada: id, de: sai.id, para: fica.id, em: conversaEm });
      const renomeadas = [...p.renomear, ...p.incluir.filter((a) => a.nome !== a.item).map((a) => ({ antes: a.item, depois: a.nome }))];
      for (const a of renomeadas) notas.renomear(fica.id, a.antes, a.depois);
      if (visto) producoes.guardarChecklistVisto(fica.id, vistoComAsVoltas(visto, voltas));
      const guardada = q.foto.get(fica.id);
      // as marcas que o roteiro do card ainda não tem: passam para ele na próxima leitura, e o desfazer as tira
      const semMarcaNoRoteiro = guardada.roteiro_id ? Object.entries(p.marcas).flatMap(([marca, m]) => Object.keys(m).filter((chave) => !noRoteiro.marcada(guardada.roteiro_id, marca, chave)).map((chave) => ({ marca, chave }))) : [];

      const deSai = producoes.doPROMeiro(sai.id, [{ tipo: 'cards-juntados', campo: 'saiu', antes: null, depois: p.claquete }], por);
      producoes.apagar(sai.id, { quem: por, como: 'juntada' });
      // o que sobrou de uma junção de antes não mexe mais nestes cards
      q.esquecerResto.run(sai.id, fica.id);
      q.feita.run(em, JSON.stringify({ desfaz: doDestino.ids.at(-1), desfazSai: deSai.ids[0], antes, depois: guardada, atracao: trocaDeAtracao, semMarcaNoRoteiro, visto, roteiros, envios, pdfs, anexos: osAnexos, notas: dasNotas, conversa: { em: conversaEm, soltos }, incluir: p.incluir.map(({ item, nome }) => ({ item, nome })), renomear: p.renomear }), id);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }

  /** A junção do card `sai` que ainda se desfaz, ou o porquê de não. @returns { j } | { recusa } */
  function aDesfazer(sai, marca = null) {
    const l = sai ? q.ultimaDe.get(sai) : null;
    if (!l || (marca && l.em !== marca)) return { recusa: { status: 404, corpo: { erro: 'Esse card não foi juntado a outro.' } } };
    const fica = producoes.uma(l.fica);
    // o desfazer que já começou vai até o fim: nem os 60 s nem a mudança no card o param
    if (l.estado === 'desfazendo') return { j: { ...l, fica } };
    if (l.estado === 'desfeita') return { recusa: { status: 409, corpo: { erro: 'A junção já foi desfeita.' } } };
    if (l.estado !== 'feita') return { recusa: { status: 404, corpo: { erro: 'Esse card não foi juntado a outro.' } } };
    if (relogio().getTime() - Date.parse(l.em) > DESFAZER_MS) return { recusa: { status: 409, corpo: { erro: 'Já passou o tempo de desfazer a junção.' } } };
    if (!fica || fica.arquivada) return { recusa: { status: 409, corpo: { erro: 'O card que ficou não está mais na tela: a junção não se desfaz.' } } };
    if (producoes.mudouDepois(l.fica, l.em)) return { recusa: { status: 409, corpo: { erro: `${fica.claquete} mudou depois da junção: não dá mais para desfazer.` } } };
    return { j: { ...l, fica } };
  }

  /** O checklist visto do destino como antes da junção, com o id novo do item que foi apagado e voltou. null sem ele. */
  async function vistoDeAntes(j, t) {
    const { visto } = j.promeiro;
    if (!visto || !j.plano.mudancas.some((m) => m.tipo === 'arte-apagada') || !noTrello(j.fica)) return visto ?? null;
    const itens = await t.itensDoCard(j.fica.cardId);
    const conhecidos = new Set(visto.itens.map((i) => i.id));
    const novos = itens.filter((i) => !conhecidos.has(i.id));
    const idDe = (v) => (itens.some((i) => i.id === v.id) ? v.id : (novos.find((i) => chaveDeArte(i.nome) === chaveDeArte(v.nome))?.id ?? v.id));
    return { ...visto, itens: visto.itens.map((v) => ({ ...v, id: idDe(v) })) };
  }

  /**
   * O desfazer: o Trello volta (os contrários guardados, na ordem inversa) e, só então, o PROMeiro, com as mudanças
   * contrárias marcadas com `desfaz`.
   * @returns { status, corpo: { feito, producao, destino } | { erro } }
   */
  function desfazer({ producao }, { por }) {
    const sai = typeof producao === 'string' ? producao : '';
    const l = sai ? q.ultimaDe.get(sai) : null;
    if (!l) return Promise.resolve({ status: 404, corpo: { erro: 'Esse card não foi juntado a outro.' } });
    return ocupando([sai, l.fica], async () => {
      const { recusa: r } = aDesfazer(sai);
      if (r) return r;
      if (lerJson(l.voltas, []).some((v) => v.tipo !== 'atracao-no-teable') && semTrello(trello())) return { status: 503, corpo: { erro: 'O Trello não está configurado: nada mudou.' } };
      // daqui em diante o desfazer termina, agora ou pela `retomar`
      if (q.um.get(l.id).estado !== 'desfazendo') q.desfazendo.run(JSON.stringify(por), l.id);
      const erro = await voltarAParada(q.um.get(l.id));
      if (erro) {
        const depois = q.um.get(l.id).tentativas ? 'O PROMeiro tenta mais algumas vezes; se a recusa continuar, o aviso vai para a Manutenção das Pendências.' : 'O PROMeiro continua tentando, e os dois cards voltam sozinhos.';
        return { status: 502, corpo: { erro: `O desfazer ainda não terminou (${erro}). ${depois}` } };
      }
      return { status: 200, corpo: { feito: true, producao: sai, destino: l.fica } };
    });
  }

  /**
   * O PROMeiro volta ao que era antes da junção `l`, depois do Trello.
   * @param o { sobram (o que o Trello não aceitou voltar), erro } @returns '' ou o erro
   */
  async function terminarDeDesfazer(l, { sobram, erro: doTrello }) {
    const j = { ...l, plano: lerJson(l.plano, {}), promeiro: lerJson(l.promeiro, {}), fica: producoes.uma(l.fica) };
    const { sai } = l;
    const por = j.plano.desfazPor ?? { email: l.quem_email, nome: l.quem_nome };
    let visto;
    try {
      visto = (await vistoDoQueFicou(l, sobram, trello())) ?? (await vistoDeAntes(j, trello()));
    } catch (e) {
      if (!naoAceita(e)) return motivo(e);
      visto = j.promeiro.visto;
    }
    db.exec('BEGIN');
    try {
      const { antes, depois: depoisDela, semMarcaNoRoteiro, roteiros, envios, pdfs, notas: dasNotas, incluir, renomear } = j.promeiro;
      const deAgora = q.foto.get(j.fica.id);
      // o que alguém mudou enquanto o desfazer terminava fica como está
      const mudouDepois = (m) => {
        const coluna = m.tipo === 'etapa' ? 'etapa' : m.tipo === 'campo' && COLUNA_DO_CAMPO[m.campo];
        return coluna && deAgora[coluna] !== depoisDela[coluna];
      };
      const contrarias = [...j.plano.mudancas, ...(j.promeiro.atracao ? [j.promeiro.atracao] : [])].reverse().filter((m) => !mudouDepois(m)).map((m) => CONTRARIO[m.tipo]?.(m) ?? { tipo: 'cards-juntados', campo: 'desfeita', antes: null, depois: j.plano.sai });
      producoes.doPROMeiro(j.fica.id, contrarias, por, { desfaz: j.promeiro.desfaz, semNiveis: true });
      // cada coluna volta como a foto a guardou; a que outra leitura mudou sem evento fica como está
      for (const c of DA_FOTO) if (c === 'claquete_id' || deAgora[c] === depoisDela[c]) db.prepare(`UPDATE producoes SET ${c} = ? WHERE id = ?`).run(antes[c], j.fica.id);
      for (const { marca, chave } of semMarcaNoRoteiro) if (noRoteiro.marcada(depoisDela.roteiro_id, marca, chave)) noRoteiro.desmarcar(depoisDela.roteiro_id, marca, chave);
      for (const r of roteiros) q.claqueteDoRoteiro.run(r.claquete_id, r.id);
      for (const e of envios) q.mudarEnvio.run(e.card_id, e.url, e.roteiro_id);
      for (const a of pdfs) q.mudarPdf.run(a.card, a.id);
      for (const a of j.promeiro.anexos) {
        anexos.passarParaAProducao(a.id, a.para, a.de, a.card ?? producoes.uma(a.de).cardId);
        if (a.trello) anexos.noTrello(a.id, { trello: a.trello });
      }
      for (const a of [...renomear, ...incluir.map((x) => ({ antes: x.item, depois: x.nome }))]) if (a.antes !== a.depois) notas.renomear(j.fica.id, a.depois, a.antes);
      notas.voltar(dasNotas, sai);
      // a junção de antes desta versão não levou a conversa
      if (j.promeiro.conversa) conversa.devolver({ juntada: j.id, de: sai, para: j.fica.id, ...j.promeiro.conversa });
      // a nota escrita depois numa alteração que veio do outro card volta com ela
      notas.passar(j.fica.id, sai, incluir.map((a) => a.item));
      if (visto) producoes.guardarChecklistVisto(j.fica.id, visto);
      producoes.doPROMeiro(sai, [{ tipo: 'cards-juntados', campo: 'desfeita', antes: null, depois: j.plano.fica }], por, { desfaz: j.promeiro.desfazSai });
      producoes.devolver(sai);
      q.desfeita.run(agora(), comoResto(sobram), doTrello || null, j.id);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      console.warn(`[juntar] o desfazer de ${j.plano.sai} não foi gravado: ${motivo(e)}`);
      return `o Trello voltou, mas o PROMeiro não: ${motivo(e)}`;
    }
    console.log(`[juntar] ${por.email} desfez a junção de ${j.plano.sai} em ${j.plano.fica}`);
    conversa.mudou([sai, j.fica.id]);
    await depois(j.fica.id);
    return '';
  }

  /** Por que o desfazer da junção de `sai` (a hora dela, `marca`) não vale mais, ou null (os Resolvidos das Pendências). */
  const mudouDesde = (sai, marca) => aDesfazer(sai, marca).recusa?.corpo.erro ?? null;
  /** A junção de `sai` (a hora dela, `marca`) já foi desfeita. */
  const voltou = (sai, marca) => {
    const l = q.ultimaDe.get(sai);
    return !l || l.em !== marca || l.estado === 'desfeita';
  };
  /** O card em que `id` está agora: o que ficou, quando ele foi juntado a outro. */
  const ondeEsta = (id) => {
    const l = q.ultimaDe.get(id);
    return l && gravada(l) ? ondeEsta(l.fica) : id;
  };
  /** O card está no meio de uma volta que o Trello ainda não deixou terminar: o que ele diz dos cards agora não vale. */
  const parada = (id) => q.paradasDe.get(id, id) !== undefined;
  /** Muda a cada junção (ou desfazer) que mexe no card: a leitura do Trello que começou antes dela é velha. */
  const vez = (id) => vezes.get(id) ?? 0;
  /** A junção em andamento do card `id` (ou de qualquer card, sem ele), para as leituras do Trello esperarem. */
  const emCurso = (id = null) => (id ? emAndamento.get(id) : emAndamento.size ? Promise.all(emAndamento.values()) : undefined)?.catch(() => {});

  /**
   * O checklist visto do card que fica quando o Trello não deixou voltar `voltas`: o que está lá agora. Assim a leitura
   * seguinte não toma o que sobrou por mudança de alguém, e as artes do PROMeiro ficam.
   * @returns null quando nada sobrou no checklist
   */
  async function vistoDoQueFicou(l, voltas, t) {
    if (!voltas.some((v) => /^(item|checklist)-/.test(v.tipo))) return null;
    const itens = await t.itensDoCard(producoes.uma(l.fica).cardId);
    return { em: agora(), itens: itens.map(({ id, nome, feito }) => ({ id, nome, feito })) };
  }

  /**
   * A junção `l` que parou (a que não valeu, ou a que se desfaz) volta no Trello e, no desfazer, também no PROMeiro.
   * Depois de LIMITE_DE_RECUSAS seguidas do Trello, segue sem o que ele não aceita: os cards ficam livres, e o que
   * sobrou vira um aviso na Manutenção das Pendências.
   * @returns '' ou o erro (e ela continua guardada)
   */
  async function voltarAParada({ id }) {
    if (emVolta.has(id)) return 'ela já está voltando';
    emVolta.add(id);
    try {
      const l = q.um.get(id);
      return ['juntando', 'voltando', 'desfazendo'].includes(l.estado) ? await voltarAte(l) : '';
    } finally {
      emVolta.delete(id);
    }
  }
  async function voltarAte(l) {
    const voltas = lerJson(l.voltas, []);
    const t = trello();
    if (voltas.length && semTrello(t)) return 'o Trello não está configurado';
    let r = await voltarNoTrello(l, voltas, t);
    if (r.erro) {
      const seguidas = r.recusado ? (r.sobram.length < voltas.length ? 1 : l.tentativas + 1) : 0;
      q.tentou.run(seguidas, r.erro, l.id);
      if (seguidas < LIMITE_DE_RECUSAS) return r.erro;
      r = await voltarNoTrello(l, r.sobram, t, { pular: true });
      if (r.erro && !r.recusado) return r.erro;
      if (r.sobram.length) console.warn(`[juntar] ${r.sobram.length} volta(s) não aceita(s) na junção de ${l.sai} em ${l.fica}: ${r.erro}`);
    }
    if (l.estado === 'desfazendo') return terminarDeDesfazer(l, { sobram: r.sobram, erro: r.erro });
    let visto;
    try {
      visto = await vistoDoQueFicou(l, r.sobram, t);
    } catch (e) {
      if (!naoAceita(e)) return motivo(e);
    }
    if (visto) producoes.guardarChecklistVisto(l.fica, visto);
    q.falhou.run(agora(), comoResto(r.sobram), r.erro || null, l.id);
    return '';
  }

  /** O que sobrou no Trello da junção `l`, já terminada. @returns '' ou o erro */
  async function voltarOResto(l) {
    const t = trello();
    if (semTrello(t)) return 'o Trello não está configurado';
    const voltas = lerJson(l.resto, []);
    const { erro, recusado, sobram } = await voltarNoTrello(l, voltas, t, { pular: true, guardar: (v) => q.resto.run(comoResto(v), l.id) });
    const visto = await vistoDoQueFicou(l, voltas, t).catch(() => null);
    if (visto) producoes.guardarChecklistVisto(l.fica, visto);
    if (erro) q.tentou.run(recusado ? l.tentativas + 1 : l.tentativas, erro, l.id);
    return sobram.length ? erro : '';
  }

  /** Na subida e de tempo em tempo: a junção que parou no meio (o servidor caiu), a que não conseguiu voltar no Trello e o
      desfazer que não terminou vão até o fim. */
  async function retomar() {
    let desfez = false;
    for (const l of [...q.paradas.all(), ...q.comResto.all().filter((x) => x.tentativas < LIMITE_DE_RECUSAS)]) {
      if ([l.sai, l.fica].some((x) => ocupadas.has(x))) continue;
      const erro = await ocupando([l.sai, l.fica], () => (l.resto ? voltarOResto(q.um.get(l.id)) : voltarAParada(l)));
      if (erro) console.warn(`[juntar] a junção de ${l.sai} em ${l.fica} ainda não voltou: ${erro}`);
      else desfez ||= l.estado === 'desfazendo';
    }
    if (desfez) tela.mudou();
  }

  /**
   * O aviso de arquivado do card que saía numa junção que não valeu (ou já desfeita) e que chegou depois dela: foi ela
   * quem arquivou, e o card volta no Trello.
   * @param quando a hora da ação no Trello @returns o aviso é da junção
   */
  function arquivouAtrasado(cardId, quando) {
    const l = q.ultimaDoCard.get(cardId);
    if (!l?.terminou_em || !['falhou', 'desfeita'].includes(l.estado)) return false;
    const [fez, comecou, terminou] = [Date.parse(quando), Date.parse(l.em) - 60_000, Date.parse(l.terminou_em)];
    if (relogio().getTime() - terminou > ARQUIVAMENTO_ATRASADO_MS || fez < comecou || fez > terminou + 120_000) return false;
    // o card que saiu da tela por outro motivo depois dela continua fora
    const sai = producoes.uma(l.sai);
    if (!sai || sai.arquivada) return false;
    const volta = { tipo: 'card-arquivado', card: cardId, arquivar: false };
    q.restoNovo.run(JSON.stringify([...lerJson(l.resto, []).filter((v) => v.tipo !== volta.tipo), volta]), l.id);
    void retomar();
    return true;
  }

  /** O que o Trello não aceitou voltar, para a Manutenção das Pendências, um aviso por Produção de cada vez:
      [{ id, producao (a que ficou), outra, em, por, erro, desfeita }]. */
  const avisos = () =>
    q.comResto
      .all()
      .filter((l) => l.tentativas >= LIMITE_DE_RECUSAS)
      .map((l) => ({ id: l.id, producao: l.fica, outra: l.sai, em: l.terminou_em, por: l.quem_nome || l.quem_email, erro: l.erro, desfeita: l.estado === 'desfeita' }))
      .filter((a, i, todos) => todos.findIndex((x) => x.producao === a.producao) === i);
  const avisoDe = (producao) => avisos().find((a) => a.producao === producao);
  const semAviso = { status: 404, corpo: { erro: 'Este aviso já saiu da Manutenção.' } };
  /** "Tentar de novo": o que sobrou, outra vez. */
  function tentarDeNovo(producao) {
    const a = avisoDe(producao);
    if (!a) return Promise.resolve(semAviso);
    return ocupando([a.producao, a.outra], async () => {
      const erro = await voltarOResto(q.um.get(a.id));
      return erro ? { status: 502, corpo: { erro: doBanco(erro) ? `${frase(erro)}.` : `O Trello recusou de novo: ${erro}` } } : { status: 200, corpo: { feito: true, producao } };
    });
  }
  /** "Deixar assim": o Trello fica como está, e o aviso sai. @returns com a `marca`, para o `voltarAAvisar` */
  function deixarAssim(producao) {
    const a = avisoDe(producao);
    if (!a) return semAviso;
    const marca = agora();
    q.deixar.run(marca, a.id);
    return { status: 200, corpo: { feito: true, producao }, marca, id: a.id };
  }
  const deixado = (id) => q.um.get(id)?.deixado_em ?? null;
  const voltarAAvisar = (id) => (deixado(id) ? (q.deixar.run(null, id), {}) : { erro: 'O aviso já voltou.' });

  /** O card está no meio da volta de uma junção que falhou: o que o Trello diz dele agora não é o de verdade. */
  const voltando = (cardId) => q.voltandoNoCard.get(cardId) !== undefined;

  /** Como ficou o pedido de juntar `pedido` do card `sai`: 'feita', 'juntando' ou 'nao' (a resposta que se perdeu). */
  function comoFicou(sai, pedido) {
    if (ocupadas.has(sai)) return 'juntando';
    const l = q.ultimaDe.get(sai);
    return l && gravada(l) && lerJson(l.plano, {}).pedido === pedido ? 'feita' : 'nao';
  }

  /** A rota: GET ?producao&busca? os destinos; GET …/partes?producao&destino as partes dos dois cards, para a confirmação;
      GET …/pedido?producao&pedido como ficou o juntar cuja resposta se perdeu ({ estado: 'feita' | 'juntando' | 'nao' });
      POST { producao, destino, escolhas?, artes?, visto?, pedido? } junta; …/desfazer { producao } volta. */
  async function rota(req, res, eu, caminho) {
    if (!tela.pode(eu)) return json(res, 403, { erro: 'Quem não tem a permissão de atribuir arte não junta cards.' });
    const { atracaoDaClaquete, keysDe } = await tela.leitura();
    if (req.method === 'GET' && caminho === CAMINHOS[0]) {
      const busca = new URL(req.url, 'http://x').searchParams;
      const sai = producoes.umaNaTela((busca.get('producao') ?? '').trim().slice(0, 100), atracaoDaClaquete);
      if (!sai) return json(res, 404, NAO_ESTA.corpo);
      const termo = (busca.get('busca') ?? '').trim().slice(0, 120);
      const hoje = relogio().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
      const desde = new Date(relogio().getTime() - 90 * 86_400_000).toISOString();
      const lista = termo ? producoes.naBusca(termo, { porPagina: 500, atracaoDaClaquete, apelidoDe: tela.apelidoDe, keysDe }).cards : producoes.paraOPedido(desde, hoje, atracaoDaClaquete);
      const daClaquete = (c) => ({ ...c, claqueteId: tela.claqueteDe(c.id), apelido: tela.apelidoDe(c.id) });
      const { sugeridos, outros } = destinosDoJuntar(daClaquete(sai), lista.map(daClaquete), pracas());
      const limpo = (c) => {
        const { claqueteId: _, apelido: __, ...card } = c;
        return card;
      };
      return json(res, 200, { sugeridos: tela.cards(sugeridos.map(limpo)), outros: tela.cards(outros.map(limpo)) });
    }
    const perguntando = caminho === CAMINHOS[3];
    const lendo = caminho === CAMINHOS[2] || perguntando;
    if (req.method !== (lendo ? 'GET' : 'POST')) return json(res, 405, { erro: 'Método não permitido.' });
    const corpo = lendo ? Object.fromEntries(new URL(req.url, 'http://x').searchParams) : ((await lerCorpo(req, CORPO_DO_JUNTAR, 'Pedido')) ?? {});
    const id = typeof corpo.producao === 'string' ? corpo.producao.trim().slice(0, 100) : '';
    const juntando = caminho === CAMINHOS[0];
    const destino = juntando || lendo ? (typeof corpo.destino === 'string' ? corpo.destino.trim().slice(0, 100) : '') : (q.ultimaDe.get(id)?.fica ?? '');
    // a praça dos dois cards; no desfazer, o destino é o da junção guardada (não o que vem do pedido)
    for (const x of [id, destino].filter(Boolean)) {
      const naPraca = tela.recusaNaPraca(eu, x);
      if (naPraca) return json(res, 403, { erro: naPraca });
    }
    if (perguntando) return json(res, 200, { estado: comoFicou(id, corpo.pedido) });
    if (lendo) {
      const lidas = await partes({ producao: id, destino }, eu);
      return json(res, lidas.status, lidas.corpo);
    }
    const r = juntando ? await juntar({ ...corpo, producao: id, destino }, { por: tela.porDe(eu), eu }) : await desfazer({ producao: id }, { por: tela.porDe(eu) });
    if (r.status !== 200) return json(res, r.status, r.corpo);
    return json(res, 200, { ...r.corpo, destino: tela.umCard(producoes.umaNaTela(r.corpo.destino, atracaoDaClaquete)) });
  }

  return { partes, juntar, desfazer, mudouDesde, voltou, ondeEsta, voltando, parada, vez, arquivouAtrasado, avisos, tentarDeNovo, deixarAssim, deixado, voltarAAvisar, emCurso, retomar, rota, caminhos: CAMINHOS };
}
