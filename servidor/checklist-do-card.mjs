/*
 * As artes da Produção seguem o checklist do card no Trello (#255): o nome e a marca de cada item. Antes, nada lia o
 * checklist: os nomes vinham da coluna de artes da produção da arte (o que o envio escreveu, o texto do roteiro) e as
 * marcas só do que o PROMeiro, o Padeiro ou o aviso do Trello anotavam. O card corrigido e
 * marcado no Trello ("JON SECADA", 100%) aparecia no PROMeiro como "ON SECADA", 0 de 2.
 *
 * A leitura é a do checklist do card (a mesma de `itensDoCard`, que o card aberto já fazia antes de mudar uma arte):
 * ao abrir o card (no máximo uma vez a cada MEMO_MS por Produção) e numa releitura periódica das Produções abertas
 * (e das entregues há pouco), uma de cada vez. Nada é escrito no Trello por ela. O que mudou vira evento com a origem
 * Trello (src/modelo/checklistDoCard.ts decide o quê; servidor/producoes.mjs, doChecklist, grava), e vale a ação mais
 * recente: quando a mesma arte também foi marcada aqui depois da última leitura, a hora da marca no Trello vem das ações
 * do card.
 */
import { acertosDoTexto, casarPeloTexto, checklistComAsAcoes, leituraMostraAsAcoes, mudancasDoChecklist, mudancasDoTexto } from '../src/modelo/checklistDoCard.ts';
import { letraEVersaoDoRoteiro, marcaDaLetraEVersao } from '../src/modelo/letraEVersao.ts';
import { espalhadasDoTexto, itensDoTexto } from './artes.mjs';
import { semOTipo, vistoComOEndereco } from '../src/modelo/arteNoTexto.ts';
import { chaveDeArte } from '../src/modelo/diferencas.ts';
import { criarMudancaDeArte } from './mudanca-de-arte.mjs';

/** As ações do Trello num item do checklist (#347): a hora e o membro delas valem para a mudança do item. */
const TIPOS_DO_ITEM = ['createCheckItem', 'updateCheckItem', 'deleteCheckItem', 'updateCheckItemStateOnCard'];
/** Quem mudou no Trello, quando a ação do item não diz. */
const TRELLO = Object.freeze({ id: 'trello', nome: 'Trello' });

/**
 * A hora e o membro de cada item pelas ações do card (#347: as do item, lidas ou do aviso): a mais recente de cada item.
 * @returns Map(id do item → { quando (ISO), quem: { id, nome } })
 */
function daAcao(acoes) {
  const datas = new Map();
  for (const a of Array.isArray(acoes) ? acoes : []) {
    const item = String(a?.data?.checkItem?.id ?? '');
    const quando = typeof a?.date === 'string' && !Number.isNaN(new Date(a.date).getTime()) ? new Date(a.date).toISOString() : '';
    if (!item || !quando || (datas.get(item)?.quando ?? '') >= quando) continue;
    const m = a.memberCreator && typeof a.memberCreator === 'object' ? a.memberCreator : null;
    const idDoMembro = String(m?.id ?? a.idMemberCreator ?? '').slice(0, 100);
    const nome = String(m?.fullName || m?.username || '').trim().slice(0, 200);
    // #399: a ação de uma automação do Trello (o Butler, outro app) vem com o app que a fez (o appCreator): ele vai junto
    const app = a.appCreator && typeof a.appCreator === 'object' ? String(a.appCreator.id ?? '').slice(0, 100) : '';
    const quem = idDoMembro && nome ? { id: idDoMembro, nome } : TRELLO;
    datas.set(item, { quando, quem: app ? { ...quem, app } : quem });
  }
  return datas;
}

/** O card aberto de novo logo depois (o passar do mouse que já lê o card, o abrir) não lê o Trello outra vez. */
export const MEMO_MS = 10_000;
/** As entregues que a releitura periódica ainda acompanha. */
export const DIAS_DAS_ENTREGUES = 3;
/** A leitura do card que ainda não mostra o que as ações do aviso já puseram (#499): não vale; relê depois. */
export const LEITURA_VELHA = 'velha';
/** Por quanto tempo as ações aplicadas direto do aviso esperam uma leitura do card que as mostre (#499). */
export const PENDENTES_MS = 120_000;

