/* A escala da arte (#224): quais dias e em que turno cada designer trabalha. Cada pessoa da arte tem um padrão fixo (um
   turno da arte, da Configuração, e os dias da semana) e, por cima dele, as exceções por data: a folga, as férias (um
   período), a troca de turno e o plantão (trabalhar num dia fora do padrão). Uma função só responde "trabalhou no dia D?
   em que turno, de que hora a que hora?" (turnoDaArteNoDia): é ela que as diárias (#225) usam. A Noite (16h às 0h30)
   vira o dia: começa no dia D e termina no seguinte, e conta no dia em que começou. As regras sem rede, as mesmas no
   servidor e no navegador (só sintaxe que o Node apaga). */
import { horarioEntendido, horarioNoPadrao, lerHorario, type TurnoDaEscala } from './escala.ts';
import { basesDe } from './papeis.ts';
import { ehFimDeSemana, supervisaoNoDia, type SupervisaoDoPlantao } from './supervisaoDoPlantao.ts';

export type TipoDeExcecaoDaArte = 'folga' | 'ferias' | 'troca' | 'plantao';
/** Os tipos, na ordem da tela, com o nome escrito. */
export const TIPOS_DE_EXCECAO_DA_ARTE: readonly { id: TipoDeExcecaoDaArte; nome: string }[] = [
  { id: 'folga', nome: 'folga' },
  { id: 'ferias', nome: 'férias' },
  { id: 'troca', nome: 'troca de turno' },
  { id: 'plantao', nome: 'plantão' },
];
export const ehTipoDeExcecaoDaArte = (x: unknown): x is TipoDeExcecaoDaArte => TIPOS_DE_EXCECAO_DA_ARTE.some((t) => t.id === x);
export const nomeDaExcecao = (tipo: TipoDeExcecaoDaArte) => TIPOS_DE_EXCECAO_DA_ARTE.find((t) => t.id === tipo)?.nome ?? tipo;
/** A troca e o plantão dizem em que turno a pessoa trabalha no dia. */
export const temTurno = (tipo: TipoDeExcecaoDaArte) => tipo === 'troca' || tipo === 'plantao';

/** O padrão de uma pessoa: o turno da arte (o id; null, sem turno) e os dias da semana (0 domingo … 6 sábado). */
export interface PadraoDaArte {
  email: string;
  turno: string | null;
  dias: number[];
}

/** Uma exceção por data: o período (AAAA-MM-DD, as duas pontas incluídas; fora as férias, um dia só) e, na troca e no
    plantão, o turno. No plantão (#384), o turno é um dos turnos de plantão (o de antes, um turno da arte) e o `horario`
    é o de cada pessoa no dia: o do turno de plantão quando foi marcado, ou o escrito à mão (sem turno). */
export interface ExcecaoDaArte {
  id: string;
  email: string;
  tipo: TipoDeExcecaoDaArte;
  de: string;
  ate: string;
  turno: string | null;
  horario?: string | null;
  observacao: string;
}

/** O padrão de todos e as exceções, na ordem em que foram marcadas (a última vale por cima das outras do mesmo dia).
    `semPonto` (#383): os e-mails de quem tem um papel que não bate ponto; essas pessoas têm só os dias, sem turno. */
export interface EscalaDaArte {
  padroes: readonly PadraoDaArte[];
  excecoes: readonly ExcecaoDaArte[];
  semPonto?: readonly string[];
  /** os turnos de plantão da Configuração › Design (#384): os horários do plantão, que ainda estão em teste */
  turnosDePlantao?: readonly TurnoDaEscala[];
  /** #394: os e-mails de quem tem um papel que não faz plantão: a escala não lhes oferece o plantão */
  semPlantao?: readonly string[];
  /** #394: a supervisão do plantão (o rodízio e as trocas): supervisionar num dia de folga conta como dia trabalhado */
  supervisao?: SupervisaoDoPlantao;
}

/** A resposta: trabalhou (com o turno, o começo e o fim no relógio de São Paulo, "AAAA-MM-DDTHH:MM", e os minutos), ou
    não, com o motivo. O turno que saiu da Configuração vem com o id e sem horário (inicio e fim null). Quem não bate
    ponto (#383) trabalha o dia sem turno: turno, inicio e fim null. */
