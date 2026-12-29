import { artesNaClaquete } from '../modelo/pauta';
import { contaDasArtes } from '../modelo/alteracoes';
import { createContext, Fragment, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { apelidoDaProducao, useApelidos } from '../dados/apelidos';
import { lembrarAOrdemDosCards, lembrarOQuadro, ordemDosCardsLembrada, quadroLembrado } from '../dados/armazenamento';
import { TituloDaPagina } from './TituloDaPagina';
import { vizinhosDe } from '../modelo/pendencias';
import { podarAOrdemDosCards, type ColunasRecolhidas, type EscolhaDoQuadro, type OrdemDosCards } from '../modelo/quadroDasProducoes';
import { JanelaDoJuntar } from './EntreCards';
import { QuadroDasProducoes } from './QuadroDasProducoes';
import { filtrosDasProducoes, lembrarFiltrosDasProducoes, lembrarVisaoDasProducoes, visaoDasProducoes, lerProducaoAberta, type ProducaoAberta as ProducaoLida, desfazerEtapaDaProducao, pracasDesligadasLembradas, lembrarPracasDesligadas, colunasRecolhidasLembradas, lembrarColunasRecolhidas, lerProducoesPorPraca, mudarEtapaDaProducao, mudarDesignerDaProducao, ordemDasPracas, armazenamento, lerPautaDaEdicao, juntarPessoas, minhasPracasNoPapel, mudarEdicaoDaClaquete, pode, desfazerOPedido, lerORascunhoDoPedido, guardarORascunhoDoPedido, type RascunhoDoPedidoLido } from '../dados/armazenamento';
import { podeMexerNaArte } from '../modelo/papeis';
import { EDICAO_DA_COLUNA, contaDasMinhas, semanasDaEdicao, soAsMinhas, telaDaEdicao } from '../modelo/producoesDaEdicao';
import { pracaNoFiltro, pracasRegistradas } from '../modelo/pracas';
import type { LinhaDaPauta } from '../modelo/pauta';
import type { EscalaNaPauta } from '../modelo/escalaNaPauta';
import { ClaqueteAberta, versoesDaClaqueteNaPauta, type ClaqueteNaTela } from './pecasDaPauta';
import { BOTOES_DO_CARD, COLUNAS_DO_BLOCO, ROTULO_DA_COLUNA, cardNaEtapa, comOCard, semOsApagados, naOrdem, type CardDaProducao, type ColunaDoBloco, type TelaDeProducoes } from '../modelo/producoesPorPraca';
import { contaAsProntas, oQueFaltava, textoDoQueFaltava } from '../modelo/alteracoes';
import { criarMudancasNaHora } from '../modelo/mudancasNaHora';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { contaDasPrioridades, contasDosFiltros, filtrosQueEscondemTudo, fraseDoFiltroQueEsconde, soAsPrioridadesDaTela, soComOsFiltros, type FiltrosDasProducoes } from '../modelo/filmesEVts';
import { todosOsCards, type EscolhaDaVisao, type Visualizacao } from '../modelo/visoesDasProducoes';
import { type OpcaoDoSeletor } from './IconeDoSeletor';
import { Vagas } from './vagas';
import { LER_ANDAMENTO_MS } from './fila';
import { focarOPrimeiro } from './focoDoItem';
import { Icone } from './icones';
import { SeloDaPraca, iconeDoSelo } from './SeloDaPraca';
import { useFiltroDasPrioridades } from './topoDaAgenda';
import { BolinhaDeEstado, BotaoQueSeExpande, Conta, NadaNaBusca, NadaNoFiltro, Vazio, tracoDe } from './pecas';
// a contagem que pula (#159) mora nas peças (#223); a página da campanha a pega daqui, como antes
export { Conta };
import { CaixinhaDoDesfazer } from './desfazer';
import { atrasou, diaEscrito, hojeEmSaoPaulo, prazoEscrito } from '../modelo/prazo';
import { corDe } from '../dados/cores';
import { podeDefinirPrazo, PrazoDoCardNaTela, PrazoNaTela, temPrazoAVista, useDefinirPrazo } from './PrazoDaProducao';
import { EtiquetaDaCampanha } from './EtiquetaDaCampanha';
import { DockDasProducoes } from './DockDasProducoes';
import { ProducaoAberta } from './ProducaoAberta';
import { adiantarAProducao, adiantarNoCard, jaLida } from './adiantarProducao';
import { EtiquetaDeNovo, EtiquetaMudou } from './ConversaDoCard';
import { useApagadas, useRelerQuandoMudar } from './apagarDoCard';
import { PedidoAvulso, type PedidoDescartado, type PedidoSalvo } from './PedidoAvulso';
import { guardarRolagens, refazerRolagens, rolarQuandoCouber, useFichaParaAVolta, type Rolagens, type Volta } from './volta';
import { GrifoDaPrioridade } from './GrifoDaPrioridade';
import type { ItemDoMenu } from './MenuDeContexto';
import { Bolinha, PosterDoFilme } from './pecasDoCard';
import { useAnoDoFilme } from './useAnoDoFilme';
import { atracaoAlemDoNome } from '../modelo/claquete';
import { atracaoAVista, ehCardDeFilme, naColunaDosFilmes, tituloDoFilmeNoCard } from '../modelo/filmeNoCard';
import { NOMES_NO_MAXIMO, bolinhasDosDesigners, destinoPelaSeta, maisDoCard } from '../modelo/cardDasProducoes';
import { EVENTO_DA_CONVERSA, conversaPedida } from '../dados/conversaDoCard';
import { EtiquetaDoCard, EtiquetasDoCard, useTomDasEtiquetas } from './Etiquetas';
import { BarraDasArtes } from './BarraDasArtes';
import { Dobra } from './ArtesQueRecolhem';
import { emCampo } from './BuscaNaLupa';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { useBuscaNoHistorico } from './BuscaDasProducoes';
import { TopoDosAchados } from './ListaDeAchados';
import { telaNaBusca } from '../modelo/buscaDasProducoes';
import { bateNoCardDaTela } from './buscaDoCardNaTela';
import { useDeslize } from './movimentoDasProducoes';
import { plural } from './util';
import { ehAClaquete, NomeDaClaquete, SeloDaVersao, versoesDoCard } from './Apelido';
import { ArteDaProducao, ListaDasArtes } from './ArteDaProducao';
import { BolinhasDaArte } from './BolinhasDaArte';
import { nomeESeloNaTela } from '../modelo/versoesDoRoteiro';
import './producoes.css';
import { TextoDaBolinha } from './TextoDaBolinha';

/* A tela de Produções (#109): as Produções da arte e, com `edicao`, as da edição (#236), na mesma tela: a Dock
   (src/ui/DockDasProducoes.tsx, o layout, os filtros e as praças), o quadro (src/ui/QuadroDasProducoes.tsx, #520, os
   conjuntos com as colunas Entrada · Produzindo · Entregue, no Kanban ou na Lista) e o card leve (`CardLeve`). As
   Produções vêm do PROMeiro, nada do Trello; a tela se lê de novo na cadência da agenda.
   A etapa muda na hora: arrastando o card, com ← e → no card em foco e, na edição, também pelos botões do card. Se o
   servidor recusa, a tela volta atrás e diz o motivo. Depois de cada mudança, a caixinha de desfazer (#112).
   O clique no card abre a Produção no card aberto (#113, #160), que cresce do card; na edição, a claquete da Pauta.
   A lupa do topo busca no histórico todo, também os entregues antigos (#161, #350); na edição, nas claquetes lidas.
   Os filtros da Dock valem na tela inteira. O layout, os filtros, as praças, as colunas e a ordem dos cards ficam nas
   preferências da pessoa, as da edição nas chaves dela (src/modelo/preferenciasDaEdicao.ts). */

/** As opções do layout, na Dock (#239). A que não está escolhida mostra só o ícone. */
const OPCOES_DA_VISUALIZACAO: readonly OpcaoDoSeletor<Visualizacao>[] = [
  { id: 'lista', nome: 'Lista', icone: <Icone nome="lista" tam={14} traco={2} />, dica: 'Lista: as linhas, em grupos' },
  { id: 'kanban', nome: 'Kanban', icone: <Icone nome="quadro" tam={14} traco={2} />, dica: 'Kanban: as colunas Entrada, Produzindo e Entregue' },
];
interface Props {
  /** a linha do logo: o caminho "PROMeiro / designer ▾", a Agenda, a Pauta e o perfil */
  topo: ReactNode;
  /** as Produções da edição (#236): a mesma tela, com as claquetes da pauta da praça de quem edita e o estado da edição
      (src/modelo/producoesDaEdicao.ts); o card abre o card aberto universal da Pauta, no ponto de vista do editor */
  edicao?: boolean;
  /** a volta da tela do roteiro aberta pelo card (#252): a rolagem de antes e o card aberto de novo */
  volta?: Volta | null;
  /** #573: os filtros que chegam ligados (o número do Panorama do Hoje), no lugar dos lembrados, e lembrados daí */
  filtros?: FiltrosDasProducoes;
}

/** A pauta lida para as Produções da edição: as linhas (o card aberto acha nelas a claquete), quem é a pessoa e a escala. */
interface PautaDaEdicao {
  linhas: LinhaDaPauta[];
  editor: string | null;
  escala: EscalaNaPauta[];
  /** #402: as pessoas com o e-mail (a cor da bolinha do editor, a mesma do card aberto) */
  pessoas: readonly { nome: string; email: string }[];
}

/** Lê as Produções da edição (#236): as semanas da pauta que cobrem a tela, na regra pura, com as versões da claquete
    da Pauta no card (as mesmas do card da Pauta). */
async function lerAsDaEdicao(): Promise<{ tela: TelaDeProducoes; pauta: PautaDaEdicao }> {
  const hoje = hojeEmSaoPaulo();
  const lida = await lerPautaDaEdicao(semanasDaEdicao(hoje));
  const tela = telaDaEdicao(lida.linhas, { hoje, pracas: pracasRegistradas(), minhasPracas: minhasPracasNoPapel(), todas: pode('pauta') });
  const porId = new Map(lida.linhas.map((l) => [l.id, l]));
  const comVersoes = (c: CardDaProducao): CardDaProducao => {
    const l = porId.get(c.id);
    return l ? { ...c, versoesDaChamada: versoesDaClaqueteNaPauta(l) } : c;
  };
  return { tela: { ...tela, blocos: tela.blocos.map((b) => ({ ...b, colunas: { entrada: b.colunas.entrada.map(comVersoes), produzindo: b.colunas.produzindo.map(comVersoes), entregue: b.colunas.entregue.map(comVersoes) } })) }, pauta: { linhas: lida.linhas, editor: lida.voce.editor, escala: lida.escala, pessoas: lida.pessoas } };
}

// o dia e o prazo como a tela escreve: no modelo do prazo (#222), o mesmo no card, na busca e no card aberto
export { diaEscrito, hojeEmSaoPaulo, prazoEscrito };
/** O texto vizinho da etiqueta da campanha responde ao toque (o clique sobe e abre o card): sem um alvo próprio debaixo
    do dedo, o navegador puxa o toque para o único botão por perto, a etiqueta. Vai em cada texto: num contêiner que
    também tem a etiqueta, ele não vale (o toque continua indo para o botão de dentro). */
const DO_CARD = { onClick: () => {} };
/** F9: "Configuração · Pessoas" na frase do aviso vira o link para a página das Pessoas. */
function comLinkDaConfiguracao(frase: string) {
  const [antes, depois] = frase.split('Configuração · Pessoas');
  if (depois === undefined) return frase;
  return (
    <>
      {antes}
      <a className="botao-texto" href="#/configuracao/pessoas">Configuração · Pessoas</a>
      {depois}
    </>
  );
}
/** "3 artes"; com arte marcada no checklist, "1/3 artes" (#284); sem a lista, nada (a mesma da claquete da Pauta). */
const artesEscritas = ({ artes: { aProduzir, entregues }, etapa }: CardDaProducao) => artesNaClaquete(aProduzir, entregues, etapa);

interface DoBotao {
  rotulo: string;
  classe: string;
  seta?: { texto: string; lado: 'antes' | 'depois' };
}
/** O que o botão diz e a classe dele, pela etapa para onde leva (o rótulo é o do card aberto). #217: no card, a volta e
    a entrega são o texto com a seta para o lado do destino, na mesma linha: "← Entrada" (a seta antes) à esquerda e
    "Entregar →" (a seta depois) à direita; o "Produzir" continua escrito. #302: os botões no infinitivo (Produzir,
    Entregar), nunca no passado. A volta para a Entrada pela etapa é só a das Produções da edição: na arte, a volta é o
    Sair do card ou o Reabrir (#567, `DA_VOLTA`). */
const DO_BOTAO: Record<ColunaDoBloco, DoBotao> = {
  produzindo: { rotulo: 'Produzir', classe: 'produzir' },
  entregue: { rotulo: 'Entregar', classe: 'entregar', seta: { texto: 'Entregar', lado: 'depois' } },
  entrada: { rotulo: 'Voltar para a Entrada', classe: 'voltar', seta: { texto: 'Entrada', lado: 'antes' } },
};
/** As duas ações que voltam (#567), cada uma com o seu nome: o Sair do card tira você do card em produção; o Reabrir
    volta o card entregue ao trabalho, na Entrada, com os designers no lugar. No card, a seta para trás. */
type VoltaDoCard = 'sairDoCard' | 'reabrir';
const DA_VOLTA: Record<VoltaDoCard, DoBotao> = {
  sairDoCard: { rotulo: 'Sair do card', classe: 'voltar sair-do-card', seta: { texto: 'Sair do card', lado: 'antes' } },
  reabrir: { rotulo: 'Reabrir', classe: 'voltar reabrir', seta: { texto: 'Reabrir', lado: 'antes' } },
};
/** A volta que o card oferece (o Sair do card ou o Reabrir), ou null. */
const voltaDe = (acoes: Acoes): VoltaDoCard | null => (acoes.sairDoCard ? 'sairDoCard' : acoes.reabrir ? 'reabrir' : null);

/** O botão de mudar a etapa no card: o "Produzir" escrito; a volta e a entrega (#217), o texto com a seta. #239: só a
    seta à vista, e o texto se abre ao lado dela no hover e no foco (o BotaoQueSeExpande, o mesmo do Trello). */
function BotaoDeMudar({ botao: { rotulo, classe, seta }, indo, fazer }: { botao: DoBotao; indo: boolean; fazer: () => void }) {
  if (seta)
    return (
      <BotaoQueSeExpande
        className={`botao prod-mudar ${classe} seta`}
        icone={<Icone nome="seta" tam={12} traco={2.2} />}
        texto={seta.texto}
        nome={rotulo}
        // "← Entrada": o nome se abre depois da seta; "Entregar →", antes dela
        lado={seta.lado === 'antes' ? 'depois' : 'antes'}
        disabled={indo}
        onClick={fazer}
        title={rotulo}
      />
    );
  return (
    <button type="button" className={`botao prod-mudar ${classe}`} disabled={indo} onClick={fazer}>
      {rotulo}
    </button>
  );
}

/** Os botões da etapa na ordem da tela e do Tab: a volta para a Entrada à esquerda, o que leva adiante depois. */
const voltaAntes = (para: readonly ColunaDoBloco[]) => [...para.filter((e) => e === 'entrada'), ...para.filter((e) => e !== 'entrada')];

/** Os botões do card (para onde cada um leva), com a mudança a caminho. */
interface Acoes {
  para: readonly ColunaDoBloco[];
  indo: boolean;
  fazer: (etapa: ColunaDoBloco) => void;
  /** #402: os botões da etapa no card (sem a opção, à vista): nas Produções da edição, sim; nas da arte, o card muda
      arrastando, com ← e →, com o "+" e no card aberto */
  botoes?: boolean;
  /** #402: o "+" do card (src/modelo/cardDasProducoes.ts, `maisDoCard`): `pegar` é o "Produzir"; `juntar`, entrar como
      designer junto de quem já está (o `juntar`) */
  mais?: 'pegar' | 'juntar' | null;
  juntar?: () => void;
  /** #520: o clique na sua bolinha tira você do card (com a caixinha do desfazer): o mesmo Sair do card */
  sair?: () => void;
  /** #567: o Sair do card, no card em produção em que você está */
  sairDoCard?: () => void;
  /** #567: o Reabrir, no card entregue */
  reabrir?: () => void;
}

/** A caixinha de desfazer (#112): a última mudança da pessoa (o card antes e depois) e a frase. #402: `juntar`, a
    pessoa que entrou junto pelo "+" (o desfazer a tira); sem ele, a mudança da etapa. */
interface Desfazivel {
  antes: CardDaProducao;
  depois: CardDaProducao;
  texto: string;
  vez: number;
  juntar?: string;
  /** #520: quem saiu pela bolinha (o desfazer põe de volta) */
  saiu?: string;
}
/** A Produção já lida para abrir o card aberto. #497: o card abre na hora (o painel tem a altura da janela, #441, então
    não espera mais a leitura para crescer do card); a leitura rápida começou no toque (`adiantarNoCard`) e, se já
    chegou, o card abre com ela; senão, null, e o card aberto pega a mesma leitura. As Produções e o Hoje (#269). */
export function lidaParaAbrir(id: string): ProducaoLida | null {
  // #441: a leitura rápida (sem esperar o Trello); o card aberto relê por inteiro logo depois
  void adiantarAProducao(id).catch(() => undefined);
  return jaLida(id);
}

/** #507: as Produções que estavam na tela, lembradas na aba (as da arte e as da edição): a tela que monta de novo (a
    volta da revisão, ou outra tela e depois as Produções) começa com elas, sem o "Lendo as produções…", e a leitura
    nova vale por cima, em segundo plano. Junto, a rolagem de dentro da tela, que a volta refaz. */
interface TelaLembrada {
  tela: TelaDeProducoes;
  pauta: PautaDaEdicao | null;
  rolagens: Rolagens;
}
const telasLembradas = new Map<boolean, TelaLembrada>();

/** A mesma tela (a leitura nova sem nada mudado não redesenha as Produções). */
const mesmaTela = (a: TelaDeProducoes | null, b: TelaDeProducoes) => !!a && JSON.stringify(a) === JSON.stringify(b);

/** A leitura nova com os cards que não mudaram sendo os da tela: só o card mudado se redesenha. */
function comOsQueNaoMudaram(tela: TelaDeProducoes | null, nova: TelaDeProducoes): TelaDeProducoes {
  if (!tela) return nova;
  const naTela = new Map(todosOsCards(tela).map((c) => [c.id, c]));
  const omesmo = (c: CardDaProducao) => {
    const antes = naTela.get(c.id);
    return antes && JSON.stringify(antes) === JSON.stringify(c) ? antes : c;
  };
  const blocos = nova.blocos.map((b) => ({ ...b, colunas: { entrada: b.colunas.entrada.map(omesmo), produzindo: b.colunas.produzindo.map(omesmo), entregue: b.colunas.entregue.map(omesmo) } }));
  const pessoas = JSON.stringify(tela.pessoas) === JSON.stringify(nova.pessoas) ? tela.pessoas : nova.pessoas;
  return { ...nova, blocos, pessoas };
}

/** A frase da caixinha: o que a mudança fez. `c` é o card de antes; `artes`, as do card já mudado (no arrasto para a
    Entregue, as artes já saem riscadas). */
function fraseDaMudanca(c: CardDaProducao, etapa: ColunaDoBloco, artes = c.artes) {
  const nome = c.claquete || 'A Produção';
  if (etapa === 'produzindo') return `Produzindo ${nome}.`;
  if (etapa === 'entregue') {
    // #566: sem perguntar nem bloquear, a caixinha diz o que ficou sem marcar (sem a lista, a conta do card é de artes)
    const faltava = textoDoQueFaltava(artes.lista ? oQueFaltava(artes.lista) : { artes: Math.max(0, (artes.aProduzir ?? 0) - artes.entregues), alteracoes: 0 });
    return faltava ? `${nome} foi entregue com ${faltava}.` : `${nome} foi entregue.`;
  }
  if (c.etapa === 'entregue') return `Você reabriu ${c.claquete || 'a Produção'}.`;
  return `${nome} voltou para a Entrada.`;
}
const fraseDoSair = (c: CardDaProducao) => `Você saiu de ${c.claquete || 'a Produção'}.`;

/** O clique que abre a Produção (#113): no card, fora dos botões e do link. */
const cliqueDeAbrir = (e: { target: EventTarget }) => !(e.target as Element).closest('button, a, input, .cfg-escolher');

/** O designer da pessoa logada (#171): o card em que ela é designer fica destacado, como a sua linha na Pauta. Nas
    Produções da edição (#236), o editor: o card da claquete dela na pauta. */
export const VoceNasProducoes = createContext<{ nome: string; papel: 'designer' | 'editor' } | null>(null);
/** #402: os designers com o e-mail, para a cor das bolinhas do card (a mesma do card aberto); sem eles, pelo nome. */
export const PessoasNasProducoes = createContext<readonly { nome: string; email: string }[]>([]);
export const SEM_PESSOAS: readonly { nome: string; email: string }[] = [];
/** #402: a visão da edição (as Produções da edição, #236): no card, a bolinha é do editor da claquete, e o designer fica
    pequeno, só de referência. */
export const EdicaoNasProducoes = createContext(false);

/** A forma do card em cada tela. */
export interface FormaDoCard {
  /** `leve` (#520): o card do quadro das Produções, o de toda lista de cards (`CardLeve`). `item` (#269): o item dos blocos
      do Hoje, a bolinha da etapa à esquerda, a claquete e a atração numa linha, embaixo as artes e o prazo, e os botões à
      direita (`CardDoHoje`). `agenda` (#455): o card da Agenda da fila, numa linha (`CardDaAgenda`) */
  forma: 'leve' | 'item' | 'agenda';
  /** no `leve` (#520): `linha`, a linha baixa da Lista no celular em pé; `sigla`, a etiqueta da praça (a coluna não é
      só da praça do card); `tomDe`, o tom de cada etiqueta (a pílula só de cor) */
  densidade?: 'card' | 'linha';
  sigla?: boolean;
  tomDe?: (nome: string) => number | null;
  /** no `leve`: o card de uma escolha (`EscolhaDaProducao`): o clique escolhe, e a etapa vai no pé, com a bolinha e o nome */
  escolhida?: boolean;
  /** no item (#269): as artes no lugar da conta ("1/3 artes"), o que vem depois do prazo (quando chegou) e o que vem
      antes dos botões (o copiar do output) */
  artes?: ReactNode;
  depoisDoPrazo?: ReactNode;
  antesDosBotoes?: ReactNode;
  /** na Agenda da fila: os outros itens do menu do clique direito do título, depois dos da prioridade (#491: o apelido) */
  itensDoMenu?: ItemDoMenu[];
  /** na Agenda da fila: quem desenha o texto do nome, que quebra em vez de cortar */
  comoNome?: (nome: string) => ReactNode;
  /** a marca "mudou" (#271): outra pessoa mudou o card depois da última vez que você o abriu; a etiqueta dos novos, no
      lugar do "novo", que entra e sai pela vaga (sem a opção, a tela não tem a marca) */
  mudou?: boolean;
  /** no `leve`: a coluna mistura as etapas (sem "Separar em etapas"), e a bolinha da etapa vai ao lado da claquete */
  etapa?: boolean;
  /** no `leve`: o card que ainda não é uma Produção (o que o Criar cards da prévia vai criar ou acabou de criar), só para
      ver: não abre, não recebe o foco e não tem o menu da prioridade */
  soLeitura?: boolean;
}

/** Os nomes do card, separados por vírgula; o seu (#299), na cor de destaque, no lugar do "você" à mão. */
function NomesDoCard({ nomes, voce }: { nomes: string[]; voce: string | null }) {
  return (
    <>
      {nomes.map((n, i) => (
        <Fragment key={n}>
          {i > 0 && ', '}
          {voce && nomeComparavel(n) === nomeComparavel(voce) ? <span className="prod-nome-seu">{n}</span> : n}
        </Fragment>
      ))}
    </>
  );
}

/** As bolinhas dos designers e o "+" do card (#402): a bolinha das iniciais do card aberto (a `Bolinha`, na cor de cada
    pessoa), sobrepostas, que se afastam no hover e no foco; com 4 ou mais, 2 e o "+N" (os nomes na dica). #408: só as
    bolinhas, sem os nomes escritos (o nome fica no title de cada uma). O "+" é o círculo tracejado: pega (na Entrada) ou
    entra junto (em Produzindo), com a caixinha do desfazer. */
function GenteDoCard({ c, designers, voce, acoes, papel = 'Designer' }: { c: CardDaProducao; designers: readonly string[]; voce: string | null; acoes: Acoes | null; /** de quem é a bolinha: o designer ou, na visão da edição, o editor */ papel?: string }) {
  const pessoas = useContext(PessoasNasProducoes);
  const mais = acoes?.mais ?? null;
  if (!designers.length && !mais) return null;
  const ehVoce = (n: string) => !!voce && nomeComparavel(n) === nomeComparavel(voce);
  // #520: a sua bolinha é a primeira da fila
  const { visiveis, resto } = bolinhasDosDesigners([...designers.filter(ehVoce), ...designers.filter((n) => !ehVoce(n))]);
  const emailDe = (n: string) => pessoas.find((p) => nomeComparavel(p.nome) === nomeComparavel(n))?.email ?? '';
  const nome = c.claquete || 'a Produção';
  return (
    <span className="prod-gente">
      {designers.length > 0 && (
        <span className="prod-bolinhas">
          {visiveis.map((n) =>
            // #520: o clique na sua bolinha tira você do card
            ehVoce(n) && acoes?.sair ? (
              <button key={n} type="button" className="prod-sair" disabled={acoes.indo} title={`${n} (você): clique para sair do card`} aria-label={`Sair de ${nome}`} onClick={acoes.sair}>
                <Bolinha p={{ nome: n, email: emailDe(n), papel }} />
              </button>
            ) : (
              <Bolinha key={n} p={{ nome: n, email: emailDe(n), papel }} dica={ehVoce(n) ? `${n} (você)` : n} />
            ),
          )}
          {resto.length > 0 && (
            <span className="cu-bolinha prod-bolinha-resto" title={resto.join(', ')} role="img" aria-label={`mais ${resto.length}: ${resto.join(', ')}`}>
              <TextoDaBolinha texto={`+${resto.length}`} />
            </span>
          )}
        </span>
      )}
      {mais && acoes && (
        <button
          type="button"
          className="prod-pegar"
          disabled={acoes.indo}
          title={mais === 'pegar' ? 'Pegar: entrar como designer' : 'Entrar junto como designer'}
          aria-label={mais === 'pegar' ? `Pegar ${nome}` : `Entrar junto em ${nome}`}
          onClick={() => (mais === 'pegar' ? acoes.fazer('produzindo') : acoes.juntar?.())}
        >
          <Icone nome="mais" tam={14} traco={2.2} />
        </button>
      )}
    </span>
  );
}

interface PropsDoCard {
  c: CardDaProducao;
  hoje: string;
  acoes: Acoes | null;
  abrir: (el: HTMLElement) => void;
  /** o que a outra tela põe no fim do card (a Pauta e o tirar da campanha, #180) */
  extra?: ReactNode;
  /** o elemento do card: o item da lista (padrão) ou, dentro da vaga (as Vagas, #217), um div */
  como?: 'li' | 'div';
  forma: FormaDoCard;
}

/** O card da Produção, a mesma peça em toda tela; a `forma` diz o desenho de cada uma. */
export function CardDaTela(props: PropsDoCard) {
  if (props.forma.forma === 'item') return <CardDoHoje {...props} />;
  if (props.forma.forma === 'agenda') return <CardDaAgenda {...props} />;
  return <CardLeve {...props} />;
}

/** A claquete e a atração do card, no Hoje e na Agenda da fila. */
function IdentidadeDoCard({ c, forma: { itensDoMenu, comoNome, mudou } }: { c: CardDaProducao; forma: FormaDoCard }) {
  // o apelido da claquete da Produção (#120, #154) no lugar da claquete: só para mostrar; a original, ao passar o mouse
  useApelidos();
  const apelido = apelidoDaProducao(c.producao ?? c.id);
  const nome = apelido || c.claquete;
  const atracao = atracaoAlemDoNome(atracaoAVista(c), nome);
  return (
    <>
      {/* a prioridade (#247): o grifo e o menu do clique direito, a peça única */}
      <span {...DO_CARD} className="prod-claquete" title={comoNome ? nome || undefined : undefined}>
        <GrifoDaPrioridade alvo={{ producoes: [c.id] }} alta={c.alta} praca={c.praca} traco={tracoDe(c.id)} nome={nome || 'a Produção'} ehClaquete={ehAClaquete(c.claquete, apelido)} itens={itensDoMenu}>
          <span className="prod-claquete-texto" title={apelido ? `Claquete: ${c.claquete}` : undefined}>
            {/* as versões refeitas com o apelido de agora (#154): a edição à mão na Produção aberta vale na hora */}
            {nome ? <NomeDaClaquete nome={nome} versoes={versoesDoCard(c)} marca={c.letraEVersao} naPauta={!!comoNome} daProducao comoNome={comoNome} /> : 'Sem claquete'}
          </span>
        </GrifoDaPrioridade>
      </span>
      {/* o Pedido avulso que acabou de chegar à Entrada (#211): o "novo", a mesma etiqueta dos novos da conversa */}
      {c.pedidoNovo && c.etapa === 'entrada' && <EtiquetaDeNovo className="prod-pedido-novo" texto="novo" titulo="Pedido avulso que acabou de chegar" />}
      {/* a marca "mudou" (#271): a mesma etiqueta, no mesmo lugar; some quando o card é aberto. Só onde a tela a usa (o
          Hoje): nas outras, nem a vaga */}
      {mudou !== undefined && (
        <Vagas eixo="x" itens={mudou ? ['mudou'] : []} chave={(k) => k}>
          {() => <EtiquetaMudou className="prod-pedido-novo" titulo="Mudou desde a última vez que você abriu o card" />}
        </Vagas>
      )}
      {/* #440: a atração embaixo do título em todos os tamanhos; #630 (A-S6): a falta dela só no card aberto e nos caminhos */}
      {atracao && <span {...DO_CARD} className="prod-atracao">{atracao}</span>}
    </>
  );
}

/** O elemento do card no Hoje e na Agenda da fila: o clique, o Enter e o espaço abrem a Produção (#113). */
function MolduraDoCard({ c, acoes, abrir, como: Tag = 'li', classe, children }: Pick<PropsDoCard, 'c' | 'acoes' | 'abrir' | 'como'> & { classe: string; children: ReactNode }) {
  const adiantar = useMemo(() => adiantarNoCard(c.producao ?? c.id, cliqueDeAbrir), [c.producao, c.id]);
  // o seu card (#171): o fundo levemente tingido; o seu nome na cor de destaque (#299, sem o "você" à mão)
  const voce = useContext(VoceNasProducoes);
  const seu = !!voce && (voce.papel === 'editor' ? nomeComparavel(c.editor ?? '') === nomeComparavel(voce.nome) : c.designers.some((d) => nomeComparavel(d) === nomeComparavel(voce.nome)));
  return (
    <Tag
      className={`prod-card ${classe}${c.alta ? ' alta' : ''}${seu ? ' seu' : ''}`}
      data-producao={c.id}
      data-etapa={c.etapa}
      // a mudança a caminho do servidor
      aria-busy={acoes?.indo || undefined}
      tabIndex={0}
      aria-haspopup="dialog"
      onClick={(e) => cliqueDeAbrir(e) && abrir(e.currentTarget)}
      // #497: a leitura da Produção começa no toque (e com o mouse parado sobre o card), antes de o clique terminar
      {...adiantar}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          abrir(e.currentTarget);
        }
      }}
    >
      {children}
    </Tag>
  );
}

