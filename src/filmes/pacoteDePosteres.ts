/* O pacote dos pôsteres das prévias (um .zip): o posteres.json, com uma linha por filme ({ rec, titulo, ano, arquivo,
   previa }), e as imagens que ele cita. O navegador abre o pacote, mostra a prévia e manda as imagens ao servidor em
   lotes; o servidor guarda cada uma como a cópia do pôster do filme no PROMeiro. */
import JSZip from 'jszip';
import { semAcento } from '../modelo/vocabularios';

export const MANIFESTO = 'posteres.json';
export const POSTERES_POR_LOTE = 40;

export interface PosterDoPacote {
  rec: string;
  titulo: string;
  ano: number | null;
  /** a prévia de onde veio o pôster (só para mostrar) */
  previa: string;
  mime: string;
  dados: Uint8Array;
}
export interface PacoteAberto {
  posteres: PosterDoPacote[];
  /** o que não entrou (linha sem registro, imagem que falta, registro repetido), para mostrar */
  avisos: string[];
}

const MIMES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const REGISTRO = /^rec[A-Za-z0-9]{6,32}$/;

/** Abre o pacote: só os pôsteres com registro de filme e imagem; o resto vira aviso. */
export async function abrirPacote(arquivo: Blob | ArrayBuffer | Uint8Array): Promise<PacoteAberto> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(arquivo);
  } catch {
    throw new Error('O arquivo não é um pacote .zip.');
  }
  const manifesto = zip.file(MANIFESTO);
  if (!manifesto) throw new Error(`O pacote não tem o ${MANIFESTO}: não é um pacote de pôsteres.`);
  let linhas: unknown;
  try {
    linhas = JSON.parse(await manifesto.async('string'));
  } catch {
    throw new Error(`O ${MANIFESTO} do pacote não é um JSON válido.`);
  }
  if (!Array.isArray(linhas)) throw new Error(`O ${MANIFESTO} do pacote não é uma lista.`);
  const posteres: PosterDoPacote[] = [];
  const avisos: string[] = [];
  const vistos = new Set<string>();
  for (const l of linhas as Record<string, unknown>[]) {
    const rec = String(l?.rec ?? '');
    const titulo = String(l?.titulo ?? '') || rec;
    if (!REGISTRO.test(rec)) {
      avisos.push(`"${titulo}": sem o registro do filme`);
      continue;
    }
    if (vistos.has(rec)) {
      avisos.push(`"${titulo}": repetido no pacote (vale o primeiro)`);
      continue;
    }
    const caminho = String(l?.arquivo ?? '');
    const mime = MIMES[caminho.split('.').pop()?.toLowerCase() ?? ''];
    const img = caminho && zip.file(caminho);
    if (!img || !mime) {
      avisos.push(`"${titulo}": a imagem ${caminho || '(sem nome)'} não está no pacote`);
      continue;
    }
    vistos.add(rec);
    posteres.push({ rec, titulo, ano: typeof l.ano === 'number' ? l.ano : null, previa: String(l?.previa ?? ''), mime, dados: await img.async('uint8array') });
  }
  return { posteres, avisos };
}

/** Os lotes que vão ao servidor, de até `tamanho` pôsteres. */
export const emLotes = <T>(itens: T[], tamanho = POSTERES_POR_LOTE): T[][] => Array.from({ length: Math.ceil(itens.length / tamanho) }, (_, i) => itens.slice(i * tamanho, (i + 1) * tamanho));

/** Os bytes em base64, em pedaços (um pôster passa do limite de argumentos de String.fromCharCode). */
export function emBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Busca no pacote pelo título e pelo ano, sem acento nem caixa. */
export const filtrarPosteres = (posteres: PosterDoPacote[], busca: string) => {
  const palavras = semAcento(busca.trim()).split(/\s+/).filter(Boolean);
  return palavras.length ? posteres.filter((p) => palavras.every((w) => semAcento(`${p.titulo} ${p.ano ?? ''}`).includes(w))) : posteres;
};
