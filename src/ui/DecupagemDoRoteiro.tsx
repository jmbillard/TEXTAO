import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/react';
import { TextSelection } from '@tiptap/pm/state';
import { blocosDaDecupagem } from '../modelo/blocosDaDecupagem';
import { decupagemDoTexto, tcCurto, textoDoTc, trechosComTexto, type TcDaDecupagem, type TrechoDaFolha } from '../modelo/decupagem';
import type { GrupoDaDecupagem, LinhaDaDecupagem } from '../modelo/materialDoRoteiro';
import { tipoDoTrecho } from '../modelo/trecho';
import { CartaoQueRecolhe } from './ArtesQueRecolhem';
import { CaixaQueSobe } from './CaixaQueSobe';
import { BotaoDeCopiar } from './CaminhosDaArte';
import { Icone } from './icones';
import { BolinhaDeEstado } from './pecas';
import { plural, semMovimento } from './util';
import { Vagas } from './vagas';
import './decupagemAoLado.css';

/* Os blocos de decupagem do roteiro (#228), na lateral da tela do roteiro (#248: a mesma na revisão e na leitura, à
   direita): o bloco, a entrada e a saída (cada uma com o copiar) e a observação; o clique no bloco leva à linha dele na
   folha. Sem nenhum, nada aparece. */

/** Leva a folha até a linha (a posição no texto) e a realça por um instante (também o Material da edição). O realce é uma marca por cima da linha,
    dentro da folha, e não uma classe na linha: no texto que se edita, o ProseMirror redesenha a linha e a tiraria. */
export function irALinha(editor: Editor, onde: number) {
  const el = editor.view.nodeDOM(onde);
  if (!(el instanceof HTMLElement)) return;
  el.scrollIntoView({ block: 'center', behavior: semMovimento() ? 'auto' : 'smooth' });
  // a folha da revisão ou o corpo da folha de escrita (fora do texto que se edita)
  const folha = el.closest<HTMLElement>('.folha, .folha-escrita-corpo') ?? el.parentElement;
  if (!folha) return;
  folha.querySelector(':scope > .linha-realcada')?.remove();
  const r = el.getBoundingClientRect();
  const f = folha.getBoundingClientRect();
  const marca = document.createElement('span');
  marca.className = 'linha-realcada';
  marca.setAttribute('aria-hidden', 'true');
  Object.assign(marca.style, { top: `${r.top - f.top - 2}px`, left: `${r.left - f.left - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 4}px` });
  folha.appendChild(marca);
  setTimeout(() => marca.remove(), 1600);
}

/** Os trechos do texto, cada um com a posição dele (a quebra de linha dentro do trecho vira "\n"). */
function trechosDo(editor: Editor) {
  const trechos: { texto: string; onde: number }[] = [];
  editor.state.doc.descendants((no, pos) => {
    if (!no.isTextblock) return true;
    trechos.push({ texto: no.textBetween(0, no.content.size, '\n', '\n'), onde: pos });
    return false;
  });
  return trechos;
}

/** A Decupagem ao lado da folha (#460, a C do protótipo): os TCs do texto, o recolhido e o "Pôr aqui". */
export interface TcsAoLado {
  lida: DecupagemLida;
  recolhida: boolean;
  alternar: () => void;
  /** quem escreve: o "Pôr aqui" e o arrasto do TC para a folha */
  porAqui: boolean;
  /** leva ao trecho (o padrão: `irALinha`) */
  ir?: (onde: number) => void;
}

/**
 * A decupagem do roteiro na lateral, no cartão que recolhe (a mesma peça da lista das artes). Os blocos de decupagem
 * (#228) ou, com `tcs`, a Decupagem ao lado da folha (#460): o relógio, "Decupagem", a conta dos TCs, o "?" e "N no
 * roteiro" embaixo; a lista ocupa a altura que sobra e rola por dentro.
 * @param versao muda quando o texto muda: os blocos se leem de novo
 */
