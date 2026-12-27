import { useRef, useState, type ReactNode } from 'react';
import type { AnexoDoCard, CardDaCampanha, Cadastros, CadastroDasIlhas, PessoaComPapel, PessoasDaConfiguracao } from '../../dados/armazenamento';
import type { AprovacaoDoRoteiro } from '../../modelo/aprovacao';
import type { FilmeDaAgenda } from '../../modelo/agendaDeFilmes';
import type { BlocoDaPraca, CardDaProducao } from '../../modelo/producoesPorPraca';
import type { GrupoDasProducoes } from '../../modelo/visoesDasProducoes';
import type { AvisoDoHoje } from '../../modelo/avisosDoHoje';
import type { PessoaDaEquipe, RoteiroNoHoje } from '../../modelo/hoje';
import type { LinhaDaPauta } from '../../modelo/pauta';
import { paginasQueVe, type IdDaPagina } from '../../modelo/paginasDaConfiguracao';
import { PAPEIS_INICIAIS, permissoesDoPapel } from '../../modelo/papeis';
import { CapaDoFilme } from '../AgendaDeFilmes';
import { DiaAbertoDaAgenda } from '../AgendaNaSanfona';
import { AnexosDoCard } from '../AnexosDoCard';
import { FaixaDaAprovacao } from '../AprovacaoDoRoteiro';
import { PaginaDasAtracoes, type EstadoDasAtracoes } from '../AtracoesDaConfiguracao';
import { BasesDaEdicao } from '../CaminhosDaArte';
import { ColunaDaConfiguracao, type ResumoDaPagina } from '../ColunaDaConfiguracao';
import { ClaquetesDasProducoes } from '../ColunaDaPauta';
import { FolhaComDiferencas } from '../Comparar';
import { FilmeDoCard } from '../FilmeDoCard';
import { GanttDaCampanha } from '../GanttDaCampanha';
import { GruposDasProducoes } from '../GruposDasProducoes';
import { AvisoNoHoje, ItemDoRoteiro, LinhaCurta, PessoaNaEquipe, ResumoNoHoje } from '../Hoje';
import { FormDaIlha } from '../IlhasNosCadastros';
import { InformacoesDaRevisao } from '../InformacoesDaRevisao';
import { Icone } from '../icones';
import { MinimapaComJanela } from '../Minimapa';
import { AbaDasPessoas } from '../PessoasDaConfiguracao';
import { CabecaDaPagina } from '../pecasDaConfiguracao';
import { IlhaDividida, ReaparicaoDaClaquete, ReaparicoesDaPauta } from '../pecasDaPauta';
import { ArtesEmDuvida, ArtesForaDoCard, TituloDoCard } from '../pecasDoCard';
import { BlocoRecolhido, BotaoDoTamanho, CardDaTela, SecaoEmAprovacao } from '../Producoes';
import { ProtecaoDaTela } from '../ProtecaoDaTela';
import { AvisoDeQueRecomecou } from '../RecomecarADemo';
import { SanfonaDaSemana } from '../SanfonaDaSemana';
import { SemanaDaEscala, type LinhaDaSemana } from '../SemanaDaEscala';
import { TextoDoRoteiroNoCard } from '../TextoDoCard';
import { ListaDosTurnos } from '../TurnosDaConfiguracao';
import { VersoesDaClaquete } from '../VersoesDaClaquete';
import { SeletorDoOriginal } from '../VisorOriginal';
import { QuadroDoTour } from '../../tour/QuadroDoTour';
import { ANA, BETO, CLARA, HOJE, POSTER, card, nada } from './dadosFicticios';
import type { NaVitrine, Variacao } from './pecasDaVitrine';

/* As peças que recebem tudo por propriedade (#642): mesmo as que na tela são alimentadas pelo servidor, aqui entram com
   dados fictícios. O que sobra "sem vitrine ainda" lê o servidor, precisa do editor aberto ou mede a tela de verdade. */

const v = (nome: string, Peca: () => ReactNode, extra: Partial<Variacao> = {}): Variacao => ({ nome, Peca, ...extra });
const largo = { largo: true } as const;
const parada = { largo: true, inerte: true } as const;
const agora = Date.parse('2026-12-04T15:00:00-03:00');
const DIAS = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', HOJE, '2026-12-05', '2026-12-06'];

