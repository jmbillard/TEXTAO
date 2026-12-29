/*
 * As Pendências no servidor (#593, #594, #596), para quem as vê (`veAsPendencias` em src/modelo/pendencias.ts: o
 * Administrador agindo como ele mesmo, fora da demonstração). GET /api/pendencias devolve a entrada do modelo puro
 * (src/modelo/pendencias.ts), que a tela filtra pela praça e pela busca: as Produções com falta (#597: as não
 * arquivadas nem apagadas que entraram nos últimos 90 dias sem atração, com a atração lida como na tela, ou, #598, com
 * Roteiro e sem redator; os nomes do cadastro vão junto, para o seletor de atração), as Duplicadas (os casos pendentes
 * da janela, servidor/duplicadas-das-pendencias.mjs, cada card com o que a comparação mostra, lido das Produções do
 * PROMeiro; desligadas sem a produção da arte) e os Resolvidos (os passos que a pessoa deu hoje,
 * servidor/passos-das-pendencias.mjs). A leitura não pede nada à API do Trello: a Manutenção lê o card pelo que o
 * PROMeiro já guardou, e as Atrações leem as claquetes da fila e da produção no Teable (servidor/sem-cadastro.mjs).
 *
 * As ações das Pendências viram passos aqui: POST /api/pendencias/ligar { producoes: [id], campo, valor } preenche o que
 * falta nas Produções (`CAMPOS`: a atração, pela rota do card aberto; a atração sem key fica sem key: só as Produções
 * pedidas são ligadas; o redator, #598, servidor/redator-das-pendencias.mjs, na meta do Roteiro ligado, como a revisão
 * grava), um passo com um item por Produção (o do redator, um por Roteiro); o desfazer volta cada uma a como estava (sem
 * escolha; o Roteiro sem redator) e tira do Teable só o link que o ligar pôs. Logo depois de a pessoa cadastrar a atração pelo seletor, a Produção que passou a
 * achar a atração pela claquete ainda se liga a ela. POST /api/pendencias/apagar
 * { producao, fica } é a lixeira das Duplicadas (o apagar de servidor/apagar-do-card.mjs, com o card que fica): antes,
 * o card que sai e o que fica são conferidos no Trello (só o 404 conta: o card que sumiu ganha a marca "fora do
 * Trello", e nada se apaga); com o Trello fora, segue sem conferir e diz. O Apagar do card aberto com "também no Trello"
 * (`apagarNoCard`) também vira um passo, do mesmo tipo. POST /api/pendencias/desfazer { passo, item? } desfaz pelos
 * Resolvidos (o passo inteiro, ou o item pelo id dele): antes de o card sair do Trello, a Produção volta; depois, o card
 * é recriado da cópia (#68, servidor/copia-do-card.mjs), com a confirmação da tela. A Produção que voltou por fora (a
 * caixinha do desfazer, o Desfazer do card aberto) conta como desfeita, também quando é apagada de novo depois.
 * POST /api/pendencias/juntar { producao, fica, escolhas?, artes?, visto?, pedido? } é o Juntar das Duplicadas (#495, servidor/juntar-cards.mjs): o passo
 * desfaz a junção, no prazo dela.
 *
 * As Atrações (#600, #601, servidor/atracoes-das-pendencias.mjs): as atrações do cadastro sem key, sem projeto, sem output
 * ou sem categoria; POST /api/pendencias/atracao { atracao, campo, valor, mesmoAssim? } grava pelo cadastro de atrações
 * (as keys numa lista, o caminho ou a categoria num texto) e guarda o passo. A entrada leva os caminhos das pastas de
 * todas as atrações (`caminhos`), para o autocompletar e o sistema de quem vê.
 * A Manutenção (#602, servidor/manutencao-das-pendencias.mjs): a Produção fora do Trello e o apagar que parou no meio,
 * com POST /api/pendencias/manter-sem-card, /tentar-de-novo, /deixar-no-teable, /voltar-o-trello e /deixar-o-trello { producao } (cada um vira um passo); o
 * apagar da Produção fora do Trello (só no PROMeiro) é o /apagar com { lista: 'manutencao' }. Cada ação devolve o passo
 * ({ lista, itens }) e o `agir` o guarda nos Resolvidos.
 *
 * GET /api/pendencias/contagem { total } é a bolinha da porta da Configuração (#595): quantos itens as listas com o que
 * resolver têm, contados como a tela conta (`portas`, que o bloco Pendências do Hoje também usa). A contagem não monta
 * os palpites das Atrações nem lê o Sem cadastro.
 */
