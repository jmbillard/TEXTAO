/* Os arquivos da conversa do card (#526, #527, #529, a spec #525): o que vai junto do comentário, colado (Ctrl+V),
   solto na conversa, escolhido no clipe ou gravado no microfone (a mensagem de voz). O PROMeiro guarda no banco, como
   os anexos do card (a tabela `anexos`, com o tipo 'conversa': entra no backup), e nada vai ao Trello. Aqui, a regra
   pura do que entra (o limite, o tipo e a assinatura conferidos pelo servidor) e o jeito de dizer o que veio (o aviso
   da menção). A conversa recebe qualquer arquivo: a imagem ganha a miniatura; o áudio, o player; o resto, o cartão. Só
   sintaxe que o Node apaga (o servidor usa). */
import { LIMITE_DO_ANEXO, assinaturaConfere, extensao, horaNoNome, tamanhoEscrito, tipoAceito } from './anexosDoCard.ts';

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
  /** a mensagem de voz (#529): a duração, em milissegundos, que o navegador mediu ao gravar */
  duracao?: number;
  /** a transcrição da mensagem de voz (#531), quando o n8n devolveu */
  transcricao?: string;
  /** a transcrição saiu para o n8n e ainda não voltou: a mensagem diz que está a caminho */
  transcrevendo?: boolean;
}

/** Como a conversa mostra: a imagem com a miniatura; o áudio com o player; o resto, o cartão com o nome. */
export type TipoNaConversa = 'imagem' | 'audio' | 'arquivo';

export function tipoNaConversa(mime: string): TipoNaConversa {
  if (/^image\/(png|jpeg|gif|webp)$/.test(mime)) return 'imagem';
  return mime.startsWith('audio/') ? 'audio' : 'arquivo';
}

/** O que o servidor entrega para abrir na página: a imagem e o PDF, como nos anexos do card, e o áudio, que o player
    toca. O resto só baixa. */
export const abreNaPagina = (mime: string): boolean => tipoNaConversa(mime) !== 'arquivo' || mime === 'application/pdf';

/** A mensagem de voz é o áudio com a duração (o gravado no microfone); o áudio do clipe é um arquivo. */
export const ehVoz = (a: { mime: string; duracao?: number }): boolean => tipoNaConversa(a.mime) === 'audio' && !!a.duracao;

/** O limite da mensagem de voz: a gravação para sozinha aqui. */
export const LIMITE_DA_VOZ = 5 * 60_000;
/** O que o servidor aceita além do limite: o relógio do navegador e o fim da gravação não batem no milissegundo. */
const FOLGA_DA_VOZ = 5_000;