function Estado<T>({ inicial, children }: { inicial: T; children: (v: T, mudar: (v: T) => void) => ReactNode }) {
  const [valor, mudar] = useState(inicial);
  return <>{children(valor, mudar)}</>;
}

// ------------------------------------------------------------------ o card e a pauta
const FILME: FilmeDaAgenda = { id: 'f1', titulo: 'O Farol do Norte', ano: 2023, pasta: 'F', projeto: { win: '', mac: '' }, output: { win: '', mac: '' }, poster: POSTER, exibicoes: [] } as FilmeDaAgenda;
const FORA = { jaExistem: [{ texto: 'SELO DE NATAL', deOnde: 'acervo' as const, origem: { claquete: 'Show da Noite 28/11 SP', entregue: '2026-11-27' } }, { texto: 'TARJA', deOnde: 'marcada' as const }], naoProduzir: ['CARTELA'], noTexto: 4, aProduzir: 1 };
const LINHA = (id: string) => ({ id }) as LinhaDaPauta;
const REAPARICOES = new Map([
  ['editada', { tipo: 'editada' as const }],
  ['voltou', { tipo: 'voltou' as const, dia: '2026-12-09', editor: 'Clara Modelo' }],
]);
const CLAQUETES = [
  { claquete: 'Show da Noite 05/12 SP', chave: 'a', pracas: ['SP'], etapa: 'produzindo', noTrello: true, producoes: ['p1'] },
  { claquete: 'Festa na Praça 06/12 RJ', chave: 'b', pracas: ['RJ'], etapa: 'entrada', noTrello: false, producoes: ['p2'] },
];
const ARRASTE = { iniciar: () => nada, arrastado: null, sobre: '' };
const DOCUMENTO = { type: 'doc', content: [{ type: 'paragraph', attrs: { tipo: 'locucao', confirmado: true }, content: [{ type: 'text', text: 'NESTE SÁBADO, A FINAL DO CHURRASCO.' }] }] };
const ANEXOS: AnexoDoCard[] = [
  { id: 'a1', nome: 'referencia.pdf', mime: 'application/pdf', tamanho: 830_000, em: '2026-12-03T12:00:00Z', quem: BETO.nome, caminho: '#' },
  { id: 'a2', nome: 'regulamento-da-promocao-de-fim-de-ano.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', tamanho: 41_000, em: '2026-12-03T12:00:00Z', quem: ANA.nome, caminho: '#' },
];

