/* Peça nova (#608): o Juntar no arrasto do quadro das Produções. Em volta do `QuadroDasProducoes` real, sem mexer nele.
   O lugar do ponteiro é decidido pelos cards em repouso: onde eles estariam sem nenhuma vaga de chegada aberta. Assim, a
   vaga que abre na borda não empurra o alvo para longe de quem vem em linha reta.
   - O meio do card (a metade central) só junta: a vaga que estava aberta fecha, o card de baixo fica no lugar dele e,
     com o ponteiro parado, a conta dos 2 s corre. O card no ar encolhe para uma etiqueta com o nome dele, fora do card
     de baixo, que ganha o contorno. Nos 2 s, o card no ar volta ao lugar e o Juntar abre.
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
/** Quanto o ponteiro fica parado na borda antes de a vaga abrir (ms). */
const ASSENTA = 120;
/** Quanto o ponteiro anda sem recomeçar a conta (px). */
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
const vagaDe = (lugar: HTMLElement) => lugar.closest<HTMLElement>('.vaga-y')!;
const dentroDe = (p: Ponto, c: Caixa) => p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h;

/** O que a vaga ocupa agora na lista, com o vão dela (as que abrem e fecham estão no meio da animação). */
function ocupa(vaga: HTMLElement) {
  const css = getComputedStyle(vaga);
  if (css.display === 'none') return 0;
  return vaga.getBoundingClientRect().height + (parseFloat(css.marginTop) || 0) + (parseFloat(getComputedStyle(vaga.parentElement!).rowGap) || 0);
}

interface Coluna {
  k: string;
  recolhida: boolean;
  repouso: Caixa;
  agora: Caixa;
  cards: { id: string; caixa: Caixa }[];
}
/** De onde o card saiu: a coluna, o que ele ocupava e os cards que vinham depois dele. */
interface Casa extends Lugar {
  ocupava: number;
  depois: Set<string>;
}

/** As colunas e os cards em repouso, como no começo do arrasto: desconta as vagas abertas e devolve o espaço da casa. */
function emRepouso(arrastado: string, casa: Casa): Coluna[] {
  const grade = document.querySelector<HTMLElement>('.quadro-grade');
  if (!grade) return [];
  // uma coluna embaixo da outra (a Lista): o que abre numa empurra as de baixo
  const empilhadas = getComputedStyle(grade).flexDirection === 'column';
  let sobra = 0;
  let passouDaCasa = false;
  const desvio = () => (passouDaCasa ? casa.ocupava : 0) - sobra;
  return [...grade.querySelectorAll<HTMLElement>('[data-alvo]')]
    .filter((col) => !col.closest('.saindo'))
    .map((col) => {
      if (!empilhadas) {
        sobra = 0;
        passouDaCasa = false;
      }
      const k = col.dataset.alvo!;
      const recolhida = col.hasAttribute('data-recolhida');
      const r = col.getBoundingClientRect();
      const topo = r.top + desvio();
      const cards: Coluna['cards'] = [];
      for (const lugar of recolhida ? [] : lugaresDe(col)) {
        const vaga = vagaDe(lugar);
        if (vaga.parentElement!.closest('[inert]')) continue; // o subgrupo recolhido
        const id = lugar.dataset.de;
        if (!id || id === arrastado || lugar.hasAttribute('data-chegada') || vaga.classList.contains('saindo')) {
          sobra += ocupa(vaga);
          continue;
        }
        if (k === casa.k && casa.depois.has(id)) passouDaCasa = true;
        const v = vaga.getBoundingClientRect();
        cards.push({ id, caixa: { x: v.left, y: v.top + desvio(), w: v.width, h: lugar.querySelector<HTMLElement>('.prod-card')?.offsetHeight ?? v.height } });
      }
      if (k === casa.k) passouDaCasa = true;
      return { k, recolhida, repouso: { x: r.left, y: topo, w: r.width, h: r.bottom + desvio() - topo }, agora: { x: r.left, y: r.top, w: r.width, h: r.height }, cards };
    });
}

