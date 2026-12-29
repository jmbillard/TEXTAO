/* A mira do arrasto das Produções (#608): o que o card no ar faz no ponto em que está, sem redesenhar o quadro.
   - No meio de um card (a metade central da altura) só se junta: nenhum card sai do lugar e, com o ponteiro parado, a conta
     dos 2 s corre. O sinal (a `JuntarNoArrasto`) aparece depois de 0,3 s. Nos 2 s, abre o Juntar; num card de outra praça, vem
     só o aviso, e dali até sair daquele card soltar não muda nada.
   - Nas bordas (um quarto da altura cada) e nos vãos se muda a ordem: a vaga abre 0,2 s depois de o ponteiro parar ali. Com
     ele andando, nenhum card sai do lugar: vale sempre o card que a pessoa vê embaixo do ponteiro.
   - O que a tela pôs embaixo do ponteiro sem a pessoa levar o card até lá não conta (`levarOCard.ts`).
   - Rolar durante o arrasto recomeça a conta com o card que ficou embaixo do ponteiro.
   O quadro usa isto só onde o arrasto junta (o computador e o tablet): no celular, a vaga abre com o dedo andando. */

import type { criarLevada } from './levarOCard';

/** Quanto ficar parado no meio do card até abrir o Juntar (ms). */
export const SEGURAR = 2000;
/** Até aqui parado, nada aparece: quem só passa por cima não vê sinal nenhum (ms). */
const APARECE = 300;
/** Quanto o ponteiro fica parado antes de a vaga abrir (ms). */
const ASSENTA = 200;
/** Quanto o ponteiro anda e ainda está parado, para a vaga abrir (px): o tremor da mão. */
const PARADO = 3;
/** Quanto o ponteiro anda sem recomeçar a conta no meio, nem perder a vaga que abriu (px). */
const FOLGA = 10;
/** A faixa de cada borda do card, em fração da altura. */
const BORDA = 0.25;
/** A vaga que abre muda a altura da coluna, e a tela pode rolar um pouco por isso (ms). */
const VAGA_ABRINDO = 320;

export interface Ponto {
  x: number;
  y: number;
}
/** O lugar no quadro: a coluna e o card antes do qual cai (null: no fim). */
export interface LugarNoQuadro {
  k: string;
  antes: string | null;
  /** aquele card e os de depois dele: se ele sair da coluna com o card no ar, vale o seguinte */
  seguem?: string[];
}
/** O que o sinal mostra; null sem ele. */
export interface Sinal {
  alvo: HTMLElement;
  ponteiro: Ponto;
  /** pelo dedo: a etiqueta fica acima do card de baixo, onde a mão não cobre */
  toque: boolean;
  /** quanto já contou quando o sinal apareceu (ms) */
  contou: number;
  /** muda quando a conta recomeça: o anel começa de novo */
  conta: number;
  outraPraca: boolean;
  aviso: boolean;
}

type Zona = { tipo: 'fora' } | { tipo: 'vaga'; k: string; card?: HTMLElement } | { tipo: 'meio'; k: string; card: HTMLElement };

/** O celular: o aparelho em que o lado menor da tela tem até 600 px, também deitado. Ali, o arrasto não junta. */
export const ehCelular = () => Math.min(screen.width, screen.height) <= 600;

const idDe = (card: HTMLElement) => card.dataset.producao ?? '';

/** O que está embaixo do ponto. O card no ar (`arrastado`) não conta: o lugar dele é uma vaga. */
function zonaEm(p: Ponto, arrastado: string): Zona {
  const sob = document.elementFromPoint(p.x, p.y);
  const col = sob?.closest<HTMLElement>('.quadro-grade [data-alvo]');
  if (!sob || !col || col.closest('.saindo')) return { tipo: 'fora' };
  const k = col.dataset.alvo!;
  const card = sob.closest<HTMLElement>('.prod-card');
  if (!card || card.closest('.saindo, [inert]') || card.closest<HTMLElement>('.quadro-lugar')?.dataset.de === arrastado) return { tipo: 'vaga', k };
  const r = card.getBoundingClientRect();
  const altura = (p.y - r.top) / r.height;
  return { tipo: altura >= BORDA && altura <= 1 - BORDA ? 'meio' : 'vaga', k, card };
}

