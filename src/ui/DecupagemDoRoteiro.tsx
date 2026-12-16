import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/react';
import { blocosDaDecupagem } from '../modelo/blocosDaDecupagem';
import { medidasDoA4 } from '../modelo/folhaDoRoteiro';
import { decupagemDoTexto, tcCurto, textoDoTc, trechosComTexto, type TcDaDecupagem, type TrechoDaFolha } from '../modelo/decupagem';
import { decupagemDaEdicao, type GrupoDaDecupagem, type LinhaDaDecupagem } from '../modelo/materialDoRoteiro';
import type { NoJSON } from '../modelo/tipos';
import { tipoDoTrecho } from '../modelo/trecho';
import { CartaoQueRecolhe } from './ArtesQueRecolhem';
import { CaixaQueSobe } from './CaixaQueSobe';
import { BotaoDeCopiar } from './CaminhosDaArte';
import { Icone } from './icones';
import { BolinhaDeEstado } from './pecas';
import { plural, semMovimento } from './util';
import { SUAVE } from './cena';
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

/**
 * Os blocos de decupagem do roteiro (#228) na lateral, no cartão que recolhe (a mesma peça da lista das artes): o bloco,
 * a entrada e a saída, cada uma com o copiar. Sem nenhum, nada aparece.
 * @param versao muda quando o texto muda: os blocos se leem de novo
 */
