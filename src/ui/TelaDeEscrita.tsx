import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { EditorContent } from '@tiptap/react';
import { armazenamento, descartarRoteiro, guardarOriginal, lerUltimoEnvio, type Leitura, type UltimoEnvio } from '../dados/armazenamento';
import { descarteDoEscrito, tituloParaMostrar } from '../modelo/escrito';
import type { ParaDescartar } from './descartarRoteiro';
import { prepararColagem, Teclado } from '../editor/extensoes';
import { Escrita, type PonteDaEscrita } from '../editor/escrita';
import { ColagemNaEscrita } from '../editor/colagem';
import { ComecarNaFolha, type ComecoLido } from './ComecarDeFora';
import { Colunas, mudarVisao, type Visao } from '../editor/colunas';
import { exportar } from '../modelo/exportar';
import type { Meta, Pessoa, Roteiro } from '../modelo/tipos';
import { casoDaLeitura, LinkQuebrado } from './LinkQuebrado';
import { Compartilhar, type Convite } from './Compartilhar';
import { ComentariosDaFolha } from './ComentariosDaFolha';
import { ComentariosNoTexto } from '../editor/comentarios';
import { ArtesDaEscrita, BarraDoPolegar, EscritaNaFolha, RodapeDaEscrita } from './EscritaNaFolha';
import { useAcabouDeMudar, useDecupagemCabeAoLado, useMargemCabeComADecupagem, useTelaDeCelular } from './faixa';
import { DecupagemAoLado, DivisorDaDecupagem, FolhaDaDecupagem, MARGEM_DOS_BALOES, MINIMO_DA_FOLHA, useDecupagem } from './DecupagemAoLado';
import { useColunaQueCabe } from './colunaQueCabe';
import { MinimapaDoRoteiro } from './MinimapaDoRoteiro';
import { BotaoDeVoltar, MarcaDeSalvo, SeletorDePraca } from './pecas';
import { SeletorComIcones } from './IconeDoSeletor';
import { Icone } from './icones';
import { atalho, ATALHO_DE_COMENTAR, baixar, dataPorExtenso, nomeDoArquivo, plural, quandoComecou, trocarComTransicao } from './util';
import { Presentes } from './Filmes';
import { useRoteiroAberto } from './roteiroAberto';
import { EnviosDaEscrita, PainelDoEnviar } from './EnviarDaEscrita';
import { FaixaDaAprovacao, useAprovacao } from './AprovacaoDoRoteiro';
import { ehReaprovacao, faltaParaMandar, motivoDaFalta, NOME_DA_APROVACAO, type FaltaParaMandar } from '../modelo/aprovacao';
import { pracasRegistradas, siglasDasPracas } from '../modelo/pracas';
import type { EnvioDoEscrito, EnvioFeito } from '../dados/armazenamento';
import { propostaDaClaquete, type ClaqueteConferida } from '../modelo/enviar';
import { editorDaPauta, programasConhecidos } from '../modelo/vocabularios';
import { texto as emTexto } from '../modelo/texto';
import { letraEVersaoDoRoteiro, marcaDaLetraEVersao } from '../modelo/letraEVersao';
import { NomeDaClaquete } from './Apelido';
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
   dos tipos, o menu do "/", os balões, a lista das artes e o rodapé). Os ganchos dos próximos tickets ficam marcados: a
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

/** As opções do seletor da folha (#231): a não escolhida mostra só o ícone (o nome no title e no aria-label). */
const VER = [
  { id: 'texto', nome: 'Texto', icone: 'corrido', dica: 'O texto corrido' },
  { id: 'colunas', nome: 'Colunas', icone: 'colunas', dica: 'Vídeo | áudio, como roteiro de TV' },
  { id: 'folha', nome: 'Folha', icone: 'arquivo', dica: 'Só a folha, com a cara do .docx' },
] as const;

/** Quanto a folha espera depois da última tecla para salvar. */
const SALVAR_MS = 600;

