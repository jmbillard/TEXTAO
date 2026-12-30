import { createContext, Fragment, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAoMudar } from './aoVivo';
import { apelidoDaProducao, useApelidos } from '../dados/apelidos';
import type { AlvoDoApelido, ArtesDaAberta } from '../dados/armazenamento';
import { entregasDoCard, estadoPelasVersoes, versoesDoPedidoDaEdicao, type VersaoNaPauta } from '../modelo/transformacoes';
import { CaminhosDoCard } from './CaminhosDaArte';
import { artesLeves, esquecerAAdiantada, leituraRapida } from './adiantarProducao';
import {
  funcaoDeQuemUsa,
  armazenamento,
  lembrarSecaoDoCard,
  lerArtesDaAberta,
  lerProducaoAberta,
  marcarCardAberto,
  escreverNotaDaAlteracao,
  lerEscolhasDaArte,
  mudarEtiquetaDaArte,
  mudarEtiquetaDaEdicao,
  desfazerEtapaDaProducao,
  mudarEdicaoDaClaquete,
  mudarEtapaDaProducao,
  mudarAtracaoDaProducao,
  mudarCampanhaDaProducao,
  mudarDesignerDaProducao,
  novaCampanhaNaProducao,
  apagarCampanha,
  pode,
  secoesDoCardAbertas,
  anexarNoCard,
  mudarAnexoDoCard,
  porNoCardDaConversa,
  type AnexoDoCard,
  type ArteDoCard,
  type ArteEmDuvida,
  type ProducaoAberta as Lida,
  type RespostaDoCardAberto,
  mudarCaminhoDoCard,
  mudarDescricaoDoCard,
  mudarFilmeDoCard,
  lerTextoDoCard,
  textoDoCardLembrado,
  type TextoDoCard,
} from '../dados/armazenamento';
import { BarraDoTextoRecolhido, TextoDoRoteiroNoCard } from './TextoDoCard';
import { useArteAcesa } from './arteAcesa';
import { useTelaDeCelular, useTelaDeitada } from './faixa';
import { ehAClaquete, NomeDaClaquete, versoesDoCard } from './Apelido';
import { CardAberto, ExpandirOCardAberto, FecharOCardAberto } from './CardAberto';
import { CaixinhaDoDesfazer } from './desfazer';
import { useMarcarVersao } from './VersoesDaClaquete';
import { comUsarADoRoteiro, textoDoDesfazer, useArtesDoCard } from './artesDoCard';
import { BotaoDaConversa, PainelDaConversa, useConversa } from './ConversaDoCard';
import { apagarOCard, fraseDoApagar } from './apagarDoCard';
import { DialogoEntreCards } from './EntreCards';
import { useFecharCardAberto } from './CardAberto';
import { atracaoAVista } from '../modelo/filmeNoCard';
import type { ComentarioDoCard } from '../modelo/comentariosDoCard';
import { EtiquetaDaCampanha } from './EtiquetaDaCampanha';
import { campanhasParaLigar, type CampanhaDoCard } from '../modelo/campanhas';
import { MenuLigar, SeletorDeAtracao, SeletorFlutuante, atracaoSugerida } from './pecasDosCadastros';
import { useCadastroDeAtracao } from './cadastroDeAtracao';
import { ArteDaProducao, ListaDasArtes } from './ArteDaProducao';
import { BolinhasDaArte } from './BolinhasDaArte';
import { linhaDoTempoDaProducaoAberta } from '../modelo/linhaDoTempo';
import { LinhaDoTempoDoCard, TempoNoPe } from './LinhaDoTempoDoCard';
import { CaixaQueSobe } from './CaixaQueSobe';
import { ROTULO_DA_COLUNA, type CardDaProducao, type ColunaDoBloco } from '../modelo/producoesPorPraca';
import { PrazoDoCard, useDefinirPrazo } from './PrazoDaProducao';
import { useDesdeDaMarca } from './riscos';
import { Icone, type NomeIcone } from './icones';
import { ValorDoSeletor } from './ValorDoSeletor';
import { SeloDaPraca } from './SeloDaPraca';
import { Vagas } from './vagas';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { BolinhaDeEstado, Interruptor, RelativoAMao, tracoDe, Vazio } from './pecas';
import { BalaoDeEscolha } from './BalaoDeEscolha';
import { Bolinha, ArtesEmDuvida, ArtesForaDoCard, ComPosterDoFilme, FaltaRevisar, ListaDeAlteracoes, MaisArte, PessoaNoCard, TituloDoCard, type PessoaDoCard } from './pecasDoCard';
import { GrifoDaPrioridade } from './GrifoDaPrioridade';
import { EtiquetasDoCard, type EtiquetaComTom } from './Etiquetas';
import { automaticasDaArte, automaticasDaEdicao, etiquetaComparavel } from '../modelo/etiquetas';
import { contaAsProntas, contaDasProntas, oQueFaltava, separarAsAlteracoes, textoDoQueFaltava } from '../modelo/alteracoes';
import { nomeDaColada, recusaDoAnexo } from '../modelo/anexosDoCard';
import type { ArquivoDaConversa } from '../modelo/arquivosDaConversa';
import { REGRA_DAS_BASES } from '../modelo/basesDaEdicao';
import { ajusteCom, caminhosVazios, type QualCaminho, type SubpastaDaSaida } from '../modelo/caminhosDoCard';
import { ondeVaiOTituloDoTexto } from '../modelo/exportar';
import { AnexosDoCard } from './AnexosDoCard';
import { adiantarTela, DescricaoDoCard } from './telasSobDemanda';
import { descricaoOuNada } from '../modelo/descricaoEmBranco';
import { lembraASecao, ORDEM, type FuncaoNoCard, type SecaoDoCard } from '../modelo/secoesDoCard';
import { arranjoDoCard, colunasDoCorpo } from '../modelo/arranjoDoCard';
import { useCabecaDoCard } from './cabecaDoCard';
import { useTrocaDoRoteiro } from './trocaDoRoteiro';
import { MenuDeContexto, type ItemDoMenu } from './MenuDeContexto';
import { FilmeDoCard } from './FilmeDoCard';
import { edicaoMaisProxima, entradasDaEdicao, trechosDosDias, type EntradaDaEdicao } from '../modelo/entradasDaEdicao';
import { nomeESeloNaTela, type VersoesDaChamada } from '../modelo/versoesDoRoteiro';
import { useCodigoDasVersoes } from './CodigoDasVersoes';
import { diaComASemana, diaEscrito as diaRelativo } from '../modelo/prazo';
import { tempoDoRoteiro } from '../modelo/trecho';
import { pessoaPeloNome } from '../modelo/cardResumido';
import { seloCurto } from '../modelo/vocabularios';
import { hashDaPauta } from './pecasDaPauta';
import './cardUniversal.css';

/* O card aberto universal (#233; o protótipo aprovado na rodada 2): um card só para a claquete da Pauta e para a
   Produção, no CardAberto (cresce do card clicado e volta para ele). No computador, duas colunas: a larga leva as seções
   da função de quem olha (o designer: Artes, Alterações e Caminhos; o editor: Edição, Caminhos e Roteiro) e a
   estreita, a ficha (Atração, Campanhas, Designers) e o resto (os Anexos em lista, o roteiro primeiro, #260); no tablet e no celular, uma coluna só. Cada seção tem o
   rótulo à esquerda (com o contador junto) e recolhe; o card guarda, por pessoa e por função, as que ela abriu ou
   fechou. A linha do tempo vem embaixo, na largura toda.
   Em cima, o estado com a bolinha e a etiqueta da prioridade; o título é a claquete (o código das versões segue a
   preferência), e o clique nele edita o apelido; a versão só a partir da V2 (ou de uma letra); numa linha, a praça, o
   prazo (só se existe; quem define vê "definir o prazo") e "vai ao ar". As pessoas são a bolinha das iniciais na cor
   fixa de cada uma; o clique abre o balão com o nome, o lugar da foto, o papel, o e-mail e, nos designers, "Tirar". O
   editor vem da Pauta (ninguém atribui) e o redator fica no Roteiro.
   Cada mudança aparece na hora e vai ao servidor (o Trello e o evento); recusada, volta atrás e diz o motivo. O espelho
   no Trello não aparece: só o aviso quando ele falha. As Alterações (#234) têm a lista própria; os Anexos (#235), a
   grade do AnexosDoCard (colar, soltar ou escolher o arquivo). */

/** A linha da Pauta em que a claquete está, como a EDIÇÃO mostra (#439: as seguidas do mesmo editor juntas). */
export interface LinhaDoCardNaPauta {
  dia: string;
  editor: string;
  claquete: string;
  turno: { inicio: string; fim?: string } | null;
  /** o estado da edição (#233), quando não é a Entrada (na pauta) */
  edicao?: 'editando' | 'editada';
  /** as etiquetas da edição postas (#237), os ids da lista */
  etiquetas?: string[];
}

interface Props {
  /** a Produção */
  producao: string;
  /** o card como a tela de Produções o tem (a Pauta abre só pelo id: o card vem com a leitura) */
  card?: CardDaProducao;
  /** o card clicado: o painel cresce dele e volta para ele */
  origem: HTMLElement | null;
  /** a Produção já lida antes de abrir (o painel cresce já com a altura certa); sem ela, lê ao abrir */
  inicial?: Lida | null;
  hoje: string;
  /** o designer de quem está logado; sem ele, o da leitura (null: só olha) */
  voce?: string | null;
  /** os botões da etapa (Produzir, Entregar, Voltar), os mesmos do card da tela */
  etapa?: ReactNode;
  /** a recusa da mudança de etapa, para aparecer aqui também */
  recusa?: string;
  /** o card mudou no servidor: a tela mostra o novo */
  mudou?: (c: CardDaProducao) => void;
  fechar: () => void;
  /** da Pauta: as linhas da claquete (sem elas, as que a leitura achou) e o que mais a edição sabe (a ilha dividida, a
      estimativa dos dias que passaram, os avisos) */
  daPauta?: { linhas: LinhaDoCardNaPauta[]; extra?: ReactNode; voce?: string | null; posicao?: { dia: string; claquete: string; versoes?: readonly string[]; /** #504: as versões da claquete com a edição (montada ou não), de onde saem as entregas por versão */ entregas?: readonly VersaoNaPauta[]; rotulos?: Partial<Record<string, string>> }; mudou?: () => void };
  /** o apelido da claquete da Pauta (com ou sem roteiro); sem ele, o da Produção */
  alvoDoApelido?: AlvoDoApelido;
  /** o rosto do card: o da arte ou o da edição; sem ele, o da função de quem usa. Só muda o que aparece: quem pode o quê
      continua com as permissões */
  rosto?: FuncaoNoCard;
  /** abre com o título já no campo do apelido (o lápis do card da Pauta) */
  editarApelido?: boolean;
  /** as versões da claquete da Pauta (as à mão da claquete, sem roteiro); sem elas, as da Produção */
  versoes?: VersoesDaChamada;
  /** o que vem no começo do pé (o "Voltar ao resumo" do card resumido da Agenda, #241) */
  comecoDoPe?: ReactNode;
}

/** O estado da edição da claquete na posição da Pauta (#233): na pauta (a Entrada), editando ou editada. */
type EstadoDaEdicao = 'entrada' | 'editando' | 'editada';
const COLUNAS: readonly ColunaDoBloco[] = ['entrada', 'produzindo', 'entregue'];
/** O estado da edição mostrado com as mesmas etapas da arte: na pauta é a Entrada; editando, Produzindo; editada, Entregue. */
const ETAPA_DA_EDICAO: Record<EstadoDaEdicao, ColunaDoBloco> = { entrada: 'entrada', editando: 'produzindo', editada: 'entregue' };
const EDICAO_DA_ETAPA: Record<ColunaDoBloco, EstadoDaEdicao> = { entrada: 'entrada', produzindo: 'editando', entregue: 'editada' };
const NOTA_DA_EDICAO: Record<EstadoDaEdicao, string> = { entrada: 'na pauta', editando: 'editando', editada: 'editada' };
const FRASE_DA_EDICAO: Record<EstadoDaEdicao, string> = { entrada: 'de volta à Pauta', editando: 'editando', editada: 'marcada como editada' };

/** O texto lido que o card mostra: o com roteiro e documento; null sem ele; undefined quando ainda não foi lido. */
const textoQueVale = (t: TextoDoCard | undefined): TextoDoCard | null | undefined => (t === undefined ? undefined : t.roteiro && t.doc ? t : null);

/** A largura do card aberto universal no computador (#441: a mesma com e sem o texto do roteiro). */
const LARGURA = 1180;

/** #497: quanto o corpo do card espera a leitura rápida, escondido, antes de mostrar o "Lendo…" (a cabeça já aparece). */
const ESPERA_DO_CORPO_MS = 350;
/** #499: quem vê as Artes logo embaixo da Descrição (o designer): para ele, a lista das artes leve já mostra o corpo. */
const ARTES_NO_TOPO = new Set((Object.keys(ORDEM) as FuncaoNoCard[]).filter((f) => ORDEM[f].slice(0, ORDEM[f].indexOf('artes')).every((s) => s === 'descricao')));
/** #497: o que está escondido no card (a seção recolhida, a linha do tempo fechada) só é montado depois do primeiro
    desenho: o painel aparece antes, e o resto entra logo em seguida, sem nada à vista mudar. Fora do card aberto
    (a Secao da revisão, do card resumido), monta na hora. */
const DepoisDoPrimeiroDesenho = createContext(true);

/** Fica verdadeiro depois que o desenho saiu (dois quadros e o fim da tarefa), contado desde que `comecar` fica verdadeiro. */
function useDepoisDoPrimeiroDesenho(comecar = true) {
  const [ja, setJa] = useState(false);
  useEffect(() => {
    if (!comecar || ja) return;
    let vivo = true;
    const marcar = () => vivo && setJa(true);
    // a aba escondida não desenha quadros: o relógio garante
    const reserva = setTimeout(marcar, 600);
    const quadro = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (f: () => void) => setTimeout(f, 16);
    quadro(() => quadro(() => setTimeout(marcar, 0)));
    return () => {
      vivo = false;
      clearTimeout(reserva);
    };
  }, [comecar, ja]);
  return ja;
}

export function ProducaoAberta(props: Props) {
  return (
    <CardAberto origem={props.origem} titulo="prod-aberta-titulo" fechar={props.fechar} largura={LARGURA}>
      <ConteudoDaProducao key={props.producao} {...props} />
    </CardAberto>
  );
}

const diaCurto = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
/** O campo que acabou de mudar pisca de leve (a troca), esse tempo. */
const TROCA_MS = 450;
/** Os caminhos entram animados depois de ligar a atração, por esse tempo. */
const CAMINHOS_NOVOS_MS = 1600;

/** O balão aberto: a atração, o "+" dos designers, a campanha ou o balão de uma pessoa (o nome). */
type Menu = 'status' | 'etiquetas-arte' | 'etiquetas-edicao' | 'atracao' | 'atracao-convite' | 'designer' | 'campanha' | 'filme' | `pessoa:${string}` | `arte:${string}` | null;
/** O que a caixinha de desfazer do card aberto oferece agora (o tirar da campanha, o anexo…); o das artes (apagar,
    renomear, apontar, a alteração pronta) mora nas Artes do card (#479). */
