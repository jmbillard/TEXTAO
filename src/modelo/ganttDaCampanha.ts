/* O Gantt das peças da campanha (#256): cada peça (a Produção da campanha) vira uma barra da entrada ao prazo, com a
   linha de hoje. A escala é dia ou semana, e o minimapa mostra a campanha inteira. Os agrupamentos são por praça, por
   atração e por pessoa (designer, redator e editor, cada um com a carga do dia). Aqui fica o que é puro: os dias da
   linha do tempo, a barra de cada peça (em índices de dia), as atrasadas do topo, os números da campanha, os grupos, a
   carga e a escolha de cada pessoa (nas preferências). O mesmo módulo serve ao servidor (a recusa da preferência) e ao
   navegador: só sintaxe que o Node apaga. */
import { diaEmSaoPaulo } from './saoPaulo.ts';
import { nomeComparavel } from './ligarPeloNome.ts';
import { atracaoAVista } from './filmeNoCard.ts';
import { atrasou, ehDia, ehPrazo } from './prazo.ts';

const DIA_MS = 86_400_000;

/* ---------- a escolha de cada pessoa ---------- */

export const ESCALAS = ['dia', 'semana'] as const;
export type EscalaDoGantt = (typeof ESCALAS)[number];
export const AGRUPAMENTOS_DO_GANTT = ['praca', 'atracao', 'pessoa'] as const;
export type AgrupamentoDoGantt = (typeof AGRUPAMENTOS_DO_GANTT)[number];
export interface EscolhaDoGantt {
  escala: EscalaDoGantt;
  agrupamento: AgrupamentoDoGantt;
}
/** Sem escolha: a escala do dia, por praça. */
export const GANTT_DE_FABRICA: EscolhaDoGantt = Object.freeze({ escala: 'dia', agrupamento: 'praca' });
/** A chave das preferências da pessoa com a escolha do Gantt ({ escala, agrupamento }). */
export const CHAVE_DO_GANTT = 'campanha.gantt';

const objeto = (valor: unknown): Record<string, unknown> | null => (valor && typeof valor === 'object' && !Array.isArray(valor) ? (valor as Record<string, unknown>) : null);
const ehEscolha = (valor: unknown): valor is EscolhaDoGantt => {
  const v = objeto(valor);
  return !!v && Object.keys(v).length === 2 && (ESCALAS as readonly unknown[]).includes(v.escala) && (AGRUPAMENTOS_DO_GANTT as readonly unknown[]).includes(v.agrupamento);
};
/** A recusa da escolha: '' quando vale. */
export const recusaDoGantt = (valor: unknown): string => (ehEscolha(valor) ? '' : 'Escolha do Gantt inválida: mande { escala: dia | semana, agrupamento: praca | atracao | pessoa }.');
/** A escolha que a pessoa deixou; a que não vale conta como nenhuma. */
export const ganttDe = (preferencias: Record<string, unknown> | undefined): EscolhaDoGantt => {
  const v = preferencias?.[CHAVE_DO_GANTT];
  return ehEscolha(v) ? { escala: v.escala, agrupamento: v.agrupamento } : { ...GANTT_DE_FABRICA };
};

/* ---------- os dias ---------- */

/** O dia (AAAA-MM-DD) de um instante, em São Paulo. */
export const diaDe = (instante: string | number) => diaEmSaoPaulo(instante);
/** O dia `n` dias depois (antes, com `n` negativo). */
export const diaMais = (dia: string, n: number) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * DIA_MS).toISOString().slice(0, 10);
/** Quantos dias de `de` até `ate`. */
export const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / DIA_MS);
/** O dia da semana (0 é domingo). */
export const diaDaSemana = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay();
/** A segunda-feira da semana do dia. */
export const segundaDe = (dia: string) => diaMais(dia, -((diaDaSemana(dia) + 6) % 7));

/** O dia de um campo que pode ser o instante ISO ou o dia; null sem ele. */
function diaDoCampo(v: string | null | undefined): string | null {
  if (!v) return null;
  if (ehDia(v)) return v;
  return ehPrazo(v) ? diaDe(v) : null;
}

