import { artesNaClaquete } from '../modelo/pauta';
import { contaDasArtes } from '../modelo/alteracoes';
import { createContext, Fragment, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as PointerDoReact, type ReactNode } from 'react';
import { apelidoDaProducao, useApelidos } from '../dados/apelidos';
import { lembrarAOrdemDosCards, lembrarOQuadro, ordemDosCardsLembrada, quadroLembrado } from '../dados/armazenamento';
import { TituloDaPagina } from './TituloDaPagina';
import { useMedia } from './useMedia';
import { podarAOrdemDosCards, type ColunasRecolhidas, type EscolhaDoQuadro, type OrdemDosCards } from '../modelo/quadroDasProducoes';
import { JanelaDoJuntar } from './EntreCards';
import { QuadroDasProducoes } from './QuadroDasProducoes';
import { blocosRecolhidos, filtrosDasProducoes, lembrarFiltrosDasProducoes, lembrarVisaoDasProducoes, visaoDasProducoes, lerProducaoAberta, type ProducaoAberta as ProducaoLida, desfazerEtapaDaProducao, lembrarOrdemDasPracas, lembrarRecolhidos, diasLembrados, lembrarOsDias, tamanhosDasPracas, lembrarOsTamanhos, pracasDesligadasLembradas, lembrarPracasDesligadas, colunasRecolhidasLembradas, lembrarColunasRecolhidas, lerProducoesPorPraca, mudarEtapaDaProducao, mudarDesignerDaProducao, ordemDasPracas, armazenamento, lerPautaDaEdicao, minhasPracasNoPapel, mudarEdicaoDaClaquete, pode, desfazerOPedido, lerORascunhoDoPedido, guardarORascunhoDoPedido, type RascunhoDoPedidoLido } from '../dados/armazenamento';
import { podeMexerNaArte } from '../modelo/papeis';
import { EDICAO_DA_COLUNA, contaDasMinhas, semanasDaEdicao, soAsMinhas, telaDaEdicao } from '../modelo/producoesDaEdicao';
import { pracaNoFiltro, pracasRegistradas } from '../modelo/pracas';
import type { LinhaDaPauta } from '../modelo/pauta';
import type { EscalaNaPauta } from '../modelo/escalaNaPauta';
import { ClaqueteAberta, versoesDaClaqueteNaPauta, type ClaqueteNaTela } from './pecasDaPauta';
import { ARRASTA_PARA, BOTOES_DO_CARD, COLUNAS_DO_BLOCO, NOME_DO_TAMANHO, PRACAS_ABERTAS_NO_CELULAR, ROTULO_DA_COLUNA, TAMANHOS_DE_INICIO, larguraDasColunas, larguraDaPraca, girarNaPraca, tamanhosDaPraca, proximoTamanho, abertasComOsMeus, abertasNoComeco, quantasCabem, pracasComAsVaziasAbertas, tamanhosComAsVaziasAbertas, abrirAPraca, blocoDoCard, blocoVazio, cardNaEtapa, comOCard, semOsApagados, siglaDoBloco, diasDaColuna, diaRecolhido, lembrarODia, SECAO_EM_APROVACAO, naFrente, naOrdem, naOrdemDaPilha, ordemComAsAbertas, type CardDaProducao, type BlocoDaPraca, type MedidasDaArea, type ColunaDoBloco, type TamanhoDoCard, type TamanhosDasColunas, type TamanhosDasPracas, type TelaDeProducoes } from '../modelo/producoesPorPraca';
import { contaAsProntas, oQueFaltava, textoDoQueFaltava } from '../modelo/alteracoes';
import { criarMudancasNaHora } from '../modelo/mudancasNaHora';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { contaDasPrioridades, contasDosFiltros, filtrosQueEscondemTudo, fraseDoFiltroQueEsconde, soAsPrioridadesDaTela, soComOsFiltros, type FiltrosDasProducoes } from '../modelo/filmesEVts';
import { blocosDosGrupos, cargaDosCards, comQuem, gruposPorAtracao, gruposPorDesigner, gruposPorPraca, todosOsCards, type Agrupamento, type EscolhaDaVisao, type Visualizacao } from '../modelo/visoesDasProducoes';
import { categoriaDaAtracao } from '../modelo/vocabularios';
import { CargaNaBarra, GruposDasProducoes } from './GruposDasProducoes';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { useTabDaPilha } from './tabDaPilha';
import { Vagas } from './vagas';
import { LER_ANDAMENTO_MS } from './fila';
import { Icone } from './icones';
import { SeloDaPraca, iconeDoSelo } from './SeloDaPraca';
import { useFiltroDasPrioridades } from './topoDaAgenda';
import { BolinhaDeEstado, BotaoDeIncluir, BotaoQueSeExpande, Conta, DivisoriaRecolhivel, NadaNaBusca, NadaNoFiltro, PilulaDeFiltro, tracoDe, Vazio } from './pecas';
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
import { ehCardDeFilme, naColunaDosFilmes, tituloDoFilmeNoCard } from '../modelo/filmeNoCard';
import { Riscado } from './Riscado';
import { artesAVista, bolinhasDosDesigners, destinoPelaSeta, maisDoCard, secaoDaColuna } from '../modelo/cardDasProducoes';
import { EM_APROVACAO } from '../modelo/etiquetas';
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
import { useDeslize, useReordenar, useRolagemDosBlocos, useTrocaDeTamanho } from './movimentoDasProducoes';
import { plural } from './util';
import { ehAClaquete, NomeDaClaquete, SeloDaVersao, versoesDoCard } from './Apelido';
import { ArteDaProducao, ListaDasArtes } from './ArteDaProducao';
import { BolinhasDaArte } from './BolinhasDaArte';
import { nomeESeloNaTela } from '../modelo/versoesDoRoteiro';
import './producoes.css';
import { CASCATA_MS } from './cena';
import { TextoDaBolinha } from './TextoDaBolinha';

/* A tela de produções (#109), na área Designer, ao lado da Agenda: um bloco por praça (na ordem das praças
   da Configuração), cada um com as colunas Entrada · Produzindo · Entregue e a contagem de cada coluna. O card traz a
   claquete (com o marca-texto da prioridade ALTA, como na agenda), a atração, as artes, os designers e o prazo; a ordem
   é o prazo e, no mesmo prazo, a ALTA primeiro. O Entregue mostra só os entregues dos últimos dias. As Produções vêm
   do PROMeiro, nada do Trello; a tela se lê de novo na cadência da agenda.
   #119: no computador e no tablet, cada praça é um bloco vertical, e os blocos ficam lado a lado na largura toda; quando
   não cabem, a área dos blocos rola para o lado, e o topo de cada bloco (e o das colunas) fica à vista ao rolar para
   baixo. No celular, as praças e as etapas ficam uma embaixo da outra.
   #110: quem está ligado a um designer pega o card da Entrada ("Produzir") e volta o de Produzindo ou de Entregue para a
   Entrada. A mudança aparece na hora; se o servidor (o Trello) recusa, a tela volta atrás e diz o motivo. Quem não
   está ligado vê a tela, sem os botões, e a explicação de a quem pedir.
   #111: o card de Produzindo ganha "Entregar": o card vai para Entregue (e, no Trello, para a saída da praça). #382:
   sem aviso de arte faltando: Entregue vale como pronto. A mudança aparece na hora.
   #112: no computador e no tablet, o card também muda arrastando, entre as colunas do mesmo bloco, com o mesmo efeito
   dos botões. Depois de cada mudança, a caixinha de desfazer: desfazer é a ação
   contrária, no servidor, só da última mudança da pessoa; a tela mostra na hora e volta atrás se o servidor recusa. No
   celular, nada de arrastar: os botões, no tamanho do dedo.
   #113: cada bloco se recolhe numa coluna estreita, só com a sigla e a contagem de cada coluna (no celular, uma linha);
   o PROMeiro lembra os recolhidos por pessoa, em qualquer aparelho (as preferências da pessoa). Um clique no card (fora
   dos botões; o arrasto não conta) abre a Produção na própria tela: a linha do tempo, as artes e o link do card no
   Trello (src/ui/ProducaoAberta.tsx). #160: ela abre no card aberto do centro (CardAberto), crescendo do card clicado,
   e ali se mudam a atração, o prazo, os designers e as artes; o card da tela muda junto.
   #159: o topo é o mesmo das outras telas e não se mexe; sem o texto de explicação. No máximo 3 praças abertas: abrir
   mais uma fecha a aberta há mais tempo. A pessoa arruma as praças arrastando pela faixa do nome, e a ordem fica
   lembrada como os recolhidos. A praça fechada mostra a sigla deitada no topo (#267). A Produzindo vazia fica fina e se abre com um
   card no ar (ou com o "Produzir"); o Entregue tem as divisórias por dia. E movimento em tudo: a praça que abre e fecha,
   o card que muda de coluna, a coluna que se abre e a ordem das praças deslizam (src/ui/movimentoDasProducoes.ts).
   #161: com o mouse sobre um card, o espaço faz o mesmo que o "Produzir" (como no Trello), com a caixinha de desfazer; no
   card que não tem o "Produzir" (o que já é da pessoa, o de Produzindo, o entregue), nada; num campo de texto, nada. E a
   lupa do topo busca no histórico todo, também os entregues antigos (src/ui/BuscaDasProducoes.tsx). #350: na
   visualização escolhida (o Kanban e a Lista, em qualquer agrupamento): as mesmas praças, colunas e grupos, só com os
   cards que batem, e as entregues antigas na coluna Entregue (src/modelo/buscaDasProducoes.ts); o Esc limpa.
   #210: com espaço, os cards de uma coluna ficam em grade; cada praça rola sozinha (a área só rola para o lado), e o
   nome preso da coluna mantém a quina redonda com os cards passando por baixo; a tela abre com o que couber expandido;
   o prazo é o escolhido no card aberto ou o dia da claquete (nunca a exibição) e, sem ele, nada; o "Entregar" e a
   volta (o Sair do card ou o Reabrir, #567) são setas na mesma linha; o card mostra o redator e o editor do Roteiro ligado.
   #217, #282: os Filmes e os VTs são praças sem opção no Trello (a regra e a ordem da Configuração), com o bloco delas
   (as mesmas colunas, a mesma grade e a mesma rolagem; recolhem e se arrastam como as praças, e, #419, abrem junto
   com elas); o card fica só no bloco dele, com ou sem designer. E os filtros
   "sem designer" e "meus cards", na ponta da linha do título, ao lado do da campanha, valem na tela inteira e ficam
   lembrados por pessoa. Com qualquer filtro (também o da campanha), os cards que saem e os que voltam fecham e abrem
   a vaga (as Vagas, como a Fila), e os que ficam deslizam para o lugar novo.
   #223, #239: as visões, em duas escolhas independentes. A visualização: o Kanban (os blocos com as colunas da etapa) ou
   a Lista (os grupos recolhíveis com as linhas densas, src/ui/GruposDasProducoes.tsx). O agrupamento: por praça (os
   blocos de sempre, com os filmes e os VTs), por designer ou por atração; no Kanban, cada grupo é um bloco. A escolha
   fica nas preferências da pessoa. Os filtros, a campanha e a busca valem em todas; ao trocar, os cards deslizam do
   lugar de antes para o novo (com o movimento reduzido, nada anima). Toda coluna vazia fica fina (#239), e o mínimo de
   cada bloco vem das colunas dele: passou da largura, a área rola para o lado.
   #284: as praças recolhidas ficam empilhadas numa coluna só, à esquerda, na ordem das praças (a vazia fica lá e não
   abre); abrir leva a praça para a frente das abertas, deslizando. As colunas são mais largas, e todas têm as divisórias
   de data, recolhíveis (o Entregue com 7 dias, os mais antigos recolhidos), lembradas por pessoa.
   #412: no computador, todas as praças podem ficar abertas (sai o limite de 3; no celular, continua), lado a lado com a
   área rolando para o lado, como no Trello. Cada coluna (Entrada, Produzindo, Entregue) alterna entre grande e compacta
   pelo botão no canto do topo dela, em todas as praças de uma vez, lembrado por pessoa (a Entregue começa compacta): a
   compacta é mais estreita, com o card de uma linha (o título cortado no fim, a atração embaixo e as bolinhas). O título
   no Entregue fica sempre numa linha, também com a coluna grande.
   #440: o botão gira os três tamanhos de card da coluna, compacto → médio → completo (a Entrada começa no médio, a
   Produzindo no completo e a Entregue no compacto); o compacto é o de uma linha, o médio não tem a lista das artes e o
   completo tem. Em todos, a atração logo embaixo do título; o título só quebra quando não cabe.
   #457: o tamanho é por praça: o botão muda a coluna só daquela praça, e cada praça fica lembrada (as que a pessoa não
   escolheu começam no tamanho que valia para todas antes). */

