import { useEffect, useId, type ReactNode, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/react';
import { decupagemDoTexto, tcCurto, trechosComTexto, type TcDaDecupagem, type TrechoDaFolha } from '../modelo/decupagem';
import { tipoDoTrecho } from '../modelo/trecho';
import { CaixaQueSobe } from './CaixaQueSobe';
import { irALinha } from './DecupagemDoRoteiro';
import { Icone } from './icones';
import { Conta } from './pecas';
import { Vagas } from './vagas';
import './decupagemAoLado.css';

/* A Decupagem ao lado da folha (a C do protótipo do editor, #460), a mesma na folha de escrita e na tela do roteiro: a
   folha e a lista dos TCs lado a lado, com o divisor que se arrasta entre 30% e 70% (a folha nunca abaixo do mínimo
   dela, a lista nunca abaixo de 300 px). De 1000 px para cima a lista fica sempre à vista, com ou sem TC; abaixo, abre
   numa folha que sobe do pé, pelo "···". Cada item: o timecode, o que é, quem fala, de onde é e em que trecho está; o
   clique leva à linha e a realça. */

/** Os trechos da folha, com o tipo (o guardado ou o palpite) e a posição de cada um. */
function trechosDa(editor: Editor): TrechoDaFolha[] {
  const trechos: TrechoDaFolha[] = [];
  editor.state.doc.descendants((no, pos) => {
    if (!no.isTextblock) return true;
    const texto = no.textBetween(0, no.content.size, '\n', '\n').replace(/[⁠-⁤]/g, '');
    trechos.push({ texto, tipo: tipoDoTrecho(no.toJSON()).tipo, onde: pos });
    return false;
  });
  return trechos;
}

interface Lida {
  de: Editor | null;
  tcs: TcDaDecupagem[];
  trechos: number;
  /** muda a cada leitura (o minimapa da escrita redesenha) */
  vez: number;
}
const lerDo = (editor: Editor | null, vez: number): Lida => {
  if (!editor) return { de: null, tcs: [], trechos: 0, vez };
  const t = trechosDa(editor);
  return { de: editor, tcs: decupagemDoTexto(t), trechos: trechosComTexto(t), vez };
};

/** A Decupagem do texto de agora, lida de novo quando a digitação para. */
export function useDecupagem(editor: Editor | null): Lida {
  const [lida, setLida] = useState(() => lerDo(editor, 0));
  useEffect(() => {
    if (!editor) return;
    setLida((v) => (v.de === editor ? v : lerDo(editor, v.vez + 1)));
    // a transação, e não o 'update': o texto que chega da sala (e o que abre o roteiro) não passa pelo 'update'
    let espera = 0;
    const mudou = ({ transaction }: { transaction: { docChanged: boolean } }) => {
      if (!transaction.docChanged) return;
      clearTimeout(espera);
      espera = window.setTimeout(() => setLida((v) => lerDo(editor, v.vez + 1)), 200);
    };
    editor.on('transaction', mudou);
    return () => {
      clearTimeout(espera);
      editor.off('transaction', mudou);
    };
  }, [editor]);
  // o editor que acabou de chegar já vem lido: a lista nasce cheia, sem abrir uma vaga por item
  return lida.de === editor ? lida : lerDo(editor, lida.vez);
}

/** A Decupagem lida num filho: a leitura nova redesenha só o que `children` monta, não a tela inteira (o minimapa). */
export function ComADecupagem({ editor, children }: { editor: Editor | null; children: (lida: Lida) => ReactNode }) {
  return <>{children(useDecupagem(editor))}</>;
}

/** O que a lista diz sem TC nenhum no texto. */
const SEM_TC = 'Ainda não há TC no texto.';

/** "8 TCs", "1 TC · 2 falas sem TC". */
function contaDos(tcs: readonly TcDaDecupagem[]): { n: number; rotulo: string } {
  const comTc = tcs.filter((t) => t.tc).length;
  const sem = tcs.length - comTc;
  const rotulo = `${comTc} ${comTc === 1 ? 'TC' : 'TCs'}${sem ? ` · ${sem} ${sem === 1 ? 'fala sem TC' : 'falas sem TC'}` : ''}`;
  return { n: comTc, rotulo };
}

/**
 * A lista dos TCs: a mesma na coluna ao lado, na folha que sobe e na impressão. Cada TC que entra abre a vaga dele, o
 * que sai fecha a vaga (as `Vagas`).
 * @param ir leva ao trecho (o padrão: `irALinha`); a tela do roteiro volta antes ao texto, quando está no original
 * @param depois roda antes de ir ao trecho (a folha que sobe fecha)
 */
export function ListaDaDecupagem({ editor, tcs, trechos, ir, depois }: { editor: Editor | null; tcs: TcDaDecupagem[]; trechos: number; ir?: (onde: number) => void; depois?: () => void }) {
  return (
    <ol className="decupagem-tcs">
      <Vagas itens={tcs} chave={(t) => t.chave} como="li" vazio={<p className="decupagem-vazia">{SEM_TC}</p>}>
        {(t) => (
          <button
            type="button"
            className="decupagem-tc"
            data-tc={t.tc || undefined}
            data-origem={t.origem || undefined}
            onClick={() => {
              depois?.();
              if (ir) ir(t.onde);
              else if (editor) irALinha(editor, t.onde);
            }}
          >
            <code className={`decupagem-tc-tempo${t.tc ? '' : ' sem-tc'}`}>{t.tc ? t.escrito || tcCurto(t.tc) : 'sem TC'}</code>
            <span className="decupagem-tc-oque">
              {t.oque && <span className={t.tipo === 'imagem' ? 'decupagem-tc-imagem' : undefined}>{t.oque}</span>}
              {(t.quem || t.imagem) && <small>{[t.quem, t.imagem].filter(Boolean).join(' · ')}</small>}
              <small>{[t.origem, t.saida && `até ${tcCurto(t.saida)}`, t.sonora ? `sonora ${t.sonora}` : '', `trecho ${t.trecho} de ${trechos}`].filter(Boolean).join(' · ')}</small>
            </span>
            {t.vezes > 1 && <span className="decupagem-tc-vezes">{t.vezes}×</span>}
          </button>
        )}
      </Vagas>
    </ol>
  );
}

const CHAVE_DO_DIVISOR = 'promeiro.decupagem.divisor';
/** O divisor anda entre estas frações da largura (a folha de um lado, a lista do outro). */
export const DIVISOR_MIN = 0.3;
export const DIVISOR_MAX = 0.7;
const DIVISOR_PADRAO = 0.5;
/** O passo do teclado (as setas) no divisor. */
const PASSO_DO_TECLADO = 0.05;
/** A lista nunca fica mais estreita que isto. */
export const MINIMO_DA_LISTA = 300;
/** A folha nunca fica mais estreita que isto: no Texto, 440 px; nas Colunas (Vídeo | Áudio), 640 px, para a coluna do
    áudio ficar legível. Sem espaço para as duas, a folha encolhe (a lista fica nos 300 px dela). */
export const MINIMO_DA_FOLHA = { texto: 440, colunas: 640 } as const;
/** A margem dos balões de comentário na folha de escrita (os 280 px da coluna e o vão de 24 px, como no
    decupagemAoLado.css): quando está à vista, entra no mínimo da folha. */
export const MARGEM_DOS_BALOES = 280 + 24;

const ler = (chave: string) => {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
};
const guardar = (chave: string, valor: string) => {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
};
const lerDivisor = () => {
  const v = Number(ler(CHAVE_DO_DIVISOR));
  return v >= DIVISOR_MIN && v <= DIVISOR_MAX ? v : DIVISOR_PADRAO;
};

/** A faixa em que o divisor anda de verdade nesta largura: entre 30% e 70%, cortada pelos mínimos da folha e da lista. */
export function faixaDoDivisor(util: number, minimoDaFolha: number): { min: number; max: number } {
  if (!(util > 0)) return { min: DIVISOR_MIN, max: DIVISOR_MAX };
  const max = Math.min(DIVISOR_MAX, (util - MINIMO_DA_LISTA) / util);
  const min = Math.min(max, Math.max(DIVISOR_MIN, Math.min(minimoDaFolha, util - MINIMO_DA_LISTA) / util));
  return { min, max };
}
const naFaixa = (f: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, f));
/** As duas colunas na fração (já dentro da faixa); o 300 px da lista segura a janela que muda antes da medida nova. */
const colunasNa = (f: number) => `minmax(0, ${Math.round(f * 1000)}fr) minmax(${MINIMO_DA_LISTA}px, ${1000 - Math.round(f * 1000)}fr)`;

