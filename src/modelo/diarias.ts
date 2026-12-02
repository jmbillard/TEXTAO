/* As diárias de cada Produção (#225): os dias trabalhados na peça, do pegou ao entregue (ou até agora, na peça em
   andamento), pela escala da arte (#224, turnoDaArteNoDia). Contadas por peça, não por pessoa: em cada dia de turno,
   vale a maior fração entre os designers da peça (dois designers no mesmo dia contam uma vez). A fração de um dia é a
   parte do turno que cai dentro do período da peça: os dias inteiros do meio contam 1, e o dia do começo e o do fim,
   só as horas dentro do turno (4h30 de um turno de 9h: 0,5). A folga, as férias e o dia fora do padrão não contam; o
   plantão conta. A Noite (16h às 0h30) conta no dia em que começou. #366: quando nenhum designer da peça tem a escala
   da arte em nenhum dia do período (sem padrão com turno e sem exceção: o "sem escala" da Minha escala), a conta não é
   0, é "sem escala"; o 0 fica para quando havia escala. #383: quem não bate ponto não tem horário: cada dia que ele
   trabalha (o do padrão e o do plantão) e que toca o período da peça conta 1 inteiro; a regra da maior fração entre os
   designers continua. #394: a ponta (o primeiro ou o último dia, que a peça não ocupa inteiro) sem horário só conta se a
   peça ficou nela ao menos meio dia (12 horas); quando nenhum dia conta assim (das 23h50 à 0h10), conta 1, o dia em
   que ela mais ficou. Regra sem rede (só sintaxe que o Node apaga). */
import { turnoDaArteNoDia, type EscalaDaArte } from './escalaDaArte.ts';
import type { TurnoDaEscala } from './escala.ts';

/** A peça cujos designers não têm a escala da arte em nenhum dia do período (#366): não se sabe, não é 0. */
export const SEM_ESCALA = 'sem escala';
export type Diarias = number | typeof SEM_ESCALA;

/** São Paulo não tem horário de verão desde 2019: o deslocamento é sempre -03:00. */
const SP = '-03:00';
const DIA = 86_400_000;
/** #394: meio dia, em milissegundos: a ponta sem horário que a peça ocupa por menos que isso não conta. */
const MEIO_DIA = 12 * 3_600_000;
const instante = (local: string) => Date.parse(`${local}:00${SP}`);
const diaEmSP = (t: number) => new Date(t - 3 * 3_600_000).toISOString().slice(0, 10);
const somarDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DIA).toISOString().slice(0, 10);

/** A parte do intervalo [de, ate) que cai dentro de [inicio, fim), de 0 a 1. */
const fracao = (de: number, ate: number, inicio: number, fim: number) => (ate > de ? Math.max(0, Math.min(ate, fim) - Math.max(de, inicio)) / (ate - de) : 0);

/**
 * As diárias da peça.
 * @param o.pegouEm quando um designer pegou (ISO); sem ele, null
 * @param o.entregueEm quando foi entregue (ISO); sem ele, conta até `agora`
 * @param o.designers os e-mails dos designers da peça que estão na escala da arte; sem nenhum, null
 * @param o.escala o padrão e as exceções (ao menos as que tocam o período)
 * @returns as diárias com duas casas; "sem escala" (#366) quando nenhum designer tem a escala em nenhum dia do período;
 *   null quando não dá para contar
 */
export function diariasDaPeca({ pegouEm, entregueEm, agora, designers, escala, turnos }: { pegouEm: string | null; entregueEm: string | null; agora: string; designers: readonly string[]; escala: EscalaDaArte; turnos: readonly TurnoDaEscala[] }): Diarias | null {
  const inicio = pegouEm ? Date.parse(pegouEm) : NaN;
  const fim = Date.parse(entregueEm ?? agora);
  if (Number.isNaN(inicio) || Number.isNaN(fim) || !designers.length) return null;
  if (fim <= inicio) return 0;
  // o valor de cada dia (a maior fração entre os designers)
  const valores = new Map<string, number>();
  // #394: o dia sem horário (de quem não bate ponto, ou da supervisão) que a peça não ocupa inteiro (a ponta) só conta
  // com meio dia ou mais; quando nenhum conta, conta o dia em que a peça mais ficou
  let contouSemHorario = false;
  let melhorSemHorario: { dia: string; ms: number } | null = null;
  // #366: algum designer tem a escala (o padrão com turno ou uma exceção) em algum dia do período
  let comEscala = false;
  // desde a véspera do pegou: a Noite da véspera ainda corre de madrugada
  for (let dia = somarDias(diaEmSP(inicio), -1); dia <= diaEmSP(fim); dia = somarDias(dia, 1)) {
    let maior = 0;
    for (const email of designers) {
      const r = turnoDaArteNoDia(email, dia, escala, turnos);
      if (r.motivo !== 'sem-padrao') comEscala = true;
      if (!r.trabalhou) continue;
      // #383: quem não bate ponto trabalha o dia sem turno: o dia que a peça ocupa inteiro conta 1; a ponta (#394), com
      // meio dia ou mais
      if (!r.turno) {
        const [de, ate] = [instante(`${dia}T00:00`), instante(`${somarDias(dia, 1)}T00:00`)];
        const ms = Math.max(0, Math.min(ate, fim) - Math.max(de, inicio));
        if (ms <= 0) continue;
        if (ms >= MEIO_DIA || ms >= ate - de) {
          maior = 1;
          contouSemHorario = true;
        } else if (!melhorSemHorario || ms > melhorSemHorario.ms) melhorSemHorario = { dia, ms };
        continue;
      }
      // o turno sem horário legível (saiu da Configuração) vale o dia inteiro
      const [de, ate] = r.inicio && r.fim ? [instante(r.inicio), instante(r.fim)] : [instante(`${dia}T00:00`), instante(`${somarDias(dia, 1)}T00:00`)];
      maior = Math.max(maior, fracao(de, ate, inicio, fim));
    }
    valores.set(dia, maior);
  }
  if (!contouSemHorario && melhorSemHorario) valores.set(melhorSemHorario.dia, 1);
  const soma = [...valores.values()].reduce((a, b) => a + b, 0);
  return comEscala ? Math.round(soma * 100) / 100 : SEM_ESCALA;
}

/** As diárias como o card aberto universal escreve (#233), discretas: "1,5 diária", "2 diárias"; a peça em andamento,
    "até agora". Sem escala (#366), "sem escala". Sem o número (null), nada. */
export function diariasEscritas(d: { valor: Diarias; ateAgora: boolean } | null): string {
  if (!d) return '';
  if (d.valor === SEM_ESCALA) return SEM_ESCALA;
  const n = d.valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return `${n} ${d.valor >= 2 ? 'diárias' : 'diária'}${d.ateAgora ? ' até agora' : ''}`;
}

/** O title do "sem escala" no card (#366): quem está sem escala ("Sem escala: Ana, Rui e Lia"); sem nomes, nada. */
export function tituloDoSemEscala(nomes: readonly string[] | undefined): string | undefined {
  const n = [...new Set((nomes ?? []).map((x) => x.trim()).filter(Boolean))];
  if (!n.length) return undefined;
  return `Sem escala: ${n.length > 1 ? `${n.slice(0, -1).join(', ')} e ${n.at(-1)}` : n[0]}`;
}
