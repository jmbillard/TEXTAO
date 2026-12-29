import { useEffect, useRef, useState } from 'react';
import { msDoToken } from './msDoToken';
import './etapaDaClaquete.css';

/** Quanto o véu espera a folha se arrumar antes de sair; o cobrir e o sair são os do CSS (`--rapido` e `--dobra`). */
const ARRUMAR_MS = 900;

/** Com menos movimento, quanto o véu transparente fica: o segundo toque de um clique duplo ainda cai nele. */
const CLIQUE_DUPLO_MS = 500;

/** A cópia parada da etapa que está na tela, para o véu cobrir enquanto a folha já abriu por baixo. */
export function copiaDaEtapa(): HTMLElement | null {
  const copia = (document.querySelector('.tela-da-etapa')?.closest('.pagina')?.cloneNode(true) as HTMLElement | undefined) ?? null;
  copia?.style.setProperty('top', `${-window.scrollY}px`);
  return copia;
}

/** O véu da troca: a folha já abriu por baixo, com o foco nela; ele cobre a cópia da etapa e sai devagar. O clique
    para nele: não tira o foco da folha nem cai nela. Quem pede menos movimento vê a troca direta. */
export function VeuDaTroca({ etapa, fim }: { etapa: HTMLElement | null; fim: () => void }) {
  const [saindo, setSaindo] = useState(false);
  const eu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const t = setTimeout(fim, CLIQUE_DUPLO_MS);
      return () => clearTimeout(t);
    }
    if (etapa) eu.current?.append(etapa);
    const cobrir = msDoToken('--rapido');
    const t1 = setTimeout(() => etapa?.remove(), cobrir);
    const t2 = setTimeout(() => setSaindo(true), cobrir + ARRUMAR_MS);
    const t3 = setTimeout(fim, cobrir + ARRUMAR_MS + msDoToken('--dobra'));
    return () => (clearTimeout(t1), clearTimeout(t2), clearTimeout(t3));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div ref={eu} className="etapa-veu" data-saindo={saindo || undefined} aria-hidden="true" onMouseDown={(e) => e.preventDefault()} />;
}
