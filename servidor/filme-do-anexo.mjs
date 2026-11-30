/*
 * O filme do card de atração da sessão pelo anexo (#283). A equipe liga o card da atração (o do IBMS: Supercine,
 * Sessão de Sábado, S.TARDE…) ao card do filme anexando o card do filme a ele no Trello. O PROMeiro lê esse anexo na
 * leitura do card que o card aberto e a releitura do checklist já fazem (servidor/checklist-do-card.mjs) e guarda o
 * filme da Produção do card do filme como o vínculo da Produção da atração: só o pôster. O card continua da atração, na
 * praça dele; nada vira anexo no PROMeiro e nada é escrito no Trello. O card de filme (o da prévia) não ganha o vínculo
 * de outro card, e o card com cards de filmes diferentes anexados (os vários títulos) fica como está, sem um filme só.
 */
import { filmeSo } from '../src/modelo/filmeDoCard.ts';

/**
 * @param producoes o módulo das Produções (uma, filmeDoCard, ligarOFilme)
 * @param trello () => o módulo do Trello de agora (idDoCard)
 * @returns { ligar(id, anexados) }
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

  /**
   * Liga a Produção ao filme dos cards anexados ao card dela. Nunca lança.
   * @param anexados os cards do Trello anexados (o id ou o shortLink), da leitura do card
   * @returns se o vínculo mudou
   */
  async function ligar(id, anexados) {
    try {
      const p = producoes.uma(id);
      if (!p || p.daPrevia || !anexados?.length) return false;
      const filmes = [];
      for (const anexado of anexados) {
        const card = await idDe(trello(), anexado);
        if (card && card !== p.cardId) filmes.push(producoes.filmeDoCard(card));
      }
      const filme = filmeSo(filmes);
      return filme ? producoes.ligarOFilme(id, filme) : false;
    } catch (e) {
      console.warn(`[filme do anexo] não liguei o filme de ${id}: ${e instanceof Error ? e.message : e}`);
      return false;
    }
  }

  return { ligar };
}
