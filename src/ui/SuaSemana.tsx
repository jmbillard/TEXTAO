import { DIAS_CURTOS } from '../modelo/escalaDaArte';
import type { DiaNaEscala } from '../modelo/minhaEscala';
import { Dobra } from './ArtesQueRecolhem';
import { Icone } from './icones';

/* A Sua semana (#561): os 7 dias da escala da pessoa, a partir de hoje, que abrem pela data do título do Hoje. No lugar
   do bloco Minha escala na vista do designer. O CSS mora em hoje.css. */

/** A hora sem o "h" das horas cheias: "14", "7h30". */
const hora = (h: string) => {
  const [hh, mm] = h.split(':');
  return mm && mm !== '00' ? `${Number(hh)}h${mm}` : String(Number(hh));
};

/** O dia em poucas letras: as horas do turno ("14–23", ou "14h–23h" com `h`), o nome do turno sem as horas, a folga, o
    motivo da ausência; o dia sem escala fica vazio. */
export function turnoDoDia(d: DiaNaEscala, h = ''): string {
  if (d.estado === 'trabalha') return d.inicio && d.fim ? `${hora(d.inicio)}${h}–${hora(d.fim)}${h}` : d.turno;
  if (d.estado === 'folga') return 'folga';
  if (d.estado === 'ausente') return d.motivo || 'ausente';
  return '';
}

/** A data do título, que abre a Sua semana: a data, o turno de hoje e a setinha, num texto-botão. */
export function DataDaSuaSemana({ data, dia, aberta, alternar }: { data: string; dia: DiaNaEscala | null; aberta: boolean; alternar: () => void }) {
  const turno = dia ? turnoDoDia(dia, 'h') : '';
  return (
    <button type="button" className="botao-texto data-da-sua-semana" aria-expanded={aberta} aria-controls="hoje-sua-semana" title={aberta ? 'Fechar a sua semana' : 'Abrir a sua semana'} onClick={alternar}>
      {data}
      {turno && <span className="data-da-sua-semana-turno">· {turno}</span>}
      <Icone nome="baixo" tam={14} traco={2} />
    </button>
  );
}

/**
 * Os 7 dias numa faixa que desdobra da data: fechada, os dias ficam empilhados no lugar de hoje; abrindo, cada um
 * desliza até a sua coluna enquanto a `Dobra` abre a altura, e fechar faz o caminho de volta (com o movimento reduzido,
 * troca direto). Hoje no fundo tingido, o plantão e a folga escritos (no celular, o plantão só no fundo); embaixo, o Escala da equipe.
 */
export function SuaSemana({ dias, hoje, aberta, abrirAEscala }: { dias: readonly DiaNaEscala[]; hoje: string; aberta: boolean; abrirAEscala: (origem: HTMLElement) => void }) {
  return (
    <Dobra id="hoje-sua-semana" dobrada={!aberta} className="sua-semana-dobra">
      <div className="sua-semana">
        <ol aria-label="Sua semana">
          {dias.slice(0, 7).map((d) => {
            const data = new Date(`${d.dia}T12:00:00Z`);
            return (
              <li key={d.dia} data-dia={d.dia} data-hoje={d.dia === hoje || undefined} data-folga={d.estado !== 'trabalha' || undefined} data-plantao={(d.estado === 'trabalha' && d.plantao) || undefined}>
                <span className="sua-semana-dia">{d.dia === hoje ? 'hoje' : DIAS_CURTOS[data.getUTCDay()]}</span>
                <span className="sua-semana-num">{data.getUTCDate()}</span>
                <span className="sua-semana-turno">{turnoDoDia(d) || '—'}</span>
                {d.estado === 'trabalha' && d.plantao && <span className="sua-semana-plantao">plantão</span>}
              </li>
            );
          })}
        </ol>
        <button type="button" className="botao-texto" aria-haspopup="dialog" onClick={(e) => abrirAEscala(e.currentTarget)}>
          Escala da equipe
        </button>
      </div>
    </Dobra>
  );
}
