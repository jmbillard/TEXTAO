import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { calcoDaOutra, passoDaCabeca, poucoParaRolar } from '../modelo/arranjoDoCard';
import { TELA_DE_CELULAR } from './util';

/* A cabeça do card aberto que encolhe ao rolar (#441; #459, a spec 5.1: refeita). A cabeça fica por cima do corpo (presa
   no alto); o que some (o Status e a etiqueta, as campanhas, o Filme) vai numa `.cu-some`. Ficam o título, a atração,
   a pessoa da ficha, a linha PRAZO e os botões da direita.

   Sem animação nenhuma: a cabeça anda só com o gesto, quadro a quadro, no progresso `p` (0 aberta, 1 encolhida; as
   regras puras em src/modelo/arranjoDoCard.ts). As duas formas da cabeça (aberta e encolhida) são medidas; no meio do
   caminho, a cabeça fica na forma aberta, cortada na altura do progresso, e cada peça que fica anda (e o pôster
   encolhe) até o lugar dela na encolhida, enquanto o que some esmaece e sobe. Em 0 e em 1, nada de estilo à mão: só a
   classe `encolhida`.

   Cada área que rola tem em cima um calço (o `--recuo`, no padding de cima) do tamanho que a cabeça encolheu enquanto
   ela rolava: o conteúdo anda 1:1 com o gesto, descendo e subindo. Só a área do gesto da pessoa (a roda, o dedo, a
   barra, o teclado) mexe na cabeça; as outras ficam paradas pelo calço delas, ou acompanham a cabeça no começo. No
   começo de tudo, o gesto para cima abre a cabeça pelo tanto que rolaria. A rolagem feita pelo programa (o clique numa
   marca do texto, a troca de arranjo) cala a cabeça por um tempo (`calarACabeca`).

   O pôster do filme cresce do topo do título até a base da atração (em 2:3), medido nas duas cabeças (`--ph1` e `--ph2`),
   até 104 px no celular e 150 px no resto; `--h1` e `--h2` são as alturas da cabeça aberta e encolhida, e `--hc` a de
   agora (o topo do corpo). */

/** As áreas que rolam no corpo do card: a coluna das seções (ou a rolagem única do celular) e o texto do roteiro. */
export const AREAS_QUE_ROLAM = '.cu-lado-rola, .cu-rola, .cu-texto-col .cu-texto-rolar';
/** O que não leva o gesto para a cabeça: a gaveta da linha do tempo, os menus e os balões por cima do card. */
const FORA_DO_GESTO = '.cu-gaveta, [role="menu"], [role="dialog"]:not(.card-aberto), .balao-de-escolha, .seletor-atracao';
/** O teto do pôster: no celular e no resto. */
const TETO_DO_POSTER = { celular: 104, resto: 150 };
/** A folga do elástico do iOS (px): perto da ponta, depois dele, a rolagem ainda é a volta; e, depois de uma subida, a
    descida só encolhe a cabeça passando dela. */
const FOLGA = 8;

let quietoAte = 0;
/** A rolagem que vem a seguir é do programa: por esse tempo, ela não abre nem encolhe a cabeça. */
export function calarACabeca(ms: number) {
  quietoAte = Math.max(quietoAte, performance.now() + ms);
}
const calada = () => performance.now() < quietoAte;
const semMovimento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Uma peça que fica na cabeça: o tanto que anda até a encolhida e a escala (o pôster). */
interface PecaQueAnda {
  el: HTMLElement;
  dx: number;
  dy: number;
  escala: number;
  /** a largura na aberta e na encolhida, quando a encolhida é mais estreita (o título, ao lado dos botões no celular) */
  w?: [number, number];
}
/** O que some: em que ponto do progresso já sumiu (as de cima, antes). */
interface PecaQueSome {
  el: HTMLElement;
  fim: number;
}
interface Formas {
  cab: HTMLElement;
  h1: number;
  h2: number;
  n: number;
  anda: PecaQueAnda[];
  some: PecaQueSome[];
  /** a largura do bloco do título (`.cu-cab-id`) na aberta e na encolhida: no celular, ela aperta ao lado dos botões */
  id: { el: HTMLElement; w: [number, number] } | null;
  /** o título que muda de letra (no celular e deitado, menor na encolhida): a linha dele fica na altura da aberta e a
      letra e a entrelinha andam junto com o progresso */
  titulo: { linha: HTMLElement; el: HTMLElement; h: number; f: [number, number]; lh: [number, number] } | null;
}

