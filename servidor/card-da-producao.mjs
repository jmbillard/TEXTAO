/*
 * O card aberto da tela de produções (#160): o que se muda na Produção sem sair dela. Quem muda precisa estar ligado a
 * um designer (como no Produzir, servidor/etapa-da-producao.mjs), e qualquer designer muda qualquer card.
 *
 * - o prazo (#222): o deadline, com dia e hora (o instante ISO), ou nenhum (tirar). O PROMeiro é o dono do valor: grava
 *   primeiro e depois manda ao Trello o prazo (due) do card, com o dia e a hora (tirar limpa o due); o Trello que falha
 *   não desfaz nada, só traz o aviso. Nada vai ao Teable. Não pede o designer ligado: define quem tem a permissão do
 *   prazo (na praça da Produção) ou quem criou a Produção (quem mandou o card pelo PROMeiro);
 * - os caminhos (#249): as bases, o output, o projeto e as subpastas do output ajustados à mão, só neste card (a
 *   atração não muda), um por vez, ou de volta ao da atração (null). Só no PROMeiro: o caminho não tem equivalente no
 *   Trello nem vai ao Teable. Para quem mexe na Produção (na praça dela); o editor só lê;
 * - a Descrição (#253): o texto livre do card, em markdown, só no PROMeiro (não espelha no Trello, nem lá para cá).
 *   Escreve quem mexe na Produção e quem edita as chamadas (o editor também), na praça dela; o evento "editou a
 *   descrição" vai à linha do tempo, e o desfazer é escrever o texto de antes;
 * - a atração: uma do cadastro das atrações (o nome como o cadastro escreve) ou nenhuma (desligada). Vale sobre a do
 *   Roteiro, a do filme e a da claquete. O card do Trello não tem o campo da atração: ela vai ao link `atracao` da
 *   linha do card na produção da arte do Teable (#173), não ao Trello;
 * - o designer: atribuir ou tirar qualquer designer ativo do cadastro. No Trello, o membro dele entra no card ou sai.
 *   A etapa não muda (o Produzir, o Entregar e o Reabrir continuam sendo os botões da etapa, #567). Tirar a pessoa do card
 *   tira dela as artes (#541); o desfazer do tirar devolve a pessoa com as artes que ela tinha (`artes`);
 * - o designer da arte (#541): pôr ou tirar uma pessoa de uma arte. Quem entra numa arte e não estava no card entra no
 *   card também (o designer-entrou e o membro no Trello); tirar a última arte não tira do card. Só no PROMeiro: o membro
 *   do item do checklist é de outro ticket;
 * - as artes: marcar e desmarcar (como a janela do After), apagar (todos os itens da arte saem do checklist) e o
 *   desfazer do apagar (os itens voltam, com as marcas de antes), e incluir uma arte nova. No Trello, o checklist do card
 *   espelha: o item marcado ou desmarcado, apagado ou posto de novo. O item que o checklist não tem fica de fora, sem
 *   erro (o card pode ter sido mexido à mão). A alteração nova num card entregue o reabre (#568, a regra do Reabrir).
 *
 * Como no Produzir: o Trello primeiro, só escrevendo (a única leitura é a dos itens do checklist do card que vai mudar, a
 * que o ADR 0006 deixa); o passo que falha depois de outro ter ido desfaz o que foi, e com o Trello recusando a
 * Produção não muda. Depois, os eventos, com quem, agora e a origem PROMeiro, mudam a Produção na hora. Só a atração
 * vai ao Teable (#173), também antes dos eventos. A Produção sem card muda só no PROMeiro.
 */
import { nomeComparavel } from '../src/modelo/ligarPeloNome.ts';
import { chaveDeArte } from '../src/modelo/diferencas.ts';
import { ehPrazo } from '../src/modelo/prazo.ts';
import { CAMINHOS_DO_AJUSTE, ajusteCom, lerSubpastas } from '../src/modelo/caminhosDoCard.ts';
import { comOPrefixo, ehAlteracao, recusaDoTamanho } from '../src/modelo/alteracoes.ts';
import { SEM_LIGACAO, SEM_MEMBRO, executar, passoDoMembro, reabrir, semONadaMudou } from './etapa-da-producao.mjs';