interface Props {
  id: string;
  /** de volta à lista de "Roteiros" */
  voltar: () => void;
  /** o rótulo do voltar: o destino ("Pauta", "Roteiros"…, #228); sem ele, "Roteiros" */
  rotuloDoVoltar?: string;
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

/** O minimapa da escrita não marca arte pendente (a arte sem tipo é da revisão). */
const SEM_PENDENTES: ReadonlySet<string> = new Set();

export function TelaDeEscrita({ id, voltar, rotuloDoVoltar, abrirNaRevisao, avisar, pessoa, topo, enviar, envio, abrirOEscrito, descartar }: Props) {
  const [leitura, setLeitura] = useState<Leitura | undefined>(undefined);
  const [ultimo, setUltimo] = useState<UltimoEnvio | undefined>(undefined);
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    let vivo = true;
    if (envio)
      void lerOEnvio(id).then((l) => {
        if (!vivo) return;
        setUltimo(l.envio);
        setLeitura(l.leitura);
      });
    else void armazenamento.ler(id).then((l) => vivo && setLeitura(l));
    return () => {
      vivo = false;
    };
  }, [id, tentativa, envio]);
  const deFora = !envio && leitura?.estado === 'ok' && !leitura.roteiro.escrito;
  useEffect(() => {
    if (deFora) abrirNaRevisao(id);
  }, [deFora, id, abrirNaRevisao]);

  if (leitura === undefined || deFora) return <div className="pagina">{topo}</div>;
  if (leitura.estado !== 'ok')
    return (
      <div className="pagina">
        {topo}
        <LinkQuebrado caso={casoDaLeitura(leitura)} voltar={voltar} tentar={() => setTentativa((n) => n + 1)} />
      </div>
    );
  return <Folha key={leitura.roteiro.id} inicial={leitura.roteiro} voltar={voltar} rotuloDoVoltar={rotuloDoVoltar} avisar={avisar} pessoa={pessoa} topo={topo} enviar={envio ? undefined : enviar} envio={ultimo} abrirOEscrito={abrirOEscrito} descartar={envio ? undefined : descartar} />;
}

/** "o 2º envio, V2, de 24 de novembro às 14:20, por Rita": o que a faixa do envio diz. */
const sobreOEnvio = (e: UltimoEnvio['envio']) => {
  const marca = marcaDaLetraEVersao(e);
  const hora = new Date(e.em).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const dia = new Date(e.em).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  return { marca, quando: `${dataPorExtenso(dia)} às ${hora}` };
};

