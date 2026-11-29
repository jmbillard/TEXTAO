/*
 * A prioridade à mão (#247): o clique direito no título (ou segurar o dedo nele), em qualquer lugar onde a claquete
 * aparece, põe ou tira a prioridade. A prioridade vem da lista que chega por e-mail (a tabela prioridade, que o fluxo
 * PROMO: PRIORIDADE grava; nas Produções, a coluna da produção da arte que ela preenche); o ajuste à mão vale mais que
 * ela até a lista seguinte mudar aquela claquete (a regra pura em src/modelo/prioridade.ts).
 *
 * Onde o ajuste fica:
 * - nos Roteiros (a Fila, a agenda da fila, a revisão): pela chave da claquete, a mesma da lista do e-mail (chaveN8n),
 *   com a lista como ela estava para a chave na hora do ajuste;
 * - nas Produções (as Produções, a Pauta, o card aberto, a busca): na própria Produção, com a coluna da produção da
 *   arte como ela estava.
 * Mudar a de um Roteiro muda também a das Produções dele, e a de uma Produção também a do Roteiro dela: a claquete é
 * uma só.
 *
 * Quem pode: a permissão "Atribuir arte e mudar a prioridade" (producoes), na praça. O PROMeiro é o dono: grava primeiro
 * (e a linha do tempo da Produção ganha o "prioridade alta" ou "sem prioridade", com quem e a origem PROMeiro), e depois
 * o espelho no Trello: o campo Prioridade que o card já tem, com a ALTA ou vazio. O Trello que falha não desfaz nada:
 * a resposta traz o aviso.
 */
import { chaveN8n } from './trello.mjs';
import { ajusteAMao, lerAjuste, prioridadeQueVale } from '../src/modelo/prioridade.ts';

/** Quantas Produções um pedido muda, no máximo (a claquete da Pauta junta uma por praça). */
const MAX_PRODUCOES = 20;
const NAO_ESTA = { status: 404, corpo: { erro: 'Essa claquete não está mais no PROMeiro.' } };
export const SEM_PERMISSAO_DA_PRIORIDADE = 'Mudar a prioridade é de quem atribui arte e muda a prioridade: o seu papel só vê.';

/**
 * @param db o SQLite do PROMeiro
 * @param producoes o módulo das Produções (servidor/producoes.mjs)
 * @returns { noAndamento, mudar, ajusteDa }
 */
