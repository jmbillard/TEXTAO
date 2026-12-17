import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useAoMudar } from './aoVivo';
import { temConector, armazenamento, assinarPreferencias, escreverNotaDaAlteracao, funcaoDeQuemUsa, lembrarTempoDaRevisao, lerCardSemProducao, lerCaminhosDoRoteiro, lerProducaoAberta, lerProducoesDoRoteiro, pode, type ArteDoCard, type ArteEmDuvida, type CardSemProducao, type ProducaoAberta as Lida, tempoDaRevisaoAberto } from '../dados/armazenamento';
import type { EstadoDasArtes } from '../dados/artesDoCard';
import { artesDosCards } from '../dados/artesDoCardNoServidor';
import { contaDasProntas, separarAsAlteracoes } from '../modelo/alteracoes';
import { linhaDoTempoDaRevisao } from '../modelo/linhaDoTempo';
import { comUsarADoRoteiro, textoDoDesfazer, useArtesDoCard } from './artesDoCard';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { chaveDeArte } from '../modelo/diferencas';
import { ROTULO_DA_COLUNA, type CardDaProducao } from '../modelo/producoesPorPraca';
import { CaixinhaDoDesfazer } from './desfazer';
import { BolinhaDeEstado, Vazio } from './pecas';
import { tituloDoTexto, type ArtesForaDoCard as ArtesForaDoCardDoTexto } from '../modelo/exportar';
import { ArtesForaDoCard, ArtesEmDuvida, ListaDeAlteracoes, MaisArte, PessoaNoCard, type PessoaDoCard } from './pecasDoCard';
import { LinhaDoTempoDoCard, type ItemDoTempoComAcoes } from './LinhaDoTempoDoCard';
import { ArteDaProducao, ListaDasArtes, type CorrecaoDoAviso } from './ArteDaProducao';
import { CaminhosDaArte, CaminhosDoCard } from './CaminhosDaArte';
import type { CaminhosDaArte as CaminhosRegistrados } from '../modelo/caminhosDaArte';
import { CartaoQueRecolhe } from './ArtesQueRecolhem';
import { Secao } from './ProducaoAberta';
import { Vagas } from './vagas';
import './lateralDoRoteiro.css';
import { useDesdeDaMarca } from './riscos';

/* A lateral do roteiro (#240, #248): a mesma na revisão e na leitura, à direita, com a claquete preta em cima. Aqui moram
   as peças que vêm da Produção do roteiro (lida uma vez, `useProducaoDoRoteiro`): as informações (o status, o andamento e
   as pessoas, com as bolinhas e o balão), as Artes num bloco só, "Do pedido" e "Alterações" (a arte pronta riscada, o
   contador "3 de 4 prontas", a mesma regra do card aberto, com o espelho no Trello), e os caminhos (`CaminhosDoCard`,
   pela atração). Antes de ir para a produção da arte, sem Produção: "na revisão", as pessoas que o roteiro já diz, a
   lista das artes da revisão e os caminhos pela atração da claquete. */

/** A Produção do roteiro (a da praça da claquete) e, sem ela, o que o servidor sabe para os caminhos. */
export interface ProducaoDoRoteiro {
  /** a Produção lida, com as artes como as Artes do card têm agora (a mudança na hora, #480) */
  lida: Lida | null;
  /** a Produção que chegou do servidor (a resposta, a nota): a lida e as Artes do card passam a ser as dela */
  setLida: (l: Lida | null) => void;
  semProducao: CardSemProducao | null;
  /** os caminhos que o Padeiro registrou para as Produções do roteiro (#228): o projeto e a saída de verdade */
  registrados: { praca: string; caminhos: CaminhosRegistrados }[];
  comServidor: boolean;
}

/**
 * Lê a Produção do roteiro uma vez, para as peças da lateral.
 * @param vez muda quando o roteiro vai para o Trello: lê de novo
 * @param ler false no exemplo do tour: ele nunca vai ao servidor
 */
