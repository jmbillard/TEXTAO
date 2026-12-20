import { armazenamento, pedir } from './armazenamento';
import { ouvirEmSilencio } from './eventos';
import type { Ancora, Comentario, Quem } from '../modelo/comentarios';
import type { SugestaoNova } from '../modelo/sugestoes';

/* Os comentários do Roteiro escrito no PROMeiro (#192), pelo servidor: ler, comentar, responder, resolver, reabrir, o
   visto e a âncora refeita. E o aviso ao vivo: uma conexão só por página, que só escuta os comentários (não conta como
   presença na fila), para a folha e a bolinha do topo. Sem servidor, não há comentários. */

export interface ComentariosLidos {
  comentarios: Comentario[];
  /** os comentários com aviso desta pessoa ainda não visto: { id: 'mencao' | 'no-seu' } */
  novos: Record<string, 'mencao' | 'no-seu'>;
  /** quem o @ acha */
  pessoas: Quem[];
  /** a pessoa escreve no roteiro (resolve qualquer comentário) */
  escreve: boolean;
}

const base = (id: string) => `/api/roteiros/${encodeURIComponent(id)}/comentarios`;
const comServidor = () => armazenamento.tipo === 'servidor';

export async function lerComentarios(id: string): Promise<ComentariosLidos> {
  if (!comServidor()) return { comentarios: [], novos: {}, pessoas: [], escreve: false };
  return pedir<ComentariosLidos>(base(id));
}
export const comentar = (id: string, texto: string, ancora: Ancora) =>
  pedir<{ comentario: Comentario }>(base(id), { method: 'POST', body: JSON.stringify({ texto, ancora }) }).then((r) => r.comentario);
export const responder = (id: string, fio: string, texto: string) =>
  pedir<{ comentario: Comentario }>(base(id), { method: 'POST', body: JSON.stringify({ texto, fio }) }).then((r) => r.comentario);
export const resolverComentario = (id: string, comentario: string, reabrir = false) =>
  pedir<{ comentario: Comentario }>(`${base(id)}/${encodeURIComponent(comentario)}/${reabrir ? 'reabrir' : 'resolver'}`, { method: 'POST' }).then((r) => r.comentario);
/** A sugestão da revisão (#196): quem escreve aceita ou recusa (o desfazer é o `resolverComentario(…, true)`). */
export const decidirSugestao = (id: string, sugestao: string, acao: 'aceitar' | 'recusar') =>
  pedir<{ comentario: Comentario }>(`${base(id)}/${encodeURIComponent(sugestao)}/${acao}`, { method: 'POST' }).then((r) => r.comentario);
/** O designer, na cópia da fila, manda as mudanças do lote como estão agora; volta o que o redator já decidiu. */
export const sugerir = (copia: string, lote: string, sugestoes: SugestaoNova[]) =>
  pedir<{ decididas: string[]; escrito: string }>(`/api/roteiros/${encodeURIComponent(copia)}/sugestoes`, { method: 'POST', body: JSON.stringify({ lote, sugestoes }), keepalive: true });
export const marcarVisto = (id: string) => (comServidor() ? pedir<{ vistos: number }>(`${base(id)}/visto`, { method: 'POST' }) : Promise.resolve({ vistos: 0 }));
export const refazerAncoras = (id: string, ancoras: Record<string, Ancora>) => pedir<{ mudadas: number }>(`${base(id)}/ancoras`, { method: 'POST', body: JSON.stringify({ ancoras }) });

/** Os avisos não vistos da pessoa: por roteiro, e os da conversa do card (#246), por Produção (o mais recente primeiro). */
export interface Avisos {
  roteiros: Record<string, { n: number; mencao: boolean }>;
  cards: Record<string, { n: number; claquete: string }>;
  /** a aprovação (#425): quantos esperam a pessoa aprovar e quantos voltaram para ela corrigir */
  aprovacao: { aprovar: number; corrigir: number };
}
export async function lerAvisos(): Promise<Avisos> {
  if (!comServidor()) return { roteiros: {}, cards: {}, aprovacao: { aprovar: 0, corrigir: 0 } };
  const r = await pedir<Partial<Avisos>>('/api/avisos');
  return { roteiros: r.roteiros ?? {}, cards: r.cards ?? {}, aprovacao: r.aprovacao ?? { aprovar: 0, corrigir: 0 } };
}

/** O que chega ao vivo: os comentários de um roteiro mudaram, ou alguém viu os avisos dele. */
export type AvisoDeComentario = { tipo: 'comentarios' | 'avisos'; id: string; por: string } | { tipo: 'reconectou' };

/** Escuta os avisos dos comentários ao vivo; devolve o parar. A mesma conexão de quem escuta em silêncio (a da fila,
    só com os avisos), uma por página. */
export function ouvirComentarios(aoReceber: (a: AvisoDeComentario) => void): () => void {
  if (!comServidor()) return () => {};
  return ouvirEmSilencio((e) => {
    if (e.tipo === 'comentarios' || e.tipo === 'avisos' || e.tipo === 'reconectou') aoReceber(e);
  });
}

/** P7 (teste de uso, 19/12/2026): quem escreveu corrige a própria mensagem, apaga e (o desfazer) a traz de volta. */
export const editarMensagem = (id: string, comentario: string, texto: string) =>
  pedir<{ comentario: Comentario }>(`${base(id)}/${encodeURIComponent(comentario)}/editar`, { method: 'POST', body: JSON.stringify({ texto }) }).then((r) => r.comentario);
export const apagarMensagem = (id: string, comentario: string, desfazer = false) =>
  pedir<{ comentario: Comentario }>(`${base(id)}/${encodeURIComponent(comentario)}/${desfazer ? 'desapagar' : 'apagar'}`, { method: 'POST' }).then((r) => r.comentario);
