import type { ReactNode } from 'react';

/**
 * O ícone de um seletor (#232): o caminho do topo, a página da coluna da Configuração e a aba com o rabisco. Quando a
 * opção passa a ser a escolhida, o ícone dá o mesmo pulinho (sobe, gira de leve e volta) em todas; com o movimento
 * reduzido, fica parado. Uma peça só, para todo seletor com ícone.
 */
export function IconeDoSeletor({ escolhido, children }: { escolhido: boolean; children: ReactNode }) {
  return (
    <span className="icone-do-seletor" data-escolhido={escolhido || undefined} aria-hidden="true">
      {children}
    </span>
  );
}
