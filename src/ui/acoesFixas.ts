import { useRef, useState } from 'react';

/** As mesmas funções de `acoes`, sempre as do último desenho, num objeto que não muda: quem as recebe com o `memo` não se
    redesenha só porque a tela em volta se redesenhou. São para os eventos, nunca para chamar enquanto a tela desenha. */
export function useAcoesFixas<T extends Record<string, (...args: never[]) => unknown>>(acoes: T): T {
  const agora = useRef(acoes);
  agora.current = acoes;
  const [fixas] = useState(() => Object.fromEntries(Object.keys(acoes).map((k) => [k, (...args: never[]) => agora.current[k](...args)])) as T);
  return fixas;
}
