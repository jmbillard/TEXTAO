import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as PointerDoReact, type RefObject } from 'react';
import { moverAPraca } from '../modelo/producoesPorPraca';
import { semMovimento } from './util';

/* O movimento da tela de produções (#159): o que muda de lugar desliza em vez de pular, e as praças se arrumam
   arrastando. Rápido (de 150 a 250 ms), na curva --suave, e nada com prefers-reduced-motion. */

/** A curva --suave de estilos.css, para as animações feitas aqui. */
const SUAVE = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const DURACAO_DO_DESLIZE = 240;
/** Mais do que isso de uma vez (uma releitura que muda a tela toda) não desliza: o olho não acompanha. */
const MAX_DESLIZANDO = 30;

const animacoes = new WeakMap<Element, Animation>();

type Caixa = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;

/**
 * Se o deslize de `de` até `para` aparece na tela (#535): a caixa que cobre o caminho todo cruza a janela, com meia tela de
 * folga em cada lado (a medida pode vir torta pelo deslize de quem está por fora, como o bloco que chega encolhido). O que
 * fica longe troca direto, sem animação: animar centenas de cards fora da tela só custava o estilo, no meio do toque. Sem
 * `de` (o que chegou agora), vale onde ele está.
 */
export function passaPelaTela(de: Caixa | undefined, para: Caixa, tela: { largura: number; altura: number }) {
  const a = de ?? para;
  const x = tela.largura / 2;
  const y = tela.altura / 2;
  return Math.max(a.right, para.right) > -x && Math.min(a.left, para.left) < tela.largura + x && Math.max(a.bottom, para.bottom) > -y && Math.min(a.top, para.top) < tela.altura + y;
}

/**
 * Deslize (FLIP) dos elementos da raiz que casam com o seletor, pelo atributo que os identifica (o card pela
 * data-producao, o bloco pela data-praca): quando a disposição muda, o que mudou de lugar desliza da posição antiga até
 * a nova (o card que vai de uma coluna para outra, os vizinhos que abrem ou fecham o espaço), e o que chegou agora
 * aparece subindo de leve (com prefers-reduced-motion, os dois só esmaecem). A foto de antes é tirada na renderização,
 * antes de o React mexer na tela. A primeira disposição (a tela que acabou de ler) não anima.
 * @param chegada o que chegou agora aparece subindo (padrão); sem ela, só o que mudou de lugar desliza (a chegada fica
 *   com o CSS, como a cascata da busca, #161)
 * @param maximo quantos animam de uma vez (padrão: 30); o filtro por campanha (#179), que é um gesto da pessoa, anima
 *   todos
 * @param atraso a espera de quem chega (a cascata do filtro por campanha, #179); sem ele, chegam juntos
 * @param esmaecer com prefers-reduced-motion, o que mudou esmaece (padrão); sem ele, nada anima (a troca de visão, #223)
 * @param dentro o que desliza dentro de outro que também desliza (a claquete na posição do Montar, #261): o elemento
 *   desconta o deslize do de fora (pelo seletor e pelo atributo dele), para não andar em dobro
 * @param crescer o que ficou maior (a coluna e o card na troca entre Kanban e Lista) cresce do tamanho de antes até o novo,
 *   pelo recorte, junto com o deslize
 * @param semCorte o ancestral que corta o que passa da borda dele (a coluna das Produções): enquanto um item desliza
 *   dentro dele, ganha a classe `sem-corte` e o item aparece no caminho todo. #535: era um `:has(.deslizando)` no CSS, e
 *   cada card que começava ou acabava de deslizar recalculava o estilo da tela inteira
 *
 * #535: o que fica longe da tela (antes e depois) troca direto, sem animação; o que passa por ela desliza como sempre.
 */
