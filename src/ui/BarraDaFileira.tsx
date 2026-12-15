import type { Lado } from '../filmes/fileiraDaVez';

/**
 * A barra da fileira (a prévia de filmes no computador e no tablet): presa ao pé da tela, com "‹ Anterior", a fileira
 * da vez ("Página 2 · em cima", "fileira 3/9") e "Próxima ›", que na última fileira vira "Resumo ›". Os três têm largura
 * fixa: trocar de fileira não move os botões, e dá para passar todas as fileiras clicando sempre no mesmo ponto. A página com erro de leitura é uma parada
 * da barra, com o rótulo dela.
 */
export function BarraDaFileira({
  pagina,
  lado,
  k,
  total,
  anterior,
  proxima,
  resumo,
  erro,
}: {
  /** a página como a tela a chama (a de dentro do PDF) */
  pagina: number;
  lado: Lado;
  /** a posição da fileira da vez (0 é a primeira); -1 fora das fileiras com card */
  k: number;
  total: number;
  /** sem a anterior, o botão fica desligado */
  anterior?: () => void;
  proxima: () => void;
  /** a última fileira: o próximo passo é o resumo */
  resumo: boolean;
  /** a página que a leitura não leu: o rótulo diz "com erro de leitura" no lugar da fileira */
  erro?: boolean;
}) {
  return (
    <nav className="barra-da-fileira" aria-label="As fileiras da prévia">
      <button type="button" className="seta" onClick={anterior} disabled={!anterior} title="Fileira anterior">
        ‹ Anterior
      </button>
      <span className="barra-da-fileira-rotulo" aria-live="polite">
        Página {pagina} · {erro ? 'com erro de leitura' : lado === 'cima' ? 'em cima' : 'embaixo'}
        {/* a página com erro não tem fileira: o contador não diz "fileira 4/4" numa página sem cards */}
        <small>{erro ? 'sem fileira' : `fileira ${k >= 0 ? k + 1 : '–'}/${total}`}</small>
      </span>
      <button type="button" className="seta" onClick={proxima} title={resumo ? 'O resumo antes de criar os cards' : 'Próxima fileira'}>
        {resumo ? 'Resumo ›' : 'Próxima ›'}
      </button>
    </nav>
  );
}
