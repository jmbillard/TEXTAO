/* #355 (a virada de um quarto de volta, parte 2): a pergunta de V2, o "já entrou hoje" do envio e a aba Duplicadas leem
   primeiro as Produções do PROMeiro (o SQLite), pelas MESMAS regras com que liam a produção da arte do Teable. O Teable
   fica como reserva, quando a Produção não existe (servidor/trello.mjs e servidor/duplicadas.mjs decidem isso).

   O que a linha do Teable tinha e a Produção guarda:
   - a claquete, o card (card_id), o registro (teable_registro), a entrada (entrada_em), arquivada, os designers, as
     artes e a quantidade, a entrega (entrega_em);
   - o status (as etiquetas do card que o n8n trazia): as etiquetas do card guardadas (etiquetas_trello: a carga grava o
     status da linha; o aviso, as etiquetas do card);
   - entregue: a etapa Entregue (a regra da etapa já junta o entregue e o FINALIZADO); da arquivada, a etapa de antes de
     arquivar, quando a linha do tempo tem;
   - a linha de filme (a coluna filme preenchida): o card de filme do PROMeiro e o filme que veio da linha (não o ligado
     pelo anexo ou pela grade, #324, que o Teable não tinha);
   - o texto, o redator e o editor: os do Roteiro ligado.
   A Produção apagada com o card no Trello (a linha sai do Teable pelo n8n) não conta; nem a apagada pela lixeira das
   Duplicadas, que tira a linha do Teable; a apagada só no PROMeiro conta, como a linha que ficou no Teable (#297). O
   card que não existe mais no Trello (a marca "fora do Trello" de apagado) vai à linha (`cardApagadoNoTrello`): não conta
   nas Duplicadas. Só leitura: nada muda no SQLite. */
import { chaveN8n, mesmaClaquete } from './trello.mjs';
import { claqueteNoPadrao } from '../src/modelo/correcaoDeGrafia.ts';
import { ignorarCard } from '../src/modelo/ignorarCard.ts';
import { textoDoRoteiro } from './artes.mjs';

