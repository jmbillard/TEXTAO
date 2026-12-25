/* A busca do card (#458): uma regra só, a das telas com cards (a Agenda, as Produções, o Hoje), no navegador e no
   servidor (o histórico das Produções). A lupa do topo acha o card por tudo o que ele carrega: o nome (a claquete do
   roteiro, o apelido da Produção), a atração e as keys dela (glossário: Key), as pessoas, as campanhas e os caminhos
   (as bases, o output e o projeto). Sem caixa, acento e pontuação. Cada palavra do termo vale pelo começo de uma
   palavra do nome; nos caminhos vale um pedaço, porque o caminho se lembra e se cola aos pedaços. Regra pura, sem
   rede; só sintaxe que o Node apaga. */
import { nomeComparavel } from './ligarPeloNome.ts';
import type { CardDaProducao } from './producoesPorPraca.ts';

/** As palavras do termo, sem caixa, acento e pontuação. */
export const palavrasDaBusca = (termo: string): string[] => nomeComparavel(termo).split(' ').filter(Boolean);

const juntar = (campos: readonly (string | null | undefined)[]) => ` ${nomeComparavel(campos.filter(Boolean).join(' '))}`;

/** Todas as palavras batem, cada uma pelo começo de uma palavra dos campos. */
export function temAsPalavras(palavras: readonly string[], campos: readonly (string | null | undefined)[]): boolean {
  const onde = juntar(campos);
  return palavras.every((p) => onde.includes(` ${p}`));
}

/** O que a tela sabe do card e o card não carrega: o apelido da Produção (guardado à parte) e as keys da atração. */
export interface SaberDaBusca {
  apelido?: string;
  keys?: readonly string[];
  /** o nome como o card o escreve (a Agenda: com a praça e o código das versões) */
  visto?: string;
}

/**
 * A regra, sobre os campos: todas as palavras do termo, cada uma no começo de uma palavra dos `nomes` ou num pedaço dos
 * `caminhos`. A busca vazia não acha nada. É a que serve ao card e também ao roteiro que ainda não tem card (a fila da
 * Agenda), para as telas acharem pelo mesmo jeito.
 */
export function bateNosCampos(termo: string, nomes: readonly (string | null | undefined)[], caminhos: readonly string[] = []): boolean {
  const palavras = palavrasDaBusca(termo);
  if (!palavras.length) return false;
  const onde = juntar(nomes);
  const pedacos = nomeComparavel(caminhos.join(' '));
  return palavras.every((p) => onde.includes(` ${p}`) || (!!pedacos && pedacos.includes(p)));
}

/**
 * O card bate com o termo: no nome (a claquete, o apelido), na atração, nas keys dela, nas pessoas, nas campanhas ou nos
 * caminhos (as bases, o output e o projeto). A busca vazia não acha nada.
 */
export const bateNoCard = (c: CardDaProducao, termo: string, { apelido = '', keys = [], visto = '' }: SaberDaBusca = {}): boolean =>
  bateNosCampos(termo, [c.claquete, visto, apelido, c.atracao, ...keys, ...c.designers, c.redator, c.editor, ...(c.campanhas ?? []).map((x) => x.nome)], c.caminhos);