export type NoDiaDaArte =
  | { trabalhou: true; motivo: 'padrao' | 'troca' | 'plantao' | 'supervisao'; turno: { id: string; nome: string } | null; inicio: string | null; fim: string | null; minutos: number; excecao: ExcecaoDaArte | null }
  | { trabalhou: false; motivo: 'folga' | 'ferias' | 'fora-do-padrao' | 'sem-padrao'; excecao: ExcecaoDaArte | null };

const minusculo = (email: string) => String(email ?? '').trim().toLowerCase();
const somarDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaDaSemana = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const DIA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const ehDia = (d: unknown): d is string => typeof d === 'string' && DIA_ISO.test(d) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d;

/** O turno trabalhado no dia: o começo no dia e o fim no mesmo dia ou, quando vira o dia, no seguinte. */
function noTurno(id: string, dia: string, turnos: readonly TurnoDaEscala[]) {
  const t = turnos.find((x) => x.id === id);
  const h = t ? lerHorario(t.horario) : null;
  if (!t || !horarioEntendido(h)) return { turno: { id, nome: t?.nome ?? id }, inicio: null, fim: null, minutos: 0 };
  return { turno: { id: t.id, nome: t.nome }, inicio: `${dia}T${h.inicio}`, fim: `${h.viraODia ? somarDias(dia, 1) : dia}T${h.fim}`, minutos: h.minutos };
}

/** O nome do plantão com o horário escrito à mão (ou com o turno de plantão que saiu da lista), #384. */
export const NOME_DO_PLANTAO_A_MAO = 'Plantão';

/** O plantão (#384): o turno de plantão da lista (o horário de agora); o turno de plantão que saiu dela, ou o horário
    à mão, com o horário guardado; o de antes, num turno da arte. null: nenhum dos três (vale o que valia antes). */
function noPlantao(x: ExcecaoDaArte, dia: string, escala: EscalaDaArte, turnos: readonly TurnoDaEscala[]) {
  const dePlantao = escala.turnosDePlantao ?? [];
  if (x.turno && dePlantao.some((t) => t.id === x.turno)) return noTurno(x.turno, dia, dePlantao);
  if (x.horario) {
    const h = lerHorario(x.horario);
    if (horarioEntendido(h)) return noTurno('', dia, [{ id: '', nome: NOME_DO_PLANTAO_A_MAO, horario: x.horario }]);
  }
  return x.turno && turnos.some((t) => t.id === x.turno) ? noTurno(x.turno, dia, turnos) : null;
}

/** O que a tela escreve no dia de quem não bate ponto (#383): trabalha, sem turno nem horário (o mesmo da Minha escala). */
export const DIA_SEM_HORARIO = 'trabalha';
/** O dia trabalhado sem turno nem horário, de quem não bate ponto (#383). */
const semTurno = { turno: null, inicio: null, fim: null, minutos: 0 } as const;

/** A pessoa não bate ponto (#383): está no `semPonto` da escala. */
export const naoBatePonto = (email: string, escala: Pick<EscalaDaArte, 'semPonto'>) => (escala.semPonto ?? []).some((x) => minusculo(x) === minusculo(email));
/** A pessoa não faz plantão (#394): está no `semPlantao` da escala (a marca fica no papel). */
export const naoFazPlantao = (email: string, escala: Pick<EscalaDaArte, 'semPlantao'>) => (escala.semPlantao ?? []).some((x) => minusculo(x) === minusculo(email));

/** O nome do motivo de trabalhar no dia, como a tela escreve: a exceção ("troca de turno", "plantão") ou a supervisão
    do plantão num dia de folga (#394). */
export const nomeDoMotivo = (motivo: 'padrao' | TipoDeExcecaoDaArte | 'supervisao') => (motivo === 'supervisao' ? 'supervisão' : motivo === 'padrao' ? '' : nomeDaExcecao(motivo));

/** O horário total do plantão do dia (#394), para quem não bate ponto: do primeiro início ao último fim de quem bate
    ponto e está de plantão no dia (o plantão marcado; no fim de semana, quem trabalha). null: ninguém com horário. */