import { codigoDoCard } from '../src/modelo/duplicadas.ts';
import { CAMPO_DA_PRODUCAO, claquetesRepetidas, DIGA_O_QUE_FALTA, doMesmoRoteiro, faltasDaProducao, listasComPendencias, MAXIMO_DO_LOTE, quantasPendencias } from '../src/modelo/pendencias.ts';
import { nomeComparavel } from '../src/modelo/ligarPeloNome.ts';
import { caminhosDasAtracoes, criarAtracoesDasPendencias } from './atracoes-das-pendencias.mjs';
import { criarManutencao, idDe } from './manutencao-das-pendencias.mjs';
import { criarPassosDasPendencias, inicioDaJanela } from './passos-das-pendencias.mjs';
import { criarRedatorDasPendencias, DAR_O_REDATOR } from './redator-das-pendencias.mjs';
import { json, lerCorpo } from './http.mjs';
import { artesDoChecklist } from './producoes.mjs';
import { ESPERA_DO_TRELLO_MS } from './apagar-do-card.mjs';
import { CORPO_DO_JUNTAR, DESFAZER_MS } from './juntar-cards.mjs';

/** O corpo do ligar: o lote cheio, com cada id no tamanho máximo que o servidor lê (100 letras). */
const CORPO_DO_LOTE = MAXIMO_DO_LOTE * 128 + 1024;
/** O maior pedido das ações que levam mais que os ids. */
const TAMANHO_DO_CORPO = { '/api/pendencias/ligar': CORPO_DO_LOTE, '/api/pendencias/juntar': CORPO_DO_JUNTAR };

const APAGAR_DA_DUPLICADA = 'apagar-da-duplicada';
const JUNTAR_DA_DUPLICADA = 'juntar-da-duplicada';
const LIGAR_A_ATRACAO = 'ligar-a-atracao';

/** O apagar da lixeira das Duplicadas (e o do card aberto com o Trello) como item de um passo: o alvo é a Produção
    apagada; a marca, a hora do apagar. */
function tipoDoApagar({ producoes, apagarDoCard, cardParaRecriar }) {
  const apagada = (alvo) => producoes.uma(alvo)?.apagada ?? null;
  return {
    rotulo: ({ contexto: c }) => `${c.claquete}: apagado o card ${c.card}${c.fica ? `. Fica o card ${c.fica}` : ''}`,
    verbo: ({ alvo }) => (apagada(alvo)?.trello === 'feito' ? 'Recriar o card' : 'Devolver a Produção'),
    // a apagada deste passo não existe mais: voltou, ou voltou e foi apagada de novo (aí o passo é o do apagar novo)
    voltou: ({ alvo, marca }) => apagada(alvo)?.em !== marca,
    conferir: ({ alvo, marca }) => apagarDoCard.mudouDesde(alvo, marca),
    // o recriar mostra antes o que volta e o que não volta (a confirmação do Recriar)
    confirma({ alvo }) {
      const a = apagada(alvo);
      return a?.trello === 'feito' ? cardParaRecriar(a.registro) : null;
    },
    // a caixinha do desfazer vale até o prazo dela, mesmo virando o dia
    caixinhaMs: ESPERA_DO_TRELLO_MS,
    desfazer: ({ alvo }, por) => apagarDoCard.desfazerOuRecriar(alvo, { por }),
  };
}

