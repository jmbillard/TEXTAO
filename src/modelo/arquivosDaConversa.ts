/* Os arquivos da conversa do card (#526, #527, a spec #525): o que vai junto do comentário, colado (Ctrl+V), solto na
   conversa ou escolhido no clipe. O PROMeiro guarda no banco, como os anexos do card (a tabela `anexos`, com o tipo
   'conversa': entra no backup), e nada vai ao Trello. Aqui, a regra pura do que entra (o limite, o tipo e a assinatura
   conferidos pelo servidor) e o jeito de dizer o que veio (o aviso da menção). A conversa recebe qualquer arquivo: a
   imagem ganha a miniatura; o resto, o cartão para baixar. Só sintaxe que o Node apaga (o servidor usa). */
import { LIMITE_DO_ANEXO, assinaturaConfere, extensao, tamanhoEscrito, tipoAceito } from './anexosDoCard.ts';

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

/** O que o servidor entrega para abrir na página, como nos anexos do card: a imagem e o PDF. O resto só baixa. */
export const abreNaPagina = (mime: string): boolean => tipoNaConversa(mime) === 'imagem' || mime === 'application/pdf';

/** O que o clipe oferece: qualquer arquivo (o accept vazio não filtra; no celular, a câmera continua no menu). */
export const ACEITAR_NA_CONVERSA = '';

/** O tipo de quem o navegador só baixa: o SVG, o HTML, os scripts e o que o PROMeiro não conhece vão com ele. */
export const SO_PARA_BAIXAR = 'application/octet-stream';

/** O áudio e o vídeo, além dos tipos do anexo do card. */
const AUDIO_E_VIDEO: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  weba: 'audio/webm',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
};

/**
 * O tipo que o PROMeiro guarda e serve, pela extensão (não pelo que o navegador diz): os do anexo do card, o áudio e o
 * vídeo. O resto vai como SO_PARA_BAIXAR, um tipo que o navegador não roda: o SVG e o HTML nunca abrem na página.
 */
export const mimeNaConversa = (nome: string): string => tipoAceito(nome)?.mime ?? AUDIO_E_VIDEO[extensao(nome)] ?? SO_PARA_BAIXAR;

/**
 * A recusa do arquivo, ou null quando ele entra: vazio, acima do limite ou com o começo que não confere com o nome (só
 * nos tipos que a assinatura conhece, a imagem e o PDF; o tipo desconhecido passa). `inicio` são os primeiros bytes (o
 * servidor confere; o navegador, antes de subir, só o tamanho).
 */
export function recusaDoArquivoDaConversa({ nome, tamanho, inicio }: { nome: string; tamanho: number; inicio?: Uint8Array }): string | null {
  const n = String(nome ?? '').trim() || 'O arquivo';
  if (!(tamanho > 0)) return `${n} está vazio.`;
  if (tamanho > LIMITE_DO_ARQUIVO_DA_CONVERSA) return `${n} tem ${tamanhoEscrito(tamanho)}: a conversa recebe até ${tamanhoEscrito(LIMITE_DO_ARQUIVO_DA_CONVERSA)} por arquivo.`;
  const mime = mimeNaConversa(n);
  if (inicio && !assinaturaConfere(mime, inicio)) return `${n} não parece ${mime === 'application/pdf' ? 'um PDF' : 'uma imagem'} de verdade: o conteúdo não confere com o nome.`;
  return null;
}

const UMA = ['', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];
const UM = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];

/**
 * O que veio junto do comentário, para o aviso da menção: "uma imagem", o nome do arquivo quando ele vem sozinho
 * ("roteiro.pdf"), ou as contas ("duas imagens", "uma imagem e dois arquivos"); '' sem arquivo.
 */
export function arquivosEscritos(arquivos: readonly { mime: string; nome: string }[]): string {
  const imagens = arquivos.filter((a) => tipoNaConversa(a.mime) === 'imagem').length;
  const outros = arquivos.length - imagens;
  if (outros === 1 && !imagens) return arquivos[0].nome;
  return [
    imagens ? `${UMA[imagens] ?? imagens} ${imagens === 1 ? 'imagem' : 'imagens'}` : '',
    outros ? `${UM[outros] ?? outros} ${outros === 1 ? 'arquivo' : 'arquivos'}` : '',
  ]
    .filter(Boolean)
    .join(' e ');
}

/** As imagens da conversa, na ordem dos comentários dados (a ordem da tela): as que a tela cheia passa com as setas (#528). */
export const imagensDaConversa = (comentarios: readonly { arquivos?: readonly ArquivoDaConversa[] }[]): ArquivoDaConversa[] =>
  comentarios.flatMap((c) => (c.arquivos ?? []).filter((a) => tipoNaConversa(a.mime) === 'imagem'));
