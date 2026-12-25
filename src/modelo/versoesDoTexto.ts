/* As versões guardadas do texto do roteiro na linha do tempo da lateral (#345): cada versão (uma a cada 5 minutos de
   edição, e a cada exportação, restauração ou mudança de arte que veio de fora) vira um evento da linha do tempo, com
   quem e o quê ("Lia editou o texto"). Puro. */
import { exportar } from './exportar';
import type { Meta, NoJSON } from './tipos';

/** A versão como o servidor lista (a rota das versões do roteiro). */
export interface VersaoGuardada {
  n: number;
  criadoEm: string;
  por: { nome: string } | null;
  motivo: string;
  /** #417: a cópia que o Enviar de um roteiro escrito no PROMeiro pôs na Fila (o servidor diz): a "criação" dela é o
      texto escrito aqui, não um arquivo subido */
  doEscrito?: boolean;
}

/** O motivo da versão nova que tomou o lugar da anterior: dali em diante, o texto do roteiro é outro. */
export const SUBSTITUIU = 'substituiu a versão anterior';

/** O motivo do texto que alguém escreveu na versão que saiu do lugar: fica no histórico, e nunca é o texto de agora. */
export const NA_ANTERIOR = 'escreveu na versão anterior';

/** O que cada motivo guardado diz, depois do nome de quem fez. */
/* #417 (decisão do usuário): a primeira versão do roteiro que chegou de um arquivo ou de um colado (o subido na Fila,
   "criação"; o começado de fora na escrita, "começou do arquivo" e "começou do colado") é de quem subiu: quem escreveu é
   o redator. Os motivos gravados não mudam; só a frase. */
const DO_MOTIVO: Record<string, string> = {
  criação: 'subiu o roteiro',
  edição: 'editou o texto',
  exportou: 'exportou o texto',
  começou: 'começou o texto',
  'começou do arquivo': 'subiu o roteiro',
  'começou do colado': 'subiu o roteiro',
  enviado: 'enviou o texto',
  // #427: a primeira edição depois da reprovação do roteiro escrito no PROMeiro
  corrigiu: 'corrigiu o texto',
};

/** A frase da versão na linha do tempo: "Lia editou o texto"; sem o nome, "Editou o texto". */
export function fraseDaVersao(v: VersaoGuardada, semArquivo = false): string {
  const { quem, acao } = quemEAcaoDaVersao(v, semArquivo);
  return quem ? `${quem} ${acao}` : acao;
}

/**
 * #472 (decisão do usuário, 04/12/2026): o roteiro é sempre embutido no card, então o card não mostra o arquivo de
 * roteiro. Tira de um texto livre o "do arquivo Brasa.docx", o "(Brasa_v2.pdf)" e qualquer nome terminado em .docx, .rtf
 * ou .pdf. Só a exibição: o motivo continua guardado como veio.
 */
export function semOArquivoDoRoteiro(texto: string): string {
  return texto
    .replace(/\(\s*(?:(?:o|um)\s+)?(?:do\s+)?arquivo\b[^)]*\)/gi, '')
    .replace(/\b(?:do\s+)?arquivo\s+[^\s,;()]*\.(?:docx|rtf|pdf)\b/gi, '')
    .replace(/\bdo\s+arquivo\b/gi, '')
    .replace(/[^\s,;()]*\.(?:docx|rtf|pdf)\b/gi, '')
    .replace(/\(\s*[,;:·-]*\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,;:)])/g, '$1')
    .replace(/\s+(?:e|ou|com|de|do|em)\s*$/i, '')
    .replace(/^\s*(?:e|ou|com)\s+/i, '')
    .replace(/[\s,;:·-]+$/, '')
    .trim();
}

/**
 * A ação da versão pelo motivo guardado, sem quem fez ("editou o texto"); o motivo livre (o restaurar) vai como está.
 * @param semArquivo #472: nos cards, sem a referência ao arquivo de roteiro
 */
export function acaoDoMotivo(motivoGuardado: string, doEscrito = false, semArquivo = false): string {
  const motivo = motivoGuardado.trim();
  if (motivo === 'criação' && doEscrito) return 'criou o texto';
  if (DO_MOTIVO[motivo]) return DO_MOTIVO[motivo];
  if (/^enviado:\s*/.test(motivo)) {
    const nota = motivo.replace(/^enviado:\s*/, '');
    const dita = semArquivo ? semOArquivoDoRoteiro(nota) : nota;
    return dita ? `enviou o texto (${dita})` : 'enviou o texto';
  }
  return (semArquivo ? semOArquivoDoRoteiro(motivo) : motivo) || 'guardou o texto';
}

/** Quem guardou a versão e a ação, à parte (#403: a bolinha e o nome à esquerda na linha do tempo). */
export function quemEAcaoDaVersao(v: VersaoGuardada, semArquivo = false): { quem: string | null; acao: string } {
  const acao = acaoDoMotivo(v.motivo, v.doEscrito, semArquivo);
  const nome = v.por?.nome?.trim();
  return nome ? { quem: nome, acao } : { quem: null, acao: acao[0].toUpperCase() + acao.slice(1) };
}

/** Junta os eventos de duas listas na ordem da linha do tempo: o mais recente primeiro (o empate fica na ordem dada). */
export function juntarNoTempo<T extends { quando: string }>(...listas: readonly (readonly T[])[]): T[] {
  const t = (x: T) => {
    const n = Date.parse(x.quando);
    return Number.isNaN(n) ? -Infinity : n;
  };
  return listas
    .flat()
    .map((x, i) => ({ x, i }))
    .sort((a, b) => t(b.x) - t(a.x) || a.i - b.i)
    .map((o) => o.x);
}

/** Só as letras do texto, um parágrafo por linha, sem os vazios: diz se dois textos têm a mesma escrita. */
export function soOTexto(doc: NoJSON): string {
  const linhas: string[] = [];
  const andar = (no: NoJSON) => {
    const filhos = no.content ?? [];
    if (filhos.some((f) => f.type === 'text')) linhas.push(filhos.map((f) => f.text ?? '').join('').trim());
    else filhos.forEach(andar);
  };
  andar(doc);
  return linhas.filter(Boolean).join('\n');
}

/** Tudo o que está em `parte` está em `inteiro`, na mesma ordem: `inteiro` é o mesmo texto com mais coisa escrita. */
export function cabeNoTexto(parte: string, inteiro: string): boolean {
  let i = 0;
  for (let j = 0; i < parte.length && j < inteiro.length; j++) if (parte[i] === inteiro[j]) i++;
  return i === parte.length;
}

/** O texto corrido de uma versão guardada, o mesmo que o "ver" compara (#401). */
export function textoDaVersao(meta: Meta, doc: NoJSON): string {
  return exportar({ id: '', meta, doc, revisao: 1, criadoEm: '', atualizadoEm: '' }).texto.completo;
}

/**
 * #401: a versão automática da edição ("editou o texto") com o texto igual ao da versão anterior não conta: a meta que
 * o app preenche sozinho e a marca de uma arte não mudam o texto. Os marcos (criou, exportou, enviou, restaurou, mudou a
 * arte) ficam sempre. As versões na ordem em que foram gravadas (n crescente); a resposta, na mesma ordem.
 */
export function semAsIguais<T extends { motivo: string; texto: string }>(versoes: readonly T[]): T[] {
  return versoes.filter((v, i) => !(i > 0 && v.motivo.trim() === 'edição' && v.texto === versoes[i - 1].texto));
}
