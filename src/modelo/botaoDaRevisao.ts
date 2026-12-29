/* O botão principal da revisão (#485, a spec #478): Enviar, Atualizar ou Próximo, num estado só, sem React. A tela
   manda o estado do envio, o tour, os conectores, a pergunta da produção e a fila de revisão, e desenha o que volta:
   o rótulo, a dica, o travado e a ação saem juntos, e não se desencontram. O próximo para revisar é escolhido aqui, uma
   vez só (`filaDaRevisao`), para o botão, a seta da fila, a contagem e a tecla R da Fila.

   ADR 0013 (o PROMeiro primeiro, conectores opcionais) mora aqui: o Enviar existe com o envio ao Trello ligado, sem o
   Trello (#584: o Enviar cria a Produção no PROMeiro, como a aprovação na escrita), no exemplo do tour (quem decide o
   que ele faz é o tour) e na versão que herdou a Produção (#426: a revisão leva as artes a ela). Sem o Trello
   configurado, nada fala dele nem do card: nem o botão, nem a barra do polegar, nem o aviso do envio. */

/** O estado do envio de um roteiro (o `EnvioTrello`): "herdado" (#347) é o reenvio que ficou com a Produção do envio
 *  anterior e espera a revisão levar as artes a ela; "duplicado", a claquete que já tinha entrado pelo upload antigo. */
import { ondeProduz } from './conectores';

export type EstadoDoEnvio = 'enviando' | 'enviado' | 'duplicado' | 'erro' | 'herdado';

/** Um roteiro da fila de revisão: o que o próximo para revisar precisa saber dele. */
export interface NaFila {
  id: string;
  revisadoPor?: unknown;
  meta: { claquete?: string };
}

/** Quem está aberto em cada roteiro agora (pela id), fora a edição simultânea deste. */
export type Presenca = Readonly<Record<string, readonly { email: string }[] | undefined>>;

/** Eu: o meu e-mail (o roteiro aberto só por mim, noutra aba, não conta como ocupado) e o roteiro em que estou. */
export interface Eu {
  email?: string;
  roteiro?: string;
}

/** A fila de revisão vista do roteiro em que estou. */
export interface FilaDaRevisao<T extends NaFila> {
  /** o próximo para revisar: o primeiro depois do atual, com a volta no fim, que ninguém revisou e ninguém mais está com
   *  aberto; sem nenhum, a ida ao próximo volta para a fila */
  proximo?: T;
  /** quantos outros pedem revisão (o "+N para revisar") */
  restam: number;
  /** as setas da fila, que andam sem pular ninguém; no fim, a seguinte volta ao começo. Fora da fila, a seguinte é o
   *  próximo para revisar. */
  anterior?: T;
  seguinte?: T;
}

/** Da fila de revisão em ordem (os roteiros que pedem revisão, mais o atual, na ordem da Fila), o próximo para revisar,
 *  a contagem e as setas. */
export function filaDaRevisao<T extends NaFila>(ordem: readonly T[], eu: Eu, presenca: Presenca): FilaDaRevisao<T> {
  const meu = (eu.email ?? '').toLowerCase();
  const deOutro = (id: string) => (presenca[id] ?? []).some((p) => p.email.toLowerCase() !== meu);
  const i = ordem.findIndex((r) => r.id === eu.roteiro);
  const proximo = [...ordem.slice(i + 1), ...ordem.slice(0, Math.max(i, 0))].find((r) => !r.revisadoPor && !deOutro(r.id));
  return {
    proximo,
    restam: ordem.length - (i >= 0 ? 1 : 0),
    anterior: i > 0 ? ordem[i - 1] : undefined,
    seguinte: i >= 0 ? (ordem[i + 1] ?? (i > 0 ? ordem[0] : undefined)) : proximo,
  };
}

