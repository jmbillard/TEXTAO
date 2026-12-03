import { useLayoutEffect, useRef, type RefObject } from 'react';
import { calarACabeca } from './cabecaDoCard';
import { SUAVE } from './cena';
import { semMovimento } from './util';

/* A troca do arranjo do card aberto (#441): o roteiro encolhido (as seções numa coluna só) ou de volta ao lado. Animada
   com FLIP em 250 ms, sem perder o contexto: a seção que a pessoa lia continua no mesmo lugar da coluna (a âncora), e
   cada peça desliza de onde estava. A coluna das seções inteira desliza na horizontal (a rolagem vai junto: nada fica
   cortado pela borda dela); cada seção, por dentro, só acerta o que sobrou (a nova quebra de linha). Fechando, uma cópia
   da coluna do texto fica no lugar dela e fecha da direita para a esquerda; abrindo, a coluna do texto abre da esquerda
   para a direita. A linha recolhida do roteiro esmaece vinda do lugar da caixa. Com o movimento reduzido, troca direto
   (com a rolagem reposta). */

export const DURACAO_DA_TROCA = 250;

const LADO = '.cu-lado-rola';
const CAIXA = '.cu-texto-col > .cu-texto-caixa, .cu-lado-rola > [data-secao="texto"]';
const GAVETA = '.cu-gaveta.aberta';

/** A chave de cada peça da coluna das seções: a seção (o `data-secao`) ou a classe (o "+ descrição"). */
const chaveDoFilho = (el: Element) => (el as HTMLElement).dataset.secao || el.className.split(' ')[0];

interface Foto {
  pecas: Map<string, DOMRect>;
  ancora: { noTopo: boolean; lista: { k: string; off: number }[] } | null;
  textoTop: number;
  fantasma: { el: HTMLElement; r: DOMRect } | null;
}

function foto(corpo: HTMLElement, fechando: boolean): Foto {
  const lado = corpo.querySelector<HTMLElement>(LADO);
  const caixa = corpo.querySelector(CAIXA);
  const pecas = new Map<string, DOMRect>();
  if (lado) for (const el of lado.children) pecas.set(chaveDoFilho(el), el.getBoundingClientRect());
  if (caixa) pecas.set('roteiro-da-troca', caixa.getBoundingClientRect());
  const g = corpo.querySelector(GAVETA);
  if (g) pecas.set('gaveta', g.getBoundingClientRect());
  // a âncora: a primeira peça que começa à vista no alto da coluna (a que o olho lê); a cortada em cima fica de reserva
  let ancora: Foto['ancora'] = null;
  if (lado) {
    const r0 = lado.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(lado).paddingTop) || 0;
    const vis = [...lado.children].filter((el) => el.getBoundingClientRect().bottom > r0.top + pad + 4).map((el) => ({ k: chaveDoFilho(el), off: el.getBoundingClientRect().top - r0.top }));
    const i = vis.findIndex((x) => x.off >= pad - 2);
    ancora = { noTopo: lado.scrollTop <= 1, lista: i > 0 ? [...vis.slice(i), ...vis.slice(0, i)] : vis };
  }
  const textoTop = corpo.querySelector('.cu-texto-col .cu-texto-rolar')?.scrollTop ?? 0;
  const col = fechando ? corpo.querySelector<HTMLElement>('.cu-texto-col') : null;
  const fantasma = col && !semMovimento() ? { el: col.cloneNode(true) as HTMLElement, r: col.getBoundingClientRect() } : null;
  return { pecas, ancora, textoTop, fantasma };
}

function reporRolagem(corpo: HTMLElement, f: Foto) {
  const lado = corpo.querySelector<HTMLElement>(LADO);
  if (lado && f.ancora) {
    if (f.ancora.noTopo) lado.scrollTop = 0;
    else {
      const filhos = new Map([...lado.children].map((el) => [chaveDoFilho(el), el]));
      const a = f.ancora.lista.find((x) => filhos.has(x.k));
      if (a) lado.scrollTop += filhos.get(a.k)!.getBoundingClientRect().top - lado.getBoundingClientRect().top - a.off;
    }
  }
  const tx = corpo.querySelector<HTMLElement>('.cu-texto-col .cu-texto-rolar');
  if (tx && f.textoTop) tx.scrollTop = f.textoTop;
}

