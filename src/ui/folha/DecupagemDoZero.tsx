/* Peça nova: a decupagem do zero (Jean, 19/12: "a decupagem precisa ser o mais prática e fácil possível. independente
   até do editor de texto, se precisar"). No workspace Decupagem, em cima da folha: o vídeo do material, o TC de agora,
   a entrada e a saída (I e O), e cada pedaço marcado vira um trecho da lista, para aproveitar (1) ou descartar (0). O
   trecho se arrasta para a folha (o TC e o arquivo entram onde soltar) ou entra no cursor pelo "Levar para o texto".
   O vídeo vem do arquivo arrastado para a tela (o mesmo gesto que o registra nos Arquivos) ou do "Abrir o vídeo"; o
   .mxf o navegador não toca: os TCs se escrevem à mão. Os trechos ficam na meta do roteiro, que chega pelo
   `ContextoDaFolha` (#617); quem só lê vê os trechos e não marca. */
import { EVENTO_DO_MATERIAL_SOLTO, materialDaDecupagem, type MaterialSolto } from '../../modelo/arquivoAdicionado';
import type { NoJSON, TrechoDaDecupagem } from '../../modelo/tipos';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { comoDuracao } from '../../modelo/tempoDaChamada';
import { textoDoTrechoDaDecupagem } from '../../modelo/decupagem';
import { Icone } from '../icones';
import { Riscado } from '../Riscado';
import type { Editor } from '@tiptap/core';
import { useFolha } from './folhaAberta';
import { useTrechosDaDecupagem } from './trechosDaDecupagem';
import { algoAbertoPorCima } from '../porCima';
import { msDoToken } from '../msDoToken';
import { semMovimento } from '../util';
import { useMedia } from '../useMedia';
import { ajustarAltura } from '../CampoDeCaminho';
import { QUADROS, segundosDoTcEscrito as segDe, tcDoPlayer as tcDe } from '../../modelo/tcDoPlayer';
import { TextoDaBolinha } from '../TextoDaBolinha';
import './decupagemDoZero.css';

/** O trecho é o da meta do roteiro (`meta.decupagem`): no app, vai com o roteiro pela sala ao vivo. */
type Trecho = TrechoDaDecupagem;

/** O tipo do trecho arrastado para a folha: leva o id do trecho. */
const TIPO_DO_TRECHO = 'application/x-promeiro-trecho';

const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** O trecho na folha é um trecho de Edição (o TC e o material do corte), que a Decupagem da lateral lê. */
const htmlDoTrecho = (t: Trecho) => `<p data-tipo="edicao" data-confirmado="true">${escapar(textoDoTrechoDaDecupagem(t))}</p>`;

/** A altura da nota em linhas acompanha o texto; numa linha só, fica a natural do campo. */
function ajustarNota(nota: HTMLTextAreaElement) {
  nota.style.height = '';
  if (nota.scrollHeight > nota.clientHeight) ajustarAltura(nota);
}

/** A lista que muda de largura (o celular girado, a janela) mede de novo a altura das notas. */
function medirAsNotas(lista: HTMLOListElement) {
  if (typeof ResizeObserver !== 'function') return;
  let largura = lista.clientWidth;
  const olho = new ResizeObserver(() => {
    if (lista.clientWidth === largura) return;
    largura = lista.clientWidth;
    lista.querySelectorAll('textarea').forEach(ajustarNota);
  });
  olho.observe(lista);
  return () => olho.disconnect();
}

/** Os vídeos arrastados para a tela (ou abertos pelo "Abrir o vídeo") enquanto a folha está aberta, pelo nome: o
    navegador só toca o arquivo que tem na mão (o soltar segue para os Arquivos, que pedem o caminho). */
function useVideosPegos() {
  const [pegos, setPegos] = useState<ReadonlyMap<string, File>>(() => new Map());
  const pegar = (fs: Iterable<File>) => setPegos((a) => new Map([...a, ...[...fs].map((f) => [f.name, f] as const)]));
  useEffect(() => {
    const soltou = (e: DragEvent) => pegar(e.dataTransfer?.files ?? []);
    addEventListener('drop', soltou, true);
    return () => removeEventListener('drop', soltou, true);
  }, []);
  return { pegos, pegar };
}