/** As peças da cabeça: as que ficam (os botões, o pôster, o título e a atração, a ficha que fica) e as que somem. */
function pecasDaCabeca(cab: HTMLElement) {
  const anda = [...cab.querySelectorAll<HTMLElement>(':scope > .cu-cab-botoes, .cu-cab-id .prod-poster, .cu-cab-id .cu-com-poster-texto > *, :scope > .cu-cab-id > :not(.cu-com-poster, .cu-some), :scope > .cu-cab-ficha > :not(.cu-some), :scope > .cu-aviso')];
  const some = [...cab.querySelectorAll<HTMLElement>('.cu-some')].filter((el) => !el.parentElement?.closest('.cu-some'));
  return { anda, some };
}
function limpar(cab: HTMLElement, els: readonly HTMLElement[]) {
  cab.style.removeProperty('height');
  cab.style.removeProperty('overflow');
  for (const el of els) for (const k of ['transform', 'transform-origin', 'opacity', 'transition', 'visibility', 'max-width']) el.style.removeProperty(k);
}

/**
 * @param area a `.cu-area` do card (a cabeça e o corpo; recebe `--h1`, `--h2`, `--hc`, `--ph1`, `--ph2`)
 * @param pronto o card já está na tela
 * @param chave o que muda a cabeça sem mudar a altura dela (o pôster que chega com a leitura): mede de novo
 * @param encolherSeNaoCouber #575: o card abre com a cabeça já encolhida quando o Design não cabe acima do rodapé com ela
 *   aberta (no celular); o gesto para baixo, no começo, abre a cabeça como sempre. Decide uma vez por card aberto.
 * @returns encolhida: a classe da área (a cabeça toda encolhida)
 */
