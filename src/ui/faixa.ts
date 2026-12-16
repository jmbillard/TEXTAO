import { useSyncExternalStore } from 'react';
import { ehCelular, TELA_DA_CLAQUETE_NO_TOPO, TELA_DA_DECUPAGEM_AO_LADO, TELA_DE_CELULAR, TELA_DE_TABLET, TELA_DEITADA } from './util';

/* A tela de celular (até 600px), acompanhando a largura. A faixa de dois dias da Agenda, que morava aqui, saiu com a
   sanfona da semana (#379). */

const assinarTela = (aviso: () => void) => {
  const m = typeof window !== 'undefined' ? window.matchMedia?.(TELA_DE_CELULAR) : undefined;
  m?.addEventListener('change', aviso);
  return () => m?.removeEventListener('change', aviso);
};

/** A tela é de celular, acompanhando a largura (girar o aparelho pode trocar). */
export const useTelaDeCelular = () => useSyncExternalStore(assinarTela, ehCelular, () => false);

const assinarDeitada = (aviso: () => void) => {
  const m = typeof window !== 'undefined' ? window.matchMedia?.(TELA_DEITADA) : undefined;
  m?.addEventListener('change', aviso);
  return () => m?.removeEventListener('change', aviso);
};
const ehDeitada = () => typeof window !== 'undefined' && !!window.matchMedia?.(TELA_DEITADA).matches;
/** #459: a tela deitada (larga e baixa, o celular girado), acompanhando o tamanho. */
export const useTelaDeitada = () => useSyncExternalStore(assinarDeitada, ehDeitada, () => false);

const assinarTablet = (aviso: () => void) => {
  const m = typeof window !== 'undefined' ? window.matchMedia?.(TELA_DE_TABLET) : undefined;
  m?.addEventListener('change', aviso);
  return () => m?.removeEventListener('change', aviso);
};
const ehTablet = () => typeof window !== 'undefined' && !!window.matchMedia?.(TELA_DE_TABLET).matches;
/** #459: a largura do tablet (de 601 a 1100px, também a janela estreita do computador), acompanhando o tamanho. */
export const useTelaDeTablet = () => useSyncExternalStore(assinarTablet, ehTablet, () => false);

/** A consulta de mídia como hook: muda quando a tela entra ou sai da faixa. */
function faixa(consulta: string) {
  const assinar = (aviso: () => void) => {
    const m = typeof window !== 'undefined' ? window.matchMedia?.(consulta) : undefined;
    m?.addEventListener('change', aviso);
    return () => m?.removeEventListener('change', aviso);
  };
  const agora = () => typeof window !== 'undefined' && !!window.matchMedia?.(consulta).matches;
  return () => useSyncExternalStore(assinar, agora, () => false);
}
/** #460: a Decupagem cabe ao lado da folha (de 1000px para cima). */
export const useDecupagemAoLado = faixa(TELA_DA_DECUPAGEM_AO_LADO);
/** #460: com a Decupagem ao lado, a claquete fica em cima da folha e da lista (de 1000 a 1180px). */
export const useClaqueteNoTopo = faixa(TELA_DA_CLAQUETE_NO_TOPO);
