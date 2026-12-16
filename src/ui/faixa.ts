import { useEffect, useState, useSyncExternalStore } from 'react';
import { semMovimento, TELA_DA_DECUPAGEM_AO_LADO, TELA_DA_MARGEM_COM_A_DECUPAGEM, TELA_DE_CELULAR, TELA_DE_TABLET, TELA_DEITADA } from './util';

/* As faixas de largura da tela, acompanhando o tamanho (girar o aparelho, estreitar a janela). A faixa de dois dias da
   Agenda, que morava aqui, saiu com a sanfona da semana (#379). */

const bate = (consulta: string) => typeof window !== 'undefined' && !!window.matchMedia?.(consulta).matches;
/** A consulta de mídia como hook: muda quando a tela entra ou sai da faixa. */
function faixa(consulta: string) {
  const assinar = (aviso: () => void) => {
    const m = typeof window !== 'undefined' ? window.matchMedia?.(consulta) : undefined;
    m?.addEventListener('change', aviso);
    return () => m?.removeEventListener('change', aviso);
  };
  const agora = () => bate(consulta);
  return function useFaixa() {
    return useSyncExternalStore(assinar, agora, () => false);
  };
}

/** A tela é de celular, acompanhando a largura (girar o aparelho pode trocar). */
export const useTelaDeCelular = faixa(TELA_DE_CELULAR);
/** #459: a tela deitada (larga e baixa, o celular girado), acompanhando o tamanho. */
export const useTelaDeitada = faixa(TELA_DEITADA);
/** #459: a largura do tablet (de 601 a 1100px, também a janela estreita do computador), acompanhando o tamanho. */
export const useTelaDeTablet = faixa(TELA_DE_TABLET);
/** A folha de escrita tem espaço para a decupagem ao lado (de 1000px para cima), acompanhando o tamanho. */
export const useDecupagemCabeAoLado = faixa(TELA_DA_DECUPAGEM_AO_LADO);
/** Com a decupagem ao lado, a folha de escrita tem espaço para a margem dos balões também (de 1600px para cima). */
export const useMargemCabeComADecupagem = faixa(TELA_DA_MARGEM_COM_A_DECUPAGEM);

/** Uma duração dos tokens (`--rapido`, `--medio`) em milissegundos. */
function msDoToken(token: string): number {
  const v = typeof document !== 'undefined' ? getComputedStyle(document.documentElement).getPropertyValue(token).trim() : '';
  const n = parseFloat(v);
  if (!Number.isFinite(n)) return 0;
  return v.endsWith('ms') ? n : n * 1000;
}

/**
 * O valor acabou de mudar (a tela passou de uma faixa para a outra): verdadeiro desde a renderização da troca até o fim
 * do `--medio`, para quem sai ter tempo de sair animando. Com o movimento reduzido, nunca (a troca é direta).
 */
export function useAcabouDeMudar(valor: boolean): boolean {
  const [visto, setVisto] = useState(valor);
  const [mudando, setMudando] = useState(false);
  if (visto !== valor) {
    setVisto(valor);
    setMudando(!semMovimento());
  }
  useEffect(() => {
    if (!mudando) return;
    const t = setTimeout(() => setMudando(false), msDoToken('--medio'));
    return () => clearTimeout(t);
  }, [mudando, visto]);
  return mudando;
}
