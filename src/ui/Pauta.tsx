import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useRelerQuandoMudar } from './apagarDoCard';
import { lembrarCodigoDasVersoes, lerSemanaDaPauta, souCoordenacao } from '../dados/armazenamento';
import { apelidoDaClaquete, useApelidos } from '../dados/apelidos';
import { buscarNaPauta, reaparicoesNaPauta, diaDaPautaAgora, diaEmSaoPaulo, diaOuHoje, diasDaSemana, diaVizinho, ehDaPessoa, fileiraNoAr, gradeDaSemana, segundaDaSemana, semanaVizinha, veOQueSobrou, type CelulaDaSemana, type LeituraDaPauta, type LinhaDaPauta, type SemanaDaPauta } from '../modelo/pauta';
import { BalaoDeInfo } from './BalaoDeInfo';
import { ilhaDaSemana } from '../modelo/escalaNaPauta';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { useCodigoDasVersoes } from './CodigoDasVersoes';
import { Icone } from './icones';
import { ListaDaPauta, MesaDaPauta, RecadoDoDia } from './MesaDaPauta';
import { ColunasDoDia, FitaDosDias } from './PautaDoDia';
import { Interruptor, Marca, NadaNaBusca, useSaida, Vazio, VoceAMao } from './pecas';
import { useDeslize, Vagas } from './vagas';
import { periodoPorExtenso, posicaoNaContagem } from './fila';
import { escrever, Periodo, useContagemDoPeriodo, useEsmaeceAoMudar, useSentidoDaTroca, VoltarParaHoje } from './topoDaAgenda';
import { dataPorExtenso, semMovimento } from './util';
import { Avisos, ClaqueteAberta, ReaparicoesDaPauta, DIAS_DA_SEMANA, RetratoDaPauta, SobreALeitura, VisaoDaPauta, diaEscrito, hashDaPauta, partes, relativoA, turnoEscrito, useAgoraDoMinuto, useReleitura, type AbrirClaquete, type ClaqueteNaTela, type EnderecoDaPauta } from './pecasDaPauta';
import { useGestoDaSemana } from './gestoDaSemana';
import { diaDoNumero, EIXO_DA_SEMANA, EIXO_DO_DIA, numeroDoDia, periodoDaPautaNaContagem, SemanaQueConta, useDiaQueConta, useTrocaDaPauta } from './trocaDaPauta';
import { rolarQuandoCouber, useFichaParaAVolta, type Volta } from './volta';
import './pauta.css';

/* A Pauta da edição (#94), no desenho do mock-up que o usuário aprovou (#162). No alto, o título e os controles: a
   Semana ou o Dia, a busca, "Mostrar o código das versões", Hoje e o anterior e o próximo (← →). Embaixo, a mesa do dia
   (MesaDaPauta: o recado, o "Minha pauta" de quem é editor, o que sobrou e quem está fora) e a visão:
   - a Semana: um editor por linha, um dia por coluna, "sem editor · sobrou" no fim; a célula traz o turno, o ⚑ dos
     avisos e as claquetes compactas (a produção da arte só em hoje); um clique no dia abre o Dia;
   - o Dia (PautaDoDia.tsx): a fita dos dias e um editor por coluna, você primeiro.
   As claquetes são os cards da agenda: o hover sem sublinhado, o clique que abre a ficha no card aberto do centro
   (CardAberto, a alternativa A do #160), o lápis do apelido e o clique direito. Trocar de dia ou de semana desliza o
   conteúdo para o lado da navegação (trocaDaPauta.ts); a entrada e a troca de visão chegam em cascata curta.
   A pauta é lida por semana (do Teable, pelo servidor; nada do Trello), com a semana à vista e as vizinhas guardadas
   para a busca; a releitura é a cada minuto (#99), com a cópia de reserva e o resumo do administrador. */