function horarioTotalDoPlantao(dia: string, escala: EscalaDaArte, turnos: readonly TurnoDaEscala[]) {
  const emails = new Set([...escala.padroes.map((p) => minusculo(p.email)), ...escala.excecoes.map((x) => minusculo(x.email))]);
  let inicio = '';
  let fim = '';
  for (const e of emails) {
    if (naoBatePonto(e, escala)) continue;
    const r = turnoDaArteNoDia(e, dia, escala, turnos);
    if (!r.trabalhou || !r.inicio || !r.fim || (r.motivo !== 'plantao' && !ehFimDeSemana(dia))) continue;
    if (!inicio || r.inicio < inicio) inicio = r.inicio;
    if (!fim || r.fim > fim) fim = r.fim;
  }
  return inicio && fim ? { inicio, fim } : null;
}

/** O supervisor do plantão no dia está de folga ou de férias (#394)? O rodízio não pula sozinho: a linha da
    supervisão avisa, para alguém trocar à mão. null: sem supervisor, ou ele está no dia. */
export function ausenciaDoSupervisor(dia: string, escala: EscalaDaArte, turnos: readonly TurnoDaEscala[]): { email: string; motivo: 'folga' | 'ferias' } | null {
  const s = escala.supervisao ? supervisaoNoDia(dia, escala.supervisao) : null;
  if (!s) return null;
  const r = turnoDaArteNoDia(s.email, dia, { ...escala, supervisao: undefined }, turnos);
  return !r.trabalhou && (r.motivo === 'folga' || r.motivo === 'ferias') ? { email: s.email, motivo: r.motivo } : null;
}

/**
 * Trabalhou no dia? Em que turno, de que hora a que hora? A exceção de um dia (folga, troca ou plantão; a última marcada,
 * quando há mais de uma) vale por cima das férias, e as férias por cima do padrão. Sem exceção, vale o padrão: no dia
 * da semana dele, o turno dele. Quem não bate ponto (#383) tem o padrão só com os dias: trabalha o dia sem turno nem
 * horário (o turno guardado de antes não vale), e o plantão também, com o horário total do plantão do dia (#394). Quem
 * supervisiona o plantão num dia de folga trabalha nele (#394, o motivo "supervisao", sem turno nem horário).
 * @param dia AAAA-MM-DD, o dia em que o turno começa
 */
export function turnoDaArteNoDia(email: string, dia: string, escala: EscalaDaArte, turnos: readonly TurnoDaEscala[]): NoDiaDaArte {
  const r = noDiaPelaEscala(email, dia, escala, turnos);
  // #394: supervisionar o plantão num dia de folga (ou fora do padrão, ou sem padrão) conta como dia trabalhado; nas
  // férias, não (a linha da supervisão avisa)
  if (!r.trabalhou && r.motivo !== 'ferias' && escala.supervisao && supervisaoNoDia(dia, escala.supervisao)?.email === minusculo(email))
    return { trabalhou: true, motivo: 'supervisao', ...semTurno, excecao: r.excecao };
  // #394: o plantão de quem não bate ponto tem o horário total do plantão do dia
  if (r.trabalhou && r.motivo === 'plantao' && !r.turno && naoBatePonto(email, escala)) {
    const total = horarioTotalDoPlantao(dia, escala, turnos);
    if (total) return { ...r, ...total };
  }
  return r;
}

function noDiaPelaEscala(email: string, dia: string, escala: EscalaDaArte, turnos: readonly TurnoDaEscala[]): NoDiaDaArte {
  const e = minusculo(email);
  const dela = escala.excecoes.filter((x) => minusculo(x.email) === e && x.de <= dia && dia <= x.ate);
  const doDia = dela.filter((x) => x.tipo !== 'ferias').at(-1);
  const excecao = doDia ?? dela.filter((x) => x.tipo === 'ferias').at(-1) ?? null;
  const padrao = escala.padroes.find((p) => minusculo(p.email) === e);
  if (naoBatePonto(e, escala)) {
    if (excecao) return excecao.tipo === 'folga' || excecao.tipo === 'ferias' ? { trabalhou: false, motivo: excecao.tipo, excecao } : { trabalhou: true, motivo: excecao.tipo, ...semTurno, excecao };
    if (!padrao?.dias.length) return { trabalhou: false, motivo: 'sem-padrao', excecao: null };
    if (!padrao.dias.includes(diaDaSemana(dia))) return { trabalhou: false, motivo: 'fora-do-padrao', excecao: null };
    return { trabalhou: true, motivo: 'padrao', ...semTurno, excecao: null };
  }
  if (excecao) {
    if (excecao.tipo === 'folga' || excecao.tipo === 'ferias') return { trabalhou: false, motivo: excecao.tipo, excecao };
    const doPlantao = excecao.tipo === 'plantao' ? noPlantao(excecao, dia, escala, turnos) : null;
    if (doPlantao) return { trabalhou: true, motivo: excecao.tipo, ...doPlantao, excecao };
    const turno = excecao.turno ?? padrao?.turno;
    if (turno) return { trabalhou: true, motivo: excecao.tipo, ...noTurno(turno, dia, turnos), excecao };
  }
  if (!padrao?.turno) return { trabalhou: false, motivo: 'sem-padrao', excecao: null };
  if (!padrao.dias.includes(diaDaSemana(dia))) return { trabalhou: false, motivo: 'fora-do-padrao', excecao: null };
  return { trabalhou: true, motivo: 'padrao', ...noTurno(padrao.turno, dia, turnos), excecao: null };
}

