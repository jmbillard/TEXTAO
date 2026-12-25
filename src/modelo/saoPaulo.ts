/* O dia e a hora de São Paulo, com um formatador só (#507): o `toLocaleDateString` com o fuso monta um formatador a cada
   chamada, umas 30 vezes mais caro que a conta. As listas do servidor leem o dia e a hora milhares de vezes por pedido. */
const FUSO = 'America/Sao_Paulo';
const DIA = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO });
const HORA = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

// a data inválida escreve "Invalid Date", como o toLocale… (o format do Intl lançaria)
const escrever = (formato: Intl.DateTimeFormat, d: Date) => (Number.isNaN(d.getTime()) ? 'Invalid Date' : formato.format(d));

/** O dia (AAAA-MM-DD) de um instante, em São Paulo. */
export const diaEmSaoPaulo = (instante: Date | number | string = Date.now()) => escrever(DIA, new Date(instante));
/** A hora ("09:05") de um instante, em São Paulo. */
export const horaEmSaoPaulo = (instante: Date) => escrever(HORA, instante);