interface Props extends EnderecoDaPauta {
  /** vai para outra semana ou outro dia (sem a data: a de hoje) */
  irPara: (e: EnderecoDaPauta) => void;
  voltar: () => void;
  /** a linha do logo (#159), a mesma da fila; sem ela, o "Fila" de volta */
  topo?: ReactNode;
  /** a volta de um roteiro aberto daqui (#228): a rolagem de antes e a ficha que estava aberta */
  volta?: Volta;
  /** o Montar a pauta (#286), na cabeça da Pauta, como no protótipo: só para quem monta a pauta (sem ela, nada) */
  montar?: () => void;
}

type Semana = SemanaDaPauta & LeituraDaPauta;


/** A semana na tela conta até `segunda` (SemanaQueConta): o período da Semana, os números do cabeçalho da grade e os
    da fita do Dia contam juntos, como o período e os dias da agenda no computador (#170). Só quem lê a contagem
    renderiza a cada quadro; o resto da página não. */
function ContagemDaSemana({ segunda, children }: { segunda: string; children: ReactNode }) {
  const contagem = useContagemDoPeriodo(EIXO_DA_SEMANA, numeroDoDia(segunda));
  const { de, para, p } = contagem;
  const valor = useMemo(() => ({ contagem: { de, para, p }, inicio: posicaoNaContagem(EIXO_DA_SEMANA, de, para, p), contando: p < 1 }), [de, para, p]);
  return <SemanaQueConta.Provider value={valor}>{children}</SemanaQueConta.Provider>;
}

/** O seletor de datas da Pauta, com o período da agenda (topoDaAgenda.tsx: Periodo): na Semana, "16 a 22 de
    novembro", contando junto com a grade; no Dia, "sexta, 27 de novembro", com o dia contando. Os dias contam pelas
    datas; na virada do mês, os meses apagam e voltam; a largura acompanha o texto, e as setas andam até o lugar. Com
    o movimento reduzido, só esmaece. O texto parado vai para o leitor de tela à parte (a contagem não é anunciada). */
function PeriodoDaPauta({ visao, dia }: { visao: 'semana' | 'dia'; dia: string }) {
  const semana = useContext(SemanaQueConta);
  // na Semana, a contagem do dia fica parada (o período conta pela da semana)
  const doDia = useContagemDoPeriodo(EIXO_DO_DIA, visao === 'dia' ? numeroDoDia(dia) : 0);
  const c = visao === 'dia' || !semana ? doDia : semana.contagem;
  const el = useRef<HTMLSpanElement>(null);
  useEsmaeceAoMudar(el, dia);
  return (
    <>
      <span ref={el} className="pauta-periodo" aria-hidden="true">
        <Periodo {...periodoDaPautaNaContagem(visao, c.de, c.para, c.p)} largura="suave" />
      </span>
      <span className="pauta-leitor" aria-live="polite">
        {visao === 'dia' ? dataPorExtenso(dia) : periodoPorExtenso(diasDaSemana(dia)[0], diasDaSemana(dia)[6])}
      </span>
    </>
  );
}

/** A pauta lida por semana: a semana à vista e, para a busca e a troca sem espera, as vizinhas. A releitura (#99) não
    apaga a que está à vista quando falha. */
function useSemanas(segunda: string) {
  const [semanas, setSemanas] = useState<Record<string, Semana>>({});
  const [falha, setFalha] = useState('');
  const pedidas = useRef(new Set<string>());
  const ler = useCallback((s: string, releitura = false) => {
    if (!releitura && pedidas.current.has(s)) return;
    pedidas.current.add(s);
    return lerSemanaDaPauta(s).then(
      (d) => (setSemanas((t) => ({ ...t, [s]: d })), releitura || setFalha('')),
      (e: unknown) => {
        pedidas.current.delete(s);
        throw e;
      },
    );
  }, []);
  const carregar = useCallback(
    (releitura = false) => {
      if (!releitura) setFalha('');
      void ler(segunda, releitura)
        ?.then(() => {
          // as vizinhas, depois da semana à vista
          void ler(semanaVizinha(segunda, -1), releitura)?.catch(() => undefined);
          void ler(semanaVizinha(segunda, 1), releitura)?.catch(() => undefined);
        })
        .catch((e) => releitura || setFalha(e instanceof Error ? e.message : String(e)));
    },
    [segunda, ler],
  );
  useEffect(() => carregar(), [carregar]);
  useReleitura(useCallback(() => carregar(true), [carregar]));
  const tentar = useCallback(() => {
    pedidas.current.delete(segunda);
    carregar();
  }, [segunda, carregar]);
  return { semanas, falha, tentar, reler: useCallback(() => carregar(true), [carregar]) };
}

