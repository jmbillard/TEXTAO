import { useEffect, useRef, type RefObject } from 'react';
import { SUAVE, TROCA_ENTRA_MS, TROCA_SAI_MS } from './topoDaAgenda';
import { semMovimento } from './util';

/* O gesto de lado que passa a semana (#230), a mesma peça em toda agenda com o seletor de período: dois dedos no
   trackpad (o `wheel` com `deltaX`) e, no celular, o dedo na tela. É o mesmo que clicar nas setas ‹ › (quem liga dá o
   `andar` das setas), com a mesma troca (useTrocaDeSemana, useSemanaPedida, useTrocaDaPauta).

   - Um gesto, uma semana: o gesto passa quando o que andou de lado chega ao limiar; dali até o fim dele (a pausa sem
     eventos, que a inércia do trackpad não dá) nada mais passa, e o gesto seguinte só passa depois do intervalo. A
     inércia que volta depois de um soluço (no mesmo sentido, sem crescer) ainda é do gesto; a mão que volta a empurrar
     no meio da inércia (o passo de lado sobe de novo) começa outro.
   - O vertical e o diagonal quase vertical não contam: o que andou de lado tem de ser mais do que o que andou para
     baixo.
   - Não rouba a rolagem: o gesto que começa num contêiner que ainda rola para o lado, na direção dele (as raias, a
     grade larga, as abas no celular), é do contêiner até o fim. O dedo que começa numa peça que arrasta sozinha (a
     alça do arrasto, com o `touch-action: none`) também não passa nada.
   - Enquanto o gesto anda, o que desliza na troca (`sinal`) acompanha de leve, até 8px; se o gesto para antes do
     limiar, volta. Com o movimento reduzido, nada acompanha: só passa.
   - O gesto de lado que é da agenda fica com a página (preventDefault): o navegador não volta a página por ele. */

/** Quanto o trackpad anda de lado para passar a semana, em px. */
export const LIMIAR_DO_GESTO = 50;
/** Quanto o dedo anda de lado para passar a semana, em px. */
export const LIMIAR_DO_DEDO = 60;
/** Sem evento da roda por esse tempo, o gesto acabou (a inércia manda eventos sem parar até acabar), em ms. */
export const PAUSA_DO_GESTO_MS = 180;
/** Depois de passar, quanto esperar até o próximo gesto passar outra semana, em ms. */
export const INTERVALO_DO_GESTO_MS = 400;
/** Até quanto tempo depois de um soluço (a página ocupada, os eventos atrasados) a inércia ainda é do gesto que passou,
    em ms. */
export const CONTINUA_MS = 1000;
/** Até onde o sinal acompanha o gesto, em px (a troca anda 10px). */
const SINAL_PX = 8;

type Estado = 'livre' | 'passou' | 'conteiner';

interface Opcoes {
  /** Desligado (o celular da agenda, com a faixa de dias; a busca aberta), o gesto não passa nada. */
  ligado?: boolean;
  /** O que acompanha o gesto, dentro de `raiz` (o que desliza na troca). */
  sinal?: string;
}

/** Um contêiner entre `alvo` e `raiz` que ainda rola para o lado `sentido` (1: para a direita). */
function conteinerQueRola(alvo: EventTarget | null, raiz: HTMLElement, sentido: number): boolean {
  for (let el = alvo instanceof Element ? alvo : null; el && el !== raiz.parentElement; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue;
    const o = getComputedStyle(el).overflowX;
    if (o !== 'auto' && o !== 'scroll') continue;
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 1) continue;
    if (sentido > 0 ? el.scrollLeft < max - 1 : el.scrollLeft > 1) return true;
  }
  return false;
}

/** O dedo começou numa peça que arrasta sozinha (a alça do arrasto, com o `touch-action: none`): o arrasto é dela. */
function arrastaSozinho(alvo: EventTarget | null, raiz: HTMLElement): boolean {
  for (let el = alvo instanceof Element ? alvo : null; el && el !== raiz.parentElement; el = el.parentElement) if (getComputedStyle(el).touchAction === 'none') return true;
  return false;
}

/**
 * Liga o gesto de lado em `raiz`: `andar(1)` vai para a próxima semana e `andar(-1)`, para a anterior (rolar para a
 * direita ou o dedo para a esquerda: a próxima).
 */