function animar(corpo: HTMLElement, f: Foto, fechando: boolean) {
  const rCorpo = corpo.getBoundingClientRect();
  const op: KeyframeAnimationOptions = { duration: DURACAO_DA_TROCA, easing: SUAVE };
  const lado = corpo.querySelector<HTMLElement>(LADO);
  const caixa = corpo.querySelector<HTMLElement>(CAIXA);
  const els: [string, HTMLElement][] = lado ? [...lado.children].map((el) => [chaveDoFilho(el), el as HTMLElement]) : [];
  const g = corpo.querySelector<HTMLElement>(GAVETA);
  if (g) els.push(['gaveta', g]);
  // as posições novas, todas medidas antes de qualquer animação (o getBoundingClientRect conta o transform que corre)
  const agora = new Map(els.map(([, el]) => [el, el.getBoundingClientRect()]));
  const desl = els.filter(([k]) => k !== 'texto' && k !== 'gaveta' && f.pecas.has(k)).map(([k, el]) => f.pecas.get(k)!.left - agora.get(el)!.left);
  const dxL = desl.length ? desl.sort((a, b) => a - b)[desl.length >> 1] : 0;
  if (lado && Math.abs(dxL) > 0.5) lado.animate([{ transform: `translateX(${dxL}px)` }, { transform: 'none' }], op);
  for (const [k, el] of els) {
    const de = f.pecas.get(el === caixa ? 'roteiro-da-troca' : k);
    if (!de) continue;
    const para = agora.get(el)!;
    const dentro = k !== 'gaveta' && el.parentElement === lado;
    const dx = de.left - para.left - (dentro ? dxL : 0);
    const dy = de.top - para.top;
    if (el === caixa) el.animate([{ transform: `translate(${dx}px, ${dy}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], op);
    else if (Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], op);
  }
  if (fechando && f.fantasma) {
    const { el, r } = f.fantasma;
    Object.assign(el.style, { position: 'absolute', left: `${r.left - rCorpo.left}px`, top: `${r.top - rCorpo.top}px`, width: `${r.width}px`, height: `${r.height}px`, zIndex: '2', pointerEvents: 'none', background: 'var(--papel)', margin: '0' });
    el.setAttribute('aria-hidden', 'true');
    el.inert = true;
    corpo.appendChild(el);
    const rolar = el.querySelector<HTMLElement>('.cu-texto-rolar');
    if (rolar) rolar.scrollTop = f.textoTop;
    const a = el.animate([{ clipPath: 'inset(0 0 0 0)', opacity: 1 }, { clipPath: 'inset(0 100% 0 0)', opacity: 0.4 }], { ...op, fill: 'forwards' });
    const tirar = () => el.remove();
    a.onfinish = tirar;
    a.oncancel = tirar;
  } else if (!fechando) {
    const col = corpo.querySelector<HTMLElement>('.cu-texto-col');
    if (col) col.animate([{ clipPath: `inset(0 ${col.getBoundingClientRect().width}px 0 0)` }, { clipPath: 'inset(0 0 0 0)' }], op);
  }
}

/**
 * A troca animada do arranjo: `preparar(fechando)` tira a foto antes de mudar o estado; depois do desenho novo (o
 * `chave` que muda), repõe a rolagem e anima.
 * @param corpo o corpo do card (as colunas)
 * @param chave o arranjo de agora ('duas', 'uma')
 */
export function useTrocaDoRoteiro(corpo: RefObject<HTMLElement | null>, chave: string) {
  const pendente = useRef<{ f: Foto; fechando: boolean } | null>(null);
  useLayoutEffect(() => {
    const p = pendente.current;
    const c = corpo.current;
    pendente.current = null;
    if (!p || !c) return;
    reporRolagem(c, p.f);
    if (!semMovimento() && typeof c.animate === 'function') animar(c, p.f, p.fechando);
  }, [corpo, chave]);
  return (fechando: boolean) => {
    const c = corpo.current;
    if (!c) return;
    pendente.current = { f: foto(c, fechando), fechando };
    // a rolagem reposta não mexe na cabeça
    calarACabeca(semMovimento() ? 80 : DURACAO_DA_TROCA + 80);
  };
}
