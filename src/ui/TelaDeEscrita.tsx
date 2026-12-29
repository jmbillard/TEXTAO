import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { EditorContent } from '@tiptap/react';
import { armazenamento, releitura, descartarRoteiro, gravarOsTrechos, guardarOriginal, lerUltimoEnvio, minhasPracasNoPapel, type Lapide, type Leitura, type UltimoEnvio } from '../dados/armazenamento';
import { descarteDoEscrito, mostraAClaquete, tituloParaMostrar } from '../modelo/escrito';
import type { ParaDescartar } from './descartarRoteiro';
import { listarMarcas, prepararColagem, Teclado } from '../editor/extensoes';
import { irAoTrecho } from './irAoTrecho';
import { MudancasDesdeALeitura } from '../editor/mudancas';
import type { Mandado } from './desfazerOMandar';
import { Escrita, palpitesDeArteNoDoc, type PonteDaEscrita } from '../editor/escrita';
import { ColagemNaEscrita } from '../editor/colagem';
import { ComecarNaFolha, type ComecoLido } from './ComecarDeFora';
import { Colunas, mudarVisao, tirarTrechosVazios, type Visao } from '../editor/colunas';
import { exportar, listaDeArtes } from '../modelo/exportar';
import type { Meta, Pessoa, Roteiro } from '../modelo/tipos';
import { mudarOsTrechos, type MudancaNosTrechos } from '../modelo/trechosDaDecupagem';
import { fraseDoQueNaoChegou } from '../dados/versaoNova';
import { gravacaoDosTrechos } from '../dados/trechosPelaPauta';
import { casoDaLeitura, FaixaDaRecusa, FaixaDoApagado, LinkQuebrado } from './LinkQuebrado';
import { useFecharFora } from './BalaoDeEscolha';
import { Compartilhar, type Convite } from './Compartilhar';
import { useQueSai } from './porCima';
import { ComentariosDaFolha } from './ComentariosDaFolha';
import { useComentariosDoRoteiro } from './comentariosDoRoteiro';
import { ComentariosNoTexto } from '../editor/comentarios';
import { BarraDoPolegar, EscritaNaFolha } from './EscritaNaFolha';
import { CabecaDaFolha } from './CabecaDaFolha';
import { useAPartirDoUltimo, useClaquetesDoTitulo } from './ClaqueteNoTitulo';
import { LadoDaEscrita, type ClaqueteNoLado } from './LadoDaEscrita';
import { DecupagemNoFimDaFolha, FolhaDaDecupagem, useDecupagem } from './DecupagemDoRoteiro';
import { RodapeDaEscrita } from './RodapeDaEscrita';
import { AvisoDeLeitura, useExibicaoFolha } from './ModoDeLeitura';
import { useDecupagemNaPagina, useTelaDeCelular } from './faixa';
import { BotaoDeVoltar, MarcaDeSalvo } from './pecas';
import { Icone } from './icones';
import { atalho, ATALHO_DE_COMENTAR, baixar, copiarTexto, nomeDoArquivoDoEscrito, plural } from './util';
import { Presentes } from './Presentes';
import { useRoteiroAberto, useNasceu, useRecusa } from './roteiroAberto';
import { exibicaoDoTitulo, lembrarDaFolha, mudancasDaEtapa, tirarDaEtapa } from './claqueteDaEtapa';
import { PainelDoEnviar } from './EnviarDaEscrita';
import { CabecalhoDoAprovador, FaixaDaAprovacao, useAprovacao } from './AprovacaoDoRoteiro';
import { ehReaprovacao, faltaParaMandar, motivoDaFalta, type AcaoDaAprovacao, type FaltaParaMandar } from '../modelo/aprovacao';
import { pracaProposta, pracasRegistradas, siglasDasPracas } from '../modelo/pracas';
import type { EnvioDoEscrito, EnvioFeito } from '../dados/armazenamento';
import { propostaDaClaquete, type ClaqueteConferida } from '../modelo/enviar';
import { editorDaPauta, programasConhecidos } from '../modelo/vocabularios';
import { texto as emTexto } from '../modelo/texto';
import { letraEVersaoDoRoteiro, marcaDaLetraEVersao } from '../modelo/letraEVersao';
import { ExportarNoMenu, ForaDaFolha, type SaidaDaFolha } from './ForaDaFolha';
import { LinhaDosPalpitesDaFolha } from './LinhaDosPalpites';
import { CursorDoTexto } from '../editor/cursorDoTexto';
import { ancoraDoResumo, MandarDaFolha, type LinhaDoMandar } from './ResumoDoMandar';
import { ProgressoDaClaquete } from './ProgressoDaClaquete';
import type { CampoPedidoDaClaquete } from './Claquete';
import type { IdDoCampoDaClaquete } from '../modelo/progressoDaClaquete';
import { ContextoDaFolha, type FolhaAberta } from './folha/folhaAberta';
import { useEstadoDaFolha, visaoInicial } from './folha/estadoDaFolha';
import { DockDoEditor } from './folha/DockDoEditor';
import { DecupagemNaFolha, PecasNoFimDaFolha, PecasPorCimaDaFolha } from './folha/PecasDaFolha';
import { TextSelection } from '@tiptap/pm/state';
import { TextoDaBolinha } from './TextoDaBolinha';
import { roteiroNascendo, type RoteiroNascendo } from '../dados/nascimentos';
import { porRetomar } from '../dados/textoDaEtapa';
import { focarJa } from '../editor/focarJa';
import { largarOEnterSegurado } from './enterSegurado';
import './escrita.css';

/* O editor de escrita (#189, spec #186): o Roteiro sendo escrito no PROMeiro, numa folha corrida com o título no topo e
   sem claquete (ela é proposta no Enviar, #194). É o mesmo documento da revisão (o schema de `extensoesDoRoteiro`, com o
   tipo do trecho guardado no parágrafo) num outro modo: aqui a digitação é livre (sem a trava `SoMarcas`), e o roteiro
   se salva sozinho: a folha abre o Roteiro aberto (#482, `useRoteiroAberto`), que monta o editor pela peça única e
   cuida da sala e da gravação. Com o servidor, pela sala ao vivo da revisão (#191, `useSalaAoVivo`): duas pessoas escrevem
   juntas, com o cursor e o nome de cada uma, e a barra mostra quem está no roteiro; a sala grava e diz até onde gravou.
   Sem o servidor, pelo PUT. A marca de salvo é a bolinha laranja (`BolinhaDeEstado`), nunca um ✓. Quem não escreve lê
   (e recebe ao vivo), com a faixa que diz isso; o servidor descarta o que ele mandar pela sala. A visibilidade é o
   painel `Compartilhar` da revisão, com os textos do escrito, e ela sim vai pelo PUT (só ela: o texto é o da sala).

   O escrever (#190) mora em `editor/escrita.ts` (o teclado, o palpite, as fichas) e em `EscritaNaFolha.tsx` (a margem
   dos tipos, o menu do "/", os balões). As partes da tela têm cada uma o seu arquivo (#460): a cabeça da folha
   (`CabecaDaFolha`), o lado (`LadoDaEscrita`, com a lista das artes), o rodapé (`RodapeDaEscrita`) e a leitura
   (`ModoDeLeitura`: a Folha e o aviso de quem lê). Os ganchos dos próximos tickets ficam marcados: a
   sala e a presença no topo (#191), os comentários (#192) e o Enviar (#194).

   Ver (#193, #231): embaixo do título, um seletor só, Texto | Colunas | Folha (a não escolhida só com o ícone). "Texto"
   e "Colunas" (vídeo | áudio) são duas visões do mesmo documento: nas colunas, cada trecho ganha o lugar dele por
   decoração (`editor/colunas.ts`), e a troca anda numa animação FLIP. A Folha (e Ctrl+Shift+L, numa transição da
   página) esconde tudo menos a folha e mostra a cara dos .docx de hoje, na visão de agora; o "/" e os atalhos
   continuam, porque o editor é o mesmo. Em colunas, a Folha é a tabela de bordas pretas. O .docx, à parte, ao lado do
   seletor, sai igual à Folha da visão de agora (`gerarDocx` com `folha`).

   Descartar (#231): no menu do roteiro (o "···" da barra), o autor descarta o próprio enquanto ele não foi enviado, e
   quem apaga o de outra pessoa (o administrador) apaga qualquer um (`descarteDoEscrito`); a folha volta à lista e a
   `CaixinhaDoDesfazer` do App oferece desfazer. O roteiro em branco (sem título e sem texto) do autor some sozinho
   quando ele sai; o servidor confere que ainda está em branco.

   No celular (#198), a margem dos tipos dá lugar à barra do polegar (`BarraDoPolegar`), no pé da tela e acima do
   teclado: os tipos, o "/", a Arte e o Enviar (o painel do #194, em tela cheia); com um trecho selecionado, o Comentar
   (a folha de baixo do #192). Quem só lê tem só o Comentar. As colunas viram as linhas empilhadas, vídeo e áudio.

   O envio (#197): a edição abre o roteiro pela Pauta no último Enviar (`envio`), a versão que vale, e não o texto vivo.
   É a mesma folha, só de leitura, sem a sala, e já nas colunas (a visão inicial das `Colunas`): os timecodes e os
   arquivos abrem o balão com o copiar, como na escrita, e o comentário vai para o roteiro escrito, sobre o texto que a
   pessoa vê. Fechado pela redatora, o envio ainda abre (ele está na fila), sem os comentários. */