/** O card da Agenda da fila (#455), numa linha: as bolinhas dos designers, a claquete e, embaixo, a atração. */
function CardDaAgenda({ c, acoes, abrir, extra, como, forma }: PropsDoCard) {
  const voce = useContext(VoceNasProducoes);
  return (
    <MolduraDoCard c={c} acoes={acoes} abrir={abrir} como={como} classe="uma">
      <GenteDoCard c={c} designers={c.designers} voce={voce?.papel === 'designer' ? voce.nome : null} acoes={acoes} />
      <span className="prod-uma-texto">
        <IdentidadeDoCard c={c} forma={forma} />
      </span>
      {extra}
    </MolduraDoCard>
  );
}

/** O item dos blocos do Hoje (#269). */
function CardDoHoje({ c, hoje, acoes, abrir, extra, como, forma }: PropsDoCard) {
  const { artes: listaDeArtes, depoisDoPrazo, antesDosBotoes } = forma;
  const artes = artesEscritas(c);
  const voce = useContext(VoceNasProducoes);
  const botoes = acoes && acoes.botoes !== false ? voltaAntes(acoes.para) : [];
  const volta = acoes && acoes.botoes !== false ? voltaDe(acoes) : null;
  return (
    <MolduraDoCard c={c} acoes={acoes} abrir={abrir} como={como} classe="item">
      {/* a etapa na bolinha à esquerda */}
      <BolinhaDeEstado estado={c.etapa} />
      <span className="prod-identidade">
        {c.poster && <PosterDoFilme key={c.poster} src={c.poster} />}
        <span className="prod-identidade-texto">
          <IdentidadeDoCard c={c} forma={forma} />
          {/* a etiqueta da campanha (#178): a primeira ligada e "+N" das outras; sempre montada, para a que chega carimbar.
             O clique abre a página da campanha, como em todas as telas (#171) */}
          <EtiquetaDaCampanha campanhas={c.campanhas} />
        </span>
      </span>
      {listaDeArtes}
      {/* o prazo (#222), só quando existe (#217: sem o "sem prazo" e sem a exibição, que ficam no card aberto) */}
      {((artes && !listaDeArtes) || temPrazoAVista(c) || depoisDoPrazo) && (
        <span {...DO_CARD} className="prod-linha">
          {artes && !listaDeArtes && <span className="prod-artes">{artes}</span>}
          <span className="prod-quando">
            <PrazoDoCardNaTela c={c} hoje={hoje} />
          </span>
          {depoisDoPrazo}
        </span>
      )}
      {(c.designers.length > 0 || !!c.etiquetas?.length || c.semCard) && (
        <span className="prod-pe">
          {/* os designers (#217): o ícone de pessoa antes do nome */}
          {c.designers.length > 0 && (
            <span className="prod-designers" title={c.designers.length > 1 ? 'Designers' : 'Designer'}>
              <Icone nome="pessoa" tam={12} traco={2} />
              <span className="prod-designers-nomes">
                <NomesDoCard nomes={c.designers} voce={voce?.papel === 'designer' ? voce.nome : null} />
              </span>
            </span>
          )}
          {/* as etiquetas da arte (#237), com o status; #395: o marcador não vem à parte (saiu como do card aberto, #391) */}
          {c.etiquetas && <EtiquetasDoCard lista={c.etiquetas} />}
          {c.semCard && <span className="prod-sem-card">sem card</span>}
        </span>
      )}
      {(botoes.length > 0 || volta || antesDosBotoes) && (
        <span className={`prod-acoes${volta || botoes.some((e) => DO_BOTAO[e].seta) ? ' setas' : ''}`}>
          {antesDosBotoes}
          {acoes && volta && <BotaoDeMudar botao={DA_VOLTA[volta]} indo={acoes.indo} fazer={() => acoes[volta]?.()} />}
          {acoes && botoes.map((etapa) => <BotaoDeMudar key={etapa} botao={DO_BOTAO[etapa]} indo={acoes.indo} fazer={() => acoes.fazer(etapa)} />)}
        </span>
      )}
      {extra}
    </MolduraDoCard>
  );
}

