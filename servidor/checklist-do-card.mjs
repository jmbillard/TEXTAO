/*
 * As artes da Produção seguem o checklist do card no Trello (#255): o nome e a marca de cada item. Antes, nada lia o
 * checklist: os nomes vinham da coluna de artes da produção da arte (o que o envio escreveu, o texto do roteiro) e as
 * marcas só do que o PROMeiro, o Padeiro ou o aviso do Trello (desligado por padrão) anotavam. O card corrigido e
 * marcado no Trello ("JON SECADA", 100%) aparecia no PROMeiro como "ON SECADA", 0 de 2.
 *
 * A leitura é a do checklist do card (a mesma de `itensDoCard`, que o card aberto já fazia antes de mudar uma arte):
 * ao abrir o card (no máximo uma vez a cada MEMO_MS por Produção) e numa releitura periódica das Produções abertas
 * (e das entregues há pouco), uma de cada vez. Nada é escrito no Trello por ela. O que mudou vira evento com a origem
 * Trello (src/modelo/checklistDoCard.ts decide o quê; servidor/producoes.mjs, doChecklist, grava), e vale a ação mais
 * recente: quando a mesma arte também foi marcada aqui depois da última leitura, a hora da marca no Trello vem das ações
 * do card.
 */
import { mudancasDoChecklist, mudancasDoTexto } from '../src/modelo/checklistDoCard.ts';
import { itensDoTexto } from './artes.mjs';
import { criarMudancaDeArte } from './mudanca-de-arte.mjs';

/** O card aberto de novo logo depois (o passar do mouse que já lê o card, o abrir) não lê o Trello outra vez. */
export const MEMO_MS = 10_000;
/** As entregues que a releitura periódica ainda acompanha. */
export const DIAS_DAS_ENTREGUES = 3;

/**
 * @param producoes o módulo das Produções (servidor/producoes.mjs)
 * @param trello () => o módulo do Trello de agora (servidor/trello.mjs: itensDoCard, ler, config)
 * @param anexados (id, cards) => o que fazer com os cards do Trello anexados ao card, da mesma leitura (#283: o filme
 *   do card de atração da sessão, servidor/filme-do-anexo.mjs)
 * @param mudanca a mudança de arte (servidor/mudanca-de-arte.mjs, #338): por onde o texto e o checklist mudam as artes
 * @returns { sincronizar(id), releitura() }
 */
