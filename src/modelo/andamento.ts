/* O Andamento (#92), que virou o painel da meta (#242), as regras sem rede: a trilha das etapas do ADR 0006 e, das
   issues do GitHub, a etapa de cada ticket (o rótulo etapa:*), os critérios de saída (a lista de tarefas da issue de
   cada etapa), os tickets que apoiam cada critério ("apoia o critério N" no corpo), o que espera o usuário, o que está
   em andamento e o que fechou na semana. Uma etapa está pronta quando todos os critérios de saída dela estão marcados
   no GitHub (não pelos tickets). O mesmo módulo serve ao servidor e ao navegador; o painel nunca guarda os corpos. */

/** Uma issue como a API REST do GitHub devolve (só o que se usa). */
export interface IssueDoGitHub {
  number: number;
  title: string;
  state: 'open' | 'closed' | string;
  html_url?: string;
  closed_at?: string | null;
  labels?: ({ name?: string } | string)[];
  body?: string | null;
  /** só nos pull requests (a API de issues também os lista) */
  pull_request?: unknown;
}

/** Uma etapa da meta de longo prazo (ADR 0006). */
export interface Etapa {
  ordem: number;
  etapa: string;
  resumo: string;
  /** o rótulo dos tickets da etapa no GitHub */
  rotulo: string;
  /** a issue dos critérios de saída; sem ela, é a issue do rótulo com "critérios de saída" no título */
  issue?: number;
}

/** A trilha do ADR 0006. */
export const ETAPAS: Etapa[] = [
  { ordem: 1, etapa: 'Espelho', resumo: 'O PROMeiro mostra o que está no Trello', rotulo: 'etapa:espelho', issue: 243 },
  { ordem: 2, etapa: 'O PROMeiro manda', resumo: 'O PROMeiro manda e o Trello espelha', rotulo: 'etapa:manda' },
  { ordem: 3, etapa: 'Designer no PROMeiro', resumo: 'O trabalho do designer acontece no PROMeiro', rotulo: 'etapa:designer' },
  { ordem: 4, etapa: 'Desligar o Trello', resumo: 'O Trello deixa de ser usado', rotulo: 'etapa:desligar-trello' },
  { ordem: 5, etapa: 'Banco próprio', resumo: 'Um Postgres próprio no lugar do Teable', rotulo: 'etapa:banco' },
  { ordem: 6, etapa: 'O n8n sai', resumo: 'O Padeiro fala direto com a API do PROMeiro', rotulo: 'etapa:n8n-sai' },
];

/** Os rótulos de quem espera o usuário (a triagem, docs/agents/triage-labels.md), na ordem de prioridade. */
export const ROTULOS_DE_ESPERA = ['precisa-info', 'precisa-triagem', 'pronto-para-humano'] as const;
export type RotuloDeEspera = (typeof ROTULOS_DE_ESPERA)[number];
/** O rótulo que o gestor põe ao delegar. */
export const ROTULO_EM_ANDAMENTO = 'em-andamento';
/** Quantos dias contam como "na semana". */
const DIAS_DA_SEMANA = 7;

export type SituacaoDoTicket = 'em andamento' | 'aberto' | 'fechado';
export interface TicketDoPainel {
  numero: number;
  titulo: string;
  url: string;
  situacao: SituacaoDoTicket;
  /** a ordem da etapa (pelo rótulo); null sem rótulo de etapa */
  etapa: number | null;
  /** o rótulo de espera, quando o ticket espera o usuário */
  espera: RotuloDeEspera | null;
  fechadoEm: string | null;
}
export interface CriterioDeSaida {
  n: number;
  texto: string;
  feito: boolean;
}
export interface CriterioDoPainel extends CriterioDeSaida {
  /** os tickets da etapa que citam "apoia o critério N": os em andamento, os abertos e os fechados */
  tickets: TicketDoPainel[];
}
export interface EtapaDoPainel extends Omit<Etapa, 'issue'> {
  issue: { numero: number; url: string } | null;
  criterios: { feitos: number; total: number };
  /** todos os critérios de saída marcados (sem critérios, nunca) */
  pronta: boolean;
  atual: boolean;
}
export interface PainelDaMeta {
  etapas: EtapaDoPainel[];
  /** a ordem da etapa atual: a primeira que não está pronta; null quando todas estão */
  atual: number | null;
  criterios: CriterioDoPainel[];
  esperando: TicketDoPainel[];
  emAndamento: TicketDoPainel[];
  semEtapa: TicketDoPainel[];
  fechadosNaSemana: TicketDoPainel[];
}

