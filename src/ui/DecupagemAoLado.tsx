import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/react';
import { tipoDoNo } from '../editor/escrita';
import { decupagemDaEscrita, tcCurto, trechosComTexto, type TcDaDecupagem, type TrechoDaFolha } from '../modelo/decupagemDaEscrita';
import { CartaoQueRecolhe } from './ArtesQueRecolhem';
import { CaixaQueSobe } from './CaixaQueSobe';
import { irALinha } from './DecupagemDoRoteiro';
import { Icone } from './icones';
import './decupagemAoLado.css';

/* A decupagem ao lado da folha de escrita (a C do protótipo do editor, #460): a folha e a lista dos TCs lado a lado, com o
   divisor que se arrasta entre 30% e 70% (a folha nunca abaixo de 440 px, a lista nunca abaixo de 300 px). De 1000 px
   para baixo, a lista abre numa folha que sobe do pé, pelo "···". Cada TC: o timecode, o que é, quem fala e em que
   trecho está; o clique leva à linha e a realça. */

/** Os trechos da folha, com o tipo e a posição de cada um. */
function trechosDa(editor: Editor): TrechoDaFolha[] {
  const trechos: TrechoDaFolha[] = [];
  editor.state.doc.descendants((no, pos) => {
    if (!no.isTextblock) return true;
    trechos.push({ texto: no.textContent.replace(/[\u2060-\u2064]/g, ''), sonora: tipoDoNo(no).tipo === 'sonora', onde: pos });
    return false;
  });
  return trechos;
}

