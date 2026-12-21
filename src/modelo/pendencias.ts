/* As Pendências (#593, #594, #596): a tela só do Administrador que junta o que está errado nos dados, uma aba por lista. Este
   é o modelo puro: recebe os itens de cada lista (a entrada que o servidor monta) e devolve, para a praça escolhida e a
   busca, as abas na ordem com a contagem, os itens que a tela mostra e se há itens nas outras praças. A cerca de quem
   vê é do servidor (o 403) e do App (a tela fechada).

   As listas a resolver são dados: cada uma diz o nome, o ícone, a praça do item (quando a praça escolhida vale para
   ela), onde a busca procura, a ordem da fila e como o que foi apagado nesta janela sai dela. Uma lista nova é uma linha
   em `ItensAResolver` e uma em `LISTAS_A_RESOLVER`. As Atrações (#600, #601: as do cadastro sem key, sem pasta ou sem categoria,
   `faltasDasAtracoes.ts`), as Produções (#597, #598: as dos últimos 90 dias sem atração ou, com Roteiro, sem redator, na
   ordem da entrega), as Duplicadas (a fila única dos casos dos últimos 90 dias, sem classificação nem palpite de qual
   card sai) e a Manutenção (#602, `modelo/avisosDaManutencao.ts`). A lista que filtra pelo que falta diz as faltas (as pílulas embaixo das abas); a
   falta resolvida nesta janela sai do item na hora, e o item sai da lista quando não falta mais nada. Depois delas,
   sempre, a aba dos Resolvidos (os passos que a pessoa deu hoje, que o servidor guarda, com o que ainda se desfaz). */
import { MANUTENCAO, type AvisoDaManutencao } from './avisosDaManutencao.ts';
import type { CardParaRecriar } from './duplicadas.ts';
import type { PessoaPeloNome } from './cardResumido.ts';
import type { AtracaoDasPendencias } from './faltasDasAtracoes.ts';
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
  /** o card saiu do Trello (a marca "fora do Trello" da Produção): o que muda só no PROMeiro */
  foraDoTrello?: boolean;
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

/** O que falta numa Produção das Pendências: a atração (#597) e o redator (#598). */
export type CampoDaProducao = 'atracao' | 'redator';

/** Uma Produção como o servidor a lê para as Pendências: a atração lida como na tela, o Roteiro ligado e o redator dele. */
export interface ProducaoLida {
  atracao: string;
  /** o Roteiro ligado; null sem Roteiro */
  roteiro: string | null;
  /** o redator do Roteiro ligado ('' sem ele) */
  redator: string;
}

/** Um campo que falta nas Produções: o nome, a pílula, o convite do seletor, o que falta (a frase da recusa), a frase do
    passo (depois da claquete) e quando o campo falta. */
export interface CampoQueFalta {
  id: CampoDaProducao;
  nome: string;
  falta: string;
  convite: string;
  /** "a atração": a recusa sem o nome diz "Falta a atração." */
  oQue: string;
  feito: (valor: string) => string;
  faltaEm: (p: ProducaoLida) => boolean;
}

/** Cada campo que falta nas Produções, pelo id. */
export const CAMPO_DA_PRODUCAO: { readonly [C in CampoDaProducao]: CampoQueFalta & { id: C } } = {
  atracao: { id: 'atracao', nome: 'Atração', falta: 'sem atração', convite: 'ligar uma atração', oQue: 'a atração', feito: (v) => `ligada a ${v}`, faltaEm: (p) => !p.atracao },
  // a Produção sem Roteiro não tem quem escreveu; a vertical pede o redator como as outras
  redator: { id: 'redator', nome: 'Redator', falta: 'sem redator', convite: 'escolher o redator', oQue: 'o redator', feito: (v) => `com o redator ${v}`, faltaEm: (p) => !!p.roteiro && !p.redator.trim() },
};

