import { fichasDoTexto, nomeDoArquivo, textoDoTrecho, timecodeInteiro, timecodesDoTrecho, tipoDoTrecho, trechosDoDoc } from './trecho';
import type { NoJSON } from './tipos';

/* O material do roteiro para a edição (#460, a vista de quem monta a chamada): as pastas e os arquivos citados no texto
   (o Material), o caminho com o ponto de montagem deste computador na frente e a decupagem com todo TC e a origem. */

/** O caminho do MC sem o espaço em volta da barra ("Projects / Main" vira "Projects/Main"). */
export const caminhoNaTela = (c: string) => c.replace(/\s*\/\s*/g, '/');

/** Um arquivo ou uma pasta do texto: o nome, o caminho (o escrito ou o proposto) e o trecho onde está. */
export interface ArquivoDoRoteiro {
  nome: string;
  caminho: string;
  /** o índice do trecho no documento e onde a ficha começa no texto dele */
  trecho: number;
  ini: number;
  /** onde a ficha acaba no texto do trecho (o tirar da lista apaga de `ini` a `fim`) */
  fim: number;
  /** o caminho não foi escrito: a pasta veio do roteiro (o "CAMINHO:" ou a pasta com o mesmo nome) */
  aConfirmar: boolean;
  /** o nome sozinho, sem pasta nenhuma no roteiro para propor */
  semPasta: boolean;
}

/** A pasta do material que o roteiro cita: o que vem depois do "CAMINHO:" (na mesma linha ou na seguinte). */
const RE_LINHA_DO_CAMINHO = /\bCAMINHO\s*:\s*(.*)$/i;
/** A barra do caminho: a do Windows (\\) quando ele tem uma, senão a do Mac (/). */
export const separadorDe = (c: string) => (c.includes('\\') ? '\\' : '/');
/** O caminho sem as barras e os espaços do fim. */
export const semBarraNoFim = (c: string) => c.replace(/[\\/\s]+$/, '');
/** A pasta do arquivo citado: o caminho sem o nome do fim. */
export const pastaDe = (a: { caminho: string; nome: string }) => semBarraNoFim(a.caminho.slice(0, a.caminho.length - a.nome.length));

/**
 * As pastas e os arquivos do texto, na ordem. O nome escrito sem a pasta ganha uma, a confirmar: a pasta citada com o
 * mesmo nome (ou o começo dele), a irmã (CAP_078 ao lado da CAP_077), a do "CAMINHO:" do roteiro ou a do arquivo com
 * pasta mais perto, acima dele. Sem nenhuma, fica sem pasta.
 */
export const arquivosDoRoteiro = (doc: NoJSON): ArquivoDoRoteiro[] => arquivosDosTextos(trechosDoDoc(doc).map(textoDoTrecho));

/** A mesma regra do `arquivosDoRoteiro`, sobre o texto de cada trecho, na ordem (o editor passa o texto dos nós). */
export function arquivosDosTextos(textos: readonly string[]): ArquivoDoRoteiro[] {
  const lista: ArquivoDoRoteiro[] = [];
  let pastaDoMaterial = '';
  let esperandoCaminho = false;
  textos.forEach((texto, trecho) => {
    const limpo = texto.trim();
    if (esperandoCaminho && limpo) {
      pastaDoMaterial = caminhoNaTela(limpo);
      esperandoCaminho = false;
    }
    const m = RE_LINHA_DO_CAMINHO.exec(limpo);
    if (m && !pastaDoMaterial) {
      if (m[1].trim()) pastaDoMaterial = caminhoNaTela(m[1].trim());
      else esperandoCaminho = true;
    }
    for (const f of fichasDoTexto(texto)) if (f.tipo === 'arquivo') lista.push({ nome: nomeDoArquivo(f.texto), caminho: caminhoNaTela(f.texto), trecho, ini: f.ini, fim: f.fim, aConfirmar: false, semPasta: false });
  });
  const pastas = lista.filter((a) => a.caminho !== a.nome);
  for (const a of lista) {
    if (a.caminho !== a.nome) continue;
    const mesma = pastas.find((x) => a.nome === x.nome || a.nome.toUpperCase().startsWith(x.nome.toUpperCase()));
    const irma = mesma ? null : pastas.find((x) => /^[A-Z]{2,}_\d{2,}$/i.test(a.nome) && x.nome.replace(/\d+$/, '').toUpperCase() === a.nome.replace(/\d+$/, '').toUpperCase());
    let proposto = '';
    if (mesma) proposto = mesma.nome === a.nome ? mesma.caminho : `${mesma.caminho}${separadorDe(mesma.caminho)}${a.nome}`;
    else if (irma) proposto = `${irma.caminho.slice(0, irma.caminho.length - irma.nome.length)}${a.nome}`;
    else {
      const acima = [...pastas].reverse().find((x) => x.trecho < a.trecho || (x.trecho === a.trecho && x.ini < a.ini));
      const pasta = pastaDoMaterial || (acima ? pastaDe(acima) : '');
      if (pasta) proposto = `${semBarraNoFim(pasta)}${separadorDe(pasta)}${a.nome}`;
    }
    if (proposto) Object.assign(a, { caminho: proposto, aConfirmar: true });
    else a.semPasta = true;
  }
  return lista;
}

/** O caminho que já diz onde está (o servidor, o volume do Mac, a letra do Windows, o smb://): não leva o ponto. */
const RE_CAMINHO_INTEIRO = /^(?:[a-z]:|\\\\|\/|(?:smb|afp):\/\/)/i;

/** O ponto de montagem como a pessoa escreveu, sem o espaço e sem a barra do fim (a da raiz fica: "M:\", "/"). */
export const montagemLimpa = (m: string) => {
  const t = m.trim();
  const sem = t.replace(/[\\/]+$/, '');
  return !sem || /^[a-z]:$/i.test(sem) ? t : sem;
};