export function BlocosDaDecupagem({ editor, versao, tcs }: { editor: Editor | null; versao: unknown; tcs?: TcsAoLado }) {
  const aoLado = !!tcs;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const blocos = useMemo(() => (editor && !aoLado ? blocosDaDecupagem(trechosDo(editor)) : []), [editor, versao, aoLado]);
  const [recolhida, setRecolhida] = useState(false);
  if (tcs) {
    const usados = tcs.lida.tcs.filter((t) => t.vezes > 0).length;
    return (
      <CartaoQueRecolhe
        className="decupagem-ao-lado"
        n={tcs.lida.tcs.length}
        palavras={['TC', 'TCs']}
        rotulo="Decupagem"
        bloco
        cabeca={{ icone: 'relogio', seta: 'na-ponta', estado: `${usados} no roteiro`, ajuda: AJUDA_DA_DECUPAGEM }}
        recolhida={tcs.recolhida}
        alternar={tcs.alternar}
      >
        <div className="decupagem-tcs-moldura">
          <ListaDosTcs editor={editor} lida={tcs.lida} porAqui={tcs.porAqui} ir={tcs.ir} vazio={<p className="suave pequeno decupagem-vazia">{tcs.porAqui ? 'Os TCs do texto aparecem aqui, com o trecho de cada um.' : 'Nenhum TC no texto ainda.'}</p>} />
        </div>
      </CartaoQueRecolhe>
    );
  }
  if (!editor || !blocos.length) return null;
  return (
    <CartaoQueRecolhe n={blocos.length} palavras={['bloco', 'blocos']} rotulo="Blocos de decupagem" className="blocos-da-decupagem" bloco recolhida={recolhida} alternar={() => setRecolhida((r) => !r)}>
      <ol className="bdd-lista">
        {blocos.map((b, i) => (
          <li key={`${b.onde}-${i}`} className="bdd-item" style={{ '--ordem': Math.min(i, 10) } as React.CSSProperties}>
            <button type="button" className="bdd-ir" onClick={() => irALinha(editor, b.onde)}>
              <b className="bdd-bloco">{b.rotulo}</b>
              {b.observacao && <span className="bdd-obs">{b.observacao}</span>}
            </button>
            <span className="bdd-tcs">
              <BotaoDeCopiar texto={b.entrada} rotulo={b.entrada} descricao={`Copiar a entrada do ${b.rotulo} (${b.entrada})`} />
              {b.saida && (
                <>
                  <span className="bdd-ate" aria-hidden="true">
                    –
                  </span>
                  <BotaoDeCopiar texto={b.saida} rotulo={b.saida} descricao={`Copiar a saída do ${b.rotulo} (${b.saida})`} />
                </>
              )}
            </span>
          </li>
        ))}
      </ol>
    </CartaoQueRecolhe>
  );
}

/**
 * A decupagem da edição (#460), no mesmo cartão: todo TC do roteiro, o de fala e o de imagem, com a origem, na tabela da
 * decupagem da revisão (o número, o TC, a origem e o que é: a fala com quem fala embaixo, ou a imagem em itálico). Na
 * lateral estreita, cada TC numa linha, com a origem e a fala embaixo; longa, os grupos "Falas" e "Imagens".
 */
export function DecupagemDaEdicao({ linhas, recolhida, alternar }: { linhas: readonly (LinhaDaDecupagem | GrupoDaDecupagem)[]; recolhida: boolean; alternar: () => void }) {
  const n = linhas.filter((l) => !('grupo' in l)).length;
  return (
    <CartaoQueRecolhe
      className="decupagem-da-edicao"
      n={n}
      palavras={['TC', 'TCs']}
      rotulo="Decupagem"
      bloco
      cabeca={{ icone: 'relogio', seta: 'na-ponta', estado: `${plural(n, 'TC', 'TCs')} com a origem`, ajuda: 'Todo TC do roteiro, o de fala e o de imagem, com a origem: a do próprio TC ou o arquivo citado no texto.' }}
      recolhida={recolhida}
      alternar={alternar}
    >
      <div className="decupagem">
        <div className="rola">
          <table>
            <thead>
              <tr>
                <th />
                <th>TC</th>
                <th>Origem</th>
                <th>Fala ou imagem</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l, i) =>
                'grupo' in l ? (
                  <tr key={i} className="decupagem-grupo">
                    <th colSpan={4} scope="colgroup">
                      {l.grupo}
                    </th>
                  </tr>
                ) : (
                  <tr key={i} data-tipo={l.tipo}>
                    <td className="n">{l.n}</td>
                    <td className="tc">
                      {l.tcs.map((tc, k) => (
                        <span key={k}>{tc}</span>
                      ))}
                    </td>
                    <td className="orig">
                      {l.origem}
                      {l.origemIncerta && (
                        <i className="decupagem-incerta" title="O roteiro cita mais de um arquivo: confira">
                          {' '}
                          ?
                        </i>
                      )}
                    </td>
                    <td className="fala">
                      {l.tipo === 'imagem' ? <span className="decupagem-imagem">{l.fala}</span> : l.fala}
                      {l.quem && <small>{l.quem}</small>}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </div>
    </CartaoQueRecolhe>
  );
}