/* ---------- a peça e a barra ---------- */

/** O que o Gantt lê de cada Produção da campanha (o card da página). */
export interface PecaDaCampanha {
  id: string;
  claquete: string;
  atracao: string;
  atracaoDoFilme?: boolean;
  praca: string;
  etapa: string;
  designers: string[];
  redator?: string;
  editor?: string;
  prazo: string | null;
  exibe?: string | null;
  /** quando entrou (o instante ISO); sem ele, o dia de hoje */
  entradaEm?: string | null;
  /** quando foi entregue (o instante ISO), só na entregue */
  entregaEm?: string | null;
  arquivada?: boolean;
}

/**
 * A barra de uma peça, em índices de dia a partir do começo da linha do tempo (o dia 0):
 * - `ent`: o dia em que entrou; `ate`: o fim da parte cheia (a entrega, ou hoje na aberta);
 * - `aberta`: a peça não foi entregue (a parte cheia para na linha de hoje, e o tracejado segue até o prazo);
 * - `atraso`: o trecho vermelho depois do prazo, [de, ate] (até a entrega, ou até hoje na aberta atrasada); null sem;
 * - `resto`: o tracejado da aberta de hoje até o prazo, [de, ate]; null sem;
 * - `prazo` e `exibe`: os dias das marcas (null sem).
 */
export interface BarraDaPeca {
  ent: number;
  ate: number;
  aberta: boolean;
  atraso: [number, number] | null;
  resto: [number, number] | null;
  prazo: number | null;
  exibe: number | null;
}

/** A peça aberta (não entregue nem arquivada). */
export const ehAberta = (p: Pick<PecaDaCampanha, 'etapa' | 'arquivada'>) => p.etapa !== 'entregue' && !p.arquivada;

/** A atrasada do topo: só a aberta com o prazo vencido (a entregue com atraso não conta). */
export const ehAtrasada = (p: Pick<PecaDaCampanha, 'etapa' | 'prazo' | 'arquivada'>, agora: number = Date.now()) => ehAberta(p) && atrasou(p, agora);

/** As atrasadas do topo, na ordem do prazo. */
export const atrasadasDaCampanha = <T extends PecaDaCampanha>(pecas: readonly T[], agora: number = Date.now()): T[] =>
  pecas.filter((p) => ehAtrasada(p, agora)).sort((a, b) => Date.parse(a.prazo ?? '') - Date.parse(b.prazo ?? ''));

/** Os dias de cada marca da peça: a entrada, o prazo, a exibição e a entrega (null sem). */
function diasDaPeca(p: PecaDaCampanha, hoje: string) {
  const prazo = diaDoCampo(p.prazo);
  const exibe = diaDoCampo(p.exibe ?? null);
  const entrega = p.etapa === 'entregue' ? diaDoCampo(p.entregaEm ?? null) : null;
  let ent = diaDoCampo(p.entradaEm ?? null) ?? hoje;
  // a entregue sem o dia da entrega: até o prazo (se já passou) ou até hoje
  const fim = p.etapa === 'entregue' ? (entrega ?? (prazo && prazo < hoje ? prazo : hoje)) : hoje;
  if (ent > fim) ent = fim;
  return { ent, fim, prazo, exibe };
}

/** A barra da peça na linha do tempo que começa em `inicio` (o dia 0). */
export function barraDaPeca(p: PecaDaCampanha, inicio: string, hoje: string): BarraDaPeca {
  const d = diasDaPeca(p, hoje);
  const i = (dia: string) => diasEntre(inicio, dia);
  const aberta = ehAberta(p);
  const ent = i(d.ent);
  const ate = i(d.fim);
  const prazo = d.prazo ? i(d.prazo) : null;
  const atraso: [number, number] | null = prazo !== null && ate > prazo ? [Math.max(ent, prazo + 1), ate] : null;
  const h = i(hoje);
  const resto: [number, number] | null = aberta && prazo !== null && prazo > h ? [h, prazo] : null;
  return { ent, ate, aberta, atraso, resto, prazo, exibe: d.exibe ? i(d.exibe) : null };
}

