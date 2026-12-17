/* As Pendências (#593, #594): a tela só do Administrador que junta o que está errado nos dados, uma aba por lista. Este
   é o modelo puro, o mesmo no servidor (a rota de leitura, as contagens) e no navegador (a praça escolhida, a busca e o
   card apagado que sai na hora). Recebe os itens de cada lista e devolve, para uma pessoa e uma praça: as listas na
   ordem, com a contagem de cada aba, os itens que a tela mostra e se há itens nas outras praças.

   As listas são dados, não telas: o nome, o ícone e se ela respeita a praça. Por enquanto, só as Duplicadas: a fila
   única dos casos dos últimos 90 dias, sem classificação nem palpite de qual card sai. */
import { semAcento } from './vocabularios.ts';

export type IdDaLista = 'duplicadas';

export interface ListaDasPendencias {
  id: IdDaLista;
  nome: string;
  /** o nome do ícone do app (`Icone`) */
  icone: 'paginas';
  /** a praça escolhida vale para esta lista */
  comPraca: boolean;
}

/** As listas na ordem das abas. Um tipo novo de problema entra numa lista (uma pílula a mais) ou vira uma lista nova (uma linha aqui). */
export const LISTAS_DAS_PENDENCIAS: readonly ListaDasPendencias[] = [{ id: 'duplicadas', nome: 'Duplicadas', icone: 'paginas', comPraca: true }];

export interface ArteDoCard {
  nome: string;
  entregue: boolean;
}

/** Um card de um caso de Duplicadas, com o que a tabela dos cards compara. */
export interface CardDoCaso {
  /** o id do card no Trello */
  card: string;
  /** a Produção do card no PROMeiro (null na linha que só o Teable tem: não tem lixeira) */
  producao: string | null;
  /** o fim do link do card, o que a tela mostra no lugar do número */
  codigo: string;
  claquete: string;
  /** quando entrou (ISO) */
  entrada: string | null;
  /** a etapa da Produção (entrada, produzindo, entregue, arquivada) */
  etapa: string;
  designers: string[];
  /** quando o roteiro guardado foi para o card (ISO); null: o card não tem roteiro */
  roteiro: string | null;
  artes: ArteDoCard[];
  url: string;
}

/** Um caso de Duplicadas: os cards com a mesma claquete, praça e versão, do que entrou primeiro ao mais novo. */
export interface CasoDasPendencias {
  id: string;
  titulo: string;
  praca: string;
  cards: CardDoCaso[];
}

export interface EntradaDasPendencias {
  duplicadas: CasoDasPendencias[];
}

export interface ContagemDaLista extends ListaDasPendencias {
  total: number;
}

export interface Pendencias {
  listas: ContagemDaLista[];
  duplicadas: CasoDasPendencias[];
  /** com a praça escolhida, se a lista tem itens nas outras (o "Ver todas as praças" do fim da lista) */
  noutrasPracas: Record<IdDaLista, boolean>;
}

interface Pedido {
  /** por enquanto, só o Administrador vê as Pendências */
  pessoa: { administrador: boolean };
  /** a praça escolhida (nula: todas) */
  praca?: string | null;
  busca?: string;
  /** as Produções apagadas agora nesta janela: o card sai do caso antes de o servidor responder */
  apagadas?: ReadonlySet<string>;
}

const comparavel = (t: string) => semAcento(t).toLowerCase().replace(/\s+/g, ' ').trim();

/** O caso sem os cards apagados; com um card só, deixa de ser caso. */
function semApagadas(casos: CasoDasPendencias[], apagadas: ReadonlySet<string> | undefined): CasoDasPendencias[] {
  if (!apagadas?.size) return casos;
  return casos.map((c) => ({ ...c, cards: c.cards.filter((x) => !x.producao || !apagadas.has(x.producao)) })).filter((c) => c.cards.length > 1);
}

/** As Pendências de uma pessoa, na praça escolhida e com a busca: a busca procura no título, na claquete e no código do card. */
export function pendencias(entrada: EntradaDasPendencias, { pessoa, praca = null, busca = '', apagadas }: Pedido): Pendencias {
  const casos = pessoa.administrador ? semApagadas(entrada.duplicadas, apagadas) : [];
  const termo = comparavel(busca);
  const acha = (c: CasoDasPendencias) => !termo || [c.titulo, ...c.cards.flatMap((x) => [x.claquete, x.codigo])].some((t) => comparavel(t).includes(termo));
  const naPraca = (c: CasoDasPendencias) => !praca || c.praca === praca;
  const duplicadas = casos.filter((c) => naPraca(c) && acha(c));
  const total: Record<IdDaLista, number> = { duplicadas: duplicadas.length };
  return {
    listas: LISTAS_DAS_PENDENCIAS.map((l) => ({ ...l, total: total[l.id] })),
    duplicadas,
    noutrasPracas: { duplicadas: !!praca && casos.some((c) => c.praca !== praca) },
  };
}

/** A aba em que a tela abre: a pedida (o endereço), se existe; senão a primeira lista com o que resolver; sem nada, a primeira. */
export function abaInicial(listas: readonly ContagemDaLista[], pedida?: string | null): IdDaLista {
  return (listas.find((l) => l.id === pedida) ?? listas.find((l) => l.total > 0) ?? listas[0]).id;
}

/**
 * O trecho de uma claquete que difere das outras do caso: o começo e o fim que todas têm iguais ficam fora. null quando
 * todas são iguais. O meio vazio diz que outro card tem um trecho a mais naquele lugar.
 */
export function trechoQueDifere(texto: string, todos: readonly string[]): { antes: string; meio: string; depois: string } | null {
  if (new Set(todos).size < 2) return null;
  let ini = 0;
  while (todos.every((t) => ini < t.length && t[ini] === todos[0][ini])) ini++;
  let fim = 0;
  while (todos.every((t) => fim < t.length - ini && t[t.length - 1 - fim] === todos[0][todos[0].length - 1 - fim])) fim++;
  return { antes: texto.slice(0, ini), meio: texto.slice(ini, texto.length - fim), depois: texto.slice(texto.length - fim) };
}