// ------------------------------------------------------------------ as Produções e o Hoje
const CARDS: CardDaProducao[] = [card({ id: 'g1' }), card({ id: 'g2', etapa: 'entrada', designers: [], claquete: 'Festa na Praça 06/12 RJ', atracao: 'Festa na Praça', praca: 'RJ' })];
const GRUPOS_DO_KANBAN: GrupoDasProducoes[] = [
  { chave: 'ana', tipo: 'designer', nome: ANA.nome, designer: ANA.nome, secoes: [{ chave: 'produzindo', nome: 'Produzindo', cards: [CARDS[0]] }], entregues: [] },
  { chave: 'sem', tipo: 'sem-designer', nome: 'Sem designer', secoes: [{ chave: 'entrada', nome: 'Entrada', cards: [CARDS[1]] }], entregues: [] },
] as GrupoDasProducoes[];
const BLOCO: BlocoDaPraca = { praca: 'SP', nome: 'SP', colunas: { entrada: [CARDS[1]], produzindo: [CARDS[0]], entregue: [] } } as unknown as BlocoDaPraca;
const DO_BLOCO = { recolhido: true, alternar: nada, abrir: nada, levantado: false, arrastar: nada, cascata: 0, deslizam: new Set<string>(), ordenavel: true, vazio: false, diaRecolhido: () => false, alternarDia: nada, tamanhos: {} as never, girarTamanho: null, vaziasAbertas: false };
function GruposNaVitrine() {
  const caixa = useRef<HTMLDivElement>(null);
  return <GruposDasProducoes grupos={GRUPOS_DO_KANBAN} voce={ANA.nome} agora={agora} deslizam={new Set()} recolhidos={new Set()} alternar={nada} entreguesAbertos={new Set()} alternarEntregues={nada} caixa={caixa} card={(c, forma) => <CardDaTela key={c.id} c={c} hoje={HOJE} acoes={null} abrir={nada} forma={forma} />} />;
}
const ROTEIRO: RoteiroNoHoje = { id: 'r1', escrito: 'r1', claquete: 'Show da Noite 05/12 SP', titulo: 'Show da Noite', atracao: 'Show da Noite', praca: 'SP', estado: 'corrigir', quando: '2026-12-04T13:00:00-03:00' } as RoteiroNoHoje;
const PESSOA: PessoaDaEquipe = { nome: ANA.nome, email: ANA.email, voce: true, hoje: { trabalha: true, turno: 'Tarde', inicio: '14:00', fim: '23:00' }, carga: { andamento: 3, atrasadas: 1, produzindo: 2, entrada: 1 }, trabalho: { entrada: 1, produzindo: 2, atrasadas: 1, artes: { feitas: 2, total: 7 }, divididos: 1, com: [BETO.nome] } };
const AVISO: AvisoDoHoje = { id: 'mencao:1', tipo: 'mencao', quem: { nome: BETO.nome, email: BETO.email }, quando: '2026-12-04T09:58:00-03:00', texto: 'Confere a arte do Show da Noite?', n: 1, producao: 'g1', claquete: 'Show da Noite 05/12 SP' } as AvisoDoHoje;
const APROVACAO: AprovacaoDoRoteiro = { estado: 'em-aprovacao', desde: '2026-12-04T13:00:00Z', mandou: { nome: BETO.nome, email: BETO.email, em: '2026-12-04T13:00:00Z' }, ida: 'primeira', reprovou: null, aprovou: null, mudou: false };

// ------------------------------------------------------------------ a escala, a campanha e a Configuração
const celulas = (turno: string) => DIAS.map((dia, i) => ({ dia, estado: i > 4 ? ('livre' as const) : ('trabalha' as const), titulo: i > 4 ? '' : turno, sub: i > 4 ? '' : '14h–23h', marca: '', rotulo: `${dia}: ${turno}` }));
const LINHAS_DA_SEMANA: LinhaDaSemana[] = [
  { chave: 'ana', quem: ANA.nome, voce: true, celulas: celulas('Tarde') },
  { chave: 'beto', quem: BETO.nome, celulas: celulas('Manhã') },
];
const PECAS_DA_CAMPANHA: CardDaCampanha[] = [
  card({ id: 'c1', entradaEm: '2026-12-01T12:00:00Z' } as Partial<CardDaProducao>),
  card({ id: 'c2', claquete: 'Festa na Praça 06/12 RJ', praca: 'RJ', etapa: 'entrada', prazo: '2026-12-08T15:00:00-03:00', entradaEm: '2026-12-03T12:00:00Z' } as Partial<CardDaProducao>),
];
const RESUMO_DA_PAGINA: ResumoDaPagina = { n: 2, cor: 'tem', destaque: '2 pessoas esperando', partes: ['12 pessoas', '10 papéis'] };
const RESUMO_DAS_ATRACOES: ResumoDaPagina = { n: 0, cor: 'ok', destaque: '', partes: ['1 atração', '2 categorias'] };
const PAGINAS = paginasQueVe(permissoesDoPapel('admin', PAPEIS_INICIAIS), { trello: true, filmes: true, teams: true, demonstracao: false });
const RESUMOS = Object.fromEntries(PAGINAS.map((p) => [p.id, { n: 0, cor: 'ok', destaque: '', partes: [] }])) as unknown as Record<IdDaPagina, ResumoDaPagina>;
const CADASTROS = { ligado: true, atracoes: [{ id: 'at1', nome: 'Show da Noite', categoria: 'SHOWS', keys: [{ id: 'k1', key: 'SHOW' }], caminhos: {} }], redatores: [], editores: [], categorias: ['SHOWS', 'ESPORTES'], camposCaminho: [], formulas: {}, podeApagar: true, sugestoes: [] } as unknown as Cadastros;
const ATRACOES: EstadoDasAtracoes = { dados: CADASTROS, falha: '', sem: [], noAcervo: null, carregar: async () => {}, carregarSem: async () => {}, carregarTotais: async () => {}, setSem: nada };
const ILHAS: CadastroDasIlhas = { ilhas: [{ id: 'i1', tipo: 'Edição', numero: '1', nome: 'Ilha da janela' }], podeCadastrar: true, podeRemover: true };
const pessoa = (p: typeof ANA, papel: string, grupo: PessoaComPapel['grupo']): PessoaComPapel => ({ email: p.email, nome: p.nome, papel, pracas: ['SP'], ok: grupo !== 'esperando', okPor: '', dica: '', entrouEm: '2026-12-01T12:00:00Z', mestra: false, grupo });
const PESSOAS = { eu: ANA.email, papeis: PAPEIS_INICIAIS.map((p) => ({ ...p, permissoes: permissoesDoPapel(p.id, PAPEIS_INICIAIS), proprias: [], herdadas: [], pessoas: 1 })), pracas: ['SP', 'RJ'], pessoas: [pessoa(ANA, 'designer', 'comPapel'), pessoa(CLARA, '', 'esperando')], administradores: [], quemJaEntrou: [], novidades: [], ignoradas: [], verificadoEm: '2026-12-04T12:00:00Z' } as unknown as PessoasDaConfiguracao;

