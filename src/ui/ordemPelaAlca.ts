/* A ordem pela alça (#520): no topo das colunas do quadro das Produções (e no topo dos grupos da Lista). Com o
   ponteiro (o mouse ou o dedo) na alça, o item sobe e segue o ponteiro no eixo da lista; a ordem muda na hora em que
   ele passa do lugar do vizinho (`mudar`), e os vizinhos deslizam pelo useDeslize de quem usa. Solto, ele assenta no
   lugar e `fim` guarda; o Esc volta a ordem de antes. Perto da borda da área que rola (ou da janela), ela rola. No
   teclado, as setas mudam um lugar, e o foco fica na alça. A mesma ideia do useReordenar das praças (#159), para os
   itens nas Vagas. O item é o elemento com o `atributo` igual ao id; o que se move é o filho direto da lista que o
   contém (a vaga). */
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as PointerDoReact } from 'react';
import { semMovimento } from './util';
import { SUAVE } from './cena';
import { DURACAO_VAGA } from './vagas';

export interface Lista {
  /** o id do item que a alça move */
  id: string;
  /** a lista: os filhos diretos dela são os lugares (as vagas) */
  lista: HTMLElement | null;
  /** os ids na ordem de agora */
  ids: readonly string[];
  /** a ordem nova, na hora (a tela muda enquanto o item está no ar) */
  mudar: (ids: string[]) => void;
  /** a ordem que ficou, ao soltar (e a cada seta): quem usa guarda */
  guardar: (ids: string[]) => void;
  atributo: string;
  eixo: 'x' | 'y';
  /** a área que rola perto da borda (o seletor de um ancestral); sem ela, a janela */
  rolar?: string;
}

const mover = (ids: readonly string[], id: string, i: number) => {
  const sem = ids.filter((x) => x !== id);
  return [...sem.slice(0, i), id, ...sem.slice(i)];
};

