import { imagemDaPagina, type Previa } from '../dados/armazenamento';
import { telaFinal, type FilmeNaSequencia } from '../filmes/sequencia';
import { CARD_NAO_CRIADO } from '../filmes/criacaoDosCards';
import { anotacao, soVeAPrevia } from './Filmes';
import './resumoDoEnvio.css';

const prontos = (n: number) => `${n} ${n === 1 ? 'pronto' : 'prontos'}`;
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** O botão do topo da prévia que abre o resumo (V10): quem cria os cards é o PROMeiro. */
export const CRIAR_CARDS = { botao: 'Criar cards', fazendo: 'Criando cards…' };

/** O que vai nascer: os cards de filme e os da semana da Sessão da Tarde. */
const nascem = ({ filmes, semanas }: { filmes: number; semanas: number }) => {
  const partes = [filmes ? plural(filmes, 'card de filme', 'cards de filme') : '', semanas ? `${semanas} da semana da Sessão da Tarde` : ''].filter(Boolean);
  return partes.length ? partes.join(' e ') : 'Nenhum card a criar agora';
};
const feitos = (n: number) => (n ? `${n} já ${n === 1 ? 'criado' : 'criados'}` : 'nenhum criado ainda');

/**
 * O resumo do Enviar (#84, V10): a conta, os cards que vão nascer, quantos já existem, o que fica de fora (os com
 * pergunta, os sem data entre eles; o toque volta ao filme), o resultado em cada filme e o botão do fim, que conta
 * cards (não filmes). A mesma peça na tela final do celular (o último item da faixa) e
 * no balão do botão do topo do computador, que mostra o resumo antes de criar os cards.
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
  const cards = fim.nascem.filmes + fim.nascem.semanas;
  return (
    <section className={`resumo-do-envio ${className}`.trim()} aria-label="O resumo da prévia" aria-current={atual || undefined}>
      <div className="sf-corpo">
        <h2 className="sf-conta">
          {prontos(fim.prontos)} · {fim.pergunta} com pergunta
        </h2>
        <p className="sf-nascem">{nascem(fim.nascem)}</p>
        <p className="sf-trello">{feitos(fim.feitos)}</p>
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
            <h3 className="sf-sub">Os cards</h3>
            <ul className="sf-envio">
              {fim.envio.map((e) => (
                <li key={e.k} data-estado={e.estado}>
                  <span className="sf-titulo">{titulo(e.k)}</span>
                  {e.estado === 'enviando' ? (
                    <span className="sf-estado">criando…</span>
                  ) : e.estado === 'enviado' ? (
                    e.link ? (
                      <a className="sf-estado" href={e.link} target="_blank" rel="noreferrer">
                        criado
                      </a>
                    ) : (
                      <span className="sf-estado">criado</span>
                    )
                  ) : (
                    <span className="sf-estado" title={e.erro}>
                      {CARD_NAO_CRIADO}
                    </span>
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
              Os com pergunta{semData ? `, ${semData === 1 ? 'o sem data' : `os ${semData} sem data`} entre eles,` : ''} ficam para a próxima vez que criar os cards.
            </p>
          )
        )}
        <button className="botao primario" disabled={!!soVeAPrevia() || !ligado || !fim.prontos || indo} title={soVeAPrevia()} onClick={() => void enviar()}>
          {indo ? CRIAR_CARDS.fazendo : cards ? `Criar ${plural(cards, 'card', 'cards')}` : CRIAR_CARDS.botao}
        </button>
      </div>
    </section>
  );
}
