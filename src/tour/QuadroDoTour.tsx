import type { ReactNode, RefObject } from 'react';

/* O desenho de um passo de tour (#434: a peça única do tour da revisão e do tour de cada tela): o véu leve no resto da
   tela, o laço à mão por fora do alvo, a seta, só quando cabe, e o balão de papel com a anotação à mão e a frase. O pé do
   balão (o progresso e os botões) é de quem usa. Aqui também fica a conta de onde cada coisa vai (`medir`): quem usa
   acompanha o alvo na tela e pede a geometria de novo quando ele se mexe. */

interface Retangulo {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Onde o balão fica em relação ao alvo. */
export interface LugarDoBalao {
  /** A seta do balão até o laço (só é desenhada quando há espaço entre os dois). */
  seta?: boolean;
  /** Onde o balão fica: à direita do alvo (o normal) ou sob a âncora, alinhado à esquerda dela. */
  lado?: 'direita' | 'sob';
  /** Sob a âncora, a seta sobe contornando a âncora por este lado até o alvo. */
  via?: 'esq' | 'dir';
  /** O que o balão nunca cobre, além do alvo (a lista de artes que a pessoa está lendo). */
  evitar?: () => (Element | null)[];
}

/** Um laço à mão em volta de um retângulo: cantos arredondados, lados que cedem um pouco e a ponta que passa do começo. */
function laco(x: number, y: number, w: number, h: number, semente: number) {
  let k = semente * 7 + 3;
  const t = () => ((k = (k * 9301 + 49297) % 233280) / 233280 - 0.5) * 2.4;
  const r = Math.min(h / 2, 16);
  const f = (n: number) => n.toFixed(1);
  return [
    `M${f(x + r + 4)} ${f(y - 1 + t())}`,
    `C${f(x + w * 0.35)} ${f(y - 2 + t())}, ${f(x + w * 0.65)} ${f(y + 1 + t())}, ${f(x + w - r)} ${f(y + t() * 0.5)}`,
    `Q${f(x + w + 1)} ${f(y)}, ${f(x + w + 1 + t() * 0.5)} ${f(y + r)}`,
    `C${f(x + w + 2 + t())} ${f(y + h * 0.4)}, ${f(x + w + t())} ${f(y + h * 0.6)}, ${f(x + w)} ${f(y + h - r)}`,
    `Q${f(x + w)} ${f(y + h + 1)}, ${f(x + w - r)} ${f(y + h + 1)}`,
    `C${f(x + w * 0.62)} ${f(y + h + 2 + t())}, ${f(x + w * 0.36)} ${f(y + h + t())}, ${f(x + r)} ${f(y + h + 0.5)}`,
    `Q${f(x - 1)} ${f(y + h)}, ${f(x - 1 + t() * 0.5)} ${f(y + h - r)}`,
    `C${f(x - 2 + t())} ${f(y + h * 0.6)}, ${f(x + t())} ${f(y + h * 0.4)}, ${f(x)} ${f(y + r)}`,
    `Q${f(x + 1)} ${f(y - 3)}, ${f(x + r + 10)} ${f(y - 3)}`,
    `L${f(x + r + Math.min(46, w * 0.3))} ${f(y - 1.5)}`,
  ].join(' ');
}

export interface Geometria {
  buraco: Retangulo | null;
  laco: string;
  balao: { x: number; y: number };
  seta: { corpo: string; ponta: string } | null;
}

const sobrepoe = (a: Retangulo, b: Retangulo) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
const retangulo = (r: Retangulo): Retangulo => ({ left: r.left, top: r.top, width: r.width, height: r.height });
/** O menor retângulo que contém todos. */
const juntar = (rs: Retangulo[]): Retangulo => {
  const l = Math.min(...rs.map((r) => r.left));
  const t = Math.min(...rs.map((r) => r.top));
  return { left: l, top: t, width: Math.max(...rs.map((r) => r.left + r.width)) - l, height: Math.max(...rs.map((r) => r.top + r.height)) - t };
};

/** O balão à direita do alvo (e, se não couber sem cobri-lo, embaixo) ou sob a âncora, o laço por fora e a seta do
    balão até o laço (sob a âncora, contornando-a pelo lado `via`). */
export function medir(alvo: Element | null, ancora: Element | null, balao: { w: number; h: number }, desenho: LugarDoBalao, semente: number): Geometria {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let buraco: Retangulo | null = null;
  let c: { x: number; y: number; w: number; h: number } | null = null;
  if (alvo) {
    const r = alvo.getBoundingClientRect();
    const p = 6;
    buraco = { left: r.left - p, top: r.top - p, width: r.width + 2 * p, height: r.height + 2 * p };
    c = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: Math.max(r.width + 20, 34), h: Math.max(r.height + 16, 30) };
  }
  let a: { left: number; right: number; top: number; bottom: number; width: number; height: number } = (ancora ?? alvo)?.getBoundingClientRect() ?? { left: vw / 2, right: vw / 2, top: vh / 2, bottom: vh / 2, width: 0, height: 0 };
  const dentro = (x: number, y: number) => ({ x: Math.min(Math.max(12, x), vw - balao.w - 12), y: Math.min(Math.max(12, y), vh - balao.h - 60) });
  let sob = desenho.lado === 'sob';
  // o balão desceu para baixo de tudo: a seta sobe rente ao lado de tudo e entra no laço na altura do alvo
  let contorna = false;
  let pos = sob ? dentro(a.left, a.bottom + 34) : dentro((c ? Math.max(a.right, c.x + c.w / 2) : a.right) + 44, a.top + a.height / 2 - balao.h / 2);
  // o balão nunca cobre o alvo (com o laço) nem o que o passo pede para evitar. Se o lugar do passo cobre (a tela não
  // tem espaço e o balão foi empurrado para dentro dela), ele tenta, nesta ordem: embaixo de tudo, à direita, à
  // esquerda e em cima, o primeiro lugar que cabe na tela sem cobrir nada
  const ocupado = c ? { left: c.x - c.w / 2, top: c.y - c.h / 2, width: c.w, height: c.h } : null;
  const proibidos = [...(ocupado ? [ocupado] : []), ...(desenho.evitar?.() ?? []).flatMap((el) => (el ? [retangulo(el.getBoundingClientRect())] : []))];
  const cobre = (x: number, y: number) => proibidos.some((r) => sobrepoe({ left: x, top: y, width: balao.w, height: balao.h }, r));
  if (proibidos.length && cobre(pos.x, pos.y)) {
    const tudo = juntar([retangulo(a), ...proibidos]);
    const cabe = (x: number, y: number) => x >= 12 && x <= vw - balao.w - 12 && y >= 12 && y <= vh - balao.h - 60 && !cobre(x, y);
    // ao lado, o balão fica na altura do alvo (ou da âncora), sem passar da tela
    const altura = Math.min(Math.max(12, (ocupado ?? tudo).top), vh - balao.h - 60);
    const lugares: { x: number; y: number; sob: boolean }[] = [
      // embaixo, com a seta que contorna, o balão sai um pouco para o lado dela, e a seta sobe por fora de tudo
      { x: desenho.via === 'esq' ? tudo.left - 20 : desenho.via === 'dir' ? tudo.left + tudo.width - balao.w + 20 : Math.min(Math.max(12, a.left), vw - balao.w - 12), y: tudo.top + tudo.height + 34, sob: true },
      { x: tudo.left + tudo.width + 34, y: altura, sob: false },
      { x: tudo.left - 34 - balao.w, y: altura, sob: false },
      { x: Math.min(Math.max(12, a.left), vw - balao.w - 12), y: tudo.top - 34 - balao.h, sob: false },
    ];
    const lugar = lugares.find((l) => cabe(l.x, l.y));
    if (lugar) {
      pos = { x: lugar.x, y: lugar.y };
      sob = lugar.sob;
      // embaixo de tudo, a seta contorna pelo lado de tudo (não só da âncora)
      if (sob) {
        a = { ...a, left: tudo.left, right: tudo.left + tudo.width, top: tudo.top, bottom: tudo.top + tudo.height };
        contorna = true;
      }
    } else if (ocupado && cobre(pos.x, pos.y)) pos = dentro(a.right - balao.w, ocupado.top + ocupado.height + 34);
  }

