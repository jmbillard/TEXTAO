/* O que as peças da folha leem da tela: o elemento que a folha de escrita monta quando o roteiro chega, e se a tela é de
   celular. Só leitura do DOM; nada aqui desenha. */
import { useEffect, useState } from 'react';

/** O primeiro elemento que casa com o seletor, assim que ele existir (e de novo, se a folha montar outro). */
export function useElemento<T extends HTMLElement>(seletor: string): T | null {
  const [el, setEl] = useState<T | null>(() => document.querySelector<T>(seletor));
  useEffect(() => {
    const olhar = () => setEl((atual) => {
      const novo = document.querySelector<T>(seletor);
      return novo === atual ? atual : novo;
    });
    olhar();
    const o = new MutationObserver(olhar);
    o.observe(document.body, { childList: true, subtree: true });
    return () => o.disconnect();
  }, [seletor]);
  return el;
}

/** A consulta de mídia, ao vivo. */
export function useMidia(consulta: string): boolean {
  const [sim, setSim] = useState(() => matchMedia(consulta).matches);
  useEffect(() => {
    const m = matchMedia(consulta);
    const mudou = () => setSim(m.matches);
    m.addEventListener('change', mudou);
    mudou();
    return () => m.removeEventListener('change', mudou);
  }, [consulta]);
  return sim;
}
