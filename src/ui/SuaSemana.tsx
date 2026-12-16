import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { DIAS_CURTOS } from '../modelo/escalaDaArte';
import { somarDias } from '../modelo/agendaDeFilmes';
import { DIAS_DA_SUA_SEMANA, diasDaSuaSemana, folgasEFerias, type DiaNaEscala, type LinhaDaEscalaDaEquipe, type MinhaEscala, type PeriodoNaEscala } from '../modelo/minhaEscala';
import { Dobra } from './ArtesQueRecolhem';
import { ProximosPlantoes, celulaDoDia } from './EscalaNoHoje';
import { Icone } from './icones';
import { PilulaDeFiltro, VoceAMao, Vazio } from './pecas';
import { mesPorExtenso, periodoNaContagem, type EixoDoPeriodo } from './fila';
import { Periodo, SetasDoPeriodo, TopoDaAgenda, VoltarParaHoje, useContagemDoPeriodo, useSentidoDaTroca } from './topoDaAgenda';
import { GradeDaEscala, type CelulaDaSemana, type LinhaDaSemana } from './SemanaDaEscala';
import { diaDoNumero, numeroDoDia, useTrocaDaPauta } from './trocaDaPauta';
import { Bolinha } from './pecasDoCard';
import { Vagas } from './vagas';

/* A Sua semana (#561; hoje-colunas: a tabela dos 21 dias com a equipe, as próximas folgas e as férias): a escala da
   pessoa a partir de hoje, que abre pela data do título do Hoje, em todas as vistas (no lugar do bloco Minha escala, que saiu).
   O CSS mora em hoje.css. */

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

/** "sáb 12", do dia AAAA-MM-DD. */
const diaCurto = (dia: string) => `${DIAS_CURTOS[new Date(`${dia}T12:00:00Z`).getUTCDay()]} ${Number(dia.slice(8))}`;
/** "dom 13/12", "sáb 19 e dom 20/12", "seg 14 a sex 18/12": o período, com o mês no fim. */
function periodoEscrito({ de, ate }: PeriodoNaEscala): string {
  const comMes = (dia: string) => `${diaCurto(dia)}/${Number(dia.slice(5, 7))}`;
  if (de === ate) return comMes(de);
  const doMesmoMes = de.slice(0, 7) === ate.slice(0, 7);
  const umDiaDepois = somarDias(de, 1) === ate;
  return `${doMesmoMes ? diaCurto(de) : comMes(de)} ${umDiaDepois ? 'e' : 'a'} ${comMes(ate)}`;
}

/** Uma lista das 3 semanas: os períodos escritos (as folgas, as férias). */
function ListaDePeriodos({ rotulo, periodos, vazio }: { rotulo: string; periodos: readonly PeriodoNaEscala[]; vazio: string }) {
  return (
    <section className="sua-semana-lista" aria-label={rotulo}>
      <h3 className="hoje-escala-rotulo">{rotulo}</h3>
      <ul className="hoje-escala-plantoes">
        <Vagas itens={periodos} chave={(p) => p.de} como="li" vazio={<Vazio pequeno>{vazio}</Vazio>}>
          {(p) => (
            <span className="hoje-escala-plantao" data-dia={p.de}>
              <b>{periodoEscrito(p)}</b>
            </span>
          )}
        </Vagas>
      </ul>
    </section>
  );
}

/** Quantos dias cabem por tela (21, 14 ou 7), pela largura da tabela: a pastilha da Agenda, deitada, pede uma coluna de
    `COLUNA_MINIMA` px. No celular, sempre 7, com a célula do seletor (empilhada). */
