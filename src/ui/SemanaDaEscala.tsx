import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { diasDaEscalaDesde, segundasDosDias, semanaVizinha } from '../modelo/pauta';
import { CabecaDoDia } from './SanfonaDaSemana';
import { periodoPorExtenso } from './fila';
import { useGestoDaSemana } from './gestoDaSemana';
import { BolinhaDeEstado, DivisoriaRecolhivel } from './pecas';
import { Vagas } from './vagas';
import { PeriodoQueConta, SetasDoPeriodo, TopoDaAgenda, VoltarParaHoje, useSentidoDaTroca } from './topoDaAgenda';
import { useMedia } from './useMedia';
import { EIXO_DA_SEMANA, diaDoNumero, numeroDoDia } from './trocaDaPauta';
import { useSemanaPedida } from './trocaDeSemana';
import { LugarGuardado } from './LugarGuardado';
import './semanaDaEscala.css';

/* A semana da escala (#224, #320): o calendário curto pessoa × dia, uma linha por pessoa, uma célula por dia, com a
   semana que anda como a da Pauta (as setas, o gesto de lado, o período que conta e o "voltar para hoje"). Uma peça só
   para a escala da arte da Configuração (com o balão da célula, para quem muda) e para a escala da equipe por cima do
   Hoje (só consulta, com você em destaque). Cada célula: a etiqueta da exceção (a troca, o plantão), o turno ou o motivo
   de não estar, as horas, e a bolinha da falta em quem está ausente; o fundo levemente tingido na exceção e em quem está
   ausente, nunca uma faixa na borda. */

/** O estado da célula: trabalha no de sempre, numa exceção (a troca, o plantão), ausente (folga marcada, férias,
    ausência) ou livre (o dia fora do padrão, ou sem escala). */
export type EstadoDaCelula = 'trabalha' | 'excecao' | 'ausente' | 'livre';

/** Uma célula da semana, já escrita: o título (o turno, ou o motivo), as horas embaixo, a etiqueta e o rótulo para o
    leitor de tela. Com `abrir`, a célula é um botão (o balão da célula, de quem muda). */
export interface CelulaDaSemana {
  dia: string;
  estado: EstadoDaCelula;
  titulo: ReactNode;
  sub: string;
  /** a ilha, na linha dela */
  ilha?: string;
  /** no celular, o que a célula estreita escreve no lugar do título e das linhas de baixo (as horas curtas, "7–16"); o
      inteiro fica na dica e no rótulo */
  noCelular?: string;
  marca: string;
  rotulo: string;
  /** O plantão e a folga, marcados na grade da Sua semana (hoje-colunas). */
  destaque?: 'plantao' | 'folga';
  abrir?: (ancora: DOMRect) => void;
}

/** O que troca com a semana: o miolo das células. Os dias do alto e os nomes ficam parados. */
const DA_SEMANA_NA_ESCALA = '.cfg-arte-celula .desliza';

/** Junta as semanas lidas (uma por segunda) nos `dias` da tela: cada pessoa com as células desses dias, na ordem; quem
    falta numa das semanas fica com o dia livre. Null enquanto alguma semana não chegou. */
function linhasDosDias(dias: readonly string[], linhasDe: (segunda: string) => LinhaDaSemana[] | null): LinhaDaSemana[] | null {
  const semanas = segundasDosDias(dias).map(linhasDe);
  if (semanas.some((l) => !l)) return null;
  const todas = semanas as LinhaDaSemana[][];
  if (todas.length === 1) return todas[0].map((l) => ({ ...l, celulas: dias.map((d) => l.celulas.find((c) => c.dia === d)!) }));
  const chaves = [...new Set(todas.flatMap((l) => l.map((x) => x.chave)))];
  return chaves.map((chave) => {
    const lidas = todas.flatMap((l) => l.filter((x) => x.chave === chave));
    const primeira = lidas[0];
    const celulas = dias.map((d) => lidas.flatMap((x) => x.celulas).find((c) => c.dia === d) ?? { dia: d, estado: 'livre' as const, titulo: '', sub: '', marca: '', rotulo: 'sem escala' });
    return { ...primeira, celulas };
  });
}

/** Uma linha: a pessoa (o que vai na coluna de quem), se é você (em destaque) e as células. */
export interface LinhaDaSemana {
  chave: string;
  quem: ReactNode;
  voce?: boolean;
  atributos?: Record<string, string>;
  celulas: CelulaDaSemana[];
}

/**
 * A semana da escala.
 * @param inicio o primeiro dos sete dias mostrados (hoje ao abrir, como a Sua semana); `irPara` anda para outro
 * @param linhasDe as linhas da semana de segunda a domingo pedida (a tela junta as duas que os sete dias tocam); null enquanto lê
 * @param vazio o que vai no lugar das linhas quando não há ninguém
 */