/** O tamanho máximo da Descrição (#253), em letras do markdown. */
export const DESCRICAO_MAXIMA = 20_000;
const NAO_ESTA = { status: 404, corpo: { erro: 'Essa Produção não está mais na tela.' } };
const SEM_TRELLO = { status: 503, corpo: { erro: 'O Trello não está configurado: nada mudou.' } };
/** O tamanho máximo do título do filme digitado no card (#441). */
export const TITULO_DO_FILME = 200;
/** As ações das artes no card aberto. */
export const ACOES_DA_ARTE = ['marcar', 'desmarcar', 'apagar', 'voltar', 'incluir'];


/**
 * @param producoes o módulo das Produções (servidor/producoes.mjs)
 * @returns { prazo, atracao, designer, arte }: cada um (pedido, ctx) → { status, corpo: { feito: { eventos, trello },
 *   producao } } ou a recusa ({ erro })
 *   ctx: { trello, email, designer: { nome, membro } de quem pede (null sem a ligação), aTela: (id) => o card da tela }
 */
export function criarCardDaProducao({ producoes }) {
  /** A Produção que se muda, ou a recusa. */
  function daTela(id, designer) {
    if (!designer) return { recusa: { status: 403, corpo: { erro: SEM_LIGACAO } } };
    const p = typeof id === 'string' && id ? producoes.uma(id.trim().slice(0, 100)) : null;
    if (!p || p.arquivada) return { recusa: NAO_ESTA };
    return { p };
  }

  /** Os passos no Trello (só com card) e depois os eventos. */
  async function gravar(p, mudancas, passos, { trello, email, designer, aTela }, { desfaz = null, donoPROMeiro = false } = {}) {
    const feito = { eventos: mudancas.map((m) => m.tipo), trello: [] };
    if (!mudancas.length) return { status: 200, corpo: { feito, producao: aTela(p.id) } };
    let aviso = '';
    if (p.cardId && passos.length) {
      // a alteração (#234) é do PROMeiro: o Trello que falha (ou não está configurado) não a impede, só traz o aviso
      if (!donoPROMeiro && (!trello?.config?.chave || !trello?.config?.token)) return SEM_TRELLO;
      const r = await executar(p, passos);
      if (r.erro && !donoPROMeiro) return { status: 502, corpo: { erro: r.erro } };
      if (r.erro) aviso = `A alteração ficou só no PROMeiro: ${semONadaMudou(r.erro)}`;
      else feito.trello = r.feito;
    }
    producoes.doPROMeiro(p.id, mudancas, { email, nome: designer.nome }, { desfaz });
    return { status: 200, corpo: { feito, producao: aTela(p.id), ...(aviso ? { aviso } : {}) } };
  }

  /**
   * O prazo (#222): o instante ISO (o dia e a hora de São Paulo, `prazoDe`) ou null (tirar). O evento "campo mudado:
   * prazo" (antes → depois) muda a Produção na hora; depois, o due do card no Trello recebe o mesmo instante (null limpa).
   * O Trello que recusa (ou que não está configurado) não desfaz o prazo: a resposta traz o `aviso`.
   * @param ctx.podePrazo (praca) => quem pede tem a permissão do prazo nessa praça
   * @param ctx.nome o nome de quem pede (o do designer ligado, ou o da pessoa)
   */
  async function prazo({ producao, prazo: pedido }, ctx) {
    const p = typeof producao === 'string' && producao ? producoes.uma(producao.trim().slice(0, 100)) : null;
    if (!p || p.arquivada) return NAO_ESTA;
    const criou = String(ctx.aTela(p.id)?.criadaPor ?? '') === String(ctx.email ?? '').trim().toLowerCase();
    if (!ctx.podePrazo(p.praca) && !criou) return { status: 403, corpo: { erro: 'Definir o prazo é de quem tem a permissão do prazo (os Produtores e o administrador) ou de quem criou a Produção.' } };
    if (pedido !== null && !ehPrazo(pedido)) return { status: 400, corpo: { erro: 'O prazo precisa ter o dia e a hora (o instante ISO), ou null para tirar.' } };
    const depois = pedido === null ? null : new Date(pedido).toISOString();
    const antes = p.prazoEm || null;
    const mudancas = antes === depois ? [] : [{ tipo: 'campo', campo: 'prazo', antes, depois }];
    const g = await gravar(p, mudancas, [], { ...ctx, designer: { nome: ctx.nome } });
    if (g.status !== 200 || !mudancas.length || !p.cardId) return g;
    // o PROMeiro já gravou: o Trello só recebe (o fluxo do due de sempre)
    try {
      if (!ctx.trello?.config?.chave || !ctx.trello?.config?.token) throw new Error('o Trello não está configurado');
      await ctx.trello.mudarPrazoDoCard(p.cardId, depois);
      g.corpo.feito.trello = [depois ? 'prazo-mudou' : 'prazo-tirado'];
    } catch (e) {
      const motivo = e instanceof Error ? e.message : String(e);
      console.warn(`[producoes] o prazo de ${p.claquete} não foi ao Trello: ${motivo}`);
      g.corpo.aviso = `O prazo mudou só no PROMeiro: o Trello recusou (${motivo}).`;
    }
    return g;
  }

  /**
   * Os caminhos do card (#249): { producao, qual (bases, saida, projeto ou subpastas), valor (o caminho com os tokens;
   * nas subpastas, a lista [{ rotulo, caminho, solta? }]; null volta ao da atração) }. O evento "campo: caminhos" (o
   * ajuste antes → depois, em JSON) muda a Produção na hora e entra na linha do tempo. Nada vai ao Trello.
   * @param ctx.pode (praca) => quem pede mexe na Produção nessa praça
   * @param ctx.nome o nome de quem pede
   */
  async function caminhos({ producao, qual, valor }, ctx) {
    const p = typeof producao === 'string' && producao ? producoes.uma(producao.trim().slice(0, 100)) : null;
    if (!p || p.arquivada) return NAO_ESTA;
    if (!ctx.pode(p.praca)) return { status: 403, corpo: { erro: 'Ajustar os caminhos do card é de quem mexe na Produção: o seu papel só vê.' } };
    if (!CAMINHOS_DO_AJUSTE.includes(qual)) return { status: 400, corpo: { erro: 'O caminho precisa ser as bases, o output, o projeto ou as subpastas.' } };
    const lista = qual === 'subpastas';
    if (valor !== null && (lista ? !Array.isArray(valor) : typeof valor !== 'string')) return { status: 400, corpo: { erro: lista ? 'As subpastas vão numa lista, com o rótulo e o caminho.' : 'O caminho vai em texto, ou null para voltar ao da atração.' } };
    const antes = p.caminhosAMao ?? null;
    const depois = ajusteCom(antes, qual, lista && valor ? lerSubpastas(valor) : valor);
    const a = antes ? JSON.stringify(antes) : null;
    const d = depois ? JSON.stringify(depois) : null;
    return gravar(p, a === d ? [] : [{ tipo: 'campo', campo: 'caminhos', antes: a, depois: d }], [], { ...ctx, designer: { nome: ctx.nome } });
  }

  /**
   * A Descrição (#253): o markdown inteiro de uma vez (o editor salva sozinho), aparado; '' tira. Só no PROMeiro.
   * @param ctx.pode (praca) => quem pede mexe na Produção ou edita as chamadas, nessa praça
   */
  async function descricao({ producao, descricao: texto }, ctx) {
    const p = typeof producao === 'string' && producao ? producoes.uma(producao.trim().slice(0, 100)) : null;
    if (!p || p.arquivada) return NAO_ESTA;
    if (!ctx.pode(p.praca)) return { status: 403, corpo: { erro: 'A descrição do card é de quem mexe na Produção ou edita as chamadas: o seu papel só vê.' } };
    if (typeof texto !== 'string') return { status: 400, corpo: { erro: 'A descrição vai em texto (markdown), ou "" para tirar.' } };
    const depois = texto.trim();
    if (depois.length > DESCRICAO_MAXIMA) return { status: 400, corpo: { erro: `A descrição tem no máximo ${DESCRICAO_MAXIMA} letras.` } };
    const antes = p.descricao ?? '';
    const r = await gravar(p, antes === depois ? [] : [{ tipo: 'campo', campo: 'descricao', antes, depois }], [], { ...ctx, designer: { nome: ctx.nome } });
    return r.status === 200 ? { ...r, corpo: { ...r.corpo, antes } } : r;
  }

  /**
   * O Filme (#441): o filme da Produção de uma sessão de filme, escolhido à mão no card aberto: o do banco dos filmes
   * (#420: { id: o registro, titulo }), o digitado que ainda não está no banco ({ titulo }, sem id e sem pôster) ou
   * null (tirar). O evento "campo: filme" (o filme antes → depois, em JSON) muda a Produção na hora (filme_por = 'mao')
   * e entra na linha do tempo. Só no PROMeiro: nada vai ao Trello nem ao Teable. O card de filme (o da prévia) é o
   * próprio filme: não muda.
   * @param ctx.pode (praca) => quem pede mexe na Produção nessa praça
   */
  async function filme({ producao, filme: pedido }, ctx) {
    const p = typeof producao === 'string' && producao ? producoes.uma(producao.trim().slice(0, 100)) : null;
    if (!p || p.arquivada) return NAO_ESTA;
    if (!ctx.pode(p.praca)) return { status: 403, corpo: { erro: 'Escolher o filme do card é de quem mexe na Produção: o seu papel só vê.' } };
    const titulo = pedido && typeof pedido === 'object' && typeof pedido.titulo === 'string' ? pedido.titulo.replace(/\s+/g, ' ').trim().slice(0, TITULO_DO_FILME) : '';
    if (pedido !== null && !titulo) return { status: 400, corpo: { erro: 'O filme vai com o título (e o id do banco, se for de lá), ou null para tirar.' } };
    if (p.daPrevia) return { status: 409, corpo: { erro: 'O card de filme é o próprio filme: o filme dele não muda.' } };
    const id = pedido && typeof pedido.id === 'string' && /^rec[A-Za-z0-9]{6,32}$/.test(pedido.id) ? pedido.id : null;
    const antes = p.filmeId || p.filmeTitulo ? JSON.stringify({ id: p.filmeId || null, titulo: p.filmeTitulo || '' }) : null;
    const depois = pedido === null ? null : JSON.stringify({ id, titulo });
    const mesmo = antes === depois && (pedido === null || p.filmePor === 'mao');
    return gravar(p, mesmo ? [] : [{ tipo: 'campo', campo: 'filme', antes, depois }], [], { ...ctx, designer: { nome: ctx.nome } });
  }

  /**
   * A atração (#160): uma do cadastro (o nome como ele escreve) ou '' (desligada). No Teable (#173), o link `atracao`
   * da linha do card na produção da arte, pela escrita do projeto do Padeiro (#144, `ligarAAtracao`): a nova em
   * primeiro, as outras que a linha já tinha depois, menos a que sai; desligar tira todas (a que sobrasse voltaria nas
   * leituras do link). O Teable primeiro: recusando, a Produção não muda. Sem card, sem a linha na produção da arte, ou
   * com a tabela fora da base do PROMeiro (ou o Teable sem configurar), a atração muda só no PROMeiro.
   * A volta (`atracao: null`, o desfazer das Pendências e o do cadastro) deixa a Produção sem escolha, como antes de
   * ligar: a atração volta a ser lida do Roteiro e da claquete. No Teable, sai só o link da atração de agora, e com
   * `manterNoTeable` (o link já estava lá antes de ligar) nada muda lá. `feito.noTeableJaEstava`: a atração ligada já
   * tinha o link na linha.
   * @param ctx.atracoes as atrações do cadastro: [{ nome, id }]
   * @param ctx.atracaoNoTeable (cardId, { nova, tira, viu }) => '' gravou, 'fora' ou o motivo; lança quando o Teable recusa
   */
  async function atracao({ producao, atracao: nome, manterNoTeable = false }, ctx) {
    const { p, recusa } = daTela(producao, ctx.designer);
    if (recusa) return recusa;
    if (typeof nome !== 'string' && nome !== null) return { status: 400, corpo: { erro: 'Falta a atração (ou "" para desligar).' } };
    const volta = nome === null;
    const pedida = volta ? '' : nome.trim();
    const cadastro = ctx.atracoes ?? [];
    const doCadastro = pedida ? cadastro.find((a) => nomeComparavel(a.nome) === nomeComparavel(pedida)) : null;
    if (doCadastro === undefined) return { status: 404, corpo: { erro: `A atração ${pedida} não está no cadastro das atrações.` } };
    // o título do filme sem sessão não é atração: não vira o "antes" do evento nem sai do Teable
    const naTela = ctx.aTela(p.id);
    const antes = (naTela?.atracaoDoFilme ? null : naTela?.atracao) || null;
    const depois = doCadastro?.nome ?? '';
    const igual = volta ? p.atracao === null : p.atracao === depois;
    const mudancas = igual ? [] : [{ tipo: 'campo', campo: 'atracao', antes, depois: depois || null, ...(volta ? { volta } : {}) }];
    const teable = [];
    let aviso = '';
    let jaEstava = false;
    if (mudancas.length && p.cardId && ctx.atracaoNoTeable && !(volta && manterNoTeable)) {
      const idDaAntiga = antes ? cadastro.find((a) => nomeComparavel(a.nome) === nomeComparavel(antes))?.id : '';
      const saiu = (x) => (!!idDaAntiga && x.id === idDaAntiga) || (!!antes && nomeComparavel(x.title ?? '') === nomeComparavel(antes));
      const nova = doCadastro?.id ?? '';
      let r;
      try {
        r = await ctx.atracaoNoTeable(p.cardId, { nova, tira: doCadastro || volta ? saiu : () => true, viu: (links) => void (jaEstava = !!nova && links.some((x) => x?.id === nova)) });
      } catch (e) {
        console.warn(`[card] o Teable recusou: ${e instanceof Error ? e.message : e}`);
        return { status: 502, corpo: { erro: 'O banco de dados recusou a mudança. Nada mudou no PROMeiro. Tente de novo em instantes.' } };
      }
      if (!r) teable.push(doCadastro ? 'atracao-ligada' : 'atracao-desligada');
      else if (r !== 'fora') {
        aviso = `A atração mudou só no PROMeiro: ${r}.`;
        console.warn(`[producoes] a atração de ${p.claquete} não foi ao Teable: ${r}`);
      }
    }
    const g = await gravar(p, mudancas, [], ctx);
    if (g.status === 200) {
      g.corpo.feito.teable = teable;
      // o valor gravado antes, exato (nulo, desligada ou o nome): é o que o desfazer devolve
      g.corpo.antes = p.atracao;
    }
    if (jaEstava && g.status === 200) g.corpo.feito.noTeableJaEstava = true;
    if (aviso && g.status === 200) g.corpo.aviso = aviso;
    return g;
  }

  /**
   * Atribuir (`entra`) ou tirar um designer (#160): o membro dele no card do Trello e os designers da Produção. A etapa
   * não muda.
   * @param ctx.designers os designers ativos do cadastro: [{ nome, membro }]
   */
  async function designer({ producao, designer: nome, entra, artes = [] }, ctx) {
    const { p, recusa } = daTela(producao, ctx.designer);
    if (recusa) return recusa;
    if (typeof nome !== 'string' || !nome.trim() || typeof entra !== 'boolean') return { status: 400, corpo: { erro: 'Falta o designer e se ele entra (true) ou sai (false).' } };
    const naProducao = p.designers.find((d) => nomeComparavel(d) === nomeComparavel(nome));
    const doCadastro = (ctx.designers ?? []).find((d) => nomeComparavel(d.nome) === nomeComparavel(nome));
    // quem sai pode já não estar no cadastro (o designer inativo); quem entra precisa estar
    if (entra && !doCadastro) return { status: 404, corpo: { erro: `${nome.trim()} não está entre os designers ativos do cadastro.` } };
    const quem = doCadastro?.nome ?? naProducao ?? nome.trim();
    const mudancas = entra === !!naProducao ? [] : [entra ? { tipo: 'designer-entrou', antes: null, depois: quem } : { tipo: 'designer-saiu', antes: naProducao, depois: null }];
    if (mudancas.length && p.cardId && !doCadastro?.membro) {
      const erro = ctx.designer.nome && nomeComparavel(ctx.designer.nome) === nomeComparavel(quem) ? SEM_MEMBRO : `O cadastro de ${quem} não tem o id do membro no Trello, e esta Produção tem card. Peça a um administrador do PROMeiro para completar o cadastro (Configuração · Pessoas).`;
      return { status: 403, corpo: { erro } };
    }
    // o desfazer do tirar (#541): a pessoa volta às artes que tinha, as que ainda estão na Produção
    if (mudancas.length && entra && Array.isArray(artes)) {
      const naProducao = producoes.naJanela(p.id)?.artes ?? [];
      for (const pedida of artes.slice(0, 200)) {
        const a = typeof pedida === 'string' ? naProducao.find((x) => chaveDeArte(x.nome) === chaveDeArte(pedida)) : null;
        if (a) mudancas.push({ tipo: 'designer-da-arte', campo: a.nome, antes: null, depois: quem });
      }
    }
    return gravar(p, mudancas, [passoDoMembro(p, entra, doCadastro?.membro, ctx.trello)], ctx);
  }

  /**
   * Pôr (`entra`) ou tirar uma pessoa de uma arte (#541). Quem entra e não estava no card entra também como designer do
   * card (com o membro no Trello, como o atribuir); quem sai da arte continua no card.
   * @param ctx.designers os designers ativos do cadastro: [{ nome, membro }]
   */
  async function designerDaArte({ producao, arte: pedida, designer: nome, entra }, ctx) {
    const { p, recusa } = daTela(producao, ctx.designer);
    if (recusa) return recusa;
    if (typeof pedida !== 'string' || !chaveDeArte(pedida) || typeof nome !== 'string' || !nome.trim() || typeof entra !== 'boolean') return { status: 400, corpo: { erro: 'Falta a arte, o designer e se ele entra (true) ou sai (false).' } };
    const a = (producoes.naJanela(p.id)?.artes ?? []).find((x) => chaveDeArte(x.nome) === chaveDeArte(pedida));
    if (!a) return { status: 404, corpo: { erro: 'Essa arte não está na Produção.' } };
    const mesma = (x) => nomeComparavel(x) === nomeComparavel(nome);
    const naArte = (producoes.designersDasArtes(p.id)[chaveDeArte(a.nome)] ?? []).find(mesma);
    const doCadastro = (ctx.designers ?? []).find((d) => mesma(d.nome));
    if (entra && !doCadastro) return { status: 404, corpo: { erro: `${nome.trim()} não está entre os designers ativos do cadastro.` } };
    if (entra === !!naArte) return gravar(p, [], [], ctx);
    if (!entra) return gravar(p, [{ tipo: 'designer-da-arte', campo: a.nome, antes: naArte, depois: null }], [], ctx);
    const quem = doCadastro.nome;
    const noCard = p.designers.some(mesma);
    if (!noCard && p.cardId && !doCadastro.membro) return { status: 403, corpo: { erro: `O cadastro de ${quem} não tem o id do membro no Trello, e esta Produção tem card. Peça a um administrador do PROMeiro para completar o cadastro (Configuração · Pessoas).` } };
    const mudancas = [...(noCard ? [] : [{ tipo: 'designer-entrou', antes: null, depois: quem }]), { tipo: 'designer-da-arte', campo: a.nome, antes: null, depois: quem }];
    return gravar(p, mudancas, noCard ? [] : [passoDoMembro(p, true, doCadastro.membro, ctx.trello)], ctx);
  }

  /**
   * As artes (#160): marcar, desmarcar, apagar, voltar (o desfazer do apagar) e incluir. No Trello, o checklist do card
   * espelha.
   */
  async function arte({ producao, arte: pedida, acao, alteracao = false }, ctx) {
    const { p, recusa } = daTela(producao, ctx.designer);
    if (recusa) return recusa;
    if (!ACOES_DA_ARTE.includes(acao)) return { status: 400, corpo: { erro: `A ação da arte é ${ACOES_DA_ARTE.join(', ')}.` } };
    // a alteração (#234): incluída com o prefixo do checklist ("ALTERAÇÃO: "), que a mantém na lista dela
    const nome = typeof pedida === 'string' && alteracao === true && acao === 'incluir' && chaveDeArte(pedida) ? comOPrefixo(pedida) : pedida;
    if (typeof nome !== 'string' || !chaveDeArte(nome)) return { status: 400, corpo: { erro: 'Falta a arte.' } };
    // quem só inclui alteração (o editor, #234) não mexe nas artes do pedido nem marca
    if (ctx.soAlteracao && !(acao === 'incluir' && ehAlteracao(nome))) return { status: 403, corpo: { erro: 'Mexer nas artes é de quem atribui arte: quem edita inclui alteração.' } };
    const dono = ehAlteracao(nome);
    const grande = acao === 'incluir' ? recusaDoTamanho(nome) : null;
    if (grande) return { status: 400, corpo: { erro: grande } };
    const m = producoes.mudancasDaArte(p.id, nome, acao);
    if (!m) return acao === 'incluir' ? { status: 409, corpo: { erro: 'Essa arte já está na Produção.' } } : { status: 404, corpo: { erro: acao === 'voltar' ? 'Essa arte não está apagada.' : 'Essa arte não está na Produção.' } };
    let passos = [];
    if (p.cardId && m.mudancas.length && !(ctx.trello?.config?.chave && ctx.trello?.config?.token)) {
      if (!dono) return SEM_TRELLO;
      // a alteração fica no PROMeiro, com o aviso de que o Trello não está configurado
      passos = [{ nome: 'checklist', fazer: () => Promise.reject(new Error('o Trello não está configurado')) }];
    } else if (p.cardId && m.mudancas.length) {
      let itens = null;
      try {
        itens = await ctx.trello.itensDoCard(p.cardId);
      } catch (e) {
        if (!dono) return { status: 502, corpo: { erro: `O Trello não deixou ler o checklist do card: ${e instanceof Error ? e.message : e}. Nada mudou no PROMeiro.` } };
        // a alteração fica no PROMeiro mesmo assim, com o aviso
        passos = [{ nome: 'checklist', fazer: () => Promise.reject(e) }];
      }
      if (itens) passos = passosDoChecklist(p, m.mudancas, itens, ctx.trello);
    }
    // #568: a alteração nova num card entregue o reabre (a regra do Reabrir, #567): a etapa volta para a Entrada com os
    // designers, e o card, para a entrada da praça. O Trello que falha não impede, como na alteração
    const volta = dono && acao === 'incluir' && p.etapa === 'entregue' ? reabrir(p, ctx) : null;
    if (volta && p.cardId && !passos.some((x) => x.nome === 'checklist')) passos.push(volta.passo);
    // a volta marca o apagar que ela desfaz
    const desfaz = acao === 'voltar' ? producoes.ultimaApagada(p.id, m.mudancas[0]?.depois) : null;
    return gravar(p, volta ? [...m.mudancas, volta.mudanca] : m.mudancas, passos, ctx, { desfaz, donoPROMeiro: dono });
  }

  return { prazo, caminhos, descricao, filme, atracao, designer, designerDaArte, arte };
}

