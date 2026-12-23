/* Peça nova (#608): o Juntar no arrasto do quadro das Produções. Em volta do `QuadroDasProducoes` real, sem mexer nele.
   O card de baixo tem três faixas (decisão de 22/12):
   - as bordas de cima e de baixo (um quarto da altura cada) são o arrasto de sempre: abrem a vaga para mudar a ordem;
   - o meio só junta: com o ponteiro ali, nada se move (a vaga fica onde estava) e, parado, a conta dos 2 s começa. O
     card de baixo ganha o contorno e o fundo levemente tingido, e a pílula ao lado do ponteiro conta num anel. Nos 2 s,
     o card no ar volta ao lugar (o Esc do quadro) e o Juntar abre;
   - num card de outra praça, a conta corre sem sinal e, nos 2 s, a pílula avisa "Só junta cards da mesma praça.". Ao
     soltar, o card volta ao lugar e nada muda.
   Soltar no meio antes dos 2 s é o arrasto de sempre, no lugar que a tela mostra (a vaga que estava aberta, ou nenhuma).
   Andar mais que a folga, sair do meio ou o Esc zeram a conta.
   No protótipo, o "nada se move" é o quadro sem ouvir o ponteiro enquanto ele está no meio: o card no ar segue o
   ponteiro pelo `translate`. No app, a faixa do meio entra no próprio quadro (`QuadroDasProducoes.tsx`). */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CardDaProducao } from '../../../src/modelo/producoesPorPraca';
import { Icone } from '../../../src/ui/icones';
import { pecaNova } from '../../base/PecaNova';
import './juntar.css';

/** Quanto ficar parado no meio do card até abrir o Juntar (ms). */
type Ms = number;
const SEGURAR: Ms = 2000;
/** Até aqui parado, nada aparece: quem só passa por cima não vê sinal nenhum (ms). */
const APARECE: Ms = 300;
/** Quanto o ponteiro anda sem zerar a conta (px). */
const FOLGA = 10;
/** A faixa de cada borda do card, em fração da altura: ali abre a vaga; entre as duas, o meio, que só junta. */
const BORDA = 0.25;

interface Sinal {
  alvo: string;
  caixa: { x: number; y: number; w: number; h: number };
  ponteiro: { x: number; y: number };
  /** pelo dedo: a pílula vai acima dele, onde a mão não cobre */
  toque: boolean;
  /** quanto já contou quando o sinal apareceu (ms) */
  contou: number;
  /** o card é de outra praça: nos 2 s, só o aviso */
  outraPraca: boolean;
  aviso: boolean;
}

const caixaDe = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};
const fantasma = () => document.querySelector<HTMLElement>('.quadro-fantasma:not(.quadro-fantasma-volta)');

