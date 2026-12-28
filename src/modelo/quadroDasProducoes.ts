/* O quadro das Produções (#520, spec #519): os conjuntos das colunas, da esquerda para a direita, cada um com as
   colunas dele: a Filmes e as Praças (todas as outras juntas, com a etiqueta da praça no card), cada uma com as etapas
   automáticas: inteira enquanto todos os cards estão na Entrada, nas três etapas com algum adiante. O layout por
   praça, uma coluna do Trello em cada, saiu (decisão do usuário, 11/12/2026): o quadro é sempre este.
   Aqui fica o que é puro: os conjuntos, as colunas que aparecem, a ordem livre dos cards (e a ordem pela data, que
   reordena uma vez), os subgrupos (o dia, o status, a etapa e a atração), as regras do arrasto e as preferências da pessoa (o
   subgrupo de cada coluna, a ordem dos conjuntos, as etapas automáticas desligadas e a ordem dos cards). A tela só
   desenha. */
import { nomeComparavel } from './ligarPeloNome.ts';
import { ARRASTA_PARA, ROTULO_DA_COLUNA, diaDoPrazo, ordemDosCards, passouDaSemana, type BlocoDaPraca, type CardDaProducao, type ColunaDoBloco } from './producoesPorPraca.ts';
import { ehCardDeFilme } from './filmeNoCard.ts';

/** Os subgrupos de antes do menu da coluna, os do quadro todo (o padrão das colunas). */
export const SUBGRUPOS = ['dia', 'status'] as const;
/** Os subgrupos do menu ⋮ da coluna: a Etapa só com o "Separar em etapas automaticamente" desligado. */
export const SUBGRUPOS_DA_COLUNA = ['dia', 'status', 'etapa', 'atracao'] as const;
/** O que divide os cards dentro da coluna; null: nada, a coluna numa lista só, na ordem livre. */
export type Subgrupo = (typeof SUBGRUPOS_DA_COLUNA)[number] | null;
export type SubgrupoPadrao = (typeof SUBGRUPOS)[number] | null;
export type Sentido = 'cresc' | 'decresc';

export interface ConjuntoDoQuadro {
  id: string;
  nome: string;
  /** as siglas dos blocos (as praças) que entram nele */
  blocos: string[];
  /** o conjunto dos filmes (o ícone de filme, as sessões no filtro, a data da exibição) */
  filmes: boolean;
}

/** Os conjuntos do quadro, da esquerda para a direita (antes da ordem da pessoa). `filmes`: a sigla da praça dos
    filmes (a marcada na Configuração), null sem ela. */
export function conjuntosDoQuadro(blocos: readonly Pick<BlocoDaPraca, 'praca' | 'nome'>[], filmes: string | null): ConjuntoDoQuadro[] {
  const doFilme = blocos.find((b) => b.praca === filmes);
  const outros = blocos.filter((b) => b.praca !== filmes).map((b) => b.praca);
  return [
    ...(doFilme ? [{ id: 'promeiro:filmes', nome: 'Filmes', blocos: [doFilme.praca], filmes: true }] : []),
    { id: 'promeiro:pracas', nome: 'Praças', blocos: outros, filmes: false },
  ];
}

/** Uma coluna do conjunto: a de uma etapa, ou a inteira (a automática com tudo na Entrada, ou desligada; vale como a
    Entrada, com a chave dela). */
export interface ColunaDoQuadro {
  id: ColunaDoBloco;
  /** a etapa para onde o card solto vai */
  etapa: ColunaDoBloco;
  inteira: boolean;
  cards: CardDaProducao[];
}

const ETAPAS: readonly ColunaDoBloco[] = ['entrada', 'produzindo', 'entregue'];

/** As colunas à vista de um conjunto: a inteira enquanto todos os cards estão na Entrada (ou com o "Separar em etapas"
    desligado), as três etapas com algum adiante; a sem card não aparece. `noAr`: um card deste conjunto está no ar, e
    as três etapas se abrem para ele poder ir adiante. */
export function colunasDoConjunto(cards: readonly CardDaProducao[], { semSeparar = false, noAr = false }: { semSeparar?: boolean; noAr?: boolean } = {}): ColunaDoQuadro[] {
  const lista = [...cards];
  const inteira = semSeparar || (!noAr && lista.every((c) => c.etapa === 'entrada'));
  if (!inteira) return ETAPAS.map((e) => ({ id: e, etapa: e, inteira: false, cards: lista.filter((c) => c.etapa === e) }));
  return lista.length ? [{ id: 'entrada', etapa: 'entrada', inteira: true, cards: lista }] : [];
}

