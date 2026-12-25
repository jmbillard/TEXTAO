import { CartaoComFios } from '../CartaoComFios';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { caminhosNoSistema } from '../../modelo/caminhoDasPendencias';
import { paginasQueVe } from '../../modelo/paginasDaConfiguracao';
import { PAPEIS_INICIAIS, permissoesDoPapel } from '../../modelo/papeis';
import { SISTEMA_DE_QUEM_VE } from '../util';
import { useTelaDeCelular } from '../faixa';
import type { ItemDoTempoComAcoes } from '../LinhaDoTempoDoCard';
import type { PessoaDoCard } from '../pecasDoCard';
import { CRITERIOS } from '../fila';
import { ParadoNaTroca } from '../LugarGuardado';
import { EIXO_DA_SEMANA, numeroDoDia } from '../trocaDaPauta';
import { ArteDaProducao, AvisoNaArte, ListaDasArtes } from '../ArteDaProducao';
import { BolinhasDaArte } from '../BolinhasDaArte';
import { CapaDoBanco, CapaReserva, GradeDoBanco, ItemDoBanco } from '../GradeDoBanco';
import { ImagemDaAtracao } from '../ImagemDaAtracao';
import { PessoasDaDemo } from '../PessoasDaDemo';
import { ArtesQueRecolhem, CabecaQueRecolhe, CartaoQueRecolhe, Dobra, MaisQueAbre } from '../ArtesQueRecolhem';
import { ReguaDoTempo, TempoEmNumero } from '../ReguaDoTempo';
import { LinhaDosPalpites } from '../LinhaDosPalpites';
import { MaterialDoRoteiro, PontoDeMontagem } from '../MaterialDoRoteiro';
import { CartaoDaDecupagem, DecupagemDaEdicao, type DecupagemLida, type OrigemDoTc } from '../DecupagemDoRoteiro';
import { decupagemDoTexto, trechosComTexto, type TrechoDaFolha } from '../../modelo/decupagem';
import { arquivosDoRoteiro, decupagemDaEdicao } from '../../modelo/materialDoRoteiro';
import { ResumoDoMandar, type OQueVai } from '../ResumoDoMandar';
import { resumoDoMandar } from '../../modelo/resumoDoMandar';
import type { TempoDaChamada } from '../../modelo/tempoDaChamada';
import { BalaoAoPassar } from '../BalaoAoPassar';
import { BalaoDaDica } from '../Dica';
import { BalaoDeInfo } from '../BalaoDeInfo';
import { EscolhaNoBalao } from '../BalaoDeEscolha';
import { OPCOES_DO_ICONE, SeloDaPraca } from '../SeloDaPraca';
import { BuscaNaLupa } from '../BuscaNaLupa';
import { CaixaQueSobe } from '../CaixaQueSobe';
import { BotaoDeCopiar, CaminhosDaArte, CaminhosDaAtracao, CaminhosDoCard, CaminhosDoFilme } from '../CaminhosDaArte';
import { BalaoDaNota } from '../FioDoComentario';
import type { Comentario } from '../../modelo/comentarios';
import { DescricaoDoCard } from '../DescricaoDoCard';
import { CampoDeCaminho, CaminhoEmPilulas } from '../CampoDeCaminho';
import { CampoDoCadastro, LeituraDosFilmes } from '../AgendaDeFilmes';
import { Compartilhar, type Convite } from '../Compartilhar';
import { EtiquetaDeNovo, EtiquetaMudou } from '../ConversaDoCard';
import { ArquivosDoComentario, ArquivosParaMandar } from '../ArquivosDaConversa';
import { ImagemEmTelaCheia } from '../ImagemEmTelaCheia';
import { BotaoDoGravador, GravadorDeVoz, PlayerDeVoz } from '../MensagemDeVoz';
import { CaixinhaDoDesfazer } from '../desfazer';
import { CartaoDaManutencao } from '../CartaoDaManutencao';
import { ComparacaoDosCards } from '../ComparacaoDosCards';
import { AtracaoComFalta, type RespostaDaAtracao } from '../AtracaoComFalta';
import { MarcaDoPalpite } from '../MarcaDoPalpite';
import { TituloDaPagina } from '../TituloDaPagina';
import { Falta, FaltaDaCategoria, FaltaDasKeys, FaltaDoCaminho, FaltaGravada, type Gravou } from '../Falta';
import type { AtracaoDasPendencias, GravarNaAtracao } from '../../modelo/faltasDasAtracoes';
import { ConfirmacaoNoLugar, ConfirmarApagar } from '../ConfirmarApagar';
import { DialogoRecriar } from '../DialogoRecriar';
import { ConfirmarJuntar } from '../ConfirmarJuntar';
import { JuntarNoArrasto, type MudarOSinal } from '../JuntarNoArrasto';
import { JanelaDoDialogo } from '../JanelaDoDialogo';
import { EscolhaDaProducao } from '../EscolhaDaProducao';
import type { CardNaComparacao, ProducaoDasPendencias } from '../../modelo/pendencias';
import { ProducaoComFalta } from '../ProducaoComFalta';
import { useMarcar } from '../marcar';
import { BlocoDasProducoes } from '../BlocoDasProducoes';
import { ValorDoSeletor } from '../ValorDoSeletor';
import { EscolhaDoEstilo } from '../EstiloVisual';
import { EscolhaDoTema } from '../EscolhaDoTema';
import { RecomecarADemo } from '../RecomecarADemo';
import { caminhosDoMenu, type CaminhoDoMenu } from '../caminhosDoMenu';
import { MenuDoPerfil } from '../MenuDoPerfil';
import { PaginaDasPreferencias } from '../PaginaDasPreferencias';
import { EtiquetaDaCampanha } from '../EtiquetaDaCampanha';
import { EtiquetaDoCard, EtiquetasDoCard } from '../Etiquetas';
import { Presentes } from '../Filmes';
import { ResumoDosCards } from '../ResumoDosCards';
import { CriacaoDosCards } from '../CriacaoDosCards';
import type { CardNaCriacao, CriacaoDosCards as CriacaoDosCardsNaTela } from '../../filmes/criacaoDosCards';
import { BarraDaFileira } from '../BarraDaFileira';
import { CartaoDaVagaDoPoster } from '../CartaoDaVagaDoPoster';
import { FichaDoFilmeNaPrevia } from '../FichaDoFilmeNaPrevia';
import { EstadoDoDia } from '../EstadoDoDia';
import { PosicaoDoDia, type ListaDaPosicao } from '../PosicaoDoDia';
import { SeletorDeDias } from '../SeletorDeDias';
import { TURNOS_DE_FABRICA, type DiaDaEscala, type PosicaoDaEscala } from '../../modelo/escala';
import { montarSequencia } from '../../filmes/sequencia';
import type { Conferencia, FilmeLido, PaginaDaPrevia, PartesDoJuntar } from '../../dados/armazenamento';
import { Fogo, FogoComTroca, IconeDaIa } from '../fogo';
import { proximoUsoDeIa, type UsoDeIa } from '../../modelo/usoDeIa';
import { palavraDaPraca } from '../../modelo/pracas';
import type { LinhaDaPauta } from '../../modelo/pauta';
import { GrifoDaPrioridade } from '../GrifoDaPrioridade';
import { ArranjoDoHoje, GradeDeCards, GrupoDoHoje } from '../GrupoDoHoje';
import { DataDaSuaSemana, SuaSemana } from '../SuaSemana';
import { IconeDoSeletor, SeletorComIcones } from '../IconeDoSeletor';
import { Icone, LogoDoTrello, NOMES_DOS_ICONES } from '../icones';
import { LinhaDoTempoDoCard } from '../LinhaDoTempoDoCard';
import { ListaDeAchados } from '../ListaDeAchados';
import { MenuDeContexto } from '../MenuDeContexto';
import { BotaoNovoRoteiro } from '../BotaoNovoRoteiro';
import { EtapaDaClaquete } from '../EtapaDaClaquete';
import type { VocabularioDaLinha } from '../../modelo/linhaDaClaquete';
import { ContaDaColuna, RetratoDaPauta } from '../pecasDaPauta';
import { BlocoDaPessoa, ClaqueteFina, ColunaDaEquipe, PainelDeApoio } from '../pecasDoDiaDaPauta';
import { ClaqueteParaEscalar, ListaParaEscalar, type ClaqueteDaLista } from '../ListaParaEscalar';
import { TextoDaBolinha } from '../TextoDaBolinha';
import { Ajuda, CartaoDeExcecao, ValorDeAntes } from '../pecasDaConfiguracao';
import { CartaoDosAtalhos } from '../Atalhos';
import { FaixaDoApagado, LinkQuebrado } from '../LinkQuebrado';
import { TourDestaTela } from '../../tour/useTourDasTelas';
import { Bolinha, FaltaRevisar, ListaDeAlteracoes, MaisArte, PessoaNoCard, PosterDoFilme, ComPosterDoFilme } from '../pecasDoCard';
import { Chips, SeletorDeAtracao, SeletorFlutuante } from '../pecasDosCadastros';
import { IconeDaCampanha } from '../PosterDaCampanha';
import { PrazoDoCard, Exibe } from '../PrazoDaProducao';
import { CardDaTela } from '../Producoes';
import { BarraDasArtes } from '../BarraDasArtes';
import { MenuDaColuna, OrdenarPelaData, QuadroDasProducoes } from '../QuadroDasProducoes';
import { DockDasProducoes } from '../DockDasProducoes';
import { ClaqueteDaEscritaNaVitrine, ClaqueteDaRevisaoNaVitrine, DialogoDoArquivoNaVitrine, DockComumNaVitrine, FolhaNaVitrine, MenusDaFolha, ProgressoNaVitrine } from './pecasDaFolha';
import { QUADRO_DE_FABRICA, escolherOSubgrupo, mudarOSeparar, subgrupoDaColuna, subgruposDoMenu, type ColunasRecolhidas, type EscolhaDoQuadro, type OrdemDosCards, type Sentido } from '../../modelo/quadroDasProducoes';
import { cardNaEtapa, type BlocoDaPraca, type CardDaProducao } from '../../modelo/producoesPorPraca';
import { Riscado } from '../Riscado';
import { NomeDaClaquete, SeloDaVersao } from '../Apelido';
import { CaminhosDoTopo, SeletorDeArea } from '../SeletorDeArea';
import { EscolhaDaTextura } from '../TexturaDoPapel';
import { AbasDeTexto, AbasDoCriterio, ItemQueAbre, NumeroQueConta, Periodo, PeriodoQueConta, ResumoQueConta, SetasDoPeriodo, TopoDaAgenda, TopoDoDia, VoltarParaHoje, type AbaDaAgenda } from '../topoDaAgenda';
import { Vagas } from '../vagas';
import { FraseAMao } from '../cena';
import {
  AbaDaLista,
  AteDoPeriodo,
  BolinhaDeAviso,
  BolinhaDeEstado,
  BotaoDeIncluir,
  BotaoDeVoltar,
  BotaoDoTrello,
  BotaoQueSeExpande,
  CampoQueQuebra,
  CartaoDeAviso,
  Conta,
  ConviteCompacto,
  BotaoColarDoWord,
  ConviteDeArrastar,
  DivisoriaRecolhivel,
  EscolhaDeNome,
  FalhaDaLeitura,
  ListaDeNomes,
  Interruptor,
  Marca,
  MarcaDeSalvo,
  MarcaDoTopo,
  MarcaTexto,
  NadaNaBusca,
  NadaNoFiltro,
  NumeroCirculado,
  PilulaDeFiltro,
  RelativoAMao,
  SeletorDePraca,
  SugestoesEmBotoes,
  TituloQueSeEscreve,
  Vazio,
  VoceAMao,
} from '../pecas';

/* As peças da Vitrine (#445): para cada entrada do catálogo (`docs/componentes.md`, pelo id da âncora), o grupo em que
   ela mora na Vitrine e o que ela mostra:
   - `variacoes`: a peça de verdade, lado a lado nas variações, com dados fictícios (nenhum nome real);
   - `dentro`: a peça não se monta sozinha (não é exportada, ou só existe dentro de outra), e aparece na vitrine da
     outra, que o link leva;
   - `sem`: "sem vitrine ainda", com o motivo (um gancho ou uma função, sem nada para ver; ou a peça que lê o servidor).
   O teste `tests/vitrine.test.ts` confere que toda entrada do catálogo está aqui (e nada além dela). */

export const GRUPOS = [
  { id: 'fundamentos', nome: 'Fundamentos', sub: 'as cores, as letras, os raios, as sombras e os ícones' },
  { id: 'botoes', nome: 'Botões e ações', sub: 'o que se clica' },
  { id: 'estado', nome: 'Estado, etiquetas e contas', sub: 'o que diz como uma coisa está' },
  { id: 'mao', nome: 'À mão', sub: 'os rabiscos, os grifos, os riscados e a letra escrita' },
  { id: 'seletores', nome: 'Seletores, abas e filtros', sub: 'escolher entre poucas opções' },
  { id: 'baloes', nome: 'Menus e balões', sub: 'o que flutua por cima' },
  { id: 'campos', nome: 'Campos e escolhas', sub: 'escrever e escolher nomes, caminhos e pessoas' },
  { id: 'busca', nome: 'Busca', sub: 'a lupa e o que ela acha' },
  { id: 'avisos', nome: 'Avisos, vazios e convites', sub: 'o recado, o nada e o convite a começar' },
  { id: 'card', nome: 'O card e as seções', sub: 'o card das Produções e o que mora nele' },
  { id: 'listas', nome: 'Listas, agenda e tempo', sub: 'as colunas, os dias, os períodos e as contagens' },
  { id: 'topo', nome: 'Topo, marca e cenas', sub: 'a barra do topo, o logo e as cenas' },
  { id: 'configuracao', nome: 'Configuração e cadastros', sub: 'as páginas da Configuração' },
  { id: 'fogo', nome: 'O fogo e a IA', sub: 'a complexidade da arte' },
  { id: 'comportamento', nome: 'Comportamentos', sub: 'ganchos, funções e movimentos: sem peça própria para ver' },
] as const;
export type IdDoGrupo = (typeof GRUPOS)[number]['id'];

export interface Variacao {
  nome: string;
  /** a peça (um componente, para poder ter estado e ganchos) */
  Peca: () => ReactNode;
  /** a peça ocupa a largura toda da vitrine */
  largo?: boolean;
  /** a peça faz algo de verdade ao clicar (cria, grava): fica à vista, sem o clique */
  inerte?: boolean;
}

export type NaVitrine = { grupo: IdDoGrupo; nota?: string } & ({ variacoes: Variacao[] } | { dentro: string } | { sem: string });

// ------------------------------------------------------------------ os dados fictícios
import type { DiaNaEscala } from '../../modelo/minhaEscala';
import { nada, HOJE, ANA, BETO, CLARA, POSTER, card } from './dadosFicticios';
import { ConviteDaFolha } from '../ConviteDaFolha';
import { ListaDaClaquete } from '../ClaqueteNoTitulo';

/** O quadro das Produções (#520) com dados fictícios: a escolha, a ordem e as etapas mudam só na vitrine. */
const CARDS_DO_QUADRO: CardDaProducao[] = [
  card({ id: 'q1', etapa: 'entrada', designers: [], claquete: 'Show da Noite 05/12 SP', artes: { aProduzir: 2, entregues: 0 } }),
  card({ id: 'q2', etapa: 'entrada', designers: [], alta: true, claquete: 'Festa na Praça 06/12 RJ', atracao: 'Festa na Praça', praca: 'RJ', artes: { aProduzir: 1, entregues: 0 } }),
  card({ id: 'q3', etapa: 'produzindo', etiquetas: [{ nome: 'Aguardando material', automatica: false }], designers: [ANA.nome, CLARA.nome] }),
  card({ id: 'q4', etapa: 'entregue', claquete: 'Jogo Final 03/12 SP', atracao: 'Jogo Final', entregaEm: '2026-12-03T18:00:00-03:00', artes: { aProduzir: 2, entregues: 2 } }),
  card({ id: 'q5', etapa: 'entrada', claquete: 'Filme da Tarde 07/12', atracao: 'Filme da Tarde', praca: 'FILMES', semCard: true, designers: [], artes: { aProduzir: 0, entregues: 0 } }),
];
const blocosDoQuadro = (cards: CardDaProducao[]): BlocoDaPraca[] =>
  ['SP', 'RJ', 'FILMES'].map((praca) => ({ praca, nome: praca, colunas: { entrada: cards.filter((c) => c.praca === praca && c.etapa === 'entrada'), produzindo: cards.filter((c) => c.praca === praca && c.etapa === 'produzindo'), entregue: cards.filter((c) => c.praca === praca && c.etapa === 'entregue') } }));
