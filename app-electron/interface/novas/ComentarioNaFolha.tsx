/* Peça nova: o comentário preso na folha (o pedido de 19/12), fora do texto ou numa imagem colada. Hoje o comentário
   só existe sobre um trecho do texto; este fica preso a um ponto: da folha (a margem, o alto da página) ou da imagem
   (ele anda junto com ela). Fechado, é a bolinha amarela no lugar (a mesma cor da bolinha do comentário fechado);
   aberto, o balão do comentário do app ao lado dela, com o fio (`ItemDoFio`) e a caixa de escrever
   (`CaixaDeComentario`). O pino da Dock liga o modo: o próximo clique na folha prende um comentário ali. */
import { useEffect, useRef, useState } from 'react';
import { CaixaDeComentario, ItemDoFio } from '../../../src/ui/FioDoComentario';
import { Icone } from '../../../src/ui/icones';
import { pecaNova } from '../base/pecaNova';
import type { Comentario, Quem } from '../../../src/modelo/comentarios';
import { comentar, responder } from '../../../src/dados/comentarios';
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
const trechos = (artigo: HTMLElement) => [...artigo.querySelectorAll<HTMLElement>('.texto-escrita > p')];
/** O trecho mais perto de uma altura (em pixels dentro da folha) e a distância do alto dele. */
function trechoPerto(artigo: HTMLElement, y: number): { trecho: number; dy: number } {
  const a = artigo.getBoundingClientRect();
  let melhor = { trecho: 0, dy: y, d: Infinity };
  trechos(artigo).forEach((p, i) => {
    const r = p.getBoundingClientRect();
    const topo = r.top - a.top;
    const fundo = r.bottom - a.top;
    const d = y < topo ? topo - y : y > fundo ? y - fundo : 0;
    if (d < melhor.d) melhor = { trecho: i, dy: y - topo, d };
  });
  return { trecho: melhor.trecho, dy: melhor.dy };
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
  for (const el of artigo.querySelectorAll('.texto-escrita > p, .folha-escrita-titulo')) {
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

function Pinos({ artigo, roteiro, pinos, mudar, pinando, parar, aberto, abrir, pessoas, avisar }: Props) {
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
      const a = artigo.getBoundingClientRect();
      const img = (e.target as Element).closest?.('img.imagem-roteiro');
      const i = img ? imagens(artigo).indexOf(img as HTMLImageElement) : -1;
      let onde: OndeDoPino;
      if (img && i >= 0) {
        const r = img.getBoundingClientRect();
        onde = { imagem: i, fx: (e.clientX - r.left) / r.width, fy: (e.clientY - r.top) / r.height };
      } else {
        const b = noBranco(linhasDoTexto(artigo), a.width, e.clientX - a.left, e.clientY - a.top);
        onde = { ...trechoPerto(artigo, b.y), fx: b.x / a.width };
      }
      const id = `pino-${Date.now()}`;
      mudar((ps) => [...ps, { id, onde, fio: [] }]);
      abrir(id);
      parar();
    };
    const engolir = (e: Event) => {
      if (deles(e)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    // pelo teclado (a análise de UI, 19/12): o Enter prende o comentário na margem da linha do cursor
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return parar();
      if (e.key !== 'Enter' || !artigo.contains(document.activeElement)) return;
      const sel = getSelection();
      const r = sel?.rangeCount ? sel.getRangeAt(0).getClientRects()[0] ?? sel.getRangeAt(0).getBoundingClientRect() : null;
      if (!r) return;
      e.preventDefault();
      e.stopPropagation();
      const a = artigo.getBoundingClientRect();
      const b = noBranco(linhasDoTexto(artigo), a.width, a.width - 24, r.top - a.top + r.height / 2);
      const id = `pino-${Date.now()}`;
      mudar((ps) => [...ps, { id, onde: { ...trechoPerto(artigo, b.y), fx: b.x / a.width }, fio: [] }]);
      abrir(id);
      parar();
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
                {p.fio.map((c) => (
                  <ItemDoFio key={c.id} c={c} pessoas={pessoas} />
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
    </>
  );
}

export const ComentarioNaFolha = pecaNova('ComentarioNaFolha', Pinos);
