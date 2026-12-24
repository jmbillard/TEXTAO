/* Peça nova (#608): o Juntar no arrasto do quadro das Produções. Em volta do `QuadroDasProducoes` real, sem mexer nele.
   Vale sempre o card que a pessoa vê embaixo do ponteiro. Para ele não fugir de quem vem andando, o quadro só se
   rearruma com o ponteiro parado: a vaga abre quando ele assenta numa borda ou num vão, e fica como está enquanto ele
   anda ou para no meio de um card.
   - O meio do card (a metade central) só junta: nenhum card sai do lugar e, com o ponteiro parado, a conta dos 2 s
     corre. O card no ar encolhe para uma etiqueta com o nome dele, fora do card de baixo, que ganha o contorno. Nos 2 s, o card no ar volta ao lugar e o Juntar abre.
   - Solto no meio antes dos 2 s, o card cai naquela coluna, logo embaixo do card de baixo, venha de onde vier.
   - As bordas (um quarto da altura cada) e os vãos mudam a ordem: a vaga abre quando o ponteiro assenta ali.
   - Num card de outra praça, os 2 s dão só o aviso; dali até sair do card, soltar não muda nada.
   - Rolar durante o arrasto recalcula o card de baixo e zera a conta.
   - No celular (até 600 px), o arrasto é o de sempre: muda a ordem e a coluna, e nunca abre o Juntar.
   No app, essa decisão entra no `embaixo` do próprio quadro. No protótipo, o quadro continua ouvindo o ponteiro de
   verdade, e a resposta do `document.elementFromPoint`, que o `embaixo` usa, é a daqui enquanto o card está no ar. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CardDaProducao } from '../../../src/modelo/producoesPorPraca';
import { Icone } from '../../../src/ui/icones';
import { BolinhaDeEstado } from '../../../src/ui/pecas';
import { semMovimento } from '../../../src/ui/util';
import { pecaNova } from '../../base/PecaNova';
import './juntar.css';

/** Quanto ficar parado no meio do card até abrir o Juntar (ms). */
const SEGURAR = 2000;
/** Até aqui parado, nada aparece: quem só passa por cima não vê sinal nenhum (ms). */
const APARECE = 300;
/** Quanto o ponteiro fica parado antes de o quadro se rearrumar (ms). */
const ASSENTA = 200;
/** Quanto o ponteiro anda e ainda está parado, para a vaga abrir (px). Com 3, o tremor pequeno ainda é parado, e quem
    anda abaixo de uns 15 px/s também. */
const PARADO = 3;
/** Quanto o ponteiro anda no meio sem recomeçar a conta (px). */
const FOLGA = 10;
/** A faixa de cada borda do card, em fração da altura: ali muda a ordem; entre as duas, o meio, que só junta. */
const BORDA = 0.25;
/** O celular: aqui o Juntar é só pelo card aberto. */
const NO_CELULAR = '(max-width: 600px)';
/** A volta e o pouso do quadro (ms). */
const DURACAO_DA_VOLTA = 280;

interface Ponto {
  x: number;
  y: number;
}
interface Caixa extends Ponto {
  w: number;
  h: number;
}
/** O lugar no quadro: a coluna e o card antes do qual cai (null: no fim). */
interface Lugar {
  k: string;
  antes: string | null;
}
type Zona = { tipo: 'fora' } | ({ tipo: 'vaga' | 'meio' } & Lugar & { /** o card embaixo do ponteiro */ card?: { id: string; caixa: Caixa } });

interface Sinal {
  alvo: string;
  caixa: Caixa;
  ponteiro: Ponto;
  /** pelo dedo: a etiqueta vai acima do card de baixo, onde a mão não cobre */
  toque: boolean;
  /** quanto já contou quando o sinal apareceu (ms) */
  contou: number;
  /** a conta que recomeça troca o número, e o anel começa de novo */
  conta: number;
  outraPraca: boolean;
  aviso: boolean;
}

const raiz = document.documentElement;
const noAr = () => raiz.classList.contains('quadro-arrastando') || raiz.classList.contains('quadro-arrastando-toque');
const lugaresDe = (el: ParentNode) => [...el.querySelectorAll<HTMLElement>('.quadro-lugar')];
const dentroDe = (p: Ponto, c: Caixa) => p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h;