  let seta: Geometria['seta'] = null;
  if (c && desenho.seta) {
    const B = balao;
    let s: { x: number; y: number };
    let ctrl: { x: number; y: number };
    if (sob && desenho.via) {
      // do canto de cima do balão, a seta sobe por fora da âncora (pela esquerda ou pela direita) até o alvo
      s = { x: desenho.via === 'esq' ? pos.x + 8 : pos.x + B.w - 22, y: pos.y - 8 };
      ctrl = { x: desenho.via === 'esq' ? a.left - 42 : a.right - 6, y: contorna ? c.y : (s.y + c.y) / 2 };
    } else {
      const bx = pos.x + B.w / 2;
      const by = pos.y + B.h / 2;
      const dx = c.x - bx;
      const dy = c.y - by;
      // onde a reta do centro do balão ao alvo sai do balão
      const k = Math.min(Math.abs(B.w / 2 / (dx || 1e-6)), Math.abs(B.h / 2 / (dy || 1e-6)));
      const len0 = Math.hypot(dx, dy) || 1;
      s = { x: bx + dx * k + (dx / len0) * 8, y: by + dy * k + (dy / len0) * 8 };
      const L = Math.hypot(c.x - s.x, c.y - s.y) || 1;
      const nx = -(c.y - s.y) / L;
      const ny = (c.x - s.x) / L;
      // a curva cede para baixo (seta deitada) ou para a esquerda (seta em pé), como quem desenha à mão
      let curva = 0.12 * L;
      if (Math.abs(dx) > Math.abs(dy) ? ny * curva < 0 : nx * curva > 0) curva = -curva;
      ctrl = { x: (s.x + c.x) / 2 + nx * curva, y: (s.y + c.y) / 2 + ny * curva };
    }
    // termina na borda do laço, do lado de onde a seta vem (pelo contorno, quando ela contorna a âncora)
    const de = sob && desenho.via ? ctrl : s;
    const ang = Math.atan2(de.y - c.y, de.x - c.x);
    const re = Math.min(c.w / 2 / Math.max(Math.abs(Math.cos(ang)), 1e-6), c.h / 2 / Math.max(Math.abs(Math.sin(ang)), 1e-6)) + 7;
    const e = { x: c.x + Math.cos(ang) * re, y: c.y + Math.sin(ang) * re };
    // só quando há espaço entre o balão e o laço
    if (Math.hypot(e.x - s.x, e.y - s.y) > 46) {
      const tx = e.x - ctrl.x;
      const ty = e.y - ctrl.y;
      const tl = Math.hypot(tx, ty) || 1;
      const ux = tx / tl;
      const uy = ty / tl;
      const rot = (g: number) => ({ x: e.x - 10 * (ux * Math.cos(g) - uy * Math.sin(g)), y: e.y - 10 * (uy * Math.cos(g) + ux * Math.sin(g)) });
      const p1 = rot(0.5);
      const p2 = rot(-0.42);
      const f = (n: number) => n.toFixed(1);
      seta = {
        corpo: `M${f(s.x)} ${f(s.y)} Q${f(ctrl.x)} ${f(ctrl.y)} ${f(e.x)} ${f(e.y)}`,
        ponta: `M${f(p1.x)} ${f(p1.y)} L${f(e.x)} ${f(e.y)} L${f(p2.x)} ${f(p2.y)}`,
      };
    }
  }
  return { buraco, laco: c ? laco(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, semente) : '', balao: pos, seta };
}