export function useDeslize(
  raiz: RefObject<HTMLElement | null>,
  seletor: string,
  atributo: string,
  disposicao: string,
  { chegada = true, maximo = MAX_DESLIZANDO, atraso, esmaecer = true, dentro, semCorte, crescer = false }: { chegada?: boolean; maximo?: number; atraso?: (e: HTMLElement) => number; esmaecer?: boolean; dentro?: { seletor: string; atributo: string }; semCorte?: string; crescer?: boolean } = {},
) {
  const ultima = useRef('');
  const fotografar = () => {
    const el = raiz.current;
    if (!el || !ultima.current || ultima.current === disposicao) return null;
    // #363: o mesmo card pode estar em dois lugares (o de vários designers, no bloco de cada um): as posições de cada um
    const fotos = new Map<string, DOMRect[]>();
    for (const e of el.querySelectorAll<HTMLElement>(seletor)) {
      const chave = e.getAttribute(atributo) ?? '';
      fotos.set(chave, [...(fotos.get(chave) ?? []), e.getBoundingClientRect()]);
    }
    return fotos;
  };
  const antes = fotografar();
  // os de fora (dentro): onde estavam, para descontar o deslize deles
  const antesDeFora = antes && dentro && raiz.current ? new Map([...raiz.current.querySelectorAll<HTMLElement>(dentro.seletor)].map((e) => [e.getAttribute(dentro.atributo) ?? '', e.getBoundingClientRect()])) : null;
  const deslizeDeFora = (e: HTMLElement) => {
    const fora = dentro && antesDeFora ? e.parentElement?.closest<HTMLElement>(dentro.seletor) : null;
    const de = fora && antesDeFora?.get(fora.getAttribute(dentro!.atributo) ?? '');
    if (!fora || !de) return { x: 0, y: 0 };
    const para = fora.getBoundingClientRect();
    return { x: de.left - para.left, y: de.top - para.top };
  };
  useLayoutEffect(() => {
    ultima.current = disposicao;
    const el = raiz.current;
    if (!antes || !el) return;
    const agora = [...el.querySelectorAll<HTMLElement>(seletor)];
    for (const e of agora) animacoes.get(e)?.cancel();
    // com prefers-reduced-motion, nada desliza: o que mudou de lugar ou chegou só esmaece no lugar novo
    const parado = semMovimento();
    if (parado && !esmaecer) return;
    /** Onde o elemento estava: a posição de antes com o mesmo atributo mais perto da de agora (cada uma serve a um só). */
    const sobra = new Map([...antes].map(([k, v]) => [k, [...v]]));
    const deOnde = (e: HTMLElement, para: DOMRect) => {
      const fotos = sobra.get(e.getAttribute(atributo) ?? '');
      if (!fotos?.length) return undefined;
      const distancia = (r: DOMRect) => Math.hypot(r.left - para.left, r.top - para.top);
      const i = fotos.reduce((melhor, r, j) => (distancia(r) < distancia(fotos[melhor]) ? j : melhor), 0);
      return fotos.splice(i, 1)[0];
    };
    type Mudanca = { e: HTMLElement; quadros: Keyframe[]; espera?: number; de?: DOMRect; para: DOMRect };
    const mudancas = agora.flatMap((e): Mudanca[] => {
      const para = e.getBoundingClientRect();
      const de = deOnde(e, para);
      if (!de && !chegada) return [];
      const mudou = !de || Math.abs(de.left - para.left) > 0.5 || Math.abs(de.top - para.top) > 0.5;
      if (parado) return mudou ? [{ e, quadros: [{ opacity: 0 }, { opacity: 1 }], de, para }] : [];
      if (!de) return [{ e, quadros: [{ opacity: 0, transform: 'translateY(6px) scale(0.98)' }, { opacity: 1, transform: 'none' }], espera: atraso?.(e) ?? 0, para }];
      const fora = deslizeDeFora(e);
      const dx = de.left - para.left - fora.x;
      const dy = de.top - para.top - fora.y;
      const dw = crescer ? Math.max(0, para.width - de.width) : 0;
      const dh = crescer ? Math.max(0, para.height - de.height) : 0;
      if (dw > 0.5 || dh > 0.5) {
        const raio = getComputedStyle(e).borderTopLeftRadius;
        return [{ e, quadros: [{ transform: `translate(${dx}px, ${dy}px)`, clipPath: `inset(0 ${dw}px ${dh}px 0 round ${raio})` }, { transform: 'none', clipPath: `inset(0 0 0 0 round ${raio})` }], de, para }];
      }
      return Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5 ? [{ e, quadros: [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], de, para }] : [];
    });
    if (mudancas.length > maximo) return;
    // as leituras acabam aqui: daqui em diante só escrita, para não forçar o layout de novo
    const tela = { largura: innerWidth, altura: innerHeight };
    for (const { e, quadros, espera = 0, de, para } of mudancas) {
      if (!passaPelaTela(de, para, tela)) continue;
      e.classList.add('deslizando');
      const solto = semCorte ? e.parentElement?.closest(semCorte) : null;
      solto?.classList.add('sem-corte');
      // quem espera a vez na cascata fica escondido até ela (o primeiro quadro vale antes de começar)
      const a = e.animate(quadros, { duration: DURACAO_DO_DESLIZE, easing: SUAVE, delay: espera, fill: espera ? 'backwards' : 'none' });
      animacoes.set(e, a);
      const fim = () => {
        if (animacoes.get(e) === a) e.classList.remove('deslizando');
        if (solto && !solto.querySelector('.deslizando')) solto.classList.remove('sem-corte');
      };
      a.onfinish = fim;
      a.oncancel = fim;
    }
  });
}

