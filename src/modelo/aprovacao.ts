/* A aprovação do roteiro (#425, spec #421, ADR 0013): o Roteiro escrito no PROMeiro vai para aprovação, o aprovador
   aprova ou reprova, e os redatores corrigem e mandam de novo. Puro e compartilhado: o servidor guarda os passos e
   decide com estas regras; o navegador só mostra o que o servidor disse. Só sintaxe que o Node apaga.

   sendo escrito → em aprovação (qualquer redator manda) → para corrigir (reprovado) → em aprovação (corrigido) → aprovado

   O texto mudado depois de aprovado volta o roteiro para "em aprovação" (o passo "mudou"), sozinho. Aprovar faz a
   Produção nascer e põe o roteiro na fila (#426): o Enviar do escrito passou a ser parte da aprovação. */

import type { ClaqueteLida } from './mudancasNoTexto';

/** O estado da aprovação. Sem nenhum passo (null), o roteiro está sendo escrito e nunca foi mandado. */
export type EstadoDaAprovacao = 'em-aprovacao' | 'para-corrigir' | 'aprovado';

/** O que alguém faz: mandar para aprovar (o redator), aprovar e reprovar (o aprovador). */
export type AcaoDaAprovacao = 'mandar' | 'aprovar' | 'reprovar';
export const ehAcaoDaAprovacao = (x: unknown): x is AcaoDaAprovacao => x === 'mandar' || x === 'aprovar' || x === 'reprovar';

/** Um passo guardado: mandou, aprovou, reprovou ou mudou (o texto mudou depois de aprovado e voltou para aprovação). */
export type TipoDoPasso = 'mandou' | 'aprovou' | 'reprovou' | 'mudou';

export interface PassoDaAprovacao {
  passo: TipoDoPasso;
  por: { nome: string; email: string };
  /** quando (ISO) */
  em: string;
  /** o motivo geral da reprovação ('' sem motivo) */
  motivo?: string;
}

/** O estado depois de cada passo. */
export const ESTADO_DEPOIS_DO_PASSO: Record<TipoDoPasso, EstadoDaAprovacao> = { mandou: 'em-aprovacao', mudou: 'em-aprovacao', reprovou: 'para-corrigir', aprovou: 'aprovado' };

/** O nome de cada estado, como o ciclo do roteiro escreve. */
export const NOME_DA_APROVACAO: Record<EstadoDaAprovacao, string> = { 'em-aprovacao': 'Em aprovação', 'para-corrigir': 'Para corrigir', aprovado: 'Aprovado' };

/**
 * A transição: o estado que a ação leva, ou o motivo da recusa. Mandar vale do sendo escrito (null) e do para
 * corrigir; aprovar e reprovar, só do em aprovação.
 */
export function transicao(atual: EstadoDaAprovacao | null, acao: AcaoDaAprovacao): { estado: EstadoDaAprovacao } | { erro: string } {
  if (acao === 'mandar') {
    if (atual === 'em-aprovacao') return { erro: 'Este roteiro já está em aprovação.' };
    if (atual === 'aprovado') return { erro: 'Este roteiro já foi aprovado: mudar o texto o manda de novo para aprovação.' };
    return { estado: 'em-aprovacao' };
  }
  if (atual !== 'em-aprovacao') return { erro: atual === null ? 'Este roteiro ainda não foi mandado para aprovação.' : atual === 'aprovado' ? 'Este roteiro já foi aprovado.' : 'Este roteiro está com os redatores, para corrigir.' };
  return { estado: acao === 'aprovar' ? 'aprovado' : 'para-corrigir' };
}

/**
 * O Enviar do escrito para a fila (#426): só o aprovado vai. A aprovação já o põe lá sozinha; o enviado antes de a
 * aprovação existir (enviado, sem nenhum passo) conta como aprovado e segue com o Enviar de antes. Os outros (sendo
 * escrito, em aprovação, para corrigir) não vão.
 */
