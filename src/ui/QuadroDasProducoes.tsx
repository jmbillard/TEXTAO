/* O quadro das Produções (#520, spec #519): os conjuntos, da esquerda para a direita, cada um com as colunas dele
   (src/modelo/quadroDasProducoes.ts): a Filmes e as Praças, com as etapas automáticas (inteira enquanto todos estão na
   Entrada).
   O topo de cada coluna: a alça (a ordem dos conjuntos, por pessoa), o ícone da coluna de origem, a bolinha da etapa, o
   nome (o clique recolhe; a Entregue começa recolhida), a contagem em cinza, o asterisco do filtro da coluna, o
   "+ pedido" e o menu ⋮ (o "Separar em etapas automaticamente", o subgrupo da coluna, a ordem pela data e o filtro das
   atrações). Dentro, os subgrupos (o dia, o status, a atração ou, sem as etapas automáticas, a etapa; todos recolhem; na
   Produzindo, os dias de mais de uma semana num só, os "dias anteriores", #645) ou, sem
   eles, a ordem livre da pessoa.
   O arrasto: o card sobe (no mouse, ao mover; no toque, depois de segurar 400 ms), o lugar de onde saiu fica com a marca
   baixa, a coluna embaixo se tinge (aceita) ou fica no tom do perigo (recusa), e a vaga de chegada abre onde ele vai
   cair. Onde o card se junta (#608, `juntar`), o lugar de onde ele saiu fica guardado do tamanho dele, a vaga só abre com o
   ponteiro parado, e parar 2 s no meio de outro card abre o Juntar (`miraDoArrasto.ts`). Largado, muda de etapa (com a caixinha do desfazer de quem usa) ou de lugar na ordem livre; recusado, volta ao
   lugar com o aviso. A Lista é o mesmo quadro em linhas, uma coluna embaixo da outra. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ROTULO_DA_COLUNA, blocoDoCard, diaRecolhidoDeInicio, type BlocoDaPraca, type CardDaProducao, type ColunaDoBloco } from '../modelo/producoesPorPraca';
import { atracoesDaColuna, avaliarArrasto, colunasDoConjunto, comAsAtracoes, comOCardAntes, comONomeDaEtapa, conjuntosDoQuadro, emBlocosDosAssociados, escolherOSubgrupo, juntarOsAnteriores, mudarAOrdemDosConjuntos, mudarOSeparar, naOrdemDosConjuntos, naOrdemLivre, nomeDaAtracao, ordenarPelaData, porAtracao, porDia, porEtapa, porStatus, subgrupoDaColuna, subgruposDoMenu, type CardComAssociados, type ColunaDoQuadro, type ColunasRecolhidas, type ConjuntoDoQuadro, type EscolhaDoQuadro, type OrdemDaColuna, type OrdemDosCards, type ResultadoDoArrasto, type Sentido, type Subgrupo, type SubgrupoNaColuna } from '../modelo/quadroDasProducoes';
import { mesmaPraca } from '../modelo/juntarCards';
import { diaEscrito } from '../modelo/prazo';
import { BalaoDeEscolha, EscolhaNoBalao, type OpcaoDaEscolha } from './BalaoDeEscolha';
import { Dobra } from './ArtesQueRecolhem';
import { Alca } from './ColunaDaPauta';
import { BalaoDaDica } from './Dica';
import { SeletorComIcones } from './IconeDoSeletor';
import { Icone } from './icones';
import { JuntarNoArrasto, type MudarOSinal } from './JuntarNoArrasto';
import { criarLevada } from './levarOCard';
import { criarMira, ehCelular, ondeCai, type LugarNoQuadro, type Ponto } from './miraDoArrasto';
import { useDeslize } from './movimentoDasProducoes';
import { useOrdemPelaAlca } from './ordemPelaAlca';
import { BolinhaDeEstado, DivisoriaRecolhivel, Interruptor, Vazio } from './pecas';
import { chaveDoAlvo } from './GrifoDaPrioridade';
import { passadas } from './passadaDoGrifo';
import { plural, semMovimento } from './util';
import { DURACAO_VAGA, Vagas } from './vagas';
import { SUAVE } from './cena';
import './quadroDasProducoes.css';

/** No toque, quanto segurar até o card subir (ms). */
const TOQUE_LONGO = 400;
/** Quanto o card no ar fica sobre a coluna recolhida antes de ela abrir (ms). */
const ABRE_NO_ARRASTO = 350;
/** O maior vão entre os cards da coluna (o `--vaga-gap` do Kanban, px). */
const VAO_DOS_CARDS = 12;
/** O que a caixinha do desfazer ocupa no pé da janela, no celular, com a frase em três linhas. */
const LUGAR_DA_CAIXINHA = 120;
const NO_CELULAR_EM_PE = '(max-width: 600px) and (orientation: portrait)';

export interface PropsDoQuadro {
  /** os blocos à vista (com os filtros, a campanha e a busca) */
  blocos: readonly BlocoDaPraca[];
  /** a sigla da praça dos filmes (a da Configuração), null sem ela */
  filmes: string | null;
  hoje: string;
  escolha: EscolhaDoQuadro;
  mudarEscolha: (e: EscolhaDoQuadro, guardar: boolean) => void;
  ordem: OrdemDosCards;
  mudarOrdem: (o: OrdemDosCards) => void;
  /** as Produções da edição (#236): as três etapas (o estado da claquete) sempre à vista, também sem card nenhum e sem o
      "Separar em etapas"; na Produzindo, os dias vencidos na frente; com uma praça só, sem o ícone dela nas colunas */
  edicao?: boolean;
  /** a Lista: as mesmas colunas, uma embaixo da outra, com o card em linha */
  linhas?: boolean;
  /** quem vê os associados lado a lado: o associado embaixo do primeiro, um bloco só */
  ladoALado?: boolean;
  /** o card (o `CardDaTela` leve), com a praça à vista ou não e a densidade */
  card: (c: CardDaProducao, o: { sigla: boolean; densidade: 'card' | 'linha'; etapa?: boolean }) => ReactNode;
  /** por que a pessoa não muda a etapa deste card (null: muda) */
  recusaDeMudar: (c: CardDaProducao) => string | null;
  /** muda a etapa (o arrasto aceito), com a caixinha do desfazer de quem usa */
  mudar: (c: CardDaProducao, etapa: ColunaDoBloco) => void;
  /** o card largado como vai ficar na etapa nova (o mesmo do `mudar`): a vaga de chegada é dele, no lugar que a ordem da
      coluna dá (na Entregue, a entrega de agora no topo do hoje) */
  naEtapa: (c: CardDaProducao, etapa: ColunaDoBloco) => CardDaProducao;
  abrir: (c: CardDaProducao, el: HTMLElement) => void;
  /** o Juntar pelo arrasto (#608): se a pessoa junta este card, e o que fazer quando ele para 2 s sobre outro da mesma praça.
      Sem ele, e no celular, o arrasto só muda a ordem e a coluna */
  juntar?: { pode: (c: CardDaProducao) => boolean; abrir: (sai: CardDaProducao, fica: CardDaProducao) => void };
  /** o "+ pedido" no topo da Entrada (a praça do conjunto, '' nas Praças juntas) */
  pedir?: (praca: string, el: HTMLElement) => void;
  /** o aviso dos filtros que escondem tudo, no lugar do quadro */
  aviso?: ReactNode;
  /** as colunas que a pessoa recolheu ou abriu (lembradas por pessoa); sem escolha, como cada uma começa */
  colunas: ColunasRecolhidas;
  mudarColunas: (colunas: ColunasRecolhidas) => void;
  /** o termo da busca: com ele, nada fica recolhido, nem o que a pessoa recolheu (o achado fica à vista) */
  busca?: string;
  /** a volta da revisão: o card que estava aberto (o id) fica à vista, com a coluna e o subgrupo dele abertos e a tela rolada até ele */
  revelar?: string;
  /** o card já foi revelado (a volta não repete na próxima desenhada) */
  aoRevelar?: () => void;
  /** o card aberto ou o que o aviso da conversa vai abrir (o id): a coluna dele monta os cards mesmo recolhida, porque o
      card aberto cresce do card do quadro e volta para ele */
  cardAberto?: string;
}

/** O lugar de uma coluna no quadro, pela chave "conjunto/coluna". */
interface Lugar {
  j: ConjuntoDoQuadro;
  col: ColunaDoQuadro;
}

interface NoAr {
  c: CardComAssociados;
  toque: boolean;
  /** a chave da coluna de onde saiu */
  de: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  largura: number;
  /** a coluna embaixo e, sem subgrupo, o card antes do qual ele cai (null: no fim) */
  sobre: (LugarNoQuadro & { resultado: ResultadoDoArrasto }) | null;
  /** o card de depois dele na coluna, para saber quando a vaga é o lugar de onde ele saiu */
  casa: { antes: string | null };
  /** o arrasto pode juntar (o computador e o tablet) */
  junta: boolean;
}

