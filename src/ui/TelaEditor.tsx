import { duracaoLegivel } from '../modelo/trecho';
import { useCadastroDeAtracao } from './cadastroDeAtracao';
import { CaixinhaDoDesfazer } from './desfazer';
import { VersaoAberta } from './VersaoDoTexto';
import { fraseDaVersao, quemEAcaoDaVersao } from '../modelo/versoesDoTexto';
import type { ItemDoTempoComAcoes } from './LinhaDoTempoDoCard';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { useVagas, Vagas } from './vagas';
import { ArtesQueRecolhem, useArtesRecolhidas } from './ArtesQueRecolhem';
import { BalaoLigar } from './BalaoLigar';
import type { AtracaoNova } from './pecasDosCadastros';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import History from '@tiptap/extension-history';
import { redoDepth, undoDepth } from '@tiptap/pm/history';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import { ySyncPluginKey, yUndoPluginKey } from 'y-prosemirror';
import type { Transaction } from '@tiptap/pm/state';
import { abrirSala, corDe, ponteirosDaSala, type Sala } from '../dados/colaboracao';
import { useSalaAoVivo } from './salaAoVivo';
import { Ponteiros, useMeuPonteiro, type PonteiroDeAlguem, type PosicaoPonteiro } from './ponteiros';
import { meuCursor } from './cursores';
import { EtiquetasQueCabem } from './etiquetasQueCabem';
import { useAoMudar } from './aoVivo';
import { nomeDoCadastro } from '../modelo/nomeDoCadastro';
import { armazenamento, atracaoNoServidor, atualizarVocabulario, baixarOriginal, consultarAcervo, consultarPauta, mandarParaTrello, palpitesDoRedator, quemNosRoteiros, temConector, temTrello, type EnvioTrello, type Leitura, type PresencaNosRoteiros, type Resumo, type Versao } from '../dados/armazenamento';
import { casoDaLeitura, LinkQuebrado } from './LinkQuebrado';
import { Compartilhar, type Convite } from './Compartilhar';
import {
  atualizarMarca, dividirArte, extensoesDoRoteiro, limparMarcas, listarMarcas, marcaEm, marcarArte,
  marcarArte as marcarArteNoTexto, partesDaArte, prepararColagem, Reconhecimento, SoMarcas, Teclado, type MarcaNoDoc,
} from '../editor/extensoes';
import { alternarJaExiste, alvosDoTeclado, artesDoEnvio, artesForaDoCard, artesForaDoTextoDaRevisao, incluirForaDoTexto, tirarForaDoTexto, artesUnicas, chavesQueExistem, complexidadeDaArte, complexidadeDoRoteiro, exportar, listaDeArtes, marcarComplexidade, NOME_DA_COMPLEXIDADE, pendencias, pendenciasDetalhadas, quantasAProduzir, remarcar, subirComplexidade, TEXTO_CONFIRMAR_DATA, type Complexidade, type Saida } from '../modelo/exportar';
import { agruparPorDia, claqueteParaMostrar, pedeRevisao, pendentes, proximoParaRevisar } from './fila';
import { chaveDeArte } from '../modelo/diferencas';
import {
  ETIQUETAS, juntarTipos, metaVazia, NOMES_COLUNAS, nomesDosTipos, normalizarSubtipo, tiposDaArte, novoId, SUBTIPOS_ARTE, subtiposDeArte, type ArteDoAcervo, type Meta, type Pessoa, type Roteiro, type SubtipoArte,
} from '../modelo/tipos';
import { BotaoDeVoltar, BotaoDoTrello, Claquete, EscolhaDeNome, EscolhaDeTipo, MarcaDeSalvo, MenuDeOpcoes, Miniatura, PalpiteAMao, SugestoesEmBotoes, TextoDaClaquete, tracoDe, useSaida, type PalpiteNoCampo } from './pecas';
import { estadoDoRedator, paragrafosDoDoc, recusarPalpite, sugeridosDoMenu } from '../modelo/redator';
import { useTelaDeCelular } from './faixa';
import { Icone, Selo, type NomeIcone } from './icones';
import { Riscado } from './Riscado';
import { useCamadaDeRiscos, useDesdeDaMarca } from './riscos';
import { Fogo, FogoComTroca } from './fogo';
import { ehDocx, ehPdf, SeletorDoOriginal, VisorOriginal } from './VisorOriginal';
import { acharPrograma, atracoesDaKeyEmConflito, programasConhecidos, redatoresConhecidos, sugestoesDaData } from '../modelo/vocabularios';
import { atalho, baixar, copiarTexto, dataCurtaComDia, dataPorExtenso, nomeDoArquivo, plural, semMovimento } from './util';
import { ehDoTour, enviarExemplo } from '../tour/exemplo';
import { ajustarSelecao } from '../editor/selecao';
import { gestoNaLista, SEGURAR_MS } from './gestoNaLista';
import { enviadoNoTour, enviarNoTour } from '../tour/TourDaRevisao';
import { MarcaDaLetraEVersao, planilhaDaClaquete, SufixoDaClaquete } from './Apelido';
import { useColunaQueCabe } from './colunaQueCabe';
import { letraEVersaoDoRoteiro, marcaDaLetraEVersao } from '../modelo/letraEVersao';
import { apelidoDoRoteiro, useApelidos, versoesAMaoDoRoteiro } from '../dados/apelidos';
import { nomeNaTela, versoesDaChamada, versoesDoRoteiro } from '../modelo/versoesDoRoteiro';
import { diaEmSaoPaulo } from '../modelo/pauta';
import { cadeadoNaRevisao, versoesNaRevisao } from '../modelo/cadeado';
import { CadeadoDoTexto } from './CadeadoDoTexto';
import { ehAlteracao } from '../modelo/alteracoes';
import { AVISO_DA_PONTUACAO, pontuacaoSobrando } from '../modelo/marcaDaArte';
import { AvisoNaArte } from './ArteDaProducao';
import { ArtesDaRevisao, CaminhosDaRevisao, InformacoesDaRevisao, PessoasDaRevisao, useProducaoDoRoteiro } from './InformacoesDaRevisao';
import { abrirEscolhaDoRedator } from './redatorDaRevisao';
import { BlocosDaDecupagem } from './DecupagemDoRoteiro';
import { artesRecolhidas, escolhaDaFolha, funcaoDeQuemUsa, lembrarArtesRecolhidas, lembrarFolha } from '../dados/armazenamento';
import type { FolhaDoRoteiro } from '../modelo/folhaDoRoteiro';
import { FundoDasFolhas, SeletorDaFolha, useFolhasA4 } from './FolhasA4';
import { MaisArte, TituloDoCard } from './pecasDoCard';
import { GrifoDaPrioridade } from './GrifoDaPrioridade';
import { pracaNaRevisao } from '../modelo/pracaDaRevisao';
import { useSugestoesDaRevisao, type RastroDaRevisao } from './sugestoesDaRevisao';
import { novoRastro } from '../editor/sugestoes';
import { MinimapaDoRoteiro } from './MinimapaDoRoteiro';
import { trocarAFolha } from './trocaDaFolha';
import { ArtesMudadas, redecorarArtesMudadas } from '../editor/artesMudadas';
import { useArtesMudadas } from './useArtesMudadas';


/** No tour, quanto tempo o Enviar do exemplo mostra "Mandando…" antes de voltar para a fila. */
const MANDANDO_NO_TOUR_MS = 900;
/** No celular, quanto tempo a arte apontada na lista fica destacada no texto, e quanto leva para o destaque se desfazer. */
const DESTAQUE_NO_CELULAR_MS = 2200;
const DESFAZ_DESTAQUE_MS = 520;
/** No celular, o toque mais longo que ainda conta como toque (segurar é o começo da seleção do sistema). */
const TOQUE_MS = 400;

/* ---------- topo da folha: atração e praça ---------- */

/** Origem, timecode e fala de cada sonora: o que a edição precisa, fora do caminho da Arte. */
function Decupagem({ saida }: { saida: Saida }) {
  if (!saida.sonoras.length) return null;
  return (
    <section className="decupagem" aria-label="Decupagem">
      <div className="decupagem-topo">
        <div>
          <div className="rotulo">Para a edição</div>
          <h2>Decupagem</h2>
        </div>
      </div>
      <div className="rola">
        <table>
          <thead><tr><th /><th>TC</th><th>Origem</th><th>Fala</th></tr></thead>
          <tbody>
            {saida.sonoras.map((s) => (
              <tr key={s.ordem}>
                <td className="n">{s.ordem}</td>
                <td className="tc">{s.timecodeEntrada && <span>{s.timecodeEntrada}</span>}</td>
                <td className="orig">{s.origemOriginal || s.origem}</td>
                <td className="fala">{s.fala}<small>{[s.personagem, s.descricaoImagem].filter(Boolean).join(' · ')}</small></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ---------- menus ---------- */

interface ItemMenu {
  id: string;
  texto: string;
  icone?: NomeIcone;
  atalho?: string;
  separar?: boolean;
  sub?: boolean;
  acao: () => void;
}

/** Menu do botão direito. O foco continua no texto: as setas e o Enter são capturados aqui. */
function MenuEtiquetas({ editor, x, y, fechar }: { editor: Editor; x: number; y: number; fechar: () => void }) {
  const [ativo, setAtivo] = useState(0);
  const fazer = (f: () => void) => () => {
    f();
    fechar();
  };
  const itens: ItemMenu[] = [
    { id: 'arte', texto: 'Arte', icone: 'arte', atalho: atalho('Mod-u'), acao: fazer(() => marcarArte(editor)) },
    { id: 'limpar', texto: 'Limpar marcações', icone: 'borracha', separar: true, acao: fazer(() => limparMarcas(editor)) },
  ];
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const usar = () => {
        e.preventDefault();
        e.stopPropagation();
      };
      if (e.key === 'Escape') return usar(), fechar();
      if (e.key === 'ArrowDown') return usar(), setAtivo((i) => (i + 1) % itens.length);
      if (e.key === 'ArrowUp') return usar(), setAtivo((i) => (i <= 0 ? itens.length - 1 : i - 1));
      if (e.key === 'Enter') return usar(), itens[ativo].acao();
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  });
  return (
    <div className="menu" role="menu" aria-label="Marcar trecho" style={{ left: x, top: y }} onMouseDown={(e) => e.preventDefault()}>
      {itens.map((it, i) => (
        <div key={it.id} className="menu-grupo">
          {it.separar && <div className="menu-sep" />}
          <button role="menuitem" className={`menu-item ${ativo === i ? 'ativo' : ''}`} onMouseEnter={() => setAtivo(i)} onClick={it.acao}>
            <Selo nome={it.icone!} />
            <span className="menu-texto">{it.texto}</span>
            <span className="menu-atalho">{it.atalho}</span>
          </button>
        </div>
      ))}
    </div>
  );
}

/** Barra que aparece sobre a seleção. */
function BarraFlutuante({ editor, x, y }: { editor: Editor; x: number; y: number }) {
  return (
    <div className="barra-flutuante" role="toolbar" aria-label="Marcar trecho selecionado" style={{ left: x, top: y }} onMouseDown={(e) => e.preventDefault()}>
      <button className="bf-arte" title={`Arte (${atalho('Mod-u')})`} onClick={() => marcarArte(editor)}>
        <Icone nome="arte" tam={15} /> Arte
      </button>
    </div>
  );
}

/* ---------- no celular: marcar e desmarcar arte com o dedo ---------- */

/** Um trecho do texto, em posições do editor. */
type Trecho = { from: number; to: number };

/**
 * A seleção nativa do dedo, ajustada (palavras inteiras, um parágrafo só, sem a pontuação das pontas), em posições do
 * editor. O texto é só de leitura no celular, então a seleção vem do documento, não do estado do editor.
 */
function trechoDoDedo(editor: Editor): Trecho | null {
  const sel = document.getSelection();
  if (!sel || !sel.rangeCount || sel.isCollapsed) return null;
  const r = sel.getRangeAt(0);
  const { view } = editor;
  if (!view.dom.contains(r.startContainer) || !view.dom.contains(r.endContainer)) return null;
  let from: number, to: number;
  try {
    from = view.posAtDOM(r.startContainer, r.startOffset);
    to = view.posAtDOM(r.endContainer, r.endOffset);
  } catch {
    return null;
  }
  if (from > to) [from, to] = [to, from];
  // o texto de cada parágrafo que a seleção toca, com uma posição do editor por caractere (imagem e quebra viram espaço)
  const blocos: { inicio: number; texto: string }[] = [];
  editor.state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isTextblock) return true;
    let texto = '';
    node.forEach((filho) => void (texto += filho.isText ? filho.text! : ' '.repeat(filho.nodeSize)));
    blocos.push({ inicio: pos + 1, texto });
    return false;
  });
  if (!blocos.length) return null;
  const ponto = (i: number, pos: number) => ({ paragrafo: i, posicao: Math.max(0, Math.min(blocos[i].texto.length, pos - blocos[i].inicio)) });
  const t = ajustarSelecao(blocos.map((b) => b.texto), ponto(0, from), ponto(blocos.length - 1, to));
  if (!t) return null;
  const trecho = { from: blocos[t.paragrafo].inicio + t.ini, to: blocos[t.paragrafo].inicio + t.fim };
  // o trecho que já é arte não oferece "Arte" (desmarcar é tocando nela)
  const dentroDeUma = listarMarcas(editor.state.doc, 'arte').some((m) => m.from <= trecho.from && m.to >= trecho.to);
  return dentroDeUma ? null : trecho;
}

/**
 * O balão do celular (o botão "Arte" ou "Arte N · Desmarcar"): embaixo do trecho, centrado nele e dentro da tela.
 * Mora na área que rola com a página, então acompanha o trecho quando a página rola.
 */
function BalaoDoCelular({ editor, trecho, area, versao, rotulo, children }: { editor: Editor; trecho: Trecho; area: RefObject<HTMLDivElement | null>; versao: number; rotulo: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const caixaArea = area.current?.getBoundingClientRect();
    if (!el || !caixaArea) return;
    try {
      const ini = editor.view.domAtPos(trecho.from);
      const fim = editor.view.domAtPos(trecho.to);
      const r = document.createRange();
      r.setStart(ini.node, ini.offset);
      r.setEnd(fim.node, fim.offset);
      const linhas = [...r.getClientRects()].filter((c) => c.width > 0);
      const caixa = r.getBoundingClientRect();
      const ultima = linhas[linhas.length - 1] ?? caixa;
      const largura = el.offsetWidth;
      const x = Math.max(12, Math.min(caixa.left + caixa.width / 2 - largura / 2, document.documentElement.clientWidth - largura - 12));
      setPos({ x: x - caixaArea.left, y: ultima.bottom + 10 - caixaArea.top });
    } catch {
      setPos(null);
    }
  }, [editor, trecho.from, trecho.to, area, versao]);
  return (
    <div
      ref={ref}
      className="barra-flutuante balao-celular"
      role="toolbar"
      aria-label={rotulo}
      style={pos ? { left: pos.x, top: pos.y } : { left: 0, top: 0, visibility: 'hidden' }}
      // tocar no balão não desfaz a seleção do texto
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
    >
      {children}
    </div>
  );
}

/** Edição de uma marcação já feita: a da revisão e a da folha de escrita (#190). */
export function PopoverMarca({ editor, marca, x, y, fechar }: { editor: Editor; marca: MarcaNoDoc; x: number; y: number; fechar: () => void }) {
  const arte = marca.nome === 'arte';
  const pedacos = arte ? partesDaArte(marca.texto) : [];
  return (
    <div className="popover" role="dialog" aria-label="Editar marcação" style={{ left: x, top: y }}>
      <div className="popover-topo">
        <Selo nome={arte ? 'arte' : (marca.attrs.tipo as NomeIcone)} />
        <span className="rotulo">{arte ? 'Arte' : 'Etiqueta'}</span>
        {arte ? (
          <MenuDeOpcoes
            rotulo="Tipo de arte"
            multiplo
            valor={juntarTipos(tiposDaArte(marca.attrs.subtipo))}
            opcoes={[{ id: '', nome: 'Sem tipo' }, ...subtiposDeArte().map((s) => ({ id: s.id, nome: s.nome }))]}
            mudar={(v) => atualizarMarca(editor, marca, { subtipo: v, sugerido: false })}
          />
        ) : (
          <MenuDeOpcoes
            rotulo="Tipo de etiqueta"
            valor={String(marca.attrs.tipo)}
            opcoes={ETIQUETAS.map((s) => ({ id: s.id, nome: s.id === 'comentario' ? 'Recado' : s.nome }))}
            mudar={(v) => atualizarMarca(editor, marca, { tipo: v })}
          />
        )}
        <button className="botao-icone pequeno" aria-label="Fechar" onClick={fechar}><Icone nome="fechar" tam={14} /></button>
      </div>
      <input
        className="popover-obs"
        placeholder={arte ? 'Observação para a Arte (opcional)' : 'Observação (opcional)'}
        aria-label="Observação"
        value={marca.attrs.obs ?? ''}
        onChange={(e) => atualizarMarca(editor, marca, { obs: e.target.value })}
        onKeyDown={(e) => e.key === 'Enter' && fechar()}
      />
      <div className="popover-acoes">
        {pedacos.length > 1 && (
          <button className="botao-texto" title={pedacos.map((p) => p.texto).join(' · ')} onClick={() => (dividirArte(editor, marca), fechar())}>
            Dividir em {pedacos.length}
          </button>
        )}
        <span className="espaco" />
        <button className="botao-texto perigo" onClick={() => (atualizarMarca(editor, marca, null), fechar())}>Remover</button>
      </div>
    </div>
  );
}

