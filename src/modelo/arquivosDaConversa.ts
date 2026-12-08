/* Os arquivos da conversa do card (#526, a spec #525): o que vai junto do comentário, colado (Ctrl+V), solto na conversa
   ou escolhido no clipe. O PROMeiro guarda no banco, como os anexos do card (a tabela `anexos`, com o tipo 'conversa':
   entra no backup), e nada vai ao Trello. Aqui, a regra pura do que entra (o limite, o tipo e a assinatura conferidos
   pelo servidor) e o jeito de dizer o que veio (o aviso da menção). A base aceita qualquer tipo; por agora, a conversa
   recebe só imagem. Só sintaxe que o Node apaga (o servidor usa). */
import { LIMITE_DO_ANEXO, assinaturaConfere, tamanhoEscrito, tipoAceito } from './anexosDoCard.ts';

/** O limite de cada arquivo: o mesmo do anexo do card. */
export const LIMITE_DO_ARQUIVO_DA_CONVERSA = LIMITE_DO_ANEXO;
/** Quantos arquivos um comentário leva. */
export const ARQUIVOS_POR_COMENTARIO = 10;

/** Um arquivo de um comentário da conversa, como o servidor entrega (sem o conteúdo). */
export interface ArquivoDaConversa {
  id: string;
  nome: string;
  mime: string;
  tamanho: number;
  /** /api/anexos/<id>/<nome> */
  caminho: string;
}

/** Como a conversa mostra: a imagem com a miniatura; o resto, o cartão com o nome. */
export type TipoNaConversa = 'imagem' | 'arquivo';

export const tipoNaConversa = (mime: string): TipoNaConversa => (/^image\/(png|jpeg|gif|webp)$/.test(mime) ? 'imagem' : 'arquivo');

/** O que o clipe oferece: imagem (no celular, a câmera entra junto). */
export const ACEITAR_NA_CONVERSA = 'image/*';

/** O tipo que o PROMeiro guarda e serve, pela extensão (não pelo que o navegador diz); null fora do que a conversa recebe. */
export function mimeNaConversa(nome: string): string | null {
  const aceito = tipoAceito(nome);
  return aceito?.tipo === 'imagem' ? aceito.mime : null;
}

/**
 * A recusa do arquivo, ou null quando ele entra: vazio, acima do limite, fora dos tipos ou com o começo que não confere
 * com o nome. `inicio` são os primeiros bytes (o servidor confere; o navegador, antes de subir, só o nome e o tamanho).
 */
export function recusaDoArquivoDaConversa({ nome, tamanho, inicio }: { nome: string; tamanho: number; inicio?: Uint8Array }): string | null {
  const n = String(nome ?? '').trim() || 'O arquivo';
  if (!(tamanho > 0)) return `${n} está vazio.`;
  if (tamanho > LIMITE_DO_ARQUIVO_DA_CONVERSA) return `${n} tem ${tamanhoEscrito(tamanho)}: a conversa recebe até ${tamanhoEscrito(LIMITE_DO_ARQUIVO_DA_CONVERSA)} por arquivo.`;
  const mime = mimeNaConversa(n);
  if (!mime) return `${n} não é imagem: a conversa recebe imagem (PNG, JPG, GIF ou WebP).`;
  if (inicio && !assinaturaConfere(mime, inicio)) return `${n} não parece uma imagem de verdade: o conteúdo não confere com o nome.`;
  return null;
}

const POR_EXTENSO = ['', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];

/** O que veio junto do comentário, para o aviso da menção: "uma imagem", "três imagens"; '' sem arquivo. */
export function arquivosEscritos(arquivos: readonly { mime: string; nome: string }[]): string {
  const imagens = arquivos.filter((a) => tipoNaConversa(a.mime) === 'imagem').length;
  const outros = arquivos.filter((a) => tipoNaConversa(a.mime) !== 'imagem').map((a) => a.nome);
  const conta = (n: number) => POR_EXTENSO[n] ?? String(n);
  return [imagens ? `${conta(imagens)} ${imagens === 1 ? 'imagem' : 'imagens'}` : '', ...outros].filter(Boolean).join(', ');
}

/** As imagens da conversa, na ordem dos comentários dados (a ordem da tela): as que a tela cheia passa com as setas (#528). */
export const imagensDaConversa = (comentarios: readonly { arquivos?: readonly ArquivoDaConversa[] }[]): ArquivoDaConversa[] =>
  comentarios.flatMap((c) => (c.arquivos ?? []).filter((a) => tipoNaConversa(a.mime) === 'imagem'));