export function criarChecklistDoCard({ producoes, trello, anexados = null, relogio = () => new Date(), mudanca = criarMudancaDeArte({ producoes, trello }) }) {
  const lidas = new Map();
  // o texto sendo levado ao card (#338): a leitura seguinte da mesma Produção espera, para não ver o card pela metade
  const textoEmCurso = new Map();

  /**
   * Traz o que mudou no texto do roteiro ligado (`peloTexto`) e no checklist do card da Produção. Nunca lança.
   * @param o.forcar lê mesmo que tenha lido há pouco
   * @param o.quem { email, nome } de quem acabou de mudar o texto (#338: o salvar da revisão); sem ele, quem revisou
   *   o roteiro por último
   * @param o.soTexto só o texto do roteiro, sem ler o checklist do card
   * @returns quantas mudanças valeram, ou null quando não leu (sem card, sem Trello, o Trello fora)
   */
  async function sincronizar(id, { forcar = false, quem = null, soTexto = false } = {}) {
    const t = trello();
    await textoEmCurso.get(id);
    let p = typeof id === 'string' && id ? producoes.uma(id) : null;
    if (!p || p.arquivada) return null;
    const comTrello = !!(p.cardId && t?.itensDoCard && t.config?.chave && t.config?.token);
    const texto = producoes.textoDe(id);
    if (!comTrello && !texto) return null;
    // o texto do roteiro é do PROMeiro: lido sempre (a revisão relê a lateral quando as artes do texto mudam)
    if (texto) {
      const levando = peloTexto(p, texto, quem);
      textoEmCurso.set(id, levando);
      await levando.finally(() => textoEmCurso.get(id) === levando && textoEmCurso.delete(id));
    }
    if (!comTrello || soTexto) return 0;
    const agora = relogio();
    if (!forcar && agora.getTime() - (lidas.get(id) ?? 0) < MEMO_MS) return null;
    lidas.set(id, agora.getTime());
    p = producoes.uma(id);
    try {
      // o card que saiu do Trello (#297, apagado ou arquivado lá) ganha a marca "fora do Trello"; o que voltou a perde
      let itens;
      if (t.cardComItens) {
        const lido = await t.cardComItens(p.cardId);
        producoes.marcarForaDoTrello?.(id, lido.fora);
        if (lido.fora) return 0;
        // os cards anexados (#283), na mesma leitura: o card do filme anexado ao card da atração da sessão
        if (anexados && lido.anexados?.length) await anexados(id, lido.anexados);
        itens = lido.itens;
      } else itens = await t.itensDoCard(p.cardId);
      // o card sem checklist (ou o Trello que não devolveu lista) não muda nada nem vira o "visto"
      if (!Array.isArray(itens) || !itens.length) return 0;
      const visto = producoes.checklistVisto(id);
      const mudancas = mudancasDoChecklist({
        artes: p.artes,
        marcadas: p.artesMarcadas,
        visto,
        trello: itens.map((i) => ({ id: i.id, nome: i.nome, feito: !!i.feito })),
        comEvento: (arte) => producoes.temMarcaDe(id, arte),
      });
      const em = agora.toISOString();
      // a mesma arte marcada aqui depois da última leitura: a hora da marca no Trello decide (as ações do card)
      const datas = new Map();
      const daMarca = (m) => m.tipo === 'arte-marcada' || m.tipo === 'arte-desmarcada';
      if (visto && t.ler && mudancas.some((m) => daMarca(m) && (producoes.ultimaMarcaDe(id, m.depois ?? m.antes) ?? '') > visto.em)) {
        try {
          const acoes = await t.ler(`/cards/${encodeURIComponent(p.cardId)}/actions`, { filter: 'updateCheckItemStateOnCard', since: visto.em, limit: '100' });
          for (const a of Array.isArray(acoes) ? acoes : []) {
            const item = String(a?.data?.checkItem?.id ?? '');
            if (item && typeof a.date === 'string' && (datas.get(item) ?? '') < a.date) datas.set(item, a.date);
          }
        } catch (e) {
          console.warn(`[checklist] não li as ações do card de ${id}: ${e instanceof Error ? e.message : e}`);
        }
      }
      const novoVisto = { em, itens: itens.map((i) => ({ id: String(i.id), nome: String(i.nome), feito: !!i.feito })) };
      const n = producoes.doChecklist(id, mudancas, novoVisto, (m) => (daMarca(m) && datas.get(m.item)) || em);
      // #338: o nome, o item novo ou o apagado no Trello também vão à coluna das artes do Teable
      if (mudancas.some((m) => !daMarca(m))) await mudanca.noTeable(id);
      return n;
    } catch (e) {
      console.warn(`[checklist] não li o checklist do card de ${id}: ${e instanceof Error ? e.message : e}`);
      return null;
    }
  }

  /**
   * O texto do roteiro mudado depois do envio (#255, #338): a mudança de arte que vem do roteiro (servidor/
   * mudanca-de-arte.mjs), com quem mudou e a hora do texto. A arte é achada no card mesmo com o nome diferente do texto
   * (o corrigido no Trello, o que veio do n8n), e vence quem mudou por último. A primeira leitura só guarda as artes do
   * texto. Nunca lança.
   */
  async function peloTexto(p, texto, quem) {
    try {
      const agora = itensDoTexto(texto.meta, texto.doc);
      if (!texto.visto) return void producoes.mudancaDeArte(p.id, { deOnde: 'roteiro', quando: texto.em }, { textoVisto: agora });
      if (JSON.stringify(texto.visto) === JSON.stringify(agora)) return;
      // #343: o texto é o mesmo e só a leitura mudou (o endereço inteiro, as marcas no mesmo endereço numa arte só): o
      // card já enviado não muda sozinho; a leitura nova vira o visto (como na primeira leitura), e só a próxima edição
      // do texto vai ao card
      if (JSON.stringify(texto.visto) === JSON.stringify(itensDoTexto(texto.meta, texto.doc, { enderecoInteiro: false }))) return void producoes.mudancaDeArte(p.id, { deOnde: 'roteiro', quando: texto.em }, { textoVisto: agora });
      const nomes = producoes.nomesDasArtes(p.id);
      const m = mudancasDoTexto({ visto: texto.visto, agora, artes: p.artes, antigos: nomes.antigos, quandoNoCard: nomes.quando, quandoNoTexto: texto.em });
      await mudanca.aplicar(p.id, { deOnde: 'roteiro', quem: quem ?? texto.quem, quando: texto.em, ...m }, { textoVisto: agora });
    } catch (e) {
      console.warn(`[checklist] o texto do roteiro de ${p.id} não foi ao card: ${e instanceof Error ? e.message : e}`);
    }
  }

  let relendo = null;
  /** As Produções abertas com card (e as entregues há DIAS_DAS_ENTREGUES dias), uma de cada vez. Nunca lança. */
  function releitura() {
    relendo ??= (async () => {
      const desde = new Date(relogio().getTime() - DIAS_DAS_ENTREGUES * 86_400_000).toISOString();
      let lidasAgora = 0;
      let mudancas = 0;
      for (const id of producoes.paraOChecklist(desde)) {
        const n = await sincronizar(id, { forcar: true });
        if (n === null) continue;
        lidasAgora++;
        mudancas += n;
      }
      if (mudancas) console.log(`[checklist] ${lidasAgora} cards lidos, ${mudancas} mudanças nas artes`);
      return { lidas: lidasAgora, mudancas };
    })().finally(() => (relendo = null));
    return relendo;
  }

  return { sincronizar, releitura };
}
