/* Os anexos do card aberto universal (#235): a imagem colada (Ctrl+V) ou o documento solto no card. O PROMeiro guarda o
   arquivo (ADR 0006), no armazenamento dos anexos que ele já tem (a tabela `anexos`, no banco: entra no backup), e o
   card do Trello recebe a cópia nos anexos dele. Aqui, a regra pura do que entra: o tamanho máximo (o mesmo do arquivo
   original do roteiro, 30 MB), os tipos aceitos (pela extensão; a imagem e o PDF conferidos também pelo começo do
   arquivo) e o jeito de mostrar (a miniatura da imagem, o ícone do PDF e dos outros documentos). Sem rede; só sintaxe
   que o Node apaga (o servidor usa). */

/** O tamanho máximo de um anexo: o do arquivo original do roteiro, o maior que o PROMeiro guarda hoje. */
export const LIMITE_DO_ANEXO = 30 * 1024 * 1024;

/** Como o card mostra: a imagem com a miniatura; o PDF e os outros documentos, com o ícone. */
export type TipoDoAnexo = 'imagem' | 'pdf' | 'documento';

/** Os tipos aceitos, pela extensão: o tipo que o PROMeiro serve (não o que o navegador diz) e como o card mostra. O SVG
    fica de fora (é código, não imagem). */
const ACEITOS: Record<string, { mime: string; tipo: TipoDoAnexo }> = {
  png: { mime: 'image/png', tipo: 'imagem' },
  jpg: { mime: 'image/jpeg', tipo: 'imagem' },
  jpeg: { mime: 'image/jpeg', tipo: 'imagem' },
  gif: { mime: 'image/gif', tipo: 'imagem' },
  webp: { mime: 'image/webp', tipo: 'imagem' },
  pdf: { mime: 'application/pdf', tipo: 'pdf' },
  doc: { mime: 'application/msword', tipo: 'documento' },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', tipo: 'documento' },
  rtf: { mime: 'application/rtf', tipo: 'documento' },
  txt: { mime: 'text/plain', tipo: 'documento' },
  odt: { mime: 'application/vnd.oasis.opendocument.text', tipo: 'documento' },
  xls: { mime: 'application/vnd.ms-excel', tipo: 'documento' },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', tipo: 'documento' },
  csv: { mime: 'text/csv', tipo: 'documento' },
  ppt: { mime: 'application/vnd.ms-powerpoint', tipo: 'documento' },
  pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', tipo: 'documento' },
  zip: { mime: 'application/zip', tipo: 'documento' },
};

/** O que o seletor de arquivos oferece (o `accept`). */
export const ACEITAR_NO_SELETOR = Object.keys(ACEITOS)
  .map((e) => `.${e}`)
  .join(',');

/** Os tipos aceitos, escritos para quem lê a recusa. */
export const TIPOS_ACEITOS_ESCRITOS = 'imagem (PNG, JPG, GIF ou WebP), PDF, Word, Excel, PowerPoint, texto ou ZIP';

/** A extensão do nome, em minúsculas, sem o ponto ('' sem extensão). */
export const extensao = (nome: string) => /\.([a-z0-9]{1,8})$/i.exec(String(nome ?? '').trim())?.[1]?.toLowerCase() ?? '';

/** O tipo aceito pela extensão (o mime que o PROMeiro serve e como o card mostra), ou null. */
export const tipoAceito = (nome: string): { mime: string; tipo: TipoDoAnexo } | null => ACEITOS[extensao(nome)] ?? null;

/** O começo do arquivo confere com o tipo? A imagem e o PDF são conferidos pela assinatura (o card abre os dois no
    navegador); os outros documentos são baixados, e passam. */
export function assinaturaConfere(mime: string, b: Uint8Array): boolean {
  const comeca = (...bytes: number[]) => bytes.every((x, i) => b[i] === x);
  switch (mime) {
    case 'image/png':
      return comeca(0x89, 0x50, 0x4e, 0x47);
    case 'image/jpeg':
      return comeca(0xff, 0xd8, 0xff);
    case 'image/gif':
      return comeca(0x47, 0x49, 0x46, 0x38);
    case 'image/webp':
      return comeca(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
    case 'application/pdf':
      // o %PDF pode vir depois de alguns bytes de lixo
      return new TextDecoder('latin1').decode(b.subarray(0, 1024)).includes('%PDF');
    default:
      return true;
  }
}

/** "12,4 MB", "830 KB". */
export function tamanhoEscrito(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * A recusa do anexo, ou null quando ele entra: vazio, grande demais, de um tipo que não é aceito, ou com o começo que
 * não confere com a extensão (a imagem e o PDF). `inicio` são os primeiros bytes (o servidor confere; sem eles, só o
 * nome e o tamanho, como o navegador faz antes de subir).
 */
export function recusaDoAnexo({ nome, tamanho, inicio }: { nome: string; tamanho: number; inicio?: Uint8Array }): string | null {
  const n = String(nome ?? '').trim() || 'o arquivo';
  if (!(tamanho > 0)) return `${n} está vazio.`;
  if (tamanho > LIMITE_DO_ANEXO) return `${n} tem ${tamanhoEscrito(tamanho)}: o anexo vai até ${tamanhoEscrito(LIMITE_DO_ANEXO)}.`;
  const aceito = tipoAceito(n);
  if (!aceito) return `${n} não é um tipo aceito. O anexo pode ser ${TIPOS_ACEITOS_ESCRITOS}.`;
  if (inicio && !assinaturaConfere(aceito.mime, inicio)) return `${n} não parece ${aceito.tipo === 'pdf' ? 'um PDF' : 'uma imagem'} de verdade: o conteúdo não confere com o nome.`;
  return null;
}

/** O nome guardado: sem barras nem caracteres de controle, até 200 caracteres (a extensão fica). */
export function nomeDoAnexo(nome: string): string {
  const limpo = String(nome ?? '')
    .replace(/[\u0000-\u001f/\\]/g, '_')
    .trim();
  if (limpo.length <= 200) return limpo || 'anexo';
  const ext = extensao(limpo);
  return ext ? `${limpo.slice(0, 199 - ext.length)}.${ext}` : limpo.slice(0, 200);
}

/** O dia e a hora no nome do arquivo que nasce sem nome: "29-11-14h05". */
export function horaNoNome(agora: Date, fuso = 'America/Sao_Paulo'): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(agora).map((x) => [x.type, x.value]));
  return `${p.day}-${p.month}-${p.hour}h${p.minute}`;
}

/** O nome da imagem colada (a área de transferência chama todas de "image.png"): "colada-29-11-14h05.png". */
export function nomeDaColada(nome: string, agora: Date, fuso = 'America/Sao_Paulo'): string {
  if (nome && !/^image\.\w+$/i.test(nome)) return nome;
  return `colada-${horaNoNome(agora, fuso)}.${extensao(nome) || 'png'}`;
}
