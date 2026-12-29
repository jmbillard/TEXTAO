/* Quem levou o card no ar: a pessoa ou a tela. Só muda de coluna o card que a pessoa levou, pelo ponteiro ou pela rolagem
   que ela pediu (o card encostado na borda, a roda do mouse). A coluna que chega sozinha embaixo do ponteiro parado (o
   Tempo real, a vaga abrindo) não conta. Vale no dedo, na caneta e no mouse. */
import type { Ponto } from './miraDoArrasto';

/** Quanto o ponteiro anda para ser a pessoa levando o card: na direção da borda, ou depois que a tela mudou embaixo (px). */
const LEVAR = 24;
/** Até aqui de onde o card subiu, é o mesmo ponto: o tremor da mão (px). */
const MESMO_PONTO = 10;
/** De volta perto de onde o card subiu, quanto esperar até a borda rolar (ms). */
const ESPERA_NA_VOLTA = 400;

const longe = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y);

export type Borda = 'cima' | 'baixo' | 'esquerda' | 'direita';

/**
 * @param o.subiuEm onde o ponteiro estava quando o card subiu
 * @param o.coluna a coluna de onde o card saiu
 * @param o.sob (ponto) => a coluna embaixo do ponto agora, ou null fora delas
 */
export function criarLevada({ subiuEm, coluna, sob }: { subiuEm: Ponto; coluna: string; sob: (p: Ponto) => string | null }) {
  /** a coluna até onde a pessoa levou o card */
  let levado: string | null = coluna;
  let ultimo = subiuEm;
  /** onde o ponteiro estava quando a tela trocou a coluna embaixo dele */
  let trocouEm: Ponto | null = null;
  let rolou = false;
  let pertoDesde: number | null = null;
  /** o mais longe de cada borda a que o ponteiro chegou */
  let [xMin, xMax, yMin, yMax] = [subiuEm.x, subiuEm.x, subiuEm.y, subiuEm.y];

  return {
    /** O ponteiro andou até `p`, ou está ali. Diz se a coluna embaixo dele é a que a pessoa escolheu. */
    foi(p: Ponto): boolean {
      [xMin, xMax, yMin, yMax] = [Math.min(xMin, p.x), Math.max(xMax, p.x), Math.min(yMin, p.y), Math.max(yMax, p.y)];
      if (longe(p, subiuEm) > LEVAR) pertoDesde = null;
      else pertoDesde ??= performance.now();
      const agora = sob(p);
      if (agora !== levado) {
        // o ponto anterior também está na coluna nova: foi ela que se mexeu
        if (!trocouEm && sob(ultimo) === agora) trocouEm = ultimo;
        ultimo = p;
        if (trocouEm && longe(p, trocouEm) <= LEVAR) return false;
      }
      ultimo = p;
      trocouEm = null;
      levado = agora;
      return true;
    },
    /** A rolagem que a pessoa pediu andou com o ponteiro parado: o que ficou embaixo dele vale. */
    rolouPelaPessoa() {
      rolou = true;
      trocouEm = null;
      levado = sob(ultimo);
    },
    /** O ponteiro está onde o card subiu: soltar ali não muda nada. */
    noMesmoPonto: (p: Ponto) => !rolou && longe(p, subiuEm) <= MESMO_PONTO,
    /** A pessoa levou o card na direção da borda; o card que subiu já perto dela não faz a tela rolar. */
    rumoA(borda: Borda): boolean {
      const andou = { cima: yMax - ultimo.y, baixo: ultimo.y - yMin, esquerda: xMax - ultimo.x, direita: ultimo.x - xMin }[borda];
      if (andou < LEVAR) return false;
      return rolou || pertoDesde === null || performance.now() - pertoDesde >= ESPERA_NA_VOLTA;
    },
  };
}
