/* O quadro das Produções (#520, spec #519): os conjuntos da opção escolhida nas COLUNAS, da esquerda para a direita, cada
   um com as colunas dele. Trello: um conjunto por praça, nas três etapas (Entrada, Produzindo, Entregue), e os Filmes
   numa coluna só. PROMeiro: a Filmes e as Praças (todas as outras juntas, com a etiqueta da praça no card), cada uma
   com as etapas automáticas: inteira enquanto todos os cards estão na Entrada, nas três etapas com algum adiante.
   Aqui fica o que é puro: os conjuntos, as colunas que aparecem, a ordem livre dos cards (e a ordem pela data, que
   reordena uma vez), os subgrupos (o dia e o status), as regras do arrasto e as preferências da pessoa (a opção, o
   subgrupo, a ordem dos conjuntos, as etapas automáticas desligadas e a ordem dos cards). A tela só desenha. */
import { ARRASTA_PARA, ROTULO_DA_COLUNA, diaDoPrazo, type BlocoDaPraca, type CardDaProducao, type ColunaDoBloco } from './producoesPorPraca.ts';

export const OPCOES_DAS_COLUNAS = ['trello', 'promeiro'] as const;
export type OpcaoDasColunas = (typeof OPCOES_DAS_COLUNAS)[number];
export const SUBGRUPOS = ['dia', 'status'] as const;
/** O que divide os cards dentro da coluna; null: nada, a coluna numa lista só, na ordem livre. */
export type Subgrupo = (typeof SUBGRUPOS)[number] | null;
/** separadas: as três colunas das etapas, sempre; automatica: inteira com tudo na Entrada, nas três com algum adiante;
    juntas: uma coluna só (os Filmes no Trello). */
export type EtapasDoConjunto = 'separadas' | 'automatica' | 'juntas';
export type Sentido = 'cresc' | 'decresc';

export interface ConjuntoDoQuadro {
  id: string;
  nome: string;
  /** as siglas dos blocos (as praças) que entram nele */
  blocos: string[];
  etapas: EtapasDoConjunto;
  /** o conjunto dos filmes (o ícone de filme, as sessões no filtro, a data da exibição) */
  filmes: boolean;
}

/** Os conjuntos da opção, da esquerda para a direita (antes da ordem da pessoa). `filmes`: a sigla da praça dos
    filmes (a marcada na Configuração), null sem ela. */
export function conjuntosDaOpcao(opcao: OpcaoDasColunas, blocos: readonly Pick<BlocoDaPraca, 'praca' | 'nome'>[], filmes: string | null): ConjuntoDoQuadro[] {
  if (opcao === 'trello') return blocos.map((b) => ({ id: `trello:${b.praca}`, nome: b.nome, blocos: [b.praca], etapas: b.praca === filmes ? 'juntas' : 'separadas', filmes: b.praca === filmes }));
  const doFilme = blocos.find((b) => b.praca === filmes);
  const outros = blocos.filter((b) => b.praca !== filmes).map((b) => b.praca);
  return [
    ...(doFilme ? [{ id: 'promeiro:filmes', nome: 'Filmes', blocos: [doFilme.praca], etapas: 'automatica' as const, filmes: true }] : []),
    { id: 'promeiro:pracas', nome: 'Praças', blocos: outros, etapas: 'automatica', filmes: false },
  ];
}

/** Uma coluna do conjunto: a de uma etapa, a inteira (a automática com tudo na Entrada, ou desligada; vale como a
    Entrada, com a chave dela) ou a dos filmes (os Filmes no Trello). */
export interface ColunaDoQuadro {
  id: ColunaDoBloco | 'filmes';
  /** a etapa para onde o card solto vai (null na coluna dos filmes, que não muda a etapa) */
  etapa: ColunaDoBloco | null;
  inteira: boolean;
  cards: CardDaProducao[];
}

const ETAPAS: readonly ColunaDoBloco[] = ['entrada', 'produzindo', 'entregue'];

/** As colunas à vista de um conjunto. A coluna sem card não aparece; as etapas da praça separada (e da automática
    separada) aparecem sempre, vazias também, para receber o card arrastado. `noAr`: um card deste conjunto está no
    ar, e a automática abre as três etapas para ele poder ir adiante. */
export function colunasDoConjunto(j: ConjuntoDoQuadro, cards: readonly CardDaProducao[], { semSeparar = false, noAr = false }: { semSeparar?: boolean; noAr?: boolean } = {}): ColunaDoQuadro[] {
  const lista = [...cards];
  if (j.etapas === 'juntas') return lista.length ? [{ id: 'filmes', etapa: null, inteira: false, cards: lista }] : [];
  const tresEtapas = () => ETAPAS.map((e) => ({ id: e, etapa: e, inteira: false, cards: lista.filter((c) => c.etapa === e) }));
  if (j.etapas === 'separadas') return tresEtapas();
  const inteira = semSeparar || (!noAr && lista.every((c) => c.etapa === 'entrada'));
  if (!inteira) return tresEtapas();
  return lista.length ? [{ id: 'entrada', etapa: 'entrada', inteira: true, cards: lista }] : [];
}

