/* O seletor do Montar a pauta, em cima do que ele muda: o topo da semana (o mesmo da Agenda da Fila) e os sete dias, as
   células da sanfona com a bolinha do estado. A altura é uma só em qualquer dia e semana: enquanto a semana nova não
   chega, os dias já aparecem e só a bolinha espera. */
import { useRef } from 'react';
import type { EstadoDoDia } from '../modelo/escala';
import { diaVizinho, segundaDaSemana } from '../modelo/pauta';
import { periodoNaContagem } from './fila';
import { BolinhaDeEstado } from './pecas';
import { DIAS_DA_SEMANA, partes } from './pecasDaPauta';
import { useFaixaDaSanfona } from './SanfonaDaSemana';
import { Periodo, SetasDoPeriodo, TopoDaAgenda, useContagemDoPeriodo, useSentidoDaTroca, VoltarParaHoje } from './topoDaAgenda';
import { EIXO_DA_SEMANA, numeroDoDia } from './trocaDaPauta';
import { dataPorExtenso } from './util';
import './seletorDeDias.css';

/** A bolinha de cada estado do dia; o vazio não leva bolinha. */
export const BOLINHA_DO_DIA: Record<Exclude<EstadoDoDia, 'vazio'>, string> = { rascunho: 'produzindo', publicado: 'ok', alterado: 'falta' };
const DICA: Record<EstadoDoDia, string> = { vazio: 'sem pauta', rascunho: 'rascunho', publicado: 'publicada', alterado: 'alterada depois de publicar' };

/** @param semana os estados dos dias, como o servidor os mandou por último (a semana de antes, enquanto a nova não chega) */
export function SeletorDeDias({ dia, hoje, semana, irPara }: { dia: string; hoje: string; semana: readonly { dia: string; estado: EstadoDoDia }[]; irPara: (dia: string) => void }) {
  const segunda = segundaDaSemana(dia, hoje);
  const dias = Array.from({ length: 7 }, (_, i) => diaVizinho(segunda, i));
  // os estados já lidos ficam: voltar a uma semana vista mostra as bolinhas na hora
  const estados = useRef(new Map<string, EstadoDoDia>());
  for (const s of semana) estados.current.set(s.dia, s.estado);
  const c = useContagemDoPeriodo(EIXO_DA_SEMANA, numeroDoDia(segunda));
  const sentido = useSentidoDaTroca(dia);
  const celular = useFaixaDaSanfona() === 'celular';
  const voltar = <VoltarParaHoje ver={!dias.includes(hoje)} sentido={sentido} voltar={() => irPara(hoje)} abreVaga={!celular} />;
  const setas = <SetasDoPeriodo periodo={<Periodo {...periodoNaContagem(EIXO_DA_SEMANA, c.de, c.para, c.p)} largura="suave" />} anterior={() => irPara(diaVizinho(dia, -7))} proxima={() => irPara(diaVizinho(dia, 7))} />;
  return (
    <div className="seletor-de-dias">
      <TopoDaAgenda titulo="Semana" icone="calendario" celular={celular} conta={celular ? voltar : null} nav={celular ? setas : <>{voltar}{setas}</>} />
      <div className="seletor-de-dias-celulas" role="tablist" aria-label="Dias da semana">
        {dias.map((d) => {
          const estado = estados.current.get(d);
          const { dia: numero, semana: naSemana } = partes(d);
          const nome = `${dataPorExtenso(d)}${estado ? `: ${DICA[estado]}` : ''}`;
          return (
            // a chave é o dia da semana: na troca de semana, a célula fica e o número muda nela
            <button key={naSemana} type="button" role="tab" className={`sanfona-celula cabeca${d === hoje ? ' hoje' : ''}${d === dia ? ' marcada' : ''}`} data-dia={d} data-estado={estado} aria-selected={d === dia} aria-label={nome} title={nome} onClick={() => d !== dia && irPara(d)}>
              <span className="seletor-de-dias-miolo">
                <span className="sanfona-sem">{DIAS_DA_SEMANA[naSemana]}</span>
                <span className="sanfona-num">{numero}</span>
                {estado && estado !== 'vazio' && <BolinhaDeEstado estado={BOLINHA_DO_DIA[estado]} />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