/** Se a coluna leva o nome da etapa (com a bolinha dela) ou o do conjunto. A inteira leva o do conjunto ("Praças");
    A-S5 (#629): na busca, a inteira com tudo na Entrada leva o da etapa, para o achado dizer onde está. */
export const comONomeDaEtapa = (col: ColunaDoQuadro, buscando: boolean): boolean => !col.inteira || (buscando && col.cards.every((c) => c.etapa === 'entrada'));

/* ---------- a ordem dos cards ---------- */

/** A ordem de uma coluna: sempre livre, a que a pessoa deixou movendo os cards. O "ordenar pela data" do menu ⋮ não é
    um modo: põe os cards na ordem da data uma vez (`livre`) e guarda o sentido (o dos dias, no subgrupo do dia). */
export interface OrdemDaColuna {
  livre?: string[];
  sentido?: Sentido;
  /** a ordem pela data de verdade, a mais antiga primeiro: os dias vencidos, hoje, amanhã e os seguintes (não se guarda:
      vem da coluna) */
  vencidosNaFrente?: boolean;
}

/** O instante de cada card na coluna dele: a Entrada pela entrada, a Produzindo pelo prazo (sem ele, a exibição), a
    Entregue pela entrega; o card de filme, pela exibição. */
export function dataDoCard(c: CardDaProducao): string | null {
  if (ehCardDeFilme(c)) return c.exibe ? `${c.exibe}T12:00:00-03:00` : null;
  if (c.etapa === 'entrada') return c.entradaEm ?? (c.exibe ? `${c.exibe}T12:00:00-03:00` : null);
  if (c.etapa === 'produzindo') return c.prazo ?? (c.exibe ? `${c.exibe}T12:00:00-03:00` : null);
  return c.entregaEm;
}
const SO_O_DIA = /^\d{4}-\d{2}-\d{2}$/;
const instante = (iso: string) => Date.parse(SO_O_DIA.test(iso) ? `${iso}T12:00:00-03:00` : iso);

/** Os cards na ordem da data. O decrescente vai do mais perto de hoje ao mais longe, dos dois lados (o que entrou por
    último primeiro; o prazo mais perto primeiro); o crescente, o contrário. Sem data, sempre no fim. Na mesma data, a
    ordem dos cards (`ordemDosCards`), e não a da lista que chegou: a vaga de chegada do arrasto (o card posto no fim da
    lista) fica no lugar em que o card fica depois de largado. Com os `vencidosNaFrente`, o sentido é o do calendário: o
    crescente (o de quem não escolheu) começa na data mais antiga, e o decrescente, na mais longe. */
export function naOrdemDaData(cards: readonly CardDaProducao[], sentido: Sentido | undefined, hoje: string, vencidosNaFrente = false): CardDaProducao[] {
  const agora = Date.parse(`${hoje}T23:59:59-03:00`);
  const perto = (c: CardDaProducao) => {
    const d = dataDoCard(c);
    if (!d) return null;
    const t = instante(d);
    return vencidosNaFrente || t <= agora ? t : 2 * agora - t;
  };
  const crescente = vencidosNaFrente ? sentido !== 'decresc' : sentido === 'cresc';
  return [...cards].sort((a, b) => {
    const x = perto(a);
    const y = perto(b);
    if (x === null || y === null) return x === null ? (y === null ? ordemDosCards(a, b) : 1) : -1;
    return (crescente ? x - y : y - x) || ordemDosCards(a, b);
  });
}

/** Os cards na ordem livre da coluna: os que ela ainda não tem (o novo, o que chegou de outra coluna) no topo, na
    ordem da data; os outros, na ordem que a pessoa deixou. */
export function naOrdemLivre(cards: readonly CardDaProducao[], ordem: OrdemDaColuna, hoje: string): CardDaProducao[] {
  const pelaData = naOrdemDaData(cards, ordem.sentido, hoje, ordem.vencidosNaFrente);
  if (!ordem.livre) return pelaData;
  const pos = new Map(ordem.livre.map((id, i) => [id, i]));
  return [...pelaData.filter((c) => !pos.has(c.id)), ...cards.filter((c) => pos.has(c.id)).sort((a, b) => pos.get(a.id)! - pos.get(b.id)!)];
}

