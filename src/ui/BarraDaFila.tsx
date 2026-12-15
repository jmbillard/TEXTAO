import type { Lado } from '../filmes/filas';

/**
 * A barra da fila (a prévia de filmes no computador e no tablet): presa ao pé da tela, com "‹ Anterior", a fila da vez
 * ("Página 2 · em cima", "fila 3/9") e "Próxima ›", que na última fila vira "Resumo ›". Os três têm largura fixa:
 * trocar de fila não move os botões, e dá para passar todas as filas clicando sempre no mesmo ponto. Fora de uma fila
 * com card (a página com erro), o contador fica sem posição.
 */
export function BarraDaFila({
  pagina,
  lado,
  k,
  total,
  anterior,
  proxima,
  resumo,
}: {
  /** a página como a tela a chama (a de dentro do PDF) */
  pagina: number;
  lado: Lado;
  /** a posição da fila da vez (0 é a primeira); -1 fora das filas com card */
  k: number;
  total: number;
  /** sem a anterior, o botão fica desligado */
  anterior?: () => void;
  proxima: () => void;
  /** a última fila: o próximo passo é o resumo */
  resumo: boolean;
}) {
  return (
    <nav className="barra-da-fila" aria-label="As filas da prévia">
      <button type="button" className="seta" onClick={anterior} disabled={!anterior} title="Fila anterior">
        ‹ Anterior
      </button>
      <span className="barra-da-fila-rotulo" aria-live="polite">
        Página {pagina} · {lado === 'cima' ? 'em cima' : 'embaixo'}
        <small>
          fila {k >= 0 ? k + 1 : '–'}/{total}
        </small>
      </span>
      <button type="button" className="seta" onClick={proxima} title={resumo ? 'O resumo antes de criar os cards' : 'Próxima fila'}>
        {resumo ? 'Resumo ›' : 'Próxima ›'}
      </button>
    </nav>
  );
}