/** A largura toda da variação: no palco, que é flex, a peça que é uma página (ou mede quem a contém) encolhia a nada. */
function Inteira({ children }: { children: ReactNode }) {
  return <div className="vitrine-inteira">{children}</div>;
}

function QuadroDoTourNaVitrine() {
  const balao = useRef<HTMLDivElement>(null);
  return (
    <QuadroDoTour geo={{ buraco: { left: 24, top: 16, width: 140, height: 40 }, laco: '', balao: { x: 24, y: 76 }, seta: null }} visivel balao={balao} rotulo="Passo 1 do tour" etapa="1 de 4" texto="A lupa do topo acha o que está nesta tela.">
      <div className="tour-acoes">
        <button type="button" className="botao primario">Próximo</button>
      </div>
    </QuadroDoTour>
  );
}

function Cai(): ReactNode {
  throw new Error('a tela de exemplo caiu de propósito');
}

function MinimapaNaVitrine() {
  return (
    <MinimapaComJanela eixo="x" janela={{ ini: 0.2, fim: 0.55 }} irPara={nada} pegar={() => nada} rotulo="Onde a tela está" passo={0.05} passoGrande={0.2} className="gantt-mapa" classeDentro="gantt-mapa-dentro" classeJanela="gantt-mapa-janela">
      <span />
    </MinimapaComJanela>
  );
}