/** O "ordenar pela data" do menu ⋮: a ordem da data, uma vez, e a ordem continua livre. */
export const ordenarPelaData = (cards: readonly CardDaProducao[], sentido: Sentido, hoje: string, vencidosNaFrente = false): OrdemDaColuna => ({ sentido, livre: naOrdemDaData(cards, sentido, hoje, vencidosNaFrente).map((c) => c.id) });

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
  /** o dia (AAAA-MM-DD) do subgrupo do dia; null no "sem data" e nos outros subgrupos */
  dia: string | null;
  cards: CardDaProducao[];
  /** os dias dentro dos "dias anteriores" */
  dias?: SubgrupoNaColuna[];
}

/** O subgrupo do dia: os cards de cada dia (o da data do card), os dias na ordem do sentido e, em cada dia, a ordem
    livre da coluna. Sem a data, na Entrada e no Entregue o card é de hoje (o que acabou de chegar, como nas divisórias
    de antes, `diaNaColuna`); em Produzindo e no filme, o "sem data". */
export function porDia(cards: readonly CardDaProducao[], ordem: OrdemDaColuna, hoje: string): SubgrupoNaColuna[] {
  const dias = new Map<string | null, CardDaProducao[]>();
  for (const c of naOrdemDaData(cards, ordem.sentido, hoje, ordem.vencidosNaFrente)) {
    const d = dataDoCard(c);
    const semData = c.etapa === 'produzindo' || ehCardDeFilme(c);
    const dia = d ? diaDoPrazo(d) : semData ? null : hoje;
    dias.set(dia, [...(dias.get(dia) ?? []), c]);
  }
  return [...dias.entries()].map(([dia, lista]) => ({ id: dia ?? 'sem-data', nome: dia ?? 'sem data', dia, cards: naOrdemLivre(lista, ordem, hoje) }));
}

/** Os dias de mais de uma semana juntos num subgrupo só, os "dias anteriores", no lugar do primeiro deles. */
export function juntarOsAnteriores(dias: readonly SubgrupoNaColuna[], hoje: string): SubgrupoNaColuna[] {
  const antigo = (s: SubgrupoNaColuna) => passouDaSemana(s.dia, hoje);
  const antigos = dias.filter(antigo);
  if (!antigos.length) return [...dias];
  const juntos: SubgrupoNaColuna = { id: 'anteriores', nome: 'dias anteriores', dia: null, cards: antigos.flatMap((s) => s.cards), dias: antigos };
  return dias.flatMap((s) => (s === antigos[0] ? [juntos] : antigo(s) ? [] : [s]));
}

export const SEM_STATUS = 'Sem status';
/** O subgrupo do status: as etiquetas da arte pelo nome, o "Sem status" no fim; o card com duas fica nas duas. */
export function porStatus(cards: readonly CardDaProducao[], ordem: OrdemDaColuna, hoje: string): SubgrupoNaColuna[] {
  const lista = naOrdemLivre(cards, ordem, hoje);
  const doCard = (c: CardDaProducao) => (c.etiquetas?.length ? c.etiquetas.map((e) => e.nome) : [SEM_STATUS]);
  const nomes = [...new Set(lista.flatMap(doCard))].sort((a, b) => Number(a === SEM_STATUS) - Number(b === SEM_STATUS) || a.localeCompare(b, 'pt-BR'));
  return nomes.map((nome) => ({ id: `status:${nome}`, nome, dia: null, cards: lista.filter((c) => doCard(c).includes(nome)) }));
}

/** O subgrupo da etapa (com o automático desligado, a coluna inteira): Entrada, Produzindo e Entregue, nessa ordem,
    só as que têm card; em cada uma, a ordem livre da coluna. */
export function porEtapa(cards: readonly CardDaProducao[], ordem: OrdemDaColuna, hoje: string): SubgrupoNaColuna[] {
  const lista = naOrdemLivre(cards, ordem, hoje);
  return ETAPAS.map((e) => ({ id: `etapa:${e}`, nome: ROTULO_DA_COLUNA[e], dia: null, cards: lista.filter((c) => c.etapa === e) })).filter((s) => s.cards.length);
}

export const SEM_ATRACAO = 'Sem atração';
/** O subgrupo da atração: os grupos de A a Z, sem contar acento nem caixa (o sentido da data não os vira), o "Sem
    atração" no fim; em cada um, a ordem livre da coluna. O mesmo nome escrito de outro jeito cai no mesmo grupo (o
    `nomeComparavel`), com o nome como está no primeiro card. */
