import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { TituloDaPagina } from './TituloDaPagina';
import { useRelerQuandoMudar } from './apagarDoCard';
import { lembrarCodigoDasVersoes, lerSemanaDaPauta, souCoordenacao } from '../dados/armazenamento';
import { apelidoDaProducao, useApelidos, versoesAMaoDaProducao } from '../dados/apelidos';
import { apelidoDaLinhaDaPauta } from '../modelo/transformacoes';
import { buscarNaPauta, reaparicoesNaPauta, diaDaPautaAgora, diaOuHoje, diasDaSemana, diaVizinho, segundaDaSemana, semanaVizinha, veOQueSobrou, type LeituraDaPauta, type LinhaDaPauta, type SemanaDaPauta } from '../modelo/pauta';
import { diaDoMontar } from '../modelo/pautaNaSanfona';
import { diaEscolhidoNaSanfona } from '../modelo/sanfona';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { CartaoComFios } from './CartaoComFios';
import { useCodigoDasVersoes } from './CodigoDasVersoes';
import { Icone } from './icones';
import { diaCurto } from './ListaParaEscalar';
import { DiaAbertoDaPauta, DiaFechadoDaPauta } from './PautaNaSanfona';
import { destinosDoDia, ParaEscalarNaPauta, useParaEscalar, type ClaqueteSemDia } from './ParaEscalarNaPauta';
import { SanfonaDaSemana, useFaixaDaSanfona } from './SanfonaDaSemana';
import { FalhaDaLeitura, Interruptor, Marca, NadaNaBusca, useSaida } from './pecas';
import { PessoaNoCard } from './pecasDoCard';
import { useDeslize, Vagas } from './vagas';
import { ItemQueAbre, NumeroQueConta, PeriodoQueConta, SetasDoPeriodo, TopoDaAgenda, useSentidoDaTroca, VoltarParaHoje } from './topoDaAgenda';
import { ClaqueteAberta, CopiaDeReserva, EditorNaPauta, ItemDaPauta, ReaparicoesDaPauta, comAEditadaPelasVersoes, hashDaPauta, horaEscrita, relativoA, useAgoraDoMinuto, useReleitura, type AbrirClaquete, type ClaqueteNaTela, type ComoAbrir, type EnderecoDaPauta } from './pecasDaPauta';
import { useGestoDaSemana } from './gestoDaSemana';
import { useClaqueteDosDoisLados, useDiaDoComeco, useFundoDoCabecalho } from './paginaDaPauta';
import { diaDoNumero, EIXO_DA_SEMANA, numeroDoDia } from './trocaDaPauta';
import { useDiaNaTroca, useSemanaPedida } from './trocaDeSemana';
import { LugarGuardado } from './LugarGuardado';
import { rolarQuandoCouber, useFichaParaAVolta, type Volta } from './volta';
import { VERSAO_MUDOU, esquecerAsMudadas, useMudadasDasVersoes } from './versoesMontadas';
import './pauta.css';

/* A Pauta (#94, #162, #378), no desenho aprovado no protótipo `pauta-do-dia` (docs/revisoes/pauta.md). O que é da página
   fica em cima: o título, o interruptor do código das versões, o Montar a pauta (de quem monta), a busca (a lupa do topo)
   e o Para escalar. Embaixo, o seletor da semana, no desenho da Agenda da Fila, e a sanfona dos 7 dias
   (SanfonaDaSemana): o escolhido largo, com o recado, a Edição e o Design lado a lado (PautaNaSanfona.tsx). O dia
   escolhido vai no endereço (#/pauta/dia/AAAA-MM-DD); sem ele, hoje (ou a segunda, noutra semana).
   Só a página rola, com os cabeçalhos dos dias presos no alto (paginaDaPauta.ts). Trocar de semana troca só o conteúdo dos
   dias, para o lado da navegação, no mesmo dia da semana (trocaDeSemana.ts); trocar de dia abre o dia no lugar.
   A pauta é lida por semana, com a semana à vista e as vizinhas guardadas para a busca; a releitura é a cada minuto (#99),
   com a cópia de reserva e o resumo do administrador. */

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

/** Quantas partes o dia aberto da Pauta ocupa no tablet (os fechados, uma cada). */
const PESO_DO_DIA_ABERTO = 4.8;