/** O juntar das Duplicadas (#495) como item de um passo: o alvo é a Produção que saiu; a marca, a hora da junção. O
    desfazer é o do juntar (servidor/juntar-cards.mjs), no prazo dele. */
function tipoDoJuntar({ juntarCards }) {
  return {
    rotulo: ({ contexto: c }) => `${c.claquete}: juntado a ${c.fica}`,
    verbo: () => 'Desfazer a junção',
    voltou: ({ alvo, marca }) => juntarCards.voltou(alvo, marca),
    conferir: ({ alvo, marca }) => juntarCards.mudouDesde(alvo, marca),
    caixinhaMs: DESFAZER_MS,
    async desfazer({ alvo }, por) {
      const r = await juntarCards.desfazer({ producao: alvo }, { por });
      return r.status === 200 ? { producao: alvo } : { erro: r.corpo.erro };
    },
  };
}

/**
 * A atração ligada pelas Produções sem atração como item de um passo: o alvo é a Produção; a marca, a atração ligada; o
 * contexto diz se o link já estava no Teable. A atração de agora é lida como a lista lê (`atracaoLida`).
 */
function tipoDoLigar({ producoes, ligarAtracao, atracaoLida }) {
  return {
    rotulo: ({ contexto: c }) => `${c.claquete}${c.repetida && c.codigo ? ` (${c.codigo})` : ''}: atração ${c.atracao}`,
    verbo: () => 'Desligar a atração',
    // desligada por fora (o card aberto): voltou à lista
    voltou: ({ alvo }) => !atracaoLida(alvo),
    conferir({ alvo, marca }) {
      const p = producoes.uma(alvo);
      if (!p || p.apagada) return 'A Produção não está mais no PROMeiro.';
      return p.atracao === marca ? null : `A atração mudou depois: agora é ${atracaoLida(alvo) || 'nenhuma'}.`;
    },
    // volta a Produção a como estava antes de ligar: sem escolha, e sem o link que o ligar pôs no Teable
    async desfazer({ alvo, contexto }, por) {
      const r = await ligarAtracao({ producao: alvo, atracao: null, manterNoTeable: !!contexto?.noTeableJaEstava }, por);
      return r.status === 200 ? {} : { erro: r.corpo?.erro ?? 'O PROMeiro não desligou a atração.' };
    },
  };
}

/**
 * @param deps.db o SQLite do PROMeiro (os passos dos Resolvidos e o roteiro guardado de cada card)
 * @param deps.casosDasDuplicadas async () => os casos pendentes das Duplicadas (servidor/duplicadas-das-pendencias.mjs),
 *   ou null sem a produção da arte (a aba desligada)
 * @param deps.cardParaRecriar (id) => o card apagado como a confirmação do Recriar mostra (servidor/copia-do-card.mjs)
 * @param deps.cardNoTrello async (card) => o card ainda existe no Trello (só o 404 diz que não), ou null sem o Trello
 * @param deps.producoes o módulo das Produções (`dasVarias`, `uma`)
 * @param deps.apagarDoCard o apagar da Produção (servidor/apagar-do-card.mjs)
 * @param deps.juntarCards o juntar cards (servidor/juntar-cards.mjs: `juntar`, `desfazer`, `mudouDesde`, `voltou`)
 * @param deps.atracaoDaClaquete async () => (claquete) => a atração que a claquete acha, com o vocabulário de agora
 * @param deps.ligarAtracao async ({ producao, atracao, manterNoTeable? }, quem) => { status, corpo }: a rota do card aberto
 * @param deps.cadastrouAgora (nome, email) => a pessoa acabou de cadastrar a atração pelo seletor
 * @param deps.metaDoRoteiro, deps.roteiroMudou o que o redator das Produções sem redator (#598) usa para gravar no
 *   Roteiro: servidor/redator-das-pendencias.mjs
 * @param deps.veAsPendencias (eu) => quem pede vê as Pendências
 * @param deps.porDe (eu) => { email, nome }: quem fez, como o Registro guarda
 * @param deps.relogio () => o instante de agora
 * @param deps.pessoas async () => as pessoas com o e-mail (a cor da bolinha), a mesma lista do card: a bolinha do redator
 * @param deps.atracoes o que a aba Atrações (#600, servidor/atracoes-das-pendencias.mjs) lê: { cadastros, semCadastro,
 *   pracas }; o cadastro também dá os nomes do seletor das Produções, e as Produções que a key liga são as sem atração
 *   da aba Produções
 * @returns { ler, portas, rota, registrar, apagarNoCard, caminhos }: `ler(eu)` monta a entrada ({ itens, desligadas });
 *   `portas()`, as listas com itens (as linhas do bloco Pendências do Hoje); `caminhos`, os caminhos das Pendências;
 *   `rota` responde ao GET, à contagem, ao apagar e ao desfazer; `registrar` guarda um passo pronto (os testes: o lote de
 *   vários registros); `apagarNoCard(id, trello, eu)` é o Apagar do card aberto, com o passo quando vai ao Trello
 */
