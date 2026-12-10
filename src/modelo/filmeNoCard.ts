import type { CardDaProducao } from './producoesPorPraca.ts';

/** O card do filme (#522): o criado pela prévia, ou o ligado a um filme que ainda não foi entregue. É o que o quadro
    põe na coluna Filmes e o que mostra o título do filme, com o ano, e o pôster. */
export const ehCardDeFilme = (c: Pick<CardDaProducao, 'daPrevia' | 'filme' | 'etapa'>): boolean => !!c.daPrevia || (!!c.filme && c.etapa !== 'entregue');

/** O título do filme no card (#522): "Título (ano)". Sem o ano (o cadastro não o diz ou ainda não chegou), só o título;
    o título que já traz o ano no fim não o repete. */
export function tituloDoFilmeNoCard(titulo: string, ano: number | null | undefined): string {
  const t = titulo.trim();
  if (!Number.isInteger(ano) || !t) return t;
  return new RegExp(`\\(${ano}\\)\\s*$`).test(t) ? t : `${t} (${ano})`;
}
