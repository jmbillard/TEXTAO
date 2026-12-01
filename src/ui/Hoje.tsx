import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useApagadas, useRelerQuandoMudar } from './apagarDoCard';
import { armazenamento, lerAvisosDoHoje, lerHoje, lerProducaoAberta, mudarArteDaProducao, permissoesDeQuemUsa, tirarAvisoDoHoje, type ArteDoCard, type ExtrasDoCardNoHoje, type LeituraDoHoje, type PautaDoEditorNoHoje, type ProducaoAberta as ProducaoLida } from '../dados/armazenamento';
import { ouvirComentarios } from '../dados/comentarios';
import { pedirConversa } from '../dados/conversaDoCard';
import { blocosDoHoje, comOCardNoHoje, comPrazoHoje, quandoChegou, type CardsDoHoje, type IdDoBloco } from '../modelo/hoje';
import { oQueFez, quandoDoAviso, type AvisoDoHoje } from '../modelo/avisosDoHoje';
import { caminhosDoCard } from '../modelo/caminhosDoCard';
import { separarAsAlteracoes, semOPrefixo } from '../modelo/alteracoes';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { diaEscrito, hojeEmSaoPaulo } from '../modelo/prazo';
import { ROTULO_DA_ETAPA_NA_PAUTA } from '../modelo/pauta';
import { categoriaDaAtracao } from '../modelo/vocabularios';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { BotoesDaEtapa, CardDaTela, VoceNasProducoes, lidaParaAbrir, useEtapaDoCard } from './Producoes';
import { PrazoNaTela, useDefinirPrazo } from './PrazoDaProducao';
import { ProducaoAberta } from './ProducaoAberta';
import { ArteDaProducao } from './ArteDaProducao';
import { BotaoDeCopiar, SISTEMA_DE_QUEM_VE } from './CaminhosDaArte';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';
import { Bolinha } from './pecasDoCard';
import { Icone } from './icones';
import { Conta, NadaNaBusca, Vazio } from './pecas';
import { ItemQueAbre, NumeroQueConta } from './topoDaAgenda';
import { Vagas } from './vagas';
import { useDesdeDaMarca } from './riscos';
import { rolarQuandoCouber, useFichaParaAVolta, type Volta } from './volta';
import { LER_ANDAMENTO_MS, pendentes } from './fila';
import { dataPorExtenso, haQuantoTempo } from './util';
import { Enfeites, useEnfeite } from './Enfeites';
import { RecadoDoDia } from './MesaDaPauta';
import { turnoEscrito } from './pecasDaPauta';
import './hoje.css';

/* O Hoje (#269, a spec #268): a tela inicial de todos, no lugar da Fila como entrada. Uma mesa de blocos por assunto,
   escolhidos pelas permissões (src/modelo/hoje.ts): duas colunas de trabalho e, à direita, os Avisos (#270) e a Fila; no
   celular, os Avisos primeiro, as colunas e a Fila no fim. Os blocos do Designer: Meus cards (as artes, o prazo, marcar
   a arte, copiar a saída e o Entregue) e Chegou (o Produzir), com as mesmas peças das Produções: o `CardDaTela` na forma
   `item`, o `useEtapaDoCard` (a mudança na hora e a caixinha do desfazer), o card aberto universal e as Vagas. Os do
   Editor (#272): o Recado do dia (o `RecadoDoDia` da Pauta), a Minha pauta (o hoje dele: a pauta do dia junto com as
   Produções com o nome dele no card, com o turno e a ilha) e os Próximos dias, os itens no mesmo `CardDaTela`, com a
   etapa da arte escrita como na Pauta e, na arte pronta, o copiar das bases. */

/** O bloco do Hoje: o título na letra dos títulos, o que ele é ao lado (`sub`) e a `Conta`; o corpo embaixo. */
export function BlocoDoHoje({ id, titulo, sub, n, rotulo, children }: { id: IdDoBloco; titulo: string; sub?: string; n?: number; rotulo?: string; children: ReactNode }) {
  return (
    <section className="hoje-bloco" data-bloco={id} aria-labelledby={`hoje-bloco-${id}`}>
      <header className="hoje-bloco-cabeca">
        <h2 id={`hoje-bloco-${id}`}>{titulo}</h2>
        {sub && <span className="hoje-bloco-sub">{sub}</span>}
        {n !== undefined && <Conta n={n} rotulo={rotulo ?? `${n}`} />}
      </header>
      <div className="hoje-bloco-corpo">{children}</div>
    </section>
  );
}