function zonaEm(p: Ponto, arrastado: string, casa: Casa): Zona {
  const sob = document.elementsFromPoint(p.x, p.y).find((el) => !el.closest('.quadro-fantasma'));
  if (!sob?.closest('.quadro-grade')) return { tipo: 'fora' };
  const colunas = emRepouso(arrastado, casa);
  const col = colunas.find((c) => dentroDe(p, c.repouso)) ?? colunas.find((c) => dentroDe(p, c.agora));
  if (!col) return { tipo: 'fora' };
  const i = col.cards.findIndex((c) => dentroDe(p, c.caixa));
  // rolado, o topo da coluna passa por cima dos cards
  const card = i < 0 || sob.closest('.quadro-coluna-topo') ? undefined : col.cards[i];
  if (card && p.y >= card.caixa.y + card.caixa.h * BORDA && p.y <= card.caixa.y + card.caixa.h * (1 - BORDA)) return { tipo: 'meio', k: col.k, antes: col.cards[i + 1]?.id ?? null, card };
  return { tipo: 'vaga', k: col.k, antes: col.cards.find((c) => c.caixa.y + c.caixa.h / 2 > p.y)?.id ?? null, card };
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
    let casa: Casa | null = null;
    /** onde o quadro acha que o ponteiro está */
    let lugar: Lugar | null = null;
    let ponteiro: Ponto & { id: number; tipo: string } = { x: 0, y: 0, id: 0, tipo: 'mouse' };
    let pegou: Ponto = { x: 0, y: 0 };
    let ancora: (Ponto & { chave: string }) | null = null;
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
      arrastado = casa = lugar = null;
      delete (document as Partial<Document>).elementFromPoint;
    };
    /** o quadro lê de novo o lugar, com o ponteiro onde está */
    const avisarOQuadro = () => {
      const ev = new PointerEvent('pointermove', { bubbles: true, pointerId: ponteiro.id, pointerType: ponteiro.tipo, isPrimary: true, buttons: 1, clientX: ponteiro.x, clientY: ponteiro.y });
      nossos.add(ev);
      document.body.dispatchEvent(ev);
    };
    const mudarOLugar = (l: Lugar | null) => {
      const mudou = lugar?.k !== l?.k || lugar?.antes !== l?.antes;
      lugar = l;
      return mudou;
    };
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

    /** Lê o lugar do ponteiro; diz se o quadro precisa ler de novo. */
    const avaliar = (): boolean => {
      if (!arrastado || !casa || !noAr()) return false;
      const levando = arrastado;
      const z = zonaEm(ponteiro, levando, casa);
      const onde = { x: ponteiro.x, y: ponteiro.y };
      const card = z.tipo === 'fora' ? undefined : z.card;
      setLevado(levando);
      if (aviso && card?.id === aviso) {
        // depois do aviso, o card inteiro é "nada muda", até o ponteiro sair dele
        setSinal((s) => s && { ...s, ponteiro: onde, caixa: card.caixa });
        return false;
      }
      const chave = z.tipo === 'fora' ? 'fora' : z.tipo === 'meio' ? `meio|${z.card!.id}` : `vaga|${z.k}|${z.antes}`;
      const mesma = ancora?.chave === chave;
      if (mesma && Math.hypot(onde.x - ancora!.x, onde.y - ancora!.y) <= FOLGA) {
        setSinal((s) => s && { ...s, ponteiro: onde });
        return false;
      }
      pararAConta();
      ancora = { ...onde, chave };
      // com o ponteiro já parado, confere de novo quando as vagas que abrem e fecham assentam
      timers.push(setTimeout(() => avaliar() && avisarOQuadro(), DURACAO_DA_VOLTA + 40));
      if (!mesma || z.tipo !== 'meio') crescer();

      if (z.tipo === 'vaga') {
        const novo = { k: z.k, antes: z.antes };
        const abrir = () => {
          raiz.toggleAttribute('data-pr-casa', false);
          return mudarOLugar(novo);
        };
        tingir(null);
        if (lugar?.k === novo.k && lugar.antes === novo.antes) return abrir();
        timers.push(setTimeout(() => abrir() && avisarOQuadro(), ASSENTA));
        return false;
      }

      // o meio e o lado de fora: nenhuma vaga aberta; o card no ar tem o lugar dele guardado
      raiz.setAttribute('data-pr-casa', '');
      tingir(z.tipo === 'meio' ? z.k : null);
      const mudou = mudarOLugar({ k: casa.k, antes: casa.antes });
      if (z.tipo === 'fora') return mudou;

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
      return mudou;
    };

    const comecar = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      fim();
      const el = (e.target as HTMLElement).closest?.<HTMLElement>('.quadro-lugar[data-de]');
      const k = el?.closest<HTMLElement>('[data-alvo]')?.dataset.alvo;
      if (!el || !k || matchMedia(NO_CELULAR).matches) return;
      const todos = lugaresDe(el.closest('[data-alvo]')!).filter((l) => !l.closest('.saindo'));
      const depois = todos.slice(todos.indexOf(el) + 1).map((l) => l.dataset.de!);
      const r = el.getBoundingClientRect();
      arrastado = el.dataset.de!;
      casa = { k, antes: depois[0] ?? null, ocupava: ocupa(vagaDe(el)), depois: new Set(depois) };
      lugar = { k, antes: casa.antes };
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
      else requestAnimationFrame(() => avaliar() && avisarOQuadro());
    };
    const soltar = (e: PointerEvent) => {
      if (!arrastado || e.pointerId !== ponteiro.id) return;
      if (!noAr()) return void setTimeout(fim, 0);
      if (e.type === 'pointercancel') lugar = null;
      else {
        ponteiro = { ...ponteiro, x: e.clientX, y: e.clientY };
        const z = zonaEm(ponteiro, arrastado, casa!);
        if (aviso && z.tipo !== 'fora' && z.card?.id === aviso) {
          e.stopImmediatePropagation();
          cancelarNoQuadro();
          return;
        }
        // no meio, antes dos 2 s: embaixo do card de baixo; na borda, na vaga dela; fora do quadro, volta ao lugar
        lugar = z.tipo === 'fora' ? null : { k: z.k, antes: z.antes };
        if (pequeno) crescerNoPouso(arrastado, pegou);
      }
      pararAConta();
      // o quadro ouve este mesmo evento depois daqui, e lê o lugar antes de o fim limpar tudo
      setTimeout(fim, 0);
    };
    const rolou = () => {
      if (!arrastado || !noAr()) return;
      pararAConta();
      if (avaliar()) avisarOQuadro();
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
