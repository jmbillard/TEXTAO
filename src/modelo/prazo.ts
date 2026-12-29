/* O prazo da Produção (#222): o deadline de verdade, com dia e hora, que alguém define. Não é a exibição (o dia em que
   vai ao ar) nem o dia da claquete: a chamada passa antes dela, e o "atrasou" vem só daqui. O PROMeiro guarda o prazo
   (no SQLite, como o instante ISO) e é o dono do valor: o due do card no Trello só recebe o mesmo; nada vai ao Teable.
   As horas são as de São Paulo. O mesmo módulo serve ao servidor e ao navegador: só sintaxe que o Node apaga. */

/** As horas sugeridas no balão do prazo, na ordem; a "outra" é o campo de hora livre. */
export const HORAS_DO_PRAZO = ['12:00', '15:00', '18:00', '20:00'] as const;
/** A hora de quem escolhe o dia sem ter escolhido a hora (e a do prazo de antes, que era só o dia). */
export const HORA_PADRAO = '18:00';
/** Quantos dias seguidos o balão oferece, de hoje em diante (com o domingo, #293); depois deles, o calendário do mês. */
export const DIAS_DO_BALAO = 7;

const FUSO = 'America/Sao_Paulo';
/** São Paulo não tem horário de verão desde 2019: o deslocamento é sempre -03:00. */
const DESLOCAMENTO = '-03:00';
/* Os formatos de São Paulo, criados uma vez: o toLocaleDateString com o fuso monta um formato novo a cada chamada, e a
   tela de produções conta o dia de milhares de entregas (o histórico do prazo sugerido, #293) a cada leitura. */