/* ---------- a Decupagem ao lado da folha (#460, a C do protótipo) ---------- */

const AJUDA_DA_DECUPAGEM = 'Todo TC do texto, de fala e de imagem, na ordem do material: em que trecho está e quantas vezes aparece. O clique leva ao trecho. Arraste um TC para a folha, ou use o "Pôr aqui", que o põe num trecho novo depois do trecho do cursor.';

/** Os trechos da folha, com o tipo (o guardado ou o palpite) e a posição de cada um. */
function trechosDaFolha(editor: Editor): TrechoDaFolha[] {
  const trechos: TrechoDaFolha[] = [];
  editor.state.doc.descendants((no, pos) => {
    if (!no.isTextblock) return true;
    trechos.push({ texto: no.textBetween(0, no.content.size, '\n', '\n').replace(/[\u2060-\u2064]/g, ''), tipo: tipoDoTrecho(no.toJSON()).tipo, onde: pos });
    return false;
  });
  return trechos;
}

/** A Decupagem lida do texto: os TCs e quantos trechos com texto a folha tem (o "de M" do "trecho N de M"). */
export interface DecupagemLida {
  de: Editor | null;
  tcs: TcDaDecupagem[];
  trechos: number;
}
const lerDo = (editor: Editor | null): DecupagemLida => {
  if (!editor) return { de: null, tcs: [], trechos: 0 };
  const t = trechosDaFolha(editor);
  return { de: editor, tcs: decupagemDoTexto(t), trechos: trechosComTexto(t) };
};

/** A Decupagem do texto de agora, lida de novo quando a digitação para (o texto que chega da sala também conta). */
export function useDecupagem(editor: Editor | null): DecupagemLida {
  const [lida, setLida] = useState(() => lerDo(editor));
  useEffect(() => {
    if (!editor) return;
    setLida((v) => (v.de === editor ? v : lerDo(editor)));
    let espera = 0;
    const mudou = ({ transaction }: { transaction: { docChanged: boolean } }) => {
      if (!transaction.docChanged) return;
      clearTimeout(espera);
      espera = window.setTimeout(() => setLida(lerDo(editor)), 200);
    };
    editor.on('transaction', mudou);
    return () => {
      clearTimeout(espera);
      editor.off('transaction', mudou);
    };
  }, [editor]);
  // o editor que acabou de chegar já vem lido: a lista nasce cheia, sem abrir uma vaga por item
  return lida.de === editor ? lida : lerDo(editor);
}

/** Põe o TC num trecho novo, logo depois do trecho do cursor, com o cursor no fim dele. */
function porNoCursor(editor: Editor, t: TcDaDecupagem) {
  const { state } = editor;
  const $p = state.selection.$from;
  const depois = $p.depth ? $p.after(1) : state.doc.content.size;
  const no = state.schema.nodes.paragraph.create(null, state.schema.text(textoDoTc(t)));
  const tr = state.tr.insert(depois, no);
  tr.setSelection(TextSelection.create(tr.doc, depois + no.nodeSize - 1)).scrollIntoView();
  editor.view.dispatch(tr);
  editor.view.focus();
}

/**
 * A lista dos TCs, a mesma ao lado da folha e na folha que sobe: a `BolinhaDeEstado` (verde, no roteiro), o TC, o que é
 * (a fala com quem fala, ou a imagem em itálico), "trecho N de M" e "2×" quando se repete; o clique leva ao trecho. O TC
 * que entra abre a vaga dele, o que sai fecha (as `Vagas`).
 * @param porAqui o "Pôr aqui" e o arrasto do TC para a folha (quem escreve)
 * @param depois roda antes de ir ao trecho (a folha que sobe fecha)
 */