export function BlocosDaDecupagem({ editor, versao }: { editor: Editor | null; versao: unknown }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const blocos = useMemo(() => (editor ? blocosDaDecupagem(trechosDo(editor)) : []), [editor, versao]);
  const [recolhida, setRecolhida] = useState(false);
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
 * A Decupagem ao lado da folha (#460, a C do protótipo), de 1000 px para cima, na escrita, na vista da edição e na tela
 * do roteiro: o relógio, "Decupagem", a conta dos TCs, o "?" e "N no roteiro" na cabeça; a lista ocupa a altura que sobra
 * e rola por dentro.
 * @param arrasta quem escreve arrasta o TC para a folha
 * @param origem a origem de cada TC (a vista da edição)
 */
export function CartaoDaDecupagem({ editor, lida, recolhida, alternar, arrasta, ir, origem }: { editor: Editor | null; lida: DecupagemLida; recolhida: boolean; alternar: () => void; arrasta: boolean; ir?: (onde: number) => void; origem?: OrigemDoTc }) {
  const usados = lida.tcs.filter((t) => t.vezes > 0).length;
  return (
    <CartaoQueRecolhe
      className="decupagem-ao-lado"
      n={lida.tcs.length}
      palavras={['TC', 'TCs']}
      rotulo="Decupagem"
      bloco
      cabeca={{ icone: 'relogio', seta: 'na-ponta', estado: `${usados} no roteiro`, ajuda: arrasta ? `${AJUDA_DA_DECUPAGEM} Arraste um TC para a folha para repeti-lo.` : AJUDA_DA_DECUPAGEM }}
      recolhida={recolhida}
      alternar={alternar}
    >
      <div className="decupagem-tcs-moldura">
        <ListaDosTcs editor={editor} lida={lida} arrasta={arrasta} ir={ir} origem={origem} comTrecho vazio={<p className="suave pequeno decupagem-vazia">{arrasta ? 'Os TCs do texto aparecem aqui, com o trecho de cada um.' : 'Nenhum TC no texto ainda.'}</p>} />
      </div>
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
        <TabelaDaDecupagem linhas={linhas} />
      </div>
    </CartaoQueRecolhe>
  );
}

/** A tabela da decupagem (o número, o TC, a origem e a fala ou a imagem), a mesma no cartão da edição e no fim da Folha. */
function TabelaDaDecupagem({ linhas, grupos = linhas.some((l) => 'grupo' in l) }: { linhas: readonly (LinhaDaDecupagem | GrupoDaDecupagem)[]; grupos?: boolean }) {
  return (
    <div className="rola">
      <table>
        <thead>
          <tr>
            <th />
            <th>TC</th>
            <th>Origem</th>
            <th>{grupos ? '' : 'Fala ou imagem'}</th>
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
  );
}

/** Onde cada pedaço da Decupagem do fim da Folha começa (a margem de cima) e em que linha a página corta. */
interface PlanoDasPaginas {
  cortes: number[];
  margens: number[];
}
const SEM_PLANO: PlanoDasPaginas = { cortes: [], margens: [] };
/** O respiro entre o texto e a Decupagem do fim da Folha. */
const RESPIRO_DO_FIM = 28;

/** Nas páginas A4, os pedaços da Decupagem: cabe no resto da página, fica; cabe numa página inteira, vai toda para a
    seguinte; maior, quebra entre as linhas (o título de um grupo nunca fica sozinho no pé), e cada pedaço repete a
    cabeça. As alturas são as desenhadas. */
function planoNasPaginas(lugar: HTMLElement, folha: HTMLElement, linhas: readonly (LinhaDaDecupagem | GrupoDaDecupagem)[]): PlanoDasPaginas {
  const secoes = [...lugar.querySelectorAll<HTMLElement>(':scope > .decupagem')];
  if (!folha.classList.contains('em-a4') || !secoes.length) return SEM_PLANO;
  const m = medidasDoA4(folha.offsetWidth);
  const passo = m.altura + m.respiro;
  const comeco = (k: number) => k * passo + m.margem;
  const fimDa = (k: number) => k * passo + m.altura - m.margem;
  const linhasDe = (x: HTMLElement) => [...x.querySelectorAll<HTMLElement>('tbody > tr')].map((tr) => tr.getBoundingClientRect().height);
  const alturas = secoes.flatMap(linhasDe);
  const cabeca = secoes[0].getBoundingClientRect().height - linhasDe(secoes[0]).reduce((a, b) => a + b, 0);
  const topo = folha.getBoundingClientRect().top;
  const lugarNaFolha = lugar.getBoundingClientRect().top - topo;
  let y = lugarNaFolha + RESPIRO_DO_FIM;
  let k = Math.floor(y / passo);
  if (y > fimDa(k)) y = comeco(++k);
  const total = cabeca + alturas.reduce((a, b) => a + b, 0);
  const grupo = (i: number) => !!linhas[i] && 'grupo' in linhas[i];
  const cortes: number[] = [];
  const inicios: number[] = [];
  if (y + total <= fimDa(k)) inicios.push(y);
  else if (total <= m.altura - 2 * m.margem) inicios.push(comeco(k + 1));
  else {
    const primeira = alturas[0] + (grupo(0) && alturas.length > 1 ? alturas[1] : 0);
    if (y + cabeca + primeira > fimDa(k)) y = comeco(++k);
    inicios.push(y);
    let h = cabeca;
    alturas.forEach((a, i) => {
      if (i > 0 && y + h + a > fimDa(k)) {
        const levaOTitulo = grupo(i - 1) && i - 1 > (cortes[cortes.length - 1] ?? 0);
        cortes.push(levaOTitulo ? i - 1 : i);
        y = comeco(++k);
        inicios.push(y);
        h = cabeca + (levaOTitulo ? alturas[i - 1] : 0);
      }
      h += a;
    });
  }
  let fimAnterior = lugarNaFolha;
  const margens = inicios.map((ini, j) => {
    const margem = Math.round(ini - fimAnterior);
    fimAnterior = ini + cabeca + alturas.slice(j ? cortes[j - 1] : 0, cortes[j] ?? alturas.length).reduce((a, b) => a + b, 0);
    return margem;
  });
  return { cortes, margens };
}
const mesmoPlano = (a: PlanoDasPaginas, b: PlanoDasPaginas) => a.cortes.join() === b.cortes.join() && a.margens.length === b.margens.length && a.margens.every((x, i) => Math.abs(x - b.margens[i]) <= 1);

/**
 * A Decupagem no fim da vista Folha (#460, a seção da revisão): "Para a edição · Decupagem" e a tabela de todo TC, com a
 * origem; a que vai impressa. Nas páginas A4, mora dentro delas: quebra entre as linhas e cada pedaço repete a cabeça.
 * @param versao muda quando o texto muda: a tabela se lê de novo
 */
export function DecupagemNoFimDaFolha({ editor, versao }: { editor: Editor; versao: unknown }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const linhas = useMemo(() => decupagemDaEdicao(editor.getJSON() as NoJSON), [editor, versao]);
  const lugar = useRef<HTMLDivElement>(null);
  const [plano, setPlano] = useState(SEM_PLANO);
  const [vez, setVez] = useState(0);
  // as páginas ligam, desligam e mudam de tamanho sem passar por aqui: a folha avisa
  useEffect(() => {
    const folha = lugar.current?.closest<HTMLElement>('.folha-escrita');
    if (!folha) return;
    let quadro = 0;
    const de = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => setVez((v) => v + 1));
    };
    const mo = new MutationObserver(de);
    mo.observe(folha, { attributes: true, attributeFilter: ['class'] });
    const ro = new ResizeObserver(de);
    ro.observe(folha.querySelector('.folha-escrita-corpo') ?? folha);
    return () => {
      cancelAnimationFrame(quadro);
      mo.disconnect();
      ro.disconnect();
    };
  }, []);
  useLayoutEffect(() => {
    const folha = lugar.current?.closest<HTMLElement>('.folha-escrita');
    if (!lugar.current || !folha) return;
    const novo = planoNasPaginas(lugar.current, folha, linhas);
    setPlano((p) => (mesmoPlano(p, novo) ? p : novo));
  }, [linhas, vez, plano]);
  if (!linhas.length) return null;
  const pedacos = [0, ...plano.cortes].map((de, j, l) => linhas.slice(de, l[j + 1] ?? linhas.length));
  return (
    <div className="decupagem-da-folha" ref={lugar}>
      {pedacos.map((pedaco, j) => (
        <section key={j} className={`decupagem${j ? ' continua' : ''}`} aria-label={j ? 'Decupagem (continuação)' : 'Decupagem'} style={plano.margens[j] !== undefined ? { marginTop: plano.margens[j] } : undefined}>
          <div className="decupagem-topo">
            <div>
              <div className="rotulo">{j ? 'Para a edição · continuação' : 'Para a edição'}</div>
              <h2>Decupagem</h2>
            </div>
          </div>
          <TabelaDaDecupagem linhas={pedaco} grupos={linhas.some((l) => 'grupo' in l)} />
        </section>
      ))}
    </div>
  );
}

