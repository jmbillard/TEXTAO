/* A linha do tempo agrupada (#403, a E do #400): a faixa de quem mexeu (cada pessoa com o número de ações; a automação
   do Trello por último), os grupos por etapa (Entregue, Produzindo, Entrada e, na revisão, Na revisão) ou por data
   (Hoje, Ontem, o dia da semana), o filtro por uma pessoa e a dobra das ações seguidas da automação ("fez N mudanças").
   A escolha do agrupamento é lembrada por pessoa (`card.tempo.agrupar`), como o `campanha.gantt`. Puro: recebe os itens
   da linha do tempo, do mais novo para o mais velho. O mesmo módulo serve ao servidor e ao navegador. */
import type { EtapaDaLinha, ItemDaLinhaDoTempo } from './linhaDoTempo.ts';
import { diaComASemana, diaEHoraDoPrazo } from './prazo.ts';

/** Como a linha do tempo agrupa: pela etapa em que cada evento aconteceu ou pelo dia. */
export const AGRUPAMENTOS_DO_TEMPO = ['etapa', 'data'] as const;
export type AgrupamentoDoTempo = (typeof AGRUPAMENTOS_DO_TEMPO)[number];
/** A chave das preferências da pessoa com o agrupamento da linha do tempo ('etapa' ou 'data'). */
export const CHAVE_DO_AGRUPAMENTO_DO_TEMPO = 'card.tempo.agrupar';

const ehAgrupamento = (v: unknown): v is AgrupamentoDoTempo => (AGRUPAMENTOS_DO_TEMPO as readonly unknown[]).includes(v);
/** A recusa da escolha: '' quando vale. */
export const recusaDoAgrupamentoDoTempo = (valor: unknown): string => (ehAgrupamento(valor) ? '' : 'Agrupamento da linha do tempo inválido: mande etapa ou data.');
/** A escolha que a pessoa deixou; sem ela (ou com uma que não vale), por etapa. */
export const agrupamentoDoTempoDe = (preferencias: Record<string, unknown> | undefined): AgrupamentoDoTempo => {
  const v = preferencias?.[CHAVE_DO_AGRUPAMENTO_DO_TEMPO];
  return ehAgrupamento(v) ? v : 'etapa';
};

/** Uma pessoa da faixa de quem mexeu: o nome e o número de ações dela. */
export interface QuemMexeu {
  quem: string;
  n: number;
  automacao: boolean;
  /** #403: a pessoa só aparece pelo nome, sem o id (a bolinha neutra) */
  quemSemId?: boolean;
}

/** Quem mexeu, na ordem de quem mexeu por último, com o número de ações; a automação do Trello por último. O evento que
    não diz quem fez fica de fora. */
export function quemMexeu(itens: readonly ItemDaLinhaDoTempo[]): QuemMexeu[] {
  const todos = new Map<string, QuemMexeu>();
  for (const i of itens) {
    if (!i.quem) continue;
    const q = todos.get(i.quem) ?? { quem: i.quem, n: 0, automacao: !!i.automacao };
    q.n += 1;
    todos.set(i.quem, q);
  }
  const semId = new Set(itens.filter((i) => i.quem && i.quemSemId).map((i) => i.quem));
  for (const i of itens) if (i.quem && !i.quemSemId) semId.delete(i.quem);
  const lista = [...todos.values()].map((q) => (semId.has(q.quem) ? { ...q, quemSemId: true } : q));
  return [...lista.filter((q) => !q.automacao), ...lista.filter((q) => q.automacao)];
}

/** Um grupo da linha do tempo: a etapa ou o dia, os itens (do mais novo para o mais velho) e se começa aberto. */
export interface GrupoDaLinha<T extends ItemDaLinhaDoTempo = ItemDaLinhaDoTempo> {
  /** a etapa ('produzindo') ou o dia ('2026-12-02') */
  id: string;
  nome: string;
  /** no agrupar por etapa, a etapa (a `BolinhaDeEstado`) */
  etapa?: EtapaDaLinha;
  /** no agrupar por data, o dia curto ("qua 2/12") */
  dia?: string;
  itens: T[];
  abertoDeInicio: boolean;
}

