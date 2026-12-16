import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import './caixaQueSobe.css';

/** Com `fechaNoArrasto`: arrastar a cabeça para baixo mais que isto fecha a caixa; menos, ela volta. */
export const ARRASTO_QUE_FECHA = 80;

/**
 * A caixa que sobe do pé do card (#465, aprovada no protótipo do #459): recolhida, nada (o controle fica no pé);
 * aberta, cresce para cima, por cima do conteúdo, sem empurrar nada, com a rolagem num filho de dentro (longe dos
 * cantos). Fecha no mesmo controle, no clique fora e no Esc, em camadas: o Esc fecha a caixa antes do card (o
 * `preventDefault`, que o `CardAberto` respeita) e devolve o foco ao controle. Montada sempre (fechada, `inert`), para
 * a saída animar; com o movimento reduzido, direto.
 * Mora num pai posicionado (`position: relative` ou `absolute`), que é o tamanho máximo dela.
 * @param classeDoCartao a classe a mais do cartão de dentro (o que rola mora nele)
 * @param controle o id do botão que abre e fecha (o clique nele não conta como "fora")
 * @param fechaNoArrasto a cabeça (o elemento de dentro com `data-arrasta`) arrasta a caixa para baixo: solta além de
 * `ARRASTO_QUE_FECHA`, fecha; antes disso, volta (a folha que sobe na tela do celular)
 */
export function CaixaQueSobe({ aberta, fechar, controle, className = '', classeDoCartao = '', fechaNoArrasto = false, children }: { aberta: boolean; fechar: () => void; controle: string; className?: string; classeDoCartao?: string; fechaNoArrasto?: boolean; children: ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null);
  const arrasto = useRef<{ y: number; dy: number; id: number } | null>(null);
  const mover = (dy: number) => {
    const el = caixa.current;
    if (!el) return;
    el.classList.toggle('arrastando', dy > 0);
    el.style.transform = dy > 0 ? `translateY(${dy}px)` : '';
  };
  const soltar = () => {
    const a = arrasto.current;
    arrasto.current = null;
    if (!a) return;
    mover(0);
    if (a.dy > ARRASTO_QUE_FECHA) fechar();
  };
  const arrastos = fechaNoArrasto
    ? {
        onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => {
          const alvo = e.target as Element;
          if (!alvo.closest('[data-arrasta]') || alvo.closest('button, a, input, textarea')) return;
          arrasto.current = { y: e.clientY, dy: 0, id: e.pointerId };
          e.currentTarget.setPointerCapture(e.pointerId);
        },
        onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => {
          const a = arrasto.current;
          if (!a || a.id !== e.pointerId) return;
          a.dy = Math.max(0, e.clientY - a.y);
          mover(a.dy);
        },
        onPointerUp: soltar,
        onPointerCancel: soltar,
      }
    : {};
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
    <div className={`caixa-que-sobe${aberta ? ' aberta' : ''}${className ? ` ${className}` : ''}`} ref={caixa} aria-hidden={!aberta} inert={!aberta} {...arrastos}>
      <div className={`cartao caixa-que-sobe-cartao${classeDoCartao ? ` ${classeDoCartao}` : ''}`}>{children}</div>
    </div>
  );
}
