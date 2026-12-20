/* Peça nova: o comentário preso na folha (o pedido de 19/12), fora do texto ou numa imagem colada. Hoje o comentário
   só existe sobre um trecho do texto; este fica preso a um ponto: da folha (a margem, o alto da página) ou da imagem
   (ele anda junto com ela). Fechado, é a bolinha amarela no lugar (a mesma cor da bolinha do comentário fechado);
   aberto, o balão do comentário do app ao lado dela, com o fio (`ItemDoFio`) e a caixa de escrever
   (`CaixaDeComentario`). O pino da Dock liga o modo: o próximo clique na folha prende um comentário ali. */
import { useEffect, useRef, useState } from 'react';
import { CaixinhaDoDesfazer, type Desfazivel } from '../desfazer';
import { CaixaDeComentario, MensagemDoFio } from '../FioDoComentario';
import { Icone } from '../icones';
import { pecaNova } from './pecaNova';
import type { Comentario, Quem } from '../../modelo/comentarios';
import { apagarMensagem, comentar, editarMensagem, responder } from '../../dados/comentarios';
import { ondeOCliqueCai } from '../../modelo/cliqueNoVazio';
import { caixaDoTexto } from '../cliqueNoVazio';
import './dockDoEditor.css';

/** Onde o pino fica: num ponto da imagem (a fração da largura e da altura dela) ou preso ao trecho mais perto (o
    trecho, os pixels abaixo do alto dele e a fração da largura da folha), para andar junto com o texto, como os
    comentários do texto (a análise de UI, 19/12). */
export type OndeDoPino = { imagem: number; fx: number; fy: number } | { trecho: number; dy: number; fx: number };
export interface PinoNaFolha {
  id: string;
  onde: OndeDoPino;
  fio: Comentario[];
}

interface Props {
  artigo: HTMLElement;
  /** o roteiro aberto: o comentário vai para o servidor, preso pelo pino (a âncora sem trecho) */
  roteiro: string;
  pinos: PinoNaFolha[];
  mudar: (f: (pinos: PinoNaFolha[]) => PinoNaFolha[]) => void;
  pinando: boolean;
  parar: () => void;
  aberto: string | null;
  abrir: (id: string | null) => void;
  eu?: Quem;
  pessoas: Quem[];
  avisar: (t: string) => void;
}

const imagens = (artigo: HTMLElement) => [...artigo.querySelectorAll<HTMLImageElement>('img.imagem-roteiro')];
/** Os trechos na ordem do texto, também o de dentro de uma célula (#610: o `> p` não achava o trecho nas Colunas). */
const trechos = (artigo: HTMLElement) => [...artigo.querySelectorAll<HTMLElement>('.texto-escrita p')];
type EditorDaFolha = { state: { selection: { from: number } }; view: { posAtCoords: (c: { left: number; top: number }) => { pos: number; inside: number } | null; posAtDOM: (n: Node, o: number) => number } };
const editorDe = (artigo: HTMLElement) => (artigo.querySelector('.ProseMirror') as (Element & { editor?: EditorDaFolha }) | null)?.editor ?? null;
/** P20: a posição no texto do trecho clicado; no branco, a do trecho em que o clique cai, pela mesma regra do clique no
    vazio da folha (`ondeOCliqueCai`: a coluna do clique, o trecho de cima, o fim do texto). Null: a folha ainda não tem
    editor. */
function posDoTrechoPerto(artigo: HTMLElement, x: number, y: number): number | null {
  const ed = editorDe(artigo);
  if (!ed) return null;
  if (document.elementFromPoint(x, y)?.closest?.('.ProseMirror p')) {
    const p = ed.view.posAtCoords({ left: x, top: y });
    if (p) return p.pos;
  }
  const lista = [...artigo.querySelectorAll<HTMLElement>('.ProseMirror p')].filter((p) => p.getBoundingClientRect().height);
  const onde = ondeOCliqueCai(x, y, lista.map(caixaDoTexto));
  if (!onde) return null;
  const el = 'linhaNova' in onde ? lista[lista.length - 1] : lista[onde.trecho];
  if (!('linhaNova' in onde) && !('fim' in onde)) {
    const p = ed.view.posAtCoords({ left: onde.x, top: onde.y });
    if (p) return p.pos;
  }
  return ed.view.posAtDOM(el, 'x' in onde ? 0 : el.childNodes.length);
}

