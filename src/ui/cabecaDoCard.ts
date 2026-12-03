import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { abreNoTopo, encolheDepoisDaRolagem, recuoAoEncolher } from '../modelo/arranjoDoCard';
import { TELA_DE_CELULAR } from './util';

/* A cabeça do card aberto que encolhe ao rolar (#441, o protótipo aprovado). A cabeça fica por cima do corpo (presa no
   alto); o que some (o Status e a etiqueta, as campanhas, o Filme) vai numa `.cu-some`, que desliza, sobe e esmaece em
   200 ms. Ficam o título, a atração, os designers, a linha PRAZO e os botões da direita.

   Só a rolagem da pessoa mexe na cabeça, e a área que ela rola decide (as regras em src/modelo/arranjoDoCard.ts): rolou o
   tanto que a cabeça encolhe, encolhe; voltou para cima disso, abre. Ao mudar, cada área ganha em cima o recuo do tanto
   que já rolou (o `--recuo`, até o que a cabeça encolhe): o que está à vista fica parado. A rolagem feita pelo programa
   (o clique numa marca do texto, a reposição da troca de arranjo, o recuo que muda junto com a cabeça) cala a cabeça por
   um tempo (`calarACabeca`). Encolhida, com todas as áreas no alto, o gesto da pessoa para cima (a roda, o dedo) abre a
   cabeça mesmo sem rolagem.

   O pôster do filme cresce do topo do título até a base da atração (em 2:3), medido nas duas cabeças (`--ph1` e `--ph2`),
   até 104 px no celular e 150 px no resto; `--h1` e `--h2` são as alturas da cabeça aberta e encolhida. */

/** As áreas que rolam no corpo do card: a coluna das seções (ou a rolagem única do celular) e o texto do roteiro. */
export const AREAS_QUE_ROLAM = '.cu-lado-rola, .cu-rola, .cu-texto-col .cu-texto-rolar';
/** O teto do pôster: no celular e no resto. */
const TETO_DO_POSTER = { celular: 104, resto: 150 };
/** A cabeça muda nesse tempo (o `--dura` do CSS); calada um pouco mais, para a rolagem que o recuo acerta. */
const DURA_MS = 200;

let quietoAte = 0;
/** A rolagem que vem a seguir é do programa: por esse tempo, ela não abre nem encolhe a cabeça. */
export function calarACabeca(ms: number) {
  quietoAte = Math.max(quietoAte, performance.now() + ms);
}
const calada = () => performance.now() < quietoAte;

/**
 * @param area a `.cu-area` do card (a cabeça e o corpo; recebe `--h1`, `--h2`, `--ph1`, `--ph2`)
 * @param pronto o card já está na tela
 * @param chave o que muda a cabeça sem mudar a altura dela (o pôster que chega com a leitura): mede de novo
 * @returns encolhida: a classe da área
 */
