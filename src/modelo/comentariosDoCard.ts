/* A conversa do card aberto universal (#246): os comentários da Produção, no painel de conversa ao lado do card. O fio é
   o da escrita (o comentário e as respostas, src/modelo/comentarios.ts), sem âncora. Fica só no PROMeiro: nada vai ao
   Trello. Puro e compartilhado: o servidor confere com estas regras e o navegador mostra com elas. Só sintaxe que o Node
   apaga. */
import type { ArquivoDaConversa } from './arquivosDaConversa.ts';
import type { Comentario } from './comentarios.ts';

/** O comentário da conversa: o do fio da escrita, com a marca de editado e os arquivos. */
export interface ComentarioDoCard extends Comentario {
  /** quando foi editado pela última vez (a marca "editado") */
  editadoEm?: string | null;
  /** veio de outro card ao juntar (#608): a hora da junção, ou '' quando quem lê já o tinha lido */
  chegouEm?: string;
  /** #526: o que foi junto (a imagem); o texto é opcional quando há arquivo */
  arquivos?: ArquivoDaConversa[];
}

/**
 * Os comentários novos para quem olha desde a última visita dela ao card (o painel aberto): os dos outros, escritos
 * depois da visita (ou, vindos de outro card, juntados depois dela sem ter sido lidos). Sem visita, todos os dos outros. Por pessoa e por card. Devolve os ids, na ordem da lista.
 */
export function novosDesde(lista: readonly ComentarioDoCard[], ultimaVisita: string | null, eu: string): string[] {
  if (!eu) return [];
  const email = eu.toLowerCase();
  return lista.filter((c) => c.autor.email.toLowerCase() !== email && c.chegouEm !== '' && (!ultimaVisita || (c.chegouEm ?? c.criadoEm) > ultimaVisita)).map((c) => c.id);
}

/** Editar é só de quem escreveu (a qualquer momento); apagar é de quem escreveu e do administrador. */
export function podeMexerNoComentario(q: { acao: 'editar' | 'apagar'; autor: boolean; admin: boolean }): boolean {
  return q.acao === 'editar' ? q.autor : q.autor || q.admin;
}

/** A área de quem escreve, como o comentário mostra: "design" (designer), "edição" (editor) ou o papel. */
export function areaDoComentario(q: { designer: boolean; editor: boolean; papel: string }): string {
  return q.designer ? 'design' : q.editor ? 'edição' : q.papel;
}

/** Quem ganha o aviso no topo: só quem foi citado com @, sem quem escreveu, cada um uma vez. */
export function avisosDaConversa(q: { autor: string; citadas: readonly string[] }): string[] {
  return [...new Set(q.citadas.filter((e) => e !== q.autor))];
}
