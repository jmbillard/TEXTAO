import { useRef } from 'react';
import { useCamadaDeRiscos } from './riscos';

/* O risco à mão (#240: a peça única do texto riscado em todo o app): a arte pronta ou que já existe, o item feito, o que
   saiu, o de antes e o desfeito. Nunca o `line-through` reto. */

/** Um risco à mão por cima: o que saiu (ou foi trocado) no roteiro novo, a arte "já existe" na lista, a feita, o de
 *  antes e o desfeito. O texto fica
 *  em linha e o risco atravessa cada linha no meio das letras (`riscos.ts`); com `desde` (o instante da marca), as
 *  linhas se escrevem uma depois da outra. */
export function Riscado({ children, semente = 0, desde, className = '' }: { children: React.ReactNode; semente?: number; desde?: number; /** o tom do risco: `apagado` (o que saiu, o de antes) em --tinta3 */ className?: string }) {
  const texto = useRef<HTMLSpanElement>(null);
  const camada = useRef<SVGSVGElement>(null);
  useCamadaDeRiscos(camada, () => (texto.current ? [{ elementos: [texto.current], semente, desde }] : []), `${semente}|${desde ?? ''}|${typeof children === 'string' ? children : ''}`);
  return (
    <span className={`riscado-mao${className ? ` ${className}` : ''}`}>
      <span ref={texto}>{children}</span>
      <svg ref={camada} className="camada-riscos" aria-hidden="true" />
    </span>
  );
}