/* ---------- compartilhar ---------- */


/* ---------- linha do tempo ---------- */

/** Arrastar para trás desfaz as edições desta sessão; para frente, refaz até o ponto atual. */
function LinhaDoTempo({ editor, versao }: { editor: Editor; versao: number }) {
  void versao; // recalcula a cada mudança no texto
  // com edição simultânea, a pilha é a do documento compartilhado e só guarda as edições desta pessoa
  const profundidade = (): [number, number] => {
    const gerente = (yUndoPluginKey.getState(editor.state) as { undoManager?: { undoStack: unknown[]; redoStack: unknown[] } } | undefined)?.undoManager;
    return gerente ? [gerente.undoStack.length, gerente.redoStack.length] : [undoDepth(editor.state), redoDepth(editor.state)];
  };
  const [feitas, refaziveis] = profundidade();
  const total = feitas + refaziveis;
  if (!total) return null;
  const ir = (alvo: number) => {
    let atual = profundidade()[0];
    for (let i = 0; i < 500 && atual !== alvo; i++) {
      if (!(alvo < atual ? editor.commands.undo() : editor.commands.redo())) break;
      const novo = profundidade()[0];
      if (novo === atual) break;
      atual = novo;
    }
  };
  return (
    <div className="linha-do-tempo" role="group" aria-label="Linha do tempo das edições">
      <button className="botao-icone pequeno" title={`Desfazer (${atalho('Mod-z')})`} aria-label="Desfazer" disabled={!feitas} onClick={() => ir(feitas - 1)}><Icone nome="desfazer" tam={15} /></button>
      <input
        type="range"
        min={0}
        max={total}
        step={1}
        value={feitas}
        aria-label="Voltar ou avançar nas edições"
        aria-valuetext={feitas === total ? 'ponto atual' : `${total - feitas} ${total - feitas === 1 ? 'edição' : 'edições'} atrás`}
        style={{ '--pos': `${(feitas / total) * 100}%` } as React.CSSProperties}
        onChange={(e) => ir(Number(e.target.value))}
      />
      <button className="botao-icone pequeno" title="Refazer" aria-label="Refazer" disabled={feitas === total} onClick={() => ir(feitas + 1)}><Icone nome="refazer" tam={15} /></button>
      <span className="ldt-texto">{feitas === total ? 'agora' : `${total - feitas} atrás`}</span>
    </div>
  );
}

/* ---------- ponteiros na sala ---------- */

function PonteirosDaSala({ sala, eu, editor }: { sala: Sala; eu: string; editor: Editor | null }) {
  const [lista, setLista] = useState<PonteiroDeAlguem[]>([]);
  useEffect(() => {
    const ler = () => setLista(ponteirosDaSala(sala, eu));
    // quem já estava na sala, parado, aparece logo ao entrar (sem esperar que mexa)
    ler();
    sala.provedor.awareness.on('change', ler);
    return () => sala.provedor.awareness.off('change', ler);
  }, [sala, eu]);
  // em cima do texto, o ponteiro vai junto da letra
  const resolver = useCallback(
    (p: PosicaoPonteiro) => {
      if (p.pos == null || !editor || editor.isDestroyed) return null;
      try {
        const c = editor.view.coordsAtPos(Math.max(0, Math.min(p.pos, editor.state.doc.content.size)));
        return { x: c.left + (p.dx ?? 0), y: c.top + (p.dy ?? 0) };
      } catch {
        return null;
      }
    },
    [editor],
  );
  const enviar = useMemo(() => (p: PosicaoPonteiro | null) => sala.provedor.awareness.setLocalStateField('ponteiro', p && { ...p, cursor: meuCursor(eu) }), [sala, eu]);
  const refinar = useCallback(
    (e: PointerEvent, p: PosicaoPonteiro): PosicaoPonteiro => {
      if (!editor || editor.isDestroyed || !(e.target as Element | null)?.closest?.('.texto')) return p;
      const achado = editor.view.posAtCoords({ left: e.clientX, top: e.clientY });
      if (!achado) return p;
      try {
        const c = editor.view.coordsAtPos(achado.pos);
        return { ...p, pos: achado.pos, dx: Math.round(e.clientX - c.left), dy: Math.round(e.clientY - c.top) };
      } catch {
        return p;
      }
    },
    [editor],
  );
  useMeuPonteiro(enviar, refinar);
  return <Ponteiros lista={lista} resolver={resolver} />;
}

/* ---------- tela ---------- */

export function TelaEditor({ id, voltar, rotuloDoVoltar = 'Fila', abrir, comparar, avisar, pessoa, cadastrarAtracao, buscarNaFila, abrirNaEscrita, topo }: { /** a barra do topo do app (#331): a mesma de todas as telas, com os caminhos, a lupa e o perfil; também no link quebrado (#264) */ topo?: ReactNode; id: string; voltar: () => void; /** o destino do voltar (#228, #240): de onde a pessoa veio; sem ele, a Fila */ rotuloDoVoltar?: string; abrir: (id: string) => void; comparar: (id: string) => void; avisar: (t: string) => void; pessoa?: Pessoa; cadastrarAtracao?: (claquete: string, nova?: AtracaoNova) => void; buscarNaFila?: (termo: string) => void; /** o roteiro ainda sendo escrito (#189) não está na revisão: abre na folha de escrita */ abrirNaEscrita?: (id: string) => void }) {
  const [leitura, setLeitura] = useState<Leitura | undefined>(undefined);
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    let vivo = true;
    void armazenamento.ler(id).then((l) => vivo && setLeitura(l));
    return () => {
      vivo = false;
    };
  }, [id, tentativa]);
  // o link da revisão de um roteiro sendo escrito (#189) leva à folha de escrita: ele só chega à revisão pelo Enviar
  const sendoEscrito = leitura?.estado === 'ok' && !!leitura.roteiro.escrito && !!abrirNaEscrita;
  useEffect(() => {
    if (sendoEscrito) abrirNaEscrita?.(id);
  }, [sendoEscrito, id, abrirNaEscrita]);

  if (leitura === undefined || sendoEscrito) return <div className="pagina" />;
  if (leitura.estado !== 'ok')
    return (
      <div className="pagina">
        {topo}
        <LinkQuebrado caso={casoDaLeitura(leitura)} voltar={voltar} buscar={buscarNaFila} abrir={abrir} tentar={() => setTentativa((n) => n + 1)} />
      </div>
    );
  return <Folha topo={topo} inicial={leitura.roteiro} voltar={voltar} rotuloDoVoltar={rotuloDoVoltar} abrir={abrir} comparar={comparar} avisar={avisar} pessoa={pessoa} cadastrarAtracao={cadastrarAtracao} />;
}

