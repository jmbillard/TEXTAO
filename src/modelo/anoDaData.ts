/* O ano de uma data escrita só com o dia e o mês (a claquete, o card de filme, a coluna da prévia, o roteiro que chega
   de fora). A regra, uma só para o servidor e a tela: vale o ano do dia de referência, que é o do próprio registro (a
   exibição, a pauta, a entrada) ou, sem ele, hoje em Brasília; a data que ficaria a mais de 9 meses dele vai para o ano
   vizinho. Em 1/1/2027, "26/12" é 26/12/2026; em 28/12/2026, "2/1" é 2/1/2027; em 20/5/2026, "5/12" é 5/12/2026. */

/** Até onde a data fica no ano da referência, para a frente e para trás: em dias ou, com `emMeses`, pelo número do mês. */
export interface Folga {
  frente: number;
  atras: number;
  emMeses?: true;
}
const NOVE_MESES = 274;
/** A folga de sempre. */
export const FOLGA: Folga = { frente: NOVE_MESES, atras: NOVE_MESES };
/** A da claquete: a data que passou há meio ano já é a do ano que vem ("2/5" lido em novembro é maio seguinte). */
export const FOLGA_DA_CLAQUETE: Folga = { frente: NOVE_MESES, atras: 182 };
/** A dos cards de filme, da coluna da prévia e do "já foi exibida": até 6 meses de diferença, para os dois lados. */
export const FOLGA_DE_MEIO_ANO: Folga = { frente: 6, atras: 6, emMeses: true };
/** Sem folga: o ano que deixa a data mais perto, para quem tem um dia vizinho de referência (a linha da pauta, a semana). */
export const MAIS_PERTO = null;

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

/** O dia e o mês (AAAA-MM-DD) no ano da referência ou, fora da folga, no vizinho; '' quando a data não existe. */
export function noAnoDaReferencia(dia: number, mes: number, referencia: string, folga: Folga | null = FOLGA): string {
  const datas = nosAnosPerto(dia, mes, referencia);
  const noAno = datas.find((iso) => iso.startsWith(referencia.slice(0, 4)));
  if (folga && noAno) {
    const longe = folga.emMeses ? mes - Number(referencia.slice(5, 7)) : diasEntre(referencia, noAno);
    if (longe > folga.frente) return datas.find((iso) => iso < noAno) ?? noAno;
    if (-longe > folga.atras) return datas.find((iso) => iso > noAno) ?? noAno;
    return noAno;
  }
  const longe = (iso: string) => Math.abs(diasEntre(referencia, iso));
  return datas.reduce((melhor, iso) => (!melhor || longe(iso) < longe(melhor) ? iso : melhor), '');
}
