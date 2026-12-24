/* A Agenda da Fila, para comparar com a Pauta: o topo (`TopoDaAgenda`, com as setas) e a semana em colunas, com as
   peças do app e cards fictícios. */
import { useState, type ReactNode } from 'react';
import { CardDaTela } from '../../src/ui/Producoes';
import { SanfonaDaSemana, useFaixaDaSanfona } from '../../src/ui/SanfonaDaSemana';
import { AbasDoCriterio, SetasDoPeriodo, TopoDaAgenda, VoltarParaHoje } from '../../src/ui/topoDaAgenda';
import { TituloDaPagina } from '../../src/ui/TituloDaPagina';
import { card } from '../../src/ui/vitrine/dadosFicticios';

const SEMANAS = [0, 7, 14].map((d) => Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2026, 11, 14 + d + i, 12)).toISOString().slice(0, 10)));
const PERIODOS = ['14 – 20 de dezembro', '21 – 27 de dezembro', '28 de dezembro – 3 de janeiro'];
const CARDS = [
  card({ id: 'a1', claquete: 'Mais Cedo 25/12', exibe: '2026-12-25', etapa: 'entregue' }),
  card({ id: 'a2', claquete: 'Cinema 29/12', exibe: '2026-12-29' }),
  card({ id: 'a3', claquete: 'Quem Canta 26/12', exibe: '2026-12-26' }),
  card({ id: 'a4', claquete: 'Vento 24/12', exibe: '2026-12-24', etapa: 'entregue' }),
  card({ id: 'a5', claquete: 'Ilha Bela 17/12', exibe: '2026-12-17', etapa: 'entregue' }),
];
const HOJE = '2026-12-24';

export function AgendaDaFila({ topo }: { topo: ReactNode }) {
  const [n, setN] = useState(1);
  const [dia, setDia] = useState(HOJE);
  const celular = useFaixaDaSanfona() === 'celular';
  const dias = SEMANAS[n];
  const naSemana = CARDS.filter((c) => dias.includes(c.exibe ?? ''));
  const ir = (x: number) => (setN(x), setDia(x === 1 ? HOJE : SEMANAS[x][0]));
  const setas = <SetasDoPeriodo periodo={<b>{PERIODOS[n]}</b>} anterior={n > 0 ? () => ir(n - 1) : null} proxima={n < 2 ? () => ir(n + 1) : null} />;
  const voltar = <VoltarParaHoje ver={n !== 1} sentido={1} voltar={() => ir(1)} abreVaga={!celular} />;
  const conta = `${naSemana.length} na semana`;
  return (
    <div className="pagina">
      {topo}
      <main className="pauta-pagina">
        <TituloDaPagina>Fila</TituloDaPagina>
        <section className="secao-trello encolhida na-sanfona" aria-label="Agenda">
          <TopoDaAgenda titulo="Agenda" celular={celular} abas={<AbasDoCriterio atual="exibicao" opcoes={['exibicao', 'entrada', 'entrega']} mudar={() => {}} />} conta={celular ? <>{conta}{voltar}</> : conta} nav={celular ? setas : <>{voltar}{setas}</>} />
          <SanfonaDaSemana
            dias={dias}
            aberto={dia}
            hoje={HOJE}
            rotulo="Dias da agenda"
            escolher={setDia}
            colunas
            conta={(d) => {
              const k = CARDS.filter((c) => c.exibe === d).length;
              return { n: k, rotulo: `${k} na agenda` };
            }}
            corpoAberto={(d) => (
              <ul className="prod-cards">
                {CARDS.filter((c) => c.exibe === d).map((c) => (
                  <CardDaTela key={c.id} c={c} hoje={HOJE} acoes={null} abrir={() => {}} />
                ))}
              </ul>
            )}
          />
        </section>
      </main>
    </div>
  );
}