export function criarPrioridade({ db, producoes }) {
  db.exec('CREATE TABLE IF NOT EXISTS prioridades_a_mao (chave TEXT PRIMARY KEY, ajuste TEXT NOT NULL)');
  const q = {
    da: db.prepare('SELECT ajuste FROM prioridades_a_mao WHERE chave = ?'),
    guardar: db.prepare('INSERT INTO prioridades_a_mao (chave, ajuste) VALUES (?, ?) ON CONFLICT (chave) DO UPDATE SET ajuste = excluded.ajuste'),
  };
  /** O ajuste à mão da claquete (pela chave da lista do e-mail), ou null. */
  const ajusteDa = (claquete) => {
    const chave = chaveN8n(String(claquete ?? ''));
    return chave ? lerAjuste(q.da.get(chave)?.ajuste) : null;
  };

  /**
   * O andamento dos Roteiros (servidor/trello.mjs, `andamento`) com o ajuste à mão: `prioridade` é a que vale. Não
   * muda o objeto lido (o andamento guarda a leitura por 30 s); o Roteiro da fila que só aparecia pela prioridade sai
   * quando ela sai, e o que entra à mão ganha o andamento vazio, como o da lista.
   * @param itens [{ id, claquete }]
   */
  function noAndamento(dados, itens) {
    const saida = { ...dados };
    for (const i of itens) {
      const aMao = ajusteDa(i.claquete);
      if (!aMao) continue;
      const a = saida[i.id];
      const naLista = !!a?.prioridade;
      const vale = prioridadeQueVale(naLista, aMao);
      if (vale === naLista) continue;
      if (vale) saida[i.id] = { ...(a ?? { status: [], designers: [], entregue: false, entrega: null }), prioridade: true };
      else if (a) {
        const { prioridade: _sai, ...resto } = a;
        // o da fila sem nada além da prioridade (o andamento vazio) sai inteiro
        if (!a.status?.length && !a.designers?.length && !a.entregue && !a.entrega && !a.entrada) delete saida[i.id];
        else saida[i.id] = resto;
      }
    }
    return saida;
  }

  /**
   * Põe (`com: true`) ou tira a prioridade de um Roteiro ({ roteiro }) ou de Produções ({ producoes: [ids] }, a
   * claquete da Pauta junta uma por praça).
   * @param ctx.pode (praca) => quem pede tem a permissão da prioridade nessa praça
   * @param ctx.roteiroDe (id) => { claquete, praca } do Roteiro, ou null
   * @param ctx.trello o módulo do Trello (a lista do e-mail e o espelho)
   * @param ctx.email, ctx.nome quem pede
   * @returns { status, corpo: { alta, feito: { producoes, trello }, aviso? } } ou a recusa ({ erro })
   */
  async function mudar({ roteiro, producoes: ids, com }, ctx) {
    if (typeof com !== 'boolean') return { status: 400, corpo: { erro: 'Falta dizer se fica com prioridade (true) ou sem (false).' } };
    const deRoteiro = typeof roteiro === 'string' && roteiro.trim();
    const deProducoes = Array.isArray(ids) && ids.length > 0 && ids.length <= MAX_PRODUCOES && ids.every((x) => typeof x === 'string' && x.trim());
    if (!!deRoteiro === !!deProducoes) return { status: 400, corpo: { erro: 'Diga o Roteiro ou as Produções da claquete.' } };
    // as Produções e os Roteiros da claquete: o Roteiro leva as Produções dele; a Produção, o Roteiro dela
    const doRoteiro = deRoteiro ? ctx.roteiroDe(roteiro.trim().slice(0, 100)) : null;
    if (deRoteiro && !doRoteiro) return NAO_ESTA;
    const daTela = (id) => {
      const p = producoes.uma(id);
      return p && !p.arquivada ? p : null;
    };
    const alvos = deRoteiro
      ? producoes.todasDoRoteiro(roteiro.trim()).map((p) => daTela(p.id)).filter(Boolean)
      : [...new Set(ids.map((x) => x.trim().slice(0, 100)))].map(daTela).filter(Boolean);
    if (!deRoteiro && !alvos.length) return NAO_ESTA;
    const roteiros = deRoteiro ? [doRoteiro] : [...new Set(alvos.map((p) => p.roteiroId).filter(Boolean))].map((id) => ctx.roteiroDe(id)).filter(Boolean);
    const pracas = [...alvos.map((p) => p.praca ?? ''), ...roteiros.map((r) => r.praca ?? '')];
    if (!pracas.length ? !ctx.pode(null) : !pracas.every((p) => ctx.pode(p || null))) return { status: 403, corpo: { erro: SEM_PERMISSAO_DA_PRIORIDADE } };

    const em = new Date().toISOString();
    const registro = { em, por: String(ctx.email ?? '').trim().toLowerCase() };
    // os Roteiros: pela chave da claquete, com a lista do e-mail como está agora (fora do ar, como se não estivesse)
    const chaves = [...new Set([...roteiros.map((r) => r.claquete), ...alvos.map((p) => p.claquete)].map((c) => chaveN8n(String(c ?? ''))).filter(Boolean))];
    const naLista = chaves.length && ctx.trello?.listaDePrioridade ? await ctx.trello.listaDePrioridade(chaves).catch(() => new Set()) : new Set();
    for (const chave of chaves) q.guardar.run(chave, JSON.stringify(ajusteAMao(com, naLista.has(chave), registro)));

    // as Produções: o ajuste, a linha do tempo e, depois, o espelho no Trello
    const feito = { producoes: [], trello: [] };
    const recusas = [];
    for (const p of alvos) {
      const antes = prioridadeQueVale(p.naLista, p.prioridadeAMao);
      producoes.ajustarPrioridade(p.id, ajusteAMao(com, p.naLista, registro));
      if (antes === com) continue;
      producoes.doPROMeiro(p.id, [{ tipo: 'campo', campo: 'prioridade', antes: antes ? 'ALTA' : null, depois: com ? 'ALTA' : null }], { email: registro.por, nome: ctx.nome });
      feito.producoes.push(p.id);
      if (!p.cardId) continue;
      try {
        if (!ctx.trello?.config?.chave || !ctx.trello?.config?.token || !ctx.trello.mudarPrioridadeDoCard) throw new Error('o Trello não está configurado');
        await ctx.trello.mudarPrioridadeDoCard(p.cardId, com);
        feito.trello.push(com ? 'prioridade-alta' : 'prioridade-tirada');
      } catch (e) {
        const motivo = e instanceof Error ? e.message : String(e);
        console.warn(`[prioridade] a prioridade de ${p.claquete} não foi ao Trello: ${motivo}`);
        recusas.push(motivo);
      }
    }
    const aviso = recusas.length ? `A prioridade mudou só no PROMeiro: o Trello recusou (${[...new Set(recusas)].join('; ')}).` : '';
    return { status: 200, corpo: { alta: com, feito, ...(aviso ? { aviso } : {}) } };
  }

  return { noAndamento, mudar, ajusteDa };
}