/** As opções dos dois seletores (#239), independentes: a visualização e o agrupamento. A que não está escolhida mostra
    só o ícone. */
const OPCOES_DA_VISUALIZACAO: readonly OpcaoDoSeletor<Visualizacao>[] = [
  { id: 'lista', nome: 'Lista', icone: <Icone nome="lista" tam={14} traco={2} />, dica: 'Lista: as linhas, em grupos' },
  { id: 'kanban', nome: 'Kanban', icone: <Icone nome="quadro" tam={14} traco={2} />, dica: 'Kanban: as colunas Entrada, Produzindo e Entregue' },
];
const OPCOES_DO_AGRUPAMENTO: readonly OpcaoDoSeletor<Agrupamento>[] = [
  { id: 'praca', nome: 'Praça', icone: <Icone nome="pino" tam={14} traco={2} />, dica: 'Por praça' },
  { id: 'designer', nome: 'Designer', icone: <Icone nome="pessoa" tam={14} traco={2} />, dica: 'Por designer' },
  { id: 'atracao', nome: 'Atração', icone: <Icone nome="atracao" tam={14} traco={2} />, dica: 'Por atração' },
];

interface Props {
  /** a linha do logo: o caminho "PROMeiro / designer ▾", a Agenda, a Pauta e o perfil */
  topo: ReactNode;
  /** as Produções da edição (#236): a mesma tela, com as claquetes da pauta da praça de quem edita e o estado da edição
      (src/modelo/producoesDaEdicao.ts); o card abre o card aberto universal da Pauta, no ponto de vista do editor */
  edicao?: boolean;
  /** a edição na Dock e no quadro dos conjuntos, como a arte (o protótipo `passada-do-dia`); sem ele, os blocos por praça */
  edicaoNoQuadro?: boolean;
  /** na Produzindo, os dias vencidos primeiro e depois hoje, amanhã e os seguintes (o protótipo `passada-do-dia`) */
  vencidosNaFrente?: boolean;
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

/** Nas Produções da edição, os agrupamentos que fazem sentido (#236, #239): por praça e por atração (sem designer). */
const OPCOES_DO_AGRUPAMENTO_NA_EDICAO = OPCOES_DO_AGRUPAMENTO.filter((o) => o.id !== 'designer');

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
/** F9: "Configuração · Pessoas" na frase do aviso vira o link para a página das Pessoas. */
function comLinkDaConfiguracao(frase: string) {
  const [antes, depois] = frase.split('Configuração · Pessoas');
  if (depois === undefined) return frase;
  return (
    <>
      {antes}
      <a href="#/configuracao/pessoas">Configuração · Pessoas</a>
      {depois}
    </>
  );
}
const vizinho = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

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

/** Os botões do card (para onde cada um leva), com a mudança a caminho. */
interface Acoes {
  para: readonly ColunaDoBloco[];
  indo: boolean;
  fazer: (etapa: ColunaDoBloco) => void;
  /** começar a arrastar o card (#112); null quando não dá (celular, mudança a caminho) */
  arrastar: ((sim: boolean) => void) | null;
  /** #402: os botões da etapa no card (sem a opção, à vista). No Kanban do computador e do tablet, não: o card muda
      arrastando e com ← e →; no celular, as setas continuam */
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

/** O arrasto em curso (#112): o card, o bloco de onde saiu (#363: o card de vários designers está no bloco de cada um, e
    só o bloco de onde saiu aceita) e, se está sobre uma, a coluna de destino. */
interface Arrasto {
  card: CardDaProducao;
  bloco: string;
  sobre: ColunaDoBloco | null;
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
    nova vale por cima, em segundo plano. Junto, as praças abertas e a rolagem de dentro da tela (as praças para o lado
    e a coluna de cada uma), que a volta refaz. */
interface TelaLembrada {
  tela: TelaDeProducoes;
  pauta: PautaDaEdicao | null;
  abertas: readonly string[] | null;
  /** quantas praças abertas cabem na largura (a medida da chegada) */
  cabem: number | null;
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

/** O celular (#112): ali, a mudança é só pelos botões. A mesma largura do CSS. */
const NO_CELULAR = '(max-width: 600px)';
const useNoCelular = () => useMedia(NO_CELULAR);

/** Quanto dura a chegada de um bloco (as colunas em cascata, o nome girando). */
const CHEGADA_MS = 600;
/** O bloco que acabou de aparecer (#159): a classe da chegada fica só o tempo dela. O navegador recomeça a animação de
    CSS do nó que muda de lugar no DOM (a praça arrastada), e a classe que já saiu não tem o que recomeçar. */
function useChegando() {
  const [sim, setSim] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setSim(false), CHEGADA_MS);
    return () => clearTimeout(t);
  }, []);
  return sim;
}

/** A alça da faixa do nome (#159): por ela a praça se arrasta no dedo; no mouse, a faixa toda. */
const Alca = () => (
  <span className="prod-alca" aria-hidden="true">
    ⠿
  </span>
);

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

/** A forma do card nas visões (#223): o card (a Lista, as raias e a página da campanha) ou a linha densa (os grupos
    empilhados); com o status, a bolinha e o rótulo da etapa no fim (nos grupos, onde a coluna não diz); com o designer
    do grupo, o card diz só os outros, "com Fulano". */
export interface FormaDoCard {
  /** `item` (#269): o item dos blocos do Hoje, a bolinha da etapa à esquerda, a claquete e a atração numa linha, embaixo as
      artes e o prazo, e os botões à direita. `leve` (#520): o card do quadro das Produções (`CardLeve`) */
  forma?: 'card' | 'linha' | 'item' | 'leve';
  /** no `leve` (#520): `linha`, a linha baixa da Lista no celular em pé; `sigla`, a etiqueta da praça (a coluna não é
      só da praça do card); `tomDe`, o tom de cada etiqueta (a pílula só de cor) */
  densidade?: 'card' | 'linha';
  sigla?: boolean;
  tomDe?: (nome: string) => number | null;
  status?: boolean;
  designerDoGrupo?: string;
  /** no item (#269): as artes no lugar da conta ("1/3 artes"), o que vem depois do prazo (quando chegou) e o que vem
      antes dos botões (o copiar do output) */
  artes?: ReactNode;
  depoisDoPrazo?: ReactNode;
  antesDosBotoes?: ReactNode;
  /** os outros itens do menu do clique direito do título, depois dos da prioridade (#491: o apelido, na Agenda da fila) */
  itensDoMenu?: ItemDoMenu[];
  /** quem desenha o texto do nome, que então quebra em vez de cortar (a Agenda da fila) */
  comoNome?: (nome: string) => ReactNode;
  /** a marca "mudou" (#271): outra pessoa mudou o card depois da última vez que você o abriu; a etiqueta dos novos, no
      lugar do "novo", que entra e sai pela vaga (sem a opção, a tela não tem a marca) */
  mudou?: boolean;
  /** no `leve`: a coluna mistura as etapas (sem "Separar em etapas"), e a bolinha da etapa vai ao lado da claquete */
  etapa?: boolean;
  /** #440: o tamanho do card no Kanban, o da coluna: o compacto (o de uma linha, #412: as bolinhas, o título cortado no
      fim e a atração embaixo), o médio (sem a lista das artes: a conta e o prazo) e o completo (com a lista das artes).
      Sem a opção, o de início da etapa (a Entrada no médio, a Produzindo no completo e a Entregue no compacto). */
  tamanho?: TamanhoDoCard;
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

/** A lista das artes no card (#402): num fundo tingido, até 5 (`artesAVista`) e o "+N" que abre o resto (e "menos", que
    fecha); a feita, riscada à mão (o `Riscado`). No seu card, o fundo é o --papel com o fio da cor de destaque. */
function ArtesDoCard({ lista, rotulo }: { lista: readonly { nome: string; feita: boolean }[]; rotulo: string }) {
  const [aberta, setAberta] = useState(false);
  const { visiveis, resto } = artesAVista(lista, aberta);
  const fecha = aberta && artesAVista(lista, false).resto > 0;
  return (
    <span className="prod-lista-artes">
      <ul aria-label={rotulo}>
        {visiveis.map((a, i) => (
          <li key={`${i}:${a.nome}`} className={a.feita ? 'feita' : undefined}>
            {a.feita ? <Riscado semente={i}>{a.nome}</Riscado> : a.nome}
          </li>
        ))}
      </ul>
      {(resto > 0 || fecha) && (
        <button type="button" className="prod-mais-artes" aria-expanded={aberta} onClick={() => setAberta((x) => !x)}>
          {aberta ? 'menos' : `+${resto} ${resto === 1 ? 'arte' : 'artes'}`}
        </button>
      )}
    </span>
  );
}

/** O card da Produção (o da Agenda), o mesmo na tela de Produções e na página da campanha (#180).
    @param extra o que a outra tela põe no pé do card (a Pauta e o tirar da campanha, #180)
    @param como o elemento do card: o item da lista (padrão) ou, dentro da vaga (as Vagas, #217), um div
    @param forma a forma nas visões por grupo (#223): a linha densa, o status no fim e o "com" do designer do grupo */
export function CardDaTela(props: { c: CardDaProducao; hoje: string; acoes: Acoes | null; abrir: (el: HTMLElement) => void; extra?: ReactNode; como?: 'li' | 'div'; forma?: FormaDoCard }) {
  if (props.forma?.forma === 'leve') return <CardLeve {...props} forma={props.forma} />;
  return <CardDeAntes {...props} />;
}

function CardDeAntes({ c, hoje, acoes, abrir, extra, como: Tag = 'li', forma: { forma = 'card', status = false, designerDoGrupo, artes: listaDeArtes, depoisDoPrazo, antesDosBotoes, itensDoMenu, mudou, tamanho: tamanhoPedido, comoNome } = {} }: { c: CardDaProducao; hoje: string; acoes: Acoes | null; abrir: (el: HTMLElement) => void; extra?: ReactNode; como?: 'li' | 'div'; forma?: FormaDoCard }) {
  // o apelido da claquete da Produção (#120, #154) no lugar da claquete: só para mostrar; a original, ao passar o mouse
  useApelidos();
  const apelido = apelidoDaProducao(c.producao ?? c.id);
  // as versões refeitas com o apelido de agora (#154): a edição à mão na Produção aberta vale na hora
  const versoes = versoesDoCard(c);
  const claquete = <span className="prod-claquete-texto" title={apelido ? `Claquete: ${c.claquete}` : undefined}>{apelido || c.claquete ? <NomeDaClaquete nome={apelido || c.claquete} versoes={versoes} marca={c.letraEVersao} naPauta={!!comoNome} daProducao comoNome={comoNome} /> : 'Sem claquete'}</span>;
  const artes = artesEscritas(c);
  const adiantar = useMemo(() => adiantarNoCard(c.producao ?? c.id, cliqueDeAbrir), [c.producao, c.id]);
  const arrastar = acoes?.arrastar ?? null;
  // o seu card (#171): o fundo levemente tingido; o seu nome na cor de destaque (#299, sem o "você" à mão)
  const voce = useContext(VoceNasProducoes);
  const seu = !!voce && (voce.papel === 'editor' ? nomeComparavel(c.editor ?? '') === nomeComparavel(voce.nome) : c.designers.some((d) => nomeComparavel(d) === nomeComparavel(voce.nome)));
  // nos grupos por designer (#223), o designer do grupo já está no título: o card diz só os outros, "com Fulano"
  const designers = designerDoGrupo ? comQuem(c, designerDoGrupo) : c.designers;
  const linha = forma === 'linha';
  const item = forma === 'item';
  /* #402, o card da C3 (o card do Kanban e do Pedido avulso): as etiquetas no topo, as bolinhas dos designers e o "+",
     em Produzindo a lista das artes, e no Entregue uma linha só (as bolinhas, a claquete e a atração embaixo) */
  const cartao = forma === 'card';
  // #440: o tamanho da coluna; sem a opção, o de início da etapa (o compacto, #412, é o card de uma linha)
  const tamanho = tamanhoPedido ?? TAMANHOS_DE_INICIO[c.etapa];
  const uma = cartao && !status && tamanho === 'compacto';
  // #412: o título numa linha só, cortado no fim (o inteiro no title): no card de uma linha e no Entregue
  const tituloNumaLinha = !comoNome && (uma || (cartao && c.etapa === 'entregue'));
  // #440: a lista das artes só no completo (de início, a Produzindo)
  const listaNoCard = cartao && tamanho === 'completo' && c.artes.lista?.length ? c.artes.lista : null;
  const voceDesigner = voce?.papel === 'designer' ? voce.nome : null;
  /* #402, a visão da edição: a bolinha do card é do editor da claquete (o seu, na cor de destaque); o designer fica
     pequeno, só de referência, e o "+" não aparece (as ações da edição não o têm) */
  const naEdicao = useContext(EdicaoNasProducoes) && cartao;
  const daBolinha = naEdicao ? (c.editor ? [c.editor] : []) : designers;
  const voceNaBolinha = naEdicao ? (voce?.papel === 'editor' ? voce.nome : null) : voceDesigner;
  const papelDaBolinha = naEdicao ? 'Editor' : 'Designer';
  // os botões da etapa: no card da C3, o "Produzir" fica com o "+" (que pega)
  const botoes = acoes && acoes.botoes !== false ? acoes.para.filter((e) => !(cartao && e === 'produzindo' && acoes.mais === 'pegar')) : [];
  // a claquete vem primeiro (#223); com o pôster do filme ou na linha, a claquete e a atração ficam juntas, à direita dele
  const identidade = (
    <>
      {/* a prioridade (#247): o grifo e o menu do clique direito, a peça única */}
      <span className={`prod-claquete${tituloNumaLinha ? ' numa-linha' : ''}`} title={tituloNumaLinha || comoNome ? apelido || c.claquete || undefined : undefined}>
        <GrifoDaPrioridade alvo={{ producoes: [c.id] }} alta={c.alta} praca={c.praca} traco={tracoDe(c.id)} nome={apelido || c.claquete || 'a Produção'} ehClaquete={ehAClaquete(c.claquete, apelido)} itens={itensDoMenu}>
          {claquete}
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
      {c.atracao && !repeteAClaquete(c.atracao, c.claquete) && <span className="prod-atracao">{c.atracao}</span>}
    </>
  );
  /** ← e → com o card em foco (#402): o card vai para a coluna do lado (só no Kanban do computador, onde ele se arrasta),
      e o foco o acompanha na coluna nova. */
  const pelaSeta = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!acoes?.arrastar || acoes.indo || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return false;
    const para = destinoPelaSeta(c.etapa, e.key === 'ArrowLeft' ? 'esquerda' : 'direita');
    if (!para) return false;
    e.preventDefault();
    const bloco = e.currentTarget.closest('.prod-bloco');
    acoes.fazer(para);
    // o card monta de novo na coluna nova (e desliza até ela): o foco vai com ele
    let vezes = 0;
    const focar = () => {
      const novo = bloco?.querySelector<HTMLElement>(`.prod-coluna[data-coluna="${para}"] .prod-card[data-producao="${CSS.escape(c.id)}"]`);
      if (novo) novo.focus({ preventScroll: true });
      else if (++vezes < 20) setTimeout(focar, 30);
    };
    setTimeout(focar, 0);
    return true;
  };
  const volta = acoes && acoes.botoes !== false ? voltaDe(acoes) : null;
  const acoesDoCard = (botoes.length > 0 || volta || antesDosBotoes) && (
    <span className={`prod-acoes${volta || botoes.some((e) => DO_BOTAO[e].seta) ? ' setas' : ''}`}>
      {antesDosBotoes}
      {acoes && volta && <BotaoDeMudar botao={DA_VOLTA[volta]} indo={acoes.indo} fazer={() => acoes[volta]?.()} />}
      {acoes && botoes.map((etapa) => <BotaoDeMudar key={etapa} botao={DO_BOTAO[etapa]} indo={acoes.indo} fazer={() => acoes.fazer(etapa)} />)}
    </span>
  );
  return (
    <Tag
      className={`prod-card${linha ? ' linha' : ''}${item ? ' item' : ''}${uma ? ' uma' : ''}${c.alta ? ' alta' : ''}${seu ? ' seu' : ''}${arrastar ? ' arrastavel' : ''}`}
      data-producao={c.id}
      data-etapa={c.etapa}
      draggable={!!arrastar}
      // a mudança a caminho do servidor (#402: sem os botões no computador, o card diz que está indo)
      aria-busy={acoes?.indo || undefined}
      onDragStart={
        arrastar
          ? (e) => {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', c.id);
              arrastar(true);
            }
          : undefined
      }
      onDragEnd={arrastar ? () => arrastar(false) : undefined}
      // abrir a Produção (#113): o clique no card (o arrasto não vira clique) e o Enter com o card em foco
      tabIndex={0}
      aria-haspopup="dialog"
      onClick={(e) => cliqueDeAbrir(e) && abrir(e.currentTarget)}
      // #497: a leitura da Produção começa no toque (e com o mouse parado sobre o card), antes de o clique terminar
      {...adiantar}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && pelaSeta(e)) return;
        // o espaço com o mouse sobre o card é o "Produzir" (#161), não abrir
        if (e.target === e.currentTarget && (e.key === 'Enter' || (e.key === ' ' && !e.currentTarget.matches(':hover')))) {
          e.preventDefault();
          abrir(e.currentTarget);
        }
      }}
    >
      {uma ? (
        <>
          {/* o Entregue numa linha (#402; #412: também o card da coluna compacta): as bolinhas (com o "+", que pega ou
              entra junto), a claquete e, embaixo, a atração */}
          <GenteDoCard c={c} designers={daBolinha} voce={voceNaBolinha} acoes={naEdicao ? null : acoes} papel={papelDaBolinha} />
          <span className="prod-uma-texto">{identidade}</span>
          {acoesDoCard}
        </>
      ) : (
        <>
          {/* as etiquetas da arte (#237), com o status: no card da C3, no topo, no lugar em que são atribuídas (#402) */}
          {cartao && c.etiquetas && <EtiquetasDoCard lista={c.etiquetas} className="prod-etiquetas-topo" />}
          {/* no item do Hoje (#269), a etapa na bolinha à esquerda */}
          {item && <BolinhaDeEstado estado={c.etapa} />}
          {c.poster || linha || item ? (
            <span className="prod-identidade">
              {c.poster && <PosterDoFilme key={c.poster} src={c.poster} />}
              <span className="prod-identidade-texto">
                {identidade}
                {(linha || item) && <EtiquetaDaCampanha campanhas={c.campanhas} />}
              </span>
            </span>
          ) : (
            identidade
          )}
          {/* a etiqueta da campanha (#178): a primeira ligada e "+N" das outras; sempre montada, para a que chega carimbar.
             O clique abre a página da campanha, como em todas as telas (#171) */}
          {!linha && !item && <EtiquetaDaCampanha campanhas={c.campanhas} />}
          {/* as artes do item (#269), no lugar da conta */}
          {listaDeArtes}
          {/* o prazo (#222), só quando existe (#217: sem o "sem prazo" e sem a exibição, que ficam no card aberto) */}
          {/* #440: no completo, a lista das artes e, embaixo dela, o prazo (a atração fica embaixo do título) */}
          {listaNoCard && <ArtesDoCard lista={listaNoCard} rotulo={artes || 'Artes'} />}
          {listaNoCard && (temPrazoAVista(c) || depoisDoPrazo) && (
            <span className="prod-linha prod-linha-prazo">
              <span className="prod-quando">
                <PrazoDoCardNaTela c={c} hoje={hoje} />
              </span>
              {depoisDoPrazo}
            </span>
          )}
          {!listaNoCard && ((artes && !listaDeArtes) || temPrazoAVista(c) || depoisDoPrazo) && (
            <span className="prod-linha">
              {artes && !listaDeArtes && <span className="prod-artes">{artes}</span>}
              <span className="prod-quando">
                <PrazoDoCardNaTela c={c} hoje={hoje} />
              </span>
              {depoisDoPrazo}
            </span>
          )}
          {/* o redator e o editor do Roteiro ligado (#210); no item do Hoje, não (o card aberto mostra) */}
          {!item && (c.redator || (c.editor && !naEdicao)) && (
            <span className="prod-quem">
              {c.redator && (
                <span className="prod-redator" title="Redator" aria-label={`Redator: ${c.redator}`}>
                  {/* #402: a folha do roteiro, no lugar do lápis */}
                  <Icone nome="folha" tam={12} traco={2} />
                  {c.redator}
                </span>
              )}
              {c.editor && !naEdicao && (
                <span className="prod-editor" title="Editor" aria-label={`Editor: ${c.editor}`}>
                  <Icone nome="edicao" tam={12} traco={2} />
                  {/* nas Produções da edição (#236), o seu card é o da sua claquete na pauta: o seu nome na cor (#299) */}
                  <NomesDoCard nomes={[c.editor]} voce={voce?.papel === 'editor' ? voce.nome : null} />
                </span>
              )}
            </span>
          )}
          {/* #402: no card da C3, o pé é das bolinhas dos designers e do "+" (e do "sem card") */}
          {cartao && (daBolinha.length > 0 || (naEdicao && designers.length > 0) || acoes?.mais || c.semCard) && (
            <span className="prod-pe">
              <GenteDoCard c={c} designers={daBolinha} voce={voceNaBolinha} acoes={naEdicao ? null : acoes} papel={papelDaBolinha} />
              {/* na visão da edição, o designer pequeno, só de referência */}
              {naEdicao && designers.length > 0 && <DesignersDeReferencia nomes={designers} />}
              {c.semCard && <span className="prod-sem-card">sem card</span>}
            </span>
          )}
          {!cartao && (designers.length > 0 || !!c.etiquetas?.length || c.semCard) && (
            <span className="prod-pe">
              {/* os designers (#217): o ícone de pessoa antes do nome, como o lápis do redator e a claquete do editor */}
              {designers.length > 0 && (
                <span className="prod-designers" title={designerDoGrupo ? `Também com ${designers.join(', ')}` : designers.length > 1 ? 'Designers' : 'Designer'}>
                  <Icone nome="pessoa" tam={12} traco={2} />
                  <span className="prod-designers-nomes">
                    {designerDoGrupo && 'com '}
                    <NomesDoCard nomes={designers} voce={voce?.papel === 'designer' ? voce.nome : null} />
                  </span>
                </span>
              )}
              {/* as etiquetas da arte (#237), com o status; #395: o marcador não vem à parte (saiu como do card aberto, #391) */}
              {c.etiquetas && <EtiquetasDoCard lista={c.etiquetas} />}
              {c.semCard && <span className="prod-sem-card">sem card</span>}
            </span>
          )}
          {acoesDoCard}
        </>
      )}
      {extra}
      {/* o status por último (#223): a bolinha da etapa e o rótulo */}
      {status && (
        <span className="prod-status" data-etapa={c.etapa}>
          <BolinhaDeEstado estado={c.etapa} />
          {ROTULO_DA_COLUNA[c.etapa]}
        </span>
      )}
    </Tag>
  );
}