/** Quanto a folha espera depois da última tecla para salvar. */
const SALVAR_MS = 600;

interface Props {
  /** #645: o que a pessoa mandou ou reprovou, para o App oferecer o Desfazer */
  mandou?: (m: Mandado) => void;
  /** #645: depois de aprovar ou reprovar, volta para onde a pessoa estava; sem ele (o link direto), fica na folha */
  decidiu?: () => void;
  id: string;
  /** de volta à lista de "Roteiros" */
  voltar: () => void;
  /** o rótulo do voltar: o destino ("Pauta", "Roteiros"…, #228); sem ele, "Roteiros" */
  rotuloDoVoltar?: string;
  /** a pessoa seguiu com o texto deste roteiro e saiu no meio: a etapa do Novo retoma */
  abrirOTexto?: (id: string) => void;
  /** o roteiro não é um escrito no PROMeiro (chegou de fora): abre na revisão */
  abrirNaRevisao: (id: string) => void;
  avisar: (texto: string) => void;
  pessoa?: Pessoa;
  /** a linha do logo, com o caminho de "Roteiros" */
  topo: ReactNode;
  /** o Enviar (#194): o caminho da fila (App), com a claquete conferida no painel */
  enviar?: EnviarDaFolha;
  /** o último envio, em leitura e nas colunas (#197): o roteiro aberto pela Pauta */
  envio?: boolean;
  /** no envio, o caminho para o texto de agora (para quem escreve no roteiro) */
  abrirOEscrito?: (id: string) => void;
  /** o descartar (#231), com o desfazer do App; `apaga`: a pessoa apaga o Roteiro de outra pessoa (o administrador) */
  descartar?: DescartarDaFolha;
}

/** O descartar da folha (#231): o pedido vai ao desfazer do App, que continua à vista na lista. */
export interface DescartarDaFolha {
  pedir: (r: ParaDescartar) => void;
  apaga: boolean;
}

/** As folhas de escrita montadas agora: o modo estrito do React desmonta e monta de novo, e isso não é sair. */
const montadas = new Map<string, number>();

/** O último envio lido como a leitura da folha: o 404 (nunca enviado, de fora, não existe) é o link que não existe. */
async function lerOEnvio(id: string): Promise<{ leitura: Leitura; envio?: UltimoEnvio }> {
  try {
    const envio = await lerUltimoEnvio(id);
    return { leitura: { estado: 'ok', roteiro: envio.roteiro }, envio };
  } catch (e) {
    const status = (e as { status?: number }).status;
    return { leitura: status === 404 || status === 400 ? { estado: 'nao-existe' } : { estado: 'erro', mensagem: (e as Error).message } };
  }
}
/** O Enviar da folha (#194): o roteiro como está, a claquete conferida, o motivo e, no reenvio, a resposta da liberação. */
export type EnviarDaFolha = (escrito: Roteiro, conferida: ClaqueteConferida, opcoes: { motivo: string; liberada?: boolean; jaEnviado: boolean }) => Promise<EnvioFeito>;

export function TelaDeEscrita({ id, voltar, rotuloDoVoltar, abrirOTexto, abrirNaRevisao, avisar, pessoa, topo, enviar, envio, abrirOEscrito, descartar, mandou, decidiu }: Props) {
  // o Novo roteiro que o servidor ainda está criando: a folha abre com o que a etapa montou, sem esperar a leitura
  const [nascendo] = useState(() => (envio ? null : roteiroNascendo(id)));
  useNasceu(nascendo);
  const [leitura, setLeitura] = useState<Leitura | undefined>(() => (nascendo ? { estado: 'ok', roteiro: nascendo.roteiro() } : undefined));
  const [ultimo, setUltimo] = useState<UltimoEnvio | undefined>(undefined);
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    if (nascendo && !tentativa) return;
    let vivo = true;
    if (envio)
      void lerOEnvio(id).then((l) => {
        if (!vivo) return;
        setUltimo(l.envio);
        setLeitura(l.leitura);
      });
    else
      void porRetomar(pessoa?.email ?? '', id).then(async (retomar) => {
        // com a folha aberta, o texto dela é o que vale
        if (retomar && leitura?.estado !== 'ok') return void (vivo && abrirOTexto?.(id));
        const l = await armazenamento.ler(id, true);
        if (vivo) setLeitura((antes) => releitura(antes, l));
      });
    return () => {
      vivo = false;
    };
  }, [id, tentativa, envio, nascendo]);
  const deFora = !envio && leitura?.estado === 'ok' && !leitura.roteiro.escrito;
  useEffect(() => {
    if (deFora) abrirNaRevisao(id);
  }, [deFora, id, abrirNaRevisao]);

  if (leitura === undefined || deFora) return <div className="pagina">{topo}</div>;
  if (leitura.estado !== 'ok')
    return (
      <div className="pagina">
        {topo}
        <LinkQuebrado caso={casoDaLeitura(leitura)} voltar={voltar} destino={rotuloDoVoltar ?? 'Roteiros'} tentar={() => setTentativa((n) => n + 1)} />
      </div>
    );
  return <Folha key={leitura.roteiro.id} mandou={mandou} decidiu={decidiu} inicial={nascendo && !tentativa ? nascendo.roteiro() : leitura.roteiro} nascendo={nascendo} apagado={leitura.apagado} lerDeNovo={() => setTentativa((n) => n + 1)} voltar={voltar} rotuloDoVoltar={rotuloDoVoltar} avisar={avisar} pessoa={pessoa} topo={topo} enviar={envio ? undefined : enviar} envio={ultimo} abrirOEscrito={abrirOEscrito} descartar={envio ? undefined : descartar} />;
}