/** A ordem dos grupos por etapa: a do fluxo, de trás para a frente (a mesma de ETAPAS_DA_LINHA). */
const ORDEM_DAS_ETAPAS: readonly EtapaDaLinha[] = ['entregue', 'produzindo', 'entrada', 'revisao', 'escrita'];
const NOME_DA_ETAPA: Record<EtapaDaLinha, string> = { entregue: 'Entregue', produzindo: 'Produzindo', entrada: 'Entrada', revisao: 'Na revisão', escrita: 'Escrita e aprovação' };
const DIAS_DA_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const DIA_MS = 86_400_000;
const diaDe = (iso: string) => diaEHoraDoPrazo(iso).dia;
const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / DIA_MS);
/** O nome do dia: Hoje, Ontem, o dia da semana até seis dias atrás e, antes, o dia curto ("sex 20/11"). */
function nomeDoDia(dia: string, hoje: string): string {
  const atras = diasEntre(dia, hoje);
  if (atras === 0) return 'Hoje';
  if (atras === 1) return 'Ontem';
  if (atras > 1 && atras < 7) return DIAS_DA_SEMANA[new Date(`${dia}T12:00:00Z`).getUTCDay()];
  return diaComASemana(dia);
}

/**
 * Os grupos da linha do tempo, sem os vazios. Por etapa, na ordem do fluxo de trás para a frente (Entregue, Produzindo,
 * Entrada, Na revisão e, #427, Escrita e aprovação), e abre a mais nova; por data, do dia mais novo para o mais velho, e abrem hoje e ontem (sem
 * eles, o mais novo).
 * @param filtro só as ações desta pessoa (ou da automação); null, de todos
 */
export function gruposDaLinhaDoTempo<T extends ItemDaLinhaDoTempo>(itens: readonly T[], { por, filtro = null, agora = Date.now() }: { por: AgrupamentoDoTempo; filtro?: string | null; agora?: number }): GrupoDaLinha<T>[] {
  const vistos = filtro ? itens.filter((i) => i.quem === filtro) : [...itens];
  if (por === 'etapa') {
    return ORDEM_DAS_ETAPAS.map((etapa) => ({ id: etapa, nome: NOME_DA_ETAPA[etapa], etapa, itens: vistos.filter((i) => (i.etapa ?? 'entrada') === etapa), abertoDeInicio: false }))
      .filter((g) => g.itens.length)
      .map((g, n) => ({ ...g, abertoDeInicio: n === 0 }));
  }
  const hoje = diaDe(new Date(agora).toISOString());
  const dias = new Map<string, T[]>();
  for (const i of vistos) {
    const dia = Number.isNaN(Date.parse(i.quando)) ? '' : diaDe(i.quando);
    dias.set(dia, [...(dias.get(dia) ?? []), i]);
  }
  return [...dias.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([dia, doDia], n) => {
      const recente = !!dia && diasEntre(dia, hoje) >= 0 && diasEntre(dia, hoje) <= 1;
      return { id: dia || 'sem-dia', nome: dia ? nomeDoDia(dia, hoje) : 'Sem data', dia: dia ? diaComASemana(dia) : '', itens: doDia, abertoDeInicio: recente || n === 0 };
    });
}

/** Um passo da lista: o item ou as ações seguidas da automação, dobradas ("fez N mudanças"). */
export type PassoDaLinha<T> = { tipo: 'item'; item: T } | { tipo: 'automacao'; itens: T[] };

/** As ações seguidas da automação do Trello (duas ou mais) viram um passo só; a sozinha fica como está. */
export function dobrarAutomacao<T extends ItemDaLinhaDoTempo>(itens: readonly T[]): PassoDaLinha<T>[] {
  const passos: PassoDaLinha<T>[] = [];
  for (const i of itens) {
    const u = passos[passos.length - 1];
    if (i.automacao && u?.tipo === 'automacao') u.itens.push(i);
    else if (i.automacao && u?.tipo === 'item' && u.item.automacao) passos[passos.length - 1] = { tipo: 'automacao', itens: [u.item, i] };
    else passos.push({ tipo: 'item', item: i });
  }
  return passos;
}