function useDiasPorTela(raiz: RefObject<HTMLElement | null>): { n: number; celular: boolean } {
  const [medida, setMedida] = useState({ n: 7, celular: false });
  useLayoutEffect(() => {
    const e = raiz.current;
    if (!e || typeof ResizeObserver === 'undefined') return;
    const ler = () => {
      const celular = typeof matchMedia === 'function' && matchMedia(NO_CELULAR).matches;
      const cabem = (n: number) => (e.clientWidth - COLUNA_DAS_PESSOAS - VAO * n) / n >= COLUNA_MINIMA;
      const n = celular ? 7 : ([DIAS_DA_SUA_SEMANA, 14].find(cabem) ?? 7);
      setMedida((m) => (m.n === n && m.celular === celular ? m : { n, celular }));
    };
    ler();
    const ro = new ResizeObserver(ler);
    ro.observe(e);
    return () => ro.disconnect();
  }, [raiz]);
  return medida;
}
const NO_CELULAR = '(max-width: 767px)';
/* as medidas da tabela (hoje.css): a coluna das pessoas, o vão entre os dias e a coluna que cabe a pastilha deitada */
const COLUNA_DAS_PESSOAS = 140;
const VAO = 8;
const COLUNA_MINIMA = 60;

/** A célula curta da grade: as horas (ou o turno, a folga, o motivo), sem a ilha. */
function celulaCurta(nome: string, dia: string, d: DiaNaEscala | undefined): CelulaDaSemana {
  if (!d) return { dia, estado: 'livre', titulo: '', sub: '', marca: '', rotulo: `${nome}: sem escala` };
  const base = celulaDoDia(nome, d);
  return { ...base, titulo: turnoDoDia(d) || (d.estado === 'trabalha' && d.plantao ? 'plantão' : base.titulo), sub: '' };
}

/** A pessoa na primeira coluna: a bolinha e o nome. */
function Quem({ nome, voce = false }: { nome: string; voce?: boolean }) {
  return (
    <>
      <Bolinha p={{ nome, email: '', papel: '' }} dica={nome} />
      <span className="cfg-arte-quem-nome">
        {nome}
        {voce && <VoceAMao />}
      </span>
    </>
  );
}

/**
 * A Sua semana: a tabela dos 21 dias da escala, de ontem em diante (a `GradeDaEscala` montada como a Agenda: a pastilha
 * do dia e a coluna de cada dia no fundo arredondado), que desdobra da data na `Dobra`. O topo é o `TopoDaAgenda`, com o filtro "só folgas e plantões" (ligado, os
 * outros turnos esvaziam; as férias ficam) e as `SetasDoPeriodo`. A primeira linha
 * é você, com o seu plantão (a borda e as horas na cor de destaque, sobre o fundo tingido) e a sua folga (a borda
 * tracejada, o texto apagado); depois do divisor, a `DivisoriaRecolhivel` abre as linhas do resto da equipe (`equipe`,
 * com a mesma marcação, mais discreta), que abrem a vaga delas. Quantos dias cabem sai da largura (14 a 1440 px, 7 no
 * tablet e no celular): as setas passam a página de 7 em 7, com a troca da Pauta. Embaixo, as listas dos 21 dias (os próximos plantões, as próximas folgas e
 * as férias, quando há) e o Escala da equipe.
 */
