import { useEffect, useRef, useState } from 'react';

/* A barra do topo que volta (#232), na Configuração: a barra do app rola junto com a página (libera o espaço e esconde
   o logo com o menu) e, quando a pessoa rola para cima, volta presa no alto, deslizando; rolando para baixo de novo,
   sai. Perto do alto, fica no lugar dela. Com o movimento reduzido, troca sem deslizar (o CSS). */

export type EstadoDoTopo = 'no-lugar' | 'escondido' | 'voltou';

/** O tanto de rolagem que conta como mudar de sentido (menos que isso é tremido do dedo ou do trackpad). */
const TREMIDO = 6;

/** O estado da barra depois da rolagem: no alto (até a altura dela), no lugar; para baixo, some; para cima, volta.
    `noFim` (#411): a rolagem está no fim da página. Ali, subir sem a pessoa rolar é a página que encolheu (a barra
    escondida tira alguns pixels do fim, e o navegador puxa a rolagem junto): não traz a barra de volta. */
export function estadoDoTopo(antes: { y: number; estado: EstadoDoTopo }, y: number, altura: number, noFim = false): EstadoDoTopo {
  if (y <= altura) return 'no-lugar';
  if (y > antes.y + TREMIDO) return 'escondido';
  if (y < antes.y - TREMIDO) return noFim ? antes.estado : 'voltou';
  return antes.estado === 'no-lugar' ? 'escondido' : antes.estado;
}

/** O estado da barra do topo pela rolagem da janela. */
export function useTopoQueVolta(altura = 76): EstadoDoTopo {
  const [estado, setEstado] = useState<EstadoDoTopo>('no-lugar');
  const antes = useRef({ y: 0, estado: 'no-lugar' as EstadoDoTopo });
  useEffect(() => {
    let quadro = 0;
    const ler = () => {
      quadro = 0;
      const y = window.scrollY;
      const noFim = y >= document.documentElement.scrollHeight - window.innerHeight - 1;
      const novo = estadoDoTopo(antes.current, y, altura, noFim);
      // o sentido conta a partir do último ponto em que mudou (ou de um tremido)
      if (Math.abs(y - antes.current.y) > TREMIDO || novo !== antes.current.estado) antes.current = { y, estado: novo };
      setEstado(novo);
    };
    const rolou = () => (quadro ||= requestAnimationFrame(ler));
    window.addEventListener('scroll', rolou, { passive: true });
    return () => {
      window.removeEventListener('scroll', rolou);
      if (quadro) cancelAnimationFrame(quadro);
    };
  }, [altura]);
  return estado;
}