export function SemanaDaEscala({ inicio, hoje, casa = hoje, irPara, linhasDe, rotulo, quem = 'Pessoa', vazio, className = '', semTitulo = false }: { inicio: string; hoje: string; /** o começo a que o "voltar para hoje" volta (padrão: hoje; a segunda da semana, quando a semana começa nela) */ casa?: string; irPara: (inicio: string) => void; linhasDe: (segunda: string) => LinhaDaSemana[] | null; rotulo: string; quem?: string; vazio: ReactNode; className?: string; /** o painel que já tem o título dele (a escala da equipe): as setas e o período ficam no lugar do "Semana" */ semTitulo?: boolean }) {
  const celular = useMedia('(max-width: 767px)');
  const raiz = useRef<HTMLDivElement>(null);
  // a semana que ainda não chegou não tira a de antes da tela: ela fica, esmaecida
  const lida = !!linhasDosDias(diasDaEscalaDesde(inicio), linhasDe);
  const troca = useSemanaPedida(raiz, numeroDoDia(inicio), DA_SEMANA_NA_ESCALA, lida);
  const sentido = useSentidoDaTroca(inicio);
  useGestoDaSemana(raiz, (n) => irPara(semanaVizinha(inicio, n)), { sinal: DA_SEMANA_NA_ESCALA });
  const dias = diasDaEscalaDesde(diaDoNumero(troca.mostrada));
  const linhas = linhasDosDias(dias, linhasDe);
  // numa sequência de toques que passa por hoje, o "voltar para hoje" não some e volta (como na Pauta): vale a semana
  // que está na tela
  const foraDeCasa = inicio !== casa || troca.mostrada !== numeroDoDia(casa);
  const voltar = <VoltarParaHoje ver={foraDeCasa} sentido={sentido} voltar={() => irPara(casa)} />;
  return (
    <div className={`cfg-arte-semana sua-semana${className ? ` ${className}` : ''}`} ref={raiz} aria-busy={!lida}>
      {/* o topo e as setas da Agenda e da Sua semana */}
      <div className="cfg-arte-nav">
        <TopoDaAgenda
          titulo={semTitulo ? '' : 'Semana'}
          icone="calendario"
          celular={celular}
          // no celular o "voltar para hoje" vai na linha do título, com o lugar guardado: a grade não se mexe
          conta={celular && voltar}
          nav={
            <>
              {!celular && !semTitulo && voltar}
              <SetasDoPeriodo
                periodo={
                  <b className="cfg-arte-periodo" aria-hidden="true">
                    <PeriodoQueConta eixo={EIXO_DA_SEMANA} inicio={troca.periodo} />
                  </b>
                }
                anterior={() => irPara(semanaVizinha(inicio, -1))}
                proxima={() => irPara(semanaVizinha(inicio, 1))}
              />
              {/* sem o título, as setas ficam na margem: o "voltar para hoje" vem depois, para elas não andarem */}
              {!celular && semTitulo && voltar}
            </>
          }
        />
        <span className="cfg-leitor" aria-live="polite">
          {periodoPorExtenso(inicio, diasDaEscalaDesde(inicio)[6])}
        </span>
      </div>
      <LugarGuardado segura={!troca.assentou}>
        <GradeDaEscala dias={dias} hoje={hoje} linhas={linhas} rotulo={rotulo} quem={quem} vazio={vazio} pastilhas={celular ? 'empilhadas' : 'deitadas'} />
      </LugarGuardado>
    </div>
  );
}

