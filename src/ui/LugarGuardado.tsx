import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { msDoToken } from './msDoToken';
import { SUAVE } from './topoDaAgenda';
import { semMovimento } from './util';
import './lugarGuardado.css';

/** O lugar de um bloco que muda de altura com outras peças embaixo (o recado do dia, as colunas da semana): guarda a maior
    altura que o conteúdo já teve desde que a tela abriu, e o que está embaixo não sobe e desce a cada troca. Quando o
    conteúdo passa dela, o lugar cresce uma vez, deslizando (enquanto a primeira `vez`, o dia ou a semana, não troca, é
    a tela carregando, e ele só acompanha). A largura da janela que muda recomeça a conta, e a `conta` também (o critério
    da Agenda): o lugar fica solto enquanto quem trocou anima a altura (`--dobra`) e guarda a que ficou. */
export function LugarGuardado({ vez, conta, children }: { vez: string | number; conta?: string; children: ReactNode }) {
  const [primeira] = useState(vez);
  const trocou = useRef(false);
  if (vez !== primeira) trocou.current = true;
  const fora = useRef<HTMLDivElement>(null);
  const dentro = useRef<HTMLDivElement>(null);
  const contaAntes = useRef(conta);
  useLayoutEffect(() => {
    const [lugar, conteudo] = [fora.current, dentro.current];
    if (!lugar || !conteudo) return;
    let maior = -1; // ainda sem medida: o primeiro lugar não anima
    let largura = innerWidth;
    lugar.style.height = '';
    const medir = () => {
      if (innerWidth !== largura) {
        largura = innerWidth;
        maior = -1;
        lugar.style.height = '';
      }
      const altura = conteudo.offsetHeight;
      if (altura <= maior) return;
      const de = maior;
      maior = altura;
      lugar.style.height = `${altura}px`;
      // o conteúdo já tem a altura nova: o recorte o segura atrás da borda até o lugar chegar (com folga para a sombra)
      const recorte = 'inset(-40px -40px 0)';
      if (trocou.current && de >= 0 && !semMovimento()) lugar.animate([{ height: `${de}px`, clipPath: recorte }, { height: `${altura}px`, clipPath: recorte }], { duration: msDoToken('--medio'), easing: SUAVE });
    };
    const olho = new ResizeObserver(medir);
    const espera = conta === contaAntes.current ? 0 : msDoToken('--dobra');
    contaAntes.current = conta;
    const t = espera ? setTimeout(() => olho.observe(conteudo), espera) : undefined;
    if (!espera) olho.observe(conteudo);
    return () => {
      clearTimeout(t);
      olho.disconnect();
    };
  }, [conta]);
  return (
    <div ref={fora} className="lugar-guardado">
      <div ref={dentro} className="lugar-guardado-dentro">
        {children}
      </div>
    </div>
  );
}