/** A célula da Semana: o ⚑ dos avisos e as claquetes compactas (a produção só em hoje); fora, "fora". O horário fica na
    coluna do editor (#227): a célula só mostra o dela quando é diferente (troca de turno, plantão), levemente
    destacado. */
function Celula({ c, editor, hoje, foraNoDia, abrir }: { c: CelulaDaSemana; editor: string; hoje: boolean; foraNoDia: boolean; abrir: AbrirClaquete }) {
  const { dia, semana } = partes(c.dia);
  const avisos = editor ? c.avisos : [];
  const infos = editor ? c.infos : [];
  const turno = c.diferente ? c.turno : null;
  const vazia = !c.turno && !c.itens.length && !avisos.length && !infos.length;
  return (
    <td className={`pauta-celula${hoje ? ' hoje' : ''}`} data-dia={c.dia}>
      <div className="desliza">
        {foraNoDia && vazia ? (
          <span className="pauta-cel-fora">fora</span>
        ) : vazia ? (
          editor ? <span className="pauta-cel-fora" aria-label="sem pauta">–</span> : hoje ? <Vazio como="span" pequeno className="pauta-nada">nada sobrando</Vazio> : null
        ) : (
          <>
            {(turno || avisos.length > 0 || infos.length > 0) && (
              <div className="pauta-celula-topo">
                {turno && (
                  <span className="pauta-turno diferente" title="Horário diferente do da semana">
                    {turnoEscrito(turno)}
                  </span>
                )}
                {avisos.length > 0 && <Avisos avisos={avisos} rotulo={`${editor || 'sem editor'}, ${DIAS_DA_SEMANA[semana]} ${dia}`} />}
                {/* a info que não é de claquete fica na posição (#172) */}
                {infos.length > 0 && <BalaoDeInfo textos={infos} rotulo={`${editor}, ${DIAS_DA_SEMANA[semana]} ${dia}`} />}
              </div>
            )}
            <ListaDaPauta itens={c.itens} abrir={abrir} compacta comProducao={hoje} />
          </>
        )}
      </div>
    </td>
  );
}

/** O cabeçalho de um dia da Semana: "SEG 16", e "hoje" à mão. Como as colunas da agenda no computador (#170), ele
    fica no lugar quando a semana troca: o número conta junto com o período (SemanaQueConta) e o "hoje" (com o fundo
    da coluna) só volta quando a contagem termina, escrevendo-se à mão. */
function TopoDoDiaDaGrade({ d, i, hoje, irPara }: { d: string; i: number; hoje: boolean; irPara: Props['irPara'] }) {
  const { contado, contando } = useDiaQueConta(d, i);
  const ehHoje = hoje && !contando;
  const marca = useRef<HTMLSpanElement>(null);
  const antes = useRef(ehHoje);
  useLayoutEffect(() => {
    const era = antes.current;
    antes.current = ehHoje;
    if (!ehHoje || era || !marca.current || semMovimento()) return;
    const a = escrever(marca.current);
    return () => a.cancel();
  }, [ehHoje]);
  return (
    <th scope="col" className={`pauta-dia${ehHoje ? ' hoje' : ''}`} data-dia={d}>
      {/* um clique no dia abre aquele Dia (#97) */}
      <a className="pauta-dia-link" href={hashDaPauta({ dia: d })} title="Abrir o dia, com cada editor numa coluna" onClick={(e) => (e.preventDefault(), irPara({ dia: d }))}>
        <span className="pauta-dia-sem">{DIAS_DA_SEMANA[partes(d).semana]}</span> {/* hoje, o número na cor de destaque, como na agenda (#264: sem o círculo) */}
        <span className="pauta-dia-num">{Number(contado.slice(8))}</span>
        {ehHoje && (
          <span ref={marca} className="pauta-dia-rel">
            {' '}
            hoje
          </span>
        )}
      </a>
    </th>
  );
}