/* ---------- a ordem dos cards ---------- */

/** A ordem de uma coluna: sempre livre, a que a pessoa deixou movendo os cards. O "ordenar pela data" do menu ⋮ não é
    um modo: põe os cards na ordem da data uma vez (`livre`) e guarda o sentido (o dos dias, no subgrupo do dia). */
export interface OrdemDaColuna {
  livre?: string[];
  sentido?: Sentido;
}

/** O instante de cada card na coluna dele: a Entrada pela entrada, a Produzindo pelo prazo (sem ele, a exibição), a
    Entregue pela entrega; o card de filme, pela exibição. */
export function dataDoCard(c: CardDaProducao): string | null {
  if (c.daPrevia || (c.filme && c.etapa !== 'entregue')) return c.exibe ? `${c.exibe}T12:00:00-03:00` : null;
  if (c.etapa === 'entrada') return c.entradaEm ?? (c.exibe ? `${c.exibe}T12:00:00-03:00` : null);
  if (c.etapa === 'produzindo') return c.prazo ?? (c.exibe ? `${c.exibe}T12:00:00-03:00` : null);
  return c.entregaEm;
}
const SO_O_DIA = /^\d{4}-\d{2}-\d{2}$/;
const instante = (iso: string) => Date.parse(SO_O_DIA.test(iso) ? `${iso}T12:00:00-03:00` : iso);

/** Os cards na ordem da data. O decrescente vai do mais perto de hoje ao mais longe, dos dois lados (o que entrou por
    último primeiro; o prazo mais perto primeiro); o crescente, o contrário. Sem data, sempre no fim. */
export function naOrdemDaData(cards: readonly CardDaProducao[], sentido: Sentido | undefined, hoje: string): CardDaProducao[] {
  const agora = Date.parse(`${hoje}T23:59:59-03:00`);
  const perto = (c: CardDaProducao) => {
    const d = dataDoCard(c);
    if (!d) return null;
    const t = instante(d);
    return t <= agora ? t : 2 * agora - t;
  };
  return [...cards].sort((a, b) => {
    const x = perto(a);
    const y = perto(b);
    if (x === null || y === null) return x === null ? (y === null ? 0 : 1) : -1;
    return sentido === 'cresc' ? x - y : y - x;
  });
}

/** Os cards na ordem livre da coluna: os que ela ainda não tem (o novo, o que chegou de outra coluna) no topo, na
    ordem da data; os outros, na ordem que a pessoa deixou. */
export function naOrdemLivre(cards: readonly CardDaProducao[], ordem: OrdemDaColuna, hoje: string): CardDaProducao[] {
  const pelaData = naOrdemDaData(cards, ordem.sentido, hoje);
  if (!ordem.livre) return pelaData;
  const pos = new Map(ordem.livre.map((id, i) => [id, i]));
  return [...pelaData.filter((c) => !pos.has(c.id)), ...cards.filter((c) => pos.has(c.id)).sort((a, b) => pos.get(a.id)! - pos.get(b.id)!)];
}

/** O "ordenar pela data" do menu ⋮: a ordem da data, uma vez, e a ordem continua livre. */
export const ordenarPelaData = (cards: readonly CardDaProducao[], sentido: Sentido, hoje: string): OrdemDaColuna => ({ sentido, livre: naOrdemDaData(cards, sentido, hoje).map((c) => c.id) });

/** A ordem nova da coluna com o card posto antes de `antes` (null: no fim). */
export function comOCardAntes(ids: readonly string[], id: string, antes: string | null): string[] {
  const sem = ids.filter((x) => x !== id);
  const i = antes === null ? sem.length : sem.indexOf(antes);
  return [...sem.slice(0, i < 0 ? sem.length : i), id, ...sem.slice(i < 0 ? sem.length : i)];
}

/* ---------- os subgrupos ---------- */

export interface SubgrupoNaColuna {
  id: string;
  nome: string;
  /** o dia (AAAA-MM-DD) do subgrupo do dia; null no "sem data" e no status */
  dia: string | null;
  cards: CardDaProducao[];
}

/** O subgrupo do dia: os cards de cada dia (o da data do card), os dias na ordem do sentido e, em cada dia, a ordem
    livre da coluna. Sem a data, na Entrada e no Entregue o card é de hoje (o que acabou de chegar, como nas divisórias
    de antes, `diaNaColuna`); em Produzindo e no filme, o "sem data". */
