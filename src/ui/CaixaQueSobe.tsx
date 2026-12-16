import { useEffect, useRef, type ReactNode } from 'react';
import './caixaQueSobe.css';

/**
 * A caixa que sobe do pé do card (#465, aprovada no protótipo do #459): recolhida, nada (o controle fica no pé);
 * aberta, cresce para cima, por cima do conteúdo, sem empurrar nada, com a rolagem num filho de dentro (longe dos
 * cantos). Fecha no mesmo controle, no clique fora e no Esc, em camadas: o Esc fecha a caixa antes do card (o
 * `preventDefault`, que o `CardAberto` respeita) e devolve o foco ao controle. Montada sempre (fechada, `inert`), para
 * a saída animar; com o movimento reduzido, direto.
 * Mora num pai posicionado (`position: relative` ou `absolute`), que é o tamanho máximo dela.
 * @param classeDoCartao a classe a mais do cartão de dentro (o que rola mora nele)
 * @param controle o id do botão que abre e fecha (o clique nele não conta como "fora")
 */
export function CaixaQueSobe({ aberta, fechar, controle, className = '', classeDoCartao = '', children }: { aberta: boolean; fechar: () => void; controle: string; className?: string; classeDoCartao?: string; children: ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null);
  const fecharAgora = useRef(fechar);
  fecharAgora.current = fechar;
  useEffect(() => {
    if (!aberta) return;
    const dentro = (alvo: EventTarget | null) => alvo instanceof Node && (!!caixa.current?.contains(alvo) || !!document.getElementById(controle)?.contains(alvo));
    const fora = (e: PointerEvent) => {
      if (!dentro(e.target)) fecharAgora.current();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      const foco = document.activeElement;
      const voltar = !foco || foco === document.body || !!caixa.current?.contains(foco);
      fecharAgora.current();
      if (voltar) document.getElementById(controle)?.focus({ preventScroll: true });
    };
    window.addEventListener('pointerdown', fora, true);
    // na captura: antes do Esc do card (que fecha o card) e dos menus de trás
    document.addEventListener('keydown', tecla, true);
    return () => {
      window.removeEventListener('pointerdown', fora, true);
      document.removeEventListener('keydown', tecla, true);
    };
  }, [aberta, controle]);
  return (
    <div className={`caixa-que-sobe${aberta ? ' aberta' : ''}${className ? ` ${className}` : ''}`} ref={caixa} aria-hidden={!aberta} inert={!aberta}>
      <div className={`cartao caixa-que-sobe-cartao${classeDoCartao ? ` ${classeDoCartao}` : ''}`}>{children}</div>
    </div>
  );
}