export const vaiParaAFila = ({ estado, enviado }: { estado: EstadoDaAprovacao | null; enviado: boolean }) => estado === 'aprovado' || (estado === null && enviado);

/** O que falta para o roteiro ir para aprovação (#433): o título e a praça. */
export type FaltaParaMandar = 'titulo' | 'praca';

/**
 * #433: o roteiro só vai para aprovação com o título e com a praça (uma das registradas). Devolve o que falta, na ordem
 * da folha; vazio, pode mandar. A mesma regra no servidor (que recusa) e na folha (que diz o motivo antes de pedir).
 * @param siglas as siglas das praças registradas
 */
export function faltaParaMandar(meta: { titulo?: unknown; praca?: unknown }, siglas: readonly string[]): FaltaParaMandar[] {
  const titulo = typeof meta.titulo === 'string' ? meta.titulo.trim() : '';
  const praca = typeof meta.praca === 'string' ? meta.praca.trim() : '';
  return [...(titulo ? [] : (['titulo'] as const)), ...(praca && siglas.includes(praca) ? [] : (['praca'] as const))];
}

/** O motivo, dito a quem tentou mandar ('' sem falta). */
export function motivoDaFalta(faltas: readonly FaltaParaMandar[]): string {
  if (!faltas.length) return '';
  if (faltas.length > 1) return 'Faltam o título e a praça: preencha os dois antes de mandar para aprovar.';
  return faltas[0] === 'titulo' ? 'Falta o título: dê um título ao roteiro antes de mandar para aprovar.' : 'Falta a praça: escolha a praça do roteiro antes de mandar para aprovar.';
}

/**
 * #433: a reaprovação é o roteiro que já foi aprovado uma vez e voltou para aprovação (o texto mudou). Ao aprovar de
 * novo, o aprovador responde "já foi liberada para exibição?": não, é a versão seguinte (V2); sim, a letra seguinte (B).
 * A mesma pergunta e a mesma regra do Enviar (`proximaLetraEVersao`).
 */
export const ehReaprovacao = (a: Pick<AprovacaoDoRoteiro, 'estado' | 'aprovou'> | null) => a?.estado === 'em-aprovacao' && !!a.aprovou;

/** Quem pode cada ação: quem escreve o roteiro manda; quem tem "aprovar roteiro" aprova e reprova. */
export const podeNaAprovacao = (acao: AcaoDaAprovacao, q: { escreve: boolean; aprova: boolean }) => (acao === 'mandar' ? q.escreve : q.aprova);

/** O que a tela e as listas leem da aprovação de um roteiro. */
export interface AprovacaoDoRoteiro {
  estado: EstadoDaAprovacao;
  /** quando o estado começou (ISO) */
  desde: string;
  /** quem mandou por último (no "mudou", quem mudou o texto) e quando */
  mandou: { nome: string; email: string; em: string } | null;
  /** a primeira ida para aprovação, ou a volta (depois de uma reprovação ou do texto mudado depois de aprovado) */
  ida: 'primeira' | 'volta';
  /** a última reprovação, com o motivo ('' sem motivo) */
  reprovou: { nome: string; email: string; em: string; motivo: string } | null;
  /** a última aprovação */
  aprovou: { nome: string; email: string; em: string } | null;
  /** o roteiro voltou para aprovação porque o texto mudou depois de aprovado */
  mudou: boolean;
  /** P18 (teste de uso, 19/12/2026): em aprovação, o texto mudou depois do último mandar (só na leitura da página) */
  mudouDepoisDeMandar?: boolean;
}

/** #460: o que o aprovador leu antes desta volta: o texto guardado (`textoParaAprovar`) e a praça e a duração de então. */
export interface LeituraDoAprovador {
  texto: string;
  claquete: ClaqueteLida | null;
}