/** O card vai mudar de coluna pelo botão dele: o foco passa ao card seguinte da coluna, ao anterior ou, sem nenhum, ao
    nome dela. */
function focarOVizinho(id: string) {
  const card = document.querySelector<HTMLElement>(`.quadro-coluna .prod-card.leve[data-producao="${CSS.escape(id)}"]`);
  const coluna = card?.closest<HTMLElement>('.quadro-coluna');
  if (!coluna) return;
  const ids = [...coluna.querySelectorAll<HTMLElement>('.prod-card.leve[data-producao]')].map((e) => e.dataset.producao!);
  const { depois, antes } = vizinhosDe(ids, id);
  focarOPrimeiro(coluna, [...[...depois, ...antes].map((x) => `.prod-card.leve[data-producao="${CSS.escape(x)}"]`), '.quadro-coluna-nome']);
}

/** Os designers do card na visão da edição (#402): pequenos, só de referência. Cada nome inteiro na sua linha; com 3 ou
    mais, o primeiro e o "+N", com os outros na dica (como as bolinhas do `GenteDoCard`). */
function DesignersDeReferencia({ nomes }: { nomes: readonly string[] }) {
  const papel = nomes.length > 1 ? 'Designers' : 'Designer';
  const { visiveis, resto } = bolinhasDosDesigners(nomes, NOMES_NO_MAXIMO);
  return (
    <span className="prod-designers discreto" title={papel} aria-label={`${papel}: ${nomes.join(', ')}`}>
      <Icone nome="pessoa" tam={11} traco={2} />
      <span className="prod-designers-nomes">
        {visiveis.map((n, i) => (
          <span key={n}>
            {n}
            {i < visiveis.length - 1 ? ',' : resto.length > 0 && <span title={resto.join(', ')}> +{resto.length}</span>}
          </span>
        ))}
      </span>
    </span>
  );
}

/** O que ajuda a escolher a Produção certa entre as parecidas: os nomes das artes, o redator e a campanha. */
function DaEscolha({ c, idDasArtes }: { c: CardDaProducao; idDasArtes: string }) {
  const artes = c.artes.lista ?? [];
  return (
    <>
      {artes.length > 0 && (
        <span id={idDasArtes} className="prod-escolha-artes">
          {artes.map((a) => a.nome).join(' · ')}
        </span>
      )}
      {(c.redator || !!c.campanhas?.length) && (
        <span className="prod-escolha-origem">
          {c.redator && (
            <span className="prod-escolha-redator" title="Redator" aria-label={`Redator: ${c.redator}`}>
              <Icone nome="folha" tam={12} traco={2} />
              {c.redator}
            </span>
          )}
          <EtiquetaDaCampanha campanhas={c.campanhas} abrir={false} />
        </span>
      )}
    </>
  );
}