export function useProducaoDoRoteiro({ roteiro, praca, vez, ler = true, artesDoTexto = '' }: { roteiro: string; praca: string; vez: string; ler?: boolean; /** #255: as artes do texto; quando mudam, a Produção é lida de novo (o servidor leva a mudança ao card) */ artesDoTexto?: string }): ProducaoDoRoteiro {
  const [doServidor, setDoServidor] = useState<Lida | null>(null);
  /* #480: as artes do card moram nas Artes do card (a instância do card, a mesma do card aberto): a lista muda na hora,
     e a Produção que chega do servidor passa a ser a delas. A releitura que começou antes de um pedido das artes (ou
     com um a caminho) não vale: a resposta do último pedido traz tudo */
  const idDoCard = doServidor?.card?.id ?? null;
  const cardAgora = useRef(idDoCard);
  cardAgora.current = idDoCard;
  const nucleo = useMemo(() => (idDoCard ? artesDosCards.de(idDoCard) : null), [idDoCard]);
  useEffect(() => (idDoCard ? artesDosCards.usar(idDoCard) : undefined), [idDoCard]);
  const artesAgora = useSyncExternalStore(nucleo ? nucleo.ouvir : semOuvir, nucleo ? nucleo.ler : semArtes);
  const lida = useMemo(() => (doServidor && artesAgora?.artes ? { ...doServidor, artesDoCard: artesAgora.artes as ArteDoCard[], artesEmDuvida: (artesAgora.emDuvida ?? []) as ArteEmDuvida[] } : doServidor), [doServidor, artesAgora?.artes, artesAgora?.emDuvida]);
  const setLida = (l: Lida | null) => {
    if (l?.card) artesDosCards.de(l.card.id).receber(l);
    setDoServidor(l);
  };
  /** a leitura que começa: o "ainda vale?" das Artes do card (sem card ainda, vale) */
  const leitura = () => (cardAgora.current ? artesDosCards.de(cardAgora.current).leitura() : () => true);
  const [semProducao, setSemProducao] = useState<CardSemProducao | null>(null);
  const [registrados, setRegistrados] = useState<ProducaoDoRoteiro['registrados']>([]);
  const comServidor = armazenamento.tipo === 'servidor' && ler;
  // ao vivo (#344): a Produção do roteiro (ou o roteiro) mudou no servidor: as peças da lateral leem de novo, por cima
  const [aoVivo, setAoVivo] = useState(0);
  const idDaLida = doServidor?.producao?.id ?? null;
  useAoMudar(comServidor ? { roteiros: roteiro, ...(idDaLida ? { producoes: idDaLida } : {}) } : null, () => setAoVivo((n) => n + 1));
  useEffect(() => {
    if (!comServidor) return;
    let vivo = true;
    lerCaminhosDoRoteiro(roteiro).then(
      (r) => vivo && setRegistrados(r.producoes.filter((p) => p.caminhos.saida || p.caminhos.projeto)),
      () => {},
    );
    return () => {
      vivo = false;
    };
  }, [comServidor, roteiro, vez, aoVivo]);
  useEffect(() => {
    if (!comServidor) return;
    let vivo = true;
    const vale = leitura();
    lerProducoesDoRoteiro(roteiro)
      .then(({ producoes }) => {
        const dela = producoes.find((p) => p.praca === praca) ?? producoes[0];
        if (dela) return lerProducaoAberta(dela.id);
        // sem Produção, os caminhos vêm pela atração da claquete
        void lerCardSemProducao(roteiro).then((c) => vivo && setSemProducao(c), () => {});
        return null;
      })
      .then(
        (l) => vivo && vale() && setLida(l),
        // a lateral continua igual sem a Produção: só não mostra o que vem dela
        () => {},
      );
    return () => {
      vivo = false;
    };
  }, [comServidor, roteiro, praca, vez, aoVivo]);
  // #255: o texto mudou as artes (a arte renomeada, a nova, a apagada): depois que o texto se salva, a Produção é lida
  // de novo, e o servidor leva a mudança ao card e ao checklist do Trello
  const primeiras = useRef(artesDoTexto);
  useEffect(() => {
    if (!comServidor || !idDaLida || primeiras.current === artesDoTexto) return;
    primeiras.current = artesDoTexto;
    let vivo = true;
    const espera = setTimeout(() => {
      const vale = leitura();
      lerProducaoAberta(idDaLida).then(
        (l) => vivo && l && vale() && setLida(l),
        () => {},
      );
    }, RELER_DEPOIS_DO_TEXTO_MS);
    return () => {
      vivo = false;
      clearTimeout(espera);
    };
  }, [comServidor, idDaLida, artesDoTexto]);
  return { lida, setLida, semProducao, registrados, comServidor };
}

