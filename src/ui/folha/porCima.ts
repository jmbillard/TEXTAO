/* O Esc é de quem está por cima: um menu, uma lista de escolha, um diálogo ou o balão do comentário aberto fecham antes
   da gaveta, da Dock sobreposta e do modo Folha. Olha só a camada de cima da página (os papéis ARIA de quem abre por
   cima), não acha nenhuma peça da folha. */
export function algoAbertoPorCima(balao: 'ativo' | 'escrevendo' | 'nenhum' = 'ativo'): boolean {
  const camada = `[role="menu"], [role="listbox"], [role="dialog"]${balao === 'nenhum' ? '' : `, .balao-comentario.${balao}`}`;
  return [...document.querySelectorAll(camada)].some((el) => el.getClientRects().length > 0);
}
