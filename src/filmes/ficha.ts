/* A ficha do filme na prévia (V3/V4): o que se corrige no filme lido (o título, a sessão, a data, o ano e o inédito) e
   o filme que a leitura não achou, acrescentado à mão. */
import type { FilmeLido, PaginaDaPrevia } from '../dados/armazenamento';

/** Os campos da ficha: os do filme lido que vão para o card. */
export interface CamposDaFicha {
  titulo: string;
  sessao: string;
  /** "DD/MM/AAAA" (o filme lido) ou "DD/MM" (o novo, ainda na ficha) */
  data: string;
  ano: number | null;
  inedito: boolean;
}

export const fichaVazia = (): CamposDaFicha => ({ titulo: '', sessao: '', data: '', ano: null, inedito: false });

const chave = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

/** As sessões que a ficha oferece: as da pergunta do filme (a da coluna primeiro), as lidas na página e as dos filmes
    dela; uma vez cada, sem a vazia nem o "---". */
export function sessoesDaFicha(p: PaginaDaPrevia, f?: FilmeLido): string[] {
  const todas: string[] = [];
  for (const s of [...(f?.conferencia?.sessoes ?? []).map((o) => o.sessao), ...p.sessoes, ...p.filmes.map((x) => x.sessao)]) {
    const nome = String(s ?? '').trim();
    if (chave(nome) && !todas.some((t) => chave(t) === chave(nome))) todas.push(nome);
  }
  return todas;
}

/** A data que volta ao campo apagado na ficha (a data não fica vazia): a do alto da coluna do pôster, a que a leitura
    deu ao filme antes da correção ou, sem elas, a de agora. */
export const dataDoPdf = (p: PaginaDaPrevia, f: FilmeLido) => (f.poster !== null ? p.posteres[f.poster]?.data : undefined) || f.dataLida || f.data;

/** O que falta para pôr o filme novo na página. */
export const faltaNaFicha = (c: CamposDaFicha) =>
  [!c.titulo.trim() && 'título', !c.sessao && 'sessão', !c.data.trim() && 'data'].filter((x): x is string => !!x);

/** O filme se corrige pela ficha até ir para o Trello. */
export const corrigivel = (f: FilmeLido) => f.envio?.estado !== 'enviando' && f.envio?.estado !== 'enviado';