export function porAtracao(cards: readonly CardDaProducao[], ordem: OrdemDaColuna, hoje: string): SubgrupoNaColuna[] {
  const grupos = new Map<string, { nome: string; cards: CardDaProducao[] }>();
  for (const c of naOrdemLivre(cards, ordem, hoje)) {
    const chave = nomeComparavel(c.atracao);
    const grupo = grupos.get(chave);
    if (grupo) grupo.cards.push(c);
    else grupos.set(chave, { nome: chave ? c.atracao.trim() : SEM_ATRACAO, cards: [c] });
  }
  // a chave vazia (sem atração) no fim; uma atração chamada "Sem atração" tem a chave dela
  return [...grupos]
    .sort(([a, x], [b, y]) => Number(!a) - Number(!b) || x.nome.localeCompare(y.nome, 'pt-BR', { sensitivity: 'base' }))
    .map(([chave, g]) => ({ id: `atracao:${chave}`, dia: null, ...g }));
}

/** O nome da atração na tela: como o primeiro card a escreve, ou "Sem atração" (a chave vazia). */
export const nomeDaAtracao = (chave: string, cards: readonly CardDaProducao[]) => (chave ? (cards.find((c) => nomeComparavel(c.atracao) === chave)?.atracao.trim() ?? chave) : SEM_ATRACAO);

/** As atrações da coluna para o filtro, de A a Z: o id é a chave do `nomeComparavel`, como no subgrupo da atração
    (#643: "novela" e "Novela" são uma linha só); vazio, os cards sem atração. */
