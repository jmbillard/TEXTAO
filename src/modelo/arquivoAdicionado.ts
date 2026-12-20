import { arquivosDoRoteiro, caminhoNaTela, pastaDe, semBarraNoFim, separadorDe, type ArquivoDoRoteiro } from './materialDoRoteiro';
import type { DadosDoArquivo, NoJSON } from './tipos';
import { fichasDoTexto, nomeDoArquivo } from './trecho';

/* O arquivo que quem escreve adiciona pelos Arquivos (19/12/2026, Jean: "é na hora de adicioná-lo… registra o nome, o
   tamanho e pede o caminho"; "queremos um fluxo que o redator arraste os arquivos para a tela"): o navegador dá o nome
   e o tamanho do arquivo arrastado ou escolhido, mas não a pasta de onde ele veio; o caminho na rede a pessoa diz (no
   app de mesa, um dia, ele vem junto). O arquivo fica registrado na meta do roteiro, pela chave do caminho, sem mexer
   no texto; citar no texto é outro gesto (arrastar o item para a folha, ou o "Citar no texto"). O caminho escrito no
   texto também entra na lista, como sempre: a lista é a soma dos dois. */

/** A chave do tamanho guardado: o caminho como a lista o mostra, sem diferença de caixa. */
export const chaveDoTamanho = (caminho: string) => caminhoNaTela(caminho).toLowerCase();


/** A pasta para propor ao arquivo novo: a do último arquivo citado com pasta (a confirmada antes da a confirmar). */
export function pastaParaOAdicionado(arquivos: readonly ArquivoDoRoteiro[]): string {
  const comPasta = arquivos.filter((a) => !a.semPasta && a.caminho !== a.nome);
  const a = [...comPasta].reverse().find((x) => !x.aConfirmar) ?? comPasta[comPasta.length - 1];
  return a ? pastaDe(a) : pastaDeExemplo;
}

/* A pasta de exemplo, para o roteiro que ainda não cita nenhuma: só o protótipo do editor registra (a do roteiro de
   amostra, L do teste de uso, 20/12/2026: sem caminho para dar, a pessoa inventou um). No app, ninguém registra, e o
   campo começa só com o nome do arquivo, como antes. */
let pastaDeExemplo = '';
export const registrarPastaDeExemplo = (pasta: string) => void (pastaDeExemplo = pasta);

/** O caminho proposto: a pasta, a barra dela e o nome do arquivo; sem pasta, só o nome. */
export const caminhoProposto = (pasta: string, nome: string) => (pasta ? `${semBarraNoFim(pasta)}${separadorDe(pasta)}${nome}` : nome);

/** O caminho escrito vira uma ficha de arquivo inteira no texto? (o servidor com \\, o /Volumes, o smb://, o Projects/
    do MC ou o nome de vídeo e som solto). Sem isso, ele entraria no texto como palavra solta, fora da lista. */
export function caminhoQueOTextoLe(caminho: string): boolean {
  const c = caminho.trim();
  if (!c) return false;
  const f = fichasDoTexto(c);
  return f.length === 1 && f[0].tipo === 'arquivo' && f[0].ini === 0 && f[0].fim === c.length;
}

/** O caminho como entra no texto (19/12/2026, Jean: "o que ele colocar tem que entrar"): como foi escrito, quando o
    texto já o lê inteiro como arquivo; senão, entre aspas (o caminho com espaço, a pasta sem raiz), que o texto lê. */
export function caminhoParaOTexto(caminho: string): string {
  const c = caminho.trim().replace(/^["“”]+|["“”]+$/g, '');
  return caminhoQueOTextoLe(c) ? c : `"${c}"`;
}

/** A pasta deste computador (a pessoal, a Mesa, os Downloads, o disco C:): a edição pode não achar. Só um aviso. */
export const ehPastaLocal = (caminho: string) => /^(?:\/Users\/|\/home\/|~\/|[A-Za-z]:[\\/](?:Users|Documents and Settings)[\\/])|[\\/](?:Desktop|Downloads|Área de Trabalho|Documentos|Documents)(?:[\\/]|$)/i.test(caminho.trim());