/** A decupagem do texto de agora, lida de novo quando a digitação para (`vez` muda a cada leitura). */
export function useDecupagemDaEscrita(editor: Editor | null) {
  const vezes = useRef(0);
  const ler = () => {
    if (!editor) return { tcs: [] as TcDaDecupagem[], trechos: 0, vez: 0 };
    const t = trechosDa(editor);
    return { tcs: decupagemDaEscrita(t), trechos: trechosComTexto(t), vez: ++vezes.current };
  };
  const [lida, setLida] = useState(ler);
  useEffect(() => {
    if (!editor) return;
    setLida(ler());
    // a transação, e não o 'update': o texto que chega da sala (e o que abre o roteiro) não passa pelo 'update'
    let espera = 0;
    const mudou = ({ transaction }: { transaction: { docChanged: boolean } }) => {
      if (!transaction.docChanged) return;
      clearTimeout(espera);
      espera = window.setTimeout(() => setLida(ler()), 200);
    };
    editor.on('transaction', mudou);
    return () => {
      clearTimeout(espera);
      editor.off('transaction', mudou);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);
  return lida;
}

/** A lista dos TCs: a mesma na coluna ao lado e na folha que sobe.
    @param depois roda antes de ir ao trecho (a folha que sobe fecha) */
function ListaDaDecupagem({ editor, tcs, trechos, depois }: { editor: Editor; tcs: TcDaDecupagem[]; trechos: number; depois?: () => void }) {
  return (
    <ol className="decupagem-tcs">
      {tcs.map((t) => (
        <li key={t.tc} data-tc={t.tc}>
          <button type="button" className="decupagem-tc" title="Ir ao trecho no roteiro" onClick={() => (depois?.(), irALinha(editor, t.onde))}>
            <code className="decupagem-tc-tempo">{tcCurto(t.tc)}</code>
            <span className="decupagem-tc-oque">
              <span className={t.tipo === 'imagem' ? 'decupagem-tc-imagem' : undefined}>{t.oque}</span>
              {t.quem && <small>{t.quem}</small>}
              <small>
                trecho {t.trecho} de {trechos}
              </small>
            </span>
            {t.vezes > 1 && (
              <span className="decupagem-tc-vezes" title={`Aparece ${t.vezes} vezes no roteiro`}>
                {t.vezes}×
              </span>
            )}
          </button>
        </li>
      ))}
    </ol>
  );
}

const CHAVE_DA_RECOLHIDA = 'promeiro.decupagem.recolhida';
const CHAVE_DO_DIVISOR = 'promeiro.decupagem.divisor';
/** O divisor anda entre estas frações da largura (a folha de um lado, a lista do outro). */
export const DIVISOR_MIN = 0.3;
export const DIVISOR_MAX = 0.7;
const DIVISOR_PADRAO = 0.5;
/** O passo do teclado (as setas) no divisor. */
const PASSO_DO_TECLADO = 0.05;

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
const noIntervalo = (f: number) => Math.min(DIVISOR_MAX, Math.max(DIVISOR_MIN, f));
const lerDivisor = () => {
  const v = Number(ler(CHAVE_DO_DIVISOR));
  return v >= DIVISOR_MIN && v <= DIVISOR_MAX ? v : DIVISOR_PADRAO;
};
/** As duas colunas na fração: os mínimos em px seguram a folha num tamanho de escrever e a lista num de ler, e o grid
    corta onde o mínimo manda. */
const colunasNa = (f: number) => `minmax(440px, ${Math.round(f * 1000)}fr) minmax(300px, ${1000 - Math.round(f * 1000)}fr)`;

/**
 * O divisor entre a folha e a lista: arrasta (sem animar) entre 30% e 70% da largura, e anda também pelas setas do
 * teclado. A posição fica neste navegador, por pessoa.
 * @param grade o elemento do grid das duas colunas: recebe `--colunas-da-decupagem`
 */
export function DivisorDaDecupagem({ grade }: { grade: RefObject<HTMLElement | null> }) {
  const [fracao, setFracao] = useState(lerDivisor);
  const arrasto = useRef<{ esq: number; larg: number } | null>(null);
  const [puxando, setPuxando] = useState(false);
  useLayoutEffect(() => {
    grade.current?.style.setProperty('--colunas-da-decupagem', colunasNa(fracao));
  }, [grade, fracao]);
  useLayoutEffect(() => {
    const g = grade.current;
    return () => void g?.style.removeProperty('--colunas-da-decupagem');
  }, [grade]);
  useEffect(() => {
    grade.current?.classList.toggle('puxando-o-divisor', puxando);
  }, [grade, puxando]);
  const fracaoNo = (x: number) => {
    const a = arrasto.current;
    return a ? noIntervalo((x - a.esq) / a.larg) : fracao;
  };
  const soltar = (f: number) => {
    setFracao(f);
    guardar(CHAVE_DO_DIVISOR, String(f));
  };
  return (
    <div
      className={`divisor-da-decupagem${puxando ? ' puxando' : ''}`}
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="A divisão entre a folha e a decupagem"
      aria-valuemin={DIVISOR_MIN * 100}
      aria-valuemax={DIVISOR_MAX * 100}
      aria-valuenow={Math.round(fracao * 100)}
      title="Arraste para dividir a folha e a decupagem"
      onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => {
        const g = grade.current;
        if (!g) return;
        const cs = getComputedStyle(g);
        const r = g.getBoundingClientRect();
        const esq = r.left + parseFloat(cs.paddingLeft);
        arrasto.current = { esq, larg: r.right - parseFloat(cs.paddingRight) - esq - (parseFloat(cs.columnGap) || 0) };
        e.currentTarget.setPointerCapture(e.pointerId);
        setPuxando(true);
      }}
      onPointerMove={(e) => {
        if (arrasto.current) grade.current?.style.setProperty('--colunas-da-decupagem', colunasNa(fracaoNo(e.clientX)));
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
        grade.current?.style.setProperty('--colunas-da-decupagem', colunasNa(fracao));
      }}
      onKeyDown={(e: ReactKeyboardEvent) => {
        const passo = e.key === 'ArrowLeft' ? -PASSO_DO_TECLADO : e.key === 'ArrowRight' ? PASSO_DO_TECLADO : 0;
        if (!passo) return;
        e.preventDefault();
        soltar(noIntervalo(Math.round((fracao + passo) * 100) / 100));
      }}
    >
      <span aria-hidden="true" />
    </div>
  );
}

/**
 * A lista ao lado da folha, num cartão que recolhe (a escolha fica neste navegador). A lista rola por dentro do cartão,
 * longe dos cantos.
 */
export function DecupagemAoLado({ editor, tcs, trechos }: { editor: Editor; tcs: TcDaDecupagem[]; trechos: number }) {
  const [recolhida, setRecolhida] = useState(() => ler(CHAVE_DA_RECOLHIDA) === '1');
  const alternar = () =>
    setRecolhida((v) => {
      guardar(CHAVE_DA_RECOLHIDA, v ? '0' : '1');
      return !v;
    });
  return (
    <CartaoQueRecolhe className="decupagem-ao-lado" n={tcs.length} palavras={['TC', 'TCs']} rotulo="Decupagem" bloco recolhida={recolhida} alternar={alternar}>
      <ListaDaDecupagem editor={editor} tcs={tcs} trechos={trechos} />
    </CartaoQueRecolhe>
  );
}

/** Arrastar a cabeça para baixo mais que isto fecha a folha; menos, ela volta. */
const ARRASTO_QUE_FECHA = 80;

/**
 * A decupagem no celular e no tablet: a `CaixaQueSobe`, presa a uma moldura do tamanho da tela. Fecha no toque fora, no
 * Esc, no arrasto da cabeça para baixo e ao tocar num TC (que leva ao trecho).
 * @param controle o id do botão que abre (o "···")
 */
export function FolhaDaDecupagem({ editor, tcs, trechos, aberta, fechar, controle }: { editor: Editor; tcs: TcDaDecupagem[]; trechos: number; aberta: boolean; fechar: () => void; controle: string }) {
  const moldura = useRef<HTMLDivElement>(null);
  const arrasto = useRef<{ y: number; dy: number; id: number } | null>(null);
  const mover = (dy: number) => {
    const el = moldura.current;
    if (!el) return;
    el.classList.toggle('arrastando', dy > 0);
    el.style.transform = dy > 0 ? `translateY(${dy}px)` : '';
  };
  const soltar = () => {
    const a = arrasto.current;
    arrasto.current = null;
    if (!a) return;
    mover(0);
    if (a.dy > ARRASTO_QUE_FECHA) fechar();
  };
  return createPortal(
    <div className="folha-da-decupagem" ref={moldura}>
      <CaixaQueSobe aberta={aberta} fechar={fechar} controle={controle} classeDoCartao="folha-da-decupagem-cartao">
        <div
          className="folha-da-decupagem-cabeca"
          onPointerDown={(e) => {
            arrasto.current = { y: e.clientY, dy: 0, id: e.pointerId };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const a = arrasto.current;
            if (!a || a.id !== e.pointerId) return;
            a.dy = Math.max(0, e.clientY - a.y);
            mover(a.dy);
          }}
          onPointerUp={soltar}
          onPointerCancel={soltar}
        >
          <span className="folha-da-decupagem-alca" aria-hidden="true" />
          <h2>Decupagem</h2>
          <span className="folha-da-decupagem-conta">{tcs.length === 1 ? '1 TC' : `${tcs.length} TCs`}</span>
          <button type="button" className="botao-icone folha-da-decupagem-fechar" aria-label="Fechar a decupagem" title="Fechar" onPointerDown={(e) => e.stopPropagation()} onClick={fechar}>
            <Icone nome="fechar" tam={16} traco={2} />
          </button>
        </div>
        <ListaDaDecupagem editor={editor} tcs={tcs} trechos={trechos} depois={fechar} />
      </CaixaQueSobe>
    </div>,
    document.body,
  );
}