/**
 * O divisor entre a folha e a lista: arrasta (sem animar) entre 30% e 70% da largura das duas, cortado pelos mínimos, e
 * anda pelas setas, pelo Home e pelo End. A posição fica neste navegador, por pessoa, a mesma na escrita e no roteiro.
 * Mora no grid, entre a folha (o irmão de antes) e a lista (o de depois); o grid recebe `--colunas-da-decupagem` (as
 * duas colunas; a tela põe o resto em volta). Lidos pelo próprio elemento: o ref do pai só chega depois do efeito.
 * @param minimoDaFolha o mínimo da folha (`MINIMO_DA_FOLHA`)
 */
export function DivisorDaDecupagem({ minimoDaFolha = MINIMO_DA_FOLHA.texto }: { minimoDaFolha?: number }) {
  const eu = useRef<HTMLDivElement>(null);
  const [fracao, setFracao] = useState(lerDivisor);
  const [util, setUtil] = useState(0);
  const arrasto = useRef<{ esq: number; larg: number } | null>(null);
  const [puxando, setPuxando] = useState(false);
  const faixa = faixaDoDivisor(util, minimoDaFolha);
  const agora = naFaixa(fracao, faixa);
  const grade = () => eu.current?.parentElement ?? null;
  const colunas = (f: number) => grade()?.style.setProperty('--colunas-da-decupagem', colunasNa(f));
  /** A largura das duas colunas (sem o vão): da esquerda da folha à direita da lista. */
  const medir = () => {
    const f = eu.current?.previousElementSibling?.getBoundingClientRect();
    const l = eu.current?.nextElementSibling?.getBoundingClientRect();
    if (!f || !l) return null;
    const vao = l.left - f.right;
    return { esq: f.left, larg: l.right - f.left - vao, vao };
  };
  useLayoutEffect(() => {
    const g = grade();
    if (!g) return;
    const ler = () => {
      const m = medir();
      if (m) setUtil(Math.round(m.larg));
    };
    ler();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(ler);
    ro.observe(g);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => void colunas(agora), [agora]);
  useLayoutEffect(() => {
    const g = grade();
    return () => void g?.style.removeProperty('--colunas-da-decupagem');
  }, []);
  useEffect(() => {
    grade()?.classList.toggle('puxando-o-divisor', puxando);
  }, [puxando]);
  const fracaoNo = (x: number) => {
    const a = arrasto.current;
    return a ? naFaixa((x - a.esq) / a.larg, faixaDoDivisor(a.larg, minimoDaFolha)) : agora;
  };
  const soltar = (f: number) => {
    setFracao(f);
    guardar(CHAVE_DO_DIVISOR, String(f));
  };
  const porTecla: Record<string, () => number> = {
    ArrowLeft: () => agora - PASSO_DO_TECLADO,
    ArrowRight: () => agora + PASSO_DO_TECLADO,
    Home: () => faixa.min,
    End: () => faixa.max,
  };
  return (
    <div
      ref={eu}
      className={`divisor-da-decupagem${puxando ? ' puxando' : ''}`}
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="A divisão entre a folha e a decupagem"
      aria-valuemin={Math.round(faixa.min * 100)}
      aria-valuemax={Math.round(faixa.max * 100)}
      aria-valuenow={Math.round(agora * 100)}
      onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => {
        const m = medir();
        if (!m) return;
        // o meio do vão é o ponto do divisor
        arrasto.current = { esq: m.esq + m.vao / 2, larg: m.larg };
        e.currentTarget.setPointerCapture(e.pointerId);
        setPuxando(true);
      }}
      onPointerMove={(e) => {
        if (arrasto.current) colunas(fracaoNo(e.clientX));
      }}
      onPointerUp={(e) => {
        if (!arrasto.current) return;
        const f = fracaoNo(e.clientX);
        arrasto.current = null;
        setPuxando(false);
        soltar(f);
      }}
      onPointerCancel={() => {
        arrasto.current = null;
        setPuxando(false);
        colunas(agora);
      }}
      onKeyDown={(e: ReactKeyboardEvent) => {
        const proxima = porTecla[e.key];
        if (!proxima) return;
        e.preventDefault();
        soltar(naFaixa(Math.round(proxima() * 100) / 100, faixa));
      }}
    >
      <span aria-hidden="true" />
    </div>
  );
}