/** O tamanho como se lê: em KB, MB, GB ou TB (de 1000 em 1000, como o Finder e o Explorer mostram o disco). */
export function tamanhoNaTela(bytes: number): string {
  const unidades = ['bytes', 'KB', 'MB', 'GB', 'TB'];
  let n = Math.max(0, bytes);
  let u = 0;
  while (n >= 1000 && u < unidades.length - 1) {
    n /= 1000;
    u++;
  }
  const casas = u === 0 || n >= 10 ? 0 : 1;
  return `${n.toLocaleString('pt-BR', { maximumFractionDigits: casas, minimumFractionDigits: 0 })} ${unidades[u]}`;
}

/** O tamanho do material citado agora: a soma dos tamanhos guardados dos caminhos que estão no texto (cada um uma vez). */
export function tamanhoDoMaterial(arquivos: readonly { caminho: string }[], dados: Readonly<Record<string, Pick<DadosDoArquivo, 'tamanho'>>> | undefined): number {
  if (!dados) return 0;
  const vistos = new Set(arquivos.map((a) => chaveDoTamanho(a.caminho)));
  let total = 0;
  for (const k of vistos) {
    const t = dados[k]?.tamanho;
    if (typeof t === 'number' && Number.isFinite(t) && t > 0) total += t;
  }
  return total;
}