/** Perto da borda da área (ou da janela, no celular), a área rola sozinha enquanto a praça está no ar. */
const BORDA = 56;
const PASSO = 14;
/** No mouse, o arrasto começa depois de andar uns pixels, para o clique continuar clique. */
const ANDAR_NO_MOUSE = 5;

/**
 * Arrumar as praças arrastando (#159): o bloco inteiro, pela faixa do nome. No mouse, a faixa toda; no dedo e na caneta,
 * a alça (⠿) da faixa, que não rola a página (o resto rola como sempre). Com a praça no ar, as outras abrem o lugar
 * dela na hora (`mudar`, com o deslize da tela); solta, ela assenta no lugar e a ordem fica (`soltar`). Esc cancela e
 * volta a ordem de antes. `eixo`: lado a lado ('x', no computador e no tablet) ou uma embaixo da outra ('y', no celular).
 */
export function useReordenar(area: RefObject<HTMLElement | null>, ordem: readonly string[], eixo: 'x' | 'y', mudar: (ordem: string[]) => void, soltar: (ordem: string[]) => void) {
  const [levantada, setLevantada] = useState<string | null>(null);
  const atual = useRef(ordem);
  atual.current = ordem;
  const regras = useRef({ mudar, soltar, eixo });
  regras.current = { mudar, soltar, eixo };
  // depois de cada mudança de ordem, a praça no ar volta para baixo do ponteiro
  const posicionar = useRef<(() => void) | null>(null);
  useLayoutEffect(() => posicionar.current?.());

  const iniciar = useCallback(
    (praca: string) => (e: PointerDoReact<HTMLElement>) => {
      const raiz = area.current;
      if (e.button !== 0 || !raiz || posicionar.current) return;
      const alvo = e.target as HTMLElement;
      const naAlca = !!alvo.closest('.prod-alca');
      if (e.pointerType !== 'mouse' && !naAlca) return;
      if (!naAlca && alvo.closest('button, a, input')) return;
      const pega0 = e.currentTarget.closest<HTMLElement>('.prod-bloco');
      if (!pega0) return;
      // #284: a recolhida (na pilha) arrastada para fora dela abre no lugar onde fica; de volta à pilha, fecha. O bloco
      // muda de elemento ao abrir e ao fechar: é achado de novo a cada vez, pela praça
      const fechada = !atual.current.includes(praca);
      const oBloco = () => raiz.querySelector<HTMLElement>(`.prod-bloco[data-praca="${CSS.escape(praca)}"]`) ?? pega0;
      if (naAlca) e.preventDefault();
      const { eixo: no } = regras.current;
      const de = [...atual.current];
      const inicio = { x: e.clientX, y: e.clientY };
      let ultimo = inicio;
      let comecou = false;
      let quadro = 0;
      const lugar = (b: HTMLElement) => (no === 'x' ? b.offsetLeft : b.offsetTop);
      const tamanho = (b: HTMLElement) => (no === 'x' ? b.offsetWidth : b.offsetHeight);
      const naArea = (p: { x: number; y: number }) => {
        const r = raiz.getBoundingClientRect();
        return no === 'x' ? p.x - r.left + raiz.scrollLeft : p.y - r.top + raiz.scrollTop;
      };
      const pega = naArea(inicio) - lugar(pega0);

      const colocar = () => {
        const bloco = oBloco();
        const centro = naArea(ultimo) - pega + tamanho(bloco) / 2;
        const outros = [...raiz.querySelectorAll<HTMLElement>(':scope > .prod-bloco')].filter((b) => b !== bloco);
        const i = outros.filter((b) => lugar(b) + tamanho(b) / 2 < centro).length;
        const pilha = raiz.querySelector<HTMLElement>(':scope > .prod-pilha');
        const naPilha = fechada && !!pilha && naArea(ultimo) < lugar(pilha) + tamanho(pilha);
        const nova = naPilha ? atual.current.filter((p) => p !== praca) : moverAPraca(atual.current, praca, i);
        if (nova.join('\n') !== atual.current.join('\n')) {
          atual.current = nova;
          regras.current.mudar(nova);
        }
        const d = naArea(ultimo) - pega - lugar(bloco);
        bloco.style.transform = no === 'x' ? `translateX(${d}px)` : `translateY(${d}px)`;
      };
      const comecar = () => {
        comecou = true;
        posicionar.current = colocar;
        document.body.classList.add('prod-reordenando');
        setLevantada(praca);
        const rolar = () => {
          if (no === 'x') {
            const r = raiz.getBoundingClientRect();
            const passo = ultimo.x < r.left + BORDA ? -PASSO : ultimo.x > r.right - BORDA ? PASSO : 0;
            if (passo) {
              raiz.scrollLeft += passo;
              colocar();
            }
          } else {
            const passo = ultimo.y < BORDA ? -PASSO : ultimo.y > innerHeight - BORDA ? PASSO : 0;
            if (passo) {
              scrollBy(0, passo);
              colocar();
            }
          }
          quadro = requestAnimationFrame(rolar);
        };
        quadro = requestAnimationFrame(rolar);
      };
      const mover = (ev: PointerEvent) => {
        if (ev.pointerId !== e.pointerId) return;
        ultimo = { x: ev.clientX, y: ev.clientY };
        if (!comecou) {
          if (!naAlca && Math.hypot(ev.clientX - inicio.x, ev.clientY - inicio.y) < ANDAR_NO_MOUSE) return;
          comecar();
        }
        ev.preventDefault();
        colocar();
      };
      const fim = (ficou: boolean) => {
        removeEventListener('pointermove', mover);
        removeEventListener('pointerup', solto);
        removeEventListener('pointercancel', cancelado);
        removeEventListener('keydown', esc, true);
        cancelAnimationFrame(quadro);
        posicionar.current = null;
        if (!comecou) return;
        document.body.classList.remove('prod-reordenando');
        // o clique que o mouse solta no fim do arrasto não abre nem fecha a praça
        const engolir = (ev: MouseEvent) => ev.stopPropagation();
        addEventListener('click', engolir, { capture: true, once: true });
        setTimeout(() => removeEventListener('click', engolir, { capture: true }), 0);
        // a praça assenta no lugar dela, de onde estava no ar
        const bloco = oBloco();
        const noAr = bloco.style.transform;
        bloco.style.transform = '';
        setLevantada(null);
        if (ficou) regras.current.soltar([...atual.current]);
        else regras.current.mudar(de);
        // (o deslize da tela, se a ordem voltou atrás, troca esta animação pela dele, que parte do mesmo lugar)
        if (noAr && !semMovimento()) animacoes.set(bloco, bloco.animate([{ transform: noAr }, { transform: 'none' }], { duration: DURACAO_DO_DESLIZE, easing: SUAVE }));
      };
      const solto = (ev: PointerEvent) => ev.pointerId === e.pointerId && fim(true);
      const cancelado = (ev: PointerEvent) => ev.pointerId === e.pointerId && fim(false);
      const esc = (ev: KeyboardEvent) => {
        if (ev.key !== 'Escape' || !comecou) return;
        ev.preventDefault();
        ev.stopPropagation();
        fim(false);
      };
      addEventListener('pointermove', mover, { passive: false });
      addEventListener('pointerup', solto);
      addEventListener('pointercancel', cancelado);
      addEventListener('keydown', esc, true);
    },
    [area],
  );
  return { levantada, iniciar };
}

