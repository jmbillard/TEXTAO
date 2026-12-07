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

/* #459 (a spec 5.1): a cabeça que encolhe e abre com o gesto, quadro a quadro, sem animação que recomece. O progresso
   `p` vai de 0 (aberta) a 1 (encolhida); `n` é o tanto que a cabeça encolhe. Cada área que rola tem em cima um calço,
   do tamanho que a cabeça já encolheu enquanto ela rolava: o conteúdo anda junto com o gesto, sem parar nem pular. */

/** Abaixo disso de rolagem, sem movimento (o reduzido), a cabeça fica aberta; acima, encolhida de uma vez. */
export const LIMIAR_SECO = 24;
/** Com até isso para rolar (medido com a cabeça aberta), a cabeça não encolhe. */
export const POUCO_PARA_ROLAR = 180;

/**
 * Um passo da rolagem da área do gesto: de `ant` para `st`. Descendo, a cabeça encolhe o tanto que rolou e o calço
 * cresce o mesmo tanto; subindo, a cabeça só abre quando o calço entra à vista, e o calço diminui o mesmo tanto.
 */
export function passoDaCabeca({ p, n, calco, ant, st, pouco, seco }: { p: number; n: number; calco: number; ant: number; st: number; pouco: boolean; seco: boolean }): { p: number; calco: number } {
  const ds = st - ant;
  if (n < 1 || !ds) return { p, calco };
  if (ds > 0) {
    if (p >= 1 || pouco) return { p, calco };
    const dp = seco ? (st > LIMIAR_SECO ? 1 - p : 0) : Math.min(1 - p, ds / n);
    return { p: p + dp, calco: Math.min(st, calco + dp * n) };
  }
  if (p > 0 && (st < calco || (seco && st <= LIMIAR_SECO))) {
    const dp = seco ? p : Math.min(p, (calco - st) / n);
    return { p: p - dp, calco: Math.max(0, calco - dp * n) };
  }
  return { p, calco };
}

/**
 * O calço de uma área que não é a do gesto, quando a cabeça muda `d` px (positivo: encolheu): ela fica parada pelo
 * calço; no começo (a rolagem não passa do calço) e com a cabeça encolhendo, acompanha a cabeça, sem calço e no alto.
 */
export function calcoDaOutra({ d, st, calco }: { d: number; st: number; calco: number }): { calco: number; noTopo: boolean } {
  if (d > 0 && st - calco <= 1) return { calco: 0, noTopo: true };
  return { calco: d > 0 ? Math.min(st, calco + d) : Math.max(0, calco + d), noTopo: false };
}

/** Pouco para rolar (a cabeça não encolhe): o que a área tem a mais que a vista dela, medido com a cabeça aberta. */
export const poucoParaRolar = ({ altura, calco, visivel, p, n }: { altura: number; calco: number; visivel: number; p: number; n: number }) => altura - calco - (visivel - p * n) <= POUCO_PARA_ROLAR;
