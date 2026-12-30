/*
 * O filme do card de atração da sessão pelo anexo (#283). A equipe liga o card da atração (o do IBMS: Supercine,
 * Sessão de Sábado, S.TARDE…) ao card do filme anexando o card do filme a ele no Trello. O PROMeiro lê esse anexo na
 * leitura do card que o card aberto e a releitura do checklist já fazem (servidor/checklist-do-card.mjs) e guarda o
 * filme da Produção do card do filme como o vínculo da Produção da atração: só o pôster. O card continua da atração, na
 * praça dele; nada vira anexo no PROMeiro e nada é escrito no Trello. O card de filme (o da prévia) não ganha o vínculo
 * de outro card, e o card com cards de filmes diferentes anexados (os vários títulos) fica como está, sem um filme só.
 *
 * #324: com o aviso do Trello como única fonte, o filme que o n8n gravava na linha do Teable (a grade do IBMS) é ligado
 * aqui, pela grade que o PROMeiro já lê (as exibições da sessão no dia), quando o card novo chega ou muda de nome: a
 * mesma regra (um filme só; sem ambiguidade). O anexo manda: o filme do anexo não é trocado pela grade. Tirado o anexo do
 * card do filme, o pôster sai (a grade não é consultada de novo).
 */
import { filmeDaGrade, filmeSo } from '../src/modelo/filmeDoCard.ts';
import { exibicaoPelaClaquete } from '../src/modelo/vocabularios.ts';
import { diaNoAr } from './api-das-producoes.mjs';

/**
 * @param producoes o módulo das Produções (uma, filmeDoCard, ligarOFilme, desligarOFilme, roteiroDe)
 * @param trello () => o módulo do Trello de agora (idDoCard, cardComItens, exibicoesDoDia, atracaoDaClaquete)
 * @returns { ligar(id, anexados), anexoTirado(id, tirados), pelaGrade(id) }
 */
export function criarFilmeDoAnexo({ producoes, trello }) {
  // o shortLink do anexo → o id do card (não muda): lido no Trello uma vez só
  const ids = new Map();

  async function idDe(t, anexado) {
    if (/^[0-9a-f]{24}$/i.test(anexado)) return anexado;
    if (!ids.has(anexado)) {
      if (!t?.idDoCard) return null;
      const id = await t.idDoCard(anexado);
      if (ids.size >= 2000) ids.delete(ids.keys().next().value);
      ids.set(anexado, id);
    }
    return ids.get(anexado);
  }

  /** Os filmes das Produções dos cards anexados ao card da Produção `p` (o próprio card fica de fora). */
  async function filmesDosAnexados(p, anexados) {
    const filmes = [];
    for (const anexado of anexados) {
      const card = await idDe(trello(), anexado);
      if (card && card !== p.cardId) filmes.push(producoes.filmeDoCard(card));
    }
    return filmes;
  }

  /**
   * Liga a Produção ao filme dos cards anexados ao card dela. Nunca lança.
   * @param anexados os cards do Trello anexados (o id ou o shortLink), da leitura do card
   * @returns se o vínculo mudou
   */
  async function ligar(id, anexados) {
    try {
      const p = producoes.uma(id);
      if (!p || p.daPrevia || !anexados?.length) return false;
      const filme = filmeSo(await filmesDosAnexados(p, anexados));
      return filme ? producoes.ligarOFilme(id, filme, 'anexo') : false;
    } catch (e) {
      console.warn(`[filme do anexo] não liguei o filme de ${id}: ${e instanceof Error ? e.message : e}`);
      return false;
    }
  }

  /**
   * Um anexo saiu do card (#324): os anexos são relidos. Ainda com o card do filme anexado, ele vale; sem ele, o filme
   * do anexo sai (o pôster também). O filme da grade fica; o de antes (sem a origem guardada) só sai quando o anexo
   * tirado era um card do Trello. Nunca lança.
   * @param tirados os cards do Trello que o anexo tirado dizia (vazio: um arquivo, ou o aviso não disse)
   * @returns se o vínculo mudou
   */
  async function anexoTirado(id, tirados = []) {
    try {
      const p = producoes.uma(id);
      const t = trello();
      if (!p?.cardId || p.daPrevia || !t?.cardComItens) return false;
      const lido = await t.cardComItens(p.cardId);
      if (lido.fora) return false;
      if (lido.anexados?.length && (await ligar(id, lido.anexados))) return true;
      const agora = producoes.uma(id);
      // #441: o filme escolhido à mão no card não vem de anexo: fica
      if (!agora?.filmeId || agora.filmePor === 'grade' || agora.filmePor === 'mao') return false;
      if (agora.filmePor !== 'anexo' && !tirados.length) return false;
      // o filme ainda vem de um card anexado: fica
      if (agora.filmePor === 'anexo' && lido.anexados?.length && (await filmesDosAnexados(p, lido.anexados)).some((f) => f?.id === agora.filmeId)) return false;
      return producoes.desligarOFilme(id);
    } catch (e) {
      console.warn(`[filme do anexo] não reli os anexos de ${id}: ${e instanceof Error ? e.message : e}`);
      return false;
    }
  }

  /**
   * O filme pela grade (#324): a atração do card (a escolhida, a do Roteiro, a da claquete; #648) e o dia (o da claquete; sem
   * ele, o do Roteiro ou a exibição) nas exibições do dia; um filme só liga. O ano da claquete é o da exibição gravada
   * no mesmo dia e mês; sem ela, conta de hoje. O filme do anexo e o escolhido à mão no card (#441) mandam; o da grade
   * que deixou de valer (o nome mudou para outro dia, a grade ambígua) sai. Nunca lança.
   * @returns se o vínculo mudou
   */
  async function pelaGrade(id, hoje = new Date()) {
    try {
      const p = producoes.uma(id);
      const t = trello();
      // #441: o filme escolhido à mão no card também manda sobre a grade
      if (!p || p.daPrevia || p.filmePor === 'anexo' || p.filmePor === 'mao' || !t?.exibicoesDoDia) return false;
      const meta = producoes.roteiroDe?.(id)?.meta ?? {};
      const gravada = diaNoAr(p.exibicaoEm) ?? '';
      const dia = exibicaoPelaClaquete(String(p.claquete ?? ''), gravada, hoje) || String(meta.dataExibicao ?? '').slice(0, 10) || gravada;
      // a escolhida vazia é a atração desligada, e vale
      const atracao = String(p.atracao ?? (String(meta.programa ?? '').trim() || (await t.atracaoDaClaquete?.(String(p.claquete ?? ''))) || '')).trim();
      if (!dia || !atracao) return false;
      const exibicoes = await t.exibicoesDoDia(dia);
      if (!exibicoes) return false;
      const filme = filmeDaGrade(exibicoes, { atracao, dia });
      if (filme) return producoes.ligarOFilme(id, filme, 'grade');
      return p.filmePor === 'grade' ? producoes.desligarOFilme(id) : false;
    } catch (e) {
      console.warn(`[filme da grade] não liguei o filme de ${id}: ${e instanceof Error ? e.message : e}`);
      return false;
    }
  }

  return { ligar, anexoTirado, pelaGrade };
}