export function SuaSemana({ escala, hoje, aberta, equipe = [], abrirAEscala }: { escala: Pick<MinhaEscala, 'dias' | 'plantoes'> & { supervisiona?: string[] }; hoje: string; aberta: boolean; equipe?: readonly LinhaDaEscalaDaEquipe[]; abrirAEscala: (origem: HTMLElement) => void }) {
  const todos = diasDaSuaSemana(escala, hoje);
  const raiz = useRef<HTMLDivElement>(null);
  const { n, celular } = useDiasPorTela(raiz);
  const [inicio, setInicio] = useState(0);
  const [equipeAberta, setEquipeAberta] = useState(false);
  const ultimo = Math.max(0, todos.length - n);
  const pedido = Math.min(inicio, ultimo);
  const mostrado = todos.indexOf(diaDoNumero(useTrocaDaPauta(raiz, numeroDoDia(todos[pedido] ?? hoje))));
  const de = mostrado < 0 ? pedido : Math.min(mostrado, ultimo);
  const dias = todos.slice(de, de + n);
  const [soDestaques, setSoDestaques] = useState(false);
  const eixo = useMemo<EixoDoPeriodo>(() => ({ dia: diaDoNumero, dias: n, mes: mesPorExtenso }), [n]);
  const contagem = useContagemDoPeriodo(eixo, numeroDoDia(todos[de] ?? hoje));
  const sentido = useSentidoDaTroca(todos[pedido] ?? hoje);
  const { folgas, ferias } = folgasEFerias({ dias: escala.dias, hoje });
  const minha = equipe.find((p) => p.voce);
  const eu = minha?.nome ?? 'Você';
  const outros = equipe.filter((p) => !p.voce);
  const linhaDe = (nome: string, diaDe: (dia: string) => DiaNaEscala | undefined) => dias.map((dia) => celulaCurta(nome, dia, diaDe(dia)));
  const meuDia = (dia: string) => escala.dias.find((d) => d.dia === dia) ?? minha?.dias.find((d) => d.dia === dia);
  const linhas: LinhaDaSemana[] = [
    { chave: 'voce', voce: true, quem: <Quem nome={eu} voce={eu !== 'Você'} />, celulas: linhaDe(eu, meuDia) },
    ...outros.map((p) => ({ chave: p.nome, atributos: { 'data-pessoa': p.nome }, quem: <Quem nome={p.nome} />, celulas: linhaDe(p.nome, (dia) => p.dias.find((d) => d.dia === dia)) })),
  ];
  // o filtro conta as folgas e os plantões das linhas à vista, nos 21 dias
  const destaques = [meuDia, ...(equipeAberta ? outros.map((p) => (dia: string) => p.dias.find((d) => d.dia === dia)) : [])].reduce(
    (n, diaDe) => n + todos.filter((dia) => celulaCurta('', dia, diaDe(dia)).destaque).length,
    0,
  );
  const periodo = <Periodo {...periodoNaContagem(eixo, contagem.de, contagem.para, contagem.p)} largura="suave" />;
  const voltar = <VoltarParaHoje ver={pedido !== 0} sentido={sentido} voltar={() => setInicio(0)} abreVaga={!celular} />;
  return (
    <Dobra id="hoje-sua-semana" dobrada={!aberta} className="sua-semana-dobra">
      <div className="sua-semana" ref={raiz} data-so-destaques={soDestaques || undefined}>
        <TopoDaAgenda
          titulo="Escala"
          icone="calendario"
          celular={celular}
          conta={
            <>
              <PilulaDeFiltro ligado={soDestaques} n={destaques} alternar={() => setSoDestaques((v) => !v)}>
                só folgas e plantões
              </PilulaDeFiltro>
              {celular && todos.length > n && voltar}
            </>
          }
          nav={
            <>
              {!celular && todos.length > n && voltar}
              {/* as setas sempre à vista, como na Agenda; sem página para passar, apagadas */}
              <SetasDoPeriodo
                periodo={periodo}
                anterior={pedido > 0 ? () => setInicio(Math.max(0, pedido - 7)) : null}
                proxima={pedido < ultimo ? () => setInicio(Math.min(ultimo, pedido + 7)) : null}
                nomes={['Dias anteriores', 'Próximos dias']}
              />
            </>
          }
        />
        <GradeDaEscala
          dias={dias}
          hoje={hoje}
          linhas={linhas}
          rotulo="Sua semana"
          quem="Pessoa"
          vazio={null}
          pastilhas={celular ? 'empilhadas' : 'deitadas'}
          equipe={{ nome: 'Equipe', aberta: equipeAberta, alternar: () => setEquipeAberta((a) => !a) }}
        />
        <div className="sua-semana-listas">
          <section className="sua-semana-lista" aria-label="Próximos plantões">
            <h3 className="hoje-escala-rotulo">Próximos plantões</h3>
            <ProximosPlantoes m={escala} />
          </section>
          <ListaDePeriodos rotulo="Próximas folgas" periodos={folgas} vazio="nenhuma folga nas 3 semanas" />
          {ferias.length > 0 && <ListaDePeriodos rotulo="Férias" periodos={ferias} vazio="" />}
        </div>
        <button type="button" className="botao-texto" aria-haspopup="dialog" onClick={(e) => abrirAEscala(e.currentTarget)}>
          Escala da equipe
        </button>
      </div>
    </Dobra>
  );
}
