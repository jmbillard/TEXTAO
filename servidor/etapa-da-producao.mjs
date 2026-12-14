/*
 * Mudar a etapa pela tela de produções (#110): "Produzir" (Entrada → Produzindo), a volta à Entrada e, no #111,
 * "Entregar" (→ Entregue). Quem clica
 * precisa estar ligado a um designer (o e-mail no cadastro de designers do PROMeiro, #423: servidor/configuracao-pessoas.mjs, sem depender do Teable); qualquer
 * designer move qualquer card.
 *
 * O Trello primeiro, só com escrita (nada é lido dele, ADR 0006): pegar põe quem clicou como membro do card (o card
 * fica na lista em que está); a volta de Produzindo tira quem clicou do card (o "Sair do card" do último designer, #567);
 * a volta de Entregue é o "Reabrir" (#567): devolve o card à entrada da praça (a da Configuração), com os designers no
 * lugar. Se um passo falha depois de outro ter ido, o que já foi é
 * desfeito, como nas Duplicadas (#67). Com o Trello recusando, a Produção não muda.
 *
 * Entregar (#111) move o card para a saída da praça (a da Configuração), sem conferir as artes: Entregue vale como
 * pronto (#382), só na leitura (as artes marcadas e o checklist do card não mudam). Quem entrega não entra no card nem
 * nos designers. A exceção é o arrasto do quadro (#520): o card largado na Entregue direto da Entrada risca as artes
 * pendentes (aqui e no checklist do card, como espelho) e, sem designer, põe quem arrastou no card. O desfazer devolve
 * as duas coisas.
 *
 * Depois, a Produção do PROMeiro muda na hora, com os eventos (a etapa, o designer que entrou ou saiu), quem, quando
 * e a origem PROMeiro. Nada vai ao Teable: a produção da arte continua com o n8n, que sincroniza a partir do Trello.
 * A Produção sem card muda só no PROMeiro.
 *
 * Desfazer (#112) é a ação contrária, gravada como eventos novos (marcados com o que desfazem): só a última mudança da
 * etapa daquele card, e só se ela é de quem pede, foi feita na tela e ainda não foi desfeita. Se alguém (aqui, no Trello
 * ou no Teable) mudou a etapa depois, não desfaz. No Trello, o contrário do que a mudança fez: o card volta para a lista
 * de onde saiu e quem entrou sai (ou quem saiu entra de novo).
 *
 * O aviso do Padeiro (#139) é o Produzir feito pelo Padeiro, quando o designer abre ou cria o projeto: o designer da chave
 * entra no card (só escrita) e na Produção (somado, se ela já tem outro), e a Produção na Entrada vai para Produzindo.
 * Os eventos levam a origem Padeiro e a hora da abertura, e seguem a regra do conflito (o atrasado fica só no
 * histórico; nada vai ao Trello por ele). A Produção Entregue não muda: fica só o evento "abriu-o-projeto". Abrir de novo
 * o que já é do designer não grava nada.
 *
 * As ações da janela do After (#147), também pela chave do Padeiro, com a origem Padeiro, a hora da ação e a regra do
 * conflito (o que chega atrasado na família fica só no histórico, e nada vai ao Trello por ele):
 * - entregar: como o Entregar da tela (de Entrada ou Produzindo; o card vai para a saída da praça);
 * - voltar: o designer da chave sai da Produção e do card; sem ninguém, a Produção volta para a Entrada. A Entregue volta
 *   para a Entrada (o card para a entrada da praça) e o designer da chave sai dela (na tela, desde o #567, o Reabrir
 *   deixa os designers);
 * - desfazer: a ação contrária da última ação da chave na Produção (pegar pelo aviso, entregar ou voltar), gravada como
 *   eventos novos (marcados com o que desfazem). Só se ninguém mudou a etapa ou os designers depois.
 */
import { nomeComparavel } from '../src/modelo/ligarPeloNome.ts';
import { pracaDasListas } from '../src/modelo/pracas.ts';
import { chaveDeArte } from '../src/modelo/diferencas.ts';
import { ORIGEM_PADEIRO, ORIGEM_PROMEIRO, artesFeitas } from './producoes.mjs';

