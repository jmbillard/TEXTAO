/* As visões das Produções (#223, #239): duas escolhas independentes, a visualização (a Lista, com as linhas densas, ou o
   Kanban, com as colunas Entrada · Produzindo · Entregue) e o agrupamento (por praça, por designer ou por atração); as
   seis combinações valem. Aqui fica o que é puro: a escolha de cada pessoa (nas preferências, com a de antes migrada), os
   grupos, os blocos do Kanban por grupo e a carga de cada grupo. Os filtros e a campanha já vieram aplicados na tela
   (src/modelo/filmesEVts.ts); os grupos só arrumam o que sobrou. #350: os Filmes e os VTs (as praças sem opção no
   Trello, #282) são praças: só no agrupamento por praça têm o grupo deles; por designer e por atração, o card deles vai
   para o grupo do designer ou da atração, como os outros. O mesmo módulo serve ao servidor (a recusa da
   preferência) e ao navegador: só sintaxe que o Node apaga. */
import { semDesigner } from './filmesEVts.ts';
import { atracaoAVista } from './filmeNoCard.ts';
import { nomeComparavel } from './ligarPeloNome.ts';
import { SEM_ATRACAO } from './quadroDasProducoes.ts';
import { atrasou } from './prazo.ts';
import { COLUNAS_DO_BLOCO, ordemDosCards, siglaDoBloco, type BlocoDaPraca, type CardDaProducao, type TelaDeProducoes } from './producoesPorPraca.ts';

/* ---------- a escolha de cada pessoa ---------- */

export const VISUALIZACOES = ['lista', 'kanban'] as const;
export type Visualizacao = (typeof VISUALIZACOES)[number];
export const AGRUPAMENTOS = ['praca', 'designer', 'atracao'] as const;
export type Agrupamento = (typeof AGRUPAMENTOS)[number];
export interface EscolhaDaVisao {
  visualizacao: Visualizacao;
  agrupamento: Agrupamento;
}
/** Sem escolha, a tela de sempre: o Kanban por praça. */
export const VISAO_DE_FABRICA: EscolhaDaVisao = Object.freeze({ visualizacao: 'kanban', agrupamento: 'praca' });

/** A chave das preferências da pessoa com a escolha ({ visualizacao, agrupamento }); sem ela, a de fábrica. */
export const CHAVE_DA_VISAO = 'producoes.visao';

const objeto = (valor: unknown): Record<string, unknown> | null => (valor && typeof valor === 'object' && !Array.isArray(valor) ? (valor as Record<string, unknown>) : null);
const ehEscolha = (valor: unknown): valor is EscolhaDaVisao => {
  const v = objeto(valor);
  return !!v && Object.keys(v).length === 2 && (VISUALIZACOES as readonly unknown[]).includes(v.visualizacao) && (AGRUPAMENTOS as readonly unknown[]).includes(v.agrupamento);
};

/** A escolha do #223 ({ visao: lista | designer | atracao, layout: empilhado | raias }), migrada: a "Lista" de antes era
    o Kanban por praça; nos grupos, o empilhado vira a Lista e as raias, o Kanban. Não é a de antes: null. */
function migrada(valor: unknown): EscolhaDaVisao | null {
  const v = objeto(valor);
  if (!v || Object.keys(v).length !== 2 || !['lista', 'designer', 'atracao'].includes(v.visao as string) || !['empilhado', 'raias'].includes(v.layout as string)) return null;
  if (v.visao === 'lista') return { ...VISAO_DE_FABRICA };
  return { visualizacao: v.layout === 'raias' ? 'kanban' : 'lista', agrupamento: v.visao as Agrupamento };
}

/** A recusa da escolha: '' quando vale (só a nova se grava). */
export const recusaDaVisao = (valor: unknown): string => (ehEscolha(valor) ? '' : 'Visão das Produções inválida: mande { visualizacao: lista | kanban, agrupamento: praca | designer | atracao }.');

/** A escolha que a pessoa deixou (a de antes, migrada); a lembrada que já não vale conta como nenhuma. */
export const visaoDe = (preferencias: Record<string, unknown> | undefined): EscolhaDaVisao => {
  const lembrada = preferencias?.[CHAVE_DA_VISAO];
  if (ehEscolha(lembrada)) return { visualizacao: lembrada.visualizacao, agrupamento: lembrada.agrupamento };
  return migrada(lembrada) ?? { ...VISAO_DE_FABRICA };
};

/* ---------- os grupos ---------- */

/** Uma parte do grupo: cada atração da categoria; com o nome '', a parte única (sem título). */
export interface SecaoDoGrupo {
  chave: string;
  nome: string;
  cards: CardDaProducao[];
}

