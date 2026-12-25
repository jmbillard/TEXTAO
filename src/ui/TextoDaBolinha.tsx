import type { CSSProperties, ReactNode } from 'react';
import { tintaDaBolinha } from '../modelo/tintaDaBolinha';

/** O pixel da tela em px do CSS, no `--pixel-da-tela` da raiz: muda com o zoom e com o monitor. O 0,02% a mais segura a conta
    do navegador, que corta 30,999 px para baixo. */
function acertarOPixel() {
  document.documentElement.style.setProperty('--pixel-da-tela', `${1.0002 / (devicePixelRatio || 1)}px`);
}
/** A consulta da densidade de agora avisa do zoom e da janela levada a outro monitor (que não dá `resize`). */
function vigiarADensidade() {
  acertarOPixel();
  window.matchMedia?.(`(resolution: ${devicePixelRatio}dppx)`).addEventListener?.('change', vigiarADensidade, { once: true });
}
if (typeof window !== 'undefined') vigiarADensidade();

/**
 * O texto dentro de uma bolinha (iniciais, número, "+N", "?"), no meio do círculo pintado. A bolinha é o elemento de
 * fora, com o fundo e o raio; o tamanho dela vai nas opções `--bolinha`, `--letra`, `--folga` e `--entre-letras`.
 * O CSS (`estilos.css`) põe o texto no pixel do círculo; daqui sai o quanto andar para centrar a tinta, e não a caixa. Vai
 * direto no `translate`: são centenas de bolinhas numa tela, e variável declarada em cada uma pesa no estilo.
 * @param texto o que se lê
 * @param contagem o número em algarismos de largura fixa (`Conta` e parentes); no Cyberpunk, ele muda de fonte
 * @param children o desenho, quando uma parte do texto se anima; sem ele, o próprio `texto`
 */
export function TextoDaBolinha({ texto, contagem, className, children }: { texto: string | number; contagem?: boolean; className?: string; children?: ReactNode }) {
  const { inter, tabular, chakra, meioDoSinal } = tintaDaBolinha(String(texto));
  const andar = contagem ? { '--desvio-tabular': tabular, '--desvio-chakra': chakra } : { translate: `calc(${inter}em + var(--entre-letras, 0) * 0.5em)` };
  return (
    <span className={`texto-da-bolinha${contagem ? ' largura-fixa' : ''}${className ? ` ${className}` : ''}`} style={(meioDoSinal ? { ...andar, '--meio-do-sinal': meioDoSinal } : andar) as CSSProperties}>
      {children ?? texto}
    </span>
  );
}
