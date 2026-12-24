import type { CSSProperties, ReactNode } from 'react';
import { tintaDaBolinha } from '../modelo/tintaDaBolinha';

/**
 * O texto dentro de uma bolinha (iniciais, número, "+N", "?"), no meio do círculo pintado. A bolinha é o elemento de
 * fora, com o fundo e o raio; o tamanho dela vai nas opções `--bolinha`, `--letra`, `--folga` e `--entre-letras`.
 *
 * O texto é desenhado num SVG do tamanho da bolinha. O navegador encaixa o fundo e o SVG no mesmo pixel da tela, então o
 * texto anda junto com o círculo em qualquer posição e zoom; no HTML, os dois arredondam cada um por si.
 * @param texto o que se lê
 * @param children o desenho, quando uma parte do texto se anima (`<tspan>`); sem ele, o próprio `texto`
 */
export function TextoDaBolinha({ texto, className, children }: { texto: string | number; className?: string; children?: ReactNode }) {
  const { inter, chakra, meioDoSinal } = tintaDaBolinha(String(texto));
  return (
    <span className={`texto-da-bolinha${className ? ` ${className}` : ''}`} data-texto={texto} style={{ '--desvio-inter': inter, '--desvio-chakra': chakra, '--meio-do-sinal': meioDoSinal } as CSSProperties}>
      <svg focusable="false">
        <text x="50%" y="50%">
          {children ?? texto}
        </text>
      </svg>
    </span>
  );
}