interface Desfazivel {
  texto: ReactNode;
  vez: number;
  campanha?: CampanhaDoCard;
  /** a campanha nova pelo card (#350): o desfazer tira a ligação e, a criada agora, a campanha */
  novaCampanha?: { campanha: CampanhaDoCard; criada: boolean };
  /** a etiqueta posta ou tirada (#237): o desfazer faz o contrário */
  etiquetaArte?: { nome: string; poe: boolean };
  etiquetaEdicao?: { linha: LinhaDoCardNaPauta; id: string; nome: string; poe: boolean };
  /** o anexo tirado (#235): o desfazer devolve (e o espelho no Trello volta) */
  anexo?: AnexoDoCard;
  /** o comentário apagado da conversa (#246): o desfazer devolve */
  comentario?: ComentarioDoCard;
  /** o estado da edição mudado: o desfazer volta ao de antes */
  /** #418: `mudaram`, as letras que o servidor mudou de fato (o desfazer devolve só elas, cada uma como estava) */
  edicao?: { linha: LinhaDoCardNaPauta; antes: EstadoDaEdicao; mudaram?: readonly string[] };
  /** a etapa da arte mudada pelo estado do cabeçalho: o desfazer é o da etapa */
  etapa?: true;
  /** um caminho do card ajustado (#249): o desfazer põe o de antes (null: o da atração) */
  caminho?: { qual: QualCaminho; antes: string | SubpastaDaSaida[] | null };
  /** a Descrição salva (#253): o desfazer põe o texto de antes de começar a escrever */
  descricao?: string;
  /** #541: a pessoa tirada do card: o desfazer a devolve ao card e às artes que ela tinha */
  designer?: { nome: string; artes: string[] };
}

/** O texto da caixinha de quem saiu do card (#541): "Tirou X do card e de 2 artes". */
function textoDeTirarDoCard(nome: string, artes: number) {
  return (
    <>
      Tirou <b>{nome}</b> do card{artes ? ` e de ${artes === 1 ? '1 arte' : `${artes} artes`}` : ''}
    </>
  );
}
/** Uma pessoa do card: o nome, o e-mail (a cor) e o papel. */

const hashDoEnvio = (escrito: string) => `#/roteiros/${encodeURIComponent(escrito)}/envio`;
const hashDoRoteiroAnexado = (roteiro: string) => `#/editor/r/${encodeURIComponent(roteiro)}`;

