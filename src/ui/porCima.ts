import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { prenderOTab } from './prenderOTab';
import { semMovimento } from './util';

/* O Esc é de quem está por cima: um menu, uma lista de escolha, um diálogo ou o balão do comentário aberto fecham antes
   do que está embaixo (a Dock sobreposta, a gaveta das listas, o modo Folha). Olha só a camada de cima da página (os
   papéis ARIA de quem abre por cima), não acha nenhuma peça. */
const CAMADA = '[role="menu"], [role="listbox"], [role="dialog"]';

/** O balão de escolher aberto; o que está saindo (`useQueSai`) já não conta. */
export const BALAO_DE_ESCOLHER = '.cfg-escolher:not([inert])';

export function algoAbertoPorCima(balao: 'ativo' | 'escrevendo' | 'nenhum' = 'ativo'): boolean {
  const camada = `${CAMADA}${balao === 'nenhum' ? '' : `, .balao-comentario.${balao}`}`;
  return [...document.querySelectorAll(camada)].some((el) => el.getClientRects().length > 0);
}

/** O clique do toque que já fechou o que estava aberto: ele não chega ao botão, que abriria de novo (#509). */
export function engolirOClique() {
  const engolir = (c: Event) => {
    c.stopPropagation();
    c.preventDefault();
    soltar();
  };
  const soltar = () => {
    window.removeEventListener('click', engolir, true);
    clearTimeout(t);
  };
  const t = setTimeout(soltar, 600);
  window.addEventListener('click', engolir, true);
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

/** Quem está recebendo o foco de volta, só durante o `focus()`: a Dica não abre para ele. */
export const focoDevolvido: { a: Element | null } = { a: null };

/**
 * Ao fechar, o foco que se perdeu com o que fechou volta a quem abriu: o elemento que tinha o foco na hora de abrir, ou
 * `de`. Se o clique ou a escolha já o levou a outro lugar, fica lá. O Enter que fechou, ainda preso, não abre de novo.
 */
export function useFocoDeQuemAbriu(aberto: boolean, { de, volta, caixa }: { de?: HTMLElement | null; /** acha, ao fechar, o botão que saiu da tela com isto aberto e voltou outro */ volta?: () => HTMLElement | null; /** o que fecha e ainda fica um pouco na página, saindo */ caixa?: RefObject<HTMLElement | null> } = {}) {
  const quem = useRef<Element | null>(null);
  const aoVoltar = useRef(volta);
  aoVoltar.current = volta;
  const estava = useRef(false);
  if (estava.current !== aberto) {
    estava.current = aberto;
    if (aberto && typeof document !== 'undefined') quem.current = de ?? document.activeElement;
  }
  useEffect(() => {
    if (!aberto) return;
    return () => {
      const botao = aoVoltar.current?.() ?? quem.current;
      const foco = document.activeElement;
      const saindo = caixa?.current;
      const perdido = !foco || foco === document.body || (!!saindo?.inert && saindo.contains(foco));
      if (!perdido || !(botao instanceof HTMLElement) || botao === document.body || !botao.isConnected) return;
      if (foco instanceof HTMLElement) foco.blur();
      focoDevolvido.a = botao;
      botao.focus({ preventScroll: true });
      focoDevolvido.a = null;
      const preso = (e: KeyboardEvent) => e.key === 'Enter' && e.repeat && e.preventDefault();
      const soltar = () => {
        botao.removeEventListener('keydown', preso);
        removeEventListener('keyup', soltar, true);
      };
      botao.addEventListener('keydown', preso);
      addEventListener('keyup', soltar, true);
    };
  }, [aberto, caixa]);
  return quem;
}

/** O diálogo (`aria-modal`) que está por cima dos outros: o que aparece no meio dele mesmo, qualquer que seja a ordem na
    página. */
export function dialogoDeCima(): Element | undefined {
  const abertos = [...document.querySelectorAll('[aria-modal="true"]')].filter((x) => !x.closest('[inert]'));
  if (abertos.length < 2 || typeof document.elementFromPoint !== 'function') return abertos.at(-1);
  const aVista = abertos.filter((x) => {
    const c = x.getBoundingClientRect();
    const meio = (de: number, ate: number, tela: number) => (Math.max(de, 0) + Math.min(ate, tela)) / 2;
    return x.contains(document.elementFromPoint(meio(c.left, c.right, innerWidth), meio(c.top, c.bottom, innerHeight)));
  });
  return (aVista.length ? aVista : abertos).at(-1);
}

/**
 * O teclado do diálogo (`aria-modal`): ao abrir, o foco vem para a caixa (com `tabIndex={-1}`), menos quando um campo ou
 * botão dela já o tomou; o Tab anda só dentro dela, mesmo com o foco perdido no corpo da página; ao fechar, o foco volta
 * a quem abriu. Com outro diálogo aberto por cima, o Tab é dele.
 */
export function useFocoNoDialogo(caixa: RefObject<HTMLElement | null>, volta?: () => HTMLElement | null) {
  useFocoDeQuemAbriu(true, { volta });
  useEffect(() => {
    if (!caixa.current?.contains(document.activeElement)) caixa.current?.focus({ preventScroll: true });
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Tab' && !e.defaultPrevented && caixa.current && dialogoDeCima() === caixa.current) prenderOTab(e, caixa.current, { trazer: true });
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, [caixa]);
}

/** Fecha quando o Tab leva o foco para fora: aberto, cobriria quem o recebeu. `dentro` diz o que ainda é dele. */
export function useFecharNoTab(aberto: boolean, dentro: (alvo: Element) => boolean, fechar: () => void) {
  const agora = useRef({ dentro, fechar });
  agora.current = { dentro, fechar };
  useEffect(() => {
    if (!aberto) return;
    let peloTab = false;
    const tecla = (e: KeyboardEvent) => void (peloTab = e.key === 'Tab');
    const toque = () => void (peloTab = false);
    const foco = (e: FocusEvent) => peloTab && e.target instanceof Element && !agora.current.dentro(e.target) && agora.current.fechar();
    addEventListener('keydown', tecla, true);
    addEventListener('pointerdown', toque, true);
    addEventListener('focusin', foco);
    return () => {
      removeEventListener('keydown', tecla, true);
      removeEventListener('pointerdown', toque, true);
      removeEventListener('focusin', foco);
    };
  }, [aberto]);
}

/**
 * A saída do que abre por cima (o balão, o menu): o `ref` da caixa. Ao fechar, ela sai da página na hora, e no lugar fica
 * uma cópia parada que só esmaece (`.que-sai`): sem toque, sem foco e sem papel, ela não segura nada, e o próximo abre
 * sem esperar. Com movimento reduzido, sem cópia.
 */
export function useQueSai<T extends HTMLElement>(caixa?: RefObject<T | null>) {
  return useCallback(
    (el: T | null) => {
      if (caixa) caixa.current = el;
      return () => {
        if (caixa) caixa.current = null;
        if (el) deixarSaindo(el);
      };
    },
    [caixa],
  );
}

function deixarSaindo(el: HTMLElement) {
  const { parentNode: pai, nextSibling: seguinte } = el;
  if (!pai || typeof el.getAnimations !== 'function' || semMovimento()) return;
  const rolados = [el, ...el.querySelectorAll('*')].map((x) => x.scrollTop);
  const copia = el.cloneNode(true) as HTMLElement;
  copia.inert = true;
  copia.classList.add('que-sai');
  for (const x of [copia, ...copia.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"]')]) x.removeAttribute('role');
  for (const x of copia.querySelectorAll('[id]:not(svg [id])')) x.removeAttribute('id');
  // o `ref` se solta antes de a caixa sair da página: a cópia entra depois disso, no mesmo quadro
  queueMicrotask(() => {
    if (el.isConnected || !pai.isConnected) return;
    pai.insertBefore(copia, seguinte?.parentNode === pai ? seguinte : null);
    [copia, ...copia.querySelectorAll('*')].forEach((x, i) => rolados[i] && (x.scrollTop = rolados[i]));
    const saida = copia.getAnimations()[0];
    if (!saida) return copia.remove();
    void saida.finished.catch(() => {}).then(() => copia.remove());
  });
}