/** O resumo dos passos (na ordem em que aconteceram), ou null sem nenhum: o roteiro sendo escrito. */
export function resumoDaAprovacao(passos: readonly PassoDaAprovacao[]): AprovacaoDoRoteiro | null {
  const ultimo = passos.at(-1);
  if (!ultimo) return null;
  const quem = (p: PassoDaAprovacao | undefined) => (p ? { nome: p.por.nome, email: p.por.email, em: p.em } : null);
  const mandos = passos.filter((p) => p.passo === 'mandou' || p.passo === 'mudou');
  const ultimoMando = mandos.at(-1);
  const reprovou = [...passos].reverse().find((p) => p.passo === 'reprovou');
  return {
    estado: ESTADO_DEPOIS_DO_PASSO[ultimo.passo],
    desde: ultimo.em,
    mandou: quem(ultimoMando),
    ida: mandos.length > 1 ? 'volta' : 'primeira',
    reprovou: reprovou ? { ...quem(reprovou)!, motivo: reprovou.motivo ?? '' } : null,
    aprovou: quem([...passos].reverse().find((p) => p.passo === 'aprovou')),
    mudou: ultimoMando?.passo === 'mudou',
  };
}

/** O motivo da reprovação, limpo: sem espaços sobrando, até 1000 letras. Nada é obrigatório. */
export const motivoLimpo = (m: unknown) => (typeof m === 'string' ? m.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1000) : '');

/** O texto de um nó (ProseMirror JSON), em qualquer fundura. */
const textoDe = (no: unknown): string => {
  if (!no || typeof no !== 'object') return '';
  const n = no as { text?: unknown; content?: unknown };
  if (typeof n.text === 'string') return n.text;
  return Array.isArray(n.content) ? n.content.map(textoDe).join('') : '';
};

/** O texto de um trecho como a aprovação o guarda e compara: os espaços (e as quebras) juntados num só, sem as pontas.
    A folha do aprovador marca as mudanças pela mesma regra (`editor/mudancas.ts`). */
export const textoDoTrechoParaAprovar = (texto: string) => texto.replace(/\s+/g, ' ').trim();

/**
 * O texto do roteiro, para saber se ele mudou depois de aprovado: cada trecho com o tipo dele, sem as marcas (a arte
 * marcada, o comentário e a sugestão não mudam o texto) e sem os trechos vazios. O título não conta.
 */
export function textoParaAprovar(doc: unknown): string {
  const blocos = doc && typeof doc === 'object' && Array.isArray((doc as { content?: unknown }).content) ? ((doc as { content: unknown[] }).content as { attrs?: { tipo?: unknown } }[]) : [];
  return blocos
    .map((b) => [typeof b.attrs?.tipo === 'string' ? b.attrs.tipo : '', textoDoTrechoParaAprovar(textoDe(b))] as const)
    .filter(([, t]) => t)
    .map(([tipo, t]) => `${tipo}|${t}`)
    .join('\n');
}

/** Um roteiro em aprovação, como o Hoje do aprovador o recebe (o "Para aprovar"). */
export interface ParaAprovar {
  id: string;
  titulo: string;
  claquete: string;
  atracao: string;
  praca: string;
  aprovacao: AprovacaoDoRoteiro;
}

/** O "Para aprovar": só os em aprovação, do que espera há mais tempo para o mais novo. */
export const paraAprovar = <T extends { aprovacao: AprovacaoDoRoteiro | null }>(roteiros: readonly T[]): T[] =>
  roteiros.filter((r) => r.aprovacao?.estado === 'em-aprovacao').sort((a, b) => a.aprovacao!.desde.localeCompare(b.aprovacao!.desde));

/** "primeira ida" ou "voltou corrigido" (ou "o texto mudou", depois de aprovado): o olhar certo para quem aprova. */
export const fraseDaIda = (a: Pick<AprovacaoDoRoteiro, 'ida' | 'mudou'>) => (a.ida === 'primeira' ? 'primeira ida' : a.mudou ? 'mudou depois de aprovado' : 'voltou corrigido');
