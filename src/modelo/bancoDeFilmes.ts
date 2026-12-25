/* O banco de filmes (#420): o cadastro dos filmes inteiro, a terceira forma de ver da agenda dos Filmes ("por data ·
   por sessão · banco"), numa grade agrupada pela pasta. A pasta é a do **caminho gravado** do filme (o Projeto, senão o
   Output: `…\FILMES\TITULOS\_{letra}_\…`, ADR 0011), não uma letra recalculada do título: o filme fica onde o arquivo
   está. A pasta `#` (a dos números) se chama "0–9"; o filme sem caminho (ou com um caminho sem a pasta da letra) fica em
   "Sem pasta", no fim. Dentro da pasta, pelo título sem o artigo, como a letra da pasta. Aqui só a regra, sem tela. */

import { paraBuscar, type ExibicaoDoFilme, type FilmeDaAgenda } from './agendaDeFilmes';
import { nomeSemArtigo } from './tokensDoCaminho';

/** A chave da pasta dos números (no disco, `_#_`). */
export const PASTA_DOS_NUMEROS = '#';
/** A chave do filme sem pasta no caminho gravado. */
export const SEM_PASTA = '';

/** Uma pasta do banco: a chave (a letra, '#' ou ''), o nome na tela e os filmes, em ordem de título. */
export interface PastaDoBanco {
  chave: string;
  nome: string;
  filmes: FilmeDaAgenda[];
}

/** A pasta da letra num caminho: o último `_X_` entre barras (Windows ou Mac); '' sem ela. */
function pastaDoCaminho(caminho: string): string {
  const achadas = [...caminho.matchAll(/[\\/]_([^\\/_]{1,3})_(?=[\\/]|$)/g)];
  return achadas.length ? achadas[achadas.length - 1][1].toUpperCase() : SEM_PASTA;
}

/** A pasta do filme no banco, pelo caminho gravado: o Projeto primeiro, depois o Output (o do Windows, senão o do Mac). */
export function pastaDoFilme(f: FilmeDaAgenda): string {
  for (const c of [f.projeto.win, f.projeto.mac, f.output.win, f.output.mac]) {
    const p = c ? pastaDoCaminho(c) : SEM_PASTA;
    if (p) return p;
  }
  return SEM_PASTA;
}

/** O nome da pasta na tela. */
export const nomeDaPasta = (chave: string) => (chave === SEM_PASTA ? 'Sem pasta' : chave === PASTA_DOS_NUMEROS ? '0–9' : chave);

/** A ordem das pastas: as letras, depois "0–9" e por fim "Sem pasta". */
const lugarDaPasta = (chave: string) => (chave === SEM_PASTA ? 2 : chave === PASTA_DOS_NUMEROS ? 1 : 0);
const pelosNumeros = new Intl.Collator('pt-BR', { numeric: true });
/** Os filmes em ordem: pelo título sem o artigo (tirado uma vez por filme, que são milhares), sem acento nem caixa; no
    empate, pelo título inteiro e pelo ano. */
function emOrdemDeTitulo(filmes: readonly FilmeDaAgenda[]): FilmeDaAgenda[] {
  return filmes
    .map((f) => ({ f, nome: nomeSemArtigo(f.titulo) }))
    .sort((a, b) => pelosNumeros.compare(a.nome, b.nome) || a.f.titulo.localeCompare(b.f.titulo, 'pt-BR') || (a.f.ano ?? 0) - (b.f.ano ?? 0))
    .map((x) => x.f);
}

/** O banco em pastas, na ordem da tela. */
export function pastasDoBanco(filmes: readonly FilmeDaAgenda[]): PastaDoBanco[] {
  const pastas = new Map<string, FilmeDaAgenda[]>();
  for (const f of filmes) {
    const chave = pastaDoFilme(f);
    const lista = pastas.get(chave);
    if (lista) lista.push(f);
    else pastas.set(chave, [f]);
  }
  return [...pastas]
    .sort(([a], [b]) => lugarDaPasta(a) - lugarDaPasta(b) || a.localeCompare(b, 'pt-BR'))
    .map(([chave, lista]) => ({ chave, nome: nomeDaPasta(chave), filmes: emOrdemDeTitulo(lista) }));
}

/** As palavras do termo, do jeito de buscar (a busca dos bancos: a de filmes e a de atrações, #510). */
export const palavrasDe = (termo: string) => paraBuscar(termo).split(' ').filter(Boolean);
/** O texto tem todas as palavras, em qualquer ordem. */
export const temTodas = (texto: string, palavras: string[]) => {
  const t = ` ${paraBuscar(texto)} `;
  return palavras.every((p) => t.includes(p));
};

/** A busca da lupa no banco: os filmes com todas as palavras do termo no título, no ano ou nas sessões, em ordem de
    título. Sem termo, nada. */
export function buscarNoBanco(filmes: readonly FilmeDaAgenda[], termo: string): FilmeDaAgenda[] {
  const palavras = palavrasDe(termo);
  if (!palavras.length) return [];
  return emOrdemDeTitulo(filmes.filter((f) => temTodas([f.titulo, f.ano ?? '', ...f.exibicoes.map((e) => e.sessao)].join(' '), palavras)));
}

/** A exibição que a linha da busca mostra: entre as da sessão buscada (quando o termo é dela), senão entre todas, a
    próxima de hoje em diante; sem ela, a mais recente; sem nenhuma, null. */
export function exibicaoEmDestaque(f: FilmeDaAgenda, hoje: string, termo: string): ExibicaoDoFilme | null {
  const palavras = palavrasDe(termo);
  const daSessao = palavras.length ? f.exibicoes.filter((e) => temTodas(e.sessao, palavras)) : [];
  const lista = [...(daSessao.length ? daSessao : f.exibicoes)].sort((a, b) => a.dia.localeCompare(b.dia) || (a.hora ?? '').localeCompare(b.hora ?? ''));
  return lista.find((e) => e.dia >= hoje) ?? lista[lista.length - 1] ?? null;
}
