import { useEffect, useRef, useState } from 'react';
import { lerArtesNoCard, type DicaNoCard } from '../dados/armazenamento';
import { ouvirProducoes } from '../dados/eventos';

/**
 * As dicas de leitura "no card: X" de um roteiro (#487, ADR 0014, regra 2): as artes cujo nome no card é diferente do
 * nome no roteiro, para a revisão e a escrita mostrarem depois da marca. Lidas ao abrir e de novo quando uma Produção
 * muda (o card, o Trello, outra pessoa); só leitura, nada volta ao roteiro.
 */
export function useDicasNoCard(roteiro: string, ligado: boolean): readonly DicaNoCard[] {
  const [dicas, setDicas] = useState<readonly DicaNoCard[]>([]);
  const deAgora = useRef(roteiro);
  deAgora.current = roteiro;
  useEffect(() => {
    setDicas([]);
    if (!ligado || !roteiro) return;
    const ler = () =>
      void lerArtesNoCard(roteiro).then(
        (d) => deAgora.current === roteiro && setDicas((antes) => (JSON.stringify(antes) === JSON.stringify(d) ? antes : d)),
        () => {},
      );
    ler();
    return ouvirProducoes(ler);
  }, [roteiro, ligado]);
  return dicas;
}