/** Os campos que faltam nas Produções, na ordem das colunas e das pílulas. */
export const CAMPOS_DA_PRODUCAO: readonly CampoQueFalta[] = [CAMPO_DA_PRODUCAO.atracao, CAMPO_DA_PRODUCAO.redator];

/** Quantas Produções um passo grava de uma vez (as marcadas, #599): o servidor recusa o pedido com mais. */
export const MAXIMO_DO_LOTE = 200;

/** A recusa do pedido que não diz um campo que falta: "Diga o que falta: a atração ou o redator." */
export const DIGA_O_QUE_FALTA = `Diga o que falta: ${CAMPOS_DA_PRODUCAO.map((c) => c.oQue).join(' ou ')}.`;

/** O que falta numa Produção, na ordem das colunas. */
export const faltasDaProducao = (p: ProducaoLida): CampoDaProducao[] => CAMPOS_DA_PRODUCAO.filter((c) => c.faltaEm(p)).map((c) => c.id);

/** Uma Produção com falta (#597). */
export interface ProducaoDasPendencias {
  id: string;
  claquete: string;
  praca: string;
  /** o fim do link do card ('' sem card), o que a tela mostra quando a claquete se repete */
  codigo: string;
  /** o card no Trello; null sem card */
  url: string | null;
  /** a entrega (ISO): o dia em que saiu ou, antes disso, o prazo; null sem data */
  entrega: string | null;
  faltas: CampoDaProducao[];
  /** o Roteiro ligado (o redator é dele: vale para todas as Produções do Roteiro, uma por praça); null sem Roteiro */
  roteiro: string | null;
}

/** As Produções da `lista` com o Roteiro da `producao` (ela inclusa): o redator dado a uma vale para todas. Sem Roteiro,
    só ela. */
export const doMesmoRoteiro = <T extends { id: string; roteiro: string | null }>(lista: readonly T[], producao: T): T[] => (producao.roteiro ? lista.filter((p) => p.roteiro === producao.roteiro) : [producao]);

/** Um registro mexido por um passo, como os Resolvidos mostram. */
export interface ItemDoPasso {
  /** fixo: o desfazer de um registro vai por ele */
  id: string;
  rotulo: string;
  /** o que o desfazer faz agora ("Devolver a Produção", "Recriar o card") */
  verbo: string;
  /** por que não se desfaz mais (o registro mudou depois do passo, ou o desfazer falharia); null: se desfaz */
  naoDesfaz: string | null;
  /** o desfazer que pede confirmação antes (o recriar do card): o que a confirmação mostra */
  confirma: CardParaRecriar | null;
}

/** Um passo dos Resolvidos: uma ação da tela, com um item por registro mexido (só os que não foram desfeitos). */
export interface PassoResolvido {
  id: string;
  /** a lista em que o passo foi dado */
  lista: IdDaListaAResolver;
  texto: string;
  /** quando (ISO) */
  em: string;
  itens: ItemDoPasso[];
}

/** Os itens das listas do que falta resolver. Uma lista nova é uma linha aqui e uma em `LISTAS_A_RESOLVER`. */
export interface ItensAResolver {
  /** as atrações do cadastro com falta (#600) */
  atracoes: AtracaoDasPendencias[];
  producoes: ProducaoDasPendencias[];
  duplicadas: CasoDasPendencias[];
  manutencao: AvisoDaManutencao[];
}
export type IdDaListaAResolver = keyof ItensAResolver;
/** Os itens de cada aba: as listas a resolver e, no fim, os Resolvidos (o que a pessoa já resolveu hoje). */
export interface ItensDasPendencias extends ItensAResolver {
  resolvidos: PassoResolvido[];
}
export type IdDaLista = keyof ItensDasPendencias;
export type ItemDa<K extends IdDaLista> = ItensDasPendencias[K][number];

