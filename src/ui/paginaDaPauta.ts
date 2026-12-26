import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { semMovimento } from './util';

/* O que a página da Pauta faz com o dia e a rolagem: só a página rola, e os cabeçalhos dos dias ficam presos no alto. */

const SANFONA = '.sanfona';

/** Mede como se as transições de dentro do elemento já tivessem acabado, e as deixa seguir de onde estavam. */
function comAsTransicoesNoFim<T>(el: HTMLElement, medir: () => T): T {
  const correndo = el
    .getAnimations({ subtree: true })
    .filter((a) => a instanceof CSSTransition)
    .map((a) => ({ a, era: a.currentTime }));
  for (const { a } of correndo) a.currentTime = a.effect?.getComputedTiming().endTime ?? null;
  const medida = medir();
  for (const { a, era } of correndo) a.currentTime = era;
  return medida;
}

/** Quanto esperar o fim da rolagem no navegador sem o `scrollend`, em ms. */
const ROLAGEM_MS = 1500;

const ALTURA_SEGURA = '--sanfona-segura';

/** Quanto a sanfona precisa ter de altura para a página não ficar mais curta que o ponto até onde a pessoa rolou. O que
    está em volta dela não conta com o calço do `LugarGuardado`, que é absoluto e não entra na altura do `html`. */
function alturaQueSegura(sanfona: HTMLElement): number {
  const pagina = document.documentElement;
  return window.scrollY > 0 ? window.scrollY + pagina.clientHeight - (pagina.offsetHeight - sanfona.offsetHeight) : 0;
}

/** Na troca de semana, a página rolada fica na altura em que estava, mesmo com a semana nova mais curta: a rolagem não
    muda, e a seta não sai de debaixo do mouse. Quem rola para cima solta o que já saiu da janela, sem salto. */
function useAlturaNaTrocaDeSemana(semana: RefObject<HTMLDivElement | null>, segunda: string) {
  const era = useRef(segunda);
  const sanfona = () => semana.current?.querySelector<HTMLElement>(SANFONA) ?? null;
  // antes de o React mexer na tela, com a semana de antes ainda nela
  if (era.current !== segunda) {
    era.current = segunda;
    const el = sanfona();
    const altura = el ? alturaQueSegura(el) : 0;
    semana.current?.style.setProperty(ALTURA_SEGURA, `${Math.max(0, altura)}px`);
  }
  useEffect(() => {
    const soltar = () => {
      const corpo = semana.current;
      const segura = parseFloat(corpo?.style.getPropertyValue(ALTURA_SEGURA) ?? '') || 0;
      const el = sanfona();
      if (!corpo || !el || !segura) return;
      const precisa = alturaQueSegura(el);
      if (precisa < segura) corpo.style.setProperty(ALTURA_SEGURA, `${Math.max(0, precisa)}px`);
    };
    window.addEventListener('scroll', soltar, { passive: true });
    return () => window.removeEventListener('scroll', soltar);
  });
}

/** Outro dia aberto com a página rolada: ela volta ao alto da semana, para o dia novo aparecer do começo. No tablet e no
    celular, o dia curto encolheria a página de uma vez: a altura fica segura até a rolagem acabar. No computador, quem
    segura é a sanfona, que anima a altura. Na troca de semana (`segunda`), a rolagem não muda
    (`useAlturaNaTrocaDeSemana`). */
export function useDiaDoComeco(semana: RefObject<HTMLDivElement | null>, aberto: string, segunda: string, computador: boolean) {
  useAlturaNaTrocaDeSemana(semana, segunda);
  const era = useRef(aberto);
  const eraDaSemana = useRef(segunda);
  const el = semana.current;
  if (era.current !== aberto && el && !computador) el.style.minHeight = `${el.offsetHeight}px`;
  useLayoutEffect(() => {
    const corpo = semana.current;
    if (!corpo) return;
    if (era.current === aberto) return void (corpo.style.minHeight = '');
    era.current = aberto;
    const mesmaSemana = eraDaSemana.current === segunda;
    eraDaSemana.current = segunda;
    if (!mesmaSemana) return void (corpo.style.minHeight = '');
    const topoDaSemana = () => corpo.querySelector(SANFONA)?.getBoundingClientRect().top ?? 0;
    const behavior = semMovimento() ? 'instant' : 'smooth';
    if (computador) {
      // no quadro seguinte, com a animação da altura já valendo: medir antes encolheria a página
      const quadro = requestAnimationFrame(() => topoDaSemana() < 0 && window.scrollBy({ top: topoDaSemana(), behavior }));
      return () => cancelAnimationFrame(quadro);
    }
    // o dia novo ainda está estreito, e estreito ele é muito mais alto: a medida é com as colunas já na largura final
    const alvo = comAsTransicoesNoFim(corpo, () => {
      const pe = Math.max(...[...corpo.children].map((c) => c.getBoundingClientRect().bottom));
      const fim = document.documentElement.scrollHeight - (corpo.getBoundingClientRect().bottom - pe) - window.innerHeight;
      return Math.max(0, Math.min(window.scrollY + Math.min(0, topoDaSemana()), fim));
    });
    const soltar = () => (corpo.style.minHeight = '');
    if (Math.abs(alvo - window.scrollY) < 1) return void soltar();
    window.scrollTo({ top: alvo, behavior });
    if (behavior === 'instant') return void soltar();
    const relogio = setTimeout(acabou, ROLAGEM_MS);
    function parar() {
      clearTimeout(relogio);
      window.removeEventListener('scrollend', acabou);
    }
    function acabou() {
      parar();
      soltar();
    }
    window.addEventListener('scrollend', acabou);
    // outra troca no meio do deslize: a altura já está segura para ela, e quem solta é ela
    return parar;
  }, [semana, aberto, segunda, computador]);
}

