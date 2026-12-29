import { useLayoutEffect, useRef, type RefObject } from 'react';
import { SUAVE } from './cena';
import { semMovimento } from './util';

/* O movimento da tela de produções (#159): o que muda de lugar desliza em vez de pular. Rápido (de 150 a 250 ms), na curva --suave, e nada com prefers-reduced-motion. */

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
 *
 * #535: o que fica longe da tela (antes e depois) troca direto, sem animação; o que passa por ela desliza como sempre.
 */
export function useDeslize(
  raiz: RefObject<HTMLElement | null>,
  seletor: string,
  atributo: string,
  disposicao: string,
  { chegada = true, maximo = MAX_DESLIZANDO, atraso, esmaecer = true, dentro, crescer = false }: { chegada?: boolean; maximo?: number; atraso?: (e: HTMLElement) => number; esmaecer?: boolean; dentro?: { seletor: string; atributo: string }; crescer?: boolean } = {},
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
      // quem espera a vez na cascata fica escondido até ela (o primeiro quadro vale antes de começar)
      const a = e.animate(quadros, { duration: DURACAO_DO_DESLIZE, easing: SUAVE, delay: espera, fill: espera ? 'backwards' : 'none' });
      animacoes.set(e, a);
      const fim = () => {
        if (animacoes.get(e) === a) e.classList.remove('deslizando');
      };
      a.onfinish = fim;
      a.oncancel = fim;
    }
  });
}