export interface GrupoDasProducoes {
  /** a chave estável do grupo (recolher, o deslize) */
  chave: string;
  /** 'sem-opcao': o grupo de uma praça sem opção no Trello (#282: os Filmes, os VTs) */
  tipo: 'praca' | 'sem-designer' | 'designer' | 'sem-opcao' | 'categoria' | 'sem-categoria';
  nome: string;
  /** o que vem ao lado do nome (a praça, o nome dela) */
  nota?: string;
  /** o designer do grupo (Por designer): o card mostra só os outros, "com Fulano" */
  designer?: string;
  /** as em andamento (Entrada e Produzindo), em partes, cada uma na ordem do prazo */
  secoes: SecaoDoGrupo[];
  /** os entregues dos últimos dias, do mais novo para o mais velho (recolhidos em "+ N entregues") */
  entregues: CardDaProducao[];
}

/** Todos os cards da tela (de todos os blocos e colunas), cada um uma vez só. */
export function todosOsCards(tela: Pick<TelaDeProducoes, 'blocos'>): CardDaProducao[] {
  const vistos = new Set<string>();
  return tela.blocos.flatMap((b) => COLUNAS_DO_BLOCO.flatMap((k) => b.colunas[k])).filter((c) => !vistos.has(c.id) && !!vistos.add(c.id));
}

const entregueAntes = (a: CardDaProducao, b: CardDaProducao) => (b.entregaEm ?? '').localeCompare(a.entregaEm ?? '') || ordemDosCards(a, b);
const comparaNome = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });

/** O grupo com os cards nas partes (`parte` diz a chave e o nome de cada card em andamento) e os entregues à parte. */
function montar(base: Omit<GrupoDasProducoes, 'secoes' | 'entregues'>, cards: readonly CardDaProducao[], parte: (c: CardDaProducao) => { chave: string; nome: string }, fixas: SecaoDoGrupo[] = []): GrupoDasProducoes {
  const secoes = new Map(fixas.map((s) => [s.chave, { ...s, cards: [...s.cards] }]));
  const entregues: CardDaProducao[] = [];
  for (const c of cards) {
    if (c.etapa === 'entregue') {
      entregues.push(c);
      continue;
    }
    const { chave, nome } = parte(c);
    if (!secoes.has(chave)) secoes.set(chave, { chave, nome, cards: [] });
    secoes.get(chave)!.cards.push(c);
  }
  for (const s of secoes.values()) s.cards.sort(ordemDosCards);
  return { ...base, secoes: [...secoes.values()], entregues: entregues.sort(entregueAntes) };
}

const UNICA = { chave: 'todas', nome: '' };

/**
 * Por designer: o Sem designer sempre primeiro, depois você e os outros designers pelo nome. #363: a Produção de vários
 * designers aparece no grupo de cada um deles (o card diz "com" os outros), e a contagem de cada grupo a conta uma vez.
 * #350: o card dos Filmes e dos VTs vai para o designer que pegou (ou para o Sem designer), como os outros. O mesmo
 * designer escrito com outra caixa ou acento é um grupo só (e o card repetido nele, uma vez).
 */
export function gruposPorDesigner(cards: readonly CardDaProducao[], voce: string | null): GrupoDasProducoes[] {
  const sem: CardDaProducao[] = [];
  const porDesigner = new Map<string, { nome: string; cards: CardDaProducao[] }>();
  // #350: os Filmes e os VTs são praças: o card deles vai para o designer que pegou (ou para o Sem designer)
  for (const c of cards) {
    if (semDesigner(c)) sem.push(c);
    else {
      // #363: no grupo de cada designer do card, uma vez em cada
      const chaves = new Set<string>();
      for (const d of c.designers) {
        const chave = nomeComparavel(d);
        if (!chave || chaves.has(chave)) continue;
        chaves.add(chave);
        if (!porDesigner.has(chave)) porDesigner.set(chave, { nome: d.trim(), cards: [] });
        porDesigner.get(chave)!.cards.push(c);
      }
    }
  }
  const eu = voce ? nomeComparavel(voce) : '';
  const designers = [...porDesigner.entries()].sort(([ka, a], [kb, b]) => Number(kb === eu) - Number(ka === eu) || comparaNome(a.nome, b.nome));
  return [
    montar({ chave: 'sem-designer', tipo: 'sem-designer', nome: 'Sem designer' }, sem, () => UNICA),
    ...designers.map(([chave, d]) => montar({ chave: `designer:${chave}`, tipo: 'designer', nome: d.nome, designer: d.nome }, d.cards, () => UNICA)),
  ];
}

/** O que o card diz ao lado do designer do grupo: os outros designers dele (nenhum, quando é só desse). */
export const comQuem = (c: Pick<CardDaProducao, 'designers'>, designer: string): string[] => c.designers.filter((d) => nomeComparavel(d) !== nomeComparavel(designer));

/**
 * Por atração: os grupos são as categorias (a coluna de categoria da tabela de atrações, pelo nome, sem caixa nem
 * acento), com as atrações dentro, pelo nome. Depois, as atrações sem categoria (e, no fim delas, as Produções sem
 * atração). #350: o card dos Filmes e dos VTs vai para a categoria da atração dele, como os outros.
 * @param categoriaDe a categoria da atração ('' sem ela): a do cadastro de atrações (o vocabulário)
 */