/** Os dias da linha do tempo: da segunda-feira da semana da entrada mais velha ao domingo da semana do dia mais longe
    (o prazo, a exibição, a entrega ou hoje), para a escala da semana fechar em semanas inteiras. Sem peças, a semana de
    hoje. */
export function diasDaLinhaDoTempo(pecas: readonly PecaDaCampanha[], hoje: string): { inicio: string; n: number } {
  let de = hoje;
  let ate = hoje;
  for (const p of pecas) {
    const d = diasDaPeca(p, hoje);
    for (const x of [d.ent, d.fim, d.prazo, d.exibe]) {
      if (!x) continue;
      if (x < de) de = x;
      if (x > ate) ate = x;
    }
  }
  const inicio = segundaDe(de);
  const fim = diaMais(segundaDe(ate), 6);
  return { inicio, n: diasEntre(inicio, fim) + 1 };
}

/* ---------- os números do topo ---------- */

export interface NumerosDaCampanha {
  /** o período: o primeiro e o último dia com alguma marca; null sem peças */
  periodo: { de: string; ate: string; dias: number; faltam: number } | null;
  pecas: number;
  /** as peças por praça, na ordem de quantas ("G5 7 · SP 5") */
  porPraca: { praca: string; n: number }[];
  entregues: number;
  atrasadas: PecaDaCampanha[];
  /** a próxima exibição (hoje ou depois) e as peças dela; null sem nenhuma */
  proxima: { dia: string; pecas: PecaDaCampanha[] } | null;
}

/** Os números do topo da página (só as que não foram arquivadas). */
export function numerosDaCampanha(pecas: readonly PecaDaCampanha[], hoje: string, agora: number = Date.now()): NumerosDaCampanha {
  const vivas = pecas.filter((p) => !p.arquivada);
  let periodo: NumerosDaCampanha['periodo'] = null;
  if (vivas.length) {
    let de = '';
    let ate = '';
    for (const p of vivas) {
      const d = diasDaPeca(p, hoje);
      for (const x of [d.ent, d.fim, d.prazo, d.exibe]) {
        if (!x) continue;
        if (!de || x < de) de = x;
        if (!ate || x > ate) ate = x;
      }
    }
    periodo = { de, ate, dias: diasEntre(de, ate) + 1, faltam: Math.max(0, diasEntre(hoje, ate)) };
  }
  const contas = new Map<string, number>();
  for (const p of vivas) contas.set(p.praca || '—', (contas.get(p.praca || '—') ?? 0) + 1);
  const porPraca = [...contas].map(([praca, n]) => ({ praca, n })).sort((a, b) => b.n - a.n || a.praca.localeCompare(b.praca));
  const futuras = vivas.map((p) => ({ p, dia: diaDoCampo(p.exibe ?? null) })).filter((x): x is { p: PecaDaCampanha; dia: string } => !!x.dia && x.dia >= hoje);
  const dia = futuras.map((x) => x.dia).sort()[0];
  return {
    periodo,
    pecas: vivas.length,
    porPraca,
    entregues: vivas.filter((p) => p.etapa === 'entregue').length,
    atrasadas: atrasadasDaCampanha(vivas, agora),
    proxima: dia ? { dia, pecas: futuras.filter((x) => x.dia === dia).map((x) => x.p) } : null,
  };
}

/* ---------- os grupos ---------- */

export const PAPEIS_NO_GANTT = ['designer', 'redator', 'editor'] as const;
export type PapelNoGantt = (typeof PAPEIS_NO_GANTT)[number];

/** Um grupo do Gantt: a praça, a atração ou a pessoa (com o papel), e as peças dele, na ordem da entrada. */
export interface GrupoDoGantt<T extends PecaDaCampanha = PecaDaCampanha> {
  chave: string;
  nome: string;
  /** só no agrupamento por pessoa */
  papel?: PapelNoGantt;
  pecas: T[];
}

/** A ordem das peças: a entrada, depois o prazo e a claquete. */
function ordemDasPecas(hoje: string) {
  return (a: PecaDaCampanha, b: PecaDaCampanha) => {
    const da = diasDaPeca(a, hoje);
    const db = diasDaPeca(b, hoje);
    return da.ent.localeCompare(db.ent) || (da.prazo ?? '9').localeCompare(db.prazo ?? '9') || a.claquete.localeCompare(b.claquete);
  };
}

