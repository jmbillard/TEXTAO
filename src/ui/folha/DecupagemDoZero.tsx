/* Peça nova: a decupagem do zero (Jean, 19/12: "a decupagem precisa ser o mais prática e fácil possível. independente
   até do editor de texto, se precisar"). No workspace Decupagem, em cima da folha: o vídeo do material, o TC de agora,
   a entrada e a saída (I e O), e cada pedaço marcado vira um trecho da lista, para aproveitar (1) ou descartar (0). O
   trecho se arrasta para a folha (o TC e o arquivo entram onde soltar) ou entra no cursor pelo "Levar para o texto".
   O vídeo vem do arquivo arrastado para a tela (o mesmo gesto que o registra nos Arquivos) ou do "Abrir o vídeo"; o
   .mxf o navegador não toca: os TCs se escrevem à mão. Os trechos ficam neste navegador, os de cada roteiro. Dados inventados. */
import { salaAberta } from '../roteiroAberto';
import { EVENTO_DO_MATERIAL_SOLTO, type MaterialSolto } from '../../modelo/arquivoAdicionado';
import type { TrechoDaDecupagem } from '../../modelo/tipos';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Icone } from '../icones';
import { Riscado } from '../Riscado';
import { pecaNova } from './pecaNova';
import './dockDoEditor.css';

/** Um arquivo da lista de Arquivos do roteiro (o caminho na rede). */
export interface ArquivoDaLista {
  nome: string;
  caminho: string;
}

/** O trecho é o da meta do roteiro (`meta.decupagem`): no app, vai com o roteiro pela sala ao vivo. */
type Trecho = TrechoDaDecupagem;

/** Os quadros por segundo do TC (o protótipo conta 30, sem o drop frame). */
const QUADROS = 30;
/** Os trechos de cada roteiro ficam neste navegador, um guardado por roteiro (Jean, 19/12). */
const GUARDADO = (roteiro: string) => `pr-decupagem:${roteiro}`;
/** O tipo do trecho arrastado para a folha: leva o id do trecho. */
const TIPO_DO_TRECHO = 'application/x-pr-trecho';