/** O card na busca da lupa: a claquete, a atração ou uma pessoa, sem caixa nem acento. */
const casa = (c: CardDaProducao, termo: string) => {
  const t = nomeComparavel(termo);
  return !t || [c.claquete, c.atracao, c.redator ?? '', c.editor ?? '', ...c.designers].some((x) => nomeComparavel(x).includes(t));
};

/** As artes do item dos Meus cards: as do pedido e as alterações (#234), cada uma marca e desmarca com um toque. */
function ArtesNoItem({ artes, marcar }: { artes: ArteDoCard[]; marcar?: (a: ArteDoCard) => void }) {
  const desde = useDesdeDaMarca(artes.filter((a) => a.feita).map((a) => a.nome));
  const { artes: doPedido, alteracoes } = separarAsAlteracoes(artes);
  const lista = [...doPedido, ...alteracoes];
  if (!lista.length) return null;
  return (
    <ol className="artes so-lista pa-artes hoje-artes" aria-label="Artes">
      <Vagas eixo="x" itens={lista} chave={(a) => a.nome}>
        {(a) => {
          const alteracao = alteracoes.includes(a);
          const n = (alteracao ? alteracoes.indexOf(a) + doPedido.length : doPedido.indexOf(a)) + 1;
          return <ArteDaProducao chip arte={a} n={n} desde={desde.get(a.nome)} fogo={false} alteracao={alteracao} rotulo={alteracao ? semOPrefixo(a.nome) : undefined} marcar={marcar && (() => marcar(a))} />;
        }}
      </Vagas>
    </ol>
  );
}

/** O nome do caminho no copiar do item: a saída da arte (os Meus cards do Designer) ou as bases (a arte pronta do Editor). */
const NOME_DO_COPIAR = { saida: 'a saída da arte', bases: 'as bases' } as const;

/** O copiar de um caminho do card no item (#269: a saída da arte; #272: as bases), o mesmo dos caminhos do card aberto
    (o `BotaoDeCopiar` só ícone); sem o caminho inteiro (sem atração, sem a pasta), não aparece. */
function CopiarOCaminho({ c, extras, raizes, qual }: { c: CardDaProducao; extras?: ExtrasDoCardNoHoje; raizes: LeituraDoHoje['raizes']; qual: keyof typeof NOME_DO_COPIAR }) {
  const tipo = extras?.categoria || categoriaDaAtracao(c.atracao);
  const caminho = caminhosDoCard({ claquete: c.claquete, pastas: c.atracao || extras?.pastas?.doFilme ? (extras?.pastas ?? null) : null, raizes, sistema: SISTEMA_DE_QUEM_VE, contexto: { atracao: c.atracao, tipo, praca: c.praca }, ajuste: extras?.ajusteDosCaminhos ?? null })[qual];
  if (!caminho.completo || !caminho.texto) return null;
  const nome = NOME_DO_COPIAR[qual];
  return <BotaoDeCopiar icone texto={caminho.texto} rotulo={`Copiar ${nome}`} descricao={`Copiar ${nome}: ${caminho.texto}`} />;
}

/** O card mudou (o card aberto, a releitura): no mesmo lugar da pauta do Editor, quando está nela. */
function comOCardNaPauta(p: PautaDoEditorNoHoje | null, c: CardDaProducao): PautaDoEditorNoHoje | null {
  if (!p || ![...p.hoje, ...p.proximos].some((i) => i.card.id === c.id)) return p;
  return { ...p, hoje: p.hoje.map((i) => (i.card.id === c.id ? { ...i, card: c } : i)), proximos: p.proximos.map((i) => (i.card.id === c.id ? { ...i, card: c } : i)) };
}

