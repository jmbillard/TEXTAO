/* Os trechos da Decupagem na meta do roteiro (#617). Com a meta liberada para mudar, cada mudança grava na hora. Antes
   disso (a sala que ainda não chegou), a mudança fica na fila e a lista mostra os guardados com a fila por cima; quando
   a sala chega, a fila passa pelos trechos que vieram dela e o resultado grava uma vez. Cada mudança acha o trecho pelo
   id: o marcado aqui entra junto com os que outra pessoa já tinha guardado. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Meta, TrechoDaDecupagem } from '../../modelo/tipos';

/** Uma mudança na lista: marcar, apagar, trocar a nota ou o aproveitar. */
export type MudancaDosTrechos = (trechos: readonly TrechoDaDecupagem[]) => TrechoDaDecupagem[];

const SEM_TRECHOS: readonly TrechoDaDecupagem[] = [];

export function useTrechosDaDecupagem(guardados: readonly TrechoDaDecupagem[] | undefined, mudarMeta: ((parte: Partial<Meta>) => void) | undefined) {
  const [naFila, setNaFila] = useState<readonly MudancaDosTrechos[]>([]);
  const base = guardados ?? SEM_TRECHOS;
  const trechos = useMemo(() => naFila.reduce<readonly TrechoDaDecupagem[]>((ts, m) => m(ts), base), [base, naFila]);
  // a lista de agora, também entre duas mudanças seguidas antes de a tela redesenhar
  const agora = useRef(trechos);
  agora.current = trechos;
  useEffect(() => {
    if (!mudarMeta || !naFila.length) return;
    mudarMeta({ decupagem: [...agora.current] });
    setNaFila([]);
  }, [mudarMeta, naFila]);
  const mudar = useCallback(
    (m: MudancaDosTrechos) => {
      if (!mudarMeta) return setNaFila((f) => [...f, m]);
      agora.current = m(agora.current);
      mudarMeta({ decupagem: [...agora.current] });
    },
    [mudarMeta],
  );
  return { trechos, mudar };
}
