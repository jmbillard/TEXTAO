/*
 * A mudança de arte (#337, #338): a arte é um dado só. O texto de uma arte vivia em vários lugares (a marca no texto da
 * cópia da fila, a Produção, o checklist do card no Trello, a coluna das artes do Teable) que deixavam de conversar
 * depois do card. Agora toda mudança de arte passa por esta operação, de onde quer que venha:
 *
 * - `deOnde`: 'roteiro' (o texto da cópia da fila mudado na revisão), 'lista' (a lista das artes, da revisão ou do card:
 *   o #339) ou 'trello' (o checklist do card: a leitura de servidor/checklist-do-card.mjs);
 * - `quem`: { email, nome } de quem mudou (null quando a fonte não diz);
 * - `tipo`: 'alteracao' ou 'acerto' (o #341 pergunta na hora); null por enquanto;
 * - `quando`: a hora da mudança, que decide quando o card e o texto discordam (vence quem mudou por último, a regra de
 *   src/modelo/checklistDoCard.ts, mudancasDoTexto);
 * - o antes e o depois de cada arte (`renomear`, `incluir`), o que o card venceu (`mantidas`) e o que saiu do texto
 *   (`sairam`, que espera a confirmação).
 *
 * O PROMeiro é o dono: primeiro a Produção e a linha do tempo, numa transação (servidor/producoes.mjs, mudancaDeArte);
 * depois o espelho no Trello (só o nome do item no checklist, e o item novo, como já era: nada novo no fluxo) quando a
 * mudança não veio de lá; e por fim a coluna das artes e a quantidade na linha do card na produção da arte do Teable. O
 * Trello ou o Teable que falha não desfaz nada: fica no log e no `avisos` da resposta.
 *
 * A mudança que vem da lista reescreve antes a marca no texto (#339: renomearNaLista, em servidor/app.mjs, com a regra
 * de src/modelo/marcaNoTexto.ts e a da sala em servidor/doc-da-sala.mjs). Fica para os próximos: a do Trello (#340) e o
 * tipo perguntado na hora, com o riscado e o grifado na revisão (#341).
 */
import { chaveDeArte } from '../src/modelo/diferencas.ts';

/**
 * @param producoes o módulo das Produções (servidor/producoes.mjs)
 * @param trello () => o módulo do Trello de agora (itensDoCard, renomearItemDoCard, incluirItemNoCard, config)
 * @param artesNoTeable (cardId, { artes, quantidade }) => '' gravou, 'fora' (o card sem linha na produção da arte) ou o
 *   motivo de não ter gravado; lança quando o Teable recusa. Sem ela, o Teable fica de fora
 * @returns { aplicar(id, pedido, opcoes), noTeable(id) }
 */
export function criarMudancaDeArte({ producoes, trello, artesNoTeable = null }) {
  /**
   * A mudança de arte, em todo lugar. Nunca lança pelo Trello ou pelo Teable (o PROMeiro já gravou).
   * @param pedido o de producoes.mudancaDeArte: { deOnde, quem, tipo, quando, renomear, incluir, mantidas, sairam }
   * @param opcoes.textoVisto as artes do texto de agora (do roteiro)
   * @returns { renomear, incluir, avisos }
   */
  async function aplicar(id, pedido, opcoes = {}) {
    const feito = producoes.mudancaDeArte(id, pedido, opcoes);
    const avisos = [];
    if (!feito.renomear.length && !feito.incluir.length) return { ...feito, avisos };
    if (pedido.deOnde !== 'trello') await noTrello(id, feito, avisos);
    await noTeable(id, avisos);
    return { ...feito, avisos };
  }

  /**
   * O espelho no checklist do card: o item renomeado e o item novo. O checklist visto acompanha o que o próprio PROMeiro
   * escreveu: a leitura seguinte não toma isso por mudança do Trello, e a mudança do Trello depois dela acha a arte pelo
   * nome novo.
   */
  async function noTrello(id, { renomear, incluir }, avisos) {
    const t = trello();
    const p = producoes.uma(id);
    if (!p?.cardId || !t?.itensDoCard || !t.config?.chave || !t.config?.token) return;
    const k = chaveDeArte;
    try {
      const itens = await t.itensDoCard(p.cardId);
      const visto = producoes.checklistVisto(id);
      for (const r of renomear) {
        const item = itens.find((i) => k(i.nome) === k(r.antes));
        if (!item || !t.renomearItemDoCard) continue;
        await t.renomearItemDoCard(p.cardId, item.id, r.depois);
        item.nome = r.depois;
        const v = visto?.itens.find((i) => i.id === item.id);
        if (v) v.nome = r.depois;
      }
      for (const a of incluir) {
        if (itens.some((i) => k(i.nome) === k(a)) || !t.incluirItemNoCard) continue;
        const posto = await t.incluirItemNoCard(p.cardId, itens[0]?.lista ?? null, a);
        if (visto && posto?.id) visto.itens.push({ id: String(posto.id), nome: a, feito: false });
      }
      if (visto) producoes.guardarChecklistVisto(id, visto);
    } catch (e) {
      const motivo = e instanceof Error ? e.message : String(e);
      avisos.push(`A arte mudou só no PROMeiro: o Trello recusou (${motivo}).`);
      console.warn(`[arte] a mudança de arte de ${id} não foi ao Trello: ${motivo}`);
    }
  }

  /** A coluna das artes e a quantidade na linha do card na produção da arte do Teable. */
  async function noTeable(id, avisos = []) {
    const daqui = producoes.artesParaOTeable(id);
    if (!daqui || !artesNoTeable) return avisos;
    try {
      const r = await artesNoTeable(daqui.cardId, { artes: daqui.artes, quantidade: daqui.quantidade });
      if (!r) producoes.teableAcompanhou(id, daqui.artes);
      else if (r !== 'fora') console.warn(`[arte] as artes de ${id} não foram ao Teable: ${r}`);
    } catch (e) {
      const motivo = e instanceof Error ? e.message : String(e);
      avisos.push(`As artes mudaram só no PROMeiro: o Teable recusou (${motivo}).`);
      console.warn(`[arte] as artes de ${id} não foram ao Teable: ${motivo}`);
    }
    return avisos;
  }

  return { aplicar, noTeable };
}