const ehPullRequest = (i: IssueDoGitHub) => i.pull_request !== undefined && i.pull_request !== null;
const rotulos = (i: IssueDoGitHub) => (i.labels ?? []).map((r) => (typeof r === 'string' ? r : (r?.name ?? '')));
const semMarkdown = (t: string) => t.replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();

/** O título do ticket sem o prefixo do assunto ("Configuração: a seção Card" → "a seção Card"). */
export const tituloCurto = (titulo: string) => String(titulo ?? '').replace(/^[^:]+:\s*/, '');

/**
 * Os critérios de saída no corpo da issue da etapa: a lista de tarefas da seção "Critérios de saída" (sem a seção, a
 * do corpo inteiro). O número é o do item ("1. …"); sem ele, a ordem. Marcado no GitHub é feito.
 */
export function criteriosDaIssue(corpo: string | null | undefined): CriterioDeSaida[] {
  const linhas = String(corpo ?? '').split(/\r?\n/);
  const inicio = linhas.findIndex((l) => /^\s{0,3}#{1,6}\s.*crit[ée]rios de sa[íi]da/i.test(l));
  let trecho = linhas;
  if (inicio >= 0) {
    const fim = linhas.findIndex((l, i) => i > inicio && /^\s{0,3}#{1,6}\s/.test(l));
    trecho = linhas.slice(inicio + 1, fim < 0 ? undefined : fim);
  }
  const itens: CriterioDeSaida[] = [];
  for (const l of trecho) {
    const m = /^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/.exec(l);
    if (!m) continue;
    const numerado = /^(\d+)[.)]\s+(.*)$/.exec(m[2].trim());
    itens.push({ n: numerado ? Number(numerado[1]) : itens.length + 1, texto: semMarkdown(numerado ? numerado[2] : m[2]), feito: m[1] !== ' ' });
  }
  return itens;
}

/** Os critérios que o ticket apoia: "apoia o critério N", "apoia os critérios N e M" (sem repetir, em ordem). */
export function criteriosQueApoia(corpo: string | null | undefined): number[] {
  const vistos = new Set<number>();
  const texto = String(corpo ?? '').replace(/\*\*|__/g, '');
  for (const m of texto.matchAll(/apoia\s+(?:o|os)\s+crit[ée]rios?\s+(\d+(?:\s*(?:,|e)\s*\d+)*)/gi)) for (const n of m[1].match(/\d+/g) ?? []) vistos.add(Number(n));
  return [...vistos].sort((a, b) => a - b);
}

/** A ordem da etapa do ticket, pelo rótulo etapa:*; null sem rótulo de etapa. */
export function etapaDoTicket(i: IssueDoGitHub): number | null {
  const r = rotulos(i);
  return ETAPAS.find((e) => r.includes(e.rotulo))?.ordem ?? null;
}

const ehDaIssueDaEtapa = (e: Etapa, i: IssueDoGitHub) => (e.issue ? i.number === e.issue : rotulos(i).includes(e.rotulo) && /crit[ée]rios de sa[íi]da/i.test(i.title));

/**
 * Monta o painel da meta a partir das issues do repositório (abertas e fechadas; os PRs ficam de fora).
 * @param agora o "na semana" conta daqui para trás
 */
export function montarPainel({ issues, agora = new Date() }: { issues: IssueDoGitHub[]; agora?: Date }): PainelDaMeta {
  const todas = issues.filter((i) => !ehPullRequest(i));
  const daEtapa = new Map(ETAPAS.map((e) => [e.ordem, todas.filter((i) => ehDaIssueDaEtapa(e, i)).sort((a, b) => a.number - b.number)[0] ?? null]));
  const criteriosDe = new Map(ETAPAS.map((e) => [e.ordem, criteriosDaIssue(daEtapa.get(e.ordem)?.body)]));
  const prontas = new Set(ETAPAS.filter((e) => {
    const c = criteriosDe.get(e.ordem)!;
    return c.length > 0 && c.every((x) => x.feito);
  }).map((e) => e.ordem));
  const atual = ETAPAS.find((e) => !prontas.has(e.ordem))?.ordem ?? null;
  const issuesDasEtapas = new Set([...daEtapa.values()].filter(Boolean).map((i) => i!.number));

  const ticket = (i: IssueDoGitHub): TicketDoPainel => {
    const r = rotulos(i);
    return {
      numero: i.number,
      titulo: i.title,
      url: i.html_url ?? '',
      situacao: i.state === 'closed' ? 'fechado' : r.includes(ROTULO_EM_ANDAMENTO) ? 'em andamento' : 'aberto',
      etapa: etapaDoTicket(i),
      espera: i.state === 'closed' ? null : (ROTULOS_DE_ESPERA.find((x) => r.includes(x)) ?? null),
      fechadoEm: i.state === 'closed' ? (i.closed_at ?? null) : null,
    };
  };
  const ORDEM: Record<SituacaoDoTicket, number> = { 'em andamento': 0, aberto: 1, fechado: 2 };
  const pelaSituacao = (a: TicketDoPainel, b: TicketDoPainel) => ORDEM[a.situacao] - ORDEM[b.situacao] || a.numero - b.numero;
  const tickets = todas.map((i) => ({ i, t: ticket(i) }));
  const abertos = tickets.filter((x) => x.t.situacao !== 'fechado' && !issuesDasEtapas.has(x.t.numero));

  const criterios: CriterioDoPainel[] = atual
    ? criteriosDe.get(atual)!.map((c) => ({
        ...c,
        tickets: tickets
          .filter((x) => x.t.etapa === atual && !issuesDasEtapas.has(x.t.numero) && criteriosQueApoia(x.i.body).includes(c.n))
          .map((x) => x.t)
          .sort(pelaSituacao),
      }))
    : [];
  const limite = agora.getTime() - DIAS_DA_SEMANA * 86_400_000;
  const quando = (t: TicketDoPainel) => Date.parse(t.fechadoEm ?? '');

  return {
    etapas: ETAPAS.map(({ issue: _fixa, ...e }) => {
      const i = daEtapa.get(e.ordem);
      const c = criteriosDe.get(e.ordem)!;
      return { ...e, issue: i ? { numero: i.number, url: i.html_url ?? '' } : null, criterios: { feitos: c.filter((x) => x.feito).length, total: c.length }, pronta: prontas.has(e.ordem), atual: e.ordem === atual };
    }),
    atual,
    criterios,
    esperando: tickets.filter((x) => x.t.espera).map((x) => x.t).sort((a, b) => a.numero - b.numero),
    emAndamento: atual ? abertos.filter((x) => x.t.etapa === atual).map((x) => x.t).sort(pelaSituacao) : [],
    semEtapa: abertos.filter((x) => x.t.etapa === null).map((x) => x.t).sort(pelaSituacao),
    fechadosNaSemana: tickets.filter((x) => x.t.situacao === 'fechado' && quando(x.t) >= limite && quando(x.t) <= agora.getTime()).map((x) => x.t).sort((a, b) => quando(b) - quando(a)),
  };
}
