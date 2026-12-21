/* Os trechos da Decupagem na meta do roteiro (#617, #621). Com o `mudarTrechos` (a sala liberada, ou a edição pela Pauta
   para quem escreve no roteiro), cada mudança grava na hora. Antes disso (a sala que ainda não chegou), a mudança fica na
   fila e a lista mostra os guardados com a fila por cima; quando a sala chega, cada mudança da fila grava sobre os trechos
   que vieram dela. Cada mudança acha o trecho pelo id: o marcado aqui entra junto com os que outra pessoa já tinha
   guardado. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { TrechoDaDecupagem } from '../../modelo/tipos';
import { mudarOsTrechos, type MudancaNosTrechos } from '../../modelo/trechosDaDecupagem';

const SEM_TRECHOS: readonly TrechoDaDecupagem[] = [];

export function useTrechosDaDecupagem(guardados: readonly TrechoDaDecupagem[] | undefined, mudarTrechos: ((m: MudancaNosTrechos) => void) | undefined) {
  const [naFila, setNaFila] = useState<readonly MudancaNosTrechos[]>([]);
  const base = guardados ?? SEM_TRECHOS;
  const trechos = useMemo(() => naFila.reduce<readonly TrechoDaDecupagem[]>(mudarOsTrechos, base), [base, naFila]);
  useEffect(() => {
    if (!mudarTrechos || !naFila.length) return;
    naFila.forEach(mudarTrechos);
    setNaFila([]);
  }, [mudarTrechos, naFila]);
  const mudar = useCallback((m: MudancaNosTrechos) => (mudarTrechos ? mudarTrechos(m) : setNaFila((f) => [...f, m])), [mudarTrechos]);
  return { trechos, mudar };
}
