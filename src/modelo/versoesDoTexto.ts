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

/** `maior` é `menor` com um trecho contínuo a mais, num lugar só: quem seguiu escrevendo ali, sem mexer no resto. */
export function soUmTrechoAMais(menor: string, maior: string): boolean {
  if (menor.length >= maior.length) return false;
  let i = 0;
  while (i < menor.length && menor[i] === maior[i]) i++;
  return menor.slice(i) === maior.slice(maior.length - (menor.length - i));
}

/** O que a troca de versão decide na meta: vale o do roteiro de agora, também para o texto que veio da anterior. */
const DA_TROCA = ['letra', 'versao', 'substituiu', 'substitui', 'v2De', 'naProducao', 'status', 'revisar'] as const satisfies readonly (keyof Meta)[];
/** O que o app preenche sozinho: a diferença nele não é de ninguém. */
const DO_APP = new Set<string>([...DA_TROCA, 'jaExistem', 'sugestoesRedator'] satisfies (keyof Meta)[]);

/** O valor com as chaves em ordem e sem os vazios: a sala e o JSON guardam o mesmo conteúdo de jeitos diferentes. */
function semVazios(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.length ? valor.map(semVazios) : undefined;
  if (typeof valor !== 'object' || valor === null) return valor === null || valor === '' || valor === false ? undefined : valor;
  const pares = Object.entries(valor).map(([k, v]) => [k, semVazios(v)] as const).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1));
  return pares.length ? Object.fromEntries(pares) : undefined;
}

/** O que alguém escreveu no roteiro, para comparar: o texto com as marcas de arte, e a meta sem o que o app preenche. */
export function conteudoEscrito(meta: Partial<Meta>, doc: NoJSON): { meta: string; doc: string } {
  const atributos = (attrs?: Record<string, unknown>) => JSON.stringify(semVazios(attrs)) ?? '';
  const no = (n: NoJSON): string => {
    if (n.type === 'text') return (n.marks ?? []).map((m) => `[${m.type}${atributos(m.attrs)}]`).sort().join('') + (n.text ?? '') + (n.marks?.length ? '[/]' : '');
    return `<${n.type}${atributos(n.attrs)}>${(n.content ?? []).map(no).join('')}</>`;
  };
  return { meta: JSON.stringify(semVazios(Object.fromEntries(Object.entries(meta).filter(([k]) => !DO_APP.has(k))))) ?? '', doc: no(doc) };
}

/** A meta de quem escreveu na anterior, com a letra, a versão e o resto da troca como estão no roteiro de agora. */
export function metaNaDeAgora(dela: Partial<Meta>, agora: Partial<Meta>): Partial<Meta> {
  const decidido = new Set<string>(DA_TROCA);
  const so = (meta: Partial<Meta>, daTroca: boolean) => Object.fromEntries(Object.entries(meta).filter(([k]) => decidido.has(k) === daTroca));
  return { ...so(dela, false), ...so(agora, true) };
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
