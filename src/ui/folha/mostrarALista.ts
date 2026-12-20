/* Esconder ou mostrar um cartão da lateral da escrita abrindo e fechando a vaga dele, como as vagas do app: a altura e
   o vão deslizam, e os outros cartões andam para o lugar; com o movimento reduzido, direto. O escondido fica com
   `data-escondida` (o CSS da escrita tira ele da lateral). */
import { semMovimento } from '../util';

export function mostrarALista(el: HTMLElement, visivel: boolean) {
  const escondido = el.hasAttribute('data-escondida');
  const indo = el.dataset.vaga;
  if (!indo && visivel === !escondido) return;
  if (indo === (visivel ? 'entrando' : 'saindo')) return;
  const limpar = () => {
    for (const k of ['height', 'marginBottom', 'opacity', 'overflow', 'transition'] as const) el.style[k] = '';
    delete el.dataset.vaga;
  };
  if (semMovimento()) {
    limpar();
    if (visivel) el.removeAttribute('data-escondida');
    else el.setAttribute('data-escondida', '');
    return;
  }
  const pai = el.parentElement && getComputedStyle(el.parentElement).display === 'contents' ? el.parentElement.parentElement : el.parentElement;
  const vao = pai ? parseFloat(getComputedStyle(pai).rowGap) || 0 : 0;
  const andar = 'height var(--medio) var(--suave), margin-bottom var(--medio) var(--suave), opacity var(--rapido) var(--suave)';
  const fim = (depois: () => void) => {
    const marca = (el.dataset.vagaVez = String(Date.now() + Math.random()));
    let feito = false;
    const acabar = (e?: TransitionEvent) => {
      if (feito || (e && (e.target !== el || e.propertyName !== 'height')) || el.dataset.vagaVez !== marca) return;
      feito = true;
      el.removeEventListener('transitionend', acabar);
      depois();
    };
    el.addEventListener('transitionend', acabar);
    setTimeout(() => acabar(), 700);
  };
  if (!visivel) {
    el.style.transition = 'none';
    el.style.overflow = 'hidden';
    el.style.height = `${el.offsetHeight}px`;
    void el.offsetHeight;
    el.dataset.vaga = 'saindo';
    el.style.transition = andar;
    el.style.height = '0px';
    el.style.marginBottom = `${-vao}px`;
    el.style.opacity = '0';
    fim(() => {
      el.setAttribute('data-escondida', '');
      limpar();
    });
    return;
  }
  el.removeAttribute('data-escondida');
  el.style.transition = 'none';
  el.style.height = '';
  const altura = el.offsetHeight;
  el.style.overflow = 'hidden';
  el.style.height = '0px';
  el.style.marginBottom = `${-vao}px`;
  el.style.opacity = '0';
  void el.offsetHeight;
  el.dataset.vaga = 'entrando';
  el.style.transition = andar;
  el.style.height = `${altura}px`;
  el.style.marginBottom = '0px';
  el.style.opacity = '1';
  fim(limpar);
}