/** O lugar embaixo do ponteiro, pelos cards como estão na tela. */
function zonaEm(p: Ponto, arrastado: string): Zona {
  const sob = document.elementsFromPoint(p.x, p.y).find((el) => !el.closest('.quadro-fantasma'));
  const col = sob?.closest<HTMLElement>('.quadro-grade [data-alvo]');
  if (!sob || !col || col.closest('.saindo')) return { tipo: 'fora' };
  const k = col.dataset.alvo!;
  const cards = lugaresDe(col)
    .filter((l) => l.dataset.de && l.dataset.de !== arrastado && !l.closest('.saindo, [inert]'))
    .map((l) => {
      const r = (l.querySelector('.prod-card') ?? l).getBoundingClientRect();
      return { id: l.dataset.de!, caixa: { x: r.left, y: r.top, w: r.width, h: r.height } };
    });
  // rolado, o topo da coluna passa por cima dos cards
  const i = sob.closest('.quadro-coluna-topo') ? -1 : cards.findIndex((c) => dentroDe(p, c.caixa));
  const card = cards[i];
  if (card && p.y >= card.caixa.y + card.caixa.h * BORDA && p.y <= card.caixa.y + card.caixa.h * (1 - BORDA)) return { tipo: 'meio', k, antes: cards[i + 1]?.id ?? null, card };
  return { tipo: 'vaga', k, antes: cards.find((c) => c.caixa.y + c.caixa.h / 2 > p.y)?.id ?? null, card };
}

/** O que o `embaixo` do quadro lê do `elementFromPoint`: a coluna e um lugar só, o que vem depois da vaga. */
const respostaPara = (l: Lugar | null) =>
  l && {
    closest: () => ({
      dataset: { alvo: l.k },
      querySelectorAll: () => (l.antes === null ? [] : [{ dataset: { de: l.antes }, getBoundingClientRect: () => ({ top: Infinity, height: 0 }) }]),
    }),
  };

/** O card que estava encolhido na etiqueta cresce enquanto pousa: a descida do quadro ganha a escala. */
function crescerNoPouso(id: string, origem: Ponto) {
  if (semMovimento()) return;
  requestAnimationFrame(() => {
    for (const lugar of document.querySelectorAll<HTMLElement>(`.quadro-lugar[data-de="${CSS.escape(id)}"]`))
      for (const a of lugar.getAnimations()) {
        if (!(a.effect instanceof KeyframeEffect)) continue;
        const de = a.effect.getKeyframes()[0]?.transform;
        if (typeof de !== 'string' || !de.includes('rotate')) continue;
        const transformOrigin = `${origem.x}px ${origem.y}px`;
        a.effect.setKeyframes([
          { transform: `${de} scale(0.3)`, transformOrigin, opacity: 0 },
          { transform: 'none', transformOrigin, opacity: 1 },
        ]);
      }
  });
}

