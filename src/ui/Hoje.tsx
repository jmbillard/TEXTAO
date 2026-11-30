import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { armazenamento, lerHoje, lerProducaoAberta, mudarArteDaProducao, permissoesDeQuemUsa, type ArteDoCard, type ExtrasDoCardNoHoje, type LeituraDoHoje, type ProducaoAberta as ProducaoLida } from '../dados/armazenamento';
import { blocosDoHoje, comOCardNoHoje, comPrazoHoje, quandoChegou, type CardsDoHoje, type IdDoBloco } from '../modelo/hoje';
import { caminhosDoCard } from '../modelo/caminhosDoCard';
import { separarAsAlteracoes, semOPrefixo } from '../modelo/alteracoes';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { hojeEmSaoPaulo } from '../modelo/prazo';
import { categoriaDaAtracao } from '../modelo/vocabularios';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { BotoesDaEtapa, CardDaTela, VoceNasProducoes, useEtapaDoCard } from './Producoes';
import { PrazoNaTela, useDefinirPrazo } from './PrazoDaProducao';
import { ProducaoAberta } from './ProducaoAberta';
import { ArteDaProducao } from './ArteDaProducao';
import { BotaoDeCopiar, SISTEMA_DE_QUEM_VE } from './CaminhosDaArte';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { CaixinhaDoDesfazer } from './desfazer';
import { Conta, NadaNaBusca, Vazio } from './pecas';
import { ItemQueAbre, NumeroQueConta } from './topoDaAgenda';
import { Vagas } from './vagas';
import { useDesdeDaMarca } from './riscos';
import { rolarQuandoCouber, useFichaParaAVolta, type Volta } from './volta';
import { LER_ANDAMENTO_MS, pendentes } from './fila';
import { dataPorExtenso, haQuantoTempo } from './util';
import './hoje.css';

/* O Hoje (#269, a spec #268): a tela inicial de todos, no lugar da Fila como entrada. Uma mesa de blocos por assunto,
   escolhidos pelas permissões (src/modelo/hoje.ts): duas colunas de trabalho e, à direita, os Avisos (#270) e a Fila; no
   celular, os Avisos primeiro, as colunas e a Fila no fim. Os blocos do Designer: Meus cards (as artes, o prazo, marcar
   a arte, copiar a saída e o Entregue) e Chegou (o Peguei), com as mesmas peças das Produções: o `CardDaTela` na forma
   `item`, o `useEtapaDoCard` (a mudança na hora e a caixinha do desfazer), o card aberto universal e as Vagas. */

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

/** O copiar da saída da arte do card (#269), o mesmo dos caminhos do card aberto (o `BotaoDeCopiar` só ícone); sem a
    saída inteira (sem atração, sem a pasta), não aparece. */