/** O que o servidor manda (GET /api/pendencias). */
export interface EntradaDasPendencias {
  itens: ItensDasPendencias;
  /** as listas que o servidor não monta (as Duplicadas sem a produção da arte) */
  desligadas: IdDaListaAResolver[];
  /** as categorias das atrações, na ordem do cadastro: as opções do seletor da categoria (#600) */
  categorias: string[];
  /** os nomes das atrações do cadastro (o seletor de atração das Produções) */
  atracoes: string[];
  /** os caminhos das pastas das atrações (#601): o autocompletar do projeto e do output, e os servidores, para mostrar
      cada caminho no sistema de quem vê ([] sem o cadastro e na contagem) */
  caminhos: string[];
  /** as pessoas com o e-mail (a cor da bolinha), a mesma lista do card: a bolinha do redator no seletor das Produções */
  pessoas: PessoaPeloNome[];
}

/** O que toda aba diz: o nome, o ícone, onde a busca procura e a ordem da fila. */
interface Aba<T> {
  nome: string;
  /** o nome do ícone do app (`Icone`) */
  icone: 'atracao' | 'paginas' | 'historico' | 'colunas' | 'ajustes';
  /** onde a busca procura */
  textos: (item: T) => string[];
  /** a ordem da fila */
  ordem: (a: T, b: T) => number;
}

/** Uma lista do que falta resolver. */
export interface ListaAResolver<T> extends Aba<T> {
  /** o que o fim da lista diz quando ela está desligada no servidor */
  desligada: string;
  /** a praça do item; sem ela, a praça escolhida não vale para a lista */
  praca?: (item: T) => string;
  /** o que a lista conta, nas portas (#595: "1 caso", "3 casos" no bloco Pendências do Hoje) */
  unidade: { um: string; varios: string };
  /** o nome do item nas portas */
  titulo: (item: T) => string;
  /** o título do item é uma claquete: as portas o mostram como claquete */
  claquetes?: true;
  /** o item sem o que foi apagado agora nesta janela (sai antes de o servidor responder); null: saiu da lista */
  semApagadas?: (item: T, apagadas: ReadonlySet<string>) => T | null;
  /** a lista que filtra pelo que falta em cada item */
  faltas?: FaltasDaLista<T>;
}

/** Uma pílula de filtro de uma lista: só o que falta. */
export interface FiltroDaLista {
  id: string;
  nome: string;
}

/** O que falta em cada item de uma lista: as pílulas, as faltas do item e o item sem as já resolvidas. */
export interface FaltasDaLista<T> {
  /** na ordem das pílulas */
  filtros: readonly FiltroDaLista[];
  /** as faltas do item (os ids dos `filtros`) */
  de: (item: T) => readonly string[];
  /** o item sem as faltas que `resolvida` diz que já foram resolvidas */
  sem: (item: T, resolvida: (falta: string) => boolean) => T;
}

/** A falta `campo` do item `id` resolvida nesta janela: o que vai no `resolvidas` do pedido. */
export const faltaResolvida = (id: string, campo: string) => `${id}\u0000${campo}`;

const quando = (iso: string | null | undefined) => (iso ? Date.parse(iso) : Infinity);
/** Quando o caso começou: a entrada do segundo card. */
const virouCaso = (c: CasoDasPendencias) => quando(c.cards[1]?.entrada);

/** A ordem da entrega: a mais antiga primeiro, e as sem data no fim; no empate, a claquete e o código do card (o id da
    Produção é aleatório: a ordem não muda de uma leitura para a outra). */
const pelaEntrega = (a: ProducaoDasPendencias, b: ProducaoDasPendencias) => quando(a.entrega) - quando(b.entrega) || a.claquete.localeCompare(b.claquete) || a.codigo.localeCompare(b.codigo) || a.id.localeCompare(b.id);

