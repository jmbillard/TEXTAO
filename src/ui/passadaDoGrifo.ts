/* A passada do grifo da prioridade (#247): quando a claquete grifada aparece, o marca-texto passa da esquerda para a
   direita uma vez. As que aparecem juntas (a tela que abre) passam em cascata curta; a mesma claquete que aparece de
   novo (a tela relida, outra visão, outra montagem) não passa outra vez; ligar à mão sempre passa, já. Regra pura: o
   GrifoDaPrioridade pede e o CSS anima. */

/** O passo da cascata entre duas claquetes que aparecem juntas. */
export const ATRASO_DA_CASCATA_MS = 60;
/** Quantos passos a cascata tem, no máximo (a lista longa não espera). */
export const MAX_NA_CASCATA = 6;
/** Sem aparecer nenhuma por este tempo, a cascata recomeça do zero. */
const PAUSA_DA_CASCATA_MS = 400;
/** A mesma claquete de novo dentro deste tempo é a mesma montagem (a dupla do modo estrito do React). */
const MESMA_MONTAGEM_MS = 100;

export interface Passada {
  anima: boolean;
  atrasoMs: number;
}

export function criarPassadas() {
  const vistas = new Map<string, { em: number; passada: Passada }>();
  let passo = 0;
  let ultima = -Infinity;
  return {
    /** A claquete grifada apareceu (`agora` em ms). */
    aoAparecer(chave: string, agora: number): Passada {
      const vista = vistas.get(chave);
      if (vista) return agora - vista.em < MESMA_MONTAGEM_MS ? vista.passada : { anima: false, atrasoMs: 0 };
      if (agora - ultima > PAUSA_DA_CASCATA_MS) passo = 0;
      ultima = agora;
      const passada = { anima: true, atrasoMs: Math.min(passo++, MAX_NA_CASCATA) * ATRASO_DA_CASCATA_MS };
      vistas.set(chave, { em: agora, passada });
      return passada;
    },
    /** A claquete grifada já estava na tela, escondida (a coluna recolhida): a passada dela conta como feita. */
    chegouEscondida(chave: string, agora: number) {
      if (!vistas.has(chave)) vistas.set(chave, { em: agora, passada: { anima: false, atrasoMs: 0 } });
    },
    /** A prioridade foi ligada à mão: passa já. */
    aoLigar(chave: string, agora: number): Passada {
      const passada = { anima: true, atrasoMs: 0 };
      vistas.set(chave, { em: agora, passada });
      return passada;
    },
  };
}

/** As passadas desta aba. */
export const passadas = criarPassadas();
