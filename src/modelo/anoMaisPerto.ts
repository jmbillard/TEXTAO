/* O ano de uma data escrita só com o dia e o mês (a claquete, o card de filme, a coluna da prévia, o roteiro que chega
   de fora). A regra, uma só para o servidor e a tela: vale o ano que deixa a data mais perto do dia de referência, que é
   o do próprio registro (a exibição, a pauta, a entrada) ou, sem ele, hoje em Brasília. Em 1/1/2027, "26/12" é
   26/12/2026; em 28/12/2026, "2/1" é 2/1/2027. */

const doisDigitos = (n: number) => String(n).padStart(2, '0');
const meioDia = (iso: string) => Date.parse(`${iso}T12:00:00Z`);

/** Quantos dias do dia `de` ao dia `ate` (AAAA-MM-DD). */
export const diasEntre = (de: string, ate: string) => Math.round((meioDia(ate) - meioDia(de)) / 864e5);

/** O dia e o mês no ano da referência (AAAA-MM-DD), no de antes e no de depois; só as datas que existem (29/2). */
export function nosAnosPerto(dia: number, mes: number, referencia: string): string[] {
  const ano = Number(referencia.slice(0, 4));
  return [ano - 1, ano, ano + 1]
    .map((a) => `${a}-${doisDigitos(mes)}-${doisDigitos(dia)}`)
    .filter((iso) => {
      const d = new Date(`${iso}T12:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.getUTCDate() === dia;
    });
}

/** O dia e o mês (AAAA-MM-DD) no ano que os deixa mais perto da referência; '' quando a data não existe. */
export function noAnoMaisPerto(dia: number, mes: number, referencia: string): string {
  const longe = (iso: string) => Math.abs(diasEntre(referencia, iso));
  return nosAnosPerto(dia, mes, referencia).reduce((melhor, iso) => (!melhor || longe(iso) < longe(melhor) ? iso : melhor), '');
}
