import { useLayoutEffect, useRef, type ReactNode } from 'react';
import './lugarGuardado.css';

/** O lugar de um bloco que muda de altura com outras peças embaixo (o recado do dia, as colunas da semana): guarda a maior
    altura que o conteúdo já teve desde que a tela abriu, e o que está embaixo não sobe e desce a cada troca. Quando o
    conteúdo passa dela, o lugar cresce uma vez, deslizando. A largura da janela que muda recomeça a conta. */
export function LugarGuardado({ children, className = '' }: { children: ReactNode; className?: string }) {
  const fora = useRef<HTMLDivElement>(null);
  const dentro = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const [lugar, conteudo] = [fora.current, dentro.current];
    if (!lugar || !conteudo) return;
    let maior = 0;
    let largura = innerWidth;
    const medir = () => {
      if (innerWidth !== largura) {
        largura = innerWidth;
        maior = 0;
        lugar.style.height = '';
      }
      const altura = conteudo.offsetHeight;
      if (altura <= maior) return;
      maior = altura;
      lugar.style.height = `${altura}px`;
    };
    const olho = new ResizeObserver(medir);
    olho.observe(conteudo);
    return () => olho.disconnect();
  }, []);
  return (
    <div ref={fora} className={`lugar-guardado ${className}`.trim()}>
      <div ref={dentro} className="lugar-guardado-dentro">
        {children}
      </div>
    </div>
  );
}