function JuntarNoArrastoSemMarca({ cards, juntar, children }: { cards: CardDaProducao[]; /** os 2 s no meio: `sai` é o arrastado, `fica` o de baixo */ juntar: (sai: string, fica: string) => void; children: ReactNode }) {
  const [levado, setLevado] = useState<string | null>(null);
  const [sinal, setSinal] = useState<Sinal | null>(null);
  /** o último sinal: a etiqueta some do lugar onde estava */
  const ultimo = useRef<Sinal | null>(null);
  if (sinal) ultimo.current = sinal;
  const agora = useRef({ cards, juntar });
  agora.current = { cards, juntar };

  useEffect(() => {
    let arrastado: string | null = null;
    let casa: Lugar | null = null;
    /** onde o quadro acha que o ponteiro está */
    let lugar: Lugar | null = null;
    let ponteiro: Ponto & { id: number; tipo: string } = { x: 0, y: 0, id: 0, tipo: 'mouse' };
    let pegou: Ponto = { x: 0, y: 0 };
    let ancora: (Ponto & { chave: string }) | null = null;
    /** onde o ponteiro estava quando a vaga abriu: até ele sair dali, a vaga é dele, passe o card que passar por baixo */
    let abriuEm: (Ponto & { quando: number }) | null = null;
    let pequeno = false;
    let aviso: string | null = null;
    let conta = 0;
    let timers: ReturnType<typeof setTimeout>[] = [];
    let tingida: HTMLElement | null = null;
    const nossos = new WeakSet<Event>();

    const pararAConta = () => {
      timers.forEach(clearTimeout);
      timers = [];
      ancora = null;
    };
    const crescer = () => {
      pequeno = false;
      aviso = null;
      raiz.removeAttribute('data-pr-juntar');
      setSinal(null);
    };
    const tingir = (k: string | null) => {
      const col = k === null ? null : document.querySelector<HTMLElement>(`[data-alvo="${CSS.escape(k)}"]`);
      if (col === tingida) return;
      tingida?.removeAttribute('data-pr-cai');
      col?.setAttribute('data-pr-cai', '');
      tingida = col;
    };
    const fim = () => {
      pararAConta();
      crescer();
      tingir(null);
      setLevado(null);
      raiz.removeAttribute('data-pr-casa');
      arrastado = casa = lugar = abriuEm = null;
      delete (document as Partial<Document>).elementFromPoint;
    };
    /** o quadro lê de novo o lugar, com o ponteiro onde está */
    const avisarOQuadro = () => {
      const ev = new PointerEvent('pointermove', { bubbles: true, pointerId: ponteiro.id, pointerType: ponteiro.tipo, isPrimary: true, buttons: 1, clientX: ponteiro.x, clientY: ponteiro.y });
      nossos.add(ev);
      document.body.dispatchEvent(ev);
    };
    const mudarOLugar = (l: Lugar) => {
      if (lugar?.k === l.k && lugar.antes === l.antes) return;
      lugar = l;
      abriuEm = { x: ponteiro.x, y: ponteiro.y, quando: performance.now() };
      avisarOQuadro();
    };
    const naVagaDele = () => !!abriuEm && Math.hypot(ponteiro.x - abriuEm.x, ponteiro.y - abriuEm.y) <= FOLGA;
    /** o card no ar volta ao lugar, do ponto em que está, e nada muda */
    const cancelarNoQuadro = () => {
      const estavaPequeno = pequeno;
      fim();
      if (estavaPequeno) {
        raiz.setAttribute('data-pr-volta', '');
        setTimeout(() => raiz.removeAttribute('data-pr-volta'), DURACAO_DA_VOLTA + 60);
      }
      dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    };

    /** Lê o lugar do ponteiro. O quadro só fica sabendo quando ele assenta. */
    const avaliar = () => {
      if (!arrastado || !casa || !noAr() || naVagaDele()) return;
      abriuEm = null;
      const levando = arrastado;
      const z = zonaEm(ponteiro, levando);
      const onde = { x: ponteiro.x, y: ponteiro.y };
      const card = z.tipo === 'fora' ? undefined : z.card;
      setLevado(levando);
      if (aviso && card?.id === aviso) {
        // depois do aviso, o card inteiro é "nada muda", até o ponteiro sair dele
        setSinal((s) => s && { ...s, ponteiro: onde, caixa: card.caixa });
        return;
      }
      const chave = z.tipo === 'fora' ? 'fora' : z.tipo === 'meio' ? `meio|${z.card!.id}` : `vaga|${z.k}|${z.antes}`;
      const mesma = ancora?.chave === chave;
      if (mesma && Math.hypot(onde.x - ancora!.x, onde.y - ancora!.y) <= (z.tipo === 'meio' ? FOLGA : PARADO)) {
        if (card) setSinal((s) => s && { ...s, ponteiro: onde, caixa: card.caixa });
        return;
      }
      pararAConta();
      ancora = { ...onde, chave };
      if (!mesma || z.tipo !== 'meio') crescer();

      raiz.toggleAttribute('data-pr-casa', z.tipo !== 'vaga');
      tingir(z.tipo === 'meio' ? z.k : null);
      if (z.tipo !== 'meio') {
        // fora do quadro, a vaga volta para o lugar de onde o card saiu
        const novo = z.tipo === 'fora' ? casa : { k: z.k, antes: z.antes };
        timers.push(setTimeout(() => mudarOLugar(novo), ASSENTA));
        return;
      }

      const alvo = z.card!;
      const pracaDe = (id: string) => agora.current.cards.find((c) => c.id === id)?.praca;
      const outraPraca = pracaDe(alvo.id) !== pracaDe(levando);
      const mostrar = (contou: number, comAviso = false) => {
        pequeno = true;
        raiz.setAttribute('data-pr-juntar', '');
        setSinal({ alvo: alvo.id, caixa: alvo.caixa, ponteiro: { x: ponteiro.x, y: ponteiro.y }, toque: ponteiro.tipo === 'touch', contou, conta: ++conta, outraPraca, aviso: comAviso });
      };
      if (pequeno) mostrar(0);
      else timers.push(setTimeout(() => mostrar(APARECE), APARECE));
      timers.push(
        setTimeout(() => {
          if (outraPraca) {
            aviso = alvo.id;
            tingir(null);
            mostrar(SEGURAR, true);
            return;
          }
          cancelarNoQuadro();
          agora.current.juntar(levando, alvo.id);
        }, SEGURAR),
      );
    };

    const comecar = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      fim();
      const el = (e.target as HTMLElement).closest?.<HTMLElement>('.quadro-lugar[data-de]');
      const k = el?.closest<HTMLElement>('[data-alvo]')?.dataset.alvo;
      if (!el || !k || matchMedia(NO_CELULAR).matches) return;
      const todos = lugaresDe(el.closest('[data-alvo]')!).filter((l) => !l.closest('.saindo'));
      const depois = todos[todos.indexOf(el) + 1];
      const r = el.getBoundingClientRect();
      arrastado = el.dataset.de!;
      casa = lugar = { k, antes: depois?.dataset.de ?? null };
      ponteiro = { x: e.clientX, y: e.clientY, id: e.pointerId, tipo: e.pointerType };
      pegou = { x: e.clientX - r.left, y: e.clientY - r.top };
      raiz.style.setProperty('--pr-pegou-x', `${pegou.x}px`);
      raiz.style.setProperty('--pr-pegou-y', `${pegou.y}px`);
      document.elementFromPoint = () => respostaPara(lugar) as unknown as Element | null;
    };
    const mover = (e: PointerEvent) => {
      if (nossos.has(e) || !arrastado || e.pointerId !== ponteiro.id) return;
      ponteiro = { ...ponteiro, x: e.clientX, y: e.clientY };
      // o evento segue para o quadro, que lê o lugar daqui; no que levanta o card, a leitura fica para o quadro seguinte
      if (noAr()) avaliar();
      else requestAnimationFrame(avaliar);
    };
    const soltar = (e: PointerEvent) => {
      if (!arrastado || e.pointerId !== ponteiro.id) return;
      if (!noAr()) return void setTimeout(fim, 0);
      if (e.type === 'pointercancel') lugar = null;
      else {
        ponteiro = { ...ponteiro, x: e.clientX, y: e.clientY };
        const z = zonaEm(ponteiro, arrastado);
        if (aviso && z.tipo !== 'fora' && z.card?.id === aviso) {
          e.stopImmediatePropagation();
          cancelarNoQuadro();
          return;
        }
        // no meio, antes dos 2 s: embaixo do card de baixo; na borda, na vaga dela; fora do quadro, volta ao lugar
        if (!naVagaDele()) lugar = z.tipo === 'fora' ? null : { k: z.k, antes: z.antes };
        if (pequeno) crescerNoPouso(arrastado, pegou);
      }
      pararAConta();
      // o quadro ouve este mesmo evento depois daqui, e lê o lugar antes de o fim limpar tudo
      setTimeout(fim, 0);
    };
    const rolou = () => {
      if (!arrastado || !noAr()) return;
      // a coluna que encolhe com a vaga também rola um pouco
      if (abriuEm && performance.now() - abriuEm.quando < DURACAO_DA_VOLTA + 40) return;
      abriuEm = null;
      pararAConta();
      avaliar();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !e.isTrusted || !arrastado || !noAr()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      cancelarNoQuadro();
    };
    const ouvintes: [string, EventListener][] = [
      ['pointerdown', comecar as EventListener],
      ['pointermove', mover as EventListener],
      ['pointerup', soltar as EventListener],
      ['pointercancel', soltar as EventListener],
      ['keydown', tecla as EventListener],
      ['scroll', rolou],
    ];
    for (const [tipo, f] of ouvintes) addEventListener(tipo, f, true);
    return () => {
      fim();
      for (const [tipo, f] of ouvintes) removeEventListener(tipo, f, true);
    };
  }, []);

  const s = sinal ?? ultimo.current;
  const card = levado ? cards.find((c) => c.id === levado) : undefined;
  return (
    <>
      {children}
      {sinal && !sinal.outraPraca && <span className="pr-juntar-alvo" aria-hidden="true" style={{ left: sinal.caixa.x, top: sinal.caixa.y, width: sinal.caixa.w, height: sinal.caixa.h }} />}
      {card && (
        <span className="pr-juntar-no-ar" data-visivel={sinal ? '' : undefined} data-toque={s?.toque || undefined} style={s ? { left: s.ponteiro.x, top: s.toque ? s.caixa.y - 8 : s.caixa.y + s.caixa.h + 8 } : undefined}>
          <span className="pr-juntar-etiqueta">
            <BolinhaDeEstado estado={card.etapa} />
            {card.claquete}
          </span>
          {sinal && !sinal.outraPraca && (
            <span className="pr-juntar-pilula" role="status">
              <svg key={sinal.conta} className="pr-juntar-anel" viewBox="0 0 20 20" aria-hidden="true">
                <circle className="pr-juntar-anel-fundo" cx="10" cy="10" r="8" />
                <circle className="pr-juntar-anel-conta" cx="10" cy="10" r="8" pathLength="100" style={{ animationDelay: `-${sinal.contou}ms` }} />
              </svg>
              Segure para juntar
            </span>
          )}
          {sinal?.aviso && (
            <span className="pr-juntar-pilula" data-aviso="" role="status">
              <Icone nome="atencao" tam={14} traco={2} />
              Só junta cards da mesma praça.
            </span>
          )}
        </span>
      )}
    </>
  );
}

export const JuntarNoArrasto = pecaNova('JuntarNoArrasto (o meio que junta)', JuntarNoArrastoSemMarca);
