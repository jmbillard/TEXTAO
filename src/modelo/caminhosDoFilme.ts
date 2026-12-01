/* Os caminhos do filme (#312): o Projeto e a Saída de cada filme, os mesmos da ficha, gravados na tabela dos filmes do
   PROMeiro. Saem de dois lugares:
   - o **cadastro** (as pastas do filme no Teable, projeto_win e output_win, com a pasta "TÍTULO (ANO)" no último nível e
     os tokens trocados como o tipo FILME do Padeiro): é o que a ficha mostra hoje;
   - a **regra dos caminhos dos filmes**, escrita com os tokens dos caminhos (#244), como o tipo de projeto FILME do
     Padeiro (`…\FILMES\TITULOS\_{letra}_\{atracao} ({ano_producao})`), guardada no PROMeiro.
   Os filmes que já existiam são gravados uma vez pelo cadastro (a pasta deles já existe); o filme que chega depois sai
   pela regra, quando há uma, e sem ela pelo cadastro. O gravado não muda com a regra: só o filme sem pasta ganha as dela.
   Regra pura, sem rede; só sintaxe que o Node apaga (o servidor usa). */

import { preencherTokens, temTokens } from './tokensDoCaminho.ts';

/** A regra dos caminhos dos filmes: o Projeto e a Saída, com os tokens; '' na que não foi escrita. */
export interface RegraDosCaminhosDosFilmes {
  projeto: string;
  saida: string;
}

/** O filme como a tabela filmes do Teable o dá (só o que os caminhos usam). */
export interface FilmeDoCadastro {
  titulo?: unknown;
  ano_de_producao?: unknown;
  nome_da_pasta?: unknown;
  projeto_win?: unknown;
  output_win?: unknown;
}

/** De onde vieram as pastas gravadas do filme. */
export type OrigemDasPastas = 'cadastro' | 'regra' | 'sem regra';

export interface PastasDoFilme {
  projeto: string;
  saida: string;
  origem: OrigemDasPastas;
}

export const REGRA_VAZIA: RegraDosCaminhosDosFilmes = { projeto: '', saida: '' };
const LIMITE = 400;

/** O que o cadastro escreve quando não sabe o caminho não é pasta. */
const SEM_CAMINHO = /^(cole_aqui_o_caminho|caminho_nao_encontrado)$/;
const pasta = (v: unknown) => {
  const t = String(v ?? '').trim();
  return t && !SEM_CAMINHO.test(t) ? t : '';
};
/** O ano de produção do filme como número; null sem ele. */
export const anoDe = (v: unknown) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);

/** O contexto dos tokens de um filme: o título no {atracao} (e na {letra}), o ano de produção e o tipo FILME. */
const contextoDoFilme = (f: FilmeDoCadastro, agora: Date) => ({ atracao: String(f.titulo ?? ''), anoProducao: anoDe(f.ano_de_producao), tipo: 'FILME', agora });

/** Um caminho do cadastro como a ficha mostra: a pasta "TÍTULO (ANO)" no lugar do último nível (o nome da pasta do
    cadastro) e os tokens trocados pelo filme. */
export function caminhoDaFicha(caminho: unknown, f: FilmeDoCadastro, agora = new Date()): string {
  const c = pasta(caminho);
  if (!c) return '';
  const nomeDaPasta = String(f.nome_da_pasta ?? '');
  const ano = anoDe(f.ano_de_producao);
  const base = nomeDaPasta.replace(/\s*\(\d{4}\)\s*$/, '');
  const nova = ano !== null ? `${base} (${ano})` : base;
  const trocado = nomeDaPasta && c.endsWith(nomeDaPasta) ? c.slice(0, c.length - nomeDaPasta.length) + nova : c;
  return preencherTokens(trocado, contextoDoFilme(f, agora));
}

/** Um caminho da regra resolvido pelo filme; '' sem a regra ou com um token que não se sabe. */
function caminhoDaRegra(regra: string, f: FilmeDoCadastro, agora: Date): string {
  if (!regra.trim()) return '';
  const c = preencherTokens(regra.trim(), contextoDoFilme(f, agora));
  return temTokens(c) ? '' : c;
}

/**
 * As pastas de um filme para gravar: pelo cadastro (as da ficha) ou pela regra. Com `preferirRegra` (o filme que chegou
 * depois do preenchimento), a regra vale primeiro; sem ela, o cadastro. O que faltar num vem do outro.
 */
export function pastasDoFilme(f: FilmeDoCadastro, regra: RegraDosCaminhosDosFilmes, { preferirRegra = false, agora = new Date() }: { preferirRegra?: boolean; agora?: Date } = {}): PastasDoFilme {
  const doCadastro = { projeto: caminhoDaFicha(f.projeto_win, f, agora), saida: caminhoDaFicha(f.output_win, f, agora) };
  const daRegra = { projeto: caminhoDaRegra(regra.projeto, f, agora), saida: caminhoDaRegra(regra.saida, f, agora) };
  const [primeiro, segundo] = preferirRegra ? [daRegra, doCadastro] : [doCadastro, daRegra];
  const projeto = primeiro.projeto || segundo.projeto;
  const saida = primeiro.saida || segundo.saida;
  if (!projeto && !saida) return { projeto: '', saida: '', origem: 'sem regra' };
  // a origem é a de quem deu alguma pasta primeiro
  const doPrimeiro = !!(primeiro.projeto || primeiro.saida);
  const origem: OrigemDasPastas = doPrimeiro === preferirRegra ? 'regra' : 'cadastro';
  return { projeto, saida, origem };
}

/** A regra lida do pedido ou do banco: os dois caminhos limpos (no máximo 400 caracteres); null quando não é uma regra. */
export function lerRegraDosFilmes(v: unknown): RegraDosCaminhosDosFilmes | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if ((o.projeto !== undefined && typeof o.projeto !== 'string') || (o.saida !== undefined && typeof o.saida !== 'string')) return null;
  const limpo = (x: unknown) => (typeof x === 'string' ? x.trim().slice(0, LIMITE).trim() : '');
  return { projeto: limpo(o.projeto), saida: limpo(o.saida) };
}
