import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { TituloDaPagina } from './TituloDaPagina';
import { useRelerQuandoMudar } from './apagarDoCard';
import { lembrarCodigoDasVersoes, lerSemanaDaPauta, souCoordenacao } from '../dados/armazenamento';
import { apelidoDaProducao, useApelidos, versoesAMaoDaProducao } from '../dados/apelidos';
import { apelidoDaLinhaDaPauta } from '../modelo/transformacoes';
import { buscarNaPauta, reaparicoesNaPauta, diaDaPautaAgora, diaOuHoje, diasDaSemana, diaVizinho, segundaDaSemana, semanaVizinha, veOQueSobrou, type LeituraDaPauta, type LinhaDaPauta, type SemanaDaPauta } from '../modelo/pauta';
import { claquetesDoDia, diaDoMontar } from '../modelo/pautaNaSanfona';
import { diaEscolhidoNaSanfona } from '../modelo/sanfona';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { useCodigoDasVersoes } from './CodigoDasVersoes';
import { Icone } from './icones';
import { ListaDaPauta, MesaDaPauta, RecadoDoDia } from './MesaDaPauta';
import { DiaAbertoDaPauta, DiaFechadoDaPauta } from './PautaNaSanfona';
import { ParaEscalarNaPauta } from './ParaEscalarNaPauta';
import { SanfonaDaSemana, useFaixaDaSanfona } from './SanfonaDaSemana';
import { FalhaDaLeitura, Interruptor, Marca, NadaNaBusca, useSaida } from './pecas';
import { useDeslize, Vagas } from './vagas';
import { periodoPorExtenso, posicaoNaContagem } from './fila';
import { Periodo, useContagemDoPeriodo, useEsmaeceAoMudar, useSentidoDaTroca, VoltarParaHoje } from './topoDaAgenda';
import { ClaqueteAberta, EditorNaPauta, ReaparicoesDaPauta, SobreALeitura, comAEditadaPelasVersoes, diaEscrito, hashDaPauta, relativoA, useAgoraDoMinuto, useReleitura, type AbrirClaquete, type ClaqueteNaTela, type EnderecoDaPauta } from './pecasDaPauta';
import { useGestoDaSemana } from './gestoDaSemana';
import { diaDoNumero, EIXO_DA_SEMANA, numeroDoDia, periodoDaPautaNaContagem, SemanaQueConta } from './trocaDaPauta';
import { useDiaNaTroca, useSemanaPedida } from './trocaDeSemana';
import { LugarGuardado } from './LugarGuardado';
import { rolarQuandoCouber, useFichaParaAVolta, type Volta } from './volta';
import { VERSAO_MUDOU, esquecerAsMudadas, useMudadasDasVersoes } from './versoesMontadas';
import './pauta.css';

/* A Pauta da edição (#94), no desenho do mock-up que o usuário aprovou (#162) e na sanfona da semana (#378, o protótipo
   aprovado da rodada 7 do #353). No alto, o título e os controles: o Montar a pauta (de quem monta), "Mostrar o código
   das versões", a busca (a lupa do topo) e a semana com Hoje, o anterior e o próximo (← →). Embaixo, o recado e o "Minha
   pauta" do dia escolhido (MesaDaPauta) e a sanfona da semana (SanfonaDaSemana): os 7 dias lado a lado, o escolhido
   largo, com os turnos, o que sobrou, os Ausentes e os Designers do dia (PautaNaSanfona.tsx). O dia escolhido vai no
   endereço (#/pauta/dia/AAAA-MM-DD); sem ele, hoje (ou a segunda, noutra semana).
   As claquetes são os cards da agenda: o hover sem sublinhado, o clique que abre a ficha no card aberto do centro
   (CardAberto, a alternativa A do #160), o lápis do apelido e o clique direito. Trocar de semana troca só o
   conteúdo dos dias, para o lado da navegação, no mesmo dia da semana (trocaDeSemana.ts); trocar de dia abre o dia no
   lugar.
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
  /** o Montar a pauta (#286), na cabeça da Pauta, como no protótipo: só para quem monta a pauta (sem ela, nada); o dia
      '' é amanhã */
  montar?: (dia: string) => void;
}