export function porDia(cards: readonly CardDaProducao[], ordem: OrdemDaColuna, hoje: string): SubgrupoNaColuna[] {
  const dias = new Map<string | null, CardDaProducao[]>();
  for (const c of naOrdemDaData(cards, ordem.sentido, hoje)) {
    const d = dataDoCard(c);
    const semData = c.etapa === 'produzindo' || c.daPrevia || (c.filme && c.etapa !== 'entregue');
    const dia = d ? diaDoPrazo(d) : semData ? null : hoje;
    dias.set(dia, [...(dias.get(dia) ?? []), c]);
  }
  return [...dias.entries()].map(([dia, lista]) => ({ id: dia ?? 'sem-data', nome: dia ?? 'sem data', dia, cards: naOrdemLivre(lista, ordem, hoje) }));
}

export const SEM_STATUS = 'Sem status';
/** O subgrupo do status: as etiquetas da arte pelo nome, o "Sem status" no fim; o card com duas fica nas duas. */
export function porStatus(cards: readonly CardDaProducao[], ordem: OrdemDaColuna, hoje: string): SubgrupoNaColuna[] {
  const lista = naOrdemLivre(cards, ordem, hoje);
  const doCard = (c: CardDaProducao) => (c.etiquetas?.length ? c.etiquetas.map((e) => e.nome) : [SEM_STATUS]);
  const nomes = [...new Set(lista.flatMap(doCard))].sort((a, b) => Number(a === SEM_STATUS) - Number(b === SEM_STATUS) || a.localeCompare(b, 'pt-BR'));
  return nomes.map((nome) => ({ id: `status:${nome}`, nome, dia: null, cards: lista.filter((c) => doCard(c).includes(nome)) }));
}

/* ---------- o arrasto ---------- */

export interface LugarNoQuadro {
  conjunto: ConjuntoDoQuadro;
  /** o id da coluna (a etapa, ou "filmes") */
  coluna: string;
}
/** O que o arrasto faz: nada (a mesma coluna), a recusa com o porquê, ou a etapa nova (com as artes pendentes
    marcadas quando o card vai direto da Entrada para a Entregue). */
export type ResultadoDoArrasto = { nada: true } | { recusa: string } | { etapa: ColunaDoBloco; marcarArtes: boolean };