/** Com a semana presa no alto da janela, o cabeçalho dos dias ganha o fundo da página naquele ponto: a cor, a trama ou o
    degradê do estilo, sem emenda. Solto, não tem fundo. */
export function useFundoDoCabecalho(semana: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const corpo = semana.current;
    if (!corpo) return;
    // o foco do teclado nunca para embaixo do cabeçalho preso (pauta.css: scroll-padding-top)
    document.documentElement.classList.add('com-dias-presos');
    let quadro = 0;
    const pintar = () => {
      quadro = 0;
      const el = corpo.querySelector<HTMLElement>(SANFONA);
      const preso = !!el && el.getBoundingClientRect().top < 0;
      if (corpo.hasAttribute('data-preso') !== preso) corpo.toggleAttribute('data-preso', preso);
      if (!preso) return;
      const pagina = document.documentElement;
      const [largura, altura, rolagem] = [pagina.clientWidth, pagina.offsetHeight, window.scrollY];
      const fundos = [...el.querySelectorAll<HTMLElement>('.sanfona-cab-fundo > i')].map((fundo) => ({ fundo, r: fundo.parentElement!.getBoundingClientRect() }));
      for (const { fundo, r } of fundos) Object.assign(fundo.style, { width: `${largura}px`, height: `${altura}px`, transform: `translate(${-r.left}px, ${-rolagem - r.top}px)` });
    };
    const pedir = () => void (quadro ||= requestAnimationFrame(pintar));
    pintar();
    const tamanho = new ResizeObserver(pedir);
    tamanho.observe(corpo);
    window.addEventListener('scroll', pedir, { passive: true });
    window.addEventListener('resize', pedir);
    // as colunas que deslizam na troca de dia mudam de lugar sem mudar o corpo de tamanho
    corpo.addEventListener('transitionrun', pedir);
    corpo.addEventListener('transitionend', pedir);
    return () => {
      document.documentElement.classList.remove('com-dias-presos');
      cancelAnimationFrame(quadro);
      tamanho.disconnect();
      window.removeEventListener('scroll', pedir);
      window.removeEventListener('resize', pedir);
      corpo.removeEventListener('transitionrun', pedir);
      corpo.removeEventListener('transitionend', pedir);
    };
  }, [semana]);
}

/** A mesma claquete dos dois lados: com o mouse ou o foco numa, a outra acende (no turno, no painel ou no "Para
    escalar"). Só o fundo muda, nada se move. O card que abre apaga; ao fechar, só acende de novo quando o mouse anda ou o
    foco muda. */
export function useClaqueteDosDoisLados(pagina: RefObject<HTMLElement | null>, cardAberto: boolean) {
  useEffect(() => {
    const raiz = pagina.current;
    if (!raiz || cardAberto) return;
    let andou = false;
    let acesa: string | undefined;
    const apagar = () => {
      acesa = undefined;
      raiz.querySelectorAll('[data-par-aceso]').forEach((e) => e.removeAttribute('data-par-aceso'));
    };
    const acender = (alvo: Element) => {
      const aqui = alvo.closest<HTMLElement>('[data-linha], [data-chave]');
      const id = aqui?.dataset.linha ?? aqui?.dataset.chave;
      if (id === acesa) return;
      apagar();
      if (!id) return;
      acesa = id;
      const escrito = CSS.escape(id);
      raiz.querySelectorAll(`[data-linha="${escrito}"], [data-chave="${escrito}"]`).forEach((outra) => outra !== aqui && outra.setAttribute('data-par-aceso', ''));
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