/** O card leve do quadro das Produções (#520): no topo, a pílula só de cor de cada status; a claquete (sem A e sem V1,
    com o grifo da prioridade) e a etiqueta da praça quando a coluna não é só dela; a atração com o ícone; a barra das
    artes, que mostra a lista ali mesmo; no pé, as pessoas (a sua primeiro; o clique nela tira você) com o "+", e o
    prazo, só quando existe. O prioritário tem o fundo diferente. Na densidade `linha` (a Lista no celular em pé), uma
    linha baixa: a claquete, a praça, a atração cortada, as bolinhas pequenas e a conta das artes. */
function CardLeve({ c, hoje, acoes, abrir, extra, como: Tag = 'li', forma: { densidade = 'card', sigla = false, tomDe, mudou, etapa: comEtapa = false, escolhida, soLeitura = false } }: PropsDoCard) {
  useApelidos();
  const apelido = apelidoDaProducao(c.producao ?? c.id);
  const versoes = versoesDoCard(c);
  const adiantar = useMemo(() => adiantarNoCard(c.producao ?? c.id, cliqueDeAbrir), [c.producao, c.id]);
  const voce = useContext(VoceNasProducoes);
  const pessoas = useContext(PessoasNasProducoes);
  // na visão da edição (#402), a bolinha é a do editor da claquete; o designer fica pequeno, só de referência
  const naEdicao = useContext(EdicaoNasProducoes);
  const daBolinha = naEdicao ? (c.editor ? [c.editor] : []) : c.designers;
  const seu = !!voce && escolhida === undefined && daBolinha.some((d) => nomeComparavel(d) === nomeComparavel(voce.nome));
  // a lista das artes à vista no card: só nesta visita (ao recarregar, fechada)
  const [verArtes, setVerArtes] = useState(false);
  const total = c.artes.aProduzir ?? 0;
  const feitas = c.artes.entregues;
  // #569: a conta de toda tela ("2 de 3"); no card entregue, nenhuma (#382)
  const conta = contaDasArtes(feitas, total, c.etapa);
  const lista = c.artes.lista ?? [];
  // #572: a alteração aberta (a pedida e ainda sem marcar); no card entregue, nenhuma
  const abertas = contaAsProntas(c.etapa) ? oQueFaltava(lista).alteracoes : 0;
  const textoDasAbertas = abertas === 1 ? 'alteração' : `${abertas} alterações`;
  const linha = densidade === 'linha';
  const nome = apelido || c.claquete;
  // o card do filme (#522): o título do filme com o ano, "Título (ano)", no lugar da claquete; o ano vem do cadastro
  // (só o de um filme só: o card da semana, com vários filmes, fica sem pôster e sem capa reserva)
  const doFilme = ehCardDeFilme(c) && !!c.filme;
  // o título do filme só no card de filme (o da coluna Filmes): o card da sessão de filme, ligado ao filme pelo anexo,
  // fica com o título dele
  const tituloComOFilme = doFilme && naColunaDosFilmes(c);
  const ano = useAnoDoFilme(tituloComOFilme ? c.filmeId : undefined);
  const tituloDoFilme = tituloComOFilme && !apelido && c.filmeTitulo ? tituloDoFilmeNoCard(c.filmeTitulo, ano) : '';
  const atracao = atracaoAlemDoNome(atracaoAVista(c), tituloDoFilme || nome);
  // o selo da letra e da versão fica fora do grifo da prioridade
  const selo = !tituloDoFilme && nome ? nomeESeloNaTela(nome, c.letraEVersao).selo : '';
  const texto = (
    <span className="prod-claquete-texto" title={apelido || tituloDoFilme ? `Claquete: ${c.claquete}` : undefined}>
      {tituloDoFilme || (nome ? <NomeDaClaquete nome={nome} versoes={versoes} marca={c.letraEVersao} comSelo={false} /> : 'Sem claquete')}
    </span>
  );
  const claquete = (
    <span className="prod-claquete">
      {soLeitura ? (
        texto
      ) : (
        <GrifoDaPrioridade alvo={{ producoes: [c.id] }} alta={c.alta} praca={c.praca} traco={tracoDe(c.id)} nome={tituloDoFilme || nome || 'a Produção'} ehClaquete={ehAClaquete(c.claquete, tituloDoFilme, apelido)} depois={<SeloDaVersao marca={selo} />}>
          {texto}
        </GrifoDaPrioridade>
      )}
    </span>
  );
  const daEtapa = comEtapa && (
    <span className="prod-leve-etapa" title={ROTULO_DA_COLUNA[c.etapa]}>
      <BolinhaDeEstado estado={c.etapa} />
    </span>
  );
  // o nome do card para o leitor de tela: "claquete · etapa · prazo"; a dica do teclado na descrição
  const nomeLido = [tituloDoFilme || (nome ? nomeESeloNaTela(nome, c.letraEVersao).nome : 'Sem claquete'), ROTULO_DA_COLUNA[c.etapa], c.etapa !== 'entregue' && c.prazo ? `prazo ${prazoEscrito(c.prazo, hoje)}` : ''].filter(Boolean).join(' · ');
  const idDaDica = useId();
  const idDasArtes = useId();
  // numa escolha, o card inteiro é o alvo do clique: a barra das artes não abre a lista
  const numaEscolha = escolhida !== undefined;
  const abreAsArtes = lista.length > 0 && !numaEscolha;
  const botoes = naEdicao && acoes?.botoes ? voltaAntes(acoes.para) : [];
  const temPe = daBolinha.length > 0 || c.designers.length > 0 || !!acoes?.mais || !!c.semCard || temPrazoAVista(c) || botoes.length > 0 || numaEscolha;
  const daPraca = sigla && c.praca && <SeloDaPraca praca={c.praca} className="prod-leve-sigla" tam={linha ? 10 : 11} />;
  const voceDesigner = voce?.papel === 'designer' ? voce.nome : null;
  const designerPeloNome = (n: string) => ({ nome: n, email: pessoas.find((p) => nomeComparavel(p.nome) === nomeComparavel(n))?.email ?? '', papel: 'Designer' });
  const voceNaBolinha = naEdicao ? (voce?.papel === 'editor' ? voce.nome : null) : voceDesigner;
  const papelDaBolinha = naEdicao ? 'Editor' : 'Designer';
  // na edição, o que está à esquerda dos botões (a bolinha e o nome mais comprido, em letras): o CSS mostra o "Entregar"
  // escrito só quando ele cabe na mesma linha
  const letras = Math.max(0, ...c.designers.slice(0, c.designers.length > NOMES_NO_MAXIMO ? 1 : NOMES_NO_MAXIMO).map((n) => n.length + (c.designers.length > NOMES_NO_MAXIMO ? 3 : 0)), linha ? (c.editor?.length ?? 0) : 0);
  const larguraDeQuem = botoes.length > 0 ? ({ '--com-bolinha': daBolinha.length, '--letras': letras } as CSSProperties) : undefined;
  // os botões da etapa, na edição (o design muda a etapa pelas bolinhas, pelo arrasto e no card aberto)
  const daEdicao = acoes && botoes.length > 0 && (
    <span className="prod-acoes prod-leve-acoes">
      {botoes.map((etapa) => (
        <BotaoDeMudar
          key={etapa}
          botao={DO_BOTAO[etapa]}
          indo={acoes.indo}
          fazer={() => {
            focarOVizinho(c.id);
            acoes.fazer(etapa);
          }}
        />
      ))}
    </span>
  );
  const cabeca = (
    <span className="prod-leve-cabeca">
      <span className="prod-leve-titulo">
        {daEtapa}
        {claquete}
        {daPraca}
      </span>
      {c.pedidoNovo && c.etapa === 'entrada' && <EtiquetaDeNovo className="prod-pedido-novo" texto="novo" titulo="Pedido avulso que acabou de chegar" />}
      {/* a marca "mudou" (#271), nas Demandas do Hoje (#561), no lugar do "novo"; #572: a alteração aberta ao lado. As
          duas só apontam: o que mudou e o que foi pedido ficam nos Avisos */}
      <span className="prod-leve-marcas">
        <Vagas eixo="x" itens={[...(mudou ? ['mudou'] : []), ...(abertas ? ['alteracao'] : [])]} chave={(k) => k}>
          {(k) =>
            k === 'mudou' ? (
              <EtiquetaMudou className="prod-pedido-novo" titulo="Mudou desde que você entrou no card ou o abriu; o que foi pedido fica nos Avisos" />
            ) : (
              <span className="prod-leve-alteracao" title={`${textoDasAbertas} por fazer`}>
                {textoDasAbertas}
              </span>
            )
          }
        </Vagas>
      </span>
      {atracao && (
        <span className="prod-leve-atracao">
          <Icone nome="atracao" tam={13} traco={1.9} />
          <span>{atracao}</span>
        </span>
      )}
    </span>
  );
  // o card só para ver (o que o Criar cards ainda vai criar) não abre nem recebe o foco
  const interacao = soLeitura
    ? { 'aria-label': nomeLido }
    : {
        tabIndex: 0,
        'aria-label': nomeLido,
        ...(numaEscolha ? { role: 'radio', 'aria-checked': escolhida, 'aria-describedby': lista.length ? idDasArtes : undefined } : { role: 'button', 'aria-describedby': idDaDica, 'aria-haspopup': 'dialog' as const }),
        onClick: (e: ReactMouseEvent<HTMLElement>) => cliqueDeAbrir(e) && abrir(e.currentTarget),
        ...adiantar,
        onKeyDown: (e: ReactKeyboardEvent<HTMLElement>) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            abrir(e.currentTarget);
            return;
          }
          // ← e → com o card em foco (#402): a alternativa do teclado ao arrasto; o foco acompanha o card
          if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !acoes || acoes.indo || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
          const para = destinoPelaSeta(c.etapa, e.key === 'ArrowLeft' ? 'esquerda' : 'direita');
          if (!para) return;
          e.preventDefault();
          acoes.fazer(para);
          let vezes = 0;
          const focar = () => {
            const novo = document.querySelector<HTMLElement>(`.prod-card.leve[data-producao="${CSS.escape(c.id)}"][data-etapa="${para}"]`);
            if (novo) novo.focus({ preventScroll: true });
            else if (++vezes < 20) setTimeout(focar, 30);
          };
          setTimeout(focar, 0);
        },
      };
  return (
    <Tag
      className={`prod-card leve${c.alta ? ' alta' : ''}${seu ? ' seu' : ''}`}
      data-producao={c.id}
      data-etapa={c.etapa}
      data-densidade={densidade}
      aria-busy={acoes?.indo || undefined}
      {...interacao}
    >
      {!soLeitura && !numaEscolha && (
        <span id={idDaDica} hidden>
          {acoes ? 'Enter ou espaço abre o card; as setas ← e → mudam a etapa.' : 'Enter ou espaço abre o card.'}
        </span>
      )}
      {linha ? (
        <>
          {c.poster && <PosterDoFilme key={c.poster} src={c.poster} />}
          <span className="prod-leve-texto">
            <span className="prod-leve-titulo">
              {daEtapa}
              {claquete}
            </span>
            {atracao && <span className="prod-leve-atracao">{atracao}</span>}
          </span>
          {daPraca}
          {!naEdicao && c.designers.length > 0 && (
            <span className="prod-leve-gente">
              <GenteDoCard c={c} designers={c.designers} voce={voceDesigner} acoes={null} />
            </span>
          )}
          {/* sem a conta (o entregue), o lugar dela fica vazio: a bolinha na mesma coluna das outras linhas */}
          {total > 0 && conta.texto ? (
            <span className="barra-das-artes-conta prod-leve-conta" title={contaDasArtes(feitas, total, c.etapa, { palavra: true }).texto}>
              {conta.texto}
            </span>
          ) : (
            <span className="prod-leve-conta" aria-hidden="true" />
          )}
          {/* na edição, a segunda linha: o editor, os designers e os botões da etapa */}
          {naEdicao && (daBolinha.length > 0 || c.designers.length > 0 || daEdicao) && (
            <span className="prod-pe prod-leve-pe" style={larguraDeQuem}>
              <GenteDoCard c={c} designers={daBolinha} voce={voceNaBolinha} acoes={null} papel={papelDaBolinha} />
              <span className="prod-leve-nomes">
                {c.editor && <span className="prod-leve-editor">{c.editor}</span>}
                {c.designers.length > 0 && <DesignersDeReferencia nomes={c.designers} />}
              </span>
              {daEdicao}
            </span>
          )}
        </>
      ) : (
        <>
          {!!c.etiquetas?.length && (
            <span className="prod-leve-pilulas">
              {c.etiquetas.map((e) => (
                <EtiquetaDoCard key={e.nome} e={{ ...e, tom: tomDe?.(e.nome) ?? null }} soCor />
              ))}
            </span>
          )}
          {c.poster || doFilme ? (
            <span className="prod-identidade">
              <PosterDoFilme key={c.poster ?? 'reserva'} src={c.poster} reserva={doFilme} />
              {cabeca}
            </span>
          ) : (
            cabeca
          )}
          {total > 0 && <BarraDasArtes feitas={feitas} total={total} etapa={c.etapa} nomes={lista.map((a) => a.nome)} alternar={abreAsArtes ? () => setVerArtes((v) => !v) : undefined} aberta={verArtes} />}
          {numaEscolha && <DaEscolha c={c} idDasArtes={idDasArtes} />}
          {abreAsArtes && (
            <Dobra soAberta dobrada={!verArtes} className="prod-leve-artes">
              {/* a lista do protótipo aprovado (#519): a do card aberto, numerada, só para ler e sem o fogo; #541: as bolinhas
                  dos designers de cada arte, como no card aberto para quem só vê (sem o balão) */}
              <ListaDasArtes n={lista.length} fogo={false}>
                {lista.map((a, i) => (
                  <ArteDaProducao
                    key={`${i}:${a.nome}`}
                    arte={{ nome: a.nome, itens: [a.nome], feita: a.feita, fogo: 1 }}
                    n={i + 1}
                    fogo={false}
                    pessoas={<BolinhasDaArte arte={a.nome} designers={a.designers ?? []} pessoaDe={designerPeloNome} voce={voceDesigner} />}
                  />
                ))}
              </ListaDasArtes>
            </Dobra>
          )}
          {temPe && (
            <span className="prod-pe prod-leve-pe" style={larguraDeQuem}>
              <GenteDoCard c={c} designers={daBolinha} voce={voceNaBolinha} acoes={naEdicao ? null : acoes} papel={papelDaBolinha} />
              {naEdicao && c.designers.length > 0 && <DesignersDeReferencia nomes={c.designers} />}
              {c.semCard && (
                <span className="prod-leve-sem-card" title="sem card no Trello" role="img" aria-label="sem card no Trello">
                  <Icone nome="semCard" tam={14} traco={1.9} />
                </span>
              )}
              {temPrazoAVista(c) && (
                <span className="prod-leve-prazo">
                  <Icone nome="calendario" tam={13} traco={1.9} />
                  <PrazoDoCardNaTela c={c} hoje={hoje} />
                </span>
              )}
              {daEdicao}
              {numaEscolha && (
                <span className="prod-status" data-etapa={c.etapa}>
                  <BolinhaDeEstado estado={c.etapa} />
                  {ROTULO_DA_COLUNA[c.etapa]}
                </span>
              )}
            </span>
          )}
        </>
      )}
      {extra}
    </Tag>
  );
}

