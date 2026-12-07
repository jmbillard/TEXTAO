/* O card aberto v2 (#441, o protótipo aprovado): o arranjo pelo estado e a cabeça que encolhe ao rolar. Regras puras;
   o DOM fica em src/ui/cabecaDoCard.ts. */

import type { FuncaoNoCard } from './secoesDoCard';

/** O arranjo do card: duas colunas (o texto do roteiro à esquerda, as seções à direita), uma coluna (sem o roteiro ou
    com ele encolhido: as seções na largura do card) ou o celular (uma rolagem só). */
export type ArranjoDoCard = 'duas' | 'uma' | 'celular';

/** Duas colunas só com o texto do roteiro à vista; sem ele, ou encolhido (a preferência `texto-ao-lado`), uma. #459: o
    card do editor é sempre uma coluna (o Roteiro abre ali mesmo, entre as seções). */
export function arranjoDoCard({ texto, celular, textoAoLado, funcao = 'designer' }: { texto: boolean; celular: boolean; textoAoLado: boolean; funcao?: FuncaoNoCard }): ArranjoDoCard {
  if (celular) return 'celular';
  return funcao === 'designer' && texto && textoAoLado ? 'duas' : 'uma';
}

/** As peças do corpo do card: a Descrição em destaque, o texto do roteiro (a caixa ou a seção recolhida) e as seções. */
export type PecaDoCorpo = 'descricao' | 'texto' | 'secoes';

/**
 * As colunas do corpo, cada uma com as peças na ordem (#471): a Descrição com texto fica sempre logo acima do texto do
 * roteiro, aberto (na coluna dele, à esquerda) ou recolhido (a linha no topo da coluna, no celular a seção no topo). Sem
 * descrição, nada vai acima (o "+ descrição" continua entre as seções); sem o texto, a Descrição abre as seções.
 */
export function colunasDoCorpo({ arranjo, descricao, texto, funcao }: { arranjo: ArranjoDoCard; descricao: boolean; texto: boolean; funcao?: FuncaoNoCard }): PecaDoCorpo[][] {
  const desc: PecaDoCorpo[] = descricao ? ['descricao'] : [];
  const tex: PecaDoCorpo[] = texto ? ['texto'] : [];
  /* #501: o card da designer abre pelo Roteiro (à esquerda; numa coluna, a linha no topo) e a Descrição abre a coluna
     das seções. #459: o do editor, a Descrição e logo abaixo o Roteiro */
  if (funcao === 'designer') return arranjo === 'duas' && texto ? [tex, [...desc, 'secoes']] : [[...tex, ...desc, 'secoes']];
  if (arranjo === 'duas' && texto) return [[...desc, 'texto'], ['secoes']];
  return [[...desc, ...tex, 'secoes']];
}

/** As peças da barra do texto do roteiro recolhido (#471) que somem quando a linha não cabe, na ordem em que somem: o selo
    antes do locutor (os primeiros), depois o rótulo "Redator", o dia da versão e o nome do redator (fica a bolinha). O
    título, a versão, o tempo e o "abrir a revisão" ficam sempre. A barra é sempre uma linha só. */
export const SOMEM_NA_BARRA = ['selo', 'locutor', 'quem', 'dia', 'nome'] as const;
export type PecaQueSome = (typeof SOMEM_NA_BARRA)[number];

/** As que somem quando as `n` primeiras não cabem. */
export const somemNaBarra = (n: number): PecaQueSome[] => SOMEM_NA_BARRA.slice(0, Math.max(0, Math.min(n, SOMEM_NA_BARRA.length)));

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