type Semana = SemanaDaPauta & LeituraDaPauta;

/** O que a troca de semana mostra agora: a segunda da semana na sanfona e a do período escrito no seletor. */
type SemanaNaTela = { segunda: string; periodo: string };

/** Quantas partes o dia aberto da Pauta ocupa na sanfona (os fechados, uma cada): o protótipo aprovado (#378). */
const PESO_DO_DIA_ABERTO = 4.8;

/** A semana na tela conta até `segunda` (SemanaQueConta): o período da Semana, os números do cabeçalho da grade e os
    da fita do Dia contam juntos, como o período e os dias da agenda no computador (#170). Só quem lê a contagem
    renderiza a cada quadro; o resto da página não. */
function ContagemDaSemana({ segunda, children }: { segunda: string; children: ReactNode }) {
  const contagem = useContagemDoPeriodo(EIXO_DA_SEMANA, numeroDoDia(segunda));
  const { de, para, p } = contagem;
  const valor = useMemo(() => ({ contagem: { de, para, p }, inicio: posicaoNaContagem(EIXO_DA_SEMANA, de, para, p), contando: p < 1 }), [de, para, p]);
  return <SemanaQueConta.Provider value={valor}>{children}</SemanaQueConta.Provider>;
}

/** O período da semana na Pauta, com o período da agenda (topoDaAgenda.tsx: Periodo): "30 nov – 6 dez",
    contando junto com a troca de semana. Os dias contam pelas datas; na virada do mês, os meses apagam e
    voltam; a caixa tem largura fixa, e as setas não andam. Com o movimento reduzido, só esmaece. O texto
    parado vai para o leitor de tela à parte (a contagem não é anunciada). */
