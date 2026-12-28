/* Para onde o foco vai quando o item em que ele estava sai da lista: a mesma regra nas Pendências e no Hoje. */
import { useEffect, type RefObject } from 'react';
import { focarPelaTela } from './util';
import { DURACAO_VAGA } from './vagas';

/** O que recebe o foco: o próprio elemento ou o primeiro de dentro dele. */
const FOCAVEL = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]';
/** O foco espera a vaga que fecha e a que abre, com folga para a máquina ocupada. */
const ESPERA_DO_FOCO = 4 * DURACAO_VAGA;

/** O foco vai ao primeiro vivo (fora de uma vaga que fecha e não desligado) entre os alvos (seletores ou elementos), na
    ordem; vale o que o foco de fato alcançou. */
export function focarOPrimeiro(raiz: HTMLElement, alvos: readonly (string | HTMLElement)[]) {
  for (const alvo of alvos)
    for (const x of typeof alvo === 'string' ? raiz.querySelectorAll<HTMLElement>(alvo) : [alvo]) {
      const el = x.matches(FOCAVEL) ? x : x.querySelector<HTMLElement>(FOCAVEL);
      if (!el || !el.isConnected || el.closest('.saindo')) continue;
      focarPelaTela(el);
      if (document.activeElement === el) return true;
    }
  return false;
}

/** O foco de ninguém: no corpo da página ou no item que sai (a vaga que fecha). */
export const focoSolto = () => !document.activeElement || document.activeElement === document.body || !!document.activeElement.closest('.saindo');

/** Como o `focarOPrimeiro`; sem nenhum na tela ainda (o fim da lista só entra quando a última vaga fecha), espera ele
    aparecer, enquanto ninguém pôs o foco em outro lugar. */
export function focarQuandoAparecer(raiz: HTMLElement, alvos: readonly (string | HTMLElement)[]) {
  if (focarOPrimeiro(raiz, alvos)) return;
  const mo = new MutationObserver(() => {
    if (!focoSolto() || focarOPrimeiro(raiz, alvos)) mo.disconnect();
  });
  // o controle desligado enquanto o passo vai religa sem mudar a árvore
  mo.observe(raiz, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  setTimeout(() => mo.disconnect(), ESPERA_DO_FOCO);
}

/** O item com o foco: os vizinhos dele na lista, do mais perto ao mais longe, e o bloco. */
interface ItemComFoco {
  item: HTMLElement;
  vizinhos: HTMLElement[];
  bloco: HTMLElement;
}

function itemComFoco(el: Element): ItemComFoco | null {
  const item = el.closest<HTMLElement>('li');
  const bloco = item?.closest<HTMLElement>('[data-bloco]');
  if (!item?.parentElement || !bloco) return null;
  const irmaos = [...item.parentElement.children] as HTMLElement[];
  const i = irmaos.indexOf(item);
  return { item, bloco, vizinhos: [...irmaos.slice(i + 1), ...irmaos.slice(0, i).reverse()] };
}

/**
 * Nos blocos de `raiz` (`[data-bloco]` com os itens em `li`): quando o item com o foco do teclado sai da lista (a ação
 * o leva para outro lugar), o foco vai ao seguinte, ao anterior ou à cabeça do bloco, em vez de voltar ao começo da
 * página. Com o mouse e o dedo, nada muda.
 */
export function useFocoDepoisDaAcao(raiz: RefObject<HTMLElement | null>) {
  useEffect(() => {
    let atual: ItemComFoco | null = null;
    let teclado = false;
    const tecla = () => void (teclado = true);
    const ponteiro = () => {
      teclado = false;
      atual = null;
    };
    const focou = (e: FocusEvent) => {
      const el = e.target as Element;
      // o balão e o diálogo do item moram fora de `raiz`: o item continua o mesmo
      if (raiz.current?.contains(el)) atual = itemComFoco(el);
    };
    const conferir = () => {
      const era = atual;
      if (!era || !teclado || !raiz.current || (era.item.isConnected && !era.item.classList.contains('saindo')) || !focoSolto()) return;
      atual = null;
      const cabeca = era.bloco.querySelector<HTMLElement>('.hoje-bloco-cabeca button') ?? era.bloco.querySelector<HTMLElement>('h2');
      if (cabeca && !cabeca.matches(FOCAVEL)) cabeca.tabIndex = -1;
      focarQuandoAparecer(raiz.current, cabeca ? [...era.vizinhos, cabeca] : era.vizinhos);
    };
    const olho = new MutationObserver(conferir);
    olho.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    window.addEventListener('keydown', tecla, true);
    window.addEventListener('pointerdown', ponteiro, true);
    document.addEventListener('focusin', focou);
    return () => {
      olho.disconnect();
      window.removeEventListener('keydown', tecla, true);
      window.removeEventListener('pointerdown', ponteiro, true);
      document.removeEventListener('focusin', focou);
    };
  }, [raiz]);
}