export function gruposPorAtracao(cards: readonly CardDaProducao[], categoriaDe: (atracao: string) => string): GrupoDasProducoes[] {
  const categorias = new Map<string, { nome: string; cards: CardDaProducao[] }>();
  const semCategoria: CardDaProducao[] = [];
  // #350: os Filmes e os VTs são praças: o card deles vai para a categoria da atração dele, como os outros
  for (const c of cards) {
    const categoria = atracaoAVista(c) ? categoriaDe(c.atracao).trim() : '';
    const chave = nomeComparavel(categoria);
    if (!chave) semCategoria.push(c);
    else {
      if (!categorias.has(chave)) categorias.set(chave, { nome: categoria, cards: [] });
      categorias.get(chave)!.cards.push(c);
    }
  }
  const pelaAtracao = (c: CardDaProducao) => ({ chave: nomeComparavel(atracaoAVista(c)), nome: atracaoAVista(c) || SEM_ATRACAO });
  // as atrações pelo nome; a parte "Sem atração" no fim
  const emOrdem = (g: GrupoDasProducoes): GrupoDasProducoes => ({ ...g, secoes: [...g.secoes].sort((a, b) => Number(!a.chave) - Number(!b.chave) || comparaNome(a.nome, b.nome)) });
  const comCards = (g: GrupoDasProducoes) => g.secoes.length > 0 || g.entregues.length > 0;
  return [
    ...[...categorias.entries()].sort(([, a], [, b]) => comparaNome(a.nome, b.nome)).map(([chave, x]) => emOrdem(montar({ chave: `categoria:${chave}`, tipo: 'categoria', nome: x.nome }, x.cards, pelaAtracao))),
    emOrdem(montar({ chave: 'sem-categoria', tipo: 'sem-categoria', nome: 'Sem categoria' }, semCategoria, pelaAtracao)),
  ].filter(comCards);
}

/** Por praça (#239), para a Lista: um grupo por bloco do Kanban, na ordem dos blocos (a da pessoa, #159), com os das
    praças sem opção no Trello (#282); a sigla é o nome e o nome da praça, a nota. */
export function gruposPorPraca(blocos: readonly BlocoDaPraca[]): GrupoDasProducoes[] {
  return blocos.map((b) => {
    const sigla = siglaDoBloco(b);
    const tipo = b.semOpcao ? 'sem-opcao' : 'praca';
    return montar({ chave: b.praca, tipo, nome: sigla, ...(b.nome !== sigla ? { nota: b.nome } : {}) }, COLUNAS_DO_BLOCO.flatMap((k) => b.colunas[k]), () => UNICA);
  });
}

/** O Kanban por designer e por atração (#239): cada grupo vira um bloco com as colunas da etapa (uma faixa de colunas por
    grupo), na ordem dos grupos. A chave do bloco é a do grupo; o título (a sigla) é o nome, e a nota fica ao lado. */
export function blocosDosGrupos(grupos: readonly GrupoDasProducoes[]): BlocoDaPraca[] {
  return grupos.map((g) => {
    const colunas: BlocoDaPraca['colunas'] = { entrada: [], produzindo: [], entregue: [] };
    for (const c of [...g.secoes.flatMap((s) => s.cards), ...g.entregues]) colunas[c.etapa].push(c);
    for (const k of COLUNAS_DO_BLOCO) colunas[k].sort(ordemDosCards);
    return { praca: g.chave, titulo: g.nome, nome: g.nota ?? g.nome, colunas };
  });
}

/* ---------- a cabeça de cada grupo ---------- */

/** A carga do grupo, para a cabeça: quantos cards (também os entregues), quantos em andamento, quantos atrasados (só
    pelo prazo, src/modelo/prazo.ts) e as partes da barrinha: as atrasadas, as de Produzindo e as da Entrada no prazo. */
export function cargaDoGrupo(g: Pick<GrupoDasProducoes, 'secoes' | 'entregues'>, agora: number = Date.now()) {
  const andando = g.secoes.flatMap((s) => s.cards);
  return { total: andando.length + g.entregues.length, ...cargaDosCards(andando, agora) };
}

/** A carga de uma lista de cards (a cabeça do grupo e A equipe hoje do Hoje, #274): os em andamento (sem os entregues)
    e as partes da barrinha: as atrasadas, as de Produzindo e as da Entrada no prazo. */
export interface CargaDosCards {
  andamento: number;
  atrasadas: number;
  produzindo: number;
  entrada: number;
}
export function cargaDosCards(cards: readonly Pick<CardDaProducao, 'etapa' | 'prazo'>[], agora: number = Date.now()): CargaDosCards {
  const andando = cards.filter((c) => c.etapa !== 'entregue');
  const noPrazo = andando.filter((c) => !atrasou(c, agora));
  return {
    andamento: andando.length,
    atrasadas: andando.length - noPrazo.length,
    produzindo: noPrazo.filter((c) => c.etapa === 'produzindo').length,
    entrada: noPrazo.filter((c) => c.etapa === 'entrada').length,
  };
}
