/* A seção EDIÇÃO do card aberto (#439): as linhas da Pauta em que a claquete está, com as entradas seguidas do mesmo
   editor juntas numa só. Os dias delas vão juntos ("qua 2/12 – qui 3/12 hoje"), e as versões das pautas juntadas se
   acumulam, só as da pauta (o código que o PROMeiro conhece; o título nunca dá versão). Regras puras. */
import { codigoDasVersoes, letraDoPadrao, lerVersoesConhecidas, type Versao } from './pauta.ts';
import { horaCurta } from './prazo.ts';

/** Uma linha da Pauta em que a claquete está, como o card a recebe. */
export interface LinhaDaEdicao {
  dia: string;
  editor: string;
  /** a claquete como a Pauta a escreve */
  claquete: string;
  turno: { inicio: string; fim?: string } | null;
}

/** Uma entrada da seção: o mesmo editor em linhas seguidas da Pauta. */
export interface EntradaDaEdicao<L extends LinhaDaEdicao = LinhaDaEdicao> {
  editor: string;
  /** os dias, em ordem, sem repetir */
  dias: string[];
  /** o código das versões das pautas juntadas, no padrão ("(MA)"); '' sem versão */
  versao: string;
  /** os turnos ("6h–15h"), na ordem em que aparecem, sem repetir */
  turnos: string[];
  /** as linhas juntadas, em ordem */
  linhas: L[];
}

/** O turno como as telas escrevem a hora: "14h–22h", "8h30–17h"; sem o fim, só o começo. O guardado segue HH:MM. */
export const turnoEscrito = (t: { inicio: string; fim?: string | null } | null | undefined) => (t ? [t.inicio, t.fim].filter(Boolean).map((h) => horaCurta(h!)).join('–') : '');

/**
 * As entradas da seção EDIÇÃO (#439): as linhas pelo dia e, entre as seguidas, as do mesmo editor numa entrada só. O
 * mesmo editor depois de outro abre outra entrada. As versões são as das pautas juntadas, sem repetir, na ordem de
 * exibição.
 */
export function entradasDaEdicao<L extends LinhaDaEdicao>(linhas: readonly L[]): EntradaDaEdicao<L>[] {
  const ordem = [...linhas].sort((a, b) => a.dia.localeCompare(b.dia));
  const grupos: L[][] = [];
  for (const l of ordem) {
    const ultimo = grupos.at(-1);
    if (ultimo && ultimo[0].editor === l.editor) ultimo.push(l);
    else grupos.push([l]);
  }
  return grupos.map((g) => {
    const versoes: Versao[] = g.flatMap((l) => lerVersoesConhecidas(l.claquete, l.dia).versoes);
    const unicas = [...new Map(versoes.map((v) => [letraDoPadrao(v.codigo).toUpperCase(), v])).values()];
    return {
      editor: g[0].editor,
      dias: [...new Set(g.map((l) => l.dia))],
      versao: juntarCodigos(unicas),
      turnos: [...new Set(g.map((l) => turnoEscrito(l.turno)).filter(Boolean))],
      linhas: g,
    };
  });
}

/** O código das versões juntadas: o MNT (inteiro) não se mistura às letras; com ele e letras, os dois lado a lado. */
function juntarCodigos(versoes: readonly Versao[]): string {
  const inteiras = versoes.filter((v) => letraDoPadrao(v.codigo).length > 1);
  const letras = versoes.filter((v) => !inteiras.includes(v));
  return [codigoDasVersoes(letras), ...inteiras.map((v) => codigoDasVersoes([v]))].filter(Boolean).join(' ');
}

/**
 * A edição mais próxima de hoje (#441), a que a Edição recolhida mostra: a primeira com um dia de hoje em diante (a em
 * curso ou a próxima); se todas passaram, a última. `outras` é quantas mais a seção tem (o "+N"). Sem entradas, null.
 */
export function edicaoMaisProxima<L extends LinhaDaEdicao>(entradas: readonly EntradaDaEdicao<L>[], hoje: string): { entrada: EntradaDaEdicao<L>; outras: number } | null {
  if (!entradas.length) return null;
  const entrada = entradas.find((e) => e.dias.some((d) => d >= hoje)) ?? entradas[entradas.length - 1];
  return { entrada, outras: entradas.length - 1 };
}

const DIA_MS = 86_400_000;
const seguinte = (iso: string) => new Date(Date.parse(`${iso}T12:00:00Z`) + DIA_MS).toISOString().slice(0, 10);

/** Os dias (em ordem, sem repetir) em trechos de dias seguidos: "2/12 – 3/12" é um trecho; um dia solto, outro. */
export function trechosDosDias(dias: readonly string[]): { de: string; ate: string }[] {
  const trechos: { de: string; ate: string }[] = [];
  for (const d of dias) {
    const ultimo = trechos.at(-1);
    if (ultimo && seguinte(ultimo.ate) === d) ultimo.ate = d;
    else trechos.push({ de: d, ate: d });
  }
  return trechos;
}