function CopiarASaida({ c, extras, raizes }: { c: CardDaProducao; extras?: ExtrasDoCardNoHoje; raizes: LeituraDoHoje['raizes'] }) {
  const tipo = extras?.categoria || categoriaDaAtracao(c.atracao);
  const saida = caminhosDoCard({ claquete: c.claquete, pastas: c.atracao ? (extras?.pastas ?? null) : null, raizes, sistema: SISTEMA_DE_QUEM_VE, contexto: { atracao: c.atracao, tipo, praca: c.praca }, ajuste: extras?.ajusteDosCaminhos ?? null }).saida;
  if (!saida.completo || !saida.texto) return null;
  return <BotaoDeCopiar icone texto={saida.texto} rotulo="Copiar a saída da arte" descricao={`Copiar a saída da arte: ${saida.texto}`} />;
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

/** Quanto o clique espera a Produção ser lida antes de abrir o card aberto (o mesmo das Produções). */
const ESPERA_PARA_ABRIR_MS = 350;

export function Hoje({ topo, volta = null, irParaAFila }: { topo: ReactNode; /** a volta da tela do roteiro aberta pelo card (#228, #252): a rolagem e o card aberto de novo */ volta?: Volta | null; irParaAFila: () => void }) {
  const permissoes = permissoesDeQuemUsa();
  const blocos = blocosDoHoje(permissoes);
  const temOsDoDesigner = [...blocos.colunas[0], ...blocos.colunas[1]].some((b) => b === 'meus' || b === 'chegou');
  const [hoje, setHoje] = useState(hojeEmSaoPaulo);
  const [lido, setLido] = useState<LeituraDoHoje | null>(null);
  const [cards, setCards] = useState<CardsDoHoje>({ meus: [], chegou: [] });
  const [extras, setExtras] = useState<Record<string, ExtrasDoCardNoHoje>>({});
  const [erro, setErro] = useState('');
  const [recusaDaArte, setRecusaDaArte] = useState('');
  const [aberta, setAberta] = useState<{ card: CardDaProducao; origem: HTMLElement | null; inicial: ProducaoLida | null } | null>(null);
  const [busca, setBusca] = useBuscaDaTela();
  const designer = lido?.voce.designer ?? null;
  const reler = useRef<() => void>(() => {});
  useEffect(() => {
    if (!temOsDoDesigner) return;
    let vivo = true;
    const ler = (primeira: boolean) =>
      lerHoje().then(
        (d) => {
          if (!vivo) return;
          setLido(d);
          setCards({ meus: d.meus, chegou: d.chegou });
          setExtras(d.extras);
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
  }, [temOsDoDesigner]);

  /** O card que mudou (a etapa, o card aberto, o prazo) vai para o bloco certo, na hora. */
  const aplicar = useCallback((c: CardDaProducao) => designer && setCards((h) => comOCardNoHoje(h, c, designer)), [designer]);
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

  /** Abrir o card (o mesmo card aberto das Produções), lido antes por um instante para crescer já com a altura dele. */
  const abrir = (card: CardDaProducao, origem: HTMLElement) => {
    let inicial: ProducaoLida | null = null;
    const pedido = lerProducaoAberta(card.id).then((l) => (inicial = l), () => null);
    void Promise.race([pedido, new Promise((ok) => setTimeout(ok, ESPERA_PARA_ABRIR_MS))]).then(() => setAberta({ card, origem, inicial }));
  };
  const fechar = useCallback(() => {
    setAberta(null);
    // o que mudou lá dentro (as artes, os caminhos) volta para os blocos
    reler.current();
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
      void lerProducaoAberta(id).then(
        (l) => l.card && setAberta({ card: l.card, origem, inicial: l }),
        () => {},
      );
    });
  }, [volta, lido]);
  // o card aberto volta para o card da tela: o que mudou de bloco (o Peguei no card aberto) é outro elemento, achado de novo
  useLayoutEffect(() => {
    if (!aberta || aberta.origem?.isConnected) return;
    const el = document.querySelector<HTMLElement>(`.hoje-bloco .prod-card[data-producao="${CSS.escape(aberta.card.id)}"]`);
    if (el) setAberta((a) => a && { ...a, origem: el });
  });
  const cardAberto = aberta && ([...cards.meus, ...cards.chegou].find((c) => c.id === aberta.card.id) ?? aberta.card);

  const meus = cards.meus.filter((c) => casa(c, busca));
  const chegou = cards.chegou.filter((c) => casa(c, busca));
  const buscando = !!busca.trim();
  const nComPrazoHoje = comPrazoHoje(cards.meus, hoje).length;

  const item = (c: CardDaProducao, seu: boolean) => (
    <CardDaTela
      como="div"
      c={c}
      hoje={hoje}
      acoes={acoes(c)}
      abrir={(el) => abrir(c, el)}
      forma={
        seu
          ? { forma: 'item', designerDoGrupo: designer ?? undefined, artes: <ArtesNoItem artes={extras[c.id]?.artesDoCard ?? []} marcar={designer ? (a) => marcar(c, a) : undefined} />, antesDosBotoes: lido && <CopiarASaida c={c} extras={extras[c.id]} raizes={lido.raizes} /> }
          : { forma: 'item', depoisDoPrazo: quandoChegou(extras[c.id]?.entradaEm, hoje) && <span className="hoje-chegou">{quandoChegou(extras[c.id]?.entradaEm, hoje)}</span> }
      }
    />
  );

  const bloco = (id: IdDoBloco): ReactNode => {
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
    // os Avisos (#270) entram aqui; até lá, nada
    return null;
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
              {temOsDoDesigner && lido && (
                <p className="hoje-resumo">
                  <span>
                    <NumeroQueConta valor={cards.meus.length} um="card seu" varios="cards seus" />
                  </span>
                  <ItemQueAbre ver={nComPrazoHoje > 0} classe="hoje-resumo-prazo">
                    <NumeroQueConta valor={nComPrazoHoje} um="com prazo hoje" varios="com prazo hoje" />
                  </ItemQueAbre>
                </p>
              )}
              <BuscaDaTela valor={busca} mudar={setBusca} ativa={!aberta} dica="Buscar claquete, atração ou pessoa" rotulo="Buscar no Hoje" />
            </div>
            {erro && (
              <p className="hoje-falha" role="alert">
                {erro}
              </p>
            )}
            {(etapa.recusa || prazo.recusa || recusaDaArte) && (
              <p className="prod-recusa" role="alert">
                <span>{etapa.recusa || prazo.recusa || recusaDaArte}</span>
                <button
                  type="button"
                  className="botao-texto"
                  onClick={() => {
                    etapa.setRecusa('');
                    prazo.limparRecusa();
                    setRecusaDaArte('');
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
            <CaixinhaDoDesfazer caixinha={prazo.desfazivel ?? etapa.caixinha} />
          </main>
        </div>
      </PrazoNaTela.Provider>
    </VoceNasProducoes.Provider>
  );
}