export function useCabecaDoCard(area: RefObject<HTMLElement | null>, pronto: boolean, chave = '', encolherSeNaoCouber = false) {
  const [encolhida, setEncolhida] = useState(false);
  const agora = useRef({ p: 0, ph1: 0, ph2: 0, formas: null as Formas | null, gesto: null as HTMLElement | null, ultimas: new WeakMap<HTMLElement, number>(), elastico: new WeakMap<HTMLElement, 'topo' | 'fim'>(), subiu: false, descida: 0, mover: null as ((p: number, dona: HTMLElement | null) => void) | null, decidiu: false });

  /** A cabeça no progresso p (sem mexer nos calços). */
  const pintar = useCallback(
    (p: number) => {
      const a = area.current;
      const m = agora.current;
      const f = m.formas;
      if (!a || !f) return;
      const enc = p >= 1;
      a.classList.toggle('encolhida', enc);
      setEncolhida(enc);
      a.style.setProperty('--hc', `${(f.h1 - p * f.n).toFixed(2)}px`);
      const els = [...f.anda.map((x) => x.el), ...f.some.map((x) => x.el), ...(f.id ? [f.id.el] : [])];
      if (f.titulo) for (const k of ['font-size', 'line-height', 'height']) (k === 'height' ? f.titulo.linha : f.titulo.el).style.removeProperty(k);
      if (p <= 0 || p >= 1) return limpar(f.cab, els);
      f.cab.style.height = `${(f.h1 - p * f.n).toFixed(2)}px`;
      f.cab.style.overflow = 'hidden';
      // o título aperta junto: no meio do caminho, ele não passa por baixo dos botões
      if (f.titulo) {
        const t = f.titulo;
        t.linha.style.height = `${t.h.toFixed(2)}px`;
        t.el.style.fontSize = `${(t.f[0] + (t.f[1] - t.f[0]) * p).toFixed(3)}px`;
        t.el.style.lineHeight = `${(t.lh[0] + (t.lh[1] - t.lh[0]) * p).toFixed(3)}px`;
      }
      if (f.id && f.id.w[1] < f.id.w[0] - 0.5) f.id.el.style.maxWidth = `${(f.id.w[0] + (f.id.w[1] - f.id.w[0]) * p).toFixed(2)}px`;
      for (const x of f.anda) {
        x.el.style.transition = 'none';
        x.el.style.transformOrigin = '0 0';
        x.el.style.transform = `translate(${(x.dx * p).toFixed(2)}px, ${(x.dy * p).toFixed(2)}px)${x.escala !== 1 ? ` scale(${(1 + (x.escala - 1) * p).toFixed(4)})` : ''}`;
        // a que fica mais estreita aperta junto (o título não passa por baixo dos botões no meio do caminho)
        if (x.w) x.el.style.maxWidth = `${(x.w[0] + (x.w[1] - x.w[0]) * p).toFixed(2)}px`;
      }
      for (const x of f.some) {
        x.el.style.transition = 'none';
        x.el.style.visibility = 'visible';
        x.el.style.opacity = Math.max(0, 1 - p / x.fim).toFixed(3);
        x.el.style.transform = `translateY(${(-p * f.n).toFixed(2)}px)`;
      }
    },
    [area],
  );

  const medir = useCallback(() => {
    const a = area.current;
    const cab = a?.querySelector<HTMLElement>(':scope > .cu-cabeca');
    if (!a || !cab) return;
    const m = agora.current;
    const { anda, some } = pecasDaCabeca(cab);
    const idEl = cab.querySelector<HTMLElement>(':scope > .cu-cab-id');
    const tituloEl = cab.querySelector<HTMLElement>('.cu-cab-id .cu-titulo');
    const linhaEl = tituloEl?.closest<HTMLElement>('.cu-titulo-linha') ?? null;
    limpar(cab, [...anda, ...some, ...(idEl ? [idEl] : [])]);
    for (const k of ['font-size', 'line-height']) tituloEl?.style.removeProperty(k);
    linhaEl?.style.removeProperty('height');
    a.classList.add('medindo');
    const cp = cab.querySelector<HTMLElement>('.cu-cab-id .cu-com-poster');
    if (cp) {
      const alto = () => {
        const t = cp.querySelector('.cu-titulo-linha, .cu-titulo-h');
        const at = cp.querySelector('.cu-cab-atracao .pa-valor > span') ?? cp.querySelector('.cu-cab-atracao');
        if (!t || !at) return 38;
        const topo = parseFloat(getComputedStyle(cp).getPropertyValue('--topo-do-texto')) || 0;
        // o card abre com a escala animada (o FLIP do cartão de origem): a medida na tela volta ao tamanho de verdade
        const escala = cp.offsetHeight ? cp.getBoundingClientRect().height / cp.offsetHeight : 1;
        return Math.max(38, Math.round((at.getBoundingClientRect().bottom - t.getBoundingClientRect().top) / (escala || 1) - topo));
      };
      // o pôster mais largo aperta o título, que pode quebrar em mais linhas e pedir um pôster maior: até 4 voltas
      const teto = matchMedia(TELA_DE_CELULAR).matches ? TETO_DO_POSTER.celular : TETO_DO_POSTER.resto;
      for (const [enc, k] of [[false, 'ph1'], [true, 'ph2']] as const) {
        a.classList.toggle('encolhida', enc);
        for (let volta = 0; volta < 4; volta++) {
          const h = Math.min(teto, alto());
          if (h === m[k]) break;
          m[k] = h;
          a.style.setProperty(`--${k}`, `${h}px`);
        }
      }
    }
    // as duas formas: onde cada peça está na aberta e na encolhida (em relação à cabeça, sem a escala do FLIP)
    const fotos = () => {
      const c = cab.getBoundingClientRect();
      const k = cab.offsetWidth ? c.width / cab.offsetWidth : 1;
      const rel = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        return { x: (r.left - c.left) / k, y: (r.top - c.top) / k, w: r.width / k, h: r.height / k };
      };
      const ct = tituloEl ? getComputedStyle(tituloEl) : null;
      return { h: cab.offsetHeight, anda: anda.map(rel), some: some.map(rel), id: idEl ? rel(idEl).w : 0, f: ct ? parseFloat(ct.fontSize) : 0, lh: ct ? parseFloat(ct.lineHeight) || 0 : 0, hl: linhaEl ? linhaEl.offsetHeight : 0 };
    };
    a.classList.remove('encolhida');
    const fa = fotos();
    a.classList.add('encolhida');
    const fb = fotos();
    const n = Math.max(0, fa.h - fb.h);
    m.formas = {
      cab,
      h1: fa.h,
      h2: fb.h,
      n,
      anda: anda.map((el, i) => ({
        el,
        dx: fb.anda[i].x - fa.anda[i].x,
        dy: fb.anda[i].y - fa.anda[i].y,
        escala: el.matches('.prod-poster') && fa.anda[i].h ? fb.anda[i].h / fa.anda[i].h : 1,
        ...(!el.matches('.prod-poster') && fb.anda[i].w < fa.anda[i].w - 0.5 ? { w: [fa.anda[i].w, fb.anda[i].w] as [number, number] } : {}),
      })),
      // o que está mais em cima some antes (a cabeça cortada chega nele primeiro)
      id: idEl ? { el: idEl, w: [fa.id, fb.id] } : null,
      titulo: tituloEl && linhaEl && fa.f && fb.f && Math.abs(fa.f - fb.f) > 0.1 ? { linha: linhaEl, el: tituloEl, h: fa.hl, f: [fa.f, fb.f], lh: [fa.lh, fb.lh] } : null,
      some: some.map((el, i) => ({ el, fim: n > 0 ? Math.min(0.5, Math.max(0.06, (fa.some[i].y / n) * 0.9)) : 0.5 })),
    };
    a.style.setProperty('--h1', `${fa.h}px`);
    a.style.setProperty('--h2', `${fb.h}px`);
    void cab.offsetHeight;
    pintar(m.p);
    // o "medindo" (sem transição) sai só com a cabeça já na forma de agora: saindo antes, a volta da encolhida (o título
    // de 16 px para 19 px no celular) virava transição com o movimento reduzido (0,01 ms em tudo), o grifo da prioridade
    // mudava de tamanho, a cabeça media de novo e a transição recomeçava, sem parar, com o texto grifado preso em 16 px
    void cab.offsetHeight;
    a.classList.remove('medindo');
  }, [area, pintar]);

  useLayoutEffect(() => {
    const a = area.current;
    if (!a || !pronto) return;
    medir();
    const cab = a.querySelector<HTMLElement>(':scope > .cu-cabeca');
    // a cabeça que muda de tamanho (a largura do card, o pôster que chega): mede de novo; não a que o progresso corta
    // (o observador avisa sempre uma vez ao começar: com tudo do tamanho em que foi medido, não mede de novo)
    let largura = a.clientWidth;
    const tamanhos = () => `${a.clientWidth}|${[...(cab?.children ?? [])].map((el) => `${el.clientWidth}x${el.clientHeight}`)}`;
    let medido = tamanhos();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
      const f = agora.current.formas;
      if (f && cab && cab.style.height && a.clientWidth === largura) return;
      if (tamanhos() === medido) return;
      largura = a.clientWidth;
      medir();
      medido = tamanhos();
    }) : null;
    ro?.observe(a);
    if (cab) for (const el of cab.children) ro?.observe(el);
    if (document.fonts?.status === 'loading') void document.fonts.ready.then(() => medir());
    // #575: o Design à vista sem rolar (sem a faixa de papel que fica em cima do rodapé fixo)
    const m = agora.current;
    if (encolherSeNaoCouber && !m.decidiu && m.mover) {
      m.decidiu = true;
      const design = a.querySelector<HTMLElement>('.cu-secao[data-secao="artes"]');
      const rola = a.querySelector<HTMLElement>('.cu-rola');
      const pe = a.closest('.cu')?.querySelector<HTMLElement>('.cu-pe');
      if (design && rola && m.p === 0) {
        const faixa = pe ? parseFloat(getComputedStyle(pe, '::before').height) || 0 : 0;
        if (design.getBoundingClientRect().bottom > rola.getBoundingClientRect().bottom - faixa) m.mover(1, null);
      }
    }
    return () => ro?.disconnect();
  }, [area, pronto, medir, chave, encolherSeNaoCouber]);

  useEffect(() => {
    const a = area.current;
    if (!a || !pronto) return;
    const m = agora.current;
    const areas = () => [...a.querySelectorAll<HTMLElement>(AREAS_QUE_ROLAM)];
    const calcoDe = (el: HTMLElement) => parseFloat(el.style.getPropertyValue('--recuo')) || 0;
    const porCalco = (el: HTMLElement, v: number) => el.style.setProperty('--recuo', `${v.toFixed(2)}px`);
    /** A cabeça vai para p; as áreas que não são a `dona` mudam o calço o tanto que a cabeça mudou. */
    const mover = (p: number, dona: HTMLElement | null) => {
      const f = m.formas;
      if (!f) return;
      p = Math.min(1, Math.max(0, p));
      const d = (p - m.p) * f.n;
      m.p = p;
      if (d)
        for (const el of areas()) {
          if (el === dona) continue;
          const o = calcoDaOutra({ d, st: el.scrollTop, calco: calcoDe(el) });
          porCalco(el, o.calco);
          if (o.noTopo && el.scrollTop) el.scrollTop = 0;
          m.ultimas.set(el, el.scrollTop);
        }
      pintar(p);
    };
    m.mover = mover;
    const rolou = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || !el.matches(AREAS_QUE_ROLAM)) return;
      const max = Math.max(0, el.scrollHeight - el.clientHeight);
      const bruto = el.scrollTop;
      const st = Math.min(max, Math.max(0, bruto));
      const ant = m.ultimas.get(el) ?? st;
      m.ultimas.set(el, st);
      // o elástico do iOS (a rolagem passa de 0 ou do máximo e volta) não é gesto da pessoa: nem a ida nem a volta mexem
      // na cabeça, até a rolagem sair da folga perto da ponta
      if (bruto !== st) {
        m.elastico.set(el, bruto < 0 ? 'topo' : 'fim');
        return;
      }
      const ponta = m.elastico.get(el);
      if (ponta) {
        if (ponta === 'topo' ? st <= FOLGA : st >= max - FOLGA) return;
        m.elastico.delete(el);
      }
      // a rolagem que não veio do gesto da pessoa nesta área não mexe na cabeça
      if (m.gesto && m.gesto.isConnected && el !== m.gesto) return;
      const f = m.formas;
      if (!f || f.n < 1 || calada()) return;
      // depois de uma subida, a descida só encolhe a cabeça passando da folga (o movimento pequeno não a faz alternar)
      if (st < ant) {
        m.subiu = true;
        m.descida = 0;
      } else if (m.subiu) {
        m.descida += st - ant;
        if (m.descida < FOLGA) return;
        m.subiu = false;
      }
      const calco = calcoDe(el);
      const pouco = poucoParaRolar({ altura: el.scrollHeight, calco, visivel: el.clientHeight, p: m.p, n: f.n });
      const r = passoDaCabeca({ p: m.p, n: f.n, calco, ant, st, pouco, seco: semMovimento() });
      if (r.p === m.p) return;
      porCalco(el, r.calco);
      mover(r.p, el);
      m.ultimas.set(el, el.scrollTop);
    };
    /** No começo de tudo, o gesto para cima abre a cabeça pelo tanto que rolaria (sem recomeçar nada a cada evento). */
    const abrirNoTopo = (px: number) => {
      const f = m.formas;
      if (!f || f.n < 1 || m.p <= 0 || calada()) return false;
      mover(semMovimento() ? 0 : m.p - px / f.n, null);
      return true;
    };
    const podeRolar = (n: HTMLElement, dy: number) => {
      const oy = getComputedStyle(n).overflowY;
      if (oy !== 'auto' && oy !== 'scroll') return false;
      return dy > 0 ? n.scrollTop < n.scrollHeight - n.clientHeight - 1 : n.scrollTop > 0.5;
    };
    // a roda rola o card em qualquer lugar: sobre o que rola (e ainda tem para onde ir), rola ele; sobre o que não rola (a
    // cabeça, o fim do texto), rola a área do último gesto ou, sem ela, a das seções
    const roda = (e: WheelEvent) => {
      const t = e.target instanceof HTMLElement ? e.target : null;
      if (!t || e.ctrlKey || t.closest(FORA_DO_GESTO)) return;
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? a.clientHeight : 1);
      if (!dy) return;
      for (let n: HTMLElement | null = t; n && n !== a; n = n.parentElement)
        if (podeRolar(n, dy)) {
          m.gesto = n.closest<HTMLElement>(AREAS_QUE_ROLAM) ?? n;
          return;
        }
      const alvo = [m.gesto, a.querySelector<HTMLElement>('.cu-rola, .cu-lado-rola')].find((x): x is HTMLElement => !!x && x.isConnected && x.matches(AREAS_QUE_ROLAM) && podeRolar(x, dy));
      if (alvo) {
        e.preventDefault();
        m.gesto = alvo;
        alvo.scrollTop += dy;
        return;
      }
      if (dy < 0 && abrirNoTopo(-dy)) e.preventDefault();
    };
    const aponta = (e: Event) => {
      const t = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>(AREAS_QUE_ROLAM) : null;
      if (t) m.gesto = t;
    };
    const tecla = () => {
      const f = document.activeElement;
      m.gesto = (f instanceof HTMLElement && f.closest<HTMLElement>(AREAS_QUE_ROLAM)) || null;
    };
    let dedoY: number | null = null;
    const toque = (e: TouchEvent) => {
      dedoY = e.touches[0]?.clientY ?? null;
      aponta(e);
    };
    const arrasto = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY;
      if (dedoY === null || y === undefined) return;
      const d = y - dedoY;
      dedoY = y;
      const t = e.target instanceof HTMLElement ? e.target : null;
      if (d <= 0 || !t || t.closest(FORA_DO_GESTO)) return;
      const ar = t.closest<HTMLElement>(AREAS_QUE_ROLAM);
      if (ar && ar.scrollTop > 0.5) return; // a área ainda sobe: a rolagem é dela
      if (abrirNoTopo(d) && e.cancelable) e.preventDefault();
    };
    const solta = () => (dedoY = null);
    a.addEventListener('scroll', rolou, { capture: true, passive: true });
    a.addEventListener('wheel', roda, { capture: true, passive: false });
    a.addEventListener('pointerdown', aponta, true);
    a.addEventListener('keydown', tecla, true);
    a.addEventListener('touchstart', toque, { capture: true, passive: true });
    a.addEventListener('touchmove', arrasto, { capture: true, passive: false });
    a.addEventListener('touchend', solta, { capture: true, passive: true });
    return () => {
      m.mover = null;
      a.removeEventListener('scroll', rolou, { capture: true });
      a.removeEventListener('wheel', roda, { capture: true });
      a.removeEventListener('pointerdown', aponta, true);
      a.removeEventListener('keydown', tecla, true);
      a.removeEventListener('touchstart', toque, { capture: true });
      a.removeEventListener('touchmove', arrasto, { capture: true });
      a.removeEventListener('touchend', solta, { capture: true });
    };
  }, [area, pronto, pintar]);

  return { encolhida, medir };
}