/**
 * @param producoes o módulo das Produções (servidor/producoes.mjs)
 * @param trello () => o módulo do Trello de agora (servidor/trello.mjs: itensDoCard, ler, config)
 * @param juncao a junção de cards (servidor/juntar-cards.mjs): `emCurso(id)`, a que está em andamento na Produção (#495),
 *   que a leitura espera; `parada(id)`, a que ainda está voltando no Trello (#608: o checklist dele não vale); `vez(id)`,
 *   que muda a cada junção (a leitura que começou antes dela é velha)
 * @param anexados (id, cards) => o que fazer com os cards do Trello anexados ao card, da mesma leitura (#283: o filme
 *   do card de atração da sessão, servidor/filme-do-anexo.mjs)
 * @param mudanca a mudança de arte (servidor/mudanca-de-arte.mjs, #338): por onde o texto e o checklist mudam as artes
 * @returns { sincronizar(id), guardarOTexto(id, itens, quando), releitura() }
 */
export function criarChecklistDoCard({ producoes, trello, anexados = null, relogio = () => new Date(), mudanca = criarMudancaDeArte({ producoes, trello }), juncao = { emCurso: () => undefined, parada: () => false, vez: () => 0 } }) {
  const lidas = new Map();
  // o texto sendo levado ao card (#338): a leitura seguinte da mesma Produção espera, para não ver o card pela metade
  const textoEmCurso = new Map();
  // #499: as ações do aviso aplicadas direto (pelasAcoes), por Produção, até uma leitura do card mostrá-las: a leitura
  // que ainda não as mostra (a velha, ou a que começou antes do aviso) não desfaz o que elas puseram
  const pendentes = new Map();
  const pendentesDe = (id) => {
    const p = pendentes.get(id);
    if (p && relogio().getTime() - p.desde > PENDENTES_MS) pendentes.delete(id);
    return pendentes.get(id)?.acoes ?? [];
  };

  /**
   * Traz o que mudou no texto do roteiro ligado (`peloTexto`) e no checklist do card da Produção. Nunca lança.
   * @param o.forcar lê mesmo que tenha lido há pouco
   * @param o.quem { email, nome } de quem acabou de mudar o texto (#338: o salvar da revisão); sem ele, quem revisou
   *   o roteiro por último
   * @param o.soTexto só o texto do roteiro, sem ler o checklist do card
   * @param o.acoes as ações do Trello que pediram a leitura (#347: o aviso do Trello), com a hora e o membro de cada item
   * @param o.tempos a medida da leitura (#499, servidor/tempos.mjs): o tempo do texto, do Trello e do Teable
   * @param o.aceitarVelha vale a leitura mesmo sem as ações aplicadas direto do aviso (#499: a segunda conferência; o
   *   Trello de agora manda)
   * @returns quantas mudanças valeram; null quando não leu (sem card, sem Trello, o Trello fora); LEITURA_VELHA quando a
   *   leitura ainda não mostra as ações do aviso aplicadas direto (nada muda)
   */
  async function sincronizar(id, { forcar = false, quem = null, soTexto = false, acoes = [], tempos = null, aceitarVelha = false } = {}) {
    const t = trello();
    const medir = (trecho, promessa) => (tempos ? tempos.medir(trecho, promessa) : promessa);
    await textoEmCurso.get(id);
    await juncao.emCurso(id);
    if (juncao.parada(id)) return null;
    let p = typeof id === 'string' && id ? producoes.uma(id) : null;
    if (!p || p.arquivada) return null;
    const comTrello = !!(p.cardId && t?.itensDoCard && t.config?.chave && t.config?.token);
    const texto = producoes.textoDe(id);
    if (!comTrello && !texto) return null;
    // o texto do roteiro é do PROMeiro: lido sempre (a revisão relê a lateral quando as artes do texto mudam)
    if (texto) {
      const levando = peloTexto(p, texto, quem);
      textoEmCurso.set(id, levando);
      await medir('texto', levando.finally(() => textoEmCurso.get(id) === levando && textoEmCurso.delete(id)));
    }
    if (!comTrello || soTexto) return 0;
    const agora = relogio();
    if (!forcar && agora.getTime() - (lidas.get(id) ?? 0) < MEMO_MS) return null;
    lidas.set(id, agora.getTime());
    p = producoes.uma(id);
    const vez = juncao.vez(id);
    try {
      // o card que saiu do Trello (#297, apagado ou arquivado lá) ganha a marca "fora do Trello"; o que voltou a perde
      let itens;
      // a leitura que começou antes de uma junção (ou do desfazer) é do card de antes dela (#608)
      const velha = () => juncao.vez(id) !== vez && lidas.delete(id);
      if (t.cardComItens) {
        const lido = await medir('trello', t.cardComItens(p.cardId));
        if (velha()) return null;
        producoes.marcarForaDoTrello?.(id, lido.fora);
        if (lido.fora) return 0;
        // os cards anexados (#283), na mesma leitura: o card do filme anexado ao card da atração da sessão
        if (anexados && lido.anexados?.length) await anexados(id, lido.anexados);
        itens = lido.itens;
      } else itens = await medir('trello', t.itensDoCard(p.cardId));
      if (velha()) return null;
      // #499: a leitura que não mostra as ações do aviso já aplicadas é velha (o Trello ainda não as tinha, ou ela começou
      // antes do aviso): não desfaz o que elas puseram
      const aplicadas = pendentesDe(id);
      if (aplicadas.length && !aceitarVelha && !leituraMostraAsAcoes(Array.isArray(itens) ? itens : [], aplicadas)) {
        console.log(`[checklist] a leitura do card de ${id} ainda não mostra ${aplicadas.length} ação(ões) do aviso: fica para depois`);
        return LEITURA_VELHA;
      }
      pendentes.delete(id);
      // o card sem checklist (ou o Trello que não devolveu lista) não muda nada nem vira o "visto"
      if (!Array.isArray(itens) || !itens.length) return 0;
      const n = await gravar(id, itens, { acoes, em: agora.toISOString(), medir, lerAcoes: true, velha });
      return n?.n ?? null;
    } catch (e) {
      console.warn(`[checklist] não li o checklist do card de ${id}: ${e instanceof Error ? e.message : e}`);
      return null;
    }
  }

  /**
   * #499: a ação do aviso do Trello no item do checklist (o novo, o renomeado, o marcado, o apagado) já traz o item: as
   * artes mudam na hora, sem ler o card no Trello, pelo mesmo caminho da leitura (o checklist visto com as ações vira o
   * checklist de agora: mudancasDoChecklist e doChecklist). A leitura do card vem depois, como conferência; até ela
   * mostrar as ações, a leitura que não as mostra não vale (LEITURA_VELHA). O que vai ao Trello (os irmãos do renomeado)
   * e ao Teable fica em `depois`, para não segurar a fila dos avisos. Nunca lança.
   * @returns { n (quantas mudanças valeram), depois: async () => void }, ou null quando as ações não bastam (sem o visto, o
   *   item que o visto não tem, sem o Trello): aí, só a leitura do card diz
   */
  async function pelasAcoes(id, acoes) {
    try {
      const t = trello();
      await textoEmCurso.get(id);
      await juncao.emCurso(id);
      if (juncao.parada(id)) return null;
      const p = typeof id === 'string' && id ? producoes.uma(id) : null;
      if (!p || p.arquivada || p.foraDoTrello || !p.cardId || !t?.config?.chave || !t.config?.token) return null;
      const visto = producoes.checklistVisto(id);
      if (!visto) return null;
      const itens = checklistComAsAcoes(visto.itens, acoes);
      if (!itens?.length) return null;
      const lista = pendentes.get(id);
      pendentes.set(id, { desde: lista?.desde ?? relogio().getTime(), acoes: [...(lista?.acoes ?? []), ...acoes] });
      return await gravar(id, itens, { acoes, em: relogio().toISOString(), medir: (_, x) => x, lerAcoes: false, adiar: true });
    } catch (e) {
      console.warn(`[checklist] a ação do aviso não foi às artes de ${id}: ${e instanceof Error ? e.message : e}`);
      return null;
    }
  }

  /**
   * O checklist de agora (lido do card, ou o visto com as ações do aviso) nas artes da Produção: o que mudou desde o visto
   * vira evento (doChecklist), e o visto passa a ser este. Depois, os irmãos do renomeado e o Teable.
   * @param o.lerAcoes lê do Trello as ações que faltam (a hora e o membro de cada item)
   * @param o.adiar os irmãos e o Teable ficam em `depois`, sem esperar
   * @returns { n, depois }
   */
  async function gravar(id, itens, { acoes, em, medir, lerAcoes, adiar = false, velha = () => false }) {
    const t = trello();
    // a Produção de agora: entre a leitura do card e aqui, as ações do aviso podem ter mudado as artes
    const p = producoes.uma(id);
    {
      const visto = producoes.checklistVisto(id);
      const mudancas = mudancasDoChecklist({
        artes: p.artes,
        marcadas: p.artesMarcadas,
        visto,
        trello: itens.map((i) => ({ id: i.id, nome: i.nome, feito: !!i.feito })),
        comEvento: (arte) => producoes.temMarcaDe(id, arte),
      });
      // #347: a hora e o membro de cada mudança são os da ação do card no Trello (o item renomeado, o novo, o apagado, a
      // marca), como a marca de pronta já fazia: o aviso que pediu a leitura traz as dele; as que faltam são lidas das
      // ações do card desde a última leitura. Decidem quem vence (vale o mais recente) e vão à linha do tempo
      const datas = daAcao(acoes);
      if (lerAcoes && visto && t.ler && mudancas.some((m) => !datas.has(m.item))) {
        try {
          const lidas = await medir('acoes', t.ler(`/cards/${encodeURIComponent(p.cardId)}/actions`, { filter: TIPOS_DO_ITEM.join(','), since: visto.em, limit: '100' }));
          for (const [item, d] of daAcao(lidas)) if (!datas.has(item)) datas.set(item, d);
        } catch (e) {
          console.warn(`[checklist] não li as ações do card de ${id}: ${e instanceof Error ? e.message : e}`);
        }
      }
      if (velha()) return null;
      const novoVisto = { em, itens: itens.map((i) => ({ id: String(i.id), nome: String(i.nome), feito: !!i.feito })) };
      const n = producoes.doChecklist(
        id,
        mudancas,
        novoVisto,
        (m) => datas.get(m.item)?.quando || em,
        (m) => datas.get(m.item)?.quem ?? TRELLO,
      );
      // #364: os irmãos do item renomeado (a arte de vários tipos, "HOJE (RDP)" e "HOJE (CRT)") acompanham no card e no
      // Trello (a primeira leitura, sem o visto, só acerta o card com o checklist). #487: o roteiro não muda
      const renomeadas = visto ? mudancas.filter((m) => m.tipo === 'arte-renomeada') : [];
      const depois = async () => {
        if (renomeadas.length) {
          const deQuem = (m) => (datas.get(m.item)?.quem && datas.get(m.item).quem !== TRELLO ? datas.get(m.item).quem : null);
          const pares = renomeadas.map((m) => ({ antes: m.antes, depois: m.depois }));
          await medir('irmaos', mudanca.irmaosDoTrello(id, pares, { quem: deQuem(renomeadas[0]) ?? TRELLO, quando: datas.get(renomeadas[0].item)?.quando || em }));
        }
        // #338: o nome, o item novo ou o apagado no Trello também vão à coluna das artes do Teable
        if (mudancas.some((m) => m.tipo !== 'arte-marcada' && m.tipo !== 'arte-desmarcada')) await medir('teable', mudanca.noTeable(id));
      };
      if (adiar) return { n, depois: () => depois().catch((e) => console.warn(`[checklist] as artes de ${id} não foram ao Trello e ao Teable: ${e instanceof Error ? e.message : e}`)) };
      await depois();
      return { n, depois: async () => {} };
    }
  }

  /**
   * As artes do texto que o card tem (a primeira leitura, ou o que acabou de ir no envio, #645): viram o visto, e cada
   * arte do card ganha o vínculo com a do texto. Nenhuma arte do card muda; a mudança seguinte do texto parte daqui.
   */
  function guardarOTexto(id, itens, quando) {
    const { doCard } = casarPeloTexto(itens, producoes.uma(id)?.artes ?? [], producoes.nomesDasArtes(id).antigos);
    const vinculos = doCard.flatMap((a, i) => (a === null ? [] : [{ card: a, origem: itens[i] }]));
    producoes.mudancaDeArte(id, { deOnde: 'roteiro', quando, vinculos }, { textoVisto: itens });
  }

  /**
   * O texto do roteiro mudado depois do envio (#255, #338): a descida do roteiro para a cópia das artes do card (#487, ADR
   * 0014), pela mudança de arte que vem do roteiro (servidor/mudanca-de-arte.mjs), com quem mudou e a hora do texto. Cada
   * arte é achada no card pelo vínculo (o nome de origem) e desce pela regra dela (src/modelo/checklistDoCard.ts,
   * mudancasDoTexto): a intocada atualiza, a mexida fica com o nome do card e avisa, a nova entra, a que saiu fica se
   * feita e some se não. A primeira leitura só guarda as artes do texto e o vínculo. Nunca lança.
   */
  async function peloTexto(p, texto, quem) {
    try {
      const agora = itensDoTexto(texto.meta, texto.doc);
      // #369 (#371): o card que ficou só com a versão ("HOJE", da leitura de antes do #367) recebe o nome inteiro da arte
      // com o endereço espalhado ("VEJA EM EXEMPLO.COM/BBB HOJE") já na leitura, como acerto do texto (não é alteração)
      const soAVersao = itemSoComAVersao(p.artes, agora, espalhadasDoTexto(texto.meta, texto.doc));
      if (soAVersao.length) {
        await mudanca.aplicar(p.id, { deOnde: 'roteiro', quem: quem ?? texto.quem, tipo: 'acerto', quando: texto.em, renomear: soAVersao, vinculos: soAVersao.map((r) => ({ card: r.depois, origem: r.depois })) });
        p = producoes.uma(p.id) ?? p;
      }
      // a primeira leitura: as artes do texto viram o visto, e cada arte do card ganha o vínculo com a do texto
      if (!texto.visto) return void guardarOTexto(p.id, agora, texto.em);
      if (JSON.stringify(texto.visto) === JSON.stringify(agora)) return;
      // #369: a versão que leva o endereço da vizinha ("HOJE" na arte "VEJA EM EXEMPLO.COM/BBB HOJE"): a leitura de antes
      // do #367 (a versão sem o endereço) vale como a de agora, e o item do card com o nome da versão é a mesma arte
      const espalhadas = espalhadasDoTexto(texto.meta, texto.doc);
      if (espalhadas.length) texto = { ...texto, visto: vistoComOEndereco(texto.visto, espalhadas) };
      if (JSON.stringify(texto.visto) === JSON.stringify(agora)) return void producoes.mudancaDeArte(p.id, { deOnde: 'roteiro', quando: texto.em }, { textoVisto: agora });
      // #343: o texto é o mesmo e só a leitura mudou (o endereço inteiro, as marcas no mesmo endereço numa arte só): o
      // card já enviado não muda sozinho; a leitura nova vira o visto (como na primeira leitura), e só a próxima edição
      // do texto vai ao card
      if (JSON.stringify(texto.visto) === JSON.stringify(itensDoTexto(texto.meta, texto.doc, { enderecoInteiro: false }))) return void producoes.mudancaDeArte(p.id, { deOnde: 'roteiro', quando: texto.em }, { textoVisto: agora });
      const nomes = producoes.nomesDasArtes(p.id);
      for (const a of espalhadas) {
        const noCard = p.artes.find((x) => chaveDeArte(x) === chaveDeArte(a.noTexto));
        if (noCard && !p.artes.some((x) => chaveDeArte(x) === chaveDeArte(a.texto))) nomes.antigos = { ...nomes.antigos, [noCard]: [...(nomes.antigos[noCard] ?? []), a.texto] };
      }
      // #487: o vínculo de cada arte do card com o roteiro (o card de antes do #487 ganha-o aqui, pela última leitura)
      const origens = producoes.origensDasArtes(p.id) ?? undefined;
      // #369: o vínculo da leitura de antes do #367 (só a versão, "HOJE") vale como o nome inteiro, como o visto
      for (const a of origens ? espalhadas : []) {
        for (const [item, o] of Object.entries(origens)) if (chaveDeArte(o) === chaveDeArte(a.noTexto) && !texto.visto.some((v) => chaveDeArte(v) === chaveDeArte(o))) origens[item] = a.texto;
      }
      const m = mudancasDoTexto({ visto: texto.visto, agora, artes: p.artes, origens, feitas: p.artesMarcadas, antigos: nomes.antigos });
      const versao = marcaDaLetraEVersao(letraEVersaoDoRoteiro(texto.meta));
      await mudanca.aplicar(p.id, { deOnde: 'roteiro', quem: quem ?? texto.quem, quando: texto.em, ...m, versao }, { textoVisto: agora });
      // #345, #367: a marca acertada (a pontuação sobrando, o acento, a caixa) leva o nome certo ao card (e ao Trello e
      // ao Teable), na mesma operação, como acerto do texto: não conta como alteração
      const acertos = acertosDoTexto({ visto: texto.visto, agora, artes: producoes.uma(p.id)?.artes ?? p.artes, antigos: nomes.antigos });
      if (acertos.length) await mudanca.aplicar(p.id, { deOnde: 'roteiro', quem: quem ?? texto.quem, tipo: 'acerto', quando: texto.em, renomear: acertos, vinculos: acertos.map((r) => ({ card: r.depois, origem: r.depois })) }, { textoVisto: agora });
    } catch (e) {
      console.warn(`[checklist] o texto do roteiro de ${p.id} não foi ao card: ${e instanceof Error ? e.message : e}`);
    }
  }

  /**
   * Os itens do card com só a versão da arte com o endereço espalhado (#369): o item "HOJE" (ou "HOJE (RDP)") da arte
   * "VEJA EM EXEMPLO.COM/BBB HOJE", quando o card não tem o nome inteiro. #395: quando o texto também tem uma arte "HOJE"
   * à parte, o item pode ser qualquer uma das duas: na dúvida entre a versão e uma arte com o mesmo nome, o PROMeiro não
   * muda nada (nem renomeia, nem pergunta).
   * @returns os renomeios para o nome inteiro (com o tipo do item)
   */
  function itemSoComAVersao(artes, doTexto, espalhadas) {
    const k = (x) => chaveDeArte(semOTipo(x));
    const renomear = [];
    for (const a of espalhadas) {
      const item = artes.find((x) => k(x) === k(a.noTexto));
      if (!item || artes.some((x) => k(x) === k(a.texto))) continue;
      if (doTexto.some((t) => k(t) === k(a.noTexto))) continue;
      renomear.push({ antes: item, depois: `${a.texto}${item.slice(semOTipo(item).length)}` });
    }
    return renomear;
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
        if (n === null || n === LEITURA_VELHA) continue;
        lidasAgora++;
        mudancas += n;
      }
      if (mudancas) console.log(`[checklist] ${lidasAgora} cards lidos, ${mudancas} mudanças nas artes`);
      return { lidas: lidasAgora, mudancas };
    })().finally(() => (relendo = null));
    return relendo;
  }

  return { sincronizar, pelasAcoes, releitura, guardarOTexto };
}
