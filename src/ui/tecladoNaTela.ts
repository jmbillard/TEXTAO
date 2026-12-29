import { useEffect, useReducer, useState } from 'react';

/* O teclado do celular (#198): o redator escreve com ele aberto, e o que fica no pé da tela (a barra de tipos, a folha de
   baixo do comentário) sobe para ficar acima dele. O teclado não muda a janela (o layout), só o visualViewport: a
   diferença entre os dois é o que ele cobre. A altura vai para o `--teclado` da página (e `data-teclado="aberto"`), para o
   CSS de quem fica no pé usar. No iPhone, o foco num campo pode empurrar a parte visível para cima: o quanto vai para o
   `--topo-visivel`, e a altura dela para o `--altura-visivel`. */

/** Abaixo disto, é a barra do navegador que some ou volta ao rolar, não o teclado. */
const MINIMO = 80;

interface Visivel {
  height: number;
  offsetTop: number;
}

/** Quanto o teclado cobre do pé da janela, em px (0 sem ele). */
export function alturaDoTeclado(alturaDaJanela: number, visivel: Visivel | null | undefined): number {
  if (!visivel) return 0;
  const coberto = Math.round(alturaDaJanela - visivel.height - visivel.offsetTop);
  return coberto >= MINIMO ? coberto : 0;
}

/** Quantos acompanham agora: a folha que fecha não apaga o `--teclado` de quem continua aberto. */
let usando = 0;

/** Acompanha o teclado enquanto `ativo` (no celular): devolve a altura e a põe no `--teclado` da página. */
export function useTecladoNaTela(ativo: boolean): number {
  const [altura, setAltura] = useState(0);
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!ativo || !vv) return;
    const raiz = document.documentElement;
    const medir = () => {
      const a = alturaDoTeclado(window.innerHeight, vv);
      setAltura(a);
      raiz.style.setProperty('--teclado', `${a}px`);
      raiz.style.setProperty('--altura-visivel', `${Math.round(vv.height)}px`);
      raiz.style.setProperty('--topo-visivel', `${Math.round(vv.offsetTop)}px`);
      if (a) raiz.dataset.teclado = 'aberto';
      else delete raiz.dataset.teclado;
    };
    usando += 1;
    medir();
    vv.addEventListener('resize', medir);
    vv.addEventListener('scroll', medir);
    return () => {
      vv.removeEventListener('resize', medir);
      vv.removeEventListener('scroll', medir);
      setAltura(0);
      if (--usando) return;
      raiz.style.removeProperty('--teclado');
      raiz.style.removeProperty('--altura-visivel');
      raiz.style.removeProperty('--topo-visivel');
      delete raiz.dataset.teclado;
    };
  }, [ativo]);
  return altura;
}

/** O que fica preso ao pé da tela na escrita: o rodapé e a barra do polegar. */
const NO_PE = '.rodape-da-escrita, .barra-do-polegar';

/**
 * O pé da tela, em px da janela: o fim do que se vê (no celular, o teclado encolhe o visualViewport, não a janela),
 * acima do rodapé da escrita e da barra do polegar (os que ficam abaixo de `abaixoDe`). Os balões e os menus que
 * abrem para baixo param nele.
 */
export function peDaTela(abaixoDe = 0): number {
  const vv = typeof window !== 'undefined' ? window.visualViewport : null;
  const tela = vv ? vv.offsetTop + vv.height : innerHeight;
  const presos = [...document.querySelectorAll<HTMLElement>(NO_PE)].map((e) => e.getBoundingClientRect().top).filter((t) => t > abaixoDe);
  return Math.min(tela, ...presos);
}

/** O pé da tela (`peDaTela`), medido de novo quando a janela ou a parte visível mudam (o teclado que abre ou fecha). */
export function usePeDaTela(): number {
  const [, mudou] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const vv = window.visualViewport;
    addEventListener('resize', mudou);
    vv?.addEventListener('resize', mudou);
    vv?.addEventListener('scroll', mudou);
    return () => {
      removeEventListener('resize', mudou);
      vv?.removeEventListener('resize', mudou);
      vv?.removeEventListener('scroll', mudou);
    };
  }, []);
  return peDaTela();
}
