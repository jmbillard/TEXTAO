import { useEffect, useRef } from 'react';
import { ouvirMudancas, type Interesse } from '../dados/eventos';

/* As telas ao vivo (#344): o gancho único com que cada dado da tela se relê quando o servidor avisa que mudou o que ele
   mostra (o evento "mudou", servidor/mudancas.mjs), venha a mudança do Trello, de outra pessoa ou do Padeiro. A tela não
   pisca: relê por cima do que está à vista, sem fechar o card aberto nem mexer na rolagem. */

/** A rajada de avisos (a Produção e o evento dela, a leitura do card logo depois) vira uma releitura só. */
export const JUNTAR_MS = 150;
/** A leitura que não respondeu neste tempo deixa de segurar a próxima. */
const LEITURA_PRESA_MS = 20_000;

/** O aviso para as telas relerem as Produções (o desfazer do apagar devolveu, ou o apagar foi recusado). */
export const PRODUCOES_MUDARAM = 'promeiro:producoes-mudaram';

/**
 * Lê a cada `cadaMs` com a aba à vista, e de novo quando ela volta à vista ou a rede volta (o computador que acordou).
 * Para o que o aviso ao vivo não cobre; a tela que já usa o `useAoMudar` se relê na volta por ele. Devolve o parar.
 */
export function relerComAAbaAVista(ler: () => void, cadaMs: number): () => void {
  const agora = () => {
    if (document.visibilityState === 'visible') ler();
  };
  const t = setInterval(agora, cadaMs);
  document.addEventListener('visibilitychange', agora);
  window.addEventListener('online', agora);
  return () => {
    clearInterval(t);
    document.removeEventListener('visibilitychange', agora);
    window.removeEventListener('online', agora);
  };
}

/** A lista que não deu para ler (`falhou`) é lida de novo quando a rede volta. */
export function useRelerComARede(falhou: boolean, reler: () => unknown) {
  const relerAgora = useRef(reler);
  relerAgora.current = reler;
  useEffect(() => {
    if (!falhou) return;
    const deNovo = () => void relerAgora.current();
    window.addEventListener('online', deNovo);
    return () => window.removeEventListener('online', deNovo);
  }, [falhou]);
}

export interface OpcoesDoAoMudar {
  aoVoltar?: boolean;
  aoFocar?: boolean;
}

/**
 * Relê (`reler`) quando muda o que o dado mostra (`interesse`) e quando a conexão volta. Com a aba escondida, a
 * releitura espera a aba voltar à vista (uma só). O `interesse` vale pelo conteúdo: o mesmo id não reabre a escuta.
 * Quando `reler` devolve a promessa da leitura, a rajada que chega no meio dela vira uma leitura só, logo depois: numa
 * sequência de mudanças, as leituras não se empilham no servidor, e a última mudança é sempre lida.
 * @param aoVoltar relê também ao voltar à vista sem mudança nenhuma avisada (a tela que se relê a cada minuto)
 * @param aoFocar relê também quando a janela que já estava à vista ganha o foco
 */
export function useAoMudar(interesse: Interesse | null, reler: () => unknown, { aoVoltar = false, aoFocar = false }: OpcoesDoAoMudar = {}) {
  const relerAgora = useRef(reler);
  relerAgora.current = reler;
  const chave = interesse ? JSON.stringify(interesse) : '';
  useEffect(() => {
    if (!chave) return;
    const quer = JSON.parse(chave) as Interesse;
    let prazo: ReturnType<typeof setTimeout> | undefined;
    let pendente = aoVoltar && document.visibilityState === 'hidden';
    let lendo: unknown = null;
    let outra = false;
    let vivo = true;
    const agora = () => {
      if (document.visibilityState === 'hidden') {
        pendente = true;
        return;
      }
      pendente = false;
      if (lendo) {
        outra = true;
        return;
      }
      const leitura = relerAgora.current();
      if (!(leitura instanceof Promise)) return;
      lendo = leitura;
      const acabou = () => {
        if (lendo !== leitura) return;
        lendo = null;
        clearTimeout(limite);
        if (!outra || !vivo) return;
        outra = false;
        agora();
      };
      // a leitura que ficou sem resposta (o notebook que dormiu no meio) não segura as próximas
      const limite = setTimeout(acabou, LEITURA_PRESA_MS);
      leitura.then(acabou, acabou);
    };
    const pedir = (deNovo = false) => {
      // depois de dormir ou de cair a conexão, a leitura de antes pode nunca responder: não espera por ela
      if (deNovo) {
        lendo = null;
        outra = false;
      }
      clearTimeout(prazo);
      prazo = setTimeout(agora, JUNTAR_MS);
    };
    const voltou = () => {
      if (document.visibilityState === 'hidden') pendente ||= aoVoltar;
      else if (pendente) pedir(true);
    };
    const focou = () => pedir();
    const parar = ouvirMudancas(quer, pedir);
    const local = () => quer.producoes && pedir();
    window.addEventListener(PRODUCOES_MUDARAM, local);
    document.addEventListener('visibilitychange', voltou);
    if (aoFocar) window.addEventListener('focus', focou);
    return () => {
      vivo = false;
      parar();
      clearTimeout(prazo);
      window.removeEventListener(PRODUCOES_MUDARAM, local);
      document.removeEventListener('visibilitychange', voltou);
      window.removeEventListener('focus', focou);
    };
  }, [chave, aoVoltar, aoFocar]);
}
