/* O seletor do Montar a pauta, em cima do que ele muda: o topo da semana (o mesmo da Pauta e da Agenda da Fila) e os sete
   dias, as pastilhas da sanfona com a bolinha do estado. A altura é uma só em qualquer dia e semana: enquanto a semana
   nova não chega, os dias já aparecem e só a bolinha espera. O período guarda a largura do maior (no CSS), para as setas
   não saírem de baixo do mouse de quem clica várias vezes. */
import { useRef } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { diaVizinho } from '../../base/montar';
import type { EstadoDoDia } from '../../../src/modelo/escala';
import { BolinhaDeEstado } from '../../../src/ui/pecas';
import { DIAS_DA_SEMANA, partes } from '../../../src/ui/pecasDaPauta';
import { useFaixaDaSanfona } from '../../../src/ui/SanfonaDaSemana';
import { Periodo, useContagemDoPeriodo, useSentidoDaTroca } from '../../../src/ui/topoDaAgenda';
import { periodoNaContagem } from '../../../src/ui/fila';
import { EIXO_DA_SEMANA, numeroDoDia } from '../../../src/ui/trocaDaPauta';
import { dataPorExtenso } from '../../../src/ui/util';
import { TopoDaSemana } from './PecasDaPauta';
import './seletorDeDias.css';

/** O período com o mês em 3 letras, sem o "de": "21 – 27 dez", "28 dez – 3 jan" (o da branch do período curto). */
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const EIXO = { ...EIXO_DA_SEMANA, mes: (d: Date) => ` ${MESES[d.getMonth()]}` };

/** A bolinha de cada estado do dia; o vazio não leva bolinha. */
const BOLINHA: Record<Exclude<EstadoDoDia, 'vazio'>, string> = { rascunho: 'produzindo', publicado: 'ok', alterado: 'falta' };
const DICA: Record<EstadoDoDia, string> = { vazio: 'sem pauta', rascunho: 'rascunho', publicado: 'publicada', alterado: 'alterada depois de publicar' };

export const SeletorDeDias = pecaNova('seletor de dias', function SeletorDeDias({ dia, hoje, semana, irPara }: { dia: string; hoje: string; semana: { dia: string; estado: EstadoDoDia }[] | null; irPara: (dia: string) => void }) {
  const segunda = diaVizinho(dia, -((partes(dia).semana + 6) % 7));
  const dias = Array.from({ length: 7 }, (_, i) => diaVizinho(segunda, i));
  const estados = useRef(new Map<string, EstadoDoDia>());
  for (const s of semana ?? []) estados.current.set(s.dia, s.estado);
  const c = useContagemDoPeriodo(EIXO, numeroDoDia(segunda));
  const celular = useFaixaDaSanfona() === 'celular';
  return (
    <div className="pr-seletor">
      <TopoDaSemana
        titulo="Semana"
        celular={celular}
        periodo={<Periodo {...periodoNaContagem(EIXO, c.de, c.para, c.p)} largura="suave" />}
        foraDeHoje={!dias.includes(hoje)}
        sentido={useSentidoDaTroca(dia)}
        hoje={() => irPara(hoje)}
        anterior={() => irPara(diaVizinho(dia, -7))}
        proxima={() => irPara(diaVizinho(dia, 7))}
      />
      <div className="pr-dias" role="tablist" aria-label="Dias da semana">
        {dias.map((d) => {
          const estado = estados.current.get(d);
          const { dia: num, semana: sem } = partes(d);
          const escolhido = d === dia;
          const nome = `${dataPorExtenso(d)}${estado ? `: ${DICA[estado]}` : ''}`;
          return (
            <button key={sem} type="button" role="tab" className={`sanfona-celula cabeca${d === hoje ? ' hoje' : ''}${escolhido ? ' marcada' : ''}`} data-dia={d} data-estado={estado} aria-selected={escolhido} aria-label={nome} title={nome} onClick={() => !escolhido && irPara(d)}>
              <span className="pr-dias-miolo">
                <span className="sanfona-sem">{DIAS_DA_SEMANA[sem]}</span>
                <span className="sanfona-num">{num}</span>
                {estado && estado !== 'vazio' && <BolinhaDeEstado estado={BOLINHA[estado]} />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
