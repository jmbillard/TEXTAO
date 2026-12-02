import { useEffect, type RefObject } from 'react';
import { chaveDeArte } from '../modelo/diferencas';

/* A arte acesa no card aberto (#408, a C do #409): o mouse numa arte da lista do card acende a marca dela no texto do
   roteiro, e o contrário também (as duas com o fundo tingido, a classe `acesa`; nunca faixa na borda); a marca fora da
   vista no texto rola até ela, dentro da caixa do texto. Clicar (ou tocar) numa marca do texto leva até a arte no card,
   que pisca. Só o DOM: a lista e o texto continuam como estão. */

const DA_LISTA = '.pa-arte[data-arte]';
const DO_TEXTO = '.cu-texto-rolar .texto u.arte';

/** A arte de um elemento: a da lista (o nome) ou a do texto (a marca), pela chave da arte. */
function chaveDe(el: Element | null): string | null {
  const li = el?.closest<HTMLElement>(DA_LISTA);
  if (li) return chaveDeArte(li.dataset.arte ?? '');
  const u = el?.closest(DO_TEXTO);
  return u ? chaveDeArte(u.textContent ?? '') : null;
}

/** As duas pontas de uma arte: os itens da lista e as marcas do texto com a mesma chave. */
function pontas(raiz: HTMLElement, chave: string) {
  const lista = [...raiz.querySelectorAll<HTMLElement>(DA_LISTA)].filter((li) => chaveDeArte(li.dataset.arte ?? '') === chave);
  const texto = [...raiz.querySelectorAll<HTMLElement>(DO_TEXTO)].filter((u) => chaveDeArte(u.textContent ?? '') === chave);
  return { lista, texto };
}

/** @param pronto o card já está na tela (antes, a raiz ainda não existe) */
export function useArteAcesa(raiz: RefObject<HTMLElement | null>, pronto: boolean) {
  useEffect(() => {
    const r = raiz.current;
    if (!r) return;
    let acesa: string | null = null;
    const apagar = () => {
      r.querySelectorAll('.acesa').forEach((e) => e.classList.remove('acesa'));
      acesa = null;
    };
    const sobre = (e: MouseEvent) => {
      const chave = chaveDe(e.target as Element);
      if (chave === acesa) return;
      apagar();
      if (!chave) return;
      acesa = chave;
      const { lista, texto } = pontas(r, chave);
      if (!lista.length || !texto.length) return;
      [...lista, ...texto].forEach((x) => x.classList.add('acesa'));
      // vindo da lista, a marca fora da vista no texto rola até ela (só a caixa do texto, não o card)
      if ((e.target as Element).closest(DA_LISTA)) {
        const u = texto[0];
        const caixa = u.closest<HTMLElement>('.cu-texto-rolar');
        if (caixa && caixa.scrollHeight > caixa.clientHeight) {
          const topo = u.getBoundingClientRect().top - caixa.getBoundingClientRect().top + caixa.scrollTop;
          if (topo < caixa.scrollTop || topo > caixa.scrollTop + caixa.clientHeight - 30) caixa.scrollTo({ top: topo - 40, behavior: 'smooth' });
        }
      }
    };
    const fora = (e: MouseEvent) => {
      if (acesa && !chaveDe(e.relatedTarget as Element | null)) apagar();
    };
    const clique = (e: MouseEvent) => {
      const u = (e.target as Element).closest(DO_TEXTO);
      if (!u) return;
      const { lista } = pontas(r, chaveDeArte(u.textContent ?? ''));
      const li = lista[0];
      if (!li) return;
      li.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      li.classList.remove('pisca');
      void li.offsetWidth;
      li.classList.add('pisca');
      setTimeout(() => li.classList.remove('pisca'), 1000);
    };
    r.addEventListener('mouseover', sobre);
    r.addEventListener('mouseout', fora);
    r.addEventListener('click', clique);
    return () => {
      r.removeEventListener('mouseover', sobre);
      r.removeEventListener('mouseout', fora);
      r.removeEventListener('click', clique);
    };
  }, [raiz, pronto]);
}
