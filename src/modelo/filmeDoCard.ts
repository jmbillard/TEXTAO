/* O filme do card (#283): o vínculo que dá o pôster. O pôster é de um filme só: o card com vários filmes (a semana da
   Sessão da Tarde, com os títulos na lista) fica sem filme e sem pôster. O card de atração da sessão (o do IBMS:
   Supercine, Sessão de Sábado, S.TARDE…) se liga ao filme como a equipe faz no Trello, anexando o card do filme ao card
   da atração: o PROMeiro lê o anexo, e o filme é só o vínculo (o card continua da atração, na praça dele). Nada vira
   anexo no PROMeiro e nada muda no Trello. */

import { nomeComparavel } from './ligarPeloNome.ts';

export interface FilmeLigado {
  id: string;
  titulo: string;
}

/**
 * O filme, quando é um só: os ligados sem repetir (pelo id) e sem os vazios; com nenhum ou com mais de um, null.
 */
export function filmeSo(filmes: readonly (FilmeLigado | null | undefined)[]): FilmeLigado | null {
  const porId = new Map<string, FilmeLigado>();
  for (const f of filmes) if (f?.id && !porId.has(f.id)) porId.set(f.id, f);
  return porId.size === 1 ? [...porId.values()][0] : null;
}

/** Os filmes ligados são mais de um (o card dos vários títulos). */
export const variosFilmes = (filmes: readonly (FilmeLigado | null | undefined)[]) => new Set(filmes.filter((f) => f?.id).map((f) => f!.id)).size > 1;

/**
 * Os cards do Trello anexados ao card (o link "trello.com/c/<id ou shortLink>"), sem repetir, na ordem dos anexos. O
 * resto (o PDF, a imagem, o link de fora) fica de fora.
 */
export function cardsAnexados(anexos: unknown): string[] {
  const saida: string[] = [];
  for (const a of Array.isArray(anexos) ? anexos : []) {
    const url = typeof a?.url === 'string' ? a.url : '';
    const m = /^https:\/\/trello\.com\/c\/([A-Za-z0-9]{6,32})(?:[/?#]|$)/.exec(url.trim());
    if (m && !saida.includes(m[1])) saida.push(m[1]);
  }
  return saida;
}

/** Uma exibição da grade (a programação dos filmes): a sessão, o dia (AAAA-MM-DD, em São Paulo) e o filme. */
export interface ExibicaoDaGrade {
  sessao: string;
  dia: string | null;
  filme: FilmeLigado | null;
}

/**
 * O filme do card de atração da sessão pela grade (#324): as exibições da sessão (o nome comparável) no dia, com a
 * mesma regra do anexo (#283): um filme só; com nenhum ou com mais de um (ambíguo), null.
 */
export function filmeDaGrade(exibicoes: readonly ExibicaoDaGrade[], { atracao, dia }: { atracao: string; dia: string }): FilmeLigado | null {
  const sessao = nomeComparavel(atracao ?? '');
  if (!sessao || !dia) return null;
  return filmeSo(exibicoes.filter((e) => e.dia === dia && nomeComparavel(e.sessao ?? '') === sessao).map((e) => e.filme));
}