const semOuvir = () => () => {};
const semArtes = (): EstadoDasArtes | null => null;

/** Quanto a lateral espera o texto se salvar antes de ler a Produção de novo (#255). */
const RELER_DEPOIS_DO_TEXTO_MS = 4000;

interface PropsDasPessoas {
  producao: ProducaoDoRoteiro;
  /** o editor que o roteiro sabe (da Pauta, sozinho) */
  editor: string;
  /** o redator: o nome, se quem revisa pode trocar e o campo da escolha (o palpite e a lista), que abre pelo balão da
      pessoa ("Trocar o redator") ou, sem redator, ao lado da bolinha tracejada */
  redator: { nome: string; podeTrocar: boolean; campo: ReactNode };
}

/** A pessoa pelo nome, com o e-mail (a cor) e o papel quando o PROMeiro sabe. */
const pessoaDe = (lida: Lida | null, nome: string, papel: string): PessoaDoCard => {
  const p = (lida?.pessoas ?? []).find((x) => nomeComparavel(x.nome) === nomeComparavel(nome));
  return { nome: p?.nome ?? nome, email: p?.email ?? '', papel: p?.papel ?? papel };
};

/**
 * O andamento da Produção na lateral (#240, #343): o estado no topo ("Produzindo · no Trello") e, embaixo, a linha do
 * tempo do card, a mesma peça do card aberto (`LinhaDoTempoDoCard`, #403), com as versões do texto e o "chegou" (#345,
 * #371) e a etapa "Na revisão" para o que veio antes do card. Antes do card, o estado "Na revisão". #414: começa
 * recolhida em todo aparelho, só com o rótulo e a contagem (sem o último evento, os filtros e o Etapa · Data); um toque
 * abre, e a escolha fica lembrada por pessoa (`revisao.tempo.aberta`). A `LinhaDoTempoDoCard` vai inteira, aberta,
 * dentro da `Secao` que recolhe (a do card): aberta, o rótulo dela é o da linha do tempo, e fechá-lo recolhe a seção.
 */
export function InformacoesDaRevisao({ producao, chegou, doTexto = [] }: { producao: ProducaoDoRoteiro; /** quando o roteiro chegou */ chegou: string; /** #345: as versões guardadas do texto, com o "ver" e o "restaurar", na mesma linha do tempo */ doTexto?: readonly ItemDoTempoComAcoes[] }) {
  const { lida } = producao;
  const aberta = useSyncExternalStore(assinarPreferencias, tempoDaRevisaoAberto, tempoDaRevisaoAberto);
  // o rótulo que fica à vista muda (o da seção recolhida, o da linha do tempo aberta): o foco vai junto
  const alternar = () => {
    void lembrarTempoDaRevisao(!aberta);
    const foco = document.activeElement?.closest('.ir-tempo-recolhe') ? `cu-rotulo-${aberta ? ID_DO_TEMPO : ID_DA_LINHA}` : null;
    if (foco) requestAnimationFrame(() => document.getElementById(foco)?.focus());
  };
  const etapa = lida?.card?.etapa ?? null;
  const itens: ItemDoTempoComAcoes[] = linhaDoTempoDaRevisao({ eventos: lida?.producao ? lida.eventos : null, chegou, doTexto, etapaAtual: etapa, designers: lida?.card?.designers, entradaEm: lida?.producao?.entradaEm });

  return (
    <section className="cartao info-da-revisao" aria-label="A Produção">
      <div className="ir-status">
        <BolinhaDeEstado estado={etapa ?? 'card'} tam="ficha" />
        <b>{etapa ? ROTULO_DA_COLUNA[etapa] : 'Na revisão'}</b>
        {/* #436, #584: sem o Trello nesta instância, nada fala do card: o Enviar cria a Produção no PROMeiro */}
        {temConector('trello') && <span className="ir-onde">{etapa ? 'no Trello' : 'ainda sem card'}</span>}
      </div>
      <div className="cu-tempo ir-tempo-recolhe">
        <Secao id={ID_DO_TEMPO} titulo="Linha do tempo" aberta={aberta} alternar={alternar} extra={itens.length ? <span className="lt-extra"><span className="lt-conta">{itens.length}</span></span> : undefined}>
          {lida?.card ? <TempoComAsArtes lida={lida} card={lida.card} itens={itens} alternar={alternar} /> : <LinhaDoTempoDoCard id={ID_DA_LINHA} itens={itens} aberta alternar={alternar} pessoa={(n) => pessoaDe(lida, n, '')} />}
        </Secao>
      </div>
    </section>
  );
}

