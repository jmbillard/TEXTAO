/* Peça nova (#608): o Juntar no arrasto do quadro das Produções. Em volta do `QuadroDasProducoes` real, sem mexer nele:
   ouve o mesmo arrasto e, quando o card no ar fica parado sobre outro card da mesma praça, o de baixo ganha o contorno e
   o fundo levemente tingido, e a pílula ao lado do ponteiro conta os 2 s num anel. Soltar antes dos 2 s é o arrasto de
   sempre (muda de coluna ou de lugar). Soltar depois abre o Juntar: o card volta ao lugar dele (o Esc do quadro) e a
   confirmação aparece. Andar mais que a folga, sair do card ou o Esc zeram a conta.
   No app, isto entra no próprio quadro (`QuadroDasProducoes.tsx`), com a faixa do meio do card que não abre a vaga. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CardDaProducao } from '../../../src/modelo/producoesPorPraca';
import { Icone } from '../../../src/ui/icones';
import { pecaNova } from '../../base/PecaNova';
import './juntar.css';

/** Quanto ficar parado sobre o card até soltar juntar (ms). */
type Ms = number;
const SEGURAR: Ms = 2000;
/** Até aqui parado, nada aparece: quem só passa por cima não vê sinal nenhum (ms). */
const APARECE: Ms = 300;
/** Quanto o ponteiro anda sem zerar a conta (px). */
const FOLGA = 10;

interface Sinal {
  alvo: string;
  caixa: { x: number; y: number; w: number; h: number };
  ponteiro: { x: number; y: number };
  /** pelo dedo: a pílula vai acima dele, onde a mão não cobre */
  toque: boolean;
  /** quanto já contou quando o sinal apareceu (ms) */
  contou: number;
  pronto: boolean;
}

const lugarDe = (id: string) => document.querySelector<HTMLElement>(`.quadro-lugar[data-de="${CSS.escape(id)}"]:not([data-chegada]) .prod-card`);
const caixaDe = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};

