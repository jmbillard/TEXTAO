import { useEffect, type RefObject } from 'react';

/** A mesma claquete dos dois lados: com o mouse ou o foco numa, a outra acende (no turno, no painel ou no "Para
    escalar"). Só o fundo muda, nada se move. O card que abre apaga; ao fechar, só acende de novo quando o mouse anda ou o
    foco muda. */
export function useClaqueteDosDoisLados(pagina: RefObject<HTMLElement | null>, cardAberto: boolean) {
  useEffect(() => {
    const raiz = pagina.current;
    if (!raiz || cardAberto) return;
    let andou = false;
    const apagar = () => raiz.querySelectorAll('[data-par-aceso]').forEach((e) => e.removeAttribute('data-par-aceso'));
    const acender = (alvo: Element) => {
      const aqui = alvo.closest<HTMLElement>('[data-linha], [data-chave]');
      apagar();
      const id = CSS.escape(aqui?.dataset.linha ?? aqui?.dataset.chave ?? '');
      if (id) raiz.querySelectorAll(`[data-linha="${id}"], [data-chave="${id}"]`).forEach((outra) => outra !== aqui && outra.setAttribute('data-par-aceso', ''));
    };
    const sobre = (e: PointerEvent) => andou && acender(e.target as Element);
    const andar = (e: PointerEvent) => {
      if (andou || (!e.movementX && !e.movementY)) return;
      andou = true;
      acender(e.target as Element);
    };
    // o foco que volta do card fechado não vem de lugar nenhum da página
    const foco = (e: FocusEvent) => e.relatedTarget && !(e.relatedTarget as Element).closest('[role="dialog"]') && acender(e.target as Element);
    raiz.addEventListener('pointerover', sobre);
    raiz.addEventListener('pointermove', andar);
    raiz.addEventListener('focusin', foco);
    raiz.addEventListener('pointerleave', apagar);
    raiz.addEventListener('focusout', apagar);
    return () => {
      apagar();
      raiz.removeEventListener('pointerover', sobre);
      raiz.removeEventListener('pointermove', andar);
      raiz.removeEventListener('focusin', foco);
      raiz.removeEventListener('pointerleave', apagar);
      raiz.removeEventListener('focusout', apagar);
    };
  }, [pagina, cardAberto]);
}
