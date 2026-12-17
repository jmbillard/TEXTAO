/* As Pendências (#593, #594, #596): a tela só do Administrador que junta o que está errado nos dados, uma aba por lista. Este
   é o modelo puro: recebe os itens de cada lista (a entrada que o servidor monta) e devolve, para a praça escolhida e a
   busca, as abas na ordem com a contagem, os itens que a tela mostra e se há itens nas outras praças. A cerca de quem
   vê é do servidor (o 403) e do App (a tela fechada).

   As listas são dados: cada uma diz o nome, o ícone, a praça do item (quando a praça escolhida vale para ela), onde a
   busca procura, a ordem da fila e como o que foi apagado nesta janela sai dela. Uma lista nova é uma linha em
   `ItensDasPendencias` e uma em `LISTAS_DAS_PENDENCIAS`. Por enquanto, as Duplicadas (a fila única dos casos dos
   últimos 90 dias, sem classificação nem palpite de qual card sai) e os Resolvidos (os passos que a pessoa deu hoje, que
   o servidor guarda, com o que ainda se desfaz). */
import type { Etapa } from './producao.ts';
import { semAcento } from './vocabularios.ts';

export interface ArteDoCard {
  nome: string;
  entregue: boolean;
}

/** Um card de um caso de Duplicadas, com o que a comparação dos cards mostra. */
export interface CardNaComparacao {
  /** o id do card no Trello */
  card: string;
  /** a Produção do card no PROMeiro (null na linha que só o Teable tem: não tem lixeira) */
  producao: string | null;
  /** o fim do link do card, o que a tela mostra no lugar do número */
  codigo: string;
  claquete: string;
  /** quando entrou (ISO) */
  entrada: string | null;
  etapa: Etapa;
  designers: string[];
  /** quando o roteiro guardado foi para o card (ISO); null: o card não tem roteiro */
  roteiro: string | null;
  artes: ArteDoCard[];
  url: string;
}

/** O card que tem a Produção no PROMeiro: só ele tem lixeira. */
export type CardComProducao = CardNaComparacao & { producao: string };
export const temProducao = (c: CardNaComparacao): c is CardComProducao => c.producao !== null;

/** Um caso de Duplicadas: os cards com a mesma claquete, praça e versão, do que entrou primeiro ao mais novo. */
export interface CasoDasPendencias {
  id: string;
  titulo: string;
  praca: string;
  cards: CardNaComparacao[];
}

/** Um registro mexido por um passo; `recusa`: por que não se desfaz mais (o registro mudou depois do passo). */
export interface ItemDoPasso {
  rotulo: string;
  recusa: string | null;
}

/** Um passo dos Resolvidos: uma ação da tela, com um item por registro mexido (só os que não foram desfeitos). */
export interface PassoResolvido {
  id: string;
  /** a lista em que o passo foi dado */
  lista: IdDaLista;
  texto: string;
  /** o que o desfazer faz ("Recriar a Produção") */
  verbo: string;
  /** quando (ISO) */
  em: string;
  itens: ItemDoPasso[];
}

/** Os itens de cada lista. */
export interface ItensDasPendencias {
  duplicadas: CasoDasPendencias[];
  resolvidos: PassoResolvido[];
}
export type IdDaLista = keyof ItensDasPendencias;
export type ItemDa<K extends IdDaLista> = ItensDasPendencias[K][number];

/** O que o servidor manda (GET /api/pendencias). */
export interface EntradaDasPendencias {
  itens: ItensDasPendencias;
  /** as listas que o servidor não monta (as Duplicadas sem a produção da arte) */
  desligadas: IdDaLista[];
  /** o modo só olhar das Duplicadas (DUPLICADAS_SO_OLHAR, o mesmo da tela antiga): a lixeira fica escondida */
  soOlhar: boolean;
}

