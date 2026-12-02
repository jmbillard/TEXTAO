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
 * A mudança que vem do Trello ou do card (#340) também reescreve a marca da arte no texto do roteiro (a cópia da fila,
 * pela sala ao vivo quando a revisão está aberta: `reescreverNoRoteiro`, de servidor/app.mjs), e a arte fica marcada
 * como "mudou no Trello" (ou "no card") até alguém abrir o roteiro.
 *
 * O renomear da lista (#339, a rota /api/producoes/renomear-arte) é a mudança da lista: o texto muda por aqui.
 *
 * Fica para o próximo: o tipo perguntado na hora (#341). O riscado da revisão (o nome de antes riscado ao lado do novo)
 * é a decoração do texto (src/editor/artesMudadas.ts, #371).
 */
import { chaveDeArte } from '../src/modelo/diferencas.ts';
import { casarPeloTexto } from '../src/modelo/checklistDoCard.ts';
import { irmaosRenomeados, mesmaArteNoTexto } from '../src/modelo/arteNoTexto.ts';
import { itensDoTexto } from './artes.mjs';

/**
 * @param producoes o módulo das Produções (servidor/producoes.mjs)
 * @param trello () => o módulo do Trello de agora (itensDoCard, renomearItemDoCard, incluirItemNoCard, config)
 * @param artesNoTeable (cardId, { artes, quantidade }) => '' gravou, 'fora' (o card sem linha na produção da arte) ou o
 *   motivo de não ter gravado; lança quando o Teable recusa. Sem ela, o Teable fica de fora
 * @param reescreverNoRoteiro (roteiroId, renomear, { quem, deOnde, daRevisao }) => { reescritas, doc, meta }: a marca reescrita no
 *   texto do roteiro (a sala aberta, a guardada e o JSON), com a versão no histórico. Sem ela, o texto fica como está
 * @returns { aplicar(id, pedido, opcoes), noTexto(id, renomear, o), noTeable(id), irmaosDoTrello(id, renomear, o),
 *   nomesDoCardNoHerdado(id) }
 */
export function criarMudancaDeArte({ producoes, trello, artesNoTeable = null, reescreverNoRoteiro = null }) {
  /**
   * A mudança de arte, em todo lugar. Nunca lança pelo Trello ou pelo Teable (o PROMeiro já gravou).
   * @param pedido o de producoes.mudancaDeArte: { deOnde, quem, tipo, quando, renomear, incluir, mantidas, sairam }
   * @param opcoes.textoVisto as artes do texto de agora (do roteiro)
   * @param opcoes.reescrever false: a mudança da lista que não reescreve o texto (o "qual arte é esta?", que já é o nome
   *   do texto, e o desfazer dele)
   * @param opcoes.marcar false: sem a marca "mudou" (nem o riscado)
   * @param opcoes.daRevisao true (#371): a mudança veio da lista da própria revisão (o histórico e a sugestão dizem isso;
   *   #377: ela deixa o riscado guardado para todos, deOnde 'revisao', não a marca "mudou no card")
   * @param opcoes.desfazer true (#377): o desfazer da lista, que volta ao nome que o texto já tinha: tira a marca e o
   *   riscado da arte, sem marca nova
   * @param opcoes.aoTrello true: o espelho no checklist mesmo na mudança que veio do Trello (os irmãos do item, #364)
   * @returns { renomear, incluir, avisos, noTexto: { feitas, achadas } | null }
   */
  async function aplicar(id, pedido, opcoes = {}) {
    // #364: na lista, o item de uma arte de vários tipos renomeado leva os irmãos junto
    if (pedido.deOnde === 'lista' && pedido.renomear?.length) {
      const p = producoes.uma(id);
      if (p) pedido = { ...pedido, renomear: [...pedido.renomear, ...irmaosRenomeados(p.artes, pedido.renomear)] };
    }
    const feito = producoes.mudancaDeArte(id, pedido, opcoes);
    const avisos = [];
    if (!feito.renomear.length && !feito.incluir.length) return { ...feito, avisos, noTexto: null };
    if (pedido.deOnde !== 'trello' || opcoes.aoTrello) await noTrello(id, feito, avisos);
    // #340: a mudança do card (a lista) reescreve o roteiro; a do Trello vem pela leitura do checklist (noTexto)
    let texto = null;
    if (pedido.deOnde === 'lista' && opcoes.reescrever !== false) {
      texto = reescreverOTexto(id, feito.renomear.map((r) => ({ ...r, quem: pedido.quem?.nome ?? null, quando: pedido.quando })), { deOnde: 'lista', quem: pedido.quem, marcar: opcoes.marcar !== false, daRevisao: opcoes.daRevisao === true, desfazer: opcoes.desfazer === true });
      // #364: o fogo da arte do card sem roteiro (guardado na Produção) acompanha o nome novo
      for (const r of feito.renomear) producoes.fogoComONome?.(id, r.antes, r.depois);
    }
    await noTeable(id, avisos);
    return { ...feito, avisos, noTexto: texto };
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

  /**
   * A mudança de arte do Trello ou do card no texto do roteiro (#340): a arte renomeada (já na Produção) é achada no
   * texto pelas artes da última leitura dele (o mesmo nome, o nome que ela já teve no card ou a mais parecida, a regra de
   * `casarPeloTexto`), e a marca dela no texto ganha o nome novo. O texto reescrito vira o visto (a releitura não toma
   * isso por mudança do roteiro), e a arte fica marcada como mudada até alguém abrir o roteiro. Nunca lança.
   * @param renomear [{ antes, depois, quem (o nome), quando }] como a Produção já ficou
   * @param o.deOnde 'trello' ou 'lista'; o.quem { email, nome } de quem mudou, para o histórico do roteiro
   * @returns os renomeios que reescreveram o texto
   */
  function noTexto(id, renomear, o = {}) {
    return reescreverOTexto(id, renomear, o).feitas;
  }

  /**
   * O `noTexto`, com quantas artes foram achadas no texto (#364: a arte que só está no card avisa).
   * @param o.marcar false: sem a marca "mudou"
   * @param o.daRevisao true: a lista da própria revisão (o riscado guardado, deOnde 'revisao', #377)
   * @param o.desfazer true: o desfazer da lista (tira a marca e o riscado, #377)
   * @returns { feitas, achadas } (achadas: as que estão no texto, reescritas ou já com o nome novo)
   */
  function reescreverOTexto(id, renomear, { deOnde, quem = null, marcar = true, daRevisao = false, desfazer = false } = {}) {
    const nada = { feitas: [], achadas: 0 };
    // #377: o desfazer tira a marca (e o riscado) mesmo quando o texto já diz o nome
    if (desfazer && marcar) producoes.marcarArtesMudadas(id, renomear.map((r) => ({ arte: r.depois, antes: r.antes })), { desfazer: true });
    try {
      const p = producoes.uma(id);
      // #364: a V2 que espera a revisão (o "herdado") também é reescrita
      const texto = producoes.textoDe(id, { comHerdado: true });
      if (!p?.roteiroId || !texto || !reescreverNoRoteiro || !renomear.length) return nada;
      // #339: o texto que ainda não foi lido (sem o visto) vale como está agora; o herdado, como está (o visto é o da
      // versão de antes)
      const visto = (!texto.herdado && texto.visto) || itensDoTexto(texto.meta, texto.doc);
      const k = chaveDeArte;
      const nomes = producoes.nomesDasArtes(id);
      const { doCard } = casarPeloTexto(visto, p.artes, nomes.antigos);
      let achadas = 0;
      const pares = renomear.flatMap((r) => {
        let j = doCard.findIndex((a) => a !== null && k(a) === k(r.depois));
        // #339: o texto que ainda diz o nome de antes, igual (o desfazer da lista, o nome novo sem nada parecido)
        if (j < 0) j = visto.findIndex((t) => k(t) === k(r.antes));
        if (j < 0) return [];
        achadas++;
        if (k(visto[j]) === k(r.depois)) return [];
        return [{ antes: visto[j], depois: r.depois, de: r }];
      });
      if (!pares.length) return { feitas: [], achadas };
      const quemNoHistorico = quem ?? (pares[0].de.quem ? { email: '', nome: pares[0].de.quem } : null);
      const r = reescreverNoRoteiro(p.roteiroId, pares.map(({ antes, depois }) => ({ antes, depois })), { quem: quemNoHistorico, deOnde, daRevisao });
      if (!r?.reescritas?.length) return { feitas: [], achadas };
      // #364: os irmãos ("HOJE (RDP)", "HOJE (CRT)") são a mesma arte no texto: a reescrita de um vale para todos
      const feitas = pares.filter((x) => r.reescritas.some((y) => (y.antes === x.antes && y.depois === x.depois) || mesmaArteNoTexto(x, y)));
      if (texto.herdado) producoes.textoVistoRenomeado?.(id, feitas.map(({ antes, depois }) => ({ antes, depois })));
      else producoes.textoVistoReescrito(id, itensDoTexto(r.meta, r.doc));
      if (marcar && !desfazer) producoes.marcarArtesMudadas(id, feitas.map(({ de }) => ({ arte: de.depois, antes: de.antes, deOnde: daRevisao ? 'revisao' : deOnde, quem: de.quem ?? null, quando: de.quando ?? new Date().toISOString() })));
      return { feitas: feitas.map(({ de }) => de), achadas };
    } catch (e) {
      console.warn(`[arte] a mudança de arte de ${id} não foi ao texto do roteiro: ${e instanceof Error ? e.message : e}`);
      return nada;
    }
  }

  /**
   * A versão nova subida por arquivo (#367, o `herdarDe`, sem escrito): o texto dela que ainda diz o nome de antes de uma
   * arte corrigida no Trello ou na lista do card (#369) recebe o nome do card, com a marca "mudou" (a revisão confere),
   * como a V2 que espera a revisão (#364). A arte com outro nome no texto novo fica como está. Nunca lança.
   * @returns os renomeios que reescreveram o texto
   */
  function nomesDoCardNoHerdado(id) {
    try {
      const texto = producoes.textoDe(id, { comHerdado: true });
      if (!texto?.herdado) return [];
      const k = chaveDeArte;
      const itens = itensDoTexto(texto.meta, texto.doc);
      const renomear = [];
      for (const r of producoes.renomeadasNoCard?.(id) ?? []) {
        if (!itens.some((t) => k(t) === k(r.antes)) || itens.some((t) => k(t) === k(r.depois))) continue;
        if (!renomear.some((x) => k(x.antes) === k(r.antes))) renomear.push(r);
      }
      // de onde veio cada um: o histórico e a marca dizem "no Trello" ou "no card"
      return ['trello', 'lista'].flatMap((deOnde) => {
        const daqui = renomear.filter((r) => r.deOnde === deOnde);
        return daqui.length ? reescreverOTexto(id, daqui, { deOnde }).feitas : [];
      });
    } catch (e) {
      console.warn(`[arte] os nomes do card não foram à versão nova de ${id}: ${e instanceof Error ? e.message : e}`);
      return [];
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

  return { aplicar, noTexto, noTeable, irmaosDoTrello, nomesDoCardNoHerdado };
}