/** A pauta lida por semana: a semana à vista e, para a busca e a troca sem espera, as vizinhas; quem monta a pauta
    (`adiante`) lê também desta em diante, para o "Pôr em…" de qualquer claquete do Para escalar. A releitura (#99) não
    apaga a que está à vista quando falha. */
function useSemanas(segunda: string, desta: string, adiante: boolean) {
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
          // as outras, depois da semana à vista
          const outras = new Set([semanaVizinha(segunda, -1), semanaVizinha(segunda, 1), ...(adiante ? [desta, semanaVizinha(desta, 1), semanaVizinha(desta, 2)] : [])]);
          outras.delete(segunda);
          for (const s of outras) void ler(s, releitura)?.catch(() => undefined);
        })
        .catch((e) => releitura || setFalha(e instanceof Error ? e.message : String(e)));
    },
    [segunda, desta, adiante, ler],
  );
  useEffect(() => carregar(), [carregar]);
  useReleitura(useCallback(() => carregar(true), [carregar]));
  const tentar = useCallback(() => {
    pedidas.current.delete(segunda);
    carregar();
  }, [segunda, carregar]);
  return { semanas, falha, tentar, reler: useCallback(() => carregar(true), [carregar]) };
}

/** A semana como a pessoa a vê (#172): as claquetes sem editor são de quem monta a pauta e dos editores. Para o designer
    e quem só lê, elas ficam fora do dia, da conta e dos designers. */
function soOQueVe(s: Semana | undefined): Semana | undefined {
  if (!s || veOQueSobrou({ coordenacao: souCoordenacao(), editor: s.voce.editor })) return s;
  return { ...s, linhas: s.linhas.filter((l) => l.editor || l.tipo !== 'claquete') };
}

const plural = (n: number) => `${n} ${n === 1 ? 'claquete' : 'claquetes'}`;

/** Os achados da busca, na semana à vista e nas vizinhas: um cartão por dia, com o editor de cada claquete. O total soma os
    da lista Para escalar (`noParaEscalar`), que já mostra os dela com o "Pôr em…". Aparece e some recolhendo. */
function AchadosDaBusca({ termo, linhas, noParaEscalar, hoje, irPara, abrir }: { termo: string; linhas: readonly LinhaDaPauta[]; noParaEscalar: number; hoje: string; irPara: Props['irPara']; abrir: AbrirClaquete }) {
  useApelidos();
  const limpo = termo.trim();
  const saindo = useSaida(!!limpo, 260);
  // enquanto recolhe, o painel guarda o último termo
  const [ultimo, setUltimo] = useState(limpo);
  if (limpo && limpo !== ultimo) setUltimo(limpo);
  const mostrado = limpo || ultimo;
  const monta = souCoordenacao();
  const achados = useMemo(() => {
    const doApelido = (l: LinhaDaPauta) => apelidoDaLinhaDaPauta(l, (id) => ({ apelido: apelidoDaProducao(id), mao: versoesAMaoDaProducao(id) })).apelido;
    const todos = buscarNaPauta(linhas, mostrado, (l) => (l.tipo === 'claquete' ? [doApelido(l), ...(l.producoes ?? []).flatMap((p) => p.designers)].join(' ') : ''));
    return monta ? todos.filter((l) => l.editor || l.dia < hoje) : todos;
  }, [linhas, mostrado, monta, hoje]);
  const porDia = [...new Set(achados.map((l) => l.dia))].sort();
  // a cada letra, o achado que entra abre a vaga e o que sai fecha; os dias são uma grade: os que ficam deslizam (#261)
  const dias = useRef<HTMLOListElement>(null);
  useDeslize(dias, ':scope > li > .vaga-dentro > [data-card]', achados.map((l) => l.id).join(','), true);
  if (!limpo && !saindo) return null;
  const total = achados.length + noParaEscalar;
  return (
    <section className={`pauta-achados${saindo ? ' saindo' : ''}`} aria-label="Achados da busca" aria-live="polite">
      <div className="pauta-achados-dentro">
        <p className="pauta-achados-topo">
          <b>{total ? `${total} ${total === 1 ? 'achada' : 'achadas'}` : 'Nada'}</b> para “{mostrado}”, na semana à vista e nas vizinhas{noParaEscalar > 0 && `, com ${noParaEscalar} para escalar`}
        </p>
        {!total && <NadaNaBusca termo={mostrado} onde="por aqui" className="pauta-nada" />}
        <ol className="pauta-achados-dias" ref={dias}>
          <Vagas como="li" itens={porDia} chave={(d) => d}>
            {(d) => {
              const doDia = achados.filter((l) => l.dia === d);
              return (
                <div className="pauta-achados-dia" data-card={d}>
                  <CartaoComFios
                    nivel="h4"
                    titulo={diaCurto(d)}
                    n={doDia.length}
                    rotulo={plural(doDia.length)}
                    acao={
                      <a className="botao-texto" href={hashDaPauta({ dia: d })} onClick={(e) => (e.preventDefault(), irPara({ dia: d }))}>
                        {relativoA(hoje, d) || 'abrir o dia'}
                      </a>
                    }
                  >
                    <Vagas como="li" itens={doDia} chave={(l) => l.id}>
                      {(l) => (
                        <div className="pauta-turno-editor pauta-achado">
                          <div className="pauta-turno-editor-topo">
                            {l.editor ? (
                              <PessoaNoCard p={{ nome: l.editor, email: '', papel: 'Editor' }} neutra />
                            ) : (
                              <span className="pauta-achado-sem">
                                <span className="cu-bolinha vaga" aria-hidden="true" />
                                para escalar
                              </span>
                            )}
                          </div>
                          <div className="pauta-turno-editor-corpo">
                            <ItemDaPauta linha={l} abrir={abrir} />
                          </div>
                        </div>
                      )}
                    </Vagas>
                  </CartaoComFios>
                </div>
              );
            }}
          </Vagas>
        </ol>
      </div>
    </section>
  );
}