const lista = (json) => {
  try {
    const v = JSON.parse(json ?? '[]');
    return Array.isArray(v) ? v.map((x) => String(x ?? '').trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
};
const objeto = (json) => {
  try {
    const v = JSON.parse(json ?? 'null');
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
};

/** A Produção que conta como a linha da produção da arte: não apagada com o card no Trello nem com a linha do Teable, e
    não ignorada (#214). */
const CONTA = `(p.apagada IS NULL OR (json_extract(p.apagada, '$.trello') IS NULL AND json_extract(p.apagada, '$.teable') IS NULL))`;

/** "hoje" no dia de Brasília: o começo do dia em UTC (São Paulo sem horário de verão). */
export const comecoDeHojeEmSaoPaulo = (agora = new Date()) => `${new Date(agora.getTime() - 3 * 3_600_000).toISOString().slice(0, 10)}T03:00:00.000Z`;
/** Os 3 meses de antes (o interval '3 months' do Postgres: meses de calendário). */
const mesesAntes = (agora, n) => {
  const d = new Date(agora.getTime());
  d.setUTCMonth(d.getUTCMonth() - n);
  return d.toISOString();
};

/**
 * @param db o SQLite do PROMeiro (as tabelas producoes, eventos e roteiros)
 * @param o.agora () => o instante de agora (os testes param o relógio)
 */
export function criarProducoesLocais(db, { agora = () => new Date() } = {}) {
  const q = {
    total: db.prepare('SELECT COUNT(*) AS n FROM producoes'),
    // a pergunta de V2: as dos últimos 3 meses, a mais nova primeiro (como o ORDER BY data_entrada DESC do Teable)
    recentes: db.prepare(
      `SELECT p.id, p.claquete, p.card_id, p.teable_registro, p.entrada_em, p.etiquetas_trello, p.artes, p.artes_quantidade, p.roteiro_id
       FROM producoes p WHERE p.card_de_filme = 0 AND p.entrada_em >= ? AND ${CONTA} ORDER BY p.entrada_em DESC, p.criada_em DESC LIMIT 5000`,
    ),
    deHoje: db.prepare(`SELECT p.claquete FROM producoes p WHERE p.card_de_filme = 0 AND p.entrada_em >= ? AND ${CONTA}`),
    deHojeComCard: db.prepare(`SELECT p.id, p.claquete, p.card_id FROM producoes p WHERE p.card_de_filme = 0 AND p.entrada_em >= ? AND p.card_id IS NOT NULL AND p.card_id <> '' AND ${CONTA} ORDER BY p.entrada_em, p.criada_em`),
    doPeriodo: db.prepare(
      `SELECT p.* FROM producoes p WHERE p.entrada_em >= ? AND p.card_id IS NOT NULL AND p.card_id <> '' AND ${CONTA} ORDER BY p.entrada_em DESC, p.criada_em DESC`,
    ),
    dosCards: db.prepare(`SELECT p.* FROM producoes p, json_each(?) c WHERE p.card_id = c.value AND ${CONTA}`),
    roteiro: db.prepare('SELECT meta, doc FROM roteiros WHERE id = ?'),
    // a etapa de antes de arquivar (a última "arquivada" da linha do tempo)
    antesDeArquivar: db.prepare("SELECT antes FROM eventos WHERE producao_id = ? AND tipo = 'arquivada' ORDER BY quando DESC LIMIT 1"),
  };

  /** O Roteiro ligado: o texto corrido, o redator e o editor (vazios sem Roteiro ou sem conseguir ler). */
  function doRoteiro(id) {
    const r = id ? q.roteiro.get(id) : null;
    if (!r) return { texto: '', redator: '', editor: '' };
    const meta = objeto(r.meta) ?? {};
    let texto = '';
    try {
      texto = textoDoRoteiro(meta, objeto(r.doc) ?? r.doc);
    } catch {
      texto = '';
    }
    return { texto, redator: String(meta.redator ?? '').trim(), editor: String(meta.editor ?? '').trim() };
  }

  /**
   * A pergunta de V2 (`naProducao` do Teable): a Produção da claquete nos últimos 3 meses, pela chave (a como chegou e a
   * no padrão, #118) e, sem ela, pela claquete comparável; a mais nova primeiro. A primeira que casa decide: sem card,
   * null (como a linha sem card_ID). undefined: nenhuma Produção casa (o Teable responde, de reserva).
   */
  function naProducao(claquete) {
    if (!claquete) return undefined;
    const chaves = [chaveN8n(claquete), chaveN8n(claqueteNoPadrao(String(claquete).trim()))];
    const linhas = q.recentes.all(mesesAntes(agora(), 3)).filter((l) => !ignorarCard({ claquete: l.claquete }));
    const l = linhas.find((x) => chaves.includes(chaveN8n(x.claquete))) ?? linhas.find((x) => mesmaClaquete(x.claquete, claquete));
    if (!l) return undefined;
    if (!l.card_id) return null;
    const artes = lista(l.artes);
    return {
      card: l.card_id,
      url: `https://trello.com/c/${l.card_id}`,
      registro: l.teable_registro ?? null,
      claquete: l.claquete,
      entrada: l.entrada_em ? new Date(l.entrada_em).toISOString() : null,
      status: lista(l.etiquetas_trello),
      artes: Number(l.artes_quantidade) || 0,
      listaDeArtes: artes,
      ...doRoteiro(l.roteiro_id),
      // o link do PDF na produção da arte: o PROMeiro guarda o PDF pelo card (servidor/trello.mjs, pdfDaProducao)
      doc: '',
      producao: l.id,
    };
  }

  /** "Já entrou hoje" (`jaEntrouHoje` do Teable): uma Produção da claquete com a entrada de hoje (Brasília) em diante. */
  const jaEntrouHoje = (claquete) => q.deHoje.all(comecoDeHojeEmSaoPaulo(agora())).some((l) => mesmaClaquete(l.claquete, claquete));

  /**
   * #433: a Produção com card desta claquete que entrou de hoje em diante (a mais antiga): a que o "duplicado" do
   * Trello encontrou. A aprovação liga o roteiro a ela, em vez de fazer nascer outra. @returns { id, card } ou null
   */
  const deHojeComCard = (claquete) => {
    const l = q.deHojeComCard.all(comecoDeHojeEmSaoPaulo(agora())).find((x) => mesmaClaquete(x.claquete, claquete));
    return l ? { id: String(l.id), card: String(l.card_id) } : null;
  };

  /** A Produção como a linha da produção da arte que as Duplicadas leem (src/modelo/duplicadas.ts, LinhaDaProducao). */
  function linhaDa(p) {
    const etapa = p.etapa === 'arquivada' ? (q.antesDeArquivar.get(p.id)?.antes ?? '') : p.etapa;
    return {
      registro: String(p.teable_registro ?? ''),
      card: String(p.card_id ?? '').trim(),
      claquete: String(p.claquete ?? '').trim(),
      praca: String(p.praca ?? '').trim(),
      entrada: p.entrada_em ? new Date(p.entrada_em).toISOString() : null,
      arquivado: !!p.arquivada,
      filme: !!p.card_de_filme || (!!p.filme_id && !p.filme_por),
      status: lista(p.etiquetas_trello),
      designers: lista(p.designers),
      entregue: etapa === 'entregue',
      entrega: p.entrega_em ? new Date(p.entrega_em).toISOString() : null,
      artesQuantidade: p.artes_quantidade ?? null,
      // a última mudança da Produção: apagar confere que ela não mudou desde que a tela abriu (#67)
      modificadoEm: p.atualizada_em ?? null,
      producao: p.id,
      cardApagadoNoTrello: objeto(p.fora_do_trello)?.como === 'apagado',
    };
  }

  /** As Duplicadas (`producaoDoPeriodo` do Teable): as Produções com card que entraram nos últimos `dias` dias. */
  function doPeriodo(dias) {
    const desde = new Date(agora().getTime() - (dias | 0) * 86_400_000).toISOString();
    return q.doPeriodo.all(desde).filter((p) => !ignorarCard({ claquete: p.claquete })).map(linhaDa);
  }

  /** A releitura antes de apagar uma duplicada (`producaoDosCards` do Teable): as Produções destes cards. */
  function dosCards(ids) {
    const cards = [...new Set((ids ?? []).map((id) => String(id ?? '').trim()).filter(Boolean))];
    if (!cards.length) return [];
    return q.dosCards.all(JSON.stringify(cards)).filter((p) => !ignorarCard({ claquete: p.claquete })).map(linhaDa);
  }

  return { vazia: () => Number(q.total.get().n) === 0, naProducao, jaEntrouHoje, deHojeComCard, doPeriodo, dosCards };
}