/** O miolo do card aberto universal, sem o CardAberto: o card resumido da Agenda (#241) se alarga nele, no lugar. */
export function ConteudoDaProducao({ producao, card: daTela, inicial = null, hoje, voce: voceDaTela, etapa, recusa: recusaDaTela, mudou: mudouNaTela, daPauta, rosto, alvoDoApelido, editarApelido = false, versoes: versoesDaPauta, comecoDoPe }: Props) {
  useApelidos();
  const funcao: FuncaoNoCard = rosto ?? funcaoDeQuemUsa();
  const [lida, setLida] = useState<Lida | null>(inicial);
  // estável entre os desenhos: o card guarda a troca delas para o sistema de quem vê
  const referenciasDosCaminhos = useMemo(() => [lida?.pastas?.saida, lida?.pastas?.projeto, lida?.raizes?.saida, lida?.raizes?.projeto, REGRA_DAS_BASES, ...(lida?.caminhosConhecidos ?? [])].filter((x): x is string => !!x), [lida]);
  /* #499: a lista das artes leve (só as artes e o que fica em volta delas: a Descrição acima, o Roteiro ligado que decide
     o arranjo, o designer de quem usa), que chega em poucos ms, antes da leitura rápida: o que a lista mostra vem dela até
     a rápida chegar por cima (as mesmas artes: nada pisca nem muda de lugar) */
  const [leve, setLeve] = useState<ArtesDaAberta | null>(null);
  const comAsArtes = lida ?? leve;
  /* #497: o card abre em três tempos, sem nada à vista mudar de lugar (o painel tem a altura da janela e o corpo mora
     embaixo da cabeça, #441): 1. a cabeça e o pé, com o que a tela já sabe (a claquete, a praça, o prazo, os designers,
     o expandir e o fechar), no primeiro desenho; 2. o corpo (as seções), logo depois, já com a leitura rápida (que
     começou no toque); sem ela num instante, com o "Lendo…"; 3. o que está escondido (as seções recolhidas, a linha do
     tempo fechada), depois de o corpo aparecer */
  const pintou = useDepoisDoPrimeiroDesenho();
  const [esperouOCorpo, setEsperouOCorpo] = useState(false);
  useEffect(() => {
    if (lida) return;
    const t = setTimeout(() => setEsperouOCorpo(true), ESPERA_DO_CORPO_MS);
    return () => clearTimeout(t);
  }, [!!lida]); // eslint-disable-line react-hooks/exhaustive-deps
  // #499: com a lista leve, o corpo já pode aparecer quando a lista das artes vem logo embaixo da Descrição (o designer):
  // nada acima dela muda quando a rápida chega
  const comCorpo = pintou && (!!lida || esperouOCorpo || (!!leve && ARTES_NO_TOPO.has(funcao)));
  const pintouOCorpo = useDepoisDoPrimeiroDesenho(comCorpo);
  const [cardLocal, setCardLocal] = useState<CardDaProducao | null>(null);
  const card = cardLocal ?? daTela ?? lida?.card ?? null;
  // #408: a arte acesa entre a lista do card e o texto do roteiro
  const raiz = useRef<HTMLDivElement>(null);
  useArteAcesa(raiz, !!card);
  const [erro, setErro] = useState('');
  const [recusa, setRecusa] = useState('');
  const [menu, setMenu] = useState<Menu>(null);
  const [ancora, setAncora] = useState<DOMRect | null>(null);
  const [trocou, setTrocou] = useState<string | null>(null);
  const [desfazivel, setDesfazivelDaTela] = useState<Desfazivel | null>(null);
  // a Descrição (#253): o "+ descrição" abre o campo; o texto de antes de começar a escrever é o do desfazer
  const [escrevendoDescricao, setEscrevendoDescricao] = useState(false);
  const descricaoDeAntes = useRef<string | null>(null);
  // os anexos subindo agora (#235), pelo nome
  const [subindo, setSubindo] = useState<string[]>([]);
  // #530: os arquivos da conversa indo agora para os anexos do card
  const [pondo, setPondo] = useState<ReadonlySet<string>>(new Set());
  const [caminhosNovos, setCaminhosNovos] = useState(false);
  /* S6: sem atração, os campos dos caminhos só aparecem quando a pessoa pede */
  const [camposPedidos, setCamposPedidos] = useState(false);
  // as etiquetas (#237): as escolhas da arte (as do quadro, lidas uma vez) e as da edição mudadas aqui ("dia|claquete")
  const [escolhasDaArte, setEscolhasDaArte] = useState<{ nome: string; tom: number | null }[] | null>(null);
  const [etiquetasMudadas, setEtiquetasMudadas] = useState<ReadonlyMap<string, string[]>>(new Map());
  useEffect(() => {
    let vivo = true;
    if (armazenamento.tipo === 'servidor') lerEscolhasDaArte().then((l) => vivo && setEscolhasDaArte(l), () => vivo && setEscolhasDaArte([]));
    return () => {
      vivo = false;
    };
  }, []);
  // a conversa do card (#246): o balão do cabeçalho e o painel ao lado; o erro vai na recusa do card
  const conversa = useConversa(producao, setRecusa);
  // #281: o "Cadastrar «nome»" do seletor de atração (o erro vai na recusa do card) e o ligar de agora, para o desfazer
  const cadastro = useCadastroDeAtracao(setRecusa);
  const ligarAgora = useRef<(nome: string | null, visivel?: Pick<CardDaProducao, 'atracao' | 'atracaoDoFilme'>) => unknown>(() => {});
  // apagar no card aberto (#297): a confirmação no pé, com o "também no Trello"; apagado, o card fecha e a caixinha do
  // desfazer (a do App, 60 s) continua
  const [confirmaApagar, setConfirmaApagar] = useState<{ trello: boolean; indo?: boolean } | null>(null);
  const fecharOCard = useFecharCardAberto();
  // juntar a outro card da praça (#495): o diálogo escolhe o destino e confirma; juntado, o card fecha como no apagar
  const [juntando, setJuntando] = useState(false);
  // o foco vai para o "Apagar" da confirmação quando ela abre (só então: ligar o Trello não o tira do interruptor)
  const botaoDeApagar = useRef<HTMLButtonElement>(null);
  const confirmando = !!confirmaApagar;
  useEffect(() => {
    if (confirmando) botaoDeApagar.current?.focus({ preventScroll: true });
  }, [confirmando]);
  // o estado da edição mudado aqui, antes de a leitura voltar ("dia|claquete" → estado)
  const [marcadas, setMarcadas] = useState<ReadonlyMap<string, EstadoDaEdicao>>(new Map());
  /* #504: entregar ou desfazer uma versão muda a edição da posição pelas versões; a marca feita na tela (o Entregar de
     todas, o estado do cabeçalho) cede ao que as versões dizem quando elas mudam */
  const posicaoDaPauta = daPauta?.posicao;
  const montadasDaPosicao = (posicaoDaPauta?.entregas ?? []).filter((v) => v.montada).map((v) => v.letra).join();
  useEffect(() => {
    if (!posicaoDaPauta) return;
    const chave = `${posicaoDaPauta.dia}|${posicaoDaPauta.claquete}`;
    setMarcadas((m) => {
      if (!m.has(chave)) return m;
      const n = new Map(m);
      n.delete(chave);
      return n;
    });
  }, [montadasDaPosicao, posicaoDaPauta?.dia, posicaoDaPauta?.claquete]);
  // #408 (a C do #409): o texto do roteiro ligado, à esquerda do card (no celular, a seção no topo); null sem ele
  // (undefined: lendo; com o Roteiro ligado, o card já abre no arranjo do texto, na largura certa)
  // #506: o card aberto de novo começa com o texto já lido (a memória da aba), e a leitura de agora vale por cima
  const [textoLido, setTexto] = useState<TextoDoCard | null | undefined>(() => textoQueVale(textoDoCardLembrado(producao)));
  const celular = useTelaDeCelular();
  const deitada = useTelaDeitada();
  const [abertas, setAbertas] = useState(() => secoesDoCardAbertas(funcao, { celular }));
  /* #441: a cabeça que encolhe ao rolar, a troca animada do arranjo (o roteiro ao lado ou encolhido) e o menu "…" */
  const area = useRef<HTMLDivElement>(null);
  const corpo = useRef<HTMLDivElement>(null);
  const { encolhida } = useCabecaDoCard(area, !!card, `${lida?.card ? lida.card.poster : card?.poster}|${!!lida?.sessaoDeFilme}|${!!lida}`, celular && !!lida);
  const prepararTroca = useTrocaDoRoteiro(corpo, `${celular}|${abertas.has('texto-ao-lado')}`);
  const [menuDoCard, setMenuDoCard] = useState<{ x: number; y: number } | null>(null);
  const maisAcoes = useRef<HTMLButtonElement>(null);
  const cardAgora = useRef(card);
  cardAgora.current = card;
  const mudou = (c: CardDaProducao) => {
    setCardLocal(c);
    mudouNaTela?.(c);
  };
  // o card da tela (o da releitura) vale de novo quando muda lá
  useEffect(() => setCardLocal(null), [daTela]);
  const voce = voceDaTela !== undefined ? voceDaTela : (comAsArtes?.voce ?? null);
  /* #479: as Artes do card (o núcleo, uma instância por card): a lista na hora, a fila do card (o último pedido vence,
     #289; os outros pedidos do card entram nela também), a recusa com o aviso, o desfazer das artes e quem pode. A
     resposta do último pedido das artes traz a Produção aberta inteira de novo */
  const artesDoCard = useArtesDoCard(producao, {
    lida,
    card,
    voce,
    avisar: setRecusa,
    aoResponder: (r) => {
      if (r.aberta) setLida(r.aberta);
      if (r.producao) mudou(r.producao);
    },
  });
  const lidaAgora = useRef(lida);
  lidaAgora.current = lida;
  /** A Produção que chegou do servidor (a leitura, a resposta): o card e as artes passam a ser os dela. */
  const tomar = (l: Lida) => {
    artesDoCard.receber(l);
    setLida(l);
  };
  // a Produção já lida antes de abrir: as artes dela, até a leitura chegar
  useEffect(() => {
    if (inicial) artesDoCard.receber(inicial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** Uma caixinha por vez: a do card toma o lugar da das artes. */
  const setDesfazivel = (d: Desfazivel | null) => {
    artesDoCard.esquecerDesfazer();
    setDesfazivelDaTela(d);
  };
  // e a das artes toma o lugar da do card
  useEffect(() => {
    if (artesDoCard.desfazivel) setDesfazivelDaTela(null);
  }, [artesDoCard.desfazivel]);
  // uma caixinha por vez: a ação nova do card fecha a do cadastro
  useEffect(() => {
    if (desfazivel || artesDoCard.desfazivel) cadastro.fechar();
  }, [desfazivel, artesDoCard.desfazivel]); // eslint-disable-line react-hooks/exhaustive-deps
  // mexer na atração e nos designers é de quem atribui arte (a permissão "producoes"; o servidor confere): o editor vê
  // esses campos só para ler
  const podeMudar = !!voce && armazenamento.tipo === 'servidor' && pode('producoes', card?.praca);
  // #339: renomear e marcar as artes da lista é de quem atribui arte (o administrador também, sem a ligação de
  // designer) e do designer do card (as Artes do card respondem)
  const podeMexer = artesDoCard.pode.mexer;
  // #395: o designer do card mexe em tudo o que é do card, mesmo sem a permissão de atribuir arte e fora das praças
  // dele (o servidor confere); os designers do card, o prazo, a prioridade e apagar o card continuam com quem atribui
  const podeNoCard = artesDoCard.pode.mudar;
  const daArte = funcao === 'designer';
  // a complexidade e o uso de IA não dependem do rosto do card (a Pauta abre o do editor): só de quem pode
  const podeAsMarcas = artesDoCard.pode.marcas;
  // lida de novo quando a mudança da tela (ou a releitura) traz outra etapa ou outros designers: há eventos novos
  const versao = `${producao}|${card?.etapa ?? ''}|${card?.designers.join('|') ?? ''}`;
  // a marca "mudou" do Hoje (#271): abrir o card (de qualquer tela) e fechá-lo guardam que a pessoa o viu
  useEffect(() => {
    marcarCardAberto(producao);
    return () => marcarCardAberto(producao);
  }, [producao]);
  const lerOTexto = () =>
    lerTextoDoCard(producao).then(
      (t) => setTexto(textoQueVale(t)),
      () => setTexto((x) => x ?? null),
    );
  useEffect(() => {
    // #506: o editor do texto desce junto com a leitura, com a seção ainda recolhida: abrir a seção não espera nada
    adiantarTela('textoDoCard');
    void lerOTexto();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [producao, lida?.roteiro?.em, lida?.roteiro?.versao]);
  useEffect(() => {
    let vivo = true;
    // #441: sem a leitura de quem abriu, a rápida primeiro (o que o PROMeiro já sabe, sem esperar o Trello): as artes
    // aparecem na hora; a de sempre, que lê o checklist no Trello, vale por cima quando chega
    let inteira = false;
    // #497: a leitura rápida que começou no toque do card (a mesma promessa, sem ler de novo)
    if (inicial) esquecerAAdiantada(producao);
    else {
      // #499: a lista das artes leve, antes de tudo (a adiantada no toque, ou uma agora)
      artesLeves(producao).then(
        (l) => {
          if (!vivo || inteira || lidaAgora.current) return;
          artesDoCard.receber(l);
          setLeve(l);
        },
        () => {},
      );
      leituraRapida(producao).then(
        (l) => vivo && !inteira && !lidaAgora.current && tomar(l),
        () => {},
      );
    }
    lerProducaoAberta(producao).then(
      (l) => {
        if (!vivo) return;
        inteira = true;
        tomar(l);
        setErro('');
      },
      (e) => vivo && setErro(e instanceof Error ? e.message : 'Não deu para ler a Produção.'),
    );
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versao]);
  // ao vivo (#344): a Produção mudou no servidor (o Trello, outra pessoa): relê por cima, sem fechar nem rolar. Com um
  // pedido daqui em curso (ou feito enquanto a releitura ia), vale a resposta dele, e a releitura vai de novo depois. #499:
  // a leitura rápida (o que o servidor já tem, que é o que mudou), sem esperar o checklist no Trello
  const relerAoVivo = useRef(() => {});
  const relerDepois = useCallback(() => relerAoVivo.current(), []);
  relerAoVivo.current = () => {
    const vale = artesDoCard.leitura(relerDepois);
    void lerOTexto();
    // #499: a lista das artes leve primeiro (as artes mudadas na hora), a rápida por cima
    let tomou = false;
    lerArtesDaAberta(producao).then(
      (l) => !tomou && vale() && artesDoCard.receber(l),
      () => {},
    );
    lerProducaoAberta(producao, { rapida: true }).then(
      (l) => {
        tomou = true;
        if (vale()) tomar(l);
      },
      () => {},
    );
  };
  useAoMudar(armazenamento.tipo === 'servidor' ? { producoes: producao } : null, relerDepois);
  useEffect(() => {
    if (!trocou) return;
    const t = setTimeout(() => setTrocou(null), TROCA_MS);
    return () => clearTimeout(t);
  }, [trocou]);
  useEffect(() => {
    if (!caminhosNovos) return;
    const t = setTimeout(() => setCaminhosNovos(false), CAMINHOS_NOVOS_MS);
    return () => clearTimeout(t);
  }, [caminhosNovos]);

  const todasAsArtes = comAsArtes ? artesDoCard.artes : [];
  // as artes do pedido e as alterações (#234: o item do checklist com "ALTERAÇÃO: "), cada uma na lista dela
  const { artes, alteracoes } = separarAsAlteracoes(todasAsArtes);
  // o risco se escreve só na arte que acabou de ser marcada (a que abre já feita vem riscada, parada)
  const desde = useDesdeDaMarca(todasAsArtes.filter((a) => a.feita).map((a) => a.nome));
  const prazo = useDefinirPrazo(mudou, (r) => r.aberta && tomar(r.aberta));

  /** Uma mudança do card (fora das artes, que as Artes do card fazem): na hora (`naHora`), e com a resposta, o que o
      servidor diz; recusada, volta atrás e diz o motivo. O Trello que falhou (a ação ficou só no PROMeiro) aparece no
      aviso de sempre. O pedido entra na fila do card (#289): a resposta de um pedido que já tem outro depois não desfaz
      na tela o que o mais novo pôs na hora (a do último traz tudo). */
  const agir = async <R extends Pick<RespostaDoCardAberto, 'aberta' | 'aviso'> & { producao?: CardDaProducao | null }>(oQue: string, pedir: () => Promise<R>, naHora?: (l: Lida) => Lida): Promise<R | null> => {
    const antes = lida;
    const pedido = artesDoCard.entrar();
    setRecusa('');
    if (naHora) setLida((l) => l && naHora(l));
    try {
      const r = await pedir();
      if (r.aberta && pedido.ultimo()) tomar(r.aberta);
      if (r.producao) mudou(r.producao);
      if (r.aviso) setRecusa(r.aviso);
      return r;
    } catch (e) {
      if (antes) setLida(antes);
      setRecusa(`Não ${oQue}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      return null;
    } finally {
      pedido.sair();
    }
  };

  const entregaDaVersao = useMarcarVersao();
  // a leitura que chegou sem o card (a Produção fora das Produções) não fica para sempre no "Lendo a Produção…"
  const falha = erro || (lida && !card ? 'Essa Produção não está nas Produções.' : '');
  if (!card)
    return (
      <div className="pa cu" data-producao={producao}>
        <div className="cu-area uma">
          <header className="cu-cabeca">
            <div className="cu-cab-botoes">
              {/* #497: o expandir e o fechar desde o primeiro instante, como no card lido */}
              <ExpandirOCardAberto />
              <FecharOCardAberto rotulo="Fechar a Produção" />
            </div>
            <div className="cu-cab-id">
              <h2 id="prod-aberta-titulo" className="cu-titulo-lendo">
                {falha ? 'Não deu para abrir' : 'Lendo a Produção…'}
              </h2>
              {falha && (
                <p className="pa-falha" role="alert">
                  {falha}
                </p>
              )}
            </div>
          </header>
        </div>
      </div>
    );

  /* as artes (#160, #339, #347, #234): as Artes do card mudam na hora, mandam o pedido e guardam o desfazer; marcar a
     arte ou a alteração leva a caixinha do desfazer (#565) */
  const marcar = (a: ArteDoCard) => void artesDoCard.marcarComDesfazer(a.nome);
  const apagar = (a: ArteDoCard) => void artesDoCard.apagar(a.nome);
  const apontar = (duvida: ArteEmDuvida, arte: string) => void artesDoCard.apontar(duvida, arte);
  const renomear = (antes: string, depois: string) => void artesDoCard.renomear(antes, depois);
  const subirFogo = (a: ArteDoCard) => void artesDoCard.subirFogo(a.nome);
  const subirIa = (a: ArteDoCard) => void artesDoCard.subirIa(a.nome);
  const incluir = (nome: string) => void artesDoCard.incluir(nome);
  /* as alterações (#234): incluir (quem atribui arte e quem edita), marcar pronta (o `marcar` da arte), e a nota no
     balão de comentário da escrita */
  const incluirAAlteracao = (texto: string) => void artesDoCard.incluirAlteracao(texto);
  const escreverANota = (a: ArteDoCard) => async (texto: string) => {
    const r = await escreverNotaDaAlteracao(card.id, a.nome, texto);
    if (r.aberta) tomar(r.aberta);
  };
  /* os anexos (#235): cada arquivo sobe sozinho (a recusa do tipo e do tamanho já aqui, antes de subir); o Trello que
     não recebeu fica marcado no anexo, com o "tentar de novo". Tirar tem o desfazer, que devolve. */
  const anexar = async (arquivos: File[]) => {
    setRecusa('');
    // o anexo colado com a seção fechada abre a seção (só desta vez: a escolha guardada não muda)
    setAbertas((x) => (x.has('anexos') ? x : new Set([...x, 'anexos'])));
    for (const f of arquivos) {
      const nome = nomeDaColada(f.name, new Date());
      const recusado = recusaDoAnexo({ nome, tamanho: f.size });
      if (recusado) {
        setRecusa(`Não anexou: ${recusado}`);
        continue;
      }
      setSubindo((s) => [...s, nome]);
      try {
        const r = await anexarNoCard(card.id, f, nome);
        if (r.aberta) tomar(r.aberta);
      } catch (e) {
        setRecusa(`Não anexou ${nome}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      } finally {
        setSubindo((s) => {
          const i = s.indexOf(nome);
          return i < 0 ? s : [...s.slice(0, i), ...s.slice(i + 1)];
        });
      }
    }
  };
  const comAnexos = (f: (a: AnexoDoCard[]) => AnexoDoCard[]) => (l: Lida) => ({ ...l, anexos: f(l.anexos ?? []) });
  const tirarAnexo = (a: AnexoDoCard) => {
    setDesfazivel({
      texto: (
        <>
          Tirou o anexo <b className="mono">{a.nome}</b>
        </>
      ),
      anexo: a,
      vez: Date.now(),
    });
    void agir('tirou o anexo', () => mudarAnexoDoCard(card.id, a.id, 'tirar'), comAnexos((l) => l.filter((x) => x.id !== a.id))).then((ok) => !ok && setDesfazivel(null));
  };
  const voltarAnexo = (a: AnexoDoCard) => {
    setDesfazivel(null);
    void agir('devolveu o anexo', () => mudarAnexoDoCard(card.id, a.id, 'voltar'), comAnexos((l) => [...l, a].sort((x, y) => x.em.localeCompare(y.em))));
  };
  const tentarOTrello = (a: AnexoDoCard) => void agir('mandou o anexo ao Trello', () => mudarAnexoDoCard(card.id, a.id, 'trello'));
  // #530: o arquivo da conversa posto no card vira anexo (a mensagem marca o que já está nos anexos do card)
  const porNoCard = (a: ArquivoDaConversa) => {
    // como o anexo colado: a seção dos anexos abre, para o arquivo aparecer lá
    setAbertas((x) => (x.has('anexos') ? x : new Set([...x, 'anexos'])));
    setPondo((s) => new Set([...s, a.id]));
    void agir('pôs o arquivo no card', () => porNoCardDaConversa(card.id, a.id)).finally(() =>
      setPondo((s) => {
        const sem = new Set(s);
        sem.delete(a.id);
        return sem;
      }),
    );
  };
  const postosNoCard = new Map((lida?.anexos ?? []).flatMap((a) => (a.daConversa ? [[a.daConversa, { trelloFalhou: a.trelloFalhou }] as const] : [])));
  // `visivel` é o que o card mostrava, no desfazer: nulo ou '' gravados não dizem o que se lê no lugar
  const ligarAtracao = async (nome: string | null, visivel?: Pick<CardDaProducao, 'atracao' | 'atracaoDoFilme'>) => {
    fecharMenu();
    if (!visivel && nome === atracaoAVista(card)) return;
    mudou({ ...card, ...(visivel ?? { atracao: nome ?? '', atracaoDoFilme: false }) });
    const r = await agir(nome ? 'ligou a atração' : 'desligou a atração', () => mudarAtracaoDaProducao(card.id, nome));
    if (!r) return mudou(card);
    setTrocou('atracao');
    // depois de ligar, os caminhos entram animados
    if (nome) setCaminhosNovos(true);
    return r;
  };
  // #281: a atração cadastrada pelo seletor fica ligada; o desfazer volta ao valor de antes (pelo card de agora)
  ligarAgora.current = ligarAtracao;
  const ligarACadastrada = async (nome: string) => {
    const visivel = { atracao: card.atracao, atracaoDoFilme: !!card.atracaoDoFilme };
    const r = await ligarAtracao(nome);
    return r && (() => void ligarAgora.current(r.antes, visivel));
  };
  /** Um caminho do card ajustado à mão, só neste card (#249), ou de volta ao da atração (null): muda na hora, com a
      caixinha do desfazer (que põe o de antes) e o evento na linha do tempo. */
  const NOME_DO_CAMINHO: Record<QualCaminho, [string, boolean]> = { bases: ['As bases', true], saida: ['O output', false], projeto: ['O projeto', false], subpastas: ['As subpastas do output', true] };
  const mudarCaminho = async (qual: QualCaminho, valor: string | SubpastaDaSaida[] | null, desfazendo = false) => {
    const antes = lida?.ajusteDosCaminhos?.[qual] ?? null;
    setDesfazivel(
      desfazendo
        ? null
        : {
            texto: (
              <>
                {NOME_DO_CAMINHO[qual][0]} {NOME_DO_CAMINHO[qual][1] ? (valor === null ? 'voltaram às da atração' : 'mudaram só neste card') : valor === null ? 'voltou ao da atração' : 'mudou só neste card'}
              </>
            ),
            caminho: { qual, antes },
            vez: Date.now(),
          },
    );
    const ok = await agir('ajustou o caminho', () => mudarCaminhoDoCard(card.id, qual, valor), (l) => ({ ...l, ajusteDosCaminhos: ajusteCom(l.ajusteDosCaminhos, qual, valor) }));
    if (!ok) setDesfazivel(null);
    return !!ok;
  };
  /** A Descrição (#253): salva sozinha; a caixinha desfaz o texto inteiro de uma vez (volta ao de antes de começar a
      escrever, até a caixinha fechar). */
  const comecarDescricao = () => {
    setEscrevendoDescricao(true);
    if (!abertas.has('descricao')) alternar('descricao');
  };
  const salvarDescricao = (escrita: string, desfazendo = false) => {
    // em branco (só espaços, a lista vazia) é sem descrição: guarda o vazio, nunca os espaços
    const md = descricaoOuNada(escrita);
    if (!desfazendo && md === descricaoOuNada(lida?.descricao)) return;
    if (!desfazendo) descricaoDeAntes.current ??= lida?.descricao ?? '';
    const antes = descricaoDeAntes.current ?? '';
    if (desfazendo) descricaoDeAntes.current = null;
    setDesfazivel(desfazendo ? null : { texto: md ? 'Descrição salva' : 'Descrição apagada', descricao: antes, vez: Date.now() });
    void agir('salvou a descrição', () => mudarDescricaoDoCard(card.id, md), (l) => ({ ...l, descricao: md })).then((ok) => !ok && setDesfazivel(null));
  };
  /** Ligar (`entra`) ou tirar a Produção de uma campanha (#178): a etiqueta muda na hora; tirar abre a caixinha. */
  const campanha = (c: CampanhaDoCard, entra: boolean) => {
    fecharMenu();
    const atual = cardAgora.current ?? card;
    const antes = atual.campanhas ?? [];
    if (entra === antes.some((x) => x.id === c.id)) return;
    mudou({ ...atual, campanhas: entra ? [...antes, c] : antes.filter((x) => x.id !== c.id) });
    if (!entra)
      setDesfazivel({
        texto: (
          <>
            Tirou da campanha <b>{c.nome}</b>
          </>
        ),
        campanha: c,
        vez: Date.now(),
      });
    else setDesfazivel(null);
    void agir(entra ? `ligou à campanha ${c.nome}` : `tirou da campanha ${c.nome}`, () => mudarCampanhaDaProducao(card.id, c.id, entra)).then((ok) => {
      if (ok) return;
      mudou({ ...(cardAgora.current ?? card), campanhas: antes });
      setDesfazivel(null);
    });
  };
  /** A campanha nova pelo card (#178, #350): criada com o nome (o que já existe liga a que existe) e já ligada; a
      caixinha desfaz (tira a ligação e, se foi criada agora, a campanha). */
  const novaCampanha = (nome: string) => {
    const n = nome.trim().replace(/\s+/g, ' ');
    if (!n) return;
    fecharMenu();
    setDesfazivel(null);
    void agir(`criou a campanha ${n}`, async () => {
      const r = await novaCampanhaNaProducao(card.id, n);
      const c = r.feito.campanha;
      if (c)
        setDesfazivel({
          texto: (
            <>
              {r.feito.criada ? 'Criou a campanha' : 'Ligou à campanha'} <b>{c.nome}</b>
            </>
          ),
          novaCampanha: { campanha: c, criada: !!r.feito.criada },
          vez: Date.now(),
        });
      return r;
    });
  };
  /** O desfazer da campanha nova: tira o card dela e apaga a criada agora. */
  const desfazerANova = ({ campanha: c, criada }: { campanha: CampanhaDoCard; criada: boolean }) => {
    setDesfazivel(null);
    const atual = cardAgora.current ?? card;
    mudou({ ...atual, campanhas: (atual.campanhas ?? []).filter((x) => x.id !== c.id) });
    void agir(`desfez a campanha ${c.nome}`, async () => {
      const r = await mudarCampanhaDaProducao(card.id, c.id, false);
      if (criada) await apagarCampanha(c.id);
      return r;
    });
  };
  /** Atribuir (`entra`) ou tirar um designer do card. #541: tirar a pessoa tira dela as artes; a caixinha desfaz, e a
      volta (`deVolta`) a devolve às artes que ela tinha. */
  const designer = (nome: string, entra: boolean, deVolta: readonly string[] = [], manterOBalao = false) => {
    if (!manterOBalao) fecharMenu();
    const designers = entra ? [...card.designers, nome] : card.designers.filter((d) => d !== nome);
    mudou({ ...card, designers });
    if (!entra) {
      const deles = todasAsArtes.filter((a) => (a.designers ?? []).some((d) => nomeComparavel(d) === nomeComparavel(nome))).map((a) => a.nome);
      setDesfazivel({ texto: textoDeTirarDoCard(nome, deles.length), designer: { nome, artes: deles }, vez: Date.now() });
    }
    void agir(entra ? `atribuiu ${nome}` : `tirou ${nome}`, () => mudarDesignerDaProducao(card.id, nome, entra, deVolta)).then((ok) => {
      if (ok) return;
      mudou(card);
      if (!entra) setDesfazivel(null);
    });
  };
  /** #541: pôr (`entra`) ou tirar uma pessoa de uma arte; quem entra e não estava no card chega às bolinhas do card com
      a resposta. */
  const designerNaArte = (arte: string, nome: string, entra: boolean) => void artesDoCard.designerDaArte(arte, nome, entra);

  /** #441: o Filme da sessão (o do banco, o digitado ou nenhum): muda na hora; só no PROMeiro. */
  const mudarOFilme = (f: { id?: string; titulo: string } | null) =>
    void agir(f ? 'escolheu o filme' : 'tirou o filme', () => mudarFilmeDoCard(card.id, f), (l) => ({ ...l, filme: f ? { id: f.id ?? null, titulo: f.titulo, por: 'mao' } : null }));

  function fecharMenu() {
    setMenu(null);
    setAncora(null);
  }
  /** Abre (ou fecha, se já está aberto) o balão preso ao botão. */
  const abrirMenu = (m: Exclude<Menu, null>) => (e: React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (menu === m) return fecharMenu();
    setMenu(m);
    setAncora(r);
  };
  const alternar = (s: SecaoDoCard) => {
    const aberta = !abertas.has(s);
    setAbertas((a) => {
      const n = new Set(a);
      if (aberta) n.add(s);
      else n.delete(s);
      return n;
    });
    if (lembraASecao(s, { celular })) void lembrarSecaoDoCard(funcao, s, aberta);
  };

  const pessoas = lida?.pessoas ?? [];
  /** A pessoa pelo nome (o e-mail e o papel, quando o PROMeiro sabe). */
  const pessoaDe = (nome: string, papel: string): PessoaDoCard => pessoaPeloNome(pessoas, nome, papel);
  const ehVoce = (nome: string, quem?: string | null) => !!quem && nomeComparavel(nome) === nomeComparavel(quem);
  const voceEditor = daPauta?.voce !== undefined ? daPauta.voce : (lida?.voceEditor ?? null);
  /** O editor não vê o próprio turno (a arte e a coordenação, que monta a pauta, veem). */
  const semTurno = (l: LinhaDoCardNaPauta) => ehVoce(l.editor, voceEditor) && !pode('pauta');
  /** Uma pessoa do card (a `PessoaNoCard`): um balão aberto por vez, como os outros balões do card. Com `onde`, a mesma
      pessoa em dois lugares do card (#459: o redator na barra do Roteiro recolhido e no pé do texto) abre só o dela. */
  const pessoa = (nome: string, papel: string, tirar?: () => void, voceAqui = false, onde = '') => {
    const m: Menu = `pessoa:${papel}:${nome}${onde ? `:${onde}` : ''}`;
    return <PessoaNoCard p={pessoaDe(nome, papel)} voce={voceAqui} tirar={tirar && podeMudar ? () => tirar() : undefined} aberto={menu === m} alternar={() => (menu === m ? fecharMenu() : (setMenu(m), setAncora(null)))} fechar={fecharMenu} />;
  };

  /** #541: as bolinhas dos designers da arte, para todos; quem mexe no card, na visão da arte, põe e tira pelo balão (um
      balão por vez, como os outros). */
  const bolinhasDaArte = (a: ArteDoCard) => {
    const m: Menu = `arte:${a.nome}`;
    return (
      <BolinhasDaArte
        arte={a.nome}
        designers={a.designers ?? []}
        pessoaDe={(nome) => pessoaDe(nome, 'Designer')}
        voce={voce}
        escolha={
          podeNoCard && daArte
            ? {
                doCard: card.designers,
                ativos: lida?.designersAtivos ?? [],
                aberto: menu === m,
                ancora,
                alternar: (r) => (menu === m ? fecharMenu() : (setMenu(m), setAncora(r))),
                fechar: fecharMenu,
                mudar: (nome, entra) => designerNaArte(a.nome, nome, entra),
              }
            : undefined
        }
      />
    );
  };

  const alvo: AlvoDoApelido = alvoDoApelido ?? { producao: card.id };
  const apelido = apelidoDaProducao(card.id);
  const versoes = versoesDaPauta ?? versoesDoCard(card);
  // a alteração é também de quem edita (#234): o servidor confere
  const podeAlteracao = armazenamento.tipo === 'servidor' && (podeNoCard || pode('editar'));
  // #408: com o designer que nenhum evento pôs (o da carga do Teable)
  // #487: o aviso "o roteiro mudou esta arte para X" leva o "usar a do roteiro" para quem mexe nas artes
  const itensDoTempo = lida ? comUsarADoRoteiro(linhaDoTempoDaProducaoAberta(lida, card), artes, podeMexer ? (nome) => void artesDoCard.usarADoRoteiro(nome) : null) : [];
  // o texto do roteiro (#408): o lido, ou, enquanto lê, o lugar dele quando a Produção tem o Roteiro ligado
  const texto: TextoDoCard | null = textoLido ?? (textoLido === undefined && comAsArtes?.roteiro ? { roteiro: '' } : null);
  // #497: antes da leitura, a mesma permissão que o servidor confere (a linha das Campanhas não aparece depois)
  const podeCampanhas = (lida ? !!lida.podeLigarCampanhas : pode('campanhas')) && armazenamento.tipo === 'servidor';
  const campanhasDoCard = card.campanhas ?? [];
  const paraLigar = campanhasParaLigar(lida?.todasAsCampanhas ?? [], campanhasDoCard);
  const linhasDaPauta = daPauta?.linhas ?? lida?.naPauta ?? [];
  // a versão do roteiro só a partir da V2 ou de uma letra (a letra e a versão do roteiro; sem elas, a versão lida; sem
  // nenhuma, a que o nome diz no fim, #508): a mesma no selo do título e na linha curta do texto, nunca a conta das cópias
  const versaoDoRoteiro = nomeESeloNaTela(apelido || card.claquete || '', card.letraEVersao || ((lida?.roteiro?.versao ?? 1) >= 2 ? `V${lida!.roteiro!.versao}` : '')).selo;
  const ler = lida?.ler ?? null;
  const hashDoRoteiro = ler?.escrito ? hashDoEnvio(ler.escrito) : ler?.roteiro ? hashDoRoteiroAnexado(ler.roteiro) : '';
  // o nome do link no pé do texto: o escrito no PROMeiro abre para ler; o anexado, na revisão
  const nomeDoLinkDoRoteiro = ler?.escrito ? 'Ver o roteiro' : 'abrir a revisão';
  const semAtracao = !card.atracao;
  const tempo = tempoDoRoteiro({ alvo: lida?.roteiro?.duracaoAlvoSeg, modo: lida?.roteiro?.duracaoModo, estimada: lida?.roteiro?.duracaoEstimadaSeg });
  const selo = lida?.roteiro?.selo ?? '';
  const caminhosAbertos = abertas.has('caminhos') || semAtracao;
  // #294: sem atração, sem filme e sem caminho digitado, os campos dos caminhos vazios
  const semCaminhos = caminhosVazios({ atracao: card.atracao ?? '', pastas: lida?.pastas ?? null, ajuste: lida?.ajusteDosCaminhos }).length === 3;
  /** O Esc fecha primeiro o balão ou o campo aberto, depois o card. */
  const escDoMenu = (e: React.KeyboardEvent) => {
    // o Esc de um balão no corpo da página (a Categoria do cadastro) chega pelo portal do React: fecha só ele
    if (e.key !== 'Escape' || !menu || !e.currentTarget.contains(e.target as Node)) return;
    e.preventDefault();
    e.stopPropagation();
    fecharMenu();
  };

  /* #569: a conta das artes de toda tela (`contaDasProntas`, "3 de 5"); #382: só em produção (no card entregue, nada:
     Entregue vale como pronto) */
  const contador = (lista: readonly { feita: boolean }[]) => {
    const conta = contaDasProntas(lista, card.etapa);
    return (
      lista.length > 0 &&
      conta.texto && (
        <span className="cu-conta">
          <BolinhaDeEstado estado={conta.prontas === conta.total ? 'ok' : 'produzindo'} />
          <span>{conta.texto}</span>
        </span>
      )
    );
  };

  // #266: a atração que a claquete sugere, quando falta ligar uma
  const sugerida = semAtracao ? atracaoSugerida(card.claquete, lida?.atracoes ?? []) : '';
  /** O seletor de atração (#281), na ficha e no convite dos caminhos: por cima do card, com o "Cadastrar «nome»". */
  const menuDaAtracao = (aberto: boolean) => (
    <SeletorDeAtracao
      aberto={aberto}
      atracoes={lida?.atracoes ?? []}
      ligar={ligarAtracao}
      cadastrar={cadastro.cadastrar && ((nome, opcoes) => cadastro.cadastrar!(nome, { ...opcoes, ligar: ligarACadastrada }))}
      desligar={atracaoAVista(card) ? () => ligarAtracao('') : undefined}
      fechar={fecharMenu}
      claquete={card.claquete}
    />
  );

  // #391/#395: o "N no texto · M a produzir": no contador, ou no rótulo "Artes" do card entregue
  const tituloDasArtes = ondeVaiOTituloDoTexto(card.etapa, comAsArtes?.roteiro?.artesDoTexto);

  /* ---------- as seções ---------- */
  /* #408 (o #409): a Descrição em destaque, no bloco próprio (o fundo levemente tingido, o rótulo, o lápis, #441, e o
     texto maior); sem faixa na borda, e sem recolher. #471: sempre à vista, logo acima do texto do roteiro (aberto ou
     recolhido); sem descrição, nada */
  /* 19/12/2026: a descrição em branco (aberta e deixada sem escrever, ou só com espaços, até a que já estava guardada
     assim) é sem descrição: ao sair do campo, o bloco some e volta o "+ descrição" */
  const textoDaDescricao = descricaoOuNada(comAsArtes?.descricao);
  /* enquanto se escreve, o bloco fica, mesmo em branco (o salvamento de 700 ms guarda o vazio): só some ao sair do campo
     em branco */
  const sairDaDescricao = (md: string) => {
    if (!descricaoOuNada(md)) setEscrevendoDescricao(false);
  };
  const temDescricao = !!textoDaDescricao || escrevendoDescricao;
  const blocoDaDescricao = temDescricao && (
    <section className="cu-descricao-destaque" data-secao="descricao" aria-labelledby="cu-rotulo-descricao">
      <div className="cu-descricao-cabeca">
        <h3 id="cu-rotulo-descricao">
          <Icone nome="texto" tam={15} traco={1.8} />
          Descrição
        </h3>
        {podeAlteracao && (
          <button type="button" className="botao-icone pequeno cu-descricao-editar" aria-label="Editar a descrição" title="Editar a descrição" onClick={(e) => e.currentTarget.closest('.cu-descricao-destaque')?.querySelector<HTMLElement>('.cu-descricao-texto')?.focus()}>
            <Icone nome="lapis" tam={15} />
          </button>
        )}
      </div>
      {/* #477: o editor da Descrição (tiptap e o markdown) desce sob demanda; enquanto chega, o texto como está */}
      <Suspense fallback={<DescricaoEnquantoChega valor={textoDaDescricao} editavel={podeAlteracao} />}>
        <DescricaoDoCard valor={textoDaDescricao} salvar={podeAlteracao ? salvarDescricao : undefined} focar={escrevendoDescricao} entrar={() => setEscrevendoDescricao(true)} sair={sairDaDescricao} />
      </Suspense>
    </section>
  );
  /* #459: os designers do card (a bolinha e o nome de cada um, e o "+" de quem atribui): na ficha da cabeça do card da
     designer; no do editor, dentro do Design */
  const designersDoCard = (
    <>
      <Vagas eixo="x" itens={card.designers} chave={(d) => d}>
        {(d) => pessoa(d, 'Designer', () => designer(d, false), ehVoce(d, voce))}
      </Vagas>
      {podeMudar && (
        <button type="button" className="cu-mais" aria-expanded={menu === 'designer'} aria-label="Atribuir um designer" title="Atribuir um designer" onClick={abrirMenu('designer')}>
          <Icone nome="mais" tam={14} traco={2.2} />
        </button>
      )}
      {menu === 'designer' && ancora && (
        <BalaoDeEscolha
          className="cu-balao-designer"
          titulo="Atribuir um designer"
          varios
          busca={false}
          largura={300}
          ancora={ancora}
          emOrdem
          opcoes={[...(lida?.designersAtivos ?? []), ...card.designers.filter((d) => !(lida?.designersAtivos ?? []).some((x) => nomeComparavel(x) === nomeComparavel(d)))].map((d) => ({ id: d, nome: d, nota: ehVoce(d, voce) ? 'você' : '', desligada: false }))}
          candidatos={[]}
          atuais={card.designers}
          escolher={(d) => designer(d, !card.designers.some((x) => nomeComparavel(x) === nomeComparavel(d)), [], true)}
          pessoa={(d) => <Bolinha p={pessoaDe(d, 'Designer')} />}
          fechar={fecharMenu}
        />
      )}
    </>
  );
  const editorDaResumo = edicaoMaisProxima(entradasDaEdicao(linhasDaPauta), hoje)?.entrada.editor ?? '';
  /* #569: a conta do Design, as artes e as alterações juntas (cada lista diz a parte dela no rótulo de dentro); #391: o
     "N no texto · M a produzir" (#255) só no title */
  const contaDoDesign =
    todasAsArtes.length && contaAsProntas(card.etapa) ? (
      <span className="cu-contas" title={tituloDasArtes.contador}>
        {contador(todasAsArtes)}
      </span>
    ) : undefined;
  /* #459: as Alterações (#234) ficam dentro do Design ('alteracoes' só na preferência guardada) */
  const secoes: Record<Exclude<SecaoDoCard, 'alteracoes' | 'tempo' | 'texto' | 'texto-ao-lado'>, () => ReactNode> = {
    /* #459 e #501: o DESIGN, as artes e as alterações juntas (cada parte com o rótulo de dentro). No card do editor, os
       designers no topo (recolhido, no fim da linha). #569: nos dois, a conta de todas à direita do rótulo do Design, e a
       parte de cada lista no rótulo dela */
    artes: () => (
      <Secao
        id="artes"
        titulo="Design"
        icone="arte"
        // #395: no card entregue, sem contador, o "N no texto · M a produzir" vai no title do rótulo
        dica={tituloDasArtes.rotulo}
        // #459 e #501: recolhida, a mesma linha nos dois cards ("N de M artes" e os designers no fim); #569: aberta, a
        // conta à direita do rótulo nos dois (recolhida, ela já está no resumo)
        extra={abertas.has('artes') ? contaDoDesign : undefined}
        resumo={todasAsArtes.length ? contaDasProntas(todasAsArtes, card.etapa, { palavra: true }).texto : 'sem a lista de artes'}
        pe={card.designers.length > 0 ? <span className="cu-pessoas">{card.designers.map((d) => <Fragment key={d}>{pessoa(d, 'Designer', undefined, ehVoce(d, voce), 'design')}</Fragment>)}</span> : undefined}
        aberta={abertas.has('artes')}
        alternar={() => alternar('artes')}
      >
        {!daArte && (podeMudar || card.designers.length > 0) && (
          <div className="cu-sub">
            <h4 className="cu-sub-rotulo">Designers</h4>
            <div className="cu-pessoas cu-sub-pessoas">{designersDoCard}</div>
          </div>
        )}
        {/* #569: cada lista com a parte dela, embaixo da conta do Design */}
        <h4 className="cu-sub-rotulo">Artes {contador(artes) || null}</h4>
        {/* #459 e #501: as colunas CPX e IA nos dois cards; o clique é de quem pode, em qualquer um deles */}
        {!comAsArtes ? (
          <ArtesLendo lista={card.artes.lista} fogo apagar={podeNoCard && daArte} />
        ) : artes.length || artesDoCard.apagada ? (
          <ListaDasArtes n={artes.length} fogo apagar={podeNoCard && daArte}>
            <Vagas itens={artes} chave={(a) => a.nome}>
              {(a) => {
                const n = artes.findIndex((x) => x.nome === a.nome) + 1;
                return (
                  <ArteDaProducao
                    arte={a}
                    n={n}
                    desde={desde.get(a.nome)}
                    marcar={podeMexer ? () => marcar(a) : undefined}
                    renomear={podeMexer ? (novo) => renomear(a.nome, novo) : undefined}
                    subirFogo={podeAsMarcas ? () => subirFogo(a) : undefined}
                    subirIa={podeAsMarcas ? () => subirIa(a) : undefined}
                    apagar={podeNoCard && daArte ? () => apagar(a) : undefined}
                    pessoas={bolinhasDaArte(a)}
                  />
                );
              }}
            </Vagas>
          </ListaDasArtes>
        ) : null}
        {/* #391: as artes do texto que ficaram fora do card (sem arte do pedido, o resumo no lugar do "sem a lista") */}
        {comAsArtes && <ArtesForaDoCard fora={comAsArtes.roteiro?.artesDoTexto} noCard={todasAsArtes} semArtes={!artes.length && !artesDoCard.apagada} />}
        {/* #347: "qual arte é esta?"; #414: a arte que saiu do texto fica no card, sem marca e sem pergunta */}
        <ArtesEmDuvida emDuvida={lida ? artesDoCard.emDuvida : []} apontar={podeNoCard ? (d, arte) => apontar(d, arte) : undefined} />
        {podeNoCard && daArte && <MaisArte incluir={incluir} />}
        <div className="cu-sub cu-sub-alteracoes">
          <h4 className="cu-sub-rotulo">
            Alterações {contador(alteracoes) || null}
          </h4>
          <ListaDeAlteracoes
            alteracoes={alteracoes}
            antes={artes.length}
            desde={desde}
            fogo={daArte}
            notas={lida?.notas ?? {}}
            marcar={podeMexer ? marcar : undefined}
            renomear={(a, nome) => renomear(a.nome, nome)}
            podeEditar={artesDoCard.pode.editarOTexto}
            subirFogo={podeAsMarcas ? subirFogo : undefined}
            subirIa={podeAsMarcas ? subirIa : undefined}
            apagar={podeNoCard && daArte ? apagar : undefined}
            incluir={podeAlteracao ? incluirAAlteracao : undefined}
            escreverNota={podeAlteracao ? escreverANota : undefined}
            avisar={setRecusa}
          />
        </div>
      </Secao>
    ),
    // os Anexos (#235): guardados pelo PROMeiro e espelhados nos anexos do card no Trello
    anexos: () => {
      const lista = lida?.anexos ?? [];
      // #349: o roteiro não entra nos anexos (abre pelo "Ver" da seção Roteiro), nem na conta
      const conta = lista.length ? (lista.length === 1 ? '1 anexo' : `${lista.length} anexos`) : '';
      return (
        <Secao
          id="anexos"
          titulo="Anexos"
          icone="arquivo"
          extra={conta ? <span className="cu-conta">{conta}</span> : undefined}
          resumo={lista.map((a) => a.nome).join(', ') || 'nenhum anexo'}
          aberta={abertas.has('anexos')}
          alternar={() => alternar('anexos')}
        >
          <AnexosDoCard lista anexos={lista} subindo={subindo} anexar={podeNoCard ? (a) => void anexar(a) : undefined} tirar={podeNoCard ? tirarAnexo : undefined} tentarDeNovo={podeNoCard ? tentarOTrello : undefined} />
        </Secao>
      );
    },
    caminhos: () => (
      <Secao id="caminhos" titulo="Caminhos" icone="pasta" resumo={semCaminhos ? 'sem caminhos' : semAtracao ? 'falta ligar a atração' : daArte ? 'bases, output e projeto' : 'bases e output'} aberta={caminhosAbertos} alternar={() => alternar('caminhos')}>
        {semCaminhos && semAtracao && !camposPedidos ? (
          <p className="cu-caminhos-vazio">Ligue uma atração para ver os caminhos{podeNoCard && (
            <> · <button type="button" className="botao-texto" onClick={() => setCamposPedidos(true)}>digitar à mão</button></>
          )}</p>
        ) : (
        <CaminhosDoCard
          praca={card.praca}
          atracao={card.atracao ?? ''}
          categoria={lida?.categoria}
          claquete={card.claquete}
          pastas={lida?.pastas ?? null}
          raizes={lida?.raizes ?? { saida: '', projeto: '' }}
          caminhosDeRede={lida?.caminhosDeRede}
          novo={caminhosNovos}
          projeto={daArte}
          ajuste={lida?.ajusteDosCaminhos ?? null}
          mudar={podeNoCard ? mudarCaminho : undefined}
          referencias={referenciasDosCaminhos}
        />
        )}
        {/* #300: sem a frase de explicação, só os botões; quem só lê não tem o convite */}
        {semAtracao && podeNoCard && (
          <div className="cu-convite">
            {/* #266: a atração sugerida pela claquete, para ligar ali mesmo com um clique */}
            {sugerida && (
              <button type="button" className="botao cu-sugerida" onClick={() => ligarAtracao(sugerida)}>
                Ligar {sugerida}
              </button>
            )}
            <span className="cu-pessoa-lugar">
              <button type="button" className="botao" aria-expanded={menu === 'atracao-convite'} onClick={abrirMenu('atracao-convite')}>
                {sugerida ? 'Outra atração' : 'Ligar a atração'}
              </button>
              {menuDaAtracao(menu === 'atracao-convite')}
            </span>
          </div>
        )}
      </Secao>
    ),
    // #349: o Roteiro numa linha só ("Camilla · 27/11") e o "Ver", que abre o roteiro (o PDF que chegou à fila abre como
    // o original); o roteiro não aparece também nos Anexos
    roteiro: () => {
      // #408: com o texto do roteiro no card, o "Roteiro · Ver" sai (o redator e o "abrir a revisão" ficam no pé do texto)
      if (texto) return null;
      const verORoteiro = hashDoRoteiro ? (
        <a className="botao cu-ver-roteiro" href={hashDoRoteiro} aria-label="Ver o roteiro">
          Ver
        </a>
      ) : null;
      const quando = lida?.roteiro ? `${diaCurto(lida.roteiro.em)}${versaoDoRoteiro ? ` · ${versaoDoRoteiro}` : ''}` : '';
      return (
        <Secao
          id="roteiro"
          titulo="Roteiro"
          icone="folha"
          // #441: sem o texto no card, o tempo e o selo do roteiro ficam aqui, ao lado do rótulo
          extra={duracao || undefined}
          resumo={[card.redator ? card.redator.split(/\s+/)[0] : '', quando].filter(Boolean).join(' · ') || 'sem roteiro no PROMeiro'}
          acao={verORoteiro}
          aberta={abertas.has('roteiro')}
          alternar={() => alternar('roteiro')}
        >
          <div className="cu-roteiro">
            {card.redator ? <span className="cu-pessoas">{pessoa(card.redator, 'Redator')}</span> : <Vazio pequeno como="span">sem redator</Vazio>}
            {quando && <span className="cu-roteiro-dia">· {quando}</span>}
          </div>
        </Secao>
      );
    },
    // #260: fora da Pauta (ninguém põe a claquete na Pauta pelo card), a seção some: nada de "fora da Pauta" à mão
    edicao: () =>
      !linhasDaPauta.length && !daPauta?.extra ? null : (
        <Secao
          id="edicao"
          titulo="Edição"
          icone="edicao"
          resumo={<ResumoDaEdicao linhas={linhasDaPauta} hoje={hoje} semTurno={semTurno} semEditor />}
          // #501: recolhida, o editor no fim da linha
          pe={editorDaResumo ? <span className="cu-pessoas">{pessoa(editorDaResumo, 'Editor', undefined, ehVoce(editorDaResumo, voceEditor))}</span> : undefined}
          aberta={abertas.has('edicao')}
          alternar={() => alternar('edicao')}
        >
          <EdicaoEEditor linhas={linhasDaPauta} hoje={hoje} pessoa={(nome) => pessoa(nome, 'Editor', undefined, ehVoce(nome, voceEditor))} semTurno={semTurno} />
          {daPauta?.extra}
        </Secao>
      ),
    /* a Descrição (#253): só no PROMeiro, em markdown. Entre as seções, só o "+ descrição" (vazia); com texto, ela fica
       logo acima do texto do roteiro (#471, o `blocoDaDescricao`) */
    descricao: () =>
      !temDescricao && podeAlteracao ? (
        // o convite com a cara do título de uma seção (o ícone, o nome e o "+" no lugar da seta)
        <div className="cu-mais-descricao">
          <button type="button" className="cu-descricao-titulo" onClick={comecarDescricao} aria-label="Adicionar descrição" title="Adicionar descrição">
            <Icone nome="texto" tam={16} traco={1.8} />
            Descrição
            <Icone nome="mais" tam={14} traco={2} />
          </button>
        </div>
      ) : null,
  };

  /* o estado da edição da claquete (#233): quem é da edição muda o da claquete daquela posição da Pauta (a aberta na
     Pauta; nas Produções, a do dia mais recente até hoje): na pauta (a Entrada), editando ou editada. O "Entregar" do pé
     é o atalho da editada (depois, "Desmarcar editada"); o desfazer volta ao de antes */
  const posicao = daPauta?.posicao
    ? linhasDaPauta.find((l) => l.dia === daPauta.posicao!.dia && l.claquete === daPauta.posicao!.claquete)
    : ([...linhasDaPauta].filter((l) => l.dia <= hoje).sort((a, b) => b.dia.localeCompare(a.dia))[0] ?? linhasDaPauta[0]);
  const versoesDaClaquete = daPauta?.posicao?.entregas ?? [];
  // com versões, a edição da posição é a que as versões montadas dizem (#407): a Pauta relê depois de cada entrega
  const edicaoDaPosicao: EstadoDaEdicao = versoesDaClaquete.length ? estadoPelasVersoes(posicao?.edicao ?? 'entrada', versoesDaClaquete).estado : (posicao?.edicao ?? 'entrada');
  const edicaoAgora: EstadoDaEdicao = posicao ? (marcadas.get(`${posicao.dia}|${posicao.claquete}`) ?? edicaoDaPosicao) : 'entrada';
  const editadaAgora = edicaoAgora === 'editada';
  /** #459: o editor da ficha do card do editor: o da posição da Pauta (a aberta, ou a mais recente até hoje) */
  const editorDaFicha = posicao?.editor || linhasDaPauta.find((l) => l.editor)?.editor || '';
  const podeEditada = !daArte && !!posicao && armazenamento.tipo === 'servidor' && pode('editar');
  /* #504: a claquete com versões a entregar tem o botão Entregar de cada versão (no máximo 2 no pé) e as demais no grupo
     Entregas do menu "…"; a versão entregue sai e a próxima escorrega para o lugar. Sem versões, o Entregar é um só. */
  const entregasPorVersao = podeEditada && posicao ? entregasDoCard(versoesDaClaquete) : { botoes: [], menu: [] };
  const entregarAVersao = (letra: string) =>
    void entregaDaVersao.tocar({ letra: letra as VersaoNaPauta['letra'], montada: false }, { producao: card.id, dia: posicao?.dia ?? '', claquete: posicao?.claquete ?? '', nome: apelido || card.claquete || 'o card', letras: versoesDaClaquete.map((v) => v.letra) });
  const rotuloDaVersao = (letra: string) => daPauta?.posicao?.rotulos?.[letra];
  const mudarAEdicao = (l: LinhaDoCardNaPauta, estado: EstadoDaEdicao, desfazendo = false, mudaram?: readonly string[]) => {
    const chave = `${l.dia}|${l.claquete}`;
    const antes = marcadas.get(chave) ?? l.edicao ?? 'entrada';
    if (antes === estado) return;
    setMarcadas((m) => new Map(m).set(chave, estado));
    setRecusa('');
    // #418: a caixinha do desfazer só aparece com a resposta (o `mudaram`): antes dela, não há o que desfazer certo
    setDesfazivel(null);
    // as versões da claquete aberta na Pauta (#407): o "Entregar" monta todas, o "Desmarcar editada" desmarca todas; o
    // desfazer (#418) devolve só as que mudaram, cada uma como estava
    const daPosicao = daPauta?.posicao && l.dia === daPauta.posicao.dia && l.claquete === daPauta.posicao.claquete ? (daPauta.posicao.versoes ?? []) : [];
    const versoes = versoesDoPedidoDaEdicao(daPosicao, desfazendo ? { mudaram } : undefined);
    mudarEdicaoDaClaquete(card.id, l.dia, l.claquete, estado, versoes, desfazendo).then(
      (r) => {
        if (r.aberta) tomar(r.aberta);
        if (!desfazendo)
          setDesfazivel({
            texto: (
              <>
                <b className="mono">{l.claquete}</b>: {FRASE_DA_EDICAO[estado]}
              </>
            ),
            edicao: { linha: l, antes, mudaram: r.mudaram ?? [] },
            vez: Date.now(),
          });
        daPauta?.mudou?.();
      },
      (e) => {
        setMarcadas((m) => new Map(m).set(chave, antes));
        setDesfazivel(null);
        setRecusa(`Não mudou a edição: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      },
    );
  };
  /* a etapa da arte pelo estado do cabeçalho (#233): o mesmo dos botões do pé (o card muda de lista no Trello), com o
     desfazer */
  const mudarAEtapa = (etapa: ColunaDoBloco) => {
    if (etapa === card.etapa) return;
    const antes = card;
    // #566: entregue, a caixinha diz o que ficou sem marcar (as artes lidas agora; sem elas, as do card da tela)
    const faltava = etapa === 'entregue' ? textoDoQueFaltava(oQueFaltava(comAsArtes ? todasAsArtes : (card.artes.lista ?? []))) : '';
    mudou({ ...card, etapa });
    setRecusa('');
    mudarEtapaDaProducao(card.id, etapa).then(
      (r) => {
        if (r.producao) mudou(r.producao);
        setDesfazivel({ texto: <>Mudou para <b>{ROTULO_DA_COLUNA[etapa]}</b>{faltava && ` com ${faltava}`}</>, etapa: true, vez: Date.now() });
      },
      (e) => {
        mudou(antes);
        setRecusa(`Não mudou a etapa: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      },
    );
  };
  const desfazerAEtapa = () => {
    setDesfazivel(null);
    desfazerEtapaDaProducao(card.id).then(
      (r) => r.producao && mudou(r.producao),
      (e) => setRecusa(`Não desfez: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`),
    );
  };
  /** O estado do cabeçalho: para a arte, a etapa da Produção; para a edição, o da claquete na posição da Pauta. */
  const status = daArte || !posicao
    ? { etapa: card.etapa, pode: podeNoCard, titulo: 'Etapa da produção', mudar: mudarAEtapa }
    : { etapa: ETAPA_DA_EDICAO[edicaoAgora], pode: podeEditada, titulo: 'A edição', mudar: (e: ColunaDoBloco) => mudarAEdicao(posicao, EDICAO_DA_ETAPA[e]) };
  /* as etiquetas (#237): as da arte (as do Trello, as postas no PROMeiro e as automáticas, com o tom do quadro) e as da
     edição (as postas na claquete da posição e as automáticas, pela lista da Configuração). Pôr e tirar tem o desfazer */
  const tomDe = (nome: string) => escolhasDaArte?.find((e) => etiquetaComparavel(e.nome) === etiquetaComparavel(nome))?.tom ?? null;
  /* #260: as automáticas pela regra, com as artes lidas agora (o checklist que o card aberto acabou de ler); as do card
     da tela vinham da leitura de antes, e a "Alteração" sumia na primeira abertura depois de uma mudança no checklist */
  const automaticasDaArteAgora = lida?.artesDoCard ? automaticasDaArte({ artes: todasAsArtes, etapa: card.etapa }) : null;
  const etiquetasDoCard = automaticasDaArteAgora
    ? [...(card.etiquetas ?? []).filter((e) => !e.automatica && !automaticasDaArteAgora.some((n) => etiquetaComparavel(n) === etiquetaComparavel(e.nome))), ...automaticasDaArteAgora.map((nome) => ({ nome, automatica: true }))]
    : (card.etiquetas ?? []);
  const etiquetasDaArte: EtiquetaComTom[] = etiquetasDoCard.map((e) => ({ ...e, tom: tomDe(e.nome) }));
  const listaDaEdicao = lida?.etiquetasDaEdicao ?? [];
  const chaveDaPosicao = posicao ? `${posicao.dia}|${posicao.claquete}` : '';
  const postasNaEdicao = posicao ? (etiquetasMudadas.get(chaveDaPosicao) ?? posicao.etiquetas ?? []) : [];
  const automaticasNaEdicao = posicao ? automaticasDaEdicao({ artes: todasAsArtes, etapa: card.etapa }) : [];
  const etiquetasDaEdicao: EtiquetaComTom[] = posicao
    ? [
        ...listaDaEdicao.filter((e) => !e.automatica && postasNaEdicao.includes(e.id)).map((e) => ({ nome: e.nome, automatica: false, tom: e.cor })),
        ...automaticasNaEdicao.map((nome) => ({ nome, automatica: true, tom: listaDaEdicao.find((e) => etiquetaComparavel(e.nome) === etiquetaComparavel(nome))?.cor ?? null })),
      ]
    : [];
  const podeEtiquetasDaEdicao = !!posicao && armazenamento.tipo === 'servidor' && pode('editar');
  const mudarAEtiquetaDaArte = (nome: string, poe: boolean, desfazendo = false) => {
    setRecusa('');
    setDesfazivel(desfazendo ? null : { texto: <>{poe ? 'Pôs' : 'Tirou'} a etiqueta <b>{nome}</b></>, etiquetaArte: { nome, poe }, vez: Date.now() });
    mudou({ ...card, etiquetas: poe ? [...(card.etiquetas ?? []).filter((e) => !e.automatica), { nome, automatica: false }, ...(card.etiquetas ?? []).filter((e) => e.automatica)] : (card.etiquetas ?? []).filter((e) => e.automatica || etiquetaComparavel(e.nome) !== etiquetaComparavel(nome)) });
    mudarEtiquetaDaArte(card.id, nome, poe).then(
      (r) => {
        if (r.producao) mudou(r.producao);
        if (r.aberta) tomar(r.aberta);
        if (r.aviso) setRecusa(r.aviso);
      },
      (e) => {
        mudou(card);
        setDesfazivel(null);
        setRecusa(`Não mudou a etiqueta: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      },
    );
  };
  const mudarAEtiquetaDaEdicao = (l: LinhaDoCardNaPauta, id: string, poe: boolean, desfazendo = false) => {
    const chave = `${l.dia}|${l.claquete}`;
    const antes = etiquetasMudadas.get(chave) ?? l.etiquetas ?? [];
    const nome = listaDaEdicao.find((e) => e.id === id)?.nome ?? id;
    setEtiquetasMudadas((m) => new Map(m).set(chave, poe ? [...antes.filter((x) => x !== id), id] : antes.filter((x) => x !== id)));
    setRecusa('');
    setDesfazivel(desfazendo ? null : { texto: <>{poe ? 'Pôs' : 'Tirou'} a etiqueta da edição <b>{nome}</b></>, etiquetaEdicao: { linha: l, id, nome, poe }, vez: Date.now() });
    mudarEtiquetaDaEdicao(card.id, l.dia, l.claquete, id, poe).then(
      (r) => {
        if (r.aberta) tomar(r.aberta);
        daPauta?.mudou?.();
      },
      (e) => {
        setEtiquetasMudadas((m) => new Map(m).set(chave, antes));
        setDesfazivel(null);
        setRecusa(`Não mudou a etiqueta: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      },
    );
  };
  const apagarAgora = () => {
    if (!confirmaApagar) return;
    const trello = confirmaApagar.trello && !!lida?.trello && !foraDoTrello;
    setConfirmaApagar({ ...confirmaApagar, indo: true });
    apagarOCard(producao, fraseDoApagar(apelido || card.claquete), { trello }).then(
      () => fecharOCard(),
      (e) => {
        setConfirmaApagar(null);
        setRecusa(`Não apagou: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      },
    );
  };
  // o Trello é de quem é da arte e da coordenação (o editor não tem acesso ao Trello dos designers)
  const veOTrello = pode('producoes') || pode('pauta');
  // #297: o card que saiu do Trello mostra o mesmo botão, parado ("Fora do Trello" só no title)
  const foraDoTrello = !!lida?.foraDoTrello || !!card.foraDoTrello;
  // #297: apagar é de quem mexe nos cards da praça (o servidor confere); a confirmação fica no próprio pé
  const podeApagar = armazenamento.tipo === 'servidor' && pode('producoes', card.praca);

  const tempoAberto = abertas.has('tempo');
  /* #403: a linha do tempo nova (a E do #400), recolhida de início. #441: no pé do card (o rótulo e a última ação). #465:
     aberta, sobe do pé por cima do corpo do card (a `CaixaQueSobe`), sem empurrar nada; fecha no rótulo, fora ou no Esc */
  const linhaDoTempo = (
    <CaixaQueSobe className="cu-gaveta" classeDoCartao="cu-tempo-caixa" aberta={tempoAberto && itensDoTempo.length > 0} fechar={() => tempoAberto && alternar('tempo')} controle="cu-rotulo-tempo">
      {/* #497: fechada, a linha do tempo entra depois do primeiro desenho */}
      {((tempoAberto && comCorpo) || pintouOCorpo) && <LinhaDoTempoDoCard id="tempo" naCaixa itens={itensDoTempo} aberta={tempoAberto} alternar={() => alternar('tempo')} pessoa={(n) => pessoaDe(n, '')} />}
    </CaixaQueSobe>
  );
  /** #408: o texto do roteiro, com o redator e o "abrir a revisão" no pé (#417: o mesmo pé na seção recolhida) */
  const redatorDoTexto = (onde: string) => (
    <>
      <span className="cu-texto-quem">Redator</span>
      {card.redator ? <span className="cu-pessoas">{pessoa(card.redator, 'Redator', undefined, false, onde)}</span> : <Vazio pequeno como="span">sem redator</Vazio>}
    </>
  );
  /* #441: o tempo e o selo do roteiro, à vista de todos (é o editor quem fecha a chamada no tempo): na linha da versão do
     texto; recolhido, na barra do texto (#471, o tempo e o chip do selo, à parte) */
  const tempoDaChamada = tempo && (
    <span className={`cu-tempo-da-chamada${tempo.estimada ? ' estimada' : ''}`} title={tempo.estimada ? 'A leitura estimada da locução e das sonoras' : 'O tempo da chamada, do roteiro'}>
      {tempo.texto}
    </span>
  );
  const duracao = (tempo || selo) && (
    <span className="cu-tempo-e-selo">
      {tempoDaChamada}
      {selo && (
        <span className="cu-selo" title={`Selo: ${selo}`}>
          {seloCurto(selo)}
        </span>
      )}
    </span>
  );
  // #459: deitado (baixo demais para o roteiro ao lado), uma coluna só
  const arranjo = arranjoDoCard({ texto: !!texto, celular, textoAoLado: abertas.has('texto-ao-lado') && !deitada, funcao });
  /** #459: o Roteiro que abre ali mesmo, entre as seções: no celular, deitado e, em toda tela, no card do editor */
  const roteiroNoLugar = celular || deitada || funcao === 'editor';
  /** #441: encolher o roteiro (as seções numa coluna só) ou trazê-lo de volta ao lado, com a troca animada; a escolha fica
      guardada, como as seções lembradas */
  const trocarORoteiro = () => {
    prepararTroca(arranjo === 'duas');
    alternar('texto-ao-lado');
  };
  // #459: no card do editor (fora do celular, onde fica corrido), o roteiro numa coluna só vem em Vídeo e Áudio
  const caixaDoTexto = texto && <TextoDoRoteiroNoCard producao={card.id} texto={texto} versaoDoRoteiro={versaoDoRoteiro} colunas={funcao === 'editor' && !celular} titulo={!roteiroNoLugar} encolher={roteiroNoLugar ? undefined : trocarORoteiro} duracao={duracao} revisao={hashDoRoteiro || undefined} nomeDaRevisao={nomeDoLinkDoRoteiro} pe={redatorDoTexto('texto')} />;
  /* #471: recolhido, a barra de uma linha só (a versão e o dia, o tempo, o locutor, o selo, o redator e o "abrir a
     revisão"), sem o nome do arquivo */
  const barraDoTexto = texto && <BarraDoTextoRecolhido texto={texto} versaoDoRoteiro={versaoDoRoteiro} tempo={tempoDaChamada} locutor={texto.meta?.locutor?.trim() || undefined} selo={selo || undefined} pe={redatorDoTexto('barra')} revisao={hashDoRoteiro || undefined} nomeDaRevisao={nomeDoLinkDoRoteiro} />;
  /* o texto do roteiro como seção: no celular, a que recolhe no topo (#408); encolhido no computador, a linha recolhida
     no topo da coluna (o chevron traz o roteiro de volta ao lado) */
  const secaoDoTexto =
    texto &&
    (roteiroNoLugar ? (
      <Secao id="texto" titulo="Roteiro" icone="folha" extra={!abertas.has('texto') && barraDoTexto} aberta={abertas.has('texto')} alternar={() => alternar('texto')}>
        {caixaDoTexto}
      </Secao>
    ) : (
      <Secao id="texto" titulo="Roteiro" icone="folha" extra={barraDoTexto} aberta={false} alternar={trocarORoteiro}>
        {null}
      </Secao>
    ));
  const asSecoes = (
    <>
      {/* #459: no card do editor, sem a seção Edição, os avisos da Pauta da claquete abrem as seções */}
      {!daArte && daPauta?.extra && <div className="cu-avisos-da-pauta">{daPauta.extra}</div>}
      {ORDEM[funcao].map((s) => (
        <SecaoNaOrdem key={s}>{secoes[s as keyof typeof secoes]()}</SecaoNaOrdem>
      ))}
    </>
  );
  /* #441: o menu "…" do card. #459 e #501: os itens de cada card, em grupos separados pelo fio: no celular, primeiro o
     Status (a designer) ou as Etiquetas (o editor), que abrem a mesma escolha da cabeça, presa no "…"; depois, o lugar
     de origem (o Trello da designer, a Pauta do editor); por fim, o Apagar */
  const escolhaNoMenu = (m: 'etiquetas-arte' | 'etiquetas-edicao') => () => {
    setMenu(m);
    setAncora(maisAcoes.current?.getBoundingClientRect() ?? null);
  };
  const etiquetasNoMenu: ItemDoMenu[] = !celular
    ? []
    : daArte
      ? podeNoCard
        ? [{ nome: 'Status', icone: 'etiqueta', fazer: escolhaNoMenu('etiquetas-arte') }]
        : []
      : posicao && podeEtiquetasDaEdicao
        ? [{ nome: 'Etiquetas', icone: 'etiqueta', fazer: escolhaNoMenu('etiquetas-edicao') }]
        : [];
  const origemNoMenu: ItemDoMenu[] = daArte
    ? veOTrello && (foraDoTrello || lida?.trello)
      ? [{ nome: foraDoTrello ? 'Fora do Trello' : 'Abrir no Trello', icone: 'trello', href: lida?.trello ?? undefined, desligado: foraDoTrello || !lida?.trello, fazer: () => undefined }]
      : []
    : posicao
      ? [{ nome: 'Abrir na Pauta', icone: 'edicao', href: hashDaPauta({ dia: posicao.dia }), mesmaAba: true, fazer: () => undefined }]
      : [];
  const entregasNoMenu: ItemDoMenu[] = entregasPorVersao.menu.map((letra) => ({ nome: nomeDaEntrega(letra, rotuloDaVersao(letra)), icone: 'seta', fazer: () => entregarAVersao(letra) }));
  const apagarNoMenu: ItemDoMenu[] = podeApagar
    ? [
        { nome: 'Juntar a outro card', icone: 'importar', fazer: () => (setRecusa(''), setJuntando(true)) },
        { nome: 'Apagar', icone: 'lixo', fazer: () => (setRecusa(''), setConfirmaApagar({ trello: false })) },
      ]
    : [];
  const itensDoMenu: ItemDoMenu[] = [etiquetasNoMenu, entregasNoMenu, origemNoMenu, apagarNoMenu]
    .filter((g) => g.length)
    .flatMap((g, i) => g.map((it, j) => (i > 0 && j === 0 ? { ...it, separar: true } : it)));

  return (
    <DepoisDoPrimeiroDesenho.Provider value={pintouOCorpo}>
    <div className={`pa cu${texto ? ' com-texto' : ''}`} ref={raiz} data-producao={card.id} data-funcao={funcao} onKeyDown={escDoMenu}>
      <div className={`cu-area ${arranjo}${encolhida ? ' encolhida' : ''}`} ref={area}>
        <header className="cu-cabeca">
          {/* o que some ao rolar: o Status e as etiquetas */}
          <div className="cu-some cu-cab-sobre">
            <div>
              <span className="cu-sobre" data-etapa={status.etapa}>
                {status.pode ? (
                  <button type="button" className="cu-status" aria-haspopup="dialog" aria-expanded={menu === 'status'} aria-label={`${status.titulo}: ${ROTULO_DA_COLUNA[status.etapa]}`} onClick={abrirMenu('status')}>
                    <BolinhaDeEstado estado={status.etapa} tam="ficha" />
                    <span>{ROTULO_DA_COLUNA[status.etapa]}</span>
                    <Icone nome="baixo" tam={11} traco={2.2} />
                  </button>
                ) : (
                  <>
                    <BolinhaDeEstado estado={status.etapa} tam="ficha" />
                    <span>{ROTULO_DA_COLUNA[status.etapa]}</span>
                  </>
                )}
                {menu === 'status' && ancora && (
                  <BalaoDeEscolha
                    className="cu-balao-status"
                    titulo={status.titulo}
                    busca={false}
                    emOrdem
                    largura={240}
                    pelaEsquerda
                    ancora={ancora}
                    opcoes={COLUNAS.map((e) => ({ id: e, nome: ROTULO_DA_COLUNA[e], nota: daArte || !posicao ? '' : NOTA_DA_EDICAO[EDICAO_DA_ETAPA[e]], desligada: false }))}
                    candidatos={[]}
                    atuais={[status.etapa]}
                    escolher={(e) => {
                      fecharMenu();
                      status.mudar(e as ColunaDoBloco);
                    }}
                    fechar={fecharMenu}
                  />
                )}
                {/* as etiquetas da arte (#237), junto do estado; quem atribui arte põe e tira pelo balão. #349: na tela, "Status";
                    o botão é a mesma peça do da conversa (o mesmo peso e tamanho) */}
                <EtiquetasDoCard lista={etiquetasDaArte} className="cu-etiquetas" />
                {podeNoCard && (
                  <button type="button" className="cu-etiqueta-mais cu-botao-icone" aria-label="Status" title="Status" aria-expanded={menu === 'etiquetas-arte'} onClick={abrirMenu('etiquetas-arte')}>
                    <Icone nome="etiqueta" tam={17} traco={1.9} />
                  </button>
                )}
                {menu === 'etiquetas-arte' && ancora && (
                  <BalaoDeEscolha
                    className="cu-balao-etiquetas"
                    titulo="Status"
                    varios
                    busca={(escolhasDaArte ?? []).length > 8}
                    largura={280}
                    pelaEsquerda
                    ancora={ancora}
                    opcoes={(escolhasDaArte ?? []).map((e) => ({ id: e.nome, nome: e.nome, nota: '', desligada: false }))}
                    candidatos={[]}
                    atuais={(card.etiquetas ?? []).filter((e) => !e.automatica).flatMap((e) => (escolhasDaArte ?? []).filter((x) => etiquetaComparavel(x.nome) === etiquetaComparavel(e.nome)).map((x) => x.nome))}
                    escolher={(nome) => mudarAEtiquetaDaArte(nome, !(card.etiquetas ?? []).some((e) => !e.automatica && etiquetaComparavel(e.nome) === etiquetaComparavel(nome)))}
                    fechar={fecharMenu}
                  />
                )}
                {/* as da edição (#237), na claquete da posição da Pauta; quem edita põe e tira. #349: só na visão de quem edita
                    (o editor e a produção da edição): o card do designer não as mostra (a permissão fica como está) */}
                {posicao && !daArte && (etiquetasDaEdicao.length > 0 || podeEtiquetasDaEdicao) && (
                  <span className="cu-etiquetas-edicao" aria-label="As etiquetas da edição">
                    <span className="cu-etiquetas-de">edição</span>
                    <EtiquetasDoCard lista={etiquetasDaEdicao} />
                    {podeEtiquetasDaEdicao && (
                      <button type="button" className="cu-etiqueta-mais cu-botao-icone" aria-label="As etiquetas da edição" title="Etiquetas da edição" aria-expanded={menu === 'etiquetas-edicao'} onClick={abrirMenu('etiquetas-edicao')}>
                        <Icone nome="etiqueta" tam={17} traco={1.9} />
                      </button>
                    )}
                  </span>
                )}
                {menu === 'etiquetas-edicao' && ancora && posicao && !daArte && (
                  <BalaoDeEscolha
                    className="cu-balao-etiquetas"
                    titulo="Etiquetas da edição"
                    varios
                    busca={false}
                    largura={280}
                    pelaEsquerda
                    ancora={ancora}
                    opcoes={listaDaEdicao.filter((e) => !e.automatica).map((e) => ({ id: e.id, nome: e.nome, nota: '', desligada: false }))}
                    candidatos={[]}
                    atuais={postasNaEdicao}
                    escolher={(id) => mudarAEtiquetaDaEdicao(posicao, id, !postasNaEdicao.includes(id))}
                    fechar={fecharMenu}
                  />
                )}
                {/* #391: o marcador (o status lido do Trello) saiu daqui: repetia o Status, que já está nas etiquetas */}
                {/* #571: o roteiro ainda espera a revisão: o aviso junto do Status, com o caminho para ela */}
                {card.faltaRevisar && <FaltaRevisar roteiro={card.faltaRevisar} />}
              </span>
            </div>
          </div>
          <div className="cu-cab-botoes">
            <BotaoDaConversa conversa={conversa} />
            {itensDoMenu.length > 0 && (
              <button ref={maisAcoes} type="button" className="cu-botao-icone cu-mais-acoes" aria-haspopup="menu" aria-expanded={!!menuDoCard} aria-label="Mais ações" title="Mais ações" onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setMenuDoCard(menuDoCard ? null : { x: r.right, y: r.bottom + 6 });
              }}>
                <Icone nome="reticencias" tam={17} traco={2.8} />
              </button>
            )}
            {menuDoCard && <MenuDeContexto x={menuDoCard.x} y={menuDoCard.y} alinhar="direita" rotulo="Mais ações do card" itens={itensDoMenu} fechar={() => setMenuDoCard(null)} />}
            {juntando && <DialogoEntreCards card={{ ...card, claquete: apelido || card.claquete }} juntou={() => fecharOCard()} fechar={() => setJuntando(false)} />}
            <ExpandirOCardAberto />
            <FecharOCardAberto rotulo="Fechar a Produção" />
          </div>
          <div className="cu-cab-id">
            {/* #283: o pôster do filme, à esquerda do título e da atração. #441: do topo do título até a base da atração */}
            <ComPosterDoFilme poster={lida?.card ? lida.card.poster : card.poster}>
              <TituloDoCard alvo={alvo} claquete={card.claquete} apelido={apelido} podeMudar={armazenamento.tipo === 'servidor'} versaoDoRoteiro={versaoDoRoteiro} editar={editarApelido}>
                {/* a prioridade (#247): só o grifo no título, e o menu do clique direito */}
                <GrifoDaPrioridade alvo={{ producoes: [card.id] }} alta={card.alta} praca={card.praca} traco={tracoDe(card.id)} nome={apelido || card.claquete || 'a Produção'} ehClaquete={ehAClaquete(card.claquete, apelido)}>
                  {apelido || card.claquete ? <NomeDaClaquete nome={apelido || card.claquete} versoes={versoes} comSelo={false} /> : 'Sem claquete'}
                </GrifoDaPrioridade>
              </TituloDoCard>
              <div className="cu-cab-atracao">
              <span className="cu-pessoa-lugar">
                <ValorDoSeletor valor={atracaoAVista(card)} convite={podeNoCard ? 'ligar uma atração' : 'sem atração'} aberto={menu === 'atracao'} alternar={abrirMenu('atracao')} muda={podeNoCard} esperando={!lida} trocou={trocou === 'atracao'} rotulo="Atração" titulo={atracaoAVista(card) || undefined} />
              </span>
              {menuDaAtracao(menu === 'atracao')}
              </div>
            </ComPosterDoFilme>
            {/* #441: o Filme, só na sessão de filme: embaixo do pôster, e some ao rolar */}
            {lida?.sessaoDeFilme && (
              <div className="cu-some">
                <div>
                  <FilmeDoCard filme={lida.filme ?? null} pode={podeNoCard && !card.daPrevia} aberto={menu === 'filme'} abrir={() => (menu === 'filme' ? fecharMenu() : (setMenu('filme'), setAncora(null)))} fechar={fecharMenu} mudar={mudarOFilme} />
                </div>
              </div>
            )}
          </div>
          {/* a ficha na cabeça: as Campanhas (some ao rolar), os Designers e o PRAZO (ficam). Com a ficha ao lado do título, a linha das Campanhas fica na altura do Status */}
          <dl className="cu-ficha cu-cab-ficha">
            {/* #260: o vazio é só o "+" para quem liga; para quem só lê, a linha vazia some */}
            {(podeCampanhas || campanhasDoCard.length > 0) && (
              <div className="cu-some cu-par-campanhas">
                <div>
                  <div className="cu-par">
                    <RotuloDaFicha id="pa-rotulo-campanhas" icone="megafone">Campanhas</RotuloDaFicha>
                    <dd className="campanhas-do-card" role="group" aria-labelledby="pa-rotulo-campanhas">
                      <EtiquetaDaCampanha modo="todas" campanhas={campanhasDoCard} tirar={podeCampanhas ? (c) => campanha(c, false) : undefined} />
                      {podeCampanhas && (
                        <button type="button" className="cu-mais" aria-expanded={menu === 'campanha'} aria-label="Ligar a uma campanha" title="Ligar a uma campanha" onClick={() => setMenu(menu === 'campanha' ? null : 'campanha')}>
                          <Icone nome="mais" tam={14} traco={2.2} />
                        </button>
                      )}
                      {/* #350: o mesmo balão flutuante do seletor de atração, inteiro e por cima do card */}
                      <SeletorFlutuante aberto={menu === 'campanha'} className="pa-menu-campanha">
                        <MenuLigar
                          atracoes={paraLigar.map((c) => c.nome)}
                          ligar={(nome) => {
                            const c = paraLigar.find((x) => x.nome === nome);
                            if (c) campanha(c, true);
                          }}
                          nova={novaCampanha}
                          fechar={fecharMenu}
                          dica="Buscar campanha"
                          rotuloDaNova="+ Nova campanha"
                          pedirONome="Nome da nova campanha"
                        />
                      </SeletorFlutuante>
                    </dd>
                  </div>
                </div>
              </div>
            )}
            {/* #459: na ficha do card da designer, os Designers; na do editor, o Editor (o da Pauta: ninguém atribui) */}
            {daArte
              ? (podeMudar || card.designers.length > 0) && (
                  <div className="cu-par">
                    <RotuloDaFicha icone="pessoas">Designers</RotuloDaFicha>
                    <dd className="cu-pessoas">{designersDoCard}</dd>
                  </div>
                )
              : editorDaFicha && (
                  <div className="cu-par">
                    <RotuloDaFicha icone="pessoa">Editor</RotuloDaFicha>
                    <dd className="cu-pessoas">{pessoa(editorDaFicha, 'Editor', undefined, ehVoce(editorDaFicha, voceEditor))}</dd>
                  </div>
                )}
            {/* #441: PRAZO: o calendário e a data ("sem prazo" quando falta) e a praça */}
            <div className="cu-par">
              <RotuloDaFicha icone="calendario">Prazo</RotuloDaFicha>
              <dd>
                <p className="cu-linha cu-linha-prazo">
                  <PrazoDoCard c={card} hoje={hoje} definir={prazo.definir} convidar naFicha />
                  {card.praca ? <SeloDaPraca praca={card.praca} forma="solta" className="cu-praca" tam={12} /> : <span className="cu-praca sem">sem praça</span>}
                </p>
              </dd>
            </div>
          </dl>
          {(recusa || prazo.recusa || recusaDaTela) && (
            <p className="pa-recusa cu-aviso" role="alert">
              <BolinhaDeEstado estado="falta" />
              {recusa || prazo.recusa || recusaDaTela}
            </p>
          )}
        </header>

        {/* #441: o corpo, embaixo da cabeça. Duas colunas só com o texto do roteiro à vista (o texto à esquerda, as seções à
            direita); sem ele, ou encolhido, uma coluna; no celular, uma rolagem só. Cada coluna rola por dentro */}
        <div className={`cu-corpo-do-card ${arranjo}`} ref={corpo} aria-busy={!comCorpo || undefined}>
          {/* #471: a Descrição logo acima do texto do roteiro, aberto (na coluna dele) ou recolhido */}
          {comCorpo && colunasDoCorpo({ arranjo, descricao: !!blocoDaDescricao, texto: !!texto, funcao }).map((pecas, i, todas) => (
            <div key={i} className={todas.length === 2 ? (i === 0 ? 'cu-texto-col' : 'cu-lado-rola') : arranjo === 'celular' ? 'cu-rola' : 'cu-lado-rola'}>
              {pecas.map((peca) => (
                <Fragment key={peca}>{peca === 'descricao' ? blocoDaDescricao : peca === 'texto' ? (todas.length === 2 ? caixaDoTexto : secaoDoTexto) : asSecoes}</Fragment>
              ))}
            </div>
          ))}
          {linhaDoTempo}
        </div>
      </div>

      {/* #260: o pé só com o que tem. #441: a linha do tempo à esquerda; Voltar e, na ponta direita, Entregar */}
      {confirmaApagar ? (
        <footer className="pa-pe cu-pe cu-apagar-confirma" role="group" aria-label="Apagar o card">
          <span className="cu-apagar-pergunta">
            Apagar <b>{apelido || card.claquete || 'o card'}</b>?
          </span>
          {/* no Trello, só o card que ainda está lá; desligado de início */}
          {!!lida?.trello && !foraDoTrello && (
            <Interruptor className="cu-apagar-trello" ligado={confirmaApagar.trello} mudar={(trello) => setConfirmaApagar({ ...confirmaApagar, trello })}>
              também no Trello
            </Interruptor>
          )}
          <span className="pa-espaco" />
          <button type="button" className="botao" disabled={confirmaApagar.indo} onClick={() => setConfirmaApagar(null)}>
            Cancelar
          </button>
          <button type="button" className="botao perigo-cheio cu-apagar-sim" ref={botaoDeApagar} disabled={confirmaApagar.indo} onClick={apagarAgora}>
            {confirmaApagar.indo ? 'Apagando…' : 'Apagar'}
          </button>
        </footer>
      ) : (
        <footer className="pa-pe cu-pe">
          <TempoNoPe id="tempo" itens={itensDoTempo} aberta={tempoAberto} alternar={() => alternar('tempo')} pessoa={(n) => pessoaDe(n, '')} />
          <span className="cu-pe-acoes">
            {comecoDoPe}
            {/* o Entregar e o Voltar da arte são da arte; quem é da edição tem o "Entregar" da edição */}
            {daArte && etapa}
            {podeEditada && posicao && (
              <Vagas eixo="x" itens={entregasPorVersao.botoes.length ? entregasPorVersao.botoes : ['tudo']} chave={(k) => k}>
                {(k) =>
                  k === 'tudo' ? (
                    <button type="button" className={`botao cu-entregar-edicao${editadaAgora ? '' : ' primario'}`} aria-pressed={editadaAgora} onClick={() => mudarAEdicao(posicao, editadaAgora ? 'entrada' : 'editada')}>
                      {editadaAgora ? 'Desmarcar editada' : 'Entregar'}
                    </button>
                  ) : (
                    <button type="button" className={`botao cu-entregar-edicao cu-entregar-versao${k === entregasPorVersao.botoes.at(-1) ? ' primario' : ''}`} data-versao={k} title={nomeDaEntrega(k, rotuloDaVersao(k))} aria-label={nomeDaEntrega(k, rotuloDaVersao(k))} onClick={() => entregarAVersao(k)}>
                      Entregar {k}
                    </button>
                  )
                }
              </Vagas>
            )}
          </span>
        </footer>
      )}

      <PainelDaConversa
        conversa={conversa}
        avisar={setRecusa}
        noCard={{ postos: postosNoCard, pondo, por: podeNoCard ? porNoCard : undefined }}
        apagado={(c) =>
          setDesfazivel({
            texto: (
              <>
                Apagou o comentário de <b>{c.autor.nome}</b>
              </>
            ),
            comentario: c,
            vez: Date.now(),
          })
        }
      />
      <CaixinhaDoDesfazer caixinha={cadastro.caixinha ?? prazo.desfazivel ?? (desfazivel && { id: desfazivel.vez, texto: desfazivel.texto, desfazer: () => (desfazivel.comentario ? (setDesfazivel(null), conversa.voltar(desfazivel.comentario)) : desfazivel.anexo ? voltarAnexo(desfazivel.anexo) : desfazivel.etiquetaArte ? mudarAEtiquetaDaArte(desfazivel.etiquetaArte.nome, !desfazivel.etiquetaArte.poe, true) : desfazivel.etiquetaEdicao ? mudarAEtiquetaDaEdicao(desfazivel.etiquetaEdicao.linha, desfazivel.etiquetaEdicao.id, !desfazivel.etiquetaEdicao.poe, true) : desfazivel.edicao ? mudarAEdicao(desfazivel.edicao.linha, desfazivel.edicao.antes, true, desfazivel.edicao.mudaram) : desfazivel.etapa ? desfazerAEtapa() : desfazivel.caminho ? mudarCaminho(desfazivel.caminho.qual, desfazivel.caminho.antes, true) : desfazivel.descricao !== undefined ? salvarDescricao(desfazivel.descricao, true) : desfazivel.novaCampanha ? desfazerANova(desfazivel.novaCampanha) : desfazivel.designer ? (setDesfazivel(null), designer(desfazivel.designer.nome, true, desfazivel.designer.artes)) : desfazivel.campanha && campanha(desfazivel.campanha, true)), fechar: () => ((descricaoDeAntes.current = null), setDesfazivel(null)) }) ?? (artesDoCard.desfazivel && { id: artesDoCard.desfazivel.vez, texto: textoDoDesfazer(artesDoCard.desfazivel), desfazer: () => void artesDoCard.desfazer(), fechar: () => ((descricaoDeAntes.current = null), artesDoCard.esquecerDesfazer()) }) ?? entregaDaVersao.desfazivel} />
    </div>
    </DepoisDoPrimeiroDesenho.Provider>
  );
}

/** O nome da entrega de uma versão (#504): "Entregar H (hoje)", no botão (title) e no item do menu "…". */
const nomeDaEntrega = (letra: string, rotulo?: string) => `Entregar ${letra}${rotulo ? ` (${rotulo})` : ''}`;

/** Só para a lista das seções ter a chave certa. */
const SecaoNaOrdem = ({ children }: { children: ReactNode }) => <>{children}</>;

/** A Edição recolhida (#441): só a edição mais próxima de hoje (a em curso ou a próxima; se todas passaram, a última):
    o editor, os dias e o turno, com o "+N" das outras; a lista toda, só aberta. */
function ResumoDaEdicao({ linhas, hoje, semTurno, semEditor = false }: { linhas: readonly LinhaDoCardNaPauta[]; hoje: string; semTurno: (l: LinhaDoCardNaPauta) => boolean; /** #501: o editor vai no fim da linha, à parte */ semEditor?: boolean }) {
  const p = edicaoMaisProxima(entradasDaEdicao(linhas), hoje);
  if (!p) return <>fora da Pauta</>;
  const { entrada: e, outras } = p;
  return (
    <>
      {[semEditor && e.editor ? '' : e.editor.split(/\s+/)[0] || 'sem editor', diasEscritos(e.dias), semTurno(e.linhas[0]) ? '' : e.turnos.join(', ')].filter(Boolean).join(' · ')}
      {outras > 0 && (
        <span className="cu-mais-n" title={`e mais ${outras} ${outras > 1 ? 'edições' : 'edição'}`}>
          +{outras}
        </span>
      )}
    </>
  );
}

/** Os dias de uma entrada da EDIÇÃO (#439), no texto do resumo: os seguidos num trecho ("qua 2/12 – qui 3/12"). */
const diasEscritos = (dias: readonly string[]) => trechosDosDias(dias).map((t) => (t.de === t.ate ? diaComASemana(t.de) : `${diaComASemana(t.de)} – ${diaComASemana(t.ate)}`)).join(', ');

/**
 * Uma seção do card: o rótulo (o título que recolhe e abre, e o contador junto) à esquerda e o corpo à direita, na
 * grade única; fechada, o corpo vira a linha do resumo (o clique abre). A `acao` fica à vista mesmo fechada (o "Ver o
 * roteiro"). O corpo dobra (a altura que desliza); com o movimento reduzido, só troca.
 */
/** #459 e #501: o rótulo da ficha da cabeça: só o ícone (o nome fica no title e para o leitor de tela). */
function RotuloDaFicha({ id, icone, children }: { id?: string; icone: NomeIcone; children: string }) {
  return (
    <dt id={id} title={children}>
      <Icone nome={icone} tam={16} traco={1.8} />
      <span className="cu-dt-nome">{children}</span>
    </dt>
  );
}

export function Secao({ id, titulo, icone, dica, extra, resumo = '', pe, acao, aberta = true, alternar, fixa = false, children }: { id: SecaoDoCard | string; titulo: string; /** #459: o ícone da seção pai, antes do título (as de dentro não têm) */ icone?: NomeIcone; /** #395: o title do rótulo (o "N no texto · M a produzir" do card entregue) */ dica?: string; extra?: ReactNode; /** o que a recolhida mostra (a linha do tempo, #295: o último evento, a mesma peça da lista) */ resumo?: ReactNode; /** #459: recolhida, a pessoa no fim da linha (a bolinha e o nome), como no Roteiro */ pe?: ReactNode; acao?: ReactNode; aberta?: boolean; alternar?: () => void; /** sem recolher (o card resumido da Agenda, #241): o rótulo é só o título, e o corpo fica à vista */ fixa?: boolean; children: ReactNode }) {
  const corpo = `cu-corpo-${id}`;
  // #497: no card aberto, o corpo da seção recolhida entra depois do primeiro desenho (fechada, ele não aparece)
  const pintou = useContext(DepoisDoPrimeiroDesenho);
  if (fixa)
    return (
      <section className="cu-secao fixa" data-secao={id} aria-labelledby={`cu-rotulo-${id}`}>
        <div className="cu-rotulo">
          <h3 id={`cu-rotulo-${id}`} title={dica}>
            {icone && <Icone nome={icone} tam={16} traco={1.8} />}
            {titulo}
          </h3>
          {extra}
        </div>
        <div className="cu-corpo">{children}</div>
      </section>
    );
  return (
    <section className={`cu-secao${aberta ? '' : ' fechada'}`} data-secao={id} aria-labelledby={`cu-rotulo-${id}`}>
      <div className="cu-rotulo">
        <h3>
          <button type="button" id={`cu-rotulo-${id}`} aria-expanded={aberta} aria-controls={corpo} onClick={alternar} title={dica}>
            {icone && <Icone nome={icone} tam={16} traco={1.8} />}
            {titulo}
            <Icone nome="baixo" tam={14} traco={2} />
          </button>
        </h3>
        {extra}
      </div>
      <div className="cu-corpo">
        {/* #260: fechada e sem resumo (as Alterações vazias), nenhuma linha em branco */}
        {((!aberta && (resumo || pe)) || acao) && (
          <div className="cu-resumo-linha">
            {!aberta && resumo && (
              <button type="button" className="cu-resumo" tabIndex={-1} onClick={alternar}>
                {resumo}
              </button>
            )}
            {!aberta && pe && <span className="cu-resumo-pe">{pe}</span>}
            {acao}
          </div>
        )}
        <div className={`cu-dobra${aberta ? '' : ' fechada'}`} id={corpo} inert={!aberta}>
          <div>{aberta || pintou ? children : null}</div>
        </div>
      </div>
    </section>
  );
}

/** A EDIÇÃO (#439): o editor (vem da Pauta: ninguém atribui), os dias na pauta ("Na pauta", com o ícone que abre a
    Pauta no último dia, #349), a versão (pela preferência do código) e o turno. As linhas seguidas do mesmo editor viram
    uma entrada só, com os dias juntos ("qua 2/12 – qui 3/12 hoje") e as versões das pautas juntadas (só as da pauta: o
    título nunca dá versão). O editor não vê o próprio turno (`semTurno`: a arte e a coordenação veem). Fora da Pauta, o
    vazio. */
function EdicaoEEditor({ linhas, hoje, pessoa, semTurno }: { linhas: readonly LinhaDoCardNaPauta[]; hoje: string; pessoa: (nome: string) => ReactNode; semTurno: (l: LinhaDoCardNaPauta) => boolean }) {
  const ligado = useCodigoDasVersoes();
  if (!linhas.length) return null;
  return (
    <div className="cu-edicao">
      {entradasDaEdicao(linhas).map((e) => {
        const ultimo = e.dias[e.dias.length - 1];
        return (
          <dl key={`${e.dias[0]}|${e.editor}`} className="cu-napauta">
            <div className="cu-np-editor">
              <dt>Editor</dt>
              <dd className="cu-pessoas">{e.editor ? pessoa(e.editor) : <Vazio pequeno como="span">sem editor</Vazio>}</dd>
            </div>
            <div>
              <dt>Na pauta</dt>
              <dd>
                <DiasNaPauta entrada={e} hoje={hoje} />
                {/* #349: a Pauta já no dia da claquete (o último da entrada) */}
                <a className="botao-icone pequeno cu-ir-pauta" href={hashDaPauta({ dia: ultimo })} title={`Abrir a Pauta de ${diaComASemana(ultimo)}`} aria-label={`Abrir a Pauta de ${diaComASemana(ultimo)}`}>
                  <Icone nome="edicao" tam={15} traco={1.8} />
                </a>
              </dd>
            </div>
            {ligado && (
              <div>
                <dt>Versão</dt>
                <dd className="mono">{e.versao || '—'}</dd>
              </div>
            )}
            {!semTurno(e.linhas[0]) && (
              <div>
                <dt>Turno</dt>
                <dd>{e.turnos.join(', ') || '—'}</dd>
              </div>
            )}
          </dl>
        );
      })}
    </div>
  );
}

/** Os dias de uma entrada (#439): os seguidos num trecho ("qua 2/12 – qui 3/12"), os soltos separados por vírgula, e o
    "hoje", "amanhã" ou "ontem" (o `RelativoAMao`) ao lado do dia que é. */
function DiasNaPauta({ entrada, hoje }: { entrada: EntradaDaEdicao<LinhaDoCardNaPauta>; hoje: string }) {
  const dia = (d: string) => {
    const rel = diaRelativo(d, hoje);
    return (
      <>
        {diaComASemana(d)}
        {['hoje', 'amanhã', 'ontem'].includes(rel) && <RelativoAMao rel={rel} />}
      </>
    );
  };
  return (
    <>
      {trechosDosDias(entrada.dias).map((t, i) => (
        <Fragment key={t.de}>
          {i > 0 && ', '}
          {dia(t.de)}
          {t.ate !== t.de && <> – {dia(t.ate)}</>}
        </Fragment>
      ))}
    </>
  );
}

/** A Descrição enquanto o editor dela chega (#477): o mesmo lugar e a mesma caixa, com o texto guardado em parágrafos,
    para o card não pular quando o editor aparece. */
/** #497: as artes enquanto a leitura não chega: o "Lendo as artes…" por cima das linhas que o card da tela já sabe
    (os nomes, escondidos), que guardam a altura da lista: nada embaixo pula quando as artes chegam. */
function ArtesLendo({ lista, fogo, apagar }: { lista?: readonly { nome: string; feita: boolean }[]; fogo: boolean; apagar: boolean }) {
  // as alterações moram na lista delas (#234): a reserva é só das artes
  const artes = separarAsAlteracoes((lista ?? []).map((a): ArteDoCard => ({ nome: a.nome, itens: [], feita: a.feita, fogo: 1 }))).artes;
  if (!artes.length) return <p className="pa-lendo">Lendo as artes…</p>;
  return (
    <div className="pa-lendo-reserva">
      <p className="pa-lendo">Lendo as artes…</p>
      <div className="pa-lendo-linhas" aria-hidden="true" inert>
        <ListaDasArtes n={artes.length} fogo={fogo} apagar={apagar}>
          {artes.map((a, i) => (
            <ArteDaProducao key={`${i}|${a.nome}`} arte={a} n={i + 1} fogo={fogo} apagar={apagar ? () => undefined : undefined} />
          ))}
        </ListaDasArtes>
      </div>
    </div>
  );
}

function DescricaoEnquantoChega({ valor, editavel }: { valor: string; editavel: boolean }) {
  const paragrafos = valor.split(/\n{2,}/).filter((p) => p.trim());
  return (
    <div className={`cu-descricao${editavel ? ' editavel' : ''}`}>
      <div className="cu-descricao-texto">{paragrafos.length ? paragrafos.map((p, i) => <p key={i}>{p}</p>) : <p />}</div>
    </div>
  );
}