/** O card de depois do que está embaixo do ponteiro: solto no meio antes dos 2 s, o card no ar cai antes dele. */
function depoisDe(card: HTMLElement, arrastado: string): string | null {
  const lugares = [...card.closest('[data-alvo]')!.querySelectorAll<HTMLElement>('.quadro-lugar[data-de]:not(.saindo *)')].filter((l) => l.dataset.de !== arrastado);
  return lugares[lugares.indexOf(card.closest<HTMLElement>('.quadro-lugar')!) + 1]?.dataset.de ?? null;
}

/** Onde o card no ar cai, solto em `p`: no meio de um card, depois dele; nas bordas e nos vãos, o lugar da ordem; null fora
    das colunas. */
export function ondeCai(p: Ponto, arrastado: string, lugarEm: (p: Ponto) => LugarNoQuadro | null): LugarNoQuadro | null {
  const z = zonaEm(p, arrastado);
  if (z.tipo === 'fora') return null;
  return z.tipo === 'meio' ? { k: z.k, antes: depoisDe(z.card, arrastado) } : lugarEm(p);
}

/**
 * @param o.arrastado o id do card no ar; `casa`, o lugar de onde ele saiu (a vaga que já está aberta)
 * @param o.levada se foi a pessoa que levou o card até ali
 * @param o.lugarEm (ponto) => o lugar da ordem embaixo do ponto (as bordas e os vãos), ou null fora das colunas
 * @param o.abrirAVaga (lugar) => o quadro abre a vaga ali; null, fora das colunas: ela volta para o lugar de onde o card saiu
 * @param o.sinalizar (sinal) => o sinal do Juntar, ou null quando some
 * @param o.mesmaPraca (id) => o card pode se juntar com o do ar
 * @param o.juntar (id) => os 2 s no meio do card `id`
 */