export function ListaDosTcs({ editor, lida, porAqui = false, ir, depois, vazio }: { editor: Editor | null; lida: DecupagemLida; porAqui?: boolean; ir?: (onde: number) => void; depois?: () => void; vazio?: ReactNode }) {
  return (
    <ol className="decupagem-tcs">
      <Vagas itens={lida.tcs} chave={(t) => t.chave} como="li" vazio={vazio ?? null}>
        {(t) => (
          <div
            className="decupagem-tc"
            data-tc={t.tc}
            data-usado={t.vezes > 0 || undefined}
            draggable={porAqui || undefined}
            onDragStart={
              porAqui
                ? (e) => {
                    e.dataTransfer.setData('text/plain', textoDoTc(t));
                    e.dataTransfer.effectAllowed = 'copy';
                  }
                : undefined
            }
          >
            <button
              type="button"
              className="decupagem-tc-ir"
              title="Ir ao trecho"
              onClick={() => {
                depois?.();
                if (ir) ir(t.onde);
                else if (editor) irALinha(editor, t.onde);
              }}
            >
              <BolinhaDeEstado estado={t.vezes > 0 ? 'ok' : 'entrada'} />
              <code className="decupagem-tc-tempo">{t.escrito || tcCurto(t.tc)}</code>
              <span className="decupagem-tc-oque">
                {t.oque && <span className={t.tipo === 'imagem' ? 'decupagem-tc-imagem' : undefined}>{t.oque}</span>}
                {t.quem && <small>{t.quem}</small>}
                <small>trecho {t.trecho} de {lida.trechos}</small>
              </span>
              {t.vezes > 1 && (
                <span className="decupagem-tc-vezes" title={`Aparece ${t.vezes} vezes no roteiro`}>
                  {t.vezes}×
                </span>
              )}
            </button>
            {porAqui && editor && (
              <button type="button" className="botao-texto decupagem-por-aqui" title="Põe o TC num trecho novo, depois do trecho do cursor" onMouseDown={(e) => e.preventDefault()} onClick={() => porNoCursor(editor, t)}>
                Pôr aqui
              </button>
            )}
          </div>
        )}
      </Vagas>
    </ol>
  );
}

/**
 * A Decupagem abaixo de 1000 px e no celular: a `CaixaQueSobe` (com o arrasto que fecha), presa a uma moldura do tamanho
 * da tela. Abre pelo "Decupagem" do "···"; fecha no ×, no Esc, no toque fora, no arrasto da cabeça para baixo e ao tocar
 * num TC (que leva ao trecho e o realça).
 * @param controle o id do botão que abre (o "···")
 */
export function FolhaDaDecupagem({ editor, lida, aberta, fechar, controle, ir }: { editor: Editor; lida: DecupagemLida; aberta: boolean; fechar: () => void; controle: string; ir?: (onde: number) => void }) {
  const usados = lida.tcs.filter((t) => t.vezes > 0).length;
  return createPortal(
    <div className="folha-da-decupagem">
      <CaixaQueSobe aberta={aberta} fechar={fechar} controle={controle} classeDoCartao="folha-da-decupagem-cartao" fechaNoArrasto>
        <div className="folha-da-decupagem-cabeca" data-arrasta>
          <span className="folha-da-decupagem-alca" aria-hidden="true" />
          <h2>Decupagem</h2>
          <span className="folha-da-decupagem-conta">
            {lida.tcs.length} · {usados} no roteiro
          </span>
          <button type="button" className="botao-icone folha-da-decupagem-fechar" aria-label="Fechar a decupagem" title="Fechar" onClick={fechar}>
            <Icone nome="fechar" tam={16} traco={2} />
          </button>
        </div>
        <ListaDosTcs editor={editor} lida={lida} ir={ir} depois={fechar} vazio={<p className="suave pequeno decupagem-vazia">Nenhum TC no texto ainda.</p>} />
      </CaixaQueSobe>
    </div>,
    document.body,
  );
}

/** O botão em cima da Decupagem ao lado: mostra e esconde a claquete e os outros cartões da lateral. */
export function BotaoDosCartoes({ abertos, alternar }: { abertos: boolean; alternar: () => void }) {
  return (
    <button type="button" className="botao decupagem-cartoes" aria-expanded={abertos} onClick={alternar}>
      <Icone nome={abertos ? 'recolher' : 'expandir'} tam={14} traco={2} />
      {abertos ? 'Esconder a claquete e os cartões' : 'Claquete e cartões'}
    </button>
  );
}