/** O Juntar (#608) na vitrine: dois cards da mesma chamada, com tudo diferente. */
const PARTES_NA_VITRINE: PartesDoJuntar = {
  visto: 'vitrine',
  podePrazo: { 'v-sai': true, 'v-fica': true },
  pessoas: [ANA, BETO, CLARA],
  sai: {
    id: 'v-sai', conta: { entregues: 1, total: 2 }, claquete: 'Domingo de Estrelas Final 20/12 SP', apelido: '', praca: 'SP', etapa: 'entrada', atracao: 'Domingo de Estrelas', prazo: '2026-12-19T13:00:00.000Z',
    descricao: 'Chamada da final, 30 s. Usar a foto oficial do elenco.', roteiro: null, designers: [CLARA.nome], alteracoes: [],
    artes: [{ nome: 'VINHETA FINAL', feita: false }, { nome: 'DOMINGO', feita: true }],
    anexos: [{ id: 'v-ax1', nome: 'foto-do-elenco.jpg', mime: 'image/jpeg', tamanho: 48_000, em: '2026-12-17T11:40:00.000Z', quem: BETO.nome, caminho: POSTER }],
  },
  fica: {
    id: 'v-fica', conta: { entregues: 1, total: 4 }, claquete: 'Domingo de Estrelas 20/12 SP', apelido: '', praca: 'SP', etapa: 'produzindo', atracao: 'Domingo de Estrelas', prazo: '2026-12-18T18:00:00.000Z',
    descricao: '', roteiro: { id: 'v-roteiro', em: '2026-12-16T12:50:00.000Z', versao: 1 }, designers: [ANA.nome],
    alteracoes: [{ nome: 'ALTERAÇÃO: Trocar a cor do lettering', feita: false }],
    artes: [{ nome: 'HOJE', feita: true }, { nome: 'AMANHÃ', feita: false }, { nome: 'DOMINGO', feita: false }],
    anexos: [],
  },
};
const cardNaVitrine = ({ id, claquete, etapa }: PartesDoJuntar['sai']) => ({ id, claquete, etapa, artes: '' });
const JuntarNaVitrine = () => <ConfirmarJuntar sai={cardNaVitrine(PARTES_NA_VITRINE.sai)} fica={cardNaVitrine(PARTES_NA_VITRINE.fica)} partes={PARTES_NA_VITRINE} juntar={() => Promise.resolve()} cancelar={nada} />;
/** O sinal do arrasto parado sobre um card de exemplo. */
function SinalNaVitrine({ outraPraca = false }: { outraPraca?: boolean }) {
  const alvo = useRef<HTMLDivElement>(null);
  const mudar = useRef<MudarOSinal>(null);
  useEffect(() => {
    const el = alvo.current!;
    const mostrar = () => {
      const r = el.getBoundingClientRect();
      mudar.current?.({ alvo: el, ponteiro: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, toque: false, contou: 1200, conta: 1, outraPraca, aviso: outraPraca });
    };
    mostrar();
    // a página da vitrine rola: o sinal é preso à janela
    addEventListener('scroll', mostrar, true);
    return () => removeEventListener('scroll', mostrar, true);
  }, [outraPraca]);
  return (
    <div style={{ paddingBottom: 90, width: 280 }}>
      <div ref={alvo}>
        <CardDaTela c={card({ id: 'v-alvo', praca: outraPraca ? 'RJ' : 'SP' })} hoje={HOJE} acoes={null} abrir={nada} como="div" forma={{ forma: 'leve', sigla: outraPraca, densidade: 'card' }} />
      </div>
      <JuntarNoArrasto ref={mudar} card={card({ id: 'v-ar', etapa: 'entrada', claquete: 'Show da Noite Final 05/12 SP' })} />
    </div>
  );
}
/** Na vitrine, o arrasto de ninguém (sem designer ligado). */
const NA_VITRINE = { designer: null, arrasto: true };
function QuadroNaVitrine({ linhas = false, inicial = QUADRO_DE_FABRICA }: { linhas?: boolean; inicial?: EscolhaDoQuadro }) {
  const [cards, setCards] = useState(CARDS_DO_QUADRO);
  const [escolha, setEscolha] = useState(inicial);
  const [ordem, setOrdem] = useState<OrdemDosCards>({});
  const [colunas, setColunas] = useState<ColunasRecolhidas>({});
  return (
    <QuadroDasProducoes
      blocos={blocosDoQuadro(cards)}
      filmes="FILMES"
      hoje={HOJE}
      escolha={escolha}
      mudarEscolha={setEscolha}
      ordem={ordem}
      mudarOrdem={setOrdem}
      colunas={colunas}
      mudarColunas={setColunas}
      linhas={linhas}
      card={(c, o) => <CardDaTela c={c} hoje={HOJE} acoes={null} abrir={nada} como="div" forma={{ forma: 'leve', ...o }} />}
      recusaDeMudar={() => null}
      mudar={(c, etapa) => setCards((l) => l.map((x) => (x.id === c.id ? cardNaEtapa(x, etapa, NA_VITRINE) : x)))}
      naEtapa={(c, etapa) => cardNaEtapa(c, etapa, NA_VITRINE)}
      abrir={nada}
      pedir={nada}
    />
  );
}
function OrdenarNaVitrine() {
  const [s, setS] = useState<Sentido>('decresc');
  return <OrdenarPelaData rotulo="Ordenar a Entrada pela data" sentido={s} ordenar={setS} />;
}
function MenuNaVitrine({ separado = true }: { separado?: boolean }) {
  const [escolha, setEscolha] = useState(() => mudarOSeparar(QUADRO_DE_FABRICA, 'promeiro:pracas', separado));
  const [marcadas, setMarcadas] = useState<string[] | undefined>(undefined);
  return (
    <MenuDaColuna
      nome="Entrada"
      separar={{ ligado: !escolha.semSeparar.length, mudar: (ligado) => setEscolha((e) => mudarOSeparar(e, 'promeiro:pracas', ligado)) }}
      subgrupo={{ opcoes: subgruposDoMenu(escolha, 'promeiro:pracas'), escolhida: subgrupoDaColuna(escolha, 'promeiro:pracas', 'entrada'), escolher: (sub) => setEscolha((e) => escolherOSubgrupo(e, 'promeiro:pracas', 'entrada', sub)) }}
      ordenar={nada}
      atracoes={[{ id: 'FESTA NA PRACA', nome: 'Festa na Praça', n: 1 }, { id: 'SHOW DA NOITE', nome: 'Show da Noite', n: 2 }]}
      marcadas={marcadas}
      filtrar={(ids) => setMarcadas(ids ?? undefined)}
    />
  );
}
/** A Dock das Produções (#521) com dados fictícios: as escolhas e os filtros mudam só na vitrine. */
function DockNaVitrine({ comeca, comIcone = false }: { comeca: 'aberta' | 'recolhida' | 'faixa'; comIcone?: boolean }) {
  const [layout, setLayout] = useState<'lista' | 'kanban'>('kanban');
  const [ligados, setLigados] = useState<ReadonlySet<string>>(new Set(['prioridades']));
  const [desligadas, setDesligadas] = useState<ReadonlySet<string>>(new Set());
  const alternar = (set: (f: (s: ReadonlySet<string>) => ReadonlySet<string>) => void, id: string) =>
    set((s) => {
      const n = new Set(s);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  return (
    <DockDasProducoes
      comeca={comeca}
      layout={{ opcoes: [{ id: 'lista', nome: 'Lista', icone: <Icone nome="lista" tam={14} traco={2} /> }, { id: 'kanban', nome: 'Kanban', icone: <Icone nome="quadro" tam={14} traco={2} /> }], escolhida: layout, escolher: setLayout }}
      filtros={(
        [
          ['semDesigner', 'sem designer', 'pessoas', 4],
          ['meus', 'meus cards', 'estrela', 2],
          ['prioridades', 'prioridades', 'sirene', 1],
        ] as const
      ).map(([id, nome, icone, n]) => ({ id, nome, icone, n, ligado: ligados.has(id), alternar: () => alternar(setLigados, id) }))}
      pracas={{
        // #560: as letras do selo ou, com a escolha da Configuração, o ícone
        opcoes: (
          [
            ['FILMES', 'FI', 'Filmes', 1, 'filme'],
            ['VTS', 'VT', 'VTs', 2, 'camera'],
            ['SP', 'SP', 'São Paulo', 3, 'pino'],
            ['RJ', 'RJ', 'Rio de Janeiro', 2, 'pino'],
          ] as const
        ).map(([id, letras, nome, n, icone]) => ({ id, letras, nome, n, ligada: !desligadas.has(id), ...(comIcone ? { icone } : {}) })),
        alternar: (id) => alternar(setDesligadas, id),
      }}
    >
      {null}
    </DockDasProducoes>
  );
}
function BarraNaVitrine({ feitas, total }: { feitas: number; total: number }) {
  const [aberta, setAberta] = useState(false);
  return <BarraDasArtes feitas={feitas} total={total} nomes={['HOJE', 'AMANHÃ', 'DOMINGO']} aberta={aberta} alternar={() => setAberta((a) => !a)} />;
}

const ITENS_DO_TEMPO: ItemDoTempoComAcoes[] = [
  { quando: '2026-12-04T10:20:00-03:00', texto: 'Ana Exemplo marcou a arte HOJE', quem: ANA.nome, acao: 'marcou a arte HOJE', doPROMeiro: true, etapa: 'produzindo' },
  { quando: '2026-12-04T09:05:00-03:00', texto: 'Ana Exemplo moveu para Produzindo', quem: ANA.nome, acao: 'moveu para Produzindo', doPROMeiro: true, etapa: 'produzindo', abreEtapa: true },
  { quando: '2026-12-03T17:40:00-03:00', texto: 'Beto Fictício mandou o roteiro', quem: BETO.nome, acao: 'mandou o roteiro', doPROMeiro: true, etapa: 'entrada' },
];
const pessoaDe = (nome: string): PessoaDoCard => [ANA, BETO, CLARA].find((p) => p.nome === nome) ?? { nome, email: '', papel: '' };

// ------------------------------------------------------------------ ajudantes das vitrines com estado
/** O `TopoDaAgenda` com o arranjo da largura da tela, como na Agenda: o CSS do celular espera o arranjo do celular. */
function TopoNaLargura(props: Omit<ComponentProps<typeof TopoDaAgenda>, 'celular'>) {
  return <TopoDaAgenda {...props} celular={useTelaDeCelular()} />;
}

function ComAlternar({ children }: { children: (aberto: boolean, alternar: () => void) => ReactNode }) {
  const [aberto, setAberto] = useState(false);
  return <>{children(aberto, () => setAberto((v) => !v))}</>;
}
/** O roteiro de exemplo do Material e da decupagem da edição (#460): a pasta do MC, um arquivo sem pasta, os TCs. */
const trechoDeExemplo = (tipo: string, texto: string) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: texto }] });
const ROTEIRO_DO_MATERIAL = {
  type: 'doc',
  content: [
    trechoDeExemplo('producao', 'MATERIAL DISPONÍVEL NO MC, CAMINHO:'),
    trechoDeExemplo('producao', 'Projects / Main / PROMOCOES / SERIE / INGEST / EPISODIO_03'),
    trechoDeExemplo('producao', 'Arquivos: SERIE_EPISODIO_03_v2.mxf'),
    trechoDeExemplo('edicao', '00:02 Cenas do porto de madrugada'),
    trechoDeExemplo('sonora', '03:00 Clara Dias: Nosso banco de dados tem mais de mil registros.'),
    trechoDeExemplo('sonora', 'Beto off: O programa teve acesso a imagens inéditas!'),
  ],
};
/** O Material com o ponto de montagem que se guarda na vitrine (nada fica no navegador). */
function MaterialDeExemplo({ montagem: inicial }: { montagem: string }) {
  const [montagem, setMontagem] = useState(inicial);
  const [recolhida, setRecolhida] = useState(false);
  return <MaterialDoRoteiro arquivos={arquivosDoRoteiro(ROTEIRO_DO_MATERIAL)} edicao={{ montagem, guardarMontagem: setMontagem }} recolhida={recolhida} alternar={() => setRecolhida((r) => !r)} ir={() => {}} avisar={() => {}} />;
}
/** Os TCs de um roteiro fictício, lidos pela regra de verdade (sem editor: o clique não leva a lugar nenhum). */
const TRECHOS_DOS_TCS: TrechoDaFolha[] = (
  [
    ['edicao', '00:02 Cenas do porto de madrugada'],
    ['locucao', 'QUANDO O NAVIO ATRACA, A FISCALIZAÇÃO JÁ ESTÁ DE OLHO.'],
    ['sonora', '03:00 Clara Dias: Nosso banco de dados tem mais de mil registros.'],
    ['edicao', '13:13 Zoom no colete da fiscalização'],
    ['sonora', '01:50 Beto on: Nós vamos acompanhar agora uma operação no porto.'],
    ['edicao', 'de novo, 13:13 Zoom no colete'],
    ['locucao', 'NO DOMINGO, NO PROGRAMA.'],
  ] as const
).map(([tipo, texto], i) => ({ tipo, texto, onde: i }));
const TCS_DE_EXEMPLO: DecupagemLida = { de: null, tcs: decupagemDoTexto(TRECHOS_DOS_TCS), trechos: trechosComTexto(TRECHOS_DOS_TCS) };
const SEM_TC: DecupagemLida = { de: null, tcs: [], trechos: 0 };
/** Na vista da edição, a origem de cada TC: a dele ou o arquivo citado no roteiro. */
const ORIGEM_DE_EXEMPLO: OrigemDoTc = (t) => ({ origem: t.origem || 'SERIE_EPISODIO_03_v2.mxf', origemIncerta: false });
function DecupagemNaLateralDeExemplo({ lida, origem }: { lida: DecupagemLida; origem?: OrigemDoTc }) {
  const [recolhida, setRecolhida] = useState(false);
  return (
    <div style={{ height: 420, display: 'flex', flexDirection: 'column' }}>
      <CartaoDaDecupagem editor={null} lida={lida} recolhida={recolhida} alternar={() => setRecolhida((r) => !r)} arrasta={false} origem={origem} />
    </div>
  );
}
function DecupagemDeExemplo() {
  const [recolhida, setRecolhida] = useState(false);
  return <DecupagemDaEdicao linhas={decupagemDaEdicao(ROTEIRO_DO_MATERIAL)} recolhida={recolhida} alternar={() => setRecolhida((r) => !r)} />;
}
/** O Hoje do designer em colunas (hoje-colunas) com dados fictícios: Demandas | Chegou | Avisos (três no computador,
    duas no tablet, uma no celular). */
function HojeEmColunas() {
  const [recolhido, setRecolhido] = useState(false);
  return (
    <ArranjoDoHoje
      demandas={
        <GrupoDoHoje id="meus" icone="colunas" titulo="Demandas" n={1} rotulo="1 card seu" corpo="cards">
          <GradeDeCards rotulo="Demandas"><CardDaTela c={card({ id: 'v-d' })} hoje={HOJE} acoes={null} abrir={nada} forma={{ forma: 'leve', sigla: true }} /></GradeDeCards>
        </GrupoDoHoje>
      }
      chegou={
        <GrupoDoHoje id="chegou" icone="baixar" titulo="Chegou" n={1} rotulo="1 card sem designer" corpo="linhas" recolhe={{ recolhido, alternar: () => setRecolhido((r) => !r) }}>
          <ul className="hoje-lista"><CardDaTela c={card({ id: 'v-c', etapa: 'entrada', designers: [] })} hoje={HOJE} acoes={null} abrir={nada} forma={{ forma: 'item' }} /></ul>
        </GrupoDoHoje>
      }
      lado={
        <Vagas itens={['avisos']} chave={(k) => k}>
          {() => (
            <GrupoDoHoje id="avisos" icone="comentario" titulo="Avisos" n={1} rotulo="1 aviso" corpo="linhas">
              <ul className="hoje-lista">
                <li className="aviso-curto">
                  <Bolinha p={BETO} />
                  <span className="aviso-curto-abre">
                    <span className="aviso-curto-quem"><b>Beto</b> citou você · 9h58</span>
                    <span className="aviso-curto-frase">“Confere a arte do Show da Noite?”</span>
                  </span>
                </li>
              </ul>
            </GrupoDoHoje>
          )}
        </Vagas>
      }
    />
  );
}

/** Os 21 dias fictícios da Sua semana, de ontem (3/12) em diante. */
const DIAS_DA_TABELA = Array.from({ length: 21 }, (_, i) => new Date(Date.UTC(2026, 11, 3 + i)).toISOString().slice(0, 10));
const trabalha = (dia: string, turno: string, inicio: string, fim: string, plantao = false): DiaNaEscala => ({ dia, estado: 'trabalha', turno, inicio, fim, ilha: '', marca: '', plantao });
const folga = (dia: string): DiaNaEscala => ({ dia, estado: 'folga', motivo: '' });
/** Os seus dias: o plantão no sábado (5/12), a folga no domingo e as do fim de semana seguinte. */
const MEUS_DIAS_FICTICIOS = DIAS_DA_TABELA.map((dia, i) => (i === 2 ? trabalha(dia, 'Plantão', '10:00', '19:00', true) : [3, 9, 10].includes(i) ? folga(dia) : trabalha(dia, 'Tarde', '14:00', '23:00')));
/** A sua escala começa hoje (ontem vem da equipe). */
const DIAS_DA_SEMANA_FICTICIA = MEUS_DIAS_FICTICIOS.slice(1);

/** A equipe fictícia nos mesmos dias: você (a Ana), o Beto de manhã nos dias de semana e a Clara no plantão do domingo. */
const EQUIPE_DA_SEMANA_FICTICIA = [
  { nome: ANA.nome, voce: true, dias: MEUS_DIAS_FICTICIOS },
  { nome: BETO.nome, voce: false, dias: DIAS_DA_TABELA.map((dia, i) => ([2, 3, 9, 10].includes(i) ? folga(dia) : trabalha(dia, 'Manhã', '07:00', '16:00'))) },
  { nome: CLARA.nome, voce: false, dias: DIAS_DA_TABELA.map((dia, i) => (i === 3 ? trabalha(dia, 'Plantão', '10:00', '19:00', true) : trabalha(dia, 'Tarde', '14:00', '23:00'))) },
];

/** A data do título que abre a Sua semana, com dados fictícios. */
function DataQueAbre({ inicial }: { inicial: boolean }) {
  const [aberta, setAberta] = useState(inicial);
  return (
    <div className="vitrine-sua-semana">
      <DataDaSuaSemana data="sexta, 4 de dezembro" dia={DIAS_DA_SEMANA_FICTICIA[0]} aberta={aberta} alternar={() => setAberta((a) => !a)} />
      <SuaSemana escala={{ dias: DIAS_DA_SEMANA_FICTICIA, plantoes: DIAS_DA_SEMANA_FICTICIA.filter((d) => d.estado === 'trabalha' && d.plantao), supervisiona: [DIAS_DA_SEMANA_FICTICIA[1].dia] }} hoje={HOJE} aberta={aberta} equipe={EQUIPE_DA_SEMANA_FICTICIA} abrirAEscala={nada} />
    </div>
  );
}

/** A Ajuda já aberta, como depois do clique no "?". */
function AjudaAberta() {
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // depois da montagem: no StrictMode, o efeito roda duas vezes, e o segundo clique fecharia
    const t = setTimeout(() => caixa.current?.querySelector('button')?.click());
    return () => clearTimeout(t);
  }, []);
  return (
    <div ref={caixa} className="vitrine-ajuda">
      <Ajuda nome="Turnos" texto="Os horários de cada turno da edição. O turno da noite vale para a escala da semana inteira." />
    </div>
  );
}

function ComValor<T>({ inicial, children }: { inicial: T; children: (v: T, mudar: (v: T) => void) => ReactNode }) {
  const [v, setV] = useState(inicial);
  return <>{children(v, setV)}</>;
}

/** O período com as setas, para ver a contagem. */
function PeriodoComSetas() {
  const [inicio, setInicio] = useState(() => numeroDoDia('2026-12-21'));
  return <SetasDoPeriodo periodo={<PeriodoQueConta eixo={EIXO_DA_SEMANA} inicio={inicio} />} anterior={() => setInicio(inicio - 7)} proxima={() => setInicio(inicio + 7)} />;
}
const recadoDoDia = (trocando: boolean) => (
  <ParadoNaTroca trocando={trocando} vez="2026-12-18">
    <CartaoDeAviso rotulo="Recado do dia">Reunião geral às 10h, na ilha 4.</CartaoDeAviso>
  </ParadoNaTroca>
);
/** A caixinha do desfazer no próprio palco: no app ela é fixa no pé da tela, aqui fica dentro da caixa da variação. */
function CaixinhaNoLugar() {
  const [lugar, setLugar] = useState<HTMLDivElement | null>(null);
  return (
    <div ref={setLugar} className="vitrine-caixinha-lugar">
      <CaixinhaDoDesfazer onde={lugar} className="vitrine-no-lugar" caixinha={{ id: 'vitrine', texto: 'O roteiro foi para o lixo.', desfazer: nada, fechar: nada, prazo: 24 * 3600 * 1000 }} />
    </div>
  );
}
/** A pilha (`caixinhas`): um Desfazer por apagar, cada um com o seu prazo; o Desfazer e o × tiram a caixinha, e ela fecha a vaga. */
function PilhaNoLugar() {
  const [lugar, setLugar] = useState<HTMLDivElement | null>(null);
  const DIA = 24 * 3600 * 1000;
  const todas = [
    { id: 'ca5e', texto: <>Apagou o card <b className="mono">ca5e</b>. Ele sai do Trello ao fim do Desfazer.</> },
    { id: 'b002', texto: <>Apagou o card <b className="mono">b002</b>.</> },
  ];
  const [abertas, setAbertas] = useState(todas.map((c) => c.id));
  const tirar = (id: string) => setAbertas((l) => l.filter((x) => x !== id));
  return (
    <div ref={setLugar} className="vitrine-caixinha-lugar">
      {abertas.length < todas.length && (
        <button type="button" className="botao-texto" onClick={() => setAbertas(todas.map((c) => c.id))}>
          Abrir as duas de novo
        </button>
      )}
      <CaixinhaDoDesfazer onde={lugar} className="vitrine-no-lugar" caixinhas={todas.filter((c) => abertas.includes(c.id)).map((c) => ({ ...c, desfazer: () => tirar(c.id), fechar: () => tirar(c.id), prazo: DIA }))} />
    </div>
  );
}

function MenuNoClique() {
  const [onde, setOnde] = useState<{ x: number; y: number } | null>(null);
  return (
    <>
      <button type="button" className="botao" onClick={(e) => setOnde({ x: e.clientX, y: e.clientY })}>Abrir o menu</button>
      {onde && (
        <MenuDeContexto
          x={onde.x}
          y={onde.y}
          rotulo="Ações do card"
          fechar={() => setOnde(null)}
          itens={[
            { nome: 'Copiar o caminho', icone: 'copiar', fazer: nada },
            { nome: 'Prioridade alta', icone: 'estrela', fazer: nada, marcado: true },
            { nome: 'Fora do Trello', icone: 'fechar', fazer: nada, desligado: true },
          ]}
        />
      )}
    </>
  );
}
function VagasQueAbrem() {
  const [itens, setItens] = useState(['Show da Noite', 'Festa na Praça']);
  return (
    <div>
      <button type="button" className="botao-texto" onClick={() => setItens((l) => (l.length > 2 ? l.slice(0, 2) : [l[0], 'Cozinha de Exemplo', ...l.slice(1)]))}>Pôr ou tirar um</button>
      <ul className="vitrine-vagas">
        <Vagas itens={itens} chave={(x) => x} como="li">{(x) => <span>{x}</span>}</Vagas>
      </ul>
    </div>
  );
}

/** A nota de uma alteração do card (o `BalaoDaNota`). */
const NOTA_DE_EXEMPLO: Comentario = { id: 'v-nota', fio: null, autor: { nome: BETO.nome, email: BETO.email }, papel: 'redação', texto: 'Troquei a data do letreiro: a final passou para sábado.', criadoEm: '2026-12-04T14:06:00.000Z', ancora: null, resolvido: null };
/** A descrição de um card, em markdown (a `DescricaoDoCard`). */
const DESCRICAO_DE_EXEMPLO = "Arte da **final**: o letreiro entra no fim.\n\n- a versão de 30''\n- a versão de 15''";
const v = (nome: string, Peca: () => ReactNode, extra: Partial<Variacao> = {}): Variacao => ({ nome, Peca, ...extra });

/** O menu do perfil aberto, no painel do avatar, com uma pessoa fictícia. */
/** A cor escolhida na Vitrine fica só na amostra: nada vai ao servidor. */
const naoGravarCor = async () => {};
/** Os caminhos do menu pela mesma regra do menu de verdade (`caminhosDoMenu`), com as páginas do papel de fábrica. */
const caminhosDoPapel = (papel: string, extra: { novidade: number; vitrine: boolean }): CaminhoDoMenu[] =>
  caminhosDoMenu({ tour: nada, configuracao: nada, paginas: paginasQueVe(permissoesDoPapel(papel, PAPEIS_INICIAIS)), ...extra });
function PainelDoPerfil({ areas, papel, caminhos }: { areas?: string[]; papel: string; caminhos: CaminhoDoMenu[] }) {
  return (
    <div className="perfil-painel" style={{ position: 'static' }}>
      <div className="perfil-painel-rolar">
        <MenuDoPerfil pessoa={{ nome: 'Ana Exemplo', email: 'ana.exemplo@exemplo.com' }} sair={nada} areas={areas} papel={papel} caminhos={caminhos} />
      </div>
    </div>
  );
}

/** Uma Produção sem atração fictícia das Pendências (#597). */
const producaoSemAtracao = (id: string, claquete: string, praca: string, o: Partial<ProducaoDasPendencias> = {}): ProducaoDasPendencias => ({ id, claquete, praca, codigo: id, url: 'https://trello.com/c/ficticio', entrega: '2026-12-18T21:00:00.000Z', faltas: ['atracao'], roteiro: null, ...o });
const OPCOES_DA_VITRINE = { atracao: ['Fim de Ano Exemplo', 'Show da Laje', 'Virada de Exemplo'], redator: { nomes: () => ['Redatora Exemplo', 'Redator Fictício'], pessoas: [] } };

/** As Produções que se marcam, como nas Pendências (#599): Ctrl + clique, Shift + clique, o círculo, o Espaço e o Esc;
    com duas ou mais, o bloco no alto. `iniciais`: as que já vêm marcadas. Na Vitrine, escolher não grava. */
const PRODUCOES_QUE_MARCAM = [
  producaoSemAtracao('m1', 'Show da Laje 27/12 RJ', 'RJ', { faltas: ['atracao', 'redator'] }),
  producaoSemAtracao('m2', 'Corrida da Virada 31/12 SP', 'SP'),
  producaoSemAtracao('m3', 'Mesa Posta 12/12 SP', 'SP', { faltas: ['redator'], entrega: null }),
];
function ProducoesQueMarcam({ iniciais = [] }: { iniciais?: string[] }) {
  const marca = useMarcar({ itens: PRODUCOES_QUE_MARCAM, chave: (x) => x.id, nome: (x) => x.claquete, iniciais });
  return (
    <div className="pendencias">
      <BlocoDasProducoes marca={marca} filtro={null} repetidas={new Set()} opcoes={OPCOES_DA_VITRINE} gravar={nada} />
      <Vagas itens={marca.naLista} chave={(x) => x.id}>
        {(x) => <ProducaoComFalta producao={x} opcoes={OPCOES_DA_VITRINE} escolher={nada} marca={marca.doItem(x)} />}
      </Vagas>
    </div>
  );
}

/* Os cards de um caso de Duplicadas fictício (as Pendências, #594). */

const cardNaComparacao = (codigo: string, o: Partial<CardNaComparacao> = {}): CardNaComparacao => ({
  card: `c0ffee00000000000000${codigo}`,
  producao: `p-${codigo}`,
  codigo,
  claquete: 'Virada na Avenida 31/12 SP',
  entrada: '2026-12-10T13:15:00.000Z',
  etapa: 'entrada',
  designers: [],
  roteiro: '2026-12-09T15:00:00.000Z',
  artes: [],
  url: 'https://trello.com/c/ficticio',
  ...o,
});
/** A falta na Vitrine (#600): gravar só espera um pouco; a key ARENA é de outra atração. */
const gravarNaVitrine = async (keys: string[] | string, mesmoAssim = false): Promise<Gravou> => {
  await new Promise((ok) => setTimeout(ok, 300));
  return !mesmoAssim && [keys].flat().includes('ARENA') ? { conferir: AVISO_DA_ARENA } : null;
};
const AVISO_DA_ARENA = 'ARENA já é key de Torneio Inventado. Com a key em duas atrações, as Produções dessa key ficam em dúvida até o "fica com" da Configuração.';
/** O cartão na Vitrine: gravar espera um pouco e devolve um passo de mentira; desfazer sempre dá. */
const gravarNoCartaoDaVitrine = async (g: GravarNaAtracao, mesmoAssim: boolean): Promise<RespostaDaAtracao> => (await gravarNaVitrine(g.valor, mesmoAssim)) ?? { passo: 'vitrine' };
const desfazerNaVitrine = async () => true;
const CATEGORIAS_DA_VITRINE = ['ESPORTES', 'FILMES', 'NOVELAS', 'SHOWS'];
/** Os caminhos da Vitrine (#601): a parte certa até a pasta da categoria e as pastas vizinhas. */
const CERTO_DA_VITRINE = '\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\';
const CAMINHOS_DA_VITRINE = ['COPA_DO_BAIRRO', 'REMO_NA_LAGOA', 'TENIS_DE_MESA'].map((p) => CERTO_DA_VITRINE + p);
const PALPITE_DA_VITRINE = { valor: CERTO_DA_VITRINE, aviso: 'Complete o caminho' };
/** Os caminhos no sistema de quem vê, na Vitrine. */
const CAMINHOS_DE_QUEM_VE = caminhosNoSistema(CAMINHOS_DA_VITRINE, SISTEMA_DE_QUEM_VE);
/** A ficha da atração na Vitrine: as pastas gravadas sem o servidor, que sai do caminho de outra atração. */
const CAMINHOS_DA_FICHA = {
  pastas: {
    saida: '\\Volumes\\PROMO\\OUTPUT\\ESTUDIO UM\\INSTITUCIONAL\\FIM DE ANO\\NOITE DE GALA',
    projeto: '\\Volumes\\PROMO\\PROJETOS\\ESTUDIO UM\\INSTITUCIONAL\\FIM DE ANO\\NOITE DE GALA\\CHAMADAS E VINHETAS DA TEMPORADA\\01PROJETOS',
    subpastas: [{ rotulo: 'SERVIÇO', caminho: 'SERVIÇO' }],
  },
  caminhosDeRede: ['\\\\servidor-ficticio\\PROMO'],
  conhecidos: ['\\\\servidor-ficticio\\PROMO\\PROJETOS\\VEM PRO SHOW'],
  contexto: { atracao: 'Noite de Gala', tipo: 'Shows', claquete: 'NOITE GALA 24/12', praca: 'RJ' },
};
/** O caminho na Vitrine: gravar espera um pouco e sempre grava. */
const gravarCaminhoNaVitrine = async () => (await gravarNaVitrine(''), true);
const ATRACAO_COM_FALTA: AtracaoDasPendencias = {
  id: 'recVitrine',
  nome: 'Copa das Ruas',
  categoria: '',
  keys: [],
  faltas: [
    { campo: 'keys', palpite: { valor: ['COPA DAS RUAS'] } },
    { campo: 'categoria', palpite: { valor: 'ESPORTES', aviso: '2 das 3 atrações parecidas são desta categoria.' } },
  ],
  claquetes: ['COPA DAS RUAS 12/12 RJ', 'COPA DAS RUAS (Final) 14/12 SP'],
  ligaveis: [{ id: 'p1', claquete: 'COPA DAS RUAS (Final) 14/12 SP', praca: 'SP' }],
};
const ARTES_DO_CASO = ['VINHETA', 'HOJE', 'TARJA'];
const CARDS_DO_CASO = [
  cardNaComparacao('ca5e', { etapa: 'entregue', designers: ['Ana Exemplo'], artes: ARTES_DO_CASO.map((nome) => ({ nome, entregue: true })) }),
  cardNaComparacao('9ddf', { entrada: '2026-12-11T19:40:00.000Z', artes: ARTES_DO_CASO.map((nome) => ({ nome, entregue: false })) }),
];
function ComparacaoNaVitrine({ cards, titulo = 'Virada na Avenida 31/12 SP' }: { cards: CardNaComparacao[]; titulo?: string }) {
  const [restam, setRestam] = useState(cards);
  return (
    <div>
      {restam.length < cards.length && (
        <button type="button" className="botao-texto" onClick={() => setRestam(cards)}>
          Devolver os cards
        </button>
      )}
      <ComparacaoDosCards titulo={titulo} cards={restam} apagar={(c) => setRestam((l) => l.filter((x) => x !== c))} />
    </div>
  );
}