/* ---------- a Decupagem ao lado da folha (#460, a C do protótipo) ---------- */

const AJUDA_DA_DECUPAGEM = 'Todo TC do texto, de fala e de imagem, na ordem do material: em que trecho está e quantas vezes aparece. O clique leva ao trecho.';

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

/** A origem de um TC, na vista da edição: a do próprio TC ou o arquivo citado no roteiro (incerta: o roteiro cita mais
    de um). */
export type OrigemDoTc = (t: TcDaDecupagem) => { origem: string; origemIncerta: boolean };

/**
 * A lista dos TCs, a mesma ao lado da folha e na folha que sobe: a `BolinhaDeEstado` (verde, no roteiro), o TC, o que é
 * (a fala com quem fala, ou a imagem em itálico) e "2×" quando se repete; o clique leva ao trecho. O TC que entra abre a
 * vaga dele, o que sai fecha (as `Vagas`).
 * @param arrasta o arrasto do TC para a folha (quem escreve)
 * @param comTrecho "trecho N de M" (ao lado da folha; a folha que sobe não mostra)
 * @param origem a origem embaixo do TC (a vista da edição)
 * @param depois roda antes de ir ao trecho (a folha que sobe fecha)
 */
export function ListaDosTcs({ editor, lida, arrasta = false, comTrecho = false, origem, ir, depois, vazio }: { editor: Editor | null; lida: DecupagemLida; arrasta?: boolean; comTrecho?: boolean; origem?: OrigemDoTc; ir?: (onde: number) => void; depois?: () => void; vazio?: ReactNode }) {
  return (
    <ol className="decupagem-tcs">
      <Vagas itens={lida.tcs} chave={(t) => t.chave} como="li" vazio={vazio ?? null}>
        {(t) => {
          const o = origem?.(t);
          return (
            <div
              className="decupagem-tc"
              data-tc={t.tc}
              data-usado={t.vezes > 0 || undefined}
              draggable={arrasta || undefined}
              onDragStart={
                arrasta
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
                  {o?.origem && (
                    <small className="decupagem-tc-origem">
                      {o.origem}
                      {o.origemIncerta && (
                        <i className="decupagem-incerta" title="O roteiro cita mais de um arquivo: confira">
                          {' '}
                          ?
                        </i>
                      )}
                    </small>
                  )}
                  {comTrecho && (
                    <small>
                      trecho {t.trecho} de {lida.trechos}
                    </small>
                  )}
                </span>
                {t.vezes > 1 && (
                  <span className="decupagem-tc-vezes" title={`Aparece ${t.vezes} vezes no roteiro`}>
                    {t.vezes}×
                  </span>
                )}
              </button>
            </div>
          );
        }}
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

/** Os cartões da coluna da Decupagem: tudo o que não é a Decupagem, o botão e o divisor. */
const CARTOES_DA_COLUNA = ':scope > :not(.decupagem-ao-lado, .decupagem-cartoes, .divisor-da-decupagem)';
/** O vão acima de cada cartão na coluna (o `margin-top` do decupagemAoLado.css). */
const VAO_DOS_CARTOES = '14px';

/**
 * A claquete e os outros cartões atrás do botão, na coluna da Decupagem: abertos ou não; `classe` vai na coluna. A vaga
 * de cada cartão abre e fecha na altura (no `--medio`, na curva `--suave`), e a Decupagem desce e sobe junto, sem saltar;
 * enquanto isso, a coluna leva `mexendo-os-cartoes` (o conteúdo fica dentro da vaga). O CSS esmaece os cartões e tira
 * do fluxo no fim; a altura anima aqui, porque o navegador não anima o `height: auto` de um item de flex.
 */
export function useCartoesDaColuna(coluna: RefObject<HTMLElement | null>) {
  const [abertos, setAbertos] = useState(false);
  const [mexendo, setMexendo] = useState(false);
  const espera = useRef(0);
  /** As alturas dos cartões abertos, medidas antes de fechar (fechados, o CSS já os tira da conta). */
  const antes = useRef<Map<Element, number> | null>(null);
  useEffect(() => () => clearTimeout(espera.current), []);
  useLayoutEffect(() => {
    const el = coluna.current;
    const alturas = antes.current;
    antes.current = null;
    if (!el || !alturas || semMovimento()) return;
    const duracao = parseFloat(getComputedStyle(el).getPropertyValue('--medio')) * 1000 || 200;
    for (const c of el.querySelectorAll<HTMLElement>(CARTOES_DA_COLUNA)) {
      for (const a of c.getAnimations()) if (a.id === 'vaga-dos-cartoes') a.cancel();
      const cheio = { height: `${abertos ? c.offsetHeight : (alturas.get(c) ?? 0)}px`, marginTop: VAO_DOS_CARTOES };
      const vazio = { height: '0px', marginTop: '0px' };
      // fechando, a vaga fica fechada até o CSS tirar o cartão do fluxo
      const a = c.animate(abertos ? [vazio, cheio] : [cheio, vazio], { duration: duracao, easing: SUAVE, fill: abertos ? 'none' : 'forwards' });
      a.id = 'vaga-dos-cartoes';
    }
  }, [abertos, coluna]);
  const alternar = () => {
    const el = coluna.current;
    antes.current = new Map(el ? [...el.querySelectorAll<HTMLElement>(CARTOES_DA_COLUNA)].map((c) => [c, c.offsetHeight] as const) : []);
    setAbertos((v) => !v);
    setMexendo(true);
    clearTimeout(espera.current);
    espera.current = window.setTimeout(() => setMexendo(false), parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--medio')) * 1000 + 60 || 260);
  };
  return { abertos, alternar, classe: `${abertos ? ' com-cartoes' : ''}${mexendo ? ' mexendo-os-cartoes' : ''}` };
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
  /** Da esquerda da folha à direita da lista, sem o vão (com os cartões abertos, a coluna leva os vãos no recuo). */
  const medir = () => {
    const c = coluna();
    const f = c?.previousElementSibling?.getBoundingClientRect();
    if (!c || !f) return null;
    const r = c.getBoundingClientRect();
    const cs = getComputedStyle(c);
    const l = { left: r.left + parseFloat(cs.paddingLeft), right: r.right - parseFloat(cs.paddingRight) };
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