export function useOrdemPelaAlca() {
  const [noAr, setNoAr] = useState<string | null>(null);
  const posicionar = useRef<(() => void) | null>(null);
  // depois de cada mudança de ordem, o item no ar volta para baixo do ponteiro
  useLayoutEffect(() => posicionar.current?.());
  // o teclado: o foco volta à alça do item que mudou de lugar (o React moveu o elemento)
  const focar = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!focar.current) return;
    document.querySelector<HTMLElement>(`[data-alca="${CSS.escape(focar.current)}"]`)?.focus();
    focar.current = null;
  });

  const pegar = (o: Lista) => (e: PointerDoReact<HTMLElement>) => {
    const raiz = o.lista;
    if (!raiz || e.button !== 0 || posicionar.current) return;
    e.preventDefault();
    e.stopPropagation();
    const vaga = () => {
      let el = raiz.querySelector<HTMLElement>(`[${o.atributo}="${CSS.escape(o.id)}"]`);
      while (el && el.parentElement !== raiz) el = el.parentElement;
      return el;
    };
    const v0 = vaga();
    if (!v0) return;
    const x = o.eixo === 'x';
    const ponto = (ev: { clientX: number; clientY: number }) => (x ? ev.clientX : ev.clientY);
    const inicio = (r: DOMRect) => (x ? r.left : r.top);
    const tamanho = (r: DOMRect) => (x ? r.width : r.height);
    const de = [...o.ids];
    let atual = [...o.ids];
    const pega = ponto(e) - inicio(v0.getBoundingClientRect());
    const area = o.rolar ? raiz.closest<HTMLElement>(o.rolar) : null;
    let p = ponto(e);
    let d = 0;
    let quadro = 0;
    // o lugar no ar fica por cima dos vizinhos e leva o data-no-ar (a sombra, e o deslize de quem usa o deixa de fora)
    Object.assign(v0.style, { position: 'relative', zIndex: '3' });
    v0.setAttribute('data-no-ar', '');
    const colocar = () => {
      const v = vaga();
      if (!v) return;
      const r = v.getBoundingClientRect();
      const lugar = inicio(r) - d;
      const centro = p - pega + tamanho(r) / 2;
      // o lugar novo: o que deixa o começo do item mais perto de onde o ponteiro o leva, contando a largura (ou a altura)
      // de cada vizinho (um grupo largo troca com uma coluna estreita sem precisar passar do meio dela, e sem vaivém)
      const lugares = [...raiz.children].filter((c): c is HTMLElement => !c.classList.contains('saindo') && !!c.querySelector(`[${o.atributo}]`));
      // (o item no ar sem o deslocamento dele)
      const caixas = lugares.map((c) => (c === v ? { a: lugar, t: tamanho(r) } : { a: inicio(c.getBoundingClientRect()), t: tamanho(c.getBoundingClientRect()) }));
      const vao = caixas.length > 1 ? Math.max(0, caixas[1].a - caixas[0].a - caixas[0].t) : 0;
      const desejado = centro - tamanho(r) / 2;
      let i = 0;
      let perto = Infinity;
      for (let k = 0, s = caixas[0]?.a ?? 0, n = 0; k < caixas.length; k++) {
        if (lugares[k] === v) continue;
        if (Math.abs(s - desejado) < perto) ((perto = Math.abs(s - desejado)), (i = n));
        s += caixas[k].t + vao;
        n++;
        if (n === caixas.length - 1 && Math.abs(s - desejado) < perto) ((perto = Math.abs(s - desejado)), (i = n));
      }
      const nova = mover(atual, o.id, i);
      d = p - pega - lugar;
      v.style.transform = x ? `translateX(${d}px)` : `translateY(${d}px)`;
      if (nova.join('\n') !== atual.join('\n')) {
        atual = nova;
        o.mudar(nova);
      }
    };
    const rolar = () => {
      const r = area ? area.getBoundingClientRect() : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
      const [a, b] = x ? [r.left, r.right] : [r.top, r.bottom];
      const passo = p < a + 40 ? -10 : p > b - 40 ? 10 : 0;
      if (passo) {
        if (area) {
          if (x) area.scrollLeft += passo;
          else area.scrollTop += passo;
        } else scrollBy(x ? passo : 0, x ? 0 : passo);
        colocar();
      }
      quadro = requestAnimationFrame(rolar);
    };
    const mexer = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      ev.preventDefault();
      p = ponto(ev);
      colocar();
    };
    const fim = (ficou: boolean) => {
      removeEventListener('pointermove', mexer);
      removeEventListener('pointerup', solto);
      removeEventListener('pointercancel', cancelado);
      removeEventListener('keydown', esc, true);
      cancelAnimationFrame(quadro);
      posicionar.current = null;
      document.documentElement.classList.remove('ordenando-pela-alca');
      if (!ficou) o.mudar(de);
      else if (atual.join('\n') !== de.join('\n')) o.guardar(atual);
      const v = vaga();
      if (v) {
        const noArAgora = v.style.transform;
        v.style.transform = '';
        const limpar = () => {
          Object.assign(v.style, { position: '', zIndex: '' });
          v.removeAttribute('data-no-ar');
        };
        // assenta no lugar, de onde estava no ar
        if (noArAgora && !semMovimento()) {
          const a = v.animate([{ transform: noArAgora }, { transform: 'none' }], { duration: DURACAO_VAGA, easing: SUAVE });
          a.onfinish = a.oncancel = limpar;
        } else limpar();
      }
      setNoAr(null);
    };
    const solto = (ev: PointerEvent) => ev.pointerId === e.pointerId && fim(true);
    const cancelado = (ev: PointerEvent) => ev.pointerId === e.pointerId && fim(false);
    const esc = (ev: globalThis.KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopPropagation();
      fim(false);
    };
    posicionar.current = colocar;
    document.documentElement.classList.add('ordenando-pela-alca');
    setNoAr(o.id);
    quadro = requestAnimationFrame(rolar);
    addEventListener('pointermove', mexer, { passive: false });
    addEventListener('pointerup', solto);
    addEventListener('pointercancel', cancelado);
    addEventListener('keydown', esc, true);
  };

  /** As setas (as do eixo e as do outro): um lugar para trás ou para a frente. */
  const tecla = (o: Pick<Lista, 'id' | 'ids' | 'mudar' | 'guardar'> & { /** o data-alca da alça (o foco volta a ela) */ alca: string }) => (e: KeyboardEvent<HTMLElement>) => {
    const passo = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : 0;
    const i = o.ids.indexOf(o.id);
    if (!passo || i < 0 || i + passo < 0 || i + passo >= o.ids.length) return;
    e.preventDefault();
    focar.current = o.alca;
    const nova = mover(o.ids, o.id, i + passo);
    o.mudar(nova);
    o.guardar(nova);
  };
  return { noAr, pegar, tecla };
}