/** O texto da folha agora (para saber quais trechos já estão nela). */
function useTextoDaFolha(editor: Editor): string {
  const [texto, setTexto] = useState(() => (editor.isDestroyed ? '' : editor.state.doc.textContent));
  useEffect(() => {
    const ler = () => setTexto(editor.state.doc.textContent);
    editor.on('update', ler);
    ler();
    return () => void editor.off('update', ler);
  }, [editor]);
  return texto;
}

/**
 * Põe o trecho no texto, depois do trecho de `pos` (o soltar) ou do cursor; sem nenhum dos dois, no fim. O trecho vazio
 * vira ele, e o cursor fica no fim dele. Devolve onde ele começa, ou null no texto que não se edita (#610: quem só lê e a
 * vista do envio não ganham trecho).
 */
export function inserirOTrecho(ed: Editor, t: Trecho, pos: number | undefined, comCursor: boolean): number | null {
  if (!ed.isEditable) return null;
  const doc = ed.state.doc;
  const $p = pos !== undefined ? doc.resolve(pos) : comCursor ? ed.state.selection.$from : doc.resolve(Math.max(0, doc.content.size - 1));
  const d = Math.max(1, $p.depth);
  // fora de uma linha (o fim depois de uma imagem): no fim do documento
  const onde = !$p.depth ? doc.content.size : $p.parent.textContent.trim() ? $p.after(d) : { from: $p.before(d), to: $p.after(d) };
  const inicio = typeof onde === 'number' ? onde : onde.from;
  ed.chain().insertContentAt(onde, htmlDoTrecho(t)).run();
  const no = ed.state.doc.nodeAt(inicio);
  if (no) ed.commands.setTextSelection(inicio + no.nodeSize - 1);
  return inicio;
}