/** As linhas de texto da folha, em pixels dentro dela (o pino solto nunca fica em cima delas). */
function linhasDoTexto(artigo: HTMLElement): DOMRect[] {
  const a = artigo.getBoundingClientRect();
  const linhas: DOMRect[] = [];
  const r = document.createRange();
  // o botão de expandir, no canto da folha, também é lugar ocupado (19/12: um pino ficou em cima dele)
  for (const el of artigo.querySelectorAll('.pr-expandir')) {
    const c = el.getBoundingClientRect();
    if (c.width) linhas.push(new DOMRect(c.left - a.left - 4, c.top - a.top - 4, c.width + 8, c.height + 8));
  }
  for (const el of artigo.querySelectorAll('.texto-escrita p, .folha-escrita-titulo')) {
    if (el instanceof HTMLTextAreaElement) {
      const c = el.getBoundingClientRect();
      if (el.value) linhas.push(new DOMRect(c.left - a.left, c.top - a.top, Math.min(c.width, el.value.length * 11 + 16), c.height));
      continue;
    }
    r.selectNodeContents(el);
    for (const l of r.getClientRects()) if (l.width > 0 && l.height > 0) linhas.push(new DOMRect(l.left - a.left, l.top - a.top, l.width, l.height));
  }
  return linhas;
}
const RAIO = 12;
const cobre = (l: DOMRect, x: number, y: number) => x + RAIO > l.left && x - RAIO < l.right && y + RAIO > l.top && y - RAIO < l.bottom;
/** O pino solto vai para o branco da folha (19/12, pedido do usuário): em cima de uma linha, ele passa para o fim dela;
    sem lugar ao lado, para o começo; sem lugar nenhum na linha, para o vão de baixo. */
function noBranco(linhas: DOMRect[], largura: number, x: number, y: number) {
  for (let i = 0; i < 4; i++) {
    const l = linhas.find((t) => cobre(t, x, y));
    if (!l) return { x, y };
    if (l.right + RAIO + 6 <= largura - 8) x = l.right + RAIO + 6;
    else if (l.left - RAIO - 6 >= 8) x = l.left - RAIO - 6;
    else y = l.bottom + RAIO + 2;
  }
  return { x, y };
}

/** O ponto do pino, em pixels dentro da folha (null: a imagem dele saiu do texto). */
function pontoDe(artigo: HTMLElement, p: PinoNaFolha, linhas: DOMRect[]): { x: number; y: number } | null {
  const a = artigo.getBoundingClientRect();
  if ('imagem' in p.onde) {
    const img = imagens(artigo)[p.onde.imagem];
    if (!img) return null;
    const r = img.getBoundingClientRect();
    return { x: r.left - a.left + p.onde.fx * r.width, y: r.top - a.top + p.onde.fy * r.height };
  }
  const t = trechos(artigo)[p.onde.trecho] ?? trechos(artigo).at(-1);
  const topo = t ? t.getBoundingClientRect().top - a.top : 0;
  return noBranco(linhas, a.width, p.onde.fx * a.width, topo + p.onde.dy);
}

