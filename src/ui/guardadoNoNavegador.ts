import { useState } from 'react';

/**
 * Um valor lembrado neste navegador (o recolhido de um cartão, a posição do divisor). `ler` traduz o guardado e
 * devolve null quando ele não vale; sem o armazenamento do navegador, vale o `inicial`, e a escolha dura até sair da
 * tela.
 */
export function useGuardadoNoNavegador<T>(chave: string, inicial: T, ler: (guardado: string) => T | null, escrever: (v: T) => string = String): [T, (v: T) => void] {
  const [valor, setValor] = useState<T>(() => {
    try {
      const guardado = localStorage.getItem(chave);
      return (guardado === null ? null : ler(guardado)) ?? inicial;
    } catch {
      return inicial;
    }
  });
  const guardar = (v: T) => {
    setValor(v);
    try {
      localStorage.setItem(chave, escrever(v));
    } catch {
      // sem o armazenamento do navegador, a escolha vale até sair da tela
    }
  };
  return [valor, guardar];
}

/** O recolhido de um cartão, lembrado neste navegador (o "aberto" ou o "recolhido"); começa recolhido, salvo com
    `comecaAberto`. */
export function useRecolhidoNoNavegador(chave: string, comecaAberto = false): [boolean, () => void] {
  const [recolhido, guardar] = useGuardadoNoNavegador(chave, !comecaAberto, (g) => g !== 'aberto', (r) => (r ? 'recolhido' : 'aberto'));
  return [recolhido, () => guardar(!recolhido)];
}