const DIA_EM_SAO_PAULO = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO });
const HORA_EM_SAO_PAULO = new Intl.DateTimeFormat('en-GB', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const SO_O_DIA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Um dia de verdade (AAAA-MM-DD)? */
export const ehDia = (v: unknown): v is string => typeof v === 'string' && SO_O_DIA.test(v) && new Date(`${v}T12:00:00Z`).toJSON()?.slice(0, 10) === v;
/** Uma hora (HH:MM, de 00:00 a 23:59)? */
export const ehHora = (v: unknown): v is string => typeof v === 'string' && HORA.test(v);

/** A hora que a pessoa escreveu no campo da outra hora, em 24h, no padrão do app: "15", "15h", "15:30", "15h30" ou
    "1530" → "15:30"; null quando não é uma hora. */
export function horaDigitada(texto: string): string | null {
  const m = /^(\d{1,2})(?:\s*[:hH.]?\s*(\d{2}))?\s*[hH]?$/.exec(texto.trim());
  if (!m) return null;
  const hora = `${m[1].padStart(2, '0')}:${m[2] ?? '00'}`;
  return ehHora(hora) ? hora : null;
}

/** O prazo (o instante ISO, em UTC) do dia e da hora em São Paulo; null quando o dia ou a hora não valem. */
export function prazoDe(dia: string, hora: string): string | null {
  if (!ehDia(dia) || !ehHora(hora)) return null;
  return new Date(`${dia}T${hora}:00${DESLOCAMENTO}`).toISOString();
}

/** Um prazo guardado: o instante ISO com a data e a hora. O dia sozinho (o prazo de antes do #222) não é. */
export const ehPrazo = (v: unknown): v is string => typeof v === 'string' && v.includes('T') && !Number.isNaN(Date.parse(v));

/** O dia (AAAA-MM-DD) e a hora (HH:MM) do prazo, em São Paulo. */
export function diaEHoraDoPrazo(prazo: string): { dia: string; hora: string } {
  const d = new Date(prazo);
  // a data inválida escreve "Invalid Date", como o toLocale… (o format do Intl lançaria)
  if (Number.isNaN(d.getTime())) return { dia: 'Invalid Date', hora: 'Invalid Date' };
  return { dia: DIA_EM_SAO_PAULO.format(d), hora: HORA_EM_SAO_PAULO.format(d) };
}

/** "15h", "15h30", da hora HH:MM. */
export function horaCurta(hora: string): string {
  const [h, m] = hora.split(':');
  return `${Number(h)}h${m && m !== '00' ? m : ''}`;
}

/** A data escrita com a hora ("28/12/2026, 14:00"), com a hora na forma da tela. */
export const comHoraCurta = (texto: string) => texto.replace(/\d\d:\d\d/, horaCurta);

/** O período como a célula estreita da escala escreve no celular: "8h–17h" vira "8–17"; os minutos ficam com o "h"
    ("7h30–16h30"). */
export const horasNoCelular = (periodo: string): string => periodo.replace(/h(?!\d)/g, '');

/** O prazo de antes do #222 (só o dia, AAAA-MM-DD) como o prazo de agora: o dia, às 18h de São Paulo (a hora do prazo
    do card no Trello de antes). O que já é um prazo fica; o que não é nada vira null. */
export function prazoDoDiaDeAntes(v: string | null | undefined): string | null {
  if (!v) return null;
  if (ehPrazo(v)) return new Date(v).toISOString();
  return ehDia(v) ? prazoDe(v, HORA_PADRAO) : null;
}

/** A Produção atrasou: tem prazo, ele passou e ela não foi entregue. Só o prazo diz; sem ele, nunca atrasa (a exibição
    e a claquete não contam). */
export const atrasou = (c: { prazo?: string | null; etapa: string }, agora: number = Date.now()): boolean =>
  !!c.prazo && c.etapa !== 'entregue' && ehPrazo(c.prazo) && Date.parse(c.prazo) < agora;

/** O dia do plantão (#293): o sábado e o domingo. */
export const ehPlantao = (dia: string) => [0, 6].includes(new Date(`${dia}T12:00:00Z`).getUTCDay());

/** Os dias do balão do prazo: de hoje em diante, seguidos, com o domingo (#293: o sábado e o domingo são o plantão). */
export function diasDoBalao(hoje: string, n = DIAS_DO_BALAO): string[] {
  return Array.from({ length: n }, (_, i) => vizinho(hoje, i));
}

/* ---------- o calendário do mês do balão do prazo (#293: os prazos longos) ---------- */

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** O mês no seletor de período, em toda tela e largura: " dez" (três letras, minúsculas, sem "de" e sem ponto). */
export const mesDoPeriodo = (d: Date) => ` ${MESES[d.getMonth()].slice(0, 3)}`;
/** O mês por inteiro, do que o seletor escreve, para o leitor de tela: " dez" → " de dezembro" ("" fica ""). */
export const mesFaladoDoPeriodo = (mes: string) => mes && ` de ${MESES.find((m) => m.startsWith(mes.trim()))}`;
/** O mês (AAAA-MM) `n` meses depois (antes, com `n` negativo). */
export function mesVizinho(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}
/** "dezembro de 2026", do mês AAAA-MM. */
export function mesPorExtenso(mes: string): string {
  const [a, m] = mes.split('-').map(Number);
  return `${MESES[m - 1]} de ${a}`;
}
/** As semanas do mês (AAAA-MM), de domingo a sábado: cada dia AAAA-MM-DD, e null nos buracos antes do 1 e depois do último. */
export function semanasDoMes(mes: string): (string | null)[][] {
  const primeiro = `${mes}-01`;
  const antes = new Date(`${primeiro}T12:00:00Z`).getUTCDay();
  const dias: (string | null)[] = Array.from({ length: antes }, () => null);
  for (let d = primeiro; d.startsWith(mes); d = vizinho(d, 1)) dias.push(d);
  while (dias.length % 7) dias.push(null);
  return Array.from({ length: dias.length / 7 }, (_, i) => dias.slice(i * 7, i * 7 + 7));
}

/* ---------- como a tela escreve (o mesmo no card, na linha da busca e no card aberto) ---------- */

const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/** O dia de hoje (AAAA-MM-DD) em São Paulo. */
export const hojeEmSaoPaulo = () => DIA_EM_SAO_PAULO.format(new Date());
/** O dia de Brasília como uma data do aparelho: o meio-dia local do dia que é hoje em São Paulo. É o "agora" das contas
    de dia da Agenda e da fila (#437), que leem os campos locais da data: em qualquer fuso, o hoje é o de Brasília. */
export function diaDeBrasilia(agora = new Date()): Date {
  const [a, m, d] = DIA_EM_SAO_PAULO.format(agora).split('-').map(Number);
  return new Date(a, m - 1, d, 12);
}
/** Quanto falta (ms) para o dia virar em Brasília. */
export const ateAViradaEmBrasilia = (agora = Date.now()) => Date.parse(`${vizinho(DIA_EM_SAO_PAULO.format(agora), 1)}T00:00:00${DESLOCAMENTO}`) - agora;
const vizinho = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** "qua 25/11", do dia AAAA-MM-DD. */
export function diaComASemana(dia: string) {
  const d = new Date(`${dia}T12:00:00Z`);
  return `${DIAS_CURTOS[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
}
/** O dia como a tela escreve: "hoje", "amanhã", "ontem", "qua 25/11". */
export function diaEscrito(dia: string, hoje: string) {
  return dia === hoje ? 'hoje' : dia === vizinho(hoje, 1) ? 'amanhã' : dia === vizinho(hoje, -1) ? 'ontem' : diaComASemana(dia);
}
const DIAS_POR_EXTENSO = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
/** Quantos dias do dia `de` ao dia `ate` (AAAA-MM-DD). */
const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);
/**
 * O quando de um evento que já passou, como a linha do tempo escreve (#295), pelo relógio de São Paulo: "hoje 12h18",
 * "ontem 17h40"; até seis dias atrás, o dia da semana ("seg 9h12"); antes disso, a data ("24/11 9h12", com o ano
 * quando é outro). O `completo` ("segunda-feira, 30/11/2026 às 9h12") vai no `title`.
 */
export function quandoEscrito(iso: string, agora: number = Date.now()): { curto: string; completo: string } {
  if (Number.isNaN(Date.parse(iso))) return { curto: iso, completo: iso };
  const { dia, hora } = diaEHoraDoPrazo(iso);
  const hoje = DIA_EM_SAO_PAULO.format(agora);
  const [a, m, d] = dia.split('-');
  const semana = new Date(`${dia}T12:00:00Z`).getUTCDay();
  const atras = diasEntre(dia, hoje);
  const quando = atras === 0 ? 'hoje' : atras === 1 ? 'ontem' : atras > 1 && atras < 7 ? DIAS_CURTOS[semana] : `${d}/${m}${a === hoje.slice(0, 4) ? '' : `/${a}`}`;
  return { curto: `${quando} ${horaCurta(hora)}`, completo: `${DIAS_POR_EXTENSO[semana]}, ${d}/${m}/${a} às ${horaCurta(hora)}` };
}
/** O prazo como a tela escreve (#222): "seg 30/11 · 15h", "hoje · 12h". O de antes, só o dia: "sex 4/12". */
export function prazoEscrito(prazo: string, hoje = hojeEmSaoPaulo()) {
  if (!ehPrazo(prazo)) return ehDia(prazo) ? diaEscrito(prazo, hoje) : prazo;
  const { dia, hora } = diaEHoraDoPrazo(prazo);
  return `${diaEscrito(dia, hoje)} · ${horaCurta(hora)}`;
}
