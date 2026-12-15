import type { CSSProperties } from 'react';
import { Icone } from './icones';

/**
 * O card do pôster que ficou sem filme na leitura (uma variação do card do filme, `cartao-filme`), na coluna do PDF: a
 * sessão da coluna em cima (ou "sem sessão" quando não se sabe; na fileira de baixo, a data), o pôster na largura do
 * card, "sem título" e a data. O clique (ou Enter) abre o "Acrescentar filme" com a sessão e a data já preenchidas.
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
      {!baixo && <span className="cf-sessao">{sessao || 'sem sessão'}</span>}
      <span className="cf-capa">
        <img className="cf-poster" src={poster} alt="" />
      </span>
      <span className="cf-nota">sem título</span>
      <span className="cf-linha">{data && <span>{data}</span>}</span>
      {abrir && (
        <span className="cf-corrigir" aria-hidden="true">
          <Icone nome="lapis" tam={13} />
        </span>
      )}
    </div>
  );
}