function Folha({ mandou, decidiu, inicial, nascendo, apagado, lerDeNovo, voltar, rotuloDoVoltar, avisar, pessoa, topo, enviar, envio, abrirOEscrito, descartar }: Pick<Props, 'mandou' | 'decidiu'> & { inicial: Roteiro; nascendo: RoteiroNascendo | null; /** foi apagado com a folha aberta: o texto fica, só para ler e copiar */ apagado?: Lapide; lerDeNovo: () => void; voltar: () => void; rotuloDoVoltar?: string; avisar: (t: string) => void; pessoa?: Pessoa; topo: ReactNode; enviar?: EnviarDaFolha; envio?: UltimoEnvio; abrirOEscrito?: (id: string) => void; descartar?: DescartarDaFolha }) {
  // antes de o roteiro nascer, só se escreve: o que é do servidor (os comentários, a aprovação, o descartar) espera
  const nasceu = useNasceu(nascendo);
  const recusa = useRecusa(nascendo);
  const meu = !envio && inicial.meu !== false;
  // a regra é do servidor (regraDoEscrito): o autor, o convidado que escreve, a coordenação e o administrador; o envio
  // lido pela Pauta (#197) é só de leitura, para todos
  const escreve = !envio && !apagado && (meu || !!inicial.podeEditar);
  // os comentários são do roteiro escrito: o envio do roteiro fechado abre sem eles
  const comenta = nasceu && !apagado && (!envio || envio.comenta);
  const [publico, setPublico] = useState(!!inicial.publico);
  const [pessoas, setPessoas] = useState<Convite[]>(inicial.compartilhadoCom ?? []);
  const [compartilhando, setCompartilhando] = useState(false);
  const [vazia, setVazia] = useState(true);
  const estado = useRef({ publico, pessoas });
  estado.current = { publico, pessoas };
  const pessoaRef = useRef(pessoa);
  pessoaRef.current = pessoa;
  const titulo = useRef<HTMLTextAreaElement>(null);
  // #433: a praça que o aprovador (sem escrever no roteiro) trocou antes de aprovar
  const pracaDoAprovador = useRef('');
  const [pracaTrocada, setPracaTrocada] = useState('');
  // #435, #590: o Mandar barrado deixa o que falta (o título, a praça) pedindo atenção na folha, até ser preenchido
  const [pedidas, setPedidas] = useState<readonly FaltaParaMandar[]>([]);
  // #460: o resumo do Mandar (o balão, preso ao botão que abriu) e a linha dos palpites, que abre depois de colar
  const [resumoDoMandar, setResumoDoMandar] = useState<DOMRect | null>(null);
  const [colou, setColou] = useState(0);
  // os comentários (#192): o pedido do botão Comentar e quantos estão abertos
  const [pedidoDeComentario, setPedidoDeComentario] = useState(0);
  /** comentar o trecho selecionado (#192): o botão Comentar, o Ctrl+Alt+M e o "Comentário sobre o texto" do /comentario */
  const comentarOTexto = useCallback(() => setPedidoDeComentario((n) => n + 1), []);
  const comentarios = useComentariosDoRoteiro(inicial.id, avisar, nasceu);
  const [abertos, setAbertos] = useState(0);
  // as sugestões da revisão (#196) que esperam a decisão: o Enviar diz que elas não vão
  const [sugestoes, setSugestoes] = useState(0);
  // a escrita (#190): a ponte entre o teclado do editor e a tela (o menu do "/", os balões), e a arte com o balão aberto
  const ponte = useRef<PonteDaEscrita>({});
  // o Ctrl+Enter do Enviar (#194), à parte da ponte que a margem preenche
  const enviarPelaTecla = useRef<PonteDaEscrita['enviar']>(undefined);
  const [arteAberta, setArteAberta] = useState<string | null>(null);
  // o Enviar (#194): o estado do escrito, o último envio, o painel aberto (e o botão de onde ele cresce)
  const [estadoDoEscrito, setEstadoDoEscrito] = useState(inicial.escrito ?? 'sendo-escrito');
  const [ultimoEnvio, setUltimoEnvio] = useState<EnvioDoEscrito | null>(null);
  const [vezDosEnvios, setVezDosEnvios] = useState(0);
  const [enviando, setEnviando] = useState<Roteiro | null>(null);
  const botaoEnviar = useRef<HTMLButtonElement>(null);
  // de onde o painel cresce: o botão da barra de cima ou o da barra do polegar, no celular (#198)
  const origemDoEnviar = useRef<HTMLElement | null>(null);
  const celular = useTelaDeCelular();
  const decupagemNaPagina = useDecupagemNaPagina();
  // ver (#193): a visão (texto ou colunas) e a Folha (#231, antes o modo limpo) são de cada um, não do roteiro
  // #460: a edição lê o último aprovado no texto corrido, como quem escreve (antes, #197, abria nas colunas)
  // o roteiro que abre no workspace Decupagem (o "Seguir para a decupagem" da etapa, ou o guardado) já abre nas Colunas
  const [visaoDeComeco] = useState(() => visaoInicial(inicial.id, celular));
  const [visao, setVisao] = useState<Visao>(visaoDeComeco);
  // #460: quem aprova abre o roteiro em aprovação na Folha, para ler (o Sair da Folha volta à escrita); só ao abrir
  const { naFolha, alternar: alternarFolha } = useExibicaoFolha(!envio && !!inicial.podeAprovar && inicial.aprovacao?.estado === 'em-aprovacao');
  // o Roteiro aberto (#482): a sala ao vivo (#191), a gravação e o editor, montado pela peça única. A sala só existe com
  // o servidor; o exemplo do tour não chega aqui (ele não é escrito no PROMeiro). Quem só lê o roteiro que nunca teve
  // sala (o salvo antes do #191) lê o texto guardado, sem esperar quem escreve (#194). Na sala, quem grava o texto e a
  // meta é ela; o PUT leva quem vê
  const aberto = useRoteiroAberto({
    inicial,
    pessoa,
    comSala: armazenamento.tipo === 'servidor' && !inicial.semSala && !envio,
    nascendo,
    salaGrava: true,
    escreve,
    // a folha abre com o cursor no texto, pronta para digitar
    focarAoLiberar: true,
    espera: SALVAR_MS,
    montar: (base) => ({
      ...base,
      publico: estado.current.publico,
      // só o autor muda quem vê (o servidor também só aceita dele)
      ...(meu ? { compartilhadoCom: estado.current.pessoas } : {}),
      ...(pessoaRef.current ? { alteradoPor: pessoaRef.current } : {}),
    }),
    aoFalhar: (e) => avisar(e.message || 'Não consegui salvar o roteiro.'),
    aoTrocar: lerDeNovo,
    editor: {
      extensoes: [
        // o teclado da escrita (#190) vem antes do da revisão: o "/", o Tab nos tipos, o Ctrl+U no trecho, as fichas
        Escrita.configure({ ponte: () => ({ ...ponte.current, enviar: enviarPelaTecla.current }), programa: () => metaDeAgora().programa }),
        // as colunas (#193): o lugar de cada trecho na grade vídeo | áudio, só decoração sobre o mesmo documento
        Colunas.configure({ inicial: visaoDeComeco }),
        Teclado.configure({ programa: () => metaDeAgora().programa }),
        // colar do Word no meio do texto (#195): linha a linha, com a arte inteira já do tipo arte
        ColagemNaEscrita,
        // o grifo dos trechos comentados (#192): decoração, o documento não muda
        ComentariosNoTexto,
        // #460: o que mudou desde a leitura de quem aprova, marcado no texto (só decoração)
        MudancasDesdeALeitura,
        // #460: o cursor do texto com 2 px
        CursorDoTexto,
      ],
      editavel: escreve,
      moverImagens: escreve,
      redesenharACadaTransacao: false,
      // a folha abre com o cursor no texto, pronta para digitar (o título fica no topo, opcional)
      autofocus: escreve ? 'end' : false,
      // #487 (ADR 0014): a dica de leitura "no card: X" depois da arte cujo nome no card é outro; o texto não muda
      dicasNoCard: armazenamento.tipo === 'servidor' && !envio && nasceu,
      editorProps: {
        attributes: { class: 'texto texto-escrita', spellcheck: 'true', lang: 'pt-BR', 'aria-label': 'Texto do roteiro', ...(escreve ? {} : { 'aria-readonly': 'true' }) },
        transformPastedHTML: prepararColagem,
        handlePaste: () => {
          setColou((n) => n + 1);
          return false;
        },
      },
      onCreate: ({ editor: e }) => setVazia(e.isEmpty),
      // o texto que chega da sala (o preenchimento, o colega digitando) não passa pelo onUpdate: a folha vazia também
      // deixa de ser vazia com ele (senão o convite do começo, #195, ficaria por cima do texto)
      onTransaction: ({ editor: e, transaction }) => transaction.docChanged && setVazia(e.isEmpty),
      // quem grava o texto é o Roteiro aberto (na sala, é ela)
      onUpdate: ({ editor: e }) => setVazia(e.isEmpty),
    },
  });
  const { nucleo, editor, meta, liberado, presentes, gravacao, marca } = aberto;
  // Texto | Colunas: a grade vem da decoração e a tela muda junto, no mesmo instante, para o FLIP medir o lugar final
  const trocarVisao = useCallback(
    (v: Visao) => {
      if (!editor || v === visao) return;
      mudarVisao(editor, v, () => flushSync(() => setVisao(v)));
    },
    [editor, visao],
  );
  // a folha e a grade (#612): as peças da folha medem e prendem os ouvintes nelas, sem procurar pela página
  const [artigo, setArtigo] = useState<HTMLElement | null>(null);
  // a Decupagem (#460): de 1000 px para cima, um cartão na lateral, com a claquete e os outros cartões sempre à vista;
  // abaixo, na folha que sobe pelo "···"
  const decupagemNaLateral = decupagemNaPagina && !celular && !naFolha;
  const metaDeAgora = () => nucleo.ler().meta;
  // o título é a claquete (#460): as que já existem, para o autocompletar e o "a partir do último" da folha vazia
  const claquetes = useClaquetesDoTitulo(escreve);
  const aPartirDoUltimo = useAPartirDoUltimo({ id: inicial.id, titulo: meta.titulo, existentes: claquetes, editor, mudarMeta: nucleo.mudarMeta, avisar });
  // a claquete que a etapa deixou (Jean, 19/12): entra na meta assim que a sala libera a escrita; e a de agora fica
  // lembrada, para a etapa voltar com ela preenchida mesmo antes da gravação chegar ao servidor
  useEffect(() => {
    if (!escreve || !liberado) return;
    const daEtapa = tirarDaEtapa(inicial.id);
    if (!daEtapa) return;
    const mudou = mudancasDaEtapa(daEtapa, nucleo.ler().meta);
    if (Object.keys(mudou).length) nucleo.mudarMeta(mudou);
  }, [escreve, liberado, inicial.id, nucleo]);
  useEffect(() => lembrarDaFolha(inicial.id, meta), [inicial.id, meta]);

  // o começo lido de um arquivo ou de um colado na folha vazia (#195): o texto com os tipos e as artes, o título (se
  // ainda não há) e os campos de fora da meta; o original fica guardado no roteiro
  const corpo = useRef<HTMLDivElement>(null);
  const receberDeFora = ({ comeco, arquivo, original }: ComecoLido) => {
    if (!editor) return;
    editor.chain().setContent(comeco.doc, true).focus('end').run();
    const novos: Partial<Meta> = { ...comeco.meta, ...(metaDeAgora().titulo.trim() || !comeco.titulo ? {} : { titulo: comeco.titulo }) };
    nucleo.mudarMeta(novos);
    if (arquivo) void Promise.resolve(nascendo?.nasceu).then(() => guardarOriginal(inicial.id, arquivo, original)).catch(() => {});
    const trechos = (comeco.doc.content ?? []).filter((p) => (p.content ?? []).length).length;
    setColou((n) => n + 1);
    avisar(`${arquivo ? arquivo.name : 'O texto colado'} entrou na folha: ${plural(trechos, 'trecho', 'trechos')}, ${plural(comeco.nArtes, 'arte', 'artes')}.`);
  };

  // a aprovação (#425): a faixa no topo e o Mandar para aprovar no lugar do Enviar. #426: aprovado, o roteiro vai sozinho
  // para a fila e a Produção nasce; o Enviar fica só para o escrito enviado antes da aprovação existir
  const comServidor = armazenamento.tipo === 'servidor' && !envio && nasceu;
  // #426: o aprovar leva a claquete que o Enviar proporia, com as atrações e a pauta deste navegador (a arte confere na fila)
  const conferidaDoAprovar = useCallback((): ClaqueteConferida => {
    const r = nucleo.roteiro();
    const p = propostaDaClaquete({ meta: r.meta, doc: r.doc });
    const tipoPrograma = programasConhecidos().find((x) => x.nome === p.programa)?.tipo;
    const editor = emTexto(r.meta.editor) || emTexto(editorDaPauta(p.claquete));
    // #433: a praça que o aprovador vê vai com o aprovar: a que ele trocou (sem escrever no roteiro) ou a do roteiro
    const praca = pracaDoAprovador.current || emTexto(r.meta.praca);
    return { claquete: p.claquete, programa: p.programa, dataExibicao: p.dataExibicao, ...(tipoPrograma ? { tipoPrograma } : {}), ...(editor ? { editor } : {}), ...(praca ? { praca } : {}) };
  }, [nucleo]);
  const aprovacao = useAprovacao(inicial.id, { aprovacao: inicial.aprovacao ?? null, podeAprovar: !!inicial.podeAprovar }, comServidor, avisar, conferidaDoAprovar);
  const estadoDaAprovacao = aprovacao.aprovacao?.estado ?? null;
  const deAntesDaAprovacao = estadoDoEscrito === 'enviado' && !aprovacao.aprovacao;
  const podeMandar = escreve && comServidor && (estadoDaAprovacao === 'para-corrigir' || (estadoDaAprovacao === null && !deAntesDaAprovacao));
  // #433: o roteiro só vai para aprovação com o título e com a praça: sem um deles, o mandar diz o motivo e leva ao que falta
  const faltas = faltaParaMandar(meta, siglasDasPracas(pracasRegistradas()));
  const pedeOTitulo = pedidas.includes('titulo') && faltas.includes('titulo');
  // #460: o botão abre sempre o resumo ("Pronto para mandar" ou "Falta para mandar"); no celular, no alto da tela
  const mandar = (origem?: HTMLElement | null) => {
    if (resumoDoMandar) return;
    setResumoDoMandar(ancoraDoResumo(celular, origem));
  };
  // P18 (teste de uso, 19/12/2026): em aprovação, o texto que quem escreve gravou pode ter mudado o mandado; a faixa
  // pergunta de novo ao servidor (o "mudou depois de mandar" é a conta dele)
  const emAprovacaoSemMudar = estadoDaAprovacao === 'em-aprovacao' && !aprovacao.aprovacao?.mudouDepoisDeMandar;
  const { reler: relerAprovacao } = aprovacao;
  useEffect(() => {
    if (!escreve || !emAprovacaoSemMudar || marca !== 'salvo') return;
    const t = setTimeout(relerAprovacao, 600);
    return () => clearTimeout(t);
  }, [escreve, emAprovacaoSemMudar, marca, relerAprovacao]);
  // P2: com os palpites confirmados agora, o mandar espera o texto gravar (o servidor manda o que está gravado)
  const [mandarAoGravar, setMandarAoGravar] = useState(false);
  const mandarDeVez = () => void aprovacao.agir('mandar').then((ok) => ok && mandou?.({ id: inicial.id, nome: tituloParaMostrar(metaDeAgora()), oque: 'aprovacao' }));
  /** Aprovar e reprovar, pela faixa. O aprovar não tem Desfazer: a Produção já nasceu. */
  const decidir = async (acao: AcaoDaAprovacao, motivo?: string, liberada?: boolean) => {
    const ok = await aprovacao.agir(acao, motivo, liberada);
    if (ok && acao === 'reprovar') mandou?.({ id: inicial.id, nome: tituloParaMostrar(metaDeAgora()), oque: 'reprovacao' });
    // a pessoa que esperou a internet voltar segue onde está
    if (ok === true) decidiu?.();
    return !!ok;
  };
  useEffect(() => {
    if (!mandarAoGravar) return;
    if (marca === 'erro') return void (setMandarAoGravar(false), avisar('O texto não gravou, e nada foi para aprovação. Tente de novo.'));
    if (marca !== 'salvo' || aprovacao.agindo) return;
    // salvo por um instante seguido: a mudança dos palpites já foi (a sala marca "salvando" na hora da mudança)
    const t = setTimeout(() => {
      setMandarAoGravar(false);
      mandarDeVez();
    }, 400);
    return () => clearTimeout(t);
  }, [mandarAoGravar, marca, aprovacao.agindo]);
  /** Um campo da claquete (o "Falta a praça" do resumo do Mandar, o clique na barra do preenchimento): a lista da
      claquete abre (à vista e desdobrada), e a claquete abre o seletor do campo pedido quando para no lugar. */
  const [campoPedido, setCampoPedido] = useState<CampoPedidoDaClaquete | null>(null);
  const abrirNaClaquete = (campo: CampoPedidoDaClaquete) => {
    estadoDaFolha.folha.listas.abrir('claquete');
    setCampoPedido(campo);
  };
  /** A praça mora na claquete, como no protótipo: o que falta abre a claquete recolhida e leva o foco ao seletor dela. */
  /** Cada linha do resumo leva ao lugar dela; o que barra fica pedindo atenção na folha até ser preenchido. */
  const irAoQueFalta = (linha: LinhaDoMandar) => {
    if (linha.startsWith('arte:')) {
      // P2: a arte sem tipo leva à marca dela e abre o balão, onde se escolhe o tipo
      const marca = editor && listarMarcas(editor.state.doc, 'arte').find((m) => m.id === linha.slice(5));
      if (!editor || !marca) return void editor?.commands.focus('start');
      const $m = editor.state.doc.resolve(marca.from);
      irAoTrecho(editor, $m.before($m.depth), { cursor: marca.to, focar: false });
      setArteAberta(marca.id);
    } else if (linha === 'parece-arte') {
      // o cursor para no tracejado (no computador, o Tab já sublinha); no celular, sem abrir o teclado
      const [p] = editor ? palpitesDeArteNoDoc(editor.state.doc) : [];
      if (editor && p) irAoTrecho(editor, p.trecho, { cursor: p.de, focar: !celular });
    } else if (linha === 'titulo' || linha === 'praca') {
      setPedidas(faltaParaMandar(metaDeAgora(), siglasDasPracas(pracasRegistradas())));
      if (linha === 'titulo') titulo.current?.focus();
      else abrirNaClaquete('praca');
    } else if (linha === 'atracao' || linha === 'exibicao' || linha === 'redator' || linha === 'duracao' || linha === 'classificacao') irAoCampoDaClaquete(linha);
    else if (linha === 'tempo') estadoDaFolha.folha.listas.abrir('tempo');
    else if (linha === 'comentarios') document.querySelector<HTMLElement>('.balao-comentario')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    else editor?.commands.focus('start');
  };
  // #433: a praça na folha, a qualquer momento até a aprovação: quem escreve a muda no roteiro (ao vivo, pela sala); o
  // aprovador que não escreve a troca antes de aprovar, e a troca vai com o aprovar. Depois de aprovado, fica travada
  // (a Produção já nasceu na Entrada dela; #240)
  const jaFoiAprovado = estadoDoEscrito === 'enviado' || !!aprovacao.aprovacao?.aprovou;
  const aprovadorTroca = aprovacao.podeAprovar && estadoDaAprovacao === 'em-aprovacao';
  const podeMudarAPraca = !envio && !jaFoiAprovado && ((escreve && liberado) || aprovadorTroca);
  const mudarPraca = (p: string) => {
    if (escreve && liberado) nucleo.mudarMeta({ praca: p });
    else {
      pracaDoAprovador.current = p;
      setPracaTrocada(p);
    }
  };
  // o Enviar (#194): o botão e o Ctrl+Enter abrem o painel com o roteiro como está agora
  const podeEnviar = escreve && !!enviar && armazenamento.tipo === 'servidor' && deAntesDaAprovacao;
  // #426: a aprovação enviou (a primeira vez ou a versão nova): o escrito fica enviado, e o andamento da arte é relido
  const aprovadoEm = estadoDaAprovacao === 'aprovado' ? aprovacao.aprovacao?.desde : undefined;
  useEffect(() => {
    if (!aprovadoEm) return;
    setEstadoDoEscrito('enviado');
    setVezDosEnvios((n) => n + 1);
  }, [aprovadoEm]);
  const abrirEnviar = useCallback(
    (origem?: HTMLElement | null) => {
      if (!podeEnviar || !liberado) return;
      origemDoEnviar.current = origem ?? botaoEnviar.current;
      setEnviando(nucleo.roteiro());
    },
    [podeEnviar, liberado, nucleo],
  );
  // no texto, a tecla chega pela ponte da escrita (antes da quebra de linha do editor); fora dele, pela janela
  // P31 (teste de uso, 19/12/2026): o Ctrl+S grava na hora e o "salvo" pisca (antes, o navegador abria o "Salvar como")
  const [piscouOSalvo, setPiscouOSalvo] = useState(0);
  useEffect(() => {
    if (!escreve) return;
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.code !== 'KeyS') return;
      e.preventDefault();
      nascendo?.tentarJa();
      nucleo.gravarJa();
      setPiscouOSalvo((n) => n + 1);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [escreve, nucleo, nascendo]);
  // P3 (teste de uso, 19/12/2026): com o Mandar para aprovar no lugar do Enviar, o Ctrl+Enter abre o resumo do Mandar
  const mandarPelaTecla = useRef<() => void>(() => undefined);
  const teclaDoEnviar = podeEnviar && !enviando ? () => abrirEnviar() : podeMandar && liberado && !aprovacao.agindo ? () => mandarPelaTecla.current() : undefined;
  mandarPelaTecla.current = () => mandar(document.querySelector<HTMLElement>('.escrita-mandar'));
  enviarPelaTecla.current = teclaDoEnviar ? () => (teclaDoEnviar(), true) : undefined;
  const teclaDoEnviarRef = useRef(teclaDoEnviar);
  teclaDoEnviarRef.current = teclaDoEnviar;
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.defaultPrevented || !teclaDoEnviarRef.current) return;
      e.preventDefault();
      teclaDoEnviarRef.current();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);
  const aoEnviar = (feito: EnvioFeito) => {
    setEstadoDoEscrito('enviado');
    // a claquete, a letra e a versão são do envio; o resto da meta continua o da folha
    const { claquete, programa, tipoPrograma, dataExibicao, editor: ed, letra, versao, status } = feito.escrito.meta;
    nucleo.receberMeta({ claquete, programa, tipoPrograma, dataExibicao, editor: ed, letra, versao, status });
    setVezDosEnvios((n) => n + 1);
    const marca = marcaDaLetraEVersao(feito.envio);
    avisar(feito.substituiu ? `${feito.envio.claquete}${marca ? ` · ${marca}` : ''} está na fila, no lugar do envio anterior${feito.cardHerdado ? ', com o card dele' : ''}.` : `${feito.envio.claquete} está na fila da arte.`);
  };

  const compartilhar = (todos: boolean, lista: Convite[]) => {
    setPublico(todos);
    setPessoas(lista);
    nucleo.mudou();
  };
  // as saídas do "···" (#460): o .docx sai igual à Folha da visão de agora
  const exportarComo = async (saida: SaidaDaFolha) => {
    setMenuAberto(false);
    try {
      const r = nucleo.roteiro();
      const nome = nomeDoArquivoDoEscrito(r.meta);
      if (saida === 'docx') baixar(await (await import('./exportarDocx')).gerarDocx(exportar(r), { folha: visao }), `${nome}.docx`);
      else if (saida === 'json') baixar(JSON.stringify(exportar(r), null, 2), `${nome}.json`, 'application/json');
      else if (saida === 'lista') {
        const s = exportar(r);
        await copiarTexto(listaDeArtes(s));
        avisar(`Lista com ${plural(s.artes.length, 'arte copiada', 'artes copiadas')}. É só colar.`);
      } else window.print();
    } catch (e) {
      avisar((await fraseDoQueNaoChegou(e)) ?? ((e as Error).message || 'Não consegui exportar. Tente de novo.'));
    }
  };

  // descartar (#231): o autor, o próprio antes do Enviar; quem apaga o de outra pessoa, qualquer um. Vai ao desfazer do
  // App, e a folha volta à lista
  const comoDescarta = descartar && nasceu ? descarteDoEscrito({ autor: meu, estado: estadoDoEscrito, apaga: descartar.apaga }) : null;
  const [menuAberto, setMenuAberto] = useState(false);
  // a Decupagem (#460): os TCs do texto; o cartão da lateral e a folha que sobe na tela estreita
  const lida = useDecupagem(editor);
  const [decupagemAberta, setDecupagemAberta] = useState(false);
  const caixaDoMenu = useRef<HTMLDivElement>(null);
  useFecharFora(caixaDoMenu, menuAberto, () => setMenuAberto(false));
  const menuQueSai = useQueSai<HTMLDivElement>();
  const descartado = useRef(false);
  const descartarAgora = () => {
    if (!descartar || !comoDescarta) return;
    descartado.current = true;
    setMenuAberto(false);
    descartar.pedir({ id: inicial.id, nome: tituloParaMostrar(metaDeAgora()), ehClaquete: mostraAClaquete(metaDeAgora()), apagar: comoDescarta === 'apagar' });
    voltar();
  };
  // o em branco (#231): o do autor, sendo escrito, sem título e sem texto, some sozinho quando ele sai (pela lista, com
  // o desfazer; fechando a página, direto). O servidor confere que ainda está em branco
  const emBrancoAgora = useRef(false);
  emBrancoAgora.current = meu && escreve && liberado && estadoDoEscrito === 'sendo-escrito' && vazia && !meta.titulo.trim();
  const descartarRef = useRef(descartar);
  descartarRef.current = descartar;
  useEffect(() => {
    const id = inicial.id;
    montadas.set(id, (montadas.get(id) ?? 0) + 1);
    const fechando = () => {
      if (!emBrancoAgora.current || descartado.current) return;
      descartado.current = true;
      void descartarRoteiro(id, { emBranco: true }).catch(() => {});
    };
    window.addEventListener('pagehide', fechando);
    return () => {
      window.removeEventListener('pagehide', fechando);
      montadas.set(id, (montadas.get(id) ?? 1) - 1);
      if (!emBrancoAgora.current || descartado.current) return;
      // o modo estrito monta de novo na hora: só é sair se a folha não voltou
      setTimeout(() => {
        if (montadas.get(id) || descartado.current) return;
        descartado.current = true;
        if (nascendo && nascendo.ler() !== 'nasceu') nascendo.desistir();
        else descartarRef.current?.pedir({ id, nome: '', emBranco: true });
      }, 0);
    };
  }, [inicial.id, nascendo]);

  // o painel de quem vê (o balão de escolher do acesso, #264, mora no corpo da página e conta como dentro)
  const caixaDoPainel = useRef<HTMLSpanElement>(null);
  useFecharFora(caixaDoPainel, compartilhando, () => setCompartilhando(false));

  const autor = inicial.criadoPor?.nome ?? meta.redator;
  // o título, do campo da folha ou da claquete (19/12/2026: os dois o mesmo texto)
  // na sala, o título vai pelo mapa "meta" dela, ao vivo para quem está junto
  // 19/12/2026: sem praça ainda, a da claquete do título (ou a única de quem escreve) entra junto, mas só com a claquete
  // inteira (até a data, "D/M" no fim): no meio da digitação, o "R" de "RIO…" ou o "SP" de "SPORTV" prenderiam a praça
  // errada, e a praça que já não está vazia não volta a ser proposta (a revisão termonuclear, 19/12)
  const mudarTitulo = (t: string) => {
    const inteira = /\d{1,2}\/\d{1,2}\s*$/.test(t.trim());
    const praca = inteira && !metaDeAgora().praca.trim() ? pracaProposta(t, minhasPracasNoPapel()) : null;
    nucleo.mudarMeta({ titulo: t, ...(praca ? { praca } : {}), ...exibicaoDoTitulo(t, new Date(), metaDeAgora().dataExibicao) });
  };
  /** O "trocar" da claquete (#460): a claquete se escreve no título; a folha vai até ele, com o texto escolhido. */
  const irAoTitulo = () => {
    const t = titulo.current;
    if (!t) return;
    t.scrollIntoView({ block: 'center', behavior: 'smooth' });
    t.focus({ preventScroll: true });
    t.select();
  };
  /** O clique na barra do preenchimento (19/12/2026): o título, a atração e a exibição se escrevem no título; a praça,
      a duração e a classificação abrem o seletor delas na claquete. */
  const irAoCampoDaClaquete = (campo: IdDoCampoDaClaquete) => {
    if (campo === 'praca' || campo === 'redator' || campo === 'duracao' || campo === 'classificacao') return abrirNaClaquete(campo);
    irAoTitulo();
  };
  const claquete: ClaqueteNoLado = envio
    ? { meta, autor: autor ?? '', praca: meta.praca ?? '' }
    : {
        meta,
        autor: autor ?? '',
        trocar: irAoTitulo,
        mudarTitulo: escreve && liberado ? mudarTitulo : undefined,
        // a duração e o selo vão pelo mapa "meta" da sala, como o título
        mudarMeta: escreve && liberado ? (parte) => nucleo.mudarMeta(parte) : undefined,
        praca: pracaTrocada || (meta.praca ?? ''),
        escolherPraca: podeMudarAPraca ? mudarPraca : undefined,
        pracaTravada: jaFoiAprovado ? 'fica travada depois da aprovação' : undefined,
        pracaPedida: pedidas.includes('praca') && faltas.includes('praca'),
        pedido: campoPedido ? { campo: campoPedido, atendido: () => setCampoPedido(null) } : undefined,
      };
  const visibilidade = publico ? 'Visível para a equipe' : pessoas.length ? `Fechado · ${pessoas.length === 1 ? '1 convidado' : `${pessoas.length} convidados`}` : 'Fechado';

  /** comentar o trecho inteiro que tem a posição (o clique do pino da Dock num trecho, P20) */
  const comentarNoTrecho = (pos: number) => {
    if (!editor || editor.isDestroyed) return;
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(Math.min(pos, editor.state.doc.content.size)))));
    comentarOTexto();
  };
  // #198: no celular, a escrita no pé da tela (a barra do polegar); a barra da seleção do mouse sai quando ela está
  const comPolegar = celular && !naFolha && !envio && (escreve || comenta);
  const estadoDaFolha = useEstadoDaFolha({
    editor,
    roteiro: inicial.id,
    artigo,
    visao,
    trocarVisao,
    naFolha,
    alternarFolha,
    celular,
    escreve,
    avisar,
    eu: pessoa,
    campoDoTitulo: titulo,
    polegar: comPolegar,
    comentarOTexto,
    comentarNoTrecho,
    enviarPelaTecla: podeMandar ? 'mandar' : podeEnviar ? 'enviar' : null,
    comDecupagem: decupagemNaLateral || (!!envio && !!editor),
    comClaquete: true,
    edicao: !!envio,
    decupagemNaLateral,
  });
  // a meta e os comentários chegam às peças da folha por aqui (#617): a meta só se muda com a sala liberada
  const mudarMetaDaFolha = escreve && liberado ? nucleo.mudarMeta : undefined;
  // os trechos da Decupagem (#621): na sala, cada mudança passa pelos trechos dela de agora; na edição pela Pauta, quem
  // escreve no roteiro e a edição dele gravam pelo servidor, só os trechos (o texto do envio não muda)
  const [trechosPelaPauta] = useState(() =>
    envio?.decupa
      ? gravacaoDosTrechos({
          guardados: inicial.meta.decupagem ?? [],
          gravar: (mudancas) => gravarOsTrechos(inicial.id, mudancas),
          mostrar: (decupagem) => nucleo.receberMeta({ decupagem }),
          aoFalhar: (e) => avisar(e.message || 'Não consegui guardar o trecho da Decupagem.'),
        })
      : undefined,
  );
  const mudarTrechos = useMemo(
    () => (mudarMetaDaFolha ? (m: MudancaNosTrechos) => mudarMetaDaFolha({ decupagem: mudarOsTrechos(nucleo.ler().meta.decupagem ?? [], m) }) : trechosPelaPauta),
    [mudarMetaDaFolha, nucleo, trechosPelaPauta],
  );
  const folhaAberta = useMemo<FolhaAberta | null>(
    () => (editor ? { ...estadoDaFolha.folha, editor, meta, mudarMeta: mudarMetaDaFolha, mudarTrechos, comentarios } : null),
    [estadoDaFolha.folha, editor, meta, mudarMetaDaFolha, mudarTrechos, comentarios],
  );

  return (
    <ContextoDaFolha.Provider value={folhaAberta}>
    <div className={`pagina pagina-escrita${naFolha ? ' modo-folha' : ''}${celular && !naFolha && (escreve || comenta) ? ' com-polegar' : ''}`} data-visao={visao}>
      {topo}
      <div className="escrita-barra" role="toolbar" aria-label="O roteiro">
        {/* #345: o mesmo voltar da revisão (a peça `BotaoDeVoltar`) */}
        <BotaoDeVoltar rotulo={rotuloDoVoltar ?? 'Roteiros'} voltar={voltar} className="escrita-voltar" />
        {/* o envio (a edição pela Pauta) não se edita aqui: sem o "salvo", que não teria o que salvar (B-S6, a auditoria
            de 22/12/2026); o aviso de leitura logo abaixo já diz o que é */}
        {escreve ? (
          <MarcaDeSalvo key={piscouOSalvo} marca={marca} semConexao={gravacao === 'sem-conexao'} className={`escrita-salvo${piscouOSalvo ? ' pisca' : ''}`} />
        ) : (
          !envio && <span className="escrita-so-lendo-curto">só lendo</span>
        )}
        <span className="espaco" />
        {/* #192: comentar o trecho selecionado (também Ctrl+Alt+M). 19/12/2026: quem escreve comenta pelo clique direito,
            pelo atalho e pelo "/comentario", e o botão sai do topo; fica só para quem lê e comenta, que não tem o menu */}
        {comenta && !escreve && (
          <button
            type="button"
            className="botao escrita-comentar"
            title={`Comentar o trecho selecionado (${ATALHO_DE_COMENTAR})`}
            aria-keyshortcuts="Control+Alt+M"
            // o clique não tira a seleção do texto
            onMouseDown={(e) => e.preventDefault()}
            onClick={comentarOTexto}
          >
            <Icone nome="comentario" tam={14} traco={2} />
            <span className="escrita-comentar-nome">Comentar</span>
            {abertos > 0 && <span className="escrita-comentar-conta" aria-label={`${abertos} abertos`}><TextoDaBolinha contagem texto={abertos} /></span>}
          </button>
        )}
        {/* quem mais está no roteiro agora (#191): as bolinhas da mesma peça da prévia, com as iniciais na cor de cada um */}
        <span className="escrita-presentes" aria-live="polite">
          <Presentes pessoas={presentes} texto />
        </span>
        {meu ? (
          <span className="compartilhar escrita-visibilidade" ref={caixaDoPainel}>
            <button type="button" className={`visibilidade ${publico ? 'publico' : ''}`} aria-haspopup="dialog" aria-expanded={compartilhando} title={`${visibilidade}. Escolher quem vê o roteiro`} onClick={() => setCompartilhando((v) => !v)}>
              <Icone nome={publico ? 'olho' : 'cadeado'} tam={14} traco={2} />
              {/* P41 (teste de uso, 19/12/2026): "Fechado" com cadeado parecia "trancado"; o botão diz o que ele escolhe,
                  e o estado fica no ícone e na dica */}
              <span className="visibilidade-nome">Quem vê</span>
            </button>
            {compartilhando && <Compartilhar escrito publico={publico} pessoas={pessoas} mudar={compartilhar} />}
          </span>
        ) : (
          <span className={`escrita-visivel ${publico ? 'publico' : ''}`} title={publico ? 'Visível para a equipe' : 'Fechado: só quem foi chamado vê'}>
            <Icone nome={publico ? 'olho' : 'cadeado'} tam={14} traco={2} /> <span className="visibilidade-nome">{publico ? 'Visível para a equipe' : 'Fechado'}</span>
          </span>
        )}
        {/* o menu do roteiro (#231): a folha (#460), o exportar e o descartar, como o "···" da revisão */}
        <div className="exportar escrita-menu" ref={caixaDoMenu}>
          <button type="button" id="escrita-mais" className="botao-icone mais-acoes" aria-haspopup="menu" aria-expanded={menuAberto} title="Mais ações do roteiro: exportar, imprimir, descartar" aria-label="Mais ações do roteiro" onClick={() => setMenuAberto((v) => !v)}>
            <span aria-hidden="true">···</span>
          </button>
          {menuAberto && (
            <div ref={menuQueSai} className="menu menu-exportar" role="menu" aria-label="O roteiro">
              {/* abaixo de 1000 px e no celular, a Decupagem abre daqui, na folha que sobe; é o primeiro item */}
              {!decupagemNaLateral && editor && (
                <button type="button" role="menuitem" className="menu-item escrita-item-decupagem" onClick={() => (setMenuAberto(false), setDecupagemAberta(true))}>
                  <span className="selo">
                    <Icone nome="decupagem" tam={14} traco={2} />
                  </span>
                  <span className="menu-texto">Decupagem</span>
                </button>
              )}
              {!decupagemNaLateral && editor && <div className="menu-sep" />}
              {/* no envio (#197), o caminho para o texto de agora, para quem escreve no roteiro (#460: no "···") */}
              {envio?.escreve && abrirOEscrito && (
                <button type="button" role="menuitem" className="menu-item alto escrita-ao-vivo" onClick={() => abrirOEscrito(inicial.id)}>
                  <span className="selo"><Icone nome="lapis" tam={15} traco={2} /></span>
                  <span className="menu-texto">
                    <strong>O texto de agora</strong>
                    <small>O roteiro como está sendo escrito, depois deste envio</small>
                  </span>
                </button>
              )}
              {envio?.escreve && abrirOEscrito && <div className="menu-sep" />}
              <ExportarNoMenu nome={nomeDoArquivoDoEscrito(meta)} visao={visao} exportar={(saida) => void exportarComo(saida)} />
              {comoDescarta && <div className="menu-sep" />}
              {/* 19/12/2026: uma linha só; o que acontece fica na dica (e a caixinha do desfazer aparece depois) */}
              {comoDescarta && <button type="button" role="menuitem" className="menu-item escrita-descartar" title={comoDescarta === 'apagar' ? 'Sai de Roteiros para todos; dá para desfazer logo depois' : 'Ainda não foi enviado: sai de Roteiros; dá para desfazer logo depois'} onClick={descartarAgora}>
                <span className="selo"><Icone nome="lixo" tam={15} traco={2} /></span>
                <span className="menu-texto">{comoDescarta === 'apagar' ? 'Apagar o roteiro' : 'Descartar o roteiro'}</span>
              </button>}
            </div>
          )}
        </div>
        {/* #425: o Mandar para aprovar, no lugar do Enviar (que volta depois de aprovado); espera o texto salvo */}
        {podeMandar && (
          <button type="button" className="botao primario escrita-enviar escrita-mandar" disabled={!liberado || !!aprovacao.agindo} aria-haspopup="dialog" aria-expanded={!!resumoDoMandar} data-falta={faltas.join(' ') || undefined} title={motivoDaFalta(faltas) || undefined} onClick={(e) => mandar(e.currentTarget)}>
            <Icone nome="enviar" tam={14} traco={2} />
            <span className="escrita-enviar-nome">{aprovacao.agindo === 'mandar' ? 'Mandando…' : 'Mandar para aprovar'}</span>
          </button>
        )}
        {/* #194: o Enviar (e o Ctrl+Enter), na ponta */}
        {podeEnviar && (
          <button type="button" ref={botaoEnviar} className="botao primario escrita-enviar" disabled={!liberado} aria-keyshortcuts="Control+Enter" title={`${estadoDoEscrito === 'enviado' ? 'Enviar a versão nova' : 'Enviar para a fila'} (${atalho('Mod-Enter')})`} onClick={() => abrirEnviar()}>
            <Icone nome="enviar" tam={14} traco={2} />
            <span className="escrita-enviar-nome">Enviar</span>
          </button>
        )}
      </div>
      {/* #425: a faixa da aprovação: o estado e, para quem aprova, o Aprovar e o Reprovar */}
      {comServidor && (
        <FaixaDaAprovacao
          aprovacao={aprovacao.aprovacao}
          podeAprovar={aprovacao.podeAprovar}
          agir={decidir}
          agindo={aprovacao.agindo}
          erro={aprovacao.erro}
          comentariosAbertos={abertos}
          anterior={ehReaprovacao(aprovacao.aprovacao) || (estadoDaAprovacao === 'em-aprovacao' && estadoDoEscrito === 'enviado') ? meta : null}
          // #460: para quem aprova, a claquete, o tempo e as mudanças desde a leitura; na Folha, presa no alto
          cabecalho={aprovacao.podeAprovar ? <CabecalhoDoAprovador editor={editor} pronto={liberado} meta={{ titulo: meta.titulo, praca: pracaTrocada || meta.praca, duracaoAlvoSeg: meta.duracaoAlvoSeg }} leitura={estadoDaAprovacao === 'em-aprovacao' ? aprovacao.leitura : null} /> : undefined}
          naFolha={naFolha}
          polegar={celular && naFolha}
        />
      )}
      {nascendo && <FaixaDaRecusa motivo={recusa} tentar={nascendo.tentarJa} />}
      <FaixaDoApagado lapide={apagado} texto={apagado ? exportar(nucleo.naTela()).texto.completo : ''} />
      {(envio || !escreve) && !apagado && <AvisoDeLeitura envio={envio} autor={autor} />}
      {editor && escreve && !naFolha && <LinhaDosPalpitesDaFolha editor={editor} pedido={colou} avisar={avisar} />}
      {/* a grade com a Dock (#612): as colunas medidas pela janela, no estilo, e as marcas que o CSS da Dock lê */}
      <main className="escrita" style={editor ? estadoDaFolha.grade.estilo : undefined} {...(editor ? estadoDaFolha.grade.dados : {})}>
        {/* a Dock (Jean, 19/12: "Trazer a Dock pra web") e o minimapa, antes da folha como na tela, para o Tab seguir a
            ordem dela (#628); o CSS dá a coluna de cada um na grade */}
        {editor && <DockDoEditor />}
        {/* #460: o minimapa, as páginas A4 e a grade dos pontos, fora do texto */}
        {editor && <ForaDaFolha editor={editor} visao={visao} naFolha={naFolha} celular={celular} artigo={artigo} mapa={estadoDaFolha.folha.mapa.ligado} />}
        <article ref={setArtigo} data-visao={visao} className={`folha-escrita${naFolha ? ' modo-folha' : ''}${vazia ? ' vazia' : ''}${escreve ? '' : ' so-leitura'}${liberado ? '' : ' chegando'}`} aria-label={envio ? 'O último envio do roteiro' : 'Roteiro sendo escrito'} aria-busy={!liberado}>
          {/* a Decupagem do zero (19/12), no workspace Decupagem: em cima da folha, antes do título */}
          {editor && <DecupagemNaFolha />}
          {/* 19/12/2026: a barra fina do preenchimento da claquete, no alto da folha */}
          {editor && !naFolha && <ProgressoDaClaquete meta={meta} editor={editor} ir={escreve && liberado ? irAoCampoDaClaquete : undefined} />}
          <CabecaDaFolha
            meta={meta}
            estadoDoEscrito={estadoDoEscrito}
            estadoDaAprovacao={estadoDaAprovacao}
            campoDoTitulo={titulo}
            tituloEditavel={escreve && liberado}
            pedeOTitulo={pedeOTitulo}
            // na sala, o título vai pelo mapa "meta" dela, ao vivo para quem está junto
            // 19/12/2026: sem praça ainda, a da claquete do título (ou a única de quem escreve) entra junto
            mudarTitulo={mudarTitulo}
            irParaOTexto={() => {
              if (!editor) return;
              largarOEnterSegurado();
              focarJa(editor, 'start');
            }}
            naFolha={naFolha}
            ultimoAprovado={!!envio}
            claquetes={claquetes}
            roteiro={inicial.id}
          />
          {/* a margem fica à esquerda do texto, com o tipo de cada trecho (e o "?" do palpite, #190); os balões de
              comentário (#192) ficam à direita */}
          <div className="folha-escrita-corpo" data-margem="tipos" ref={corpo}>
            {visao === 'colunas' && (
              <div className="cabeca-das-colunas" aria-hidden="true">
                <span>Vídeo</span>
                <span>Áudio</span>
              </div>
            )}
            <EditorContent editor={editor} />
            {/* #195: na folha vazia, começar de um arquivo ou de um texto colado */}
            {escreve && <ComecarNaFolha corpo={corpo} vazia={vazia} pode={liberado && !!editor} receber={receberDeFora} falhou={avisar} ultimo={aPartirDoUltimo} />}
            {comenta && <ComentariosDaFolha id={inicial.id} comentarios={comentarios} editor={editor} eu={pessoa} avisar={avisar} pedido={pedidoDeComentario} contar={setAbertos} contarSugestoes={setSugestoes} guardarAncoras={!envio} />}
            {editor && <EscritaNaFolha editor={editor} escreve={escreve} palpites={!envio} ponte={ponte} arteAberta={arteAberta} abrirArte={setArteAberta} comentarOTexto={comentarOTexto} />}
          </div>
          {/* #460: na vista Folha, a Decupagem depois do texto, nas páginas */}
          {naFolha && editor && <DecupagemNoFimDaFolha editor={editor} versao={lida} origens={meta.origensDosTcs} />}
          {/* os comentários presos na folha e o expandir, no canto */}
          {editor && <PecasNoFimDaFolha />}
        </article>
        <LadoDaEscrita
          id={inicial.id}
          comEnvios={!envio && estadoDoEscrito === 'enviado' && comenta}
          vezDosEnvios={vezDosEnvios}
          aoLerEnvios={(e) => setUltimoEnvio(e.envios[0] ?? null)}
          editor={editor}
          escreve={escreve}
          arteAberta={arteAberta}
          abrirArte={setArteAberta}
          duracaoAlvoSeg={meta.duracaoAlvoSeg}
          edicao={!!envio}
          avisar={avisar}
          claquete={claquete}
          decupagem={decupagemNaLateral ? { lida, arrasta: escreve } : undefined}
        />
      </main>
      {editor && !decupagemNaLateral && <FolhaDaDecupagem editor={editor} lida={lida} aberta={decupagemAberta} fechar={() => setDecupagemAberta(false)} controle="escrita-mais" />}
      {editor && (
        <RodapeDaEscrita
          editor={editor}
          duracaoAlvoSeg={meta.duracaoAlvoSeg}
          escreve={escreve}
          comenta={comenta}
          // P31 (teste de uso, 19/12/2026): o "salvo" também no rodapé, sempre à vista
          salvo={escreve ? <MarcaDeSalvo key={piscouOSalvo} marca={marca} semConexao={gravacao === 'sem-conexao'} className={`rodape-salvo${piscouOSalvo ? ' pisca' : ''}`} /> : undefined}
        />
      )}
      {/* a barra da seleção, o buscar e as teclas da folha */}
      {editor && <PecasPorCimaDaFolha />}
      {/* #198: no celular, a escrita no pé da tela, acima do teclado */}
      {/* no envio do roteiro fechado (#197), quem não escreve nem comenta só lê: sem a barra */}
      {/* #460: a edição só lê o último aprovado: sem a barra de escrever (comenta pelo botão da barra de cima) */}
      {editor && comPolegar && (
        <BarraDoPolegar
          editor={editor}
          escreve={escreve}
          pronto={liberado}
          programa={() => metaDeAgora().programa}
          comentar={comentarOTexto}
          enviar={podeEnviar ? { abrir: abrirEnviar, pode: liberado, enviado: estadoDoEscrito === 'enviado' } : podeMandar ? { abrir: mandar, pode: liberado && !aprovacao.agindo, enviado: false, rotulo: 'Mandar para aprovar', nome: 'Mandar' } : undefined}
        />
      )}
      {resumoDoMandar && editor && podeMandar && (
        <MandarDaFolha
          editor={editor}
          ancora={resumoDoMandar}
          celular={celular}
          meta={meta}
          siglas={siglasDasPracas(pracasRegistradas())}
          comentariosAbertos={abertos}
          origem={aPartirDoUltimo.origem}
          pronto={liberado && marca === 'salvo' && !aprovacao.agindo}
          mudarDuracao={liberado ? (seg) => nucleo.mudarMeta({ duracaoAlvoSeg: seg }) : undefined}
          avisar={avisar}
          ir={irAoQueFalta}
          mandar={(comPalpites) => {
            // P2: os trechos vazios saem ao mandar; com o que mudou agora, o mandar espera gravar
            const tirou = tirarTrechosVazios(editor);
            if (comPalpites || tirou) setMandarAoGravar(true);
            else mandarDeVez();
          }}
          fechar={() => setResumoDoMandar(null)}
        />
      )}
      {enviando && enviar && (
        <PainelDoEnviar
          origem={origemDoEnviar.current ?? botaoEnviar.current}
          escrito={enviando}
          // o último envio ainda não lido: a letra e a versão que a folha já sabe
          ultimo={estadoDoEscrito === 'enviado' ? (ultimoEnvio ?? { n: 0, em: '', por: { nome: '', email: '' }, motivo: '', claquete: meta.claquete, ...letraEVersaoDoRoteiro(meta) }) : null}
          comentariosAbertos={abertos}
          sugestoesAbertas={sugestoes}
          enviar={(conferida, opcoes) => enviar(enviando, conferida, { ...opcoes, jaEnviado: estadoDoEscrito === 'enviado' })}
          aoEnviar={aoEnviar}
          fechar={() => setEnviando(null)}
        />
      )}
    </div>
    </ContextoDaFolha.Provider>
  );
}