/* ---------- o pedido ---------- */

const LIMITES = { observacao: 200, dias: 366 };
const turnoDaArte = (turno: unknown, turnos: readonly TurnoDaEscala[]) => typeof turno === 'string' && turnos.some((t) => t.id === turno);

/** O padrão do pedido, conferido: o turno da arte (ou null) e os dias, sem repetir e na ordem. Quem não bate ponto
    (#383) guarda só os dias: o turno sai null. */
export function padraoDoPedido(corpo: unknown, turnos: readonly TurnoDaEscala[], { semPonto = false }: { semPonto?: boolean } = {}): { padrao: Omit<PadraoDaArte, 'email'> } | { erro: string } {
  const { dias } = (corpo ?? {}) as { dias?: unknown };
  const turno = semPonto ? null : (corpo as { turno?: unknown } | null)?.turno;
  if (turno !== null && turno !== undefined && turno !== '' && !turnoDaArte(turno, turnos)) return { erro: 'Esse turno não é um dos turnos da arte.' };
  if (!Array.isArray(dias) || dias.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) return { erro: 'Os dias vão de 0 (domingo) a 6 (sábado).' };
  return { padrao: { turno: turno ? String(turno) : null, dias: [...new Set(dias as number[])].sort((a, b) => a - b) } };
}

/** A exceção do pedido, conferida: o tipo, o período (fora as férias, um dia só), o turno (na troca e no plantão) e a
    observação. Quem não bate ponto (#383) não tem turno: o plantão vai sem ele, e a troca de turno não existe. O
    plantão (#384) leva o horário da pessoa no dia: um dos turnos de plantão (guarda o horário dele junto), o horário
    escrito à mão (no padrão), ou, como antes, um turno da arte. Quem não faz plantão (#394) não fica de plantão. */
