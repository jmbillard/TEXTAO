/*
 * As Duplicadas das Pendências (#65, #594): as linhas da produção da arte com a mesma claquete, praça e versão, no lugar
 * do relatório "PROMO: CLAQUETES DUPLICADAS" do n8n. Os casos saem só da produção da arte (as Produções do PROMeiro,
 * #355; o Teable de reserva, ARTE_producao lida pelo Postgres): as linhas com card_ID que não são de filme e entraram na
 * janela das Pendências (data_entrada), abertas e arquivadas. A leitura do Teable fica guardada por alguns minutos (a
 * das Produções do PROMeiro, não). Nada é lido do Trello. O agrupamento é o módulo puro src/modelo/duplicadas.ts. O card
 * que não existe mais no Trello (a marca "fora do Trello" de apagado, #297) e o que o PROMeiro apagou
 * (servidor/copia-do-card.mjs) não contam.
 *
 * Os casos que a tela antiga ignorou (#66, saiu no #604) continuam fora: o registro guardou a assinatura do grupo (os
 * ids dos cards), e o caso volta sozinho quando entra card novo no grupo. Ninguém mais ignora nem reabre: as linhas são
 * lidas uma vez (`ignoradosAntes`).
 */
import { duplicadasDaProducao } from '../src/modelo/duplicadas.ts';
import { pracasDaConfiguracao } from '../src/modelo/pracas.ts';
import { ACOES_DA_TELA_ANTIGA, criarTabelaDoRegistro } from './copia-do-card.mjs';
import { JANELA_EM_DIAS } from './passos-das-pendencias.mjs';

const DIA = 86_400_000;

/**
 * Os casos que a tela antiga deixou ignorados, lidos uma vez: a última ação de ignorar ou reabrir de cada caso.
 * @returns (caso: { id, cards }) => o caso continua ignorado (a última ação dele é ignorar e nenhum card de agora ficou
 *   fora da assinatura)
 */
export function ignoradosAntes(db) {
  criarTabelaDoRegistro(db);
  const ultimas = db
    .prepare(
      `SELECT caso, acao, cards FROM duplicadas_registro r WHERE id = (
         SELECT MAX(id) FROM duplicadas_registro x WHERE x.caso = r.caso AND x.acao IN (${ACOES_DA_TELA_ANTIGA.map((a) => `'${a}'`).join(', ')}))`,
    )
    .all();
  const assinaturas = new Map(ultimas.filter((l) => l.acao === 'ignorar').map((l) => [l.caso, new Set(JSON.parse(l.cards))]));
  return (caso) => {
    const assinatura = assinaturas.get(caso.id);
    return !!assinatura && caso.cards.every((id) => assinatura.has(id));
  };
}

/**
 * @param deps.trello o cliente da produção da arte (`temProducao`, `producaoDoPeriodo`; `config.pracas`)
 * @param deps.local as Produções do PROMeiro como linhas da produção (servidor/producoes-locais.mjs)
 * @param deps.ignoradoAntes (caso) => a tela antiga ignorou o caso (o `ignoradosAntes`)
 * @param deps.apagados () => os cards que o PROMeiro apagou no Trello
 * @param deps.guardarMs por quanto tempo a leitura do Teable vale (5 min)
 * @returns { ligado, casosPendentes }
 */
export function criarDuplicadasDasPendencias({ trello, local = null, ignoradoAntes = () => false, apagados = () => new Set(), guardarMs = 5 * 60_000 }) {
  // a aba precisa só da produção da arte
  const ligado = !!(trello?.temProducao && trello.producaoDoPeriodo);
  const pracas = trello?.config?.pracas ?? pracasDaConfiguracao();
  /** #355: as Produções do PROMeiro respondem quando há alguma (os mesmos critérios); o Teable só de reserva. */
  const doPROMeiro = () => !!local && !local.vazia();

  /** a leitura do Teable guardada ({ em, linhas }) ou a promessa da leitura em curso */
  let guardada = null;
  function producao() {
    // as Produções do PROMeiro são o SQLite: lidas sempre, para o apagar e a marca "fora do Trello" valerem na hora
    if (doPROMeiro()) return local.doPeriodo(JANELA_EM_DIAS);
    if (guardada && (guardada.then || Date.now() - guardada.em < guardarMs)) return guardada.then ? guardada : guardada.linhas;
    const lendo = trello.producaoDoPeriodo(JANELA_EM_DIAS).then(
      (linhas) => ((guardada = { em: Date.now(), linhas: linhas ?? [] }), guardada.linhas),
      (erro) => ((guardada = null), Promise.reject(erro)),
    );
    guardada = lendo;
    return lendo;
  }

  /**
   * Os casos pendentes da janela: os não ignorados, cada um com as linhas dos cards, do que entrou primeiro ao mais novo.
   * @returns [{ id, praca, linhas }]
   */
  async function casosPendentes() {
    if (!ligado) return [];
    const todas = await producao();
    // o card que o PROMeiro apagou não conta, mesmo antes de o n8n tirar a linha da produção
    const fora = apagados();
    const linhas = fora.size ? todas.filter((l) => !fora.has(l.card)) : todas;
    const casos = duplicadasDaProducao(linhas, { desde: Date.now() - JANELA_EM_DIAS * DIA, pracas });
    return casos.filter((k) => !ignoradoAntes(k)).map((k) => ({ id: k.id, praca: k.praca, linhas: k.linhas }));
  }

  return { ligado, casosPendentes };
}
