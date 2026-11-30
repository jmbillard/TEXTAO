/*
 * O Pedido avulso (#211, GLOSSARY): o pedido de arte feito direto nas Produções, sem roteiro, por quem tem a permissão
 * "pedir arte" (na praça). O rascunho fica na tela; aqui, o que acontece ao salvar e o desfazer.
 *
 * - juntar: as artes entram numa Produção que já existe, da mesma praça, pela classificação: a Nova nas artes do
 *   pedido, a Alteração na lista Alterações (o item do checklist com "ALTERAÇÃO: ", #234). A Produção entregue volta
 *   para a Entrada. Nenhum card novo. No Trello, o espelho de sempre: os itens no checklist das artes e, na reaberta, o
 *   card de volta à entrada da praça. O PROMeiro é o dono: o Trello que falha (ou não está configurado) não impede, só
 *   traz o aviso. Quem já está na Produção (os designers) recebe o aviso no topo, como numa menção (#246);
 * - criar: a Produção nasce na Entrada da praça, no PROMeiro e no Trello, pelo caminho do envio de roteiros (a exceção
 *   combinada, servidor/trello.mjs `criarCardDoPedido`). A claquete igual à de uma Produção aberta na mesma praça é
 *   recusada (só se junta). O Trello que falha deixa a Produção só no PROMeiro, sem card, com o aviso;
 * - desfazer: só quem pediu, logo depois (DESFAZER_MS) e uma vez. O card novo sai do PROMeiro e do Trello (e a linha do
 *   Teable), enquanto ninguém pegou; o juntar tira as artes que entraram (as que ainda não foram marcadas) e devolve a
 *   reaberta para a Entregue.
 *
 * Tudo entra na linha do tempo (o evento "pedido": criado, juntado ou desfeito, com a classificação). O registro de cada
 * pedido (para o desfazer) fica na tabela pedidos_avulsos, no SQLite (entra no backup). O SQL é portável.
 *
 * O rascunho (#289): o pedido em criação, por pessoa, na tabela rascunhos_do_pedido (a regra do que fica, pura, em
 * src/modelo/pedidoAvulso.ts). Os anexos já enviados ficam nos anexos do card, com a chave do rascunho da pessoa
 * (chaveDoRascunho), e passam para a Produção ao salvar.
 */
import { randomUUID } from 'node:crypto';
import { ARTES_NO_MAXIMO, CLAQUETE_NO_MAXIMO, DIAS_DA_SUGESTAO, artesDoChecklistDoPedido, claqueteIgual, ehClassificacao, fraseDasArtes, producoesParecidas, rascunhoLimpo, rascunhoVazio } from '../src/modelo/pedidoAvulso.ts';
import { semOPrefixo } from '../src/modelo/alteracoes.ts';
import { chaveDeArte } from '../src/modelo/diferencas.ts';
import { nomeComparavel } from '../src/modelo/ligarPeloNome.ts';
import { ehPrazo } from '../src/modelo/prazo.ts';
import { executar } from './etapa-da-producao.mjs';
import { claqueteDaPraca, pracaDasListas, pracaDaSigla, reconhecerPraca } from '../src/modelo/pracas.ts';
import { blocoDoCard } from '../src/modelo/producoesPorPraca.ts';

/** Até quando quem pediu desfaz o pedido (a caixinha fica 8 s; o servidor dá folga para a rede e a releitura). */
export const DESFAZER_MS = 10 * 60_000;