/** A chave da coluna do Kanban na troca de tamanho (#457): "praça/coluna" (a praça é a do bloco dela). */
const chaveDaColuna = (coluna: HTMLElement | null | undefined) => `${coluna?.closest<HTMLElement>('.prod-bloco')?.dataset.praca ?? ''}/${coluna?.dataset.coluna ?? ''}`;

/**
 * A troca do tamanho dos cards de uma coluna (#440, #452): uma só transição, na mesma duração do deslize. A largura das
 * colunas desliza pelo CSS (a lista das larguras e o mínimo do bloco, com `data-troca` na área enquanto dura); aqui, os
 * cards: o que cresceu se revela de cima para baixo (o contorno de antes até o de agora), o que encolheu esmaece no lugar
 * novo, e todos deslizam da posição de antes (FLIP) para a nova, sem a vizinha balançar. A rolagem fica presa ao card que
 * estava à vista (o da coluna que mudou, quando há): a posição dele não se mexe na tela, no instante da troca nem nos
 * quadros em que as larguras ainda reacomodam o texto. Com prefers-reduced-motion, a troca é direta.
 * #457: o tamanho é por praça; a chave de cada coluna é "praça/coluna" (`chaveDaColuna`). Só conta como troca a coluna
 * que já estava na tela e mudou de tamanho: a praça que chega (abriu, a leitura trouxe) não dispara a transição.
 * @param tamanhos o tamanho de cada coluna, pela chave "praça/coluna" (a chave da troca)
 */