/** A Fila no Hoje: quantos roteiros esperam a revisão e há quanto o mais antigo chegou, com o Revisar. */
function FilaNoHoje({ irParaAFila }: { irParaAFila: () => void }) {
  const [fila, setFila] = useState<{ n: number; maisAntigo: string | null } | null>(null);
  useEffect(() => {
    let vivo = true;
    const ler = () =>
      void armazenamento.listar().then(
        (l) => {
          if (!vivo) return;
          const p = pendentes(l);
          const maisAntigo = p.map((r) => r.criadoEm ?? r.atualizadoEm).sort()[0] ?? null;
          setFila({ n: p.length, maisAntigo });
        },
        () => vivo && setFila({ n: 0, maisAntigo: null }),
      );
    ler();
    const t = setInterval(() => document.visibilityState === 'visible' && ler(), LER_ANDAMENTO_MS);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, []);
  return (
    <BlocoDoHoje id="fila" titulo="Fila" n={fila?.n} rotulo={fila ? `${fila.n} na fila` : undefined}>
      {!fila ? null : fila.n ? (
        <div className="hoje-fila">
          <p>
            <NumeroQueConta valor={fila.n} um="roteiro para revisar" varios="roteiros para revisar" />
            {fila.maisAntigo && <> · o mais antigo chegou {haQuantoTempo(fila.maisAntigo)}</>}
          </p>
          <button type="button" className="botao" onClick={irParaAFila}>
            Revisar
          </button>
        </div>
      ) : (
        <Vazio pequeno>nada na fila</Vazio>
      )}
    </BlocoDoHoje>
  );
}

/** O aviso na busca da lupa: a claquete, quem e o que disse. */
const casaOAviso = (a: AvisoDoHoje, termo: string) => {
  const t = nomeComparavel(termo);
  return !t || [a.claquete, a.quem.nome, a.texto].some((x) => nomeComparavel(x).includes(t));
};

/**
 * Os Avisos do Hoje (#270): as menções e as alterações pedidas, lidos ao abrir, a cada minuto com a aba à vista, quando
 * a aba volta e a cada comentário ao vivo. O × tira na hora (a vaga fecha) e vai ao servidor, lembrado por pessoa; o
 * desfazer devolve. O tirado que ainda vai ao servidor não volta numa releitura do meio.
 */
function useAvisosDoHoje() {
  const [avisos, setAvisos] = useState<AvisoDoHoje[] | null>(null);
  const [recusa, setRecusa] = useState('');
  const indo = useRef(new Set<string>());
  useEffect(() => {
    let vivo = true;
    const ler = () => void lerAvisosDoHoje().then((l) => vivo && setAvisos(l.filter((a) => !indo.current.has(a.id))), () => {});
    ler();
    const deNovo = () => document.visibilityState === 'visible' && ler();
    const t = setInterval(deNovo, LER_ANDAMENTO_MS);
    document.addEventListener('visibilitychange', deNovo);
    const parar = ouvirComentarios(ler);
    return () => {
      vivo = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', deNovo);
      parar();
    };
  }, []);
  const mudar = (a: AvisoDoHoje, voltar: boolean) => {
    setRecusa('');
    indo.current.add(a.id);
    const comEle = (l: AvisoDoHoje[] | null) => [...(l ?? []).filter((x) => x.id !== a.id), a].sort((x, y) => y.quando.localeCompare(x.quando));
    setAvisos((l) => (voltar ? comEle(l) : (l ?? []).filter((x) => x.id !== a.id)));
    tirarAvisoDoHoje(a.id, voltar).then(
      () => indo.current.delete(a.id),
      (e) => {
        indo.current.delete(a.id);
        setAvisos((l) => (voltar ? (l ?? []).filter((x) => x.id !== a.id) : comEle(l)));
        setRecusa(`Não ${voltar ? 'devolveu' : 'tirou'} o aviso: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      },
    );
  };
  return { avisos, recusa, recusar: setRecusa, limparRecusa: () => setRecusa(''), tirar: (a: AvisoDoHoje) => mudar(a, false), voltar: (a: AvisoDoHoje) => mudar(a, true) };
}

/** Um aviso: a bolinha de quem, "Fulano citou você · 9h58", o que disse e o card. O clique leva ao card; o × tira. */
function AvisoNoHoje({ a, hoje, abrir, tirar }: { a: AvisoDoHoje; hoje: string; abrir: (origem: HTMLElement) => void; tirar: () => void }) {
  const quando = quandoDoAviso(a.quando, hoje);
  return (
    <div className="hoje-aviso" data-aviso={a.id} data-tipo={a.tipo}>
      <button type="button" className="hoje-aviso-abre" onClick={(e) => abrir(e.currentTarget.closest<HTMLElement>('.hoje-aviso') ?? e.currentTarget)}>
        <Bolinha p={{ nome: a.quem.nome, email: a.quem.email, papel: '' }} />
        <span className="hoje-aviso-texto">
          <span className="hoje-aviso-quem">
            <b>{a.quem.nome}</b> {oQueFez(a)}
            {quando && <span className="hoje-aviso-quando"> · {quando}</span>}
          </span>
          <span className="hoje-aviso-frase">“{a.texto}”</span>
          <span className="prod-claquete">{a.claquete}</span>
        </span>
      </button>
      <button type="button" className="botao-icone pequeno hoje-aviso-tirar" aria-label={`Tirar o aviso de ${a.quem.nome}`} title="Tirar o aviso" onClick={tirar}>
        <Icone nome="fechar" tam={14} traco={2} />
      </button>
    </div>
  );
}

export function Hoje({ topo, volta = null, irParaAFila }: { topo: ReactNode; /** a volta da tela do roteiro aberta pelo card (#228, #252): a rolagem e o card aberto de novo */ volta?: Volta | null; irParaAFila: () => void }) {
  const permissoes = permissoesDeQuemUsa();
  const blocos = blocosDoHoje(permissoes);
  const doTrabalho = [...blocos.colunas[0], ...blocos.colunas[1]];
  const temOsDoDesigner = doTrabalho.some((b) => b === 'meus' || b === 'chegou');
  const temOsDoEditor = doTrabalho.some((b) => b === 'pauta' || b === 'proximos');
  const temBlocos = temOsDoDesigner || temOsDoEditor;
  const [hoje, setHoje] = useState(hojeEmSaoPaulo);
  const [lido, setLido] = useState<LeituraDoHoje | null>(null);
  const [cardsDoServidor, setCards] = useState<CardsDoHoje>({ meus: [], chegou: [] });
  // #297: o card apagado no card aberto sai na hora (e das contagens), antes da releitura
  const apagadas = useApagadas();
  const cards = useMemo(() => (apagadas.size ? { meus: cardsDoServidor.meus.filter((c) => !apagadas.has(c.id)), chegou: cardsDoServidor.chegou.filter((c) => !apagadas.has(c.id)) } : cardsDoServidor), [cardsDoServidor, apagadas]);
  const [extras, setExtras] = useState<Record<string, ExtrasDoCardNoHoje>>({});
  // a pauta do Editor (#272): o hoje dele e os próximos dias, sem o card apagado no card aberto
  const [pautaDoServidor, setPauta] = useState<PautaDoEditorNoHoje | null>(null);
  const pauta = useMemo(() => (pautaDoServidor && apagadas.size ? { ...pautaDoServidor, hoje: pautaDoServidor.hoje.filter((i) => !apagadas.has(i.card.id)), proximos: pautaDoServidor.proximos.filter((i) => !apagadas.has(i.card.id)) } : pautaDoServidor), [pautaDoServidor, apagadas]);
  // a marca "mudou" (#271): os cards que outra pessoa mudou depois da última vez que a pessoa os abriu
  const [mudou, setMudou] = useState<ReadonlySet<string>>(new Set());
  const [erro, setErro] = useState('');
  const [recusaDaArte, setRecusaDaArte] = useState('');
  const [aberta, setAberta] = useState<{ card: CardDaProducao; origem: HTMLElement | null; inicial: ProducaoLida | null } | null>(null);
  const [busca, setBusca] = useBuscaDaTela();
  const avisos = useAvisosDoHoje();
  const enfeite = useEnfeite();
  const [caixinhaDoAviso, setCaixinhaDoAviso] = useState<Desfazivel | null>(null);
  const designer = lido?.voce.designer ?? null;
  const reler = useRef<() => void>(() => {});
  useRelerQuandoMudar(useCallback(() => reler.current(), []));
  useEffect(() => {
    if (!temBlocos) return;
    let vivo = true;
    const ler = (primeira: boolean) =>
      lerHoje().then(
        (d) => {
          if (!vivo) return;
          setLido(d);
          setCards({ meus: d.meus, chegou: d.chegou });
          setExtras(d.extras);
          setPauta(d.pauta ?? null);
          setMudou(new Set(d.mudou ?? []));
          setErro('');
          setHoje(hojeEmSaoPaulo());
        },
        // na releitura, o erro não apaga os blocos que já estão à vista
        (e) => vivo && primeira && setErro(e instanceof Error ? e.message : 'Não deu para ler o Hoje.'),
      );
    void ler(true);
    reler.current = () => void ler(false);
    // como as Produções: a cada minuto com a aba à vista, e de novo quando a aba volta à vista
    const deNovo = () => document.visibilityState === 'visible' && void ler(false);
    const t = setInterval(deNovo, LER_ANDAMENTO_MS);
    document.addEventListener('visibilitychange', deNovo);
    return () => {
      vivo = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', deNovo);
    };
  }, [temBlocos]);

  /** O card que mudou (a etapa, o card aberto, o prazo) vai para o bloco certo, na hora. */
  const aplicar = useCallback(
    (c: CardDaProducao) => {
      if (designer) setCards((h) => comOCardNoHoje(h, c, designer));
      setPauta((p) => comOCardNaPauta(p, c));
    },
    [designer],
  );
  const etapa = useEtapaDoCard({ designer, aplicar, reler: () => reler.current() });
  const prazo = useDefinirPrazo(aplicar);
  // no Hoje, o card seu só se entrega (a volta para a Entrada fica nas Produções e no card aberto)
  const acoes = (c: CardDaProducao, noCardAberto = false) => (designer ? etapa.acoes(c, { semAviso: !noCardAberto && aberta?.card.id === c.id, para: noCardAberto ? undefined : (e) => e.filter((x) => x !== 'entrada') }) : null);

  /** Marcar e desmarcar a arte, como no card aberto: na hora, e com a resposta, o que o servidor diz. */
  const marcar = (c: CardDaProducao, a: ArteDoCard) => {
    const antes = extras[c.id]?.artesDoCard ?? [];
    const comAs = (artes: ArteDoCard[]) => setExtras((x) => ({ ...x, [c.id]: { ...x[c.id], artesDoCard: artes } }));
    setRecusaDaArte('');
    comAs(antes.map((x) => (x.nome === a.nome ? { ...x, feita: !a.feita } : x)));
    mudarArteDaProducao(c.id, a.nome, a.feita ? 'desmarcar' : 'marcar').then(
      (r) => {
        if (r.aberta?.artesDoCard) comAs(r.aberta.artesDoCard);
        if (r.producao) aplicar(r.producao);
        if (r.aviso) setRecusaDaArte(r.aviso);
      },
      (e) => {
        comAs(antes);
        setRecusaDaArte(`Não ${a.feita ? 'desmarcou' : 'marcou'} a arte: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      },
    );
  };

  /** Abrir o card limpa a marca "mudou" na hora (#271); o card aberto guarda no servidor que a pessoa o viu. */
  const tirarAMarca = (id: string) => setMudou((m) => (m.has(id) ? new Set([...m].filter((x) => x !== id)) : m));
  /** Abrir o card (o mesmo card aberto das Produções), lido antes por um instante para crescer já com a altura dele. */
  const abrir = (card: CardDaProducao, origem: HTMLElement) => {
    tirarAMarca(card.id);
    void lidaParaAbrir(card.id).then((inicial) => setAberta({ card, origem, inicial }));
  };
  const fechar = useCallback(() => {
    setAberta(null);
    // o que mudou lá dentro (as artes, os caminhos) volta para os blocos; depois de o card aberto sair, para a leitura
    // esperar o "fechou o card" (#271) e a marca não voltar
    setTimeout(() => reler.current(), 0);
  }, []);
  // a volta da tela do roteiro (a regra do #228, como nas Produções): o card aberto fica anunciado para a saída e, na
  // volta, a rolagem de antes e o card de novo
  useFichaParaAVolta(aberta?.card.id);
  const voltou = useRef(!volta?.ficha);
  useEffect(() => {
    if (voltou.current || !volta?.ficha || !lido) return;
    voltou.current = true;
    const id = volta.ficha;
    rolarQuandoCouber(volta.rolagem, () => {
      const origem = document.querySelector<HTMLElement>(`.hoje-bloco .prod-card[data-producao="${CSS.escape(id)}"]`);
      tirarAMarca(id);
      void lerProducaoAberta(id).then(
        (l) => l.card && setAberta({ card: l.card, origem, inicial: l }),
        () => {},
      );
    });
  }, [volta, lido]);
  // o card aberto volta para o card da tela: o que mudou de bloco (o Produzir no card aberto) é outro elemento, achado de novo
  useLayoutEffect(() => {
    if (!aberta || aberta.origem?.isConnected) return;
    const el = document.querySelector<HTMLElement>(`.hoje-bloco .prod-card[data-producao="${CSS.escape(aberta.card.id)}"]`);
    if (el) setAberta((a) => a && { ...a, origem: el });
  });
  /** O clique no aviso leva ao card (o card aberto universal, crescendo do aviso); a menção abre a conversa junto. */
  const abrirDoAviso = (a: AvisoDoHoje, origem: HTMLElement) => {
    if (a.tipo === 'mencao') pedirConversa(a.producao);
    tirarAMarca(a.producao);
    void lerProducaoAberta(a.producao).then(
      (l) => l.card && setAberta({ card: l.card, origem, inicial: l }),
      (e) => avisos.recusar(`Não abriu o card: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`),
    );
  };
  /** O × do aviso, com a caixinha do desfazer de sempre. */
  const tirarOAviso = (a: AvisoDoHoje) => {
    avisos.tirar(a);
    const id = `aviso:${a.id}:${Date.now()}`;
    setCaixinhaDoAviso({ id, texto: <>Você tirou o aviso de {a.quem.nome}.</>, desfazer: () => (setCaixinhaDoAviso(null), avisos.voltar(a)), fechar: () => setCaixinhaDoAviso((c) => (c?.id === id ? null : c)) });
  };
  // a caixinha é uma só: a ação nova (a etapa, o prazo) toma o lugar da do aviso
  const outraCaixinha = prazo.desfazivel ?? etapa.caixinha;
  useEffect(() => {
    if (outraCaixinha) setCaixinhaDoAviso(null);
  }, [outraCaixinha?.id]);
  const daPauta = pauta ? [...pauta.hoje, ...pauta.proximos].map((i) => i.card) : [];
  const cardAberto = aberta && ([...cards.meus, ...cards.chegou, ...daPauta].find((c) => c.id === aberta.card.id) ?? aberta.card);

  const meus = cards.meus.filter((c) => casa(c, busca));
  const chegou = cards.chegou.filter((c) => casa(c, busca));
  const buscando = !!busca.trim();
  const nComPrazoHoje = comPrazoHoje(cards.meus, hoje).length;
  const minhaPauta = (pauta?.hoje ?? []).filter((i) => casa(i.card, busca));
  const proximos = (pauta?.proximos ?? []).filter((i) => casa(i.card, busca));
  // o resumo do Editor: quantas do hoje dele já têm a arte entregue (a contagem do dia da Pauta)
  const nComArte = (pauta?.hoje ?? []).filter((i) => i.card.etapa === 'entregue').length;

  const item = (c: CardDaProducao, seu: boolean) => (
    <CardDaTela
      como="div"
      c={c}
      hoje={hoje}
      acoes={acoes(c)}
      abrir={(el) => abrir(c, el)}
      forma={
        seu
          ? { forma: 'item', sugerirPrazo: true, mudou: mudou.has(c.id) && aberta?.card.id !== c.id, designerDoGrupo: designer ?? undefined, artes: <ArtesNoItem artes={extras[c.id]?.artesDoCard ?? []} marcar={designer ? (a) => marcar(c, a) : undefined} />, antesDosBotoes: lido && <CopiarOCaminho c={c} extras={extras[c.id]} raizes={lido.raizes} qual="saida" /> }
          : { forma: 'item', mudou: mudou.has(c.id) && aberta?.card.id !== c.id, depoisDoPrazo: quandoChegou(extras[c.id]?.entradaEm, hoje) && <span className="hoje-chegou">{quandoChegou(extras[c.id]?.entradaEm, hoje)}</span> }
      }
    />
  );

  /** O item da pauta do Editor (#272): o card sem os botões da etapa (a edição se entrega no card aberto), a etapa da
      arte escrita como na Pauta ("Arte OK") e, nos Próximos dias, o dia; na arte pronta, o copiar das bases. */
  const itemDaPauta = (c: CardDaProducao, dia?: { dia: string; de: 'pauta' | 'exibe' }) => (
    <CardDaTela
      como="div"
      c={c}
      hoje={hoje}
      acoes={null}
      abrir={(el) => abrir(c, el)}
      forma={{
        forma: 'item',
        mudou: mudou.has(c.id) && aberta?.card.id !== c.id,
        depoisDoPrazo: (
          <>
            <span className="pauta-producao" data-etapa={c.etapa}>
              <span className="pauta-etapa">{ROTULO_DA_ETAPA_NA_PAUTA[c.etapa]}</span>
            </span>
            {dia && <span className="hoje-dia">{dia.de === 'pauta' ? `na pauta ${diaEscrito(dia.dia, hoje)}` : `vai ao ar ${diaEscrito(dia.dia, hoje)}`}</span>}
          </>
        ),
        antesDosBotoes: lido && c.etapa === 'entregue' && <CopiarOCaminho c={c} extras={extras[c.id]} raizes={lido.raizes} qual="bases" />,
      }}
    />
  );

  const bloco = (id: IdDoBloco): ReactNode => {
    if (id === 'recado') {
      // o recado do dia da coordenação (a peça da Pauta), abrindo a vaga quando chega e fechando quando sai
      const recado = pauta?.recado ?? [];
      return (
        <Vagas key={id} itens={recado.length ? [id] : []} chave={(k) => k}>
          {() => <RecadoDoDia linhas={recado} dia={hoje} hoje={hoje} />}
        </Vagas>
      );
    }
    if (id === 'pauta') {
      const sub = [turnoEscrito(pauta?.turno ?? null), pauta?.ilha ?? ''].filter(Boolean).join(' · ');
      return (
        <BlocoDoHoje key={id} id={id} titulo="Minha pauta" sub={sub || undefined} n={minhaPauta.length} rotulo={`${minhaPauta.length} ${minhaPauta.length === 1 ? 'claquete sua hoje' : 'claquetes suas hoje'}`}>
          <ul className="hoje-lista">
            <Vagas itens={minhaPauta} chave={(i) => i.card.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>{pauta?.erro ? 'a Pauta não respondeu' : 'nada na sua pauta hoje'}</Vazio>}>
              {(i) => itemDaPauta(i.card)}
            </Vagas>
          </ul>
        </BlocoDoHoje>
      );
    }
    if (id === 'proximos')
      return (
        <BlocoDoHoje key={id} id={id} titulo="Próximos dias" n={proximos.length} rotulo={`${proximos.length} ${proximos.length === 1 ? 'claquete nos próximos dias' : 'claquetes nos próximos dias'}`}>
          <ul className="hoje-lista">
            <Vagas itens={proximos} chave={(i) => i.card.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nada nos próximos dias</Vazio>}>
              {(i) => itemDaPauta(i.card, i)}
            </Vagas>
          </ul>
        </BlocoDoHoje>
      );
    if (id === 'meus')
      return (
        <BlocoDoHoje key={id} id={id} titulo="Meus cards" n={meus.length} rotulo={`${meus.length} ${meus.length === 1 ? 'card seu' : 'cards seus'}`}>
          <ul className="hoje-lista">
            <Vagas itens={meus} chave={(c) => c.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nenhum card seu</Vazio>}>
              {(c) => item(c, true)}
            </Vagas>
          </ul>
        </BlocoDoHoje>
      );
    if (id === 'chegou')
      return (
        <BlocoDoHoje key={id} id={id} titulo="Chegou" sub="Entrada" n={chegou.length} rotulo={`${chegou.length} na Entrada`}>
          <ul className="hoje-lista">
            <Vagas itens={chegou} chave={(c) => c.id} como="li" vazio={!lido ? null : buscando ? <NadaNaBusca termo={busca} /> : <Vazio pequeno>nada sem designer</Vazio>}>
              {(c) => item(c, false)}
            </Vagas>
          </ul>
        </BlocoDoHoje>
      );
    if (id === 'fila') return <FilaNoHoje key={id} irParaAFila={irParaAFila} />;
    // os Avisos (#270): o bloco abre a vaga dele quando chega o primeiro e fecha quando sai o último (no celular, vêm
    // antes dos blocos e somem quando não há nenhum)
    const todos = avisos.avisos ?? [];
    const lista = todos.filter((a) => casaOAviso(a, busca));
    return (
      <Vagas key={id} itens={todos.length ? [id] : []} chave={(k) => k}>
        {() => (
          <BlocoDoHoje id={id} titulo="Avisos" n={todos.length} rotulo={`${todos.length} ${todos.length === 1 ? 'aviso' : 'avisos'}`}>
            <ul className="hoje-lista">
              <Vagas itens={lista} chave={(a) => a.id} como="li" vazio={buscando ? <NadaNaBusca termo={busca} /> : null}>
                {(a) => <AvisoNoHoje a={a} hoje={hoje} abrir={(origem) => abrirDoAviso(a, origem)} tirar={() => tirarOAviso(a)} />}
              </Vagas>
            </ul>
          </BlocoDoHoje>
        )}
      </Vagas>
    );
  };

  return (
    <VoceNasProducoes.Provider value={designer ? { nome: designer, papel: 'designer' } : null}>
      <PrazoNaTela.Provider value={prazo.definir}>
        <div className="pagina hoje">
          {topo}
          <main className="hoje-pagina">
            <div className="hoje-cabeca">
              <h1>
                Hoje <small>{dataPorExtenso(hoje)}</small>
              </h1>
              {temBlocos && lido && (
                <p className="hoje-resumo">
                  {temOsDoDesigner && (
                    <>
                      <span>
                        <NumeroQueConta valor={cards.meus.length} um="card seu" varios="cards seus" />
                      </span>
                      <ItemQueAbre ver={nComPrazoHoje > 0} classe="hoje-resumo-prazo">
                        <NumeroQueConta valor={nComPrazoHoje} um="com prazo hoje" varios="com prazo hoje" />
                      </ItemQueAbre>
                    </>
                  )}
                  {/* o do Editor (#272): a contagem do dia da Pauta, "1 de 3 com a arte entregue" */}
                  {temOsDoEditor && pauta && (
                    <span className="hoje-resumo-arte">
                      <NumeroQueConta valor={nComArte} um={`de ${pauta.hoje.length} com a arte entregue`} varios={`de ${pauta.hoje.length} com a arte entregue`} />
                    </span>
                  )}
                </p>
              )}
              <BuscaDaTela valor={busca} mudar={setBusca} ativa={!aberta} dica="Buscar claquete, atração ou pessoa" rotulo="Buscar no Hoje" />
            </div>
            {erro && (
              <p className="hoje-falha" role="alert">
                {erro}
              </p>
            )}
            {(etapa.recusa || prazo.recusa || recusaDaArte || avisos.recusa) && (
              <p className="prod-recusa" role="alert">
                <span>{etapa.recusa || prazo.recusa || recusaDaArte || avisos.recusa}</span>
                <button
                  type="button"
                  className="botao-texto"
                  onClick={() => {
                    etapa.setRecusa('');
                    prazo.limparRecusa();
                    setRecusaDaArte('');
                    avisos.limparRecusa();
                  }}
                >
                  Fechar
                </button>
              </p>
            )}
            <div className="hoje-mesa">
              <div className="hoje-avisos">{blocos.lateral.filter((b) => b === 'avisos').map(bloco)}</div>
              <div className="hoje-coluna">{blocos.colunas[0].map(bloco)}</div>
              <div className="hoje-coluna">{blocos.colunas[1].map(bloco)}</div>
              <div className="hoje-lateral">{blocos.lateral.filter((b) => b !== 'avisos').map(bloco)}</div>
            </div>
            {cardAberto && aberta && (
              <ProducaoAberta
                producao={cardAberto.id}
                card={cardAberto}
                origem={aberta.origem}
                inicial={aberta.inicial}
                hoje={hoje}
                voce={designer}
                recusa={etapa.recusa}
                etapa={<BotoesDaEtapa acoes={acoes(cardAberto, true)} />}
                mudou={aplicar}
                fechar={fechar}
              />
            )}
            <CaixinhaDoDesfazer caixinha={caixinhaDoAviso ?? outraCaixinha} />
          </main>
          {/* os enfeites de fim de ano (#310): a mesma camada da Fila, nos vãos do Hoje */}
          {enfeite && <Enfeites tema={enfeite} />}
        </div>
      </PrazoNaTela.Provider>
    </VoceNasProducoes.Provider>
  );
}
