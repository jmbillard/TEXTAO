import { useEffect, type RefObject } from 'react';
import { linhaDeBase, noPixel } from '../modelo/gradeDosPontos';
import './pontosDaFolha.css';

/* Os pontos da folha (#460, `pontosDaFolha.css`) presos à grade do texto: mede a fase da grade (o começo do texto e o
   alto da primeira linha: cada linha fica no meio entre duas fileiras, 19/12/2026) e põe em --pontos-x0 e --pontos-y0
   na folha, ou em cada página A4. Mede de novo
   quando o texto, o tipo de um trecho, a visão ou a largura mudam e quando uma animação da folha termina, um quadro
   depois. A linha de imagem e a de trilha (serifa itálica) e a locação têm a linha de base noutra altura: o acerto
   (--acerto-da-serifa, --acerto-da-locacao) as leva até a fileira. */

/** Os trechos da folha de escrita ou do texto da revisão. */
const TRECHOS = ':is(.texto-escrita, .ProseMirror.texto) > p';
/** As letras de outra família têm a linha de base noutra altura: a linha de imagem e a de trilha (serifa itálica) e a
    locação (versalete pequeno). Cada uma ganha o acerto que a leva até a fileira dos pontos. */
type Familia = 'serifa' | 'locacao';
const familiaDe = (p: HTMLElement): Familia | null => {
  const tipo = p.dataset.tipo;
  if (tipo === 'edicao' || tipo === 'trilha') return 'serifa';
  if (tipo === 'locacao') return 'locacao';
  return null;
};

let regua: CanvasRenderingContext2D | null = null;
/** A linha de base da primeira linha do trecho, na tela, o começo do texto dele e o alto da primeira linha. */
function baseDe(p: HTMLElement): { x: number; y: number; topo: number } {
  const s = getComputedStyle(p);
  regua ??= document.createElement('canvas').getContext('2d');
  let base = parseFloat(s.lineHeight) * 0.75;
  if (regua) {
    regua.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const m = regua.measureText('Hg');
    base = linhaDeBase({ entrelinha: parseFloat(s.lineHeight), subida: m.fontBoundingBoxAscent, descida: m.fontBoundingBoxDescent });
  }
  const r = p.getBoundingClientRect();
  const topo = r.top + parseFloat(s.paddingTop) + parseFloat(s.borderTopWidth);
  return { x: r.left + parseFloat(s.paddingLeft), y: topo + base, topo };
}

function escrever(el: HTMLElement, prop: string, valor: number) {
  const v = `${noPixel(valor, devicePixelRatio || 1)}px`;
  if (el.style.getPropertyValue(prop) !== v) el.style.setProperty(prop, v);
}

function medir(folha: HTMLElement) {
  const todos = [...folha.querySelectorAll<HTMLElement>(TRECHOS)].filter((p) => p.offsetHeight > 0);
  // a fase sai dos trechos de letra comum do vídeo (nas colunas, a primeira coluna); sem eles, dos do áudio
  const comuns = todos.filter((p) => !familiaDe(p));
  const trechos = comuns.some((p) => p.dataset.coluna !== 'audio') ? comuns.filter((p) => p.dataset.coluna !== 'audio') : comuns.length ? comuns : todos;
  if (!trechos.length) return;
  if (!familiaDe(trechos[0])) {
    // a base de cada um dentro da própria caixa: não depende do acerto já aplicado (que move a caixa inteira)
    const dentro = (p: HTMLElement) => baseDe(p).y - p.getBoundingClientRect().top - parseFloat(getComputedStyle(p).paddingTop);
    for (const familia of ['serifa', 'locacao'] as const) {
      const outra = todos.find((p) => familiaDe(p) === familia);
      if (outra) escrever(folha, `--acerto-da-${familia}`, dentro(trechos[0]) - dentro(outra));
    }
  }
  // 19/12/2026 (pedido do usuário): a fileira de pontos fica no alto e no pé de cada linha, e a linha no meio entre
  // duas fileiras (é nos pontos que caem as divisões); a fase é o alto da primeira linha, e a linha de base fica em
  // --pontos-base, a distância do alto até ela
  const por = (el: HTMLElement, b: { x: number; y: number; topo: number }) => {
    const r = el.getBoundingClientRect();
    escrever(el, '--pontos-x0', b.x - r.left);
    escrever(el, '--pontos-y0', b.topo - r.top);
    escrever(el, '--pontos-base', b.y - b.topo);
  };
  const paginas = [...folha.querySelectorAll<HTMLElement>('.folhas-a4-fundo .folha-a4')];
  if (!paginas.length) return por(folha, baseDe(trechos[0]));
  // cada página com a fase do primeiro trecho que começa nela
  const topos = trechos.map((p) => p.getBoundingClientRect().top);
  for (const pg of paginas) {
    const r = pg.getBoundingClientRect();
    const k = topos.findIndex((t) => t >= r.top - 1 && t < r.bottom);
    por(pg, baseDe(trechos[Math.max(0, k)]));
  }
}

/** A mudança que pode mexer na grade: um trecho que entra, sai ou troca de tipo, uma página, a visão. O que muda dentro
    de um trecho não conta: as decorações refazem os pedaços do texto a cada tecla, e a altura que muda o
    ResizeObserver já vê. */
export function mexeNaGrade(m: MutationRecord): boolean {
  const alvo = m.target;
  if (!(alvo instanceof Element)) return false;
  const trecho = alvo.closest(TRECHOS);
  if (!trecho) return true;
  return m.type === 'attributes' && alvo === trecho;
}

/** Liga a medida da grade na folha enquanto ela existir. */
export function useGradeDosPontos(folha: RefObject<HTMLElement | null>, pronta: unknown) {
  useEffect(() => {
    const f = folha.current;
    if (!f) return;
    let quadro = 0;
    const depois = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => medir(f));
    };
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(depois);
    ro?.observe(f);
    const texto = f.querySelector('.ProseMirror');
    if (texto) ro?.observe(texto);
    // o tipo, a visão e as páginas que chegam ou saem; o estilo das páginas (o lugar de cada uma) também
    const mo = new MutationObserver((mudancas) => mudancas.some(mexeNaGrade) && depois());
    mo.observe(f, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-tipo', 'data-visao', 'class'] });
    // a folha e o corpo chegam deslizando: a medida no meio da animação sai deslocada, então mede de novo no fim
    f.addEventListener('animationend', depois);
    f.addEventListener('transitionend', depois);
    let vivo = true;
    document.fonts?.ready.then(() => vivo && depois());
    depois();
    return () => {
      vivo = false;
      f.removeEventListener('animationend', depois);
      f.removeEventListener('transitionend', depois);
      cancelAnimationFrame(quadro);
      ro?.disconnect();
      mo.disconnect();
    };
  }, [folha, pronta]);
}