export function useTrocaDeTamanho(area: RefObject<HTMLElement | null>, tamanhos: Readonly<Record<string, string>>) {
  const chave = JSON.stringify(tamanhos);
  const ultima = useRef({ chave: '', tamanhos });
  // o laço que prende a rolagem sobrevive às renderizações que vêm logo depois (a resposta do servidor, outra tela que muda)
  const laco = useRef(0);
  useEffect(() => () => cancelAnimationFrame(laco.current), []);
  const rolaDe = (e: HTMLElement) => {
    for (let x = e.parentElement; x && x !== area.current; x = x.parentElement) if (/auto|scroll/.test(getComputedStyle(x).overflowY)) return x;
    return null;
  };
  /** O card à vista no alto de cada área que rola (o da coluna que mudou, se houver) e onde ele estava na área. */
  const ancorar = (el: HTMLElement, mudadas: string[]) => {
    const ancoras = new Map<HTMLElement, { card: HTMLElement; topo: number }>();
    for (const c of el.querySelectorAll<HTMLElement>('.prod-coluna .prod-card[data-producao]')) {
      const rola = rolaDe(c);
      if (!rola) continue;
      const coluna = c.closest<HTMLElement>('.prod-coluna');
      const limite = Math.max(rola.getBoundingClientRect().top, coluna?.querySelector('h3')?.getBoundingClientRect().bottom ?? 0);
      const r = c.getBoundingClientRect();
      if (r.bottom <= limite + 4) continue;
      const atual = ancoras.get(rola);
      const daMudada = mudadas.includes(chaveDaColuna(coluna));
      const atualDaMudada = atual && mudadas.includes(chaveDaColuna(atual.card.closest<HTMLElement>('.prod-coluna')));
      if (!atual || (daMudada && !atualDaMudada)) ancoras.set(rola, { card: c, topo: r.top });
    }
    return ancoras;
  };
  const antigos = ultima.current.tamanhos;
  const mudadas = ultima.current.chave && ultima.current.chave !== chave ? Object.keys(tamanhos).filter((k) => k in antigos && tamanhos[k] !== antigos[k]) : [];
  const trocou = mudadas.length > 0;
  // a foto de antes, na renderização, antes de o React mexer na tela
  const antes = (() => {
    const el = area.current;
    if (!trocou || !el) return null;
    const fotos = new Map<string, { r: DOMRect; h: number }[]>();
    for (const c of el.querySelectorAll<HTMLElement>('.prod-coluna .prod-card[data-producao]')) {
      const id = c.dataset.producao ?? '';
      const r = c.getBoundingClientRect();
      fotos.set(id, [...(fotos.get(id) ?? []), { r, h: r.height }]);
    }
    const ancoras = ancorar(el, mudadas);
    // #454: a marca da troca já na renderização, antes de o React mudar a tela: os efeitos de layout dos filhos (as vagas
    // da coluna que mudou) leem a tela antes do daqui, e o estilo novo sem a marca saía sem a transição do mínimo do bloco
    if (!semMovimento()) el.dataset.troca = '';
    return { fotos, ancoras };
  })();
  useLayoutEffect(() => {
    ultima.current = { chave, tamanhos };
    const el = area.current;
    if (!antes || !el || semMovimento()) return;
    // antes de qualquer leitura da tela (que já recalcularia o estilo novo sem a transição): a área leva a marca da troca
    el.dataset.troca = '';
    // prende a rolagem no card que estava à vista, antes de pintar
    const presas = [...antes.ancoras].map(([rola, a]) => ({ rola, card: a.card, topo: a.topo }));
    const prender = () => {
      for (const p of presas) if (p.card.isConnected) p.rola.scrollTop += p.card.getBoundingClientRect().top - p.topo;
    };
    prender();
    for (const c of el.querySelectorAll<HTMLElement>('.prod-card.deslizando')) animacoes.get(c)?.cancel();
    const sobra = new Map([...antes.fotos].map(([k, v]) => [k, [...v]]));
    const cards = [...el.querySelectorAll<HTMLElement>('.prod-coluna .prod-card[data-producao]')];
    let n = 0;
    for (const c of cards) {
      const para = c.getBoundingClientRect();
      const fotos = sobra.get(c.dataset.producao ?? '');
      if (!fotos?.length) continue;
      const i = fotos.reduce((m, f, j) => (Math.hypot(f.r.left - para.left, f.r.top - para.top) < Math.hypot(fotos[m].r.left - para.left, fotos[m].r.top - para.top) ? j : m), 0);
      const de = fotos.splice(i, 1)[0];
      // a posição de antes, já com a rolagem presa (a foto foi tirada antes de ela se ajustar)
      const dx = de.r.left - para.left;
      const dy = de.r.top - para.top;
      const cresceu = para.height - de.h;
      const quadros: Keyframe[] =
        cresceu > 0.5
          ? [{ transform: `translate(${dx}px, ${dy}px)`, clipPath: `inset(-8px -8px ${cresceu}px -8px)` }, { transform: 'none', clipPath: 'inset(-8px -8px -8px -8px)' }]
          : cresceu < -0.5
            ? [{ transform: `translate(${dx}px, ${dy}px)`, opacity: 0.45 }, { transform: 'none', opacity: 1 }]
            : Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5
              ? [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }]
              : [];
      if (!quadros.length || n++ >= 60) continue;
      c.classList.add('deslizando');
      const a = c.animate(quadros, { duration: DURACAO_DO_DESLIZE, easing: SUAVE });
      animacoes.set(c, a);
      const fim = () => animacoes.get(c) === a && c.classList.remove('deslizando');
      a.onfinish = fim;
      a.oncancel = fim;
    }
    // enquanto as larguras deslizam (e o texto reacomoda), a rolagem segue presa ao card. #454: a marca da troca só sai
    // quando a transição das larguras acabou (não pelo relógio): tirada antes, a transição do mínimo do bloco é cortada e a
    // praça pula para a largura final (num quadro atrasado, ou com as animações paradas)
    const larguraAndando = () =>
      typeof el.getAnimations === 'function' &&
      el.getAnimations({ subtree: true }).some((a) => 'transitionProperty' in a && /^(min-width|grid-template-columns)$/.test(String(a.transitionProperty)) && (a.playState === 'running' || a.playState === 'paused'));
    const t0 = performance.now();
    cancelAnimationFrame(laco.current);
    laco.current = requestAnimationFrame(function passo() {
      prender();
      if (performance.now() - t0 < DURACAO_DO_DESLIZE + 60 || larguraAndando()) laco.current = requestAnimationFrame(passo);
      else delete el.dataset.troca;
    });
  });
}

