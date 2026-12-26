import { useEffect, useRef, useState } from 'react';

/* A barra do topo que volta (#232), na Configuração: a barra do app rola junto com a página (libera o espaço e esconde
   o logo com o menu) e, quando a pessoa rola para cima, volta presa no alto, deslizando; rolando para baixo de novo,
   sai. Presa, ela só volta para o lugar dela no alto da página (rolagem 0), onde o lugar e o alto coincidem: solta
   mais abaixo, ela pularia para onde a rolagem a deixa. Com o movimento reduzido, troca sem deslizar (o CSS). */

export type EstadoDoTopo = 'no-lugar' | 'escondido' | 'voltou';

/** O tanto de rolagem que conta como mudar de sentido (menos que isso é tremido do dedo ou do trackpad). */
const TREMIDO = 6;

/** A barra em uso, como no CSS que a prende (estilos.css). */
const EM_USO = '.barra-topo:has([aria-haspopup][aria-expanded="true"], .busca.lupa:focus-within)';

/** O estado da barra depois da rolagem: no lugar até passar da altura dela, e de novo só no alto da página; para baixo,
    some; para cima, volta.
    `emUso`: há um menu da barra aberto ou a busca em uso; ela fica à vista, e só sai na rolagem seguinte a fechar.
    `noFim` (#411): a rolagem está no fim da página. Ali, subir sem a pessoa rolar é a página que encolheu (a barra
    escondida tira alguns pixels do fim, e o navegador puxa a rolagem junto): não traz a barra de volta. */
export function estadoDoTopo(antes: { y: number; estado: EstadoDoTopo }, y: number, altura: number, noFim = false, emUso = false): EstadoDoTopo {
  if (y > 0 && emUso) return 'voltou';
  if (y <= 0 || (antes.estado === 'no-lugar' && y <= altura)) return 'no-lugar';
  if (y > antes.y + TREMIDO) return 'escondido';
  if (y < antes.y - TREMIDO) return noFim ? antes.estado : 'voltou';
  return antes.estado === 'no-lugar' ? 'escondido' : antes.estado;
}

/** O estado da barra do topo pela rolagem da janela; `anima`: a troca desliza (a que entra em `voltou` ou sai dele).
    Fica igual até a próxima troca: recalculado a cada quadro, cortaria no meio a barra que sai deslizando. */
export function useTopoQueVolta(altura = 76): { estado: EstadoDoTopo; anima: boolean } {
  const [topo, setTopo] = useState<{ estado: EstadoDoTopo; anima: boolean }>({ estado: 'no-lugar', anima: false });
  const antes = useRef({ y: 0, estado: 'no-lugar' as EstadoDoTopo });
  useEffect(() => {
    let quadro = 0;
    const ler = () => {
      quadro = 0;
      const y = window.scrollY;
      const noFim = y >= document.documentElement.scrollHeight - window.innerHeight - 1;
      const novo = estadoDoTopo(antes.current, y, altura, noFim, !!document.querySelector(EM_USO));
      // o sentido conta a partir do último ponto em que mudou (ou de um tremido)
      if (Math.abs(y - antes.current.y) > TREMIDO || novo !== antes.current.estado) antes.current = { y, estado: novo };
      setTopo((t) => (t.estado === novo ? t : { estado: novo, anima: novo === 'voltou' || t.estado === 'voltou' }));
    };
    const rolou = () => (quadro ||= requestAnimationFrame(ler));
    window.addEventListener('scroll', rolou, { passive: true });
    return () => {
      window.removeEventListener('scroll', rolou);
      if (quadro) cancelAnimationFrame(quadro);
    };
  }, [altura]);
  return topo;
}