/** A cabeça da Decupagem: o título e a conta dos TCs. */
function CabecaDaDecupagem({ id, tcs }: { id: string; tcs: readonly TcDaDecupagem[] }) {
  const { n, rotulo } = contaDos(tcs);
  return (
    <>
      <h2 id={id}>Decupagem</h2>
      <Conta n={n} rotulo={rotulo} />
    </>
  );
}

/**
 * A lista ao lado da folha, num cartão que não recolhe (fica sempre à vista). A lista rola por dentro do cartão, longe
 * dos cantos; sem editor (o texto chegando), só a cabeça.
 */
export function DecupagemAoLado({ editor, tcs, trechos, ir }: { editor: Editor | null; tcs: TcDaDecupagem[]; trechos: number; ir?: (onde: number) => void }) {
  const id = useId();
  return (
    <section className="cartao decupagem-ao-lado" aria-labelledby={id}>
      <header className="hoje-bloco-cabeca decupagem-cabeca">
        <CabecaDaDecupagem id={id} tcs={tcs} />
      </header>
      {editor && <ListaDaDecupagem editor={editor} tcs={tcs} trechos={trechos} ir={ir} />}
    </section>
  );
}

/**
 * A Decupagem no celular e no tablet: a `CaixaQueSobe` (com o arrasto que fecha), presa a uma moldura do tamanho da
 * tela. Fecha no toque fora, no Esc, no arrasto da cabeça para baixo e ao tocar num TC (que leva ao trecho).
 * @param controle o id do botão que abre (o "···")
 */
export function FolhaDaDecupagem({ editor, tcs, trechos, aberta, fechar, controle, ir }: { editor: Editor; tcs: TcDaDecupagem[]; trechos: number; aberta: boolean; fechar: () => void; controle: string; ir?: (onde: number) => void }) {
  const id = useId();
  return createPortal(
    <div className="folha-da-decupagem">
      <CaixaQueSobe aberta={aberta} fechar={fechar} controle={controle} classeDoCartao="folha-da-decupagem-cartao" fechaNoArrasto>
        <div className="folha-da-decupagem-cabeca" data-arrasta>
          <span className="folha-da-decupagem-alca" aria-hidden="true" />
          <CabecaDaDecupagem id={id} tcs={tcs} />
          <button type="button" className="botao-icone folha-da-decupagem-fechar" aria-label="Fechar a decupagem" onClick={fechar}>
            <Icone nome="fechar" tam={16} traco={2} />
          </button>
        </div>
        <ListaDaDecupagem editor={editor} tcs={tcs} trechos={trechos} ir={ir} depois={fechar} />
      </CaixaQueSobe>
    </div>,
    document.body,
  );
}