/**
 * A rolagem de cada praça (#167, #210), sem renderizar de novo: cada praça rola sozinha (as colunas dela, `.prod-colunas`),
 * e o bloco ganha `data-rolada` quando desceu (o cabeçalho das colunas baixa, pelo
 * CSS); cada coluna ganha `data-coberta` quando há card passando por baixo do cabeçalho preso dela (a sombra da fenda).
 * Na rolagem (o evento não sobe: a área escuta na captura) e quando a tela muda de tamanho.
 */
export function useRolagemDosBlocos(area: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      for (const b of el.querySelectorAll<HTMLElement>(':scope > .prod-bloco')) {
        // #452: com histerese (liga acima de 2 px, desliga em zero): o cabeçalho que baixa muda a altura em 6 px, e a âncora de
        // rolagem do navegador compensa; sem a folga, uma rolagem de 1 a 6 px ligava e desligava a cada quadro, sem parar
        const st = b.querySelector<HTMLElement>(':scope > .prod-colunas')?.scrollTop ?? 0;
        const rolada = b.hasAttribute('data-rolada') ? st > 0.5 : st > 2;
        if (rolada) b.dataset.rolada = '';
        else delete b.dataset.rolada;
        for (const c of b.querySelectorAll<HTMLElement>('.prod-coluna')) {
          const fim = c.querySelector('h3')?.getBoundingClientRect().bottom ?? 0;
          // um card (ou a divisória do dia) começa acima do pé do cabeçalho e ainda aparece embaixo dele
          const coberta = rolada && [...c.querySelectorAll('.prod-card, .prod-dia-nome')].some((x) => {
            const r = x.getBoundingClientRect();
            return r.top < fim - 1 && r.bottom > fim;
          });
          if (coberta) c.dataset.coberta = '';
          else delete c.dataset.coberta;
        }
      }
    };
    const pedir = () => {
      if (!quadro) quadro = requestAnimationFrame(medir);
    };
    el.addEventListener('scroll', pedir, { passive: true, capture: true });
    window.addEventListener('resize', pedir);
    medir();
    return () => {
      cancelAnimationFrame(quadro);
      el.removeEventListener('scroll', pedir, { capture: true });
      window.removeEventListener('resize', pedir);
    };
  });
}