/** A duração como o player e o aviso escrevem: "0:42", "4:05". */
export function duracaoEscrita(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A recusa da duração que veio com o arquivo (#529), ou null quando ela vale: só o áudio leva, até o limite com folga. */
export function recusaDaDuracao(nome: string, duracao: number): string | null {
  if (tipoNaConversa(mimeNaConversa(nome)) !== 'audio') return 'Só o áudio leva a duração.';
  if (!(Number.isFinite(duracao) && duracao > 0)) return 'A duração da mensagem de voz veio malformada.';
  if (duracao > LIMITE_DA_VOZ + FOLGA_DA_VOZ) return `A mensagem de voz tem ${duracaoEscrita(duracao)}: a conversa recebe até ${duracaoEscrita(LIMITE_DA_VOZ)}.`;
  return null;
}

/**
 * Os formatos da gravação, na ordem de preferência: o mp4 com AAC, que todo navegador toca (o Safari do iPhone grava
 * nele); o webm com Opus (o Chrome e o Firefox); o mp4 sem o codec dito (o Safari mais antigo) e o ogg. A extensão é a
 * que dá o tipo de áudio no servidor (`mimeNaConversa`).
 */
const FORMATOS_DA_VOZ = [
  { mime: 'audio/mp4;codecs=mp4a.40.2', extensao: 'm4a' },
  { mime: 'audio/webm;codecs=opus', extensao: 'weba' },
  { mime: 'audio/mp4', extensao: 'm4a' },
  { mime: 'audio/ogg;codecs=opus', extensao: 'ogg' },
] as const;

export type FormatoDaVoz = (typeof FORMATOS_DA_VOZ)[number];

/** O primeiro formato que o gravador do navegador oferece (`MediaRecorder.isTypeSupported`), ou null. */
export const formatoDaVoz = (oferece: (mime: string) => boolean): FormatoDaVoz | null => FORMATOS_DA_VOZ.find((f) => oferece(f.mime)) ?? null;

/** O aviso quando o microfone não abre, pelo nome do erro do `getUserMedia`: negado, ausente ou ocupado. */
export function avisoDoMicrofone(erro: string): string {
  if (erro === 'NotAllowedError' || erro === 'SecurityError') return 'Sem acesso ao microfone: libere o microfone para o PROMeiro nas permissões do navegador e toque de novo.';
  if (erro === 'NotFoundError' || erro === 'OverconstrainedError') return 'Nenhum microfone encontrado neste aparelho.';
  if (erro === 'NotReadableError') return 'O microfone está ocupado por outro aplicativo.';
  return 'Não consegui abrir o microfone.';
}

/** O nome da mensagem de voz: "voz-29-11-14h05.m4a". */
export const nomeDaVoz = (agora: Date, formato: FormatoDaVoz, fuso?: string): string => `voz-${horaNoNome(agora, fuso)}.${formato.extensao}`;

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

/** Quantos caracteres do começo da transcrição o aviso da menção mostra. */
const COMECO_DA_TRANSCRICAO = 90;

/** O começo da transcrição para o aviso: o texto numa linha, cortado numa palavra inteira, com "…" quando sobra. */
export function comecoDaTranscricao(texto: string, max = COMECO_DA_TRANSCRICAO): string {
  const t = texto.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const ateOLimite = t.slice(0, max + 1);
  const espaco = ateOLimite.lastIndexOf(' ');
  const corte = espaco > 0 ? ateOLimite.slice(0, espaco) : t.slice(0, max);
  return `${corte.replace(/[\s,;:.!?-]+$/, '')}…`;
}

const UMA = ['', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];
const UM = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];

/**
 * O que veio junto do comentário, para o aviso da menção: "uma imagem", "mensagem de voz, 0:42" (a voz sozinha, com a
 * transcrição, ganha o começo dela: `mensagem de voz, 0:42: “Oi Edu, ouve aí.”`, #531), o nome do arquivo
 * quando ele vem sozinho ("roteiro.pdf"), ou as contas ("duas imagens", "uma imagem, uma mensagem de voz e dois
 * arquivos"); '' sem arquivo.
 */
export function arquivosEscritos(arquivos: readonly { mime: string; nome: string; duracao?: number; transcricao?: string }[]): string {
  const imagens = arquivos.filter((a) => tipoNaConversa(a.mime) === 'imagem').length;
  const vozes = arquivos.filter(ehVoz);
  const outros = arquivos.length - imagens - vozes.length;
  if (arquivos.length === 1 && vozes.length) {
    const comeco = comecoDaTranscricao(vozes[0].transcricao ?? '');
    return `mensagem de voz, ${duracaoEscrita(vozes[0].duracao ?? 0)}${comeco ? `: “${comeco}”` : ''}`;
  }
  if (arquivos.length === 1 && outros) return arquivos[0].nome;
  const partes = [
    imagens ? `${UMA[imagens] ?? imagens} ${imagens === 1 ? 'imagem' : 'imagens'}` : '',
    vozes.length ? `${UMA[vozes.length] ?? vozes.length} ${vozes.length === 1 ? 'mensagem' : 'mensagens'} de voz` : '',
    outros ? `${UM[outros] ?? outros} ${outros === 1 ? 'arquivo' : 'arquivos'}` : '',
  ].filter(Boolean);
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}` : (partes[0] ?? '');
}

/** As imagens da conversa, na ordem dos comentários dados (a ordem da tela): as que a tela cheia passa com as setas (#528). */
export const imagensDaConversa = (comentarios: readonly { arquivos?: readonly ArquivoDaConversa[] }[]): ArquivoDaConversa[] =>
  comentarios.flatMap((c) => (c.arquivos ?? []).filter((a) => tipoNaConversa(a.mime) === 'imagem'));