/** A linha do tempo da revisão com a Produção: o aviso "o roteiro mudou esta arte para X" leva o "usar a do roteiro" (#487),
    pelas mesmas Artes do card da lateral (o desfazer aparece na caixinha das Artes). */
function TempoComAsArtes({ lida, card, itens, alternar }: { lida: Lida; card: CardDaProducao; itens: readonly ItemDoTempoComAcoes[]; alternar: () => void }) {
  const [recusa, setRecusa] = useState('');
  const artesDoCard = useArtesDoCard(card.id, { lida, card, voce: lida.voce ?? null, avisar: setRecusa });
  const comBotao = comUsarADoRoteiro(itens, artesDoCard.artes, artesDoCard.pode.mexer ? (nome) => void artesDoCard.usarADoRoteiro(nome) : null);
  return (
    <>
      <LinhaDoTempoDoCard id={ID_DA_LINHA} itens={comBotao} aberta alternar={alternar} pessoa={(n) => pessoaDe(lida, n, '')} />
      {recusa && (
        <p className="pa-falha" role="alert">
          {recusa}
        </p>
      )}
    </>
  );
}

/** #414: a seção que recolhe (o rótulo e a contagem, recolhida) e a linha do tempo dentro dela. */
const ID_DO_TEMPO = 'tempo-da-revisao';
const ID_DA_LINHA = 'tempo-da-revisao-linha';

/**
 * As pessoas do roteiro (#240), dentro da claquete (#343), junto do locutor, do selo e do tempo: o redator (com o palpite
 * e o trocar), o editor da Pauta e os designers, com a `PessoaNoCard` (a bolinha e o balão), como no card aberto.
 */
export function PessoasDaRevisao({ producao, editor, redator }: PropsDasPessoas) {
  const { lida } = producao;
  const card = lida?.card ?? null;
  const ehVoce = (nome: string, quem?: string | null) => !!quem && nomeComparavel(nome) === nomeComparavel(quem);
  const editores = [...new Set([...(lida?.naPauta ?? []).map((l) => l.editor).filter(Boolean), ...(lida?.naPauta?.length ? [] : [editor].filter(Boolean))])];
  const designers = card?.designers ?? [];

  return (
    // o mesmo arranjo do locutor, do selo e do tempo (a `.trio` da claquete), em cada um dos cinco estilos
    <dl className="trio ir-pessoas pessoas-c">
      <div className="campo-c">
        <dt><small>Redator</small></dt>
        <dd className="ir-redator">
          <RedatorNaRevisao redator={redator} pessoa={pessoaDe(lida, redator.nome, 'Redator')} />
        </dd>
      </div>
      <div className="campo-c">
        <dt><small>Editor</small></dt>
        <dd>{editores.length ? editores.map((n) => <PessoaNoCard key={n} p={pessoaDe(lida, n, 'Editor')} voce={ehVoce(n, lida?.voceEditor)} />) : <Vazio pequeno como="span">fora da Pauta</Vazio>}</dd>
      </div>
      <div className="campo-c">
        <dt><small>{designers.length > 1 ? 'Designers' : 'Designer'}</small></dt>
        <dd>{designers.length ? designers.map((n) => <PessoaNoCard key={n} p={pessoaDe(lida, n, 'Designer')} voce={ehVoce(n, lida?.voce)} />) : <Vazio pequeno como="span">sem designer</Vazio>}</dd>
      </div>
    </dl>
  );
}

