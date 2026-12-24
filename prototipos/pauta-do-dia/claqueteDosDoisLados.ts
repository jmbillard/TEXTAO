import { useEffect, type RefObject } from 'react';

/** A mesma claquete dos dois lados: com o mouse ou o foco numa, a outra acende (no turno, no painel ou no "Para
    escalar"); na pessoa do painel, acendem as claquetes dela. Só o fundo muda, nada se move. */
export function useClaqueteDosDoisLados(pagina: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const raiz = pagina.current;
    if (!raiz) return;
    const apagar = () => raiz.querySelectorAll('[data-par-aceso]').forEach((e) => e.removeAttribute('data-par-aceso'));
    const acender = (e: Event) => {
      const alvo = e.target as HTMLElement;
      const aqui = alvo.closest<HTMLElement>('[data-linha], [data-chave]');
      const daPessoa = alvo.closest('.pr-painel .pr-editor-topo')?.parentElement;
      const linhas = aqui ? [aqui] : daPessoa ? [...daPessoa.querySelectorAll<HTMLElement>('[data-linha]')] : [];
      apagar();
      for (const { dataset } of linhas) {
        const id = CSS.escape(dataset.linha ?? dataset.chave ?? '');
        raiz.querySelectorAll(`[data-linha="${id}"], [data-chave="${id}"]`).forEach((outra) => outra !== aqui && !daPessoa?.contains(outra) && outra.setAttribute('data-par-aceso', ''));
      }
    };
    raiz.addEventListener('pointerover', acender);
    raiz.addEventListener('focusin', acender);
    raiz.addEventListener('pointerleave', apagar);
    raiz.addEventListener('focusout', apagar);
    return () => {
      raiz.removeEventListener('pointerover', acender);
      raiz.removeEventListener('focusin', acender);
      raiz.removeEventListener('pointerleave', apagar);
      raiz.removeEventListener('focusout', apagar);
    };
  }, [pagina]);
}