export function useGestoDaSemana(raiz: RefObject<HTMLElement | null>, andar: (sentido: 1 | -1) => void, { ligado = true, sinal }: Opcoes = {}) {
  const andarAgora = useRef(andar);
  andarAgora.current = andar;
  const sinalAgora = useRef(sinal);
  sinalAgora.current = sinal;

  useEffect(() => {
    const el = raiz.current;
    if (!ligado || !el) return;
    let estado: Estado = 'livre';
    let ax = 0;
    let ay = 0;
    let ultimo = -Infinity;
    let passouEm = -Infinity;
    // depois de passar: o sentido que passou, o último passo de lado, o maior desde então, onde começou a subir e
    // quantas vezes seguidas subiu (a inércia só desce)
    let sentidoQuePassou = 0;
    let ultimoX = 0;
    let pico = 0;
    let vale = 0;
    let picoNoVale = 0;
    let subidas = 0;
    let puxado = 0;
    let fim: ReturnType<typeof setTimeout> | undefined;

    const itens = () => (sinalAgora.current ? [...el.querySelectorAll<HTMLElement>(sinalAgora.current)] : []);
    const puxar = (px: number) => {
      if (px === puxado) return;
      puxado = px;
      for (const i of itens()) i.style.translate = px ? `${px}px` : '';
    };
    // o sinal volta ao lugar, no padrão de movimento do app
    const soltar = (ms: number) => {
      const de = puxado;
      if (!de) return;
      puxar(0);
      if (semMovimento()) return;
      for (const i of itens()) if (typeof i.animate === 'function') i.animate([{ translate: `${de}px` }, { translate: '0px' }], { duration: ms, easing: SUAVE });
    };
    const comecar = (agora: number) => {
      ax = 0;
      ay = 0;
      pico = 0;
      subidas = 0;
      // dentro do intervalo, o gesto novo não passa (é a inércia de antes ou a mão que voltou)
      estado = agora - passouEm < INTERVALO_DO_GESTO_MS ? 'passou' : 'livre';
    };
    /** Lê o que andou (dx > 0: para a direita) e diz se o gesto é da agenda. */
    const ler = (dx: number, dy: number, alvo: EventTarget | null, limiar: number, agora: number): boolean => {
      if (estado === 'conteiner') return false;
      if (estado === 'passou') return Math.abs(dx) >= Math.abs(dy);
      if (dx && conteinerQueRola(alvo, el, Math.sign(dx))) {
        estado = 'conteiner';
        soltar(TROCA_ENTRA_MS);
        return false;
      }
      ax += dx;
      ay += dy;
      const deLado = Math.abs(ax) > Math.abs(ay);
      if (deLado && Math.abs(ax) >= limiar) {
        estado = 'passou';
        passouEm = agora;
        sentidoQuePassou = Math.sign(ax);
        soltar(TROCA_SAI_MS);
        andarAgora.current(ax > 0 ? 1 : -1);
        return true;
      }
      if (!semMovimento()) puxar(deLado ? -Math.round(Math.max(-1, Math.min(1, ax / limiar)) * SINAL_PX) : 0);
      return deLado;
    };
    const dentroDeDialogo = (alvo: EventTarget | null) => alvo instanceof Element && !!alvo.closest('[role="dialog"]');

    const roda = (e: WheelEvent) => {
      if (dentroDeDialogo(e.target) || e.ctrlKey) return;
      const escala = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientWidth || 800 : 1;
      // o instante do evento, não o de agora: com a página ocupada (a semana nova chegando), os eventos da inércia
      // esperam na fila, mas continuam colados uns nos outros
      const agora = e.timeStamp;
      const dx = e.deltaX * escala;
      const x = Math.abs(dx);
      if (agora - ultimo > PAUSA_DO_GESTO_MS) {
        // a inércia que chega depois de um soluço continua o gesto que passou: no mesmo sentido, sem crescer
        const continua = estado === 'passou' && agora - ultimo < CONTINUA_MS && Math.sign(dx) === sentidoQuePassou && x <= ultimoX * 1.5 + 1;
        if (!continua) comecar(agora);
      } else if (estado === 'passou') {
        // a inércia só desce: o que sobe três vezes seguidas, de bem abaixo do pico, é a mão de novo
        if (x > ultimoX) {
          if (!subidas) [vale, picoNoVale] = [ultimoX, pico];
          subidas++;
        } else subidas = 0;
        if (subidas >= 3 && vale <= picoNoVale / 2 && agora - passouEm >= INTERVALO_DO_GESTO_MS) comecar(agora);
      }
      ultimo = agora;
      ultimoX = x;
      pico = Math.max(pico, x);
      clearTimeout(fim);
      fim = setTimeout(() => soltar(TROCA_ENTRA_MS), PAUSA_DO_GESTO_MS);
      if (ler(dx, e.deltaY * escala, e.target, LIMIAR_DO_GESTO, agora) && e.cancelable) e.preventDefault();
    };

    let dedo: { x: number; y: number } | null = null;
    const tocou = (e: TouchEvent) => {
      if (e.touches.length !== 1 || dentroDeDialogo(e.target) || arrastaSozinho(e.target, el)) {
        dedo = null;
        return;
      }
      dedo = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      comecar(e.timeStamp);
    };
    const moveu = (e: TouchEvent) => {
      if (!dedo || e.touches.length !== 1) return;
      const { clientX: x, clientY: y } = e.touches[0];
      // o dedo para a esquerda é rolar para a direita
      ler(dedo.x - x, dedo.y - y, e.target, LIMIAR_DO_DEDO, e.timeStamp);
      dedo = { x, y };
    };
    const largou = () => {
      dedo = null;
      soltar(TROCA_ENTRA_MS);
    };

    el.addEventListener('wheel', roda, { passive: false });
    el.addEventListener('touchstart', tocou, { passive: true });
    el.addEventListener('touchmove', moveu, { passive: true });
    el.addEventListener('touchend', largou);
    el.addEventListener('touchcancel', largou);
    return () => {
      clearTimeout(fim);
      puxar(0);
      el.removeEventListener('wheel', roda);
      el.removeEventListener('touchstart', tocou);
      el.removeEventListener('touchmove', moveu);
      el.removeEventListener('touchend', largou);
      el.removeEventListener('touchcancel', largou);
    };
    // o elemento pode chegar depois (a agenda que carrega): a cada render, o de agora
  }, [raiz.current, ligado]); // eslint-disable-line react-hooks/exhaustive-deps
}
