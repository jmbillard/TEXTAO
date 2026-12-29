/* O ciclo do roteiro (#102, spec #100): o estado de um roteiro num ciclo único e quando aconteceu cada passo, do que o
   PROMeiro já sabe (nada do Trello): a chegada à fila, o envio, a Produção e a data da claquete. Puro e compartilhado:
   o servidor diz o estado ("meus roteiros") e o navegador escreve as datas no relógio local, como a agenda mostra.

   Escrevendo → Em aprovação → Para corrigir → Aprovado → Em revisão → Produzindo → Entregue → Exibido

   O Escrevendo vale desde o editor de escrita (#189): o Roteiro escrito no PROMeiro está nele enquanto é **sendo
   escrito**; no roteiro que chegou de fora, o passo aconteceu fora do PROMeiro ("fora"). Os três passos da aprovação
   (#425, `modelo/aprovacao.ts`) são só dos escritos no PROMeiro: o que chega de fora foi aprovado antes de entrar
   ("fora"). O Para corrigir só acontece com a reprovação: o roteiro aprovado de primeira o pula ("pulou"). Só
   sintaxe que o Node apaga. */
import type { Etapa } from './producao.ts';
import type { EstadoDaAprovacao } from './aprovacao.ts';
import { ondeProduz } from './conectores.ts';
import { horaCurta } from './prazo.ts';
import { diaEmSaoPaulo, horaEmSaoPaulo } from './saoPaulo.ts';

export type EstadoDoCiclo = 'escrevendo' | 'aprovacao' | 'corrigir' | 'aprovado' | 'revisao' | 'produzindo' | 'entregue' | 'exibido';

/** O ciclo, na ordem; `aprovacao` são os passos da aprovação do roteiro (#425), só dos escritos no PROMeiro. */
export const CICLO: readonly { id: EstadoDoCiclo; nome: string; aprovacao: boolean }[] = [
  { id: 'escrevendo', nome: 'Escrevendo', aprovacao: false },
  { id: 'aprovacao', nome: 'Em aprovação', aprovacao: true },
  { id: 'corrigir', nome: 'Para corrigir', aprovacao: true },
  { id: 'aprovado', nome: 'Aprovado', aprovacao: true },
  { id: 'revisao', nome: 'Em revisão', aprovacao: false },
  { id: 'produzindo', nome: 'Produzindo', aprovacao: false },
  { id: 'entregue', nome: 'Entregue', aprovacao: false },
  { id: 'exibido', nome: 'Exibido', aprovacao: false },
];

/** O estado do ciclo de cada estado da aprovação. */
const DA_APROVACAO: Record<EstadoDaAprovacao, EstadoDoCiclo> = { 'em-aprovacao': 'aprovacao', 'para-corrigir': 'corrigir', aprovado: 'aprovado' };

/** O que o ciclo lê do roteiro. */
export interface FatosDoCiclo {
  /** quando o roteiro chegou à fila (ISO) */
  chegouEm: string | null;
  /** quando foi enviado ao Trello (ISO); null sem envio */
  enviadoEm: string | null;
  /** a Produção ligada ao roteiro (pelo Roteiro ou pelo card do envio); null sem nenhuma */
  producao: { etapa: Etapa; entradaEm: string | null; entregaEm: string | null } | null;
  /** a data da claquete (AAAA-MM-DD); sem ela, o roteiro fica no último estado conhecido */
  dataExibicao: string | null | undefined;
  /** o Roteiro escrito no PROMeiro (#189): 'sendo-escrito' antes do primeiro Enviar, 'enviado' depois; ausente no
      roteiro que chegou de fora */
  escrito?: 'sendo-escrito' | 'enviado' | null;
  /** quando o Roteiro escrito no PROMeiro começou (ISO) */
  escritoEm?: string | null;
  /** a aprovação do roteiro escrito (#425): o estado, desde quando, e quando foi mandado, reprovado e aprovado por
      último; null sem nenhum passo (o sendo escrito que nunca foi mandado, e o enviado de antes da aprovação) */
  aprovacao?: { estado: EstadoDaAprovacao; desde: string; mandouEm: string | null; reprovouEm: string | null; aprovouEm: string | null } | null;
}

export interface PassoDoCiclo {
  id: EstadoDoCiclo;
  nome: string;
  /** fora: aconteceu fora do PROMeiro (o Escrevendo e a aprovação do roteiro que chegou de fora, e a aprovação do
      escrito enviado antes do #425); pulou: o Para corrigir de quem foi aprovado sem reprovação; feito: já passou;
      agora: o estado; depois: ainda não */
  situacao: 'fora' | 'pulou' | 'feito' | 'agora' | 'depois';
  /** quando aconteceu (ISO; no Exibido, a data AAAA-MM-DD); null no passo que não aconteceu ou sem data conhecida */
  quando: string | null;
}

export interface CicloDoRoteiro {
  estado: EstadoDoCiclo;
  passos: PassoDoCiclo[];
}

const ehData = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