/** O TC do momento, em segundos: HH:MM:SS:QQ. */
function tcDe(seg: number): string {
  const q = Math.max(0, Math.round(seg * QUADROS));
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${dois(Math.floor(q / (3600 * QUADROS)))}:${dois(Math.floor(q / (60 * QUADROS)) % 60)}:${dois(Math.floor(q / QUADROS) % 60)}:${dois(q % QUADROS)}`;
}
/** O TC escrito à mão, em segundos (00:01:02:03, 1:02:03 ou 62). Sem ler, null. */
function segDe(tc: string): number | null {
  const p = tc.trim().split(/[:;.]/).map(Number);
  if (!p.length || p.some((n) => !Number.isFinite(n))) return null;
  const [h, m, s, q] = p.length === 4 ? p : p.length === 3 ? [0, ...p] : p.length === 2 ? [0, 0, ...p] : [0, 0, p[0], 0];
  return h * 3600 + m * 60 + s + (q ?? 0) / QUADROS;
}
const duracaoDe = (seg: number) => (seg < 60 ? `${Math.round(seg)}''` : `${Math.floor(seg / 60)}'${String(Math.round(seg % 60)).padStart(2, '0')}''`);

/** O texto do trecho que entra na folha: a nota, o TC de entrada e de saída e o arquivo (o caminho com espaço vai
    entre aspas, para a folha ler inteiro). */
const textoDoTrecho = (t: Trecho) => `${t.nota.trim() ? `${t.nota.trim()}, ` : ''}${tcDe(t.ini)} a ${tcDe(t.fim)}, em ${/\s/.test(t.caminho) ? `"${t.caminho}"` : t.caminho}`;
const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** O trecho na folha é um trecho de Edição (o TC e o material do corte), que a Decupagem da lateral lê. */
const htmlDoTrecho = (t: Trecho) => `<p data-tipo="edicao" data-confirmado="true">${escapar(textoDoTrecho(t))}</p>`;

/* os arquivos arrastados para a tela nesta visita: o vídeo que o navegador abre fica guardado pelo nome (o soltar
   segue para os Arquivos, que pedem o caminho) */
const pegos = new Map<string, File>();
if (typeof window !== 'undefined')
  window.addEventListener(
    'drop',
    (e) => {
      for (const f of e.dataTransfer?.files ?? []) pegos.set(f.name, f);
      window.dispatchEvent(new Event('pr-decupagem-pegou'));
    },
    true,
  );

/** Os trechos guardados: os da meta do roteiro, na sala aberta (no app); sem sala, os deste navegador. */
function lerGuardado(roteiro: string): Trecho[] {
  const daSala = salaAberta(roteiro)?.meta.get('decupagem');
  if (Array.isArray(daSala)) return daSala as Trecho[];
  if (salaAberta(roteiro)) return [];
  try {
    const t = JSON.parse(localStorage.getItem(GUARDADO(roteiro)) ?? '[]');
    return Array.isArray(t) ? t : [];
  } catch {
    return [];
  }
}

/** O workspace Decupagem está escolhido na Dock. */
function useNaDecupagem(): boolean {
  const ler = () => document.documentElement.dataset.prWorkspace === 'decupagem';
  const [sim, setSim] = useState(ler);
  useEffect(() => {
    const o = new MutationObserver(() => setSim(ler()));
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-pr-workspace'] });
    setSim(ler());
    return () => o.disconnect();
  }, []);
  return sim;
}

/** O texto da folha agora (para saber quais trechos já estão nela). */
function useTextoDaFolha(): string {
  const [texto, setTexto] = useState('');
  useEffect(() => {
    const pm = document.querySelector('.folha-escrita .ProseMirror');
    if (!pm) return;
    const ler = () => setTexto(pm.textContent ?? '');
    const o = new MutationObserver(ler);
    o.observe(pm, { subtree: true, characterData: true, childList: true });
    ler();
    return () => o.disconnect();
  }, []);
  return texto;
}

/** O editor da folha (o TipTap deixa ele no elemento do texto): só o que a decupagem usa. */
interface PosicaoNaFolha {
  depth: number;
  parent: { textContent: string };
  before: (d: number) => number;
  after: (d: number) => number;
}
interface EditorNaFolha {
  state: { selection: { $from: PosicaoNaFolha }; doc: { resolve: (pos: number) => PosicaoNaFolha } };
  view: { posAtCoords: (c: { left: number; top: number }) => { pos: number } | null };
  chain: () => { focus: () => { insertContentAt: (onde: number | { from: number; to: number }, html: string) => { run: () => void } } };
  commands: { focus: () => boolean };
}
const editorDaFolha = () => (document.querySelector('.folha-escrita .ProseMirror') as (Element & { editor?: EditorNaFolha }) | null)?.editor;

function Decupagem({ roteiro, artigo, arquivos }: { roteiro: string; artigo: HTMLElement; arquivos: () => ArquivoDaLista[] }) {
  const naDecupagem = useNaDecupagem();
  // mora no começo da folha, antes do título (o portal põe no fim)
  const raiz = useRef<HTMLElement>(null);
  useEffect(() => {
    const peca = raiz.current?.closest<HTMLElement>('[data-peca-nova="DecupagemDoZero"]');
    if (peca && peca.parentElement === artigo && artigo.firstElementChild !== peca) artigo.prepend(peca);
  });
  const [lista, setLista] = useState(arquivos);
  const [qual, setQual] = useState('');
  const [url, setUrl] = useState<string | null>(null);
  const [tocavel, setTocavel] = useState(true);
  const [agora, setAgora] = useState(0);
  const [total, setTotal] = useState(0);
  const [entrada, setEntrada] = useState<number | null>(null);
  const [saida, setSaida] = useState<number | null>(null);
  const [trechos, setTrechos] = useState<Trecho[]>(() => lerGuardado(roteiro));
  const [, setPegou] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const seletor = useRef<HTMLInputElement>(null);
  const textoDaFolha = useTextoDaFolha();

  // a lista de Arquivos muda (um arquivo gravado agora): relê e escolhe o primeiro, se nenhum
  useEffect(() => {
    const reler = () => setTimeout(() => (setLista(arquivos()), setPegou((n) => n + 1)), 900);
    window.addEventListener('pr-decupagem-pegou', reler);
    const t = setInterval(() => setLista(arquivos()), 2000);
    return () => (window.removeEventListener('pr-decupagem-pegou', reler), clearInterval(t));
  }, [arquivos]);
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
  // grava na meta do roteiro, pela sala aberta (a folha grava a sala no servidor, como o resto da meta); sem sala, neste
  // navegador. O que chega da sala (outra pessoa, outro computador) entra na lista
  useEffect(() => {
    const sala = salaAberta(roteiro);
    if (sala) {
      // antes de a sala chegar do servidor, nada se grava (senão a lista vazia de agora passaria por cima da guardada)
      if (!sala.provedor.synced) return;
      if (JSON.stringify(sala.meta.get('decupagem') ?? []) !== JSON.stringify(trechos)) sala.meta.set('decupagem', trechos);
      return;
    }
    try {
      localStorage.setItem(GUARDADO(roteiro), JSON.stringify(trechos));
    } catch {
      // sem armazenamento, vale até recarregar
    }
  }, [trechos, roteiro]);
  useEffect(() => {
    let parar = () => {};
    const ligar = () => {
      parar();
      const sala = salaAberta(roteiro);
      if (!sala) return;
      const veio = (e: { keysChanged: Set<string>; transaction: { local: boolean } }) => {
        if (e.transaction.local || !e.keysChanged.has('decupagem')) return;
        const t = sala.meta.get('decupagem');
        setTrechos(Array.isArray(t) ? (t as Trecho[]) : []);
      };
      sala.meta.observe(veio);
      // a sala que chegou agora pode já ter os trechos guardados
      const t = sala.meta.get('decupagem');
      if (Array.isArray(t)) setTrechos(t as Trecho[]);
      parar = () => sala.meta.unobserve(veio);
    };
    ligar();
    addEventListener('promeiro:sala', ligar);
    return () => {
      removeEventListener('promeiro:sala', ligar);
      parar();
    };
  }, [roteiro]);

  const doArquivo = useMemo(() => trechos.filter((t) => t.arquivo === escolhido?.nome), [trechos, escolhido]);
  const ir = (seg: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = Math.min(Math.max(0, seg), v.duration || seg);
    setAgora(v.currentTime);
  };
  const alternar = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
  };
  const marcar = (usar: boolean) => {
    if (!escolhido) return;
    const ini = entrada ?? agora;
    const fim = saida ?? (entrada !== null ? agora : null);
    if (fim === null || fim <= ini) return;
    setTrechos((ts) => [...ts, { id: crypto.randomUUID(), arquivo: escolhido.nome, caminho: escolhido.caminho, ini, fim, usar, nota: '' }].sort((a, b) => (a.arquivo === b.arquivo ? a.ini - b.ini : 0)));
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
      if (e.key === 'Enter' && campo.classList.contains('pr-decup-nota')) {
        e.preventDefault();
        raiz.current?.focus({ preventScroll: true });
      }
      return;
    }
    const passo = e.shiftKey ? 5 : 1;
    const acao: Record<string, () => void> = {
      ' ': alternar,
      k: alternar,
      j: () => ir(agora - passo),
      l: () => ir(agora + passo),
      arrowleft: () => ir(agora - 1 / QUADROS),
      arrowright: () => ir(agora + 1 / QUADROS),
      i: () => setEntrada(agora),
      o: () => setSaida(agora),
      '1': () => marcar(true),
      '0': () => marcar(false),
    };
    const f = acao[e.key.toLowerCase()];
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
  useEffect(() => {
    if (!naDecupagem) return;
    // antes do editor (que cancela todo Esc) e só sem menu, balão ou caixa aberta na tela: o Esc é deles
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || !(e.target as HTMLElement).closest?.('.folha-escrita .ProseMirror')) return;
      if (document.querySelector('[role="menu"], [role="listbox"], [role="dialog"], .pr-busca[data-pr-aberta], .balao-comentario.escrevendo')) return;
      setTimeout(() => raiz.current?.focus({ preventScroll: true }), 0);
    };
    document.addEventListener('keydown', esc, true);
    return () => document.removeEventListener('keydown', esc, true);
  }, [naDecupagem]);
  const mudar = (id: string, parte: Partial<Trecho>) => setTrechos((ts) => ts.map((t) => (t.id === id ? { ...t, ...parte } : t)));
  // um trecho de Edição novo depois do trecho do cursor (ou de onde soltou o trecho arrastado); o trecho vazio vira ele
  const levar = (t: Trecho, em?: { left: number; top: number }) => {
    const ed = editorDaFolha();
    if (!ed) return;
    const pos = em ? ed.view.posAtCoords(em)?.pos : undefined;
    const $p = pos === undefined ? ed.state.selection.$from : ed.state.doc.resolve(pos);
    const d = Math.max(1, $p.depth);
    const onde = $p.parent.textContent.trim() ? $p.after(d) : { from: $p.before(d), to: $p.after(d) };
    ed.chain().focus().insertContentAt(onde, htmlDoTrecho(t)).run();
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
    artigo.addEventListener('dragover', sobre, true);
    artigo.addEventListener('drop', soltar, true);
    return () => (artigo.removeEventListener('dragover', sobre, true), artigo.removeEventListener('drop', soltar, true));
  }, [artigo]);

  if (!naDecupagem) return null;
  const vazio = !url;
  const naoAbre = !!escolhido && !arquivo ? 'fora' : !tocavel ? 'mxf' : '';
  return (
    <section ref={raiz} className="pr-decup" aria-label="Decupagem do material" tabIndex={-1} onKeyDown={tecla} onMouseDown={prenderNoPlayer}>
      <div className="pr-decup-topo">
        <div className="pr-decup-video" data-vazio={vazio || !tocavel ? '' : undefined}>
          {url && tocavel && (
            <video
              ref={video}
              src={url}
              playsInline
              onLoadedMetadata={(e) => setTotal(e.currentTarget.duration || 0)}
              onTimeUpdate={(e) => setAgora(e.currentTarget.currentTime)}
              onSeeked={(e) => setAgora(e.currentTarget.currentTime)}
              onPlay={() => setPegou((n) => n + 1)}
              onPause={() => setPegou((n) => n + 1)}
              onError={() => setTocavel(false)}
              onClick={alternar}
            />
          )}
          {(vazio || !tocavel) && (
            <button type="button" className="pr-decup-abrir" title="Abrir o vídeo do computador (ou arraste para a tela)" onClick={() => seletor.current?.click()}>
              <Icone nome="tocar" tam={28} traco={1.6} />
              <span>{naoAbre === 'mxf' ? 'O navegador não toca este arquivo' : naoAbre === 'fora' ? 'Abrir o vídeo para tocar aqui' : 'Abrir o vídeo'}</span>
            </button>
          )}
          <input
            ref={seletor}
            type="file"
            accept="video/*,.mxf,.mov,.mp4"
            hidden
            aria-hidden
            tabIndex={-1}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              pegos.set(f.name, f);
              // o vídeo aberto aqui também entra nos Arquivos: o mesmo caminho do arrastar para a tela
              // no app, pelo evento do material solto: a lista de Arquivos abre o popup do arquivo, que pede o caminho
              const pedido: MaterialSolto = { arquivo: f, aceito: false };
              window.dispatchEvent(new CustomEvent(EVENTO_DO_MATERIAL_SOLTO, { detail: pedido }));
              setQual(f.name);
              setPegou((n) => n + 1);
            }}
          />
        </div>
        <div className="pr-decup-lado">
          {lista.length > 1 && (
            <div className="pr-decup-arquivos" role="radiogroup" aria-label="Material">
              {lista.map((a) => (
                <button key={a.caminho} type="button" role="radio" aria-checked={a === escolhido} className="pr-decup-arquivo" title={a.caminho} onClick={() => setQual(a.nome)}>
                  {a.nome}
                </button>
              ))}
            </div>
          )}
          {lista.length === 1 && <p className="pr-decup-um" title={escolhido?.caminho}>{escolhido?.nome}</p>}
          <p className="pr-decup-agora" aria-live="off">
            <span className="pr-decup-tc">{tcDe(agora)}</span>
            {total > 0 && <span className="pr-decup-total">de {tcDe(total)}</span>}
          </p>
          <div className="pr-decup-io">
            <CampoDoTc rotulo="Entrada" tecla="I" valor={entrada} mudar={setEntrada} marcar={() => setEntrada(agora)} />
            <CampoDoTc rotulo="Saída" tecla="O" valor={saida} mudar={setSaida} marcar={() => setSaida(agora)} />
          </div>
          <div className="pr-decup-acoes">
            <button type="button" className="botao" title="Aproveitar o pedaço entre a entrada e a saída (1)" disabled={!escolhido} onClick={() => marcar(true)}>
              <Icone nome="certo" tam={14} traco={2.2} /> Aproveitar <kbd>1</kbd>
            </button>
            <button type="button" className="botao-texto" title="Descartar o pedaço entre a entrada e a saída (0)" disabled={!escolhido} onClick={() => marcar(false)}>
              Descartar <kbd>0</kbd>
            </button>
          </div>
          {url && tocavel && (
            <p className="pr-decup-teclas" aria-label="Teclas do vídeo">
              <kbd>J</kbd>
              <kbd>K</kbd>
              <kbd>L</kbd>
              <span title="J volta, K toca e para, L avança (com Shift, 5 segundos); as setas andam um quadro">voltar · tocar · avançar</span>
            </p>
          )}
        </div>
      </div>
      {total > 0 && (
        <div
          className="pr-decup-linha"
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
            <span key={t.id} className="pr-decup-pedaco" data-usar={t.usar ? '' : undefined} style={{ left: `${(t.ini / total) * 100}%`, width: `${((t.fim - t.ini) / total) * 100}%` }} />
          ))}
          {entrada !== null && <span className="pr-decup-marca" data-qual="entrada" style={{ left: `${(entrada / total) * 100}%` }} />}
          {saida !== null && <span className="pr-decup-marca" data-qual="saida" style={{ left: `${(saida / total) * 100}%` }} />}
          <span className="pr-decup-cabeca" style={{ left: `${(agora / total) * 100}%` }} />
        </div>
      )}
      {trechos.length > 0 && (
        <ol className="pr-decup-trechos" aria-label="Trechos marcados">
          {trechos.map((t, i) => {
            const noTexto = textoDaFolha.includes(tcDe(t.ini));
            return (
              <li
                key={t.id}
                className="pr-decup-trecho"
                data-usar={t.usar ? '' : undefined}
                draggable={t.usar}
                title={t.usar ? 'Arraste para a folha para levar ao texto' : undefined}
                onDragStart={(e) => {
                  e.dataTransfer.setData(TIPO_DO_TRECHO, t.id);
                  e.dataTransfer.setData('text/plain', textoDoTrecho(t));
                  e.dataTransfer.setData('text/html', htmlDoTrecho(t));
                  e.dataTransfer.effectAllowed = 'copy';
                }}
              >
                <span className="pr-decup-n">{i + 1}</span>
                <button type="button" className="pr-decup-tcs" title={`Ir para ${tcDe(t.ini)} em ${t.arquivo}`} onClick={() => (setQual(t.arquivo), setTimeout(() => ir(t.ini), 50))}>
                  {/* o trecho descartado fica riscado à mão, como o resto do app (#240) */}
                  {t.usar ? `${tcDe(t.ini)} – ${tcDe(t.fim)}` : <Riscado className="apagado">{`${tcDe(t.ini)} – ${tcDe(t.fim)}`}</Riscado>}
                  <small>
                    {duracaoDe(t.fim - t.ini)}
                    {lista.length > 1 ? ` · ${t.arquivo}` : ''}
                  </small>
                </button>
                <input className="pr-decup-nota" value={t.nota} placeholder="o que tem no pedaço" aria-label={`Nota do trecho ${i + 1}`} onChange={(e) => mudar(t.id, { nota: e.target.value })} />
                <button type="button" className="pr-decup-estado" aria-pressed={t.usar} title={t.usar ? 'Aproveitado: clique para descartar' : 'Descartado: clique para aproveitar'} onClick={() => mudar(t.id, { usar: !t.usar })}>
                  {t.usar ? 'Aproveitar' : 'Descartado'}
                </button>
                {t.usar &&
                  (noTexto ? (
                    <span className="pr-decup-no-texto">no texto</span>
                  ) : (
                    <button type="button" className="botao-icone pequeno" aria-label={`Levar o trecho ${i + 1} para o texto`} title="Levar para o texto, onde está o cursor" onClick={() => levar(t)}>
                      <Icone nome="citar" tam={13} traco={2} />
                    </button>
                  ))}
                <button type="button" className="botao-icone pequeno" aria-label={`Apagar o trecho ${i + 1}`} title="Apagar o trecho" onClick={() => setTrechos((ts) => ts.filter((x) => x.id !== t.id))}>
                  <Icone nome="lixo" tam={13} traco={2} />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** A entrada ou a saída: o TC marcado (escrito à mão também, para o arquivo que o navegador não toca) e o marcar. */
function CampoDoTc({ rotulo, tecla, valor, mudar, marcar }: { rotulo: string; tecla: string; valor: number | null; mudar: (v: number | null) => void; marcar: () => void }) {
  const [escrito, setEscrito] = useState('');
  useEffect(() => setEscrito(valor === null ? '' : tcDe(valor)), [valor]);
  return (
    <label className="pr-decup-campo">
      <button type="button" className="botao-texto" title={`Marcar a ${rotulo.toLowerCase()} no TC de agora (${tecla})`} onClick={marcar}>
        {rotulo} <kbd>{tecla}</kbd>
      </button>
      <input
        value={escrito}
        placeholder="00:00:00:00"
        aria-label={`TC de ${rotulo.toLowerCase()}`}
        spellCheck={false}
        onChange={(e) => setEscrito(e.target.value)}
        onBlur={() => mudar(escrito.trim() ? segDe(escrito) : null)}
        onKeyDown={(e) => e.key === 'Enter' && mudar(escrito.trim() ? segDe(escrito) : null)}
      />
    </label>
  );
}

export const DecupagemDoZero = pecaNova('DecupagemDoZero', Decupagem);
