import { imagemDaPagina, type Previa } from '../dados/armazenamento';
import { telaFinal, type FilmeNaSequencia } from '../filmes/sequencia';
import { CARD_NAO_CRIADO } from '../filmes/criacaoDosCards';
import { anotacao, soVeAPrevia } from './Filmes';
import './resumoDoEnvio.css';

const prontos = (n: number) => `${n} ${n === 1 ? 'pronto' : 'prontos'}`;
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Os textos do Enviar e do resumo dele: o botão do topo, o título do balão, a conta dos cards e o que fica de fora. */
export interface RotulosDoEnvio {
  botao: string;
  fazendo: string;
  titulo: string;
  /** o que vai nascer: os cards de filme e os da semana da Sessão da Tarde */
  nascem: (n: { filmes: number; semanas: number }) => string;
  /** quantos já têm card */
  feitos: (n: number) => string;
  /** o botão do fim, que conta cards (não filmes) */
  fazer: (cards: number) => string;
  /** quando fica para depois o que tem pergunta */
  depois: string;
  /** a seção do resultado, com o estado de cada filme */
  secao: string;
  indo: string;
  feito: string;
}

/** A prévia de filmes: quem cria os cards é o PROMeiro (V10). Conta cards: os de filme e os da semana da Sessão da Tarde. */
export const CRIAR_CARDS: RotulosDoEnvio = {
  botao: 'Criar cards',
  fazendo: 'Criando cards…',
  titulo: 'Criar cards',
  nascem: ({ filmes, semanas }) => {
    const partes = [filmes ? plural(filmes, 'card de filme', 'cards de filme') : '', semanas ? `${semanas} da semana da Sessão da Tarde` : ''].filter(Boolean);
    return partes.length ? partes.join(' e ') : 'Nenhum card a criar agora';
  },
  feitos: (n) => (n ? `${n} já ${n === 1 ? 'criado' : 'criados'}` : 'nenhum criado ainda'),
  fazer: (cards) => (cards ? `Criar ${plural(cards, 'card', 'cards')}` : 'Criar cards'),
  depois: 'para a próxima vez que criar os cards',
  secao: 'Os cards',
  indo: 'criando…',
  feito: 'criado',
};

/**
 * O resumo do Enviar (#84, V10): a conta, os cards que vão nascer, quantos já existem, o que fica de fora (os com
 * pergunta, os sem data entre eles; o toque volta ao filme), o resultado em cada filme e o botão do fim. Os textos vêm
 * em `rotulos` (a prévia de filmes usa `CRIAR_CARDS`). A mesma peça na tela final do celular (o último item da faixa) e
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
  rotulos,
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
  rotulos: RotulosDoEnvio;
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
        <p className="sf-nascem">{rotulos.nascem(fim.nascem)}</p>
        <p className="sf-trello">{rotulos.feitos(fim.feitos)}</p>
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
            <h3 className="sf-sub">{rotulos.secao}</h3>
            <ul className="sf-envio">
              {fim.envio.map((e) => (
                <li key={e.k} data-estado={e.estado}>
                  <span className="sf-titulo">{titulo(e.k)}</span>
                  {e.estado === 'enviando' ? (
                    <span className="sf-estado">{rotulos.indo}</span>
                  ) : e.estado === 'enviado' ? (
                    e.link ? (
                      <a className="sf-estado" href={e.link} target="_blank" rel="noreferrer">
                        {rotulos.feito}
                      </a>
                    ) : (
                      <span className="sf-estado">{rotulos.feito}</span>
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
              Os com pergunta{semData ? `, ${semData === 1 ? 'o sem data' : `os ${semData} sem data`} entre eles,` : ''} ficam {rotulos.depois}.
            </p>
          )
        )}
        <button className="botao primario" disabled={!!soVeAPrevia() || !ligado || !fim.prontos || indo} title={soVeAPrevia()} onClick={() => void enviar()}>
          {indo ? rotulos.fazendo : rotulos.fazer(cards)}
        </button>
      </div>
    </section>
  );
}
