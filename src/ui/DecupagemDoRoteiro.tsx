import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/react';
import type { Node as NoPM } from '@tiptap/pm/model';
import { blocosDaDecupagem } from '../modelo/blocosDaDecupagem';
import { estadoDaDecupagem } from '../modelo/estadoDasListas';
import { medidasDoA4 } from '../modelo/folhaDoRoteiro';
import { decupagemDoTexto, textoDoTc, trechosComTexto, type TcDaDecupagem, type TrechoDaFolha } from '../modelo/decupagem';
import { decupagemDaEdicao, type GrupoDaDecupagem, type LinhaDaDecupagem } from '../modelo/materialDoRoteiro';
import type { NoJSON } from '../modelo/tipos';
import { tipoDoTrecho } from '../modelo/trecho';
import { CartaoQueRecolhe } from './ArtesQueRecolhem';
import { CaixaQueSobe } from './CaixaQueSobe';
import { BotaoDeCopiar } from './CaminhosDaArte';
import { Icone } from './icones';
import { irAoTrecho, trechosComPosicao } from './irAoTrecho';
import { BolinhaDeEstado } from './pecas';
import { plural } from './util';
import { Vagas } from './vagas';
import './decupagemNaLateral.css';

/** O caminho no meio do texto quebra depois das barras, e não no meio do nome do arquivo ("CAM_A_014" inteiro, Jean). */
const quebraNasBarras = (texto: string): ReactNode => texto.split(/(?<=[\\/])(?=\S)/).map((p, i) => (i ? [<wbr key={i} />, p] : p));

/* Os blocos de decupagem do roteiro (#228), na lateral da tela do roteiro (#248: a mesma na revisão e na leitura, à
   direita): o bloco, a entrada e a saída (cada uma com o copiar) e a observação; o clique no bloco leva à linha dele na
   folha. Sem nenhum, nada aparece. */

/** O texto de um trecho (a quebra de linha dentro dele vira "\n"). */
const textoDoNo = (no: NoPM) => no.textBetween(0, no.content.size, '\n', '\n');

/**
 * Os blocos de decupagem do roteiro (#228) na lateral, no cartão que recolhe (a mesma peça da lista das artes): o bloco,
 * a entrada e a saída, cada uma com o copiar. Sem nenhum, nada aparece.
 * @param versao muda quando o texto muda: os blocos se leem de novo
 */
