import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { afastarPinos } from '../modelo/afastarPinos';
import { comoDuracao, type TempoDaChamada } from '../modelo/tempoDaChamada';
import { TextoDaBolinha } from './TextoDaBolinha';
import './reguaDoTempo.css';

/* A régua do tempo (#460, peça nova aprovada no protótipo): a chamada medida contra a duração da claquete. Cada fala (a
   locução e a sonora) é um pedaço da trilha, no tamanho dos segundos dela; a linha da duração marca onde a chamada fecha,
   e o que passa dela fica marcado. As artes viram pinos numerados (os números da lista das artes) e os TCs, pinos do
   relógio. O clique na fala leva ao trecho. O número (`TempoEmNumero`) é o mesmo no rodapé, no cartão e na régua. */

/** A duração da claquete: a escolhida ou o palpite do texto ("FECHAR COM 30''"), que leva o "?". */
export interface DuracaoDaChamada {
  seg: number;
  palpite: boolean;
}

/** O tempo num número só (D1a): "29'' de 30''", com o "?" na duração em palpite; sem duração, só o tempo. */
export function TempoEmNumero({ segundos, duracao }: { segundos: number; duracao: DuracaoDaChamada | null }) {
  return (
    <span className="tempo-em-numero" data-passou={(duracao && segundos > duracao.seg) || undefined}>
      <b>{comoDuracao(segundos)}</b>
      {duracao && (
        <>
          {' '}de {comoDuracao(duracao.seg)}
          {duracao.palpite && (
            <i className="tempo-palpite" title="Duração em palpite: confirme na claquete">
              ?
            </i>
          )}
        </>
      )}
    </span>
  );
}

/** O passo das marcas embaixo da trilha: de 10 em 10 na chamada curta, mais largo na longa. */
const passoDasMarcas = (escala: number) => (escala <= 50 ? 10 : escala <= 110 ? 20 : 30);

/** A distância, em fração da trilha, em que o pino (17 px) alcança o rótulo (uns 20 px) numa trilha de 260 px. */
const PINO_JUNTO_DO_LIMITE = 0.08;

/**
 * A trilha das falas contra a duração.
 * @param tempo a medida do texto (`tempoDaChamada`)
 * @param ir leva a folha ao trecho da fala (o índice do parágrafo no documento)
 */