/** As pessoas da peça em cada papel: os designers, o redator e os editores (o do Roteiro e os da Pauta). */
export function pessoasDaPeca(p: PecaDaCampanha, editoresDaPauta: readonly string[] = []): Record<PapelNoGantt, string[]> {
  const unicos = (xs: readonly (string | undefined)[]) => {
    const vistos = new Map<string, string>();
    for (const x of xs) {
      const nome = String(x ?? '').trim();
      const k = nomeComparavel(nome);
      if (k && !vistos.has(k)) vistos.set(k, nome);
    }
    return [...vistos.values()];
  };
  return { designer: unicos(p.designers), redator: unicos([p.redator]), editor: unicos([p.editor, ...editoresDaPauta]) };
}

/**
 * Os grupos do agrupamento escolhido:
 * - por praça e por atração: um grupo por valor, na ordem do nome (sem praça e sem atração por último);
 * - por pessoa: um grupo por pessoa em cada papel (designers, depois redatores, depois editores, cada um na ordem do
 *   nome); a peça com várias pessoas entra no grupo de cada uma. A peça sem ninguém num papel não entra naquele papel.
 * @param editoresDe os editores da Pauta de cada peça
 */
export function gruposDoGantt<T extends PecaDaCampanha>(pecas: readonly T[], agrupamento: AgrupamentoDoGantt, hoje: string, editoresDe: (id: string) => readonly string[] = () => []): GrupoDoGantt<T>[] {
  const ordem = ordemDasPecas(hoje);
  const grupos = new Map<string, GrupoDoGantt<T>>();
  const porNo = (chave: string, nome: string, p: T, papel?: PapelNoGantt) => {
    let g = grupos.get(chave);
    if (!g) grupos.set(chave, (g = { chave, nome, pecas: [], ...(papel ? { papel } : {}) }));
    if (!g.pecas.includes(p)) g.pecas.push(p);
  };
  for (const p of pecas) {
    if (agrupamento === 'praca') porNo(`praca:${p.praca}`, p.praca || 'Sem praça', p);
    else if (agrupamento === 'atracao') porNo(`atracao:${nomeComparavel(atracaoAVista(p))}`, atracaoAVista(p).trim() || 'Sem atração', p);
    else {
      const quem = pessoasDaPeca(p, editoresDe(p.id));
      for (const papel of PAPEIS_NO_GANTT) for (const nome of quem[papel]) porNo(`${papel}:${nomeComparavel(nome)}`, nome, p, papel);
    }
  }
  const semNome = (g: GrupoDoGantt<T>) => (g.chave === 'praca:' || g.chave === 'atracao:' ? 1 : 0);
  const lista = [...grupos.values()].sort(
    (a, b) => PAPEIS_NO_GANTT.indexOf(a.papel ?? 'designer') - PAPEIS_NO_GANTT.indexOf(b.papel ?? 'designer') || semNome(a) - semNome(b) || a.nome.localeCompare(b.nome, 'pt-BR'),
  );
  for (const g of lista) g.pecas.sort(ordem);
  return lista;
}

/**
 * A carga da pessoa (#256, como a B do protótipo): em cada dia da linha do tempo, quantas peças dela estão em
 * andamento (da entrada até a entrega; na aberta, até o prazo, ou até hoje se ele já passou ou não há).
 * @returns um número por dia (o índice 0 é o `inicio`)
 */
export function cargaPorDia(pecas: readonly PecaDaCampanha[], inicio: string, n: number, hoje: string): number[] {
  const carga = Array.from({ length: n }, () => 0);
  for (const p of pecas) {
    const b = barraDaPeca(p, inicio, hoje);
    const fim = b.aberta ? Math.max(b.prazo ?? b.ate, b.ate) : b.ate;
    for (let x = Math.max(0, b.ent); x <= Math.min(n - 1, fim); x++) carga[x] += 1;
  }
  return carga;
}