/** Os botões da etapa no card aberto (#160): os mesmos do card. #441: na ponta direita do pé, a volta antes e o que
    leva adiante (o principal: Produzir, Entregar) por último. #567: a volta é o Sair do card (o botão de texto, que no
    celular não fica com cara de cancelar o Entregar ao lado) ou o Reabrir (o único do card entregue). */
export function BotoesDaEtapa({ acoes }: { acoes: Acoes | null }) {
  if (!acoes) return null;
  const principal = acoes.para.find((e) => e !== 'entrada');
  return (
    <span className="prod-acoes pa-acoes">
      {acoes.sairDoCard && (
        <button type="button" className="botao-texto pa-sair-do-card" disabled={acoes.indo} onClick={acoes.sairDoCard}>
          {DA_VOLTA.sairDoCard.rotulo}
        </button>
      )}
      {acoes.reabrir && (
        <button type="button" className="botao prod-mudar reabrir" disabled={acoes.indo} onClick={acoes.reabrir}>
          {DA_VOLTA.reabrir.rotulo}
        </button>
      )}
      {voltaAntes(acoes.para).map((etapa) => (
        <button key={etapa} type="button" className={`botao prod-mudar ${DO_BOTAO[etapa].classe}${etapa === principal ? ' primario' : ''}`} disabled={acoes.indo} onClick={() => acoes.fazer(etapa)}>
          {DO_BOTAO[etapa].rotulo}
        </button>
      ))}
    </span>
  );
}

/** O Produzir, o Entregar e a volta para a Entrada de um card (#110, #111, #112), com o desfazer: a peça única das
    Produções e do Hoje (#269). A tela muda na hora (`aplicar`); com a resposta, fica o card que o servidor diz;
    recusado, volta atrás, diz o motivo e lê de novo (`reler`). Feita, a caixinha de desfazer abre com ela. O `aplicar`
    sabe se o card está a caminho do servidor (`aCaminho`), para a releitura não o desfazer (#411, `mudancasNaHora`). */