/** Os designers do card na visão da edição (#402): pequenos, só de referência. */
function DesignersDeReferencia({ nomes }: { nomes: readonly string[] }) {
  const papel = nomes.length > 1 ? 'Designers' : 'Designer';
  return (
    <span className="prod-designers discreto" title={papel} aria-label={`${papel}: ${nomes.join(', ')}`}>
      <Icone nome="pessoa" tam={11} traco={2} />
      <span className="prod-designers-nomes">{nomes.join(', ')}</span>
    </span>
  );
}

/** A atração já está escrita na claquete: a linha dela só repetiria. */
export const repeteAClaquete = (atracao: string, claquete: string) => !!atracao && nomeComparavel(claquete).includes(nomeComparavel(atracao));

/** O card leve do quadro das Produções (#520): no topo, a pílula só de cor de cada status; a claquete (sem A e sem V1,
    com o grifo da prioridade) e a etiqueta da praça quando a coluna não é só dela; a atração com o ícone; a barra das
    artes, que mostra a lista ali mesmo; no pé, as pessoas (a sua primeiro; o clique nela tira você) com o "+", e o
    prazo, só quando existe. O prioritário tem o fundo diferente. Na densidade `linha` (a Lista no celular em pé), uma
    linha baixa: a claquete, a praça, a atração cortada, as bolinhas pequenas e a conta das artes. */