/** O que a tela sabe na hora de desenhar o botão. */
export interface EstadoDaRevisao<T extends NaFila = NaFila> {
  /** o envio deste roteiro (o da tela, ou o que a fila sabe); sem envio, undefined */
  envio?: { estado: EstadoDoEnvio; erro?: string };
  /** o envio ao Trello ligado nesta instância (a chave, o token e a lista) */
  envioAoTrello: boolean;
  /** o Trello configurado nesta instância (ADR 0013): sem ele, nenhum texto fala dele, e o Enviar cria a Produção */
  trelloConectado: boolean;
  /** o roteiro está no servidor (sem ele, fica só no navegador e não há para onde mandar) */
  servidor: boolean;
  /** o exemplo do tour: o Enviar é do tour */
  tour: boolean;
  /** só leitura (o roteiro de outro, o histórico) */
  leitura: boolean;
  /** a revisão já pode mexer (a sala e o texto carregados) */
  liberado: boolean;
  /** a V2 do que já foi enviado: atualiza o card que já existe */
  v2: boolean;
  /** a pergunta da produção: a claquete já está na produção da arte, falta decidir se é uma V2 */
  naProducao: boolean;
  /** a fila de revisão em ordem (os que pedem revisão, mais o atual), quem sou e quem está em cada roteiro */
  ordem: readonly T[];
  eu: Eu;
  presenca: Presenca;
  /** #645: depois do envio, o próximo da Fila abre (quem não veio dela volta para onde estava) */
  abreOProximo: boolean;
  /** o nome da complexidade do card e o atalho do botão, para a dica */
  complexidade: string;
  atalho: string;
}

/** O que o botão faz: o envio simulado do tour, mandar e ir ao próximo, abrir a comparação com a produção, ir ao
 *  próximo, ou nada (travado, mandando, ou sem próximo). */
export type AcaoPrincipal = 'tour' | 'mandar' | 'comparar' | 'proximo' | 'nada';

/** O botão principal e o que a tela desenha em volta dele, decididos juntos. */
export interface BotaoPrincipal<T extends NaFila = NaFila> {
  /** sem nada para mandar e sem próximo, o botão não aparece */
  visivel: boolean;
  rotulo: string;
  /** o `title` (sem dica no erro sem mensagem) */
  dica: string | undefined;
  travado: boolean;
  acao: AcaoPrincipal;
  /** o logo do Trello, quando manda e o Trello está conectado (#582); a seta, quando vai ao próximo; sem o Trello, nenhum */
  icone: 'trello' | 'seta' | null;
  /** o envio deu erro: o botão fica no tom do erro */
  erro: boolean;
  /** o botão manda este roteiro (a seta da fila, então, pula sem mandar) */
  vaiMandar: boolean;
  /** já foi: o botão do Trello aparece ao lado */
  noTrello: boolean;
  /** a pergunta da produção fica à vista (e o botão, travado até decidir) */
  perguntaProducao: boolean;
  /** o nome da barra do polegar, no celular */
  nomeDaBarra: string;
  /** o que o envio faz, para o resumo que o Enviar abre (B-S1): "Cria o card com as artes, os campos e o PDF e abre X" */
  oQueFaz: string;
  fila: FilaDaRevisao<T>;
}