export function BlocosDaDecupagem({ editor, versao }: { editor: Editor | null; versao: unknown }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const blocos = useMemo(() => (editor ? blocosDaDecupagem(trechosComPosicao(editor.state.doc).map(({ no, onde }) => ({ texto: textoDoNo(no), onde }))) : []), [editor, versao]);
  const [recolhida, setRecolhida] = useState(false);
  if (!editor || !blocos.length) return null;
  return (
    <CartaoQueRecolhe n={blocos.length} palavras={['bloco', 'blocos']} rotulo="Blocos de decupagem" className="blocos-da-decupagem" bloco recolhida={recolhida} alternar={() => setRecolhida((r) => !r)}>
      <ol className="bdd-lista">
        {blocos.map((b, i) => (
          <li key={`${b.onde}-${i}`} className="bdd-item" style={{ '--ordem': Math.min(i, 10) } as React.CSSProperties}>
            <button type="button" className="bdd-ir" onClick={() => irAoTrecho(editor, b.onde)}>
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
 * A Decupagem no cartão da lateral (#460), de 1000 px para cima, na escrita e na vista da edição: o ícone da
 * decupagem, "Decupagem", a conta dos TCs, o "?" e "N no roteiro" na cabeça; a lista cresce com os TCs, e quem rola é a lateral.
 * @param arrasta quem escreve arrasta o TC para a folha
 * @param origem a origem de cada TC (a vista da edição)
 */
export function CartaoDaDecupagem({ editor, lida, recolhida, alternar, arrasta, ir, origem }: { editor: Editor | null; lida: DecupagemLida; recolhida: boolean; alternar: () => void; arrasta: boolean; ir?: (onde: number) => void; origem?: OrigemDoTc }) {
  return (
    <CartaoQueRecolhe
      className="decupagem-na-lateral"
      n={lida.tcs.length}
      palavras={['TC', 'TCs']}
      rotulo="Decupagem"
      bloco
      cabeca={{ icone: 'decupagem', seta: 'na-ponta', estado: estadoDaDecupagem(lida.tcs), ajuda: arrasta ? `${AJUDA_DA_DECUPAGEM} Arraste um TC para a folha para repeti-lo.` : AJUDA_DA_DECUPAGEM }}
      recolhida={recolhida}
      alternar={alternar}
    >
      <ListaDosTcs editor={editor} lida={lida} arrasta={arrasta} ir={ir} origem={origem} comTrecho vazio={<p className="suave pequeno decupagem-vazia">{arrasta ? 'Os TCs do texto aparecem aqui, com o trecho de cada um.' : 'Nenhum TC no texto ainda.'}</p>} />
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
      cabeca={{ icone: 'decupagem', seta: 'na-ponta', estado: `${plural(n, 'TC', 'TCs')} com a origem`, ajuda: 'Todo TC do roteiro, o de fala e o de imagem, com a origem: a do próprio TC ou o arquivo citado no texto.' }}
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
export function DecupagemNoFimDaFolha({ editor, versao, origens }: { editor: Editor; versao: unknown; /** a origem escolhida para o TC que perdeu o arquivo (19/12/2026) */ origens?: Readonly<Record<string, string>> }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const linhas = useMemo(() => decupagemDaEdicao(editor.getJSON() as NoJSON, undefined, origens), [editor, versao, origens]);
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

/* ---------- a lista dos TCs (#460): no cartão da lateral e na folha que sobe ---------- */

const AJUDA_DA_DECUPAGEM = 'Todo timecode (TC) do texto, de fala e de imagem, na ordem do material: em que trecho está e quantas vezes aparece. O clique leva ao trecho.';

/** Os trechos da folha, com o tipo (o guardado ou o palpite) e a posição de cada um. */
function trechosDaFolha(editor: Editor): TrechoDaFolha[] {
  return trechosComPosicao(editor.state.doc).map(({ no, onde }) => ({ texto: textoDoNo(no).replace(/[\u2060-\u2064]/g, ''), tipo: tipoDoTrecho(no.toJSON()).tipo, onde }));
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
 * A lista dos TCs, a mesma no cartão da lateral e na folha que sobe: a `BolinhaDeEstado` (verde, no roteiro), o TC, o que é
 * (a fala com quem fala, ou a imagem em itálico) e "2×" quando se repete; o clique leva ao trecho. O TC que entra abre a
 * vaga dele, o que sai fecha (as `Vagas`).
 * @param arrasta o arrasto do TC para a folha (quem escreve)
 * @param comTrecho "N de M", a conta dos itens da lista (no cartão da lateral; a folha que sobe não mostra)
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
                  else if (editor) irAoTrecho(editor, t.onde);
                }}
              >
                <BolinhaDeEstado estado={t.vezes > 0 ? 'ok' : 'entrada'} />
                {/* P39 (teste de uso, 20/12/2026): sempre o TC inteiro, com a saída quando o texto dá ("entrada – saída") */}
                <code className="decupagem-tc-tempo" title={t.escrito ? `Escrito "${t.escrito}" no texto` : undefined}>
                  {t.saida ? `${t.tc} – ${t.saida}` : t.tc}
                </code>
                <span className="decupagem-tc-oque">
                  {t.oque && <span className={t.tipo === 'imagem' ? 'decupagem-tc-imagem' : undefined}>{quebraNasBarras(t.oque)}</span>}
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
                  {/* P39: a conta é a dos itens desta lista (antes, "trecho 3 de 7" contava as linhas da folha) */}
                  {comTrecho && lida.tcs.length > 1 && (
                    <small>
                      {lida.tcs.indexOf(t) + 1} de {lida.tcs.length}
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