/**
 * Os passos no checklist do card para os eventos das artes; o item que o checklist não tem fica de fora. O item incluído
 * entra marcado quando a arte já está marcada (ou é marcada nas mesmas mudanças: juntar cards, #495). Sem checklist, o
 * primeiro item cria o das artes, e os seguintes entram nele. Cada passo diz o contrário dele em dados (`volta()`,
 * depois de feito), para o desfazer guardado (juntar cards).
 */
export function passosDoChecklist(p, mudancas, itens, trello) {
  const usados = new Set();
  const achar = (nome) => {
    const i = itens.find((x) => !usados.has(x.id) && chaveDeArte(x.nome) === chaveDeArte(nome));
    if (i) usados.add(i.id);
    return i;
  };
  const marcadas = new Set([...p.artesMarcadas, ...mudancas.filter((m) => m.tipo === 'arte-marcada').map((m) => m.depois)].map(chaveDeArte));
  // o checklist das artes: o primeiro que tem item (ou o primeiro do card); sem nenhum, o primeiro incluir cria
  let lista = itens[0]?.lista ?? null;
  return mudancas.flatMap((m) => {
    if (m.tipo === 'arte-marcada' || m.tipo === 'arte-desmarcada') {
      const feito = m.tipo === 'arte-marcada';
      const i = achar(m.depois ?? m.antes);
      if (!i || i.feito === feito) return [];
      return [{ nome: feito ? 'item-marcado' : 'item-desmarcado', fazer: () => trello.marcarItemDoCard(p.cardId, i.id, feito), desfazer: () => trello.marcarItemDoCard(p.cardId, i.id, !feito), volta: () => [{ tipo: 'item-marcado', card: p.cardId, item: i.id, feito: !feito }] }];
    }
    // o item renomeado (juntar cards, #608); pode ser o que acabou de ser marcado
    if (m.tipo === 'arte-renomeada')
      return itens
        .filter((i) => chaveDeArte(i.nome) === chaveDeArte(m.antes))
        .map((i) => ({ nome: 'item-renomeado', fazer: () => trello.renomearItemDoCard(p.cardId, i.id, m.depois), volta: () => [{ tipo: 'item-renomeado', card: p.cardId, item: i.id, nome: i.nome, agora: m.depois }] }));
    if (m.tipo === 'arte-apagada') {
      const i = achar(m.antes);
      if (!i) return [];
      return [{ nome: 'item-apagado', fazer: () => trello.apagarItemDoCard(i.lista, i.id), desfazer: () => trello.incluirItemNoCard(p.cardId, i.lista, i.nome, i.feito), volta: () => [{ tipo: 'item-posto', card: p.cardId, lista: i.lista, item: i.id, nome: i.nome, feito: i.feito, pos: i.pos }] }];
    }
    if (m.tipo !== 'arte-incluida') return [];
    // o item que já está no checklist não entra de novo
    if (achar(m.depois)) return [];
    let posto = null;
    return [
      {
        nome: 'item-incluido',
        // sem saber se entrou (a resposta se perdeu), o contrário é tirar o item que o checklist não tinha
        previa: () => [{ tipo: 'item-incluido', card: p.cardId, nome: m.depois, conhecidos: itens.map((i) => i.id) }],
        emPartes: true,
        fazer: async () => {
          posto = await trello.incluirItemNoCard(p.cardId, lista, m.depois, marcadas.has(chaveDeArte(m.depois)));
          lista ??= posto.lista;
        },
        desfazer: () => {
          if (!posto?.id) return Promise.reject(new Error('o item não voltou'));
          if (posto.listaCriada && trello.apagarChecklist) return trello.apagarChecklist(posto.lista);
          return trello.apagarItemDoCard(posto.lista, posto.id);
        },
        volta: () => [...(posto.listaCriada ? [{ tipo: 'checklist-apagado', lista: posto.lista }] : []), { tipo: 'item-apagado', lista: posto.lista, item: posto.id, nome: m.depois, feito: marcadas.has(chaveDeArte(m.depois)) }],
      },
    ];
  });
}
