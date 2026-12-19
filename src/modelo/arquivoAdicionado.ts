import { caminhoNaTela, type ArquivoDoRoteiro } from './materialDoRoteiro';
import { fichasDoTexto } from './trecho';

/* O arquivo que quem escreve adiciona pelos Arquivos (19/12/2026, Jean: "é na hora de adicioná-lo… registra o nome, o
   tamanho e pede o caminho"): o navegador dá o nome e o tamanho do arquivo escolhido, mas não a pasta de onde ele veio;
   o caminho na rede a pessoa diz (no app de mesa, um dia, ele vem junto). O caminho entra no texto, onde vira a ficha
   do arquivo como qualquer caminho escrito; o tamanho fica na meta do roteiro, pela chave do caminho. */

/** A chave do tamanho guardado: o caminho como a lista o mostra, sem diferença de caixa. */
export const chaveDoTamanho = (caminho: string) => caminhoNaTela(caminho).toLowerCase();

const separadorDe = (c: string) => (c.includes('\\') ? '\\' : '/');
const semBarraNoFim = (c: string) => c.replace(/[\\/\s]+$/, '');

/** A pasta para propor ao arquivo novo: a do último arquivo citado com pasta (a confirmada antes da a confirmar). */
export function pastaParaOAdicionado(arquivos: readonly ArquivoDoRoteiro[]): string {
  const comPasta = arquivos.filter((a) => !a.semPasta && a.caminho !== a.nome);
  const a = [...comPasta].reverse().find((x) => !x.aConfirmar) ?? comPasta[comPasta.length - 1];
  return a ? semBarraNoFim(a.caminho.slice(0, a.caminho.length - a.nome.length)) : '';
}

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
export function tamanhoDoMaterial(arquivos: readonly { caminho: string }[], tamanhos: Readonly<Record<string, number>> | undefined): number {
  if (!tamanhos) return 0;
  const vistos = new Set(arquivos.map((a) => chaveDoTamanho(a.caminho)));
  let total = 0;
  for (const k of vistos) if (Number.isFinite(tamanhos[k]) && tamanhos[k] > 0) total += tamanhos[k];
  return total;
}

/** O texto que entra no lugar do cursor: o caminho com um espaço de cada lado, se ele colaria na palavra vizinha. */
export function textoParaInserir(caminho: string, antes: string, depois: string): string {
  const c = caminho.trim();
  return `${antes && !/\s$/.test(antes) ? ' ' : ''}${c}${depois && !/^\s/.test(depois) ? ' ' : ''}`;
}

/** O tirar arquivo da lista (19/12/2026, Jean: "tem que poder remover um arquivo da lista"): a lista vem do texto, então
    tirar é apagar aquela citação do trecho, com um espaço vizinho (o de depois; no fim, o de antes), para não sobrar
    espaço dobrado. `vazio`: o trecho fica sem texto, e o trecho todo sai. O tamanho guardado fica na meta (o desfazer
    traz o caminho de volta com ele; fora do texto, ele não conta). */
export function oQueTirarDoTrecho(texto: string, ini: number, fim: number): { ini: number; fim: number; vazio: boolean } {
  let a = ini;
  let b = fim;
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