export function useEtapaDoCard({ designer, aplicar, reler }: { designer: string | null; aplicar: (c: CardDaProducao, aCaminho: boolean) => void; reler: () => void }) {
  // a recusa da última mudança (o motivo), e os cards com a mudança a caminho do servidor
  const [recusa, setRecusa] = useState('');
  const [indo, setIndo] = useState<ReadonlySet<string>>(new Set());
  // a caixinha de desfazer (#112)
  const [desfazivel, setDesfazivel] = useState<Desfazivel | null>(null);
  const aplicarAgora = useRef(aplicar);
  aplicarAgora.current = aplicar;
  const relerAgora = useRef(reler);
  relerAgora.current = reler;
  const comIndo = useCallback(
    (id: string, sim: boolean) =>
      setIndo((s) => {
        const n = new Set(s);
        if (sim) n.add(id);
        else n.delete(id);
        return n;
      }),
    [],
  );
  /** Pegar, voltar ou entregar, como o designer ligado à pessoa: o card muda na hora para o que `cardNaEtapa` diz (o
      mesmo da vaga de chegada do quadro). A de Entregue é o Reabrir (#567), com os designers no lugar. `frase`, a da
      caixinha, quando não é a da etapa (o Sair do card). */
  const mudar = useCallback(
    (c: CardDaProducao, etapa: ColunaDoBloco, { arrasto = false, frase }: { arrasto?: boolean; frase?: string } = {}) => {
      if (!designer) return;
      const naHora = cardNaEtapa(c, etapa, { designer, arrasto });
      setRecusa('');
      setDesfazivel(null);
      comIndo(c.id, true);
      aplicarAgora.current(naHora, true);
      mudarEtapaDaProducao(c.id, etapa, { arrasto })
        .then(
          (r) => {
            const depois = r.producao ?? naHora;
            aplicarAgora.current(depois, false);
            setDesfazivel({ antes: c, depois, texto: frase ?? fraseDaMudanca(c, etapa, naHora.artes), vez: Date.now() });
            if (r.aviso) setRecusa(r.aviso);
          },
          (e) => {
            aplicarAgora.current(c, false);
            setRecusa(`Não mudou ${c.claquete || 'a Produção'}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
            // o motivo pode ser a tela velha (alguém mudou antes): lê de novo
            relerAgora.current();
          },
        )
        .finally(() => comIndo(c.id, false));
    },
    [designer, comIndo],
  );
  /** Entrar junto pelo "+" (#402): a pessoa entra como designer do card de Produzindo, junto de quem já está (o mesmo
      Atribuir do card aberto: no Trello, vira membro do card). Muda na hora, com a caixinha do desfazer; recusado, volta
      atrás e diz o motivo. */
  const juntar = useCallback(
    (c: CardDaProducao) => {
      if (!designer) return;
      const naHora: CardDaProducao = { ...c, designers: [...c.designers, designer] };
      setRecusa('');
      setDesfazivel(null);
      comIndo(c.id, true);
      aplicarAgora.current(naHora, true);
      mudarDesignerDaProducao(c.producao ?? c.id, designer, true)
        .then(
          (r) => {
            const depois = r.producao ?? naHora;
            aplicarAgora.current(depois, false);
            setDesfazivel({ antes: c, depois, texto: `Você entrou em ${c.claquete || 'a Produção'}.`, vez: Date.now(), juntar: designer });
          },
          (e) => {
            aplicarAgora.current(c, false);
            setRecusa(`Não entrou em ${c.claquete || 'a Produção'}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
            relerAgora.current();
          },
        )
        .finally(() => comIndo(c.id, false));
    },
    [designer, comIndo],
  );
  /** Sair dos designers (#520): tira você do card (o mesmo Atribuir do card aberto), com a caixinha do desfazer, que põe
      você de volta. A etapa não muda. */
  const sairDosDesigners = useCallback(
    (c: CardDaProducao) => {
      if (!designer) return;
      const naHora: CardDaProducao = { ...c, designers: c.designers.filter((d) => nomeComparavel(d) !== nomeComparavel(designer)) };
      setRecusa('');
      setDesfazivel(null);
      comIndo(c.id, true);
      aplicarAgora.current(naHora, true);
      mudarDesignerDaProducao(c.producao ?? c.id, designer, false)
        .then(
          (r) => {
            const depois = r.producao ?? naHora;
            aplicarAgora.current(depois, false);
            setDesfazivel({ antes: c, depois, texto: fraseDoSair(c), vez: Date.now(), saiu: designer });
          },
          (e) => {
            aplicarAgora.current(c, false);
            setRecusa(`Não saiu de ${c.claquete || 'a Produção'}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
            relerAgora.current();
          },
        )
        .finally(() => comIndo(c.id, false));
    },
    [designer, comIndo],
  );
  /** Sair do card (#567; a sua bolinha, #520): tira só você. Com outros designers, o card fica com eles, na mesma etapa;
      em produção sem mais ninguém, o card volta para a Entrada (a regra da etapa). O desfazer põe você de volta. */
  const sairDoCard = useCallback(
    (c: CardDaProducao) => {
      if (!designer) return;
      const ficam = c.designers.some((d) => nomeComparavel(d) !== nomeComparavel(designer));
      if (c.etapa === 'produzindo' && !ficam) mudar(c, 'entrada', { frase: fraseDoSair(c) });
      else sairDosDesigners(c);
    },
    [designer, mudar, sairDosDesigners],
  );
  /** Reabrir (#567): o card entregue volta ao trabalho, na Entrada, com os designers no lugar (voltam às Demandas deles). */
  const reabrir = useCallback((c: CardDaProducao) => mudar(c, 'entrada'), [mudar]);
  /** Desfazer (#112): o card volta na hora para onde estava; o servidor faz a ação contrária (#402: no "+" que juntou,
      tira a pessoa do card). Recusado, o card fica como estava depois da mudança, e a tela diz o motivo. */
  const desfazer = (d: Desfazivel) => {
    setDesfazivel(null);
    setRecusa('');
    comIndo(d.antes.id, true);
    aplicarAgora.current(d.antes, true);
    (d.juntar ? mudarDesignerDaProducao(d.antes.producao ?? d.antes.id, d.juntar, false) : d.saiu ? mudarDesignerDaProducao(d.antes.producao ?? d.antes.id, d.saiu, true) : desfazerEtapaDaProducao(d.antes.id))
      .then(
        (r) => aplicarAgora.current(r.producao ?? d.antes, false),
        (e) => {
          aplicarAgora.current(d.depois, false);
          setRecusa(`Não desfez ${d.antes.claquete || 'a Produção'}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
          relerAgora.current();
        },
      )
      .finally(() => comIndo(d.antes.id, false));
  };
  /** Os botões do card: para onde ele vai adiante e a mudança a caminho. As voltas
      (#567) têm cada uma o seu botão: o Sair do card, no card em produção em que você está, e o Reabrir, no entregue;
      `voltas: false` as deixa de fora (o card do Hoje só entrega). O `fazer` da Entrada (as setas ← e →) muda a coluna. */
  const acoes = (c: CardDaProducao, { voltas = true }: { voltas?: boolean } = {}): Acoes => {
    const vai = indo.has(c.id);
    const voce = !!designer && c.designers.some((d) => nomeComparavel(d) === nomeComparavel(designer));
    return {
      para: BOTOES_DO_CARD[c.etapa].filter((e) => e !== 'entrada'),
      indo: vai,
      fazer: (etapa) => mudar(c, etapa),
      ...(voltas && c.etapa === 'produzindo' && voce ? { sairDoCard: () => sairDoCard(c) } : {}),
      ...(voltas && c.etapa === 'entregue' ? { reabrir: () => reabrir(c) } : {}),
    };
  };
  /** A caixinha do desfazer da última mudança, para a `CaixinhaDoDesfazer`. */
  const caixinha = desfazivel && { id: desfazivel.vez, texto: desfazivel.texto, desfazer: () => desfazer(desfazivel), fechar: () => setDesfazivel(null) };
  /** O card largado no quadro como vai ficar (a vaga de chegada abre onde ele fica). */
  const noArrasto = (c: CardDaProducao, etapa: ColunaDoBloco) => cardNaEtapa(c, etapa, { designer, arrasto: true });
  return { recusa, setRecusa, indo, comIndo, desfazivel, setDesfazivel, mudar, noArrasto, juntar, sairDoCard, reabrir, desfazer, acoes, caixinha };
}

export function Producoes({ topo, edicao = false, volta = null, filtros: filtrosDaChegada }: Props) {
  // #507: a tela que já estava lida nesta aba (a tela começa com ela); na volta da revisão, também como estava (as praças
  // abertas, a medida delas e a rolagem, sem a cascada da chegada)
  const [lembrada] = useState(() => telasLembradas.get(edicao) ?? null);
  const comoEstava = volta && lembrada;
  const [lidoDoServidor, setLido] = useState<TelaDeProducoes | null>(lembrada?.tela ?? null);
  // #297: o card apagado no card aberto sai na hora (dos blocos e das contagens), antes da releitura
  const apagadas = useApagadas();
  const lido = useMemo(() => lidoDoServidor && semOsApagados(lidoDoServidor, apagadas), [lidoDoServidor, apagadas]);
  const [erro, setErro] = useState('');
  const [hoje, setHoje] = useState(hojeEmSaoPaulo);
  // o Pedido avulso (#211): o rascunho aberto (do "+ pedido" de que bloco) e o salvo, com a caixinha do desfazer
  const [pedido, setPedido] = useState<{ origem: HTMLElement | null; praca: string; vez: number; lido?: RascunhoDoPedidoLido } | null>(null);
  const [pedidoSalvo, setPedidoSalvo] = useState<(PedidoSalvo & { vez: number; desfazendo?: boolean }) | null>(null);
  // o rascunho descartado (#289), com a caixinha do desfazer
  const [pedidoDescartado, setPedidoDescartado] = useState<(PedidoDescartado & { vez: number; desfazendo?: boolean }) | null>(null);
  // a Produção aberta (o card como estava ao abrir)
  const [aberta, setAberta] = useState<{ card: CardDaProducao; origem: HTMLElement | null; inicial: ProducaoLida | null } | null>(null);
  // as Produções da edição (#236): a pauta lida e a claquete aberta (o card aberto da Pauta, que lê a Produção dela)
  const [pauta, setPauta] = useState<PautaDaEdicao | null>(lembrada?.pauta ?? null);
  // a edição junta cards de várias praças: a escalada da pauta pode não estar entre as pessoas do quadro
  const pessoasDaEdicao = useMemo(() => juntarPessoas(pauta?.pessoas, lido?.pessoas), [pauta, lido]);
  const [naPauta, setNaPauta] = useState<ClaqueteNaTela | null>(null);
  const pautaAgora = useRef(pauta);
  pautaAgora.current = pauta;
  /** Abrir a Produção (#160): lida antes (até um instante), para o painel crescer do card já com a altura dele. */
  const abrirAProducao = useCallback((card: CardDaProducao, origem: HTMLElement) => {
    if (edicao) {
      const linha = pautaAgora.current?.linhas.find((l) => l.id === card.id);
      if (linha) setNaPauta({ linha, origem });
      return;
    }
    setAberta({ card, origem, inicial: lidaParaAbrir(card.id) });
  }, [edicao]);
  const algumAberto = !!aberta || !!naPauta;
  // a volta da tela do roteiro (#252, a regra do #228): o card aberto fica anunciado para a saída e, na volta, a
  // rolagem de antes e o card de novo (o da Produção, lido pelo id; na edição, a claquete na pauta lida)
  useFichaParaAVolta(aberta?.card.id ?? naPauta?.linha.id);
  // #507: a rolagem de dentro da tela (as praças, as colunas), guardada enquanto a pessoa rola; a volta refaz a de antes
  const rolagens = useRef<Rolagens>(comoEstava ? { ...comoEstava.rolagens } : {});
  const voltou = useRef(!volta?.ficha);
  // o quadro abre a coluna e o subgrupo do card de antes e rola até ele (uma vez só)
  const [revelar, setRevelar] = useState(volta?.ficha);
  useEffect(() => {
    if (voltou.current || !volta?.ficha || !lido || (edicao && !pauta)) return;
    voltou.current = true;
    const id = volta.ficha;
    // #507: o card da tela lembrada abre logo depois de a tela aparecer, sem esperar a leitura da Produção
    const daTela = lembrada && !edicao ? todosOsCards(lido).find((c) => c.id === id) : null;
    if (daTela) {
      // depois de a tela aparecer (o clique do voltar desenha tudo de uma vez, sem pintar no meio): o quadro primeiro
      requestAnimationFrame(() => setTimeout(() => setAberta((a) => a ?? { card: daTela, origem: document.querySelector<HTMLElement>(`.prod-card[data-producao="${CSS.escape(id)}"]`), inicial: lidaParaAbrir(id) })));
      return;
    }
    rolarQuandoCouber(volta.rolagem, () => {
      const origem = document.querySelector<HTMLElement>(`.prod-card[data-producao="${CSS.escape(id)}"]`);
      if (edicao) {
        const linha = pautaAgora.current?.linhas.find((l) => l.id === id);
        if (linha) setNaPauta({ linha, origem });
        return;
      }
      // o painel mostra o card da tela pelo id (cardAberto); o lido só o acha
      void lerProducaoAberta(id).then(
        (l) => l.card && setAberta({ card: l.card, origem, inicial: l }),
        () => {},
      );
    });
  }, [volta, edicao, pauta, lido, lembrada]);
  // o card que o aviso pede: a coluna dele monta antes de o card abrir
  const [daConversa, setDaConversa] = useState<string>();
  /* o aviso da conversa no topo (#246) leva ao card com a conversa aberta: a tela abre o card pedido (lido pelo id; o
     painel cresce do card, se ele está no quadro) assim que monta, e também quando o pedido chega com ela já aberta */
  useEffect(() => {
    let vivo = true;
    const abrirOPedido = () => {
      const id = conversaPedida();
      if (!id) return;
      setDaConversa(id);
      void lerProducaoAberta(id).then(
        (l) => {
          if (!vivo || !l.card) return;
          setNaPauta(null);
          setAberta({ card: l.card, origem: document.querySelector<HTMLElement>(`.prod-card[data-producao="${CSS.escape(id)}"]`), inicial: l });
        },
        () => {},
      );
    };
    abrirOPedido();
    window.addEventListener(EVENTO_DA_CONVERSA, abrirOPedido);
    return () => {
      vivo = false;
      window.removeEventListener(EVENTO_DA_CONVERSA, abrirOPedido);
    };
  }, []);
  // a ordem das praças no filtro da Dock: a que a pessoa arrumou arrastando os blocos (#159); sem ela, a da Configuração
  const [ordem] = useState<readonly string[]>(ordemDasPracas);
  // a busca no histórico (#161): com o termo, a lista dos achados fica no lugar dos blocos (e sai animando)
  const [busca, setBusca] = useBuscaDaTela();
  const buscaAtiva = !!busca.trim();
  // os filtros "sem designer" e "meus cards" (#217), lembrados por pessoa; valem na tela inteira
  const [filtros, setFiltros] = useState<FiltrosDasProducoes>(() => filtrosDaChegada ?? filtrosDasProducoes(edicao));
  useEffect(() => {
    if (filtrosDaChegada) void lembrarFiltrosDasProducoes(filtrosDaChegada, edicao);
  }, [filtrosDaChegada, edicao]);
  const mudarOsFiltros = (novos: FiltrosDasProducoes) => {
    setFiltros(novos);
    void lembrarFiltrosDasProducoes(novos, edicao);
  };
  const alternarFiltro = (qual: keyof FiltrosDasProducoes) => mudarOsFiltros({ ...filtros, [qual]: !filtros[qual] });
  // a visualização (#223, #239), lembrada por pessoa
  const [escolha, setEscolha] = useState<EscolhaDaVisao>(() => visaoDasProducoes(edicao));
  const kanban = escolha.visualizacao === 'kanban';
  const escolherOLayout = (visualizacao: Visualizacao) => {
    if (visualizacao === escolha.visualizacao) return;
    const nova = { ...escolha, visualizacao };
    setEscolha(nova);
    void lembrarVisaoDasProducoes(nova, edicao);
  };
  // a busca (#161, #350): o termo que vale (quando a pessoa para de digitar) e as achadas no histórico do servidor; na
  // edição (#236), nas claquetes lidas, sem o servidor
  const naBusca = useBuscaNoHistorico(busca, !!edicao);
  const buscando = !!naBusca.termo;
  /* #520: o quadro das Produções: a opção das colunas, o subgrupo, a ordem
     dos conjuntos e as etapas automáticas, e a ordem livre dos cards, por pessoa (a edição, nas chaves dela); as praças desligadas no controle do
     topo (#607, também por pessoa); o tom das etiquetas, para a pílula do card */
  const [quadroEscolhido, setQuadro] = useState<EscolhaDoQuadro>(() => quadroLembrado(edicao));
  const [ordemDosCards, setOrdemDosCards] = useState<OrdemDosCards>(() => ordemDosCardsLembrada(edicao));
  const [pracasDesligadas, setPracasDesligadas] = useState<ReadonlySet<string>>(() => new Set(pracasDesligadasLembradas(edicao)));
  // #607: as praças desligadas no filtro valem na hora e o servidor guarda, por pessoa
  const mudarPracasDesligadas = (novas: ReadonlySet<string>) => {
    setPracasDesligadas(novas);
    void lembrarPracasDesligadas([...novas], edicao);
  };
  // as colunas do quadro recolhidas ou abertas (a Entregue, sobretudo) vêm como a pessoa as deixou e o servidor guarda
  const [colunasRecolhidas, setColunasRecolhidas] = useState<ColunasRecolhidas>(() => colunasRecolhidasLembradas(edicao));
  const mudarColunasRecolhidas = (novas: ColunasRecolhidas) => {
    setColunasRecolhidas(novas);
    void lembrarColunasRecolhidas(novas, edicao);
  };
  const tomDe = useTomDasEtiquetas(!edicao);
  const mudarOQuadro = (e: EscolhaDoQuadro, guardar = true) => {
    setQuadro(e);
    if (guardar) void lembrarOQuadro(e, edicao);
  };
  const reler = useRef<() => unknown>(() => {});
  // #411: as mudanças feitas na hora (o Produzir, o Entregar, as setas, o desfazer) vão por cima da releitura que não
  // as traz ainda; sem isso, o card piscava de volta à coluna velha e perdia o foco
  const mudancasNaHora = useRef(criarMudancasNaHora<CardDaProducao>());
  useEffect(() => {
    let vivo = true;
    const ler = (primeira: boolean) => {
      const vez = mudancasNaHora.current.comecarLeitura();
      return (edicao ? lerAsDaEdicao().then((d) => (vivo && setPauta(d.pauta), d.tela)) : lerProducoesPorPraca()).then(
        (d) => {
          if (!vivo) return;
          const porCima = mudancasNaHora.current.porCima(vez);
          if (!porCima) return;
          // #507: só o que mudou: a leitura igual à tela não redesenha nada
          const nova = porCima.reduce((t, c) => comOCard(t, c), d);
          setLido((t) => (mesmaTela(t, nova) ? t : comOsQueNaoMudaram(t, nova)));
          setErro('');
          setHoje(hojeEmSaoPaulo());
        },
        // na releitura, o erro não apaga os blocos que já estão à vista
        (e) => vivo && primeira && setErro(e instanceof Error ? e.message : 'Não deu para ler as produções.'),
      );
    };
    // #507: com a tela lembrada à vista, a primeira leitura também é em segundo plano (o erro não apaga a tela)
    void ler(!lembrada);
    reler.current = () => ler(false);
    // como a agenda: a cada minuto com a aba à vista, e de novo quando a aba volta à vista ou ganha o foco
    const deNovo = () => {
      if (document.visibilityState === 'visible') void ler(false);
    };
    const t = setInterval(deNovo, LER_ANDAMENTO_MS);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [edicao]);

  // #297: o desfazer do apagar (ou o apagar recusado) relê a tela
  useRelerQuandoMudar(useCallback(() => reler.current(), []), { aoVoltar: true, aoFocar: true });
  const designer = lido?.voce.designer ?? null;
  // na edição (#236): o editor ligado à pessoa (o "meus cards" e o seu card) e quem muda o estado da edição
  const editor = edicao ? (pauta?.editor ?? null) : null;
  const mexe = edicao ? armazenamento.tipo === 'servidor' && pode('editar') : !!designer;
  const voce = useMemo(() => (edicao ? editor && { nome: editor, papel: 'editor' as const } : designer && { nome: designer, papel: 'designer' as const }), [edicao, editor, designer]);
  /** Pegar, voltar ou entregar (a peça única, `useEtapaDoCard`); nas Produções da edição (#236), o estado da edição. */
  const etapa = useEtapaDoCard({
    designer,
    aplicar: (c, aCaminho) => {
      mudancasNaHora.current.mudou(c, aCaminho);
      setLido((t) => t && comOCard(t, c));
    },
    reler: () => reler.current(),
  });
  const { recusa, setRecusa, comIndo, setDesfazivel } = etapa;
  const mudar = (c: CardDaProducao, para: ColunaDoBloco) => (edicao ? mudarAEdicao(c, para) : etapa.mudar(c, para));
  /** O estado da edição da claquete (#236), pelo card da tela: o mesmo do "Entregar" e do estado do cabeçalho do card aberto
      (a rota do #233). Muda na hora, com a caixinha do desfazer; recusado, volta atrás e diz o motivo. Depois, a pauta é
      relida (o card aberto e a Pauta dizem o mesmo). */
  function mudarAEdicao(c: CardDaProducao, etapa: ColunaDoBloco, desfazendo?: Desfazivel) {
    const linha = pautaAgora.current?.linhas.find((l) => l.id === c.id);
    if (!linha || !c.producao) return;
    const naHora: CardDaProducao = { ...c, etapa };
    setRecusa('');
    setDesfazivel(null);
    comIndo(c.id, true);
    // #411: a mesma conta das mudanças na hora (a releitura não traz o card de volta)
    mudancasNaHora.current.mudou(naHora, true);
    setLido((t) => t && comOCard(t, naHora));
    mudarEdicaoDaClaquete(c.producao, linha.dia, linha.texto, EDICAO_DA_COLUNA[etapa])
      .then(
        () => {
          mudancasNaHora.current.mudou(naHora, false);
          if (!desfazendo) setDesfazivel({ antes: c, depois: naHora, texto: fraseDaMudanca(c, etapa), vez: Date.now() });
          reler.current();
        },
        (e) => {
          mudancasNaHora.current.mudou(c, false);
          setLido((t) => t && comOCard(t, c));
          setRecusa(`${desfazendo ? 'Não desfez' : 'Não mudou'} ${c.claquete || 'a claquete'}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
          reler.current();
        },
      )
      .finally(() => comIndo(c.id, false));
  }
  const desfazer = (d: Desfazivel) => (edicao ? mudarAEdicao(d.depois, d.antes.etapa, d) : etapa.desfazer(d));
  /* O Pedido avulso (#211): quem pede arte (na praça do bloco, quando ele é de uma praça) abre o rascunho no card aberto.
     Salvo, o card (o novo ou o juntado) entra na tela na hora e a caixinha oferece desfazer; a tela é relida. */
  const pedeArte = armazenamento.tipo === 'servidor' && pode('pedir-arte');
  const pedir = pedeArte ? (praca: string, el: HTMLElement) => setPedido({ origem: el, praca, vez: Date.now() }) : undefined;
  // #289: o pedido em criação que estava aberto quando a pessoa saiu (outra tela, recarregar) reabre ao voltar, igual
  useEffect(() => {
    if (!pedeArte) return;
    let vivo = true;
    lerORascunhoDoPedido().then(
      (l) => vivo && l.rascunho?.aberto && setPedido((x) => x ?? { origem: null, praca: l.rascunho!.praca, vez: Date.now(), lido: l }),
      () => {},
    );
    return () => {
      vivo = false;
    };
  }, [pedeArte]);
  const descartouOPedido = useCallback((d: PedidoDescartado) => setPedidoDescartado({ ...d, vez: Date.now() }), []);
  /** O desfazer do descarte (#289): o rascunho volta, com os anexos, e o pedido reabre igual. */
  const desfazerODescarte = (d: PedidoDescartado & { vez: number }) => {
    setPedidoDescartado({ ...d, desfazendo: true });
    guardarORascunhoDoPedido({ ...d.rascunho, aberto: true }, { voltar: d.anexos })
      .then(
        () => setPedido({ origem: null, praca: d.rascunho.praca, vez: Date.now() }),
        (e) => setRecusa(`Não desfez o descarte: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`),
      )
      .finally(() => setPedidoDescartado(null));
  };
  // (o rascunho salvo se fecha pelo card aberto, voltando ao botão; quem fecha é o `fechar` dele)
  const salvouOPedido = useCallback((s: PedidoSalvo) => {
    setRecusa(s.resposta.aviso ?? '');
    if (s.resposta.producao && !edicao) setLido((t) => t && comOCard(t, s.resposta.producao!));
    setPedidoSalvo({ ...s, vez: Date.now() });
    reler.current();
  }, [edicao]);
  const desfazerOPedidoSalvo = (s: PedidoSalvo & { vez: number }) => {
    setPedidoSalvo({ ...s, desfazendo: true });
    desfazerOPedido(s.resposta.pedido)
      .then(
        (r) => {
          setRecusa(r.aviso ?? '');
          if (r.producao && !edicao) setLido((t) => t && comOCard(t, r.producao!));
        },
        (e) => setRecusa(`Não desfez o pedido: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`),
      )
      .finally(() => {
        setPedidoSalvo(null);
        reler.current();
      });
  };
  /** As ações do card. */
  const acoes = (c: CardDaProducao): Acoes | null => {
    if (!mexe) return null;
    // #395: pegar, voltar e entregar são de quem atribui arte na praça e do designer do card (o servidor confere)
    if (!edicao && !pode('producoes', c.praca) && !podeMexerNaArte({ podeAtribuir: false, voce: designer, designers: c.designers })) return null;
    const a = etapa.acoes(c);
    // #402: o "+", que pega ou entra junto; nas Produções da edição, sem ele, os botões da etapa no card
    const mais = edicao ? null : maisDoCard({ etapa: c.etapa, designers: c.designers, voce: designer, mexe: true });
    const comVoce = !edicao && !!designer && c.designers.some((d) => nomeComparavel(d) === nomeComparavel(designer));
    // a edição volta para a Entrada pela etapa (não há designers de quem sair, #567)
    const daEdicao = edicao ? { para: BOTOES_DO_CARD[c.etapa], sairDoCard: undefined, reabrir: undefined } : {};
    return { ...a, ...daEdicao, fazer: (para) => mudar(c, para), botoes: edicao, mais, juntar: () => etapa.juntar(c), ...(comVoce ? { sair: () => etapa.sairDoCard(c) } : {}) };
  };
  /** #520: por que a pessoa não muda a etapa deste card pelo arrasto do quadro (null: muda). */
  const recusaDeMudar = (c: CardDaProducao): string | null => {
    if (!edicao && !designer) return lido?.voce.porQue ?? 'Para mudar a etapa, o seu e-mail precisa estar no seu cadastro de designer.';
    const a = acoes(c);
    if (!a) return 'Você não muda a etapa dos cards desta praça.';
    return a.indo ? 'O card ainda está mudando: espere um instante.' : null;
  };
  // o Juntar pelo arrasto (#608): a mesma permissão do Juntar do card aberto
  const [juntando, setJuntando] = useState<{ sai: CardDaProducao; fica: CardDaProducao } | null>(null);
  const podeJuntar = (c: CardDaProducao) => armazenamento.tipo === 'servidor' && pode('producoes', c.praca);
  // o mesmo elemento enquanto nada do card muda: o React não redesenha os cards a cada passo do arrasto ou letra da busca.
  // O `de` tem tudo o que o card lê de fora dele (o prazo que venceu, a cor que a pessoa trocou, a permissão); os botões
  // leem as ações de agora
  const acoesAgora = useRef(acoes);
  acoesAgora.current = acoes;
  const coresDasPessoas = (lido?.pessoas ?? []).map((p) => corDe(p.email)).join();
  const cardsDesenhados = useRef(new Map<string, { de: unknown[]; card: ReactNode }>());
  /** O card do quadro (#520): o card leve, com as ações (na edição, com os botões da etapa: o card aberto dela não tem o Produzir). */
  const cardDoQuadro = (c: CardDaProducao, o: { sigla: boolean; densidade: 'card' | 'linha'; etapa?: boolean }) => {
    const a = acoes(c);
    const de = [c, hoje, atrasou(c), abrirAProducao, pracasRegistradas(), coresDasPessoas, pode('producoes', c.praca), podeDefinirPrazo(c), o.sigla, o.densidade, o.etapa, tomDe, !!a, a?.indo, a?.mais, !!a?.sair, !!a?.sairDoCard, !!a?.reabrir];
    const chave = `${c.id}|${o.densidade}|${o.sigla}`;
    const antes = cardsDesenhados.current.get(chave);
    if (antes && antes.de.every((x, i) => x === de[i])) return antes.card;
    const agora = () => acoesAgora.current(c);
    const daVez = a && {
      ...a,
      fazer: (para: ColunaDoBloco) => agora()?.fazer(para),
      juntar: () => agora()?.juntar?.(),
      ...(a.sair && { sair: () => agora()?.sair?.() }),
      ...(a.sairDoCard && { sairDoCard: () => agora()?.sairDoCard?.() }),
      ...(a.reabrir && { reabrir: () => agora()?.reabrir?.() }),
    };
    const card = <CardDaTela como="div" c={c} hoje={hoje} acoes={daVez} abrir={(el) => abrirAProducao(c, el)} forma={{ forma: 'leve', sigla: o.sigla, densidade: o.densidade, etapa: o.etapa, tomDe }} />;
    cardsDesenhados.current.set(chave, { de, card });
    return card;
  };
  /** A ordem livre dos cards (#520): vale na hora; o servidor guarda só os cards que ainda estão no quadro. */
  const mudarAOrdemDosCards = (o: OrdemDosCards) => {
    setOrdemDosCards(o);
    void lembrarAOrdemDosCards(podarAOrdemDosCards(o, new Set(lido ? todosOsCards(lido).map((c) => c.id) : [])), edicao);
  };
  const filmes = pracasRegistradas().find((x) => x.filmes)?.sigla ?? null;
  // #350: na busca, a tela só com os cards que batem (e as entregues antigas que o servidor achou), antes dos filtros
  const lidoNaBusca = lido && buscando ? telaNaBusca(lido, (c) => bateNoCardDaTela(c, naBusca.termo), naBusca.achadas) : lido;
  // os filtros "sem designer" e "meus cards" (#217); o número de cada um conta o que ele mostra
  // na edição (#236), só o "meus cards": as claquetes do próprio editor na pauta
  const filtrada = lidoNaBusca && (edicao ? soAsMinhas(lidoNaBusca, filtros.meus ? editor : null) : soComOsFiltros(lidoNaBusca, filtros, designer));
  // o filtro das prioridades (#285), o mesmo da Agenda da fila: a pílula "prioridades N" conta as de prioridade do que
  // os outros filtros deixaram; ligado, só elas, de estalo (sem vaga nem deslize: a troca remonta os blocos, pela `key`).
  // Não fica lembrado; sem prioridade à vista, continua ligado, com o aviso (#317)
  // o editor sem nenhuma praça no cadastro não vê claquete nenhuma: a tela diz o que falta, no lugar do quadro vazio
  const semPraca = edicao && !pode('pauta') && minhasPracasNoPapel()?.length === 0 && !!lido && !todosOsCards(lido).length;
  const nPrioridades = filtrada ? contaDasPrioridades(filtrada) : 0;
  const prioridades = useFiltroDasPrioridades();
  const doFiltro = prioridades.ligado ? 'prioridades' : 'todos';
  const vista = filtrada && soAsPrioridadesDaTela(filtrada, prioridades.ligado);
  // #317: os filtros ligados que escondem todas as Produções (os que valem de fato: na edição, só o "meus cards"; ele,
  // só com a pessoa ligada). No lugar das praças abertas, o aviso com o desligar: um toque desliga todos os ligados
  // #521: as praças desligadas na Dock também filtram (e contam para o aviso)
  const vistaNasPracas = vista && pracasDesligadas.size ? { ...vista, blocos: vista.blocos.filter((b) => !pracasDesligadas.has(b.praca)) } : vista;
  const escondem = vistaNasPracas && filtrosQueEscondemTudo(vistaNasPracas, { semDesigner: !edicao && filtros.semDesigner, meus: filtros.meus && !!(edicao ? editor : designer), prioridades: prioridades.ligado, pracas: pracasDesligadas.size > 0 });
  const desligarOsFiltros = () => {
    prioridades.desligar();
    if (pracasDesligadas.size) mudarPracasDesligadas(new Set());
    if (filtros.meus || (!edicao && filtros.semDesigner)) mudarOsFiltros({ semDesigner: edicao ? filtros.semDesigner : false, meus: false });
  };
  const avisoDosFiltros = escondem && <NadaNoFiltro className="prod-nada-no-filtro" frase={fraseDoFiltroQueEsconde(escondem)} varios={Object.values(escondem).filter(Boolean).length > 1} desligar={desligarOsFiltros} />;
  const contas = lidoNaBusca && (edicao ? { semDesigner: 0, meus: contaDasMinhas(lidoNaBusca, editor) } : contasDosFiltros(lidoNaBusca, designer));
  const pagina = useRef<HTMLElement>(null);
  // #507: a rolagem de dentro da tela, guardada para a volta
  useEffect(() => (pagina.current ? guardarRolagens(pagina.current, rolagens.current) : undefined), []);
  // #507: a tela lembrada e, na volta, a rolagem de antes (a da página e a de dentro),
  // refeita antes de a tela aparecer
  useEffect(() => {
    if (lidoDoServidor) telasLembradas.set(edicao, { tela: lidoDoServidor, pauta, rolagens: rolagens.current });
  }, [edicao, lidoDoServidor, pauta]);
  const rolou = useRef(!comoEstava);
  useLayoutEffect(() => {
    if (rolou.current || !lido || (edicao && !pauta)) return;
    rolou.current = true;
    window.scrollTo(0, volta?.rolagem ?? 0);
    // o quadro acaba de abrir as colunas (a altura da página cresce depois): rola de novo assim que a página couber
    if (volta?.rolagem) rolarQuandoCouber(volta.rolagem);
    if (pagina.current) refazerRolagens(pagina.current, rolagens.current);
  });
  const nNaBusca = buscando && vista ? todosOsCards(vista).length : 0;
  // S7 (auditoria, 12/12/2026): a busca que não achou nada fica no lugar do quadro, com o NadaNaBusca
  const nadaNaBusca = buscando && !nNaBusca && !naBusca.erro;
  const topoDaBusca = buscaAtiva && !(nadaNaBusca && !naBusca.buscando);
  // #223, #239: trocar a visualização leva cada card do lugar de antes para o novo (o que não estava à
  // vista chega subindo); com o movimento reduzido, nada anima
  useDeslize(pagina, '.prod-card[data-producao]', 'data-producao', escolha.visualizacao, { maximo: Infinity, esmaecer: false });
  // #285: a troca do filtro das prioridades é de estalo: o quadro remonta (a `key`) e o deslize dos cards que ficaram
  // não entra (depois dos deslizes acima, que já começaram neste quadro)
  const filtroAntes = useRef(doFiltro);
  useLayoutEffect(() => {
    if (filtroAntes.current === doFiltro) return;
    filtroAntes.current = doFiltro;
    for (const e of pagina.current?.querySelectorAll<HTMLElement>('.prod-card') ?? []) for (const a of e.getAnimations()) a.cancel();
  });
  // a Produção aberta acompanha a tela (a mudança e a releitura); a que saiu da tela fica como estava
  const cardAberto = aberta && (lido?.blocos.flatMap((b) => COLUNAS_DO_BLOCO.flatMap((k) => b.colunas[k])).find((c) => c.id === aberta.card.id) ?? aberta.card);
  // o card aberto volta para o card da tela (#160): o que mudou de coluna é outro elemento, achado de novo
  useLayoutEffect(() => {
    if (!aberta || aberta.origem?.isConnected) return;
    const el = document.querySelector<HTMLElement>(`.prod-card[data-producao="${CSS.escape(aberta.card.id)}"]`);
    if (el) setAberta((a) => a && { ...a, origem: el });
  });
  // o foco volta para o card que abriu (o CardAberto devolve)
  const fecharAberta = useCallback(() => setAberta(null), []);
  const fecharNaPauta = useCallback(() => setNaPauta(null), []);
  // o card aberto da edição volta para o card da tela, também o que mudou de coluna (outro elemento)
  useLayoutEffect(() => {
    if (!naPauta || naPauta.origem?.isConnected) return;
    const el = document.querySelector<HTMLElement>(`.prod-card[data-producao="${CSS.escape(naPauta.linha.id)}"]`);
    if (el) setNaPauta((a) => a && { ...a, origem: el });
  });
  const relerAPauta = useCallback(() => reler.current(), []);
  /** O card mudado no card aberto (#160): a tela mostra na hora. */
  const mudouNoCard = useCallback((c: CardDaProducao) => setLido((t) => t && comOCard(t, c)), []);
  // o prazo no card (#222): muda na hora, com a caixinha do desfazer
  const prazo = useDefinirPrazo(mudouNoCard);
  // com a busca aberta, o Esc fora do campo também limpa (o do campo já limpa, e o da Produção aberta só fecha ela)
  useEffect(() => {
    if (!buscaAtiva || algumAberto) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && !emCampo(e) && setBusca('');
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [buscaAtiva, algumAberto]);
  return (
    <VoceNasProducoes.Provider value={voce || null}>
      {/* a cor das bolinhas: os designers da tela; na edição (#402), as pessoas da pauta (os editores com o e-mail) */}
      <PessoasNasProducoes.Provider value={(edicao ? pessoasDaEdicao : lido?.pessoas) ?? SEM_PESSOAS}>
      <EdicaoNasProducoes.Provider value={edicao}>
      <PrazoNaTela.Provider value={prazo.definir}>
    <div className="pagina producoes">
      {topo}
      <main ref={pagina} className="prod-pagina">
        <div className="prod-cabeca so-leitor">
          <div className="prod-titulo">
            {/* #520: o título fica só para o leitor de tela */}
            <TituloDaPagina className="prod-titulo-leitor">Produções</TituloDaPagina>
          </div>
          {lido && (
            <span className="prod-ferramentas">
              <BuscaDaTela valor={busca} mudar={setBusca} ativa={!algumAberto} dica="Buscar claquete, atração ou pessoa" rotulo="Buscar nas produções" />
            </span>
          )}
        </div>
        {erro ? (
          <p className="prod-falha" role="alert">
            {erro}
          </p>
        ) : !lido ? (
          <p className="prod-lendo">Lendo as produções…</p>
        ) : (
          <>
            {/* #266: o aviso de como pegar um card só para quem pega card (as Produções); a Produtora da edição não */}
            {!edicao && !designer && lido.voce.porQue && pode('producoes') && (
              <p className="prod-sem-ligacao" role="note">
                {comLinkDaConfiguracao(lido.voce.porQue)}
              </p>
            )}
            {(recusa || prazo.recusa) && (
              <p className="prod-recusa" role="alert">
                <span>{recusa || prazo.recusa}</span>
                <button
                  type="button"
                  className="botao-texto"
                  onClick={() => {
                    setRecusa('');
                    prazo.limparRecusa();
                  }}
                >
                  Fechar
                </button>
              </p>
            )}
            {/* #350: a busca filtra a visualização escolhida; em cima, o que achou (o topo dos achados), sem trocar a tela */}
            {/* S10: o topo dos achados abre a vaga dele, e o quadro desce junto. S7: a busca sem nada mostra o
                NadaNaBusca no lugar do quadro, sem o topo (que volta enquanto a próxima busca corre) */}
            <Vagas itens={topoDaBusca ? ['busca'] : []} chave={(k) => k}>
              {() => (
                <div className={`prod-na-busca${naBusca.buscando ? ' buscando' : ''}`} aria-busy={naBusca.buscando}>
                  <TopoDosAchados
                    titulo={
                      naBusca.erro ? (
                        <span className="prod-busca-falha">{naBusca.erro}</span>
                      ) : !buscando || (nadaNaBusca && naBusca.buscando) ? (
                        'Buscando…'
                      ) : nNaBusca ? (
                        <>
                          {plural(nNaBusca, 'produção', 'produções')} com <q>{naBusca.termo}</q>
                        </>
                      ) : (
                        <>
                          Nada com <q>{naBusca.termo}</q>
                        </>
                      )
                    }
                    dica={edicao ? 'nas claquetes da pauta destes dias · Esc limpa' : 'também as entregues há mais tempo · Esc limpa'}
                    depois={
                      naBusca.mais && (
                        <button type="button" className="botao-texto prod-busca-mais" disabled={naBusca.buscando} onClick={naBusca.maisUma}>
                          {naBusca.buscando ? 'Buscando…' : `mais ${naBusca.total - naBusca.achadas.length} antigas`}
                        </button>
                      )
                    }
                  />
                </div>
              )}
            </Vagas>
            {semPraca && (
              <Vazio className="prod-sem-praca">Você ainda não tem praça no cadastro, por isso nenhuma claquete aparece. Peça a um administrador para pôr a sua em Configuração · Pessoas.</Vazio>
            )}
            {!semPraca && vista && vistaNasPracas && contas && (
              <DockDasProducoes
                layout={{ opcoes: OPCOES_DA_VISUALIZACAO, escolhida: escolha.visualizacao, escolher: escolherOLayout }}
                filtros={[
                  ...(edicao ? [] : [{ id: 'semDesigner', nome: 'sem designer', icone: 'pessoas' as const, n: contas.semDesigner, ligado: filtros.semDesigner, alternar: () => alternarFiltro('semDesigner') }]),
                  ...((edicao ? editor : designer) ? [{ id: 'meus', nome: 'meus cards', icone: 'estrela' as const, n: contas.meus, ligado: filtros.meus, alternar: () => alternarFiltro('meus') }] : []),
                  { id: 'prioridades', nome: 'prioridades', icone: 'sirene', n: nPrioridades, ligado: prioridades.ligado, alternar: prioridades.alternar },
                ]}
                pracas={{
                  opcoes: naOrdem(vista.blocos, ordem).map((b) => {
                    // #560: as letras do selo (as do card) ou, com a escolha da Configuração, o ícone dele
                    const { letras, icone } = pracaNoFiltro(b.praca);
                    return { id: b.praca, letras, nome: b.nome, n: COLUNAS_DO_BLOCO.reduce((n, k) => n + b.colunas[k].length, 0), ligada: !pracasDesligadas.has(b.praca), ...(icone ? { icone: iconeDoSelo(icone) } : {}) };
                  }),
                  alternar: (praca) =>
                    mudarPracasDesligadas(pracasDesligadas.has(praca) ? new Set([...pracasDesligadas].filter((x) => x !== praca)) : new Set([...pracasDesligadas, praca])),
                }}
              >
                <QuadroDasProducoes
                  key={doFiltro}
                  blocos={vistaNasPracas.blocos}
                  filmes={filmes}
                  hoje={hoje}
                  escolha={quadroEscolhido}
                  mudarEscolha={mudarOQuadro}
                  ordem={ordemDosCards}
                  mudarOrdem={mudarAOrdemDosCards}
                  colunas={colunasRecolhidas}
                  mudarColunas={mudarColunasRecolhidas}
                  linhas={!kanban}
                  card={cardDoQuadro}
                  recusaDeMudar={recusaDeMudar}
                  mudar={(c, para) => (edicao ? mudarAEdicao(c, para) : etapa.mudar(c, para, { arrasto: true }))}
                  naEtapa={edicao ? (c, para) => ({ ...c, etapa: para }) : etapa.noArrasto}
                  edicao={edicao}
                  abrir={abrirAProducao}
                  juntar={edicao ? undefined : { pode: podeJuntar, abrir: (sai, fica) => setJuntando({ sai, fica }) }}
                  pedir={pedir}
                  aviso={(nadaNaBusca && <NadaNaBusca termo={naBusca.termo} onde={edicao ? 'nas claquetes da pauta destes dias' : 'nem nas entregues há mais tempo'} className="prod-nada-na-busca" />) || avisoDosFiltros || undefined}
                  busca={naBusca.termo}
                  revelar={revelar}
                  cardAberto={aberta?.card.id ?? naPauta?.linha.id ?? daConversa}
                  aoRevelar={() => setRevelar(undefined)}
                />
              </DockDasProducoes>
            )}
            {cardAberto && aberta && (
              <ProducaoAberta
                producao={cardAberto.id}
                card={cardAberto}
                origem={aberta.origem}
                inicial={aberta.inicial}
                hoje={hoje}
                voce={designer}
                recusa={recusa}
                etapa={<BotoesDaEtapa acoes={acoes(cardAberto)} />}
                mudou={mudouNoCard}
                fechar={fecharAberta}
              />
            )}
            {naPauta && pauta && <ClaqueteAberta aberta={naPauta} linhas={pauta.linhas} hoje={hoje} voce={editor} fechar={fecharNaPauta} reler={relerAPauta} />}
            {juntando && <JanelaDoJuntar sai={juntando.sai} fica={juntando.fica} fechar={() => setJuntando(null)} />}
            {pedido && <PedidoAvulso key={pedido.vez} origem={pedido.origem} praca={pedido.praca} lido={pedido.lido} salvou={salvouOPedido} descartou={descartouOPedido} fechar={() => setPedido((x) => (x?.vez === pedido.vez ? null : x))} />}
            <CaixinhaDoDesfazer caixinha={prazo.desfazivel ?? (pedidoDescartado && { id: pedidoDescartado.vez, texto: <>Descartou o pedido{pedidoDescartado.rascunho.claquete ? <> <b className="mono">{pedidoDescartado.rascunho.claquete}</b></> : null}</>, desfazer: () => desfazerODescarte(pedidoDescartado), fechar: () => setPedidoDescartado(null), ocupado: !!pedidoDescartado.desfazendo }) ?? (pedidoSalvo && { id: pedidoSalvo.vez, texto: <>{pedidoSalvo.acao === 'juntar' ? 'Juntou' : 'Criou o card'} <b className="mono">{pedidoSalvo.claquete}</b>: {pedidoSalvo.resposta.frase}</>, desfazer: () => desfazerOPedidoSalvo(pedidoSalvo), fechar: () => setPedidoSalvo(null), ocupado: !!pedidoSalvo.desfazendo }) ?? (etapa.desfazivel && { id: etapa.desfazivel.vez, texto: etapa.desfazivel.texto, desfazer: () => desfazer(etapa.desfazivel!), fechar: () => setDesfazivel(null) })} />
          </>
        )}
      </main>
    </div>
      </PrazoNaTela.Provider>
      </EdicaoNasProducoes.Provider>
      </PessoasNasProducoes.Provider>
    </VoceNasProducoes.Provider>
  );
}