/** Por onde o card foi pego: dali ele encolhe na etiqueta do Juntar e cresce de volta (#608). */
const doPonteiro = (p: Ponto) => ({ ['--pegou-x' as string]: `${p.x}px`, ['--pegou-y' as string]: `${p.y}px` });

/** O lugar escrito, para comparar um com o outro. */
const chaveDe = (l: LugarNoQuadro | null) => l && `${l.k}|${l.antes ?? ''}`;
/** O card antes do qual o lugar fica agora: o escolhido ou, se ele saiu da coluna no meio do arrasto, o seguinte. */
const antesAgora = (l: LugarNoQuadro, ids: readonly string[]) => (l.antes === null ? null : ([l.antes, ...(l.seguem ?? [])].find((id) => ids.includes(id)) ?? null));

const CHEGADA = '^';
const ehChegada = (id: string) => id.endsWith(CHEGADA);

/** As chaves ("coluna|subgrupo") dos subgrupos da coluna que passam no filtro (o dia e, em volta dele, os "dias anteriores"). */
const subgruposDe = (coluna: HTMLElement, filtro: (s: HTMLElement) => boolean) =>
  [...coluna.querySelectorAll<HTMLElement>('.quadro-subgrupo')].filter(filtro).map((s) => `${coluna.dataset.alvo}|${s.dataset.sub}`);

/** As chaves das vagas de uma lista: a do card fica a mesma quando ele muda de lugar (desliza até o lugar novo), e o
    card largado na vaga de chegada fica com a chave dela (a vaga que abriu é a dele; não fecha e abre de novo). */
function useChavesDaLista(ids: readonly string[]) {
  const antes = useRef<ReadonlyMap<string, string>>(new Map());
  const chave = new Map<string, string>();
  for (const id of ids) {
    if (ehChegada(id)) {
      chave.set(id, `${antes.current.get(id.slice(0, -1)) ?? id.slice(0, -1)}${CHEGADA}`);
      continue;
    }
    const caiu = ids.includes(`${id}${CHEGADA}`) ? undefined : antes.current.get(`${id}${CHEGADA}`);
    chave.set(id, caiu ?? antes.current.get(id) ?? id);
  }
  useLayoutEffect(() => {
    antes.current = chave;
  });
  return ids.map((id) => chave.get(id)!);
}

/** A marca do lugar (#520, das Vagas): com o card no ar, o lugar de onde ele saiu fica baixo, só com o traço tracejado;
    com `casa` (#608), a vaga ainda é o lugar de onde ele saiu, do tamanho dele, e nada anda;
    a vaga de chegada é o espaço do card onde ele vai cair (a cópia dele, invisível, dá a altura); enquanto o card que
    não ficou (o Esc, a recusa) volta pelo ar, o lugar já tem a altura dele e fica vazio até ele pousar. A troca anima a
    altura; com o movimento reduzido, direto. */
export function MarcaDoLugar({ estado, de, children }: { estado: '' | 'marca' | 'casa' | 'chegada' | 'voltando'; /** o id do card do lugar */ de: string; children: ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null);
  const antes = useRef(estado);
  const altura = antes.current !== estado ? caixa.current?.offsetHeight : undefined;
  useLayoutEffect(() => {
    antes.current = estado;
    const el = caixa.current;
    if (!el || altura === undefined || semMovimento()) return;
    el.style.overflow = 'hidden';
    const a = el.animate([{ height: `${altura}px` }, { height: `${el.offsetHeight}px` }], { duration: DURACAO_VAGA, easing: SUAVE });
    a.onfinish = a.oncancel = () => (el.style.overflow = '');
  }, [estado]);
  return (
    <div ref={caixa} className="quadro-lugar" data-de={estado === 'chegada' ? undefined : de} data-marca={estado === 'marca' || estado === 'casa' || undefined} data-casa={estado === 'casa' || undefined} data-chegada={estado === 'chegada' || undefined} data-voltando={estado === 'voltando' || undefined}>
      {estado === 'marca' && <span className="quadro-marca-do-lugar" aria-hidden="true" />}
      <div className="quadro-lugar-dentro" hidden={estado === 'marca' || undefined} aria-hidden={estado === 'chegada' || estado === 'casa' || undefined} inert={estado === 'chegada' || undefined}>
        {children}
      </div>
    </div>
  );
}

/** A ligação dos associados (#520): lado a lado, o card associado fica embaixo do primeiro, ligado pelo fio curto e por
    "mesma claquete"; os dois são um lugar só (uma vaga, um arrasto, uma marca). */
export function LigacaoDosAssociados({ children }: { children: ReactNode }) {
  return (
    <div className="quadro-associado">
      <span className="quadro-ligacao">
        <span className="quadro-ligacao-fio" aria-hidden="true" />
        mesma claquete
      </span>
      {children}
    </div>
  );
}

/** A marca do alvo (#520): a coluna embaixo do card no ar se tinge (aceita) ou fica no tom do perigo (recusa); a
    recolhida abre depois de um instante. O atributo vai no próprio elemento, que o CSS tinge. */
export function MarcaDoAlvo({ k, estado, abrir }: { k: string; estado: 'aceita' | 'recusa' | 'nada'; abrir: () => void }) {
  const abrirAgora = useRef(abrir);
  abrirAgora.current = abrir;
  useEffect(() => {
    const col = document.querySelector<HTMLElement>(`[data-alvo="${CSS.escape(k)}"]`);
    col?.setAttribute('data-sobre', estado);
    const t = col?.hasAttribute('data-recolhida') ? setTimeout(() => abrirAgora.current(), ABRE_NO_ARRASTO) : undefined;
    return () => {
      clearTimeout(t);
      col?.removeAttribute('data-sobre');
    };
  }, [k, estado]);
  return null;
}

/** O aviso do arrasto recusado (#520, a `BalaoDaDica` aberta pelo código): abaixo do card que voltou (acima, se não
    couber), sem cobrir o card; acompanha o card até a vaga dele assentar. Some sozinho. */
