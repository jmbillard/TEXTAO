/* Quem levou o item no ar: a pessoa ou a tela. Só muda de lugar o que a pessoa levou, pelo ponteiro ou pela rolagem que
   ela pediu (o item encostado na borda, a roda do mouse). O lugar que chega sozinho embaixo do ponteiro parado (o Tempo
   real, a vaga abrindo) não conta. Vale no dedo, na caneta e no mouse, no quadro das Produções e no `useArrastar`. */
import type { Ponto } from './miraDoArrasto';

/** Quanto o ponteiro anda para ser a pessoa levando o item: na direção da borda, ou depois que a tela mudou embaixo (px). */
const LEVAR = 24;
/** Até aqui de onde o item subiu, é o mesmo ponto: o tremor da mão (px). */
const MESMO_PONTO = 10;
/** A quanto da borda o item chegou nela (px). */
const QUASE_NA_BORDA = 6;
/** A rolagem que vem até aqui depois da roda do mouse é dela (ms). */
const RODA = 400;

const longe = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y);

export type Borda = 'cima' | 'baixo' | 'esquerda' | 'direita';

/**
 * @param o.subiuEm onde o ponteiro estava quando o item subiu
 * @param o.lugar o lugar de onde ele saiu, como o `sob` escreve
 * @param o.area onde estavam as quatro bordas que rolam a tela quando ele subiu
 * @param o.sob (ponto) => o lugar embaixo do ponto agora, ou null fora deles
 */
export function criarLevada({ subiuEm, lugar, area, sob }: { subiuEm: Ponto; lugar: string | null; area: Record<Borda, number>; sob: (p: Ponto) => string | null }) {
  /** o lugar até onde a pessoa levou o item */
  let levado = lugar;
  let ultimo = subiuEm;
  /** onde o ponteiro estava quando a tela trocou o lugar embaixo dele */
  let trocouEm: Ponto | null = null;
  let rodaEm = -Infinity;
  let pelaRoda = false;
  const espaco = { cima: subiuEm.y - area.cima, baixo: area.baixo - subiuEm.y, esquerda: subiuEm.x - area.esquerda, direita: area.direita - subiuEm.x };

  /** A rolagem que a pessoa pediu andou com o ponteiro parado: o que ficou embaixo dele vale. */
  const rolouPelaBorda = () => {
    trocouEm = null;
    levado = sob(ultimo);
  };

  return {
    /** O ponteiro andou até `p`, ou está ali. Diz se o lugar embaixo dele é o que a pessoa escolheu. */
    foi(p: Ponto): boolean {
      const agora = sob(p);
      if (agora !== levado) {
        // o ponto anterior também está no lugar novo: foi ele que se mexeu
        if (!trocouEm && sob(ultimo) === agora) trocouEm = ultimo;
        ultimo = p;
        if (trocouEm && longe(p, trocouEm) <= LEVAR) return false;
      }
      ultimo = p;
      trocouEm = null;
      levado = agora;
      return true;
    },
    rolouPelaBorda,
    /** As vagas que o próprio arrasto abriu e fechou assentaram: vale o que ficou embaixo do ponteiro parado. */
    assentou: rolouPelaBorda,
    girouARoda() {
      rodaEm = performance.now();
    },
    /** A tela rolou. Diz se foi pela roda do mouse; só ela tira a proteção do ponto de onde o item subiu. */
    rolou(): boolean {
      if (performance.now() - rodaEm >= RODA) return false;
      pelaRoda = true;
      rolouPelaBorda();
      return true;
    },
    /** O ponteiro está onde o item subiu: soltar ali não muda nada. */
    noMesmoPonto: (p: Ponto) => !pelaRoda && longe(p, subiuEm) <= MESMO_PONTO,
    /** A pessoa levou o item na direção da borda. Quem subiu já perto dela tem de chegar quase nela, e passar do tremor
        da mão: um escorregão não rola a tela. */
    rumoA(borda: Borda): boolean {
      const andou = { cima: subiuEm.y - ultimo.y, baixo: ultimo.y - subiuEm.y, esquerda: subiuEm.x - ultimo.x, direita: ultimo.x - subiuEm.x }[borda];
      return andou >= Math.min(LEVAR, Math.max(espaco[borda] - QUASE_NA_BORDA, MESMO_PONTO + 1));
    },
  };
}