const AVISO_BASE = { titulo: 'Virada na Avenida 31/12 SP', praca: 'SP', codigo: 'ca5e', em: '2026-12-14T21:40:00.000Z', url: null, tambem: null } as const;
const ACOES_DO_AVISO = { fora: { manter: () => {}, apagar: () => {} }, apagar: { tentarDeNovo: () => {}, deixar: () => {} }, juntar: { tentarDeNovo: () => {}, deixar: () => {} } };

const CAMPOS_FEITOS = (['titulo', 'atracao', 'exibicao', 'praca', 'redator', 'duracao', 'classificacao'] as const).map((id) => ({ id, feito: true }));
const VAI_DE_EXEMPLO: OQueVai = { claquete: 'VENTO(CENAS)6/12', praca: 'G5', duracao: { seg: 30, palpite: true }, segundos: 29 };
/** O botão do Mandar com o resumo que ele abre (#460). */
function ComOResumo({ vai, entrada }: { vai: OQueVai; entrada: Partial<Parameters<typeof resumoDoMandar>[0]> }) {
  const [ancora, setAncora] = useState<DOMRect | null>(null);
  const resumo = resumoDoMandar({ campos: CAMPOS_FEITOS, segundos: vai.segundos, duracao: vai.duracao, comentariosAbertos: 0, tiposEmPalpite: 0, igualA: null, ...entrada });
  return (
    <>
      <button type="button" className="botao primario" onClick={(e) => setAncora(e.currentTarget.getBoundingClientRect())}>
        Mandar para aprovar
      </button>
      {ancora && <ResumoDoMandar ancora={ancora} resumo={resumo} vai={vai} ir={nada} confirmarTodos={nada} mandar={nada} fechar={() => setAncora(null)} />}
    </>
  );
}

/** V10: a prévia fictícia do ResumoDosCards: prontos, um com pergunta, um sem data e um que já está no Trello. */
const confDaVitrine = (marca: Conferencia['marca'], pergunta?: Conferencia['pergunta']): Conferencia => ({ marca, ...(pergunta ? { pergunta } : {}), filme: null, novo: false, ano: null, artes: { novas: [], existentes: [] } });
const filmeDaVitrine = (titulo: string, sessao: string, data: string, conferencia = confDaVitrine('ok'), mais: Partial<FilmeLido> = {}): FilmeLido => ({ titulo, ano: 2020, sessao, data, inedito: false, poster: null, conferencia, ...mais });
const PREVIA_DA_VITRINE: PaginaDaPrevia[] = [
  {
    numero: 2, util: 1, estado: 'lida', erro: '', sessoes: [], posteres: [], vagas: [], tamanho: null,
    filmes: [
      filmeDaVitrine('FILME FICTÍCIO UM', 'SUPERCINE', '05/12/2026'),
      filmeDaVitrine('FILME FICTÍCIO DOIS', 'TELA QUENTE', '06/12/2026'),
      filmeDaVitrine('QUAL FILME', 'CORUJÃO', '06/12/2026', confDaVitrine('atencao', 'qual-filme')),
      filmeDaVitrine('JÁ TEM CARD', 'SUPERCINE', '12/12/2026', confDaVitrine('trello'), { envio: { estado: 'enviado', link: 'https://trello.com/c/FICTICIO' } }),
      filmeDaVitrine('TARDE FICTÍCIA', 'SESSÃO DA TARDE', '07/12/2026'),
      filmeDaVitrine('TARDE SEM DATA', 'SESSÃO DA TARDE', '', confDaVitrine('atencao', 'sem-data')),
    ],
  },
];

/** A criação dos cards da vitrine: no meio (um criado, um com erro, um esperando) ou no fim. */
function criacaoDaVitrine(terminou: boolean): CriacaoDosCardsNaTela {
  const cards: CardNaCriacao[] = [
    { chave: 'a', titulo: 'FILME FICTÍCIO UM (2020)', linha: 'SUPERCINE · 05/12', capa: null, estado: 'criado', link: 'https://exemplo.com/card' },
    { chave: 'b', titulo: 'FILME FICTÍCIO DOIS (2021)', linha: 'TELA QUENTE · 06/12', capa: null, estado: 'erro', erro: 'o servidor não respondeu' },
    { chave: 'c', titulo: 'SESSÃO DA TARDE 07/12 - TÍTULOS', linha: 'SESSÃO DA TARDE · 1 filme', capa: null, estado: terminou ? 'criado' : 'esperando', ...(terminou ? { link: 'https://exemplo.com/card' } : {}) },
  ];
  const criados = cards.filter((c) => c.estado === 'criado').length;
  return { cards, feitos: criados + 1, total: 3, terminou, criados, comErro: 1 };
}

/** #541: as artes com as bolinhas dos designers (a BolinhasDaArte), que põem e tiram de verdade só na vitrine. */
function BolinhasNaVitrine({ inicial, so = false }: { inicial: Record<string, string[]>; so?: boolean }) {
  const [pessoas, setPessoas] = useState(inicial);
  const [aberto, setAberto] = useState<{ arte: string; ancora: DOMRect } | null>(null);
  const DUDA = 'Duda Rascunho';
  const nomes = Object.keys(inicial);
  return (
    <ListaDasArtes n={nomes.length} fogo>
      {nomes.map((nome, i) => (
        <ArteDaProducao
          key={nome}
          arte={{ nome, itens: [nome], feita: false, fogo: 1 }}
          n={i + 1}
          marcar={nada}
          subirFogo={nada}
          pessoas={
            <BolinhasDaArte
              arte={nome}
              designers={pessoas[nome]}
              pessoaDe={pessoaDe}
              voce={ANA.nome}
              escolha={
                so
                  ? undefined
                  : {
                      doCard: [ANA.nome, BETO.nome],
                      ativos: [ANA.nome, BETO.nome, CLARA.nome, DUDA],
                      aberto: aberto?.arte === nome,
                      ancora: aberto?.ancora ?? null,
                      alternar: (ancora) => setAberto((a) => (a?.arte === nome ? null : { arte: nome, ancora })),
                      fechar: () => setAberto(null),
                      mudar: (quem, entra) => setPessoas((p) => ({ ...p, [nome]: entra ? [...p[nome], quem] : p[nome].filter((x) => x !== quem) })),
                    }
              }
            />
          }
        />
      ))}
    </ListaDasArtes>
  );
}
/** As pessoas da demonstração na vitrine: inventadas, no formato do /api/eu. */
const PESSOAS_DA_DEMO = [
  { email: 'clara.exemplo@exemplo.com', nome: 'Clara Exemplo', papel: 'Coordenador de promo', faz: 'aprova os roteiros', comeco: 'Tem um roteiro esperando a aprovação dela.' },
  { email: 'ana.exemplo@exemplo.com', nome: 'Ana Exemplo', papel: 'Redator', faz: 'escreve os roteiros', equipe: 'Redação' },
  { email: 'beto.exemplo@exemplo.com', nome: 'Beto Exemplo', papel: 'Designer', faz: 'faz as artes', equipe: 'Arte' },
  { email: 'davi.exemplo@exemplo.com', nome: 'Davi Exemplo', papel: 'Editor', faz: 'edita as chamadas', equipe: 'Edição' },
];
const ESTADOS = ['entrada', 'produzindo', 'aprovacao', 'entregue', 'arquivada', 'ok', 'falta', 'escrevendo', 'salvando'];

const GANCHO = 'É um gancho (comportamento), sem peça própria para ver: vale nas telas que o usam.';
const FUNCAO = 'É uma função (texto ou conta), sem peça própria para ver: o resultado aparece nas telas que a usam.';
const MOVIMENTO = 'É um movimento (a curva e o tempo), sem peça parada para ver: vale nas telas que o usam.';
/** Uma imagem de exemplo, gerada aqui (deitada, 3:2: na capa quadrada, o cover centralizado corta as pontas). É uma
    figura, não a interface: as cores são do desenho. */