/** Do estado da revisão, o botão principal: o rótulo, a dica, o travado e a ação, juntos. */
export function decidirOBotao<T extends NaFila>(e: EstadoDaRevisao<T>): BotaoPrincipal<T> {
  const fila = filaDaRevisao(e.ordem, e.eu, e.presenca);
  const estado = e.envio?.estado;
  // o exemplo do tour fala do Trello mesmo sem ele: quem decide o que ele faz é o tour
  const doTrello = e.trelloConectado || e.tour;
  const semOTrello = e.servidor && !e.trelloConectado;
  const podeMandar = (e.envioAoTrello || semOTrello || e.tour || estado === 'herdado') && !e.leitura && e.liberado;
  const jaFoi = estado === 'enviado' || estado === 'duplicado';
  const noTrello = doTrello && jaFoi;
  const vaiMandar = podeMandar && !jaFoi;
  const perguntaProducao = vaiMandar && e.naProducao;
  const proximo = fila.proximo;
  const atalho = `(${e.atalho})`;
  const eAbre = e.abreOProximo && proximo ? ` e abre ${proximo.meta.claquete || 'o próximo'}` : '';
  const rotulo =
    estado === 'enviando' ? 'Mandando…' : !vaiMandar ? 'Próximo' : estado === 'erro' ? 'Tentar de novo' : e.v2 || estado === 'herdado' ? 'Atualizar' : 'Enviar';
  const oQueFaz = !doTrello
    ? estado === 'herdado' || e.v2
      ? 'Leva as artes desta versão à Produção que já existe'
      : 'Cria a Produção com as artes do roteiro'
    : estado === 'herdado'
      ? 'Leva as artes desta versão ao card que já existe'
      : e.v2
        ? 'Põe as artes novas no card que já existe'
        : 'Cria o card com as artes, os campos e o PDF';
  const dica = !vaiMandar
    ? `${proximo?.meta.claquete || 'Próximo roteiro'} ${atalho}`
    : perguntaProducao
      ? `Antes, compare com o que já está ${ondeProduz(e.trelloConectado)} e decida`
      : estado === 'erro'
        ? e.envio?.erro
        : `${oQueFaz} · complexidade ${e.complexidade}${eAbre} ${atalho}`;
  const acao: AcaoPrincipal =
    !e.liberado || estado === 'enviando' ? 'nada' : e.tour ? 'tour' : !vaiMandar ? (proximo ? 'proximo' : 'nada') : perguntaProducao ? 'comparar' : 'mandar';
  return {
    visivel: vaiMandar || !!proximo,
    rotulo,
    dica,
    travado: !e.liberado || estado === 'enviando' || perguntaProducao,
    acao,
    icone: !vaiMandar ? 'seta' : e.trelloConectado ? 'trello' : null,
    erro: estado === 'erro',
    vaiMandar,
    noTrello,
    perguntaProducao,
    nomeDaBarra: e.trelloConectado ? 'Enviar ao Trello' : 'Enviar',
    oQueFaz: `${oQueFaz}${eAbre}`,
    fila,
  };
}

/** A volta do envio: o estado, o card (sem ele, a Produção sem o Trello, #426), os avisos do servidor e se a Produção
 *  nasceu agora (#584: o roteiro de fora, sem o Trello). */
export interface VoltaDoEnvio {
  estado: string;
  url?: string;
  avisos?: string[];
  nasceu?: boolean;
  /** #645: o card foi apagado no Trello, e a versão nova ficou só no PROMeiro */
  semOCard?: boolean;
  /** o motivo, quando não foi */
  erro?: string;
}

/** O aviso depois do envio. Sem o Trello configurado (ADR 0013, #436), o que não foi são as artes para a Produção. */
export function avisoDoEnvio(volta: VoltaDoEnvio | { erro: string }, trelloConectado: boolean): string {
  if (!('estado' in volta)) return `${trelloConectado ? 'Não foi para o Trello' : 'As artes não foram para a Produção'}: ${volta.erro}`;
  if (volta.estado === 'duplicado') return 'Essa claquete já tinha entrado hoje pelo upload antigo. Não criei outro card.';
  if (volta.semOCard) return 'O card foi apagado no Trello: a versão nova ficou só no PROMeiro.';
  if (volta.avisos?.length) return `Foi para o Trello, mas: ${volta.avisos[0]}${volta.avisos.length > 1 ? ` (e mais ${volta.avisos.length - 1})` : ''}.`;
  if (volta.url) return 'Foi para o Trello.';
  return volta.nasceu ? 'A Produção nasceu na Entrada da arte.' : 'As artes foram para a Produção.';
}
