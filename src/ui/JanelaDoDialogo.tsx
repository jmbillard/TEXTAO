import { useEffect, useRef, type ReactNode } from 'react';
import './janelaDoDialogo.css';

const FOCAVEIS = 'input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/**
 * A janela de diálogo por cima da tela (#68, #495): o véu, que fecha no clique fora, e a janela de papel, com o título
 * (`titulo`, o id do título que dá o nome ao diálogo). O Esc fecha. `largura` é a largura máxima da janela. Quem chama
 * decide se pode fechar agora (o `fechar` que não faz nada enquanto grava).
 * P5 (teste de uso, 19/12/2026): abre com o cursor no primeiro campo vazio (ou no primeiro campo), o Tab anda só dentro
 * dela e, ao fechar, o foco volta para onde estava (o texto, o player), nunca para o corpo da página.
 */
export function JanelaDoDialogo({ titulo, largura = 560, fechar, className = '', children }: { titulo: string; largura?: number; fechar: () => void; className?: string; children: ReactNode }) {
  const janela = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const t = setTimeout(() => {
      const j = janela.current;
      if (!j || j.contains(document.activeElement)) return;
      const campos = [...j.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input:not([disabled]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea:not([disabled])')];
      const alvo = campos.find((c) => !c.value.trim()) ?? campos[0] ?? j.querySelector<HTMLElement>(FOCAVEIS);
      alvo?.focus({ preventScroll: true });
    }, 0);
    return () => {
      clearTimeout(t);
      // o foco que ficou no corpo (a janela saiu com ele dentro) volta para onde estava
      setTimeout(() => {
        const perdido = !document.activeElement || document.activeElement === document.body;
        if (perdido && antes?.isConnected) antes.focus({ preventScroll: true });
      }, 0);
    };
  }, []);
  return (
    <div
      className="janela-veu"
      onMouseDown={(e) => e.target === e.currentTarget && fechar()}
      onKeyDown={(e) => {
        if (e.key === 'Tab') {
          // o Tab anda só dentro da janela
          const focaveis = [...(janela.current?.querySelectorAll<HTMLElement>(FOCAVEIS) ?? [])].filter((el) => el.offsetParent !== null);
          if (!focaveis.length) return;
          const [primeiro, ultimo] = [focaveis[0], focaveis[focaveis.length - 1]];
          if (e.shiftKey && document.activeElement === primeiro) (e.preventDefault(), ultimo.focus());
          else if (!e.shiftKey && document.activeElement === ultimo) (e.preventDefault(), primeiro.focus());
          return;
        }
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        fechar();
      }}
    >
      <div ref={janela} className={`janela-dialogo ${className}`.trim()} style={{ width: `min(${largura}px, 100%)` }} role="dialog" aria-modal="true" aria-labelledby={titulo}>
        {children}
      </div>
    </div>
  );
}
