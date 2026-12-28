/* A visão das Produções (#223, #239): a escolha de cada pessoa (a Lista ou o Kanban, com o agrupamento dos blocos de
   antes, que as preferências ainda guardam), os cards da tela e a carga de uma lista de cards. O mesmo módulo serve ao
   servidor (a recusa da preferência) e ao navegador: só sintaxe que o Node apaga. */
import { atrasou } from './prazo.ts';
import { COLUNAS_DO_BLOCO, type CardDaProducao, type TelaDeProducoes } from './producoesPorPraca.ts';

/* ---------- a escolha de cada pessoa ---------- */

export const VISUALIZACOES = ['lista', 'kanban'] as const;
export type Visualizacao = (typeof VISUALIZACOES)[number];
/* o agrupamento dos blocos de antes: a tela não o usa mais, e as preferências guardadas ainda o trazem */
const AGRUPAMENTOS = ['praca', 'designer', 'atracao'] as const;
type Agrupamento = (typeof AGRUPAMENTOS)[number];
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

/** Todos os cards da tela (de todos os blocos e colunas), cada um uma vez só. */
export function todosOsCards(tela: Pick<TelaDeProducoes, 'blocos'>): CardDaProducao[] {
  const vistos = new Set<string>();
  return tela.blocos.flatMap((b) => COLUNAS_DO_BLOCO.flatMap((k) => b.colunas[k])).filter((c) => !vistos.has(c.id) && !!vistos.add(c.id));
}

/** A carga de uma lista de cards (A equipe hoje do Hoje, #274): os em andamento (sem os entregues)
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
