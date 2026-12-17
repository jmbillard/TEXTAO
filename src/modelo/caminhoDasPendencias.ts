/* Os caminhos da aba Atrações das Pendências (#601): o projeto e o output que faltam numa atração.

   - A parte certa: os caminhos de hoje têm erros, então o caminho inteiro de outra atração não serve de palpite. O que
     é certo é o começo que as outras atrações da mesma categoria usam, até a pasta da categoria (`…\ESPORTES\`). Vale
     o começo de mais da metade das que têm essa pasta; sem maioria, ou sem a pasta em nenhuma, não há parte certa.
   - A pasta da atração: a primeira pasta oferecida depois da parte certa é a pasta com o nome da própria atração,
     escrita como as pastas vizinhas (a caixa, o acento e o que separa as palavras), sem os caracteres que o Windows
     recusa.
   - O caminho sem raiz (sem servidor, volume ou letra de disco) não se grava.
   - Todo caminho, sugerido ou mostrado, passa para o sistema de quem vê (a troca do app, `caminhoNoSistema`), com o
     servidor de cada volume tirado dos caminhos de rede das atrações.
   - Parado, o campo mostra só o fim do caminho: qualquer raiz vira reticências.
   Só sintaxe que o Node apaga (o servidor usa). */
import { caminhoNoSistema, nosDoisSistemas, servidoresDosCaminhos, type NosDoisSistemas } from './caminhosDaArte.ts';

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const comBarras = (c: string) => c.trim().replace(/\\/g, '/');
/** A pasta comparável: sem caixa nem acento; o espaço, o sublinhado e o hífen contam igual. */
const pastaComparavel = (p: string) => semAcento(p).toUpperCase().replace(/[\s_-]+/g, ' ').trim();
/** O mesmo lugar no Windows e no Mac dá a mesma chave (o jeito do Mac, que sai de qualquer um dos dois). */
const lugar = (c: string) => (nosDoisSistemas(c)?.mac || comBarras(c)).toLowerCase();

/** O caminho até a última pasta com o nome da categoria, com a barra no fim; undefined sem essa pasta. */
export function ateACategoria(caminho: string, categoria: string): string | undefined {
  const alvo = pastaComparavel(categoria);
  if (!alvo) return undefined;
  const barra = caminho.includes('\\') ? '\\' : '/';
  const partes = caminho.trim().split(/[\\/]/);
  // a última pasta, não a de um arquivo no fim: o caminho do projeto pode terminar no .aep
  for (let i = partes.length - 1; i > 0; i--) if (pastaComparavel(partes[i]) === alvo) return partes.slice(0, i + 1).join(barra) + barra;
  return undefined;
}

/**
 * A parte certa do caminho de uma atração da `categoria`: o começo que as outras atrações da mesma categoria usam
 * (`caminhos`, os da mesma área), cortado na pasta da categoria. Vale o começo de mais da metade das que têm essa
 * pasta; o mesmo lugar no Windows e no Mac conta junto, escrito como a primeira o escreveu.
 */
export function parteCerta(caminhos: readonly string[], categoria: string): string | undefined {
  const grupos = new Map<string, { escrito: string; n: number }>();
  let comPasta = 0;
  for (const c of caminhos) {
    const corte = ateACategoria(c, categoria);
    if (!corte) continue;
    comPasta++;
    const g = grupos.get(lugar(corte));
    if (g) g.n++;
    else grupos.set(lugar(corte), { escrito: corte, n: 1 });
  }
  const maior = [...grupos.values()].sort((a, b) => b.n - a.n)[0];
  return maior && maior.n * 2 > comPasta ? maior.escrito : undefined;
}

/** Os caracteres que o Windows recusa no nome de uma pasta. */
const RECUSADOS_NO_WINDOWS = /[\\/:*?"<>|]/g;

/**
 * O caminho da pasta com o nome da atração, logo depois da parte certa (`certo`), escrito como as pastas vizinhas (as
 * que vêm logo depois de `certo` nos `conhecidos`): em maiúsculas e sem acento quando a maioria delas é assim, e com
 * o sublinhado no lugar do espaço quando a maioria das de mais de uma palavra usa o sublinhado. Sem vizinha de mais de
 * uma palavra, vale o costume das últimas pastas dos outros caminhos. Sem vizinha nenhuma, em maiúsculas e sem acento.
 */
export function pastaDaAtracao(certo: string, nome: string, conhecidos: readonly string[]): string {
  const base = comBarras(certo).toLowerCase();
  const vizinhas = [...new Set(conhecidos.map(comBarras).filter((c) => c.toLowerCase().startsWith(base)).map((c) => c.slice(base.length).split('/')[0]).filter(Boolean))];
  const maioria = (de: readonly string[], teste: (v: string) => boolean) => de.filter(teste).length * 2 >= de.length;
  let pasta = nome.replace(RECUSADOS_NO_WINDOWS, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');
  if (maioria(vizinhas, (v) => v === v.toUpperCase())) pasta = pasta.toUpperCase();
  if (maioria(vizinhas, (v) => v === semAcento(v))) pasta = semAcento(pasta);
  const compostas = (vs: readonly string[]) => vs.filter((v) => /[ _]/.test(v));
  const ultimas = conhecidos.map((c) => comBarras(c).replace(/\/+$/, '').split('/').pop() ?? '');
  const deVarias = compostas(vizinhas).length ? compostas(vizinhas) : compostas(ultimas);
  if (deVarias.length && maioria(deVarias, (v) => !v.includes(' '))) pasta = pasta.replace(/ /g, '_');
  return certo + pasta;
}

/** O caminho começa num servidor (`\\servidor`), num volume (`/Volumes/…`) ou numa letra de disco (`Z:`). */
export const temRaiz = (caminho: string) => /^(\\\\|\/|[A-Za-z]:)/.test(caminho.trim());

/** O fim do caminho, para o campo parado: a raiz, de qualquer servidor, vira reticências, e fica a última pasta. */
export function fimDoCaminho(caminho: string): string {
  const barra = caminho.includes('\\') ? '\\' : '/';
  const partes = caminho.split(/[\\/]/).filter(Boolean);
  if (partes.length < 3) return caminho;
  return `…${barra}${partes[partes.length - 1]}${/[\\/]$/.test(caminho) ? barra : ''}`;
}

/**
 * Os caminhos das atrações no sistema de quem vê: `noSistema` troca um caminho (o servidor de cada volume sai dos
 * caminhos de rede dados), e `referencias` são os caminhos com raiz já trocados, sem repetir (o autocompletar).
 */
export function caminhosNoSistema(caminhos: readonly string[], sistema: keyof NosDoisSistemas) {
  const servidores = servidoresDosCaminhos(caminhos);
  const noSistema = (c: string) => caminhoNoSistema(c, sistema, servidores);
  const referencias = [...new Map(caminhos.filter(temRaiz).map(noSistema).map((c) => [c.toLowerCase(), c])).values()];
  return { noSistema, referencias };
}
