/* Os cards que o PROMeiro ignora em tudo (#214): os que só separam as coisas no quadro do Trello. A equipe marca com a
   etiqueta IGNORAR os cards que separam as sessões na lista dos filmes, e usa cards com o nome "DIA N" para separar as
   datas na lista de entrega. Nenhum deles é filme, exibição, Produção, linha da Pauta, card do Padeiro ou Duplicada, e
   nenhuma etiqueta IGNORAR é sessão. A regra só filtra o que o PROMeiro lê: o fluxo do Trello não muda.
   Uma regra só, e todo leitor de card passa por ela antes de qualquer coisa. Pura: serve ao servidor e ao navegador. */
import { nomeComparavel } from './ligarPeloNome.ts';

/** O nome da etiqueta dos cards que só separam (sem caixa, acento e pontuação). */
export const ETIQUETA_IGNORAR = 'IGNORAR';

/** Uma etiqueta como vier: o nome, o objeto do Trello ({ name }) ou o do Teable ({ title }). */
export type EtiquetaLida = string | { name?: unknown; title?: unknown; nome?: unknown } | null | undefined;

/** O card como algum leitor tem: o nome (name, nome ou a claquete) e as etiquetas (labels ou etiquetas). */
export interface CardLido {
  name?: unknown;
  nome?: unknown;
  claquete?: unknown;
  labels?: unknown;
  etiquetas?: unknown;
}

const nomeDaEtiqueta = (e: EtiquetaLida): string => (e && typeof e === 'object' ? String(e.name ?? e.title ?? e.nome ?? '') : String(e ?? ''));

/** As etiquetas como vierem: a lista, o JSON da lista (o Postgres do Teable às vezes devolve texto) ou nada. */
function etiquetasDe(v: unknown): EtiquetaLida[] {
  if (Array.isArray(v)) return v as EtiquetaLida[];
  if (typeof v === 'string' && v.trim().startsWith('[')) {
    try {
      const lido: unknown = JSON.parse(v);
      return Array.isArray(lido) ? (lido as EtiquetaLida[]) : [];
    } catch {
      return [];
    }
  }
  return typeof v === 'string' && v.trim() ? [v] : [];
}

/** A etiqueta é a IGNORAR? Sem diferenciar caixa nem acento ("Ignorar", "IGNORAR "). */
export const eEtiquetaIgnorar = (e: EtiquetaLida) => nomeComparavel(nomeDaEtiqueta(e)) === ETIQUETA_IGNORAR;

/** Alguma das etiquetas é a IGNORAR? */
export const temEtiquetaIgnorar = (etiquetas: unknown) => etiquetasDe(etiquetas).some(eEtiquetaIgnorar);

/**
 * O nome inteiro é um separador de dia ("DIA 1", "Dia 12", " DIA 3 -", "— DIA 2 —")? Estrito: o nome é só "DIA" e o
 * número, com pontuação ou espaço em volta. "Dia das Mães 10/5" e "DIA 12/05" não são.
 */
export const eSeparadorDeDia = (nome: unknown) => /^DIA ?\d{1,3}$/.test(nomeComparavel(String(nome ?? '')));

/** O card é ignorado em tudo: tem a etiqueta IGNORAR ou o nome inteiro é um separador de dia. */
export function ignorarCard(card: CardLido | null | undefined): boolean {
  if (!card) return false;
  if (temEtiquetaIgnorar(card.labels) || temEtiquetaIgnorar(card.etiquetas)) return true;
  return [card.name, card.nome, card.claquete].some((n) => typeof n === 'string' && eSeparadorDeDia(n));
}

/**
 * O nome é um separador de sessão na lista dos filmes (#232)? A equipe separa as sessões com um card que tem só o nome
 * da sessão ("SUPERCINE", "— Tela Quente —"), sem a data nem o filme. Todo card de filme tem a data no nome
 * ("SUPERCINE 05/12 - TÍTULO"): o nome sem nenhum número é o separador. Só vale para os cards de filme.
 */
export const eSeparadorDeSessao = (nome: unknown) => {
  const n = nomeComparavel(String(nome ?? ''));
  return !!n && !/\d/.test(n);
};

/** A linha da tabela exibicoes do Teable vem de um card ignorado? As etiquetas são as do card (labels) e o nome do
    card é a exibição. O separador de sessão (#232), sem a data, também. */
export const ignorarExibicao = (linha: { labels?: unknown; exibicao?: unknown } | null | undefined) =>
  !!linha && (ignorarCard({ labels: linha.labels, name: linha.exibicao }) || eSeparadorDeSessao(linha.exibicao));