function PeriodoDaPauta({ segunda }: { segunda: string }) {
  const semana = useContext(SemanaQueConta);
  const parada = useContagemDoPeriodo(EIXO_DA_SEMANA, numeroDoDia(segunda));
  const c = semana ? semana.contagem : parada;
  const el = useRef<HTMLSpanElement>(null);
  useEsmaeceAoMudar(el, segunda);
  return (
    <>
      <span ref={el} className="pauta-periodo" aria-hidden="true">
        <Periodo {...periodoDaPautaNaContagem('semana', c.de, c.para, c.p)} />
      </span>
      <span className="pauta-leitor" aria-live="polite">
        {periodoPorExtenso(diasDaSemana(segunda)[0], diasDaSemana(segunda)[6])}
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

/** Os achados da busca, na semana à vista e nas vizinhas: por dia, com o editor de cada um. Aparece e some recolhendo. */
function AchadosDaBusca({ termo, linhas, hoje, irPara, abrir }: { termo: string; linhas: readonly LinhaDaPauta[]; hoje: string; irPara: Props['irPara']; abrir: AbrirClaquete }) {
  useApelidos();
  const limpo = termo.trim();
  const saindo = useSaida(!!limpo, 260);
  // enquanto recolhe, o painel guarda o último termo
  const [ultimo, setUltimo] = useState(limpo);
  if (limpo && limpo !== ultimo) setUltimo(limpo);
  const mostrado = limpo || ultimo;
  const achados = useMemo(() => buscarNaPauta(linhas, mostrado, (l) => (l.tipo === 'claquete' ? apelidoDaLinhaDaPauta(l, (id) => ({ apelido: apelidoDaProducao(id), mao: versoesAMaoDaProducao(id) })).apelido : '')), [linhas, mostrado]);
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

/** O que troca com a semana: o miolo dos dias e, no alto, o recado e o que o "Minha pauta" diz do dia escolhido. O resto
    (os cabeçalhos dos dias, as caixas, o "para escalar") fica parado. */
const DA_SEMANA_NA_PAUTA = '.sanfona-rolo, .sanfona-so-o-dia > *, .pauta-recado, .pauta-minha-meta, .pauta-minha .pauta-conta, .pauta-minha > :not(.pauta-minha-topo)';

/** O recado e o "Minha pauta" do dia escolhido e a sanfona da semana (#378). A troca do dia escolhido não desliza: a
    sanfona abre o dia no lugar. */
function CorpoDaPauta({ segunda: alvo, pedido, semanas, hoje, irPara, abrir, aoMostrar, busca, reler }: { segunda: string; pedido: string | undefined; semanas: Record<string, Semana>; hoje: string; irPara: Props['irPara']; abrir: AbrirClaquete; aoMostrar: (na: SemanaNaTela) => void; busca: string; reler: () => void }) {
  const raiz = useRef<HTMLDivElement>(null);
  // a semana que ainda não chegou não tira a de antes da tela: ela fica, esmaecida, até a nova estar lida
  const lida = !!semanas[alvo];
  const troca = useSemanaPedida(raiz, numeroDoDia(alvo), DA_SEMANA_NA_PAUTA, lida);
  const segunda = diaDoNumero(troca.mostrada);
  // o período e o resumo do alto contam quando a semana nova entra (como a agenda: depois que a antiga sai) ou, quando
  // ela demora, já no toque
  const periodo = diaDoNumero(troca.periodo);
  useLayoutEffect(() => aoMostrar({ periodo, segunda }), [periodo, segunda, aoMostrar]);
  const dados = semanas[segunda];
  const agora = useAgoraDoMinuto();
  // a estreia (a pauta que chega): os cards em cascata pelo CSS; depois, quem mexe é a troca
  const [estreia, setEstreia] = useState<'antes' | 'agora' | 'depois'>('antes');
  useEffect(() => {
    if (!dados || estreia !== 'antes') return;
    setEstreia('agora');
    const t = setTimeout(() => setEstreia('depois'), 700);
    return () => clearTimeout(t);
  }, [dados]); // eslint-disable-line react-hooks/exhaustive-deps
  const dias = diasDaSemana(segunda);
  const aberto = useDiaNaTroca(diaEscolhidoNaSanfona(dias, pedido, hoje), dias, segunda === alvo);
  // só no celular o dia escolhido troca de uma vez; nas outras larguras, a sanfona anima as colunas
  const celular = useFaixaDaSanfona() === 'celular';
  // o que sobrou sem editor (o cartão do dia), só para a coordenação e os editores (#172)
  const comSobra = !!dados && veOQueSobrou({ coordenacao: souCoordenacao(), editor: dados.voce.editor });
  return (
    <div className={`pauta-corpo${estreia === 'depois' ? '' : ' estreia'}`} ref={raiz} aria-busy={!lida}>
      {!dados ? (
        <p className="pauta-lendo">Lendo a pauta…</p>
      ) : (
        <>
          <LugarGuardado segura={!troca.assentou} vez={aberto}>
            <RecadoDoDia linhas={dados.linhas} dia={aberto} hoje={hoje} />
          </LugarGuardado>
          <LugarGuardado segura={!troca.assentou} vez={aberto}>
            <MesaDaPauta linhas={dados.linhas} dia={aberto} voce={dados.voce.editor} fora={dados.fora} escala={dados.escala} abrir={abrir} />
          </LugarGuardado>
          <ComParaEscalar dia={aberto} linhas={dados.linhas} escala={dados.escala} escalados={dados.origem === 'promeiro'} busca={busca} reler={reler}>
          <LugarGuardado segura={!troca.assentou} vez={celular ? aberto : undefined}>
            <SanfonaDaSemana
              dias={dias}
              aberto={aberto}
              hoje={hoje}
              peso={PESO_DO_DIA_ABERTO}
              rotulo="Dias da pauta"
              className="pauta-sanfona"
              escolher={(d) => irPara({ dia: d })}
              conta={(d) => {
                const n = claquetesDoDia(dados.linhas, d, comSobra).length;
                return { n, rotulo: `${n} ${n === 1 ? 'claquete' : 'claquetes'}` };
              }}
              vazio="nada ainda"
              alturaNaTela
              corpoAberto={(d, { passou }) => <DiaAbertoDaPauta linhas={dados.linhas} dia={d} passou={passou} voce={dados.voce.editor} comSobra={comSobra} escala={dados.escala} turnos={dados.turnos} fora={dados.fora} abrir={abrir} agora={agora} />}
              corpoFechado={(d) => <DiaFechadoDaPauta linhas={dados.linhas} dia={d} voce={dados.voce.editor} comSobra={comSobra} />}
            />
          </LugarGuardado>
          </ComParaEscalar>
        </>
      )}
    </div>
  );
}

/** "Para escalar" (#424): só para quem monta a pauta; para os outros, a sanfona como sempre. */
function ComParaEscalar({ children, ...p }: { dia: string; linhas: readonly LinhaDaPauta[]; escala?: Semana['escala']; escalados: boolean; busca: string; reler: () => void; children: ReactNode }) {
  if (!souCoordenacao()) return <>{children}</>;
  return <ParaEscalarNaPauta {...p}>{children}</ParaEscalarNaPauta>;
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
  // "hoje" é o dia da pauta que está correndo (às 2h, ainda o de ontem)
  const [hoje, setHoje] = useState(() => diaDaPautaAgora());
  useReleitura(useCallback(() => setHoje(diaDaPautaAgora()), []));
  // a semana: a do dia pedido (#/pauta/dia/AAAA-MM-DD) ou a pedida (#/pauta/semana/AAAA-MM-DD); sem nada, a de hoje
  const segunda = dia ? segundaDaSemana(diaOuHoje(dia, hoje), hoje) : segundaDaSemana(semana ?? '', hoje);
  const desta = segundaDaSemana(hoje, hoje);
  const aberto = diaEscolhidoNaSanfona(diasDaSemana(segunda), dia, hoje);
  const { semanas, falha, tentar, reler } = useSemanas(segunda);
  // #297: o card apagado no card aberto (e o desfazer) relê a pauta
  useRelerQuandoMudar(reler);
  const [busca, setBusca] = useBuscaDaTela();
  const [aberta, setAberta] = useState<ClaqueteNaTela | null>(null);
  const fecharFicha = useCallback(() => setAberta(null), []);
  const abrir: AbrirClaquete = useCallback((linha, origem, peloLapis = false) => setAberta({ linha, origem, peloLapis }), []);

  // ← e → trocam de semana, como as setas do alto (fora dos campos de digitar e com a ficha fechada). O dia da semana
  // aberto continua o mesmo: a coluna larga fica no lugar
  const ir = useCallback(
    (n: -1 | 1) => {
      const d = diaVizinho(aberto, 7 * n);
      irPara(d === hoje ? {} : { dia: d });
    },
    [aberto, hoje, irPara],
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
  // o gesto de lado (dois dedos no trackpad, o dedo no celular) anda como as setas: uma semana (#230)
  const pagina = useRef<HTMLElement>(null);
  useGestoDaSemana(pagina, ir, { ligado: !aberta && !falha, sinal: DA_SEMANA_NA_PAUTA });

  const atual = semanas[segunda] ?? null;
  // o período na tela (o que a troca já mostra, #170): o seletor de datas e o resumo contam até ele quando o novo
  // entra
  const [naTela, setNaTela] = useState<SemanaNaTela>({ periodo: segunda, segunda });
  const segundaNaTela = falha ? segunda : naTela.periodo;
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
  // a claquete provavelmente editada, nos dias que passaram (#207): sobre todas as semanas já lidas
  // #407: a editada da claquete com versões é a das versões (só com todas montadas); a letra tocada muda na hora, e a
  // Pauta relê (a editada da posição e o card aberto acompanham)
  const mudadasDasVersoes = useMudadasDasVersoes();
  // a pauta relida já traz as versões do servidor: as mudadas na tela saem
  useEffect(() => esquecerAsMudadas(), [semanas]);
  useEffect(() => {
    window.addEventListener(VERSAO_MUDOU, reler);
    return () => window.removeEventListener(VERSAO_MUDOU, reler);
  }, [reler]);
  const reaparicoes = useMemo(() => {
    void mudadasDasVersoes;
    const todas = Object.values(semanas);
    return reaparicoesNaPauta(
      todas.flatMap((s) => s.linhas).map(comAEditadaPelasVersoes),
      { hoje, diasLidos: new Set(todas.flatMap((s) => s.dias)) },
    );
  }, [semanas, hoje, mudadasDasVersoes]);
  // numa sequência de toques que passa por hoje, o "voltar para hoje" não some e volta: vale a semana que está na tela
  const ehHoje = segunda === desta && aberto === hoje && (!!falha || naTela.segunda === desta);
  const sentido = useSentidoDaTroca(aberto);
  return (
    <ReaparicoesDaPauta.Provider value={reaparicoes}>
      <EditorNaPauta.Provider value={lidaNaTela?.voce.editor ?? null}>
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
              <TituloDaPagina>Pauta da edição</TituloDaPagina>
              <div className="pauta-controles">
                {/* o Montar a pauta (#286): saiu do topo e mora aqui, como no protótipo; só quem monta a pauta vê. Abre no
                    dia do rascunho que espera publicar (#589), senão em amanhã */}
                {montar && (
                  <button type="button" className="botao primario pauta-ir-montar" onClick={() => montar(diaDoMontar(lidas, aberto, hoje))}>
                    Montar a pauta <span aria-hidden="true">→</span>
                  </button>
                )}
                <InterruptorDoCodigo />
                {/* a busca da Pauta: a lupa é a da barra do topo, no lugar de todas (#209) */}
                <BuscaDaTela valor={busca} mudar={setBusca} ativa={!aberta} dica="Buscar claquete, atração ou editor" rotulo="Buscar na pauta" />
                <nav className="pauta-nav nav-do-tempo" aria-label="Semana">
                  {/* o "voltar para hoje" da agenda (#171): aparece quando a semana ou o dia aberto não é o de hoje */}
                  <VoltarParaHoje ver={!ehHoje} sentido={sentido} voltar={() => irPara({})} />
                  <button type="button" className="botao-icone" aria-label="Semana anterior" title="Semana anterior (←)" onClick={() => ir(-1)}>
                    <Icone nome="voltar" tam={16} traco={2.2} />
                  </button>
                  <PeriodoDaPauta segunda={segundaNaTela} />
                  <button type="button" className="botao-icone" aria-label="Próxima semana" title="Próxima semana (→)" onClick={() => ir(1)}>
                    <Icone nome="direita" tam={16} traco={2.2} />
                  </button>
                </nav>
              </div>
            </div>
            {!falha && <SobreALeitura leitura={lidaNaTela} />}
            <AchadosDaBusca termo={busca} linhas={lidas} hoje={hoje} irPara={irPara} abrir={abrir} />
            {falha ? (
              <FalhaDaLeitura className="pauta-falha" tentar={tentar}>
                {falha}
              </FalhaDaLeitura>
            ) : (
              <CorpoDaPauta segunda={segunda} pedido={dia} semanas={semanas} hoje={hoje} irPara={irPara} abrir={abrir} aoMostrar={setNaTela} busca={busca} reler={reler} />
            )}
          </ContagemDaSemana>
        </main>
        {aberta && <ClaqueteAberta aberta={aberta} linhas={lidas.length ? lidas : [aberta.linha]} hoje={hoje} voce={atual?.voce.editor} fechar={fecharFicha} reler={reler} />}
      </div>
      </EditorNaPauta.Provider>
    </ReaparicoesDaPauta.Provider>
  );
}
