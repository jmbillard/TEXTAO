import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAoMudar } from './aoVivo';
import { apontarArteEmDuvida, armazenamento, dispensarArteEmDuvida, escreverNotaDaAlteracao, funcaoDeQuemUsa, incluirAlteracao, lerCardSemProducao, manterForaDoTexto, lerCaminhosDoRoteiro, lerProducaoAberta, lerProducoesDoRoteiro, mudarArteDaProducao, pode, renomearArteDaProducao, type ArteDoCard, type ArteEmDuvida, type ArteMudada, type CardSemProducao, type MarcaDaArteMudada, type ProducaoAberta as Lida, type RespostaDoCardAberto } from '../dados/armazenamento';
import { comOPrefixo, contaAsProntas, contaDasProntas, semOPrefixo, separarAsAlteracoes } from '../modelo/alteracoes';
import { linhaDoTempoDaRevisao } from '../modelo/linhaDoTempo';
import { podeMexerNaArte } from '../modelo/papeis';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { chaveDeArte } from '../modelo/diferencas';
import { ROTULO_DA_COLUNA } from '../modelo/producoesPorPraca';
import { CaixinhaDoDesfazer } from './desfazer';
import { BolinhaDeEstado, Vazio } from './pecas';
import { tituloDoTexto, type ArtesForaDoCard as ArtesForaDoCardDoTexto } from '../modelo/exportar';
import { ArtesForaDoCard, ForaDoTexto, ItemDoTempo, ListaDeAlteracoes, ListaDoTempo, MaisArte, PessoaNoCard, type ItemDoTempoComAcoes, type PessoaDoCard } from './pecasDoCard';
import { Secao } from './ProducaoAberta';
import { ArteDaProducao, ListaDasArtes, SO_NO_CARD } from './ArteDaProducao';
import { CaminhosDaArte, CaminhosDoCard } from './CaminhosDaArte';
import type { CaminhosDaArte as CaminhosRegistrados } from '../modelo/caminhosDaArte';
import { CartaoQueRecolhe } from './ArtesQueRecolhem';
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
  lida: Lida | null;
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
  const [lida, setLida] = useState<Lida | null>(null);
  const [semProducao, setSemProducao] = useState<CardSemProducao | null>(null);
  const [registrados, setRegistrados] = useState<ProducaoDoRoteiro['registrados']>([]);
  const comServidor = armazenamento.tipo === 'servidor' && ler;
  // ao vivo (#344): a Produção do roteiro (ou o roteiro) mudou no servidor: as peças da lateral leem de novo, por cima
  const [aoVivo, setAoVivo] = useState(0);
  const idDaLida = lida?.producao?.id ?? null;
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
    lerProducoesDoRoteiro(roteiro)
      .then(({ producoes }) => {
        const dela = producoes.find((p) => p.praca === praca) ?? producoes[0];
        if (dela) return lerProducaoAberta(dela.id);
        // sem Produção, os caminhos vêm pela atração da claquete
        void lerCardSemProducao(roteiro).then((c) => vivo && setSemProducao(c), () => {});
        return null;
      })
      .then(
        (l) => vivo && setLida(l),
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
      lerProducaoAberta(idDaLida).then(
        (l) => vivo && l && setLida(l),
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
 * tempo do card, a mesma peça do card aberto (`ListaDoTempo`): vertical, a mais recente primeiro, com o quando relativo
 * (hoje, ontem…), uns 8 à vista e o resto rolando. Antes do card, o estado "Na revisão". #371: aparece sempre, com e sem
 * a Produção (o "chegou" do roteiro fica nela); no computador, sempre aberta; no celular (`recolhe`), a seção que recolhe
 * do card aberto (`Secao`), fechada, com o último evento.
 */
export function InformacoesDaRevisao({ producao, chegou, doTexto = [], recolhe = false }: { producao: ProducaoDoRoteiro; /** quando o roteiro chegou */ chegou: string; /** #345: as versões guardadas do texto, com o "ver" e o "restaurar", na mesma linha do tempo */ doTexto?: readonly ItemDoTempoComAcoes[]; /** #371: no celular, recolhida como a do card */ recolhe?: boolean }) {
  const { lida } = producao;
  const [aberta, setAberta] = useState(false);
  const etapa = lida?.card?.etapa ?? null;
  const itens: ItemDoTempoComAcoes[] = linhaDoTempoDaRevisao({ eventos: lida?.producao ? lida.eventos : null, chegou, doTexto });
  const lista = itens.length > 0 ? <ListaDoTempo itens={itens} className="ir-tempo" /> : <Vazio pequeno className="ir-tempo">nada ainda</Vazio>;

  return (
    <section className="cartao info-da-revisao" aria-label="A Produção">
      <div className="ir-status">
        <BolinhaDeEstado estado={etapa ?? 'card'} tam="ficha" />
        <b>{etapa ? ROTULO_DA_COLUNA[etapa] : 'Na revisão'}</b>
        <span className="ir-onde">{etapa ? 'no Trello' : 'ainda sem card'}</span>
      </div>
      {/* sem evento ainda, o vazio do card aberto */}
      {recolhe ? (
        // o resumo é um botão: o último evento sem o "ver" e o "restaurar" (que ficam na lista aberta)
        <div className="cu-tempo ir-tempo-recolhe">
          <Secao id="tempo-da-revisao" titulo="Linha do tempo" resumo={itens[0] ? <ItemDoTempo i={{ ...itens[0], acoes: undefined }} ultimo /> : 'nada ainda'} aberta={aberta} alternar={() => setAberta((a) => !a)}>
            {lista}
          </Secao>
        </div>
      ) : (
        lista
      )}
    </section>
  );
}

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

type Desfazivel = { texto: ReactNode; desfazer: () => void; vez: number };

/**
 * As Artes do roteiro (#248), num bloco só, o cartão que recolhe da lista das artes: com a Produção, "Do pedido" (as
 * artes do checklist) e "Alterações" (#234), cada pronta riscada, e o contador de todas ("3 de 4 prontas"); quem atribui
 * arte marca, quem edita inclui a alteração, como no card aberto. Sem Produção (a revisão antes do Trello), a lista das
 * artes da revisão (`semProducao`), a que marca e classifica.
 */
export function ArtesDaRevisao({ producao, semProducao, recolhida, alternar, doTexto, avisos, mudadas = [], renomeou }: { /** #371: a arte renomeada aqui que mudou no texto (o riscado da revisão); o desfazer chama com os nomes trocados */ renomeou?: (antes: string, depois: string) => void; producao: ProducaoDoRoteiro; semProducao: ReactNode; recolhida: boolean; alternar: () => void; /** #391: as artes do texto e as que ficaram fora do card (as que já existem e as ✕), lidas da revisão aberta */ doTexto?: ArtesForaDoCardDoTexto; /** #343: o aviso de cada arte do texto, pela chave (a "pontuação sobrando") */ avisos?: ReadonlyMap<string, string>; /** #340: as artes que mudaram no Trello (ou no card), vistas ao abrir o roteiro: a etiqueta "mudou no Trello" */ mudadas?: readonly ArteMudada[] }) {
  const { lida, setLida, comServidor } = producao;
  // #364: a renomeada na lista da própria revisão não leva a marca "mudou" na lista; no texto, o riscado (#371)
  const deFora = mudadas.filter((m): m is ArteMudada & MarcaDaArteMudada => m.deOnde !== 'revisao');
  const [recusa, setRecusa] = useState('');
  const [desfazivel, setDesfazivel] = useState<Desfazivel | null>(null);
  const card = lida?.card ?? null;
  const todas = lida?.artesDoCard ?? [];
  const { artes, alteracoes } = separarAsAlteracoes(todas);
  // #391: o texto aberto na revisão vale sobre o que o servidor leu
  const fora = doTexto ?? lida?.roteiro?.artesDoTexto ?? null;
  const desde = useDesdeDaMarca(todas.filter((a) => a.feita).map((a) => a.nome));
  const daArte = funcaoDeQuemUsa() === 'designer';
  // a mesma regra do card aberto: quem atribui arte (com a ligação de designer) marca; quem edita também inclui
  const podeMudar = !!lida?.voce && comServidor && pode('producoes', card?.praca);
  const podeAlteracao = comServidor && (podeMudar || pode('editar'));
  // #339: renomear e marcar as artes da lista seguem a regra do card: quem atribui arte (o administrador também, sem a
  // ligação de designer) e o designer do card
  const podeMexer = comServidor && podeMexerNaArte({ podeAtribuir: pode('producoes', card?.praca), voce: lida?.voce ?? null, designers: card?.designers });
  if (!card) return <>{semProducao}</>;

  /** A mudança na hora e, com a resposta, o que o servidor diz; recusada, volta atrás e diz o motivo. */
  const agir = async (oQue: string, pedir: () => Promise<RespostaDoCardAberto>, naHora: (l: ArteDoCard[]) => ArteDoCard[], duvidasNaHora?: (d: readonly ArteEmDuvida[]) => ArteEmDuvida[]) => {
    const antes = lida;
    setRecusa('');
    if (lida) setLida({ ...lida, artesDoCard: naHora(lida.artesDoCard ?? []), ...(duvidasNaHora ? { artesEmDuvida: duvidasNaHora(lida.artesEmDuvida ?? []) } : {}) });
    try {
      const r = await pedir();
      if (r.aberta) setLida(r.aberta);
      if (r.aviso) setRecusa(r.aviso);
      return r;
    } catch (e) {
      setLida(antes);
      setRecusa(`Não ${oQue}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      return null;
    }
  };
  const incluir = (texto: string) => {
    const nome = comOPrefixo(texto);
    void agir('incluiu a alteração', () => incluirAlteracao(card.id, texto), (l) => [...l, { nome, itens: [nome], feita: false, fogo: 1 }]);
  };
  // #372: o "+ arte" do card (a arte fora do texto: um QR Code, a proposta da arte), pelo mesmo caminho no servidor
  const incluirArte = (nome: string) => {
    const n = nome.trim();
    if (n) void agir('incluiu a arte', () => mudarArteDaProducao(card.id, n, 'incluir'), (l) => [...l, { nome: n, itens: [n], feita: false, fogo: 1, soNoCard: true }]);
  };
  const marcar = (a: ArteDoCard, desfazendo = false) => {
    if (desfazendo) setDesfazivel(null);
    else setDesfazivel({ texto: <>{a.feita ? 'Voltou a fazer' : 'Pronta'}: <b>{semOPrefixo(a.nome)}</b></>, desfazer: () => marcar({ ...a, feita: !a.feita }, true), vez: Date.now() });
    void agir(a.feita ? 'desmarcou a arte' : 'marcou a arte', () => mudarArteDaProducao(card.id, a.nome, a.feita ? 'desmarcar' : 'marcar'), (l) => l.map((x) => (x.nome === a.nome ? { ...x, feita: !a.feita } : x)));
  };
  /** #339: a arte renomeada na lista reescreve a marca no texto do roteiro (a folha ao lado muda pela sala), com o desfazer */
  // #364: renomear aqui (a lista da própria revisão) não deixa a marca "mudou no card"; a arte que não está no roteiro
  // avisa na caixinha
  const renomear = (antes: string, depois: string, desfazendo = false) => {
    const vez = Date.now();
    if (desfazendo) setDesfazivel(null);
    else setDesfazivel({ texto: <><b>{antes}</b> virou <b>{depois}</b></>, desfazer: () => renomear(depois, antes, true), vez });
    void agir(desfazendo ? 'devolveu o nome da arte' : 'mudou o texto da arte', () => renomearArteDaProducao(card.id, antes, depois, desfazendo, true), (l) => l.map((x) => (x.nome === antes ? { ...x, nome: depois, itens: x.itens.length > 1 ? x.itens : [depois] } : x))).then(
      (r) => {
        if (!r) return;
        // #371: a que está no texto fica riscada nele, com o nome novo ao lado
        if (!r.soNoCard) renomeou?.(antes, depois);
        else if (!desfazendo) setDesfazivel((d) => (d && d.vez === vez ? { ...d, texto: <><b>{antes}</b> virou <b>{depois}</b> · {SO_NO_CARD}</> } : d));
      },
    );
  };
  /* #377: "qual arte é esta?" também na revisão (a do card aberto, #347): a arte do card que é a do texto ganha o nome
     dele, com o desfazer */
  const apontar = (duvida: ArteEmDuvida, arte: string, desfazendo = false) => {
    if (desfazendo) setDesfazivel(null);
    else setDesfazivel({ texto: <><b>{arte}</b> virou <b>{duvida.texto}</b></>, desfazer: () => apontar(duvida, arte, true), vez: Date.now() });
    const [de, para] = desfazendo ? [duvida.texto, arte] : [arte, duvida.texto];
    void agir(
      desfazendo ? 'devolveu o nome da arte' : 'apontou a arte',
      () => apontarArteEmDuvida(card.id, duvida, arte, desfazendo),
      (l) => l.map((x) => (x.nome === de ? { ...x, nome: para, itens: [para] } : x)),
      (d) => (desfazendo ? [...d, duvida] : d.filter((x) => x.texto !== duvida.texto)),
    );
  };
  /* #387: "é a outra" (a do card aberto): a pergunta sai sem renomear nada, com o desfazer */
  const dispensar = (duvida: ArteEmDuvida, desfazendo = false) => {
    if (desfazendo) setDesfazivel(null);
    else setDesfazivel({ texto: <><b>{duvida.opcoes.join(', ')}</b> é a outra</>, desfazer: () => dispensar(duvida, true), vez: Date.now() });
    void agir(
      desfazendo ? 'trouxe a pergunta de volta' : 'disse que é a outra arte',
      () => dispensarArteEmDuvida(card.id, duvida, desfazendo),
      (l) => l,
      (d) => (desfazendo ? [...d, duvida] : d.filter((x) => x.texto !== duvida.texto)),
    );
  };
  // #255: a arte que saiu do texto sai do card (o apagar, com o desfazer) ou fica ("manter")
  const tirar = (nome: string) => {
    const a = todas.find((x) => chaveDeArte(x.nome) === chaveDeArte(nome));
    if (!a) return;
    const lugar = todas.indexOf(a);
    setDesfazivel({
      texto: <>Tirou do card: <b>{a.nome}</b></>,
      desfazer: () => {
        setDesfazivel(null);
        void agir('devolveu a arte', () => mudarArteDaProducao(card.id, a.nome, 'voltar'), (l) => [...l.slice(0, lugar), a, ...l.slice(lugar)]);
      },
      vez: Date.now(),
    });
    void agir('tirou a arte', () => mudarArteDaProducao(card.id, a.nome, 'apagar'), (l) => l.filter((x) => x.nome !== a.nome));
  };
  const manter = (nome: string) => void agir('manteve a arte', () => manterForaDoTexto(card.id, nome) as Promise<RespostaDoCardAberto>, (l) => l);
  const escreverNota = (a: ArteDoCard) => async (texto: string) => {
    const r = await escreverNotaDaAlteracao(card.id, a.nome, texto);
    if (r.aberta) setLida(r.aberta);
  };
  // #382: a contagem só em produção (no card entregue, nada: Entregue vale como pronto)
  const conta = contaDasProntas(todas, card?.etapa);
  const parte = (titulo: string, lista: readonly ArteDoCard[]) => (
    <div className="ar-cab">
      <b>{titulo}</b>
      {lista.length > 0 && contaAsProntas(card?.etapa) && (
        <span className="cu-conta">
          <BolinhaDeEstado estado={lista.every((a) => a.feita) ? 'ok' : 'produzindo'} />
          <span>
            <b>{lista.filter((a) => a.feita).length}</b> de {lista.length}
          </span>
        </span>
      )}
    </div>
  );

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
              {(a) => <ArteDaProducao arte={a} n={artes.findIndex((x) => x.nome === a.nome) + 1} desde={desde.get(a.nome)} fogo={daArte} aviso={avisos?.get(chaveDeArte(a.nome))} mudou={deFora.find((m) => chaveDeArte(m.arte) === chaveDeArte(a.nome))} marcar={podeMexer ? () => marcar(a) : undefined} renomear={podeMexer ? (novo) => renomear(a.nome, novo) : undefined} />}
            </Vagas>
          </ListaDasArtes>
        ) : null}
        {/* #391: as artes do texto que ficaram fora do card (sem arte do pedido, o resumo no lugar do "sem a lista") */}
        <ArtesForaDoCard fora={fora} noCard={todas} semArtes={!artes.length} />
        {/* #255: a arte apagada do texto pede confirmação antes de sair do card */}
        <ForaDoTexto artes={lida?.foraDoTexto ?? []} emDuvida={lida?.artesEmDuvida ?? []} apontar={podeMudar ? (d, arte) => apontar(d, arte) : undefined} dispensar={podeMudar ? (d) => dispensar(d) : undefined} tirar={podeMudar ? tirar : undefined} manter={podeMudar ? manter : undefined} />
        {/* #372: a mesma regra do card aberto: incluir é de quem atribui arte, com a ligação de designer */}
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
      <CaixinhaDoDesfazer caixinha={desfazivel && { id: desfazivel.vez, texto: desfazivel.texto, desfazer: desfazivel.desfazer, fechar: () => setDesfazivel(null) }} />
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