function CardLeve({ c, hoje, acoes, abrir, extra, como: Tag = 'li', forma: { densidade = 'card', sigla = false, tomDe, mudou, etapa: comEtapa = false, soLeitura = false } }: { c: CardDaProducao; hoje: string; acoes: Acoes | null; abrir: (el: HTMLElement) => void; extra?: ReactNode; como?: 'li' | 'div'; forma: FormaDoCard }) {
  useApelidos();
  const apelido = apelidoDaProducao(c.producao ?? c.id);
  const versoes = versoesDoCard(c);
  const adiantar = useMemo(() => adiantarNoCard(c.producao ?? c.id, cliqueDeAbrir), [c.producao, c.id]);
  const voce = useContext(VoceNasProducoes);
  const pessoas = useContext(PessoasNasProducoes);
  // na visão da edição (#402), a bolinha é a do editor da claquete; o designer fica pequeno, só de referência
  const naEdicao = useContext(EdicaoNasProducoes);
  const daBolinha = naEdicao ? (c.editor ? [c.editor] : []) : c.designers;
  const seu = !!voce && daBolinha.some((d) => nomeComparavel(d) === nomeComparavel(voce.nome));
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
  const botoes = naEdicao && acoes?.botoes ? acoes.para : [];
  const temPe = daBolinha.length > 0 || c.designers.length > 0 || !!acoes?.mais || !!c.semCard || temPrazoAVista(c) || botoes.length > 0;
  const daPraca = sigla && c.praca && <SeloDaPraca praca={c.praca} className="prod-leve-sigla" tam={linha ? 10 : 11} />;
  const voceDesigner = voce?.papel === 'designer' ? voce.nome : null;
  const designerPeloNome = (n: string) => ({ nome: n, email: pessoas.find((p) => nomeComparavel(p.nome) === nomeComparavel(n))?.email ?? '', papel: 'Designer' });
  const voceNaBolinha = naEdicao ? (voce?.papel === 'editor' ? voce.nome : null) : voceDesigner;
  const papelDaBolinha = naEdicao ? 'Editor' : 'Designer';
  const atracao = repeteAClaquete(c.atracao, c.claquete) ? '' : c.atracao;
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
        role: 'button',
        'aria-label': nomeLido,
        'aria-describedby': idDaDica,
        'aria-haspopup': 'dialog' as const,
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
      {!soLeitura && (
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
              {daPraca}
            </span>
            {atracao && <span className="prod-leve-atracao">{atracao}</span>}
          </span>
          {daBolinha.length > 0 && (
            <span className="prod-bolinhas prod-leve-gente">
              {daBolinha.slice(0, 2).map((n) => (
                <Bolinha key={n} p={{ ...designerPeloNome(n), papel: papelDaBolinha }} dica={n} />
              ))}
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
          {total > 0 && <BarraDasArtes feitas={feitas} total={total} etapa={c.etapa} nomes={lista.map((a) => a.nome)} alternar={lista.length ? () => setVerArtes((v) => !v) : undefined} aberta={verArtes} />}
          {lista.length > 0 && (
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
            <span className="prod-pe prod-leve-pe">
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
              {acoes && botoes.length > 0 && (
                <span className="prod-acoes prod-leve-acoes">
                  {botoes.map((etapa) => (
                    <BotaoDeMudar key={etapa} botao={DO_BOTAO[etapa]} indo={acoes.indo} fazer={() => acoes.fazer(etapa)} />
                  ))}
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
  const emOrdem = [...acoes.para.filter((e) => e === 'entrada'), ...acoes.para.filter((e) => e !== 'entrada')];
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
      {emOrdem.map((etapa) => (
        <button key={etapa} type="button" className={`botao prod-mudar ${DO_BOTAO[etapa].classe}${etapa === principal ? ' primario' : ''}`} disabled={acoes.indo} onClick={() => acoes.fazer(etapa)}>
          {DO_BOTAO[etapa].rotulo}
        </button>
      ))}
    </span>
  );
}

/** O que a coluna faz com o arrasto em curso (#112): aceita o card (do bloco de onde saiu, para onde ele pode ir) e solta. */
interface Soltar {
  arrasto: Arrasto | null;
  sobre: (k: ColunaDoBloco | null) => void;
  soltar: (k: ColunaDoBloco) => void;
}

/** Recolher e mostrar o bloco (#113), abrir a Produção de um card, e arrastar a praça pela faixa do nome (#159). */
interface DoBloco {
  recolhido: boolean;
  alternar: () => void;
  /** abrir a Produção do card (#160: o card aberto cresce do card clicado) */
  abrir: (c: CardDaProducao, el: HTMLElement) => void;
  levantado: boolean;
  arrastar: (e: PointerDoReact<HTMLElement>) => void;
  /** a vez do bloco na cascata da primeira carga (#159): as colunas chegam uma depois da outra, de bloco em bloco */
  cascata: number;
  /** os cards que só mudaram de lugar na tela (outra coluna, outro bloco): deslizam, sem fechar e abrir a vaga (#217) */
  deslizam: ReadonlySet<string>;
  /** a ordem se arruma arrastando (#159): só as praças; os grupos do Kanban (#239) seguem a ordem deles, sem a alça */
  ordenavel: boolean;
  /** a praça sem nenhuma Produção (#284): fica na pilha, não abre nem se arrasta */
  vazio: boolean;
  /** as divisórias por dia (#284): a recolhida e o clique que recolhe ou abre */
  diaRecolhido: (k: ColunaDoBloco, dia: string | null) => boolean;
  alternarDia: (k: ColunaDoBloco, dia: string | null) => void;
  /** #440: o tamanho dos cards de cada coluna (#457: o desta praça) e o botão que gira o de uma, só nesta praça; sem ele
      (o celular), sem o botão */
  tamanhos: TamanhosDasColunas;
  girarTamanho: ((k: ColunaDoBloco) => void) | null;
  /** A-S3 (#629): as colunas vazias abertas na largura delas (sobra largura na área), em vez de finas */
  vaziasAbertas: boolean;
}

/** O bloco recolhido (#113): uma coluna estreita com a sigla deitada no topo (#267; o nome inteiro só no leitor de tela) e a contagem de cada coluna;
    um clique mostra de novo. #284: as recolhidas ficam empilhadas numa coluna só, à esquerda (a `prod-pilha`); a vazia
    (sem nenhuma Produção) fica na pilha, com as contagens em zero, e não abre. */
export function BlocoRecolhido({ b, id, bloco }: { b: BlocoDaPraca; id: string; bloco: DoBloco }) {
  const sigla = siglaDoBloco(b);
  const chegando = useChegando();
  const abre = !bloco.vazio;
  return (
    <section className={`prod-bloco recolhido${bloco.levantado ? ' levantado' : ''}${chegando ? ' chegando' : ''}`} data-praca={b.praca} data-sem-opcao={b.semOpcao ? '' : undefined} data-vazio={bloco.vazio ? '' : undefined} aria-labelledby={id} onClick={abre ? bloco.alternar : undefined}>
      <div className="prod-recolhido" onPointerDown={bloco.ordenavel && abre ? bloco.arrastar : undefined}>
        {/* a alça fica no lugar também na vazia (sem arrastar), para as siglas da pilha ficarem na mesma linha */}
        {bloco.ordenavel && <Alca />}
        <button type="button" className="prod-mostrar" aria-expanded={false} aria-label={`Mostrar o bloco ${sigla}`} disabled={!abre}>
          <Icone nome="direita" tam={16} traco={2.2} />
        </button>
        {/* #402: a sigla corta com reticências quando não cabe; o nome inteiro no title */}
        <h2 id={id} title={b.nome !== sigla ? `${sigla} · ${b.nome}` : sigla}>
          <span className="prod-sigla">{sigla}</span>
          {b.nome !== sigla && <span className="prod-nome">{b.nome}</span>}
        </h2>
        <ul className="prod-contas-recolhido" aria-label={`Os cards de ${sigla} em cada coluna`}>
          {COLUNAS_DO_BLOCO.map((k) => (
            <li key={k} data-coluna={k} title={ROTULO_DA_COLUNA[k]}>
              <i aria-hidden="true" />
              <Conta n={b.colunas[k].length} rotulo={`${ROTULO_DA_COLUNA[k]}: ${plural(b.colunas[k].length, 'card', 'cards')}`} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

interface PropsDoBloco {
  b: BlocoDaPraca;
  hoje: string;
  acoes: (c: CardDaProducao) => Acoes | null;
  solta: Soltar;
  bloco: DoBloco;
  /** o "+ pedido" da Entrada (#211), para quem pede arte (na praça do bloco); sem ele, sem o botão */
  pedir?: (praca: string, el: HTMLElement) => void;
}
const idDoBloco = (b: BlocoDaPraca) => `bloco-${(b.praca || 'sem-praca').replace(/[^\w-]+/g, '-')}`;

/** O bloco da praça: o recolhido ou o aberto (cada um com a chegada dele, #159). */
function Bloco(props: PropsDoBloco) {
  return props.bloco.recolhido ? <BlocoRecolhido b={props.b} id={idDoBloco(props.b)} bloco={props.bloco} /> : <BlocoAberto {...props} />;
}

/** As colunas finas do bloco (#159, #239): toda coluna da etapa vazia fica estreita, na vertical, com o nome e o zero; a
    que pode receber o card no ar se abre (o arrasto, o "Produzir"). A mesma peça e o mesmo movimento da Produzindo fina de
    antes, agora para as três. */
function colunasFinas(b: BlocoDaPraca, solta: Pick<Soltar, 'arrasto'>, vaziasAbertas = false): ColunaDoBloco[] {
  // A-S3 (#629): com largura sobrando na área, as vazias abrem na largura delas
  if (vaziasAbertas) return [];
  const arrasto = solta.arrasto?.bloco === b.praca ? solta.arrasto : null;
  return COLUNAS_DO_BLOCO.filter((k) => !b.colunas[k].length && !(arrasto && ARRASTA_PARA[arrasto.card.etapa].includes(k)));
}
function BlocoAberto({ b, hoje, acoes, solta, bloco, pedir }: PropsDoBloco) {
  // o card arrastado muda de coluna só no bloco de onde saiu (o filme no dos Filmes, o VT no dos VTs, #282; #363: o
  // card de vários designers, no bloco do designer em que foi pego)
  const arrasto = solta.arrasto?.bloco === b.praca ? solta.arrasto : null;
  const sigla = siglaDoBloco(b);
  const aceita = (k: ColunaDoBloco) => !!arrasto && ARRASTA_PARA[arrasto.card.etapa].includes(k);
  const total = COLUNAS_DO_BLOCO.reduce((n, k) => n + b.colunas[k].length, 0);
  const id = idDoBloco(b);
  const dicaDoPedido = `Pedir arte sem roteiro ${b.semOpcao ? `em ${sigla}` : `no ${sigla}`}`;
  const chegando = useChegando();
  // a coluna vazia fica fina (#159; #239: as três, sempre), e se abre quando o card no ar pode ir para ela
  const finas = colunasFinas(b, solta, bloco.vaziasAbertas);
  // os cards nas vagas (#217): o que entra ou sai com um filtro abre ou fecha a vaga, como na Fila; o que só mudou de
  // coluna ou de bloco desliza (useDeslize da tela)
  // (a lista fica montada também vazia, com o "nada aqui" numa vaga, para o último card que sai fechar a dele)
  /* #284: a coluna é uma lista só, com as divisórias de data entre os cards (as Vagas): o card que entra ou sai abre ou
     fecha a vaga dele, a divisória que fica sem card fecha a dela, e recolher a divisória fecha as vagas dos cards dela.
     A lista fica montada também vazia, com o "nada aqui" numa vaga, para o último que sai fechar a dele */
  const itensDa = (k: ColunaDoBloco): ItemDaColuna[] => {
    // #402: no topo da Produzindo, a seção "Em aprovação" (só com card nela); os outros seguem com as divisórias por dia
    const { emAprovacao, outros } = secaoDaColuna(k, b.colunas[k]);
    // #408: a seção recolhe como os dias (a contagem à vista, recolhida)
    const secaoRecolhida = emAprovacao.length > 0 && bloco.diaRecolhido(k, SECAO_EM_APROVACAO);
    const secao: ItemDaColuna[] = emAprovacao.length ? [{ tipo: 'secao', n: emAprovacao.length, recolhida: secaoRecolhida }, ...(secaoRecolhida ? [] : emAprovacao.map((c) => ({ tipo: 'card' as const, c })))] : [];
    return [
      ...secao,
      ...diasDaColuna(outros, k, hoje).flatMap((d) => {
        const recolhida = bloco.diaRecolhido(k, d.dia);
        return [{ tipo: 'dia' as const, dia: d.dia, n: d.cards.length, recolhida }, ...(recolhida ? [] : d.cards.map((c) => ({ tipo: 'card' as const, c })))];
      }),
    ];
  };
  const listaDa = (k: ColunaDoBloco) => (
    <ul className="prod-cards">
      <Vagas como="li" itens={itensDa(k)} chave={(x) => (x.tipo === 'secao' ? 'secao:em-aprovacao' : x.tipo === 'dia' ? `dia:${x.dia ?? 'sem-data'}` : x.c.id)} deslizam={bloco.deslizam} vazio={<Vazio className="prod-nada">nada aqui</Vazio>}>
        {(x) =>
          x.tipo === 'secao' ? (
            <SecaoEmAprovacao n={x.n} recolhida={x.recolhida} alternar={() => bloco.alternarDia(k, SECAO_EM_APROVACAO)} />
          ) : x.tipo === 'dia' ? (
            <DivisoriaDoDia dia={x.dia} n={x.n} hoje={hoje} recolhida={x.recolhida} alternar={() => bloco.alternarDia(k, x.dia)} />
          ) : (
            <CardDaTela como="div" c={x.c} hoje={hoje} acoes={acoes(x.c)} abrir={(el) => bloco.abrir(x.c, el)} forma={{ tamanho: bloco.tamanhos[k] }} />
          )
        }
      </Vagas>
    </ul>
  );
  return (
    <section className={`prod-bloco${bloco.levantado ? ' levantado' : ''}${chegando ? ' chegando' : ''}`} data-praca={b.praca} data-sem-opcao={b.semOpcao ? '' : undefined} aria-labelledby={id} style={{ '--largura-da-praca': larguraDaPraca(finas, bloco.tamanhos) } as CSSProperties}>
      <header className={`prod-bloco-topo${bloco.ordenavel ? '' : ' fixo'}`} onPointerDown={bloco.ordenavel ? bloco.arrastar : undefined}>
        {bloco.ordenavel && <Alca />}
        {/* #350: o nome numa linha só, com reticências, e inteiro no title (o nome longo do designer não vaza) */}
        <h2 id={id} title={b.nome !== sigla ? `${sigla} · ${b.nome}` : sigla}>
          <span className="prod-sigla">{sigla}</span>
          {b.nome !== sigla && <span className="prod-nome">{b.nome}</span>}
        </h2>
        <span className="prod-total">{plural(total, 'produção', 'produções')}</span>
        {/* #350: a carga do bloco, a mesma peça da cabeça do grupo da Lista */}
        <CargaNaBarra carga={cargaDosCards(COLUNAS_DO_BLOCO.flatMap((k) => b.colunas[k]))} />
        <button type="button" className="prod-recolher" aria-expanded={true} aria-label={`Recolher o bloco ${sigla}`} title="Recolher" onClick={bloco.alternar}>
          <Icone nome="voltar" tam={16} traco={2.2} />
        </button>
      </header>
      <div className="prod-colunas" style={{ '--colunas': larguraDasColunas(finas, bloco.tamanhos) } as CSSProperties}>
        {COLUNAS_DO_BLOCO.map((k, i) => (
          <section
            key={k}
            style={{ '--atraso': `${(bloco.cascata + i) * CASCATA_MS}ms` } as CSSProperties}
            className={`prod-coluna${finas.includes(k) ? ' fina' : !b.colunas[k].length ? ' vazia' : ''}${bloco.tamanhos[k] === 'compacto' ? ' compacta' : ''}${aceita(k) ? ' aceita' : ''}${aceita(k) && arrasto?.sobre === k ? ' sobre' : ''}`}
            data-coluna={k}
            data-tamanho={bloco.tamanhos[k]}
            aria-label={`${sigla} · ${ROTULO_DA_COLUNA[k]}`}
            onDragOver={(e) => {
              if (!aceita(k)) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (arrasto?.sobre !== k) solta.sobre(k);
            }}
            onDragLeave={(e) => {
              if (arrasto?.sobre === k && !e.currentTarget.contains(e.relatedTarget as Node | null)) solta.sobre(null);
            }}
            onDrop={(e) => {
              if (!aceita(k)) return;
              e.preventDefault();
              solta.soltar(k);
            }}
          >
            <h3>
              <BolinhaDeEstado estado={k} />
              <span className="prod-coluna-nome">{ROTULO_DA_COLUNA[k]}</span>
              <Conta n={b.colunas[k].length} rotulo={plural(b.colunas[k].length, 'card', 'cards')} />
              {/* o Pedido avulso (#211): o rascunho no card aberto, que cresce do botão */}
              {k === 'entrada' && pedir && (
                <BotaoDeIncluir className="prod-pedir" title={bloco.tamanhos[k] === 'compacto' ? dicaDoPedido : undefined} aria-label={bloco.tamanhos[k] === 'compacto' ? dicaDoPedido : undefined} onClick={(e) => pedir(b.praca, e.currentTarget)}>
                  {/* #412: na coluna compacta, só o "+" (o nome no title e no aria-label) */}
                  {bloco.tamanhos[k] === 'compacto' ? '+' : '+ pedido'}
                </BotaoDeIncluir>
              )}
              {/* #440: o tamanho dos cards da coluna, que gira (#457: só nesta praça; só o ícone, o nome no title e no aria-label) */}
              {/* #638: a vazia aberta segue a largura das com cards: o tamanho se escolhe onde há card */}
              {bloco.girarTamanho && b.colunas[k].length > 0 && <BotaoDoTamanho k={k} tamanho={bloco.tamanhos[k]} girar={bloco.girarTamanho} />}
            </h3>
            {/* as divisórias por dia (#159; #284: em todas as colunas, recolhíveis): na Entrada, o dia em que entrou; em
                Produzindo, o prazo (ou a exibição); no Entregue, a entrega */}
            {listaDa(k)}
          </section>
        ))}
      </div>
    </section>
  );
}

/** O ícone de cada tamanho do card (#440): as três linhas (o compacto), os dois cards (o médio) e o card com a lista (o
    completo). */
const ICONE_DO_TAMANHO = { compacto: 'tamanho-compacto', medio: 'tamanho-medio', completo: 'tamanho-completo' } as const;

/** O botão do tamanho dos cards da coluna (#440; antes, o grande e compacto do #412), no canto direito do topo dela: só
    o ícone do tamanho de agora, com o nome no title e no aria-label ("Cards da Entrada: médios. Passar para
    completos"). Cada clique gira compacto → médio → completo, na coluna só desta praça (#457). */
export function BotaoDoTamanho({ k, tamanho, girar }: { k: ColunaDoBloco; tamanho: TamanhoDoCard; girar: (k: ColunaDoBloco) => void }) {
  const nome = `Cards da ${ROTULO_DA_COLUNA[k]}: ${NOME_DO_TAMANHO[tamanho]}. Passar para ${NOME_DO_TAMANHO[proximoTamanho(tamanho)]}`;
  return (
    <button type="button" className="botao-icone pequeno prod-tamanho" data-tamanho={tamanho} title={nome} aria-label={nome} onClick={() => girar(k)}>
      <Icone nome={ICONE_DO_TAMANHO[tamanho]} tam={14} traco={2.2} />
    </button>
  );
}

/** Um item da lista da coluna (#284): a divisória do dia, o card ou (#402) o rótulo da seção "Em aprovação". */
type ItemDaColuna = { tipo: 'dia'; dia: string | null; n: number; recolhida: boolean } | { tipo: 'card'; c: CardDaProducao } | { tipo: 'secao'; n: number; recolhida: boolean };

/** O rótulo da seção "Em aprovação" no topo da Produzindo (#402): o rótulo de grupo da Pauta (em caixa-alta, discreto).
    Só separa: o status muda pelo card (soltar um card ali não muda nada). #408: recolhe como as divisórias do dia (a
    mesma peça, a `DivisoriaRecolhivel`), com a contagem à vista quando recolhida, e fica lembrada por pessoa. */
export function SecaoEmAprovacao({ n, recolhida, alternar }: { n: number; recolhida: boolean; alternar: () => void }) {
  return <DivisoriaRecolhivel nome={EM_APROVACAO} n={n} conta={plural(n, 'card', 'cards')} recolhida={recolhida} alternar={alternar} className="prod-secao" atributos={{ 'data-secao': 'em-aprovacao' }} />;
}

/** A divisória do dia (#159; #284: em todas as colunas e recolhível): o dia curto ("hoje", "ontem" e "amanhã" à mão,
    #167) e o fio até a borda; o clique recolhe ou abre o grupo (os cards fecham e abrem a vaga, com as Vagas), e a
    recolhida mostra a contagem. O que está recolhido fica lembrado por pessoa. */
function DivisoriaDoDia({ dia, n, hoje, recolhida, alternar }: { dia: string | null; n: number; hoje: string; recolhida: boolean; alternar: () => void }) {
  const mao = dia === hoje ? 'mao hoje' : dia === vizinho(hoje, -1) || dia === vizinho(hoje, 1) ? 'mao' : '';
  return <DivisoriaRecolhivel nome={dia ? diaEscrito(dia, hoje) : 'sem data'} mao={mao} n={n} conta={plural(n, 'card', 'cards')} recolhida={recolhida} alternar={alternar} atributos={{ 'data-dia': dia ?? 'sem-data' }} />;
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
  /** Os botões do card: para onde ele vai adiante e a mudança a caminho; `arrastar` é o das colunas (#112). As voltas
      (#567) têm cada uma o seu botão: o Sair do card, no card em produção em que você está, e o Reabrir, no entregue;
      `voltas: false` as deixa de fora (o card do Hoje só entrega). O `fazer` da Entrada (as setas ← e →) muda a coluna. */
  const acoes = (c: CardDaProducao, { arrastar = null, voltas = true }: { arrastar?: ((sim: boolean) => void) | null; voltas?: boolean } = {}): Acoes => {
    const vai = indo.has(c.id);
    const voce = !!designer && c.designers.some((d) => nomeComparavel(d) === nomeComparavel(designer));
    return {
      para: BOTOES_DO_CARD[c.etapa].filter((e) => e !== 'entrada'),
      indo: vai,
      fazer: (etapa) => mudar(c, etapa),
      // nada de arrastar o card com a mudança a caminho
      arrastar: vai ? null : arrastar,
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

export function Producoes({ topo, edicao = false, edicaoNoQuadro = false, vencidosNaFrente = false, volta = null, filtros: filtrosDaChegada }: Props) {
  // a Dock e o quadro dos conjuntos (#520): a arte sempre; a edição, com o `edicaoNoQuadro`
  const noQuadro = !edicao || edicaoNoQuadro;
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
  // o arrasto em curso (#112)
  const [arrasto, setArrasto] = useState<Arrasto | null>(null);
  // o Pedido avulso (#211): o rascunho aberto (do "+ pedido" de que bloco) e o salvo, com a caixinha do desfazer
  const [pedido, setPedido] = useState<{ origem: HTMLElement | null; praca: string; vez: number; lido?: RascunhoDoPedidoLido } | null>(null);
  const [pedidoSalvo, setPedidoSalvo] = useState<(PedidoSalvo & { vez: number; desfazendo?: boolean }) | null>(null);
  // o rascunho descartado (#289), com a caixinha do desfazer
  const [pedidoDescartado, setPedidoDescartado] = useState<(PedidoDescartado & { vez: number; desfazendo?: boolean }) | null>(null);
  // os blocos recolhidos (#113), lembrados por pessoa; as praças abertas (#412: todas no computador; no celular, até 3), da aberta há mais tempo
  // para a mais nova, que valem depois do primeiro clique; e a Produção aberta (o card como estava ao abrir)
  const [recolhidosLembrados] = useState(blocosRecolhidos);
  const [abertas, setAbertas] = useState<readonly string[] | null>(comoEstava ? comoEstava.abertas : null);
  const [aberta, setAberta] = useState<{ card: CardDaProducao; origem: HTMLElement | null; inicial: ProducaoLida | null } | null>(null);
  // as Produções da edição (#236): a pauta lida e a claquete aberta (o card aberto da Pauta, que lê a Produção dela)
  const [pauta, setPauta] = useState<PautaDaEdicao | null>(lembrada?.pauta ?? null);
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
  const [revelar, setRevelar] = useState(edicao ? undefined : volta?.ficha);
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
  // a ordem das praças, arrumada arrastando (#159) e lembrada por pessoa
  const [ordem, setOrdem] = useState<readonly string[]>(ordemDasPracas);
  // a busca no histórico (#161): com o termo, a lista dos achados fica no lugar dos blocos (e sai animando)
  const [busca, setBusca] = useBuscaDaTela();
  const buscaAtiva = !!busca.trim();
  // o instante em que um filtro vale, com o deslize de todos os cards (#217, como na Fila)
  const [refiltrou, setRefiltrou] = useState(false);
  // os filtros "sem designer" e "meus cards" (#217), lembrados por pessoa; valem na tela inteira
  const [filtros, setFiltros] = useState<FiltrosDasProducoes>(() => filtrosDaChegada ?? filtrosDasProducoes());
  useEffect(() => {
    if (filtrosDaChegada) void lembrarFiltrosDasProducoes(filtrosDaChegada);
  }, [filtrosDaChegada]);
  // as praças abertas de antes do "meus cards" (#266), para voltar a elas ao desligar
  const antesDosMeus = useRef<readonly string[] | null>(null);
  const mudarOsFiltros = (novos: FiltrosDasProducoes) => {
    setFiltros(novos);
    setRefiltrou(true);
    // "meus cards" (#266): ligar abre só as praças com card da pessoa; desligar volta às que estavam abertas antes
    if (novos.meus !== filtros.meus) {
      if (novos.meus) {
        antesDosMeus.current = abertasParaOPedido.current.abertas;
        setAbertas(null);
      } else {
        // (#317: sem nenhuma aberta antes, como com as prioridades escondendo tudo, as de sempre)
        setAbertas(antesDosMeus.current?.length ? antesDosMeus.current : null);
        antesDosMeus.current = null;
      }
    }
    void lembrarFiltrosDasProducoes(novos);
  };
  const alternarFiltro = (qual: keyof FiltrosDasProducoes) => mudarOsFiltros({ ...filtros, [qual]: !filtros[qual] });
  // a visualização e o agrupamento (#223, #239), lembrados por pessoa. Os grupos recolhidos (na Lista e no Kanban por
  // grupo) e os entregues abertos ficam só nesta visita; as praças começam como a pessoa as deixou recolhidas
  const [escolhaLembrada, setEscolha] = useState<EscolhaDaVisao>(visaoDasProducoes);
  // na edição, sem o agrupamento por designer (#236): o lembrado nele vale como por praça
  const escolha: EscolhaDaVisao = edicao && escolhaLembrada.agrupamento === 'designer' ? { ...escolhaLembrada, agrupamento: 'praca' } : escolhaLembrada;
  const kanban = escolha.visualizacao === 'kanban';
  const porPraca = escolha.agrupamento === 'praca';
  const escolher = (mudanca: Partial<EscolhaDaVisao>) => {
    const nova = { ...escolha, ...mudanca };
    if (nova.visualizacao === escolha.visualizacao && nova.agrupamento === escolha.agrupamento) return;
    setEscolha(nova);
    void lembrarVisaoDasProducoes(nova);
  };
  const [gruposRecolhidos, setGruposRecolhidos] = useState<ReadonlySet<string>>(() => new Set(recolhidosLembrados));
  // as divisórias por dia recolhidas ou abertas pela pessoa (#284), lembradas por pessoa
  const [diasEscolhidos, setDiasEscolhidos] = useState<Readonly<Record<string, boolean>>>(diasLembrados);
  // #440: o tamanho dos cards de cada coluna, lembrado por pessoa; #457: por praça (as outras no tamanho inicial)
  const [tamanhosLembrados, setTamanhos] = useState<TamanhosDasPracas>(tamanhosDasPracas);
  const [entreguesAbertos, setEntreguesAbertos] = useState<ReadonlySet<string>>(new Set());
  const alternarNo = (set: (f: (s: ReadonlySet<string>) => ReadonlySet<string>) => void) => (chave: string) =>
    set((s) => {
      const n = new Set(s);
      if (!n.delete(chave)) n.add(chave);
      return n;
    });
  useEffect(() => {
    if (!refiltrou) return;
    const t = setTimeout(() => setRefiltrou(false), CHEGADA_MS);
    return () => clearTimeout(t);
  }, [refiltrou]);
  // a busca (#161, #350): o termo que vale (quando a pessoa para de digitar) e as achadas no histórico do servidor; na
  // edição (#236), nas claquetes lidas, sem o servidor
  const naBusca = useBuscaNoHistorico(busca, !!edicao);
  const buscando = !!naBusca.termo;
  const area = useRef<HTMLDivElement>(null);
  const pilhaNaTela = useRef<HTMLDivElement>(null);
  useTabDaPilha(pilhaNaTela);
  // a primeira carga (#159): as colunas chegam em cascata curta; depois, cada bloco que abre só com a dele
  const [chegando, setChegando] = useState(!comoEstava);
  useEffect(() => {
    if (!lido || !chegando) return;
    const t = setTimeout(() => setChegando(false), CHEGADA_MS);
    return () => clearTimeout(t);
  }, [lido, chegando]);
  const noCelular = useNoCelular();
  /* #520: o quadro das Produções (a arte; a edição fica com o Kanban de antes): a opção das colunas, o subgrupo, a ordem
     dos conjuntos e as etapas automáticas, e a ordem livre dos cards, por pessoa; as praças desligadas no controle do
     topo (#607, também por pessoa); o tom das etiquetas, para a pílula do card */
  const [quadroEscolhido, setQuadro] = useState<EscolhaDoQuadro>(quadroLembrado);
  const [ordemDosCards, setOrdemDosCards] = useState<OrdemDosCards>(ordemDosCardsLembrada);
  const [pracasDesligadas, setPracasDesligadas] = useState<ReadonlySet<string>>(() => new Set(pracasDesligadasLembradas()));
  // #607: as praças desligadas no filtro valem na hora e o servidor guarda, por pessoa
  const mudarPracasDesligadas = (novas: ReadonlySet<string>) => {
    setPracasDesligadas(novas);
    void lembrarPracasDesligadas([...novas]);
  };
  // as colunas do quadro recolhidas ou abertas (a Entregue, sobretudo) vêm como a pessoa as deixou e o servidor guarda
  const [colunasRecolhidas, setColunasRecolhidas] = useState<ColunasRecolhidas>(colunasRecolhidasLembradas);
  const mudarColunasRecolhidas = (novas: ColunasRecolhidas) => {
    setColunasRecolhidas(novas);
    void lembrarColunasRecolhidas(novas);
  };
  const tomDe = useTomDasEtiquetas(!edicao);
  const mudarOQuadro = (e: EscolhaDoQuadro, guardar = true) => {
    setQuadro(e);
    if (guardar) void lembrarOQuadro(e);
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
    // o card do pedido nasce à vista (#266): o bloco dele abre, se estava recolhido
    const novo = s.resposta.producao;
    if (novo) {
      const { abertas: agora, maximo: lugar } = abertasParaOPedido.current;
      const bloco = blocoDoCard(novo);
      if (!agora.includes(bloco)) setAbertas(abrirAPraca(agora, bloco, lugar));
    }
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
  /** As ações do card; `bloco`, o bloco do Kanban em que ele está (o arrasto só solta nele). */
  const acoes = (c: CardDaProducao, bloco = ''): Acoes | null => {
    if (!mexe) return null;
    // #395: pegar, voltar e entregar são de quem atribui arte na praça e do designer do card (o servidor confere)
    if (!edicao && !pode('producoes', c.praca) && !podeMexerNaArte({ podeAtribuir: false, voce: designer, designers: c.designers })) return null;
    const a = etapa.acoes(c, { arrastar: (sim) => setArrasto(sim ? { card: c, bloco, sobre: null } : null) });
    // no celular, só os botões (#112); #402: no computador e no tablet, sem as setas (o arrasto e ← e →), e o "+" que
    // pega ou entra junto. Nas Produções da edição (sem o "+"), os botões continuam
    const mais = edicao ? null : maisDoCard({ etapa: c.etapa, designers: c.designers, voce: designer, mexe: true });
    const comVoce = !edicao && !!designer && c.designers.some((d) => nomeComparavel(d) === nomeComparavel(designer));
    // a edição volta para a Entrada pela etapa (não há designers de quem sair, #567)
    const daEdicao = edicao ? { para: BOTOES_DO_CARD[c.etapa], sairDoCard: undefined, reabrir: undefined } : {};
    return { ...a, ...daEdicao, fazer: (para) => mudar(c, para), arrastar: noCelular ? null : a.arrastar, botoes: noCelular || edicao, mais, juntar: () => etapa.juntar(c), ...(comVoce ? { sair: () => etapa.sairDoCard(c) } : {}) };
  };
  /** #520: por que a pessoa não muda a etapa deste card pelo arrasto do quadro (null: muda). */
  const recusaDeMudar = (c: CardDaProducao): string | null => {
    if (edicao) return !mexe ? 'Você não muda a etapa dos cards desta praça.' : etapa.acoes(c).indo ? 'O card ainda está mudando: espere um instante.' : null;
    if (!designer) return lido?.voce.porQue ?? 'Para mudar a etapa, o seu e-mail precisa estar no seu cadastro de designer.';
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
  /** O card do quadro (#520): o card leve, com as ações (sem as setas e sem o arrasto de antes: o quadro arrasta). */
  const cardDoQuadro = (c: CardDaProducao, o: { sigla: boolean; densidade: 'card' | 'linha'; etapa?: boolean }) => {
    const a = acoes(c);
    const de = [c, hoje, atrasou(c), abrirAProducao, pracasRegistradas(), coresDasPessoas, pode('producoes', c.praca), podeDefinirPrazo(c), o.sigla, o.densidade, o.etapa, tomDe, !!a, a?.indo, a?.mais, !!a?.sair, !!a?.sairDoCard, !!a?.reabrir];
    const chave = `${c.id}|${o.densidade}|${o.sigla}`;
    const antes = cardsDesenhados.current.get(chave);
    if (antes && antes.de.every((x, i) => x === de[i])) return antes.card;
    const agora = () => acoesAgora.current(c);
    const daVez = a && {
      ...a,
      arrastar: null,
      // nas Produções da edição, os botões da etapa continuam no card (o card aberto não tem o Produzir)
      botoes: edicao,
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
    void lembrarAOrdemDosCards(podarAOrdemDosCards(o, new Set(lido ? todosOsCards(lido).map((c) => c.id) : [])));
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
  const blocosDasPracas = vista ? naOrdem(vista.blocos, ordem) : [];
  const pracas = blocosDasPracas.map((b) => b.praca);
  // a praça sem nenhuma Produção (#284) não abre: fica na pilha das recolhidas e não ocupa o lugar de uma aberta
  const vazias = new Set(blocosDasPracas.filter(blocoVazio).map((b) => b.praca));
  const pracasQueAbrem = pracas.filter((p) => !vazias.has(p));
  // os agrupamentos (#223, #239): por praça, os blocos de sempre (na ordem da pessoa, com os filmes e os VTs, #217); por
  // designer e por atração, os mesmos cards (com os filtros e a campanha) em grupos. No Kanban, cada grupo é um bloco com
  // as colunas da etapa; na Lista, um grupo com as linhas
  const cardsAVista = vista && !porPraca ? todosOsCards(vista) : [];
  const grupos = porPraca ? gruposPorPraca(blocosDasPracas) : escolha.agrupamento === 'designer' ? gruposPorDesigner(cardsAVista, designer) : gruposPorAtracao(cardsAVista, categoriaDaAtracao);
  const blocos = porPraca ? blocosDasPracas : blocosDosGrupos(grupos);
  const caixaDosGrupos = useRef<HTMLDivElement>(null);
  const pagina = useRef<HTMLElement>(null);
  // #507: a rolagem de dentro da tela, guardada para a volta
  useEffect(() => (pagina.current ? guardarRolagens(pagina.current, rolagens.current) : undefined), []);
  /* #210: a tela abre com o que couber expandido. A medida é uma só, na chegada (antes de pintar): quantas praças abertas
     cabem na largura da área, com as outras fechadas ao lado (as larguras vêm do CSS: --bloco-min, --bloco-recolhido e o
     vão). No celular, uma embaixo da outra, o máximo. */
  const [cabem, setCabem] = useState<number | null>(comoEstava ? comoEstava.cabem : null);
  useLayoutEffect(() => {
    const el = area.current;
    if (cabem !== null || !el || !blocosDasPracas.length || buscando) return;
    if (noCelular) return setCabem(PRACAS_ABERTAS_NO_CELULAR);
    const cs = getComputedStyle(el);
    const largura = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    setCabem(quantasCabem(largura, pracasQueAbrem.length, { aberta: parseFloat(cs.getPropertyValue('--bloco-min')) || 0, fechada: parseFloat(cs.getPropertyValue('--bloco-recolhido')) || 0, vao: parseFloat(cs.columnGap) || 0 }));
  });
  // A-S3 (#629): a largura da área dos blocos e as medidas das colunas (os tokens do CSS), relidas quando a área muda de
  // largura (a área existe só no Kanban da edição)
  const [medidasDaArea, setMedidasDaArea] = useState<(Omit<MedidasDaArea, 'pilha'> & { largura: number; recolhido: number }) | null>(null);
  const temArea = !noQuadro && escolha.visualizacao === 'kanban' && !!lido && !erro;
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    const medir = () => {
      const cs = getComputedStyle(el);
      const px = (v: string) => parseFloat(cs.getPropertyValue(v)) || 0;
      const nova = { largura: el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), coluna: { compacto: px('--coluna-compacta'), medio: px('--coluna-media'), completo: px('--coluna-completa') }, fina: px('--coluna-fina'), porDentro: px('--bloco-por-dentro'), vao: parseFloat(cs.columnGap) || 0, recolhido: px('--bloco-recolhido') };
      setMedidasDaArea((a) => (a && JSON.stringify(a) === JSON.stringify(nova) ? a : nova));
    };
    medir();
    const vigia = new ResizeObserver(medir);
    vigia.observe(el);
    return () => vigia.disconnect();
  }, [temArea]);
  // até a medida, nenhuma praça: elas chegam já com o que cabe, sem abrir e fechar (nem deslizar a largura) na chegada
  const aVista = porPraca && cabem === null ? [] : blocos;
  // #507: a tela lembrada (com a medida de antes, `cabem`) e, na volta, a rolagem de antes (a da página e a de dentro),
  // refeita antes de a tela aparecer, com as praças já desenhadas
  useEffect(() => {
    if (lidoDoServidor) telasLembradas.set(edicao, { tela: lidoDoServidor, pauta, abertas, cabem, rolagens: rolagens.current });
  }, [edicao, lidoDoServidor, pauta, abertas, cabem]);
  const rolou = useRef(!comoEstava);
  useLayoutEffect(() => {
    // só a edição, com os blocos das praças, espera a medida das praças abertas (o quadro não mede)
    if (rolou.current || !lido || (edicao && !pauta) || (!noQuadro && porPraca && cabem === null)) return;
    rolou.current = true;
    window.scrollTo(0, volta?.rolagem ?? 0);
    // o quadro acaba de abrir as colunas (a altura da página cresce depois): rola de novo assim que a página couber
    if (volta?.rolagem) rolarQuandoCouber(volta.rolagem);
    if (pagina.current) refazerRolagens(pagina.current, rolagens.current);
  });
  // #419: os Filmes e os VTs (#282) abrem junto com as praças; só no corte (o máximo do celular, o lugar que sobra para
  // as recolhidas) ficam por último. #284: o que a pessoa abriu (com a ordem dela guardada) vale como as outras praças,
  // na ordem dela
  const porUltimo = blocosDasPracas.filter((b) => b.semOpcao && (!ordem.length || recolhidosLembrados.includes(b.praca))).map((b) => b.praca);
  // (a praça que saiu da tela, numa releitura, não conta entre as abertas)
  // #412: no computador, sem limite de praças abertas (a área rola para o lado); no celular, como antes, até 3
  const maximo = noCelular ? PRACAS_ABERTAS_NO_CELULAR : Infinity;
  const abertasAgora = (abertas ?? (filtros.meus ? abertasComOsMeus(blocosDasPracas, recolhidosLembrados, cabem ?? 0, maximo) : abertasNoComeco(pracasQueAbrem, recolhidosLembrados, cabem ?? 0, porUltimo, maximo))).filter((p) => pracasQueAbrem.includes(p));
  /** O bloco do Kanban aberto: a praça (#412: todas no computador; no celular, até 3) ou o grupo (todos, menos os que a
      pessoa recolheu, #239). */
  const abertasParaOPedido = useRef({ abertas: abertasAgora, maximo });
  abertasParaOPedido.current = { abertas: abertasAgora, maximo };
  // #350: na busca, abrem as praças com achados (as abertas primeiro; no celular, até 3) e os grupos com achados; sem
  // mudar o que a pessoa deixou aberto
  const abertasNaTela = buscando ? [...abertasAgora, ...pracasQueAbrem.filter((p) => !abertasAgora.includes(p))].slice(0, Math.max(abertasAgora.length, maximo)) : abertasAgora;
  const gruposSemAchado = new Set(grupos.filter((g) => g.secoes.every((x) => !x.cards.length) && !g.entregues.length).map((g) => g.chave));
  const gruposComEntregues = new Set(grupos.filter((g) => g.entregues.length > 0).map((g) => g.chave));
  const aberto = (chave: string) => (porPraca ? abertasNaTela.includes(chave) : !(buscando ? gruposSemAchado : gruposRecolhidos).has(chave));
  /** A divisória do dia recolhida (#284); na busca (#350), todas abertas: o achado antigo fica à vista. */
  const recolhidoNoDia = (bloco: string, k: ColunaDoBloco, dia: string | null) => !buscando && diaRecolhido(bloco, k, dia, hoje, diasEscolhidos);
  const nNaBusca = buscando && vista ? todosOsCards(vista).length : 0;
  // S7 (auditoria, 12/12/2026): na arte, a busca que não achou nada fica no lugar do quadro, com o NadaNaBusca
  const nadaNaBusca = noQuadro && buscando && !nNaBusca && !naBusca.erro;
  const topoDaBusca = buscaAtiva && !(nadaNaBusca && !naBusca.buscando);
  /** Recolher ou mostrar o bloco da praça (#113): muda na hora, e o servidor guarda para a pessoa. No celular, abrir a
      quarta fecha a aberta há mais tempo (#159; #412: no computador, não há limite); as fechadas são as recolhidas. #284: a que abre vai para a primeira posição das
      abertas (a ordem fica guardada); a vazia não abre. */
  const alternar = (praca: string) => {
    if (abertasAgora.includes(praca)) return mudarAsAbertas(pracas.filter((p) => p !== praca && abertasAgora.includes(p)), true);
    if (vazias.has(praca)) return;
    mudarAsAbertas(naFrente(pracas.filter((p) => abertasAgora.includes(p)), praca), true);
  };
  /** As praças abertas, na ordem da tela (#284): as que entram abrem (passando do máximo, fecha a aberta há mais tempo),
      as que saem fecham, e a ordem das abertas vale na ordem inteira. `guardar`: o servidor guarda para a pessoa. */
  function mudarAsAbertas(novas: readonly string[], guardar: boolean) {
    let n = abertasAgora.filter((p) => novas.includes(p));
    for (const p of novas) if (!abertasAgora.includes(p)) n = abrirAPraca(n, p, maximo);
    const novaOrdem = ordemComAsAbertas(pracas, novas);
    setAbertas(n);
    setOrdem(novaOrdem);
    if (!guardar) return;
    void lembrarRecolhidos(pracas.filter((p) => !n.includes(p)));
    void lembrarOrdemDasPracas(novaOrdem);
  }
  // as abertas, na ordem da pessoa; as recolhidas, na pilha à esquerda, na ordem das praças (#284)
  const blocosAbertos = aVista.filter((b) => aberto(b.praca) && !(porPraca && vazias.has(b.praca)));
  const pilha = porPraca ? naOrdemDaPilha((vista?.blocos ?? []).filter((b) => !blocosAbertos.includes(b) && aVista.some((x) => x.praca === b.praca))) : aVista.filter((b) => !blocosAbertos.includes(b));
  // arrumar as praças arrastando (#159): a ordem das abertas muda na hora; solta, o servidor guarda. #284: a recolhida
  // arrastada para fora da pilha abre no lugar onde fica
  const reordenar = useReordenar(area, blocosAbertos.map((b) => b.praca), noCelular ? 'y' : 'x', (o) => mudarAsAbertas(o, false), (o) => mudarAsAbertas(o, true));
  /** Recolher ou abrir a divisória do dia (#284): muda na hora, e o servidor guarda para a pessoa. */
  const alternarDia = (bloco: string, k: ColunaDoBloco, dia: string | null) => {
    const n = lembrarODia(diasEscolhidos, bloco, k, dia, !diaRecolhido(bloco, k, dia, hoje, diasEscolhidos), hoje);
    setDiasEscolhidos(n);
    void lembrarOsDias(n);
  };
  /** #440: o tamanho dos cards de cada coluna de um bloco na tela (no celular, como antes: os de início, sem o botão) e o
      girar, que vale na hora e o servidor guarda para a pessoa. #457: por praça (nos outros agrupamentos, por bloco):
      girar numa praça não mexe nas outras. */
  const tamanhosDoBloco = (praca: string): TamanhosDasColunas => (noCelular ? TAMANHOS_DE_INICIO : tamanhosDaPraca(tamanhosLembrados, praca));
  // A-S3 (#629): com largura sobrando, as colunas vazias das abertas abrem, na ordem, enquanto couberem (no celular, não)
  const comAsVaziasAbertas = new Set(
    !noCelular && medidasDaArea
      ? pracasComAsVaziasAbertas(
          medidasDaArea.largura,
          blocosAbertos.map((b) => ({ praca: b.praca, vazias: colunasFinas(b, { arrasto: null }), tamanhos: tamanhosDoBloco(b.praca) })),
          { ...medidasDaArea, pilha: pilha.length ? medidasDaArea.recolhido : 0 },
        )
      : [],
  );
  // #638: na praça com as vazias abertas, a vazia vai até a largura da mais estreita com cards
  const tamanhosNaTela = (b: BlocoDaPraca): TamanhosDasColunas =>
    comAsVaziasAbertas.has(b.praca) ? tamanhosComAsVaziasAbertas(colunasFinas(b, { arrasto: null }), tamanhosDoBloco(b.praca)) : tamanhosDoBloco(b.praca);
  const girarTamanho = (praca: string, k: ColunaDoBloco) => {
    const n = girarNaPraca(tamanhosLembrados, praca, k);
    setTamanhos(n);
    void lembrarOsTamanhos(n);
  };
  /** Os cards à vista na coluna do bloco aberto: sem os das divisórias recolhidas (#284). */
  const cardsVisiveis = (b: BlocoDaPraca, k: ColunaDoBloco) => {
    // #402: a seção "Em aprovação" da Produzindo (sempre aberta) e, embaixo, os dias
    const { emAprovacao, outros } = secaoDaColuna(k, b.colunas[k]);
    return [...(recolhidoNoDia(b.praca, k, SECAO_EM_APROVACAO) ? [] : emAprovacao), ...diasDaColuna(outros, k, hoje).flatMap((d) => (recolhidoNoDia(b.praca, k, d.dia) ? [] : d.cards))];
  };
  // a rolagem da área (#167): o cabeçalho da coluna baixa e a fenda aparece sobre o que rolou
  useRolagemDosBlocos(area);
  // #452: a troca do tamanho dos cards de uma coluna desliza numa só transição (as larguras, no CSS; os cards, aqui)
  // (a chave de cada coluna é "praça/coluna": a troca sabe qual coluna de qual praça mudou)
  useTrocaDeTamanho(area, Object.fromEntries(blocos.flatMap((b) => COLUNAS_DO_BLOCO.map((k) => [`${b.praca}/${k}`, tamanhosDoBloco(b.praca)[k]]))));
  // o deslize (#159): a praça que muda de lugar, e o card que muda de coluna (e os vizinhos que abrem o espaço)
  // #284: também a praça que abre (da pilha para a frente das abertas) e a que fecha (de volta ao lugar dela na pilha)
  useDeslize(area, '.prod-bloco:not(.levantado)', 'data-praca', `${pilha.map((b) => b.praca).join('\n')}|${blocosAbertos.map((b) => b.praca).join('\n')}`);
  // o card que muda de coluna (ou de bloco: o filme que ganhou designer, #217) desliza; o que entra ou sai da tela abre ou
  // fecha a vaga (as Vagas da coluna), sem a chegada daqui. #179: num filtro, que é um gesto da pessoa, todos deslizam
  // (na Lista, todos os cards estão na tela, também os dos recolhidos, dentro da dobra)
  const aVistaAgora = new Set(blocos.flatMap((b) => (!kanban ? COLUNAS_DO_BLOCO.flatMap((k) => b.colunas[k].map((c) => c.id)) : aberto(b.praca) ? COLUNAS_DO_BLOCO.flatMap((k) => cardsVisiveis(b, k).map((c) => c.id)) : [])));
  const aVistaAntes = useRef<ReadonlySet<string>>(new Set());
  const deslizam = new Set([...aVistaAgora].filter((id) => aVistaAntes.current.has(id)));
  useLayoutEffect(() => {
    aVistaAntes.current = aVistaAgora;
  });
  useDeslize(
    area,
    '.vaga-y:not(.saindo) > .vaga-dentro > .prod-card',
    'data-producao',
    blocos.map((b) => (aberto(b.praca) ? COLUNAS_DO_BLOCO.map((k) => cardsVisiveis(b, k).map((c) => c.id).join(',')).join('/') : '')).join('|'),
    { chegada: false, semCorte: '.prod-coluna', ...(refiltrou ? { maximo: Infinity } : {}) },
  );
  // #223: na Lista, o mesmo: o card que muda de grupo ou de parte desliza; o que entra ou sai abre ou fecha a vaga
  useDeslize(
    caixaDosGrupos,
    '.vaga-y:not(.saindo) > .vaga-dentro > .prod-card',
    'data-producao',
    grupos.map((g) => `${g.chave}:${[...g.secoes.map((x) => x.cards), g.entregues].map((cs) => cs.map((c) => c.id).join(',')).join('/')}`).join('|'),
    { chegada: false, esmaecer: false, ...(refiltrou ? { maximo: Infinity } : {}) },
  );
  // #223, #239: trocar a visualização ou o agrupamento leva cada card do lugar de antes para o novo (o que não estava à
  // vista chega subindo); com o movimento reduzido, nada anima
  useDeslize(pagina, '.prod-card[data-producao]', 'data-producao', `${escolha.visualizacao}/${escolha.agrupamento}`, { maximo: Infinity, esmaecer: false, semCorte: '.prod-coluna' });
  // #285: a troca do filtro das prioridades é de estalo: os blocos remontam (a `key`) e o deslize dos cards que ficaram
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
  /* O espaço pega o card (#161): o card sob o mouse, se ele tem o "Produzir" à mão (a pessoa ligada a um designer, o card
     na Entrada, sem mudança a caminho). Num campo de texto, num diálogo (a Produção aberta) ou com o
     foco num botão ou num link, o espaço é do que tem o foco. */
  const pegarPeloEspaco = useRef<(id: string) => void>(() => {});
  pegarPeloEspaco.current = (id) => {
    const c = lido?.blocos.flatMap((b) => b.colunas.entrada).find((x) => x.id === id);
    const a = c && acoes(c);
    if (c && a && !a.indo && a.para.includes('produzindo')) mudar(c, 'produzindo');
  };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.metaKey || e.ctrlKey || e.altKey || emCampo(e)) return;
      const sob = [...document.querySelectorAll<HTMLElement>('.prod-card:hover')].pop();
      if (!sob) return;
      // com o foco num botão ou num link, o espaço aperta ele, como sempre
      if ((e.target as HTMLElement | null)?.closest?.('button, a, summary')) return;
      // a página não rola: o espaço é o "Produzir"
      e.preventDefault();
      if (!e.repeat) pegarPeloEspaco.current(sob.dataset.producao ?? '');
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);
  // com a busca aberta, o Esc fora do campo também limpa (o do campo já limpa, e o da Produção aberta só fecha ela)
  useEffect(() => {
    if (!buscaAtiva || algumAberto) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && !emCampo(e) && setBusca('');
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [buscaAtiva, algumAberto]);
  /** Nos grupos (#223), os mesmos botões, sem arrastar: não há colunas para soltar. */
  const acoesNosGrupos = (c: CardDaProducao): Acoes | null => {
    const a = acoes(c);
    return a && { ...a, arrastar: null, botoes: true };
  };
  /** O bloco da tela (o da pilha ou o aberto), com o que ele faz. */
  const blocoDaTela = (b: BlocoDaPraca, i: number) => (
    <Bloco
      key={`${b.praca || '—'}:${doFiltro}`}
      b={b}
      hoje={hoje}
      acoes={(c) => acoes(c, b.praca)}
      solta={solta}
      pedir={pedir && (porPraca ? (b.semOpcao || pode('pedir-arte', b.praca) ? pedir : undefined) : (_praca, el) => pedir('', el))}
      bloco={{
        recolhido: !blocosAbertos.includes(b),
        alternar: () => (porPraca ? alternar(b.praca) : alternarNo(setGruposRecolhidos)(b.praca)),
        abrir: abrirAProducao,
        levantado: porPraca && reordenar.levantada === b.praca,
        arrastar: reordenar.iniciar(b.praca),
        cascata: chegando ? i : 0,
        deslizam,
        ordenavel: porPraca,
        vazio: blocoVazio(b),
        diaRecolhido: (k, dia) => recolhidoNoDia(b.praca, k, dia),
        alternarDia: (k, dia) => alternarDia(b.praca, k, dia),
        tamanhos: tamanhosNaTela(b),
        girarTamanho: noCelular ? null : (k) => girarTamanho(b.praca, k),
        vaziasAbertas: comAsVaziasAbertas.has(b.praca),
      }}
    />
  );
  const solta: Soltar = {
    arrasto,
    sobre: (k) => setArrasto((a) => a && { ...a, sobre: k }),
    soltar: (k) => {
      const a = arrasto;
      setArrasto(null);
      if (a && a.card.etapa !== k) mudar(a.card, k);
    },
  };

  return (
    <VoceNasProducoes.Provider value={voce || null}>
      {/* a cor das bolinhas: os designers da tela; na edição (#402), as pessoas da pauta (os editores com o e-mail) */}
      <PessoasNasProducoes.Provider value={(edicao ? pauta?.pessoas : lido?.pessoas) ?? SEM_PESSOAS}>
      <EdicaoNasProducoes.Provider value={edicao}>
      <PrazoNaTela.Provider value={prazo.definir}>
    <div className="pagina producoes">
      {topo}
      <main ref={pagina} className="prod-pagina">
        <div className={noQuadro ? 'prod-cabeca so-leitor' : 'prod-cabeca'}>
          <div className="prod-titulo">
            {/* #520: nas Produções da arte, o título fica só para o leitor de tela */}
            <TituloDaPagina className={noQuadro ? 'prod-titulo-leitor' : undefined}>Produções</TituloDaPagina>
          </div>
          {lido && (
            <span className="prod-ferramentas">
              {/* na edição, a visão, o agrupamento e os filtros ficam aqui; na arte, na Dock (#521) */}
              {!noQuadro && (
                <>
                  {/* a visão e o layout (#223): a opção que não está escolhida mostra só o ícone */}
                  <span className="prod-visoes">
                    <SeletorComIcones className="prod-visualizacao" rotulo="Visualização" dado="visualizacao" opcoes={OPCOES_DA_VISUALIZACAO} escolhida={escolha.visualizacao} escolher={(visualizacao) => escolher({ visualizacao })} />
                    <SeletorComIcones className="prod-agrupamento" rotulo="Agrupamento" dado="agrupamento" opcoes={OPCOES_DO_AGRUPAMENTO_NA_EDICAO} escolhida={escolha.agrupamento} escolher={(agrupamento) => escolher({ agrupamento })} />
                  </span>
                  {/* os filtros (#217): a pílula dos filtros, a mesma das Pessoas; "meus cards" só para quem tem a pessoa ligada */}
                  {contas && (
                    <span className="prod-filtros" role="group" aria-label="Filtrar as produções">
                      {editor && (
                        <PilulaDeFiltro ligado={filtros.meus} n={contas.meus} alternar={() => alternarFiltro('meus')}>
                          meus cards
                        </PilulaDeFiltro>
                      )}
                      {/* #285: as prioridades, a mesma pílula (e o mesmo filtro) da Agenda da fila */}
                      <PilulaDeFiltro ligado={prioridades.ligado} n={nPrioridades} alternar={prioridades.alternar}>
                        prioridades
                      </PilulaDeFiltro>
                    </span>
                  )}
                  {/* o Pedido avulso (#211) na Lista, onde não há a coluna Entrada; no Kanban, o "+ pedido" fica na Entrada de cada bloco */}
                  {pedir && !kanban && (
                    <button type="button" className="botao prod-pedir-topo" onClick={(e) => pedir('', e.currentTarget)}>
                      + pedido
                    </button>
                  )}
                </>
              )}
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
            {/* a largura de cada bloco: o aberto cresce para ocupar a sobra; o recolhido, uma coluna estreita (#113). As
                duas formas têm o mesmo jeito (o mínimo e a fração), para a largura deslizar ao abrir e fechar (#159) */}
            {/* #350: a busca filtra a visualização escolhida; em cima, o que achou (o topo dos achados), sem trocar a tela */}
            {/* S10: o topo dos achados abre a vaga dele, e o quadro desce junto. S7: na arte, a busca sem nada mostra o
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
            {noQuadro && vista && vistaNasPracas && contas && (
              <DockDasProducoes
                layout={{ opcoes: OPCOES_DA_VISUALIZACAO, escolhida: escolha.visualizacao, escolher: (visualizacao) => escolher({ visualizacao }) }}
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
                  vencidosNaFrente={vencidosNaFrente}
                  sempreAsTres={edicao}
                  abrir={abrirAProducao}
                  juntar={edicao ? undefined : { pode: podeJuntar, abrir: (sai, fica) => setJuntando({ sai, fica }) }}
                  pedir={pedir}
                  aviso={(nadaNaBusca && <NadaNaBusca termo={naBusca.termo} onde={edicao ? 'nas claquetes da pauta destes dias' : 'nem nas entregues há mais tempo'} className="prod-nada-na-busca" />) || avisoDosFiltros || undefined}
                  buscando={buscando}
                  revelar={revelar}
                  cardAberto={aberta?.card.id ?? naPauta?.linha.id ?? daConversa}
                  aoRevelar={() => setRevelar(undefined)}
                />
              </DockDasProducoes>
            )}
            {!noQuadro && !kanban && avisoDosFiltros}
            {!noQuadro && !kanban && (
              <GruposDasProducoes
                key={doFiltro}
                caixa={caixaDosGrupos}
                grupos={grupos}
                pessoas={edicao ? 'pessoas' : undefined}
                buscando={buscando}
                voce={edicao ? null : designer}
                agora={Date.now()}
                deslizam={deslizam}
                recolhidos={buscando ? gruposSemAchado : gruposRecolhidos}
                alternar={alternarNo(setGruposRecolhidos)}
                entreguesAbertos={buscando ? gruposComEntregues : entreguesAbertos}
                alternarEntregues={alternarNo(setEntreguesAbertos)}
                card={(c, forma) => <CardDaTela como="div" c={c} hoje={hoje} acoes={acoesNosGrupos(c)} abrir={(el) => abrirAProducao(c, el)} forma={forma} />}
              />
            )}
            {!noQuadro && kanban && (
            <div
              ref={area}
              className={`prod-blocos${reordenar.levantada ? ' reordenando' : ''}`}
              // #239: o mínimo de cada bloco aberto vem das colunas dele (as largas e as finas); passou da largura, a área rola.
              // #284: as recolhidas numa coluna só, à esquerda
              // #317: com os filtros escondendo tudo, o aviso ocupa o lugar das abertas, ao lado da pilha
              style={{ gridTemplateColumns: [...(pilha.length ? ['var(--bloco-recolhido)'] : []), ...blocosAbertos.map((b) => larguraDaPraca(colunasFinas(b, solta, comAsVaziasAbertas.has(b.praca)), tamanhosNaTela(b))), ...(avisoDosFiltros ? ['minmax(0, 1fr)'] : [])].join(' ') }}
            >
              {pilha.length > 0 && (
                <div ref={pilhaNaTela} className="prod-pilha" aria-label="As praças recolhidas">
                  {pilha.map((b, i) => blocoDaTela(b, i))}
                </div>
              )}
              {avisoDosFiltros}
              {blocosAbertos.map((b, i) => blocoDaTela(b, pilha.length + i))}
            </div>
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