/** A Semana editor × dia, como no mock-up: a pessoa com "você" e a linha tingida; "sem editor · sobrou" no fim. */
function GradeDaSemana({ dados, hoje, voce, irPara, abrir, comSobra }: { dados: Semana; hoje: string; voce: string | null | undefined; irPara: Props['irPara']; abrir: AbrirClaquete; comSobra: boolean }) {
  const rolagem = useRef<HTMLDivElement>(null);
  const agora = useAgoraDoMinuto();
  const grade = gradeDaSemana(dados);
  // "sem editor · sobrou" no fim, só para a coordenação e os editores (#172, veOQueSobrou)
  const fileiras = !comSobra ? grade.filter((f) => f.editor) : grade.some((f) => !f.editor) ? grade : [...grade, { editor: '', turno: null, celulas: dados.dias.map((dia) => ({ dia, turno: null, diferente: false, itens: [], infos: [], avisos: [] })) }];
  const fora = (editor: string, dia: string) => (dados.fora ?? []).some((f) => f.dia === dia && ehDaPessoa(f.editor, editor));
  // a grade mais larga que a tela (celular, tablet): abre em hoje, logo depois da coluna dos nomes
  useLayoutEffect(() => {
    const r = rolagem.current;
    if (!r) return;
    const coluna = r.querySelector<HTMLElement>('th.pauta-dia.hoje');
    const nomes = r.querySelector<HTMLElement>('th.pauta-canto');
    if (!coluna || !nomes || r.scrollWidth <= r.clientWidth) return;
    r.scrollLeft = r.scrollLeft + coluna.getBoundingClientRect().left - nomes.getBoundingClientRect().right;
  }, [dados.inicio]);
  return (
    <div className="pauta-rolagem" ref={rolagem}>
      <table className="pauta-grade">
        <thead>
          <tr>
            <th className="pauta-canto" scope="col">
              <span className="rotulo">Editor</span>
            </th>
            {dados.dias.map((d, i) => (
              <TopoDoDiaDaGrade key={i} d={d} i={i} hoje={d === hoje} irPara={irPara} />
            ))}
          </tr>
        </thead>
        <tbody>
          {fileiras.map((f, i) => {
            const eu = ehDaPessoa(f.editor, voce);
            // o anel de quem está no ar agora, como no Dia (#287)
            const noAr = fileiraNoAr(f, agora);
            const claquetes = f.celulas.reduce((n, c) => n + c.itens.filter((l) => l.tipo === 'claquete').length, 0);
            return (
              <tr key={f.editor || '(sem editor)'} className={`${f.editor ? '' : 'sem-editor'}${eu ? ' eu' : ''}${noAr ? ' no-ar' : ''}`} style={{ '--i': i } as CSSProperties}>
                <th scope="row" className="pauta-editor">
                  <div className="desliza">
                    <span className="pauta-editor-linha">
                      <RetratoDaPauta nome={f.editor} noAr={noAr} />
                      <span className="pauta-nome">{f.editor || 'sem editor'}</span>
                      {eu && <VoceAMao />}
                    </span>
                    {/* o horário da semana (#227) e a ilha da semana (da planilha), como no mock-up; sem ela, quantas
                        claquetes */}
                    <span className="pauta-editor-meta">
                      {!f.editor ? (
                        'sobrou'
                      ) : (
                        <>
                          {f.turno && <span className="pauta-turno">{turnoEscrito(f.turno)}</span>}
                          {f.turno && ' · '}
                          <span className="pauta-editor-ilha">{ilhaDaSemana(dados.escala, f.editor) || `${claquetes} ${claquetes === 1 ? 'claquete' : 'claquetes'}`}</span>
                        </>
                      )}
                    </span>
                  </div>
                </th>
                {f.celulas.map((c) => (
                  <Celula key={c.dia} c={c} editor={f.editor} hoje={c.dia === hoje} foraNoDia={!!f.editor && fora(f.editor, c.dia)} abrir={abrir} />
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Os achados da busca, na semana à vista e nas vizinhas: por dia, com o editor de cada um. Aparece e some recolhendo. */
function AchadosDaBusca({ termo, linhas, hoje, irPara, abrir }: { termo: string; linhas: readonly LinhaDaPauta[]; hoje: string; irPara: Props['irPara']; abrir: AbrirClaquete }) {
  useApelidos();
  const limpo = termo.trim();
  const saindo = useSaida(!!limpo, 260);
  // enquanto recolhe, o painel guarda o último termo
  const [ultimo, setUltimo] = useState(limpo);
  if (limpo && limpo !== ultimo) setUltimo(limpo);
  const mostrado = limpo || ultimo;
  const achados = useMemo(() => buscarNaPauta(linhas, mostrado, (l) => (l.tipo === 'claquete' ? apelidoDaClaquete(l.texto) : '')), [linhas, mostrado]);
  const porDia = [...new Set(achados.map((l) => l.dia))].sort();
  // a cada letra, o achado que entra abre a vaga e o que sai fecha; os dias são uma grade: os que ficam deslizam (#261)
  const dias = useRef<HTMLOListElement>(null);
  useDeslize(dias, ':scope > li > .vaga-dentro > [data-card]', achados.map((l) => l.id).join(','), true);
  if (!limpo && !saindo) return null;
  return (
    <section className={`pauta-achados${saindo ? ' saindo' : ''}`} aria-label="Achados da busca" aria-live="polite">
      <div className="pauta-achados-dentro">
        <div className="pauta-folha">
          <div className="pauta-folha-topo">
            <span className="rotulo">
              Busca · {achados.length ? `${achados.length} ${achados.length === 1 ? 'achada' : 'achadas'}` : 'nada'} para “{mostrado}”
            </span>
            <span className="pauta-achados-onde">na semana à vista e nas vizinhas</span>
          </div>
          {porDia.length ? (
            <ol className="pauta-achados-dias" ref={dias}>
              <Vagas como="li" itens={porDia} chave={(d) => d}>
                {(d) => (
                <div className="pauta-achados-dia" data-card={d} style={{ '--i': porDia.indexOf(d) } as CSSProperties}>
                  <a className="pauta-achados-data" href={hashDaPauta({ dia: d })} onClick={(e) => (e.preventDefault(), irPara({ dia: d }))}>
                    {diaEscrito(d)}
                    {relativoA(hoje, d) && <span className="pauta-dia-rel"> {relativoA(hoje, d)}</span>}
                  </a>
                  <ul className="pauta-achados-linhas">
                    <Vagas como="li" itens={achados.filter((l) => l.dia === d)} chave={(l) => l.id}>
                      {(l) => (
                        <div className="pauta-achado">
                          <span className="pauta-achado-editor">{l.editor || <em>sem editor</em>}</span>
                          <ListaDaPauta itens={[l]} abrir={abrir} />
                        </div>
                      )}
                    </Vagas>
                  </ul>
                </div>
                )}
              </Vagas>
            </ol>
          ) : (
            <NadaNaBusca termo={mostrado} onde="por aqui" className="pauta-nada" />
          )}
        </div>
      </div>
    </section>
  );
}

/** O que desliza na troca de dia ou de semana: a mesa do dia e a visão, do período `mostrado`. */
function CorpoDaPauta({ visao, alvo, semanas, hojeDaGrade, hoje, irPara, abrir, aoMostrar }: { visao: 'semana' | 'dia'; alvo: string; semanas: Record<string, Semana>; hojeDaGrade: string; hoje: string; irPara: Props['irPara']; abrir: AbrirClaquete; aoMostrar: (dia: string) => void }) {
  const raiz = useRef<HTMLDivElement>(null);
  const mostrado = diaDoNumero(useTrocaDaPauta(raiz, numeroDoDia(alvo)));
  // o período e o resumo do alto contam quando o período novo entra (como a agenda: depois que o antigo sai)
  useLayoutEffect(() => aoMostrar(mostrado), [mostrado, aoMostrar]);
  const segunda = segundaDaSemana(mostrado, hoje);
  const dados = semanas[segunda];
  // a estreia (a pauta que chega, a troca de visão): os cards em cascata pelo CSS; depois, quem mexe é a troca
  const [estreia, setEstreia] = useState<'antes' | 'agora' | 'depois'>('antes');
  useEffect(() => {
    if (!dados || estreia !== 'antes') return;
    setEstreia('agora');
    const t = setTimeout(() => setEstreia('depois'), 700);
    return () => clearTimeout(t);
  }, [dados]); // eslint-disable-line react-hooks/exhaustive-deps
  // o dia da mesa: no Dia, o dia aberto; na Semana, hoje (quando é da semana) ou a segunda
  const dia = visao === 'dia' ? mostrado : diasDaSemana(segunda).includes(hoje) ? hoje : segunda;
  // o que sobrou sem editor (a folha, a linha da Semana e a coluna do Dia), só para a coordenação e os editores (#172)
  const comSobra = !!dados && veOQueSobrou({ coordenacao: souCoordenacao(), editor: dados.voce.editor });
  return (
    <div className={`pauta-corpo pauta-corpo-${visao}${estreia === 'depois' ? '' : ' estreia'}`} ref={raiz}>
      {visao === 'dia' && <FitaDosDias dia={mostrado} hoje={hoje} ir={(d) => irPara({ dia: d })} />}
      {!dados ? (
        <p className="pauta-lendo">Lendo a pauta…</p>
      ) : (
        <>
          <RecadoDoDia linhas={dados.linhas} dia={dia} hoje={hoje} />
          <MesaDaPauta linhas={dados.linhas} dia={dia} hoje={hoje} voce={dados.voce.editor} fora={dados.fora} escala={dados.escala} abrir={abrir} comSobra={comSobra} />
          {visao === 'dia' ? (
            <ColunasDoDia linhas={dados.linhas} dia={mostrado} voce={dados.voce.editor} escala={dados.escala} abrir={abrir} comSobra={comSobra} />
          ) : !dados.linhas.length ? (
            <p className="pauta-vazia desliza">Nada na pauta desta semana.</p>
          ) : (
            <GradeDaSemana dados={dados} hoje={hojeDaGrade} voce={dados.voce.editor} irPara={irPara} abrir={abrir} comSobra={comSobra} />
          )}
        </>
      )}
    </div>
  );
}

/** "Mostrar o código das versões" (#152), na própria Pauta: a mesma opção do menu do perfil, lembrada por pessoa. */
function InterruptorDoCodigo() {
  const ligado = useCodigoDasVersoes();
  return (
    <Interruptor ligado={ligado} mudar={(l) => void lembrarCodigoDasVersoes(l)} className="pauta-interruptor">
      Mostrar o código das versões
    </Interruptor>
  );
}

/** A Pauta da edição: a Semana ou o Dia (#97), pelo endereço. */
export function Pauta({ semana, dia, irPara, voltar, topo, volta, montar }: Props) {
  const visao = dia !== undefined ? 'dia' : 'semana';
  // "hoje" do Dia é o dia da pauta que está correndo (às 2h, ainda o de ontem); a grade da Semana marca o do calendário
  const [hojeDaGrade, setHojeDaGrade] = useState(() => diaEmSaoPaulo());
  const [hoje, setHoje] = useState(() => diaDaPautaAgora());
  useReleitura(useCallback(() => (setHoje(diaDaPautaAgora()), setHojeDaGrade(diaEmSaoPaulo())), []));
  const segunda = visao === 'dia' ? segundaDaSemana(diaOuHoje(dia ?? '', hoje), hoje) : segundaDaSemana(semana ?? '', hojeDaGrade);
  const qual = visao === 'dia' ? diaOuHoje(dia ?? '', hoje) : segunda;
  const desta = segundaDaSemana(hojeDaGrade, hojeDaGrade);
  const { semanas, falha, tentar, reler } = useSemanas(segunda);
  // #297: o card apagado no card aberto (e o desfazer) relê a pauta
  useRelerQuandoMudar(reler);
  const [busca, setBusca] = useBuscaDaTela();
  const [aberta, setAberta] = useState<ClaqueteNaTela | null>(null);
  const fecharFicha = useCallback(() => setAberta(null), []);
  const abrir: AbrirClaquete = useCallback((linha, origem, peloLapis = false) => setAberta({ linha, origem, peloLapis }), []);

  // ← e → trocam de dia ou de semana (fora dos campos de digitar e com a ficha fechada)
  const ir = useCallback(
    (n: -1 | 1) => {
      if (visao === 'dia') irPara({ dia: diaVizinho(qual, n) });
      else {
        const s = semanaVizinha(segunda, n);
        irPara({ semana: s === desta ? undefined : s });
      }
    },
    [visao, qual, segunda, desta, irPara],
  );
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (aberta || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement | null)?.closest('input, textarea, select, [role="dialog"], [role="menu"]')) return;
      if (e.key === 'ArrowLeft') ir(-1);
      if (e.key === 'ArrowRight') ir(1);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [ir, aberta]);
  // o gesto de lado (dois dedos no trackpad, o dedo no celular) anda como as setas: na Semana, uma semana; no Dia, um dia (#230)
  const pagina = useRef<HTMLElement>(null);
  useGestoDaSemana(pagina, ir, { ligado: !aberta && !falha, sinal: '.desliza' });

  const atual = semanas[segunda] ?? null;
  // o período na tela (o que a troca já mostra, #170): o seletor de datas e o resumo contam até ele quando o novo
  // entra. A troca de visão monta o corpo de novo, já no período pedido
  const [naTela, setNaTela] = useState({ visao, dia: qual });
  const aoMostrar = useCallback((d: string) => setNaTela((t) => (t.visao === visao && t.dia === d ? t : { visao, dia: d })), [visao]);
  const diaNaTela = !falha && naTela.visao === visao ? naTela.dia : qual;
  const segundaNaTela = segundaDaSemana(diaNaTela, hoje);
  // o resumo é o da semana na tela; enquanto ela ainda não chegou, o de antes fica (e conta quando ela chega)
  const ultimaLida = useRef<Semana | null>(null);
  const lidaNaTela = semanas[segundaNaTela] ?? ultimaLida.current;
  ultimaLida.current = lidaNaTela;
  // a busca e a ficha olham a pauta lida: a semana à vista e as vizinhas
  const lidas = useMemo(() => [-1, 0, 1].flatMap((n) => semanas[semanaVizinha(segunda, n)]?.linhas ?? []), [semanas, segunda]);
  // a volta de um roteiro aberto daqui (#228): com a pauta lida, a rolagem de antes e a ficha aberta de novo, crescendo
  // do card dela; a ficha aberta fica anunciada para a próxima saída
  useFichaParaAVolta(aberta?.linha.id);
  const lidasAgora = useRef(lidas);
  lidasAgora.current = lidas;
  const voltou = useRef(!volta);
  useEffect(() => {
    if (voltou.current || !atual) return;
    voltou.current = true;
    rolarQuandoCouber(volta!.rolagem, () => {
      const linha = volta!.ficha ? lidasAgora.current.find((l) => l.id === volta!.ficha) : undefined;
      if (linha) setAberta({ linha, origem: document.querySelector<HTMLElement>(`.pauta-item[data-linha="${CSS.escape(linha.id)}"]`), peloLapis: false });
    });
  }, [atual, volta]);
  const escalas = useMemo(() => [-1, 0, 1].flatMap((n) => semanas[semanaVizinha(segunda, n)]?.escala ?? []), [semanas, segunda]);
  // a claquete provavelmente editada, nos dias que passaram (#207): sobre todas as semanas já lidas
  const reaparicoes = useMemo(() => {
    const todas = Object.values(semanas);
    return reaparicoesNaPauta(
      todas.flatMap((s) => s.linhas),
      { hoje, diasLidos: new Set(todas.flatMap((s) => s.dias)) },
    );
  }, [semanas, hoje]);
  const ehHoje = visao === 'dia' ? qual === hoje : segunda === desta;
  const sentido = useSentidoDaTroca(qual);
  return (
    <ReaparicoesDaPauta.Provider value={reaparicoes}>
      <div className="pagina pauta">
        {/* a linha do logo da fila, parada entre as telas (#159); sem ela, a volta para a fila */}
        {topo ?? (
          <header className="cad-topo">
            <button className="voltar-cad" onClick={voltar}>
              <Icone nome="voltar" tam={16} /> Fila
            </button>
            <Marca />
            <span />
          </header>
        )}
        <main className="pauta-pagina" ref={pagina}>
          <ContagemDaSemana segunda={segundaNaTela}>
            <div className="pauta-cabeca">
              <h1>Pauta da edição</h1>
              <div className="pauta-controles">
                {/* o Montar a pauta (#286): saiu do topo e mora aqui, como no protótipo; só quem monta a pauta vê */}
                {montar && (
                  <button type="button" className="botao primario pauta-ir-montar" onClick={montar}>
                    Montar a pauta <span aria-hidden="true">→</span>
                  </button>
                )}
                {/* o Dia abre em hoje, quando hoje é desta semana; senão, na segunda */}
                <VisaoDaPauta visao={visao} semana={() => irPara({ semana: segunda === desta ? undefined : segunda })} dia={() => irPara({ dia: visao === 'dia' ? qual : diasDaSemana(segunda).includes(hoje) ? '' : segunda })} />
                <InterruptorDoCodigo />
                {/* a busca da Pauta: a lupa é a da barra do topo, no lugar de todas (#209) */}
                <BuscaDaTela valor={busca} mudar={setBusca} ativa={!aberta} dica="Buscar claquete, atração ou editor" rotulo="Buscar na pauta" />
                <nav className="pauta-nav nav-do-tempo" aria-label={visao === 'dia' ? 'Dia' : 'Semana'}>
                  {/* o "voltar para hoje" da agenda (#171): aparece quando o dia ou a semana não é o de hoje */}
                  <VoltarParaHoje ver={!ehHoje} sentido={sentido} voltar={() => irPara(visao === 'dia' ? { dia: '' } : {})} abreVaga />
                  <button type="button" className="botao-icone" aria-label={visao === 'dia' ? 'Dia anterior' : 'Semana anterior'} title={`${visao === 'dia' ? 'Dia anterior' : 'Semana anterior'} (←)`} onClick={() => ir(-1)}>
                    <Icone nome="voltar" tam={16} traco={2.2} />
                  </button>
                  <PeriodoDaPauta key={visao} visao={visao} dia={visao === 'dia' ? diaNaTela : segundaNaTela} />
                  <button type="button" className="botao-icone" aria-label={visao === 'dia' ? 'Próximo dia' : 'Próxima semana'} title={`${visao === 'dia' ? 'Próximo dia' : 'Próxima semana'} (→)`} onClick={() => ir(1)}>
                    <Icone nome="direita" tam={16} traco={2.2} />
                  </button>
                </nav>
              </div>
            </div>
            {!falha && <SobreALeitura leitura={lidaNaTela} />}
            <AchadosDaBusca termo={busca} linhas={lidas} hoje={hoje} irPara={irPara} abrir={abrir} />
            {falha ? (
              <p className="pauta-falha" role="alert">
                {falha}{' '}
                <button className="botao-texto" onClick={tentar}>
                  Tentar de novo
                </button>
              </p>
            ) : (
              <CorpoDaPauta key={visao} visao={visao} alvo={qual} semanas={semanas} hojeDaGrade={hojeDaGrade} hoje={hoje} irPara={irPara} abrir={abrir} aoMostrar={aoMostrar} />
            )}
          </ContagemDaSemana>
        </main>
        {aberta && <ClaqueteAberta aberta={aberta} linhas={lidas.length ? lidas : [aberta.linha]} hoje={hoje} voce={atual?.voce.editor} escala={escalas} fechar={fecharFicha} reler={reler} />}
      </div>
    </ReaparicoesDaPauta.Provider>
  );
}
