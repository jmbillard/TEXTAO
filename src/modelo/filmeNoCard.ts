import { pracaSemOpcaoDoCard, pracasRegistradas, type CardParaARegra, type Praca } from './pracas.ts';
import { nomeComparavel } from './ligarPeloNome.ts';
import type { CardDaProducao } from './producoesPorPraca.ts';

/** O card do filme (#522): o criado pela prévia, ou o ligado a um filme que ainda não foi entregue. É o que o quadro
    põe na coluna Filmes e o que mostra o título do filme, com o ano, e o pôster. */
export const ehCardDeFilme = (c: Pick<CardDaProducao, 'daPrevia' | 'filme' | 'etapa'>): boolean => !!c.daPrevia || (!!c.filme && c.etapa !== 'entregue');

/** O card fica na coluna dos Filmes (só a etiqueta decide, #365): o card de filme de verdade. O card da sessão de filme,
    que chega com o filme pelo anexo, fica na praça dele e não troca o título pelo do filme. */
export const naColunaDosFilmes = (c: CardParaARegra, pracas: readonly Praca[] = pracasRegistradas()): boolean => !!pracaSemOpcaoDoCard(c, pracas)?.filmes;

/** O título do filme no card (#522): "Título (ano)". Sem o ano (o cadastro não o diz ou ainda não chegou), só o título;
    o título que já traz o ano no fim não o repete. */
export function tituloDoFilmeNoCard(titulo: string, ano: number | null | undefined): string {
  const t = titulo.trim();
  if (!Number.isInteger(ano) || !t) return t;
  return new RegExp(`\\(${ano}\\)\\s*$`).test(t) ? t : `${t} (${ano})`;
}

/** A atração que o card mostra. O filme sem sessão ligada cai no título dele (o servidor usa esse valor nos caminhos e na
    busca), e na tela a linha só repetiria o filme: sai. */
export function atracaoAVista(c: Pick<CardDaProducao, 'atracao' | 'filmeTitulo'>): string {
  const atracao = c.atracao ?? '';
  return c.filmeTitulo && nomeComparavel(atracao) === nomeComparavel(c.filmeTitulo) ? '' : atracao;
}
