/* As peças da folha de escrita (Jean, 19/12/2026: "Trazer a Dock pra web"), as mesmas do app de mesa, filhas da
   `TelaDeEscrita` (#612): dentro da folha, a Decupagem em cima (os trechos na meta do roteiro), o comentário preso num
   ponto da folha (no servidor) e o expandir; por cima dela, a barra da seleção com os favoritos, o buscar e
   substituir e as teclas da folha. Todas leem a folha aberta do `ContextoDaFolha`. */
import { createPortal } from 'react-dom';
import { BarraDaSelecao } from './BarraDaSelecao';
import { BuscarNaFolha } from './BuscarNaFolha';
import { TeclasDaFolha } from './TeclasDaFolha';
import { ExpandirAFolha } from './ExpandirAFolha';
import { ComentarioNaFolha } from './ComentarioNaFolha';
import { DecupagemDoZero } from './DecupagemDoZero';
import { useFolha } from './folhaAberta';

/** A Decupagem do zero, no começo da folha (antes do título). */
export function DecupagemNaFolha() {
  const { roteiro } = useFolha();
  return <DecupagemDoZero key={roteiro} />;
}

/** No fim da folha: os comentários presos nela e o expandir, no canto. */
export function PecasNoFimDaFolha() {
  return (
    <>
      <ComentarioNaFolha />
      <ExpandirAFolha />
    </>
  );
}

/** Por cima da folha: a barra da seleção, o buscar e as teclas. Moram no corpo da página: o modo Folha esconde o resto
    da tela da escrita, e a barra fica à vista também nele. */
export function PecasPorCimaDaFolha() {
  return createPortal(
    <>
      <BarraDaSelecao />
      <BuscarNaFolha />
      <TeclasDaFolha />
    </>,
    document.body,
  );
}