/** A geometria é a mesma de antes (nada se mexeu): não precisa desenhar de novo. */
export const mesmo = (a: Geometria | null, b: Geometria) =>
  !!a && a.laco === b.laco && a.balao.x === b.balao.x && a.balao.y === b.balao.y && a.seta?.corpo === b.seta?.corpo;

interface Props {
  /** Onde cada coisa vai; null enquanto o alvo não apareceu (o quadro espera, fora da vista). */
  geo: Geometria | null;
  /** O quadro está à vista (com a geometria, e sem o tour estar passando ao próximo passo). */
  visivel: boolean;
  /** O balão, para quem usa medir o tamanho dele. */
  balao: RefObject<HTMLDivElement | null>;
  /** Quantas vezes o balão foi cutucado (o clique fora do lugar): a cada uma, ele balança. */
  cutucado?: number;
  /** O nome do tour, para o leitor de tela. */
  rotulo: string;
  /** A anotação à mão no alto do balão. */
  etapa: string;
  /** A frase curta do balão. */
  texto: string;
  /** O pé do balão: o progresso e os botões. */
  children?: ReactNode;
}

export function QuadroDoTour({ geo, visivel, balao, cutucado = 0, rotulo, etapa, texto, children }: Props) {
  return (
    <div className={`tour ${visivel ? '' : 'esperando'}`}>
      {geo?.buraco ? (
        <div className="tour-buraco" style={{ left: geo.buraco.left, top: geo.buraco.top, width: geo.buraco.width, height: geo.buraco.height }} />
      ) : (
        <div className="tour-buraco sem-alvo" />
      )}
      {geo?.laco && (
        <svg className="tour-desenho tour-laco" aria-hidden="true">
          <path pathLength={1} d={geo.laco} />
        </svg>
      )}
      {geo?.seta && (
        <svg className="tour-desenho tour-seta" aria-hidden="true">
          <path pathLength={1} d={geo.seta.corpo} />
          <path className="ponta" pathLength={1} d={geo.seta.ponta} />
        </svg>
      )}
      <div
        ref={balao}
        key={cutucado}
        className={`tour-balao ${cutucado ? 'cutucado' : ''}`}
        role="dialog"
        aria-label={rotulo}
        aria-live="polite"
        style={geo ? { left: geo.balao.x, top: geo.balao.y } : undefined}
      >
        <span className="tour-etapa">{etapa}</span>
        <p className="tour-texto">{texto}</p>
        {children}
      </div>
    </div>
  );
}
