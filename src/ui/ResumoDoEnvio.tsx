import { imagemDaPagina, type Previa } from '../dados/armazenamento';
import { telaFinal, type FilmeNaSequencia } from '../filmes/sequencia';
import { anotacao, soVeAPrevia } from './Filmes';
import { LogoDoTrello } from './icones';
import './resumoDoEnvio.css';

const prontos = (n: number) => `${n} ${n === 1 ? 'pronto' : 'prontos'}`;
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** O que o Enviar manda ao Trello (V10): os cards de filme e o card da semana da Sessão da Tarde (que nasce, ou ganha
    os filmes novos quando a semana já tem card). */
export function vaiParaOTrello({ filmes, semanas }: { filmes: number; semanas: number }) {
  const deFilme = filmes ? plural(filmes, 'card de filme', 'cards de filme') : '';
  const daTarde = semanas ? `o card da semana da Sessão da Tarde${semanas > 1 ? ` (${semanas} semanas)` : ''}` : '';
  if (!deFilme && !daTarde) return 'Nada vai para o Trello agora';
  return `Vão para o Trello: ${[deFilme, daTarde].filter(Boolean).join(' e ')}`;
}

/**
 * O resumo do Enviar (#84, V10): a conta, o que vai para o Trello, o que fica de fora (os com pergunta, os sem data
 * entre eles; o toque volta ao filme), o resultado do envio em cada filme e o Enviar embaixo. A mesma peça na tela final
 * do celular (o último item da faixa) e no balão do Enviar do computador, que mostra o resumo antes de criar os cards.
 */
export function ResumoDoEnvio({
  previaId,
  seq,
  atual,
  envio,
  enviar,
  mandando,
  voltar,
  className = '',
}: {
  previaId: string;
  seq: FilmeNaSequencia[];
  /** o resumo está à vista (a tela final do celular) */
  atual?: boolean;
  envio: Previa['envio'];
  enviar: () => Promise<void>;
  mandando: boolean;
  voltar: (k: number) => void;
  className?: string;
}) {
  const fim = telaFinal(seq);
  const ligado = envio?.ligado !== false;
  const indo = mandando || fim.envio.some((e) => e.estado === 'enviando');
  const titulo = (k: number) => seq[k].filme.titulo || 'sem título';
  const semData = fim.pendencias.filter((k) => seq[k].filme.conferencia?.pergunta === 'sem-data').length;
  return (
    <section className={`resumo-do-envio ${className}`.trim()} aria-label="O resumo da prévia" aria-current={atual || undefined}>
      <div className="sf-corpo">
        <h2 className="sf-conta">
          {prontos(fim.prontos)} · {fim.pergunta} com pergunta
        </h2>
        <p className="sf-nascem">{vaiParaOTrello(fim.nascem)}</p>
        <p className="sf-trello">
          <LogoDoTrello tam={15} />
          {fim.trello ? `${fim.trello} já no Trello` : 'nenhum no Trello ainda'}
        </p>
        {fim.pendencias.length > 0 && (
          <>
            <h3 className="sf-sub">Ficam de fora</h3>
            <ul className="sf-pendencias">
              {fim.pendencias.map((k) => {
                const f = seq[k].filme;
                return (
                  <li key={k}>
                    <button type="button" onClick={() => voltar(k)} aria-label={`${titulo(k)}: ${anotacao(f) ?? 'pede atenção'}`}>
                      {f.poster !== null ? <img src={imagemDaPagina(previaId, seq[k].numero, f.poster + 1)} alt="" /> : <span className="sem" />}
                      <span className="sf-titulo">{titulo(k)}</span>
                      <span className="sf-nota">{anotacao(f)}</span>
                      <span className="sf-ir" aria-hidden="true">
                        ›
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {fim.envio.length > 0 && (
          <>
            <h3 className="sf-sub">O envio</h3>
            <ul className="sf-envio">
              {fim.envio.map((e) => (
                <li key={e.k} data-estado={e.estado}>
                  <span className="sf-titulo">{titulo(e.k)}</span>
                  {e.estado === 'enviando' ? (
                    <span className="sf-estado">enviando…</span>
                  ) : e.estado === 'enviado' ? (
                    e.link ? (
                      <a className="sf-estado" href={e.link} target="_blank" rel="noreferrer">
                        enviado
                      </a>
                    ) : (
                      <span className="sf-estado">enviado</span>
                    )
                  ) : (
                    <span className="sf-estado">não foi: {e.erro || 'erro sem motivo'}</span>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="sf-enviar">
        {!ligado ? (
          <p className="sf-dica">O envio está desligado: falta {envio?.faltando.join(', ')}</p>
        ) : (
          fim.pergunta > 0 && (
            <p className="sf-dica">
              Os com pergunta{semData ? `, ${semData === 1 ? 'o sem data' : `os ${semData} sem data`} entre eles,` : ''} ficam para o próximo envio.
            </p>
          )
        )}
        <button className="botao primario" disabled={!!soVeAPrevia() || !ligado || !fim.prontos || indo} title={soVeAPrevia()} onClick={() => void enviar()}>
          <LogoDoTrello tam={17} />
          {indo ? 'Mandando…' : fim.prontos ? `Enviar ${prontos(fim.prontos)}` : 'Enviar'}
        </button>
      </div>
    </section>
  );
}
