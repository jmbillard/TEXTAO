/* A escrita e a aprovação na linha do tempo da Produção (#427, spec #421): as versões guardadas do Roteiro escrito no
   PROMeiro (a primeira letra, as edições, a correção) e os passos da aprovação que a Produção não anota (mandou,
   reprovou, reenviou) viram eventos da linha do tempo dela, antes da Entrada. O "aprovou" que a fez nascer, o texto
   mudado depois de aprovado e a versão nova aprovada já são eventos da Produção (#426) e não se repetem aqui. Puro e
   compartilhado: o servidor monta os eventos ao abrir a Produção; só sintaxe que o Node apaga. */
import type { PassoDaAprovacao } from './aprovacao.ts';
import type { EventoDaLinha } from './linhaDoTempo.ts';

/** A versão guardada do escrito, como o servidor lista. */
export interface VersaoDoEscrito {
  criadoEm: string;
  por: { nome?: string | null } | null;
  motivo: string;
}
/** O comentário do escrito, só o que a conta da reprovação lê. */
export interface ComentarioDoEscrito {
  criadoEm: string;
  autor: { email: string };
  /** a resposta a outro comentário (não conta) */
  fio?: string | null;
}

const ORIGEM = 'PROMeiro';
const t = (iso: string) => {
  const n = Date.parse(iso);
  return Number.isNaN(n) ? 0 : n;
};

/**
 * Os eventos da escrita e da aprovação, do mais velho ao mais novo. Das versões, todas menos a foto do envio (a
 * aprovação já conta); dos passos, o "mandou" (o primeiro) e o "reenviou" (os seguintes) e o "reprovou", com o motivo
 * em `depois` e, em `antes`, quantos comentários quem reprovou deixou no texto naquela ida (do mandar ao reprovar).
 */
export function eventosDaEscrita({ versoes, passos, comentarios = [] }: { versoes: readonly VersaoDoEscrito[]; passos: readonly PassoDaAprovacao[]; comentarios?: readonly ComentarioDoEscrito[] }): EventoDaLinha[] {
  const daEscrita: EventoDaLinha[] = versoes
    .filter((v) => !/^enviado(:|$)/.test(v.motivo.trim()))
    .map((v) => ({ tipo: 'escrita', campo: v.motivo.trim(), antes: null, depois: null, quem: v.por?.nome?.trim() || null, quando: v.criadoEm, origem: ORIGEM }));
  const daAprovacao: EventoDaLinha[] = [];
  let mandos = 0;
  let desde = '';
  for (const p of passos) {
    if (p.passo === 'mandou') {
      daAprovacao.push({ tipo: 'aprovacao', campo: mandos ? 'reenviou' : 'mandou', antes: null, depois: null, quem: p.por.nome, quando: p.em, origem: ORIGEM });
      mandos += 1;
    }
    if (p.passo === 'reprovou') {
      const n = comentarios.filter((c) => !c.fio && c.autor.email === p.por.email && t(c.criadoEm) >= t(desde) && t(c.criadoEm) <= t(p.em)).length;
      daAprovacao.push({ tipo: 'aprovacao', campo: 'reprovou', antes: n ? String(n) : null, depois: (p.motivo ?? '').trim() || null, quem: p.por.nome, quando: p.em, origem: ORIGEM });
    }
    // a ida começa quando o roteiro entra em aprovação: no mandar, ou no texto mudado depois de aprovado
    if (p.passo === 'mandou' || p.passo === 'mudou') desde = p.em;
  }
  return [...daEscrita, ...daAprovacao].map((e, i) => ({ e, i })).sort((a, b) => t(a.e.quando) - t(b.e.quando) || a.i - b.i).map((o) => o.e);
}
