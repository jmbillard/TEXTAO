import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';

/**
 * O gesto do dedo numa linha de lista, no celular: o que começa o lote e o que, dentro dele, marca ou desmarca uma
 * linha. A regra é pura (`gestoNaLista`); quem mede o tempo e o quanto o dedo mais se afastou de onde encostou é o
 * `useSegurar` (o marcar das Pendências) e, cada um com o seu, o TelaEditor, o GrifoDaPrioridade e a Dica.
 */

/** Quanto tempo o dedo fica parado na linha para começar o lote. */
export const SEGURAR_MS = 500;
/** O quanto o dedo pode tremer sem virar arrasto. */
const TREMOR_PX = 8;

/**
 * O que o gesto é, depois de `ms` com o dedo na tela e o maior afastamento `afastou` (px) de onde ele encostou:
 * - `arrasto`: o dedo saiu do lugar (rolar a página); não seleciona nem começa o lote;
 * - `segurar`: parado por `SEGURAR_MS` ou mais; começa o lote;
 * - `toque`: encostou e soltou antes disso; no lote, marca ou desmarca a linha.
 */
export function gestoNaLista(ms: number, afastou: number): 'toque' | 'segurar' | 'arrasto' {
  if (afastou > TREMOR_PX) return 'arrasto';
  return ms >= SEGURAR_MS ? 'segurar' : 'toque';
}

/** O dedo que encostou num alvo: qual, onde e quando, o quanto mais se afastou e se já segurou. */
interface Dedo<K> {
  alvo: K;
  x: number;
  y: number;
  t: number;
  afastou: number;
  espera?: ReturnType<typeof setTimeout>;
  segurou: boolean;
}

/**
 * Segurar o dedo num alvo da lista (#599): parado por `SEGURAR_MS`, chama `aoSegurar`; rolar a página (o dedo que
 * arrasta) não conta, e o mouse não segura. Depois de segurar, o menu do sistema e o clique que vem ao soltar são
 * engolidos. @returns as propriedades do elemento de cada alvo; `pode` diz, no encostar, se aquele gesto segura.
 */
export function useSegurar<K>(aoSegurar: (alvo: K) => void) {
  const dedo = useRef<Dedo<K> | null>(null);
  useEffect(() => () => clearTimeout(dedo.current?.espera), []);
  return (alvo: K, pode: (e: PointerEvent<HTMLElement>) => boolean = () => true) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      clearTimeout(dedo.current?.espera);
      dedo.current = null;
      if (e.pointerType === 'mouse' || !pode(e)) return;
      const d: Dedo<K> = { alvo, x: e.clientX, y: e.clientY, t: e.timeStamp, afastou: 0, segurou: false };
      d.espera = setTimeout(() => {
        if (dedo.current !== d || gestoNaLista(SEGURAR_MS, d.afastou) !== 'segurar') return;
        d.segurou = true;
        aoSegurar(alvo);
      }, SEGURAR_MS);
      dedo.current = d;
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const d = dedo.current;
      if (!d) return;
      d.afastou = Math.max(d.afastou, Math.hypot(e.clientX - d.x, e.clientY - d.y));
      if (gestoNaLista(e.timeStamp - d.t, d.afastou) === 'arrasto') clearTimeout(d.espera);
    },
    onPointerUp: () => clearTimeout(dedo.current?.espera),
    // o sistema assumiu o gesto (a rolagem)
    onPointerCancel: () => clearTimeout(dedo.current?.espera),
    // o menu do sistema que viria ao segurar (no Android, ele pode chegar antes do fim da espera)
    onContextMenu: (e: MouseEvent<HTMLElement>) => {
      if (dedo.current) e.preventDefault();
    },
    // o clique que vem ao soltar depois de segurar (nem o alvo que apareceu sob o dedo o recebe)
    onClickCapture: (e: MouseEvent<HTMLElement>) => {
      if (!dedo.current?.segurou) return;
      dedo.current = null;
      e.preventDefault();
      e.stopPropagation();
    },
  });
}
