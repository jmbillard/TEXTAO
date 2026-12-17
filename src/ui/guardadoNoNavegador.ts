import { useState } from 'react';

/**
 * Um valor lembrado neste navegador (o recolhido de um cartão, a posição do divisor). `ler` traduz o guardado e
 * devolve null quando ele não vale; sem o armazenamento do navegador, vale o `inicial`, e a escolha dura até sair da
 * tela. `antiga`: a chave de antes de um nome novo, lida quando a nova ainda não tem nada (grava-se só na nova).
 */
export function useGuardadoNoNavegador<T>(chave: string, inicial: T, ler: (guardado: string) => T | null, escrever: (v: T) => string = String, antiga?: string): [T, (v: T) => void] {
  const [valor, setValor] = useState<T>(() => {
    try {
      const guardado = localStorage.getItem(chave) ?? (antiga ? localStorage.getItem(antiga) : null);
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
    `comecaAberto`. `antiga`: a chave de antes de um nome novo (veja `useGuardadoNoNavegador`). */
export function useRecolhidoNoNavegador(chave: string, comecaAberto = false, antiga?: string): [boolean, () => void] {
  const [recolhido, guardar] = useGuardadoNoNavegador(chave, !comecaAberto, (g) => g !== 'aberto', (r) => (r ? 'recolhido' : 'aberto'), antiga);
  return [recolhido, () => guardar(!recolhido)];
}