export function ReguaDoTempo({ tempo, duracao, ir }: { tempo: TempoDaChamada; duracao: DuracaoDaChamada | null; ir: (trecho: number) => void }) {
  const alvo = duracao?.seg ?? null;
  const passou = alvo !== null && tempo.segundos > alvo;
  const escala = Math.max(tempo.total, alvo ?? 0, 1) * 1.08;
  const pct = (x: number) => `${((x / escala) * 100).toFixed(2)}%`;
  const passo = passoDasMarcas(escala);
  const marcas: number[] = [];
  for (let m = 0; m <= escala; m += passo) marcas.push(m);
  // o pino de arte junto do limite cobriria o rótulo da duração: aí o rótulo sobe uma linha
  const artes = tempo.pinos.filter((p) => p.tipo === 'arte');
  // pelo lugar em que ele fica depois de afastado dos vizinhos, numa trilha de 260 px
  const lugares = afastarPinos(artes.map((p) => p.t / escala), artes.map(() => 17 / 260), 1);
  const pinoNoLimite = alvo !== null && lugares.some((x) => Math.abs(x - alvo / escala) < PINO_JUNTO_DO_LIMITE);
  return (
    <div className="regua-do-tempo" data-passou={passou || undefined} data-pino-no-limite={pinoNoLimite || undefined}>
      <Pinos>
        {artes.map((p, i) => (
            <span key={`a${i}`} className="regua-pino arte" style={{ left: pct(p.t) }} title={`Arte ${p.n ?? ''}: ${p.titulo}`}>
              <TextoDaBolinha texto={p.n ?? ''} />
            </span>
          ))}
      </Pinos>
      <div className="regua-trilho">
        {tempo.falas.map((f) => (
          <button
            key={`${f.edicao ? 'e' : 'f'}${f.trecho}`}
            type="button"
            className={`regua-fala${f.sonora ? ' sonora' : ''}${f.edicao ? ' edicao' : ''}${alvo !== null && f.ini + f.seg > alvo + 0.01 ? ' passou' : ''}`}
            style={{ left: pct(f.ini), width: `calc(${pct(f.seg)} - 2px)` }}
            title={`${comoDuracao(Math.round(f.seg))} · ${f.texto.slice(0, 80)}`}
            aria-label={`Ir à ${f.edicao ? 'imagem da edição' : f.sonora ? 'sonora' : 'locução'} de ${comoDuracao(Math.round(f.seg))}: ${f.texto.slice(0, 60)}`}
            onClick={() => ir(f.trecho)}
          />
        ))}
        {alvo !== null && (
          <span className="regua-alvo" style={{ left: pct(alvo) }} title={`A chamada fecha com ${comoDuracao(alvo)}`}>
            <span>{comoDuracao(alvo)}</span>
          </span>
        )}
      </div>
      {/* os TCs e a escala logo embaixo da trilha que medem */}
      <div className="regua-pe" data-com-tc={tempo.pinos.some((p) => p.tipo === 'tc') || undefined}>
        <Pinos baixo>
          {tempo.pinos
            .filter((p) => p.tipo === 'tc')
            .map((p, i) => (
              <span key={`t${i}`} className="regua-pino tc" style={{ left: pct(p.t) }} title={p.titulo}>
                <PinoDoTimecode />
              </span>
            ))}
        </Pinos>
        <div className="regua-marcas" aria-hidden="true">
          {marcas.map((m) => (
            <span key={m} style={{ left: pct(m) }}>
              {comoDuracao(m)}
            </span>
          ))}
        </div>
      </div>
      <p className="regua-partes">
        <span>
          <i className="regua-cor" aria-hidden="true" /> locução {comoDuracao(tempo.locucao)}
        </span>
        <span>
          <i className="regua-cor sonora" aria-hidden="true" /> sonoras {comoDuracao(tempo.sonoras)}
        </span>
        {/* P30 (teste de uso, 19/12/2026): a imagem da edição que passa do áudio ao lado dela */}
        {tempo.edicao > 0 && (
          <span>
            <i className="regua-cor edicao" aria-hidden="true" /> edição {comoDuracao(tempo.edicao)}
          </span>
        )}
      </p>
    </div>
  );
}

/** A fileira dos pinos: os que cairiam um em cima do outro se afastam (`translate`; o `left` segue sendo o do tempo). */
function Pinos({ baixo = false, children }: { baixo?: boolean; children: ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null);
  const afastar = () => {
    const c = caixa.current;
    if (!c || !c.clientWidth) return;
    const pinos = [...c.children] as HTMLElement[];
    // o lugar pelo tempo (o `style.left` em %), não o medido: no meio da transição o medido ainda é o de antes
    const larguras = pinos.map((p) => p.offsetWidth);
    const centros = pinos.map((p, i) => (parseFloat(p.style.left) / 100) * c.clientWidth + parseFloat(getComputedStyle(p).marginLeft) + larguras[i] / 2);
    afastarPinos(centros, larguras, c.clientWidth).forEach((x, i) => (pinos[i].style.translate = `${(x - centros[i]).toFixed(2)}px 0`));
  };
  useLayoutEffect(afastar);
  useLayoutEffect(() => {
    if (!caixa.current || typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(afastar);
    o.observe(caixa.current);
    return () => o.disconnect();
  }, []);
  return (
    <div ref={caixa} className={`regua-pinos${baixo ? ' baixo' : ''}`} aria-hidden="true">
      {children}
    </div>
  );
}

/** O pino do TC: o anel e o timecode num desenho só, com o mesmo centro (o traço do ícone `timecode`, reduzido; o
    relógio é só do Tempo, 19/12); separados, cada um caía num pixel diferente. */
function PinoDoTimecode() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="9" cy="9" r="8.25" className="regua-pino-anel" strokeWidth="1.5" />
      <g transform="translate(4 4) scale(0.41667)" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 6.5h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z M7 10v4 M10 10v4 M12 11h.01 M12 13h.01 M14 10v4 M17 10v4" />
      </g>
    </svg>
  );
}