function AvisoDoArrasto({ texto, de, fechar }: { texto: string; /** o id do card que voltou */ de: string; fechar: () => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [onde, setOnde] = useState<{ x: number; y: number; lado: 'baixo' | 'cima' } | null>(null);
  useEffect(() => {
    const t = setTimeout(fechar, 5000);
    return () => clearTimeout(t);
  }, [texto, fechar]);
  useLayoutEffect(() => {
    const medir = () => {
      const lugar = document.querySelector<HTMLElement>(`.quadro-lugar[data-de="${CSS.escape(de)}"]`);
      if (!lugar) return;
      const r = lugar.getBoundingClientRect();
      // no meio da vaga que abre, a altura que o card vai ter (a do conteúdo)
      const embaixo = r.top + Math.max(r.height, lugar.scrollHeight);
      const h = caixa.current?.offsetHeight ?? 0;
      const x = Math.max(12, Math.min(r.left, innerWidth - 292));
      setOnde(embaixo + 8 + h <= innerHeight - 8 || r.top - 8 - h < 8 ? { x, y: embaixo + 8, lado: 'baixo' } : { x, y: r.top - 8 - h, lado: 'cima' });
    };
    medir();
    // a marca do lugar volta ao tamanho do card enquanto a vaga abre: mede de novo quando ela assenta
    const t = setTimeout(medir, DURACAO_VAGA + 40);
    return () => clearTimeout(t);
  }, [de, texto]);
  return (
    <div ref={caixa} className="quadro-aviso" role="alert" style={{ left: onde?.x ?? 0, top: onde?.y ?? 0, visibility: onde ? undefined : 'hidden' }}>
      <BalaoDaDica texto={texto} lado={onde?.lado ?? 'baixo'} />
      <span className="quadro-aviso-leitor">{texto}</span>
    </div>
  );
}

/* A seta do crescente vira na caixa em volta dela: no próprio ícone, o pulinho do escolhido (que anima o transform) a
   desvirava enquanto durava. */
const SETA_QUE_SOBE = (
  <span className="quadro-ordenar-sobe">
    <Icone nome="baixo" tam={14} traco={2} />
  </span>
);

/** Ordenar pela data (#520): a ação do menu ⋮ que põe os cards da coluna na ordem da data uma vez (a ordem continua
    livre), crescente ou decrescente. Com os `vencidosNaFrente` (a Produzindo), o nome segue o calendário: a ordem de
    início, a mais antiga primeiro, é a crescente. O sentido guardado é o mesmo de antes (`decresc`, a ordem de início),
    e quem já tinha escolhido fica com a escolha. */
export function OrdenarPelaData({ sentido = 'decresc', ordenar, rotulo, vencidosNaFrente = false }: { sentido?: Sentido; ordenar: (s: Sentido) => void; rotulo: string; vencidosNaFrente?: boolean }) {
  const decrescente = { nome: 'Decrescente', icone: <Icone nome="baixo" tam={14} traco={2} /> };
  const crescente = { nome: 'Crescente', icone: SETA_QUE_SOBE };
  return (
    <SeletorComIcones
      className="quadro-ordenar"
      laranja
      rotulo={rotulo}
      dado="sentido"
      opcoes={
        vencidosNaFrente
          ? [
              { id: 'cresc', ...decrescente, dica: 'Decrescente: o prazo mais longe primeiro' },
              { id: 'decresc', ...crescente, dica: 'Crescente: o prazo mais antigo primeiro' },
            ]
          : [
              { id: 'decresc', ...decrescente, dica: 'Decrescente: o mais perto de hoje primeiro' },
              { id: 'cresc', ...crescente, dica: 'Crescente: o mais longe primeiro' },
            ]
      }
      escolhida={sentido}
      escolher={ordenar}
    />
  );
}

type SubgrupoDoMenu = NonNullable<Subgrupo>;
const SEM_SUBGRUPO = 'nenhum';
const OPCAO_DO_SUBGRUPO: Record<SubgrupoDoMenu, Omit<OpcaoDaEscolha, 'id'>> = {
  dia: { nome: 'Dia', icone: 'calendario' },
  status: { nome: 'Status', icone: 'etiqueta' },
  etapa: { nome: 'Etapa', icone: 'etapas' },
  atracao: { nome: 'Atração', icone: 'atracao' },
};

/** O que a coluna oferece no menu ⋮. */
interface MenuDaColunaProps {
  nome: string;
  /** o "Separar em etapas automaticamente" (só nas automáticas: as colunas do PROMeiro) */
  separar?: { ligado: boolean; mudar: (ligado: boolean) => void };
  /** o subgrupo desta coluna: as opções (a Etapa só sem as etapas automáticas) e a escolhida (null: nenhum) */
  subgrupo?: { opcoes: readonly SubgrupoDoMenu[]; escolhida: Subgrupo; escolher: (s: Subgrupo) => void };
  sentido?: Sentido;
  vencidosNaFrente?: boolean;
  ordenar: (s: Sentido) => void;
  atracoes: { id: string; nome: string; n: number }[];
  /** as atrações marcadas; ausente, todas */
  marcadas?: string[];
  filtrar: (ids: string[] | null) => void;
}

/** O menu ⋮ da coluna (#520, substitui o botão do tamanho): o `BalaoDeEscolha` do app com o "Separar em etapas
    automaticamente" (o `Interruptor`), o subgrupo da coluna (a `EscolhaNoBalao` com ícones; "Nenhum" desliga), a
    ordem pela data e as atrações da coluna para marcar e desmarcar; no pé, "Todas as atrações". */
export function MenuDaColuna({ nome, separar, subgrupo, sentido, vencidosNaFrente, ordenar, atracoes, marcadas, filtrar }: MenuDaColunaProps) {
  const [ancora, setAncora] = useState<DOMRect | null>(null);
  const todas = atracoes.map((a) => a.id);
  const agora = marcadas ?? todas;
  const alternar = (id: string) => {
    const nova = agora.includes(id) ? agora.filter((x) => x !== id) : [...agora, id];
    filtrar(todas.every((x) => nova.includes(x)) ? null : todas.filter((x) => nova.includes(x)));
  };
  const dica = `Opções de ${nome}`;
  return (
    <>
      <button type="button" className="quadro-coluna-menu" data-filtrada={marcadas ? '' : undefined} aria-haspopup="dialog" aria-expanded={!!ancora} title={dica} aria-label={dica} onClick={(e) => setAncora(ancora ? null : e.currentTarget.getBoundingClientRect())}>
        <Icone nome="reticencias" tam={17} traco={2.6} />
      </button>
      {ancora && (
        <BalaoDeEscolha
          titulo={nome}
          ancora={ancora}
          opcoes={atracoes.map((a) => ({ id: a.id, nome: a.nome, nota: String(a.n), desligada: false }))}
          candidatos={[]}
          atuais={agora}
          escolher={alternar}
          fechar={() => setAncora(null)}
          varios
          busca={atracoes.length > 8}
          largura={320}
          className="quadro-menu-da-coluna"
          vazio="nenhuma atração com esse nome"
          antes={
            <div className="quadro-menu-topo">
              {separar && (
                <Interruptor className="quadro-menu-separar" ligado={separar.ligado} mudar={separar.mudar}>
                  Separar em etapas automaticamente
                </Interruptor>
              )}
              <div className="quadro-menu-pares">
                {subgrupo && (
                  <div className="quadro-menu-par">
                    <span className="quadro-menu-rotulo">Subgrupo</span>
                    <EscolhaNoBalao
                      className="quadro-menu-subgrupo"
                      rotulo={`Subgrupo de ${nome}`}
                      titulo="Subgrupo"
                      valor={subgrupo.escolhida ?? SEM_SUBGRUPO}
                      opcoes={[{ id: SEM_SUBGRUPO, nome: 'Nenhum', icone: 'lista' }, ...subgrupo.opcoes.map((id) => ({ id, ...OPCAO_DO_SUBGRUPO[id] }))]}
                      escolher={(s) => subgrupo.escolher(subgrupo.opcoes.find((o) => o === s) ?? null)}
                      largura={200}
                      pelaEsquerda
                    />
                  </div>
                )}
                <div className="quadro-menu-par">
                  <span className="quadro-menu-rotulo">Ordenar pela data</span>
                  <OrdenarPelaData
                    rotulo={`Ordenar ${nome} pela data`}
                    sentido={sentido}
                    vencidosNaFrente={vencidosNaFrente}
                    ordenar={(s) => {
                      setAncora(null);
                      ordenar(s);
                    }}
                  />
                </div>
              </div>
              <span className="quadro-menu-rotulo">Atrações</span>
            </div>
          }
          pe={
            <div className="quadro-menu-pe">
              <button type="button" className="botao-texto" disabled={!marcadas} onClick={() => filtrar(null)}>
                Todas as atrações
              </button>
            </div>
          }
        />
      )}
    </>
  );
}

/** Os cards com prioridade da coluna ou do dia recolhido, que não estão montados: a passada do grifo conta como feita, e
    ele não passa quando a coluna abre nem quando o card vai para outra. */
function GrifosRecolhidos({ cards }: { cards: readonly CardDaProducao[] }) {
  useEffect(() => {
    for (const c of cards) if (c.alta) passadas.chegouEscondida(chaveDoAlvo({ producoes: [c.id] }), performance.now());
  }, [cards]);
  return null;
}

/** Os cards de uma lista, cada um no lugar dele: com o card no ar, a marca de onde ele saiu; a vaga de chegada; lado a
    lado, os associados embaixo do primeiro. */
function ListaDeCards({ k, lista, sigla, etapa, densidade, card, marca }: { k: string; lista: CardComAssociados[]; sigla: boolean; /** a coluna mistura as etapas: a bolinha da etapa no card */ etapa: boolean; densidade: 'card' | 'linha'; card: PropsDoQuadro['card']; marca: (k: string, id: string) => '' | 'marca' | 'casa' | 'voltando' }) {
  const chaves = useChavesDaLista(lista.map((c) => c.id));
  return (
    <ul className="quadro-cards">
      <Vagas como="li" itens={lista.map((c, i) => ({ c, k: chaves[i] }))} chave={(x) => x.k}>
        {(x) => {
          const chegada = ehChegada(x.c.id);
          return (
            <MarcaDoLugar estado={chegada ? 'chegada' : marca(k, x.c.id)} de={x.c.id}>
              {[x.c, ...(x.c.associados ?? [])].map((c, i) => {
                const este = card(chegada ? { ...c, id: c.id.slice(0, -CHEGADA.length) } : c, { sigla, densidade, etapa });
                return i === 0 ? <div key={c.id}>{este}</div> : <LigacaoDosAssociados key={c.id}>{este}</LigacaoDosAssociados>;
              })}
            </MarcaDoLugar>
          );
        }}
      </Vagas>
    </ul>
  );
}

/** O celular em pé (a pilha das colunas e, #521, a faixa no lugar da Dock). */
export function useNoCelularEmPe() {
  const [sim, setSim] = useState(() => typeof matchMedia === 'function' && matchMedia(NO_CELULAR_EM_PE).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const m = matchMedia(NO_CELULAR_EM_PE);
    const mudou = () => setSim(m.matches);
    m.addEventListener('change', mudou);
    return () => m.removeEventListener('change', mudou);
  }, []);
  return sim;
}

/** A largura da coluna no Kanban (o `--larg`): entre a mínima e a máxima do CSS, a que põe todas as colunas inteiras na
    largura do quadro. Quando nem na mínima cabem, o quadro rola de lado, com a borda esmaecida. Com o card no ar, fica
    a de antes (a coluna que aparece para receber o card não aperta as outras no meio do arrasto). */