export function criarMira(o: { quadro: HTMLElement; arrastado: string; casa: LugarNoQuadro; toque: boolean; levada: Pick<ReturnType<typeof criarLevada>, 'foi' | 'noMesmoPonto'>; lugarEm: (p: Ponto) => LugarNoQuadro | null; abrirAVaga: (l: LugarNoQuadro | null) => void; sinalizar: (s: Sinal | null) => void; mesmaPraca: (id: string) => boolean; juntar: (id: string) => void }) {
  let ponteiro: Ponto = { x: 0, y: 0 };
  /** o que o ponteiro mira, e onde ele estava quando a espera (a da vaga ou a do Juntar) começou */
  let ancora: (Ponto & { chave: string }) | null = null;
  /** onde o ponteiro estava quando a vaga abriu: até sair dali, a vaga é o lugar dele, passe o card que passar por baixo */
  let abriuEm: (Ponto & { quando: number }) | null = null;
  let vaga: LugarNoQuadro | null = o.casa;
  let sinal: Sinal | null = null;
  let conta = 0;
  let coluna: HTMLElement | null = null;
  let esperas: ReturnType<typeof setTimeout>[] = [];

  const pararDeEsperar = () => {
    esperas.forEach(clearTimeout);
    esperas = [];
  };
  const mostrar = (s: Sinal | null) => {
    if (!s && !sinal) return;
    sinal = s;
    document.documentElement.toggleAttribute('data-juntando', !!s);
    o.sinalizar(s);
  };
  /** Fora da vaga, o lugar de onde o card saiu fica em cinza; no meio de um card, o "cai aqui" é a coluna dele. */
  const marcarOsLugares = (z: Zona) => {
    o.quadro.toggleAttribute('data-fora-da-vaga', z.tipo !== 'vaga');
    const nova = z.tipo === 'meio' ? z.card.closest<HTMLElement>('[data-alvo]') : null;
    if (nova === coluna) return;
    coluna?.removeAttribute('data-cai-aqui');
    nova?.setAttribute('data-cai-aqui', '');
    coluna = nova;
  };
  const naVagaDele = () => !!abriuEm && Math.hypot(ponteiro.x - abriuEm.x, ponteiro.y - abriuEm.y) <= FOLGA;

  const abrirAVaga = () => {
    const emCasa = o.levada.noMesmoPonto(ponteiro);
    if (!emCasa && !o.levada.foi(ponteiro)) return;
    const l = emCasa ? o.casa : o.lugarEm(ponteiro);
    if (l?.k === vaga?.k && l?.antes === vaga?.antes) return;
    vaga = l;
    abriuEm = { ...ponteiro, quando: performance.now() };
    o.abrirAVaga(l);
  };
  const contarNoMeio = (card: HTMLElement) => {
    const outraPraca = !o.mesmaPraca(idDe(card));
    const comSinal = (contou: number, aviso = false) => mostrar({ alvo: card, ponteiro, toque: o.toque, contou, conta: ++conta, outraPraca, aviso });
    if (sinal) comSinal(0);
    else esperas.push(setTimeout(() => comSinal(APARECE), APARECE));
    esperas.push(
      setTimeout(() => {
        if (!outraPraca) return o.juntar(idDe(card));
        coluna?.removeAttribute('data-cai-aqui');
        coluna = null;
        comSinal(SEGURAR, true);
      }, SEGURAR),
    );
  };

  const avaliar = () => {
    if (naVagaDele()) return;
    const emCasa = o.levada.noMesmoPonto(ponteiro);
    if (!emCasa && !o.levada.foi(ponteiro)) {
      // a tela trocou a coluna embaixo do ponteiro parado: a vaga fica onde a pessoa deixou
      pararDeEsperar();
      ancora = null;
      mostrar(null);
      return;
    }
    abriuEm = null;
    const z: Zona = emCasa ? { tipo: 'vaga', k: o.casa.k } : zonaEm(ponteiro, o.arrastado);
    const card = z.tipo === 'fora' ? undefined : z.card;
    // depois do aviso, o card inteiro é "nada muda", até o ponteiro sair dele
    if (sinal?.aviso && card === sinal.alvo) return mostrar({ ...sinal, ponteiro });
    const chave = z.tipo === 'fora' ? 'fora' : `${z.tipo}|${z.k}|${z.card ? idDe(z.card) : ''}`;
    const mesma = ancora?.chave === chave;
    if (mesma && Math.hypot(ponteiro.x - ancora!.x, ponteiro.y - ancora!.y) <= (z.tipo === 'meio' ? FOLGA : PARADO)) {
      if (sinal) mostrar({ ...sinal, ponteiro });
      return;
    }
    pararDeEsperar();
    ancora = { ...ponteiro, chave };
    if (!mesma || z.tipo !== 'meio') mostrar(null);
    marcarOsLugares(z);
    if (z.tipo === 'meio') contarNoMeio(z.card);
    else esperas.push(setTimeout(abrirAVaga, ASSENTA));
  };

  return {
    /** O ponteiro andou (ou o card acabou de subir). */
    mover(p: Ponto) {
      ponteiro = p;
      avaliar();
    },
    /** O quadro ou a página rolou com o card no ar. */
    rolou() {
      if (abriuEm && performance.now() - abriuEm.quando < VAGA_ABRINDO) return;
      abriuEm = null;
      ancora = null;
      pararDeEsperar();
      avaliar();
    },
    /** O sinal está à vista: o card no ar está encolhido na etiqueta. */
    encolhido: () => !!sinal,
    /** Onde o card cai, solto agora; null volta ao lugar. */
    soltar(p: Ponto): LugarNoQuadro | null {
      ponteiro = p;
      if (o.levada.noMesmoPonto(p)) return null;
      if (naVagaDele() || !o.levada.foi(p)) return vaga;
      if (sinal?.aviso) {
        const z = zonaEm(p, o.arrastado);
        if (z.tipo !== 'fora' && z.card === sinal.alvo) return null;
      }
      return ondeCai(p, o.arrastado, o.lugarEm);
    },
    fim() {
      pararDeEsperar();
      mostrar(null);
      coluna?.removeAttribute('data-cai-aqui');
      o.quadro.removeAttribute('data-fora-da-vaga');
    },
  };
}
