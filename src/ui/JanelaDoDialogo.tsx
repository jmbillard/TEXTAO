import type { ReactNode } from 'react';
import './janelaDoDialogo.css';

/**
 * A janela de diálogo por cima da tela (#68, #495): o véu, que fecha no clique fora, e a janela de papel, com o título
 * (`titulo`, o id do título que dá o nome ao diálogo). O Esc fecha. `largura` é a largura máxima da janela. Quem chama
 * decide se pode fechar agora (o `fechar` que não faz nada enquanto grava).
 */
export function JanelaDoDialogo({ titulo, largura = 560, fechar, className = '', children }: { titulo: string; largura?: number; fechar: () => void; className?: string; children: ReactNode }) {
  return (
    <div
      className="janela-veu"
      onMouseDown={(e) => e.target === e.currentTarget && fechar()}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        fechar();
      }}
    >
      <div className={`janela-dialogo ${className}`.trim()} style={{ width: `min(${largura}px, 100%)` }} role="dialog" aria-modal="true" aria-labelledby={titulo}>
        {children}
      </div>
    </div>
  );
}