/** A conta da semana, para o administrador, no lugar da conta da Agenda. O número vai no fim: a hora não anda quando ele
    muda ou some na troca de semana. */
function ResumoDaSemana({ r }: { r: LeituraDaPauta['resumo'] }) {
  if (!r) return null;
  return (
    <span className="pauta-resumo">
      {r.alteradoEm && `alterada às ${horaEscrita(r.alteradoEm)}`}
      <ItemQueAbre ver={r.semCard > 0} classe="">
        {r.alteradoEm && ' · '}
        <b>
          <NumeroQueConta valor={r.semCard} um="sem card" varios="sem card" />
        </b>
      </ItemQueAbre>
    </span>
  );
}

/** O que troca com a semana: o miolo dos dias. O resto (o seletor, os cabeçalhos dos dias, as caixas, o "Para escalar")
    fica parado. */
const DA_SEMANA_NA_PAUTA = '.sanfona-miolo, .sanfona-so-o-dia > *';

interface PropsDoCorpo {
  segunda: string;
  desta: string;
  pedido: string | undefined;
  semanas: Record<string, Semana>;
  falha: string;
  tentar: () => void;
  hoje: string;
  irPara: Props['irPara'];
  ir: (n: -1 | 1) => void;
  abrir: AbrirClaquete;
  semDia: ClaqueteSemDia | null;
  mudarSemDia: (c: ClaqueteSemDia | null) => void;
  busca: string;
  achouNoParaEscalar: (n: number) => void;
  reler: () => void;
}