function Folha({ inicial, voltar, rotuloDoVoltar, avisar, pessoa, topo, enviar, envio, abrirOEscrito, descartar }: { inicial: Roteiro; voltar: () => void; rotuloDoVoltar?: string; avisar: (t: string) => void; pessoa?: Pessoa; topo: ReactNode; enviar?: EnviarDaFolha; envio?: UltimoEnvio; abrirOEscrito?: (id: string) => void; descartar?: DescartarDaFolha }) {
  const meu = !envio && inicial.meu !== false;
  // a regra é do servidor (regraDoEscrito): o autor, o convidado que escreve, a coordenação e o administrador; o envio
  // lido pela Pauta (#197) é só de leitura, para todos
  const escreve = !envio && (meu || !!inicial.podeEditar);
  // os comentários são do roteiro escrito: o envio do roteiro fechado abre sem eles
  const comenta = !envio || envio.comenta;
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
  // os comentários (#192): o pedido do botão Comentar e quantos estão abertos
  const [pedidoDeComentario, setPedidoDeComentario] = useState(0);
  /** comentar o trecho selecionado (#192): o botão Comentar, o Ctrl+Alt+M e o "Comentário sobre o texto" do /comentario */
  const comentarOTexto = useCallback(() => setPedidoDeComentario((n) => n + 1), []);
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
  // ver (#193): a visão (texto ou colunas) e a Folha (#231, antes o modo limpo) são de cada um, não do roteiro
  // o envio pela Pauta (#197) abre nas colunas
  const visaoInicial: Visao = envio ? 'colunas' : 'texto';
  const [visao, setVisao] = useState<Visao>(visaoInicial);
  const [naFolha, setNaFolha] = useState(false);
  // o Roteiro aberto (#482): a sala ao vivo (#191), a gravação e o editor, montado pela peça única. A sala só existe com
  // o servidor; o exemplo do tour não chega aqui (ele não é escrito no PROMeiro). Quem só lê o roteiro que nunca teve
  // sala (o salvo antes do #191) lê o texto guardado, sem esperar quem escreve (#194). Na sala, quem grava o texto e a
  // meta é ela; o PUT leva quem vê
  const aberto = useRoteiroAberto({
    inicial,
    pessoa,
    comSala: armazenamento.tipo === 'servidor' && !inicial.semSala && !envio,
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
    editor: {
      extensoes: [
        // o teclado da escrita (#190) vem antes do da revisão: o "/", o Tab nos tipos, o Ctrl+U no trecho, as fichas
        Escrita.configure({ ponte: () => ({ ...ponte.current, enviar: enviarPelaTecla.current }), programa: () => metaDeAgora().programa }),
        // as colunas (#193): o lugar de cada trecho na grade vídeo | áudio, só decoração sobre o mesmo documento
        Colunas.configure({ inicial: visaoInicial }),
        Teclado.configure({ programa: () => metaDeAgora().programa }),
        // colar do Word no meio do texto (#195): linha a linha, com a arte inteira já do tipo arte
        ColagemNaEscrita,
        // o grifo dos trechos comentados (#192): decoração, o documento não muda
        ComentariosNoTexto,
      ],
      editavel: escreve,
      // a folha abre com o cursor no texto, pronta para digitar (o título fica no topo, opcional)
      autofocus: escreve ? 'end' : false,
      // #487 (ADR 0014): a dica de leitura "no card: X" depois da arte cujo nome no card é outro; o texto não muda
      dicasNoCard: armazenamento.tipo === 'servidor' && !envio,
      editorProps: {
        attributes: { class: 'texto texto-escrita', spellcheck: 'true', lang: 'pt-BR', 'aria-label': 'Texto do roteiro', ...(escreve ? {} : { 'aria-readonly': 'true' }) },
        transformPastedHTML: prepararColagem,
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
  const metaDeAgora = () => nucleo.ler().meta;

  // o começo lido de um arquivo ou de um colado na folha vazia (#195): o texto com os tipos e as artes, o título (se
  // ainda não há) e os campos de fora da meta; o original fica guardado no roteiro
  const corpo = useRef<HTMLDivElement>(null);
  const receberDeFora = ({ comeco, arquivo, original }: ComecoLido) => {
    if (!editor) return;
    editor.chain().setContent(comeco.doc, true).focus('end').run();
    const novos: Partial<Meta> = { ...comeco.meta, ...(metaDeAgora().titulo.trim() || !comeco.titulo ? {} : { titulo: comeco.titulo }) };
    nucleo.mudarMeta(novos);
    if (arquivo) void guardarOriginal(inicial.id, arquivo, original).catch(() => {});
    const trechos = (comeco.doc.content ?? []).filter((p) => (p.content ?? []).length).length;
    avisar(`${arquivo ? arquivo.name : 'O texto colado'} entrou na folha: ${plural(trechos, 'trecho', 'trechos')}, ${plural(comeco.nArtes, 'arte', 'artes')}.`);
  };

  // a aprovação (#425): a faixa no topo e o Mandar para aprovar no lugar do Enviar. #426: aprovado, o roteiro vai sozinho
  // para a fila e a Produção nasce; o Enviar fica só para o escrito enviado antes da aprovação existir
  const comServidor = armazenamento.tipo === 'servidor' && !envio;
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
  const mandar = () => {
    const falta = faltaParaMandar(metaDeAgora(), siglasDasPracas(pracasRegistradas()));
    if (falta.length) {
      avisar(motivoDaFalta(falta));
      setPedidas(falta);
      if (falta[0] === 'titulo') titulo.current?.focus();
      else document.querySelector<HTMLButtonElement>('.folha-escrita-praca .escolha-no-balao')?.focus();
      return;
    }
    void aprovacao.agir('mandar').then((ok) => ok && avisar(`${tituloParaMostrar(metaDeAgora())} foi para aprovação.`));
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
  enviarPelaTecla.current = podeEnviar && !enviando ? () => (abrirEnviar(), true) : undefined;
  useEffect(() => {
    if (!podeEnviar || enviando) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.defaultPrevented) return;
      e.preventDefault();
      abrirEnviar();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [podeEnviar, enviando, abrirEnviar]);
  const aoEnviar = (feito: EnvioFeito) => {
    setEstadoDoEscrito('enviado');
    // a claquete, a letra e a versão são do envio; o resto da meta continua o da folha
    const { claquete, programa, tipoPrograma, dataExibicao, editor: ed, letra, versao, status } = feito.escrito.meta;
    nucleo.receberMeta({ claquete, programa, tipoPrograma, dataExibicao, editor: ed, letra, versao, status });
    setVezDosEnvios((n) => n + 1);
    const marca = marcaDaLetraEVersao(feito.envio);
    avisar(feito.substituiu ? `${feito.envio.claquete}${marca ? ` · ${marca}` : ''} está na fila, no lugar do envio anterior${feito.cardHerdado ? ', com o card dele' : ''}.` : `${feito.envio.claquete} está na fila da arte.`);
  };

  // o título cresce com o texto, sem barra de rolagem
  const medirOTitulo = useCallback(() => {
    const t = titulo.current;
    if (!t) return;
    t.style.height = 'auto';
    t.style.height = `${t.scrollHeight}px`;
  }, []);
  // na Folha (#193), a letra do título muda: a altura acompanha
  useLayoutEffect(medirOTitulo, [meta.titulo, naFolha, medirOTitulo]);
  // a folha muda de largura (a decupagem ao lado, o divisor, a janela): o título quebra em outro lugar
  useEffect(() => {
    const t = titulo.current;
    if (!t || typeof ResizeObserver === 'undefined') return;
    let largura = t.clientWidth;
    const ro = new ResizeObserver(() => {
      if (t.clientWidth === largura) return;
      largura = t.clientWidth;
      medirOTitulo();
    });
    ro.observe(t);
    return () => ro.disconnect();
  }, [medirOTitulo]);

  const mudarTitulo = (valor: string) => {
    const t = valor.replace(/\n/g, ' ');
    // na sala, o título vai pelo mapa "meta" dela, ao vivo para quem está junto
    nucleo.mudarMeta({ titulo: t });
  };
  const compartilhar = (todos: boolean, lista: Convite[]) => {
    setPublico(todos);
    setPessoas(lista);
    nucleo.mudou();
  };
  // Texto | Colunas: a grade vem da decoração e a tela muda junto, no mesmo instante, para o FLIP medir o lugar final
  const trocarVisao = (v: Visao) => {
    if (!editor || v === visao) return;
    mudarVisao(editor, v, () => flushSync(() => setVisao(v)));
  };
  // a Folha entra e sai numa transição da página (a folha muda de cara no lugar); com o movimento reduzido, direto
  const alternarFolha = useCallback(() => trocarComTransicao(() => setNaFolha((v) => !v)), []);
  // o seletor único (#231): Texto e Colunas saem da Folha (na transição dela) e escolhem a visão; a Folha fica na visão
  const ver = (o: 'texto' | 'colunas' | 'folha') => {
    if (o === 'folha') {
      if (!naFolha) alternarFolha();
      return;
    }
    if (naFolha) trocarComTransicao(() => setNaFolha(false));
    trocarVisao(o);
  };
  const vendo = naFolha ? 'folha' : visao;
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      // Ctrl+Shift+L (⌘⇧L no Mac), também com o cursor no texto
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.code === 'KeyL') {
        e.preventDefault();
        alternarFolha();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [alternarFolha]);
  // o .docx sai igual à Folha da visão de agora
  const baixarDocx = async () => {
    try {
      const r = nucleo.roteiro();
      const blob = await (await import('./exportarDocx')).gerarDocx(exportar(r), { folha: visao });
      baixar(blob, `${nomeDoArquivo(r.meta)}.docx`);
    } catch (e) {
      avisar((e as Error).message || 'Não consegui gerar o .docx.');
    }
  };

  // descartar (#231): o autor, o próprio antes do Enviar; quem apaga o de outra pessoa, qualquer um. Vai ao desfazer do
  // App, e a folha volta à lista
  const comoDescarta = descartar ? descarteDoEscrito({ autor: meu, estado: estadoDoEscrito, apaga: descartar.apaga }) : null;
  const [menuAberto, setMenuAberto] = useState(false);
  const caixaDoMenu = useRef<HTMLDivElement>(null);
  // a Decupagem (a C do protótipo do editor, #460): de 1000 px para cima, sempre ao lado da folha (com ou sem TC), com os
  // outros cartões da lateral atrás de um botão; abaixo, na folha que sobe pelo "···"
  const decupagem = useDecupagem(editor);
  const cabeAoLado = useDecupagemCabeAoLado();
  const decupagemAoLado = cabeAoLado && !naFolha;
  const decupagemPeloMenu = !!editor && !cabeAoLado && !naFolha;
  // de 1600 px para cima, a margem dos balões de comentário volta ao lado da folha; na troca, as colunas deslizam
  const margemCabe = useMargemCabeComADecupagem();
  const margemAoLado = decupagemAoLado && margemCabe;
  const trocandoAMargem = useAcabouDeMudar(margemAoLado);
  const [cartoes, setCartoes] = useState(false);
  const [decupagemAberta, setDecupagemAberta] = useState(false);
  const colunaDaDecupagem = useRef<HTMLElement>(null);
  // a coluna cabe de onde começa até acima do "?" do canto (o pé, 58 px, e o botão, 30 px, com a folga)
  useColunaQueCabe(colunaDaDecupagem, colunaDaDecupagem, decupagemAoLado, { alto: 16, pe: 100 });
  // o botão dos outros cartões da lateral diz o que há neles
  const comEnvios = estadoDoEscrito === 'enviado' && comenta;
  const botaoDosCartoes = cartoes ? (comEnvios ? 'Esconder os envios e as artes' : 'Esconder as artes') : comEnvios ? 'Envios e artes' : 'Artes';
  useEffect(() => {
    if (!menuAberto) return;
    const fora = (e: PointerEvent) => !caixaDoMenu.current?.contains(e.target as Node) && setMenuAberto(false);
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setMenuAberto(false);
    window.addEventListener('pointerdown', fora, true);
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('pointerdown', fora, true);
      window.removeEventListener('keydown', tecla);
    };
  }, [menuAberto]);
  const descartado = useRef(false);
  const descartarAgora = () => {
    if (!descartar || !comoDescarta) return;
    descartado.current = true;
    setMenuAberto(false);
    descartar.pedir({ id: inicial.id, nome: tituloParaMostrar(metaDeAgora()), apagar: comoDescarta === 'apagar' });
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
        descartarRef.current?.pedir({ id, nome: '', emBranco: true });
      }, 0);
    };
  }, [inicial.id]);

  // o painel de quem vê fecha no clique fora e no Esc
  const caixaDoPainel = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!compartilhando) return;
    // o balão de escolher (a EscolhaNoBalao do acesso, #264) mora no corpo da página, fora do painel
    const fora = (e: PointerEvent) => !caixaDoPainel.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest?.('.cfg-escolher') && setCompartilhando(false);
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setCompartilhando(false);
    window.addEventListener('pointerdown', fora, true);
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('pointerdown', fora, true);
      window.removeEventListener('keydown', tecla);
    };
  }, [compartilhando]);

  const autor = inicial.criadoPor?.nome ?? meta.redator;
  const visibilidade = publico ? 'Visível para a equipe' : pessoas.length ? `Fechado · ${pessoas.length === 1 ? '1 convidado' : `${pessoas.length} convidados`}` : 'Fechado';

  return (
    <div className={`pagina pagina-escrita${naFolha ? ' modo-folha' : ''}${celular && !naFolha && (escreve || comenta) ? ' com-polegar' : ''}${decupagemAoLado ? ` com-decupagem${cartoes ? ' com-cartoes' : ''}${trocandoAMargem ? ' trocando-a-margem' : ''}` : ''}`} data-visao={visao}>
      {/* na Folha, só a folha: o topo, a barra, as artes e o rodapé saem; fica o caminho de volta */}
      {naFolha && (
        <div className="sair-da-folha" role="toolbar" aria-label="Folha">
          <button type="button" className="botao-texto" onClick={() => void baixarDocx()}>
            <Icone nome="baixar" tam={14} traco={2} /> .docx
          </button>
          <button type="button" className="botao" onClick={alternarFolha}>
            Sair da Folha <kbd>{atalho('Mod-Shift-l')}</kbd>
          </button>
        </div>
      )}
      {topo}
      <div className="escrita-barra" role="toolbar" aria-label="O roteiro">
        {/* #345: o mesmo voltar da revisão (a peça `BotaoDeVoltar`) */}
        <BotaoDeVoltar rotulo={rotuloDoVoltar ?? 'Roteiros'} voltar={voltar} className="escrita-voltar" />
        {escreve ? (
          <MarcaDeSalvo marca={marca} semConexao={gravacao === 'sem-conexao'} className="escrita-salvo" />
        ) : (
          <span className="escrita-so-lendo-curto">só lendo</span>
        )}
        <span className="espaco" />
        {/* #192: comentar o trecho selecionado (também Ctrl+Alt+M), para toda pessoa que lê o roteiro */}
        {comenta && (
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
            {abertos > 0 && <span className="escrita-comentar-conta" aria-label={`${abertos} abertos`}>{abertos}</span>}
          </button>
        )}
        {/* quem mais está no roteiro agora (#191): as bolinhas da mesma peça da prévia, com as iniciais na cor de cada um */}
        <span className="escrita-presentes" aria-live="polite">
          <Presentes pessoas={presentes} texto />
        </span>
        {/* no envio (#197), o caminho para o texto de agora, para quem escreve no roteiro */}
        {envio?.escreve && abrirOEscrito && (
          <button type="button" className="botao-texto escrita-ao-vivo" onClick={() => abrirOEscrito(inicial.id)}>
            <Icone nome="lapis" tam={14} /> <span className="escrita-ao-vivo-nome">O texto de agora</span>
          </button>
        )}
        {envio ? null : meu ? (
          <span className="compartilhar escrita-visibilidade" ref={caixaDoPainel}>
            <button type="button" className={`visibilidade ${publico ? 'publico' : ''}`} aria-haspopup="dialog" aria-expanded={compartilhando} onClick={() => setCompartilhando((v) => !v)}>
              <Icone nome={publico ? 'olho' : 'cadeado'} tam={14} traco={2} />
              <span className="visibilidade-nome">{visibilidade}</span>
            </button>
            {compartilhando && <Compartilhar escrito publico={publico} pessoas={pessoas} mudar={compartilhar} />}
          </span>
        ) : (
          <span className={`escrita-visivel ${publico ? 'publico' : ''}`}>
            <Icone nome={publico ? 'olho' : 'cadeado'} tam={14} traco={2} /> {publico ? 'Visível para a equipe' : 'Fechado'}
          </span>
        )}
        {/* o menu do roteiro (#231): o descartar, como o "···" da revisão, e a decupagem onde ela não cabe ao lado */}
        {(comoDescarta || decupagemPeloMenu) && (
          <div className="exportar escrita-menu" ref={caixaDoMenu}>
            <button type="button" id="escrita-mais" className="botao-icone mais-acoes" aria-haspopup="menu" aria-expanded={menuAberto} title="O roteiro" aria-label="O roteiro" onClick={() => setMenuAberto((v) => !v)}>
              <span aria-hidden="true">···</span>
            </button>
            {menuAberto && (
              <div className="menu menu-exportar" role="menu" aria-label="O roteiro">
                {decupagemPeloMenu && (
                  <button type="button" role="menuitem" className="menu-item escrita-item-decupagem" onClick={() => (setMenuAberto(false), setDecupagemAberta(true))}>
                    <span className="selo"><Icone nome="relogio" tam={15} traco={2} /></span>
                    <span className="menu-texto">Decupagem</span>
                  </button>
                )}
                {decupagemPeloMenu && comoDescarta && <div className="menu-sep" />}
                {comoDescarta && (
                  <button type="button" role="menuitem" className="menu-item alto escrita-descartar" onClick={descartarAgora}>
                    <span className="selo"><Icone nome="lixo" tam={15} traco={2} /></span>
                    <span className="menu-texto">
                      <strong>{comoDescarta === 'apagar' ? 'Apagar o roteiro' : 'Descartar o roteiro'}</strong>
                      <small>{comoDescarta === 'apagar' ? 'Sai de Roteiros para todos; dá para desfazer logo depois' : 'Ainda não foi enviado: sai de Roteiros; dá para desfazer logo depois'}</small>
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        {/* #425: o Mandar para aprovar, no lugar do Enviar (que volta depois de aprovado); espera o texto salvo */}
        {podeMandar && (
          <button type="button" className="botao primario escrita-enviar escrita-mandar" disabled={!liberado || marca !== 'salvo' || !!aprovacao.agindo} data-falta={faltas.join(' ') || undefined} title={motivoDaFalta(faltas) || undefined} onClick={mandar}>
            <Icone nome="subir" tam={14} traco={2} />
            <span className="escrita-enviar-nome">{aprovacao.agindo === 'mandar' ? 'Mandando…' : 'Mandar para aprovar'}</span>
          </button>
        )}
        {/* #194: o Enviar (e o Ctrl+Enter), na ponta */}
        {podeEnviar && (
          <button type="button" ref={botaoEnviar} className="botao primario escrita-enviar" disabled={!liberado} aria-keyshortcuts="Control+Enter" title={`${estadoDoEscrito === 'enviado' ? 'Enviar a versão nova' : 'Enviar para a fila'} (${atalho('Mod-Enter')})`} onClick={() => abrirEnviar()}>
            <Icone nome="subir" tam={14} traco={2} />
            <span className="escrita-enviar-nome">Enviar</span>
          </button>
        )}
      </div>
      {/* #425: a faixa da aprovação: o estado e, para quem aprova, o Aprovar e o Reprovar */}
      {comServidor && <FaixaDaAprovacao aprovacao={aprovacao.aprovacao} podeAprovar={aprovacao.podeAprovar} agir={aprovacao.agir} agindo={aprovacao.agindo} erro={aprovacao.erro} comentariosAbertos={abertos} anterior={ehReaprovacao(aprovacao.aprovacao) || (estadoDaAprovacao === 'em-aprovacao' && estadoDoEscrito === 'enviado') ? meta : null} />}
      {envio && (
        <p className="escrita-so-lendo escrita-do-envio" role="status">
          <Icone nome="olho" tam={15} traco={2} />
          <span>
            Você está lendo <b>o último envio</b>
            {sobreOEnvio(envio.envio).marca && <> ({sobreOEnvio(envio.envio).marca})</>}, de {sobreOEnvio(envio.envio).quando}: a versão que vale para a edição. {envio.comenta ? 'Selecione um trecho para comentar.' : 'O roteiro está fechado: os comentários são de quem a redação convidou.'}
          </span>
        </p>
      )}
      {!escreve && !envio && (
        <p className="escrita-so-lendo" role="status">
          <Icone nome="olho" tam={15} traco={2} />
          <span>
            Você está <b>só lendo</b>: quem escreve é {autor || 'o redator'} e quem {autor ? 'ele ou ela' : 'ele'} convidar. Selecione um trecho para comentar.
          </span>
        </p>
      )}
      <main className="escrita">
        <article data-visao={visao} className={`folha-escrita${naFolha ? ' modo-folha' : ''}${vazia ? ' vazia' : ''}${escreve ? '' : ' so-leitura'}${liberado ? '' : ' chegando'}`} aria-label={envio ? 'O último envio do roteiro' : 'Roteiro sendo escrito'} aria-busy={!liberado}>
          <header className="folha-escrita-cabeca">
            <p className="folha-escrita-sobre">
              Roteiro <span aria-hidden="true">·</span> {estadoDaAprovacao && (estadoDoEscrito !== 'enviado' || estadoDaAprovacao !== 'aprovado') ? NOME_DA_APROVACAO[estadoDaAprovacao].toLowerCase() : estadoDoEscrito === 'enviado' ? <>enviado <span aria-hidden="true">·</span> <span className="folha-escrita-claquete"><NomeDaClaquete nome={meta.claquete} marca={marcaDaLetraEVersao(letraEVersaoDoRoteiro(meta))} /></span></> : 'sendo escrito'}
            </p>
            <textarea
              ref={titulo}
              className="folha-escrita-titulo"
              rows={1}
              value={meta.titulo}
              placeholder="Título do roteiro"
              aria-label="Título do roteiro"
              data-atencao={pedeOTitulo ? '' : undefined}
              aria-invalid={pedeOTitulo || undefined}
              readOnly={!escreve || !liberado}
              spellCheck
              lang="pt-BR"
              onChange={(e) => mudarTitulo(e.target.value)}
              onKeyDown={(e) => {
                // Enter e a seta para baixo levam ao texto, como no fim de uma linha
                if (e.key === 'Enter' || (e.key === 'ArrowDown' && e.currentTarget.selectionStart === e.currentTarget.value.length)) {
                  e.preventDefault();
                  editor?.commands.focus('start');
                }
              }}
            />
            <div className="folha-escrita-linha">
              <p className="folha-escrita-quem">
                {autor && <span>por {autor}</span>}
                {inicial.criadoEm && (
                  <span>
                    <span aria-hidden="true"> · </span>{quandoComecou(inicial.criadoEm)}
                  </span>
                )}
              </p>
              {/* #433, #435: a praça, no dropdown padrão dela (o `SeletorDePraca`, o mesmo da claquete), até a aprovação */}
              {!envio && <SeletorDePraca className="folha-escrita-praca" atencao={pedidas.includes('praca')} valor={pracaTrocada || (meta.praca ?? '')} escolher={podeMudarAPraca ? mudarPraca : undefined} travada={jaFoiAprovado ? 'fica travada depois da aprovação' : undefined} />}
            </div>
            {/* ver (#193, #231): um seletor só, Texto | Colunas | Folha, e o .docx à parte, igual à Folha */}
            <div className="escrita-ver" role="toolbar" aria-label="Ver o roteiro">
              <SeletorComIcones
                className="escrita-ver-seletor"
                rotulo="Ver o roteiro como"
                dado="ver"
                opcoes={VER.map((o) => ({ id: o.id, nome: o.nome, icone: <Icone nome={o.icone} tam={14} traco={2} />, dica: o.id === 'folha' ? `${o.dica} (${atalho('Mod-Shift-l')})` : o.dica }))}
                escolhida={vendo}
                escolher={ver}
              />
              <button type="button" className="botao-texto escrita-ver-docx" onClick={() => void baixarDocx()}>
                <Icone nome="baixar" tam={14} traco={2} /> .docx
              </button>
            </div>
          </header>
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
            {escreve && <ComecarNaFolha corpo={corpo} vazia={vazia} pode={liberado && !!editor} receber={receberDeFora} falhou={avisar} />}
            {comenta && <ComentariosDaFolha id={inicial.id} editor={editor} eu={pessoa} avisar={avisar} pedido={pedidoDeComentario} contar={setAbertos} contarSugestoes={setSugestoes} guardarAncoras={!envio} estreita={decupagemAoLado && !margemAoLado} />}
            {editor && <EscritaNaFolha editor={editor} escreve={escreve} ponte={ponte} arteAberta={arteAberta} abrirArte={setArteAberta} comentarOTexto={comentarOTexto} />}
          </div>
          {/* de 1000 px para cima, o minimapa à esquerda da folha (só com espaço para ele: 1360 px), com ou sem TC */}
          {decupagemAoLado && <MinimapaDoRoteiro corpo={corpo} pendentes={SEM_PENDENTES} versao={decupagem.vez} />}
        </article>
        {decupagemAoLado && <DivisorDaDecupagem minimoDaFolha={(visao === 'colunas' ? MINIMO_DA_FOLHA.colunas : MINIMO_DA_FOLHA.texto) + (margemAoLado ? MARGEM_DOS_BALOES : 0)} />}
        {/* ao lado da folha: a lista das artes (#190), e a decupagem na frente quando ela cabe */}
        <aside className="escrita-lado" aria-label="Ao lado do roteiro" ref={colunaDaDecupagem}>
          {decupagemAoLado && (
            <>
              <button type="button" className="botao decupagem-cartoes" aria-expanded={cartoes} onClick={() => setCartoes((v) => !v)}>
                <Icone nome={cartoes ? 'recolher' : 'expandir'} tam={14} traco={2} />
                {botaoDosCartoes}
              </button>
              <DecupagemAoLado editor={editor} tcs={decupagem.tcs} trechos={decupagem.trechos} />
            </>
          )}
          {/* o andamento da arte e os envios (#194), depois do primeiro Enviar */}
          {comEnvios && <EnviosDaEscrita id={inicial.id} vez={vezDosEnvios} aoLer={(e) => setUltimoEnvio(e.envios[0] ?? null)} />}
          {editor && <ArtesDaEscrita editor={editor} escreve={escreve} arteAberta={arteAberta} abrirArte={setArteAberta} />}
        </aside>
      </main>
      {editor && <RodapeDaEscrita editor={editor} escreve={escreve} comenta={comenta} />}
      {editor && decupagemPeloMenu && <FolhaDaDecupagem editor={editor} tcs={decupagem.tcs} trechos={decupagem.trechos} aberta={decupagemAberta} fechar={() => setDecupagemAberta(false)} controle="escrita-mais" />}
      {/* #198: no celular, a escrita no pé da tela, acima do teclado */}
      {/* no envio do roteiro fechado (#197), quem não escreve nem comenta só lê: sem a barra */}
      {editor && celular && !naFolha && (escreve || comenta) && (
        <BarraDoPolegar
          editor={editor}
          escreve={escreve}
          pronto={liberado}
          programa={() => metaDeAgora().programa}
          comentar={comentarOTexto}
          enviar={podeEnviar ? { abrir: abrirEnviar, pode: liberado, enviado: estadoDoEscrito === 'enviado' } : podeMandar ? { abrir: mandar, pode: liberado && marca === 'salvo' && !aprovacao.agindo, enviado: false, rotulo: 'Mandar para aprovar', nome: 'Mandar' } : undefined}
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
  );
}