/** As etapas para onde a tela leva, e de onde cada uma sai. */
const DE_ONDE = { produzindo: ['entrada'], entrada: ['produzindo', 'entregue'], entregue: ['entrada', 'produzindo'] };
const ROTULO = { entrada: 'na Entrada', produzindo: 'em Produzindo', entregue: 'em Entregue', arquivada: 'arquivada' };

/** O que a tela diz a quem não está ligado a um designer. */
export const SEM_LIGACAO = 'Para pegar um card, o seu e-mail precisa estar no cadastro de designer. Peça a um administrador do PROMeiro para ligar (Configuração · Pessoas).';
/** A mesma recusa para quem administra: não há a quem pedir, a ligação se faz na Configuração. */
export const SEM_LIGACAO_DO_ADMIN = 'Ligue o seu e-mail a um designer em Configuração · Pessoas.';
export const SEM_MEMBRO = 'O seu cadastro de designer não tem o id do seu membro no Trello, e esta Produção tem card. Peça a um administrador do PROMeiro para completar o cadastro (Configuração · Pessoas).';

const motivo = (e) => (e instanceof Error ? e.message : String(e));

/**
 * #255: o desfazer de uma entrega de antes do #382 (que marcava tudo) desmarca no checklist do card os itens que ela
 * marcou. Desde o #382 a entrega não marca nada. É espelho: o desfazer não volta atrás quando o Trello recusa; a
 * resposta traz o aviso.
 * @returns '' ou o aviso
 */
export const desmarcarOChecklistDaEntrega = (p, trello, desmarcar) => checklistDaEntrega(p, trello, desmarcar, false);

/** Marca (ou desmarca) no checklist do card os itens das artes, como espelho. @returns '' ou o aviso */
async function checklistDaEntrega(p, trello, nomes, feito) {
  if (!p.cardId || !trello?.itensDoCard || !trello?.marcarItemDoCard) return '';
  try {
    const itens = await trello.itensDoCard(p.cardId);
    const mudam = new Set(nomes.map(chaveDeArte));
    for (const i of itens.filter((x) => !!x.feito !== feito && mudam.has(chaveDeArte(x.nome)))) await trello.marcarItemDoCard(p.cardId, i.id, feito);
    return '';
  } catch (e) {
    console.warn(`[producoes] não ${feito ? 'marquei' : 'desmarquei'} o checklist do card de ${p.claquete}: ${motivo(e)}`);
    return feito ? `O card foi entregue, mas o checklist do card no Trello não foi marcado: ${motivo(e)}.` : `O desfazer foi feito, mas o checklist do card no Trello não foi desmarcado: ${motivo(e)}.`;
  }
}

/** Os itens das artes ainda não feitas (#520: o arrasto da Entrada direto para a Entregue os risca). */
function itensPendentes(p) {
  const marcadas = new Set(p.artesMarcadas.map(chaveDeArte));
  return artesFeitas({ artes: p.artes, artesMarcadas: p.artesMarcadas }).filter((a) => !a.feita).flatMap((a) => a.itens.filter((i) => !marcadas.has(chaveDeArte(i))));
}

/** O passo que põe o membro no card (`entra`) ou o tira, e o contrário ao desfazer. */
export function passoDoMembro(p, entra, membro, trello) {
  const por = () => trello.entrarNoCard(p.cardId, membro);
  const tirar = () => trello.sairDoCard(p.cardId, membro);
  return entra ? { nome: 'membro-entrou', fazer: por, desfazer: tirar } : { nome: 'membro-saiu', fazer: tirar, desfazer: por };
}

/**
 * O passo que move o card para a lista `destino`, em 2º (#348, #362: toda ida à entrada e volta à saída, como a equipe
 * faz à mão), e, se a lista `volta` é dada, o devolve a ela, também em 2º (#365), quando um passo seguinte falha.
 */
export function passoDoCardMovido(p, destino, volta, trello) {
  return { nome: 'card-movido', fazer: () => trello.moverCardEmSegundo(p.cardId, destino), desfazer: volta ? () => trello.moverCardEmSegundo(p.cardId, volta) : null };
}

/** O passo que move o card para a lista `para` da praça (entrada ou saída) e, ao desfazer, de volta para `de`. Sem a
    lista, o passo é o erro. */
