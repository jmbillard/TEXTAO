/* A coluna lateral do Montar a pauta cabe na janela (#332): a altura máxima vai de onde ela começa até o pé (a regra
   em `modelo/colunaQueCabe.ts`), refeita ao rolar, ao mudar a janela e quando o que está nela muda; a reserva vai no
   corpo, para a página ter sempre a mesma altura. No tablet e no celular a coluna não rola por dentro e o CSS ignora
   as duas medidas. A largura da barra (`--coluna-barra`) vai na coluna: a da revisão e a da escrita guardam uma faixa
   para ela à direita dos cartões, e a barra que ocupa lugar (a fina do Windows e do Linux) entra nessa faixa em vez de
   estreitar os cartões; a de sobrepor (a do Mac) mede 0. */
import { useLayoutEffect, type RefObject } from 'react';
import { alturaDaColuna, topoQueMostraOPe } from '../modelo/colunaQueCabe';

/** `na tela`: muda quando a coluna entra ou sai da tela (o dia carregado), para medir de novo. `alto` e `pe`: onde a
    coluna gruda e o que fica livre embaixo, quando não são a folga de sempre (a lateral da revisão, #331). */
export function useColunaQueCabe(coluna: RefObject<HTMLElement | null>, corpo: RefObject<HTMLElement | null>, naTela: unknown, { alto, pe }: { alto?: number; pe?: number } = {}): void {
  useLayoutEffect(() => {
    const el = coluna.current;
    const fora = corpo.current;
    if (!el || !fora) return;
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const { maxima, reserva } = alturaDaColuna({ topo: el.getBoundingClientRect().top, janela: innerHeight, conteudo: el.scrollHeight, alto, pe });
      el.style.setProperty('--coluna-maxima', `${maxima}px`);
      // lida depois da altura nova: é ela que decide se a coluna rola
      el.style.setProperty('--coluna-barra', `${el.offsetWidth - el.clientWidth}px`);
      fora.style.setProperty('--coluna-reserva', `${reserva}px`);
      // mais alta que a janela, a coluna ganha `data-mais-alta` e o `top` que mostra o pé (o CSS da tela decide usar)
      const topo = topoQueMostraOPe({ janela: innerHeight, conteudo: el.scrollHeight, alto, pe });
      el.toggleAttribute('data-mais-alta', topo !== null);
      if (topo === null) el.style.removeProperty('--coluna-topo');
      else el.style.setProperty('--coluna-topo', `${topo}px`);
    };
    const pedir = () => {
      if (!quadro) quadro = requestAnimationFrame(medir);
    };
    medir();
    addEventListener('scroll', pedir, { passive: true });
    addEventListener('resize', pedir);
    const tamanho = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(pedir);
    const observarFilhos = () => {
      if (!tamanho) return;
      tamanho.disconnect();
      tamanho.observe(fora);
      for (const filho of Array.from(el.children)) tamanho.observe(filho);
    };
    observarFilhos();
    const filhos = typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => (observarFilhos(), pedir()));
    filhos?.observe(el, { childList: true });
    return () => {
      if (quadro) cancelAnimationFrame(quadro);
      removeEventListener('scroll', pedir);
      removeEventListener('resize', pedir);
      el.removeAttribute('data-mais-alta');
      el.style.removeProperty('--coluna-topo');
      tamanho?.disconnect();
      filhos?.disconnect();
    };
  }, [coluna, corpo, naTela, alto, pe]);
}