/**
 * O caminho que a edição copia: o do MC (relativo, "Projects/…") com o ponto de montagem deste computador na frente, na
 * barra do sistema dele (no Windows, a invertida). O caminho inteiro e o arquivo sozinho ficam como estão.
 */
export function comMontagem(caminho: string, montagem: string): string {
  const m = montagemLimpa(montagem);
  if (!m || RE_CAMINHO_INTEIRO.test(caminho) || !/[\\/]/.test(caminho)) return caminho;
  const sep = m.includes('\\') && !m.includes('/') ? '\\' : '/';
  const resto = caminho.replace(/[\\/]+/g, sep);
  return m.endsWith(sep) ? `${m}${resto}` : `${m}${sep}${resto}`;
}

/** Uma linha da decupagem da edição: os TCs, a origem, o que é (a fala com quem fala, ou a imagem) e o número. */
export interface LinhaDaDecupagem {
  n: number;
  tcs: string[];
  origem: string;
  /** o roteiro cita mais de um arquivo: a origem é o de cima, a conferir */
  origemIncerta: boolean;
  fala: string;
  quem: string;
  tipo: 'fala' | 'imagem';
}
/** O título de um grupo, na decupagem longa ("Falas · 4"). */
export interface GrupoDaDecupagem {
  grupo: string;
}

/** A origem de um TC que não diz a própria: o arquivo citado no roteiro. Com mais de um, o do próprio trecho ou o de
    cima dele (o índice do trecho no documento), a conferir. 19/12/2026: o arquivo citado no mesmo trecho do TC conta
    (antes, só os de cima, e o TC do "do bruto 00:03:15:02 …, em \\…\CAM_A_014.mxf" ia para outro arquivo). */
export function origemPeloArquivo(arquivos: readonly ArquivoDoRoteiro[], trecho: number): Pick<LinhaDaDecupagem, 'origem' | 'origemIncerta'> {
  if (!arquivos.length) return { origem: '', origemIncerta: false };
  if (arquivos.length === 1) return { origem: arquivos[0].nome, origemIncerta: false };
  // o registrado que ainda não está no texto (o trecho -1) não está em cima de trecho nenhum
  return { origem: ([...arquivos].reverse().find((a) => a.trecho >= 0 && a.trecho <= trecho) ?? arquivos[0]).nome, origemIncerta: true };
}

/** O TC no começo do trecho, também o que não vira ficha ("12;22", "01:10POR DENTRO"). */
const RE_TC_NO_COMECO = /^\s*(\d{1,2}(?:[:.;]\d{2}){1,3})\s*/;
/** Até quantas linhas a decupagem fica numa lista só; mais longa, separa as falas das imagens. */
const LINHAS_SEM_GRUPO = 8;

/**
 * A decupagem da edição: todo TC do roteiro, o de fala (a sonora) e o de imagem (o TC com a descrição), com a origem (a
 * do próprio TC, "(Cap.77/bl03)", ou o arquivo citado no roteiro; com mais de um, o de cima, incerta). A sonora sem TC
 * também entra. Longa, separa as falas das imagens.
 */
export function decupagemDaEdicao(doc: NoJSON, arquivos: readonly ArquivoDoRoteiro[] = arquivosDoRoteiro(doc), origens: Readonly<Record<string, string>> = {}): (LinhaDaDecupagem | GrupoDaDecupagem)[] {
  const todas: Omit<LinhaDaDecupagem, 'n'>[] = [];
  trechosDoDoc(doc).forEach((p, trecho) => {
    const texto = textoDoTrecho(p);
    const sonora = tipoDoTrecho(p).tipo === 'sonora';
    let tcs = timecodesDoTrecho(texto).map((t) => ({ tc: t.tc, origem: t.origem }));
    const noComeco = RE_TC_NO_COMECO.exec(texto);
    if (!tcs.length && noComeco) tcs = [{ tc: timecodeInteiro(noComeco[1]), origem: '' }];
    if (!tcs.length && !sonora) return;
    let fala = noComeco ? texto.slice(noComeco[0].length) : texto;
    for (const f of fichasDoTexto(fala).filter((x) => x.tipo !== 'arquivo').reverse()) fala = fala.slice(0, f.ini) + fala.slice(f.fim);
    fala = fala.replace(/\s+/g, ' ').trim();
    const q = sonora ? /^([^:]{2,70}):\s*(.*)$/.exec(fala) : null;
    // a origem escolhida para o TC que perdeu o arquivo (19/12/2026), quando o arquivo escolhido ainda está no roteiro
    const escolhida = tcs.map((t) => origens[t.tc]).find((n) => n && arquivos.some((a) => a.nome === n));
    const propria = tcs.find((t) => t.origem)?.origem ?? escolhida;
    todas.push({ tcs: tcs.map((t) => t.tc), ...(propria ? { origem: propria, origemIncerta: false } : origemPeloArquivo(arquivos, trecho)), fala: q ? q[2] : fala, quem: q ? q[1].trim() : '', tipo: sonora ? 'fala' : 'imagem' });
  });
  if (todas.length <= LINHAS_SEM_GRUPO) return todas.map((l, k) => ({ n: k + 1, ...l }));
  return (
    [
      ['fala', 'Falas'],
      ['imagem', 'Imagens'],
    ] as const
  ).flatMap(([tipo, nome]) => {
    const doTipo = todas.filter((l) => l.tipo === tipo);
    return doTipo.length ? [{ grupo: `${nome} · ${doTipo.length}` }, ...doTipo.map((l, k) => ({ n: k + 1, ...l }))] : [];
  });
}
