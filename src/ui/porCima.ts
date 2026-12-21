import { useEffect, useRef } from 'react';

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

/**
 * Fecha o que está aberto por cima da folha com o Esc ou o toque fora dele: a Dock sobreposta, a gaveta das listas e o
 * balão de comentário (#619: antes, uma cópia em cada um). O toque no que abre por cima (o menu, a lista, o diálogo)
 * conta como dentro; `dentro` diz o resto. `esc` é o que o Esc faz (sem ele, `fechar`); com `cima`, o Esc é de quem
 * está por cima enquanto `algoAbertoPorCima(cima)` achar algo aberto. O `useFecharFora` é o do balão de escolher.
 */
export function useFecharPorCima(aberto: boolean, opcoes: { dentro: (alvo: Element) => boolean; fechar: () => void; esc?: () => void; cima?: 'ativo' | 'nenhum' }) {
  const agora = useRef(opcoes);
  agora.current = opcoes;
  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => {
      const { fechar, esc = fechar, cima } = agora.current;
      if (e.key === 'Escape' && !(cima && algoAbertoPorCima(cima))) esc();
    };
    const fora = (e: PointerEvent) => {
      const alvo = e.target;
      if (!(alvo instanceof Element) || naCamadaDeCima(alvo) || agora.current.dentro(alvo)) return;
      agora.current.fechar();
    };
    addEventListener('keydown', tecla);
    document.addEventListener('pointerdown', fora, true);
    return () => {
      removeEventListener('keydown', tecla);
      document.removeEventListener('pointerdown', fora, true);
    };
  }, [aberto]);
}
