/*
 * As Pendências no servidor (#593, #594, #596), para quem as vê (`veAsPendencias` em src/modelo/pendencias.ts: o
 * Administrador agindo como ele mesmo, fora da demonstração). GET /api/pendencias devolve a entrada do modelo puro
 * (src/modelo/pendencias.ts), que a tela filtra pela praça e pela busca: as Duplicadas (os casos pendentes do período,
 * sem os ignorados na tela antiga, cada card com o que a comparação mostra, lido das Produções do PROMeiro; desligadas
 * sem a produção da arte; o modo só olhar) e os Resolvidos (os passos que a pessoa deu hoje, servidor/passos-das-pendencias.mjs). Não lê o Trello.
 *
 * As ações das Pendências viram passos aqui: POST /api/pendencias/apagar { producao, fica } é a lixeira das Duplicadas
 * (o apagar de servidor/apagar-do-card.mjs, com o card que fica). POST /api/pendencias/desfazer { passo, item? } desfaz
 * pelos Resolvidos (o passo inteiro, ou o item pelo id dele): antes de o card sair do Trello, a Produção volta; depois,
 * o card é recriado da cópia (#68), com a confirmação da tela. A Produção que voltou por fora (a caixinha do desfazer, o
 * Desfazer do card aberto) conta como desfeita, também quando é apagada de novo depois.
 *
 * A Manutenção (#602, servidor/manutencao-das-pendencias.mjs): a Produção fora do Trello e o apagar que parou no meio,
 * com POST /api/pendencias/manter-sem-card, /tentar-de-novo e /deixar-no-teable { producao } (cada um vira um passo); o
 * apagar da Produção fora do Trello é o /apagar com { lista: 'manutencao' }.
 *
 * GET /api/pendencias/contagem { total } é a bolinha da porta da Configuração (#595): quantos itens as listas com o que
 * resolver têm, contados como a tela conta (`portas`, que o bloco Pendências do Hoje também usa).
 */
import { codigoDoCard } from '../src/modelo/duplicadas.ts';
import { listasComPendencias, quantasPendencias } from '../src/modelo/pendencias.ts';
import { criarManutencao } from './manutencao-das-pendencias.mjs';
import { criarPassosDasPendencias } from './passos-das-pendencias.mjs';
import { json, lerCorpo } from './http.mjs';
import { artesDoChecklist } from './producoes.mjs';

const APAGAR_DA_DUPLICADA = 'apagar-da-duplicada';
/** o apagar da Produção fora do Trello, na Manutenção (#602): o mesmo apagar, com a frase dela */
const APAGAR_FORA_DO_TRELLO = 'apagar-fora-do-trello';

/** O apagar da lixeira das Duplicadas como item de um passo: o alvo é a Produção apagada; a marca, a hora do apagar. */
function tipoDoApagar({ producoes, apagarDoCard, duplicadas }) {
  const apagada = (alvo) => producoes.uma(alvo)?.apagada ?? null;
  return {
    rotulo: ({ contexto: c }) => `${c.claquete}: apagado o card ${c.card}${c.fica ? `. Fica o card ${c.fica}` : ''}`,
    verbo: (alvo) => (apagada(alvo)?.trello === 'feito' ? 'Recriar o card' : 'Devolver a Produção'),
    // a apagada deste passo não existe mais: voltou, ou voltou e foi apagada de novo (aí o passo é o do apagar novo)
    voltou: (alvo, marca) => apagada(alvo)?.em !== marca,
    conferir: (alvo, marca) => apagarDoCard.mudouDesde(alvo, marca),
    // o recriar mostra antes o que volta e o que não volta (a confirmação do Recriar das Duplicadas)
    confirma(alvo) {
      const a = apagada(alvo);
      const r = a?.trello === 'feito' ? duplicadas().acao(a.registro) : null;
      return r?.apagado ? { codigo: r.apagado.codigo, claquete: r.claquete, praca: r.praca, fica: r.fica, religadas: r.apagado.religadas, roteiros: r.apagado.roteiros, pdfs: r.apagado.pdfs } : null;
    },
    desfazer: (alvo, por) => apagarDoCard.desfazerOuRecriar(alvo, { por }),
  };
}

/**
 * @param deps.db o SQLite do PROMeiro (os passos dos Resolvidos e o roteiro guardado de cada card)
 * @param deps.duplicadas () => o módulo das Duplicadas de agora (`ligado`, `soOlhar`, `casosPendentes`, `acao`)
 * @param deps.producoes o módulo das Produções (`dasVarias`, `uma`)
 * @param deps.apagarDoCard o apagar da Produção (servidor/apagar-do-card.mjs)
 * @param deps.veAsPendencias (eu) => quem pede vê as Pendências
 * @param deps.porDe (eu) => { email, nome }: quem fez, como o Registro guarda
 * @param deps.relogio () => o instante de agora
 * @returns { ler, portas, atende, rota, registrar }: `ler(eu)` monta a entrada ({ itens, desligadas, soOlhar }); `portas()`, as
 *   listas com itens (as linhas do bloco Pendências do Hoje); `atende(caminho)`, se o caminho é das Pendências; `rota` responde ao GET, à contagem,
 *   ao apagar e ao desfazer; `registrar` guarda um passo pronto (os testes: o lote de vários registros)
 */