function JuntarNoArrastoSemMarca({ cards, juntar, congelar, children }: { cards: CardDaProducao[]; /** soltou depois dos 2 s: `sai` é o arrastado, `fica` o de baixo */ juntar: (sai: string, fica: string) => void; /** as cenas: a conta parada neste ponto (ms) */ congelar?: Ms; children: ReactNode }) {
  const [sinal, setSinal] = useState<Sinal | null>(null);
  const agora = useRef({ cards, juntar, congelar });
  agora.current = { cards, juntar, congelar };

  useEffect(() => {
    let arrastado: string | null = null;
    let ancora: { alvo: string; x: number; y: number; t: number } | null = null;
    let pronto = false;
    let toque = false;
    let timers: ReturnType<typeof setTimeout>[] = [];
    const zerar = () => {
      timers.forEach(clearTimeout);
      timers = [];
      ancora = null;
      pronto = false;
      document.documentElement.removeAttribute('data-pr-juntar');
      setSinal(null);
    };
    const pracaDe = (id: string) => agora.current.cards.find((c) => c.id === id)?.praca;
    /** o card de verdade embaixo do ponteiro (nem o arrastado, nem a vaga de chegada), da mesma praça */
    const alvoEm = (x: number, y: number) => {
      for (const el of document.elementsFromPoint(x, y)) {
        const card = el.closest<HTMLElement>('.prod-card');
        const lugar = card?.closest<HTMLElement>('.quadro-lugar[data-de]');
        if (!card || !lugar || lugar.hasAttribute('data-chegada') || lugar.closest('.quadro-fantasma')) continue;
        const id = lugar.dataset.de!;
        if (id === arrastado || pracaDe(id) !== pracaDe(arrastado!)) return null;
        return id;
      }
      return null;
    };
    const comecar = (e: PointerEvent) => {
      zerar();
      arrastado = (e.target as HTMLElement).closest?.<HTMLElement>('.quadro-lugar[data-de]')?.dataset.de ?? null;
      toque = e.pointerType === 'touch';
    };
    const mover = (e: PointerEvent) => {
      // o quadro marca o card no ar: 'quadro-arrastando' no mouse, 'quadro-arrastando-toque' no dedo (depois de segurar)
      const noAr = document.documentElement.classList;
      if (!arrastado || !(noAr.contains('quadro-arrastando') || noAr.contains('quadro-arrastando-toque'))) return;
      const alvo = alvoEm(e.clientX, e.clientY);
      const longe = !ancora || ancora.alvo !== alvo || Math.hypot(e.clientX - ancora.x, e.clientY - ancora.y) > FOLGA;
      if (!longe) {
        // dentro da folga: a pílula acompanha o ponteiro, e a conta segue
        setSinal((s) => s && { ...s, ponteiro: { x: e.clientX, y: e.clientY } });
        return;
      }
      zerar();
      if (!alvo) return;
      ancora = { alvo, x: e.clientX, y: e.clientY, t: performance.now() };
      const congelar = agora.current.congelar;
      const aparecer = () => {
        const el = lugarDe(alvo);
        if (!el || !ancora) return;
        pronto = congelar !== undefined ? congelar >= SEGURAR : false;
        document.documentElement.setAttribute('data-pr-juntar', pronto ? 'pronto' : 'contando');
        setSinal({ alvo, caixa: caixaDe(el), ponteiro: { x: ancora.x, y: ancora.y }, contou: congelar ?? APARECE, pronto, toque });
      };
      if (congelar !== undefined) return aparecer();
      timers.push(setTimeout(aparecer, APARECE));
      timers.push(
        setTimeout(() => {
          pronto = true;
          document.documentElement.setAttribute('data-pr-juntar', 'pronto');
          setSinal((s) => s && { ...s, pronto: true });
        }, SEGURAR),
      );
    };
    const soltar = (e: PointerEvent) => {
      const alvo = ancora?.alvo;
      const sai = arrastado;
      const juntou = pronto && alvo && sai;
      arrastado = null;
      zerar();
      if (!juntou) return;
      // o quadro não recebe o soltar: o Esc dele devolve o card ao lugar, e o Juntar abre
      e.stopImmediatePropagation();
      dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      agora.current.juntar(sai, alvo);
    };
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && e.isTrusted && zerar();
    addEventListener('pointerdown', comecar, true);
    addEventListener('pointermove', mover, true);
    addEventListener('pointerup', soltar, true);
    addEventListener('keydown', tecla, true);
    return () => {
      zerar();
      removeEventListener('pointerdown', comecar, true);
      removeEventListener('pointermove', mover, true);
      removeEventListener('pointerup', soltar, true);
      removeEventListener('keydown', tecla, true);
    };
  }, []);

  const parado = congelar !== undefined;
  return (
    <>
      {children}
      {sinal && (
        <>
          <span className="pr-juntar-alvo" aria-hidden="true" style={{ left: sinal.caixa.x, top: sinal.caixa.y, width: sinal.caixa.w, height: sinal.caixa.h }} />
          <span className="pr-juntar-pilula" data-pronto={sinal.pronto || undefined} role="status" style={sinal.toque ? { left: sinal.ponteiro.x, top: sinal.ponteiro.y - 64, translate: '-50% 0' } : { left: sinal.ponteiro.x + 18, top: sinal.ponteiro.y + 22 }}>
            {sinal.pronto ? (
              <Icone nome="importar" tam={14} traco={2} />
            ) : (
              <svg className="pr-juntar-anel" viewBox="0 0 20 20" aria-hidden="true">
                <circle className="pr-juntar-anel-fundo" cx="10" cy="10" r="8" />
                <circle className="pr-juntar-anel-conta" cx="10" cy="10" r="8" pathLength="100" style={parado ? { animation: 'none', strokeDashoffset: 100 - (100 * sinal.contou) / SEGURAR } : { animationDelay: `-${sinal.contou}ms` }} />
              </svg>
            )}
            {sinal.pronto ? 'Solte para juntar' : 'Segure para juntar'}
          </span>
        </>
      )}
    </>
  );
}

export const JuntarNoArrasto = pecaNova('JuntarNoArrasto (o sinal dos 2 s)', JuntarNoArrastoSemMarca);