/** A duração como se lê: "0:42", "12:05", "1:02:03". */
export function duracaoNaTela(seg: number): string {
  const s = Math.max(0, Math.round(seg));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** A data da última mudança do arquivo: "19/12/2026". */
export const dataNaTela = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

/** A extensão em caixa alta ("MXF"), ou vazio. */
export const extensaoDe = (nome: string) => (/\.([^.\\/]+)$/.exec(nome)?.[1] ?? '').toUpperCase();

/** O que o navegador mostra do arquivo: o vídeo (o .mp4, o .mov, o .webm), a imagem ou nada (o .mxf, o som, o resto). */
export function previaDoArquivo(nome: string, mime = ''): 'video' | 'imagem' | null {
  const ext = extensaoDe(nome).toLowerCase();
  if (/^image\/(png|jpeg|gif|webp)$/.test(mime) || ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) return 'imagem';
  if (/^video\/(mp4|quicktime|webm)$/.test(mime) || ['mp4', 'mov', 'm4v', 'webm'].includes(ext)) return 'video';
  return null;
}

/** Os dados que mudam de chave junto com o caminho editado (o caminho novo leva o que o antigo tinha). */
export function dadosComOCaminhoNovo(dados: Readonly<Record<string, DadosDoArquivo>> | undefined, antigo: string, novo: string, deste?: DadosDoArquivo): Record<string, DadosDoArquivo> {
  const todos = { ...dados };
  const d = deste ?? todos[chaveDoTamanho(antigo)];
  if (chaveDoTamanho(antigo) !== chaveDoTamanho(novo)) delete todos[chaveDoTamanho(antigo)];
  if (d) todos[chaveDoTamanho(novo)] = d;
  return todos;
}

/** Os TCs que perdem a origem quando o arquivo `nome` sai da lista: os que tinham ele como origem antes e não têm
    depois (a decupagem de antes e a de depois). */
export function tcsQuePerdemAOrigem(antes: readonly { tcs: string[]; origem: string }[], depois: readonly { tcs: string[]; origem: string }[], nome: string): { tc: string; arquivo: string }[] {
  const tinham = antes.filter((l) => l.origem === nome).flatMap((l) => l.tcs);
  const agoraCom = new Set(depois.filter((l) => l.origem === nome).flatMap((l) => l.tcs));
  return [...new Set(tinham)].filter((tc) => !agoraCom.has(tc)).map((tc) => ({ tc, arquivo: nome }));
}

/** O texto que entra no lugar do cursor: o caminho com um espaço antes, se ele colaria na palavra de antes, e sempre um
    depois (19/12/2026, Jean: no fim do trecho, o cursor ficava colado na aspa do caminho), menos quando o que vem depois
    já é um espaço. O cursor fica depois desse espaço, fora da citação. */
export function textoParaInserir(caminho: string, antes: string, depois: string): string {
  const c = caminho.trim();
  return `${antes && !/\s$/.test(antes) ? ' ' : ''}${c}${/^\s/.test(depois) ? '' : ' '}`;
}

/** O tirar arquivo da lista (19/12/2026, Jean: "tem que poder remover um arquivo da lista"): a lista vem do texto, então
    tirar é apagar aquela citação do trecho, com um espaço vizinho (o de depois; no fim, o de antes), para não sobrar
    espaço dobrado. `vazio`: o trecho fica sem texto, e o trecho todo sai. O tamanho guardado fica na meta (o desfazer
    traz o caminho de volta com ele; fora do texto, ele não conta). */
export function oQueTirarDoTrecho(texto: string, ini: number, fim: number): { ini: number; fim: number; vazio: boolean } {
  let a = ini;
  let b = fim;
  // o caminho entre aspas sai com as aspas
  if (/["“]/.test(texto[a - 1] ?? '') && /["”]/.test(texto[b] ?? '')) {
    a--;
    b++;
  }
  if (/[ \t]/.test(texto[b] ?? '')) b++;
  else if (/[ \t]/.test(texto[a - 1] ?? '')) a--;
  return { ini: a, fim: b, vazio: !(texto.slice(0, a) + texto.slice(b)).trim() };
}

/** O arquivo solto na folha (19/12/2026, Jean: "precisa separar o comportamento para arquivos de vídeo e de texto"):
    o texto de roteiro (.docx, .rtf, .pdf, .txt, .doc, .odt) segue o começar de um arquivo; o resto (o vídeo, o som, a
    imagem) é material e vai para os Arquivos, que pedem o caminho. */
export const TEXTOS_DE_ROTEIRO = ['docx', 'rtf', 'pdf', 'txt', 'doc', 'odt'];
export const ehTextoDeRoteiro = (nome: string) => TEXTOS_DE_ROTEIRO.includes((/\.([^.\\/]+)$/.exec(nome)?.[1] ?? '').toLowerCase());
/** O tipo que o navegador dá enquanto o arquivo é arrastado (o nome só chega no soltar): vídeo, som ou imagem é material. */
export const tipoDeMaterial = (mime: string) => /^(video|audio|image)\//.test(mime);

/** O evento do material solto fora da lista: os Arquivos de quem escreve o pegam e marcam `aceito`. */
export const EVENTO_DO_MATERIAL_SOLTO = 'promeiro:material-solto';
export interface MaterialSolto {
  arquivo: File;
  aceito: boolean;
}

/**
 * O caminho no popup do arquivo (Jean, 19/12/2026): o redator escreve a pasta, e o nome do arquivo vem sempre no fim,
 * fraquinho. O caminho colado com o nome vale também: o nome no fim (sem diferença de maiúsculas) sai, para não dobrar.
 */
export function pastaSemONome(caminho: string, nome: string): string {
  const t = caminho.trim();
  if (!nome) return t;
  const fim = t.slice(-nome.length);
  if (fim.toLowerCase() !== nome.toLowerCase()) return t;
  const antes = t.slice(0, t.length - nome.length);
  // só o nome inteiro: depois de uma barra, ou sozinho no campo
  return antes === '' || /[\\/]$/.test(antes) ? antes : t;
}

/** O que vem depois da pasta, fraquinho: a barra (quando a pasta não termina nela) e o nome. Sem pasta, nada. */
export function sufixoDoNome(pasta: string, nome: string): string {
  const p = pasta.trim();
  if (!p || !nome || pastaSemONome(p, nome) !== p) return '';
  return /[\\/]$/.test(p) ? nome : `${separadorDe(p)}${nome}`;
}

/** O caminho inteiro: a pasta e o nome, uma vez só. Sem pasta, vazio (o popup pede a pasta). */
export function caminhoComONome(pasta: string, nome: string): string {
  const p = pasta.trim();
  if (!p) return '';
  return pastaSemONome(p, nome) !== p ? p : `${p}${sufixoDoNome(p, nome)}`;
}

/** O TC sem arquivo que ganhou outra origem (19/12/2026, Jean: "o timecode precisa perguntar qual material será agora"):
    o balão do TC manda, a lateral grava na meta. */
export const EVENTO_DA_ORIGEM_DO_TC = 'promeiro:origem-do-tc';
export interface OrigemDoTc {
  tc: string;
  arquivo: string;
}

/** Um item da lista de Arquivos (19/12/2026): o registrado (arrastado para a tela), o citado no texto ou os dois. O
    registrado que ainda não está no texto tem o trecho -1. */
export interface ItemDosArquivos extends ArquivoDoRoteiro {
  registrado: boolean;
  citado: boolean;
}

/** O caminho citado no texto é o do registrado: o mesmo caminho ou, citado sem a pasta escrita, o mesmo nome. */
const citaORegistrado = (a: ArquivoDoRoteiro, caminho: string) =>
  chaveDoTamanho(a.caminho) === chaveDoTamanho(caminho) || ((a.aConfirmar || a.semPasta) && a.nome.toLowerCase() === nomeDoArquivo(caminho).toLowerCase());

/** Os registrados, na ordem em que entraram na lista. */
export const registradosDe = (dados: Readonly<Record<string, DadosDoArquivo>> | undefined): (DadosDoArquivo & { caminho: string })[] =>
  Object.values(dados ?? {})
    .filter((d): d is DadosDoArquivo & { caminho: string } => !!d.caminho)
    .sort((a, b) => (a.registradoEm ?? 0) - (b.registradoEm ?? 0));

/**
 * A lista de Arquivos: os registrados, na ordem em que entraram (cada um com a primeira citação dele no texto, se tem),
 * e depois os caminhos do texto que não são de nenhum registrado, na ordem do texto. A segunda citação de um registrado
 * aparece como as repetidas de sempre.
 */
export function listaDosArquivos(doTexto: readonly ArquivoDoRoteiro[], dados: Readonly<Record<string, DadosDoArquivo>> | undefined): ItemDosArquivos[] {
  const registrados = registradosDe(dados);
  if (!registrados.length) return doTexto.map((a) => ({ ...a, registrado: false, citado: true }));
  const usadas = new Set<ArquivoDoRoteiro>();
  const deles = registrados.map((r): ItemDosArquivos => {
    const a = doTexto.find((x) => !usadas.has(x) && citaORegistrado(x, r.caminho));
    if (a) {
      usadas.add(a);
      return { ...a, nome: nomeDoArquivo(r.caminho), caminho: caminhoNaTela(r.caminho), aConfirmar: false, semPasta: false, registrado: true, citado: true };
    }
    const nome = nomeDoArquivo(r.caminho);
    return { nome, caminho: caminhoNaTela(r.caminho), trecho: -1, ini: -1, fim: -1, aConfirmar: false, semPasta: caminhoNaTela(r.caminho) === nome, registrado: true, citado: false };
  });
  const resto = doTexto.filter((a) => !usadas.has(a)).map((a) => ({ ...a, registrado: registrados.some((r) => citaORegistrado(a, r.caminho)), citado: true }));
  return [...deles, ...resto];
}

/** O material que a Decupagem abre (#610): a lista de Arquivos (os registrados e os caminhos do texto, trecho a trecho),
    cada arquivo uma vez só, pelo nome. */
export function materialDaDecupagem(doc: NoJSON, dados: Readonly<Record<string, DadosDoArquivo>> | undefined): { nome: string; caminho: string }[] {
  const vistos = new Set<string>();
  return listaDosArquivos(arquivosDoRoteiro(doc), dados).flatMap(({ nome, caminho }) => {
    const chave = nome.toLowerCase();
    if (vistos.has(chave)) return [];
    vistos.add(chave);
    return [{ nome, caminho }];
  });
}

/** Os dados com o arquivo registrado (o caminho dito no popup): troca o de mesma chave e guarda quando entrou. */
export function comORegistrado(dados: Readonly<Record<string, DadosDoArquivo>> | undefined, caminho: string, deste: DadosDoArquivo, agora = Date.now()): Record<string, DadosDoArquivo> {
  const chave = chaveDoTamanho(caminho);
  return { ...dados, [chave]: { ...deste, caminho, registradoEm: dados?.[chave]?.registradoEm ?? agora } };
}