function Folha({ topo, inicial, voltar, rotuloDoVoltar, abrir, comparar, avisar, pessoa, cadastrarAtracao }: { topo?: ReactNode; inicial: Roteiro; voltar: () => void; rotuloDoVoltar: string; abrir: (id: string) => void; comparar: (id: string) => void; avisar: (t: string) => void; pessoa?: Pessoa; cadastrarAtracao?: (claquete: string, nova?: AtracaoNova) => void }) {
  const pessoaRef = useRef(pessoa);
  pessoaRef.current = pessoa;
  const mexeu = useRef(false);
  // roteiros de antes da claquete não têm os campos novos
  const [meta, setMeta] = useState<Meta>(() => ({ ...metaVazia(), ...inicial.meta }));
  // o original como chegou (Word ou PDF), ao lado do texto: para conferir o sublinhado do redator com as artes
  const temOriginal = ehDocx(inicial.original?.nome) || ehPdf(inicial.original?.nome);
  const [vista, setVista] = useState<'texto' | 'original'>('texto');
  const noOriginal = vista === 'original' && temOriginal;
  // a troca Marcações ⇄ Original (#306) são as Vagas: a página que sai fecha a vaga dela e a que entra abre a sua, nos
  // tempos e na curva da peça (com o movimento reduzido, direto). As duas ficam montadas: o editor não pode sair da
  // árvore, e o original, depois de aberto, não baixa nem desenha o Word de novo a cada troca
  const vagasDaVista = useVagas([noOriginal ? 'original' : 'texto'], (k) => k);
  // a vaga de cada vista: a classe da peça (entrando, saindo), escondida fora da tela e inerte enquanto fecha
  const vagaDaVista = (k: 'texto' | 'original') => {
    const v = vagasDaVista.find((x) => x.k === k);
    return { className: `vaga-y vista-do-${k} ${v?.estado ?? ''}`, hidden: !v, inert: v?.estado === 'saindo' || undefined };
  };
  const originalAberto = useRef(false);
  if (noOriginal) originalAberto.current = true;
  // a folha do texto (#257): a única ou as páginas A4, por pessoa
  const [folhaDoTexto, setFolhaDoTexto] = useState<FolhaDoRoteiro>(escolhaDaFolha);
  // #393: a coluna se corta e se separa nas páginas (e as páginas se juntam na coluna), com o bloco à vista no lugar
  const escolherAFolha = (f: FolhaDoRoteiro) => {
    if (f === folhaDoTexto) return;
    trocarAFolha(folhaRef.current, f === 'a4' ? 'separar' : 'juntar', () => flushSync(() => setFolhaDoTexto(f)));
    void lembrarFolha(f);
  };
  const folhaRef = useRef<HTMLElement>(null);
  // o texto da revisão não se digita: um aviso, no máximo a cada 6 s, para quem tentar
  const ultimoAvisoTexto = useRef(0);
  const avisoTexto = useRef(() => {});
  avisoTexto.current = () => {
    // o cadeado chacoalha a cada tentativa, para mostrar onde se destrava; o aviso escrito é que espera os 6 s
    if (temCadeadoRef.current) setChacoalhar((n) => n + 1);
    if (Date.now() - ultimoAvisoTexto.current < 6000) return;
    ultimoAvisoTexto.current = Date.now();
    avisar(temCadeadoRef.current ? 'Aqui o texto fica como chegou. Para mexer nele, abra o cadeado.' : 'Aqui o texto fica como chegou: dá para marcar e classificar as artes.');
  };
  // O cadeado (#188): destrava o texto só para quem o abriu (veja `cadeadoNaRevisao`). Vive só nesta tela: ao sair do
  // roteiro, a folha desmonta e o texto volta a travar
  const [destravado, setDestravado] = useState(false);
  const destravadoRef = useRef(destravado);
  destravadoRef.current = destravado;
  const temCadeadoRef = useRef(false);
  const [chacoalhar, setChacoalhar] = useState(0);
  /* A mudança de texto com o cadeado aberto passa como está: muda o texto do roteiro, que é o da fila. Na cópia de um
     Roteiro escrito no PROMeiro (#196, `escritoDe`), ela também entra no rastro e vai como sugestão ao redator (veja
     `useSugestoesDaRevisao`); no roteiro de fora, nada além disso. */
  const mudancaComCadeado = useRef<(tr: Transaction) => boolean>(() => true);
  const [docVersao, setDocVersao] = useState(0);
  // as Artes recolhem com a mesma escolha da lista das artes (a da folha de escrita); os caminhos, só nesta tela
  const artesRecolhidasAgora = useArtesRecolhidas();
  const [caminhosRecolhidos, setCaminhosRecolhidos] = useState(false);
  const [selVersao, setSelVersao] = useState(0);
  const [salvo, setSalvo] = useState(true);
  const sou = inicial.meu !== false; // dono (ou modo sem servidor)
  // só para ver: o roteiro de outra pessoa sem a permissão de editar; e, na tela única do roteiro (#248), quem é da edição
  // (edita chamadas e não atribui arte) só lê, aberto de onde for
  const leitura = !sou && (!inicial.podeEditar || funcaoDeQuemUsa() === 'editor');
  /* o nome de quem escreveu, como o cadastro o guarda (#467): o do login que o roteiro leva é de quando ela o criou */
  const [cadastroDePessoas, setCadastroDePessoas] = useState<Pessoa[]>([]);
  useEffect(() => {
    if (leitura) armazenamento.usuarios().then(setCadastroDePessoas, () => setCadastroDePessoas([]));
  }, [leitura]);
  // o exemplo do tour vive só neste navegador: sem a sala de edição simultânea, como no modo navegador, e sem perguntar
  // nada ao servidor sobre ele (pauta, acervo)
  const doTour = ehDoTour(inicial.id);
  const comServidor = armazenamento.tipo === 'servidor' && !doTour;
  // a revisão que volta como sugestão (#196): só na cópia da fila de um escrito, e com o servidor
  const sugestoesDaRevisao = useRef<RastroDaRevisao | null>(null);
  sugestoesDaRevisao.current ??= comServidor && inicial.escritoDe ? { lote: novoId(), rastro: novoRastro(), doCadeado: new WeakSet() } : null;
  mudancaComCadeado.current = (tr) => {
    sugestoesDaRevisao.current?.doCadeado.add(tr);
    return true;
  };
  // na lista de prioridade? O mesmo andamento que marca a ficha da fila e o card da agenda: a claquete do topo ganha o
  // grifo (#247). O mesmo andamento traz o nome de hoje do card (a Produção, com o aviso do Trello ligado, #352; senão,
  // a produção da arte): o topo mostra esse, como a agenda, para o roteiro não aparecer com dois nomes. Ao vivo
  // (#352): a Produção mudou, o topo relê
  const [prioridade, setPrioridade] = useState(false);
  const [nomeNaProducao, setNomeNaProducao] = useState<string | undefined>();
  const [andamentoAoVivo, setAndamentoAoVivo] = useState(0);
  useAoMudar(comServidor ? { producoes: true } : null, () => setAndamentoAoVivo((n) => n + 1));
  useEffect(() => {
    if (!comServidor) return;
    let vivo = true;
    void armazenamento.andamento().then((a) => {
      if (!vivo) return;
      setPrioridade(!!a[inicial.id]?.prioridade);
      setNomeNaProducao(a[inicial.id]?.claquete);
    }, () => {});
    return () => {
      vivo = false;
    };
  }, [comServidor, inicial.id, andamentoAoVivo]);
  // edição simultânea: só existe com servidor. Quem só lê o roteiro cuja sala está vazia (o ydoc parado esvaziado,
  // #205) lê o texto guardado, sem a sala: não espera alguém que edita abrir
  const [sala] = useState(() => (comServidor && !inicial.semSala ? abrirSala(inicial.id) : null));
  const alteracoes = useRef(0);
  const [publico, setPublico] = useState(!!inicial.publico);
  const [pessoas, setPessoas] = useState<Convite[]>(inicial.compartilhadoCom ?? []);
  const [compartilhando, setCompartilhando] = useState(false);
  const publicoRef = useRef(publico);
  publicoRef.current = publico;
  const pessoasRef = useRef(pessoas);
  pessoasRef.current = pessoas;
  const marco = useRef<string | undefined>(undefined);
  // #345: as versões guardadas do texto, na linha do tempo da lateral, com o "ver" (a versão aberta) e o "restaurar"
  const [versoes, setVersoes] = useState<Versao[]>([]);
  const [versaoAberta, setVersaoAberta] = useState<{ v: Versao; origem: HTMLElement | null } | null>(null);
  const [voltaDaVersao, setVoltaDaVersao] = useState<{ vez: number; texto: string; desfazer: () => void } | null>(null);
  // #377: no modo privado, quem revisa também vê as versões; o restaurar fica com quem podia
  const { ve: veVersoes, restaura: restauraVersoes } = versoesNaRevisao({ comServidor, sou, aberto: !!inicial.aberto, podeEditar: !!inicial.podeEditar });
  // as versões chegam ao abrir e de novo depois de cada gravação (a versão nova nasce nela: a cada 5 minutos de edição
  // e em cada marco, como exportar e restaurar)
  useEffect(() => {
    if (!veVersoes || !salvo) return;
    let vivo = true;
    const t = setTimeout(() => {
      armazenamento.versoes(inicial.id).then(
        (l) => vivo && setVersoes((antes) => (JSON.stringify(antes) === JSON.stringify(l) ? antes : l)),
        () => {},
      );
    }, 600);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [veVersoes, salvo, inicial.id]);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [popover, setPopover] = useState<{ nome: 'arte' | 'etiqueta'; id: string } | null>(null);
  const [exportando, setExportando] = useState(false);
  const [realce, setRealce] = useState<string | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);
  // as falas aparecem no texto, a menos que a pessoa tenha recolhido (a escolha fica no navegador)
  const [sonorasNoTexto, setSonorasNoTexto] = useState(() => {
    try {
      return localStorage.getItem('promeiro:sonoras') !== 'recolhidas';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('promeiro:sonoras', sonorasNoTexto ? 'no-texto' : 'recolhidas');
    } catch {
      /* sem armazenamento: vale só nesta sessão */
    }
  }, [sonorasNoTexto]);
  const [medida, setMedida] = useState(0);
  // o celular (até 600px): uma página só, com a ficha e o "Para revisar" recolhíveis e o texto só de leitura
  const celular = useTelaDeCelular();
  const [fichaAberta, setFichaAberta] = useState(false);
  const [pendenciasAbertas, setPendenciasAbertas] = useState(false);

  const area = useRef<HTMLDivElement>(null);
  // a lateral cabe na janela (#331): embaixo da barra do topo do app ela começa mais abaixo, e a altura de sempre
  // cortava o último cartão no pé; a mesma peça do Montar a pauta, grudada embaixo da barra do roteiro (72 px) e
  // parando acima da barra das contagens (34 px, fixa no pé) com a folga de sempre
  const lado = useRef<HTMLElement>(null);
  useColunaQueCabe(lado, area, celular ? null : 'lado', { alto: 72, pe: 46 });
  const arrastando = useRef(false);
  const revisao = useRef(inicial.revisao);
  const metaRef = useRef(meta);
  metaRef.current = meta;
  // #281: o "Cadastrar «nome»" do ligar da claquete (o mesmo seletor do card), com a caixinha do desfazer
  const cadastroDaAtracao = useCadastroDeAtracao(avisar);
  const aoClicar = useRef<(pos: number) => void>(() => {});
  // #340: as artes que mudaram no Trello (ou no card) e reescreveram o roteiro: abrir a revisão as vê (e tira a marca das
  // outras telas); aqui, a etiqueta "mudou no Trello" depois da arte no texto e na lista das artes, até sair do roteiro
  // #371: com a renomeada na lista da própria revisão (o riscado no texto, só nesta página)
  const { mudadas: artesMudadas, anotar: anotarArteMudada } = useArtesMudadas(inicial.id, !doTour);
  const artesMudadasRef = useRef(artesMudadas);
  artesMudadasRef.current = artesMudadas;

  const editor = useEditor({
    extensions: [
      // o schema do Roteiro, com o tipo do trecho guardado no parágrafo (#187)
      ...extensoesDoRoteiro(), Reconhecimento, Teclado.configure({ programa: () => metaRef.current.programa }),
      ArtesMudadas.configure({ mudadas: () => artesMudadasRef.current }),
      SoMarcas.configure({ aviso: () => avisoTexto.current(), destravado: () => destravadoRef.current, comCadeado: (tr) => mudancaComCadeado.current(tr) }),
      ...(sala
        ? [
            Collaboration.configure({ document: sala.doc, field: 'doc' }),
            CollaborationCursor.configure({
              provider: sala.provedor,
              user: { name: pessoa?.nome ?? 'Alguém', email: pessoa?.email ?? '', color: corDe(pessoa?.email ?? '') },
            }),
            EtiquetasQueCabem,
          ]
        : [History.configure({ depth: 500 })]),
    ],
    // com edição simultânea, o texto vem do documento compartilhado
    content: sala ? undefined : inicial.doc,
    // e só libera a digitação depois de sincronizar, para nunca salvar por cima com uma folha vazia
    editable: !leitura && !sala,
    editorProps: {
      attributes: { class: 'texto', spellcheck: 'true', lang: 'pt-BR', 'aria-label': 'Texto do roteiro' },
      transformPastedHTML: prepararColagem,
      handleClick: (_view, pos) => {
        aoClicar.current(pos);
        return false;
      },
    },
    onUpdate: ({ transaction }) => {
      setDocVersao((v) => v + 1);
      // o que chega dos colegas atualiza a tela, mas quem salva é quem digitou
      if (transaction.getMeta(ySyncPluginKey)?.isChangeOrigin) return;
      mexeu.current = true;
      alteracoes.current++;
      setSalvo(false);
    },
    onSelectionUpdate: () => setSelVersao((v) => v + 1),
  });

  useEffect(() => {
    if (editor && !editor.isDestroyed) redecorarArtesMudadas(editor.view);
  }, [editor, artesMudadas]);
  // a sala ao vivo, com a mesma regra da folha de escrita (useSalaAoVivo): com edição simultânea, o texto só está aqui
  // depois de sincronizar e preencher; antes disso, nada é salvo. No celular, a folha libera só para leitura
  const { sincronizado, liberado, presentes } = useSalaAoVivo(sala, editor, {
    inicial,
    pessoa,
    escreve: !leitura,
    editavel: !leitura && !celular,
    aoMudarMeta: (m) => setMeta((antes) => ({ ...antes, ...m })),
  });
  // o texto que a sala preencheu (sem passar pelo onUpdate) entra nas contas da tela: as artes, a lista, o que salvar
  useEffect(() => {
    if (sala && liberado) setDocVersao((v) => v + 1);
  }, [sala, liberado]);
  // o cadeado só aparece para quem pode editar, fora do celular, e depois que o texto chegou da sala
  const temCadeado = cadeadoNaRevisao({ podeEditar: !leitura, celular }) && liberado;
  temCadeadoRef.current = temCadeado;
  // girar o aparelho para o celular tira o cadeado: o texto volta a travar
  useEffect(() => {
    if (!temCadeado) setDestravado(false);
  }, [temCadeado]);

  // a revisão que volta como sugestão (#196): o rastro da mudança com o cadeado aberto vai ao escrito do redator
  useSugestoesDaRevisao(editor, sugestoesDaRevisao.current, { copia: inicial.id, destravado, avisar, redator: meta.redator });

  // no celular, o texto é só de leitura: nada de digitar, mas a seleção continua (é por ela que se marca a arte).
  // Girar o aparelho troca o modo; isso não é uma edição, então não avisa o onUpdate
  useEffect(() => {
    if (editor && liberado) editor.setEditable(!leitura && !celular, false);
  }, [editor, liberado, leitura, celular]);

  // sem editor: a pauta pode ter sido preenchida depois que o roteiro subiu; pergunta de novo ao abrir
  const perguntouPauta = useRef(false);
  useEffect(() => {
    if (!liberado || leitura || doTour || perguntouPauta.current || meta.editor || !meta.claquete) return;
    perguntouPauta.current = true;
    void consultarPauta(meta.claquete)
      .then((p) => {
        if (p.editor) mudarMetaRef.current?.({ editor: p.editor });
      })
      .catch(() => {});
  }, [liberado, leitura, doTour, meta.editor, meta.claquete]);
  // sem redator e sem palpite guardado (o roteiro chegou antes da sugestão de redator, ou por outro caminho): procura
  // um, pelo texto e pelas últimas claquetes da atração. Fica guardado, para não perguntar de novo
  const procurouRedator = useRef(false);
  useEffect(() => {
    if (!liberado || leitura || doTour || procurouRedator.current || meta.redator || meta.sugestoesRedator) return;
    procurouRedator.current = true;
    void atualizarVocabulario()
      .then(() => palpitesDoRedator(metaRef.current, paragrafosDoDoc(editor ? (editor.getJSON() as Roteiro['doc']) : inicial.doc)))
      .then((sugestoesRedator) => {
        if (!metaRef.current.redator && !metaRef.current.sugestoesRedator) mudarMetaRef.current?.({ sugestoesRedator }, true);
      })
      .catch(() => {});
  }, [liberado, leitura, doTour, meta.redator, meta.sugestoesRedator, editor]); // eslint-disable-line react-hooks/exhaustive-deps
  // sem atração: a lista de keys pode não ter carregado quando o roteiro chegou; tenta reconhecer de novo pela claquete
  const procurouAtracao = useRef(false);
  useEffect(() => {
    if (!liberado || leitura || procurouAtracao.current || meta.programa || !meta.claquete) return;
    procurouAtracao.current = true;
    void atualizarVocabulario()
      .then(() => {
        const p = acharPrograma(meta.claquete) ?? (inicial.origem ? acharPrograma(inicial.origem.replace(/[_.]+/g, ' ')) : null);
        if (p) return mudarMetaRef.current?.({ programa: p.nome, tipoPrograma: p.tipo });
        // a key em duas atrações (#220): a claquete pergunta qual é; o servidor não escolhe por ela
        if (atracoesDaKeyEmConflito(meta.claquete).length) return;
        // a lista do navegador não reconheceu: o servidor procura nas keys do Teable
        return atracaoNoServidor(meta.claquete).then((nome) => {
          if (nome) mudarMetaRef.current?.({ programa: nome, tipoPrograma: programasConhecidos().find((x) => x.nome === nome)?.tipo ?? 'outro' });
        });
      })
      .catch(() => {});
  }, [liberado, leitura, meta.programa, meta.claquete]); // eslint-disable-line react-hooks/exhaustive-deps
  const mudarMetaRef = useRef<((parte: Partial<Meta>, silencioso?: boolean) => void) | null>(null);

  /** `silencioso`: o app atualizando sozinho (ex.: o acervo); não conta como alguém ter mexido no roteiro. */
  const mudarMeta = useCallback((parte: Partial<Meta>, silencioso = false) => {
    if (!silencioso) mexeu.current = true;
    if (sala) sala.doc.transact(() => Object.entries(parte).forEach(([k, v]) => (v === undefined ? sala.meta.delete(k) : sala.meta.set(k, v))));
    try {
      if (parte.redator !== undefined) localStorage.setItem('roteirista.redator', parte.redator);
    } catch {
      /* sem armazenamento local, segue sem lembrar o nome */
    }
    setMeta((m) => ({ ...m, ...parte }));
    alteracoes.current++;
    setSalvo(false);
  }, [sala]);
  mudarMetaRef.current = mudarMeta;

  const roteiroAtual = useCallback(
    (): Roteiro => ({ ...inicial, meta: metaRef.current, doc: editor ? (editor.getJSON() as Roteiro['doc']) : inicial.doc, revisao: revisao.current, atualizadoEm: new Date().toISOString(), publico: publicoRef.current, ...(sou ? { compartilhadoCom: pessoasRef.current } : {}),
      // só quem alterou assina; abrir para ler não muda a autoria
      ...(mexeu.current && pessoaRef.current ? { alteradoPor: pessoaRef.current, criadoPor: inicial.criadoPor ?? pessoaRef.current } : {}) }),
    [editor, inicial],
  );

  // salvamento automático
  useEffect(() => {
    if (salvo || !editor || leitura || !liberado) return;
    const t = setTimeout(() => {
      const m = marco.current;
      marco.current = undefined;
      const marca = alteracoes.current;
      armazenamento.salvar(roteiroAtual(), m).then(
        // se algo mudou enquanto a gravação ia e voltava, ainda não está salvo: a próxima rodada grava
        () => alteracoes.current === marca && setSalvo(true),
        (e: Error) => avisar(comServidor ? e.message : 'Não consegui salvar neste navegador.'),
      );
    }, 500);
    return () => clearTimeout(t);
  }, [salvo, liberado, docVersao, meta, publico, pessoas, editor, roteiroAtual, avisar]); // eslint-disable-line react-hooks/exhaustive-deps
  const liberadoRef = useRef(liberado);
  liberadoRef.current = liberado;
  useEffect(() => {
    const antesDeSair = () => {
      if (editor && mexeu.current && !leitura && liberadoRef.current) void armazenamento.salvar(roteiroAtual(), marco.current).catch(() => {});
    };
    window.addEventListener('pagehide', antesDeSair);
    return () => {
      window.removeEventListener('pagehide', antesDeSair);
      antesDeSair();
    };
  }, [editor, roteiroAtual]);

  const saida = useMemo(() => exportar(roteiroAtual()), [roteiroAtual, docVersao, meta]); // eslint-disable-line react-hooks/exhaustive-deps
  // o que pede revisão acompanha o roteiro: é o que a fila mostra
  useEffect(() => {
    if (leitura || !editor || !sincronizado) return;
    const agora = pendencias(saida);
    if (JSON.stringify(agora) === JSON.stringify(metaRef.current.revisar ?? [])) return;
    // recalcular não é uma edição: não muda quem assina o roteiro
    const jaMexeu = mexeu.current;
    mudarMeta({ revisar: agora });
    mexeu.current = jaMexeu;
  }, [saida]); // eslint-disable-line react-hooks/exhaustive-deps

  const marcasArte = useMemo(() => (editor ? listarMarcas(editor.state.doc, 'arte') : []), [editor, docVersao]); // eslint-disable-line react-hooks/exhaustive-deps
  // a lista segue a exportação: um "depois de…" sublinhado entra no texto de cada dia e não conta sozinho. A arte
  // repetida no texto entra uma vez só, na primeira aparição (`ids` são todas as vezes em que ela aparece);
  // `todasAsArtes` são todas as aparições, cada uma com o número dela na lista (para o risco e o balão no texto)
  const unicas = useMemo(() => artesUnicas(saida.artes), [saida]);
  const artes = useMemo(
    () => unicas.flatMap((u) => {
      const marca = u.ids.map((id) => marcasArte.find((m) => m.id === id)).find(Boolean);
      return marca ? [{ ...marca, texto: u.texto, ordem: u.ordem, ids: u.ids }] : [];
    }),
    [unicas, marcasArte],
  );
  const todasAsArtes = useMemo(() => {
    const ordem = new Map(unicas.flatMap((u) => u.ids.map((id) => [id, u.ordem] as const)));
    // #343: as marcas no mesmo endereço são uma arte só: cada uma leva o número dela
    return saida.artes.flatMap((a) =>
      [a.id, ...(a.juntas ?? [])].flatMap((id) => {
        const marca = marcasArte.find((m) => m.id === id);
        return marca ? [{ ...marca, texto: a.texto, ordem: ordem.get(a.id) ?? a.ordem }] : [];
      }),
    );
  }, [saida, unicas, marcasArte]);
  // #343: a marca que começa ou termina em pontuação (ou espaço) que sobra: o aviso na lista e na marca do texto
  const sobraNasMarcas = useMemo(() => new Set(marcasArte.filter((m) => pontuacaoSobrando(m.texto)).map((m) => m.id)), [marcasArte]);
  const comSobra = (ids: readonly string[]) => ids.some((id) => sobraNasMarcas.has(id));
  /** as artes com o aviso, pela chave (a lista do card na revisão acha a arte pelo nome) */
  const avisosDasArtes = useMemo(() => new Map(unicas.filter((u) => comSobra(u.ids)).map((u) => [chaveDeArte(u.texto), AVISO_DA_PONTUACAO])), [unicas, sobraNasMarcas]); // eslint-disable-line react-hooks/exhaustive-deps

  // o minimapa (#257): as artes pendentes em vermelho, as sem o tipo e a da pendência (a arte longa), em todas as vezes
  // em que aparecem no texto
  const pendentesDoMapa = useMemo(
    () =>
      new Set([
        ...artes.filter((a) => !normalizarSubtipo(a.attrs.subtipo)).flatMap((a) => a.ids),
        ...pendenciasDetalhadas(saida).flatMap((p) => (p.arte ? (artes.find((a) => a.ids.includes(p.arte!))?.ids ?? [p.arte]) : [])),
      ]),
    [artes, saida],
  );
  const corpoDoTexto = useRef<HTMLDivElement>(null);
  const paginas = useFolhasA4({ editor, folha: folhaRef, ligado: folhaDoTexto === 'a4' && !noOriginal, versao: docVersao });

  // posição relativa à área da folha (para menus e cartões)
  const relativo = useCallback((left: number, top: number) => {
    const r = area.current!.getBoundingClientRect();
    return { x: left - r.left, y: top - r.top };
  }, []);

  useEffect(() => {
    const medir = () => setMedida((m) => m + 1);
    window.addEventListener('resize', medir);
    void document.fonts?.ready.then(medir);
    const t = setTimeout(medir, 300);
    return () => {
      window.removeEventListener('resize', medir);
      clearTimeout(t);
    };
  }, []);

  // seleção: barra flutuante e arte ativa
  const selecao = editor?.state.selection;
  const [barra, setBarra] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!editor || !selecao || selecao.empty || arrastando.current || menu || !editor.isFocused) return setBarra(null);
    try {
      const a = editor.view.coordsAtPos(selecao.from);
      const p = relativo(a.left, a.top);
      setBarra({ x: Math.max(0, p.x - 6), y: p.y - 46 });
    } catch {
      setBarra(null);
    }
  }, [editor, selVersao, docVersao, menu]); // eslint-disable-line react-hooks/exhaustive-deps
  // no celular, a linha acende só com uma seleção de verdade (o cursor parado no fim do texto, ao abrir, não conta)
  const ativa = editor && selecao && !(celular && selecao.empty) ? marcaEm(editor, selecao.from) : null;

  // no celular: o botão "Arte" embaixo da seleção do dedo, e "Arte N · Desmarcar" embaixo da arte tocada (com a linha
  // dela acesa na lista). Os dois somem com um toque fora; a seleção que some leva o botão junto.
  const [balao, setBalao] = useState<({ tipo: 'selecao' } & Trecho) | { tipo: 'arte'; id: string } | null>(null);
  const podeMarcarNoCelular = !!editor && celular && !leitura && liberado;
  useEffect(() => {
    if (!podeMarcarNoCelular) return setBalao(null);
    // a seleção muda a cada passo do dedo: lê quando ela para
    let espera: ReturnType<typeof setTimeout> | undefined;
    const aoMudar = () => {
      clearTimeout(espera);
      espera = setTimeout(() => {
        const t = trechoDoDedo(editor!);
        setBalao((b) => (t ? { tipo: 'selecao', ...t } : b?.tipo === 'selecao' ? null : b));
      }, 120);
    };
    document.addEventListener('selectionchange', aoMudar);
    return () => {
      clearTimeout(espera);
      document.removeEventListener('selectionchange', aoMudar);
    };
  }, [podeMarcarNoCelular, editor]);
  // o toque fora é um toque de verdade: rolar a página (o dedo que arrasta) ou segurar não fecha o balão
  const temBalao = !!balao;
  useEffect(() => {
    if (!temBalao) return;
    let inicio: { x: number; y: number; t: number } | null = null;
    const desceu = (e: PointerEvent) => void (inicio = { x: e.clientX, y: e.clientY, t: e.timeStamp });
    const subiu = (e: PointerEvent) => {
      const toque = inicio && e.timeStamp - inicio.t < TOQUE_MS && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < 10;
      inicio = null;
      if (toque && !(e.target as HTMLElement).closest?.('.balao-celular')) setBalao(null);
    };
    window.addEventListener('pointerdown', desceu, true);
    window.addEventListener('pointerup', subiu, true);
    return () => {
      window.removeEventListener('pointerdown', desceu, true);
      window.removeEventListener('pointerup', subiu, true);
    };
  }, [temBalao]);
  const tocarNoTexto = (e: React.MouseEvent) => {
    const id = (e.target as HTMLElement).closest('u.arte')?.getAttribute('data-id');
    if (podeMarcarNoCelular && id && document.getSelection()?.isCollapsed !== false) setBalao({ tipo: 'arte', id });
  };
  /** "Arte": a mesma marca do Ctrl+U no trecho ajustado. */
  const marcarNoCelular = (t: Trecho) => {
    if (!editor) return;
    editor.commands.setTextSelection(t);
    marcarArteNoTexto(editor, undefined, metaRef.current.programa);
    document.getSelection()?.removeAllRanges();
    setBalao(null);
  };
  const arteDoBalao = balao?.tipo === 'arte' ? todasAsArtes.find((a) => a.id === balao.id) : undefined;
  // a arte desmarcada (aqui ou por um colega) leva o balão junto
  useEffect(() => {
    if (balao?.tipo === 'arte' && !arteDoBalao) setBalao(null);
  }, [balao, arteDoBalao]);

  aoClicar.current = (pos) => {
    if (!editor) return;
    const m = leitura || celular ? null : marcaEm(editor, pos);
    setPopover(m && editor.state.selection.empty ? { nome: m.nome, id: m.id } : null);
  };
  const marcaDoPopover = useMemo(
    () => (editor && popover ? (listarMarcas(editor.state.doc, popover.nome).find((m) => m.id === popover.id) ?? null) : null),
    [editor, popover, docVersao], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const posPopover = useMemo(() => {
    if (!editor || !marcaDoPopover) return null;
    try {
      const c = editor.view.coordsAtPos(marcaDoPopover.from);
      const p = relativo(c.left, c.bottom);
      return { x: Math.max(0, p.x - 8), y: p.y + 8 };
    } catch {
      return null;
    }
  }, [editor, marcaDoPopover, relativo, medida]);

  // arte apontada na lista: selecionada no texto com a animação do cursor. Vai por uma regra de estilo
  // (não por classe no elemento), porque o editor redesenha o texto a cada mudança e a classe se perderia.
  // se a arte apontada está fora da tela, depois de um instante com o mouse parado ela rola para o meio
  // (a lista é fixa na lateral, então continua no lugar)
  useEffect(() => {
    if (!realce || !editor || celular) return;
    const t = setTimeout(() => {
      const el = editor.view.dom.querySelector<HTMLElement>(`u.arte[data-id="${CSS.escape(realce)}"]`);
      const r = el?.getBoundingClientRect();
      if (el && r && (r.bottom < 80 || r.top > window.innerHeight - 50)) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 350);
    return () => clearTimeout(t);
  }, [realce, editor, celular]);

  // no celular não há mouse: tocar no nome da arte (ou no "Ver") leva até ela no texto, com o mesmo destaque, que
  // depois de um tempo se desfaz devagar (`soltando`)
  const [soltando, setSoltando] = useState<string | null>(null);
  const apontou = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(apontou.current), []);
  const apontarNoTexto = (a: MarcaNoDoc) => {
    clearTimeout(apontou.current);
    setSoltando(null);
    setRealce(a.id);
    editor?.view.dom.querySelector(`u.arte[data-id="${CSS.escape(a.id)}"]`)?.scrollIntoView({ block: 'center', behavior: semMovimento() ? 'auto' : 'smooth' });
    apontou.current = setTimeout(() => {
      setRealce(null);
      setSoltando(a.id);
      apontou.current = setTimeout(() => setSoltando(null), DESFAZ_DESTAQUE_MS);
    }, DESTAQUE_NO_CELULAR_MS);
  };

  /** Tipos de arte escondidos por enquanto: a lista é só das artes, com índice, e dá para tirar uma arte por ela. */
  const TIPOS_NA_LISTA = false;
  // Tirar do checklist, de dois jeitos: "já existe" (✓: vai na linha JÁ EXISTEM do card e, no envio, entra no acervo da
  // atração) ou "não produzir" (✕: só sai). A arte que já está no acervo vem riscada sozinha. A bolinha do índice marca
  // "já existe" na arte a produzir e devolve ao checklist a que já existe ou está fora.
  // Nos dois a arte fica no texto (e no PDF). Deixar de ser arte de vez é no texto (tirar o sublinhado).
  const marcadasJa = useMemo(() => chavesQueExistem(meta), [meta.jaExiste, meta.jaExistem, meta.naoProduzir, meta.produzir]); // eslint-disable-line react-hooks/exhaustive-deps
  const marcadasFora = useMemo(() => new Set(meta.naoProduzir ?? []), [meta.naoProduzir]);
  const nFora = artes.filter((a) => marcadasFora.has(chaveDeArte(a.texto))).length;
  // a mesma conta que a fila, a agenda e o checklist do Trello (quantasAProduzir)
  const nAProduzir = useMemo(() => quantasAProduzir(saida, meta), [saida, meta]);
  // #391: as artes do texto que ficaram fora do card (as que já existem e as ✕), para a lateral com a Produção
  const foraDoCard = useMemo(() => artesForaDoCard(saida, meta), [saida, meta]);
  // as versões da chamada que as artes marcadas dizem (#120), na hora: a mesma regra que o servidor guarda
  const versoesLidas = useMemo(() => versoesDoRoteiro(artesDoEnvio(saida, meta).map((a) => a.texto), meta.claquete, diaEmSaoPaulo()), [saida, meta]);
  // o apelido da claquete aparece no topo no lugar dela (claqueteParaMostrar): redesenha quando ele muda
  useApelidos();
  // o risco à mão se escreve só na marca nova; o que já vem marcado ao abrir aparece pronto
  // #343: arte feita é riscada, um padrão só: a arte pronta no card (a lista "Do pedido" da lateral) também se risca no
  // texto, como a que já existe; marcar ou desmarcar na lista e o texto acompanha (a Produção, lida mais abaixo, avisa)
  const [feitasNoCard, setFeitasNoCard] = useState<ReadonlySet<string>>(() => new Set());
  const desdeDaMarca = useDesdeDaMarca([...marcadasJa, ...marcadasFora, ...feitasNoCard]);
  // "já existe" também no texto (#50): o trecho apaga, o sublinhado some e um risco à mão atravessa cada linha, numa
  // camada por cima da folha (o editor redesenha o texto a cada mudança, então nada vai dentro dele)
  const camadaDoTexto = useRef<SVGSVGElement>(null);
  const jaNoTexto = todasAsArtes.filter((a) => marcadasJa.has(chaveDeArte(a.texto)) || feitasNoCard.has(chaveDeArte(a.texto)));
  const redesenharRiscos = useCamadaDeRiscos(
    camadaDoTexto,
    () =>
      editor
        ? jaNoTexto.map((a) => ({
            elementos: [...editor.view.dom.querySelectorAll(`u.arte[data-id="${CSS.escape(a.id)}"]`)],
            semente: a.ordem,
            desde: desdeDaMarca.get(chaveDeArte(a.texto)),
          }))
        : [],
    `${editor ? 1 : 0}|${vista}|${sonorasNoTexto}|${jaNoTexto.map((a) => `${a.id}:${desdeDaMarca.get(chaveDeArte(a.texto)) ?? ''}`).join(',')}`,
  );
  useEffect(() => {
    if (!editor) return;
    editor.on('transaction', redesenharRiscos);
    return () => {
      editor.off('transaction', redesenharRiscos);
    };
  }, [editor, redesenharRiscos]);
  const marcarArte = (a: (typeof artes)[number], como: 'existe' | 'fora' | null) => {
    mudarMeta(remarcar(meta, [chaveDeArte(a.texto)], como));
    setRealce(null);
    avisar(como === 'existe' ? `"${a.texto}" já existe: sai do checklist e, no envio, entra no acervo.` : como === 'fora' ? `"${a.texto}" não vai ser produzida.` : `"${a.texto}" volta para o checklist.`);
  };
  // a complexidade da arte: o clique no fogo sobe um nível; o card leva a maior das artes a produzir
  const subirFogo = (a: { texto: string }) => mudarMeta(subirComplexidade(meta, chaveDeArte(a.texto)));
  // #372: as artes fora do texto (o "+ arte" da revisão antes do card: um QR Code, a proposta da arte), guardadas no
  // roteiro até o envio criar o card
  const foraDaRevisao = useMemo(() => artesForaDoTextoDaRevisao(saida, meta), [saida, meta]);
  const incluirArteFora = (nome: string) => {
    if (artes.some((a) => chaveDeArte(a.texto) === chaveDeArte(nome))) return avisar(`"${nome}" já está no texto.`);
    mudarMeta(incluirForaDoTexto(meta, nome));
  };
  const complexidadeDoCard = useMemo(() => complexidadeDoRoteiro(meta, [...saida.artes.map((a) => chaveDeArte(a.texto)), ...foraDaRevisao.map(chaveDeArte)]), [meta, saida, foraDaRevisao]);

  // várias de uma vez: Shift+clique seleciona um trecho da lista, Ctrl/⌘+clique soma uma; a barra marca todas juntas
  const [selecionadas, setSelecionadas] = useState<string[]>([]);
  const ancoraSel = useRef<string | null>(null);
  const clicarArte = (a: (typeof artes)[number], e: React.MouseEvent) => {
    // no celular, o toque no nome leva até a arte no texto (o lote começa segurando a linha: dedoNaLista)
    if (celular) {
      setSelecionadas([]);
      ancoraSel.current = a.id;
      return apontarNoTexto(a);
    }
    if (leitura || !(e.shiftKey || e.metaKey || e.ctrlKey)) {
      setSelecionadas([]);
      ancoraSel.current = a.id;
      selDaLista.current = { from: a.from, to: a.to };
      return irParaArte(a);
    }
    e.preventDefault();
    // o foco sai do texto, para as teclas da lista valerem na seleção (e não caírem no roteiro)
    if (editor?.isFocused) editor.commands.blur();
    if (e.shiftKey && ancoraSel.current) {
      const i = artes.findIndex((x) => x.id === ancoraSel.current);
      const j = artes.findIndex((x) => x.id === a.id);
      const [de, ate] = i < 0 ? [j, j] : [Math.min(i, j), Math.max(i, j)];
      const trecho = artes.slice(de, ate + 1).map((x) => x.id);
      setSelecionadas((l) => [...new Set([...l, ...trecho])]);
    } else setSelecionadas((l) => (l.includes(a.id) ? l.filter((x) => x !== a.id) : [...l, a.id]));
    ancoraSel.current = a.id;
  };
  const marcarVarias = (como: 'existe' | 'fora' | null) => {
    const escolhidas = artes.filter((a) => selecionadas.includes(a.id));
    if (!escolhidas.length) return;
    mudarMeta(remarcar(meta, escolhidas.map((a) => chaveDeArte(a.texto)), como));
    setSelecionadas([]);
    const n = plural(escolhidas.length, 'arte', 'artes');
    avisar(como === 'existe' ? `${n} já existem: saem do checklist.` : como === 'fora' ? `${n} não vão ser produzidas.` : `${n} voltam para o checklist.`);
  };
  // a complexidade de várias de uma vez (a barra de lote e as teclas 1, 2 e 3): direto ao nível
  const nivelDasArtes = (ids: string[], n: Complexidade) => {
    const escolhidas = artes.filter((a) => ids.includes(a.id));
    if (!escolhidas.length) return;
    mudarMeta(marcarComplexidade(meta, escolhidas.map((a) => chaveDeArte(a.texto)), n));
    if (selecionadas.length) {
      // no celular, o lote continua depois do fogo (dá para seguir com "Já existem" ou mudar a seleção)
      if (!celular) setSelecionadas([]);
      avisar(`${plural(escolhidas.length, 'arte', 'artes')} com complexidade ${NOME_DA_COMPLEXIDADE[n]}.`);
    }
  };
  // no celular, o lote: segurar uma linha por meio segundo começa; depois, cada toque marca ou desmarca uma linha, e o
  // lote sai sozinho quando não sobra nenhuma. Rolar a página (o dedo que arrasta) não conta. No lote, a linha inteira
  // é o alvo: a bolinha, o nome, o fogo e o ✕ não respondem ao toque, e o clique que vem depois do gesto é engolido.
  const podeLote = celular && !leitura && liberado;
  const emLote = podeLote && selecionadas.length > 0;
  /** O dedo na lista: a linha, onde e quando encostou, o quanto mais se afastou, e se o gesto é do lote. */
  type Dedo = { id: string; x: number; y: number; t: number; afastou: number; segurar?: ReturnType<typeof setTimeout>; doLote: boolean };
  const dedo = useRef<Dedo | null>(null);
  useEffect(() => () => clearTimeout(dedo.current?.segurar), []);
  const dedoNaLista = {
    onPointerDown: (e: React.PointerEvent) => {
      clearTimeout(dedo.current?.segurar);
      const id = (e.target as HTMLElement).closest<HTMLElement>('li[data-id]')?.dataset.id;
      if (!id) return void (dedo.current = null);
      const d: Dedo = { id, x: e.clientX, y: e.clientY, t: e.timeStamp, afastou: 0, doLote: emLote };
      if (!emLote)
        d.segurar = setTimeout(() => {
          if (dedo.current !== d || gestoNaLista(SEGURAR_MS, d.afastou) !== 'segurar') return;
          d.doLote = true;
          setSelecionadas([id]);
        }, SEGURAR_MS);
      dedo.current = d;
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = dedo.current;
      if (!d) return;
      d.afastou = Math.max(d.afastou, Math.hypot(e.clientX - d.x, e.clientY - d.y));
      if (gestoNaLista(e.timeStamp - d.t, d.afastou) === 'arrasto') clearTimeout(d.segurar);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const d = dedo.current;
      if (!d) return;
      clearTimeout(d.segurar);
      if (emLote && gestoNaLista(e.timeStamp - d.t, d.afastou) === 'toque')
        setSelecionadas((l) => (l.includes(d.id) ? l.filter((x) => x !== d.id) : [...l, d.id]));
    },
    // o sistema assumiu o gesto (a rolagem): nada de segurar
    onPointerCancel: () => clearTimeout(dedo.current?.segurar),
    // o clique que o sistema manda depois do gesto do lote (uma vez só: o próximo gesto decide de novo)
    onClickCapture: (e: React.MouseEvent) => {
      if (!dedo.current?.doLote) return;
      dedo.current.doLote = false;
      e.preventDefault();
      e.stopPropagation();
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };

  useEffect(() => {
    if (!selecionadas.length) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setSelecionadas([]);
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [selecionadas.length]);

  // as teclas da lista: 1, 2 e 3 levam a complexidade direto ao nível; E alterna "já existe" (como a bolinha).
  // Valem para a seleção, para a arte sob o mouse ou para a última clicada, e nunca enquanto se digita: num campo, ou no
  // texto do roteiro, a não ser que a seleção dele ainda seja a arte que o clique na lista apontou.
  const sobOMouse = useRef<string | null>(null);
  const selDaLista = useRef<{ from: number; to: number } | null>(null);
  const tecladoDaLista = useRef<(e: KeyboardEvent) => void>(() => {});
  tecladoDaLista.current = (e: KeyboardEvent) => {
    const n = ({ 1: 1, 2: 2, 3: 3 } as Record<string, Complexidade | undefined>)[e.key];
    const ja = e.key === 'e' || e.key === 'E';
    if ((!n && !ja) || leitura || !liberado || e.metaKey || e.ctrlKey || e.altKey) return;
    if (TIPOS_NA_LISTA && aberta) return; // com a arte aberta, os números escolhem o tipo
    const alvo = e.target as HTMLElement | null;
    if (alvo?.closest?.('input, textarea, select, [role="dialog"]')) return;
    if (alvo?.closest?.('[contenteditable="true"]')) {
      const sel = editor?.state.selection;
      const daLista = selDaLista.current;
      if (!editor?.view.dom.contains(alvo) || !sel || !daLista || sel.from !== daLista.from || sel.to !== daLista.to) return;
    }
    const ids = alvosDoTeclado(selecionadas, sobOMouse.current, ancoraSel.current);
    const escolhidas = artes.filter((a) => ids.includes(a.id));
    if (!escolhidas.length) return;
    e.preventDefault();
    if (n) return nivelDasArtes(ids, n);
    const chaves = escolhidas.map((a) => chaveDeArte(a.texto));
    const novas = alternarJaExiste(meta, chaves);
    mudarMeta(novas);
    if (selecionadas.length) setSelecionadas([]);
    const existe = chavesQueExistem({ ...meta, ...novas }).has(chaves[0]);
    if (escolhidas.length === 1) {
      const t = escolhidas[0].texto;
      avisar(existe ? `"${t}" já existe: sai do checklist e, no envio, entra no acervo.` : `"${t}" volta para o checklist.`);
    } else {
      const nArtes = plural(escolhidas.length, 'arte', 'artes');
      avisar(existe ? `${nArtes} já existem: saem do checklist.` : `${nArtes} voltam para o checklist.`);
    }
  };
  useEffect(() => {
    const ouvir = (e: KeyboardEvent) => tecladoDaLista.current(e);
    window.addEventListener('keydown', ouvir, true);
    return () => window.removeEventListener('keydown', ouvir, true);
  }, []);

  // com uma arte aberta na lista: 1–9 escolhe o tipo, setas trocam de arte, Esc fecha
  const tecladoArtes = useRef<(e: KeyboardEvent) => void>(() => {});
  tecladoArtes.current = (e: KeyboardEvent) => {
    if (!TIPOS_NA_LISTA || !aberta || leitura || e.metaKey || e.ctrlKey || e.altKey) return;
    const alvo = e.target as HTMLElement | null;
    if (alvo?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    const k = artes.findIndex((a) => a.id === aberta);
    if (k < 0) return;
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= SUBTIPOS_ARTE.length) {
      e.preventDefault();
      escolherTipo(artes[k], SUBTIPOS_ARTE[n - 1].id);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      abrirArte(artes[(k + (e.key === 'ArrowDown' ? 1 : artes.length - 1)) % artes.length]);
    } else if (e.key === 'Escape') setAberta(null);
  };
  useEffect(() => {
    const ouvir = (e: KeyboardEvent) => tecladoArtes.current(e);
    window.addEventListener('keydown', ouvir);
    return () => window.removeEventListener('keydown', ouvir);
  }, []);

  // o próximo roteiro para revisar, na ordem da fila: o que ninguém revisou e ninguém está com aberto agora
  // (proximoParaRevisar). O editor não ouve a fila ao vivo: quem está em cada roteiro vem de uma consulta ao servidor,
  // ao abrir (para o rótulo do botão e o aviso) e de novo na hora de ir ao próximo
  const [fila, setFila] = useState<Resumo[]>([]);
  const [presenca, setPresenca] = useState<PresencaNosRoteiros>({});
  useEffect(() => {
    armazenamento.listar().then(setFila, () => setFila([]));
  }, [meta.revisar?.length]);
  useEffect(() => {
    if (!doTour) void quemNosRoteiros().then(setPresenca);
  }, [doTour]);
  const proximo = useMemo(() => {
    const { proximos } = agruparPorDia(pendentes(fila).filter((r) => r.id !== inicial.id && pedeRevisao(r)));
    return { r: proximoParaRevisar(fila, { email: pessoa?.email, roteiro: inicial.id }, presenca), total: proximos.reduce((n, g) => n + g.itens.length, 0) };
  }, [fila, presenca, inicial.id, pessoa?.email]);
  /** Vai ao próximo para revisar, com a fila e a presença lidas agora (mudam enquanto se revisa: um colega pode ter
      aberto o que era o próximo). Sem nenhum livre, volta para a fila, que comemora se tiver zerado. */
  const irAoProximo = async () => {
    const [agoraNaFila, agoraNosRoteiros] = await Promise.all([armazenamento.listar().catch(() => fila), quemNosRoteiros()]);
    const r = proximoParaRevisar(agoraNaFila, { email: pessoa?.email, roteiro: inicial.id }, agoraNosRoteiros);
    if (r) abrir(r.id);
    else voltar();
  };
  // abrir à mão um roteiro em que um colega já está é livre (a edição simultânea): só um aviso discreto, uma vez
  const avisouQuemEsta = useRef(false);
  useEffect(() => {
    const outros = (presenca[inicial.id] ?? []).filter((p) => p.email.toLowerCase() !== (pessoa?.email ?? '').toLowerCase());
    if (avisouQuemEsta.current || !outros.length) return;
    avisouQuemEsta.current = true;
    const nomes = outros.map((p) => p.nome.split(/\s+/)[0]);
    avisar(`${nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]} estão` : `${nomes[0]} está`} revisando este roteiro.`);
  }, [presenca]); // eslint-disable-line react-hooks/exhaustive-deps
  // o acervo da atração: artes que ela já tem prontas (conferidas aqui, fora do checklist do Trello)
  const [acervo, setAcervo] = useState<{ ligado: boolean; artes: ArteDoAcervo[] }>({ ligado: false, artes: [] });
  useEffect(() => {
    if (doTour) return;
    let vivo = true;
    const t = setTimeout(() => void consultarAcervo(meta.programa, meta.dataExibicao ?? '').then((a) => vivo && setAcervo(a)), 400);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [meta.programa, meta.dataExibicao, doTour]);
  // o roteiro guarda quais das artes dele já existem (a fila e o envio usam); atualiza sem contar como revisão
  useEffect(() => {
    if (!acervo.ligado || leitura || !liberado) return;
    const noRoteiro = new Set(saida.artes.map((a) => chaveDeArte(a.texto)));
    const ja = acervo.artes.filter((a) => noRoteiro.has(a.chave));
    // #401: com a origem (a claquete e as datas do balão), para o roteiro de antes ganhá-la (não vira versão: o texto é o mesmo)
    const chaves = (l: ArteDoAcervo[] | undefined) => (l ?? []).map((a) => [a.chave, a.claquete, a.entregue ?? '', a.noAcervo ?? ''].join('~')).sort().join('|');
    if (chaves(ja) !== chaves(meta.jaExistem)) mudarMeta({ jaExistem: ja.length ? ja : undefined }, true);
  }, [acervo, saida.artes, liberado]); // eslint-disable-line react-hooks/exhaustive-deps
  // anterior e seguinte na ordem da fila de revisão (este roteiro incluído), para andar por ela
  const vizinhos = useMemo(() => {
    const { proximos } = agruparPorDia(pendentes(fila).filter((r) => r.id === inicial.id || pedeRevisao(r)));
    const ordem = proximos.flatMap((g) => g.itens);
    const i = ordem.findIndex((r) => r.id === inicial.id);
    return { anterior: i > 0 ? ordem[i - 1] : undefined, // no fim da fila, volta para o começo
      seguinte: i >= 0 ? (ordem[i + 1] ?? (i > 0 ? ordem[0] : undefined)) : proximo.r };
  }, [fila, inicial.id, proximo.r]);

  // fechar com Esc ou clicando fora
  useEffect(() => {
    if (!menu && !popover && !exportando && !compartilhando) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenu(null);
      setPopover(null);
      setExportando(false);
      setCompartilhando(false);
    };
    const fora = (e: PointerEvent) => {
      const alvo = e.target as HTMLElement;
      // o balão de escolher (a EscolhaNoBalao do acesso, #264) mora no corpo da página, fora do painel
      if (alvo.closest('.menu, .popover, .exportar, .compartilhar, .cfg-escolher')) return;
      setMenu(null);
      setExportando(false);
      setCompartilhando(false);
      if (!alvo.closest('.texto')) setPopover(null);
    };
    window.addEventListener('keydown', tecla);
    window.addEventListener('pointerdown', fora, true);
    return () => {
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('pointerdown', fora, true);
    };
  }, [menu, popover, exportando, compartilhando]);

  const aoMenuDeContexto = (e: React.MouseEvent) => {
    if (!editor || leitura || celular) return;
    const { from, to, empty } = editor.state.selection;
    const p = editor.view.posAtCoords({ left: e.clientX, top: e.clientY });
    if (!p) return;
    if (!empty && p.pos >= from && p.pos <= to) {
      e.preventDefault();
      setPopover(null);
      setMenu(relativo(e.clientX + 2, e.clientY + 2));
      return;
    }
    const m = marcaEm(editor, p.pos);
    if (m) {
      e.preventDefault();
      setPopover({ nome: m.nome, id: m.id });
    }
  };

  const irParaArte = (a: MarcaNoDoc, focar = true) => {
    if (!editor) return;
    if (focar) editor.chain().focus().setTextSelection({ from: a.from, to: a.to }).run();
    else editor.commands.setTextSelection({ from: a.from, to: a.to });
    editor.view.dom.querySelector(`u.arte[data-id="${CSS.escape(a.id)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const exportarComo = async (formato: 'docx' | 'json' | 'lista' | 'pdf') => {
    setExportando(false);
    revisao.current += formato === 'json' || formato === 'docx' ? 1 : 0;
    const s = exportar(roteiroAtual());
    const nome = nomeDoArquivo(meta);
    try {
      if (formato === 'json') baixar(JSON.stringify(s, null, 2), `${nome}.json`, 'application/json');
      else if (formato === 'docx') baixar(await (await import('./exportarDocx')).gerarDocx(s), `${nome}.docx`);
      else if (formato === 'lista') {
        await copiarTexto(listaDeArtes(s));
        avisar(`Lista com ${plural(s.artes.length, 'arte copiada', 'artes copiadas')}. É só colar.`);
      } else window.print();
      if (!leitura) {
        // exportar é um marco: fica registrado no histórico
        mexeu.current = true;
        marco.current = 'exportou';
        alteracoes.current++;
      setSalvo(false);
      }
    } catch {
      avisar('Não consegui exportar. Tente de novo.');
    }
  };

  const compartilhar = (todos: boolean, lista: Convite[]) => {
    mexeu.current = true;
    setPublico(todos);
    setPessoas(lista);
    alteracoes.current++;
      setSalvo(false);
  };
  /** Volta o texto (e a claquete) para um conteúdo guardado, como um marco do histórico. */
  const porNoTexto = (doc: Roteiro['doc'], m: Meta, motivo: string) => {
    if (!editor) return;
    // o marco que ainda não foi gravado (o "restaurou", desfeito antes da gravação automática) grava antes, com o texto
    // dele: senão o novo marco toma o lugar e a linha do tempo perde o primeiro
    if (marco.current && !leitura && liberadoRef.current) {
      const pendente = marco.current;
      marco.current = undefined;
      void armazenamento.salvar(roteiroAtual(), pendente).catch(() => {});
    }
    editor.commands.setContent(doc, true);
    mexeu.current = true;
    marco.current = motivo;
    mudarMeta(m);
  };
  const restaurar = async (v: Versao) => {
    if (!editor) return;
    if (!destravadoRef.current) return avisoTexto.current();
    try {
      const c = await armazenamento.lerVersao(inicial.id, v.n);
      const antes = { doc: editor.getJSON() as Roteiro['doc'], meta: metaRef.current };
      porNoTexto(c.doc as Roteiro['doc'], c.meta, `restaurou a versão ${v.n}`);
      setVersaoAberta(null);
      // o desfazer (a caixinha de sempre) devolve o texto de antes da restauração
      setVoltaDaVersao({
        vez: Date.now(),
        texto: `Versão ${v.n} restaurada`,
        desfazer: () => {
          porNoTexto(antes.doc, antes.meta, `desfez a volta à versão ${v.n}`);
          setVoltaDaVersao(null);
        },
      });
    } catch {
      avisar('Não consegui restaurar essa versão.');
    }
  };
  const duplicarParaEditar = async () => {
    const agora = new Date().toISOString();
    const copia: Roteiro = { ...roteiroAtual(), id: novoId(), revisao: 1, criadoEm: agora, atualizadoEm: agora, criadoPor: pessoa, alteradoPor: pessoa, publico: false, compartilhadoCom: [], meu: true };
    try {
      await armazenamento.salvar(copia);
      location.hash = `#/r/${encodeURIComponent(copia.id)}`;
      location.reload();
    } catch {
      avisar('Não consegui duplicar.');
    }
  };

  const colunas = NOMES_COLUNAS[meta.layout];
  const semTipo = artes.filter((a) => !normalizarSubtipo(a.attrs.subtipo)).length;
  const lista = pendenciasDetalhadas(saida);

  /** Abre uma arte na lista (sem levar o foco para o texto, para o teclado seguir escolhendo). */
  const abrirArte = (a: (typeof artes)[number] | undefined) => {
    setAberta(a?.id ?? null);
    if (a) irParaArte(a, false);
  };
  /** Depois de escolher o tipo, a próxima arte sem tipo já abre. */
  const escolherTipo = (a: (typeof artes)[number], novo: SubtipoArte) => {
    if (!editor) return;
    atualizarMarca(editor, a, { subtipo: novo, sugerido: false });
    if (!novo) return;
    const faltam = artes.filter((x) => x.id !== a.id && !normalizarSubtipo(x.attrs.subtipo));
    abrirArte(faltam.find((x) => x.ordem > a.ordem) ?? faltam[0]);
  };

  const original = inicial.original;
  // #345: o baixar original mora só na vista do original (o canto dela), fora do topo
  const baixaOOriginal = comServidor && (sou || !!inicial.aberto) && !!original;
  const baixarODoc = async () => {
    if (!original) return;
    try {
      baixar(await baixarOriginal(inicial.id), original.nome, original.tipo);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não consegui baixar o original.');
    }
  };

  /* ---------- Trello ---------- */
  const [envio, setEnvio] = useState<EnvioTrello | undefined>();
  const estadoTrello = envio ?? fila.find((r) => r.id === inicial.id)?.trello;
  // o exemplo do tour tem o Enviar mesmo sem Trello: quem decide o que ele faz é o tour
  // #426: a cópia do aprovado já tem a Produção (o "herdado"): a revisão leva as artes a ela, mesmo sem o Trello
  const podeMandar = (temTrello() || doTour || estadoTrello?.estado === 'herdado') && !leitura && liberado;
  const noTrello = estadoTrello?.estado === 'enviado' || estadoTrello?.estado === 'duplicado';
  /** Grava o que está na tela e cria o card. */
  const mandarTrello = async () => {
    setEnvio({ estado: 'enviando', em: new Date().toISOString() });
    try {
      const atual = roteiroAtual();
      await armazenamento.salvar(atual);
      const r = await mandarParaTrello(atual);
      setEnvio({ estado: r.estado, url: r.url, em: new Date().toISOString(), por: pessoa?.nome });
      if (r.estado === 'duplicado') avisar('Essa claquete já tinha entrado hoje pelo upload antigo. Não criei outro card.');
      else if (r.avisos?.length) avisar(`Foi para o Trello, mas: ${r.avisos[0]}${r.avisos.length > 1 ? ` (e mais ${r.avisos.length - 1})` : ''}.`);
      // #426: a Produção do aprovado sem card (sem o Trello) recebe as artes no PROMeiro
      else avisar(r.url ? 'Foi para o Trello.' : 'As artes foram para a Produção.');
      return true;
    } catch (e) {
      const erro = e instanceof Error ? e.message : 'o servidor não respondeu';
      setEnvio({ estado: 'erro', erro, em: new Date().toISOString() });
      // #436: sem o Trello nesta instância, o que não foi são as artes para a Produção
      avisar(`${temConector('trello') ? 'Não foi para o Trello' : 'As artes não foram para a Produção'}: ${erro}`);
      return false;
    }
  };

  const perguntaProducao = meta.naProducao && !noTrello && podeMandar ? meta.naProducao : undefined;

  /** O botão principal: manda (ou atualiza o card da v2) e vai para o próximo; já mandado, só vai para o próximo. */
  const vaiMandar = podeMandar && !noTrello;
  const rotuloPrincipal =
    estadoTrello?.estado === 'enviando'
      ? 'Mandando…'
      : !vaiMandar
        ? 'Próximo'
        : estadoTrello?.estado === 'erro'
          ? 'Tentar de novo'
          : meta.v2De || estadoTrello?.estado === 'herdado'
            ? 'Atualizar'
            : 'Enviar';
  const acaoPrincipal = async () => {
    if (!liberado || estadoTrello?.estado === 'enviando') return;
    // o exemplo nunca vai ao Trello: o Enviar dele é do tour, que só aceita no passo de enviar. Aceito, o envio é
    // simulado, só na memória: "Mandando…" por um instante, e o tour leva de volta à fila
    if (doTour) {
      if (!enviarNoTour()) return;
      setEnvio({ estado: 'enviando', em: new Date().toISOString() });
      const [simulado] = await Promise.all([enviarExemplo(roteiroAtual()), new Promise((ok) => setTimeout(ok, MANDANDO_NO_TOUR_MS))]);
      setEnvio(simulado);
      return enviadoNoTour();
    }
    if (!vaiMandar) return proximo.r && irAoProximo();
    if (perguntaProducao) return comparar(inicial.id);
    // nada impede o envio: as pendências ficam à vista ao lado, e o que faltar o n8n completa depois
    if (await mandarTrello()) await irAoProximo();
  };
  const acaoRef = useRef(acaoPrincipal);
  acaoRef.current = acaoPrincipal;
  useEffect(() => {
    // na captura, antes do editor: senão o Ctrl+Enter também vira quebra de linha no texto
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) void acaoRef.current();
      }
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, []);

  /* ---------- as peças: o computador e o celular arrumam cada um do seu jeito ---------- */
  const travado = leitura || !liberado || undefined;
  /** "Escolher" na pendência: abre o campo na ficha. No celular, abre a ficha antes, para o campo estar na tela. */
  const escolherNaFicha = (seletor: string) => {
    if (celular) {
      flushSync(() => setFichaAberta(true));
      document.querySelector('.claquete')?.scrollIntoView({ block: 'start', behavior: semMovimento() ? 'auto' : 'smooth' });
    }
    document.querySelector<HTMLButtonElement>(`.claquete ${seletor}`)?.click();
  };
  /** "Ver" na pendência: no computador, abre a arte na lista; no celular, leva até ela no texto. */
  const verArte = (id?: string) => {
    const a = artes.find((x) => id && x.ids.includes(id));
    if (!celular) return abrirArte(a);
    if (a) apontarNoTexto(a);
  };
  // a claquete do topo: a regra da agenda (o nome de hoje na produção da arte; senão o guardado no padrão da casa)
  const nomeNoTopo = claqueteParaMostrar(meta, nomeNaProducao ? { claquete: nomeNaProducao } : null, inicial.id);
  // as versões que a claquete sabe (#152, #334): à mão, da planilha ou do roteiro, como o sufixo, uma vez só, se a
  // pessoa liga; o código entre parênteses do nome sai, e o resto do nome (a letra, a versão do roteiro) fica
  const claqueteNoTopo = nomeNaTela(nomeNoTopo) || meta.programa || 'Roteiro';
  const versoesNoTopo = versoesDaChamada({ lidas: versoesLidas, claquete: meta.claquete, planilha: planilhaDaClaquete(meta.claquete, inicial.planilha), apelido: apelidoDoRoteiro(inicial.id), mao: versoesAMaoDoRoteiro(inicial.id), dia: meta.dataExibicao ?? '' });
  // o código das versões da chamada e, depois, a letra e a versão do roteiro (#166), só o que não é o início
  const sufixoNoTopo = nomeNoTopo ? (
    <>
      <SufixoDaClaquete versoes={versoesNoTopo} />
      <MarcaDaLetraEVersao marca={marcaDaLetraEVersao(letraEVersaoDoRoteiro(meta))} nome={claqueteNoTopo} />
    </>
  ) : null;
  // o título do topo (#240): como o do card aberto, o clique dá ou muda o apelido ali mesmo; com apelido, a claquete
  // original aparece ao passar o mouse. A prioridade (#247) é só o grifo do nome, com o menu do clique direito.
  const tituloNoTopo = (
    <span className="trilha">
      <TituloDoCard alvo={{ roteiro: inicial.id }} claquete={meta.claquete} apelido={apelidoDoRoteiro(inicial.id)} podeMudar={comServidor && !leitura && !doTour} versaoDoRoteiro="" id="revisao-titulo" compacto>
        <strong>
          {comServidor && !doTour ? (
            <GrifoDaPrioridade alvo={{ roteiro: inicial.id }} alta={prioridade} praca={meta.praca} traco={tracoDe(inicial.id)} nome={claqueteNoTopo}>
              {celular ? <TextoDaClaquete texto={claqueteNoTopo} /> : claqueteNoTopo}
            </GrifoDaPrioridade>
          ) : celular ? (
            <TextoDaClaquete texto={claqueteNoTopo} />
          ) : (
            claqueteNoTopo
          )}
          {sufixoNoTopo}
        </strong>
      </TituloDoCard>
    </span>
  );

  /* o palpite do redator: na claquete (o campo Redator) e em "Para revisar" */
  const estadoRedator = estadoDoRedator(meta);
  const recusarRedator = () => mudarMeta(recusarPalpite(metaRef.current));
  const palpiteRedator: PalpiteNoCampo | undefined = estadoRedator && !leitura ? { ...estadoRedator, sugeridos: sugeridosDoMenu(meta), recusar: recusarRedator } : undefined;
  // a Produção do roteiro (#248), lida uma vez para a lateral: as informações, as Artes (Do pedido + Alterações) e os caminhos
  const producaoDoRoteiro = useProducaoDoRoteiro({ roteiro: inicial.id, praca: meta.praca ?? '', vez: estadoTrello?.estado ?? '', ler: !doTour, artesDoTexto: artesUnicas(saida.artes).map((a) => a.texto).join('\n') });
  /* as pessoas (#240), dentro da claquete (#343): o redator, que a revisão corrige, o editor da Pauta e os designers */
  const campoDoRedator = (
    <EscolhaDeNome rotulo="Redator" valor={meta.redator ?? ''} opcoes={redatoresConhecidos} mudar={(v) => mudarMeta({ redator: v })} semente={(meta.claquete || '') + 'redator'} palpite={palpiteRedator} soLeitura={!!travado} vazio={<span className="escolher-vago">escolher</span>} />
  );
  const pessoasDaRevisao = <PessoasDaRevisao producao={producaoDoRoteiro} editor={meta.editor ?? ''} redator={{ nome: meta.redator ?? '', podeTrocar: !travado, campo: campoDoRedator }} />;
  const artesDoCardLidas = producaoDoRoteiro.lida?.artesDoCard;
  useEffect(() => {
    const feitas = new Set((artesDoCardLidas ?? []).filter((a) => a.feita && !ehAlteracao(a.nome)).map((a) => chaveDeArte(a.nome)));
    setFeitasNoCard((antes) => (antes.size === feitas.size && [...feitas].every((k) => antes.has(k)) ? antes : feitas));
  }, [artesDoCardLidas]);
  const ficha = (
    <Claquete
      dados={meta}
      pessoas={pessoasDaRevisao}
      travada={!!travado}
      mudar={mudarMeta}
      estimadaSeg={saida.roteiro.duracaoEstimadaSeg}
      comAtracao
      cadastrarAtracao={cadastrarAtracao && meta.claquete ? () => cadastrarAtracao(meta.programa.trim() || meta.claquete) : undefined}
      balaoLigar={
        cadastrarAtracao && meta.claquete
          ? (fechar) => (
              <BalaoLigar
                claquete={meta.claquete}
                aberto={inicial.id}
                avisar={avisar}
                fechar={fechar}
                nova={(n) => (fechar(), cadastrarAtracao(meta.programa.trim() || meta.claquete, n))}
                cadastrar={cadastroDaAtracao.cadastrar}
                ligado={(nome) => {
                  fechar();
                  const antes = metaRef.current;
                  const p = programasConhecidos().find((x) => x.nome === nome);
                  mudarMeta({ programa: nome, ...(p ? { tipoPrograma: p.tipo } : {}) });
                  return () => mudarMeta({ programa: antes.programa, tipoPrograma: antes.tipoPrograma });
                }}
              />
            )
          : undefined
      }
      recolhivel={celular ? { aberta: fichaAberta, mudar: setFichaAberta } : undefined}
      pracaTravada={pracaNaRevisao(inicial).motivo}
    />
  );
  /* as informações da revisão (#240, #343): o estado e a linha do tempo do card */
  // #345: as versões do texto na linha do tempo, cada uma com o "ver" e, quando dá para mudar o texto, o "restaurar"
  // (a mais recente é o texto de agora: só o "ver")
  // o restaurar muda o texto: segue o cadeado, como digitar (fechado, ele chacoalha e avisa; no celular, que não muda o
  // texto da revisão, só o "ver")
  const podeRestaurar = veVersoes && restauraVersoes && !leitura && !!editor && temCadeado;
  const doTexto: ItemDoTempoComAcoes[] = versoes.map((v, i) => ({
    quando: v.criadoEm,
    texto: fraseDaVersao(v),
    ...quemEAcaoDaVersao(v),
    doPROMeiro: true,
    acoes: (
      <>
        <button type="button" className="botao-texto versao-ver" aria-label={`Ver a versão ${v.n}`} onClick={(e) => setVersaoAberta({ v, origem: e.currentTarget.closest('li') })}>
          ver
        </button>
        {podeRestaurar && i > 0 && (
          <button type="button" className="botao-texto versao-restaurar" aria-label={`Restaurar a versão ${v.n}`} onClick={() => void restaurar(v)}>
            restaurar
          </button>
        )}
      </>
    ),
  }));
  const informacoes = <InformacoesDaRevisao producao={producaoDoRoteiro} chegou={inicial.criadoEm} doTexto={doTexto} />;
  const avisosDoTrello = (
    <>
      {perguntaProducao && (
        <section className="cartao trello-lado pergunta-producao" aria-label="Já na produção da arte">
          <a className="card-existente" href={perguntaProducao.url} target="_blank" rel="noreferrer" title="Já está no Trello">
            <Icone nome="quadro" tam={15} traco={2.2} />
            <b>{perguntaProducao.claquete}</b>
            {perguntaProducao.entrada && <small>{dataCurtaComDia(new Date(perguntaProducao.entrada).toLocaleDateString('sv', { timeZone: 'America/Sao_Paulo' }))}</small>}
          </a>
          <button className="botao primario largo" onClick={() => comparar(inicial.id)}>Comparar e decidir</button>
        </section>
      )}
      {/* #436: só com o Trello configurado (falta a lista); sem o conector, nada fala dele */}
      {comServidor && temConector('trello') && !temTrello() && !leitura && (
        <section className="cartao trello-lado desligado" aria-label="Trello">
          <small><Icone nome="quadro" tam={13} /> O envio está desligado neste servidor: faltam TRELLO_KEY, TRELLO_TOKEN e TRELLO_LISTA nas variáveis do stack.</small>
        </section>
      )}
    </>
  );
  // aceito o palpite, a linha "Sem redator" recolhe pela altura antes de sair da lista
  const semRedatorNaLista = lista.some((p) => p.id === 'sem-redator');
  const lugarDoRedator = useRef(0);
  if (semRedatorNaLista) lugarDoRedator.current = lista.findIndex((p) => p.id === 'sem-redator');
  const redatorSaindo = useSaida(semRedatorNaLista, 1000);
  const listaNaTela = redatorSaindo ? [...lista.slice(0, lugarDoRedator.current), { id: 'sem-redator' as const, texto: 'Sem redator', dispensavel: false }, ...lista.slice(lugarDoRedator.current)] : lista;
  const escolherRedator = () => abrirEscolhaDoRedator(celular);
  const acoesDoRedator = () => {
    const sugerido = estadoRedator?.estado === 'sugerido' && !leitura;
    // aceito: o nome aparece no lugar do palpite enquanto a linha recolhe
    if (redatorSaindo) return <span className="aceito-na-linha">{meta.redator}</span>;
    return (
      <>
        {sugerido && <PalpiteAMao sugestao={estadoRedator.sugestao} aceitar={(nome) => mudarMeta({ redator: nome })} recusar={recusarRedator} comMotivo={false} />}
        {(!sugerido || !celular) && <button className="botao-texto" onClick={escolherRedator}>Escolher</button>}
      </>
    );
  };
  const itensPendentes = (
    <ul>
      {listaNaTela.map((p) => (
        <li key={p.id} className={p.id === 'sem-redator' ? `linha-redator ${redatorSaindo ? 'saindo' : ''}` : undefined} aria-hidden={(p.id === 'sem-redator' && redatorSaindo) || undefined}>
          <span>{p.texto}</span>
          <span className="pendencia-acoes">
            {p.id === 'sem-redator' && acoesDoRedator()}
            {/* a data a confirmar (#346): as leituras possíveis do nome como botões ("26/12?"), um toque confirma; o
                seletor continua no "Escolher" */}
            {p.id === 'sem-data' && p.texto === TEXTO_CONFIRMAR_DATA && !leitura && (
              <SugestoesEmBotoes
                className="sugestoes-da-data"
                rotulo="Qual é a data?"
                opcoes={sugestoesDaData(meta.claquete, meta.programa ? [meta.programa] : []).map((x) => ({ valor: x.iso, nome: x.rotulo, dica: dataPorExtenso(x.iso, true) }))}
                escolher={(iso) => mudarMeta({ dataExibicao: iso })}
              />
            )}
            {p.id === 'sem-data' && (
              <button className="botao-texto" onClick={() => escolherNaFicha('.campo-data button')}>Escolher</button>
            )}
            {p.id === 'arte-longa' && p.arte && (
              <button className="botao-texto" onClick={() => verArte(p.arte)}>Ver</button>
            )}
          </span>
          {p.id === 'sem-redator' && celular && estadoRedator?.estado === 'sugerido' && !redatorSaindo && <span className="motivo motivo-linha">{estadoRedator.sugestao.motivo}</span>}
        </li>
      ))}
    </ul>
  );
  const pendenciasNoComputador = listaNaTela.length > 0 && (
    <div className={`pendencias-editor ${lista.length ? '' : 'recolhendo'}`} aria-label="Para revisar">
      <div className="cab-artes"><b>Para revisar</b><span className="rotulo">{listaNaTela.length}</span></div>
      {itensPendentes}
      <hr className="sep-artes" />
    </div>
  );
  /** No celular, "Para revisar" recolhe: fechado, as pendências numa linha; aberto, a lista com "Ver" e "Escolher". */
  const pendenciasNoCelular = listaNaTela.length > 0 && (
    <section className={`cartao pendencias-editor pendencias-celular ${pendenciasAbertas ? 'aberta' : ''} ${lista.length ? '' : 'recolhendo'}`} aria-label="Para revisar">
      <button type="button" className="pend-topo" aria-expanded={pendenciasAbertas} onClick={() => setPendenciasAbertas((v) => !v)}>
        <span className="cab-artes"><b>Para revisar</b><span className="rotulo">{listaNaTela.length}</span></span>
        <span className="pend-linha-dobra"><span><span className="pend-linha">{listaNaTela.map((x) => x.texto).join(' · ')}</span></span></span>
        <span className="chev"><Icone nome="baixo" tam={16} traco={2.2} /></span>
      </button>
      <div className="pend-dobra" inert={!pendenciasAbertas || undefined}>
        <div>{itensPendentes}</div>
      </div>
    </section>
  );
  // a barra do lote: no computador, no alto da lista; no celular, no lugar da barra de baixo. As mesmas ações.
  const contaDoLote = <span className="conta"><b>{selecionadas.length}</b> {selecionadas.length === 1 ? 'selecionada' : 'selecionadas'}</span>;
  const acoesDoLote = (
    <>
      <button type="button" className="botao-texto" onClick={() => marcarVarias('existe')}><Icone nome="certo" tam={13} traco={2.2} /> Já existem</button>
      <button type="button" className="botao-texto" onClick={() => marcarVarias('fora')}><Icone nome="fechar" tam={13} traco={2.2} /> Não produzir</button>
      <button type="button" className="botao-texto" onClick={() => marcarVarias(null)}><Icone nome="desfazer" tam={13} traco={2.2} /> Produzir</button>
    </>
  );
  /** A complexidade das selecionadas: os três fogos lado a lado (no computador, cada um com a sua tecla). */
  const fogosDoLote = (
    <span className="cx-lote">
      {([1, 2, 3] as const).map((n) => (
        <button key={n} type="button" aria-label={`Complexidade ${NOME_DA_COMPLEXIDADE[n]} nas selecionadas`} title={celular ? undefined : `${NOME_DA_COMPLEXIDADE[n]} (${n})`} onClick={() => nivelDasArtes(selecionadas, n)}>
          <Fogo n={n} escala={n === 1 ? 1.2 : 1} />{!celular && <kbd>{n}</kbd>}
        </button>
      ))}
    </span>
  );
  const fecharLote = <button type="button" className="fechar-lote" aria-label="Limpar a seleção" title={celular ? undefined : 'Limpar (Esc)'} onClick={() => setSelecionadas([])}><Icone nome="fechar" tam={celular ? 14 : 12} traco={2.4} /></button>;
  // o cabeçalho "N artes" é o do `ArtesQueRecolhem` (a mesma lista que recolhe da folha de escrita); ao lado do número,
  // o que fica fora e o que falta
  const extraDasArtes = (nFora > 0 || (TIPOS_NA_LISTA && semTipo > 0)) && (
    <>
      {nFora > 0 && <span className="rotulo">+{nFora} fora</span>}
      {TIPOS_NA_LISTA && semTipo > 0 && <span className="rotulo">falta o tipo de {semTipo}</span>}
    </>
  );
  const listaDasArtes = (
    <>
      {artes.length === 0 && (celular ? <p className="suave pequeno">As artes sublinhadas no texto aparecem aqui.</p> : <p className="suave pequeno">Selecione um trecho e use <kbd>{atalho('Mod-u')}</kbd>: a arte aparece aqui.</p>)}
      {selecionadas.length > 0 && !leitura && !celular && (
        <div className="barra-lote" role="toolbar" aria-label="Marcar as artes selecionadas">
          {contaDoLote}
          {acoesDoLote}
          {fogosDoLote}
          {fecharLote}
        </div>
      )}
      <ol className={`artes ${TIPOS_NA_LISTA ? '' : 'so-lista'} ${emLote ? 'em-lote' : ''}`} {...(podeLote && dedoNaLista)}>
        {!TIPOS_NA_LISTA && (
          <Vagas itens={artes} chave={(a) => a.id}>
          {(a) => {
            const k = chaveDeArte(a.texto);
            const marcada = marcadasJa.has(k) ? 'existe' : marcadasFora.has(k) ? 'fora' : null;
            const cx = complexidadeDaArte(meta, k);
            return (
            <li
              key={a.id}
              data-id={a.id}
              className={`${ativa && a.ids.includes(ativa.id) ? 'ativa' : ''} ${realce === a.id || (arteDoBalao && a.ids.includes(arteDoBalao.id)) ? 'realcada' : ''} ${marcada ? `marcada ${marcada}` : ''} ${selecionadas.includes(a.id) ? 'selecionada' : ''}`}
              aria-selected={selecionadas.length ? selecionadas.includes(a.id) : undefined}
              // no celular não há mouse: o realce é o do toque no nome (apontarNoTexto)
              {...(!celular && {
                onMouseEnter: () => {
                  sobOMouse.current = a.id;
                  setRealce(a.id);
                },
                onMouseLeave: () => {
                  sobOMouse.current = null;
                  setRealce(null);
                },
              })}
            >
              <button className="arte-linha" onMouseDown={(e) => e.shiftKey && e.preventDefault()} onClick={(e) => clicarArte(a, e)} onFocus={celular ? undefined : () => setRealce(a.id)} onBlur={celular ? undefined : () => setRealce(null)}>
                {/* a bolinha do índice: na arte a produzir, marca "já existe"; na que existe ou está fora, devolve à lista.
                    Com Shift, Ctrl ou ⌘ o clique segue para a seleção da linha. */}
                <span
                  className="b"
                  data-marca={leitura ? undefined : (marcada ?? 'produzir')}
                  title={leitura ? undefined : marcada === 'existe' ? `Arte ${a.ordem} · já existe · clique para voltar a produzir`
                    : marcada === 'fora' ? `Arte ${a.ordem} · não produzir · clique para voltar a produzir` : `Arte ${a.ordem} · clique: já existe`}
                  onClick={(e) => {
                    if (leitura || e.shiftKey || e.metaKey || e.ctrlKey) return;
                    e.stopPropagation();
                    marcarArte(a, marcada ? null : 'existe');
                  }}
                >
                  <span className="num">{a.ordem}</span>
                  <Icone nome="certo" tam={11} traco={2.8} />
                </span>
                <span className="txt">
                  <b>{marcada ? <Riscado semente={a.ordem} desde={desdeDaMarca.get(k)}>{a.texto}</Riscado> : a.texto}</b>
                  {comSobra(a.ids) && <AvisoNaArte texto={AVISO_DA_PONTUACAO} />}
                </span>
              </button>
              {/* na arte marcada (✓ ou ✕), o lugar do fogo e do × fica reservado e vazio: o texto não cresce para ele, e
                  marcar ou devolver a arte não muda a quebra das linhas nem a altura da linha */}
              {!leitura && marcada && (
                <>
                  <span className="cx-vaga" aria-hidden="true" />
                  <span className="acoes-arte" aria-hidden="true"><span className="tirar-vaga" /></span>
                </>
              )}
              {!leitura && !marcada && (
                <>
                  {/* a coluna da complexidade da arte: largura fixa, o fogo do nível centrado nela; o clique sobe um nível */}
                  <button className="cx" aria-label={`Complexidade ${NOME_DA_COMPLEXIDADE[cx]}`} title={`Complexidade: ${NOME_DA_COMPLEXIDADE[cx]} · clique sobe um nível (1, 2, 3)`} onClick={() => subirFogo(a)}>
                    <FogoComTroca n={cx} />
                  </button>
                  <span className="acoes-arte">
                    <button className="tirar-arte" aria-label={`Não produzir "${a.texto}"`} title="Não produzir (sai do checklist)" onClick={() => marcarArte(a, 'fora')}>
                      <Icone nome="fechar" tam={13} traco={2.2} />
                    </button>
                  </span>
                </>
              )}
            </li>
            );
          }}
          </Vagas>
        )}
        {/* #372: as artes fora do texto, depois das do texto (#414: como as outras, sem etiqueta); o × as tira (não vão ao card) */}
        {!TIPOS_NA_LISTA && (
          <Vagas itens={foraDaRevisao} chave={(n) => `fora:${chaveDeArte(n)}`}>
            {(nome) => {
              const cx = complexidadeDaArte(meta, chaveDeArte(nome));
              const ordem = artes.length + foraDaRevisao.indexOf(nome) + 1;
              return (
                <li className="fora-do-texto" data-fora={nome}>
                  <span className="arte-linha">
                    {/* a bolinha só numera (a arte fora do texto não tem o "já existe" das do texto) */}
                    <span className="b">
                      <span className="num">{ordem}</span>
                    </span>
                    <span className="txt">
                      <b>{nome}</b>
                    </span>
                  </span>
                  {!leitura && (
                    <>
                      <button className="cx" aria-label={`Complexidade ${NOME_DA_COMPLEXIDADE[cx]}`} title={`Complexidade: ${NOME_DA_COMPLEXIDADE[cx]} · clique sobe um nível (1, 2, 3)`} onClick={() => subirFogo({ texto: nome })}>
                        <FogoComTroca n={cx} />
                      </button>
                      <span className="acoes-arte">
                        <button className="tirar-arte" aria-label={`Tirar "${nome}"`} title="Tirar a arte (não vai ao card)" onClick={() => mudarMeta(tirarForaDoTexto(meta, nome))}>
                          <Icone nome="fechar" tam={13} traco={2.2} />
                        </button>
                      </span>
                    </>
                  )}
                </li>
              );
            }}
          </Vagas>
        )}
        {TIPOS_NA_LISTA && artes.map((a) => {
          const subtipo = normalizarSubtipo(a.attrs.subtipo);
          const esta = aberta === a.id;
          return (
            <li key={a.id} className={`${esta ? 'aberta' : ''} ${ativa?.id === a.id ? 'ativa' : ''}`} onMouseEnter={() => setRealce(a.id)} onMouseLeave={() => setRealce(null)}>
              <button
                className="arte-linha"
                aria-expanded={esta}
                onClick={() => (esta ? setAberta(null) : abrirArte(a))}
              >
                <Miniatura subtipo={subtipo} />
                <span className="txt"><b>{a.texto}</b><span className={subtipo ? '' : 'pede'}>{subtipo ? nomesDosTipos(a.attrs.subtipo) : esta ? 'escolha o tipo' : 'sem tipo'}</span></span>
                <span className="b">{a.ordem}</span>
              </button>
              {esta && editor && (
                <EscolhaDeTipo valor={subtipo} atalhos escolher={(novo) => escolherTipo(a, novo)} />
              )}
            </li>
          );
        })}
      </ol>
      {/* #372: o "+ arte" do card, para a arte fora do texto; quem mexe na lista da revisão inclui */}
      {!leitura && !TIPOS_NA_LISTA && <MaisArte incluir={incluirArteFora} />}
    </>
  );
  const menuMais = (
    <div className="exportar">
      <button className="botao-icone mais-acoes" aria-haspopup="menu" aria-expanded={exportando} title="Exportar" aria-label="Exportar" onClick={() => setExportando((v) => !v)}>
        <span aria-hidden="true">···</span>
      </button>
      {exportando && (
        <div className="menu menu-exportar" role="menu">
          <button role="menuitem" className="menu-item alto" onClick={() => exportarComo('docx')}>
            <Selo nome="arquivo" /><span className="menu-texto"><strong>Roteiro em Word</strong><small>Padronizado, com a lista de artes no fim</small></span>
          </button>
          <button role="menuitem" className="menu-item alto" onClick={() => exportarComo('json')}>
            <Selo nome="baixar" /><span className="menu-texto"><strong>Dados (.json)</strong><small>Metadados, artes e o roteiro para reabrir</small></span>
          </button>
          <div className="menu-sep" />
          <button role="menuitem" className="menu-item" onClick={() => exportarComo('lista')}><Selo nome="copiar" /><span className="menu-texto">Copiar lista de artes</span></button>
          <button role="menuitem" className="menu-item" onClick={() => exportarComo('pdf')}><Selo nome="imprimir" /><span className="menu-texto">Imprimir ou salvar em PDF</span></button>
        </div>
      )}
    </div>
  );
  // o botão do Trello (#240): a peça de todo o app, no azul do Trello; sem link (o upload antigo), parado, com o porquê
  const noTrelloEl = noTrello && (
    <BotaoDoTrello href={estadoTrello?.url} lado="antes" className="no-trello" title={estadoTrello?.url ? `No Trello${estadoTrello.por ? ` · mandado por ${estadoTrello.por}` : ''}` : 'A claquete já tinha entrado pelo upload antigo'} />
  );
  const botaoPrincipal = (podeMandar && !noTrello) || proximo.r ? (
    <div className="acao-principal">
      <button
        className={`botao primario ${estadoTrello?.estado === 'erro' ? 'erro' : ''}`}
        disabled={!liberado || estadoTrello?.estado === 'enviando' || (podeMandar && !noTrello && !!perguntaProducao)}
        title={
          podeMandar && !noTrello
            ? perguntaProducao
              ? 'Antes, compare com o que já está no Trello e decida'
              : estadoTrello?.estado === 'erro'
                ? estadoTrello.erro
                : `${estadoTrello?.estado === 'herdado' ? 'Leva as artes desta versão ao card que já existe' : meta.v2De ? 'Põe as artes novas no card que já existe' : 'Cria o card com as artes, os campos e o PDF'} · complexidade ${NOME_DA_COMPLEXIDADE[complexidadeDoCard]}${proximo.r ? ` e abre ${proximo.r.meta.claquete || 'o próximo'}` : ''} (${atalho('Mod-Enter')})`
            : `${proximo.r?.meta.claquete || 'Próximo roteiro'} (${atalho('Mod-Enter')})`
        }
        onClick={() => void acaoPrincipal()}
      >
        {podeMandar && !noTrello && <Icone nome="quadro" tam={15} traco={2.2} />}
        {rotuloPrincipal}
        {!podeMandar || noTrello ? <Icone nome="seta" tam={14} traco={2.2} /> : null}
      </button>
    </div>
  ) : null;

  // Marcações | Original: no computador, quando a folha tem as setas da fila, ele entra na linha delas, depois da seta do
  // próximo (solto no canto, ficava por cima da seta e ela aparecia através do "Original")
  const comNav = !!(vizinhos.anterior || vizinhos.seguinte || proximo.total > 0);
  const seletorNaNav = temOriginal && comNav && !celular;
  const seletorDaVista = <SeletorDoOriginal vista={vista} mudar={setVista} nome={inicial.original?.nome} naNav={seletorNaNav} />;
  const setaSeguinte = vizinhos.seguinte ? (
    <button className="botao-icone seta-nav" title={`${vaiMandar ? 'Pular, sem mandar, para' : 'Próximo:'} ${vizinhos.seguinte.meta.claquete || 'o próximo'}`} aria-label={vaiMandar ? 'Pular para o próximo' : 'Próximo roteiro'} onClick={() => abrir(vizinhos.seguinte!.id)}>
      <Icone nome="seta" tam={17} traco={2.2} />
    </button>
  ) : null;
  // as Artes num bloco só (#248): com a Produção, Do pedido + Alterações; antes dela, a lista da revisão (a que marca)
  const artesNaLateral = (
    <ArtesDaRevisao
      producao={producaoDoRoteiro}
      mudadas={artesMudadas}
      renomeou={(antes, depois) => anotarArteMudada({ arte: depois, antes, deOnde: 'revisao', quem: pessoaRef.current?.nome ?? null, quando: new Date().toISOString() })}
      doTexto={foraDoCard}
      avisos={avisosDasArtes}
      recolhida={artesRecolhidasAgora}
      alternar={() => void lembrarArtesRecolhidas(!artesRecolhidas())}
      semProducao={
        <ArtesQueRecolhem className={celular ? 'artes-celular' : ''} rotulo="Artes" bloco inert={travado} n={nAProduzir + foraDaRevisao.length} extra={extraDasArtes} antes={celular ? undefined : pendenciasNoComputador || undefined}>
          {listaDasArtes}
        </ArtesQueRecolhem>
      }
    />
  );
  const caminhosNaLateral = <CaminhosDaRevisao producao={producaoDoRoteiro} praca={meta.praca ?? ''} claquete={meta.claquete} recolhida={caminhosRecolhidos} alternar={() => setCaminhosRecolhidos((r) => !r)} />;

  const cadeado = (
    <CadeadoDoTexto
      aberto={destravado}
      chacoalhar={chacoalhar}
      mudar={() => {
        setDestravado((v) => !v);
        // o foco volta ao texto, onde a pessoa estava, para já sair digitando
        editor?.commands.focus();
      }}
    />
  );

  return (
    <div className="pagina editor">
      {sala && sincronizado && <PonteirosDaSala sala={sala} eu={pessoa?.email ?? ''} editor={editor} />}
      {/* #331: a barra do topo do app (o logo, os caminhos, a lupa e o perfil), como em todas as telas; embaixo, a barra
          do roteiro (o voltar, a claquete, o salvo e as ações) */}
      {topo}
      <header className="topo" data-ancora="topo">
        {celular ? (
          <>
            <BotaoDeVoltar rotulo={rotuloDoVoltar} voltar={voltar} />
            {tituloNoTopo}
            {menuMais}
          </>
        ) : (
          <>
            <div className="topo-esq">
              <BotaoDeVoltar rotulo={rotuloDoVoltar} voltar={voltar} />
              {tituloNoTopo}
              {leitura ? (
                <span className="salvo so-leitura">
                  <Icone nome="olho" tam={13} /> só leitura
                </span>
              ) : (
                // o salvo na bolinha (#331), o mesmo da folha de escrita: nunca um ✓
                <MarcaDeSalvo marca={salvo ? 'salvo' : 'salvando'} />
              )}
              {doTour && <span className="nota-exemplo">exemplo do tour</span>}
            </div>

            <span />

            <div className="topo-dir">
              {presentes.length > 0 && (
                <div className="presentes" aria-label={`Também neste roteiro: ${presentes.map((x) => x.nome).join(', ')}`}>
                  {presentes.slice(0, 4).map((x) => (
                    <span key={x.email} className="presente" style={{ background: x.cor }} title={`${x.nome} está neste roteiro`}>
                      {x.nome.split(/\s+/).map((n) => n[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase()}
                    </span>
                  ))}
                  {presentes.length > 4 && <span className="presente mais">+{presentes.length - 4}</span>}
                </div>
              )}
              {comServidor && (sou || inicial.aberto) && (
                <>
                  {!inicial.aberto && (
                  <div className="compartilhar">
                    <button className={`visibilidade ${publico || pessoas.length ? 'publico' : ''}`} aria-haspopup="dialog" aria-expanded={compartilhando} onClick={() => setCompartilhando((v) => !v)}>
                      <Icone nome={publico ? 'olho' : pessoas.length ? 'pessoas' : 'cadeado'} tam={14} traco={2} />
                      {publico ? 'Todos veem' : pessoas.length ? plural(pessoas.length, 'pessoa', 'pessoas') : 'Só eu'}
                    </button>
                    {compartilhando && <Compartilhar publico={publico} pessoas={pessoas} mudar={compartilhar} />}
                  </div>
                  )}
                </>
              )}
              {menuMais}
              {noTrelloEl}
              {botaoPrincipal}
            </div>
          </>
        )}
      </header>

      <div className="mesa">
        <div className={`area ${colunas ? 'larga' : ''}`} ref={area}>
          {/* no celular, uma página só: a ficha e o "Para revisar" antes do texto e a lista de artes depois dele.
              O texto fica no mesmo lugar da árvore nos dois arranjos, para o editor não ser montado de novo */}
          {celular && (
            <div className="antes-do-texto">
              <div className="lado-ficha">
                {ficha}
              </div>
              {informacoes}
              {avisosDoTrello}
              <div className="lado-ficha" inert={travado}>
                {pendenciasNoCelular}
              </div>
            </div>
          )}
          <article ref={folhaRef} className={`folha${paginas ? ' em-a4' : ''}${noOriginal ? ' no-original' : ''}`} data-ancora="folha" style={paginas ? { minHeight: paginas.n * (paginas.altura + paginas.respiro) - paginas.respiro } : undefined}>
            {paginas && <FundoDasFolhas paginas={paginas} />}
            {/* o canto da folha (#240, #279): o cadeado, a folha (Coluna | Página, #257) e a vista (Marcações | Original)
                lado a lado, na mesma altura, sem um por cima do outro */}
            {(vista === 'texto' || (noOriginal && (baixaOOriginal || !seletorNaNav))) && (
              <div className="canto-da-folha">
                {temCadeado && vista === 'texto' && cadeado}
                {vista === 'texto' && <SeletorDaFolha folha={folhaDoTexto} mudar={escolherAFolha} />}
                {/* #345: o baixar original mora na vista do original, no canto dela */}
                {noOriginal && baixaOOriginal && original && (
                  // #401: a dica é o `title` de sempre (como a do cadeado e a da folha), sem o balão escuro
                  <button className="botao-icone baixar-original" aria-label={`Baixar o original, ${original.nome}`} title={`Baixar o original · ${original.nome} · ${tamanhoLegivel(original.tamanho)}`} onClick={() => void baixarODoc()}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z M14 3v5h5" />
                      <path className="seta-baixar" d="M12 11v6 M9.5 14.5L12 17l2.5-2.5" />
                    </svg>
                  </button>
                )}
                {temOriginal && !seletorNaNav && seletorDaVista}
              </div>
            )}
            {comNav && (
              <nav className="nav-folha" aria-label="Fila de revisão">
                {vizinhos.anterior ? (
                  <button className="botao-icone seta-nav voltar" title={`Anterior: ${vizinhos.anterior.meta.claquete || 'sem claquete'}`} aria-label="Roteiro anterior" onClick={() => abrir(vizinhos.anterior!.id)}>
                    <Icone nome="seta" tam={17} traco={2.2} />
                  </button>
                ) : (
                  <span />
                )}
                <span className="restam-mao">{proximo.total ? <><b>+{proximo.total}</b> para revisar</> : 'último da fila'}</span>
                {seletorNaNav ? (
                  <span className="nav-direita">
                    {setaSeguinte}
                    {seletorDaVista}
                  </span>
                ) : (
                  setaSeguinte ?? <span />
                )}
              </nav>
            )}
            {leitura && (
              <div className="faixa-leitura">
                <span>Roteiro de <strong>{nomeDoCadastro(inicial.criadoPor?.email, inicial.criadoPor?.nome, cadastroDePessoas) ?? 'um colega'}</strong>. Você pode ler e exportar.</span>
                <button className="botao" onClick={duplicarParaEditar}><Icone nome="duplicar" tam={14} /> Duplicar para editar</button>
              </div>
            )}
            {/* Marcações | Original (#306): cada página na vaga dela (as Vagas); a que não está à vista fica montada e escondida */}
            <div {...vagaDaVista('texto')}>
              <div className="vaga-dentro">
                {colunas && (
                  <div className="colunas-topo rotulo">
                    <span>{colunas[0]}</span>
                    <span>{colunas[1]}</span>
                  </div>
                )}
                <div
                  ref={corpoDoTexto}
                  className={`${colunas ? 'corpo em-colunas' : 'corpo'} ${sincronizado ? '' : 'chegando'} ${sonorasNoTexto ? '' : 'sonoras-recolhidas'} ${temCadeado ? 'com-cadeado' : ''} ${destravado ? 'destravado' : ''}`}
                  onContextMenu={aoMenuDeContexto}
                  onClick={celular ? tocarNoTexto : undefined}
                  onPointerDown={() => {
                    arrastando.current = true;
                    setBarra(null);
                  }}
                  onPointerUp={() => {
                    arrastando.current = false;
                    setSelVersao((v) => v + 1);
                  }}
                >
                  <EditorContent editor={editor} />
                </div>
                <footer className="folha-fim">
                  <div className="fim-linha"><span>fim</span></div>
                  <p className="dicas">
                    <span><kbd>{atalho('Mod-u')}</kbd> marca como arte</span>
                    <span><kbd>CAIXA ALTA</kbd> é locução</span>
                    {/* recolhe ou mostra as falas dentro do texto; sem sonoras, não aparece */}
                    {saida.sonoras.length > 0 && (
                      <button type="button" className="botao-texto chave-sonoras" aria-pressed={!sonorasNoTexto} onClick={() => setSonorasNoTexto((v) => !v)}>
                        {sonorasNoTexto ? 'Esconder as sonoras' : 'Mostrar as sonoras'}
                      </button>
                    )}
                  </p>
                </footer>
              </div>
            </div>
            <svg ref={camadaDoTexto} className="camada-riscos camada-do-texto" aria-hidden="true" />
            {/* o minimapa (#257), à esquerda da folha (#279): só no computador e com o texto à vista (#393: no Original, sai
                deslizando para a lateral e volta do mesmo jeito) */}
            {!celular && editor && <MinimapaDoRoteiro corpo={corpoDoTexto} pendentes={pendentesDoMapa} versao={docVersao} visivel={!noOriginal} />}
            {/* no original, só as páginas do Word (ou do PDF), na largura da coluna, sem a folha de trás (#306) */}
            {temOriginal && originalAberto.current && (
              <div {...vagaDaVista('original')}>
                <div className="vaga-dentro">
                  <div className="corpo-original">
                    <VisorOriginal id={inicial.id} nome={inicial.original?.nome} artes={saida.artes.map((x) => x.texto)} inteira />
                  </div>
                </div>
              </div>
            )}
            <Decupagem saida={saida} />
          </article>

          {celular ? (
            <div className="depois-do-texto">
              {artesNaLateral}
              {caminhosNaLateral}
              <BlocosDaDecupagem editor={editor} versao={docVersao} />
            </div>
          ) : (
            /* a lateral, à direita, a mesma na revisão e na leitura (#248): a claquete preta, a Produção e as pessoas, as
               Artes (Do pedido + Alterações), os caminhos e os blocos de decupagem. Só o que se muda trava (inert) */
            <aside className="lado" ref={lado} data-ancora="lado" aria-label="Claquete e artes">
              <div className="lado-ficha">
                {ficha}
              </div>
              {informacoes}
              {avisosDoTrello}
              {artesNaLateral}
              {caminhosNaLateral}
              <BlocosDaDecupagem editor={editor} versao={docVersao} />
            </aside>
          )}

          {/* só em roteiro individual: com mais gente, desfazer pelo controle ficaria confuso */}
          {editor && sou && !publico && pessoas.length === 0 && !celular && <LinhaDoTempo editor={editor} versao={docVersao} />}

          {versaoAberta && (
            <VersaoAberta
              id={inicial.id}
              versao={versaoAberta.v}
              agora={saida.texto.completo}
              origem={versaoAberta.origem}
              restaurar={podeRestaurar && versaoAberta.v.n !== versoes[0]?.n ? () => void restaurar(versaoAberta.v) : undefined}
              fechar={() => setVersaoAberta(null)}
            />
          )}
          <CaixinhaDoDesfazer caixinha={voltaDaVersao && { id: voltaDaVersao.vez, texto: voltaDaVersao.texto, desfazer: voltaDaVersao.desfazer, fechar: () => setVoltaDaVersao(null) }} />

          {editor && barra && !leitura && !menu && !popover && <BarraFlutuante editor={editor} x={barra.x} y={barra.y} />}
          {editor && balao?.tipo === 'selecao' && (
            <BalaoDoCelular editor={editor} trecho={balao} area={area} versao={docVersao + medida} rotulo="Marcar o trecho como arte">
              <button type="button" className="bf-arte" onClick={() => marcarNoCelular(balao)}><Icone nome="arte" tam={17} traco={1.9} /> Arte</button>
            </BalaoDoCelular>
          )}
          {editor && arteDoBalao && (
            <BalaoDoCelular editor={editor} trecho={arteDoBalao} area={area} versao={docVersao + medida} rotulo={`Arte ${arteDoBalao.ordem}`}>
              <span className="bf-num">Arte {arteDoBalao.ordem}</span>
              {sobraNasMarcas.has(arteDoBalao.id) && <AvisoNaArte texto={AVISO_DA_PONTUACAO} />}
              <button type="button" className="bf-desmarcar" onClick={() => (atualizarMarca(editor, arteDoBalao, null), setBalao(null))}><Icone nome="borracha" tam={17} traco={1.9} /> Desmarcar</button>
            </BalaoDoCelular>
          )}
          {editor && menu && <MenuEtiquetas editor={editor} x={menu.x} y={menu.y} fechar={() => setMenu(null)} />}
          {editor && marcaDoPopover && posPopover && <PopoverMarca editor={editor} marca={marcaDoPopover} x={posPopover.x} y={posPopover.y} fechar={() => setPopover(null)} />}
        </div>
      </div>

      {/* anexo que só aparece na impressão / PDF */}
      <section className="so-impressao">
        <h2>Lista de artes</h2>
        <table>
          <thead><tr><th>Nº</th><th>Tipo</th><th>Texto</th><th>Observação</th></tr></thead>
          <tbody>{unicas.map((a) => <tr key={a.id}><td>{a.ordem}</td><td>{a.subtipo ? a.subtipoNome : ''}</td><td>{a.texto}</td><td>{a.observacao}</td></tr>)}</tbody>
        </table>
        {saida.comentarios.length > 0 && <p>Recados: {saida.comentarios.map((c) => c.texto).join(' · ')}</p>}
      </section>

      {realce && <style>{`.texto u.arte[data-id="${CSS.escape(realce)}"]{position:relative;animation:selecionar-arte .5s cubic-bezier(.45,0,.3,1) forwards}.texto u.arte[data-id="${CSS.escape(realce)}"]::after{content:'';position:absolute;top:-.2em;width:.5em;height:1.4em;margin-left:-.25em;pointer-events:none;background:var(--ibeam-arte) no-repeat center/contain;animation:arrastar-cursor-arte .5s cubic-bezier(.45,0,.3,1) forwards}`}</style>}
      {/* #343: a marca com a pontuação sobrando, no texto: o sublinhado ondulado na cor da falta */}
      {sobraNasMarcas.size > 0 && <style>{`.texto u.arte:is(${[...sobraNasMarcas].map((id) => `[data-id="${CSS.escape(id)}"]`).join(',')}){text-decoration-style:wavy;text-decoration-color:var(--falta);text-decoration-skip-ink:none}`}</style>}
      {jaNoTexto.length > 0 && <style>{`.texto u.arte:is(${jaNoTexto.map((a) => `[data-id="${CSS.escape(a.id)}"]`).join(',')}){color:color-mix(in srgb,var(--tinta) 55%,transparent);text-decoration-color:transparent}`}</style>}
      {soltando && <style>{`.texto u.arte[data-id="${CSS.escape(soltando)}"]{background-size:100% 100%;animation:soltar-arte .5s cubic-bezier(.45,0,.3,1) forwards}`}</style>}
      {emLote ? (
        // no celular, o lote toma o lugar da barra de baixo: a contagem, os fogos e o ✕ em cima; as ações embaixo
        <div className="barra-lote no-celular" role="toolbar" aria-label="Marcar as artes selecionadas">
          {contaDoLote}
          {fogosDoLote}
          {fecharLote}
          <span className="acoes-lote">{acoesDoLote}</span>
        </div>
      ) : celular ? (
        // no celular, no lugar das estatísticas: a maior complexidade, as artes a produzir e o Enviar, ao alcance do polegar
        <footer className="barra-enviar" aria-label={temConector('trello') ? 'Enviar ao Trello' : 'Enviar'}>
          <span className={`cx-card n${complexidadeDoCard}`} title="O card vai com a maior complexidade das artes"><span className="cx-pe"><FogoComTroca n={complexidadeDoCard} /></span><b>{NOME_DA_COMPLEXIDADE[complexidadeDoCard]}</b></span>
          <span className="conta"><b>{nAProduzir}</b> {nAProduzir === 1 ? 'arte' : 'artes'}</span>
          {noTrelloEl}
          {botaoPrincipal}
        </footer>
      ) : (
        <Estatisticas saida={saida} complexidade={complexidadeDoCard} paginas={meta.paginasOriginal} original={original} />
      )}
      <CaixinhaDoDesfazer caixinha={cadastroDaAtracao.caixinha} />
    </div>
  );
}

const contarPalavras = (s: string) => (s.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu) ?? []).length;
const numero = (n: number) => n.toLocaleString('pt-BR');
export const tamanhoLegivel = (b: number) => (b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`);
const quandoSubiu = (iso: string) => {
  const d = new Date(iso);
  const hoje = new Date();
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === hoje.toDateString() ? `hoje às ${hora}` : `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hora}`;
};
/** Palavras por página de roteiro, para estimar quando o arquivo não diz. */
const PALAVRAS_POR_PAGINA = 250;

/** Rodapé com os números do roteiro, atualizados enquanto se edita. */
function Estatisticas({ saida, complexidade, paginas, original }: { saida: Saida; complexidade: Complexidade; paginas?: number; original?: Roteiro['original'] }) {
  // as artes a produzir, como o cabeçalho da lista e o checklist (a repetida conta uma vez; a que já existe e a que não
  // vai ser produzida não contam)
  const nArtes = quantasAProduzir(saida);
  const total = contarPalavras(saida.texto.completo);
  const locucao = contarPalavras(saida.texto.locucao);
  const caracteres = saida.texto.completo.replace(/\n/g, '').length;
  const estimadas = Math.max(1, Math.ceil(total / PALAVRAS_POR_PAGINA));
  const pags = paginas ?? estimadas;
  const formato = original?.nome.match(/\.([a-z0-9]+)$/i)?.[1]?.toUpperCase();
  return (
    <footer className="estatisticas" aria-label="Números do roteiro">
      <span><b>{numero(total)}</b> {total === 1 ? 'palavra' : 'palavras'}</span>
      <span><b>{numero(locucao)}</b> na locução</span>
      <span className="tempo" title="Locução e sonoras, no ritmo médio de leitura de chamada">≈ <b>{duracaoLegivel(saida.roteiro.duracaoEstimadaSeg)}</b> de leitura</span>
      <span><b>{numero(caracteres)}</b> caracteres</span>
      <span title="Artes a produzir"><b>{nArtes}</b> {nArtes === 1 ? 'arte' : 'artes'}</span>
      {/* o card leva a maior complexidade das artes a produzir */}
      <span className={`cx-card n${complexidade}`} title="O card vai com a maior complexidade das artes"><span className="cx-pe"><FogoComTroca n={complexidade} /></span><b>{NOME_DA_COMPLEXIDADE[complexidade]}</b></span>
      <span title={paginas ? 'Páginas do arquivo que subiu' : `Estimativa, ${PALAVRAS_POR_PAGINA} palavras por página`}>
        <b>{paginas ? '' : '~'}{pags}</b> {pags === 1 ? 'página' : 'páginas'}
      </span>
      {original && (
        <span className="dir">
          original: {formato ? `${formato}, ` : ''}{tamanhoLegivel(original.tamanho)} · subiu {quandoSubiu(original.em)}
        </span>
      )}
    </footer>
  );
}