export function criarPendencias({ db, duplicadas, producoes, apagarDoCard, veAsPendencias, porDe, relogio }) {
  const manutencao = criarManutencao({ db, producoes, apagarDoCard, registrar: (p) => passos.registrar(p), porDe, relogio });
  const doApagar = tipoDoApagar({ producoes, apagarDoCard, duplicadas });
  const passos = criarPassosDasPendencias({
    db,
    relogio,
    tipos: {
      [APAGAR_DA_DUPLICADA]: doApagar,
      [APAGAR_FORA_DO_TRELLO]: { ...doApagar, rotulo: ({ contexto: c }) => `${c.claquete}: apagada a Produção${c.card ? ` do card ${c.card}` : ''}, que já tinha saído do Trello` },
      ...manutencao.tipos,
    },
  });
  const envioDoCard = db.prepare('SELECT em FROM envios WHERE card_id = ? ORDER BY em DESC LIMIT 1');

  function cardDoCaso(l, p) {
    return {
      card: l.card,
      producao: p?.id ?? null,
      codigo: codigoDoCard(l.card),
      claquete: l.claquete,
      entrada: l.entrada ?? null,
      etapa: p?.etapa ?? (l.arquivado ? 'arquivada' : l.entregue ? 'entregue' : 'entrada'),
      designers: l.designers ?? [],
      roteiro: envioDoCard.get(l.card)?.em ?? null,
      artes: p ? artesDoChecklist({ artes: p.artes, artesMarcadas: p.artesMarcadas, etapa: p.etapa }).map((a) => ({ nome: a.nome, entregue: a.marcada })) : [],
      url: `https://trello.com/c/${encodeURIComponent(l.card)}`,
    };
  }

  async function ler(eu) {
    const d = duplicadas();
    const casos = await d.casosPendentes();
    const daProducao = producoes.dasVarias(casos.flatMap((k) => k.linhas.map((l) => l.producao).filter(Boolean)));
    return {
      itens: {
        duplicadas: casos.map((k) => ({
          id: k.id,
          titulo: k.linhas[0].claquete,
          praca: k.praca,
          cards: k.linhas.map((l) => cardDoCaso(l, l.producao ? daProducao.get(l.producao) : null)),
        })),
        manutencao: manutencao.ler({ quem: eu?.email ?? null, casos }),
        // sem quem lê (a contagem de fora da tela), sem os passos de alguém
        resolvidos: eu ? passos.doDia(eu.email) : [],
      },
      desligadas: d.ligado ? [] : ['duplicadas'],
      soOlhar: !!d.soOlhar,
    };
  }

  /** A lixeira das Duplicadas (e o apagar da Produção fora do Trello, com `lista: 'manutencao'`): apaga a Produção (o card
      sai do Trello depois do desfazer, a linha do Teable também) e guarda o passo. */
  function apagar({ producao, fica, lista }, eu) {
    const daManutencao = lista === 'manutencao';
    const id = typeof producao === 'string' ? producao.trim().slice(0, 100) : '';
    if (!id) return { status: 400, corpo: { erro: 'Falta a Produção.' } };
    const queFica = typeof fica === 'string' ? fica.trim().slice(0, 100) || null : null;
    const r = apagarDoCard.apagar(id, { trello: true, linhaDoTeable: true, fica: queFica, por: porDe(eu) });
    const p = r.status === 200 ? producoes.uma(id) : null;
    if (p?.apagada) {
      const codigo = (x) => (x?.cardId ? codigoDoCard(x.cardId) : '');
      const daFica = queFica ? codigo(producoes.uma(queFica)) : '';
      const contexto = { claquete: p.claquete, card: codigo(p), fica: daFica || null };
      passos.registrar({ quem: eu.email, lista: daManutencao ? 'manutencao' : 'duplicadas', itens: [{ tipo: daManutencao ? APAGAR_FORA_DO_TRELLO : APAGAR_DA_DUPLICADA, alvo: id, marca: p.apagada.em, contexto }] });
    }
    return r;
  }

  /** O desfazer dos Resolvidos: `item`, quando vem, é o id de um item do passo. */
  function desfazer({ passo, item = null }, eu) {
    if (item !== null && !(typeof item === 'string' && /^\d{1,12}$/.test(item))) return { status: 400, corpo: { erro: 'Diga qual registro do passo desfazer.' } };
    return passos.desfazer(String(passo ?? ''), { item, quem: eu.email, por: porDe(eu) });
  }

  const ACOES = { '/api/pendencias/apagar': apagar, '/api/pendencias/desfazer': desfazer, ...manutencao.acoes };

  const LEITURAS = ['/api/pendencias', '/api/pendencias/contagem'];
  /** Os caminhos das Pendências: as leituras e as ações. */
  const atende = (caminho) => LEITURAS.includes(caminho) || caminho in ACOES;

  /** As listas com itens, em todas as praças e sem os passos de alguém: o que as portas mostram. */
  const portas = async () => listasComPendencias(await ler());

  async function rota(req, res, eu, caminho) {
    const acao = ACOES[caminho];
    if (req.method !== (acao ? 'POST' : 'GET')) return json(res, 405, { erro: 'Método não permitido.' });
    if (!veAsPendencias(eu)) return json(res, 403, { erro: 'As Pendências são só do Administrador.' });
    try {
      if (caminho === '/api/pendencias/contagem') return json(res, 200, { total: quantasPendencias(await portas()) });
      if (!acao) return json(res, 200, await ler(eu));
      const r = await acao((await lerCorpo(req, 4096, 'Pedido')) ?? {}, eu);
      return json(res, r.status, r.corpo);
    } catch (e) {
      console.warn(`[pendencias] ${e instanceof Error ? e.message : e}`);
      return json(res, e?.status ?? 502, { erro: `Não consegui ${acao ? 'terminar' : 'ler as Pendências'}: ${e instanceof Error ? e.message : e}` });
    }
  }

  return { ler, portas, atende, rota, registrar: passos.registrar };
}
