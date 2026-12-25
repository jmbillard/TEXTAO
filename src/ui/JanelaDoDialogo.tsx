import { createContext, useEffect, useRef, type ReactNode } from 'react';
import { temBalaoPorCima } from './BalaoDeEscolha';
import { Icone } from './icones';
import './janelaDoDialogo.css';

/** Dentro da janela, a confirmação segue o rodapé das janelas. */
export const DentroDaJanela = createContext(false);

const FOCAVEIS = 'input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/**
 * A janela de diálogo por cima da tela (#68, #495): o véu, que fecha no clique fora, e a janela de papel, com o `titulo` e
 * o × no canto de cima, à direita, na linha dele. O × é da janela, e nenhuma nasce sem ele (o usuário, 19/12 e 25/12/2026,
 * #608): faz o mesmo que o Cancelar e o Esc, mas muita gente vai nele por reflexo. `largura` é a
 * largura máxima. Com `cabeNaTela`, a janela não passa da altura da tela, e quem rola é um filho dela. Quem chama decide
 * se pode fechar agora (o `fechar` que não faz nada enquanto grava).
 * P5 (teste de uso, 19/12/2026): abre com o cursor no primeiro campo vazio (ou no primeiro campo), o Tab anda só dentro
 * dela e, ao fechar, o foco volta para onde estava (o texto, o player), nunca para o corpo da página. O clique num texto
 * deixa o foco na janela, para o teclado dela continuar valendo.
 */
export function JanelaDoDialogo({ titulo, idDoTitulo, largura = 560, cabeNaTela = false, fechar, className = '', children }: { titulo: ReactNode; idDoTitulo: string; largura?: number; cabeNaTela?: boolean; fechar: () => void; className?: string; children: ReactNode }) {
  const janela = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const t = setTimeout(() => {
      const j = janela.current;
      if (!j || j.contains(document.activeElement)) return;
      const campos = [...j.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input:not([disabled]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea:not([disabled])')];
      const alvo = campos.find((c) => !c.value.trim()) ?? campos[0] ?? [...j.querySelectorAll<HTMLElement>(FOCAVEIS)].find((el) => !el.matches('.janela-fechar'));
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
          const foco = document.activeElement;
          if (e.shiftKey && (foco === primeiro || foco === janela.current)) (e.preventDefault(), ultimo.focus());
          else if (!e.shiftKey && foco === ultimo) (e.preventDefault(), primeiro.focus());
          return;
        }
        if (e.key !== 'Escape') return;
        // com um balão aberto por cima dela, o Esc é do balão: marcado, para o card embaixo da janela não fechar
        if (temBalaoPorCima(janela.current)) return e.preventDefault();
        e.stopPropagation();
        fechar();
      }}
    >
      <div ref={janela} className={`janela-dialogo${cabeNaTela ? ' cabe-na-tela' : ''} ${className}`.trim()} style={{ width: `min(${largura}px, 100%)` }} role="dialog" aria-modal="true" aria-labelledby={idDoTitulo} tabIndex={-1}>
        <div className="janela-cabeca">
          <h2 id={idDoTitulo}>{titulo}</h2>
          <button type="button" className="botao-icone janela-fechar" aria-label="Fechar" title="Fechar" onClick={fechar}>
            <Icone nome="fechar" tam={16} />
          </button>
        </div>
        <DentroDaJanela value>{children}</DentroDaJanela>
      </div>
    </div>
  );
}