const CHAVE_DO_DIVISOR = 'promeiro:decupagem.divisor';
/** O divisor anda entre estas frações da largura das duas colunas. */
export const DIVISOR_MIN = 0.3;
export const DIVISOR_MAX = 0.7;
/** A folha nunca fica mais estreita que isto, nem a lista. */
export const MINIMO_DA_FOLHA = 440;
export const MINIMO_DA_LISTA = 300;
const PASSO_DO_TECLADO = 0.05;

const lerDivisor = () => {
  try {
    const v = Number(localStorage.getItem(CHAVE_DO_DIVISOR));
    return v >= DIVISOR_MIN && v <= DIVISOR_MAX ? v : 0.5;
  } catch {
    return 0.5;
  }
};
const naFaixa = (f: number) => Math.min(DIVISOR_MAX, Math.max(DIVISOR_MIN, f));
/** As duas colunas na fração: os mínimos em px seguram a folha e a lista na tela estreita (o grid corta onde o mínimo manda). */
const colunasNa = (f: number) => `minmax(${MINIMO_DA_FOLHA}px, ${Math.round(f * 1000)}fr) minmax(${MINIMO_DA_LISTA}px, ${1000 - Math.round(f * 1000)}fr)`;

/**
 * O divisor entre a folha e a Decupagem: arrasta (sem animar) entre 30% e 70% da largura das duas, com a folha nunca
 * abaixo de 440 px e a lista nunca abaixo de 300 px, e anda pelas setas, pelo Home e pelo End. A posição fica neste
 * navegador, a mesma na escrita e na tela do roteiro. Mora na coluna da lista, no vão à esquerda dela; a folha é a
 * coluna de antes, e a grade (o pai da coluna) recebe `--colunas-da-decupagem`.
 */
export function DivisorDaDecupagem() {
  const eu = useRef<HTMLDivElement>(null);
  const [fracao, setFracao] = useState(lerDivisor);
  const [puxando, setPuxando] = useState(false);
  const arrasto = useRef<{ esq: number; larg: number } | null>(null);
  const coluna = () => eu.current?.parentElement ?? null;
  const colunas = (f: number) => coluna()?.parentElement?.style.setProperty('--colunas-da-decupagem', colunasNa(f));
  useLayoutEffect(() => {
    colunas(fracao);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fracao]);
  useLayoutEffect(() => {
    const grade = coluna()?.parentElement;
    return () => void grade?.style.removeProperty('--colunas-da-decupagem');
  }, []);
  /** Da esquerda da folha à direita da lista, sem o vão. */
  const medir = () => {
    const l = coluna()?.getBoundingClientRect();
    const f = coluna()?.previousElementSibling?.getBoundingClientRect();
    if (!l || !f) return null;
    const vao = l.left - f.right;
    return { esq: f.left + vao / 2, larg: l.right - f.left - vao };
  };
  const fracaoNo = (x: number) => {
    const a = arrasto.current;
    return a ? naFaixa((x - a.esq) / a.larg) : fracao;
  };
  const guardar = (f: number) => {
    setFracao(f);
    try {
      localStorage.setItem(CHAVE_DO_DIVISOR, String(f));
    } catch {
      // sem o armazenamento do navegador, a posição vale até sair da folha
    }
  };
  const porTecla: Record<string, () => number> = {
    ArrowLeft: () => fracao - PASSO_DO_TECLADO,
    ArrowRight: () => fracao + PASSO_DO_TECLADO,
    Home: () => DIVISOR_MIN,
    End: () => DIVISOR_MAX,
  };
  return (
    <div
      ref={eu}
      className={`divisor-da-decupagem${puxando ? ' puxando' : ''}`}
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="Arraste para dividir a folha e a decupagem"
      title="Arraste para dividir a folha e a decupagem"
      aria-valuemin={DIVISOR_MIN * 100}
      aria-valuemax={DIVISOR_MAX * 100}
      aria-valuenow={Math.round(fracao * 100)}
      onPointerDown={(e) => {
        const m = medir();
        if (!m) return;
        // sem isto, o navegador começa a arrastar a seleção do texto e cancela o ponteiro
        e.preventDefault();
        arrasto.current = m;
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
        guardar(f);
      }}
      onPointerCancel={() => {
        arrasto.current = null;
        setPuxando(false);
        colunas(fracao);
      }}
      onKeyDown={(e: ReactKeyboardEvent) => {
        const proxima = porTecla[e.key];
        if (!proxima) return;
        e.preventDefault();
        guardar(naFaixa(Math.round(proxima() * 100) / 100));
      }}
    />
  );
}
