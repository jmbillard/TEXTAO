/* O seletor do Montar a pauta, em cima do que ele muda: o topo da semana (o mesmo da Pauta e da Agenda da Fila) e os sete
   dias, as pastilhas da sanfona, com o estado de cada dia. A altura é uma só em qualquer dia e semana: enquanto a semana
   nova não chega, os dias já aparecem e só o estado espera. O período guarda a largura do maior (no CSS), para as setas não
   saírem de baixo do mouse de quem clica várias vezes. */
import { useRef } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { diaVizinho } from '../../base/montar';
import type { EstadoDoDia } from '../../../src/modelo/escala';
import { BolinhaDeEstado } from '../../../src/ui/pecas';
import { DIAS_DA_SEMANA, partes } from '../../../src/ui/pecasDaPauta';
import { useFaixaDaSanfona } from '../../../src/ui/SanfonaDaSemana';
import { Periodo, useContagemDoPeriodo, useSentidoDaTroca } from '../../../src/ui/topoDaAgenda';
import { EIXO_DA_SEMANA, numeroDoDia, periodoDaPautaNaContagem } from '../../../src/ui/trocaDaPauta';
import { dataPorExtenso } from '../../../src/ui/util';
import { TopoDaSemana } from './PecasDaPauta';
import './seletorDeDias.css';

/** A bolinha de cada estado do dia; o vazio não leva bolinha nem palavra. */
const BOLINHA: Record<Exclude<EstadoDoDia, 'vazio'>, string> = { rascunho: 'produzindo', publicado: 'ok', alterado: 'falta' };

export const SeletorDeDias = pecaNova('seletor de dias', function SeletorDeDias({ dia, hoje, semana, irPara }: { dia: string; hoje: string; semana: { dia: string; estado: EstadoDoDia }[] | null; irPara: (dia: string) => void }) {
  const segunda = diaVizinho(dia, -((partes(dia).semana + 6) % 7));
  const dias = Array.from({ length: 7 }, (_, i) => diaVizinho(segunda, i));
  const estados = useRef(new Map<string, EstadoDoDia>());
  for (const s of semana ?? []) estados.current.set(s.dia, s.estado);
  const c = useContagemDoPeriodo(EIXO_DA_SEMANA, numeroDoDia(segunda));
  const celular = useFaixaDaSanfona() === 'celular';
  return (
    <div className="pr-seletor">
      <TopoDaSemana
        titulo="Semana"
        celular={celular}
        periodo={<Periodo {...periodoDaPautaNaContagem('semana', c.de, c.para, c.p)} largura="suave" />}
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
          return (
            <button key={partes(d).semana} type="button" role="tab" className={`sanfona-celula${d === hoje ? ' hoje' : ''}${escolhido ? ' marcada' : ''}`} data-dia={d} data-estado={estado} aria-selected={escolhido} aria-label={`${dataPorExtenso(d)}${estado ? `, ${estado}` : ''}`} title={`${dataPorExtenso(d)}${estado ? `: ${estado}` : ''}`} onClick={() => !escolhido && irPara(d)}>
              <span className="pr-dias-miolo">
                <span className="sanfona-sem">{DIAS_DA_SEMANA[sem]}</span>
                <span className="sanfona-num">{num}</span>
              </span>
              <span className="pr-dias-estado">
                {estado && estado !== 'vazio' && (
                  <>
                    <BolinhaDeEstado estado={BOLINHA[estado]} />
                    <span className="pr-dias-palavra">{estado}</span>
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