function passoDeMover(p, para, de, praca, trello) {
  const lista = (k) => (k === 'entrada' ? praca?.entrada || trello?.config?.listas?.padrao || '' : praca?.saida || '');
  const destino = lista(para);
  if (!destino) return { erro: `A praça ${p.praca || '(sem praça)'} não tem a lista de ${para === 'entrada' ? 'entrada' : 'saída'} na Configuração: nada mudou.` };
  return passoDoCardMovido(p, destino, lista(de), trello);
}

/** O erro do Trello no aviso de quem ficou só no PROMeiro (a alteração, o Pedido avulso): sem o "nada mudou". */
export const semONadaMudou = (erro) => erro.replace(/: nada mudou\./, '.').replace(/ Nada mudou no PROMeiro\./, '');

/**
 * O Reabrir (#567): a Produção entregue volta para a Entrada com os designers no lugar; no Trello, só o card volta à
 * entrada da praça (os membros ficam). É a regra do botão e de toda alteração nova num card entregue (#568: o "+
 * alteração" do card e da Pauta e o Pedido avulso juntado).
 * @returns { mudanca: o evento da etapa, passo: o passo no Trello (ou o erro da lista que falta) }
 */
export function reabrir(p, { trello, pracas }) {
  return { mudanca: { tipo: 'etapa', antes: 'entregue', depois: 'entrada' }, passo: passoDeMover(p, 'entrada', 'saida', pracaDasListas(p, pracas), trello) };
}

/**
 * Os passos no Trello, em ordem; o que falha depois de outro ter ido desfaz o que foi. Um passo que já é o erro (a
 * lista que falta) não deixa nenhum ir.
 * @returns { feito: ['membro-entrou' | 'membro-saiu' | 'card-movido'] } ou { erro }
 */
export async function executar(p, passos) {
  const semLista = passos.find((x) => x.erro);
  if (semLista) return { erro: semLista.erro };
  const foram = [];
  for (const passo of passos) {
    try {
      // false: o Trello já estava assim (nada a desfazer)
      if ((await passo.fazer()) !== false) foram.push(passo);
    } catch (e) {
      const naoDesfeito = [];
      for (const f of foram.reverse())
        try {
          if (!f.desfazer) throw new Error('sem como desfazer');
          await f.desfazer();
        } catch (e2) {
          naoDesfeito.push(f.nome);
          console.warn(`[producoes] não desfiz ${f.nome} no card de ${p.claquete}: ${motivo(e2)}`);
        }
      const resto = naoDesfeito.length ? ' Não deu para desfazer tudo no Trello: confira o card.' : '';
      return { erro: `O Trello recusou: ${motivo(e)}. Nada mudou no PROMeiro.${resto}` };
    }
  }
  return { feito: foram.map((f) => f.nome) };
}

/**
 * @param producoes o módulo das Produções (servidor/producoes.mjs)
 * @returns mudar({ producao, etapa }, { trello, pracas, email, designer }) → { status, corpo }
 */