/** O Para escalar (de quem monta a pauta), o seletor da semana e a sanfona dos dias. */
function CorpoDaPauta({ segunda: alvo, desta, pedido, semanas, falha, tentar, hoje, irPara, ir, abrir, semDia, mudarSemDia, busca, achouNoParaEscalar, reler }: PropsDoCorpo) {
  const raiz = useRef<HTMLDivElement>(null);
  // a semana que ainda não chegou não tira a de antes da tela: ela fica, esmaecida, até a nova estar lida
  const lida = !!semanas[alvo] || !!falha;
  const troca = useSemanaPedida(raiz, numeroDoDia(alvo), DA_SEMANA_NA_PAUTA, lida);
  const segunda = diaDoNumero(troca.mostrada);
  // o período conta quando a semana nova entra (como a agenda: depois que a antiga sai) ou, quando ela demora, já no toque
  const periodo = diaDoNumero(troca.periodo);
  const daSemana = semanas[segunda];
  const dados = useMemo(() => soOQueVe(daSemana), [daSemana]);
  const agora = useAgoraDoMinuto();
  const dias = diasDaSemana(segunda);
  const aberto = useDiaNaTroca(diaEscolhidoNaSanfona(dias, pedido, hoje), dias, segunda === alvo);
  const faixa = useFaixaDaSanfona();
  const celular = faixa === 'celular';
  useDiaDoComeco(raiz, aberto, faixa === 'computador');
  useFundoDoCabecalho(raiz);

  // no dia espiado, abrir a claquete abre também o dia dela, embaixo do card: é para lá que o card volta ao fechar
  const depoisDoDia = useRef<{ dia: string; linha: LinhaDaPauta; equipe?: string; como?: ComoAbrir } | null>(null);
  useEffect(() => {
    const a = depoisDoDia.current;
    if (!a || a.dia !== aberto) return;
    depoisDoDia.current = null;
    abrir(a.linha, raiz.current?.querySelector<HTMLElement>(`[data-coluna-dia="${a.dia}"] [data-equipe="${a.equipe}"] [data-linha="${CSS.escape(a.linha.id)}"]`) ?? null, a.como);
  }, [aberto, abrir]);
  const abrirNoEspiado = useCallback(
    (linha: LinhaDaPauta, origem: HTMLElement | null, como?: ComoAbrir) => {
      depoisDoDia.current = { dia: linha.dia, linha, equipe: origem?.closest<HTMLElement>('[data-equipe]')?.dataset.equipe, como };
      irPara({ dia: linha.dia });
    },
    [irPara],
  );

  const monta = souCoordenacao();
  const escalar = useParaEscalar(reler, monta);
  // o Para escalar fica em cima da semana: os dois entram juntos, para ele não a empurrar
  const listaLida = !monta || escalar.vistas !== null || !!escalar.erro;
  const [entrou, setEntrou] = useState(false);
  const pronta = entrou || (!!dados && listaLida) || !!falha;
  useEffect(() => void (pronta && setEntrou(true)), [pronta]);
  const lidas = useMemo(() => Object.values(semanas), [semanas]);

  // o que pesa só se redesenha com o que é dele, e não a cada passo da troca
  const sanfona = useMemo(() => {
    if (!dados) return null;
    const doDia = (d: string) => dados.linhas.filter((l) => l.dia === d && l.tipo === 'claquete');
    const promeiro = dados.origem === 'promeiro';
    return (
      <SanfonaDaSemana
        dias={diasDaSemana(segunda)}
        aberto={aberto}
        hoje={hoje}
        peso={PESO_DO_DIA_ABERTO}
        rotulo="Dias da pauta"
        className="pauta-sanfona"
        escolher={(d) => irPara({ dia: d })}
        conta={(d) => {
          const n = doDia(d).length;
          const semEditor = doDia(d).filter((l) => !l.editor).length;
          return { n, rotulo: semEditor ? `${n - semEditor} com editor, ${semEditor} para escalar` : plural(n) };
        }}
        espiavel={(d, comClaquete) => (comClaquete ? destinosDoDia(d, dados.linhas, dados.escala, promeiro) : doDia(d)).length > 0}
        corpoAberto={(d, { passou }) => <DiaAbertoDaPauta semana={dados} dia={d} hoje={hoje} passou={passou} agora={agora} abrir={d === aberto ? abrir : abrirNoEspiado} />}
        corpoFechado={(d) => <DiaFechadoDaPauta linhas={dados.linhas} dia={d} voce={dados.voce.editor} />}
      />
    );
  }, [dados, segunda, aberto, hoje, irPara, abrir, abrirNoEspiado, agora]);

  // numa sequência de toques que passa por hoje, o "voltar para hoje" não some e volta: vale a semana que está na tela
  const foraDeHoje = alvo !== desta || (!falha && segunda !== desta) || aberto !== hoje;
  const voltar = <VoltarParaHoje ver={foraDeHoje} sentido={useSentidoDaTroca(aberto)} voltar={() => irPara({})} />;
  const setas = <SetasDoPeriodo periodo={<PeriodoQueConta eixo={EIXO_DA_SEMANA} inicio={numeroDoDia(falha ? alvo : periodo)} />} anterior={() => ir(-1)} proxima={() => ir(1)} />;
  const conta = !falha && <ResumoDaSemana r={dados?.resumo} />;
  const semana = (
    <>
      <div className="pauta-semana">
        <TopoDaAgenda titulo="Semana" icone="calendario" celular={celular} conta={celular ? <>{conta}{voltar}</> : conta} nav={celular ? setas : <>{voltar}{setas}</>} />
      </div>
      {falha ? (
        <FalhaDaLeitura className="pauta-falha" tentar={tentar}>
          {falha}
        </FalhaDaLeitura>
      ) : !dados || !pronta ? (
        <p className="pauta-lendo">Lendo a pauta…</p>
      ) : (
        <>
          <CopiaDeReserva leitura={dados} />
          <div className="pauta-dias">
            <LugarGuardado segura={!troca.assentou} vez={celular ? aberto : undefined}>
              {sanfona}
            </LugarGuardado>
          </div>
        </>
      )}
    </>
  );
  return (
    <div className="pauta-corpo" ref={raiz} aria-busy={!lida}>
      {monta ? (
        <ParaEscalarNaPauta dia={aberto} hoje={hoje} lidas={lidas} escalar={escalar} busca={busca} abrir={abrir} semDia={semDia} mudarSemDia={mudarSemDia} achou={achouNoParaEscalar} pronta={pronta}>
          {semana}
        </ParaEscalarNaPauta>
      ) : (
        semana
      )}
    </div>
  );
}

