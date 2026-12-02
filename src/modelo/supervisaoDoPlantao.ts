/* A supervisão do plantão da arte (#384): quem supervisiona o plantão de cada fim de semana. É um rodízio entre as
   pessoas marcadas ("Supervisiona plantão", na escala da arte; a marca não mexe nos papéis): uma pessoa por fim de
   semana (o sábado e o domingo), na ordem que quem cuida da escala definiu, a partir de uma data de início. Por cima
   dele, as exceções à mão: a troca do supervisor de um fim de semana e o supervisor de um feriado (um dia fora do fim
   de semana). O rodízio continua depois da exceção, sem se deslocar: a exceção só troca aquele fim de semana. As regras
   sem rede, as mesmas no servidor e no navegador (só sintaxe que o Node apaga). */

/** O rodízio: as pessoas marcadas, na ordem (pelo e-mail), e o dia de início (AAAA-MM-DD; null, sem rodízio). */
export interface RodizioDaSupervisao {
  ordem: readonly string[];
  inicio: string | null;
}

/** Uma exceção à mão: o dia (o sábado do fim de semana, ou o feriado) e quem supervisiona. */
export interface TrocaDaSupervisao {
  id: string;
  dia: string;
  email: string;
}

/** O rodízio e as exceções, na ordem em que foram marcadas (a última do mesmo dia vale por cima). */
export interface SupervisaoDoPlantao {
  rodizio: RodizioDaSupervisao;
  trocas: readonly TrocaDaSupervisao[];
}

/** Quem supervisiona no dia: pelo rodízio ou pela troca à mão (a troca vem junto, para o desfazer). */
export type SupervisaoNoDia = { email: string; motivo: 'rodizio' | 'troca'; troca: TrocaDaSupervisao | null };

const minusculo = (email: unknown) => String(email ?? '').trim().toLowerCase();
const somarDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaDaSemana = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const entre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);
const DIA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const ehDia = (d: unknown): d is string => typeof d === 'string' && DIA_ISO.test(d) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d;

/** O dia é do fim de semana (o sábado ou o domingo). */
export const ehFimDeSemana = (dia: string) => [0, 6].includes(diaDaSemana(dia));

/** A chave do dia na supervisão: o fim de semana é um só (o sábado); o dia de semana (o feriado) é ele mesmo. */
export const chaveDaSupervisao = (dia: string) => (diaDaSemana(dia) === 0 ? somarDias(dia, -1) : dia);

/** Um plantão da arte (#389): a chave (o sábado do fim de semana, ou o feriado) e os dias dele. */
export interface PlantaoDaArte {
  chave: string;
  dias: string[];
}
/**
 * O plantão que começa no dia (#389): o fim de semana (o dia é o sábado) ou o feriado (o dia de semana com o supervisor
 * do feriado, uma troca da supervisão). O domingo é do fim de semana que começou no sábado. null: nenhum começa ali.
 * O plantão de um dia qualquer é `plantaoQueComecaEm(chaveDaSupervisao(dia), trocas)`.
 */
export function plantaoQueComecaEm(dia: string, trocas: readonly Pick<TrocaDaSupervisao, 'dia'>[] = []): PlantaoDaArte | null {
  const semana = diaDaSemana(dia);
  if (semana === 6) return { chave: dia, dias: [dia, somarDias(dia, 1)] };
  if (semana !== 0 && trocas.some((t) => t.dia === dia)) return { chave: dia, dias: [dia] };
  return null;
}

/** O sábado do primeiro fim de semana do rodízio: o do início, quando ele cai no fim de semana; senão, o seguinte. */
const primeiroSabado = (inicio: string) => (ehFimDeSemana(inicio) ? chaveDaSupervisao(inicio) : somarDias(inicio, 6 - diaDaSemana(inicio)));

/** Quem o rodízio põe no dia: só no fim de semana, a partir do início, uma pessoa da ordem por fim de semana. */
export function supervisorDoRodizio(dia: string, { ordem, inicio }: RodizioDaSupervisao): string | null {
  if (!ehFimDeSemana(dia) || !inicio || !ordem.length) return null;
  const semanas = entre(primeiroSabado(inicio), chaveDaSupervisao(dia)) / 7;
  return semanas < 0 ? null : minusculo(ordem[semanas % ordem.length]);
}

/** Quem supervisiona no dia: a troca à mão (a última do dia), senão o rodízio; ninguém, null. */
export function supervisaoNoDia(dia: string, { rodizio, trocas }: SupervisaoDoPlantao): SupervisaoNoDia | null {
  const chave = chaveDaSupervisao(dia);
  const troca = trocas.filter((t) => t.dia === chave).at(-1);
  if (troca) return { email: minusculo(troca.email), motivo: 'troca', troca };
  const email = supervisorDoRodizio(dia, rodizio);
  return email ? { email, motivo: 'rodizio', troca: null } : null;
}

/** Os dias (dos pedidos) em que a pessoa supervisiona o plantão. */
export const diasQueSupervisiona = (email: string, dias: readonly string[], supervisao: SupervisaoDoPlantao): string[] => dias.filter((d) => supervisaoNoDia(d, supervisao)?.email === minusculo(email));

/* ---------- o pedido ---------- */

/** O rodízio do pedido, conferido: as pessoas da arte (sem repetir, na ordem) e o início (ou null). */
export function rodizioDoPedido(corpo: unknown, daArte: readonly string[]): { rodizio: { ordem: string[]; inicio: string | null } } | { erro: string } {
  const { ordem, inicio } = (corpo ?? {}) as Record<string, unknown>;
  if (!Array.isArray(ordem)) return { erro: 'A ordem do rodízio é uma lista de pessoas.' };
  const emails = [...new Set(ordem.map(minusculo))];
  const daEquipe = new Set(daArte.map(minusculo));
  if (emails.some((e) => !daEquipe.has(e))) return { erro: 'Só quem é da arte supervisiona o plantão.' };
  if (inicio !== null && inicio !== undefined && inicio !== '' && !ehDia(inicio)) return { erro: 'O início do rodízio é um dia (AAAA-MM-DD).' };
  return { rodizio: { ordem: emails, inicio: inicio ? String(inicio) : null } };
}

/** A troca do pedido, conferida: o dia vira a chave (o sábado do fim de semana) e a pessoa é uma das marcadas. */
export function trocaDoPedido(corpo: unknown, marcados: readonly string[]): { troca: { dia: string; email: string } } | { erro: string } {
  const { dia, email } = (corpo ?? {}) as Record<string, unknown>;
  if (!ehDia(dia)) return { erro: 'Falta o dia (AAAA-MM-DD).' };
  const e = minusculo(email);
  if (!marcados.some((m) => minusculo(m) === e)) return { erro: 'Só quem está marcado para supervisionar o plantão.' };
  return { troca: { dia: chaveDaSupervisao(dia), email: e } };
}