const NAO_ESTA = { status: 404, corpo: { erro: 'Essa Produção não está mais na tela.' } };
const motivo = (e) => (e instanceof Error ? e.message : String(e));
const semTrello = (trello) => !trello?.config?.chave || !trello?.config?.token;
const lerLista = (json) => {
  try {
    const l = JSON.parse(json ?? '[]');
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
};

/** A chave dos anexos do rascunho da pessoa (#289), nos anexos do card (a Produção ainda não existe). */
export const chaveDoRascunho = (email) => `pedido:${String(email ?? '').trim().toLowerCase()}`;

/** O dia de hoje ("AAAA-MM-DD"), no fuso de São Paulo. */
const hojeEmSaoPaulo = (agora) => agora.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

/**
 * @param db o SQLite do PROMeiro (a tabela pedidos_avulsos é criada aqui)
 * @param producoes o módulo das Produções (servidor/producoes.mjs)
 */
export function criarPedidoAvulso({ db, producoes }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pedidos_avulsos (
      id TEXT PRIMARY KEY,
      producao TEXT NOT NULL,
      tipo TEXT NOT NULL,
      classificacao TEXT NOT NULL,
      artes TEXT NOT NULL,
      reabriu INTEGER NOT NULL DEFAULT 0,
      card_criado TEXT,
      registro TEXT,
      itens_trello TEXT NOT NULL DEFAULT '[]',
      comentario TEXT,
      quem_email TEXT NOT NULL,
      quem_nome TEXT NOT NULL,
      em TEXT NOT NULL,
      desfeito_em TEXT
    );
    CREATE INDEX IF NOT EXISTS pedidos_avulsos_producao ON pedidos_avulsos (producao, em);
    CREATE TABLE IF NOT EXISTS rascunhos_do_pedido (
      email TEXT PRIMARY KEY,
      valor TEXT NOT NULL,
      em TEXT NOT NULL
    );
  `);
  const q = {
    gravar: db.prepare('INSERT INTO pedidos_avulsos (id, producao, tipo, classificacao, artes, reabriu, card_criado, registro, itens_trello, quem_email, quem_nome, em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    comComentario: db.prepare('UPDATE pedidos_avulsos SET comentario = ? WHERE id = ?'),
    doComentario: db.prepare('SELECT 1 FROM pedidos_avulsos WHERE comentario = ? LIMIT 1'),
    um: db.prepare('SELECT * FROM pedidos_avulsos WHERE id = ?'),
    desfeito: db.prepare('UPDATE pedidos_avulsos SET desfeito_em = ? WHERE id = ?'),
    rascunho: db.prepare('SELECT valor FROM rascunhos_do_pedido WHERE email = ?'),
    guardarRascunho: db.prepare('INSERT INTO rascunhos_do_pedido (email, valor, em) VALUES (?, ?, ?) ON CONFLICT (email) DO UPDATE SET valor = excluded.valor, em = excluded.em'),
    apagarRascunho: db.prepare('DELETE FROM rascunhos_do_pedido WHERE email = ?'),
    recenteDe: db.prepare('SELECT 1 FROM pedidos_avulsos WHERE producao = ? AND quem_email = ? AND desfeito_em IS NULL AND em >= ? LIMIT 1'),
  };

  /** O que vem do corpo: a classificação e as artes do checklist, ou a recusa. */
  function doCorpo({ artes, classificacao }) {
    if (!ehClassificacao(classificacao)) return { recusa: { status: 400, corpo: { erro: 'O pedido é Arte nova ou Alteração.' } } };
    const itens = artesDoChecklistDoPedido(Array.isArray(artes) ? artes.slice(0, ARTES_NO_MAXIMO) : [], classificacao);
    if (!itens.length) return { recusa: { status: 400, corpo: { erro: 'O pedido precisa de ao menos uma arte.' } } };
    return { classificacao, itens };
  }

  /** As Produções que a sugestão e a claquete igual leem, de agora, com a praça do bloco delas (#282: a praça sem opção
      no Trello em que ficam, os Filmes, os VTs; o pedido é feito no bloco). */
  function candidatas(agora, atracaoDaClaquete, pracas) {
    const hoje = hojeEmSaoPaulo(agora);
    const desde = new Date(agora.getTime() - (DIAS_DA_SUGESTAO + 1) * 86_400_000).toISOString();
    const lista = producoes.paraOPedido(desde, hoje, atracaoDaClaquete);
    return { hoje, lista: pracas ? lista.map((c) => ({ ...c, praca: blocoDoCard(c, pracas) })) : lista };
  }

  /**
   * As Produções parecidas com o rascunho (#211, a regra pura): { praca, atracao, claquete } e a claquete igual.
   * @returns { parecidas: [card da tela], igual: { id, claquete } | null }
   */
  function sugestoes({ praca = '', atracao = '', claquete = '' }, { atracaoDaClaquete = () => '', agora = new Date(), pracas = null } = {}) {
    const escolhida = pracas ? pracaDaSigla(pracas, praca) : null;
    if (escolhida?.semOpcao) claquete = claqueteDaPraca(claquete, escolhida);
    const { hoje, lista } = candidatas(agora, atracaoDaClaquete, pracas);
    const igual = claqueteIgual(lista, claquete, praca);
    return { parecidas: producoesParecidas(lista, { praca, atracao, claquete }, hoje), igual: igual ? { id: igual.id, claquete: igual.claquete } : null };
  }

  /** O registro do pedido, para o desfazer. */
  function registrar({ producao, tipo, classificacao, itens, reabriu = false, card = null, registro = null, itensTrello = [] }, quem) {
    const id = randomUUID();
    q.gravar.run(id, producao, tipo, classificacao, JSON.stringify(itens), reabriu ? 1 : 0, card, registro, JSON.stringify(itensTrello), quem.email, quem.nome, new Date().toISOString());
    return id;
  }

  /**
   * Juntar o pedido a uma Produção que já existe: { producao, artes, classificacao, praca? }.
   * @param ctx { trello, pracas, email, nome, pode: (praca) => pode pedir arte nessa praça, aTela }
   * @returns { status, corpo: { pedido, producao, feito, aviso? } } ou a recusa
   */
  async function juntar(corpo, ctx) {
    const c = doCorpo(corpo);
    if (c.recusa) return c.recusa;
    const p = typeof corpo.producao === 'string' && corpo.producao ? producoes.uma(corpo.producao.trim().slice(0, 100)) : null;
    if (!p || p.arquivada) return NAO_ESTA;
    if (!ctx.pode(p.praca)) return { status: 403, corpo: { erro: 'Pedir arte nesta praça não é do seu papel.' } };
    // a praça do pedido é a do bloco (#282: a Produção dos Filmes se junta pelo pedido dos Filmes)
    if (corpo.praca && nomeComparavel(String(corpo.praca)) !== nomeComparavel(p.praca) && nomeComparavel(String(corpo.praca)) !== nomeComparavel(blocoDoCard(p, ctx.pracas))) return { status: 400, corpo: { erro: `O pedido é do ${corpo.praca}: só se junta a uma Produção da mesma praça.` } };
    const novos = c.itens.filter((item) => producoes.mudancasDaArte(p.id, item, 'incluir'));
    if (!novos.length) return { status: 409, corpo: { erro: 'Essas artes já estão na Produção.', producao: ctx.aTela(p.id) } };
    const reabriu = p.etapa === 'entregue';
    const mudancas = [...novos.map((item) => ({ tipo: 'arte-incluida', antes: null, depois: item })), ...(reabriu ? [{ tipo: 'etapa', antes: 'entregue', depois: 'entrada' }] : []), { tipo: 'pedido', campo: 'juntado', antes: null, depois: c.classificacao }];
    const feito = { eventos: mudancas.map((m) => m.tipo), trello: [] };
    let aviso = '';
    const itensTrello = [];
    if (p.cardId) {
      try {
        if (semTrello(ctx.trello)) throw new Error('o Trello não está configurado');
        const itens = await ctx.trello.itensDoCard(p.cardId);
        const lista = itens[0]?.lista ?? null;
        const existe = new Set(itens.map((i) => chaveDeArte(i.nome)));
        const passos = novos
          .filter((item) => !existe.has(chaveDeArte(item)))
          .map((item) => {
            let posto = null;
            return {
              nome: 'item-incluido',
              fazer: async () => {
                posto = await ctx.trello.incluirItemNoCard(p.cardId, lista, item, false);
                itensTrello.push(posto);
              },
              desfazer: () => (posto?.id ? ctx.trello.apagarItemDoCard(posto.lista, posto.id) : Promise.resolve()),
            };
          });
        if (reabriu) {
          const praca = pracaDasListas(p, ctx.pracas);
          const entrada = praca?.entrada || ctx.trello.config.listas?.padrao || '';
          if (!entrada) passos.push({ erro: `A praça ${p.praca || '(sem praça)'} não tem a lista de entrada na Configuração.` });
          else passos.push({ nome: 'card-movido', fazer: () => ctx.trello.moverCard(p.cardId, entrada), desfazer: praca?.saida ? () => ctx.trello.moverCard(p.cardId, praca.saida) : null });
        }
        const r = await executar(p, passos);
        if (r.erro) {
          itensTrello.length = 0;
          throw new Error(r.erro.replace(/ Nada mudou no PROMeiro\./, ''));
        }
        feito.trello = r.feito;
      } catch (e) {
        aviso = `O pedido ficou só no PROMeiro: ${motivo(e).replace(/^O Trello recusou: /, 'o Trello recusou: ')}`;
        console.warn(`[pedido] o pedido juntado a ${p.claquete} não foi ao Trello: ${motivo(e)}`);
      }
    }
    const quem = { email: ctx.email, nome: ctx.nome };
    producoes.doPROMeiro(p.id, mudancas, quem);
    const pedido = registrar({ producao: p.id, tipo: 'juntar', classificacao: c.classificacao, itens: novos, reabriu, itensTrello }, quem);
    return { status: 200, corpo: { pedido, producao: ctx.aTela(p.id), feito, itens: novos, frase: fraseDasArtes(novos.length, c.classificacao), ...(aviso ? { aviso } : {}) } };
  }

  /**
   * Criar o card novo: { claquete, praca, artes, classificacao, atracao?, prazo? }. A praça sem opção no Trello (#282: os
   * Filmes, os VTs) é o bloco: o card leva a marca dela (a etiqueta Filmes que já existe no quadro; o "VT" na frente da
   * claquete que não começa com ele), vai para a entrada dela (a lista que já existe) e fica com a praça que a claquete
   * diz no Trello (a de sempre: nada de opção nova).
   * @param ctx { trello, email, nome, pracas, pode, aTela, atracoes: [{ nome }], atracaoDaClaquete, etiquetasDoQuadro?, agora? }
   * @returns { status: 201, corpo: { pedido, producao, aviso? } } ou a recusa (a claquete igual: 409 com `igual`)
   */
  async function criar(corpo, ctx) {
    const c = doCorpo(corpo);
    if (c.recusa) return c.recusa;
    const digitada = typeof corpo.claquete === 'string' ? corpo.claquete.replace(/\s+/g, ' ').trim().toUpperCase().slice(0, CLAQUETE_NO_MAXIMO) : '';
    if (!nomeComparavel(digitada)) return { status: 400, corpo: { erro: 'Falta a claquete.' } };
    const escolhida = ctx.pracas.find((x) => nomeComparavel(x.sigla) === nomeComparavel(String(corpo.praca ?? '')));
    if (!escolhida) return { status: 400, corpo: { erro: 'A praça do pedido não é uma das praças da Configuração.' } };
    const claquete = escolhida.semOpcao ? claqueteDaPraca(digitada, escolhida).slice(0, CLAQUETE_NO_MAXIMO) : digitada;
    // a praça do card no Trello: a escolhida ou, na sem opção, a que a claquete diz
    const praca = escolhida.semOpcao ? (pracaDaSigla(ctx.pracas, reconhecerPraca(claquete, ctx.pracas)) ?? escolhida) : escolhida;
    const etiquetas = escolhida.semOpcao && escolhida.regra?.onde === 'etiqueta' ? escolhida.regra.palavras : [];
    if (!ctx.pode(praca.sigla)) return { status: 403, corpo: { erro: 'Pedir arte nesta praça não é do seu papel.' } };
    const pedida = typeof corpo.atracao === 'string' ? corpo.atracao.trim() : '';
    const atracao = pedida ? (ctx.atracoes ?? []).find((a) => nomeComparavel(a.nome) === nomeComparavel(pedida)) : null;
    if (pedida && !atracao) return { status: 404, corpo: { erro: `A atração ${pedida} não está no cadastro das atrações.` } };
    if (corpo.prazo != null && !ehPrazo(corpo.prazo)) return { status: 400, corpo: { erro: 'O prazo precisa ter o dia e a hora (o instante ISO).' } };
    const prazo = corpo.prazo ? new Date(corpo.prazo).toISOString() : null;
    const { lista } = candidatas(ctx.agora ?? new Date(), ctx.atracaoDaClaquete ?? (() => ''), ctx.pracas);
    const igual = claqueteIgual(lista, claquete, escolhida.sigla);
    if (igual) return { status: 409, corpo: { erro: `Já existe ${igual.claquete} aberta ${escolhida.semOpcao ? `em ${escolhida.nome}` : `no ${escolhida.sigla}`}: junte o pedido a ela, ou mude a claquete.`, igual: { id: igual.id, claquete: igual.claquete } } };

    let card = null;
    let registro = null;
    let aviso = '';
    try {
      if (semTrello(ctx.trello) || !ctx.trello.criarCardDoPedido) throw new Error('o Trello não está configurado');
      // a etiqueta da praça sem opção (#282), a que já existe no quadro (pelo nome); sem ela, o card sai sem
      const doQuadro = etiquetas.length ? await Promise.resolve(ctx.etiquetasDoQuadro?.()).catch(() => []) : [];
      const idsDasEtiquetas = (doQuadro ?? []).filter((e) => etiquetas.some((n) => nomeComparavel(n) === nomeComparavel(e.nome))).map((e) => e.id).slice(0, 1);
      const r = await ctx.trello.criarCardDoPedido({ claquete, praca: praca.sigla, artes: c.itens, atracao: atracao?.nome ?? '', prazo, entrada: (escolhida.semOpcao && escolhida.entrada) || praca.entrada || '', etiquetas: idsDasEtiquetas });
      card = r.card;
      registro = r.registro;
      if (r.avisos?.length) console.warn(`[pedido] o card de ${claquete} saiu com avisos: ${r.avisos.join('; ')}`);
    } catch (e) {
      aviso = `A Produção ficou só no PROMeiro, sem card: ${motivo(e).replace(/\.$/, '')}.`;
      console.warn(`[pedido] o card de ${claquete} não foi criado no Trello: ${motivo(e)}`);
    }
    const quem = { email: ctx.email, nome: ctx.nome };
    const id = producoes.criarDoPedido({ claquete, praca: praca.sigla, artes: c.itens, atracao: atracao?.nome ?? null, prazo, cardId: card?.id ?? null, registro, classificacao: c.classificacao, quem, etiquetas: etiquetas.slice(0, 1) });
    const pedido = registrar({ producao: id, tipo: 'criar', classificacao: c.classificacao, itens: c.itens, card: card?.id ?? null, registro }, quem);
    return { status: 201, corpo: { pedido, producao: ctx.aTela(id), frase: fraseDasArtes(c.itens.length, c.classificacao), ...(aviso ? { aviso } : {}) } };
  }

  /**
   * Desfazer o pedido: { pedido }. Só quem pediu, logo depois e uma vez.
   * @param ctx { trello, pracas, email, nome, aTela, agora? }
   * @returns { status, corpo: { desfeito: 'criar' | 'juntar', producao (null: a Produção saiu), comentario?, aviso? } }
   */
  async function desfazer({ pedido }, ctx) {
    const r = typeof pedido === 'string' && pedido ? q.um.get(pedido.trim().slice(0, 100)) : null;
    if (!r || r.quem_email !== String(ctx.email ?? '').trim().toLowerCase()) return { status: 404, corpo: { erro: 'Não há pedido seu para desfazer.' } };
    if (r.desfeito_em) return { status: 409, corpo: { erro: 'Esse pedido já foi desfeito.' } };
    const agora = ctx.agora ?? new Date();
    if (agora.getTime() - Date.parse(r.em) > DESFAZER_MS) return { status: 409, corpo: { erro: 'Já passou o tempo de desfazer o pedido: mexa no card.' } };
    const p = producoes.uma(r.producao);
    if (!p) return NAO_ESTA;
    const itens = lerLista(r.artes).map(String);
    let aviso = '';
    const avisar = (e) => {
      aviso = `O Trello não acompanhou: ${motivo(e)}. Confira o card.`;
      console.warn(`[pedido] o desfazer do pedido de ${p.claquete} não foi ao Trello: ${motivo(e)}`);
    };

    if (r.tipo === 'criar') {
      if (p.etapa !== 'entrada' || p.designers.length) return { status: 409, corpo: { erro: 'Alguém já pegou o card: não dá mais para desfazer o pedido.', producao: ctx.aTela(p.id) } };
      if (r.card_criado) {
        if (semTrello(ctx.trello)) return { status: 503, corpo: { erro: 'O Trello não está configurado: o card não sai de lá, e nada mudou.' } };
        try {
          await ctx.trello.apagarCard(r.card_criado);
        } catch (e) {
          return { status: 502, corpo: { erro: `O Trello recusou apagar o card: ${motivo(e)}. Nada mudou.` } };
        }
      }
      if (r.registro && ctx.trello?.apagarLinhaDaProducao) await ctx.trello.apagarLinhaDaProducao(r.registro).catch(avisar);
      producoes.apagarDoPedido(p.id);
      q.desfeito.run(agora.toISOString(), r.id);
      return { status: 200, corpo: { desfeito: 'criar', producao: null, ...(aviso ? { aviso } : {}) } };
    }

    // o juntar: tira as artes que entraram (as que ainda não foram marcadas) e devolve a reaberta para a Entregue
    const marcadas = new Set(p.artesMarcadas.map(chaveDeArte));
    const naProducao = new Set(p.artes.map(chaveDeArte));
    const saem = itens.filter((i) => naProducao.has(chaveDeArte(i)) && !marcadas.has(chaveDeArte(i)));
    // só a que ainda está na Entrada (ninguém pegou de novo)
    const volta = !!r.reabriu && p.etapa === 'entrada';
    const mudancas = [...saem.map((i) => ({ tipo: 'arte-apagada', antes: i, depois: null })), ...(volta ? [{ tipo: 'etapa', antes: 'entrada', depois: 'entregue' }] : []), { tipo: 'pedido', campo: 'desfeito', antes: r.classificacao, depois: null }];
    if (p.cardId) {
      try {
        if (semTrello(ctx.trello)) throw new Error('o Trello não está configurado');
        const saemK = new Set(saem.map(chaveDeArte));
        const postos = lerLista(r.itens_trello);
        const lidos = await ctx.trello.itensDoCard(p.cardId);
        // só os itens que o pedido pôs no checklist (o que não foi ao Trello não tem o que tirar)
        const passos = lidos
          .filter((i) => postos.some((x) => x.id === i.id) && saemK.has(chaveDeArte(i.nome)))
          .map((i) => ({ nome: 'item-apagado', fazer: () => ctx.trello.apagarItemDoCard(i.lista, i.id), desfazer: () => ctx.trello.incluirItemNoCard(p.cardId, i.lista, i.nome, i.feito) }));
        if (volta) {
          const praca = pracaDasListas(p, ctx.pracas);
          if (praca?.saida) passos.push({ nome: 'card-movido', fazer: () => ctx.trello.moverCard(p.cardId, praca.saida), desfazer: praca.entrada ? () => ctx.trello.moverCard(p.cardId, praca.entrada) : null });
        }
        const x = await executar(p, passos);
        if (x.erro) throw new Error(x.erro.replace(/ Nada mudou no PROMeiro\./, ''));
      } catch (e) {
        avisar(e);
      }
    }
    producoes.doPROMeiro(p.id, mudancas, { email: ctx.email, nome: ctx.nome }, { desfaz: r.id });
    q.desfeito.run(agora.toISOString(), r.id);
    return { status: 200, corpo: { desfeito: 'juntar', producao: ctx.aTela(p.id), comentario: r.comentario ?? null, ...(aviso ? { aviso } : {}) } };
  }

  const minusculo = (email) => String(email ?? '').trim().toLowerCase();
  /** O rascunho da pessoa (#289), limpo, ou null. */
  function rascunhoDe(email) {
    const l = q.rascunho.get(minusculo(email));
    if (!l) return null;
    try {
      return rascunhoLimpo(JSON.parse(l.valor));
    } catch {
      return null;
    }
  }
  /** Guarda o rascunho da pessoa; o vazio (com `anexos` = quantos ela já enviou) apaga. @returns o guardado, ou null */
  function guardarRascunho(email, valor, anexos = 0) {
    const r = rascunhoLimpo(valor);
    if (rascunhoVazio(r, anexos)) {
      q.apagarRascunho.run(minusculo(email));
      return null;
    }
    q.guardarRascunho.run(minusculo(email), JSON.stringify(r), new Date().toISOString());
    return r;
  }
  const apagarRascunho = (email) => void q.apagarRascunho.run(minusculo(email));

  return {
    rascunhoDe,
    guardarRascunho,
    apagarRascunho,
    sugestoes,
    juntar,
    criar,
    desfazer,
    /** O comentário do aviso ao designer, ligado ao pedido (o desfazer o apaga). */
    comComentario: (pedido, comentario) => void q.comComentario.run(comentario, pedido),
    /** O comentário é o aviso ao designer de um pedido (#270: nos Avisos do Hoje, a alteração já diz)? */
    ehAvisoDoPedido: (comentario) => !!q.doComentario.get(comentario),
    /** Quem pediu, há pouco, nesta Produção (#211: os anexos do rascunho sobem depois de salvar)? */
    recenteDe: (producao, email, agora = new Date()) => !!q.recenteDe.get(producao, String(email ?? '').toLowerCase(), new Date(agora.getTime() - DESFAZER_MS).toISOString()),
    /** A frase do aviso ao designer: "Pedido avulso: 2 alterações (CHROMA, SELO)." */
    fraseDoAviso: (itens, classificacao) => `Pedido avulso: ${fraseDasArtes(itens.length, classificacao)} (${itens.map(semOPrefixo).join(', ')}).`,
  };
}
