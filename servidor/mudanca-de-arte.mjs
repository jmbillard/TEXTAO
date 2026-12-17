/*
 * A mudança de arte (#337, #338): toda mudança nas artes de um card passa por esta operação, de onde quer que venha:
 *
 * - `deOnde`: 'roteiro' (a descida do texto do roteiro para o card: a revisão, a V2 ou a letra), 'lista' (a lista das
 *   artes, da revisão ou do card: o #339) ou 'trello' (o checklist do card: a leitura de servidor/checklist-do-card.mjs);
 * - `quem`: { email, nome } de quem mudou (null quando a fonte não diz);
 * - `tipo`: 'alteracao' ou 'acerto' (o #341 pergunta na hora); null por enquanto;
 * - `quando`: a hora da mudança;
 * - o antes e o depois de cada arte (`renomear`, `incluir`, `apagar`) e, na descida do roteiro (#487), a mexida que o
 *   roteiro mudou (`mantidas`), a feita que saiu (`sairam`), o vínculo de cada arte com o roteiro (`vinculos`) e, na
 *   arte dividida, a ordem das artes do card (`ordem`: os pedaços no lugar dela, também no checklist do Trello).
 *
 * O card tem a própria cópia das artes (#487, ADR 0014): **nada volta ao roteiro**. A mudança da lista e do Trello muda
 * só a cópia; o que muda no roteiro desce para ela pela regra de cada arte (src/modelo/checklistDoCard.ts,
 * mudancasDoTexto). O PROMeiro é o dono: primeiro a Produção e a linha do tempo, numa transação (servidor/producoes.mjs,
 * mudancaDeArte); depois o espelho no Trello (o nome do item no checklist, o item novo e o que saiu) quando a mudança não
 * veio de lá; e por fim a coluna das artes e a quantidade na linha do card na produção da arte do Teable. O Trello ou o
 * Teable que falha não desfaz nada: fica no log e no `avisos` da resposta.
 */
import { chaveDeArte } from '../src/modelo/diferencas.ts';
import { irmaosRenomeados, renomeioNoTexto } from '../src/modelo/arteNoTexto.ts';
import { origemDaArte } from '../src/modelo/copiaDasArtes.ts';

/**
 * @param producoes o módulo das Produções (servidor/producoes.mjs)
 * @param trello () => o módulo do Trello de agora (itensDoCard, renomearItemDoCard, incluirItemNoCard, apagarItemDoCard,
 *   posicionarItemDoCard, config)
 * @param artesNoTeable (cardId, { artes, quantidade }) => '' gravou, 'fora' (o card sem linha na produção da arte) ou o
 *   motivo de não ter gravado; lança quando o Teable recusa. Sem ela, o Teable fica de fora
 * @param marcasNoRoteiro (roteiroId, chave de antes, chave de depois) => o fogo e o uso de IA que a meta do Roteiro
 *   guarda pela chave de antes passam para a de depois (síncrono). Sem ela, a meta do Roteiro fica como está
 * @param notas as notas das alterações (servidor/notas-das-alteracoes.mjs: renomear). Sem elas, as notas ficam
 * @returns { aplicar(id, pedido, opcoes), noTeable(id), irmaosDoTrello(id, renomear, o) }
 */