/** As props das Artes do roteiro na lateral. */
interface PropsDasArtes {
  producao: ProducaoDoRoteiro;
  semProducao: ReactNode;
  recolhida: boolean;
  alternar: () => void;
  /** #391: as artes do texto e as que ficaram fora do card (as que já existem e as ✕), lidas da revisão aberta */
  doTexto?: ArtesForaDoCardDoTexto;
  /** #343: o aviso de cada arte do texto, pela chave (a "pontuação sobrando"), com a correção dele para quem revisa */
  avisos?: ReadonlyMap<string, { texto: string; corrigir?: CorrecaoDoAviso }>;
}

/**
 * As Artes do roteiro (#248), num bloco só, o cartão que recolhe da lista das artes: com a Produção, "Do pedido" (as
 * artes do checklist) e "Alterações" (#234), cada pronta riscada, e o contador de todas ("3 de 4 prontas"); quem atribui
 * arte marca, quem edita inclui a alteração, como no card aberto. Sem Produção (a revisão antes do Trello), a lista das
 * artes da revisão (`semProducao`), a que marca e classifica.
 */
export function ArtesDaRevisao(props: PropsDasArtes) {
  const card = props.producao.lida?.card ?? null;
  if (!card) return <>{props.semProducao}</>;
  return <ArtesDoCardNaRevisao {...props} card={card} />;
}