export function excecaoDoPedido(corpo: unknown, turnos: readonly TurnoDaEscala[], { semPonto = false, semPlantao = false, turnosDePlantao = [] }: { semPonto?: boolean; semPlantao?: boolean; turnosDePlantao?: readonly TurnoDaEscala[] } = {}): { excecao: Omit<ExcecaoDaArte, 'id' | 'email'> } | { erro: string } {
  const { tipo, de, ate, observacao } = (corpo ?? {}) as Record<string, unknown>;
  if (!ehTipoDeExcecaoDaArte(tipo)) return { erro: 'Tipo de exceção desconhecido (folga, férias, troca ou plantão).' };
  if (semPlantao && tipo === 'plantao') return { erro: 'Quem não faz plantão não fica de plantão (a marca fica nos Papéis).' };
  if (semPonto && tipo === 'troca') return { erro: 'Quem não bate ponto não troca de turno: marque a folga ou o plantão.' };
  const comTurno = temTurno(tipo) && !semPonto;
  const turno = comTurno ? (corpo as Record<string, unknown>).turno : null;
  if (!ehDia(de)) return { erro: 'Falta o dia.' };
  const fim = tipo === 'ferias' ? ate : de;
  if (!ehDia(fim) || fim < de) return { erro: 'O "até" é o último dia de férias, a partir do "de".' };
  if (Math.round((Date.parse(`${fim}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000) + 1 > LIMITES.dias) return { erro: `Férias longas demais (até ${LIMITES.dias} dias).` };
  const aMao = comTurno && tipo === 'plantao' && (turno === null || turno === undefined || turno === '') ? String((corpo as Record<string, unknown>).horario ?? '').trim() : '';
  if (aMao) {
    const h = lerHorario(aMao.slice(0, 40));
    if (!horarioEntendido(h)) return { erro: `O horário do plantão não é um horário ("${aMao.slice(0, 40)}").` };
  }
  if (comTurno && !aMao && (turno === null || turno === undefined || turno === '')) return { erro: 'A troca e o plantão dizem o turno.' };
  const dePlantao = tipo === 'plantao' && comTurno ? turnosDePlantao.find((t) => t.id === turno) : undefined;
  if (comTurno && tipo === 'plantao' && !aMao && !dePlantao && !turnoDaArte(turno, turnos)) return { erro: 'Esse turno não é um dos turnos de plantão.' };
  if (comTurno && tipo === 'troca' && !turnoDaArte(turno, turnos)) return { erro: 'Esse turno não é um dos turnos da arte.' };
  if (observacao !== undefined && observacao !== null && typeof observacao !== 'string') return { erro: 'Observação inválida.' };
  const obs = String(observacao ?? '').trim().replace(/\s+/g, ' ');
  if (obs.length > LIMITES.observacao) return { erro: `Observação longa demais (até ${LIMITES.observacao} letras).` };
  if (tipo === 'plantao' && comTurno) {
    const horario = aMao ? horarioNoPadrao(aMao.slice(0, 40)) : (dePlantao?.horario ?? null);
    return { excecao: { tipo, de, ate: fim, turno: aMao ? null : String(turno), horario, observacao: obs } };
  }
  return { excecao: { tipo, de, ate: fim, turno: comTurno ? String(turno) : null, observacao: obs } };
}

/* ---------- quem é da arte, os dias escritos e a semana ---------- */

/** A pessoa da arte: o papel é o Designer ou herda dele (o Produtor do design, #215). */
export const ehDaArte = (papel: string, papeis: readonly { id: string; herda?: string | null }[]) => papeis.some((p) => p.id === papel) && (papel === 'designer' || basesDe(papel, papeis).includes('designer'));

/** Os dias da semana, curtos, de domingo (0) a sábado (6). */
export const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const;
/** A ordem da tela: de segunda a domingo. */
export const ORDEM_DOS_DIAS = [1, 2, 3, 4, 5, 6, 0] as const;

/** Os dias do padrão escritos: "seg a sex", "seg, qua e sex", "todos os dias". Três ou mais seguidos viram "a". */
export function diasEscritos(dias: readonly number[]): string {
  const tem = new Set(dias);
  const ordem = ORDEM_DOS_DIAS.filter((d) => tem.has(d));
  if (!ordem.length) return 'nenhum dia';
  if (ordem.length === 7) return 'todos os dias';
  const blocos: number[][] = [];
  for (const d of ordem) {
    const ultimo = blocos.at(-1);
    if (ultimo && ORDEM_DOS_DIAS.indexOf(ultimo.at(-1) as never) + 1 === ORDEM_DOS_DIAS.indexOf(d as never)) ultimo.push(d);
    else blocos.push([d]);
  }
  const partes = blocos.flatMap((b) => (b.length >= 3 ? [`${DIAS_CURTOS[b[0]]} a ${DIAS_CURTOS[b.at(-1)!]}`] : b.map((d) => DIAS_CURTOS[d])));
  return partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}`;
}

/** Uma célula do calendário da semana: o dia e o que vale nele. */
export type CelulaDaArte = NoDiaDaArte & { dia: string };

/** A semana da arte (de segunda a domingo), para o calendário curto: uma linha por pessoa, uma célula por dia. */
export function semanaDaArte<P extends { email: string }>(pessoas: readonly P[], segunda: string, escala: EscalaDaArte, turnos: readonly TurnoDaEscala[]) {
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i));
  return { dias, linhas: pessoas.map((pessoa) => ({ pessoa, celulas: dias.map((dia): CelulaDaArte => ({ ...turnoDaArteNoDia(pessoa.email, dia, escala, turnos), dia })) })) };
}