export const LISTAS_A_RESOLVER: { [K in IdDaListaAResolver]: ListaAResolver<ItemDa<K>> } = {
  atracoes: {
    nome: 'Atrações',
    icone: 'atracao',
    unidade: { um: 'atração', varios: 'atrações' },
    desligada: 'As Atrações estão desligadas: o servidor não leu o cadastro das atrações.',
    titulo: (a) => a.nome,
    textos: (a) => [a.nome, ...a.keys, ...a.claquetes],
    ordem: (a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.id.localeCompare(b.id),
    faltas: {
      filtros: [
        { id: 'keys', nome: 'sem keys' },
        { id: 'projeto', nome: 'sem projeto' },
        { id: 'output', nome: 'sem output' },
        { id: 'categoria', nome: 'sem categoria' },
      ],
      de: (a) => a.faltas.map((f) => f.campo),
      sem: (a, resolvida) => ({ ...a, faltas: a.faltas.filter((f) => !resolvida(f.campo)) }),
    },
  },
  producoes: {
    nome: 'Produções',
    icone: 'colunas',
    unidade: { um: 'Produção', varios: 'Produções' },
    claquetes: true,
    desligada: 'As Produções estão desligadas no servidor.',
    praca: (p) => p.praca,
    titulo: (p) => p.claquete,
    textos: (p) => [p.claquete, p.codigo],
    ordem: pelaEntrega,
    faltas: {
      filtros: CAMPOS_DA_PRODUCAO.map((c) => ({ id: c.id, nome: c.falta })),
      de: (p) => p.faltas,
      sem: (p, resolvida) => ({ ...p, faltas: p.faltas.filter((f) => !resolvida(f)) }),
    },
    // a apagada nesta janela sai
    semApagadas: (p, apagadas) => (apagadas.has(p.id) ? null : p),
  },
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
  manutencao: MANUTENCAO,
};

/** A aba dos Resolvidos, sempre a última: a tela não abre nela sozinha nem leva a ela no fim de outra. A aba conta só os
    passos que ainda se desfazem. */
export const RESOLVIDOS: Aba<PassoResolvido> & { vazio: string } = {
  nome: 'Resolvidos',
  icone: 'historico',
  vazio: 'Nada resolvido hoje ainda.',
  textos: (p) => [p.texto, ...p.itens.map((i) => i.rotulo)],
  // o passo mais novo primeiro
  ordem: (a, b) => b.em.localeCompare(a.em) || b.id.localeCompare(a.id),
};
const seDesfaz = (p: PassoResolvido) => p.itens.some((i) => !i.naoDesfaz);

/** As listas a resolver, na ordem das abas (os Resolvidos vêm depois delas). */
export const ORDEM_DAS_LISTAS: readonly IdDaListaAResolver[] = ['atracoes', 'producoes', 'duplicadas', 'manutencao'];

/** O endereço da aba (`#/pendencias/<aba>`) é uma lista ou os Resolvidos. */
export const ehAbaDasPendencias = (aba: string): aba is IdDaLista => aba === 'resolvidos' || (ORDEM_DAS_LISTAS as readonly string[]).includes(aba);

export interface ContagemDaLista<K extends IdDaLista = IdDaLista> {
  id: K;
  nome: string;
  icone: Aba<unknown>['icone'];
  /** os itens na praça escolhida (a busca não muda o número); nos Resolvidos, os passos que ainda se desfazem */
  total: number;
  /** a praça escolhida vale para a lista */
  comPraca: boolean;
  desligada: boolean;
}

export interface Pendencias {
  /** as listas a resolver, na ordem */
  listas: ContagemDaLista<IdDaListaAResolver>[];
  /** a aba dos Resolvidos, depois das listas */
  resolvidos: ContagemDaLista<'resolvidos'>;
  /** os itens de cada aba na praça escolhida e com a busca, na ordem da fila */
  itens: ItensDasPendencias;
  /** com a praça escolhida, se a lista tem itens nas outras (o "Ver todas as praças" do fim da lista) */
  noutrasPracas: Record<IdDaListaAResolver, boolean>;
  /** as pílulas de cada lista: as faltas que têm itens na praça escolhida, na ordem */
  pilulas: Record<IdDaListaAResolver, FiltroDaLista[]>;
  /** as claquetes que se repetem nas Produções, na lista inteira (todas as praças, sem a busca): as mesmas do servidor */
  repetidas: ReadonlySet<string>;
}

interface Pedido {
  /** a praça escolhida (nula: todas) */
  praca?: string | null;
  busca?: string;
  /** as Produções apagadas agora nesta janela */
  apagadas?: ReadonlySet<string>;
  /** as faltas resolvidas agora nesta janela (`faltaResolvida`), antes de o servidor responder */
  resolvidas?: ReadonlySet<string>;
  /** a pílula ligada (o id da falta): vale para a lista que filtra por ela */
  filtro?: string | null;
}

const comparavel = (t: string) => semAcento(t).toLowerCase().replace(/\s+/g, ' ').trim();
const naBusca = <T>(aba: Aba<T>, itens: T[], busca: string) => {
  const termo = comparavel(busca);
  return termo ? itens.filter((i) => aba.textos(i).some((t) => comparavel(t).includes(termo))) : itens;
};

/** O item sem o que saiu agora nesta janela (apagado, ou com todas as faltas resolvidas); null: saiu da lista. */
function semOQueSaiu<T extends { id: string }>(l: ListaAResolver<T>, item: T, { apagadas, resolvidas }: Pedido): T | null {
  const vivo = l.semApagadas && apagadas?.size ? l.semApagadas(item, apagadas) : item;
  const f = l.faltas;
  if (!vivo || !f || !resolvidas?.size) return vivo;
  const resto = f.sem(vivo, (falta) => resolvidas.has(faltaResolvida(vivo.id, falta)));
  return f.de(resto).length ? resto : null;
}

function daLista<K extends IdDaListaAResolver>(id: K, todos: readonly ItemDa<K>[], pedido: Pedido) {
  const { praca = null, busca = '', filtro = null } = pedido;
  const l: ListaAResolver<ItemDa<K>> = LISTAS_A_RESOLVER[id];
  const vivos = [...todos].sort(l.ordem).flatMap((i) => semOQueSaiu(l, i, pedido) ?? []);
  const pracaDe = l.praca;
  const naPraca = vivos.filter((i) => !praca || !pracaDe || pracaDe(i) === praca);
  const f = l.faltas;
  const pilulas = f ? f.filtros.filter((x) => naPraca.some((i) => f.de(i).includes(x.id))) : [];
  const noFiltro = f && filtro && f.filtros.some((x) => x.id === filtro) ? naPraca.filter((i) => f.de(i).includes(filtro)) : naPraca;
  return { total: naPraca.length, itens: naBusca(l, noFiltro, busca), noutrasPracas: !!praca && !!pracaDe && vivos.some((i) => pracaDe(i) !== praca), pilulas };
}

/** As Pendências na praça escolhida e com a busca, que procura sem acento nem caixa nos textos de cada lista. */
export function pendencias(entrada: EntradaDasPendencias, pedido: Pedido = {}): Pendencias {
  const passos = [...entrada.itens.resolvidos].sort(RESOLVIDOS.ordem);
  const da = <K extends IdDaListaAResolver>(id: K) => daLista(id, entrada.itens[id], pedido);
  const l = { atracoes: da('atracoes'), producoes: da('producoes'), duplicadas: da('duplicadas'), manutencao: da('manutencao') };
  const itens: ItensDasPendencias = { atracoes: l.atracoes.itens, producoes: l.producoes.itens, duplicadas: l.duplicadas.itens, manutencao: l.manutencao.itens, resolvidos: naBusca(RESOLVIDOS, passos, pedido.busca ?? '') };
  const porLista = <T>(f: (x: (typeof l)[IdDaListaAResolver]) => T): Record<IdDaListaAResolver, T> => ({ atracoes: f(l.atracoes), producoes: f(l.producoes), duplicadas: f(l.duplicadas), manutencao: f(l.manutencao) });
  const listas = ORDEM_DAS_LISTAS.map((id): ContagemDaLista<IdDaListaAResolver> => {
    const { nome, icone, praca } = LISTAS_A_RESOLVER[id];
    return { id, nome, icone, total: l[id].total, comPraca: !!praca, desligada: entrada.desligadas.includes(id) };
  });
  const resolvidos: ContagemDaLista<'resolvidos'> = { id: 'resolvidos', nome: RESOLVIDOS.nome, icone: RESOLVIDOS.icone, total: passos.filter(seDesfaz).length, comPraca: false, desligada: false };
  return { listas, resolvidos, itens, noutrasPracas: porLista((x) => x.noutrasPracas), pilulas: porLista((x) => x.pilulas), repetidas: claquetesRepetidas(entrada.itens.producoes) };
}

/** As claquetes que se repetem entre os itens: a tela mostra o código do card ao lado delas (#597). O servidor conta
    sobre a mesma lista, a frase do passo também leva o código. */
export function claquetesRepetidas(itens: readonly { claquete: string }[]): ReadonlySet<string> {
  const vistas = new Set<string>();
  const repetidas = new Set<string>();
  for (const { claquete } of itens) (vistas.has(claquete) ? repetidas : vistas).add(claquete);
  return repetidas;
}

/** Os vizinhos do item que sai, para onde vai o foco: os que vêm depois dele e os de antes, do mais perto ao mais longe. */
export function vizinhosDe(ids: readonly string[], id: string): { depois: string[]; antes: string[] } {
  const n = ids.indexOf(id);
  return n < 0 ? { depois: [...ids], antes: [] } : { depois: ids.slice(n + 1), antes: ids.slice(0, n).reverse() };
}

/** Uma lista com itens, como as portas da tela a mostram. */
export interface ListaComPendencias {
  id: IdDaListaAResolver;
  nome: string;
  total: number;
  unidade: ListaAResolver<unknown>['unidade'];
  /** os títulos dos itens, na ordem da fila */
  nomes: string[];
  /** os títulos são claquetes */
  claquetes: boolean;
}

const titulosDa = <K extends IdDaListaAResolver>(id: K, itens: readonly ItemDa<K>[]) => itens.map((i) => LISTAS_A_RESOLVER[id].titulo(i));

/** As portas da tela (#595: o bloco Pendências do Hoje e a bolinha da Configuração): uma linha por lista com itens, em
    todas as praças, contada como a tela conta. */
export function listasComPendencias(entrada: EntradaDasPendencias): ListaComPendencias[] {
  const { listas, itens } = pendencias(entrada);
  return listas
    .filter((l) => l.total > 0)
    .map(({ id, nome, total }) => {
      const { unidade, claquetes } = LISTAS_A_RESOLVER[id];
      return { id, nome, total, unidade, nomes: titulosDa(id, itens[id]), claquetes: !!claquetes };
    });
}

/** Quantos itens as portas contam: a soma das listas com o que resolver (a bolinha da Configuração). */
export const quantasPendencias = (listas: readonly ListaComPendencias[]) => listas.reduce((soma, l) => soma + l.total, 0);

/** Quem vê as Pendências e as portas delas (#594, #595), a mesma regra no servidor e no navegador: só o Administrador
    agindo como ele mesmo (no "ver como", o papel visto não vê) e ninguém na demonstração, que não tem as listas (#583:
    sem o Teable, não há Duplicadas). */
export const veAsPendencias = ({ administradorDeVerdade, demonstracao }: { administradorDeVerdade: boolean; demonstracao: boolean }) => administradorDeVerdade && !demonstracao;

/** A aba em que a tela abre: a pedida (o endereço), se existe; senão a primeira lista com o que resolver; sem nada, a
    primeira. Os Resolvidos só abrem pedidos. */
export function abaInicial(listas: readonly ContagemDaLista<IdDaListaAResolver>[], pedida?: string | null): IdDaLista {
  if (pedida === 'resolvidos') return pedida;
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
