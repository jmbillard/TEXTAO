import { useLayoutEffect, type RefObject } from 'react';

/** A pilha das praças recolhidas só recebe o Tab quando ele serve para algo (#643): há praça escondida para rolar com as
    setas e nenhum botão dentro dela que receba o foco (as praças vazias não abrem). Sem isto, o Chromium dava o Tab a
    toda pilha que rola, mesmo com só a folga da sombra fora da vista. */
export function useTabDaPilha(pilha: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const p = pilha.current;
    if (!p) return;
    const medir = () => {
      const escondida = p.scrollHeight - parseFloat(getComputedStyle(p).paddingBottom) > p.clientHeight + 1;
      p.tabIndex = escondida && !p.querySelector('button:enabled') ? 0 : -1;
    };
    medir();
    if (typeof ResizeObserver !== 'function') return;
    const vigia = new ResizeObserver(medir);
    for (const e of [p, ...p.children]) vigia.observe(e);
    return () => vigia.disconnect();
  });
}