export interface ListaDasPendencias<T> {
  nome: string;
  /** o nome do ícone do app (`Icone`) */
  icone: 'paginas' | 'historico';
  /** o que o fim da lista diz quando ela está desligada no servidor */
  desligada?: string;
  /** a lista do que já foi feito (os Resolvidos): a tela não abre nela sozinha nem leva a ela no fim de outra */
  feitos?: true;
  /** o que o fim da lista diz quando ela está vazia (sem: "Acabou: nada mais em …") */
  vazio?: string;
  /** o item que a aba conta (sem: todos) */
  conta?: (item: T) => boolean;
  /** a praça do item; sem ela, a praça escolhida não vale para a lista */
  praca?: (item: T) => string;
  /** o que a lista conta, nas portas (#595: "1 caso", "3 casos" no bloco Pendências do Hoje) */
  unidade: { um: string; varios: string };
  /** o nome do item nas portas */
  titulo: (item: T) => string;
  /** o título do item é uma claquete: as portas o mostram como claquete */
  claquetes?: true;
  /** onde a busca procura */
  textos: (item: T) => string[];
  /** a ordem da fila */
  ordem: (a: T, b: T) => number;
  /** o item sem o que foi apagado agora nesta janela (sai antes de o servidor responder); null: saiu da lista */
  semApagadas?: (item: T, apagadas: ReadonlySet<string>) => T | null;
}

const quando = (iso: string | null | undefined) => (iso ? Date.parse(iso) : Infinity);
/** Quando o caso começou: a entrada do segundo card. */
const virouCaso = (c: CasoDasPendencias) => quando(c.cards[1]?.entrada);

export const LISTAS_DAS_PENDENCIAS: { [K in IdDaLista]: ListaDasPendencias<ItemDa<K>> } = {
  duplicadas: {
    nome: 'Duplicadas',
    icone: 'paginas',
    unidade: { um: 'caso', varios: 'casos' },
    claquetes: true,
    desligada: 'As Duplicadas estão desligadas: falta configurar no servidor a produção da arte (o TEABLE_PG_URL e a tabela ARTE_producao na base do Teable).',
    praca: (c) => c.praca,
    titulo: (c) => c.titulo,
    textos: (c) => [c.titulo, ...c.cards.flatMap((x) => [x.claquete, x.codigo])],
    // o caso que espera há mais tempo primeiro
    ordem: (a, b) => virouCaso(a) - virouCaso(b) || a.id.localeCompare(b.id),
    // com um card só, deixa de ser caso
    semApagadas: (c, apagadas) => {
      const cards = c.cards.filter((x) => !x.producao || !apagadas.has(x.producao));
      return cards.length > 1 ? { ...c, cards } : null;
    },
  },
  resolvidos: {
    nome: 'Resolvidos',
    icone: 'historico',
    feitos: true,
    vazio: 'Nada resolvido hoje ainda.',
    unidade: { um: 'passo', varios: 'passos' },
    titulo: (p) => p.texto,
    textos: (p) => [p.texto, ...p.itens.map((i) => i.rotulo)],
    // o passo mais novo primeiro
    ordem: (a, b) => b.em.localeCompare(a.em) || b.id.localeCompare(a.id),
    conta: (p) => p.itens.some((i) => !i.recusa),
  },
};

/** As abas na ordem. */
export const ORDEM_DAS_LISTAS: readonly IdDaLista[] = ['duplicadas', 'resolvidos'];