function ajustarALargura(q: HTMLElement) {
  if (q.hasAttribute('data-arrasto')) return;
  const css = getComputedStyle(q);
  if (css.flexDirection !== 'row') {
    q.style.removeProperty('--larg');
    return;
  }
  const px = (nome: string) => parseFloat(css.getPropertyValue(nome)) || 0;
  const conjuntos = q.querySelectorAll(':scope > .vaga-x:not(.saindo)').length;
  const colunas = [...q.querySelectorAll('.quadro-coluna')].filter((c) => !c.closest('.saindo')).length;
  if (!colunas) return;
  const vaos = (conjuntos - 1) * px('--vao-do-conjunto') + (colunas - conjuntos) * px('--vao');
  const cabe = Math.floor((q.clientWidth - px('padding-left') - px('padding-right') - vaos) / colunas);
  q.style.setProperty('--larg', `${Math.max(px('--larg-min'), Math.min(px('--larg-max'), cabe))}px`);
}

/** O Kanban cabe na altura da janela e rola de pé por dentro, para o topo das colunas ficar preso (o `--altura-do-quadro`);
    a grade marca se está rolada de pé (a fenda embaixo do topo) e se há colunas fora, de cada lado e embaixo (o esmaecer
    da borda). */
function useRolagemDoQuadro(quadro: React.RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const q = quadro.current;
    if (!q) return;
    const marcar = (nome: string, sim: boolean) => (sim ? q.setAttribute(nome, '') : q.removeAttribute(nome));
    const medir = () => {
      const r = q.getBoundingClientRect();
      // A-F8 (#629): a folga do pé da caixa cabe na janela também: a página não rola
      const caixa = q.closest('.quadro-caixa');
      const pe = caixa ? parseFloat(getComputedStyle(caixa).paddingBottom) || 0 : 0;
      q.style.setProperty('--altura-do-quadro', `${Math.max(240, Math.floor(innerHeight - (r.top + scrollY) - pe))}px`);
      ajustarALargura(q);
      ler();
    };
    const ler = () => {
      // na Lista (e no celular em pé) a grade não rola: o que passa da caixa por um instante (uma vaga abrindo) não é
      // coluna escondida
      const { overflowX, overflowY } = getComputedStyle(q);
      const [deLado, dePe] = [overflowX !== 'visible', overflowY !== 'visible'];
      marcar('data-rolado', q.scrollTop > 1);
      marcar('data-mais-a-esquerda', deLado && q.scrollLeft > 1);
      marcar('data-mais-a-direita', deLado && q.scrollWidth - q.clientWidth - q.scrollLeft > 1);
      marcar('data-mais-embaixo', dePe && q.scrollHeight - q.clientHeight - q.scrollTop > 1);
    };
    medir();
    // o que está em cima do quadro pode estar abrindo a vaga (o topo dos achados): mede de novo quando ela assenta
    const depois = setTimeout(medir, DURACAO_VAGA + 40);
    const vigia = typeof ResizeObserver === 'function' ? new ResizeObserver(medir) : null;
    vigia?.observe(q);
    if (q.parentElement) vigia?.observe(q.parentElement);
    q.addEventListener('scroll', ler, { passive: true });
    addEventListener('resize', medir);
    return () => {
      clearTimeout(depois);
      vigia?.disconnect();
      q.removeEventListener('scroll', ler);
      removeEventListener('resize', medir);
    };
  });
}