function Pinos({ artigo, roteiro, pinos, mudar, pinando, parar, aberto, abrir, eu, pessoas, avisar }: Props) {
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  // o lugar de cada pino, medido a cada quadro: a folha muda de largura (as listas, a Dock) e a imagem anda
  const [pontos, setPontos] = useState<Record<string, { x: number; y: number; n: number } | null>>({});
  const vivos = useRef(pinos);
  vivos.current = pinos;
  useEffect(() => {
    let quadro = 0;
    const medir = () => {
      // todo comentário é numerado: os do texto, na ordem do texto (o número que o app põe no trecho), e os presos na
      // folha depois deles, na ordem em que nasceram (a análise de UI, 19/12: o número não muda quando o pino anda)
      const doTexto = Math.max(0, ...[...artigo.querySelectorAll('.texto-escrita [data-numero]')].map((e) => Number(e.getAttribute('data-numero')) || 0));
      const linhas = linhasDoTexto(artigo);
      const lugares = vivos.current.map((p, i) => ({ id: p.id, o: pontoDe(artigo, p, linhas), n: doTexto + i + 1 }));
      const ordem = lugares.filter((l) => l.o).sort((a, b) => a.o!.y - b.o!.y || a.o!.x - b.o!.x);
      // dois pinos no mesmo ponto não ficam um em cima do outro: o de baixo desce até ter lugar
      for (let i = 1; i < ordem.length; i++)
        for (let j = 0; j < i; j++) {
          const a = ordem[j].o!;
          const b = ordem[i].o!;
          if (Math.abs(a.x - b.x) < RAIO * 2 && Math.abs(a.y - b.y) < RAIO * 2) ordem[i].o = { x: b.x, y: a.y + RAIO * 2 + 2 };
        }
      const novos: Record<string, { x: number; y: number; n: number } | null> = {};
      for (const l of lugares) novos[l.id] = l.o ? { ...l.o, n: l.n } : null;
      setPontos((a) => (JSON.stringify(a) === JSON.stringify(novos) ? a : novos));
    };
    // mede só quando algo muda (a análise de UI, 19/12): o texto, a largura da folha, as imagens que carregam
    const depois = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(medir);
    };
    medir();
    const texto = new MutationObserver(depois);
    texto.observe(artigo, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'data-tipo', 'data-numero'] });
    const tamanho = typeof ResizeObserver === 'function' ? new ResizeObserver(depois) : null;
    tamanho?.observe(artigo);
    for (const img of imagens(artigo)) tamanho?.observe(img);
    artigo.addEventListener('load', depois, true);
    addEventListener('resize', depois);
    return () => {
      cancelAnimationFrame(quadro);
      texto.disconnect();
      tamanho?.disconnect();
      artigo.removeEventListener('load', depois, true);
      removeEventListener('resize', depois);
    };
  }, [artigo, pinos]);

  // com o pino ligado, o clique na folha prende o comentário ali (e não põe o cursor no texto); o Esc desliga
  useEffect(() => {
    if (!pinando) return;
    artigo.dataset.prPinando = '';
    const deles = (e: Event) => !(e.target as Element).closest?.('[data-pr-pino-ui]');
    const prender = (e: PointerEvent) => {
      if (!deles(e)) return;
      e.preventDefault();
      e.stopPropagation();
      // P21 (teste de uso, 19/12/2026): o modo desliga aqui, mas o resto deste clique (o mousedown, o mouseup e o click)
      // ainda chega depois; ele também é engolido, para não abrir a imagem grande nem tirar o cursor da caixa
      const resto = (x: Event) => {
        x.preventDefault();
        x.stopPropagation();
        if (x.type === 'click') largar();
      };
      const largar = () => {
        for (const t of ['mousedown', 'mouseup', 'click'] as const) artigo.removeEventListener(t, resto, true);
      };
      for (const t of ['mousedown', 'mouseup', 'click'] as const) artigo.addEventListener(t, resto, true);
      setTimeout(largar, 800);
      const img = (e.target as Element).closest?.('img.imagem-roteiro');
      const i = img ? imagens(artigo).indexOf(img as HTMLImageElement) : -1;
      if (img && i >= 0) {
        // P21 (teste de uso, 19/12/2026): na imagem, o clique só prende o pino; a imagem grande não abre
        const r = img.getBoundingClientRect();
        const id = `pino-${Date.now()}`;
        mudar((ps) => [...ps, { id, onde: { imagem: i, fx: (e.clientX - r.left) / r.width, fy: (e.clientY - r.top) / r.height }, fio: [] }]);
        abrir(id);
        parar();
        return;
      }
      // P20: em cima de um trecho (ou no branco perto dele), o comentário é do trecho inteiro, preso ao texto dele
      const pos = posDoTrechoPerto(artigo, e.clientX, e.clientY);
      parar();
      if (pos !== null) dispatchEvent(new CustomEvent('pr-comentar-trecho', { detail: { pos } }));
    };
    const engolir = (e: Event) => {
      if (deles(e)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    // pelo teclado (a análise de UI, 19/12): o Enter comenta o trecho do cursor (P20)
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return parar();
      if (e.key !== 'Enter' || !artigo.contains(document.activeElement)) return;
      const ed = editorDe(artigo);
      if (!ed) return;
      e.preventDefault();
      e.stopPropagation();
      parar();
      dispatchEvent(new CustomEvent('pr-comentar-trecho', { detail: { pos: ed.state.selection.from } }));
    };
    artigo.addEventListener('pointerdown', prender, true);
    artigo.addEventListener('mousedown', engolir, true);
    artigo.addEventListener('click', engolir, true);
    document.addEventListener('keydown', esc, true);
    return () => {
      delete artigo.dataset.prPinando;
      artigo.removeEventListener('pointerdown', prender, true);
      artigo.removeEventListener('mousedown', engolir, true);
      artigo.removeEventListener('click', engolir, true);
      document.removeEventListener('keydown', esc, true);
    };
  }, [pinando, artigo, mudar, abrir, parar]);

  const fecharRef = useRef<() => void>(() => {});
  // P23 (teste de uso, 19/12/2026): trocar de workspace fecha o balão do pino aberto
  useEffect(() => {
    let antes = document.documentElement.dataset.prWorkspace;
    const o = new MutationObserver(() => {
      const agora = document.documentElement.dataset.prWorkspace;
      if (agora !== antes) fecharRef.current();
      antes = agora;
    });
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-pr-workspace'] });
    return () => o.disconnect();
  }, []);
  // o Esc fecha o balão do pino aberto, como o × diz (fora da caixa de escrever, que trata o Esc dela)
  useEffect(() => {
    if (!aberto || pinando || !pinos.some((p) => p.id === aberto)) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('[role="menu"], [role="listbox"], [role="dialog"]')) return;
      fecharRef.current();
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, [aberto, pinando, pinos]);

  const largura = artigo.getBoundingClientRect().width;
  // no app, o comentário vai para o servidor: o primeiro com o pino (a âncora sem trecho), os outros como resposta.
  // O pino novo ganha o id do comentário que o servidor criou
  const escrever = (p: PinoNaFolha) => async (texto: string) => {
    try {
      if (!p.fio.length) {
        const c: Comentario = await comentar(roteiro, texto, { trecho: '', antes: '', depois: '', pos: 0, pino: p.onde });
        mudar((ps) => ps.map((x) => (x.id === p.id ? { ...x, id: c.id, fio: [c] } : x)));
        if (aberto === p.id) abrir(c.id);
      } else {
        const c: Comentario = await responder(roteiro, p.fio[0].id, texto);
        mudar((ps) => ps.map((x) => (x.id === p.id ? { ...x, fio: [...x.fio, c] } : x)));
      }
    } catch (e) {
      avisar(e instanceof Error && e.message ? e.message : 'Não consegui guardar o comentário.');
      throw e;
    }
  };
  const fechar = (p: PinoNaFolha) => {
    // o pino sem nada escrito some ao fechar
    if (!p.fio.length) mudar((ps) => ps.filter((x) => x.id !== p.id));
    abrir(null);
  };
  // o apagar pelo pino tem o desfazer, como o dos comentários do texto (#610)
  const apagarDoPino = (p: PinoNaFolha, c: Comentario) =>
    void apagarMensagem(roteiro, c.id).then(
      () => {
        // o fio sem mensagem nenhuma sai com o pino; o comentário de cima com respostas fica sem o texto
        mudar((ps) => ps.flatMap((x) => (x.id !== p.id ? [x] : c.id === x.fio[0]?.id && x.fio.length === 1 ? [] : [{ ...x, fio: x.fio.flatMap((m) => (m.id !== c.id ? [m] : m === x.fio[0] ? [{ ...m, texto: '', apagado: true }] : [])) }])));
        setCaixinha({
          id: Date.now(),
          texto: 'Mensagem apagada.',
          desfazer: () => {
            setCaixinha((x) => x && { ...x, ocupado: true });
            apagarMensagem(roteiro, c.id, true).then(
              () => {
                mudar((ps) => (ps.some((x) => x.id === p.id) ? ps.map((x) => (x.id === p.id ? p : x)) : [...ps, p]));
                setCaixinha(null);
              },
              (e: Error) => {
                setCaixinha((x) => x && { ...x, ocupado: false });
                avisar(e.message || 'Não consegui desfazer.');
              },
            );
          },
          fechar: () => setCaixinha(null),
        });
      },
      (e: Error) => avisar(e.message || 'Não consegui apagar a mensagem.'),
    );
  fecharRef.current = () => {
    const p = pinos.find((x) => x.id === aberto);
    if (p) fechar(p);
  };

  return (
    <>
      {pinos.map((p) => {
        const o = pontos[p.id];
        if (!o) return null;
        const naImagem = 'imagem' in p.onde;
        // o balão vai à direita do pino; sem lugar, à esquerda; sem lugar dos dois lados (o celular), embaixo dele,
        // dentro da folha (19/12: no celular ele saía cortado pela borda)
        const LARGO = Math.min(280, largura - 16);
        const lado = o.x + 18 + LARGO <= largura ? 'direita' : o.x - 18 - LARGO >= 0 ? 'esquerda' : 'embaixo';
        const esquerda = lado === 'direita' ? o.x + 18 : lado === 'esquerda' ? o.x - 18 - LARGO : Math.max(8, Math.min(o.x - LARGO / 2, largura - LARGO - 8));
        const topo = lado === 'embaixo' ? o.y + 18 : o.y - 14;
        return (
          <div key={p.id} data-pr-pino-ui="">
            <button
              type="button"
              className="pr-pino"
              data-aberto={aberto === p.id || undefined}
              style={{ left: o.x, top: o.y }}
              aria-label={`Comentário ${o.n}, ${naImagem ? 'na imagem' : 'na folha'}${p.fio.length ? `, ${p.fio.length} ${p.fio.length === 1 ? 'mensagem' : 'mensagens'}` : ''}`}
              title={p.fio[0] ? `${p.fio[0].autor.nome}: ${p.fio[0].texto}` : 'Comentário novo'}
              onClick={() => abrir(aberto === p.id ? null : p.id)}
            >
              {o.n}
            </button>
            {aberto === p.id && (
              <article className="balao-comentario ativo pr-balao-na-folha" data-lado={lado} style={{ left: esquerda, top: topo, width: LARGO }} aria-label={`Comentário ${o.n}, preso na folha`}>
                <p className="balao-trecho">{naImagem ? 'Na imagem colada' : 'Na folha, fora do texto'}</p>
                <button type="button" className="botao-icone pequeno pr-balao-fechar" aria-label="Fechar o comentário" title="Fechar (Esc)" onClick={() => fechar(p)}>
                  <Icone nome="fechar" tam={14} traco={2} />
                </button>
                {/* P7 (teste de uso, 19/12/2026): a mensagem da pessoa se corrige e se apaga aqui também */}
                {p.fio.map((c) => (
                  <MensagemDoFio
                    key={c.id}
                    c={c}
                    pessoas={pessoas}
                    eu={eu?.email}
                    editar={async (t) => {
                      const novo = await editarMensagem(roteiro, c.id, t);
                      mudar((ps) => ps.map((x) => (x.id === p.id ? { ...x, fio: x.fio.map((m) => (m.id === c.id ? { ...m, ...novo } : m)) } : x)));
                    }}
                    apagar={() => apagarDoPino(p, c)}
                    avisar={avisar}
                  />
                ))}
                <CaixaDeComentario
                  pessoas={pessoas}
                  rotulo={p.fio.length ? 'Responder' : 'Comentar'}
                  dica={p.fio.length ? 'Responda… use @ para chamar alguém' : 'Comente… use @ para chamar alguém'}
                  foco={!p.fio.length}
                  enviar={escrever(p)}
                  cancelar={() => fechar(p)}
                  avisar={avisar}
                />
              </article>
            )}
          </div>
        );
      })}
      <CaixinhaDoDesfazer caixinha={caixinha} />
    </>
  );
}

export const ComentarioNaFolha = pecaNova('ComentarioNaFolha', Pinos);
