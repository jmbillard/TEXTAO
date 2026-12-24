/* Os caminhos do filme (#312, #518): o Projeto e o Output de cada filme, os mesmos na ficha, no card e no que o Padeiro lê.
   - O **automático** é a **regra dos caminhos dos filmes**, escrita com os tokens dos caminhos (#244), como o tipo de
     projeto FILME do Padeiro (`…\FILMES\TITULOS\_{letra}_\{atracao} ({ano_producao})`), aplicada ao título e ao ano de
     agora: mudar o título muda o caminho. O PROMeiro não cria nem move pastas no servidor.
   - O **à mão** (#518) vale sobre o automático, cada caminho por si, e não muda com o título; apagá-lo (o vazio) volta
     ao automático. O igual ao automático é o automático.
   - O **cadastro** (as pastas do filme no Teable, projeto_win e output_win, com a pasta "TÍTULO (ANO)" no último nível)
     só entra na primeira gravação de cada filme: o que ele dá diferente da regra fica como à mão (a pasta já existe).
   Regra pura, sem rede; só sintaxe que o Node apaga (o servidor usa). */

import { preencherTokens, temTokens } from './tokensDoCaminho.ts';

/** A regra dos caminhos dos filmes: o Projeto e o Output, com os tokens; '' na que não foi escrita. */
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

/** De onde vieram as pastas do filme na primeira gravação. */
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
 * As pastas de um filme na primeira gravação: pelo cadastro (as da ficha) ou pela regra. Com `preferirRegra` (o filme que chegou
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

/** Os caminhos automáticos do filme (#518): a regra aplicada ao título e ao ano dele; '' no que a regra não dá. */
export function caminhosAutomaticos(f: FilmeDoCadastro, regra: RegraDosCaminhosDosFilmes, agora = new Date()): { projeto: string; saida: string } {
  return { projeto: caminhoDaRegra(regra.projeto, f, agora), saida: caminhoDaRegra(regra.saida, f, agora) };
}

/** Os dois caminhos do filme. */
export type QualCaminhoDoFilme = 'projeto' | 'saida';
export const CAMINHOS_DO_FILME: readonly QualCaminhoDoFilme[] = ['projeto', 'saida'];

/** O caminho à mão que se guarda (#518), cru (com os tokens): null é o automático (o vazio e o que, com os tokens
    trocados pelo filme, dá o automático). */
export function caminhoAMao(valor: unknown, automatico: string, f: FilmeDoCadastro, agora = new Date()): string | null {
  const t = typeof valor === 'string' ? valor.trim().slice(0, LIMITE).trim() : '';
  return t && preencherTokens(t, contextoDoFilme(f, agora)) !== automatico ? t : null;
}

/** Um caminho do filme como vale agora. */
export interface CaminhoDoFilme {
  /** o que vale, com os tokens trocados: o que se mostra e se copia */
  caminho: string;
  /** o à mão como foi gravado, com os tokens (o que o lápis edita); null no automático */
  aMao: string | null;
  /** a pasta mantida do título antigo (#518: o título mudou no cadastro antes da migração): o título de então */
  tituloAntigo?: string | null;
}
export type CaminhosDoFilme = Record<QualCaminhoDoFilme, CaminhoDoFilme>;

/** Os caminhos que valem (#518): cada um à mão (com os tokens trocados pelo filme) ou, sem ele, o automático. */
export function caminhosQueValem(f: FilmeDoCadastro, aMao: Partial<Record<QualCaminhoDoFilme, string | null>>, regra: RegraDosCaminhosDosFilmes, agora = new Date()): CaminhosDoFilme {
  const auto = caminhosAutomaticos(f, regra, agora);
  const um = (k: QualCaminhoDoFilme): CaminhoDoFilme => {
    const cru = aMao[k] || null;
    return { caminho: cru ? preencherTokens(cru, contextoDoFilme(f, agora)) : auto[k], aMao: cru };
  };
  return { projeto: um('projeto'), saida: um('saida') };
}

/** A regra lida do pedido ou do banco: os dois caminhos limpos (no máximo 400 caracteres); null quando não é uma regra. */
export function lerRegraDosFilmes(v: unknown): RegraDosCaminhosDosFilmes | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if ((o.projeto !== undefined && typeof o.projeto !== 'string') || (o.saida !== undefined && typeof o.saida !== 'string')) return null;
  const limpo = (x: unknown) => (typeof x === 'string' ? x.trim().slice(0, LIMITE).trim() : '');
  return { projeto: limpo(o.projeto), saida: limpo(o.saida) };
}