export function useCabecaDoCard(area: RefObject<HTMLElement | null>, pronto: boolean, chave = '') {
  const [encolhida, setEncolhida] = useState(false);
  const agora = useRef({ encolhida: false, h1: 0, h2: 0, ph1: 0, ph2: 0 });

  const medir = useCallback(() => {
    const a = area.current;
    const cab = a?.querySelector<HTMLElement>(':scope > .cu-cabeca');
    if (!a || !cab) return;
    const m = agora.current;
    a.classList.add('medindo');
    const cp = cab.querySelector<HTMLElement>('.cu-cab-id .cu-com-poster');
    if (cp) {
      const alto = () => {
        const t = cp.querySelector('.cu-titulo-linha, .cu-titulo-h');
        const at = cp.querySelector('.cu-cab-atracao .pa-valor > span') ?? cp.querySelector('.cu-cab-atracao');
        if (!t || !at) return 38;
        const topo = parseFloat(getComputedStyle(cp).getPropertyValue('--topo-do-texto')) || 0;
        // o card abre com a escala animada (o FLIP do cartão de origem, com a escala de cada eixo): a medida na tela volta
        // ao tamanho de verdade pela altura
        const escala = cp.offsetHeight ? cp.getBoundingClientRect().height / cp.offsetHeight : 1;
        return Math.max(38, Math.round((at.getBoundingClientRect().bottom - t.getBoundingClientRect().top) / (escala || 1) - topo));
      };
      // o pôster mais largo aperta o título, que pode quebrar em mais linhas e pedir um pôster maior: até 4 voltas, com o
      // teto (no celular, um título muito longo quebraria letra a letra)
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
    a.classList.remove('encolhida');
    const h1 = cab.offsetHeight;
    a.classList.add('encolhida');
    const h2 = cab.offsetHeight;
    a.classList.toggle('encolhida', m.encolhida);
    void cab.offsetHeight;
    a.classList.remove('medindo');
    if (h1 !== m.h1 || h2 !== m.h2) {
      m.h1 = h1;
      m.h2 = h2;
      a.style.setProperty('--h1', `${h1}px`);
      a.style.setProperty('--h2', `${h2}px`);
    }
  }, [area]);

  const mudar = useCallback(
    (quer: boolean) => {
      const a = area.current;
      const m = agora.current;
      if (!a || quer === m.encolhida) return;
      const delta = m.h1 - m.h2;
      for (const el of a.querySelectorAll<HTMLElement>(AREAS_QUE_ROLAM)) el.style.setProperty('--recuo', `${quer ? recuoAoEncolher(el.scrollTop, delta) : 0}px`);
      m.encolhida = quer;
      a.classList.toggle('encolhida', quer);
      setEncolhida(quer);
      // o recuo que muda (e a rolagem que o navegador acerta por causa dele) não é da pessoa
      calarACabeca(DURA_MS + 80);
    },
    [area],
  );

  useLayoutEffect(() => {
    const a = area.current;
    if (!a || !pronto) return;
    medir();
    const cab = a.querySelector<HTMLElement>(':scope > .cu-cabeca');
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => medir()) : null;
    ro?.observe(a);
    if (cab) ro?.observe(cab);
    void document.fonts?.ready.then(() => medir());
    return () => ro?.disconnect();
  }, [area, pronto, medir, chave]);

  useEffect(() => {
    const a = area.current;
    if (!a || !pronto) return;
    const delta = () => agora.current.h1 - agora.current.h2;
    const rolou = (e: Event) => {
      const alvo = e.target;
      if (!(alvo instanceof HTMLElement) || !alvo.matches(AREAS_QUE_ROLAM) || calada() || !agora.current.h1) return;
      mudar(encolheDepoisDaRolagem({ rolagem: alvo.scrollTop, delta: delta() }));
    };
    // a cabeça sempre volta com o gesto para cima, quando todas as áreas estão no alto (lá não há rolagem)
    const conferirTopo = () => {
      if (!agora.current.encolhida || calada()) return;
      if (abreNoTopo([...a.querySelectorAll<HTMLElement>(AREAS_QUE_ROLAM)].map((el) => el.scrollTop), delta())) mudar(false);
    };
    const roda = (e: WheelEvent) => e.deltaY < 0 && conferirTopo();
    let dedoY: number | null = null;
    const toque = (e: TouchEvent) => (dedoY = e.touches[0]?.clientY ?? null);
    const arrasto = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY;
      if (dedoY !== null && y !== undefined && y > dedoY + 8) conferirTopo();
    };
    a.addEventListener('scroll', rolou, { capture: true, passive: true });
    a.addEventListener('wheel', roda, { passive: true });
    a.addEventListener('touchstart', toque, { passive: true });
    a.addEventListener('touchmove', arrasto, { passive: true });
    return () => {
      a.removeEventListener('scroll', rolou, { capture: true });
      a.removeEventListener('wheel', roda);
      a.removeEventListener('touchstart', toque);
      a.removeEventListener('touchmove', arrasto);
    };
  }, [area, pronto, mudar]);

  return { encolhida, medir };
}