export function criarMudancaDeArte({ producoes, trello, artesNoTeable = null, marcasNoRoteiro = null, notas = null }) {
  /**
   * A mudança de arte, em todo lugar menos no roteiro. Nunca lança pelo Trello ou pelo Teable (o PROMeiro já gravou).
   * @param pedido o de producoes.mudancaDeArte: { deOnde, quem, tipo, quando, renomear, incluir, apagar, mantidas,
   *   sairam, vinculos, versao, ordem }
   * @param opcoes.textoVisto as artes do texto de agora (do roteiro)
   * @param opcoes.aoTrello true: o espelho no checklist mesmo na mudança que veio do Trello (os irmãos do item, #364)
   * @returns { renomear, incluir, apagar, avisos }
   */
  async function aplicar(id, pedido, opcoes = {}) {
    // #364: na lista, o item de uma arte de vários tipos renomeado leva os irmãos junto
    if (pedido.deOnde === 'lista' && pedido.renomear?.length) {
      const p = producoes.uma(id);
      if (p) pedido = { ...pedido, renomear: [...pedido.renomear, ...irmaosRenomeados(p.artes, pedido.renomear)] };
    }
    const levam = pedido.deOnde === 'lista' ? semOrigem(id, pedido.renomear ?? []) : [];
    const feito = producoes.mudancaDeArte(id, pedido, opcoes);
    // antes do primeiro await: o pedido seguinte (o desfazer, a segunda edição) já acha as marcas no nome novo
    for (const r of levam) comONome(id, r);
    const avisos = [];
    if (!feito.renomear.length && !feito.incluir.length && !feito.apagar?.length && !feito.ordem) return { ...feito, avisos };
    if (pedido.deOnde !== 'trello' || opcoes.aoTrello) await noTrello(id, feito, avisos);
    await noTeable(id, avisos);
    return { ...feito, avisos };
  }

  /**
   * Os renomeios da lista que levam as marcas (#364, #605): o item sem vínculo com o roteiro (a arte de fora do texto, a
   * alteração, o card sem roteiro). O que tem vínculo fica com o fogo e a IA do nome de origem (fogoDasArtes).
   */
  function semOrigem(id, renomear) {
    const origens = producoes.origensDasArtes?.(id) ?? {};
    return renomear.filter((r) => origemDaArte([r.antes], origens) === undefined);
  }

  /**
   * O fogo, o uso de IA e as notas do item renomeado na lista vão para o nome novo, com ou sem Roteiro: as marcas
   * guardadas na Produção, as da meta do Roteiro e as notas da alteração. O nome de antes fica sem marca.
   */
  function comONome(id, { antes, depois }) {
    producoes.fogoComONome?.(id, antes, depois);
    const roteiroId = producoes.uma(id)?.roteiroId;
    // os irmãos de vários tipos guardam as marcas pelo nome sem o tipo (o da linha da arte)
    const linha = renomeioNoTexto({ antes: String(antes), depois: String(depois) });
    const [ka, kd] = [chaveDeArte(linha.antes), chaveDeArte(linha.depois)];
    if (roteiroId && ka && kd && ka !== kd) marcasNoRoteiro?.(roteiroId, ka, kd);
    notas?.renomear(id, antes, depois);
  }

  /**
   * Os irmãos dos itens renomeados no Trello (#364): a arte de vários tipos muda junto no card e no checklist (o espelho
   * no Trello), com quem e quando a mudança do Trello. @returns os renomeios dos irmãos
   */
  async function irmaosDoTrello(id, renomear, { quem = null, quando } = {}) {
    const p = producoes.uma(id);
    const extras = p ? irmaosRenomeados(p.artes, renomear) : [];
    if (!extras.length) return [];
    const feito = await aplicar(id, { deOnde: 'trello', quem, quando, renomear: extras }, { aoTrello: true });
    return feito.renomear ?? [];
  }

  /**
   * O espelho no checklist do card: o item renomeado e o item novo. O checklist visto acompanha o que o próprio PROMeiro
   * escreveu: a leitura seguinte não toma isso por mudança do Trello, e a mudança do Trello depois dela acha a arte pelo
   * nome novo.
   */
  async function noTrello(id, { renomear, incluir, apagar = [], ordem = null }, avisos) {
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
      // #487: a arte não feita que saiu do roteiro sai do checklist
      for (const a of apagar) {
        const item = itens.find((i) => k(i.nome) === k(a));
        if (!item || !t.apagarItemDoCard) continue;
        await t.apagarItemDoCard(item.lista, item.id);
        if (visto) visto.itens = visto.itens.filter((i) => i.id !== item.id);
      }
      if (ordem && t.posicionarItemDoCard) await naOrdem(p.cardId, ordem, await t.itensDoCard(p.cardId), t);
      if (visto) producoes.guardarChecklistVisto(id, visto);
    } catch (e) {
      const motivo = e instanceof Error ? e.message : String(e);
      avisos.push(`A arte mudou só no PROMeiro: o Trello recusou (${motivo}).`);
      console.warn(`[arte] a mudança de arte de ${id} não foi ao Trello: ${motivo}`);
    }
  }

  /**
   * Os itens do checklist na ordem pedida (a arte dividida: os pedaços no lugar dela): só muda a posição de quem está
   * fora dela, cada um logo depois do anterior.
   */
  async function naOrdem(card, ordem, itens, t) {
    const k = chaveDeArte;
    let anterior = 0;
    for (const nome of ordem) {
      const item = itens.find((i) => k(i.nome) === k(nome));
      if (!item) continue;
      if (Number(item.pos) > anterior) {
        anterior = Number(item.pos);
        continue;
      }
      anterior += 1;
      await t.posicionarItemDoCard(card, item.id, anterior);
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

  return { aplicar, noTeable, irmaosDoTrello };
}
