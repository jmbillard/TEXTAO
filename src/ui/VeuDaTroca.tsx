import { useEffect, useState } from 'react';
import { msDoToken } from './msDoToken';

/** Quanto o véu espera a folha se arrumar antes de sair; o cobrir e o sair são os do CSS (`--rapido` e `--dobra`). */
const ARRUMAR_MS = 900;

/** O véu da troca: cobre a tela, a troca acontece por baixo, e ele sai devagar. Quem pede menos movimento vê a troca direta. */
export function VeuDaTroca({ trocar, fim }: { trocar: () => void; fim: () => void }) {
  const [fase, setFase] = useState<'cobrindo' | 'coberto' | 'saindo'>('cobrindo');
  useEffect(() => {
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      trocar();
      fim();
      return;
    }
    const cobrir = msDoToken('--rapido');
    const t1 = setTimeout(() => (trocar(), setFase('coberto')), cobrir);
    const t2 = setTimeout(() => setFase('saindo'), cobrir + ARRUMAR_MS);
    const t3 = setTimeout(fim, cobrir + ARRUMAR_MS + msDoToken('--dobra'));
    return () => (clearTimeout(t1), clearTimeout(t2), clearTimeout(t3));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div className="etapa-veu" data-fase={fase} aria-hidden="true" />;
}
