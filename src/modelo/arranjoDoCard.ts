/* O card aberto v2 (#441, o protótipo aprovado): o arranjo pelo estado e a cabeça que encolhe ao rolar. Regras puras;
   o DOM fica em src/ui/cabecaDoCard.ts. */

/** O arranjo do card: duas colunas (o texto do roteiro à esquerda, as seções à direita), uma coluna (sem o roteiro ou
    com ele encolhido: as seções na largura do card) ou o celular (uma rolagem só). */
export type ArranjoDoCard = 'duas' | 'uma' | 'celular';

/** Duas colunas só com o texto do roteiro à vista; sem ele, ou encolhido (a preferência `texto-ao-lado`), uma. */
export function arranjoDoCard({ texto, celular, textoAoLado }: { texto: boolean; celular: boolean; textoAoLado: boolean }): ArranjoDoCard {
  if (celular) return 'celular';
  return texto && textoAoLado ? 'duas' : 'uma';
}

/**
 * A cabeça depois de a pessoa rolar uma área: rolou o tanto que a cabeça encolhe (`delta`, a altura do que some),
 * encolhe; voltou para cima disso, abre. Só a área que rolou decide (a outra coluna rolada não prende a cabeça).
 */
export const encolheDepoisDaRolagem = ({ rolagem, delta }: { rolagem: number; delta: number }) => delta > 0 && rolagem >= delta;

/** O recuo em cima da área ao encolher: o tanto que ela já rolou, até o que a cabeça encolhe (o que está à vista fica
    parado, nada pula). */
export const recuoAoEncolher = (rolagem: number, delta: number) => Math.max(0, Math.min(rolagem, delta));

/** Encolhida, com todas as áreas no alto (abaixo do tanto que encolhe), o gesto para cima (a roda, o dedo) abre a
    cabeça: no alto não há rolagem para avisar. */
export const abreNoTopo = (rolagens: readonly number[], delta: number) => rolagens.every((r) => r < delta);