export const POR_PROPRIEDADE: Record<string, NaVitrine> = {
  CabecaDaPagina: { grupo: 'configuracao', variacoes: [v('com o resumo', () => <CabecaDaPagina titulo="Pessoas" quem="só administrador" resumo={RESUMO_DA_PAGINA} />, largo)] },
  ArtesForaDoCard: {
    grupo: 'card',
    variacoes: [
      v('o que já existe e o que não se produz', () => <ArtesForaDoCard fora={FORA} noCard={[{ nome: 'HOJE' }]} semArtes={false} />, largo),
      v('sem nenhuma arte no card', () => <ArtesForaDoCard fora={FORA} noCard={[]} semArtes />, largo),
    ],
  },
  ArtesEmDuvida: {
    grupo: 'card',
    variacoes: [
      v('quem pode apontar', () => <ArtesEmDuvida emDuvida={[{ texto: 'SELO NATALINO', antes: 'SELO DE NATAL', opcoes: ['SELO', 'TARJA'] }]} apontar={nada} />, largo),
      v('só o aviso', () => <ArtesEmDuvida emDuvida={[{ texto: 'SELO NATALINO', antes: '', opcoes: [] }]} />, largo),
    ],
  },
  CapaDoFilme: { grupo: 'card', variacoes: [v('com o pôster', () => <div className="vitrine-capa"><CapaDoFilme filme={FILME} grande /></div>), v('sem o pôster', () => <div className="vitrine-capa"><CapaDoFilme filme={{ ...FILME, poster: null }} grande /></div>)] },
  TituloDoCard: {
    grupo: 'card',
    variacoes: [
      v('quem pode dar apelido', () => <TituloDoCard claquete="Show da Noite 05/12 SP" apelido="" podeMudar versaoDoRoteiro="V2">Show da Noite 05/12 SP</TituloDoCard>, largo),
      v('com o apelido', () => <TituloDoCard claquete="Show da Noite 05/12 SP" apelido="Show: a final" podeMudar versaoDoRoteiro="">Show: a final</TituloDoCard>, largo),
    ],
  },
  SemanaDaEscala: { grupo: 'configuracao', variacoes: [v('a semana', () => <SemanaDaEscala inicio="2026-11-30" hoje={HOJE} irPara={nada} linhasDe={() => LINHAS_DA_SEMANA} rotulo="A escala da semana" titulo="Semana" vazio="ninguém na escala" />, parada)] },
  SeletorDoOriginal: { grupo: 'card', variacoes: [v('nas marcações', () => <Estado<'texto' | 'original'> inicial="texto">{(vista, mudar) => <SeletorDoOriginal vista={vista} mudar={mudar} nome="roteiro.docx" />}</Estado>)] },
  IlhaDividida: { grupo: 'listas', variacoes: [v('a ilha com mais de um', () => <IlhaDividida escala={{ dia: HOJE, editor: 'Clara Modelo', ilha: 'Ilha 2', turno: 'Tarde', horario: '14h–23h', divide: [{ editor: 'Edu Exemplo', horario: '18h–23h' }] }} />, largo)] },
  ReaparicaoDaClaquete: {
    grupo: 'listas',
    variacoes: [
      v('na linha e na ficha', () => (
        <ReaparicoesDaPauta.Provider value={REAPARICOES}>
          <ReaparicaoDaClaquete linha={LINHA('editada')} />
          <ReaparicaoDaClaquete linha={LINHA('voltou')} />
          <ReaparicaoDaClaquete linha={LINHA('voltou')} naFicha />
        </ReaparicoesDaPauta.Provider>
      ), largo),
    ],
  },
  DiaAbertoDaAgenda: { grupo: 'listas', nota: 'O dia sem card fica em branco: o "nenhum card" é só para o leitor de tela.', variacoes: [v('com um card', () => <Inteira><DiaAbertoDaAgenda chave="a" deslizam={new Set()} cards={[{ r: { id: 'x' } } as never]} card={() => <CardDaTela c={CARDS[0]} hoje={HOJE} acoes={null} abrir={nada} como="div" />} /></Inteira>, parada)] },
  SanfonaDaSemana: { grupo: 'listas', variacoes: [v('um dia aberto', () => <Inteira><Estado inicial={HOJE}>{(aberto, escolher) => <SanfonaDaSemana dias={DIAS} aberto={aberto} hoje={HOJE} escolher={escolher} conta={(dia) => ({ n: dia === HOJE ? 2 : 0, rotulo: 'claquetes' })} corpoAberto={() => <p>Show da Noite · Festa na Praça</p>} vazio="nada ainda" rotulo="Dias da semana" />}</Estado></Inteira>, largo)] },
  VersoesDaClaquete: { grupo: 'card', variacoes: [v('quem marca', () => <VersoesDaClaquete versoes={[{ letra: 'A', montada: true, arte: 'pronta' }, { letra: 'H', montada: false, arte: 'falta' }]} rotulos={{ A: 'hoje', H: 'nesta sex' }} estado="editando" faltam={['H']} producao="p1" dia={HOJE} claquete="Show da Noite 05/12 SP" nome="Show da Noite" podeMarcar />, parada)] },
  ClaquetesDasProducoes: { grupo: 'listas', variacoes: [v('as claquetes perto do dia', () => <ClaquetesDasProducoes claquetes={CLAQUETES as never} erro="" escolher={nada} destinos={[]} porEm={nada} arraste={ARRASTE} />, parada)] },
  GruposDasProducoes: { grupo: 'listas', variacoes: [v('por designer', () => <div className="vitrine-janela"><GruposNaVitrine /></div>, parada)] },
  BasesDaEdicao: { grupo: 'card', variacoes: [v('o caminho completo', () => <Inteira><BasesDaEdicao praca="SP" atracao="Show da Noite" claquete="Show da Noite 05/12 SP" categoria="SHOWS" /></Inteira>, largo), v('sem a atração', () => <Inteira><BasesDaEdicao praca="RJ" atracao="" claquete="Show da Noite 05/12 RJ" categoria="" /></Inteira>, largo)] },
  FolhaComDiferencas: {
    grupo: 'card',
    variacoes: [v('o que saiu e o que entrou', () => <FolhaComDiferencas rotulo="A versão de antes" anotacao="antes" pedacos={[{ tipo: 'igual', texto: 'NESTE SÁBADO, ', marcado: false }, { tipo: 'saiu', texto: 'A SEMIFINAL', marcado: true }, { tipo: 'entrou', texto: 'A FINAL', marcado: true }, { tipo: 'igual', texto: ' DO CHURRASCO.', marcado: false }] as never} />, largo)],
  },
  FaixaDaAprovacao: {
    grupo: 'card',
    variacoes: [
      v('para quem aprova', () => <Inteira><FaixaDaAprovacao aprovacao={APROVACAO} podeAprovar agir={async () => true} agindo={null} erro="" comentariosAbertos={2} /></Inteira>, parada),
      v('para corrigir', () => <Inteira><FaixaDaAprovacao aprovacao={{ ...APROVACAO, estado: 'para-corrigir', reprovou: { nome: CLARA.nome, email: CLARA.email, em: '2026-12-04T14:00:00Z', motivo: 'Trocar a data do letreiro.' } }} podeAprovar={false} agir={async () => true} agindo={null} erro="" comentariosAbertos={0} /></Inteira>, parada),
    ],
  },
  AnexosDoCard: { grupo: 'card', variacoes: [v('em lista', () => <Inteira><AnexosDoCard anexos={ANEXOS} subindo={[]} lista /></Inteira>, parada), v('em miniaturas, subindo um', () => <Inteira><AnexosDoCard anexos={ANEXOS} subindo={['foto-do-palco.jpg']} /></Inteira>, parada)] },
  ListaDosTurnos: { grupo: 'configuracao', variacoes: [v('quem muda', () => <Inteira><ListaDosTurnos turnos={[{ id: 'manha', nome: 'Manhã', horario: '8h às 14h' }, { id: 'tarde', nome: 'Tarde', horario: '14h às 23h' }] as never} podeMudar mudar={nada} /></Inteira>, parada)] },
  FormDaIlha: { grupo: 'configuracao', variacoes: [v('a ilha nova', () => <Inteira><FormDaIlha estado={{ dados: ILHAS, falha: '', form: { tipo: 'Edição', numero: '2', nome: '' }, setForm: nada, mudando: null, abrir: nada, salvar: async () => {}, salvando: false, remover: async () => {}, juntar: async () => {}, recem: '' }} desenho={<Icone nome="edicao" tam={18} />} /></Inteira>, parada)] },
  InformacoesDaRevisao: { grupo: 'card', variacoes: [v('o roteiro que chegou', () => <Inteira><InformacoesDaRevisao producao={{ lida: null, setLida: nada, semProducao: null, registrados: [], comServidor: false }} chegou="2026-12-04T12:00:00Z" /></Inteira>, parada)] },
  GanttDaCampanha: { grupo: 'listas', variacoes: [v('por semana', () => <Inteira><GanttDaCampanha pecas={PECAS_DA_CAMPANHA} hoje={HOJE} agora={agora} escolha={{ escala: 'semana', agrupamento: 'praca' } as never} escolher={nada} editoresDe={() => []} abrir={nada} combina={() => true} vazio="nenhuma peça" /></Inteira>, parada)] },
  ColunaDaConfiguracao: { grupo: 'configuracao', variacoes: [v('as páginas de quem administra', () => <ColunaDaConfiguracao paginas={PAGINAS} aberta={PAGINAS[0].id} resumos={RESUMOS} irPara={nada} celular={false} />, parada)] },
  FilmeDoCard: { grupo: 'card', variacoes: [v('com o filme', () => <FilmeDoCard filme={{ id: 'f1', titulo: 'O Farol do Norte' } as never} pode aberto={false} abrir={nada} fechar={nada} mudar={nada} />, parada), v('sem filme', () => <FilmeDoCard filme={null} pode aberto={false} abrir={nada} fechar={nada} mudar={nada} />, parada)] },
  AvisoDeQueRecomecou: { grupo: 'avisos', variacoes: [v('o aviso (na tela, cobre tudo)', () => <div className="vitrine-tela"><AvisoDeQueRecomecou por="Ana Exemplo" /></div>, parada)] },
  ProtecaoDaTela: { grupo: 'avisos', variacoes: [v('a tela que caiu', () => <ProtecaoDaTela chave="vitrine" topo={null}><Cai /></ProtecaoDaTela>, largo)] },
  MinimapaComJanela: { grupo: 'listas', variacoes: [v('a janela no resumo', () => <div className="vitrine-mapa"><MinimapaNaVitrine /></div>, parada)] },
  QuadroDoTour: { grupo: 'topo', variacoes: [v('o passo com o buraco e o balão', () => <div className="vitrine-tela"><QuadroDoTourNaVitrine /></div>, parada)] },
  PaginaDasAtracoes: { grupo: 'configuracao', variacoes: [v('a página', () => <Inteira><PaginaDasAtracoes a={ATRACOES} resumo={RESUMO_DAS_ATRACOES} abrirOBanco={nada} /></Inteira>, parada)] },
  TextoDoRoteiroNoCard: { grupo: 'card', variacoes: [v('o texto no card', () => <Inteira><TextoDoRoteiroNoCard producao="p1" texto={{ roteiro: 'r1', doc: DOCUMENTO }} /></Inteira>, parada), v('lendo', () => <Inteira><TextoDoRoteiroNoCard producao="p1" texto={{ roteiro: 'r1' }} /></Inteira>, parada)] },
  BotaoDoTamanho: { grupo: 'botoes', variacoes: [v('gira o tamanho', () => <Estado inicial={'medio' as never}>{(t, mudar) => <BotaoDoTamanho k="entrada" tamanho={t} girar={() => mudar(t)} />}</Estado>)] },
  SecaoEmAprovacao: { grupo: 'card', variacoes: [v('aberta e recolhida', () => <><SecaoEmAprovacao n={2} recolhida={false} alternar={nada} /><SecaoEmAprovacao n={2} recolhida alternar={nada} /></>, parada)] },
  BlocoRecolhido: { grupo: 'listas', variacoes: [v('o bloco na pilha', () => <BlocoRecolhido b={BLOCO} id="vitrine-bloco" bloco={DO_BLOCO} />, parada)] },
  LinhaCurta: { grupo: 'listas', variacoes: [v('na linha', () => <div className="vitrine-hoje"><LinhaCurta c={CARDS[0]} onde="meus" ir={nada} /></div>, largo)] },
  ResumoNoHoje: { grupo: 'listas', variacoes: [v('o resumo', () => <div className="vitrine-hoje"><ResumoNoHoje id="filmes" titulo="Filmes da semana" estado="falta">2 sem card</ResumoNoHoje></div>, largo)] },
  PessoaNaEquipe: { grupo: 'listas', variacoes: [v('com a carga', () => <div className="vitrine-hoje"><PessoaNaEquipe p={PESSOA} /></div>, largo)] },
  ItemDoRoteiro: { grupo: 'listas', variacoes: [v('para corrigir', () => <div className="vitrine-hoje"><ItemDoRoteiro r={ROTEIRO} hoje={HOJE} mudou={false} abrir={nada} /></div>, largo)] },
  AvisoNoHoje: { grupo: 'avisos', variacoes: [v('inteiro e curto', () => <div className="vitrine-hoje"><AvisoNoHoje a={AVISO} hoje={HOJE} abrir={nada} tirar={nada} /><AvisoNoHoje a={AVISO} hoje={HOJE} abrir={nada} tirar={nada} curto /></div>, largo)] },
  AbaDasPessoas: { grupo: 'configuracao', variacoes: [v('com quem espera', () => <Inteira><AbaDasPessoas pessoas={PESSOAS} podeMudar mudar={async () => true} busca="" recarregar={nada} avisar={nada} /></Inteira>, parada)] },
};
