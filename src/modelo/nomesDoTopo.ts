/** O que o menu do topo mostra (#305): o nome de todas as telas, ou só o da tela ativa (as outras só com o ícone). */
export type NomesDoTopo = 'todos' | 'ativo';

/** A folga, em px, que o espaço precisa ter além dos nomes para o menu voltar a mostrar todos (a histerese). */
export const MARGEM_DOS_NOMES = 24;

/**
 * Todos os nomes quando cabem; só o da tela ativa quando não cabem (#305). A decisão é pela medida real: `disponivel` é
 * o espaço que a barra do topo deixa para o menu (descontados o logo, o seletor de área, a lupa e o perfil) e
 * `comTodos`, a largura do menu com todos os nomes. Mostrando todos, eles ficam enquanto couberem; só com o ativo, todos
 * voltam só com a folga da `MARGEM_DOS_NOMES`, para o menu não piscar entre os dois perto do limite.
 */
export function nomesDoTopo({ disponivel, comTodos, atual }: { disponivel: number; comTodos: number; atual: NomesDoTopo }): NomesDoTopo {
  const folga = atual === 'todos' ? 0 : MARGEM_DOS_NOMES;
  return comTodos + folga <= disponivel ? 'todos' : 'ativo';
}