export function DecupagemDoZero() {
  const { artigo, editor, workspace, busca, escreve, meta, mudarTrechos } = useFolha();
  const naDecupagem = workspace === 'decupagem';
  // #617: quem só lê vê os trechos guardados, sem marcar nem mudar (o servidor não guardaria); #621: a edição pela
  // Pauta não escreve na folha, mas grava os trechos (o `mudarTrechos`) para quem escreve no roteiro e para a edição dele
  const podeMarcar = escreve || !!mudarTrechos;
  const editorDaFolha = () => (editor.isDestroyed ? null : editor);
  const raiz = useRef<HTMLElement>(null);
  /* P26 (teste de uso, 20/12/2026): a pessoa já pôs o cursor no texto nesta visita (o clique, a digitação, o trecho que
     entrou)? Sem isso, o trecho levado entra no fim do texto, e não no começo, onde está o cursor que ninguém pôs nem vê
     (o foco que o app dá ao abrir a folha não conta) */
  const textoTeveCursor = useRef(false);
  useEffect(() => {
    const dom = editor.view.dom;
    const pos = () => void (textoTeveCursor.current = true);
    dom.addEventListener('pointerdown', pos, true);
    dom.addEventListener('keydown', pos, true);
    return () => (dom.removeEventListener('pointerdown', pos, true), dom.removeEventListener('keydown', pos, true));
  }, [editor]);
  const [qual, setQual] = useState('');
  const [url, setUrl] = useState<string | null>(null);
  const [tocavel, setTocavel] = useState(true);
  const [agora, setAgora] = useState(0);
  const [total, setTotal] = useState(0);
  const [entrada, setEntrada] = useState<number | null>(null);
  const [saida, setSaida] = useState<number | null>(null);
  const { trechos, mudar: mudarOsTrechos } = useTrechosDaDecupagem(meta.decupagem, mudarTrechos);
  const { pegos, pegar } = useVideosPegos();
  // o tocar e o parar redesenham o player
  const [, setTocou] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const seletor = useRef<HTMLInputElement>(null);
  const textoDaFolha = useTextoDaFolha(editor);

  // o material: a lista de Arquivos (os registrados na meta e os caminhos do texto), de novo quando um deles muda. Fora
  // da Decupagem, o texto digitado não relê a folha inteira; a lista fica, e o vídeo aberto continua no lugar
  const textoQueConta = naDecupagem ? textoDaFolha : null;
  const lista = useMemo(
    () => materialDaDecupagem(editor.isDestroyed ? { type: 'doc' } : (editor.getJSON() as NoJSON), meta.arquivos),
    // o texto da folha muda junto com o documento
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editor, meta.arquivos, textoQueConta],
  );
  const escolhido = lista.find((a) => a.nome === qual) ?? lista[0];
  const arquivo = escolhido ? pegos.get(escolhido.nome) : undefined;
  useEffect(() => {
    setTocavel(true);
    setAgora(0);
    setTotal(0);
    setEntrada(null);
    setSaida(null);
    if (!arquivo) return setUrl(null);
    const u = URL.createObjectURL(arquivo);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [arquivo]);
  const doArquivo = useMemo(() => trechos.filter((t) => t.arquivo === escolhido?.nome), [trechos, escolhido]);
  const ir = (seg: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = Math.min(Math.max(0, seg), v.duration || seg);
    setAgora(v.currentTime);
  };
  // P27 (teste de uso, 20/12/2026): o J K L do Premiere e do Avid. L toca para a frente e, de novo, mais rápido (2×, 4×,
  // 8×); J faz o mesmo para trás, em passos (o navegador não toca ao contrário); K e o espaço param
  const ritmo = useRef(0);
  const paraTras = useRef(0);
  const parar = () => {
    clearInterval(paraTras.current);
    paraTras.current = 0;
    ritmo.current = 0;
    const v = video.current;
    if (!v) return;
    v.pause();
    v.playbackRate = 1;
  };
  const tocar = (lado: 1 | -1) => {
    const v = video.current;
    if (!v) return;
    const novo = Math.sign(ritmo.current) === lado ? Math.min(Math.abs(ritmo.current) * 2, 8) * lado : lado;
    clearInterval(paraTras.current);
    paraTras.current = 0;
    ritmo.current = novo;
    if (novo > 0) {
      v.playbackRate = novo;
      void v.play();
      return;
    }
    v.pause();
    v.playbackRate = 1;
    paraTras.current = window.setInterval(() => {
      const w = video.current;
      if (!w) return parar();
      const t = Math.max(0, w.currentTime + novo / 15);
      w.currentTime = t;
      setAgora(t);
      if (t <= 0) parar();
    }, 1000 / 15);
  };
  const alternar = () => {
    const v = video.current;
    if (!v) return;
    if (ritmo.current || !v.paused) parar();
    else tocar(1);
  };
  // o vídeo que troca (ou some) leva o passo para trás junto
  useEffect(() => () => parar(), [url]);
  const marcar = (usar: boolean) => {
    if (!escolhido) return;
    const ini = entrada ?? agora;
    const fim = saida ?? (entrada !== null ? agora : null);
    if (fim === null || fim <= ini) return;
    const novo: Trecho = { id: crypto.randomUUID(), arquivo: escolhido.nome, caminho: escolhido.caminho, ini, fim, usar, nota: '' };
    mudarOsTrechos({ marcar: novo });
    setEntrada(null);
    setSaida(null);
  };
  const tecla = (e: KeyboardEvent) => {
    const campo = (e.target as HTMLElement).closest('input, textarea, select');
    // P4 (teste de uso, 19/12/2026): Esc no player devolve o cursor ao texto, onde estava; num campo (o TC, a nota),
    // o Esc e o Enter da nota voltam ao player
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.preventDefault();
      if (campo) raiz.current?.focus({ preventScroll: true });
      else editorDaFolha()?.commands.focus();
      return;
    }
    if (campo) {
      if (e.key === 'Enter' && campo.classList.contains('decup-nota')) {
        e.preventDefault();
        raiz.current?.focus({ preventScroll: true });
      }
      return;
    }
    const acao: Record<string, () => void> = {
      ' ': alternar,
      k: parar,
      j: () => tocar(-1),
      l: () => tocar(1),
      home: () => (parar(), ir(0)),
      end: () => (parar(), ir(total)),
      arrowleft: () => (parar(), ir(agora - 1 / QUADROS)),
      arrowright: () => (parar(), ir(agora + 1 / QUADROS)),
      ...(podeMarcar && {
        i: () => setEntrada(agora),
        o: () => setSaida(agora),
        '1': () => marcar(true),
        '0': () => marcar(false),
      }),
    };
    // com o Shift, o J e o L andam de 5 em 5 segundos, parados
    const comShift: Record<string, () => void> = {
      j: () => (parar(), ir(agora - 5)),
      l: () => (parar(), ir(agora + 5)),
    };
    const k = e.key.toLowerCase();
    const f = (e.shiftKey && comShift[k]) || acao[k];
    if (!f || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    f();
  };
  // P4: o clique em qualquer parte do player (o vídeo, a linha do tempo, os botões) deixa o foco nele, e as teclas J K L,
  // I O, 1 0 e o espaço valem dali; antes, o foco ficava no texto e "klk" entrava no roteiro
  const prenderNoPlayer = () =>
    setTimeout(() => {
      const r = raiz.current;
      if (r && !r.contains(document.activeElement)) r.focus({ preventScroll: true });
    }, 0);
  // P4: no workspace Decupagem, o Esc no texto (sem menu aberto) leva o foco ao player
  const buscaAberta = busca.aberta;
  useEffect(() => {
    if (!naDecupagem) return;
    // antes do editor (que cancela todo Esc) e só sem menu, balão ou caixa aberta na tela: o Esc é deles
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || !editor.view.dom.contains(e.target as Node)) return;
      if (buscaAberta || algoAbertoPorCima('escrevendo')) return;
      setTimeout(() => raiz.current?.focus({ preventScroll: true }), 0);
    };
    document.addEventListener('keydown', esc, true);
    return () => document.removeEventListener('keydown', esc, true);
  }, [naDecupagem, editor, buscaAberta]);
  const mudar = (id: string, parte: Pick<Partial<Trecho>, 'usar' | 'nota'>) => mudarOsTrechos({ mudar: id, ...parte });
  // um trecho de Edição novo depois do trecho do cursor (ou de onde soltou o trecho arrastado); o trecho vazio vira ele
  // P26 (teste de uso, 20/12/2026): sem cursor no texto, entra no fim; o cursor fica no fim do trecho que entrou (o
  // próximo entra depois dele, na ordem), a folha rola até ele e o destaca por um instante. O foco fica onde estava (a
  // lista, para levar o próximo), menos no arrastar, que já está na folha
  const levar = (t: Trecho, em?: { left: number; top: number }) => {
    const ed = editorDaFolha();
    if (!ed) return;
    const inicio = inserirOTrecho(ed, t, em ? ed.view.posAtCoords(em)?.pos : undefined, textoTeveCursor.current);
    if (inicio === null) return;
    textoTeveCursor.current = true;
    if (em) ed.commands.focus();
    const el = ed.view.nodeDOM(inicio);
    if (!(el instanceof HTMLElement)) return;
    el.scrollIntoView({ block: 'center', behavior: semMovimento() ? 'auto' : 'smooth' });
    // o destaque é uma marca por cima da linha, fora do texto (a folha desfaz o que se põe nas linhas dela), depois que
    // ela acabou de arrumar a linha nova (o tipo, a confirmação)
    setTimeout(() => {
      const linha = ed.view.nodeDOM(inicio);
      if (!(linha instanceof HTMLElement)) return;
      const r = linha.getBoundingClientRect();
      const marca = document.createElement('div');
      marca.className = 'decup-entrou';
      marca.setAttribute('aria-hidden', 'true');
      Object.assign(marca.style, { top: `${r.top + scrollY - 3}px`, left: `${r.left + scrollX - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 6}px` });
      document.body.append(marca);
      setTimeout(() => marca.remove(), msDoToken('--tempo-do-realce'));
    }, 80);
  };
  // o trecho arrastado para a folha: pego antes do editor (a fase de captura), que senão o colaria no meio da linha
  const levarRef = useRef(levar);
  levarRef.current = levar;
  const trechosRef = useRef(trechos);
  trechosRef.current = trechos;
  useEffect(() => {
    const doTrecho = (e: DragEvent) => !!e.dataTransfer?.types.includes(TIPO_DO_TRECHO);
    const sobre = (e: DragEvent) => doTrecho(e) && e.preventDefault();
    const soltar = (e: DragEvent) => {
      if (!doTrecho(e)) return;
      e.preventDefault();
      e.stopPropagation();
      const t = trechosRef.current.find((x) => x.id === e.dataTransfer?.getData(TIPO_DO_TRECHO));
      if (t) levarRef.current(t, { left: e.clientX, top: e.clientY });
    };
    if (!artigo) return;
    artigo.addEventListener('dragover', sobre, true);
    artigo.addEventListener('drop', soltar, true);
    return () => (artigo.removeEventListener('dragover', sobre, true), artigo.removeEventListener('drop', soltar, true));
  }, [artigo]);

  // P26 (teste de uso, 20/12/2026): a lista de trechos é uma parada só do Tab (o trecho de agora); ↑ e ↓ andam, Enter
  // leva ao texto, F2 escreve a nota (Enter ou Esc na nota voltam ao trecho)
  const [ativo, setAtivo] = useState(0);
  const itens = useRef<(HTMLLIElement | null)[]>([]);
  const notas = useRef<(HTMLInputElement | HTMLTextAreaElement | null)[]>([]);
  // no aparelho de toque a nota é um campo em linhas, que cresce com o texto; com mouse, uma linha só. Vai pelo aparelho,
  // e não pela largura: girar o celular não troca o campo nem tira o foco
  const Nota = useMedia('(pointer: coarse)') ? 'textarea' : 'input';
  const observarLista = useCallback((ol: HTMLOListElement | null) => (ol ? medirAsNotas(ol) : undefined), []);
  // P17: sem vídeo, a lista de trechos fica recolhida na faixa
  const [verTrechos, setVerTrechos] = useState(false);
  const abrirSeletor = () => seletor.current?.click();

  if (!naDecupagem) return null;
  // P17 (teste de uso, 20/12/2026): sem vídeo aberto, só uma faixa fina acima da folha; o player inteiro vem com o vídeo
  // (o .mxf, que o navegador não toca, abre o player para os TCs à mão)
  const faixa = !url;
  // #610: no texto que não se edita (quem só lê, a vista do envio), o trecho não vai para o texto
  const podeLevar = !!editorDaFolha()?.isEditable;
  const naoAbre = !tocavel ? 'mxf' : '';
  const daLista = Math.min(ativo, Math.max(0, trechos.length - 1));
  const irAoItem = (i: number) => {
    const n = Math.min(Math.max(0, i), trechos.length - 1);
    setAtivo(n);
    itens.current[n]?.focus();
  };
  const teclaDoItem = (e: KeyboardEvent<HTMLLIElement>, t: Trecho, i: number) => {
    if (e.target !== e.currentTarget) return;
    const f: Record<string, () => void> = {
      ArrowDown: () => irAoItem(i + 1),
      ArrowUp: () => irAoItem(i - 1),
      Enter: () => t.usar && podeLevar && levar(t),
      ...(podeMarcar && { F2: () => notas.current[i]?.focus() }),
    };
    if (!f[e.key] || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    f[e.key]();
  };
  const seletorDeArquivos = (
    <input
      ref={seletor}
      type="file"
      accept="video/*,.mxf,.mov,.mp4"
      multiple
      hidden
      aria-hidden
      tabIndex={-1}
      onChange={(e) => {
        // P38: vários vídeos de uma vez; cada um entra nos Arquivos (o mesmo caminho do arrastar para a tela: o diálogo
        // do arquivo pede o caminho, um depois do outro) e o player abre o primeiro
        const fs = [...(e.target.files ?? [])];
        e.target.value = '';
        if (!fs.length) return;
        pegar(fs);
        for (const f of fs) {
          const pedido: MaterialSolto = { arquivo: f, aceito: false };
          window.dispatchEvent(new CustomEvent(EVENTO_DO_MATERIAL_SOLTO, { detail: pedido }));
        }
        setQual(fs[0].name);
      }}
    />
  );
  const listaDeTrechos = trechos.length > 0 && (
    <ol ref={observarLista} className="decup-trechos" aria-label="Trechos marcados">
      {trechos.map((t, i) => {
        const noTexto = textoDaFolha.includes(tcDe(t.ini));
        const tcs = `${tcDe(t.ini)} – ${tcDe(t.fim)}`;
        return (
          <li
            key={t.id}
            ref={(el) => {
              itens.current[i] = el;
            }}
            className="decup-trecho"
            data-usar={t.usar ? '' : undefined}
            tabIndex={i === daLista ? 0 : -1}
            aria-label={`Trecho ${i + 1}, ${tcs}, ${t.usar ? 'aproveitado' : 'descartado'}${t.nota.trim() ? `, ${t.nota.trim()}` : ''}${noTexto ? ', no texto' : ''}`}
            aria-keyshortcuts={podeMarcar ? 'ArrowUp ArrowDown Enter F2' : 'ArrowUp ArrowDown'}
            onFocus={() => setAtivo(i)}
            onKeyDown={(e) => teclaDoItem(e, t, i)}
            draggable={t.usar && podeLevar}
            title={t.usar && podeLevar ? 'Arraste para a folha ou tecle Enter para levar ao texto (F2 escreve a nota)' : podeMarcar ? 'F2 escreve a nota' : undefined}
            onDragStart={(e) => {
              e.dataTransfer.setData(TIPO_DO_TRECHO, t.id);
              e.dataTransfer.setData('text/plain', textoDoTrechoDaDecupagem(t));
              e.dataTransfer.setData('text/html', htmlDoTrecho(t));
              e.dataTransfer.effectAllowed = 'copy';
            }}
          >
            <span className="decup-n"><TextoDaBolinha texto={i + 1} /></span>
            <button type="button" tabIndex={-1} className="decup-tcs" title={`Ir para ${tcDe(t.ini)} em ${t.arquivo}`} onClick={() => (setQual(t.arquivo), setTimeout(() => ir(t.ini), 50))}>
              {/* o trecho descartado fica riscado à mão, como o resto do app (#240) */}
              {t.usar ? tcs : <Riscado className="apagado">{tcs}</Riscado>}
              <small>
                {comoDuracao(Math.round(t.fim - t.ini))}
                {lista.length > 1 ? ` · ${t.arquivo}` : ''}
              </small>
            </button>
            <Nota
              ref={(el: HTMLInputElement | HTMLTextAreaElement | null) => {
                notas.current[i] = el;
                if (el instanceof HTMLTextAreaElement) ajustarNota(el);
              }}
              tabIndex={-1}
              className="decup-nota"
              rows={Nota === 'textarea' ? 1 : undefined}
              data-vazia={t.nota ? undefined : ''}
              enterKeyHint="done"
              value={t.nota}
              readOnly={!podeMarcar}
              placeholder={podeMarcar ? 'o que tem no pedaço' : undefined}
              aria-label={`Nota do trecho ${i + 1}`}
              onChange={(e) => {
                // a quebra de linha colada vira espaço, com o cursor no fim do que entrou
                const campo = e.target;
                const semQuebra = (texto: string) => texto.replace(/[\r\n]+/g, ' ');
                const nota = semQuebra(campo.value);
                if (nota !== campo.value) {
                  const cursor = semQuebra(campo.value.slice(0, campo.selectionStart ?? campo.value.length)).length;
                  campo.value = nota;
                  campo.setSelectionRange(cursor, cursor);
                }
                mudar(t.id, { nota });
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== 'Escape') return;
                e.preventDefault();
                e.stopPropagation();
                itens.current[i]?.focus();
              }}
            />
            {/* P40: o selo diz o estado ("Aproveitado", "Descartado"); o clique troca */}
            <button type="button" tabIndex={-1} className="decup-estado" aria-pressed={t.usar} disabled={!podeMarcar} title={!podeMarcar ? undefined : t.usar ? 'Clique para descartar' : 'Clique para aproveitar'} onClick={() => mudar(t.id, { usar: !t.usar })}>
              {t.usar ? 'Aproveitado' : 'Descartado'}
            </button>
            {t.usar &&
              podeLevar &&
              (noTexto ? (
                <span className="decup-no-texto">no texto</span>
              ) : (
                <button type="button" tabIndex={-1} className="botao-icone pequeno decup-levar" aria-label={`Levar o trecho ${i + 1} para o texto`} title="Levar para o texto, depois do cursor (Enter)" data-dica-lado="direita" onClick={() => levar(t)}>
                  <Icone nome="citar" tam={13} traco={2} />
                </button>
              ))}
            {podeMarcar && (
              <button type="button" tabIndex={-1} className="botao-icone pequeno decup-apagar" aria-label={`Apagar o trecho ${i + 1}`} title="Apagar o trecho" data-dica-lado="direita" onClick={() => mudarOsTrechos({ apagar: t.id })}>
                <Icone nome="lixo" tam={13} traco={2} />
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
  if (faixa)
    return (
      <section ref={raiz} className="decup" data-faixa="" aria-label="Decupagem do material" tabIndex={-1} onKeyDown={tecla}>
        <div className="decup-faixa">
          <button type="button" className="botao-texto decup-abrir-faixa" title="Abrir os vídeos do computador (ou arraste para a tela)" onClick={abrirSeletor}>
            <Icone nome="tocar" tam={16} traco={1.8} />
            Abrir o vídeo
          </button>
          {escolhido && <span className="decup-faixa-nome" title={escolhido.caminho}>{escolhido.nome}</span>}
          {trechos.length > 0 && (
            <button type="button" className="botao-texto decup-ver-trechos" aria-expanded={verTrechos} onClick={() => setVerTrechos((v) => !v)}>
              {trechos.length === 1 ? '1 trecho' : `${trechos.length} trechos`}
              <Icone nome="baixo" tam={12} traco={2} style={{ transform: verTrechos ? 'rotate(180deg)' : undefined }} />
            </button>
          )}
          {seletorDeArquivos}
        </div>
        {verTrechos && listaDeTrechos}
      </section>
    );
  return (
    <section ref={raiz} className="decup" aria-label="Decupagem do material" tabIndex={-1} onKeyDown={tecla} onMouseDown={prenderNoPlayer}>
      <div className="decup-topo">
        <div className="decup-video" data-vazio={!tocavel ? '' : undefined}>
          {tocavel && (
            <video
              ref={video}
              src={url}
              playsInline
              onLoadedMetadata={(e) => setTotal(e.currentTarget.duration || 0)}
              onTimeUpdate={(e) => setAgora(e.currentTarget.currentTime)}
              onSeeked={(e) => setAgora(e.currentTarget.currentTime)}
              onPlay={() => setTocou((n) => n + 1)}
              onPause={() => setTocou((n) => n + 1)}
              onEnded={parar}
              onError={() => setTocavel(false)}
              onClick={alternar}
            />
          )}
          {naoAbre && (
            <button type="button" className="decup-abrir" title="Abrir outro vídeo do computador (ou arraste para a tela)" onClick={abrirSeletor}>
              <Icone nome="tocar" tam={28} traco={1.6} />
              <span>O navegador não toca este arquivo</span>
            </button>
          )}
          {seletorDeArquivos}
        </div>
        <div className="decup-lado">
          <div className="decup-arquivos" role="radiogroup" aria-label="Material">
            {lista.length > 1 ? (
              lista.map((a) => (
                <button key={a.caminho} type="button" role="radio" aria-checked={a === escolhido} className="decup-arquivo" title={a.caminho} onClick={() => setQual(a.nome)}>
                  {a.nome}
                </button>
              ))
            ) : (
              <p className="decup-um" title={escolhido?.caminho}>
                {escolhido?.nome}
              </p>
            )}
            {/* P38: abrir o segundo bruto sem sair do player; o "mais" é o mesmo do "+ Adicionar arquivo" */}
            <button type="button" className="botao-texto decup-outro" title="Abrir outro vídeo do computador (ou arraste para a tela)" onClick={abrirSeletor}>
              <Icone nome="mais" tam={13} traco={2} />
              Outro vídeo
            </button>
          </div>
          <p className="decup-agora" aria-live="off">
            <span className="decup-tc">{tcDe(agora)}</span>
            {total > 0 && <span className="decup-total">de {tcDe(total)}</span>}
          </p>
          {podeMarcar && (
            <>
              <div className="decup-io">
                <CampoDoTc rotulo="entrada" tecla="I" valor={entrada} mudar={setEntrada} marcar={() => setEntrada(agora)} />
                <CampoDoTc rotulo="saída" tecla="O" valor={saida} mudar={setSaida} marcar={() => setSaida(agora)} />
              </div>
              <div className="decup-acoes">
                <button type="button" className="botao" title="Aproveitar o pedaço entre a entrada e a saída (1)" disabled={!escolhido} onClick={() => marcar(true)}>
                  <Icone nome="mais" tam={14} traco={2.2} /> Aproveitar <kbd>1</kbd>
                </button>
                <button type="button" className="botao-texto" title="Descartar o pedaço entre a entrada e a saída (0)" disabled={!escolhido} onClick={() => marcar(false)}>
                  Descartar <kbd>0</kbd>
                </button>
              </div>
            </>
          )}
          {tocavel && (
            <p className="decup-teclas" aria-label="Teclas do vídeo">
              <kbd>J</kbd>
              <kbd>K</kbd>
              <kbd>L</kbd>
              <span title="J toca para trás e L para a frente (de novo, mais rápido); com Shift, andam 5 segundos; K e o espaço param; as setas andam um quadro; Home e End vão ao começo e ao fim">para trás · parar · para a frente</span>
            </p>
          )}
        </div>
      </div>
      {total > 0 && (
        <div
          className="decup-linha"
          role="slider"
          aria-label="Onde o vídeo está"
          aria-valuemin={0}
          aria-valuemax={Math.round(total)}
          aria-valuenow={Math.round(agora)}
          aria-valuetext={tcDe(agora)}
          tabIndex={0}
          onPointerDown={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            ir(((e.clientX - r.left) / r.width) * total);
          }}
        >
          {doArquivo.map((t) => (
            <span key={t.id} className="decup-pedaco" data-usar={t.usar ? '' : undefined} style={{ left: `${(t.ini / total) * 100}%`, width: `${((t.fim - t.ini) / total) * 100}%` }} />
          ))}
          {entrada !== null && <span className="decup-marca" data-qual="entrada" style={{ left: `${(entrada / total) * 100}%` }} />}
          {saida !== null && <span className="decup-marca" data-qual="saida" style={{ left: `${(saida / total) * 100}%` }} />}
          <span className="decup-cabeca" style={{ left: `${(agora / total) * 100}%` }} />
        </div>
      )}
      {listaDeTrechos}
    </section>
  );
}

/** A entrada ou a saída: o TC marcado (escrito à mão também, para o arquivo que o navegador não toca) e o marcar
    (P40, teste de uso, 20/12/2026: "Marcar entrada I", com cara de botão, ao lado do campo). */
function CampoDoTc({ rotulo, tecla, valor, mudar, marcar }: { rotulo: string; tecla: string; valor: number | null; mudar: (v: number | null) => void; marcar: () => void }) {
  const [escrito, setEscrito] = useState('');
  useEffect(() => setEscrito(valor === null ? '' : tcDe(valor)), [valor]);
  return (
    <div className="decup-campo">
      <button type="button" className="botao decup-marcar" title={`Marcar a ${rotulo} no TC de agora (${tecla})`} onClick={marcar}>
        Marcar {rotulo} <kbd>{tecla}</kbd>
      </button>
      <input
        value={escrito}
        placeholder="00:00:00:00"
        aria-label={`TC de ${rotulo}`}
        title="Escreva o TC; só os números também valem, lidos da direita (400 é 00:00:04:00)"
        spellCheck={false}
        inputMode="numeric"
        onChange={(e) => setEscrito(e.target.value)}
        onBlur={() => mudar(escrito.trim() ? segDe(escrito) : null)}
        onKeyDown={(e) => e.key === 'Enter' && mudar(escrito.trim() ? segDe(escrito) : null)}
      />
    </div>
  );
}