/** Uma linha da grade: a pessoa e uma célula por dia. */
function LinhaDaGrade({ l, hoje, celular }: { l: LinhaDaSemana; hoje: string; celular: boolean }) {
  return (
    <div className={`cfg-arte-linha${l.voce ? ' voce' : ''}`} role="row" {...l.atributos}>
      <span role="rowheader" className="cfg-arte-quem">
        <span className="desliza cfg-arte-quem-dentro">{l.quem}</span>
      </span>
      {l.celulas.map((cel) => {
        const curto = celular && !!cel.noCelular;
        const dica = curto ? [cel.titulo, cel.sub, cel.ilha].filter(Boolean).join(', ') : undefined;
        const conteudo = (
          <span className="desliza cfg-arte-conteudo">
            {cel.marca && <span className="cfg-arte-marca">{cel.marca}</span>}
            {cel.titulo ? <b>{curto ? cel.noCelular : cel.titulo}</b> : <span className="cfg-arte-nada">—</span>}
            {!curto && cel.sub && <small>{cel.sub}</small>}
            {!curto && cel.ilha && <small>{cel.ilha}</small>}
            {cel.estado === 'ausente' && <BolinhaDeEstado estado="falta" className="cfg-arte-bolinha" />}
          </span>
        );
        return (
          <span key={cel.dia} role="cell" className={`cfg-arte-celula ${cel.estado}${cel.dia === hoje ? ' hoje' : ''}`} data-dia={cel.dia} data-estado={cel.estado} data-destaque={cel.destaque}>
            {cel.abrir ? (
              <button type="button" aria-haspopup="dialog" title={dica} aria-label={`${cel.rotulo}. Mudar`} onClick={(e) => cel.abrir!(e.currentTarget.getBoundingClientRect())}>
                {conteudo}
              </button>
            ) : (
              <span title={dica} aria-label={cel.rotulo}>
                {conteudo}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

/** O que a coluna das pessoas precisa para nenhum nome quebrar no meio da palavra (`--quem-min`): o menor tamanho da
    célula mais larga. Cada linha é uma grade à parte, então o CSS sozinho não acha a mais larga. */
function useColunaDosNomes() {
  const grade = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = grade.current;
    if (!el) return;
    const medir = () => {
      const celulas = [...el.querySelectorAll<HTMLElement>('[role="rowheader"]')];
      // primeiro escreve em todas, depois lê, e só então desfaz: um cálculo de layout só
      el.toggleAttribute('data-medindo', true);
      for (const c of celulas) c.style.width = 'min-content';
      // o `offsetWidth` arredonda para baixo, e a palavra quebraria por uma fração de pixel
      const maior = Math.ceil(Math.max(0, ...celulas.map((c) => c.getBoundingClientRect().width)));
      for (const c of celulas) c.style.width = '';
      el.toggleAttribute('data-medindo', false);
      el.style.setProperty('--quem-min', `${maior}px`);
    };
    medir();
    // as linhas chegam e saem (a leitura, a equipe que abre) sem a grade desenhar de novo
    const linhas = new MutationObserver(medir);
    linhas.observe(el, { childList: true, subtree: true, characterData: true });
    // a letra da casa pode chegar depois da primeira medida
    void document.fonts?.ready.then(medir);
    window.addEventListener('resize', medir);
    return () => {
      linhas.disconnect();
      window.removeEventListener('resize', medir);
    };
  }, []);
  return grade;
}

/**
 * A grade da escala, pessoa × dia, sem a navegação, nas colunas da Agenda: a da `SemanaDaEscala` (os 7 dias da semana) e
 * a da Sua semana do Hoje (hoje-colunas: os dias da página, de 7 a 21).
 * @param linhas as linhas; null enquanto lê
 * @param equipe a primeira linha (você) fica sempre à vista e, depois do divisor, as outras abrem e fecham a vaga
 *   delas pela `DivisoriaRecolhivel`
 * @param pastilhas o cabeçalho dos dias na `CabecaDoDia`: `deitadas` ou, no celular, a célula do seletor (`empilhadas`);
 *   hoje marcado, e o fundo arredondado de cada dia atrás das linhas (hoje tingido)
 */
export function GradeDaEscala({ dias, hoje, linhas, rotulo, quem, vazio, equipe, pastilhas }: { dias: readonly string[]; hoje: string; linhas: LinhaDaSemana[] | null; rotulo: string; quem: string; vazio: ReactNode; equipe?: { nome: string; aberta: boolean; alternar: () => void }; pastilhas: 'deitadas' | 'empilhadas' }) {
  const [primeira, ...resto] = linhas ?? [];
  // a pastilha empilhada é a do celular
  const celular = pastilhas === 'empilhadas';
  const grade = useColunaDosNomes();
  const corpo = !linhas ? (
    <p className="cfg-lendo">Lendo…</p>
  ) : !linhas.length ? (
    vazio
  ) : equipe ? (
    <>
      <LinhaDaGrade l={primeira} hoje={hoje} celular={celular} />
      {/* a equipe é lida depois da tela: o divisor abre a vaga dele, e o que está embaixo desliza */}
      <Vagas itens={resto.length ? [resto.length] : []} chave={() => 'divisor'}>
        {(n) => (
          <div className="cfg-arte-linha cfg-arte-divisor" role="row">
            <span role="cell">
              <DivisoriaRecolhivel nome={equipe.nome} n={n} conta={`${n} ${n === 1 ? 'pessoa' : 'pessoas'}`} recolhida={!equipe.aberta} alternar={equipe.alternar} />
            </span>
          </div>
        )}
      </Vagas>
      <Vagas itens={equipe.aberta ? resto : []} chave={(l) => l.chave}>
        {(l) => <LinhaDaGrade l={l} hoje={hoje} celular={celular} />}
      </Vagas>
    </>
  ) : (
    linhas.map((l) => <LinhaDaGrade key={l.chave} l={l} hoje={hoje} celular={celular} />)
  );
  return (
    <div ref={grade} className="cfg-arte-grade em-colunas nomes-inteiros" role="table" aria-label={rotulo} style={{ '--dias': dias.length } as CSSProperties}>
      <div className="cfg-arte-linha cabeca" role="row">
        <span role="columnheader" className="cfg-arte-quem">
          {quem}
        </span>
        {dias.map((d) => (
          <span key={d} role="columnheader" className="cfg-arte-dia pastilha" data-dia={d}>
            <span className="desliza">
              <CabecaDoDia dia={d} hoje={hoje} marcada={d === hoje} empilhada={pastilhas === 'empilhadas'} />
            </span>
          </span>
        ))}
      </div>
      {/* as colunas da Agenda: cada dia com o fundo arredondado dele (hoje tingido, com o fio), atrás das linhas */}
      <div className="cfg-arte-corpo">
        <div className="cfg-arte-fundos" aria-hidden="true">
          <span />
          {dias.map((d) => (
            <span key={d} className={`cfg-arte-fundo${d === hoje ? ' hoje' : ''}`} />
          ))}
        </div>
        {corpo}
      </div>
    </div>
  );
}