const IMAGEM_DE_EXEMPLO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="teal"/><circle cx="150" cy="100" r="62" fill="gold"/><rect x="0" y="0" width="40" height="200" fill="tomato"/><rect x="260" y="0" width="40" height="200" fill="tomato"/></svg>')}`;
/** Um som fictício para o player tocar: 3 s de um tom de 440 Hz, num WAV de 8 bits a 8 kHz. */
const SOM_DE_EXEMPLO = (() => {
  const taxa = 8000;
  const n = taxa * 3;
  const b = new Uint8Array(44 + n);
  const v = new DataView(b.buffer);
  const texto = (i: number, t: string) => [...t].forEach((c, k) => v.setUint8(i + k, c.charCodeAt(0)));
  texto(0, 'RIFF');
  v.setUint32(4, 36 + n, true);
  texto(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, taxa, true);
  v.setUint32(28, taxa, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  texto(36, 'data');
  v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b[44 + i] = 128 + Math.round(40 * Math.sin((2 * Math.PI * 440 * i) / taxa));
  return `data:audio/wav;base64,${btoa(String.fromCharCode(...b))}`;
})();

/** As imagens fictícias da tela cheia: a mesma figura em três cores, deitada, em pé e deitada. */
const IMAGENS_DA_TELA_CHEIA = [
  ['print-a', 'teal', 300, 200],
  ['print-b', 'slateblue', 200, 300],
  ['print-c', 'darkorange', 300, 200],
].map(([id, cor, l, a]) => ({
  id: String(id),
  nome: `${id}.png`,
  caminho: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${l}" height="${a}"><rect width="${l}" height="${a}" fill="${cor}"/><circle cx="${Number(l) / 2}" cy="${Number(a) / 2}" r="60" fill="gold"/></svg>`)}`,
}));

/** A tela cheia presa numa caixa da Vitrine (a `dentroDe`), aberta na segunda imagem; o fechar deixa o botão de reabrir. */
function TelaCheiaNaCaixa() {
  const [caixa, setCaixa] = useState<HTMLDivElement | null>(null);
  const [aberta, setAberta] = useState(true);
  return (
    <div ref={setCaixa} style={{ position: 'relative', width: '100%', height: 380, overflow: 'hidden', borderRadius: 12 }}>
      {!aberta && (
        <button type="button" className="botao" style={{ margin: 16 }} onClick={() => setAberta(true)}>
          Abrir a tela cheia
        </button>
      )}
      {aberta && caixa && <ImagemEmTelaCheia imagens={IMAGENS_DA_TELA_CHEIA} aberta="print-b" dentroDe={caixa} fechar={() => setAberta(false)} />}
    </div>
  );
}

const SERVIDOR = (o: string) => `Lê ${o} no servidor ao montar: a vitrine com dados de mentira fica para depois.`;
const PRIVADA = (onde: string) => `Não é exportada: mora dentro ${onde} e só aparece lá.`;

const TEMPO_DE_EXEMPLO: TempoDaChamada = {
  falas: [
    { trecho: 0, ini: 0, seg: 8, sonora: false, texto: 'Neste domingo, a festa chega à praça.' },
    { trecho: 1, ini: 8, seg: 9, sonora: true, texto: 'É a noite mais esperada do ano.' },
    { trecho: 2, ini: 17, seg: 9, sonora: false, texto: 'Show da Noite, domingo, depois do jogo.' },
  ],
  pinos: [
    { trecho: 0, t: 4, tipo: 'arte', n: 1, titulo: 'DOMINGO' },
    { trecho: 1, t: 8, tipo: 'tc', titulo: 'TC 01:02:03' },
    { trecho: 2, t: 21, tipo: 'arte', n: 2, titulo: 'DEPOIS DO JOGO' },
  ],
  total: 26,
  segundos: 26,
  locucao: 17,
  sonoras: 9, edicao: 0,
};

/** Os nomes fictícios da etapa da claquete na vitrine. */
const VOCAB_DA_ETAPA: VocabularioDaLinha = { atracoes: [{ nome: 'Programa Fictício', chaves: ['prog'] }], redatores: ['Ana Fictícia'], pracas: [{ sigla: 'RJ', nomes: ['rj'] }, { sigla: 'SP', nomes: ['sp'] }] };

/* ---------- a Pauta ---------- */
/** As peças do dia aberto contam com os vãos e a largura da página da Pauta. */
const NoDiaDaPauta = ({ children }: { children: ReactNode }) => (
  <div className="pauta-corpo" style={{ width: 380, maxWidth: '100%' }}>
    <div className="pauta-dia-aberto">{children}</div>
  </div>
);
const LINHA_SEM_EDITOR: LinhaDaPauta = { id: 'v', dia: HOJE, editor: '', tipo: 'claquete', texto: 'Festa na Praça 5/12', semVersao: 'Festa na Praça 5/12', versoes: [], turno: null, producoes: [] };
const PARA_ESCALAR: ClaqueteDaLista[] = [
  { chave: 'v', linha: LINHA_SEM_EDITOR },
  { chave: 'w', semDia: { claquete: 'Show da Noite 9/12', chave: 'w', pracas: ['G5'], etapa: 'entrada', producoes: ['w'] } },
];
/* ---------- o Montar a pauta ---------- */
const PUBLICACAO_DO_MONTAR = { em: '2026-12-03T21:05:00Z', por: 'Ana Fictícia', pendencias: 1 };
const SEMANA_DO_MONTAR: DiaDaEscala['semana'] = [{ dia: '2026-12-03', estado: 'publicado' }, { dia: HOJE, estado: 'alterado' }, { dia: '2026-12-05', estado: 'rascunho' }];
const POSICOES_DA_VITRINE: PosicaoDaEscala[] = [
  { id: 'v1', turno: 'manha', editor: 'Ana Fictícia', ilha: 'v-a22', horario: '6h às 15h', demandas: [{ id: 'v1d1', texto: 'Programa Fictício 5/12 (AH)' }, { id: 'v1d2', texto: 'OBS: a trilha nova está na pasta' }], avisos: [{ id: 'v1a1', texto: 'Chega às 7h30' }] },
  { id: 'v2', turno: 'manha', editor: '', ilha: '', horario: '10h às 19h', demandas: [], avisos: [] },
];
const diaDoMontar = (mais: Partial<DiaDaEscala>): DiaDaEscala => ({ dia: HOJE, estado: 'rascunho', posicoes: [], recado: '', semana: SEMANA_DO_MONTAR, turnos: [], editores: [], apelidos: {}, ilhas: [], costume: {}, ocupadas: [], gravadoEm: '2026-12-04T17:20:00Z', gravadoPor: null, publicacao: null, historico: [], dispensadas: [], paraDistribuir: [], ...mais });
/** Um turno do Montar com duas posições: dá para digitar, abrir a lista dos editores e apagar a info e o aviso. */
function PosicoesDaVitrine() {
  const [ps, setPs] = useState(POSICOES_DA_VITRINE);
  const um = (id: string, f: (p: PosicaoDaEscala) => PosicaoDaEscala) => setPs((x) => x.map((p) => (p.id === id ? f(p) : p)));
  const acoes = { mudar: um, tirar: nada, focar: nada, mover: nada, apagar: (id: string, lista: ListaDaPosicao, item: string) => um(id, (p) => ({ ...p, [lista]: p[lista].filter((l) => l.id !== item) })) };
  return (
    <CartaoComFios titulo="Manhã" n={1} rotulo="1 claquete" className="montar-turno" lista="montar-celulas">
      {ps.map((p) => (
        <PosicaoDoDia key={p.id} p={p} dia={HOJE} escala={ps} turnos={TURNOS_DE_FABRICA} editores={['Ana Fictícia', 'Beto Inventado']} xaras={new Set()} ilhas={[{ id: 'v-a22', tipo: 'AVID', numero: '22', nome: '' }]} costume={{}} acoes={acoes} motivos={new Map()} chegou={null} pode={{ pauta: true, escala: true }} arraste={{ iniciar: () => nada, arrastado: null, sobre: '' }} destinos={[{ valor: 'v2', grupo: 'Manhã', rotulo: 'sem editor' }]} />
      ))}
    </CartaoComFios>
  );
}

export const VITRINE: Record<string, NaVitrine> = {
  // ---------------------------------------------------------------- fundamentos
  Icone: {
    grupo: 'fundamentos',
    variacoes: [
      v('todos os ícones (16 px)', () => (
        <ul className="vitrine-icones">
          {NOMES_DOS_ICONES.map((n) => (
            <li key={n}>
              <Icone nome={n} tam={18} />
              <code>{n}</code>
            </li>
          ))}
        </ul>
      ), { largo: true }),
    ],
  },
  LogoDoTrello: {
    grupo: 'fundamentos',
    variacoes: [
      v('nos tamanhos do app (12, 15, 17 e 22 px)', () => (
        <span style={{ display: 'inline-flex', gap: 12, alignItems: 'center' }}>
          {[12, 15, 17, 22].map((t) => <LogoDoTrello key={t} tam={t} />)}
        </span>
      )),
      v('no botão principal (parado e desligado): as listas mostram o fundo do botão', () => (
        <span style={{ display: 'inline-flex', gap: 12, alignItems: 'center' }}>
          <button type="button" className="botao primario"><LogoDoTrello tam={15} /> Enviar</button>
          <button type="button" className="botao primario" disabled><LogoDoTrello tam={15} /> Enviar</button>
        </span>
      )),
      v('desligado (num botão)', () => (
        <button type="button" className="botao" disabled>
          <LogoDoTrello tam={15} /> Enviar
        </button>
      )),
    ],
  },

  // ---------------------------------------------------------------- botões
  botao: {
    grupo: 'botoes',
    variacoes: [
      v('.botao', () => <button type="button" className="botao">Cancelar</button>),
      v('.botao.primario', () => <button type="button" className="botao primario">Salvar</button>),
      v('desligado', () => <button type="button" className="botao primario" disabled>Salvar</button>),
      v('.botao-texto', () => <button type="button" className="botao-texto">Ver mais</button>),
    ],
  },
  BotaoDeIncluir: { grupo: 'botoes', variacoes: [v('o "+"', () => <BotaoDeIncluir>+ incluir</BotaoDeIncluir>)] },
  BotaoQueSeExpande: {
    grupo: 'botoes',
    variacoes: [
      v('o texto depois', () => <BotaoQueSeExpande icone={<Icone nome="expandir" tam={16} />} texto="Expandir" onClick={nada} />),
      v('o texto antes', () => <BotaoQueSeExpande icone={<Icone nome="copiar" tam={16} />} texto="Copiar" lado="antes" onClick={nada} />),
      v('desligado', () => <BotaoQueSeExpande icone={<Icone nome="lixo" tam={16} />} texto="Apagar" onClick={nada} disabled />),
    ],
  },
  BotaoDoTrello: {
    grupo: 'botoes',
    variacoes: [
      v('normal', () => <BotaoDoTrello href="#/vitrine/BotaoDoTrello" />),
      v('pequeno', () => <BotaoDoTrello href="#/vitrine/BotaoDoTrello" pequeno />),
      v('fora do Trello', () => <BotaoDoTrello fora />),
    ],
  },
  BotaoDeCopiar: {
    grupo: 'botoes',
    variacoes: [
      v('o rótulo', () => <BotaoDeCopiar texto="\\\\servidor-ficticio\\ARTE\\SHOW DA NOITE" />),
      v('primário', () => <BotaoDeCopiar texto="\\\\servidor-ficticio\\ARTE" primario rotulo="Copiar o output" />),
      v('só o ícone', () => <BotaoDeCopiar texto="\\\\servidor-ficticio\\ARTE" icone />),
    ],
  },
  BotaoDeVoltar: { grupo: 'botoes', variacoes: [v('com o destino', () => <BotaoDeVoltar rotulo="Produções" voltar={nada} />)] },
  BotaoNovoRoteiro: {
    grupo: 'botoes',
    nota: 'Clicar abre a etapa da claquete, que começa o roteiro de verdade: na vitrine, ele fica só à vista.',
    variacoes: [v('normal', () => <BotaoNovoRoteiro comecar={nada} />, { inerte: true }), v('ocupado', () => <BotaoNovoRoteiro comecar={nada} ocupado />, { inerte: true })],
  },
  BotaoDeMudar: { grupo: 'botoes', dentro: 'CardDaTela', nota: PRIVADA('do card das Produções (com as ações de quem pode mudar a etapa)') },
  BotaoDoTamanho: { grupo: 'botoes', sem: PRIVADA('das colunas das Produções') },
  Interruptor: {
    grupo: 'botoes',
    variacoes: [
      v('ligado', () => <ComValor inicial={true}>{(l, m) => <Interruptor ligado={l} mudar={m}>Avisar por e-mail</Interruptor>}</ComValor>),
      v('desligado, com descrição', () => <ComValor inicial={false}>{(l, m) => <Interruptor ligado={l} mudar={m} descricao="Só quem está no card recebe.">Avisar o designer</Interruptor>}</ComValor>),
      v('travado', () => <Interruptor ligado={false} mudar={nada} travado="Só o administrador muda">Modo de manutenção</Interruptor>),
    ],
  },
  MaisArte: { grupo: 'botoes', variacoes: [v('o "+ arte"', () => <MaisArte incluir={nada} />)] },
  MaisQueAbre: {
    grupo: 'botoes',
    variacoes: [
      v('fechado e aberto', () => (
        <ComAlternar>
          {(a, alt) => (
            <MaisQueAbre rotulo="mais 2 artes" aberto={a} alternar={alt}>
              <p className="suave">VINHETA · LETTERING</p>
            </MaisQueAbre>
          )}
        </ComAlternar>
      )),
    ],
  },

  // ---------------------------------------------------------------- estado
  BolinhaDeEstado: {
    grupo: 'estado',
    variacoes: [
      v('pequena (6 px)', () => (
        <ul className="vitrine-fila">
          {ESTADOS.map((e) => (
            <li key={e}>
              <BolinhaDeEstado estado={e} /> <code>{e}</code>
            </li>
          ))}
        </ul>
      ), { largo: true }),
      v('ficha (8 px)', () => (
        <ul className="vitrine-fila">
          {[...ESTADOS, 'card', 'sem-card'].map((e) => (
            <li key={e}>
              <BolinhaDeEstado estado={e} tam="ficha" /> <code>{e}</code>
            </li>
          ))}
        </ul>
      ), { largo: true }),
    ],
  },
  MarcaDeSalvo: {
    grupo: 'estado',
    variacoes: [
      v('salvo', () => <MarcaDeSalvo marca="salvo" />),
      v('salvando', () => <MarcaDeSalvo marca="salvando" />),
      v('erro', () => <MarcaDeSalvo marca="erro" />),
      v('sem conexão', () => <MarcaDeSalvo marca="erro" semConexao />),
    ],
  },
  BolinhaDeAviso: { grupo: 'estado', variacoes: [v('com rótulo', () => <span>Conversa <BolinhaDeAviso rotulo="mensagem nova" /></span>)] },
  EtiquetaDaCampanha: {
    grupo: 'estado',
    variacoes: [
      v('compacta', () => <EtiquetaDaCampanha campanhas={[{ id: 'camp-1', nome: 'Verão de Exemplo' }, { id: 'camp-2', nome: 'Fim de Ano' }]} abrir={false} />),
      v('todas', () => <EtiquetaDaCampanha modo="todas" campanhas={[{ id: 'camp-1', nome: 'Verão de Exemplo' }, { id: 'camp-3', nome: 'Festival Fictício' }]} abrir={false} />),
      v('com o tirar', () => <EtiquetaDaCampanha modo="todas" campanhas={[{ id: 'camp-2', nome: 'Fim de Ano' }]} abrir={false} tirar={nada} />),
    ],
  },
  ResumoDosCards: {
    grupo: 'listas',
    nota: 'A mesma peça na tela final do celular e no balão do "Criar cards" do computador (V10).',
    variacoes: [
      v('no balão do computador', () => (
        <div className="cfg-escolher" style={{ position: 'relative', width: 400 }}>
          <ResumoDosCards className="no-balao" previaId="vitrine" seq={montarSequencia(PREVIA_DA_VITRINE)} envio={{ ligado: true, faltando: [] }} enviar={async () => {}} mandando={false} voltar={nada} />
        </div>
      )),
    ],
  },
  CriacaoDosCards: {
    grupo: 'listas',
    nota: 'A tela do "Criar cards" da prévia, no computador e no celular (numa coluna): só os cards que vão nascer, a conta no topo e, no fim, o fecho e a volta.',
    variacoes: [
      v('no meio', () => <CriacaoDosCards previaId="vitrine" nome="Prévia fictícia" criacao={criacaoDaVitrine(false)} voltar={nada} />),
      v('no fim', () => <CriacaoDosCards previaId="vitrine" nome="Prévia fictícia" criacao={criacaoDaVitrine(true)} voltar={nada} />),
    ],
  },
  BarraDaFileira: {
    grupo: 'listas',
    nota: 'Presa ao pé da tela na prévia de filmes (computador e tablet); aqui, solta no lugar.',
    variacoes: [
      v('no meio', () => (
        <div className="vitrine-barra-da-fileira">
          <BarraDaFileira pagina={2} lado="cima" k={2} total={9} anterior={nada} proxima={nada} resumo={false} />
        </div>
      )),
      v('na página com erro de leitura', () => (
        <div className="vitrine-barra-da-fileira">
          <BarraDaFileira pagina={3} lado="cima" k={3} total={9} anterior={nada} proxima={nada} resumo={false} erro />
        </div>
      )),
      v('na última fileira', () => (
        <div className="vitrine-barra-da-fileira">
          <BarraDaFileira pagina={5} lado="baixo" k={8} total={9} anterior={nada} proxima={nada} resumo />
        </div>
      )),
    ],
  },
  CartaoDaVagaDoPoster: {
    grupo: 'listas',
    nota: 'No lugar do pôster que ficou sem filme, na fileira de cima ou na de baixo da prévia.',
    variacoes: [
      v('na fileira de cima', () => (
        <div className="fileira cima" style={{ width: 180 }}>
          <CartaoDaVagaDoPoster numero={3} poster={POSTER} data="12/01" sessao="CINE NOITE" style={{ marginLeft: 0, width: '100%' }} abrir={nada} />
        </div>
      )),
      v('na fileira de baixo', () => (
        <div className="fileira baixo" style={{ width: 220 }}>
          <CartaoDaVagaDoPoster numero={9} poster={POSTER} data="13/01" baixo style={{ marginLeft: 0, width: '100%' }} abrir={nada} />
        </div>
      )),
    ],
  },
  FichaDoFilmeNaPrevia: {
    grupo: 'listas',
    nota: 'No balão preso ao cartão da prévia (o filme lido) ou ao "Acrescentar filme" (o filme novo), no computador, no tablet e no celular (V3/V4).',
    variacoes: [
      v('o filme lido', () => (
        <div className="cfg-escolher" style={{ position: 'relative', width: 420 }}>
          <FichaDoFilmeNaPrevia filme={{ titulo: 'O FAROL DO NORTE', sessao: 'CINE NOITE', data: '04/01/2027', ano: 2023, inedito: true }} sessoes={['CINE NOITE', 'SESSÃO DE SÁBADO', 'SESSÃO DA TARDE']} mudar={async () => {}} tirar={nada} />
        </div>
      )),
      v('a pergunta com campo: o campo em destaque', () => {
        const filme: FilmeLido = {
          titulo: 'O FAROL DO NORTE', ano: 2023, sessao: 'CINE NOITE', data: '04/01/2027', inedito: false, poster: null,
          conferencia: { marca: 'atencao', pergunta: 'ano-diferente', anos: [2022, 2023], filme: null, novo: false, ano: null, artes: { novas: [], existentes: [] } },
        };
        return (
          <div className="cfg-escolher" style={{ position: 'relative', width: 420 }}>
            <FichaDoFilmeNaPrevia filme={filme} pergunta={{ filme, responder: async () => {} }} sessoes={['CINE NOITE', 'SESSÃO DE SÁBADO']} mudar={async () => {}} tirar={nada} />
          </div>
        );
      }),
      v('qual filme?: as opções no topo', () => {
        const filme: FilmeLido = {
          titulo: 'O CORVO', ano: 2024, sessao: 'CINE NOITE', data: '04/01/2027', inedito: false, poster: null,
          conferencia: { marca: 'atencao', pergunta: 'qual-filme', candidatos: [{ id: 'recA', titulo: 'O Corvo', ano: 1994 }, { id: 'recB', titulo: 'O Corvo', ano: 2024 }], filme: null, novo: false, ano: null, artes: { novas: [], existentes: [] } },
        };
        return (
          <div className="cfg-escolher" style={{ position: 'relative', width: 420 }}>
            <FichaDoFilmeNaPrevia filme={filme} pergunta={{ filme, responder: async () => {} }} sessoes={['CINE NOITE']} mudar={async () => {}} tirar={nada} />
          </div>
        );
      }),
      v('o filme novo', () => (
        <div className="cfg-escolher" style={{ position: 'relative', width: 420 }}>
          <FichaDoFilmeNaPrevia sessoes={['CINE NOITE', 'SESSÃO DE SÁBADO']} por={async () => {}} />
        </div>
      )),
    ],
  },
  Presentes: {
    grupo: 'estado',
    variacoes: [
      v('as bolinhas', () => <Presentes pessoas={[ANA, BETO, CLARA]} />),
      v('uma, com o texto', () => <Presentes pessoas={[ANA]} texto />),
    ],
  },
  NumeroCirculado: { grupo: 'estado', variacoes: [v('um número', () => <NumeroCirculado>3</NumeroCirculado>), v('outro traço', () => <NumeroCirculado traco={2}>12</NumeroCirculado>)] },
  Conta: {
    grupo: 'estado',
    variacoes: [
      v('a conta', () => <Conta n={4} rotulo="4 cards" />),
      v('na escolha', () => (
        <span style={{ display: 'inline-flex', gap: 8 }}>
          <Conta n={4} rotulo="4" escolhida />
          <Conta n={12} rotulo="12" escolhida={false} />
        </span>
      )),
    ],
  },
  EtiquetaDeNovo: { grupo: 'estado', variacoes: [v('novo', () => <EtiquetaDeNovo texto="novo" />)] },
  SeloDaPraca: {
    grupo: 'estado',
    nota: 'O ícone e as duas letras da praça (#560), escolhidos na Configuração. A sigla fica só como chave.',
    variacoes: [
      v('no card leve', () => <SeloDaPraca praca={{ nome: 'Filmes', letras: 'FI', icone: 'filme' }} />),
      v('solta (a linha do card)', () => <SeloDaPraca praca={{ nome: 'Internacional', letras: 'IN', icone: 'megafone' }} forma="solta" className="cu-praca" tam={12} />),
    ],
  },
  EtiquetaMudou: { grupo: 'estado', variacoes: [v('mudou', () => <EtiquetaMudou />)] },
  EtiquetaDoCard: {
    grupo: 'estado',
    variacoes: [
      v('uma por tom', () => <EtiquetasDoCard lista={[0, 1, 2, 3, 4, 5].map((tom) => ({ nome: `Tom ${tom + 1}`, automatica: false, tom }))} />, { largo: true }),
      v('automática', () => <EtiquetaDoCard e={{ nome: 'Atrasou', automatica: true, tom: 4 }} />),
    ],
  },
  EtiquetaDaDemo: { grupo: 'estado', sem: 'Só aparece na instância de demonstração (DEMO=1): fora dela, a peça não desenha nada.' },
  PessoasDaDemo: {
    grupo: 'estado',
    variacoes: [
      v('a escolha', () => <PessoasDaDemo pessoas={PESSOAS_DA_DEMO} escolher={nada} />, { largo: true }),
      v('com a pessoa de agora', () => <PessoasDaDemo pessoas={PESSOAS_DA_DEMO} atual={PESSOAS_DA_DEMO[2].email} escolher={nada} />, { largo: true }),
    ],
  },
  RoteiroDaDemonstracao: { grupo: 'estado', sem: 'Só aparece na instância de demonstração (DEMO=1): fora dela, a peça não desenha nada.' },
  MenuDoPerfil: {
    grupo: 'topo',
    nota: 'O miolo do menu, no painel do avatar. O Tema muda a sua preferência, como no menu de verdade.',
    variacoes: [
      v('do administrador', () => <PainelDoPerfil areas={['Designer', 'Redator', 'Editor']} papel="Administrador" caminhos={caminhosDoPapel('admin', { novidade: 1, vitrine: true })} />),
      v('do Convidado', () => <PainelDoPerfil papel="Convidado · só vê" caminhos={caminhosDoPapel('convidado', { novidade: 0, vitrine: false })} />),
    ],
  },
  PaginaDasPreferencias: {
    grupo: 'configuracao',
    nota: 'O Tema, o Estilo, a Textura, os enfeites e o cursor escolhidos aqui mudam a sua preferência, como na Configuração; a cor só muda na amostra, sem gravar.',
    variacoes: [v('a página', () => <div className="cfg"><PaginaDasPreferencias email="ana.exemplo@exemplo.com" avisar={nada} escolherCor={naoGravarCor} /></div>, { largo: true })],
  },
  RecomecarADemo: {
    grupo: 'botoes',
    nota: 'Só na demonstração e só do administrador. Aqui, o "Recomeçar agora" pediria ao servidor, que fora dela responde que não existe.',
    variacoes: [v('na seção do Sistema', () => <RecomecarADemo />, { largo: true }), v('no menu do perfil', () => <RecomecarADemo noMenu />, { largo: true })],
  },
  AvisoDeQueRecomecou: { grupo: 'avisos', sem: 'Cobre a tela inteira por cima de tudo, até a pessoa sair dele: não cabe numa vitrine.' },
  AvisoNaArte: {
    grupo: 'estado',
    variacoes: [
      v('o aviso', () => <AvisoNaArte texto="pontuação sobrando" />),
      v('com a correção', () => <AvisoNaArte texto="pontuação sobrando" corrigir={{ rotulo: 'tirar a pontuação', titulo: 'Tirar a pontuação sobrando de "DOMINGO 22H."', fazer: nada }} />),
    ],
  },

  // ---------------------------------------------------------------- à mão
  Rabisco: {
    grupo: 'mao',
    nota: 'O rabisco não se desenha sozinho: quem usa dá o lugar (a classe). Aqui, no único lugar dele: o caminho aberto do topo.',
    variacoes: [v('no caminho aberto do topo', () => <ComValor<'hoje' | 'producoes'> inicial="producoes">{(a, m) => <CaminhosDoTopo atual={a} hoje={() => m('hoje')} producoes={() => m('producoes')} pauta={nada} />}</ComValor>, { largo: true })],
  },
  VoceAMao: { grupo: 'mao', variacoes: [v('o "você"', () => <span>Ana Exemplo <VoceAMao /></span>)] },
  RelativoAMao: { grupo: 'mao', variacoes: [v('hoje', () => <span>qui 4 <RelativoAMao rel="hoje" /></span>), v('amanhã', () => <span>sex 5 <RelativoAMao rel="amanhã" /></span>)] },
  MarcaTexto: { grupo: 'mao', variacoes: [v('o grifo', () => <MarcaTexto>Show da Noite</MarcaTexto>), v('outro traço', () => <MarcaTexto traco={2}>Festa na Praça</MarcaTexto>)] },
  GrifoDaPrioridade: {
    grupo: 'mao',
    nota: 'O menu da prioridade grava de verdade: na vitrine, ela fica só à vista.',
    variacoes: [
      v('com prioridade', () => <GrifoDaPrioridade alvo={{ producoes: ['vitrine-1'] }} alta traco={0} nome="Show da Noite" ehClaquete>Show da Noite</GrifoDaPrioridade>, { inerte: true }),
      v('sem prioridade', () => <GrifoDaPrioridade alvo={{ producoes: ['vitrine-2'] }} alta={false} traco={1} nome="Festa na Praça" ehClaquete>Festa na Praça</GrifoDaPrioridade>, { inerte: true }),
    ],
  },
  Riscado: {
    grupo: 'mao',
    variacoes: [
      v('a arte feita', () => <Riscado>AMANHÃ</Riscado>),
      v('outra semente', () => <Riscado semente={2}>DOMINGO 22H</Riscado>),
      v('apagado', () => <Riscado className="apagado">VINHETA</Riscado>),
    ],
  },
  ValorDeAntes: { grupo: 'mao', variacoes: [v('com o antes', () => <ValorDeAntes valor="as letras" />), v('sem o antes', () => <ValorDeAntes valor="" />)] },
  'troca-riscada': { grupo: 'mao', variacoes: [v('no texto', () => <p>A arte <span className="troca-riscada">LETTERING</span> virou CARTÃO.</p>)] },
  criarPalco: { grupo: 'mao', variacoes: [v('a FraseAMao', () => <FraseAMao texto="Nada por aqui hoje." className="espera-frase" />)] },
  TituloQueSeEscreve: { grupo: 'mao', variacoes: [v('as frases', () => <TituloQueSeEscreve frases={['Solte os roteiros aqui', 'Ou escolha os arquivos']} />, { largo: true })] },

  // ---------------------------------------------------------------- seletores
  SeletorComIcones: {
    grupo: 'seletores',
    variacoes: [
      v('três opções', () => (
        <ComValor inicial="lista">
          {(e, m) => (
            <SeletorComIcones
              rotulo="Exibir"
              escolhida={e}
              escolher={m}
              opcoes={[
                { id: 'lista', nome: 'Lista', icone: <Icone nome="lista" tam={16} /> },
                { id: 'quadro', nome: 'Quadro', icone: <Icone nome="quadro" tam={16} /> },
                { id: 'semana', nome: 'Semana', icone: <Icone nome="semana" tam={16} /> },
              ]}
            />
          )}
        </ComValor>
      )),
    ],
  },
  IconeDoSeletor: {
    grupo: 'seletores',
    variacoes: [
      v('escolhido', () => <IconeDoSeletor escolhido><Icone nome="lista" tam={16} /></IconeDoSeletor>),
      v('não escolhido', () => <IconeDoSeletor escolhido={false}><Icone nome="quadro" tam={16} /></IconeDoSeletor>),
    ],
  },
  AbasDeTexto: {
    grupo: 'seletores',
    nota: 'As abas de texto de uma tela: o critério da Agenda (na da Fila, com o banco de atrações, #510) e a forma de ver da agenda de filmes.',
    variacoes: [
      v('o critério da Agenda', () => <ComValor<AbaDaAgenda> inicial="exibicao">{(c, m) => <AbasDoCriterio atual={c} opcoes={CRITERIOS} mudar={m} />}</ComValor>, { largo: true }),
      v('a forma de ver a Fila', () => <ComValor<'fila' | 'banco'> inicial="banco">{(f, m) => <AbasDeTexto opcoes={['fila', 'banco']} nomes={{ fila: 'fila', banco: 'banco' }} atual={f} mudar={m} rotulo="Ver a Fila" dado="forma" />}</ComValor>, { largo: true }),
    ],
  },
  AbaDaLista: {
    grupo: 'seletores',
    variacoes: [
      v('as abas', () => (
        <ComValor inicial="meus">
          {(a, m) => (
            <div className="abas-cad vitrine-abas" role="tablist">
              <AbaDaLista nome="Meus" icone={<Icone nome="pessoa" tam={16} />} aba={{ ativa: a === 'meus', total: 3, abrir: () => m('meus') }} />
              <AbaDaLista nome="Todos" icone={<Icone nome="pessoas" tam={16} />} aba={{ ativa: a === 'todos', total: 12, abrir: () => m('todos') }} />
            </div>
          )}
        </ComValor>
      )),
      v('a vazia sem o zero (semZero)', () => (
        <ComValor inicial="duplicadas">
          {(a, m) => (
            <div className="abas-cad vitrine-abas" role="tablist">
              <AbaDaLista nome="Duplicadas" icone={<Icone nome="paginas" tam={16} />} semZero aba={{ ativa: a === 'duplicadas', total: 4, abrir: () => m('duplicadas') }} />
              <AbaDaLista nome="Manutenção" icone={<Icone nome="ajustes" tam={16} />} semZero aba={{ ativa: a === 'manutencao', total: 0, abrir: () => m('manutencao') }} />
            </div>
          )}
        </ComValor>
      )),
    ],
  },
  CartaoDaManutencao: {
    grupo: 'listas',
    nota: 'Na Vitrine, as saídas não fazem nada.',
    variacoes: [
      v('fora do Trello, com o caso de Duplicadas ligado', () => (
        <CartaoDaManutencao
          aviso={{ ...AVISO_BASE, id: 'fora:p1', producao: 'p1', tipo: 'fora', como: 'apagado', url: null, artes: { entregues: 2, total: 3 }, apagadaHoje: null, tambem: { caso: 'k1', codigos: ['9ddf'] } }}
          acoes={ACOES_DO_AVISO}
          verOCaso={() => {}}
        />
      ), { largo: true }),
      v('fora do Trello, com a duplicada apagada hoje', () => <CartaoDaManutencao aviso={{ ...AVISO_BASE, id: 'fora:p3', producao: 'p3', tipo: 'fora', como: 'movido', url: 'https://trello.com/c/ficticio', artes: { entregues: 0, total: 0 }, apagadaHoje: '9ddf' }} acoes={ACOES_DO_AVISO} />, { largo: true }),
      v('o apagar que parou no Teable', () => (
        <CartaoDaManutencao aviso={{ ...AVISO_BASE, id: 'apagar:p4', producao: 'p4', titulo: 'Giro do Bairro 02/12 RJ', praca: 'RJ', codigo: '4186', tipo: 'apagar', por: 'Ana Exemplo', teable: true, trello: false, erro: 'tempo esgotado' }} acoes={ACOES_DO_AVISO} recusa="Parou de novo: tempo esgotado." />
      ), { largo: true }),
      v('o juntar que o Trello não deixou voltar', () => (
        <CartaoDaManutencao aviso={{ ...AVISO_BASE, id: 'juntar:p5', producao: 'p5', tipo: 'juntar', url: 'https://trello.com/c/ficticio', outro: { titulo: 'VIRADA NA AVENIDA 31/12', codigo: '9ddf' }, desfeita: false, erro: 'Trello respondeu 400: invalid value' }} acoes={ACOES_DO_AVISO} />
      ), { largo: true }),
    ],
  },
  ComparacaoDosCards: {
    grupo: 'listas',
    nota: 'A lixeira de cada card abre a confirmação embaixo dele; na Vitrine, apagar só tira o card daqui.',
    variacoes: [
      v('dois cards, com as artes de cada card', () => <ComparacaoNaVitrine cards={CARDS_DO_CASO} />, { largo: true }),
      v('as claquetes diferentes, três cards', () => (
        <ComparacaoNaVitrine
          titulo="Rio Fictício (B) 20/12 RJ"
          cards={[
            cardNaComparacao('b001', { claquete: 'Rio Fictício (B) 20/12 RJ', designers: ['Clara Modelo'], artes: [{ nome: 'HOJE', entregue: true }] }),
            cardNaComparacao('b002', { claquete: 'Rio Fictício (C) 20/12 RJ', roteiro: null }),
            cardNaComparacao('b003', { claquete: 'Rio Fictício (B) 20/12 RJ', etapa: 'arquivada', roteiro: null }),
          ]}
        />
      ), { largo: true }),
    ],
  },
  Falta: {
    grupo: 'listas',
    nota: 'Na Vitrine, gravar só espera um pouco; a key ARENA é de outra atração e pede o "Usar mesmo assim".',
    variacoes: [
      v('as keys com o palpite firme', () => <FaltaDasKeys de="Copa das Ruas" palpite={{ valor: ['COPA DAS RUAS'] }} gravar={gravarNaVitrine} />, { largo: true }),
      v('as keys com o palpite incerto', () => <FaltaDasKeys de="Torneio da Laje" palpite={{ valor: ['LAJE'], aviso: 'LAJE se parece com o nome, mas não é o começo dele.' }} gravar={gravarNaVitrine} />, { largo: true }),
      v('as keys sem palpite (escreva ARENA)', () => <FaltaDasKeys de="Arena Fictícia" gravar={gravarNaVitrine} />, { largo: true }),
      v('a categoria com o palpite firme', () => <FaltaDaCategoria de="Copa das Ruas" palpite={{ valor: 'ESPORTES' }} categorias={CATEGORIAS_DA_VITRINE} gravar={(c) => gravarNaVitrine(c)} />, { largo: true }),
      v('a categoria com o palpite incerto', () => <FaltaDaCategoria de="Show da Laje" palpite={{ valor: 'SHOWS', aviso: 'Só uma atração parecida é desta categoria.' }} categorias={CATEGORIAS_DA_VITRINE} gravar={(c) => gravarNaVitrine(c)} />, { largo: true }),
      v('a categoria sem palpite', () => <FaltaDaCategoria de="Novela Inventada" categorias={CATEGORIAS_DA_VITRINE} gravar={(c) => gravarNaVitrine(c)} />, { largo: true }),
      v('o caminho com a parte certa: o "?" até completar (o foco abre a lista)', () => <FaltaDoCaminho de="Copa das Ruas" campo="projeto" palpite={PALPITE_DA_VITRINE} primeira={`${CERTO_DA_VITRINE}COPA_DAS_RUAS`} referencias={CAMINHOS_DA_VITRINE} gravar={gravarCaminhoNaVitrine} />, { largo: true }),
      v('o caminho sem parte certa: vazio', () => <FaltaDoCaminho de="Novela Inventada" campo="output" referencias={CAMINHOS_DA_VITRINE} gravar={gravarCaminhoNaVitrine} />, { largo: true }),
      v('o caminho completado: o check de gravar', () => <FaltaDoCaminho de="Copa das Ruas" campo="projeto" palpite={PALPITE_DA_VITRINE} inicial={`${CERTO_DA_VITRINE}COPA_DAS_RUAS`} referencias={CAMINHOS_DA_VITRINE} gravar={gravarCaminhoNaVitrine} />, { largo: true }),
      v('o valor gravado, com "corrigir"', () => (
        <FaltaGravada rotulo="categoria" campo="categoria" corrigir={nada}>
          ESPORTES
        </FaltaGravada>
      ), { largo: true }),
      v('a linha só com o rótulo e a resposta', () => (
        <Falta rotulo="keys" campo="keys" aviso={AVISO_DA_ARENA}>
          <span>ARENA</span>
        </Falta>
      ), { largo: true }),
    ],
  },
  MarcaDoPalpite: {
    grupo: 'listas',
    variacoes: [
      v('o palpite firme: o check que aceita', () => <MarcaDoPalpite aceitar={nada} rotulo="Aceitar a sugestão" />),
      v('o palpite incerto: o "?" com o porquê', () => <MarcaDoPalpite aviso="LAJE se parece com o nome, mas não é o começo dele." />),
    ],
  },
  AtracaoComFalta: {
    grupo: 'listas',
    nota: 'O nome abre o contexto; na Vitrine, gravar só espera um pouco.',
    variacoes: [
      v('duas faltas, com o contexto', () => (
        <div className="pd-tela">
          <AtracaoComFalta atracao={ATRACAO_COM_FALTA} categorias={CATEGORIAS_DA_VITRINE} caminhos={CAMINHOS_DE_QUEM_VE} gravar={gravarNoCartaoDaVitrine} desfazer={desfazerNaVitrine} />
        </div>
      ), { largo: true }),
      v('uma gravada e uma que falta', () => (
        <div className="pd-tela">
          <AtracaoComFalta atracao={{ ...ATRACAO_COM_FALTA, keys: ['COPA DAS RUAS'], faltas: ATRACAO_COM_FALTA.faltas.slice(1) }} categorias={CATEGORIAS_DA_VITRINE} caminhos={CAMINHOS_DE_QUEM_VE} jaGravados={[{ campo: 'keys', valor: ['COPA DAS RUAS'], passo: '1' }]} gravar={gravarNoCartaoDaVitrine} desfazer={desfazerNaVitrine} />
        </div>
      ), { largo: true }),
      v('sem contexto: o nome não abre', () => (
        <div className="pd-tela">
          <AtracaoComFalta atracao={{ ...ATRACAO_COM_FALTA, nome: 'Novela Inventada', categoria: 'NOVELAS', claquetes: [], ligaveis: [], faltas: [{ campo: 'keys' }] }} categorias={CATEGORIAS_DA_VITRINE} caminhos={CAMINHOS_DE_QUEM_VE} gravar={gravarNoCartaoDaVitrine} desfazer={desfazerNaVitrine} />
        </div>
      ), { largo: true }),
    ],
  },
  ProducaoComFalta: {
    grupo: 'listas',
    nota: 'Na Vitrine, escolher não grava.',
    variacoes: [
      v('sem atração', () => (
        <div className="pendencias">
          <ProducaoComFalta producao={producaoSemAtracao('ca5e', 'Show da Laje 27/12 RJ', 'RJ')} opcoes={OPCOES_DA_VITRINE} escolher={nada} />
        </div>
      ), { largo: true }),
      v('sem atração e sem redator, e só sem redator: cada um na sua coluna', () => (
        <div className="pendencias">
          <ProducaoComFalta producao={producaoSemAtracao('b7a1', 'Vert(Show da Laje/F1) 27/12 RJ', 'RJ', { faltas: ['atracao', 'redator'] })} opcoes={OPCOES_DA_VITRINE} escolher={nada} />
          <ProducaoComFalta producao={producaoSemAtracao('c3d2', 'Mesa Posta 12/12 SP', 'SP', { faltas: ['redator'] })} opcoes={OPCOES_DA_VITRINE} escolher={nada} />
        </div>
      ), { largo: true }),
      v('a claquete repetida, sem prazo, com a recusa do servidor', () => (
        <div className="pendencias">
          <ProducaoComFalta producao={producaoSemAtracao('9ddf', 'Corrida da Virada 31/12 SP', 'SP', { entrega: null })} repetida opcoes={OPCOES_DA_VITRINE} escolher={nada} recusa="O Teable recusou: fora do ar. Nada mudou no PROMeiro." />
        </div>
      ), { largo: true }),
    ],
  },
  CirculoDeMarcar: {
    grupo: 'listas',
    nota: 'Ctrl + clique (Cmd no Mac) marca, Shift + clique marca o intervalo, o Espaço marca o cartão com o foco e o Esc desmarca todas. Na Vitrine, escolher não grava.',
    variacoes: [
      v('uma marcada: o círculo preenchido, e o vazio em todos', () => <ProducoesQueMarcam iniciais={['m2']} />, { largo: true }),
      v('nenhuma marcada: o círculo aparece ao passar o mouse', () => <ProducoesQueMarcam />, { largo: true }),
    ],
  },
  BlocoDasMarcadas: {
    grupo: 'listas',
    nota: 'Desmarcar uma linha a devolve à lista; "Desmarcar todas" desfaz o bloco. Na Vitrine, escolher não grava.',
    variacoes: [v('duas marcadas: o bloco no alto, com um seletor por falta nas colunas da lista', () => <ProducoesQueMarcam iniciais={['m1', 'm3']} />, { largo: true })],
  },
  ValorDoSeletor: {
    grupo: 'seletores',
    nota: 'Na Vitrine, o clique não abre o seletor.',
    variacoes: [
      v('com o valor', () => <ValorDoSeletor valor="Show da Laje" convite="ligar uma atração" aberto={false} alternar={nada} rotulo="Atração" />),
      v('vazio', () => <ValorDoSeletor valor="" convite="ligar uma atração" aberto={false} alternar={nada} rotulo="Atração" />),
      v('sem contorno (as Pendências)', () => <ValorDoSeletor valor="" convite="ligar uma atração" aberto={false} alternar={nada} contorno={false} rotulo="Atração" />),
      v('quem só vê', () => <ValorDoSeletor valor="" convite="sem atração" aberto={false} alternar={nada} muda={false} rotulo="Atração" />),
    ],
  },
  ConfirmarApagar: {
    grupo: 'botoes',
    variacoes: [
      v('a confirmação', () => (
        <ConfirmarApagar rotulo="Apagar o card 9ddf" apagar={nada} cancelar={nada}>
          Apaga o card <b>9ddf</b> e a Produção dele, também no Trello. Fica o card ca5e.
        </ConfirmarApagar>
      )),
      v('com as artes entregues que saem', () => (
        <ConfirmarApagar rotulo="Apagar o card ca5e" visto="Vi as 2 artes entregues que saem" saem={['VINHETA', 'HOJE']} apagar={nada} cancelar={nada}>
          Apaga o card <b>ca5e</b> e a Produção dele, também no Trello. Fica o card 9ddf.
        </ConfirmarApagar>
      )),
    ],
  },
  ConfirmacaoNoLugar: {
    grupo: 'botoes',
    variacoes: [
      v('a base das confirmações', () => (
        <ConfirmacaoNoLugar rotulo="Juntar os cards" acao="Juntar" noTeclado="junta" confirmar={nada} cancelar={nada}>
          <p>O que a ação faz, antes dos botões.</p>
        </ConfirmacaoNoLugar>
      )),
      v('dentro de uma janela', () => (
        <JanelaDoDialogo idDoTitulo="vitrine-confirmacao" titulo="Uma confirmação" fechar={nada}>
          <ConfirmacaoNoLugar rotulo="Juntar os cards da janela" acao="Juntar" noTeclado="junta" confirmar={nada} cancelar={nada}>
            <p>O rodapé é o das outras janelas.</p>
          </ConfirmacaoNoLugar>
        </JanelaDoDialogo>
      ), { largo: true }),
    ],
  },
  ConfirmarJuntar: {
    grupo: 'botoes',
    nota: 'Os dados são fictícios: o clique no valor, o inverter e a edição das artes valem; juntar não faz nada.',
    variacoes: [
      v('o juntar de dois cards, com as escolhas', () => <JuntarNaVitrine />, { largo: true }),
      v('estreita: o celular e a coluna das Duplicadas', () => <div style={{ width: 360, maxWidth: '100%' }}><JuntarNaVitrine /></div>),
    ],
  },
  JuntarNoArrasto: {
    grupo: 'card',
    nota: 'O sinal do card arrastado, parado no meio de outro: a conta dos 2 s e, na outra praça, o aviso.',
    variacoes: [v('a conta para juntar', () => <SinalNaVitrine />), v('outra praça', () => <SinalNaVitrine outraPraca />)],
  },
  JanelaDoJuntar: { grupo: 'card', sem: SERVIDOR('as partes dos dois cards') },
  DialogoEntreCards: { grupo: 'card', sem: SERVIDOR('os cards da praça para escolher o outro card') },
  JanelaDoDialogo: {
    grupo: 'botoes',
    variacoes: [
      v('a janela com o título', () => (
        <JanelaDoDialogo idDoTitulo="vitrine-janela" titulo="Um diálogo" fechar={nada}>
          <p>O conteúdo de quem usa a janela.</p>
        </JanelaDoDialogo>
      )),
    ],
  },
  EscolhaDaProducao: {
    grupo: 'card',
    variacoes: [
      v('um card escolhido', () => <EscolhaDaProducao cards={[card({ id: 'v-j1', etapa: 'entregue' }), card({ id: 'v-j2', etapa: 'entrada', designers: [] })]} escolhida="v-j1" escolher={nada} hoje={HOJE} rotulo="Os cards da mesma chamada" />, { largo: true }),
    ],
  },
  DialogoRecriar: {
    grupo: 'botoes',
    variacoes: [
      v('o recriar de um card apagado', () => (
        <DialogoRecriar
          apagado={{ codigo: '9ddf', claquete: 'VINHETA DE NATAL', praca: 'SP', fica: 'ca5e', religadas: 2, roteiros: 1, pdfs: 1 }}
          recriar={() => new Promise(() => {})}
          depois={nada}
          fechar={nada}
        />
      )),
    ],
  },
  PilulaDeFiltro: {
    grupo: 'seletores',
    variacoes: [
      v('ligada', () => <ComValor inicial={true}>{(l, m) => <PilulaDeFiltro ligado={l} n={2} alternar={() => m(!l)}>Prioridade</PilulaDeFiltro>}</ComValor>),
      v('desligada', () => <ComValor inicial={false}>{(l, m) => <PilulaDeFiltro ligado={l} n={5} alternar={() => m(!l)}>Filmes</PilulaDeFiltro>}</ComValor>),
      v('suave', () => <ComValor inicial={true}>{(l, m) => <PilulaDeFiltro ligado={l} suave alternar={() => m(!l)}>Artes</PilulaDeFiltro>}</ComValor>),
    ],
  },
  SeletorDePraca: {
    grupo: 'seletores',
    variacoes: [
      v('escolher', () => <ComValor inicial="SP">{(p, m) => <SeletorDePraca valor={p} escolher={m} />}</ComValor>),
      v('travada', () => <SeletorDePraca valor="RJ" travada="A praça vem do card" />),
      v('atenção', () => <SeletorDePraca valor="" escolher={nada} atencao />),
    ],
  },
  SeletorDeArea: {
    grupo: 'seletores',
    variacoes: [
      v('ver como', () => (
        <ComValor<{ id: string; nome: string; permissoes: [] } | null> inicial={null}>
          {(p, m) => <SeletorDeArea papeis={[{ id: 'designer', nome: 'Designer', permissoes: [] }, { id: 'redator', nome: 'Redator', permissoes: [] }]} atual={p} trocar={(x) => m(x as never)} />}
        </ComValor>
      )),
    ],
  },
  EscolhaDoTema: { grupo: 'campos', nota: 'Escolher aqui muda o seu Tema, como no menu do perfil.', variacoes: [v('no menu do perfil', () => <EscolhaDoTema />), v('nas Preferências', () => <EscolhaDoTema comRotulo />)] },
  EscolhaDoEstilo: { grupo: 'campos', nota: 'Escolher aqui muda a sua preferência, como nas Preferências.', variacoes: [v('nas Preferências', () => <EscolhaDoEstilo />)] },
  EscolhaDaTextura: { grupo: 'botoes', nota: 'Ligar ou desligar aqui muda a sua preferência, como nas Preferências.', variacoes: [v('nas Preferências', () => <EscolhaDaTextura />)] },
  SugestoesEmBotoes: {
    grupo: 'campos',
    variacoes: [
      v('as sugestões', () => <SugestoesEmBotoes rotulo="A praça" pergunta="De onde é a chamada?" opcoes={[{ valor: 'SP', nome: 'SP' }, { valor: 'RJ', nome: 'RJ', dica: 'Rio' }]} escolher={nada} />),
      v('com a escolhida', () => <SugestoesEmBotoes rotulo="A praça" pergunta="De onde é a chamada?" opcoes={[{ valor: 'SP', nome: 'SP' }, { valor: 'RJ', nome: 'RJ', dica: 'Rio' }, { valor: 'G5', nome: 'G5' }]} escolhida="RJ" escolher={nada} />),
    ],
  },

  // ---------------------------------------------------------------- menus e balões
  MenuDeContexto: {
    grupo: 'baloes',
    variacoes: [
      v('o menu (clique)', MenuNoClique),
      v('a folha e o "/" (#460)', MenusDaFolha),
    ],
  },
  BalaoDeEscolha: { grupo: 'baloes', dentro: 'EscolhaNoBalao', nota: 'O balão com as opções é o que a EscolhaNoBalao abre.' },
  EscolhaNoBalao: {
    grupo: 'baloes',
    variacoes: [
      v('escolher', () => (
        <ComValor inicial="designer">
          {(e, m) => <EscolhaNoBalao rotulo="Papel" valor={e} escolher={m} opcoes={[{ id: 'designer', nome: 'Designer' }, { id: 'redator', nome: 'Redator', nota: 'escreve os roteiros' }, { id: 'convidado', nome: 'Convidado', desligada: true }]} />}
        </ComValor>
      )),
      v('vazio', () => <EscolhaNoBalao rotulo="Categoria" valor="" escolher={nada} opcoes={[{ id: 'a', nome: 'Variedades' }]} />),
      v('sem opções', () => <EscolhaNoBalao rotulo="Pôr em…" valor="" escolher={nada} opcoes={[]} semOpcoes="Este dia ainda não tem editor na pauta." />),
      v('desligado', () => <EscolhaNoBalao rotulo="Praça" valor="sp" escolher={nada} opcoes={[{ id: 'sp', nome: 'SP' }]} disabled />),
      v('grade de ícones', () => <ComValor inicial="megafone">{(e, m) => <EscolhaNoBalao grade rotulo="Ícone de Internacional" titulo="Ícone" subtitulo="Internacional" valor={e} escolher={m} opcoes={OPCOES_DO_ICONE} largura={260} />}</ComValor>),
    ],
  },
  BalaoAoPassar: { grupo: 'baloes', variacoes: [v('ao passar o mouse', () => <BalaoAoPassar botao={<Icone nome="olho" tam={16} />} rotulo="Quem viu" balao={<p>Ana Exemplo e Beto Fictício viram.</p>} />)] },
  Dica: {
    grupo: 'baloes',
    variacoes: [
      v('o atalho no chip', () => (
        <span className="dica-na-vitrine">
          <button type="button" className="botao-icone" title="Fechar a Produção (Esc)">
            <Icone nome="fechar" tam={16} />
          </button>
          <BalaoDaDica texto="Fechar a Produção (Esc)" seca />
        </span>
      )),
      v('o texto longo quebra', () => (
        <span className="dica-na-vitrine">
          <button type="button" className="botao-icone" title="Copiar o caminho">
            <Icone nome="copiar" tam={16} />
          </button>
          <BalaoDaDica texto="/Volumes/ARTE_EXEMPLO/PRODUCOES/FESTIVAL_DE_VERAO_NA_PRACA_CENTRAL/ARTES_FINAIS" seca estilo={{ maxWidth: 240 }} />
        </span>
      )),
      v('em cima (no toque)', () => (
        <span className="dica-na-vitrine">
          <BalaoDaDica texto="Seu perfil" lado="cima" seca />
          <button type="button" className="botao-icone" title="Seu perfil">
            <Icone nome="pessoa" tam={16} />
          </button>
        </span>
      )),
    ],
  },
  BalaoDeInfo: { grupo: 'baloes', variacoes: [v('o "i"', () => <BalaoDeInfo rotulo="Como funciona" textos={['O prazo é de quem criou a produção.', 'O sugerido vem dos parecidos.']} />)] },
  SeletorDeAtracao: {
    grupo: 'baloes',
    variacoes: [
      v('aberto', () => (
        <ComAlternar>
          {(a, alt) => (
            <span className="vitrine-ancora">
              <button type="button" className="botao" onClick={alt}>Ligar a atração</button>
              <SeletorDeAtracao aberto={a} atracoes={['Show da Noite', 'Festa na Praça', 'Cozinha de Exemplo']} ligar={alt} fechar={alt} />
            </span>
          )}
        </ComAlternar>
      )),
    ],
  },
  SeletorFlutuante: { grupo: 'baloes', dentro: 'SeletorDeAtracao' },
  MenuLigar: { grupo: 'baloes', dentro: 'SeletorDeAtracao' },

  // ---------------------------------------------------------------- campos
  Claquete: {
    grupo: 'campos',
    nota: 'Na lateral do roteiro, na largura da coluna. A da escrita só se lê (o nome se escreve no título); a da revisão corrige o nome, a exibição, a atração, a praça e o redator.',
    variacoes: [
      v('a da revisão, aberta', () => <ClaqueteDaRevisaoNaVitrine />),
      v('a da revisão, recolhida', () => <ClaqueteDaRevisaoNaVitrine recolhidaDeComeco />),
      v('a da escrita', () => <ClaqueteDaEscritaNaVitrine />),
    ],
  },
  ListaDaClaquete: {
    grupo: 'campos',
    nota: 'Embaixo do título da folha de escrita ela flutua por cima da página; aqui fica no lugar dela (emLinha).',
    variacoes: [
      v('a atração', () => (
        <ListaDaClaquete
          emLinha
          campo={{ current: null }}
          titulo="vent"
          etapa={null}
          marcada={0}
          marcar={nada}
          escolher={nada}
          lista={[
            { tipo: 'atracao', nome: 'Novela do Vento', nota: 'VENTO', titulo: 'VENTO' },
            { tipo: 'claquete', nome: 'VENTO(CENAS)14/12', nota: 'Novela do Vento · 14/12', titulo: 'VENTO(CENAS)' },
          ]}
        />
      )),
      v('o complemento', () => (
        <ListaDaClaquete
          emLinha
          campo={{ current: null }}
          titulo="VENTO("
          etapa={{ atracao: 'Novela do Vento', fase: 'complemento' }}
          marcada={0}
          marcar={nada}
          escolher={nada}
          lista={[
            { tipo: 'complemento', nome: '(CENAS)', nota: '3 vezes nesta atração', titulo: 'VENTO(CENAS)' },
            { tipo: 'complemento', nome: '(ELENCO)', nota: 'usado há pouco nesta atração', titulo: 'VENTO(ELENCO)' },
            { tipo: 'complemento', nome: '(SINOPSE)', nota: 'comum nas novelas', titulo: 'VENTO(SINOPSE)' },
          ]}
        />
      )),
      v('depois da data', () => (
        <ListaDaClaquete
          emLinha
          campo={{ current: null }}
          titulo="DOMANI 16/12"
          etapa={{ atracao: 'Domingo Animado', fase: 'depois' }}
          marcada={-1}
          marcar={nada}
          escolher={nada}
          lista={[
            { tipo: 'depois', nome: '-2', nota: 'já existe DOMANI 16/12', titulo: 'DOMANI 16/12-2' },
            { tipo: 'depois', nome: 'REDE', nota: '6 vezes nesta atração', titulo: 'DOMANI 16/12 REDE' },
          ]}
        />
      )),
    ],
  },
  ConviteDaFolha: {
    grupo: 'campos',
    variacoes: [
      v('sem o último', () => <ConviteDaFolha abrir={nada} ultimo={null} usarOUltimo={nada} />),
      v('com o último', () => <ConviteDaFolha abrir={nada} ultimo="VENTO(CENAS)14/12" usarOUltimo={nada} />),
    ],
  },
  CampoDeCaminho: {
    grupo: 'campos',
    variacoes: [
      v('o campo', () => <ComValor inicial="{atracao}\\{claquete}">{(c, m) => <CampoDeCaminho rotulo="O output" valor={c} mudar={m} referencias={['atracao', 'claquete', 'praca']} />}</ComValor>, { largo: true }),
      v('em linhas', () => <ComValor inicial="\\servidor\PROMO\ARTE\2026\PROGRAMAS\{atracao}\{claquete}\OUTPUT">{(c, m) => <CampoDeCaminho emLinhas rotulo="O output, em linhas" valor={c} mudar={m} referencias={['atracao', 'claquete', 'praca']} />}</ComValor>),
      v('em linhas, com o botão dentro', () => <ComValor inicial="\\servidor\PROMO\ARTE\2026\PROGRAMAS\{atracao}\{claquete}\OUTPUT">{(c, m) => <CampoDeCaminho emLinhas rotulo="O output, com o botão dentro" valor={c} mudar={m} referencias={['atracao', 'claquete', 'praca']} palpite={{ aceitar: nada, rotulo: 'Aceitar a sugestão' }} />}</ComValor>),
      v('com o palpite incerto', () => <ComValor inicial={'\\\\servidor\\PROMO\\ARTE\\ESPORTES\\'}>{(c, m) => <CampoDeCaminho emLinhas rotulo="O projeto, com o palpite incerto" valor={c} mudar={m} referencias={[]} palpite={{ aviso: 'O caminho para na pasta da categoria.' }} />}</ComValor>),
      v('em pílulas', () => <CaminhoEmPilulas padrao="ARTE\\{atracao}\\{claquete}" />, { largo: true }),
    ],
  },
  CampoDoCadastro: { grupo: 'campos', variacoes: [v('o campo', () => <CampoDoCadastro rotulo="Título" valor="Filme de Exemplo" guardar={async () => {}} />), v('número', () => <CampoDoCadastro rotulo="Ano" valor="2026" numero guardar={async () => {}} />)] },
  PecasDaFolha: {
    grupo: 'campos',
    nota: 'As peças da folha de escrita (#612) leem a folha aberta que a TelaDeEscrita dá; aqui, um editor de exemplo com a folha parada. Selecione um trecho para ver a barra da seleção; o expandir fica no canto da folha, e os atalhos do rodapé embaixo. As que precisam da sala do roteiro (os pinos, a decupagem) ficam na tela.',
    variacoes: [
      v('a Dock do editor aberta', () => <FolhaNaVitrine comeca="aberta" />, { largo: true }),
      v('a Dock do editor recolhida', () => <FolhaNaVitrine comeca="recolhida" />, { largo: true }),
      v('o buscar aberto na Dock', () => <FolhaNaVitrine comeca="aberta" buscando />, { largo: true }),
      v('o modo Folha', () => <FolhaNaVitrine comeca="aberta" soAFolha />, { largo: true }),
      v('no workspace Decupagem, com os atalhos dele', () => <FolhaNaVitrine comeca="recolhida" noWorkspace="decupagem" />, { largo: true }),
    ],
  },
  EtapaDaClaquete: {
    grupo: 'campos',
    nota: 'Nomes fictícios no lugar do cadastro. O Seguir não cria nada na vitrine.',
    variacoes: [
      v('vazia, com o redator de quem entrou', () => <EtapaDaClaquete vocabulario={VOCAB_DA_ETAPA} redator="Ana Fictícia" seguir={nada} rotuloDoSeguir="Seguir para a decupagem" />),
      v('o roteiro que volta, preenchido', () => (
        <EtapaDaClaquete vocabulario={VOCAB_DA_ETAPA} inicial={{ titulo: 'PROG(ESTREIA)', programa: 'Programa Fictício', redator: 'Ana Fictícia', praca: 'RJ', selo: 'A12', duracaoAlvoSeg: 30 }} seguir={nada} rotuloDoSeguir="Seguir para o roteiro" />
      )),
    ],
  },
  DialogoDoArquivo: {
    grupo: 'campos',
    variacoes: [
      v('um vídeo da rede, aberto pelo lápis', () => <DialogoDoArquivoNaVitrine caminho={'\\\\servidor-ficticio\\EDICAO\\NOVELA DO VENTO\\SERIE_EPISODIO_03_v2.mxf'} />, { largo: true }),
      v('a pasta deste computador (o aviso)', () => <DialogoDoArquivoNaVitrine caminho={'C:\\Users\\exemplo\\Videos\\SERIE_EPISODIO_03_v2.mxf'} />, { largo: true }),
    ],
  },
  EscolhaDeNome: {
    grupo: 'campos',
    variacoes: [
      v('escolher', () => <ComValor inicial="">{(n, m) => <EscolhaDeNome rotulo="Redator" valor={n} mudar={m} semente="vitrine" opcoes={() => [ANA.nome, BETO.nome, CLARA.nome]} />}</ComValor>),
      v('só leitura', () => <EscolhaDeNome rotulo="Editor" valor={CLARA.nome} mudar={nada} semente="vitrine" opcoes={() => []} soLeitura />),
      v('a lista no balão do card (ListaDeNomes)', () => (
        <ComAlternar>
          {(a, alt) => (
            <span className="vitrine-ancora">
              <button type="button" className="botao" onClick={alt}>Escolher o redator</button>
              <SeletorFlutuante aberto={a}>
                <ListaDeNomes rotulo="Redator" valor={BETO.nome} opcoes={() => [ANA.nome, BETO.nome, CLARA.nome]} escolher={alt} fechar={alt} />
              </SeletorFlutuante>
            </span>
          )}
        </ComAlternar>
      )),
      // o nome livre da claquete: o campo claro, aqui sobre a claquete preta
      v('no campo, o nome livre (ListaDeNomes com campo)', () => (
        <div className="claquete">
          <div className="campo-c">
            <small>Redator</small>
            <ComValor inicial="">{(n, m) => <ListaDeNomes campo rotulo="Redator" valor={n} opcoes={() => [ANA.nome, BETO.nome, CLARA.nome]} escolher={m} vazio="redator?" />}</ComValor>
          </div>
        </div>
      )),
    ],
  },
  CampoQueQuebra: {
    grupo: 'campos',
    variacoes: [
      v('quebra e cresce', () => (
        <div className="claquete" style={{ maxWidth: 260 }}>
          <div className="campo-c">
            <small>Claquete</small>
            <ComValor inicial="FESTA_NA_PRACA(ORQUESTRA_NO_CORETO)25/12">{(t, m) => <CampoQueQuebra value={t} onChange={m} placeholder="NOME DA CHAMADA" aria-label="Claquete" />}</ComValor>
          </div>
        </div>
      )),
      v('com o espelho, a pílula por baixo do texto', () => (
        <div className="etapa-linha" style={{ maxWidth: 260 }}>
          <ComValor inicial="45s festa na praça com a orquestra">
            {(t, m) => <CampoQueQuebra className="etapa-linha-campo" value={t} onChange={m} aria-label="A linha livre" espelho={<><mark className="etapa-linha-achado" data-campo="duracao">{t.slice(0, 3)}</mark>{t.slice(3)}</>} />}
          </ComValor>
        </div>
      )),
    ],
  },
  Compartilhar: {
    grupo: 'campos',
    variacoes: [
      v('a revisão', () => (
        <ComValor<{ p: boolean; l: Convite[] }> inicial={{ p: true, l: [{ email: ANA.email, editar: true }] }}>{(s, m) => <Compartilhar publico={s.p} pessoas={s.l} mudar={(p, l) => m({ p, l })} />}</ComValor>
      ), { largo: true }),
    ],
  },
  ChipKey: {
    grupo: 'configuracao',
    variacoes: [
      v('os Chips', () => <ComValor inicial={['SHOW', 'NOITE']}>{(k, m) => <Chips itens={k} mudar={m} rotulo="Keys" placeholder="nova key" />}</ComValor>, { largo: true }),
      // #560: as palavras da regra da praça, uma por chip, mesmo com espaço
      v('as palavras da praça', () => <ComValor inicial={['VT', 'RIO VT']}>{(k, m) => <Chips itens={k} mudar={m} rotulo="Palavras da regra" placeholder="palavras" comoItem={palavraDaPraca} />}</ComValor>, { largo: true }),
    ],
  },

  // ---------------------------------------------------------------- busca
  BuscaNaLupa: {
    grupo: 'busca',
    variacoes: [
      v('vazia', () => <ComValor inicial="">{(t, m) => <BuscaNaLupa valor={t} mudar={m} ativa={false} />}</ComValor>),
      v('com texto', () => <ComValor inicial="festa">{(t, m) => <BuscaNaLupa valor={t} mudar={m} ativa={false} />}</ComValor>),
    ],
  },
  useBuscaDaTela: { grupo: 'busca', nota: 'É a lupa do topo desta tela: ela filtra as peças da Vitrine.', variacoes: [v('a lupa do topo', () => <p className="suave">A lupa da barra do topo, à esquerda do perfil, busca nesta tela.</p>)] },
  ListaDeAchados: {
    grupo: 'busca',
    variacoes: [
      v('os achados', () => (
        <ListaDeAchados
          itens={['Show da Noite 05/12 SP', 'Festa na Praça 06/12 RJ']}
          chave={(x) => x}
          linha={(x) => <button type="button" className="achado-linha"><BolinhaDeEstado estado="produzindo" /> {x}</button>}
          titulo="2 produções com «a»"
          dica="Enter abre a primeira"
          nada={null}
          saindo={false}
        />
      ), { largo: true }),
      v('nada achado', () => <ListaDeAchados itens={[]} chave={(x: string) => x} linha={(x) => x} titulo="Nenhuma produção" dica="" nada="Nada com «xyz»." saindo={false} />, { largo: true }),
    ],
  },
  NadaNaBusca: { grupo: 'busca', variacoes: [v('sem achados', () => <NadaNaBusca termo="xyz" onde="nas produções" />)] },
  NadaNoFiltro: { grupo: 'busca', variacoes: [v('um filtro', () => <NadaNoFiltro frase="Nenhuma com prioridade." varios={false} desligar={nada} />), v('vários', () => <NadaNoFiltro frase="Nada com esses filtros." varios desligar={nada} />)] },

  // ---------------------------------------------------------------- avisos
  CartaoDeAviso: { grupo: 'avisos', variacoes: [v('o recado', () => <CartaoDeAviso rotulo="Recado do dia">A ilha 3 fica fechada à tarde.</CartaoDeAviso>, { largo: true })] },
  FalhaDaLeitura: { grupo: 'avisos', variacoes: [v('a Fila', () => <FalhaDaLeitura tentar={() => {}}>Não deu para ler a Fila.</FalhaDaLeitura>), v('o erro do servidor', () => <FalhaDaLeitura tentar={() => {}}>O Teable não respondeu. A Pauta volta quando ele voltar.</FalhaDaLeitura>)] },
  LinkQuebrado: {
    grupo: 'avisos',
    nota: 'Os casos sem lápide sorteiam o desenho (cena cortada, claquete ou investigação); aqui, os que não sorteiam.',
    variacoes: [
      v('o servidor fora do ar', () => <LinkQuebrado caso={{ tipo: 'erro' }} voltar={nada} destino="Fila" tentar={nada} />, { largo: true }),
      v('a aba Filmes desligada', () => <LinkQuebrado caso={{ tipo: 'desligada', mensagem: 'A aba Filmes ainda não está ligada. Fale com o administrador.' }} voltar={nada} destino="Prévias" />, { largo: true }),
      v('apagado, com a lápide', () => <LinkQuebrado caso={{ tipo: 'apagado', lapide: { claquete: 'Festa na Praça 06/12', por: 'Beto Lima', em: '2026-12-04T14:06:00.000Z' } }} voltar={nada} destino="Fila" buscar={nada} />, { largo: true }),
    ],
  },
  FaixaDoApagado: {
    grupo: 'avisos',
    variacoes: [v('com o copiar', () => <FaixaDoApagado lapide={{ claquete: 'Festa na Praça 06/12', por: 'Beto Lima', em: '2026-12-04T14:06:00.000Z' }} texto="LOC: É festa na praça." />, { largo: true })],
  },
  LeituraDosFilmes: { grupo: 'avisos', variacoes: [v('a aba desligada', () => <LeituraDosFilmes oQue="as prévias" falha={{ mensagem: 'A aba Filmes ainda não está ligada. Fale com o administrador.', desligada: true }} tentar={() => {}} />), v('a leitura que falhou', () => <LeituraDosFilmes oQue="as prévias" falha={{ mensagem: 'o servidor não respondeu.', desligada: false }} tentar={() => {}} />)] },
  Vazio: { grupo: 'avisos', variacoes: [v('normal', () => <Vazio>Nada por aqui.</Vazio>), v('pequeno', () => <Vazio pequeno>Sem artes.</Vazio>)] },
  CaixinhaDoDesfazer: {
    grupo: 'avisos',
    variacoes: [v('a caixinha', () => <CaixinhaNoLugar />, { largo: true }), v('a pilha: dois apagares, um Desfazer para cada', () => <PilhaNoLugar />, { largo: true })],
  },
  ConviteDeArrastar: { grupo: 'avisos', variacoes: [v('o convite', () => <ConviteDeArrastar frases={['Solte os roteiros aqui']} extra={<span className="suave">.docx, .rtf ou .pdf</span>} />, { largo: true, inerte: true })] },
  ConviteCompacto: { grupo: 'avisos', variacoes: [v('compacto', () => <ConviteCompacto titulo="Chegou roteiro novo?" rotulo="Mandar roteiros" escolher={nada} extra={<BotaoColarDoWord colar={nada} colando={false} />} />, { largo: true, inerte: true })] },
  Ajuda: {
    grupo: 'configuracao',
    variacoes: [v('fechada', () => <Ajuda nome="Turnos" texto="Os horários de cada turno da edição." />), v('aberta (clique)', () => <AjudaAberta />)],
  },
  CartaoDeExcecao: {
    grupo: 'configuracao',
    variacoes: [
      v('normal', () => <CartaoDeExcecao chave="v1" titulo="SHOW DA NOITE" detalhe="não achado no cadastro" />),
      v('à mão, em dobro', () => <CartaoDeExcecao chave="v2" mao dobro titulo="FESTA NA PRAÇA" detalhe="em dobro" />),
    ],
  },

  // ---------------------------------------------------------------- o card
  CardDaTela: {
    grupo: 'card',
    nota: 'O card das Produções com dados fictícios, em cada etapa e forma.',
    variacoes: [
      v('Entrada', () => <ul className="vitrine-lista-de-cards"><CardDaTela c={card({ etapa: 'entrada', designers: [], artes: { aProduzir: 2, entregues: 0 } })} hoje={HOJE} acoes={null} abrir={nada} /></ul>),
      v('Produzindo, com prioridade', () => <ul className="vitrine-lista-de-cards"><CardDaTela c={card({ alta: true, campanhas: [{ id: 'camp-1', nome: 'Verão de Exemplo' }], etiquetas: [{ nome: 'Atrasou', automatica: true }] })} hoje={HOJE} acoes={null} abrir={nada} /></ul>),
      v('Produzindo, com o marcador', () => <ul className="vitrine-lista-de-cards"><CardDaTela c={card({ marcador: 'Aguardando material', designers: [ANA.nome, CLARA.nome], claquete: 'Festa na Praça 06/12 RJ', atracao: 'Festa na Praça', praca: 'RJ' })} hoje={HOJE} acoes={null} abrir={nada} /></ul>),
      v('Entregue', () => <ul className="vitrine-lista-de-cards"><CardDaTela c={card({ etapa: 'entregue', entregaEm: '2026-12-03T18:00:00-03:00', artes: { aProduzir: 3, entregues: 3 } })} hoje={HOJE} acoes={null} abrir={nada} /></ul>),
      v('a linha', () => <ul className="vitrine-lista-de-cards"><CardDaTela c={card({})} hoje={HOJE} acoes={null} abrir={nada} forma={{ forma: 'linha' }} /></ul>, { largo: true }),
      v('o item do Hoje', () => <ul className="vitrine-lista-de-cards"><CardDaTela c={card({})} hoje={HOJE} acoes={null} abrir={nada} forma={{ forma: 'item' }} /></ul>, { largo: true }),
      v('leve (o quadro, #520)', () => <ul className="vitrine-lista-de-cards"><CardDaTela c={card({ alta: true, etiquetas: [{ nome: 'Aguardando material', automatica: false }] })} hoje={HOJE} acoes={null} abrir={nada} forma={{ forma: 'leve', sigla: true, densidade: 'card' }} /></ul>),
      v('leve, a linha da Lista no celular', () => <ul className="vitrine-lista-de-cards"><CardDaTela c={card({})} hoje={HOJE} acoes={null} abrir={nada} forma={{ forma: 'leve', sigla: true, densidade: 'linha' }} /></ul>, { largo: true }),
    ],
  },
  GenteDoCard: { grupo: 'card', dentro: 'CardDaTela', nota: PRIVADA('do card das Produções') },
  ArtesDoCard: { grupo: 'card', dentro: 'CardDaTela', nota: PRIVADA('do card das Produções') },
  BarraDasArtes: {
    grupo: 'card',
    variacoes: [v('nenhuma feita', () => <BarraNaVitrine feitas={0} total={3} />), v('2 de 3', () => <BarraNaVitrine feitas={2} total={3} />), v('todas', () => <BarraNaVitrine feitas={3} total={3} />)],
  },
  QuadroDasProducoes: {
    grupo: 'card',
    nota: 'O quadro das Produções com dados fictícios: arrastar muda a etapa só na vitrine.',
    variacoes: [
      v('Padrão', () => <QuadroNaVitrine />, { largo: true }),
      v('Sem subgrupo', () => <QuadroNaVitrine inicial={{ ...QUADRO_DE_FABRICA, subgrupo: null }} />, { largo: true }),
      v('Praças por etapa', () => <QuadroNaVitrine inicial={{ ...QUADRO_DE_FABRICA, semSeparar: ['promeiro:pracas'], subgrupos: { 'promeiro:pracas/entrada': 'etapa' } }} />, { largo: true }),
      v('a Lista', () => <QuadroNaVitrine linhas />, { largo: true }),
    ],
  },
  DockDasProducoes: {
    grupo: 'card',
    nota: 'Os controles do quadro das Produções: as escolhas e os filtros mudam só na vitrine.',
    variacoes: [v('aberta', () => <DockNaVitrine comeca="aberta" />), v('recolhida', () => <DockNaVitrine comeca="recolhida" />), v('a faixa do celular em pé', () => <DockNaVitrine comeca="faixa" />), v('as praças com o ícone', () => <DockNaVitrine comeca="aberta" comIcone />), v('a faixa com o ícone', () => <DockNaVitrine comeca="faixa" comIcone />)],
  },
  Dock: {
    grupo: 'card',
    nota: 'A casca comum da Dock (#612): as Produções e o editor passam as seções, declaradas uma vez; o SeletorDaDock, o GrupoDaDock e o BotaoDaDock leem a forma. Aqui, seções de exemplo.',
    variacoes: [v('aberta', () => <DockComumNaVitrine comeca="aberta" />), v('recolhida', () => <DockComumNaVitrine comeca="recolhida" />), v('a faixa do celular em pé', () => <DockComumNaVitrine comeca="faixa" />)],
  },
  MenuDaColuna: { grupo: 'card', variacoes: [v('o ⋮ da Entrada', () => <MenuNaVitrine />), v('sem as etapas automáticas', () => <MenuNaVitrine separado={false} />)] },
  OrdenarPelaData: { grupo: 'card', variacoes: [v('a ordem pela data', () => <OrdenarNaVitrine />)] },
  MarcaDoLugar: { grupo: 'card', dentro: 'QuadroDasProducoes' },
  SecaoEmAprovacao: { grupo: 'card', sem: PRIVADA('das colunas das Produções') },
  PessoaNoCard: {
    grupo: 'card',
    variacoes: [
      v('a pessoa', () => <PessoaNoCard p={ANA} />),
      v('você', () => <PessoaNoCard p={CLARA} voce />),
      v('neutra (a edição) e com xará no dia', () => <span className="vitrine-fila"><PessoaNoCard p={ANA} neutra /><PessoaNoCard p={BETO} neutra xara /></span>),
      v('neutra, com o nome resolvido', () => <PessoaNoCard p={ANA} neutra chamado="Ana F." />),
      v('as bolinhas', () => <span className="vitrine-fila"><Bolinha p={ANA} /><Bolinha p={BETO} grande /><Bolinha p={CLARA} neutra /></span>),
    ],
  },
  FaltaRevisar: { grupo: 'card', variacoes: [v('o roteiro que espera a revisão', () => <FaltaRevisar roteiro="exemplo" />)] },
  PosterDoFilme: {
    grupo: 'card',
    variacoes: [
      v('o pôster', () => <PosterDoFilme src={POSTER} />),
      v('a capa reserva (sem imagem)', () => <PosterDoFilme reserva />),
      v('ao lado do título', () => <ComPosterDoFilme poster={POSTER}><strong>Filme de Exemplo</strong></ComPosterDoFilme>),
    ],
  },
  ArteDaProducao: {
    grupo: 'card',
    variacoes: [
      v('a fazer', () => <ListaDasArtes n={1} fogo><ArteDaProducao arte={{ nome: 'AMANHÃ', itens: ['AMANHÃ'], feita: false, fogo: 2 }} n={0} marcar={nada} subirFogo={nada} /></ListaDasArtes>),
      v('feita', () => <ListaDasArtes n={1} fogo><ArteDaProducao arte={{ nome: 'HOJE', itens: ['HOJE'], feita: true, fogo: 2, ia: 1 }} n={1} marcar={nada} subirFogo={nada} /></ListaDasArtes>),
      v('com aviso', () => <ListaDasArtes n={1} fogo><ArteDaProducao arte={{ nome: 'DOMINGO 22H.', itens: [], feita: false, fogo: 3 }} n={2} aviso="pontuação sobrando" marcar={nada} /></ListaDasArtes>),
      v('o uso de IA (clique)', () => <ComValor<UsoDeIa> inicial={0}>{(ia, m) => <ListaDasArtes n={1} fogo><ArteDaProducao arte={{ nome: 'SÁBADO', itens: ['SÁBADO'], feita: false, fogo: 2, ia }} n={3} marcar={nada} subirFogo={nada} subirIa={() => m(proximoUsoDeIa(ia))} /></ListaDasArtes>}</ComValor>),
    ],
  },
  ListaDasArtes: {
    grupo: 'card',
    variacoes: [
      v('a lista', () => (
        <ListaDasArtes n={3} fogo>
          <ArteDaProducao arte={{ nome: 'HOJE', itens: [], feita: true, fogo: 1 }} n={0} marcar={nada} subirFogo={nada} />
          <ArteDaProducao arte={{ nome: 'AMANHÃ', itens: [], feita: false, fogo: 3, ia: 2 }} n={1} marcar={nada} subirFogo={nada} />
          <ArteDaProducao arte={{ nome: 'SÁBADO', itens: [], feita: false, fogo: 2, ia: 4 }} n={2} marcar={nada} subirFogo={nada} />
        </ListaDasArtes>
      ), { largo: true }),
    ],
  },
  BolinhasDaArte: {
    grupo: 'card',
    nota: 'Os designers da arte (#541): pôr e tirar mudam só na vitrine.',
    variacoes: [
      v('quem põe e tira', () => <BolinhasNaVitrine inicial={{ HOJE: [], AMANHÃ: [ANA.nome], SÁBADO: [ANA.nome, BETO.nome, CLARA.nome], ESTREIA: [ANA.nome, BETO.nome, CLARA.nome, 'Duda Rascunho'] }} />, { largo: true }),
      v('só para ver', () => <BolinhasNaVitrine so inicial={{ HOJE: [], SÁBADO: [ANA.nome, BETO.nome] }} />, { largo: true }),
    ],
  },
  ArtesQueRecolhem: {
    grupo: 'card',
    variacoes: [v('as artes', () => <ArtesQueRecolhem n={2} extra="vão para a arte"><p>HOJE · AMANHÃ</p></ArtesQueRecolhem>, { largo: true })],
  },
  CartaoQueRecolhe: {
    grupo: 'card',
    variacoes: [
      v('recolhe', () => (
        <ComAlternar>
          {(r, alt) => (
            <CartaoQueRecolhe n={3} rotulo="As artes" palavras={['arte', 'artes']} recolhida={r} alternar={alt}>
              <p>HOJE · AMANHÃ · DOMINGO</p>
            </CartaoQueRecolhe>
          )}
        </ComAlternar>
      ), { largo: true }),
    ],
  },
  CabecaQueRecolhe: {
    grupo: 'card',
    variacoes: [
      v('a cabeça', () => <ComAlternar>{(r, alt) => <CabecaQueRecolhe id="vitrine-cabeca" corpo="vitrine-corpo" titulo="Meus cards" sub="o que está com você" n={4} recolhido={r} alternar={alt} />}</ComAlternar>, { largo: true }),
      v('a seta na ponta', () => <ComAlternar>{(r, alt) => <CabecaQueRecolhe id="vitrine-cabeca-ponta" corpo="vitrine-corpo-ponta" titulo="Chegou" icone="baixar" n={2} seta="na-ponta" recolhido={r} alternar={alt} />}</ComAlternar>, { largo: true }),
    ],
  },
  ProgressoDaClaquete: {
    grupo: 'estado',
    variacoes: [
      v('faltam a duração e a classificação (o clique leva ao campo)', () => <ProgressoNaVitrine />, { largo: true }),
      v('a claquete completa', () => <ProgressoNaVitrine completa />, { largo: true }),
    ],
  },
  ReguaDoTempo: {
    grupo: 'card',
    variacoes: [
      v('locução e sonora', () => <ReguaDoTempo tempo={TEMPO_DE_EXEMPLO} duracao={{ seg: 30, palpite: false }} ir={nada} />, { largo: true }),
      v('passou da duração', () => <ReguaDoTempo tempo={TEMPO_DE_EXEMPLO} duracao={{ seg: 20, palpite: false }} ir={nada} />, { largo: true }),
      v('o número (TempoEmNumero)', () => <TempoEmNumero segundos={26} duracao={{ seg: 30, palpite: false }} />),
      v('o número com a duração do texto', () => <TempoEmNumero segundos={26} duracao={{ seg: 30, palpite: true }} />),
    ],
  },
  MaterialDoRoteiro: {
    grupo: 'card',
    variacoes: [
      v('para a edição, com o ponto de montagem', () => <MaterialDeExemplo montagem="/Volumes/PROMO_MC" />, { largo: true }),
      v('na primeira vez: onde o MC está montado', () => <MaterialDeExemplo montagem="" />, { largo: true }),
      v('o ponto de montagem sozinho (PontoDeMontagem)', () => <PontoDeMontagem valor="M:\" guardar={() => {}} />, { largo: true }),
    ],
  },
  DecupagemDaEdicao: {
    grupo: 'card',
    variacoes: [v('todo TC, com a origem', () => <DecupagemDeExemplo />, { largo: true })],
  },
  LinhaDosPalpites: {
    grupo: 'avisos',
    variacoes: [
      v('depois de colar', () => <LinhaDosPalpites n={22} aberta verUmPorUm={nada} confirmarTodos={nada} fechar={nada} />, { largo: true }),
    ],
  },
  ResumoDoMandar: {
    grupo: 'baloes',
    variacoes: [
      v('pronto, com palpites', () => <ComOResumo vai={VAI_DE_EXEMPLO} entrada={{ tiposEmPalpite: 22, duracao: { seg: 30, palpite: true } }} />),
      v('falta para mandar', () => <ComOResumo vai={{ ...VAI_DE_EXEMPLO, praca: '', segundos: 34, duracao: { seg: 30, palpite: false } }} entrada={{ campos: CAMPOS_FEITOS.map((c) => ({ ...c, feito: c.id !== 'praca' && c.id !== 'redator' })), artesSemTipo: [{ texto: 'SELO NATAL', marca: null }], segundos: 34, duracao: { seg: 30, palpite: false }, comentariosAbertos: 2 }} />),
    ],
  },
  Dobra: {
    grupo: 'card',
    variacoes: [
      v('dobra e abre', () => (
        <ComAlternar>
          {(a, alt) => (
            <div>
              <button type="button" className="botao-texto" onClick={alt}>{a ? 'Dobrar' : 'Abrir'}</button>
              <Dobra dobrada={!a}><p>O que estava dobrado.</p></Dobra>
            </div>
          )}
        </ComAlternar>
      )),
    ],
  },
  PrazoDoCard: {
    grupo: 'card',
    variacoes: [
      v('com prazo', () => <PrazoDoCard c={card({})} hoje={HOJE} />),
      v('atrasado', () => <PrazoDoCard c={card({ prazo: '2026-12-03T12:00:00-03:00' })} hoje={HOJE} />),
      v('a exibição', () => <Exibe c={card({})} hoje={HOJE} />),
    ],
  },
  LinhaDoTempoDoCard: {
    grupo: 'card',
    variacoes: [v('aberta', () => <ComValor inicial={true}>{(a, m) => <LinhaDoTempoDoCard id="vitrine-tempo" itens={ITENS_DO_TEMPO} aberta={a} alternar={() => m(!a)} pessoa={pessoaDe} />}</ComValor>, { largo: true })],
  },
  CaixaQueSobe: {
    grupo: 'card',
    variacoes: [
      v('sobe do pé', () => (
        <ComValor inicial={false}>
          {(a, m) => (
            <div style={{ position: 'relative', height: 320, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
              <p style={{ margin: 0, padding: 16 }}>O corpo do card fica onde está.</p>
              <CaixaQueSobe aberta={a} fechar={() => m(false)} controle="vitrine-sobe">
                <div style={{ overflowY: 'auto', padding: 16 }}>
                  <LinhaDoTempoDoCard id="vitrine-sobe-tempo" naCaixa itens={ITENS_DO_TEMPO} aberta={a} alternar={() => m(!a)} pessoa={pessoaDe} />
                </div>
              </CaixaQueSobe>
              <button type="button" id="vitrine-sobe" className="botao-texto" aria-expanded={a} onClick={() => m(!a)} style={{ alignSelf: 'flex-start', margin: 12 }}>
                Linha do tempo
              </button>
            </div>
          )}
        </ComValor>
      ), { largo: true }),
    ],
  },
  IconeDaCampanha: { grupo: 'card', variacoes: [v('na lista', () => <IconeDaCampanha id="camp-1" tam="lista" />), v('na página', () => <IconeDaCampanha id="camp-2" />)] },

  // ---------------------------------------------------------------- listas, agenda e tempo
  DivisoriaDoDia: {
    grupo: 'listas',
    variacoes: [v('a DivisoriaRecolhivel', () => <ComAlternar>{(r, alt) => <DivisoriaRecolhivel nome="sexta, 5 de dezembro" mao="mao" n={3} conta="3 cards" recolhida={r} alternar={alt} />}</ComAlternar>, { largo: true })],
  },
  Periodo: {
    grupo: 'listas',
    variacoes: [
      v('mesma semana', () => <Periodo dia1={1} mes1="" dia2={7} mes2=" dez" mesesApagados />),
      v('virando o mês', () => <Periodo dia1={29} mes1=" nov" dia2={5} mes2=" dez" mesesApagados={false} />),
    ],
  },
  PeriodoQueConta: { grupo: 'listas', variacoes: [v('com as setas', () => <PeriodoComSetas />)] },
  textoDaExibicao: { grupo: 'listas', variacoes: [v('o AteDoPeriodo', () => <AteDoPeriodo claquete="Show da Noite 05/12 SP" iso="2026-12-05" />)] },
  SeletorDeDias: { grupo: 'listas', variacoes: [v('a semana de hoje, com os três estados', () => <ComValor inicial={HOJE}>{(dia, m) => <SeletorDeDias dia={dia} hoje={HOJE} semana={SEMANA_DO_MONTAR} irPara={m} />}</ComValor>, { largo: true })] },
  EstadoDoDia: {
    grupo: 'listas',
    variacoes: [
      v('rascunho', () => <EstadoDoDia dados={diaDoMontar({ estado: 'rascunho' })} gravacao="gravado" />),
      v('gravando', () => <EstadoDoDia dados={diaDoMontar({ estado: 'rascunho' })} gravacao="gravando" />),
      v('não gravou', () => <EstadoDoDia dados={diaDoMontar({ estado: 'rascunho' })} gravacao="erro" />),
      v('publicada (o clique abre as publicações)', () => <EstadoDoDia dados={diaDoMontar({ estado: 'publicado', publicacao: PUBLICACAO_DO_MONTAR, historico: [{ ...PUBLICACAO_DO_MONTAR, desfeitaEm: null }] })} gravacao="gravado" desfazer={nada} />),
      v('alterada', () => <EstadoDoDia dados={diaDoMontar({ estado: 'alterado', publicacao: PUBLICACAO_DO_MONTAR, historico: [{ ...PUBLICACAO_DO_MONTAR, desfeitaEm: null }] })} gravacao="gravado" desfazer={nada} />),
    ],
  },
  VoltarParaHoje: { grupo: 'listas', variacoes: [v('à vista', () => <VoltarParaHoje ver sentido={1} voltar={nada} />)] },
  TopoDoDia: {
    grupo: 'listas',
    variacoes: [
      v('hoje', () => <TopoDoDia d={{ iso: HOJE, diaDaSemana: 'qui', numero: 4, marca: 'hoje', fimDeSemana: false, cards: [] }} />),
      v('outro dia', () => <TopoDoDia d={{ iso: '2026-12-06', diaDaSemana: 'sáb', numero: 6, marca: '', fimDeSemana: true, cards: [] }} />),
    ],
  },
  NumeroQueConta: { grupo: 'listas', variacoes: [v('o número', () => <NumeroQueConta valor={7} um="card" varios="cards" />)] },
  ResumoQueConta: { grupo: 'listas', variacoes: [v('o resumo', () => <ResumoQueConta total={12} entregues={7} aEntregar={2} />, { largo: true })] },
  TopoDaAgenda: {
    grupo: 'listas',
    nota: 'O topo da Agenda da Fila e do banco de atrações (#510): o título, as abas e a conta; a semana (o `nav`) só na Agenda.',
    variacoes: [
      v('a Agenda', () => <TopoNaLargura titulo="Agenda" abas={<AbasDoCriterio atual="exibicao" opcoes={CRITERIOS} mudar={() => {}} />} conta={<ResumoQueConta total={12} entregues={7} />} nav={<button type="button" className="botao-texto">dias anteriores</button>} />, { largo: true }),
      v('o banco de atrações', () => <TopoNaLargura titulo="Banco de atrações" abas={<AbasDoCriterio atual="banco" opcoes={[...CRITERIOS, 'banco']} mudar={() => {}} />} conta={<ResumoQueConta total={48} entregues={0} palavras={[['atração', 'atrações'], ['', '']]} />} />, { largo: true }),
    ],
  },
  ItemQueAbre: {
    grupo: 'listas',
    variacoes: [
      v('abre e fecha', () => (
        <ComAlternar>
          {(a, alt) => (
            <div>
              <button type="button" className="botao-texto" onClick={alt}>{a ? 'Fechar' : 'Abrir'}</button>
              <ItemQueAbre ver={a} classe="vitrine-item-que-abre"><p>O item que abre.</p></ItemQueAbre>
            </div>
          )}
        </ComAlternar>
      )),
    ],
  },
  GrupoDoHoje: {
    grupo: 'listas',
    variacoes: [
      v('as colunas', () => <HojeEmColunas />, { largo: true }),
      v('com o sub, sem a Conta', () => <GrupoDoHoje id="amanha" icone="calendario" titulo="Amanhã" sub="qua 16/12" corpo="linhas"><ul className="hoje-lista"><li><Vazio pequeno>nenhuma claquete amanhã</Vazio></li></ul></GrupoDoHoje>, { largo: true }),
      v('recolhido', () => <ComValor inicial={true}>{(r, m) => <GrupoDoHoje id="chegou" icone="baixar" titulo="Chegou" n={5} rotulo="5 cards sem designer" corpo="linhas" recolhe={{ recolhido: r, alternar: () => m(!r) }}><p className="suave">Cinco cards sem designer.</p></GrupoDoHoje>}</ComValor>, { largo: true }),
      v('sem nada, numa linha só', () => <GrupoDoHoje id="aprovar" icone="folha" titulo="Para aprovar" n={0} rotulo="0 roteiros para aprovar" corpo="linhas" recolhe={{ recolhido: false, alternar: () => {} }} vazio="nenhum roteiro esperando aprovação"><ul className="hoje-lista" /></GrupoDoHoje>, { largo: true }),
    ],
  },
  GradeDeCards: {
    grupo: 'listas',
    variacoes: [
      v('os cards leves', () => (
        <GradeDeCards rotulo="Demandas">
          {[card({ id: 'v-1' }), card({ id: 'v-2', claquete: 'Festa na Praça 06/12 RJ', atracao: 'Festa na Praça', praca: 'RJ' })].map((c) => (
            <CardDaTela key={c.id} c={c} hoje={HOJE} acoes={null} abrir={nada} forma={{ forma: 'leve', sigla: true }} />
          ))}
        </GradeDeCards>
      ), { largo: true }),
    ],
  },
  DataDaSuaSemana: {
    grupo: 'listas',
    variacoes: [
      v('a data que abre a semana', () => <DataQueAbre inicial={false} />, { largo: true }),
      v('a semana aberta', () => <DataQueAbre inicial={true} />, { largo: true }),
      v('hoje fora da escala', () => <DataDaSuaSemana data="sexta, 4 de dezembro" dia={null} aberta={false} alternar={nada} />),
    ],
  },
  CartaoComFios: {
    grupo: 'listas',
    variacoes: [
      v('o turno', () => <NoDiaDaPauta><CartaoComFios nivel="h4" titulo="Manhã" n={2} rotulo="2 claquetes" acao="G5"><li><BlocoDaPessoa nome="Ana Exemplo" papel="Editor" horario="6h às 15h">Festa na Praça 5/12</BlocoDaPessoa></li><li><BlocoDaPessoa nome="Beto Fictício" papel="Editor" horario="8h às 17h">Show da Noite 5/12</BlocoDaPessoa></li></CartaoComFios></NoDiaDaPauta>, { largo: true }),
      v('recebendo', () => <NoDiaDaPauta><CartaoComFios nivel="h4" titulo="Tarde" recebe="sobre"><li><BlocoDaPessoa nome="Clara Inventada" papel="Editor" horario="14h às 23h">fila vazia</BlocoDaPessoa></li></CartaoComFios></NoDiaDaPauta>, { largo: true }),
      v('com a ação na ponta', () => <CartaoComFios titulo="Manhã" n={2} rotulo="2 claquetes" acao={<BotaoDeIncluir>+ posição</BotaoDeIncluir>}>{['Primeiro item', 'Segundo item'].map((t) => <li key={t} style={{ padding: '12px var(--recuo)' }}>{t}</li>)}</CartaoComFios>, { largo: true }),
      v('vazio e recebendo o que se arrasta', () => <CartaoComFios titulo="Noite" recebe="sobre" acao="solte aqui" />, { largo: true }),
    ],
  },
  ColunaDaEquipe: {
    grupo: 'listas',
    variacoes: [
      v('a equipe no dia', () => (
        <NoDiaDaPauta><ColunaDaEquipe equipe="edicao" titulo="Edição" icone="edicao" n={3} rotulo="3 claquetes">
          <CartaoComFios nivel="h4" titulo="Manhã" n={1} rotulo="1 claquete"><li><BlocoDaPessoa nome="Ana Exemplo" papel="Editor" horario="6h às 15h" ilha="AVID 22">Festa na Praça 5/12</BlocoDaPessoa></li></CartaoComFios>
        </ColunaDaEquipe></NoDiaDaPauta>
      ), { largo: true }),
    ],
  },
  BlocoDaPessoa: {
    grupo: 'listas',
    variacoes: [
      v('o editor', () => <NoDiaDaPauta><CartaoComFios nivel="h4" titulo="Manhã"><li><BlocoDaPessoa nome="Ana Exemplo" papel="Editor" horario="6h às 15h" ilha="AVID 22">Festa na Praça 5/12</BlocoDaPessoa></li></CartaoComFios></NoDiaDaPauta>, { largo: true }),
      v('no turno agora', () => <NoDiaDaPauta><CartaoComFios nivel="h4" titulo="Manhã"><li><BlocoDaPessoa nome="Beto Fictício" papel="Designer" horario="8h às 17h" andamento={0.4} eu>Show da Noite 5/12</BlocoDaPessoa></li></CartaoComFios></NoDiaDaPauta>, { largo: true }),
      v('sem horário', () => <NoDiaDaPauta><CartaoComFios nivel="h4" titulo="Sem turno"><li><BlocoDaPessoa nome="Clara Inventada" papel="Designer" horario="" semHorario="ausente">Show da Noite 5/12</BlocoDaPessoa></li></CartaoComFios></NoDiaDaPauta>, { largo: true }),
    ],
  },
  ClaqueteFina: {
    grupo: 'listas',
    variacoes: [
      v('a claquete', () => <ClaqueteFina linha="v1" estado="produzindo" nome="Festa na Praça 5/12 (AH)" abrir={nada} />),
      v('de mais de um designer', () => <ClaqueteFina linha="v2" estado="entregue" nome="Show da Noite 5/12 (H)" nota="2 artes" abrir={nada} />),
    ],
  },
  ListaParaEscalar: {
    grupo: 'listas',
    variacoes: [
      v('quem monta a pauta', () => <div className="pauta-corpo" style={{ width: 640, maxWidth: '100%' }}><div className="pauta-para-escalar"><ListaParaEscalar claquetes={PARA_ESCALAR} erro="" destinos={() => [{ valor: 'v', grupo: 'Manhã', rotulo: 'Ana Exemplo' }]} semDestino={() => ''} porEm={nada} abrir={nada} achou={nada} iniciar={() => nada} arrastado={null} /></div></div>, { largo: true }),
    ],
  },
  PainelDeApoio: {
    grupo: 'listas',
    variacoes: [v('para o editor', () => <NoDiaDaPauta><PainelDeApoio rotulo="Para escalar" n={1} conta="1 claquete">{[<ClaqueteParaEscalar key="v" linha={LINHA_SEM_EDITOR} abrir={nada} />]}</PainelDeApoio></NoDiaDaPauta>, { largo: true })],
  },
  TextoDaBolinha: {
    grupo: 'listas',
    variacoes: [
      v('os textos difíceis de centrar', () => (
        <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {['GC', 'MC', 'VM', 'YC', 'LD', 'PA', 'IJ', 'W', '?', '1', '12', '99', '+3', '–'].map((t) => (
            <span key={t} className="pauta-avatar"><TextoDaBolinha texto={t} /></span>
          ))}
        </span>
      )),
    ],
  },
  ContaDaColuna: { grupo: 'listas', variacoes: [v('no título da coluna', () => <h2 className="coluna-rotulo">Sem escala <ContaDaColuna n={12} /></h2>)] },
  RetratoDaPauta: { grupo: 'listas', variacoes: [v('o retrato', () => <RetratoDaPauta nome="Show da Noite" />), v('no ar', () => <RetratoDaPauta nome="Festa na Praça" noAr />)] },
  Vagas: {
    grupo: 'comportamento',
    variacoes: [
      v('a vaga abre e fecha', VagasQueAbrem),
    ],
  },

  // ---------------------------------------------------------------- topo e cenas
  Marca: { grupo: 'topo', variacoes: [v('Marca', () => <Marca />), v('MarcaDoTopo', () => <MarcaDoTopo hoje={nada} />)] },
  CaminhosDoTopo: {
    grupo: 'topo',
    variacoes: [v('na Designer', () => <ComValor<'hoje' | 'producoes'> inicial="producoes">{(a, m) => <CaminhosDoTopo atual={a} hoje={() => m('hoje')} producoes={() => m('producoes')} pauta={nada} />}</ComValor>, { largo: true })],
  },

  // ---------------------------------------------------------------- o fogo e a IA
  Fogo: {
    grupo: 'fogo',
    variacoes: [
      v('baixa', () => <Fogo n={1} />),
      v('média', () => <Fogo n={2} />),
      v('alta', () => <Fogo n={3} />),
      v('com a troca (clique)', () => <ComValor<1 | 2 | 3> inicial={1}>{(n, m) => <button type="button" className="botao-texto" onClick={() => m(((n % 3) + 1) as 1 | 2 | 3)}><FogoComTroca n={n} /></button>}</ComValor>),
    ],
  },
  IconeDaIa: { grupo: 'fogo', variacoes: [v('sem IA', () => <IconeDaIa n={0} />), v('nível 1', () => <IconeDaIa n={1} />), v('nível 2', () => <IconeDaIa n={2} />), v('nível 3', () => <IconeDaIa n={3} />), v('nível 4', () => <IconeDaIa n={4} />)] },

  // ---------------------------------------------------------------- sem vitrine ainda: peças que leem o servidor ou o editor
  CardAberto: { grupo: 'card', sem: SERVIDOR('a Produção do card clicado (e cresce dele)') },
  ProducaoAberta: { grupo: 'card', sem: SERVIDOR('a Produção (o card aberto universal)') },
  FilmeDoCard: { grupo: 'card', sem: SERVIDOR('os filmes do cadastro') },
  CardResumido: { grupo: 'card', sem: SERVIDOR('o roteiro e a Produção do card da agenda') },
  ArtesForaDoCard: { grupo: 'card', sem: 'Compara as artes do texto com as do card aberto: só faz sentido com os dois de verdade.' },
  ArtesEmDuvida: { grupo: 'card', sem: 'Compara as artes do texto com as do card aberto: só faz sentido com os dois de verdade.' },
  GruposDasProducoes: { grupo: 'listas', sem: SERVIDOR('as Produções de todas as praças (o quadro inteiro)') },
  BlocoRecolhido: { grupo: 'listas', sem: PRIVADA('das Produções') },
  PosicaoDoDia: { grupo: 'listas', variacoes: [v('com claquete, info e aviso; e sem editor', () => <PosicoesDaVitrine />, { largo: true })] },
  GrupoDaColuna: { grupo: 'listas', sem: SERVIDOR('a pauta e as Produções do dia (os quatro grupos e o arrastar para os turnos)') },
  ClaquetesDasProducoes: { grupo: 'listas', sem: SERVIDOR('a pauta e as Produções do dia (o arrastar entre as colunas)') },
  VersoesDaClaquete: { grupo: 'card', sem: SERVIDOR('as versões da chamada e a marca de cada uma') },
  ProtecaoDaTela: { grupo: 'avisos', sem: 'Só aparece quando uma tela cai: provocar a queda na vitrine derrubaria a peça vizinha.' },
  EsperaDaTela: { grupo: 'avisos', sem: 'Só aparece no instante em que o módulo de uma tela sob demanda chega: é a página vazia com a barra do topo.' },
  FolhaComDiferencas: { grupo: 'card', sem: 'Precisa de dois textos de roteiro e do editor de texto aberto.' },
  VersaoAberta: { grupo: 'card', sem: 'Precisa de uma versão guardada do roteiro e do editor de texto aberto.' },
  CaminhosDaArte: {
    grupo: 'card',
    variacoes: [
      v('o output e o projeto da arte', () => <CaminhosDaArte caminhos={{ saida: { win: '\\\\servidor-ficticio\\PROMO\\OUTPUT\\VEM PRO SHOW', mac: '/Volumes/PROMO/OUTPUT/VEM PRO SHOW' }, projeto: { win: '\\\\servidor-ficticio\\PROMO\\PROJETOS\\VEM PRO SHOW\\VEM PRO SHOW 1-12.aep', mac: '/Volumes/PROMO/PROJETOS/VEM PRO SHOW/VEM PRO SHOW 1-12.aep' } }} titulo="SP" />, { largo: true }),
    ],
  },
  CaminhosDoCard: {
    grupo: 'card',
    variacoes: [
      v('as pastas da atração', () => <CaminhosDoCard praca="SP" atracao="Vem pro Show" claquete="VEM PRO SHOW 1/12" pastas={{ saida: '\\\\servidor-ficticio\\PROMO\\OUTPUT\\VEM PRO SHOW', projeto: '\\\\servidor-ficticio\\PROMO\\PROJETOS\\VEM PRO SHOW' }} raizes={{ saida: '\\\\servidor-ficticio\\PROMO\\OUTPUT', projeto: '\\\\servidor-ficticio\\PROMO\\PROJETOS' }} />, { largo: true }),
      v('sem atração: os caminhos vazios', () => <CaminhosDoCard praca="SP" atracao="" claquete="VINHETA 1/12" pastas={null} raizes={{ saida: '\\\\servidor-ficticio\\PROMO\\OUTPUT', projeto: '\\\\servidor-ficticio\\PROMO\\PROJETOS' }} />, { largo: true }),
    ],
  },
  CaminhosDaAtracao: {
    grupo: 'configuracao',
    variacoes: [
      v('quem muda as duas pastas', () => <CaminhosDaAtracao {...CAMINHOS_DA_FICHA} editar={{ saida: { valor: CAMINHOS_DA_FICHA.pastas.saida, gravar: nada, referencias: CAMINHOS_DA_FICHA.conhecidos }, projeto: { valor: CAMINHOS_DA_FICHA.pastas.projeto, gravar: nada, referencias: CAMINHOS_DA_FICHA.conhecidos } }} mudarSubpastas={nada} />, { largo: true }),
      v('sem caminho no cadastro: só o Projeto se muda', () => <CaminhosDaAtracao {...CAMINHOS_DA_FICHA} pastas={{ saida: '', projeto: '' }} editar={{ projeto: { valor: '', gravar: nada, referencias: CAMINHOS_DA_FICHA.conhecidos } }} />, { largo: true }),
    ],
  },
  CaminhosDoFilme: {
    grupo: 'card',
    variacoes: [
      v('os dois automáticos', () => <CaminhosDoFilme caminhos={{ projeto: { caminho: '\\\\servidor-ficticio\\FILMES\\_E_\\O EXEMPLO (2024)', aMao: null }, saida: { caminho: '\\\\servidor-ficticio\\SAIDA\\_E_\\O EXEMPLO (2024)', aMao: null } }} mudar={nada} />),
      v('o Projeto à mão (o lápis abre o "voltar ao automático")', () => <CaminhosDoFilme caminhos={{ projeto: { caminho: '\\\\servidor-ficticio\\FILMES\\PASTA ANTIGA', aMao: '\\\\servidor-ficticio\\FILMES\\PASTA ANTIGA' }, saida: { caminho: '\\\\servidor-ficticio\\SAIDA\\_E_\\O EXEMPLO (2024)', aMao: null } }} mudar={nada} />),
      v('a pasta mantida do título antigo (o asterisco, com o porquê na Dica)', () => <CaminhosDoFilme caminhos={{ projeto: { caminho: '\\\\servidor-ficticio\\FILMES\\_E_\\O EXEMPLO ANTIGO (2024)', aMao: '\\\\servidor-ficticio\\FILMES\\_E_\\O EXEMPLO ANTIGO (2024)', tituloAntigo: 'O Exemplo Antigo (2024)' }, saida: { caminho: '\\\\servidor-ficticio\\SAIDA\\_E_\\O EXEMPLO ANTIGO (2024)', aMao: '\\\\servidor-ficticio\\SAIDA\\_E_\\O EXEMPLO ANTIGO (2024)', tituloAntigo: 'O Exemplo Antigo (2024)' } }} mudar={nada} />),
      v('sem a regra e sem caminho', () => <CaminhosDoFilme caminhos={{ projeto: { caminho: '', aMao: null }, saida: { caminho: '', aMao: null } }} />),
    ],
  },
  SubpastasEditaveis: { grupo: 'card', dentro: 'CaminhosDaAtracao' },
  BasesDaEdicao: { grupo: 'card', sem: SERVIDOR('as bases da edição da praça') },
  SeletorDoOriginal: { grupo: 'card', sem: 'Precisa do arquivo original do roteiro (o .docx ou o .pdf).' },
  BlocosDaDecupagem: { grupo: 'card', sem: 'Precisa do editor com o texto do roteiro (os blocos se leem dos trechos dele).' },
  CartaoDaDecupagem: {
    grupo: 'card',
    variacoes: [
      v('na lateral da escrita: os TCs do texto', () => <DecupagemNaLateralDeExemplo lida={TCS_DE_EXEMPLO} />, { largo: true }),
      v('na vista da edição: com a origem', () => <DecupagemNaLateralDeExemplo lida={TCS_DE_EXEMPLO} origem={ORIGEM_DE_EXEMPLO} />, { largo: true }),
      v('sem TC no texto', () => <DecupagemNaLateralDeExemplo lida={SEM_TC} />, { largo: true }),
    ],
  },
  TituloDoCard: { grupo: 'card', sem: SERVIDOR('o apelido da claquete (e grava o novo)') },
  SeloDaVersao: {
    grupo: 'card',
    variacoes: [
      v('no nome (o nome dizia V2)', () => <NomeDaClaquete nome="FESTA FICTICIA 2027 V2" />),
      v('a letra e a versão guardadas', () => <NomeDaClaquete nome="FESTA FICTICIA 2027" marca="B V2" />),
      v('no título do card', () => (
        <h2 className="cu-titulo-h">
          <span className="cu-titulo">
            FESTA FICTICIA 2027
            <SeloDaVersao marca="V2" noTitulo />
          </span>
        </h2>
      )),
    ],
  },
  CapaDoFilme: { grupo: 'card', sem: SERVIDOR('o pôster do banco de filmes') },
  GradeDoBanco: {
    grupo: 'card',
    nota: 'A grade do banco de filmes e do banco de atrações da Fila (#510): os grupos que recolhem (#514: lembrados por pessoa, com `lembrar`) e a capa (a `CapaDoBanco`: a imagem em cover centralizado, ou a `CapaReserva`). A proporção é uma opção (#514): quadrada para as atrações, a de pôster para os filmes.',
    variacoes: [
      v('as atrações por categoria (quadradas)', () => (
        <div style={{ width: 'min(600px, 100%)' }}>
        <GradeDoBanco
          dado="categoria"
          proporcao="quadrada"
          grupos={[
            { chave: 'novela', nome: 'Novela', itens: [{ id: 'a1', nome: 'Flor de Sal', keys: 'FLOR · FDS', imagem: IMAGEM_DE_EXEMPLO }, { id: 'a2', nome: 'Vento Norte', keys: 'VENTO', imagem: undefined }] },
            { chave: 'sem', nome: 'sem categoria', itens: [{ id: 'a3', nome: 'Os Delírios de Uma Atração com o Nome Bem Comprido', keys: '', imagem: undefined }] },
          ]}
          idDoGrupo={(c) => `vitrine-${c}`}
          chave={(x) => x.id}
          contar={(n) => (n === 1 ? '1 atração' : `${n} atrações`)}
          item={(x) => <ItemDoBanco capa={<CapaDoBanco imagem={x.imagem} icone="atracao" />} nome={x.nome} linha={x.keys} rotulo={x.nome} abrir={() => {}} />}
        />
        </div>
      ), { largo: true }),
      v('os filmes por pasta (pôster)', () => (
        <div style={{ width: 'min(600px, 100%)' }}>
        <GradeDoBanco
          dado="pasta"
          grupos={[{ chave: 'f', nome: 'F', itens: [{ id: 'f1', nome: 'O Filme de Exemplo', ano: '1999' }, { id: 'f2', nome: 'Outro Filme', ano: '2004' }] }]}
          idDoGrupo={(c) => `vitrine-${c}`}
          chave={(x) => x.id}
          contar={(n) => (n === 1 ? '1 filme' : `${n} filmes`)}
          item={(x) => <ItemDoBanco capa={<CapaReserva icone="filme" />} nome={x.nome} linha={x.ano} rotulo={x.nome} abrir={() => {}} />}
        />
        </div>
      ), { largo: true }),
    ],
  },
  BancoDeAtracoes: { grupo: 'listas', sem: SERVIDOR('as atrações do cadastro (e abre a ficha delas)') },
  ImagemDaAtracao: {
    grupo: 'card',
    nota: 'A imagem própria da atração na ficha (#514), guardada no PROMeiro: a capa quadrada; quem muda a atração clica e abre a área para colar, soltar ou escolher (trocar e tirar com o desfazer, que pede o servidor).',
    variacoes: [
      v('com a imagem, quem muda', () => <ImagemDaAtracao id="recVitrine1" nome="Flor de Sal" imagem={IMAGEM_DE_EXEMPLO} podeMudar mudou={() => {}} oferecer={() => {}} avisar={() => {}} />),
      v('sem imagem, só consulta', () => <ImagemDaAtracao id="recVitrine2" nome="Vento Norte" podeMudar={false} mudou={() => {}} oferecer={() => {}} avisar={() => {}} />),
    ],
  },
  PedidoAvulso: { grupo: 'card', sem: 'Cria a Produção de verdade ao enviar: fica para a vitrine com o servidor de mentira.' },
  ListaDeAlteracoes: {
    grupo: 'card',
    variacoes: [
      // #565: cada alteração numa linha só (o texto, o balão da nota, o fogo e a IA), o texto longo quebrando na caixa.
      // #605: o texto na caixa em que foi escrito, editado no item; a feita com o fogo e a IA na cor do nível
      v('as alterações', () => (
        <ListaDeAlteracoes
          alteracoes={[
            { nome: 'ALTERAÇÃO: sorteio dia 13', itens: [], feita: false, fogo: 1 },
            { nome: 'ALTERAÇÃO: Trocar o selo para A12 e o horário da chamada no fim da arte de domingo', itens: [], feita: false, fogo: 2, ia: 1 },
            { nome: 'ALTERAÇÃO: trocar o selo', itens: [], feita: true, fogo: 3, ia: 2 },
          ]}
          antes={2}
          desde={new Map()}
          fogo
          notas={{}}
          marcar={nada}
          renomear={nada}
          subirFogo={nada}
          subirIa={nada}
          incluir={nada}
          avisar={nada}
        />
      )),
      // #605: quem edita chamadas edita só a alteração que incluiu (o selo); o sorteio, de outra pessoa, fica parado
      v('quem edita chamadas', () => (
        <ListaDeAlteracoes
          alteracoes={[
            { nome: 'ALTERAÇÃO: sorteio dia 13', itens: [], feita: false, fogo: 1 },
            { nome: 'ALTERAÇÃO: Trocar o selo para A12', itens: [], feita: false, fogo: 1, incluidaPorVoce: true },
          ]}
          antes={2}
          desde={new Map()}
          fogo={false}
          notas={{}}
          renomear={nada}
          podeEditar={(a) => !!a.incluidaPorVoce}
          incluir={nada}
          avisar={nada}
        />
      )),
    ],
  },
  InformacoesDaRevisao: { grupo: 'card', sem: SERVIDOR('a Produção do roteiro em revisão') },
  BalaoDaNota: {
    grupo: 'baloes',
    variacoes: [
      v('a nota e o responder', () => <BalaoDaNota notas={[NOTA_DE_EXEMPLO]} escrever={async () => {}} fechar={nada} avisar={nada} />),
      v('sem nota, para quem só lê', () => <BalaoDaNota notas={[]} fechar={nada} avisar={nada} />),
    ],
  },
  useConversa: { grupo: 'card', sem: SERVIDOR('a conversa do card (e ouve ao vivo)') },
  IlhaDividida: { grupo: 'listas', sem: SERVIDOR('a escala da pauta do dia') },
  ReaparicaoDaClaquete: { grupo: 'listas', sem: SERVIDOR('as reaparições da claquete na pauta') },
  SanfonaDaSemana: { grupo: 'listas', sem: SERVIDOR('a semana da agenda (os cards de cada dia)') },
  DiaAbertoDaAgenda: { grupo: 'listas', sem: SERVIDOR('a semana da agenda (os cards de cada dia)') },
  NomeNaAgenda: { grupo: 'listas', sem: SERVIDOR('o nome do card da agenda, na largura da coluna') },
  GanttDaCampanha: { grupo: 'listas', sem: SERVIDOR('as peças da campanha') },
  MinimapaComJanela: { grupo: 'listas', sem: 'Mede a tela que ele resume (a rolagem e a janela): só existe ao lado de uma tela comprida.' },
  MinimapaDoRoteiro: { grupo: 'listas', sem: 'Resume o roteiro aberto no editor de texto.' },
  LinhaCurta: { grupo: 'listas', sem: PRIVADA('do Hoje') },
  ResumoNoHoje: { grupo: 'listas', sem: PRIVADA('do Hoje') },
  PessoaNaEquipe: { grupo: 'listas', sem: PRIVADA('do Hoje') },
  EscalaDaEquipeAberta: { grupo: 'listas', sem: SERVIDOR('a escala da pessoa e das equipes') },
  ItemDoRoteiro: { grupo: 'listas', sem: PRIVADA('do Hoje') },
  FaixaDaAprovacao: { grupo: 'card', sem: SERVIDOR('a aprovação do roteiro (e grava a decisão)') },
  AvisoNoHoje: { grupo: 'avisos', sem: SERVIDOR('os avisos da pessoa (e tira com o desfazer)') },
  AnexosDoCard: { grupo: 'card', sem: SERVIDOR('os anexos do card (e guarda o que chega)') },
  ArquivosDoComentario: {
    grupo: 'card',
    variacoes: [
      v('uma imagem', () => (
        <div style={{ width: 300 }}>
          <ArquivosDoComentario arquivos={[{ id: 'v1', nome: 'referencia.png', mime: 'image/png', tamanho: 48_000, caminho: IMAGEM_DE_EXEMPLO }]} />
        </div>
      )),
      v('várias', () => (
        <div style={{ width: 300 }}>
          <ArquivosDoComentario
            arquivos={['a', 'b', 'c'].map((x) => ({ id: `v${x}`, nome: `print-${x}.png`, mime: 'image/png', tamanho: 48_000, caminho: IMAGEM_DE_EXEMPLO }))}
          />
        </div>
      )),
      v('um PDF de nome longo e uma mensagem de voz', () => (
        <div style={{ width: 300 }}>
          <ArquivosDoComentario
            arquivos={[
              { id: 'vp', nome: 'roteiro-da-chamada-especial-de-fim-de-ano-versao-final-revisada.pdf', mime: 'application/pdf', tamanho: 1_250_000, caminho: '#' },
              { id: 'va', nome: 'voz-08-12-14h05.m4a', mime: 'audio/mp4', tamanho: 42_000, caminho: SOM_DE_EXEMPLO, duracao: 3_000 },
            ]}
          />
        </div>
      )),
      v('a mensagem de voz com a transcrição (#531), e outra com ela a caminho', () => (
        <div style={{ width: 300, display: 'grid', gap: 12 }}>
          <ArquivosDoComentario
            arquivos={[{ id: 'vt', nome: 'voz-08-12-14h05.m4a', mime: 'audio/mp4', tamanho: 42_000, caminho: SOM_DE_EXEMPLO, duracao: 3_000, transcricao: 'Oi Edu, preciso que você confira o chroma da abertura e me diga se o selo ficou no lugar certo.' }]}
          />
          <ArquivosDoComentario arquivos={[{ id: 'vc', nome: 'voz-08-12-14h06.m4a', mime: 'audio/mp4', tamanho: 42_000, caminho: SOM_DE_EXEMPLO, duracao: 3_000, transcrevendo: true }]} />
        </div>
      )),
      v('com o pôr no card (#530): a imagem já no card, o PDF e a voz para pôr', () => (
        <div style={{ width: 300 }}>
          <ArquivosDoComentario
            arquivos={[
              { id: 'vn', nome: 'referencia.png', mime: 'image/png', tamanho: 48_000, caminho: IMAGEM_DE_EXEMPLO },
              { id: 'vq', nome: 'regulamento-da-promocao.pdf', mime: 'application/pdf', tamanho: 830_000, caminho: '#' },
              { id: 'vv', nome: 'voz-08-12-14h05.m4a', mime: 'audio/mp4', tamanho: 42_000, caminho: SOM_DE_EXEMPLO, duracao: 3_000 },
            ]}
            noCard={{ postos: new Map([['vn', {}]]), por: () => {} }}
          />
        </div>
      )),
    ],
  },
  ImagemEmTelaCheia: { grupo: 'card', variacoes: [v('a segunda de três', () => <TelaCheiaNaCaixa />, { largo: true })] },
  PlayerDeVoz: {
    grupo: 'card',
    variacoes: [
      v('a mensagem de voz (toca o som de exemplo)', () => (
        <div style={{ width: 300 }}>
          <PlayerDeVoz src={SOM_DE_EXEMPLO} duracao={3_000} nome="voz-08-12-14h05.m4a" />
        </div>
      )),
      v('o áudio do clipe, sem a duração gravada', () => (
        <div style={{ width: 300 }}>
          <PlayerDeVoz src={SOM_DE_EXEMPLO} nome="trilha.wav" />
        </div>
      )),
    ],
  },
  GravadorDeVoz: {
    grupo: 'card',
    variacoes: [
      v('gravando, com o microfone que vira o parar', () => (
        <div style={{ width: 320 }}>
          <GravadorDeVoz estado="gravando" tempo={42_000} />
          <BotaoDoGravador estado="gravando" alternar={() => {}} />
        </div>
      )),
      v('parado: só o microfone', () => <BotaoDoGravador estado="parado" alternar={() => {}} />),
      v('o microfone negado', () => (
        <div style={{ width: 320 }}>
          <GravadorDeVoz estado="parado" tempo={0} aviso="Sem acesso ao microfone: libere o microfone para o PROMeiro nas permissões do navegador e toque de novo." fecharAviso={() => {}} />
        </div>
      )),
    ],
  },
  ArquivosParaMandar: {
    grupo: 'card',
    variacoes: [
      v('uma pronta, uma subindo', () => (
        <ArquivosParaMandar
          lista={[
            { chave: '1', nome: 'referencia.png', tamanho: 48_000, previa: IMAGEM_DE_EXEMPLO, arquivo: { id: 'v1', nome: 'referencia.png', mime: 'image/png', tamanho: 48_000, caminho: IMAGEM_DE_EXEMPLO } },
            { chave: '2', nome: 'colada-08-12-14h05.png', tamanho: 52_000, previa: IMAGEM_DE_EXEMPLO },
          ]}
          tirar={() => {}}
        />
      )),
      v('a mensagem de voz, para ouvir antes de mandar', () => (
        <div style={{ width: 320 }}>
          <ArquivosParaMandar
            lista={[
              {
                chave: '4',
                nome: 'voz-08-12-14h05.m4a',
                tamanho: 42_000,
                previa: SOM_DE_EXEMPLO,
                duracao: 3_000,
                arquivo: { id: 'v4', nome: 'voz-08-12-14h05.m4a', mime: 'audio/mp4', tamanho: 42_000, caminho: SOM_DE_EXEMPLO, duracao: 3_000 },
              },
            ]}
            tirar={() => {}}
          />
        </div>
      )),
      v('um PDF de nome longo', () => (
        <div style={{ width: 320 }}>
          <ArquivosParaMandar
            lista={[
              {
                chave: '3',
                nome: 'roteiro-da-chamada-especial-de-fim-de-ano-versao-final.pdf',
                tamanho: 1_250_000,
                previa: '',
                arquivo: { id: 'v3', nome: 'roteiro-da-chamada-especial-de-fim-de-ano-versao-final.pdf', mime: 'application/pdf', tamanho: 1_250_000, caminho: '#' },
              },
            ]}
            tirar={() => {}}
          />
        </div>
      )),
    ],
  },
  TextoDoRoteiroNoCard: { grupo: 'card', sem: 'Precisa do roteiro ligado ao card e do editor de texto.' },
  DescricaoDoCard: {
    grupo: 'card',
    variacoes: [
      v('quem escreve', () => <DescricaoDoCard valor={DESCRICAO_DE_EXEMPLO} salvar={nada} />, { largo: true }),
      v('quem só lê', () => <DescricaoDoCard valor={DESCRICAO_DE_EXEMPLO} />, { largo: true }),
    ],
  },
  ColunaDaConfiguracao: { grupo: 'configuracao', sem: 'É a coluna da tela da Configuração inteira, com as páginas que a pessoa vê.' },
  CabecaDaPagina: { grupo: 'configuracao', sem: SERVIDOR('o resumo da página da Configuração') },
  AbaDasPessoas: { grupo: 'configuracao', sem: SERVIDOR('as pessoas e os papéis') },
  FormDaIlha: { grupo: 'configuracao', sem: SERVIDOR('as ilhas da edição') },
  PaginaDasAtracoes: { grupo: 'configuracao', sem: SERVIDOR('as atrações do cadastro') },
  SecaoDaEscalaDaArte: { grupo: 'configuracao', sem: SERVIDOR('a escala da arte') },
  SemanaDaEscala: { grupo: 'configuracao', sem: SERVIDOR('a escala da semana (as células de cada pessoa)') },
  ListaDosTurnos: { grupo: 'configuracao', sem: SERVIDOR('os turnos') },
  PopoverMarca: { grupo: 'baloes', sem: 'Abre sobre a marca de uma arte no editor de texto do roteiro.' },
  Atalhos: {
    grupo: 'topo',
    nota: 'O "?" fica preso no canto da tela; aqui, o cartão que ele abre.',
    variacoes: [
      v('o Hoje, com o tour', () => (
        <TourDestaTela.Provider value={nada}>
          <CartaoDosAtalhos tela="hoje" fechar={nada} />
        </TourDestaTela.Provider>
      )),
      v('a Fila, sem o tour', () => <CartaoDosAtalhos tela="fila" fechar={nada} />),
    ],
  },
  TituloDaPagina: { grupo: 'topo', variacoes: [v('o título', () => <TituloDaPagina>Campanhas</TituloDaPagina>), v('longo', () => <TituloDaPagina>Lançamento da novela das nove em todas as praças</TituloDaPagina>)] },
  QuadroDoTour: { grupo: 'topo', sem: 'Mede o elemento da tela que o passo do tour circula.' },
  TourDaTela: { grupo: 'topo', sem: 'Anda pelos passos do tour sobre os elementos de uma tela de verdade.' },
  Enfeites: { grupo: 'topo', sem: 'Depende da data (os enfeites do fim de ano) e cobre a tela inteira.' },
  BarraDoPolegar: { grupo: 'campos', sem: 'Mora no pé da folha de escrita do celular, presa ao editor de texto.' },
  'useSeletorDeArquivos': { grupo: 'avisos', sem: 'O gancho abre o seletor de arquivos; o AvisoDeSoltar cobre a tela inteira enquanto se arrasta um arquivo.' },

  // ---------------------------------------------------------------- comportamentos: ganchos e funções
  useCabecaDoCard: { grupo: 'comportamento', sem: GANCHO },
  useTrocaDoRoteiro: { grupo: 'comportamento', sem: GANCHO },
  useDeslize: { grupo: 'comportamento', sem: MOVIMENTO },
  CASCATA_MS: { grupo: 'comportamento', sem: MOVIMENTO },
  useSaida: { grupo: 'comportamento', sem: MOVIMENTO },
  bateNoCard: { grupo: 'comportamento', sem: FUNCAO },
  useAoMudar: { grupo: 'comportamento', sem: GANCHO },
  periodoPorExtenso: { grupo: 'comportamento', sem: FUNCAO },
  dataPorExtenso: { grupo: 'comportamento', sem: FUNCAO },
  useFiltroDasPrioridades: { grupo: 'comportamento', sem: GANCHO },
  useContagem: { grupo: 'comportamento', sem: MOVIMENTO },
  useTrocaDeSemana: { grupo: 'comportamento', sem: MOVIMENTO },
  useSemanaPedida: { grupo: 'comportamento', sem: MOVIMENTO },
  LugarGuardado: { grupo: 'comportamento', sem: 'É só o lugar de um bloco, sem desenho próprio: vale em toda tela com a semana.' },
  ParadoNaTroca: { grupo: 'comportamento', variacoes: [v('o dia na tela', () => recadoDoDia(false)), v('esperando o dia pedido', () => recadoDoDia(true))] },
  useGestoDaSemana: { grupo: 'comportamento', sem: GANCHO },
  useColunaQueCabe: { grupo: 'comportamento', sem: GANCHO },
  useFolhasA4: { grupo: 'comportamento', sem: 'Desenha as folhas A4 atrás do editor de texto aberto: só existe com ele.' },
  useEtapaDoCard: { grupo: 'comportamento', sem: GANCHO },
  EtiquetasQueCabem: { grupo: 'comportamento', sem: 'Ajusta as etiquetas dos cursores no editor de texto compartilhado: só existe com ele.' },
  useDesfazerAdiado: { grupo: 'comportamento', sem: GANCHO },
  useDescarteDosRoteiros: { grupo: 'comportamento', sem: GANCHO },
  useComecoDeFora: { grupo: 'comportamento', sem: GANCHO },
  useTopoQueVolta: { grupo: 'comportamento', sem: MOVIMENTO },
  trocarComTransicao: { grupo: 'comportamento', sem: MOVIMENTO },
  origemDaLeitura: { grupo: 'comportamento', sem: FUNCAO },
  useTecladoNaTela: { grupo: 'comportamento', sem: GANCHO },
};