/** "Mostrar o código das versões" (#152), na própria Pauta: a mesma opção do menu do perfil, lembrada por pessoa. */
function InterruptorDoCodigo() {
  const ligado = useCodigoDasVersoes();
  return (
    <Interruptor ligado={ligado} mudar={(l) => void lembrarCodigoDasVersoes(l)}>
      Mostrar o código das versões
    </Interruptor>
  );
}

/** A ficha que a volta do roteiro reabre (`useFichaParaAVolta`): o id da linha e, na frente, de onde ela veio, para o card
    voltar com o mesmo rosto. */
const DO_DESIGN = 'design ';
const SEM_DIA = 'sem dia ';
const fichaDaPauta = ({ linha, rosto }: ClaqueteNaTela) => (rosto ? linha.id : `${DO_DESIGN}${linha.id}`);

/** A Pauta, no dia do endereço. */
export function Pauta({ semana, dia, irPara, voltar, topo, volta, montar }: Props) {
  // "hoje" é o dia da pauta que está correndo (às 2h, ainda o de ontem)
  const [hoje, setHoje] = useState(() => diaDaPautaAgora());
  useReleitura(useCallback(() => setHoje(diaDaPautaAgora()), []));
  // a semana: a do dia pedido (#/pauta/dia/AAAA-MM-DD) ou a pedida (#/pauta/semana/AAAA-MM-DD); sem nada, a de hoje
  const segunda = dia ? segundaDaSemana(diaOuHoje(dia, hoje), hoje) : segundaDaSemana(semana ?? '', hoje);
  const desta = segundaDaSemana(hoje, hoje);
  const aberto = diaEscolhidoNaSanfona(diasDaSemana(segunda), dia, hoje);
  const { semanas, falha, tentar, reler } = useSemanas(segunda, desta, souCoordenacao());
  // #297: o card apagado no card aberto (e o desfazer) relê a pauta
  useRelerQuandoMudar(reler);
  const [busca, setBusca] = useBuscaDaTela();
  const [noParaEscalar, setNoParaEscalar] = useState(0);
  const [aberta, setAberta] = useState<ClaqueteNaTela | null>(null);
  const fecharFicha = useCallback(() => setAberta(null), []);
  const abrir: AbrirClaquete = useCallback((linha, origem, como) => setAberta({ linha, origem, ...como }), []);
  const [semDia, setSemDia] = useState<ClaqueteSemDia | null>(null);
  const cardAberto = !!aberta || !!semDia;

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
      if (cardAberto || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement | null)?.closest('input, textarea, select, [role="dialog"], [role="menu"]')) return;
      if (e.key === 'ArrowLeft') ir(-1);
      if (e.key === 'ArrowRight') ir(1);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [ir, cardAberto]);
  // o gesto de lado (dois dedos no trackpad, o dedo no celular) anda como as setas: uma semana (#230)
  const pagina = useRef<HTMLElement>(null);
  useGestoDaSemana(pagina, ir, { ligado: !cardAberto && !falha, sinal: DA_SEMANA_NA_PAUTA });
  useClaqueteDosDoisLados(pagina, cardAberto);

  const atual = semanas[segunda] ?? null;
  const ultimaLida = useRef(atual);
  if (atual) ultimaLida.current = atual;
  // a busca e a ficha olham a pauta lida: a semana à vista e as vizinhas
  const lidas = useMemo(() => [-1, 0, 1].flatMap((n) => soOQueVe(semanas[semanaVizinha(segunda, n)])?.linhas ?? []), [semanas, segunda]);
  // o card aberto também olha as de depois, que o Para escalar mostra em qualquer semana
  const todasLidas = useMemo(() => [...new Map(Object.values(semanas).flatMap((s) => s.linhas).map((l) => [l.id, l])).values()], [semanas]);
  // a volta de um roteiro aberto daqui (#228): com a pauta lida, a rolagem de antes e a ficha aberta de novo, crescendo
  // do card dela; a ficha aberta fica anunciada para a próxima saída
  useFichaParaAVolta(aberta ? fichaDaPauta(aberta) : semDia ? `${SEM_DIA}${semDia.chave}` : undefined);
  const lidasAgora = useRef(lidas);
  lidasAgora.current = lidas;
  const voltou = useRef(!volta);
  useEffect(() => {
    if (voltou.current || !atual) return;
    voltou.current = true;
    rolarQuandoCouber(volta!.rolagem, () => {
      const ficha = volta!.ficha ?? '';
      const naTela = (sel: string) => document.querySelector<HTMLElement>(sel);
      if (ficha.startsWith(SEM_DIA)) {
        const chave = ficha.slice(SEM_DIA.length);
        return setSemDia({ chave, origem: naTela(`.pauta-para-escalar [data-chave="${CSS.escape(chave)}"]`) });
      }
      const doDesign = ficha.startsWith(DO_DESIGN);
      const id = doDesign ? ficha.slice(DO_DESIGN.length) : ficha;
      const linha = id ? lidasAgora.current.find((l) => l.id === id) : undefined;
      const escrito = CSS.escape(id);
      if (linha) setAberta({ linha, origem: naTela(doDesign ? `.pauta-fina[data-linha="${escrito}"]` : `.pauta-item[data-linha="${escrito}"]`), rosto: doDesign ? undefined : 'editor' });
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
  return (
    <ReaparicoesDaPauta.Provider value={reaparicoes}>
      <EditorNaPauta.Provider value={(atual ?? ultimaLida.current)?.voce.editor ?? null}>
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
          <div className="pauta-cabeca">
            <TituloDaPagina>Pauta</TituloDaPagina>
            <div className="pauta-controles">
              <InterruptorDoCodigo />
              {/* o Montar a pauta (#286): só quem monta a pauta vê. Abre no dia do rascunho que espera publicar (#589), senão
                  em amanhã */}
              {montar && (
                <button type="button" className="botao primario pauta-ir-montar" onClick={() => montar(diaDoMontar(lidas, aberto, hoje))}>
                  Montar a pauta <span aria-hidden="true">→</span>
                </button>
              )}
              {/* a busca da Pauta: a lupa é a da barra do topo, no lugar de todas (#209) */}
              <BuscaDaTela valor={busca} mudar={setBusca} ativa={!cardAberto} dica="Buscar claquete, editor ou designer" rotulo="Buscar na pauta" />
            </div>
          </div>
          <AchadosDaBusca termo={busca} linhas={lidas} noParaEscalar={noParaEscalar} hoje={hoje} irPara={irPara} abrir={abrir} />
          <CorpoDaPauta segunda={segunda} desta={desta} pedido={dia} semanas={semanas} falha={falha} tentar={tentar} hoje={hoje} irPara={irPara} ir={ir} abrir={abrir} semDia={semDia} mudarSemDia={setSemDia} busca={busca} achouNoParaEscalar={setNoParaEscalar} reler={reler} />
        </main>
        {aberta && <ClaqueteAberta aberta={aberta} linhas={todasLidas.length ? todasLidas : [aberta.linha]} hoje={hoje} voce={atual?.voce.editor} fechar={fecharFicha} reler={reler} />}
      </div>
      </EditorNaPauta.Provider>
    </ReaparicoesDaPauta.Provider>
  );
}