export function QuadroDasProducoes(p: PropsDoQuadro) {
  const { escolha, hoje, linhas = false, ladoALado = true } = p;
  const quadro = useRef<HTMLDivElement>(null);
  const emPe = useNoCelularEmPe();
  useRolagemDoQuadro(quadro);
  const densidade = linhas && emPe ? 'linha' : 'card';
  const eixo = linhas || emPe ? 'y' : 'x';
  const todos = conjuntosDoQuadro(p.blocos, p.filmes);
  const ordemDosConjuntos = naOrdemDosConjuntos(
    todos.map((j) => j.id),
    escolha.ordem.promeiro,
  );
  const conjuntos = ordemDosConjuntos.map((id) => todos.find((j) => j.id === id)!);
  /** O selo da praça no card no ar, como no card de onde ele saiu: só quando o conjunto dele tem mais de uma praça. */
  const variasPracas = (c: CardDaProducao) => (conjuntos.find((j) => j.blocos.includes(blocoDoCard(c)))?.blocos.length ?? 0) > 1;
  const cardsDe = (j: ConjuntoDoQuadro) => {
    const vistos = new Map<string, CardDaProducao>();
    for (const b of p.blocos) if (j.blocos.includes(b.praca)) for (const c of [...b.colunas.entrada, ...b.colunas.produzindo, ...b.colunas.entregue]) vistos.set(c.id, c);
    return [...vistos.values()];
  };

  // o que a pessoa recolheu ou abriu nesta visita: as colunas ("conjunto/coluna"; as fora do arrasto ficam lembradas) e os
  // subgrupos ("conjunto/coluna|subgrupo"). Sem escolha, cada um como começa: a Entregue e os dias antigos, recolhidos. Na
  // busca, tudo aberto, e o que ela mexe vale só para aquele termo: limpa, volta à escolha de antes
  const busca = p.busca ?? '';
  const [mexidos, setMexidos] = useState<Readonly<Record<string, boolean>>>({});
  const [naBusca, setNaBusca] = useState<{ termo: string; mexidos: Readonly<Record<string, boolean>> }>({ termo: busca, mexidos: {} });
  if (naBusca.termo !== busca) setNaBusca({ termo: busca, mexidos: {} });
  const recolhido = (chave: string, deInicio: boolean) => (busca ? (naBusca.mexidos[chave] ?? false) : (mexidos[chave] ?? deInicio));
  const recolher = (chaves: readonly string[], sim: boolean) => {
    const novos = Object.fromEntries(chaves.map((c) => [c, sim]));
    if (busca) setNaBusca((b) => ({ ...b, mexidos: { ...b.mexidos, ...novos } }));
    else setMexidos((m) => ({ ...m, ...novos }));
  };
  const recolhida = (k: string, col: ColunaDoQuadro) => recolhido(k, p.colunas[k] ?? col.id === 'entregue');
  const alternarColuna = (k: string, col: ColunaDoQuadro) => {
    const nova = !recolhida(k, col);
    recolher([k], nova);
    if (!busca) p.mudarColunas({ ...p.colunas, [k]: nova });
  };
  const [filtros, setFiltros] = useState<Readonly<Record<string, string[]>>>({});

  // o arrasto
  const [noAr, setNoAr] = useState<NoAr | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; de: string } | null>(null);
  /** o card que não ficou (o Esc, a recusa) voltando pelo ar até o lugar dele, na coluna `k` */
  const [volta, setVolta] = useState<{ c: CardDaProducao; k: string; de: { x: number; y: number }; para: { x: number; y: number }; largura: number; encolhido: boolean; pegou: Ponto } | null>(null);
  /** "coluna|card": o card largado em outra coluna, que já saiu desta (a vaga dele não volta a abrir enquanto a etapa nova chega) */
  const [saiuDe, setSaiuDe] = useState<string | null>(null);
  const arrastou = useRef(false);
  const fantasmaNoAr = useRef<HTMLDivElement>(null);
  /** o card largado onde o quadro aceita: de onde o card no ar estava (ele desce dali até a vaga que abriu) */
  const pouso = useRef<{ id: string; x: number; y: number; encolhido: boolean; pegou: Ponto } | null>(null);
  /** Rola a tela até o card, depois da dobra ou da vaga, se ele não estiver inteiro à vista. O largado conta também a barra
      do topo, a faixa da Dock (no celular) e o lugar da caixinha do desfazer, que só chega com a resposta do servidor;
      vai aos poucos, ou direto com o movimento reduzido. */
  const revelando = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(revelando.current), []);
  const trazerAVista = (achar: () => Element | null | undefined, { depoisDeLargar = false } = {}) => {
    clearTimeout(revelando.current);
    revelando.current = setTimeout(() => {
      const card = achar();
      if (!card) return;
      const r = card.getBoundingClientRect();
      const topo = depoisDeLargar ? Math.max(0, ...[...document.querySelectorAll('.barra-topo, .dock-faixa-caixa')].map((b) => b.getBoundingClientRect().bottom)) : 0;
      const pe = innerHeight - (depoisDeLargar ? LUGAR_DA_CAIXINHA : 0);
      if (r.top < topo || r.bottom > pe) card.scrollIntoView({ block: 'center', behavior: depoisDeLargar && !semMovimento() ? 'smooth' : 'auto' });
    }, 400);
  };
  const mudarOSinal = useRef<MudarOSinal>(null);
  const lugares = useRef(new Map<string, Lugar>());
  const listas = useRef(new Map<string, string[]>());
  lugares.current = new Map();
  listas.current = new Map();
  const agora = useRef(p);
  agora.current = p;

  const ordemDe = (k: string): OrdemDaColuna => p.ordem[k] ?? {};
  const mudarOrdemDe = (k: string, o: OrdemDaColuna) => p.mudarOrdem({ ...p.ordem, [k]: o });
  const mudarEscolha = (mudanca: Partial<EscolhaDoQuadro>, guardar = true) => p.mudarEscolha({ ...escolha, ...mudanca }, guardar);

  // a coluna e o lugar embaixo do ponteiro
  const embaixo = (x: number, y: number, c: CardDaProducao): LugarNoQuadro | null => {
    const col = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-alvo]');
    const k = col?.dataset.alvo;
    if (!col || !k) return null;
    const lista = [...col.querySelectorAll<HTMLElement>('.quadro-lugar[data-de]')].filter((el) => el.dataset.de !== c.id);
    const i = lista.findIndex((el) => {
      const r = el.getBoundingClientRect();
      return r.top + r.height / 2 > y;
    });
    const seguem = i < 0 ? [] : lista.slice(i).map((el) => el.dataset.de!);
    // a coluna recolhida não tem os cards montados: o largado nela vai para o começo
    const semCards = !lista.length && col.hasAttribute('data-recolhida');
    return { k, antes: seguem[0] ?? (semCards ? (listas.current.get(k)?.find((id) => id !== c.id) ?? null) : null), seguem };
  };
  const resultadoDe = (c: CardDaProducao, de: string, em: { k: string }): ResultadoDoArrasto => {
    const origem = lugares.current.get(de);
    const destino = lugares.current.get(em.k);
    if (!origem || !destino) return { nada: true };
    const r = avaliarArrasto(c, { conjunto: origem.j, coluna: origem.col.id }, { conjunto: destino.j, coluna: destino.col.id });
    if ('etapa' in r) return agora.current.recusaDeMudar(c) ? { recusa: agora.current.recusaDeMudar(c)! } : r;
    return r;
  };

  // A trava da rolagem no toque: com o card no ar, o dedo arrasta o card, e nem o quadro nem a página rolam. O ouvinte
  // fica posto desde o começo porque o WebKit (iPhone e iPad) só deixa impedir a rolagem quando o ouvinte não passivo já
  // existia no começo do toque; posto ao levantar o card, ele é ignorado, e o dedo rola o quadro ou puxa a página.
  const travado = useRef(false);
  useEffect(() => {
    const q = quadro.current;
    const trava = (ev: TouchEvent) => {
      if (travado.current && ev.cancelable) ev.preventDefault();
    };
    q?.addEventListener('touchmove', trava, { passive: false });
    return () => q?.removeEventListener('touchmove', trava);
  }, []);

  const comecar = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || noAr) return;
    const alvo = e.target as HTMLElement;
    if (alvo.closest('button, a, input, [role="button"]:not(.prod-card)') && !alvo.closest('.barra-das-artes-botao')) return;
    const lugar = alvo.closest<HTMLElement>('.quadro-lugar[data-de]');
    const colEl = lugar?.closest<HTMLElement>('[data-alvo]');
    const de = colEl?.dataset.alvo;
    const c = lugar && de ? achar(de, lugar.dataset.de!) : undefined;
    if (!lugar || !de || !c) return;
    const colunaDe = de;
    const toque = e.pointerType === 'touch';
    // no dedo, segurar o título é o menu da prioridade (o grifo), e segurar a pílula mostra o nome do status (a Dica): o
    // card levanta segurando o resto dele
    if (toque && alvo.closest('.grifo-prioridade, .prod-leve-pilulas')) return;
    const r = lugar.getBoundingClientRect();
    const x0 = e.clientX;
    const y0 = e.clientY;
    let subiu = false;
    let voando: NoAr | null = null;
    let ultimo = { x: x0, y: y0 };
    let assentar: ReturnType<typeof setTimeout> | undefined;
    const travaToque = (ev: TouchEvent) => ev.preventDefault();
    const pegou = { x: x0 - r.left, y: y0 - r.top };
    const daCasa = embaixo(x0, r.top + r.height / 2, c);
    const casa: LugarNoQuadro = { k: de, antes: daCasa?.antes ?? null, seguem: daCasa?.seguem };
    let vaga: LugarNoQuadro | null = casa;
    const doJuntar = agora.current.juntar;
    const juntar = doJuntar?.pode(c) && !ehCelular() ? doJuntar : null;
    const lugarEm = (p: Ponto) => embaixo(p.x, p.y, c);
    const grade = quadro.current!.getBoundingClientRect();
    const levada = criarLevada({ subiuEm: { x: x0, y: y0 }, lugar: chaveDe(casa), area: { cima: Math.max(0, grade.top), baixo: Math.min(innerHeight, grade.bottom), esquerda: grade.left, direita: grade.right }, sob: (p) => chaveDe(juntar ? ondeCai(p, c.id, lugarEm) : lugarEm(p)) });
    /** O lugar até onde a pessoa levou o card; sem a mira, a vaga abre com o ponteiro andando. */
    const levadoAte = (p: Ponto) => (vaga = levada.noMesmoPonto(p) ? casa : levada.foi(p) ? lugarEm(p) : vaga);
    const mira =
      juntar && quadro.current
        ? criarMira({
            quadro: quadro.current,
            arrastado: c.id,
            casa,
            toque,
            levada,
            lugarEm,
            abrirAVaga: (l) => {
              vaga = l;
              atualizar();
            },
            sinalizar: (s) => mudarOSinal.current?.(s),
            mesmaPraca: (id) => mesmaPraca(c, daTela(id) ?? { praca: '' }),
            juntar: (id) => {
              const fica = daTela(id);
              cancelar();
              if (fica) juntar.abrir(c, fica);
            },
          })
        : null;
    /* Com as colunas empilhadas, a que o card deixou fica da altura que tinha até ele ser solto: se ela encolhesse com a
       vaga que fecha, a de baixo sairia de baixo do ponteiro. */
    const alturas = new Map<string, number>();
    const seguras = new Set<HTMLElement>();
    const segurarAColuna = (k: string) => {
      const col = quadro.current?.querySelector<HTMLElement>(`[data-alvo="${CSS.escape(k)}"]`);
      if (!col || eixo === 'x') return;
      const parada = alturas.get(k);
      // a altura de agora só serve à coluna que apareceu com o card no ar: nas outras, as vagas ainda abrem e fecham
      const chegada = k === de ? null : col.querySelector('.quadro-lugar[data-chegada]');
      col.style.minHeight = `${parada === undefined ? col.offsetHeight : parada + (chegada ? chegada.scrollHeight + VAO_DOS_CARDS : 0)}px`;
      seguras.add(col);
    };
    const largarAsColunas = () => {
      for (const col of seguras) {
        const segura = col.offsetHeight;
        col.style.minHeight = '';
        if (!semMovimento()) col.animate([{ minHeight: `${segura}px` }, { minHeight: `${col.offsetHeight}px` }], { duration: DURACAO_VAGA, easing: SUAVE });
      }
    };
    const aRoda = () => subiu && levada.girouARoda();
    const aoRolar = () => {
      if (!subiu) return;
      const pelaRoda = levada.rolou();
      if (mira) mira.rolou();
      else if (pelaRoda) atualizar();
    };
    const subir = () => {
      subiu = true;
      for (const col of quadro.current?.querySelectorAll<HTMLElement>('.quadro-coluna[data-alvo]') ?? []) alturas.set(col.dataset.alvo!, col.offsetHeight);
      // com outro card no ar, a tela não corre atrás do que foi largado antes
      clearTimeout(revelando.current);
      document.documentElement.classList.add(toque ? 'quadro-arrastando-toque' : 'quadro-arrastando');
      getSelection()?.removeAllRanges();
    };
    const atualizar = () => {
      levada.foi(ultimo);
      mira?.mover(ultimo);
      if (!subiu) return;
      const em = mira ? vaga : levadoAte(ultimo);
      const novo: NoAr = { c, toque, de, x: ultimo.x, y: ultimo.y, dx: x0 - r.left, dy: y0 - r.top, largura: r.width, sobre: em && { ...em, resultado: resultadoDe(c, de, em) }, casa, junta: !!mira };
      // enquanto ele passa sobre o mesmo lugar, só o card no ar anda: o quadro não redesenha a cada passo do ponteiro
      if (voando && fantasmaNoAr.current && JSON.stringify(voando.sobre) === JSON.stringify(novo.sobre)) {
        Object.assign(voando, { x: novo.x, y: novo.y });
        Object.assign(fantasmaNoAr.current.style, { left: `${novo.x - novo.dx}px`, top: `${novo.y - novo.dy}px` });
        return;
      }
      if (voando?.sobre && voando.sobre.k !== novo.sobre?.k) segurarAColuna(voando.sobre.k);
      voando = novo;
      setNoAr(novo);
      // fora das colunas, a que as vagas deste arrasto tiraram de baixo do ponteiro volta a valer quando elas assentam
      clearTimeout(assentar);
      assentar = setTimeout(() => {
        if (vaga) return;
        levada.assentou();
        if (mira) mira.rolou();
        else atualizar();
      }, DURACAO_VAGA + 40);
    };
    const segurou = toque
      ? setTimeout(() => {
          subir();
          travado.current = true;
          // o card sai da coluna (a vaga fecha) quando passa sobre outra: o toque continua mirando o elemento que saiu da
          // tela, e o que vem dele não chega mais ao quadro. A trava fica nele também, e o ponteiro passa para o quadro
          alvo.addEventListener('touchmove', travaToque, { passive: false });
          try {
            quadro.current?.setPointerCapture(e.pointerId);
          } catch {
            // o dedo já saiu: o pointerup chega à janela
          }
          navigator.vibrate?.(8);
          atualizar();
        }, TOQUE_LONGO)
      : undefined;
    // o card levado até perto da borda: o quadro rola de lado e a página, de pé
    const rolar = setInterval(() => {
      if (!subiu) return;
      const q = quadro.current;
      const caixa = q?.getBoundingClientRect();
      const antesX = q?.scrollLeft;
      const antesY = scrollY;
      const antesTopo = q?.scrollTop;
      if (q && caixa) {
        if (ultimo.x > caixa.right - 48 && levada.rumoA('direita')) q.scrollLeft += 18;
        else if (ultimo.x < caixa.left + 48 && levada.rumoA('esquerda')) q.scrollLeft -= 18;
        // o Kanban rola de pé por dentro (o topo das colunas preso)
        if (q.scrollHeight > q.clientHeight) {
          if (ultimo.y > caixa.bottom - 40 && levada.rumoA('baixo')) q.scrollTop += 18;
          else if (ultimo.y < caixa.top + 40 && levada.rumoA('cima')) q.scrollTop -= 18;
        }
      }
      if (ultimo.y > innerHeight - 40 && levada.rumoA('baixo')) scrollBy(0, 18);
      else if (ultimo.y < 40 && levada.rumoA('cima')) scrollBy(0, -18);
      if (q?.scrollLeft === antesX && q?.scrollTop === antesTopo && scrollY === antesY) return;
      levada.rolouPelaBorda();
      if (!mira) atualizar();
    }, 30);
    const largar = () => {
      clearTimeout(segurou);
      clearInterval(rolar);
      clearTimeout(assentar);
      travado.current = false;
      alvo.removeEventListener('touchmove', travaToque);
      removeEventListener('pointermove', mover);
      removeEventListener('pointerup', soltar);
      removeEventListener('pointercancel', soltar);
      removeEventListener('keydown', tecla, true);
      removeEventListener('scroll', aoRolar, true);
      removeEventListener('wheel', aRoda, true);
      mira?.fim();
      largarAsColunas();
      subiu = false;
      document.documentElement.classList.remove('quadro-arrastando', 'quadro-arrastando-toque');
      setNoAr(null);
    };
    const mover = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      if (toque && !subiu) {
        // o dedo andou antes de segurar: é a rolagem
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) largar();
        return;
      }
      if (!subiu && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      if (!subiu) subir();
      ultimo = { x: ev.clientX, y: ev.clientY };
      atualizar();
    };
    /** O card volta pelo ar até o lugar de onde saiu (o lugar dele na coluna, ou onde estava, se a vaga fechou). */
    const voltar = (de: Ponto, encolhido: boolean) => {
      const onde = quadro.current?.querySelector<HTMLElement>(`[data-alvo="${CSS.escape(colunaDe)}"] .quadro-lugar[data-de="${CSS.escape(c.id)}"]`)?.getBoundingClientRect() ?? r;
      setVolta({ c, k: colunaDe, de, para: { x: onde.left, y: onde.top }, largura: r.width, encolhido, pegou });
      setTimeout(() => setVolta((v) => (v?.c.id === c.id ? null : v)), DURACAO_VAGA + 40);
    };
    const depoisDoArrasto = () => {
      arrastou.current = true;
      setTimeout(() => (arrastou.current = false), toque ? 400 : 0);
    };
    /** O card volta ao lugar, do ponto em que está, e nada muda (nem a etapa, nem a ordem). */
    const cancelar = () => {
      const encolhido = !!mira?.encolhido();
      largar();
      depoisDoArrasto();
      voltar({ x: ultimo.x - pegou.x, y: ultimo.y - pegou.y }, encolhido);
    };
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      if (!subiu) return largar();
      ev.preventDefault();
      ev.stopImmediatePropagation();
      cancelar();
    };
    const soltar = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!subiu) return largar();
      const ponto = { x: ev.clientX, y: ev.clientY };
      const encolhido = !!mira?.encolhido();
      const cai = ev.type === 'pointercancel' ? null : mira ? mira.soltar(ponto) : levadoAte(ponto);
      // no lugar de onde saiu, nada muda, nem a ordem guardada
      const antesEm = (l: LugarNoQuadro) => antesAgora(l, listas.current.get(l.k) ?? []);
      const emCasa = cai?.k === casa.k && (cai.antes === casa.antes || antesEm(cai) === antesEm(casa));
      const em = cai && !emCasa ? { k: cai.k, antes: antesEm(cai) } : null;
      const coluna = em && quadro.current?.querySelector<HTMLElement>(`[data-alvo="${CSS.escape(em.k)}"]`);
      const abertosParaAVaga = coluna ? subgruposDe(coluna, (s) => !!s.querySelector('.quadro-lugar[data-chegada]')) : [];
      largar();
      depoisDoArrasto();
      const resultado: ResultadoDoArrasto = em ? resultadoDe(c, de, em) : { nada: true };
      const semSubgrupo = !subgrupoEm(em?.k ?? de);
      const pousar = () => (pouso.current = { id: c.id, x: ponto.x - pegou.x, y: ponto.y - pegou.y, encolhido, pegou });
      if (em && 'nada' in resultado && em.k === de && semSubgrupo) {
        // a ordem livre da coluna: o card cai na vaga de chegada
        pousar();
        mudarOrdemDe(de, { ...ordemDe(de), livre: comOCardAntes(listas.current.get(de) ?? [], c.id, em.antes) });
        return;
      }
      if (em && 'etapa' in resultado) {
        pousar();
        // o que abriu para a vaga (os "dias anteriores", o dia) fica aberto: a pessoa vê onde o card caiu
        recolher(abertosParaAVaga, false);
        for (const x of [c, ...(c.associados ?? [])]) agora.current.mudar(x, resultado.etapa);
        if (semSubgrupo) mudarOrdemDe(em.k, { ...ordemDe(em.k), livre: comOCardAntes(listas.current.get(em.k) ?? [], c.id, em.antes) });
        setSaiuDe(`${de}|${c.id}`);
        setTimeout(() => setSaiuDe((m) => (m === `${de}|${c.id}` ? null : m)), DURACAO_VAGA + 60);
        trazerAVista(() => quadro.current?.querySelector(`.quadro-coluna:not([data-recolhida]) .quadro-lugar[data-de="${CSS.escape(c.id)}"]:not(.saindo *)`), { depoisDeLargar: true });
        setAviso(null);
        return;
      }
      // recusado (ou sem mudança): o card volta ao lugar; a recusa diz por quê
      voltar({ x: ponto.x - pegou.x, y: ponto.y - pegou.y }, encolhido);
      if ('recusa' in resultado) setAviso({ texto: resultado.recusa, de: c.id });
    };
    addEventListener('pointermove', mover);
    addEventListener('pointerup', soltar);
    addEventListener('pointercancel', soltar);
    addEventListener('keydown', tecla, true);
    addEventListener('scroll', aoRolar, { capture: true, passive: true });
    addEventListener('wheel', aRoda, { capture: true, passive: true });
  };
  // o subgrupo da coluna pela chave "conjunto/coluna"
  const subgrupoEm = (k: string): Subgrupo => subgrupoDaColuna(agora.current.escolha, k.slice(0, k.lastIndexOf('/')), k.slice(k.lastIndexOf('/') + 1) as ColunaDoBloco);
  const achar = (k: string, id: string): CardComAssociados | undefined => {
    const l = lugares.current.get(k);
    if (!l) return undefined;
    for (const c of emBlocosDosAssociados(l.col.cards, ladoALado)) if (c.id === id) return c;
    return undefined;
  };

  /** O card à vista com este id (também o associado, que não tem lugar próprio). */
  const daTela = (id: string) => {
    for (const b of agora.current.blocos) for (const lista of Object.values(b.colunas) as CardDaProducao[][]) for (const c of lista) if (c.id === id) return c;
    return undefined;
  };

  // o espaço com o mouse sobre o card abre o card (num campo, num botão ou com um diálogo aberto, não)
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('input, textarea, select, [contenteditable="true"], button, a, [role="dialog"]')) return;
      const sob = [...(quadro.current?.querySelectorAll<HTMLElement>('.prod-card:hover') ?? [])].pop();
      const lugar = sob?.closest<HTMLElement>('.quadro-lugar[data-de]');
      const k = lugar?.closest<HTMLElement>('[data-alvo]')?.dataset.alvo;
      const c = sob && k ? achar(k, sob.dataset.producao ?? '') : undefined;
      if (!sob || !c) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      agora.current.abrir(c, sob);
    };
    addEventListener('keydown', tecla, true);
    return () => removeEventListener('keydown', tecla, true);
  });

  /* ---------- as colunas à vista ---------- */
  const conjuntoNoAr = noAr ? noAr.de.slice(0, noAr.de.lastIndexOf('/')) : null;
  const colunasDe = (j: ConjuntoDoQuadro) => colunasDoConjunto(cardsDe(j), { semSeparar: !p.edicao && escolha.semSeparar.includes(j.id), noAr: p.edicao || conjuntoNoAr === j.id });
  const vistos = p.aviso ? [] : conjuntos.map((j) => ({ j, colunas: colunasDe(j) })).filter((x) => x.colunas.length);
  const idsVistos = vistos.map((x) => x.j.id);
  const precisaMontar = (cards: readonly CardDaProducao[]) => cards.some((c) => c.id === p.revelar || c.id === p.cardAberto);
  const alca = useOrdemPelaAlca();
  const reordenar = {
    mudar: (ids: string[]) => mudarEscolha({ ordem: { promeiro: mudarAOrdemDosConjuntos(ordemDosConjuntos, ids) } }, false),
    guardar: (ids: string[]) => mudarEscolha({ ordem: { promeiro: mudarAOrdemDosConjuntos(ordemDosConjuntos, ids) } }, true),
  };

  // a volta da revisão: o card de antes à vista, mesmo na coluna ou no subgrupo que voltaram recolhidos (os começos
  // recolhidos: a Entregue, os dias antigos dela e os "dias anteriores"). A tela rola até ele depois da dobra, se ele não estiver na janela
  useLayoutEffect(() => {
    if (!p.revelar) return;
    const card = quadro.current?.querySelector<HTMLElement>(`.prod-card[data-producao="${CSS.escape(p.revelar)}"]`);
    if (!card) return;
    p.aoRevelar?.();
    const coluna = card.closest<HTMLElement>('.quadro-coluna');
    const k = coluna?.dataset.alvo;
    if (!k) return;
    const colunaRecolhida = coluna.hasAttribute('data-recolhida');
    // os subgrupos fechados em volta do card: o dia e, em volta dele, os "dias anteriores"
    const fechados = subgruposDe(coluna, (s) => s.contains(card) && !!s.querySelector(':scope > .prod-dia[data-recolhido]'));
    if (!colunaRecolhida && !fechados.length) return;
    recolher(colunaRecolhida ? [k, ...fechados] : fechados, false);
    trazerAVista(() => card);
  });
  // o deslize: as colunas que mudam de lugar (a alça, as que aparecem) e os cards que mudam de lugar na lista
  // F5 (auditoria, 12/12/2026): na troca entre Kanban e Lista, as colunas e os cards deslizam até o lugar novo e crescem
  // até a largura nova; com o movimento reduzido, troca direto
  const linhasAntes = useRef(linhas);
  const trocouOLayout = linhasAntes.current !== linhas;
  useLayoutEffect(() => {
    linhasAntes.current = linhas;
  });
  useDeslize(quadro, '.quadro-coluna:not([data-no-ar] .quadro-coluna)', 'data-alvo', `${linhas}|${vistos.map((x) => `${x.j.id}:${x.colunas.map((c) => c.id).join('+')}`).join(',')}`, { chegada: false, esmaecer: false, maximo: Infinity, crescer: trocouOLayout });
  useDeslize(quadro, '.quadro-cards > .vaga-y:not(.saindo) > .vaga-dentro > .quadro-lugar[data-de]:not(.saindo *)', 'data-de', JSON.stringify([linhas, vistos.map((x) => x.colunas.map((c) => c.cards.map((y) => `${y.id}:${y.etapa}`))), p.ordem, escolha.subgrupo, escolha.subgrupos, escolha.semSeparar, filtros]), { chegada: false, esmaecer: false, ...(trocouOLayout ? { maximo: Infinity, crescer: true, dentro: { seletor: '.quadro-coluna', atributo: 'data-alvo' } } : {}) });

  // largado, o card desce de onde estava no ar até a vaga que abriu (o lugar dele agora), sem passar pelo lugar de onde saiu
  useLayoutEffect(() => {
    const de = pouso.current;
    if (!de) return;
    pouso.current = null;
    const el = quadro.current?.querySelector<HTMLElement>(`.quadro-lugar[data-de="${CSS.escape(de.id)}"]:not(.saindo *)`);
    if (!el || semMovimento()) return;
    const r = el.getBoundingClientRect();
    // o deslize do lugar antigo, se houver, dá a vez à descida
    for (const a of el.getAnimations()) if (a.effect instanceof KeyframeEffect && a.effect.getKeyframes().some((k) => 'transform' in k)) a.cancel();
    const doAr = `translate(${de.x - r.left}px, ${de.y - r.top}px) rotate(2deg)`;
    // o que estava encolhido na etiqueta cresce enquanto pousa
    const transformOrigin = `${de.pegou.x}px ${de.pegou.y}px`;
    const passos = de.encolhido
      ? [
          { transform: `${doAr} scale(0.3)`, transformOrigin, opacity: 0 },
          { transform: 'none', transformOrigin, opacity: 1 },
        ]
      : [{ transform: doAr }, { transform: 'none' }];
    el.animate(passos, { duration: DURACAO_VAGA, easing: SUAVE });
  });
  const sobre = noAr?.sobre ?? null;
  const aceita = sobre && ('etapa' in sobre.resultado || ('nada' in sobre.resultado && sobre.k === noAr!.de && !subgrupoEm(sobre.k)));

  /** a vaga é o lugar de onde o card saiu (fora das colunas e, na coluna com subgrupo, na coluna inteira): ele fica
      guardado, e nada anda */
  const emCasa = !!noAr && (!sobre || (sobre.k === noAr.de && (sobre.antes === noAr.casa.antes || !!subgrupoEm(sobre.k))));
  const marcaEm = (k: string, id: string) => (volta?.k === k && volta.c.id === id ? 'voltando' : noAr?.de === k && noAr.c.id === id ? (emCasa ? 'casa' : 'marca') : '');
  // o card no ar sobre outra coluna que o aceita já saiu desta: a vaga dele fecha (e abre de novo se ele voltar)
  const foiParaOutra = noAr && sobre && aceita && sobre.k !== noAr.de ? noAr : null;
  const saiuDaColuna = (k: string, c: CardDaProducao) => (foiParaOutra?.de === k && [foiParaOutra.c, ...(foiParaOutra.c.associados ?? [])].some((x) => x.id === c.id)) || saiuDe === `${k}|${c.id}`;
  const cards = (k: string, lista: CardComAssociados[], sigla: boolean, etapa: boolean) => <ListaDeCards k={k} lista={lista} sigla={sigla} etapa={etapa} densidade={densidade} card={p.card} marca={marcaEm} />;

  const coluna = (j: ConjuntoDoQuadro, col: ColunaDoQuadro, nColunas: number) => {
    const k = `${j.id}/${col.id}`;
    lugares.current.set(k, { j, col });
    const marcadas = filtros[k];
    // a marcada que já não tem card nesta coluna: o nome vem de outro card do quadro
    const nomesMarcados = marcadas?.map((id) => nomeDaAtracao(id, [...col.cards, ...p.blocos.flatMap((b) => Object.values(b.colunas).flat())])).join(', ');
    const doFiltro = comAsAtracoes(col.cards, marcadas).filter((c) => !saiuDaColuna(k, c));
    const vencidosNaFrente = col.etapa === 'produzindo';
    const ordem = { ...ordemDe(k), vencidosNaFrente };
    // a vaga de chegada: a cópia do card no ar, já na etapa nova, onde ele vai cair
    const chegaAqui = noAr && sobre && aceita && !emCasa && sobre.k === k ? { ...('etapa' in sobre.resultado ? p.naEtapa(noAr.c, sobre.resultado.etapa) : noAr.c), id: `${noAr.c.id}${CHEGADA}` } : null;
    const livre = naOrdemLivre(doFiltro, ordem, hoje);
    listas.current.set(
      k,
      livre.map((c) => c.id),
    );
    const sigla = j.blocos.length > 1;
    const blocos = (cards: CardDaProducao[]) => emBlocosDosAssociados(cards, ladoALado);
    const subgrupo = subgrupoDaColuna(escolha, j.id, col.id);
    // a coluna que mistura as etapas (sem "Separar em etapas"): a bolinha da etapa em cada card, menos no subgrupo da etapa
    const misturada = col.inteira && subgrupo !== 'etapa' && new Set(col.cards.map((c) => c.etapa)).size > 1;
    let corpo: ReactNode;
    if (!subgrupo) {
      const ids = livre.map((c) => c.id);
      const naTela = chegaAqui ? comOCardAntes(ids, chegaAqui.id, antesAgora(sobre!, ids)).map((id) => (id === chegaAqui.id ? chegaAqui : livre.find((c) => c.id === id)!)) : livre;
      corpo = naTela.length ? cards(k, blocos(naTela), sigla, misturada) : null;
    } else {
      const comChegada = chegaAqui ? [...doFiltro, chegaAqui] : doFiltro;
      const porSubgrupo = { dia: porDia, status: porStatus, etapa: porEtapa, atracao: porAtracao }[subgrupo];
      const todos = porSubgrupo(comChegada, ordem, hoje);
      const emSubgrupos = (subs: SubgrupoNaColuna[]): ReactNode => (
        <Vagas itens={subs} chave={(s) => s.id}>
          {(s) => {
            const ks = `${k}|${s.id}`;
            // o subgrupo recolhido abre enquanto a vaga de chegada estiver nele
            const fechado = recolhido(ks, !!s.dias || diaRecolhidoDeInicio(col.etapa, s.dia, hoje)) && !s.cards.some((c) => ehChegada(c.id));
            const reais = s.cards.filter((c) => !ehChegada(c.id)).length;
            return (
              <div className="quadro-subgrupo" data-sub={s.id}>
                <DivisoriaRecolhivel
                  nome={s.dia ? diaEscrito(s.dia, hoje) : s.nome}
                  mao={s.dia === hoje ? 'mao hoje' : ''}
                  n={reais}
                  conta={plural(reais, 'card', 'cards')}
                  recolhida={fechado}
                  alternar={() => recolher([ks], !fechado)}
                />
                {fechado && <GrifosRecolhidos cards={s.cards} />}
                <Dobra soAberta={!precisaMontar(s.cards)} dobrada={fechado}>
                  {s.dias ? <div className="quadro-coluna-dentro">{emSubgrupos(s.dias)}</div> : cards(k, blocos(s.cards), sigla, misturada)}
                </Dobra>
              </div>
            );
          }}
        </Vagas>
      );
      corpo = emSubgrupos(vencidosNaFrente && subgrupo === 'dia' ? juntarOsAnteriores(todos, hoje) : todos);
    }
    const n = col.cards.length;
    const fechada = recolhida(k, col);
    const etapa = col.etapa;
    const daEtapa = comONomeDaEtapa(col, !!busca);
    const nome = daEtapa ? ROTULO_DA_COLUNA[etapa] : j.nome;
    const origem = daEtapa && !(p.edicao && j.blocos.length === 1) ? { nome: j.nome, icone: j.filmes ? ('filme' as const) : ('pino' as const) } : null;
    const icone = daEtapa ? null : j.filmes ? 'filme' : 'pino';
    const pos = idsVistos.indexOf(j.id);
    const pedirAqui = p.pedir && (etapa === 'entrada') && !j.filmes ? p.pedir : undefined;
    return (
      <section key={k} className="quadro-coluna" data-alvo={k} data-coluna={col.id} data-subgrupo={subgrupo ?? undefined} data-recolhida={fechada || undefined} aria-label={nome}>
        <h3 className="quadro-coluna-topo">
          {idsVistos.length > 1 && (
            <Alca
              ordem={{
                id: `quadro:${k}`,
                nome: j.nome,
                posicao: pos + 1,
                de: idsVistos.length,
                pegar: (e) => alca.pegar({ id: j.id, ids: idsVistos, ...reordenar, atributo: 'data-conjunto', eixo, lista: quadro.current, rolar: eixo === 'x' ? '.quadro-grade' : undefined })(e),
                tecla: alca.tecla({ id: j.id, ids: idsVistos, ...reordenar, alca: `quadro:${k}` }),
              }}
            />
          )}
          <button type="button" className="quadro-coluna-nome" aria-expanded={!fechada} title={`${fechada ? 'Mostrar' : 'Recolher'} os cards de ${nome}`} onClick={() => alternarColuna(k, col)}>
            <span className="quadro-coluna-seta" aria-hidden="true">
              <Icone nome="baixo" tam={12} traco={2.4} className="seta-que-recolhe" />
            </span>
            {origem && (
              <span className="quadro-coluna-origem" title={origem.nome} aria-label={origem.nome} role="img">
                <Icone nome={origem.icone} tam={14} traco={2} />
              </span>
            )}
            {icone ? <Icone nome={icone} tam={15} traco={2} /> : <BolinhaDeEstado estado={etapa} />}
            <span className="quadro-coluna-texto">{nome}</span>
            <span className="quadro-coluna-n" aria-label={plural(n, 'card', 'cards')}>
              {n}
            </span>
          </button>
          {marcadas && (
            <span className="quadro-coluna-asterisco" title={`Só ${plural(marcadas.length, 'atração', 'atrações')}: ${nomesMarcados}`} aria-label={`Filtro da coluna: ${nomesMarcados}`}>
              *
            </span>
          )}
          <span className="quadro-coluna-canto">
            {pedirAqui && (
              <button type="button" className="botao-texto quadro-pedir" onClick={(e) => pedirAqui(j.blocos.length === 1 ? j.blocos[0] : '', e.currentTarget)}>
                + pedido
              </button>
            )}
            <MenuDaColuna
              nome={nome}
              separar={p.edicao ? undefined : { ligado: !escolha.semSeparar.includes(j.id), mudar: (ligado) => p.mudarEscolha(mudarOSeparar(escolha, j.id, ligado), true) }}
              subgrupo={{ opcoes: subgruposDoMenu(escolha, j.id), escolhida: subgrupo, escolher: (s) => p.mudarEscolha(escolherOSubgrupo(escolha, j.id, col.id, s), true) }}
              sentido={ordem.sentido}
              vencidosNaFrente={vencidosNaFrente}
              ordenar={(s) => mudarOrdemDe(k, ordenarPelaData(doFiltro, s, hoje, vencidosNaFrente))}
              atracoes={atracoesDaColuna(col.cards)}
              marcadas={marcadas}
              filtrar={(ids) =>
                setFiltros((f) => {
                  const n = { ...f };
                  if (ids) n[k] = ids;
                  else delete n[k];
                  return n;
                })
              }
            />
          </span>
        </h3>
        {fechada && <GrifosRecolhidos cards={doFiltro} />}
        <Dobra soAberta={!precisaMontar(col.cards)} dobrada={fechada} className="quadro-coluna-corpo">
          <div className="quadro-coluna-dentro">{corpo ?? (nColunas > 0 && <Vazio pequeno className="quadro-nada">{marcadas ? 'nada nesta atração' : 'nada aqui'}</Vazio>)}</div>
        </Dobra>
        {sobre?.k === k && <MarcaDoAlvo k={k} estado={'recusa' in sobre.resultado ? 'recusa' : aceita ? 'aceita' : 'nada'} abrir={() => recolher([k], false)} />}
      </section>
    );
  };

  const fantasma = noAr && { c: noAr.c, toque: noAr.toque, x: noAr.x - noAr.dx, y: noAr.y - noAr.dy, largura: noAr.largura };
  return (
    <section className="quadro-caixa" data-linhas={linhas || undefined} aria-label="O quadro das produções">
      {p.aviso}
      <div
        ref={quadro}
        className="quadro-grade"
        data-arrasto={noAr ? '' : undefined}
        onPointerDown={comecar}
        onClickCapture={(e) => {
          if (!arrastou.current) return;
          e.stopPropagation();
          e.preventDefault();
        }}
      >
        <Vagas eixo={eixo} como="div" itens={vistos} chave={(x) => x.j.id}>
          {({ j, colunas }) => (
            <div className="quadro-conjunto" data-conjunto={j.id} aria-label={j.nome} role="group">
              <Vagas eixo={eixo} como="div" itens={colunas} chave={(c) => `${j.id}/${c.id}`}>
                {(c) => coluna(j, c, colunas.length)}
              </Vagas>
            </div>
          )}
        </Vagas>
      </div>
      {fantasma && (
        <div ref={fantasmaNoAr} className="quadro-fantasma" data-toque={fantasma.toque || undefined} style={{ left: fantasma.x, top: fantasma.y, width: fantasma.largura, ...doPonteiro({ x: noAr.dx, y: noAr.dy }) }} aria-hidden="true">
          {p.card(fantasma.c, { sigla: variasPracas(fantasma.c), densidade })}
          {sobre && 'recusa' in sobre.resultado && (
            <span className="quadro-fantasma-nao">
              <Icone nome="atencao" tam={13} traco={2} />
              não solta aqui
            </span>
          )}
        </div>
      )}
      {noAr?.junta && <JuntarNoArrasto ref={mudarOSinal} card={noAr.c} />}
      {volta && (
        <div className="quadro-fantasma quadro-fantasma-volta" data-encolhido={volta.encolhido || undefined} style={{ left: volta.para.x, top: volta.para.y, width: volta.largura, ['--de-x' as string]: `${volta.de.x - volta.para.x}px`, ['--de-y' as string]: `${volta.de.y - volta.para.y}px`, ...doPonteiro(volta.pegou) }} aria-hidden="true">
          {p.card(volta.c, { sigla: variasPracas(volta.c), densidade })}
        </div>
      )}
      {aviso && <AvisoDoArrasto texto={aviso.texto} de={aviso.de} fechar={() => setAviso(null)} />}
    </section>
  );
}