/** A hora do passo, em São Paulo ("09:05"). */
export const horaDoPasso = (em: string) => new Date(em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

export interface ContagemDaLista {
  id: IdDaLista;
  nome: string;
  icone: ListaDasPendencias<unknown>['icone'];
  /** os itens na praça escolhida (a busca não muda o número) */
  total: number;
  /** a praça escolhida vale para a lista */
  comPraca: boolean;
  desligada: boolean;
  /** a lista do que já foi feito (os Resolvidos) */
  feitos: boolean;
}

export interface Pendencias {
  listas: ContagemDaLista[];
  /** os itens de cada lista na praça escolhida e com a busca, na ordem da fila */
  itens: ItensDasPendencias;
  /** com a praça escolhida, se a lista tem itens nas outras (o "Ver todas as praças" do fim da lista) */
  noutrasPracas: Record<IdDaLista, boolean>;
}

interface Pedido {
  /** a praça escolhida (nula: todas) */
  praca?: string | null;
  busca?: string;
  /** as Produções apagadas agora nesta janela */
  apagadas?: ReadonlySet<string>;
}

const comparavel = (t: string) => semAcento(t).toLowerCase().replace(/\s+/g, ' ').trim();

function daLista<K extends IdDaLista>(id: K, todos: readonly ItemDa<K>[], { praca = null, busca = '', apagadas }: Pedido) {
  const l: ListaDasPendencias<ItemDa<K>> = LISTAS_DAS_PENDENCIAS[id];
  const tirar = l.semApagadas;
  const vivos = [...todos].sort(l.ordem).flatMap((i) => (tirar && apagadas?.size ? (tirar(i, apagadas) ?? []) : [i]));
  const pracaDe = l.praca;
  const naPraca = vivos.filter((i) => !praca || !pracaDe || pracaDe(i) === praca);
  const termo = comparavel(busca);
  return {
    total: l.conta ? naPraca.filter(l.conta).length : naPraca.length,
    itens: termo ? naPraca.filter((i) => l.textos(i).some((t) => comparavel(t).includes(termo))) : naPraca,
    noutrasPracas: !!praca && !!pracaDe && vivos.some((i) => pracaDe(i) !== praca),
  };
}

/** As Pendências na praça escolhida e com a busca, que procura sem acento nem caixa nos textos de cada lista. */
export function pendencias(entrada: EntradaDasPendencias, pedido: Pedido = {}): Pendencias {
  const itens = {} as ItensDasPendencias;
  const noutrasPracas = {} as Record<IdDaLista, boolean>;
  const listas = ORDEM_DAS_LISTAS.map((id): ContagemDaLista => {
    const l = daLista(id, entrada.itens[id], pedido);
    guardar(itens, id, l.itens);
    noutrasPracas[id] = l.noutrasPracas;
    const { nome, icone, praca, feitos } = LISTAS_DAS_PENDENCIAS[id];
    return { id, nome, icone, total: l.total, comPraca: !!praca, desligada: entrada.desligadas.includes(id), feitos: !!feitos };
  });
  return { listas, itens, noutrasPracas };
}

/** Os itens filtrados de uma lista, no lugar dela. */
function guardar<K extends IdDaLista>(itens: ItensDasPendencias, id: K, daLista: readonly ItemDa<K>[]) {
  itens[id] = daLista as ItensDasPendencias[K];
}

/** As listas do que falta resolver (sem os Resolvidos, que são o que já foi feito): as que viram porta. */
export type IdDaListaAResolver = Exclude<IdDaLista, 'resolvidos'>;

/** Uma lista com itens, como as portas da tela a mostram. */
export interface ListaComPendencias {
  id: IdDaListaAResolver;
  nome: string;
  total: number;
  unidade: ListaDasPendencias<unknown>['unidade'];
  /** os títulos dos itens, na ordem da fila */
  nomes: string[];
  /** os títulos são claquetes */
  claquetes: boolean;
}

const titulosDa = <K extends IdDaLista>(id: K, itens: readonly ItemDa<K>[]) => itens.map((i) => LISTAS_DAS_PENDENCIAS[id].titulo(i));

/** As portas da tela (#595: o bloco Pendências do Hoje e a bolinha da Configuração): uma linha por lista com itens, em
    todas as praças, contada como a tela conta. */
export function listasComPendencias(entrada: EntradaDasPendencias): ListaComPendencias[] {
  const { listas, itens } = pendencias(entrada);
  return listas.filter((l) => !l.feitos && l.total > 0).map(({ id, nome, total }) => {
    const { unidade, claquetes } = LISTAS_DAS_PENDENCIAS[id];
    return { id: id as IdDaListaAResolver, nome, total, unidade, nomes: titulosDa(id, itens[id]), claquetes: !!claquetes };
  });
}

/** Quantos itens as portas contam: a soma das listas com o que resolver (a bolinha da Configuração). */
export const quantasPendencias = (listas: readonly ListaComPendencias[]) => listas.reduce((soma, l) => soma + l.total, 0);

/** Quem vê as Pendências e as portas delas (#594, #595), a mesma regra no servidor e no navegador: só o Administrador
    agindo como ele mesmo (no "ver como", o papel visto não vê) e ninguém na demonstração, que não tem as listas (#583:
    sem o Teable, não há Duplicadas). */
export const veAsPendencias = ({ administradorDeVerdade, demonstracao }: { administradorDeVerdade: boolean; demonstracao: boolean }) => administradorDeVerdade && !demonstracao;

/** A aba em que a tela abre: a pedida (o endereço), se existe; senão a primeira lista com o que resolver; sem nada, a primeira. */
export function abaInicial(listas: readonly ContagemDaLista[], pedida?: string | null): IdDaLista {
  return (listas.find((l) => l.id === pedida) ?? listas.find((l) => !l.feitos && l.total > 0) ?? listas[0]).id;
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