/**
 * O estado e os passos. Escrevendo: o Roteiro escrito no PROMeiro ainda não foi mandado para aprovação. Em aprovação,
 * Para corrigir e Aprovado (#425): os passos da aprovação; o em aprovação e o para corrigir valem também depois do
 * Enviar (o texto mudou depois de aprovado), e o aprovado até o Enviar. Em revisão: chegou à fila. Produzindo: foi enviado (com a Produção em Entrada ou Produzindo,
 * ou ainda sem ela). Entregue: a Produção está Entregue ou arquivada. Exibido: a data da claquete é de antes de hoje.
 * @param hoje o dia de hoje (AAAA-MM-DD), no fuso da casa
 */
export function cicloDoRoteiro(f: FatosDoCiclo, hoje: string): CicloDoRoteiro {
  const etapa = f.producao?.etapa;
  const entregue = etapa === 'entregue' || etapa === 'arquivada';
  const exibido = ehData(f.dataExibicao) && f.dataExibicao < hoje;
  const sendoEscrito = f.escrito === 'sendo-escrito';
  const ap = f.escrito ? (f.aprovacao ?? null) : null;
  const naAprovacao = ap && (ap.estado !== 'aprovado' || sendoEscrito) ? DA_APROVACAO[ap.estado] : null;
  const estado: EstadoDoCiclo = sendoEscrito && !ap ? 'escrevendo' : naAprovacao && (sendoEscrito || !exibido) ? naAprovacao : exibido ? 'exibido' : entregue ? 'entregue' : f.enviadoEm || etapa ? 'produzindo' : 'revisao';
  const quando: Partial<Record<EstadoDoCiclo, string | null>> = {
    escrevendo: f.escritoEm ?? null,
    aprovacao: ap?.mandouEm ?? null,
    corrigir: ap?.reprovouEm ?? null,
    aprovado: ap?.aprovouEm ?? null,
    revisao: f.chegouEm,
    produzindo: f.enviadoEm ?? f.producao?.entradaEm ?? null,
    entregue: entregue ? (f.producao?.entregaEm ?? null) : null,
    exibido: exibido ? (f.dataExibicao as string) : null,
  };
  const k = CICLO.findIndex((c) => c.id === estado);
  const passos = CICLO.map((c, i): PassoDoCiclo => {
    // a aprovação do que chegou de fora (ou do escrito enviado antes dela) aconteceu fora do PROMeiro
    const fora = (c.id === 'escrevendo' && !f.escrito) || (c.aprovacao && !ap && !sendoEscrito);
    // o Para corrigir que não aconteceu: aprovado de primeira (ou voltou para aprovação sem reprovação)
    const pulou = c.id === 'corrigir' && i < k && !ap?.reprovouEm;
    const situacao = fora ? 'fora' : pulou ? 'pulou' : i < k ? 'feito' : i === k ? 'agora' : 'depois';
    return { id: c.id, nome: c.nome, situacao, quando: situacao === 'feito' || situacao === 'agora' ? (quando[c.id] ?? null) : null };
  });
  return { estado, passos };
}

const instante = (s: string) => {
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : new Date(t);
};
const diaEHora = (d: Date) => {
  const [, mes, dia] = diaEmSaoPaulo(d).split('-').map(Number);
  return `${dia}/${mes}, ${horaCurta(horaEmSaoPaulo(d))}`;
};
/** O que cada passo diz antes da data. */
const VERBO: Partial<Record<EstadoDoCiclo, string>> = { escrevendo: 'começou', aprovacao: 'mandou para aprovar', corrigir: 'para corrigir', aprovado: 'aprovado', revisao: 'chegou', entregue: 'entregue', exibido: 'foi ao ar' };

/**
 * Os passos que aconteceram, em frases curtas com a data, na hora de São Paulo: "chegou 26/11, 9h40", "no Trello 26/11,
 * 11h02", "entregue 27/11, 16h20", "foi ao ar 3/12" (a claquete tem só o dia). O passo sem data conhecida fica de fora.
 * Sem o Trello nesta instância (#436, ADR 0013), o passo Produzindo diz "na produção". Saem na ordem do tempo (o que
 * voltou e foi mandado de novo mostra a correção antes); o dia da exibição, sem hora, vale pelo fim dele.
 */
export function frasesDoCiclo(passos: readonly PassoDoCiclo[], { trello = true }: { trello?: boolean } = {}): string[] {
  const frases = passos.flatMap((p): { em: number; frase: string }[] => {
    const verbo = p.id === 'produzindo' ? ondeProduz(trello) : VERBO[p.id];
    if (!verbo || !p.quando) return [];
    if (ehData(p.quando)) {
      const [, mes, dia] = p.quando.split('-').map(Number);
      // sem hora, vale o fim do dia: a claquete foi ao ar depois do que se fez nele
      return [{ em: Date.parse(`${p.quando}T23:59:59-03:00`), frase: `${verbo} ${dia}/${mes}` }];
    }
    const d = instante(p.quando);
    return d ? [{ em: d.getTime(), frase: `${verbo} ${diaEHora(d)}` }] : [];
  });
  return frases.sort((a, b) => a.em - b.em).map((f) => f.frase);
}