const listaEscrita = (l: readonly string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ou ${l[l.length - 1]}`);

/** As regras do arrasto: o card só muda de etapa dentro do conjunto dele (a praça muda no card aberto), pelo
    ARRASTA_PARA das Produções. Direto da Entrada para a Entregue, as artes pendentes ficam feitas (decisão do usuário,
    09/12/2026); com todas feitas, só muda de coluna. */
export function avaliarArrasto(c: CardDaProducao, de: LugarNoQuadro, para: LugarNoQuadro): ResultadoDoArrasto {
  if (de.conjunto.id !== para.conjunto.id) {
    if (de.conjunto.filmes) return { recusa: 'O card de filme fica na coluna Filmes: só muda de etapa dentro dela.' };
    return { recusa: `O card é da praça ${c.praca || 'dele'}: só muda de etapa dentro dela. A praça muda no card aberto.` };
  }
  const etapa = para.coluna === 'filmes' ? c.etapa : (para.coluna as ColunaDoBloco);
  if (etapa === c.etapa) return { nada: true };
  if (!ARRASTA_PARA[c.etapa].includes(etapa)) {
    const destinos = ARRASTA_PARA[c.etapa].map((e) => `a ${ROTULO_DA_COLUNA[e]}`);
    return { recusa: `Da ${ROTULO_DA_COLUNA[c.etapa]}, o card só ${destinos.length === 1 ? 'volta' : 'vai'} para ${listaEscrita(destinos)}.` };
  }
  const total = c.artes.aProduzir ?? 0;
  return { etapa, marcarArtes: c.etapa === 'entrada' && etapa === 'entregue' && c.artes.entregues < total };
}

/* ---------- a ordem dos conjuntos ---------- */

/** Os ids na ordem guardada; os que ela não tem vão depois, na ordem de sempre. */
export function naOrdemDosConjuntos(todos: readonly string[], ordem: readonly string[] = []): string[] {
  const lugar = (id: string) => (ordem.includes(id) ? ordem.indexOf(id) : Infinity);
  return todos.map((id, i) => ({ id, i })).sort((a, b) => lugar(a.id) - lugar(b.id) || a.i - b.i).map((x) => x.id);
}

/** A ordem nova de todos, com os à vista na ordem pedida e os escondidos (um filtro) onde estavam. */
export function mudarAOrdemDosConjuntos(todos: readonly string[], vistos: readonly string[]): string[] {
  const fila = [...vistos];
  return todos.map((id) => (vistos.includes(id) ? fila.shift()! : id));
}

/* ---------- os associados ---------- */

export type CardComAssociados = CardDaProducao & { associados?: CardDaProducao[] };

/** Lado a lado, o card associado vai embaixo do primeiro (o bloco que se move junto), quando os dois estão na mesma
    lista; separados, cada um sozinho. */
export function emBlocosDosAssociados(cards: readonly CardDaProducao[], ladoALado: boolean): CardComAssociados[] {
  if (!ladoALado) return [...cards];
  const ids = new Set(cards.map((c) => c.id));
  const doBloco = (c: CardDaProducao) => !!c.associadoA && c.associadoA !== c.id && ids.has(c.associadoA);
  const junto = new Map<string, CardDaProducao[]>();
  for (const c of cards) if (doBloco(c)) junto.set(c.associadoA!, [...(junto.get(c.associadoA!) ?? []), c]);
  return cards.filter((c) => !doBloco(c)).map((c) => (junto.has(c.id) ? { ...c, associados: junto.get(c.id) } : c));
}

/* ---------- as preferências da pessoa ---------- */

/** A chave das preferências (no SQLite, pela rota de quem está logado) com a escolha do quadro. */
export const CHAVE_DO_QUADRO = 'producoes.quadro';
export interface EscolhaDoQuadro {
  colunas: OpcaoDasColunas;
  subgrupo: Subgrupo;
  /** a ordem dos conjuntos mudada pela alça, por opção */
  ordem: Partial<Record<OpcaoDasColunas, string[]>>;
  /** os conjuntos com o "Separar em etapas automaticamente" desligado */
  semSeparar: string[];
}
export const QUADRO_DE_FABRICA: EscolhaDoQuadro = Object.freeze({ colunas: 'promeiro', subgrupo: 'dia', ordem: {}, semSeparar: [] }) as EscolhaDoQuadro;

const listaDeTextos = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 500 && v.every((x) => typeof x === 'string' && x.length <= 200);
const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function recusaDoQuadro(v: unknown): string {
  const erro = 'Quadro das Produções inválido: mande { colunas: trello | promeiro, subgrupo: dia | status | null, ordem: { trello?, promeiro? }, semSeparar: [] }.';
  if (!objeto(v)) return erro;
  if (!OPCOES_DAS_COLUNAS.includes(v.colunas as OpcaoDasColunas)) return erro;
  if (v.subgrupo !== null && !SUBGRUPOS.includes(v.subgrupo as 'dia')) return erro;
  if (!objeto(v.ordem) || !Object.entries(v.ordem).every(([k, l]) => OPCOES_DAS_COLUNAS.includes(k as OpcaoDasColunas) && listaDeTextos(l))) return erro;
  if (!listaDeTextos(v.semSeparar)) return erro;
  return '';
}
export const quadroDe = (preferencias: Record<string, unknown> | undefined): EscolhaDoQuadro => {
  const v = preferencias?.[CHAVE_DO_QUADRO];
  return recusaDoQuadro(v) ? QUADRO_DE_FABRICA : (v as EscolhaDoQuadro);
};

/** A chave da ordem livre dos cards de cada coluna ("conjunto/coluna"), por pessoa. */
export const CHAVE_DA_ORDEM_DOS_CARDS = 'producoes.ordemDosCards';
export type OrdemDosCards = Record<string, OrdemDaColuna>;
export function recusaDaOrdemDosCards(v: unknown): string {
  const erro = 'Ordem dos cards inválida: mande, para cada coluna, { livre: [ids], sentido: cresc | decresc }.';
  if (!objeto(v) || Object.keys(v).length > 200) return erro;
  for (const o of Object.values(v)) {
    if (!objeto(o)) return erro;
    if (o.livre !== undefined && !listaDeTextos(o.livre)) return erro;
    if (o.sentido !== undefined && o.sentido !== 'cresc' && o.sentido !== 'decresc') return erro;
  }
  return '';
}
export const ordemDosCardsDe = (preferencias: Record<string, unknown> | undefined): OrdemDosCards => {
  const v = preferencias?.[CHAVE_DA_ORDEM_DOS_CARDS];
  return v === undefined || recusaDaOrdemDosCards(v) ? {} : (v as OrdemDosCards);
};
/** O que se guarda: só os cards que ainda estão no quadro (a lista não cresce sem fim); a coluna sem nada sai. */
export function podarAOrdemDosCards(o: OrdemDosCards, noQuadro: ReadonlySet<string>): OrdemDosCards {
  const r: OrdemDosCards = {};
  for (const [k, v] of Object.entries(o)) {
    const livre = v.livre?.filter((id) => noQuadro.has(id));
    if (!livre?.length && !v.sentido) continue;
    r[k] = { ...(livre?.length ? { livre } : {}), ...(v.sentido ? { sentido: v.sentido } : {}) };
  }
  return r;
}