/** As Artes do roteiro com a Produção: as Artes do card (#480), as mesmas do card aberto. */
function ArtesDoCardNaRevisao({ producao, recolhida, alternar, doTexto, avisos, card }: PropsDasArtes & { card: CardDaProducao }) {
  const { lida, setLida } = producao;
  const [recusa, setRecusa] = useState('');
  const lidaAgora = useRef(lida);
  lidaAgora.current = lida;
  /* #480: as Artes do card mudam na hora, põem o pedido na fila do card (o último vence, #289), voltam atrás na recusa
     com o aviso pronto e guardam o desfazer. A resposta do último pedido traz a Produção aberta inteira de novo; a de
     outro pedido, o card da tela */
  const artesDoCard = useArtesDoCard(card.id, {
    lida,
    card,
    voce: lida?.voce ?? null,
    avisar: setRecusa,
    aoResponder: (r) => {
      const l = r.aberta ?? lidaAgora.current;
      if (l) setLida(r.producao ? { ...l, card: r.producao } : l);
    },
  });
  const todas = artesDoCard.artes;
  const { artes, alteracoes } = separarAsAlteracoes(todas);
  // #391: o texto aberto na revisão vale sobre o que o servidor leu
  const fora = doTexto ?? lida?.roteiro?.artesDoTexto ?? null;
  const desde = useDesdeDaMarca(todas.filter((a) => a.feita).map((a) => a.nome));
  const daArte = funcaoDeQuemUsa() === 'designer';
  // a mesma regra do card aberto (as Artes do card respondem): #339, marcar e renomear são de quem atribui arte (o
  // administrador também, sem a ligação de designer) e do designer do card; #395, incluir e apontar, de quem atribui arte
  // com a ligação de designer e do designer do card; quem edita também inclui a alteração
  const podeMexer = artesDoCard.pode.mexer;
  const podeMudar = artesDoCard.pode.mudar;
  const podeAlteracao = podeMudar || pode('editar');

  const incluir = (texto: string) => void artesDoCard.incluirAlteracao(texto);
  // #372: o "+ arte" do card (a arte fora do texto: um QR Code, a proposta da arte), pelo mesmo caminho no servidor
  const incluirArte = (nome: string) => void artesDoCard.incluir(nome);
  // na revisão, marcar pronta (a arte do pedido e a alteração) leva o desfazer, como a alteração no card aberto
  const marcar = (a: ArteDoCard) => void artesDoCard.marcarComDesfazer(a.nome);
  /* #339: a arte renomeada na lista muda a cópia do card, com o desfazer. #487 (ADR 0014): nada volta ao roteiro; o texto
     mostra só a dica "no card: X" */
  const renomear = (antes: string, depois: string) => void artesDoCard.renomear(antes, depois);
  /* #377: "qual arte é esta?" também na revisão (a do card aberto, #347): a arte do card que é a do texto ganha o nome
     dele, com o desfazer */
  const apontar = (duvida: ArteEmDuvida, arte: string) => void artesDoCard.apontar(duvida, arte);
  const escreverNota = (a: ArteDoCard) => async (texto: string) => {
    const r = await escreverNotaDaAlteracao(card.id, a.nome, texto);
    if (r.aberta) setLida(r.aberta);
  };
  const desfazivel = artesDoCard.desfazivel;
  /* #569: a conta de toda tela (`contaDasProntas`, "3 de 5"), a de todas na cabeça e a parte de cada lista no rótulo
     dela; #382: só em produção (no card entregue, nada: Entregue vale como pronto) */
  const conta = contaDasProntas(todas, card.etapa);
  const parte = (titulo: string, lista: readonly ArteDoCard[]) => {
    const daParte = contaDasProntas(lista, card.etapa);
    return (
      <div className="ar-cab">
        <b>{titulo}</b>
        {lista.length > 0 && daParte.texto && (
          <span className="cu-conta">
            <BolinhaDeEstado estado={daParte.prontas === daParte.total ? 'ok' : 'produzindo'} />
            <span>{daParte.texto}</span>
          </span>
        )}
      </div>
    );
  };

  return (
    <CartaoQueRecolhe
      n={conta.total}
      palavras={['arte', 'artes']}
      rotulo="Artes"
      className="artes-da-revisao"
      bloco
      extra={
        <>
          {/* #391: o "N no texto · M a produzir" (#255) só no title do contador */}
          {conta.total > 0 && conta.texto && (
            <span className={`ar-conta${conta.prontas === conta.total ? ' todas' : ''}`} title={fora ? tituloDoTexto(fora) : undefined}>
              <BolinhaDeEstado estado={conta.prontas === conta.total ? 'ok' : 'produzindo'} />
              {conta.texto}
            </span>
          )}
        </>
      }
      recolhida={recolhida}
      alternar={alternar}
    >
      <div className="ar-parte" data-parte="pedido">
        {parte('Do pedido', artes)}
        {artes.length ? (
          <ListaDasArtes n={artes.length} fogo={daArte}>
            <Vagas itens={artes} chave={(a) => a.nome}>
              {(a) => <ArteDaProducao arte={a} n={artes.findIndex((x) => x.nome === a.nome) + 1} desde={desde.get(a.nome)} fogo={daArte} aviso={avisos?.get(chaveDeArte(a.nome))?.texto} corrigirAviso={avisos?.get(chaveDeArte(a.nome))?.corrigir} marcar={podeMexer ? () => marcar(a) : undefined} renomear={podeMexer ? (novo) => renomear(a.nome, novo) : undefined} />}
            </Vagas>
          </ListaDasArtes>
        ) : null}
        {/* #391: as artes do texto que ficaram fora do card (sem arte do pedido, o resumo no lugar do "sem a lista") */}
        <ArtesForaDoCard fora={fora} noCard={todas} semArtes={!artes.length} />
        {/* #347: a arte do texto mudada que não casou sozinha pergunta "qual arte é esta?". #414: a que saiu do texto fica
            no card, sem marca e sem pergunta (o designer tira se quiser) */}
        <ArtesEmDuvida emDuvida={artesDoCard.emDuvida} apontar={podeMudar ? (d, arte) => apontar(d, arte) : undefined} />
        {/* #372: a mesma regra do card aberto: incluir é de quem atribui arte, com a ligação de designer, e do designer do
            card (#395) */}
        {podeMudar && daArte && <MaisArte incluir={incluirArte} />}
      </div>
      <div className="ar-parte" data-parte="alteracoes">
        {parte('Alterações', alteracoes)}
        <ListaDeAlteracoes
          alteracoes={alteracoes}
          antes={artes.length}
          desde={desde}
          fogo={daArte}
          notas={lida?.notas ?? {}}
          marcar={podeMexer ? (a) => marcar(a) : undefined}
          renomear={podeMexer ? (a, nome) => renomear(a.nome, nome) : undefined}
          incluir={podeAlteracao ? incluir : undefined}
          escreverNota={podeAlteracao ? escreverNota : undefined}
          avisar={setRecusa}
        />
      </div>
      {recusa && (
        <p className="pa-falha" role="alert">
          {recusa}
        </p>
      )}
      <CaixinhaDoDesfazer caixinha={desfazivel && { id: desfazivel.vez, texto: textoDoDesfazer(desfazivel), desfazer: () => void artesDoCard.desfazer(), fechar: artesDoCard.esquecerDesfazer }} />
    </CartaoQueRecolhe>
  );
}