export function criarPendencias({ db, casosDasDuplicadas, cardParaRecriar, cardNoTrello = async () => null, producoes, apagarDoCard, juntarCards, atracaoDaClaquete = async () => () => '', ligarAtracao, cadastrouAgora = () => false, metaDoRoteiro = () => null, roteiroMudou = () => {}, veAsPendencias, porDe, relogio, pessoas = async () => [], atracoes: deAtracoes }) {
  /** a leitura da claquete com o vocabulário do pedido de agora (cada pedido relê antes, `lerOVocabulario`) */
  let daClaquete = () => '';
  const lerOVocabulario = async () => void (daClaquete = await atracaoDaClaquete());
  const atracaoLida = (id) => producoes.umaDasPendencias(id, daClaquete)?.atracao || '';
  const manutencao = criarManutencao({ db, producoes, apagarDoCard, juntarCards, porDe, relogio });
  const atracoes = criarAtracoesDasPendencias({ cadastros: deAtracoes.cadastros, pracas: deAtracoes.pracas });
  /** O cadastro das atrações, lido uma vez por pedido (os nomes do seletor das Produções e a aba Atrações). */
  const lerCadastro = async () => {
    const c = deAtracoes.cadastros();
    return c?.ligado ? await c.ler() : null;
  };
  const redator = criarRedatorDasPendencias({ metaDoRoteiro, roteiroMudou });
  const tipos = {
    [APAGAR_DA_DUPLICADA]: tipoDoApagar({ producoes, apagarDoCard, cardParaRecriar }),
    [JUNTAR_DA_DUPLICADA]: tipoDoJuntar({ juntarCards }),
    [LIGAR_A_ATRACAO]: tipoDoLigar({ producoes, ligarAtracao, atracaoLida }),
    [DAR_O_REDATOR]: redator.tipo,
    ...manutencao.tipos,
    ...atracoes.tipos,
  };
  const passos = criarPassosDasPendencias({ db, relogio, tipos });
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
      ...(p?.foraDoTrello ? { foraDoTrello: true } : {}),
    };
  }

  /** As Produções da janela das Pendências, com a atração lida como na tela. */
  const daJanela = () => producoes.dasPendencias(inicioDaJanela(relogio()), daClaquete);
  /** O que se grava em cada campo que falta numa Produção (a falta é a do modelo, `CAMPO_DA_PRODUCAO`): o tipo do passo
      e o gravar, de um grupo de Produções (`grupo`: as que um item só resolve; sem ele, cada Produção é um item). */
  const CAMPOS = {
    atracao: {
      tipo: LIGAR_A_ATRACAO,
      // a Produção que passou a achar pela claquete a atração que a pessoa acabou de cadastrar ainda se liga a ela
      aceitaSemFalta: (p, valor, eu) => p.escolhida === null && nomeComparavel(p.atracao) === nomeComparavel(valor) && cadastrouAgora(valor, eu.email),
      async gravar([{ id }], valor, eu) {
        const r = await ligarAtracao({ producao: id, atracao: valor }, eu);
        const ligada = r.status === 200 ? producoes.uma(id)?.atracao : null;
        return ligada ? { alvo: id, marca: ligada, contexto: { atracao: ligada, ...(r.corpo.feito?.noTeableJaEstava ? { noTeableJaEstava: true } : {}) } } : { recusa: r };
      },
    },
    // o redator vai para o Roteiro ligado, pelo caminho da revisão, e vale para todas as Produções dele (uma por praça);
    // qualquer nome, como o "Usar «nome»" da revisão
    redator: {
      tipo: DAR_O_REDATOR,
      grupo: doMesmoRoteiro,
      gravar(grupo, valor, eu) {
        const { roteiro } = grupo[0];
        if (!redator.dar(roteiro, valor, porDe(eu))) return { recusa: { status: 409, corpo: { erro: 'O Roteiro desta Produção não está mais no PROMeiro.' } } };
        return { alvo: roteiro, marca: valor, contexto: { redator: valor, ...(grupo.length > 1 ? { claquetes: grupo.map((p) => p.claquete) } : {}) } };
      },
    },
  };
  const falta = (campo) => (p) => faltasDaProducao(p).includes(campo);
  const producaoDaLista = (p) => ({ id: p.id, claquete: p.claquete, praca: p.praca, codigo: p.cardId ? codigoDoCard(p.cardId) : '', url: p.cardId ? `https://trello.com/c/${encodeURIComponent(p.cardId)}` : null, entrega: p.entrega, faltas: faltasDaProducao(p), roteiro: p.roteiro ?? null });

  /** A entrada da tela. `contar`: só o que as portas contam (as Atrações sem palpites nem o Sem cadastro). */
  async function ler(eu, { contar = false } = {}) {
    await lerOVocabulario();
    const [dasDuplicadas, cadastro, sem] = await Promise.all([casosDasDuplicadas(), lerCadastro(), contar || !deAtracoes.cadastros()?.ligado ? [] : deAtracoes.semCadastro()]);
    const casos = dasDuplicadas ?? [];
    const comFalta = daJanela().filter((p) => faltasDaProducao(p).length);
    const producoesSemAtracao = comFalta.filter(falta('atracao'));
    const daProducao = producoes.dasVarias(casos.flatMap((k) => k.linhas.map((l) => l.producao).filter(Boolean)));
    const daAtracao = !cadastro ? [] : contar ? atracoes.contar(cadastro) : atracoes.ler({ cadastro, semCadastro: sem, producoesSemAtracao: producoesSemAtracao.map(({ id, claquete, praca }) => ({ id, claquete, praca })) });
    const resposta = {
      itens: {
        atracoes: daAtracao,
        producoes: comFalta.map(producaoDaLista),
        duplicadas: casos.map((k) => ({
          id: k.id,
          titulo: k.linhas[0].claquete,
          praca: k.praca,
          cards: k.linhas.map((l) => cardDoCaso(l, l.producao ? daProducao.get(l.producao) : null)),
        })),
        manutencao: manutencao.ler({ quem: eu?.email ?? null, casos, desde: inicioDaJanela(relogio()) }),
        // sem quem lê (a contagem de fora da tela), sem os passos de alguém
        resolvidos: eu ? await passos.doDia(eu.email) : [],
      },
      desligadas: [...(cadastro ? [] : ['atracoes']), ...(dasDuplicadas ? [] : ['duplicadas'])],
      atracoes: (cadastro?.atracoes ?? []).map((a) => a.nome),
      categorias: cadastro?.categorias ?? [],
      caminhos: cadastro && !contar ? caminhosDasAtracoes(cadastro) : [],
    };
    return { ...resposta, pessoas: contar ? [] : await pessoas(resposta.itens) };
  }

  /**
   * Preenche o `campo` que falta nas Produções com o `valor` (a atração pela rota do card aberto; o redator no Roteiro
   * ligado) e guarda um passo, um item por Produção (o do redator, um por Roteiro). A atração sem key continua sem key. Se uma recusa no meio, as de
   * antes ficam no passo.
   */
  async function ligar({ producoes: pedidas, campo, valor }, eu) {
    const c = Object.hasOwn(CAMPOS, campo) ? CAMPOS[campo] : null;
    if (!c) return { status: 400, corpo: { erro: DIGA_O_QUE_FALTA } };
    const { oQue, falta: aFalta } = CAMPO_DA_PRODUCAO[campo];
    const ids = Array.isArray(pedidas) ? [...new Set(pedidas.filter((x) => typeof x === 'string').map((x) => x.trim().slice(0, 100)).filter(Boolean))] : [];
    if (ids.length > MAXIMO_DO_LOTE) return { status: 400, corpo: { erro: `Até ${MAXIMO_DO_LOTE} Produções de uma vez.` } };
    // o nome numa linha só, com um espaço entre as palavras
    const nome = typeof valor === 'string' ? valor.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
    if (!ids.length || !nome) return { status: 400, corpo: { erro: ids.length ? `Falta ${oQue}.` : 'Falta a Produção.' } };
    await lerOVocabulario();
    const janela = daJanela();
    const lista = janela.filter(falta(campo));
    const repetidas = claquetesRepetidas(lista);
    const alvos = ids.map((id) => lista.find((x) => x.id === id) ?? janela.find((x) => x.id === id && c.aceitaSemFalta?.(x, nome, eu)));
    if (alvos.some((p) => !p)) return { status: 409, corpo: { erro: ids.length > 1 ? `Alguma destas Produções não está mais ${aFalta}.` : `Esta Produção não está mais ${aFalta}.` } };
    // um item por grupo (o do redator: o Roteiro), na ordem do pedido
    const grupos = [];
    for (const p of alvos) if (!grupos.some((g) => g.includes(p))) grupos.push(c.grupo ? c.grupo(lista, p) : [p]);
    const itens = [];
    let recusa = null;
    for (const grupo of grupos) {
      const g = await c.gravar(grupo, nome, eu);
      if (g.recusa) {
        recusa = g.recusa;
        break;
      }
      const [p] = grupo;
      const contexto = { claquete: p.claquete, codigo: p.cardId ? codigoDoCard(p.cardId) : '', repetida: repetidas.has(p.claquete), ...g.contexto };
      itens.push({ tipo: c.tipo, alvo: g.alvo, marca: g.marca, contexto });
    }
    const passo = itens.length ? { lista: 'producoes', itens } : null;
    if (recusa) return itens.length ? { status: recusa.status, corpo: { erro: `Gravei ${itens.length} de ${grupos.length} e parei: ${recusa.corpo?.erro ?? 'o servidor recusou.'}` }, passo } : recusa;
    return { status: 200, corpo: { passo: null }, passo };
  }

  const codigoDe = (p) => (p?.cardId ? codigoDoCard(p.cardId) : '');
  /** O apagar que vai ao Trello como passo, com o card que fica (`fica`, a Produção) quando há. */
  function passoDoApagar(id, lista, fica) {
    const p = producoes.uma(id);
    if (!p?.apagada) return null;
    const contexto = { claquete: p.claquete, card: codigoDe(p), fica: (fica && codigoDe(producoes.uma(fica))) || null };
    return { lista, itens: [{ tipo: APAGAR_DA_DUPLICADA, alvo: id, marca: p.apagada.em, contexto }] };
  }

  /**
   * Os cards destas Produções no Trello, antes de apagar: o que respondeu 404 ganha a marca "fora do Trello".
   * @returns { sumiram: [Produção] } | { semConferir: o porquê } (o Trello fora ou sem configurar)
   */
  async function conferirNoTrello(ids) {
    const comCard = ids.map((id) => producoes.uma(id)).filter((p) => p?.cardId && !p.foraDoTrello);
    let existem;
    try {
      existem = await Promise.all(comCard.map((p) => cardNoTrello(p.cardId)));
    } catch (e) {
      return { semConferir: e instanceof Error ? e.message : String(e) };
    }
    if (existem.some((x) => x === null)) return { semConferir: 'o Trello não está configurado' };
    const sumiram = comCard.filter((_, i) => existem[i] === false);
    for (const p of sumiram) producoes.marcarForaDoTrello(p.id, 'apagado');
    return { sumiram };
  }

  /** A lixeira das Duplicadas: confere no Trello o card que sai e o que fica, apaga a Produção (o card sai do Trello
      depois do desfazer, a linha do Teable também) e devolve o passo. */
  async function apagarDaDuplicada({ producao, fica }, eu) {
    const id = idDe(producao);
    if (!id) return { status: 400, corpo: { erro: 'Falta a Produção.' } };
    const queFica = typeof fica === 'string' ? fica.trim().slice(0, 100) || null : null;
    const conferido = await conferirNoTrello([id, ...(queFica ? [queFica] : [])]);
    if (conferido.sumiram?.length) {
      const codigos = conferido.sumiram.map(codigoDe);
      const quais = codigos.length > 1 ? `os cards ${codigos.join(' e ')} não existem` : `o card ${codigos[0]} não existe`;
      return { status: 409, corpo: { erro: `Não apaguei: ${quais} mais no Trello. O caso foi relido.` } };
    }
    if (conferido.semConferir) console.warn(`[pendencias] apagou sem conferir os cards no Trello: ${conferido.semConferir}`);
    const r = apagarDoCard.apagar(id, { trello: true, linhaDoTeable: true, fica: queFica, por: porDe(eu) });
    const passo = r.status === 200 ? passoDoApagar(id, 'duplicadas', queFica) : null;
    if (!passo) return r;
    const aviso = conferido.semConferir ? { aviso: `Não conferi os cards no Trello: ${conferido.semConferir}.` } : {};
    return { ...r, corpo: { ...r.corpo, ...aviso }, passo };
  }

  /** O Juntar das Duplicadas (#495): o card que sai entra no que fica (servidor/juntar-cards.mjs) e devolve o passo. */
  async function juntarDaDuplicada({ producao, fica, escolhas, artes, visto, pedido }, eu) {
    const id = idDe(producao);
    const destino = idDe(fica);
    if (!id || !destino) return { status: 400, corpo: { erro: 'Falta o card que sai e o que fica.' } };
    const r = await juntarCards.juntar({ producao: id, destino, escolhas, artes, visto, pedido }, { por: porDe(eu), eu });
    if (r.status !== 200) return r;
    const contexto = { claquete: producoes.uma(id).claquete, fica: producoes.uma(destino).claquete };
    return { ...r, passo: { lista: 'duplicadas', itens: [{ tipo: JUNTAR_DA_DUPLICADA, alvo: id, marca: r.corpo.em, contexto }] } };
  }

  /** A lixeira das Pendências, pela lista do item: a das Duplicadas, ou o Apagar da Produção fora do Trello (só no
      PROMeiro, na Manutenção). */
  const APAGAR = { duplicadas: apagarDaDuplicada, manutencao: manutencao.apagar };
  const apagar = (corpo, eu) => (Object.hasOwn(APAGAR, corpo.lista ?? 'duplicadas') ? APAGAR[corpo.lista ?? 'duplicadas'](corpo, eu) : { status: 400, corpo: { erro: 'Esta lista não apaga.' } });

  /** O desfazer dos Resolvidos: `item`, quando vem, é o id de um item do passo. */
  async function desfazer({ passo, item = null }, eu) {
    if (item !== null && !(typeof item === 'string' && /^\d{1,12}$/.test(item))) return { status: 400, corpo: { erro: 'Diga qual registro do passo desfazer.' } };
    await lerOVocabulario();
    return passos.desfazer(String(passo ?? ''), { item, quem: eu.email, por: porDe(eu) });
  }

  /** A falta de uma atração gravada vira um passo, como as outras ações. */
  async function gravarNaAtracao(corpo, eu) {
    const r = await atracoes.gravar(corpo, eu);
    if (r.conferir) return { status: 200, corpo: { conferir: r.conferir } };
    if (!r.itens) return r;
    return { status: 200, corpo: { feito: true, ...(r.gravado ? { gravado: r.gravado } : {}) }, passo: { lista: 'atracoes', itens: r.itens } };
  }

  const ACOES = { '/api/pendencias/ligar': ligar, '/api/pendencias/apagar': apagar, '/api/pendencias/juntar': juntarDaDuplicada, '/api/pendencias/desfazer': desfazer, '/api/pendencias/atracao': gravarNaAtracao, ...manutencao.acoes };

  /**
   * Faz a ação e guarda o passo que ela devolve ({ lista, itens }), com o `junto` (o que a ação grava no PROMeiro) na
   * mesma transação: o id do passo vai no corpo, para a caixinha do Desfazer.
   */
  async function agir(acao, corpo, eu) {
    const { passo, junto, ...r } = await acao(corpo, eu);
    return passo ? { ...r, corpo: { ...r.corpo, passo: passos.registrar({ quem: eu.email, ...passo }, junto) } } : r;
  }

  /**
   * O Apagar do card aberto (a rota /api/producoes/apagar, que confere a permissão): com o Trello, o apagar vira um
   * passo nos Resolvidos de quem apagou, com o Recriar até o fim do dia, como o da lixeira das Duplicadas.
   */
  const apagarNoCard = (id, trello, eu) =>
    agir((_, quem) => {
      const r = apagarDoCard.apagar(id, { trello, por: porDe(quem) });
      const passo = r.status === 200 && r.corpo.trello ? passoDoApagar(id, 'producoes', null) : null;
      return passo ? { ...r, passo } : r;
    }, {}, eu);

  /** As listas com itens, em todas as praças e sem os passos de alguém: o que as portas mostram. */
  const portas = async () => listasComPendencias(await ler(undefined, { contar: true }));

  async function rota(req, res, eu, caminho) {
    const acao = ACOES[caminho];
    if (req.method !== (acao ? 'POST' : 'GET')) return json(res, 405, { erro: 'Método não permitido.' });
    if (!veAsPendencias(eu)) return json(res, 403, { erro: 'As Pendências são só do Administrador.' });
    try {
      if (caminho === '/api/pendencias/contagem') return json(res, 200, { total: quantasPendencias(await portas()) });
      if (!acao) return json(res, 200, await ler(eu));
      const r = await agir(acao, (await lerCorpo(req, TAMANHO_DO_CORPO[caminho] ?? 4096, 'Pedido')) ?? {}, eu);
      return json(res, r.status, r.corpo);
    } catch (e) {
      console.warn(`[pendencias] ${e instanceof Error ? e.message : e}`);
      return json(res, e?.status ?? 502, { erro: `Não consegui ${acao ? 'terminar' : 'ler as Pendências'}: ${e instanceof Error ? e.message : e}` });
    }
  }

  return { ler, portas, rota, registrar: passos.registrar, apagarNoCard, caminhos: ['/api/pendencias', '/api/pendencias/contagem', ...Object.keys(ACOES)] };
}
