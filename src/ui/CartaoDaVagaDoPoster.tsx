import type { CSSProperties } from 'react';
import { Icone } from './icones';

/**
 * O card do pôster que ficou sem filme na leitura (uma variação do card do filme, `cartao-filme`): no lugar do pôster,
 * com a miniatura dele, "sem título" e a data da coluna (em cima, a sessão da coluna, ou "sem sessão" quando não se sabe). O clique (ou
 * Enter) abre o "Acrescentar filme" com a sessão e a data já preenchidas.
 */
export function CartaoDaVagaDoPoster({
  numero,
  poster,
  data,
  sessao,
  baixo,
  destaque,
  style,
  abrir,
  onMouseEnter,
  onMouseLeave,
}: {
  /** o número do pôster na página (o da caixa dele) */
  numero: number;
  poster: string;
  /** "DD/MM", ou vazio quando o cabeçalho não tem data */
  data: string;
  sessao?: string;
  /** na fileira de baixo (a Sessão da Tarde) */
  baixo?: boolean;
  destaque?: boolean;
  style?: CSSProperties;
  /** sem ele (quem só vê a prévia), o card não abre nada */
  abrir?: (cartao: HTMLElement) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}) {
  return (
    <div
      className={`cartao-filme vaga-do-poster atencao${baixo ? ' baixo' : ''}${destaque ? ' destaque' : ''}`}
      style={style}
      role={abrir ? 'button' : undefined}
      tabIndex={abrir ? 0 : undefined}
      aria-label={`Acrescentar o filme do pôster ${numero}`}
      onClick={abrir ? (e) => abrir(e.currentTarget) : undefined}
      onKeyDown={
        abrir
          ? (e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              abrir(e.currentTarget);
            }
          : undefined
      }
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <img className="cf-poster" src={poster} alt="" />
      <div className="cf-corpo">
        {!baixo && <span className="cf-sessao">{sessao || 'sem sessão'}</span>}
        <span className="cf-nota">sem título</span>
        <span className="cf-linha">{data && <span>{data}</span>}</span>
      </div>
      {abrir && (
        <span className="cf-corrigir" aria-hidden="true">
          <Icone nome="lapis" tam={13} />
        </span>
      )}
    </div>
  );
}