export function criarEtapaDaProducao({ producoes }) {
  /**
   * @param designer { nome, membro } de quem clicou (null sem a ligação)
   * @param aTela (id) => o card como a tela mostra
   * @param arrasto true quando vem do arrasto do quadro (#520): da Entrada para a Entregue, risca as artes pendentes
   */
  async function mudar({ producao: id, etapa, arrasto = false }, { trello, pracas, email, designer, aTela }) {
    if (!designer) return { status: 403, corpo: { erro: SEM_LIGACAO } };
    if (!Object.hasOwn(DE_ONDE, etapa)) return { status: 400, corpo: { erro: 'A etapa precisa ser produzindo, entrada ou entregue.' } };
    const p = typeof id === 'string' && id ? producoes.uma(id) : null;
    if (!p || p.arquivada) return { status: 404, corpo: { erro: 'Essa Produção não está mais na tela.' } };
    if (!DE_ONDE[etapa].includes(p.etapa)) return { status: 409, corpo: { erro: `Essa Produção já está ${ROTULO[p.etapa] ?? p.etapa}. A tela foi lida de novo.`, producao: aTela(p.id) } };

    const ehDesigner = p.designers.some((d) => nomeComparavel(d) === nomeComparavel(designer.nome));
    // #382: Entregue vale como pronto só na leitura (`artesFeitas`): entregar não marca nada. O arrasto da Entrada direto
    // para a Entregue (#520) risca as pendentes e, sem designer, põe quem arrastou
    const riscar = arrasto === true && p.etapa === 'entrada' && etapa === 'entregue' ? itensPendentes(p) : [];
    const entra = (etapa === 'produzindo' && !ehDesigner) || (riscar.length > 0 && !p.designers.length);
    // a volta de Produzindo tira quem clicou; a de Entregue (o Reabrir, #567) não tira ninguém
    const sai = etapa === 'entrada' && p.etapa === 'produzindo' && ehDesigner;
    const feito = { antes: p.etapa, depois: etapa, semCard: !p.cardId, trello: [] };
    if (p.cardId) {
      // entregar e reabrir só movem o card: não precisam do membro de quem clicou, a não ser que ele entre no card
      const soMove = etapa === 'entregue' || p.etapa === 'entregue';
      if (!designer.membro && (!soMove || entra)) return { status: 403, corpo: { erro: SEM_MEMBRO } };
      if (!trello?.config?.chave || !trello?.config?.token) return { status: 503, corpo: { erro: 'O Trello não está configurado: nada mudou.' } };
      const passos = passosDaMudanca(p, etapa, { trello, pracas, membro: designer.membro });
      if (etapa === 'entregue' && entra) passos.push(passoDoMembro(p, true, designer.membro, trello));
      const r = await executar(p, passos);
      if (r.erro) return { status: 502, corpo: { erro: r.erro } };
      feito.trello = r.feito;
    }
    const mudancas = [{ tipo: 'etapa', antes: p.etapa, depois: etapa }];
    if (entra) mudancas.push({ tipo: 'designer-entrou', antes: null, depois: designer.nome });
    if (sai) mudancas.push({ tipo: 'designer-saiu', antes: p.designers.find((d) => nomeComparavel(d) === nomeComparavel(designer.nome)), depois: null });
    const aviso = riscar.length ? await checklistDaEntrega(p, trello, riscar, true) : '';
    producoes.doPROMeiro(p.id, [...mudancas, ...riscar.map((x) => ({ tipo: 'arte-marcada', antes: null, depois: x }))], { email, nome: designer.nome });
    const designerMudou = mudancas[1];
    if (designerMudou) feito.designer = designerMudou.tipo === 'designer-entrou' ? { entrou: designer.nome } : { saiu: designer.nome };
    if (riscar.length) feito.artesMarcadas = riscar;
    return { status: 200, corpo: { feito, producao: aTela(p.id), ...(aviso ? { aviso } : {}) } };
  }

  /**
   * Desfaz a última mudança de quem pede naquele card (#112): a ação contrária, no Trello e na Produção.
   * @returns { status, corpo }: { feito, producao }, como `mudar`
   */
  async function desfazer({ producao: id }, { trello, pracas, email, designer, aTela }) {
    if (!designer) return { status: 403, corpo: { erro: SEM_LIGACAO } };
    const p = typeof id === 'string' && id ? producoes.uma(id) : null;
    if (!p || p.arquivada) return { status: 404, corpo: { erro: 'Essa Produção não está mais na tela.' } };
    const u = producoes.ultimaMudanca(p.id);
    const sua = u && u.origem === ORIGEM_PROMEIRO && u.quem === email && u.tipo === 'etapa' && u.depois === p.etapa;
    if (!sua) {
      const erro = u ? 'A Produção mudou depois da sua mudança: não dá mais para desfazer. A tela foi lida de novo.' : 'Não há mudança sua para desfazer nesta Produção.';
      return { status: 409, corpo: { erro, producao: aTela(p.id) } };
    }
    if (u.desfaz) return { status: 409, corpo: { erro: 'Essa mudança já foi desfeita.', producao: aTela(p.id) } };

    // o contrário de cada mudança feita junto: a etapa volta; quem entrou sai, quem saiu entra de novo
    const entrou = u.junto.find((m) => m.tipo === 'designer-entrou');
    const saiu = u.junto.find((m) => m.tipo === 'designer-saiu');
    const mudancas = [{ tipo: 'etapa', antes: u.depois, depois: u.antes }];
    const ehDesigner = (nome) => p.designers.some((d) => nomeComparavel(d) === nomeComparavel(nome));
    if (entrou && ehDesigner(entrou.depois)) mudancas.push({ tipo: 'designer-saiu', antes: entrou.depois, depois: null });
    if (saiu && !ehDesigner(saiu.antes)) mudancas.push({ tipo: 'designer-entrou', antes: null, depois: saiu.antes });
    // #255: o desfazer da entrega devolve as marcas que ela pôs (as entregas de antes do #382 e o arrasto da Entrada
    // direto para a Entregue, #520, marcam; a volta à Entrada não desmarca nada)
    const marcadasNaEntrega = u.depois === 'entregue' ? u.junto.filter((m) => m.tipo === 'arte-marcada').map((m) => m.depois) : [];

    const feito = { antes: p.etapa, depois: u.antes, semCard: !p.cardId, trello: [] };
    if (p.cardId) {
      const comMembro = mudancas.length > 1;
      if (comMembro && !designer.membro) return { status: 403, corpo: { erro: SEM_MEMBRO } };
      if (!trello?.config?.chave || !trello?.config?.token) return { status: 503, corpo: { erro: 'O Trello não está configurado: nada mudou.' } };
      const praca = pracaDasListas(p, pracas);
      const passos = [];
      // o card volta para a lista de onde saiu: a entrega o levou à saída; a volta de Entregue, à entrada
      if (u.depois === 'entregue') passos.push(passoDeMover(p, 'entrada', 'saida', praca, trello));
      else if (u.antes === 'entregue') passos.push(passoDeMover(p, 'saida', 'entrada', praca, trello));
      for (const m of mudancas.slice(1)) passos.push(passoDoMembro(p, m.tipo === 'designer-entrou', designer.membro, trello));
      const r = await executar(p, passos);
      if (r.erro) return { status: 502, corpo: { erro: r.erro } };
      feito.trello = r.feito;
    }
    const aviso = marcadasNaEntrega.length ? await desmarcarOChecklistDaEntrega(p, trello, marcadasNaEntrega) : '';
    producoes.doPROMeiro(p.id, [...mudancas, ...marcadasNaEntrega.map((x) => ({ tipo: 'arte-desmarcada', antes: x, depois: null }))], { email, nome: designer.nome }, { desfaz: u.id });
    const designerMudou = mudancas[1];
    if (designerMudou) feito.designer = designerMudou.tipo === 'designer-entrou' ? { entrou: designerMudou.depois } : { saiu: designerMudou.antes };
    return { status: 200, corpo: { feito, producao: aTela(p.id), ...(aviso ? { aviso } : {}) } };
  }

  /**
   * O aviso do Padeiro (#139): o Produzir pelo Padeiro, com a hora da abertura.
   * @param p a Produção (producoes.doAviso)
   * @param designer { nome, membro } do designer ligado à chave
   * @param quem { id, nome } de quem os eventos dizem
   * @returns { status, corpo }: { producao, etapa, designers, eventos (os tipos gravados), trello (os passos) }
   */
  async function peloPadeiro({ producao: p, quando, acao = null }, { trello, designer, quem }) {
    if (!p || p.arquivada) return { status: 404, corpo: { erro: 'Essa Produção não está mais aberta no PROMeiro.' } };
    const ehDesigner = p.designers.some((d) => nomeComparavel(d) === nomeComparavel(designer.nome));
    const mudancas = [];
    if (p.etapa === 'entregue') mudancas.push({ tipo: 'abriu-o-projeto', antes: null, depois: designer.nome });
    else {
      if (p.etapa === 'entrada') mudancas.push({ tipo: 'etapa', antes: 'entrada', depois: 'produzindo' });
      if (!ehDesigner) mudancas.push({ tipo: 'designer-entrou', antes: null, depois: designer.nome });
    }
    const feito = { eventos: mudancas.map((m) => m.tipo), trello: [] };
    // no Trello, só o membro que entra de fato (o atrasado fica só no histórico)
    const entra = mudancas.some((m) => m.tipo === 'designer-entrou' && !producoes.atrasado(p.id, { ...m, quando }));
    if (entra && p.cardId) {
      if (!designer.membro) return { status: 403, corpo: { erro: SEM_MEMBRO } };
      if (!trello?.config?.chave || !trello?.config?.token) return { status: 503, corpo: { erro: 'O Trello não está configurado: nada mudou.' } };
      const r = await executar(p, [passoDoMembro(p, true, designer.membro, trello)]);
      if (r.erro) return { status: 502, corpo: { erro: r.erro } };
      feito.trello = r.feito;
    }
    if (mudancas.length) producoes.doPadeiro(p.id, mudancas, quem, quando, { acao });
    const agora = producoes.uma(p.id);
    return { status: 200, corpo: { producao: p.id, etapa: agora.etapa, designers: agora.designers, ...feito } };
  }

  /**
   * Grava as mudanças de uma ação da janela do After (#147): no Trello, só as que não chegaram atrasadas (o card movido
   * quando a etapa entra ou sai de Entregue; o membro do designer da chave que entra ou sai); depois, os eventos.
   * @param ctx { trello, pracas, designer: { nome, membro }, quem: { id, nome }, quando, acao, desfaz }
   * @returns { status, corpo: { feito: { eventos, trello } } } ou a recusa
   */
  async function gravarPeloPadeiro(p, mudancas, { trello, pracas, designer, quem, quando, acao, desfaz = null }) {
    const feito = { eventos: mudancas.map((m) => m.tipo), trello: [] };
    if (p.cardId) {
      const praca = pracaDasListas(p, pracas);
      const passos = [];
      for (const m of mudancas.filter((x) => !producoes.atrasado(p.id, { ...x, quando }))) {
        if (m.tipo === 'etapa' && m.depois === 'entregue') passos.push(passoDeMover(p, 'saida', 'entrada', praca, trello));
        else if (m.tipo === 'etapa' && m.antes === 'entregue') passos.push(passoDeMover(p, 'entrada', 'saida', praca, trello));
        else if (m.tipo === 'designer-entrou' || m.tipo === 'designer-saiu') passos.push({ ...passoDoMembro(p, m.tipo === 'designer-entrou', designer.membro, trello), comMembro: true });
      }
      if (passos.length) {
        if (passos.some((x) => x.comMembro) && !designer.membro) return { status: 403, corpo: { erro: SEM_MEMBRO } };
        if (!trello?.config?.chave || !trello?.config?.token) return { status: 503, corpo: { erro: 'O Trello não está configurado: nada mudou.' } };
        const r = await executar(p, passos);
        if (r.erro) return { status: 502, corpo: { erro: r.erro } };
        feito.trello = r.feito;
      }
    }
    producoes.doPadeiro(p.id, mudancas, quem, quando, { acao, desfaz });
    return { status: 200, corpo: { feito } };
  }

  const fechada = (p) => !p || p.arquivada;
  const NAO_ABERTA = { status: 404, corpo: { erro: 'Essa Produção não está mais aberta no PROMeiro.' } };

  /**
   * Entregar pela janela do After (#147): a etapa vai para Entregue e o card para a saída da praça.
   * @param p a Produção (producoes.uma)
   * @param ctx { trello, pracas, designer, quem, quando, acao }
   */
  async function entregarPeloPadeiro(p, ctx) {
    if (fechada(p)) return NAO_ABERTA;
    if (!DE_ONDE.entregue.includes(p.etapa)) return { status: 409, corpo: { erro: `Essa Produção já está ${ROTULO[p.etapa] ?? p.etapa}.` } };
    const r = await gravarPeloPadeiro(p, [{ tipo: 'etapa', antes: p.etapa, depois: 'entregue' }], ctx);
    // #382: entregar não marca nada (Entregue vale como pronto só na leitura)
    return r;
  }

  /**
   * Voltar para a Entrada pela janela do After (#147): o designer da chave sai; sem ninguém, a Produção volta para a
   * Entrada. A Entregue volta para a Entrada (e o designer sai, se está nela).
   */
  async function voltarPeloPadeiro(p, ctx) {
    if (fechada(p)) return NAO_ABERTA;
    const meu = p.designers.find((d) => nomeComparavel(d) === nomeComparavel(ctx.designer.nome));
    if (p.etapa === 'produzindo' && !meu) return { status: 403, corpo: { erro: 'Só quem está na Produção volta com ela para a Entrada.' } };
    const restam = p.designers.filter((d) => d !== meu);
    const mudancas = [];
    if (p.etapa === 'entregue' || (p.etapa === 'produzindo' && !restam.length)) mudancas.push({ tipo: 'etapa', antes: p.etapa, depois: 'entrada' });
    if (meu) mudancas.push({ tipo: 'designer-saiu', antes: meu, depois: null });
    if (!mudancas.length) return { status: 409, corpo: { erro: 'Essa Produção já está na Entrada.' } };
    return gravarPeloPadeiro(p, mudancas, ctx);
  }

  /**
   * Desfazer pela janela do After (#147): a ação contrária da última ação da chave na Produção (pegar, entregar ou
   * voltar). Só se é a última mudança da etapa e dos designers, ainda não desfeita; com `desfaz` (o identificador da
   * ação), só se é ela. Os eventos novos vêm depois da ação desfeita (a regra do conflito não os deixa para trás).
   */
  async function desfazerPeloPadeiro(p, { desfaz, ...ctx }) {
    if (fechada(p)) return NAO_ABERTA;
    const u = producoes.ultimaDaJanela(p.id);
    const sua = u && u.origem === ORIGEM_PADEIRO && u.quem === ctx.quem.id && u.acao;
    if (!sua) return { status: 409, corpo: { erro: u ? 'A Produção mudou depois da sua última ação: não dá mais para desfazer.' : 'Não há ação sua para desfazer nesta Produção.' } };
    if (u.desfaz) return { status: 409, corpo: { erro: 'Essa ação já foi desfeita.' } };
    if (desfaz && desfaz !== u.acao) return { status: 409, corpo: { erro: 'A sua última ação nesta Produção é outra: não dá para desfazer essa.' } };
    const ehDesigner = (nome) => p.designers.some((d) => nomeComparavel(d) === nomeComparavel(nome));
    // o contrário de cada mudança: a etapa volta; quem entrou sai, quem saiu entra de novo
    const mudancas = u.junto.flatMap((m) => {
      if (m.tipo === 'designer-entrou') return ehDesigner(m.depois) ? [{ tipo: 'designer-saiu', antes: m.depois, depois: null }] : [];
      if (m.tipo === 'designer-saiu') return ehDesigner(m.antes) ? [] : [{ tipo: 'designer-entrou', antes: null, depois: m.antes }];
      return [{ tipo: m.tipo, antes: m.depois, depois: m.antes }];
    });
    const quando = ctx.quando > u.quando ? ctx.quando : new Date(Date.parse(u.quando) + 1).toISOString();
    const r = await gravarPeloPadeiro(p, mudancas, { ...ctx, quando, desfaz: u.id });
    // #255: o desfazer da entrega devolve as marcas que ela pôs, aqui e no checklist do card (só as entregas de antes do
    // #382 marcavam)
    const marcadas = u.junto.some((m) => m.tipo === 'etapa' && m.depois === 'entregue') ? producoes.marcasDaAcao(p.id, u.quem, u.acao) : [];
    if (r.status === 200 && marcadas.length) {
      producoes.doPadeiro(p.id, marcadas.map((x) => ({ tipo: 'arte-desmarcada', antes: x, depois: null })), ctx.quem, quando, { acao: ctx.acao, desfaz: u.id });
      await desmarcarOChecklistDaEntrega(p, ctx.trello, marcadas);
    }
    return r;
  }

  /** Os passos no Trello para levar a Produção à etapa, em ordem. */
  function passosDaMudanca(p, etapa, { trello, pracas, membro }) {
    const praca = pracaDasListas(p, pracas);
    if (etapa === 'entregue') return [passoDeMover(p, 'saida', 'entrada', praca, trello)];
    if (etapa === 'produzindo') return [passoDoMembro(p, true, membro, trello)];
    if (p.etapa === 'entregue') return [reabrir(p, { trello, pracas }).passo];
    return [passoDoMembro(p, false, membro, trello)];
  }

  return { mudar, desfazer, peloPadeiro, entregarPeloPadeiro, voltarPeloPadeiro, desfazerPeloPadeiro };
}
