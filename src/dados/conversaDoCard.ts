import { armazenamento, pedir } from './armazenamento';
import type { ArquivoDaConversa } from '../modelo/arquivosDaConversa';
import type { Quem } from '../modelo/comentarios';
import type { ComentarioDoCard } from '../modelo/comentariosDoCard';

/* A conversa do card aberto universal (#246), pelo servidor: ler, comentar, responder, editar, apagar (e o desfazer) e
   o visto. Fica só no PROMeiro: nada vai ao Trello. Sem servidor, não há conversa. Chega ao vivo pelo mesmo aviso dos
   comentários da escrita (ouvirComentarios), com o id `card:<Produção>`. */

export interface ConversaLida {
  comentarios: ComentarioDoCard[];
  /** a última vez que quem pede abriu a conversa deste card (null: nunca) */
  ultimaVisita: string | null;
  /** quem o @ acha */
  pessoas: Quem[];
  /** quem pede comenta */
  escreve: boolean;
  /** quem pede é administrador (apaga o comentário dos outros) */
  admin: boolean;
  /** o e-mail de quem pede */
  eu: string;
}

const base = (producao: string) => `/api/producoes/${encodeURIComponent(producao)}/conversa`;
export const comServidor = () => armazenamento.tipo === 'servidor';
/** O id do aviso ao vivo da conversa do card. */
export const idDoAvisoDaConversa = (producao: string) => `card:${producao}`;

export async function lerConversa(producao: string): Promise<ConversaLida> {
  if (!comServidor()) return { comentarios: [], ultimaVisita: null, pessoas: [], escreve: false, admin: false, eu: '' };
  return pedir<ConversaLida>(base(producao));
}
/** Comenta (ou responde, com o `fio`); `arquivos`: os ids do que já subiu para o comentário (#526). */
export const comentarNoCard = (producao: string, texto: string, fio?: string, arquivos: readonly string[] = []) =>
  pedir<{ comentario: ComentarioDoCard }>(base(producao), { method: 'POST', body: JSON.stringify({ texto, ...(fio ? { fio } : {}), ...(arquivos.length ? { arquivos } : {}) }) }).then((r) => r.comentario);
/** Sobe o arquivo do próximo comentário (#526): o arquivo cru no corpo, o nome no cabeçalho, como o anexo do card. A
    mensagem de voz (#529) leva a `duracao`, em ms. */
export const subirArquivoDaConversa = (producao: string, arquivo: Blob, nome: string, duracao?: number) =>
  pedir<{ arquivo: ArquivoDaConversa }>(`${base(producao)}/arquivo`, {
    method: 'POST',
    body: arquivo,
    headers: { 'content-type': 'application/octet-stream', 'x-arquivo': encodeURIComponent(nome), ...(duracao ? { 'x-duracao': String(Math.round(duracao)) } : {}) },
  }).then((r) => r.arquivo);
export const editarNoCard = (producao: string, id: string, texto: string) =>
  pedir<{ comentario: ComentarioDoCard }>(`${base(producao)}/${encodeURIComponent(id)}/editar`, { method: 'POST', body: JSON.stringify({ texto }) }).then((r) => r.comentario);
/** Apagar (ou, com `voltar`, o desfazer do apagar). */
export const apagarNoCard = (producao: string, id: string, voltar = false) =>
  pedir<{ comentario: ComentarioDoCard }>(`${base(producao)}/${encodeURIComponent(id)}/${voltar ? 'voltar' : 'apagar'}`, { method: 'POST' }).then((r) => r.comentario);
/** O evento da página quando os avisos de quem usa mudaram aqui mesmo (o aviso ao vivo não volta para quem fez). */
export const EVENTO_DOS_AVISOS = 'promeiro:avisos-mudaram';
/** A pessoa abriu a conversa: a visita fica marcada e, se havia aviso dela no card, o topo pergunta de novo. */
export async function conversaVista(producao: string): Promise<{ vistos: number }> {
  if (!comServidor()) return { vistos: 0 };
  const r = await pedir<{ vistos: number }>(`${base(producao)}/visto`, { method: 'POST' });
  if (r.vistos && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_DOS_AVISOS));
  return r;
}

/* O pedido de abrir a conversa (o aviso no topo leva ao card com o painel aberto): a tela que abre o card procura o
   pedido e o card que abre consome. Fica na página (sem guardar). */
let pedida: string | null = null;
/** Pede para abrir o card desta Produção com a conversa aberta. */
export function pedirConversa(producao: string) {
  pedida = producao;
  // a tela de Produções já aberta fica sabendo na hora
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_DA_CONVERSA));
}
/** O evento da página quando a conversa é pedida. */
export const EVENTO_DA_CONVERSA = 'promeiro:conversa-pedida';
/** A Produção cujo card a tela deve abrir (sem consumir). */
export const conversaPedida = () => pedida;
/** O card desta Produção consome o pedido: true se a conversa deve abrir. */
export function consumirConversa(producao: string): boolean {
  if (pedida !== producao) return false;
  pedida = null;
  return true;
}