export function atracoesDaColuna(cards: readonly CardDaProducao[]): { id: string; nome: string; n: number }[] {
  const n = new Map<string, number>();
  for (const c of cards) n.set(nomeComparavel(c.atracao), (n.get(nomeComparavel(c.atracao)) ?? 0) + 1);
  return [...n].map(([id, x]) => ({ id, nome: nomeDaAtracao(id, cards), n: x })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Os cards da coluna que o filtro deixa à vista (as chaves marcadas; sem elas, todos). */
export const comAsAtracoes = (cards: readonly CardDaProducao[], marcadas?: readonly string[]) => (marcadas ? cards.filter((c) => marcadas.includes(nomeComparavel(c.atracao))) : [...cards]);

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
  const etapa = para.coluna as ColunaDoBloco;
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
  /** o subgrupo das colunas sem escolha própria: a escolha de antes, do quadro todo (de fábrica, o dia) */
  subgrupo: SubgrupoPadrao;
  /** o subgrupo escolhido no menu ⋮ de cada coluna, pela chave "conjunto/coluna" */
  subgrupos: Record<string, Subgrupo>;
  /** a ordem dos conjuntos mudada pela alça (a chave `promeiro` é a de antes, quando havia duas opções de colunas) */
  ordem: { promeiro?: string[] };
  /** os conjuntos com o "Separar em etapas automaticamente" desligado */
  semSeparar: string[];
}
export const QUADRO_DE_FABRICA: EscolhaDoQuadro = Object.freeze({ subgrupo: 'dia', subgrupos: {}, ordem: {}, semSeparar: [] }) as EscolhaDoQuadro;

const listaDeTextos = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 500 && v.every((x) => typeof x === 'string' && x.length <= 200);
const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function recusaDoQuadro(v: unknown): string {
  const erro = 'Quadro das Produções inválido: mande { subgrupo: dia | status | null, subgrupos?: { coluna: dia | status | etapa | atracao | null }, ordem: { promeiro? }, semSeparar: [] }.';
  if (!objeto(v)) return erro;
  if (v.subgrupo !== null && !SUBGRUPOS.includes(v.subgrupo as 'dia')) return erro;
  if (v.subgrupos !== undefined) {
    if (!objeto(v.subgrupos)) return erro;
    const colunas = Object.entries(v.subgrupos);
    if (colunas.length > 200 || !colunas.every(([k, s]) => k.length <= 200 && (s === null || SUBGRUPOS_DA_COLUNA.includes(s as 'dia')))) return erro;
  }
  if (!objeto(v.ordem) || !Object.entries(v.ordem).every(([, l]) => listaDeTextos(l))) return erro;
  if (!listaDeTextos(v.semSeparar)) return erro;
  return '';
}
export const quadroDe = (preferencias: Record<string, unknown> | undefined): EscolhaDoQuadro => {
  const v = preferencias?.[CHAVE_DO_QUADRO];
  if (recusaDoQuadro(v)) return QUADRO_DE_FABRICA;
  // quem guardou o layout "trello" (que saiu) vê o quadro de sempre: a escolha antiga das colunas e a ordem dela são ignoradas
  // o subgrupo de antes, do quadro todo, vale em toda coluna que ainda não tem o dela
  const { subgrupo, subgrupos = {}, ordem, semSeparar } = v as Partial<EscolhaDoQuadro> & Pick<EscolhaDoQuadro, 'subgrupo' | 'ordem' | 'semSeparar'>;
  return { subgrupo, subgrupos, ordem: ordem.promeiro ? { promeiro: ordem.promeiro } : {}, semSeparar };
};

/** A chave das preferências com as colunas do quadro que a pessoa recolheu ou abriu: { "promeiro:pracas/entregue": false }
    (true, recolhida); a coluna sem escolha fica como começa (a Entregue recolhida). */
export const CHAVE_DAS_COLUNAS_RECOLHIDAS = 'producoes.colunasRecolhidas';
export type ColunasRecolhidas = Readonly<Record<string, boolean>>;
const ehMapaDeColunas = (v: unknown): v is Record<string, boolean> => objeto(v) && Object.entries(v).length <= 200 && Object.entries(v).every(([k, b]) => k.length <= 200 && typeof b === 'boolean');

/** A recusa das colunas lembradas: '' quando vale (o mapa da coluna para recolhida, também vazio). */
export const recusaDasColunasRecolhidas = (v: unknown): string => (ehMapaDeColunas(v) ? '' : 'Colunas inválidas: mande o mapa de cada coluna ("conjunto/coluna") para recolhida (true) ou aberta (false).');

/** As colunas que a pessoa recolheu ou abriu; a lembrada que já não vale conta como nenhuma. */
export const colunasRecolhidasDe = (preferencias: Record<string, unknown> | undefined): ColunasRecolhidas => {
  const v = preferencias?.[CHAVE_DAS_COLUNAS_RECOLHIDAS];
  return ehMapaDeColunas(v) ? { ...v } : {};
};

/** A chave da coluna nas preferências ("conjunto/coluna"; a inteira é a da Entrada). */
export const chaveDaColuna = (conjunto: string, coluna: ColunaDoBloco) => `${conjunto}/${coluna}`;

/** As opções do subgrupo no menu ⋮ da coluna: a Etapa só com o "Separar em etapas automaticamente" desligado. */
export const subgruposDoMenu = (e: EscolhaDoQuadro, conjunto: string): NonNullable<Subgrupo>[] => SUBGRUPOS_DA_COLUNA.filter((s) => s !== 'etapa' || e.semSeparar.includes(conjunto));

/** O subgrupo de uma coluna: o dela ou, sem ele, o padrão. A Etapa com o automático ligado volta ao padrão. */
export function subgrupoDaColuna(e: EscolhaDoQuadro, conjunto: string, coluna: ColunaDoBloco): Subgrupo {
  const k = chaveDaColuna(conjunto, coluna);
  const s = k in e.subgrupos ? e.subgrupos[k] : e.subgrupo;
  return s === 'etapa' && !e.semSeparar.includes(conjunto) ? e.subgrupo : s;
}

export const escolherOSubgrupo = (e: EscolhaDoQuadro, conjunto: string, coluna: ColunaDoBloco, s: Subgrupo): EscolhaDoQuadro => ({ ...e, subgrupos: { ...e.subgrupos, [chaveDaColuna(conjunto, coluna)]: s } });

/** Liga ou desliga o "Separar em etapas automaticamente" do conjunto. Ligado, a coluna que estava na Etapa volta ao
    subgrupo padrão. */
export function mudarOSeparar(e: EscolhaDoQuadro, conjunto: string, ligado: boolean): EscolhaDoQuadro {
  if (!ligado) return e.semSeparar.includes(conjunto) ? e : { ...e, semSeparar: [...e.semSeparar, conjunto] };
  const subgrupos = Object.fromEntries(Object.entries(e.subgrupos).filter(([k, s]) => !(s === 'etapa' && k.startsWith(`${conjunto}/`))));
  return { ...e, semSeparar: e.semSeparar.filter((x) => x !== conjunto), subgrupos };
}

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