function JuntarNoArrastoSemMarca({ cards, juntar, congelar, children }: { cards: CardDaProducao[]; /** os 2 s no meio: `sai` é o arrastado, `fica` o de baixo */ juntar: (sai: string, fica: string) => void; /** as cenas: a conta parada neste ponto (ms) */ congelar?: Ms; children: ReactNode }) {
  const [sinal, setSinal] = useState<Sinal | null>(null);
  const agora = useRef({ cards, juntar, congelar });
  agora.current = { cards, juntar, congelar };

  useEffect(() => {
    let arrastado: string | null = null;
    let ancora: { alvo: string; x: number; y: number } | null = null;
    let aviso = false;
    let toque = false;
    /** o último ponto que o quadro ouviu; com o ponteiro no meio, o quadro fica nele */
    let ouvido: { x: number; y: number } | null = null;
    let parado = false;
    let timers: ReturnType<typeof setTimeout>[] = [];
    const nossos = new WeakSet<Event>();
    /** o card no ar segue o ponteiro que o quadro não ouve; de novo no quadro seguinte, se o quadro ainda não o desenhou */
    const desviar = (dx: number, dy: number) => {
      const aplicar = () => parado && fantasma()?.style.setProperty('translate', `${dx}px ${dy}px`);
      aplicar();
      requestAnimationFrame(aplicar);
    };
    const soltarOFantasma = () => {
      parado = false;
      fantasma()?.style.removeProperty('translate');
    };
    const zerar = () => {
      timers.forEach(clearTimeout);
      timers = [];
      ancora = null;
      aviso = false;
      document.documentElement.removeAttribute('data-pr-juntar');
      setSinal(null);
    };
    const fim = () => {
      zerar();
      soltarOFantasma();
      arrastado = null;
      ouvido = null;
    };
    const pracaDe = (id: string) => agora.current.cards.find((c) => c.id === id)?.praca;
    /** O card cujo meio está na altura do ponteiro, na coluna embaixo dele (nem o arrastado, nem a vaga de chegada); `sobre`,
     *  se o ponteiro está em cima do card mesmo (e não na margem da coluna, ao lado dele). */
    const meioEm = (x: number, y: number) => {
      const col = document.elementsFromPoint(x, y).find((el) => !el.closest('.quadro-fantasma'))?.closest<HTMLElement>('[data-alvo]');
      if (!col) return null;
      for (const lugar of col.querySelectorAll<HTMLElement>('.quadro-lugar[data-de]:not([data-chegada])')) {
        if (lugar.dataset.de === arrastado || lugar.hidden || lugar.closest('.quadro-fantasma')) continue;
        const card = lugar.querySelector<HTMLElement>('.prod-card');
        const r = card?.getBoundingClientRect();
        if (!card || !r || !r.height) continue;
        if (y < r.top + r.height * BORDA || y > r.bottom - r.height * BORDA) continue;
        return { id: lugar.dataset.de!, card, sobre: x >= r.left && x <= r.right };
      }
      return null;
    };
    /** o quadro recebe o fim do arrasto como se o ponteiro estivesse no ponto que ele ouviu por último */
    const repetir = (tipo: string, e: PointerEvent, onde: { x: number; y: number }) => {
      const ev = new PointerEvent(tipo, { bubbles: true, cancelable: true, pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: true, button: 0, buttons: 0, clientX: onde.x, clientY: onde.y });
      nossos.add(ev);
      document.body.dispatchEvent(ev);
    };
    const cancelarNoQuadro = () => dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    const comecar = (e: PointerEvent) => {
      fim();
      arrastado = (e.target as HTMLElement).closest?.<HTMLElement>('.quadro-lugar[data-de]')?.dataset.de ?? null;
      toque = e.pointerType === 'touch';
      ouvido = { x: e.clientX, y: e.clientY };
    };
    const mover = (e: PointerEvent) => {
      if (nossos.has(e)) return;
      // o quadro marca o card no ar: 'quadro-arrastando' no mouse, 'quadro-arrastando-toque' no dedo (depois de segurar)
      const noAr = document.documentElement.classList;
      if (!arrastado || !(noAr.contains('quadro-arrastando') || noAr.contains('quadro-arrastando-toque'))) {
        ouvido = { x: e.clientX, y: e.clientY };
        return;
      }
      const meio = meioEm(e.clientX, e.clientY);
      if (meio && ouvido) {
        // o meio: o quadro não ouve (nem vaga nova, nem vizinho que desliza); o card no ar segue o ponteiro
        e.stopImmediatePropagation();
        parado = true;
        desviar(e.clientX - ouvido.x, e.clientY - ouvido.y);
      } else {
        soltarOFantasma();
        ouvido = { x: e.clientX, y: e.clientY };
      }
      const alvo = meio?.sobre ? meio.id : null;
      const longe = !ancora || ancora.alvo !== alvo || Math.hypot(e.clientX - ancora.x, e.clientY - ancora.y) > FOLGA;
      if (!longe) {
        // dentro da folga: a pílula acompanha o ponteiro, e a conta segue
        setSinal((s) => s && { ...s, ponteiro: { x: e.clientX, y: e.clientY } });
        return;
      }
      zerar();
      if (!alvo || !meio) return;
      ancora = { alvo, x: e.clientX, y: e.clientY };
      const outraPraca = pracaDe(alvo) !== pracaDe(arrastado);
      const congelar = agora.current.congelar;
      const sinalDe = (contou: Ms, comAviso: boolean): Sinal => ({ alvo, caixa: caixaDe(meio.card), ponteiro: { x: ancora!.x, y: ancora!.y }, contou, toque, outraPraca, aviso: comAviso });
      if (congelar !== undefined) {
        // as cenas: a conta parada no ponto pedido
        aviso = outraPraca && congelar >= SEGURAR;
        if (!outraPraca || aviso) document.documentElement.setAttribute('data-pr-juntar', aviso ? 'aviso' : 'contando');
        setSinal(sinalDe(congelar, aviso));
        return;
      }
      if (!outraPraca)
        timers.push(
          setTimeout(() => {
            document.documentElement.setAttribute('data-pr-juntar', 'contando');
            setSinal(sinalDe(APARECE, false));
          }, APARECE),
        );
      timers.push(
        setTimeout(() => {
          if (outraPraca) {
            aviso = true;
            // o card no ar fica translúcido também aqui: o card de baixo (o da outra praça) aparece
            document.documentElement.setAttribute('data-pr-juntar', 'aviso');
            setSinal(sinalDe(SEGURAR, true));
            return;
          }
          // os 2 s no meio: o card volta ao lugar (o Esc do quadro) e o Juntar abre
          const sai = arrastado!;
          fim();
          cancelarNoQuadro();
          agora.current.juntar(sai, alvo);
        }, SEGURAR),
      );
    };
    const soltar = (e: PointerEvent) => {
      if (nossos.has(e) || !arrastado) return;
      const onde = ouvido;
      if (aviso) {
        // outra praça, depois do aviso: o card volta ao lugar, e nada muda
        e.stopImmediatePropagation();
        fim();
        cancelarNoQuadro();
        return;
      }
      if (parado && onde) {
        // no meio, antes dos 2 s: o arrasto de sempre, no lugar que a tela mostra
        e.stopImmediatePropagation();
        fim();
        repetir(e.type, e, onde);
        return;
      }
      fim();
    };
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && e.isTrusted && fim();
    addEventListener('pointerdown', comecar, true);
    addEventListener('pointermove', mover, true);
    addEventListener('pointerup', soltar, true);
    addEventListener('pointercancel', soltar, true);
    addEventListener('keydown', tecla, true);
    return () => {
      fim();
      removeEventListener('pointerdown', comecar, true);
      removeEventListener('pointermove', mover, true);
      removeEventListener('pointerup', soltar, true);
      removeEventListener('pointercancel', soltar, true);
      removeEventListener('keydown', tecla, true);
    };
  }, []);

  const cena = congelar !== undefined;
  const pilula = (s: Sinal) => (s.toque ? { left: s.ponteiro.x, top: s.ponteiro.y - 64, translate: '-50% 0' } : { left: s.ponteiro.x + 18, top: s.ponteiro.y + 22 });
  return (
    <>
      {children}
      {sinal && !sinal.outraPraca && (
        <>
          <span className="pr-juntar-alvo" aria-hidden="true" style={{ left: sinal.caixa.x, top: sinal.caixa.y, width: sinal.caixa.w, height: sinal.caixa.h }} />
          <span className="pr-juntar-pilula" role="status" style={pilula(sinal)}>
            <svg className="pr-juntar-anel" viewBox="0 0 20 20" aria-hidden="true">
              <circle className="pr-juntar-anel-fundo" cx="10" cy="10" r="8" />
              <circle className="pr-juntar-anel-conta" cx="10" cy="10" r="8" pathLength="100" style={cena ? { animation: 'none', strokeDashoffset: 100 - (100 * sinal.contou) / SEGURAR } : { animationDelay: `-${sinal.contou}ms` }} />
            </svg>
            Segure para juntar
          </span>
        </>
      )}
      {sinal?.aviso && (
        <span className="pr-juntar-pilula" data-aviso="" role="status" style={pilula(sinal)}>
          <Icone nome="atencao" tam={14} traco={2} />
          Só junta cards da mesma praça.
        </span>
      )}
    </>
  );
}

export const JuntarNoArrasto = pecaNova('JuntarNoArrasto (o meio que junta)', JuntarNoArrastoSemMarca);
