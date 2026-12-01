import { useEffect, useRef } from 'react';
import { ouvirMudancas, type Interesse } from '../dados/eventos';

/* As telas ao vivo (#344): o gancho único com que cada dado da tela se relê quando o servidor avisa que mudou o que ele
   mostra (o evento "mudou", servidor/mudancas.mjs), venha a mudança do Trello, de outra pessoa ou do Padeiro. A tela não
   pisca: relê por cima do que está à vista, sem fechar o card aberto nem mexer na rolagem. */

/** A rajada de avisos (a Produção e o evento dela, a leitura do card logo depois) vira uma releitura só. */
export const JUNTAR_MS = 150;

/** O aviso para as telas relerem as Produções (o desfazer do apagar devolveu, ou o apagar foi recusado). */
export const PRODUCOES_MUDARAM = 'promeiro:producoes-mudaram';

/**
 * Relê (`reler`) quando muda o que o dado mostra (`interesse`) e quando a conexão volta. Com a aba escondida, a
 * releitura espera a aba voltar à vista (uma só). O `interesse` vale pelo conteúdo: o mesmo id não reabre a escuta.
 */
export function useAoMudar(interesse: Interesse | null, reler: () => void) {
  const relerAgora = useRef(reler);
  relerAgora.current = reler;
  const chave = interesse ? JSON.stringify(interesse) : '';
  useEffect(() => {
    if (!chave) return;
    const quer = JSON.parse(chave) as Interesse;
    let prazo: ReturnType<typeof setTimeout> | undefined;
    let pendente = false;
    const agora = () => {
      if (document.visibilityState === 'hidden') {
        pendente = true;
        return;
      }
      pendente = false;
      relerAgora.current();
    };
    const pedir = () => {
      clearTimeout(prazo);
      prazo = setTimeout(agora, JUNTAR_MS);
    };
    const voltou = () => pendente && document.visibilityState === 'visible' && pedir();
    const parar = ouvirMudancas(quer, pedir);
    const local = () => quer.producoes && pedir();
    window.addEventListener(PRODUCOES_MUDARAM, local);
    document.addEventListener('visibilitychange', voltou);
    return () => {
      parar();
      clearTimeout(prazo);
      window.removeEventListener(PRODUCOES_MUDARAM, local);
      document.removeEventListener('visibilitychange', voltou);
    };
  }, [chave]);
}
