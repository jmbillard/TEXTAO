/* O dia de um card na Agenda da Fila, a mesma conta no navegador (`diaDe`, src/ui/fila.ts) e no servidor, que só lê as
   Produções das semanas pedidas (GET /api/producoes/agenda). Só sintaxe que o Node apaga. */
import { diaEHoraDoPrazo } from './prazo.ts';

/** O que decide o dia de cada card na agenda: a exibição (o padrão), a entrada na produção da arte ou a entrega. */
export type CriterioDaAgenda = 'exibicao' | 'entrada' | 'entrega';

/** O dia de um instante ISO em Brasília, em qualquer aparelho (#448, como o "hoje" do #437); vazio se não for uma data. */
export const diaDoInstante = (s: string | null | undefined) => (s && !Number.isNaN(Date.parse(s)) ? diaEHoraDoPrazo(s).dia : '');

export interface DatasNaAgenda {
  /** o dia em que vai ao ar (AAAA-MM-DD), ou vazio */
  exibicao: string;
  entrada?: string | null;
  entrega?: string | null;
  prazo?: string | null;
}

/** O dia (ISO) em que o card fica pelo critério, ou vazio ("sem data"). Por entrega, o que saiu fica no dia em que
    saiu; o que não saiu, no dia do prazo (#222) ou, sem ele, no da exibição. */
export function diaNaAgenda({ exibicao, entrada, entrega, prazo }: DatasNaAgenda, criterio: CriterioDaAgenda): string {
  if (criterio === 'entrada') return diaDoInstante(entrada);
  if (criterio === 'entrega') return diaDoInstante(entrega) || diaDoInstante(prazo) || exibicao;
  return exibicao;
}
