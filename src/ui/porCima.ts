/* O Esc é de quem está por cima: um menu, uma lista de escolha, um diálogo ou o balão do comentário aberto fecham antes
   do que está embaixo (a Dock sobreposta, a gaveta das listas, o modo Folha). Olha só a camada de cima da página (os
   papéis ARIA de quem abre por cima), não acha nenhuma peça. */
const CAMADA = '[role="menu"], [role="listbox"], [role="dialog"]';

export function algoAbertoPorCima(balao: 'ativo' | 'escrevendo' | 'nenhum' = 'ativo'): boolean {
  const camada = `${CAMADA}${balao === 'nenhum' ? '' : `, .balao-comentario.${balao}`}`;
  return [...document.querySelectorAll(camada)].some((el) => el.getClientRects().length > 0);
}

/** O clique caiu dentro de algo aberto por cima (o menu, a lista de escolha, o diálogo): não conta como clique fora. */
export const naCamadaDeCima = (alvo: EventTarget | null) => alvo instanceof Element && !!alvo.closest(CAMADA);