/**
 * Os caminhos do roteiro (#248), no cartão que recolhe, como as outras seções da lateral: os que o Padeiro registrou
 * para as Produções do roteiro (#228, `CaminhosDaArte`: o projeto e a saída de verdade, com a praça quando há mais de
 * uma); sem eles, os três do card aberto (`CaminhosDoCard`), pela atração da Produção ou, sem ela, pela da claquete, com
 * o projeto só para quem é da arte. O ajuste à mão do card (#249) vale aqui também, só para ler (edita-se no card).
 */
export function CaminhosDaRevisao({ producao, praca, claquete, recolhida, alternar }: { producao: ProducaoDoRoteiro; praca: string; claquete: string; recolhida: boolean; alternar: () => void }) {
  const { lida, semProducao, registrados } = producao;
  if (registrados.length) {
    const n = registrados.reduce((t, p) => t + (p.caminhos.saida ? 1 : 0) + (p.caminhos.projeto ? 1 : 0), 0);
    return (
      <CartaoQueRecolhe n={n} palavras={['caminho', 'caminhos']} rotulo="Caminhos" className="caminhos-da-revisao" bloco recolhida={recolhida} alternar={alternar}>
        {registrados.map((p, i) => (
          <CaminhosDaArte key={`${p.praca}-${i}`} caminhos={p.caminhos} titulo={registrados.length > 1 ? p.praca || undefined : undefined} />
        ))}
      </CartaoQueRecolhe>
    );
  }
  const pastas = lida ? (lida.pastas ?? null) : (semProducao?.pastas ?? null);
  const raizes = lida?.raizes ?? semProducao?.raizes;
  if (!raizes) return null;
  const daArte = funcaoDeQuemUsa() === 'designer';
  const atracao = lida ? (lida.card?.atracao ?? '') : (semProducao?.atracao ?? '');
  return (
    <CartaoQueRecolhe n={daArte ? 3 : 2} palavras={['caminho', 'caminhos']} rotulo="Caminhos" className="caminhos-da-revisao" bloco recolhida={recolhida} alternar={alternar}>
      <CaminhosDoCard praca={lida?.card?.praca || praca} atracao={atracao} claquete={lida?.card?.claquete || claquete} categoria={lida ? lida.categoria : semProducao?.categoria} pastas={pastas} raizes={raizes} projeto={daArte} ajuste={lida?.ajusteDosCaminhos ?? null} />
    </CartaoQueRecolhe>
  );
}

/**
 * O redator na revisão (#240): a bolinha, como o editor e o designer (o clique abre o nome completo e a foto); quem pode
 * trocar vê "Trocar o redator" no balão, e a lista de nomes (com o palpite) abre ali mesmo. Sem redator, a bolinha
 * tracejada e "escolher" (ou o palpite à mão).
 */
function RedatorNaRevisao({ redator, pessoa }: { redator: PropsDasPessoas['redator']; pessoa: PessoaDoCard }) {
  const [trocando, setTrocando] = useState(false);
  const lugar = useRef<HTMLSpanElement>(null);
  // escolhido o nome, a bolinha volta
  useEffect(() => setTrocando(false), [redator.nome]);
  // trocar: a lista de nomes abre na hora
  useEffect(() => {
    const el = lugar.current;
    if (!trocando || !el) return;
    el.querySelector<HTMLButtonElement>('.escolha-nome-valor')?.click();
    // fechada a lista sem escolher (Esc, o clique fora), a bolinha volta
    const ver = new MutationObserver(() => !el.querySelector('.escolha-nome-menu') && setTrocando(false));
    ver.observe(el, { childList: true, subtree: true });
    return () => ver.disconnect();
  }, [trocando]);
  if (redator.nome && !trocando) return <PessoaNoCard p={pessoa} trocar={redator.podeTrocar ? { rotulo: 'Trocar o redator', fazer: () => setTrocando(true) } : undefined} />;
  return (
    <span ref={lugar} className="ir-escolher-redator">
      {!redator.nome && <span className="cu-bolinha vaga" aria-hidden="true" />}
      {redator.campo}
    </span>
  );
}
