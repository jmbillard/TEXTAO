/* Os enfeites de fim de ano (#267, #310, #319), desenhados à mão. Dois lugares, e só eles:
   - as bolas penduradas no logo da barra do topo (`BolasDoLogo`, dentro da `MarcaDoTopo`): no Natal, em toda tela com
     a barra do topo, do mesmo jeito; no Ano Novo não há um equivalente pendurado, e o logo fica sem nada;
   - a cabeça do Hoje (`Enfeites`, uma camada por cima da página do Hoje): no Natal, o varal de pisca-pisca com as bolas,
     no vão entre o título com a data e o resumo (no celular, à direita do resumo); no Ano Novo, as taças e, no dia 31,
     a contagem (no dia 1º, o "2027!"); e, no Natal, a neve (#333): poucos flocos à mão caindo devagar nas margens
     laterais vazias do Hoje, só no computador.
   Nada fica sobre os controles do topo, os blocos ou o texto, e nada muda o layout. A camada do Hoje é medida nas peças
   da cabeça depois que a página assenta (#335: nada de desenhar no meio da montagem e pular depois) e redesenhada só
   quando a medida assentada muda. Com o movimento reduzido, tudo parado (enfeites.css). */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { enfeitesLigados, ouvirEnfeites, temaDaData, type TemaDaData } from './regrasDosEnfeites';
import { ehCelular } from './util';
import './enfeites.css';

/** O enfeite de agora, conferido a cada 20 s: a contagem do dia 31 anda e a meia-noite troca o tema sem recarregar. */
export function useTemaDaData(): TemaDaData | null {
  const [tema, setTema] = useState(() => temaDaData(new Date()));
  useEffect(() => {
    const t = setInterval(() => {
      const novo = temaDaData(new Date());
      setTema((antes) => (JSON.stringify(antes) === JSON.stringify(novo) ? antes : novo));
    }, 20_000);
    return () => clearInterval(t);
  }, []);
  return tema;
}

/** Os enfeites ligados ou não (#310: ligados de fábrica; o perfil desliga), acompanhando a escolha na hora. */
export function useEnfeitesLigados(): boolean {
  const [ligados, setLigados] = useState(enfeitesLigados);
  useEffect(() => ouvirEnfeites(setLigados), []);
  return ligados;
}

/** O enfeite a mostrar agora (o tema da data, com os enfeites ligados), ou null. */
export function useEnfeite(): TemaDaData | null {
  const tema = useTemaDaData();
  return useEnfeitesLigados() ? tema : null;
}

/** "faltam 13h48 para 2027"; na última hora, "faltam 12min para 2027". */
export function textoDaContagem(t: TemaDaData, curto = false) {
  if (!t.faltam || !t.anoNovo) return '';
  const { horas, minutos } = t.faltam;
  const quanto = horas ? `${horas}h${String(minutos).padStart(2, '0')}` : `${minutos}min`;
  return `${curto ? '' : 'faltam '}${quanto} para ${t.anoNovo}`;
}

/** A camada dos enfeites da cabeça do Hoje, dentro da `.pagina` dele. */
export function Enfeites({ tema }: { tema: TemaDaData }) {
  const camada = useRef<HTMLDivElement>(null);
  const atual = useRef(tema);
  atual.current = tema;
  // o desenho muda com o tema e com o dia 31 (a contagem); o texto da contagem anda sem redesenhar o resto
  const chave = `${tema.tema}:${tema.faltam ? 'contagem' : ''}`;
  useLayoutEffect(() => {
    const el = camada.current;
    const pagina = el?.parentElement;
    if (!el || !pagina) return;
    // #335: o varal aparece já no lugar. Nada se desenha antes de a página assentar (as fontes carregadas e as peças
    // paradas por alguns quadros seguidos: a entrada da página, o resumo que chega com os cards); e, depois, só se
    // redesenha quando a medida assentada muda de verdade
    let assinatura = '';
    let quadro = 0;
    let vivo = true;
    let fontes = false;
    const assentar = () => {
      if (!vivo || !fontes) return;
      cancelAnimationFrame(quadro);
      let vista = '';
      let parados = 0;
      const comeco = performance.now();
      const passo = () => {
        if (!vivo) return;
        const nova = assinaturaDa(pagina);
        parados = nova === vista ? parados + 1 : 0;
        vista = nova;
        // o que nunca para (uma animação sem fim numa peça medida) não segura o varal para sempre
        if (parados < QUADROS_PARADOS && performance.now() - comeco < ESPERA_MAXIMA) {
          quadro = requestAnimationFrame(passo);
          return;
        }
        if (nova === assinatura) return;
        assinatura = nova;
        desenhar(el, pagina, atual.current);
        observador.disconnect();
        for (const peca of pecasObservadas(pagina)) observador.observe(peca);
      };
      quadro = requestAnimationFrame(passo);
    };
    const observador = new ResizeObserver(assentar);
    for (const peca of pecasObservadas(pagina)) observador.observe(peca);
    // o que entra na cabeça do Hoje sem mudar o tamanho dela (o resumo, quando os cards chegam) também redesenha
    const entrou = new MutationObserver(assentar);
    const cabeca = pagina.querySelector('.hoje-cabeca');
    if (cabeca) entrou.observe(cabeca, { childList: true, subtree: true });
    const prontas = () => {
      fontes = true;
      assentar();
    };
    if (document.fonts) void document.fonts.ready.then(prontas);
    else prontas();
    return () => {
      vivo = false;
      cancelAnimationFrame(quadro);
      observador.disconnect();
      entrou.disconnect();
      el.replaceChildren();
    };
  }, [chave]);
  // a contagem do dia 31: só o texto muda
  useEffect(() => {
    const texto = camada.current?.querySelector('.contagem-mao-texto');
    if (texto && tema.faltam) texto.textContent = textoDaContagem(tema, texto.parentElement?.classList.contains('curta'));
  }, [tema]);
  return <div ref={camada} className="enfeites" aria-hidden="true" data-tema={tema.tema} />;
}

/* ---------- as medidas ---------- */

/** Quantos quadros seguidos com as peças paradas contam como a página assentada; e quanto esperar, no máximo. */
const QUADROS_PARADOS = 8;
const ESPERA_MAXIMA = 2500;
const SELETORES_OBSERVADOS = ['.barra-topo', '.hoje-cabeca', '.hoje-cabeca h1', '.hoje-resumo', '.hoje-mesa', '.hoje-arranjo'];
const pecasObservadas = (pagina: HTMLElement) => [pagina, ...SELETORES_OBSERVADOS.flatMap((s) => [...pagina.querySelectorAll<HTMLElement>(s)])];
/** O tamanho e a posição das peças de que os enfeites dependem: redesenha só quando algo muda de verdade. */
const assinaturaDa = (pagina: HTMLElement) =>
  [pagina.clientWidth, pagina.offsetHeight, ...pecasObservadas(pagina).map((e) => {
    const r = e.getBoundingClientRect();
    return `${Math.round(r.left)},${Math.round(r.top + scrollY)},${Math.round(r.width)},${Math.round(r.height)}`;
  })].join('|');

interface Caixa {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  b: number;
}

const NS = 'http://www.w3.org/2000/svg';
const CORES = ['--ultra', '--producao', '--edicao', '--sonoplastia', '--locutor'];
const f = (n: number) => n.toFixed(1);

/** Um elemento SVG. var() e color-mix() não valem nos atributos de apresentação: vão no style. */
function s(tag: string, at: Record<string, string | number>, pai?: Element | null) {
  const e = document.createElementNS(NS, tag);
  for (const k in at) {
    const v = String(at[k]);
    if ((k === 'fill' || k === 'stroke') && /var\(|color-mix/.test(v)) e.style.setProperty(k, v);
    else e.setAttribute(k, v);
  }
  pai?.appendChild(e);
  return e;
}

/** Um sorteio repetível (mulberry32): o mesmo desenho a cada carga. */
function sorteio(semente: number) {
  return () => {
    semente = (semente + 0x6d2b79f5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Desenha tudo de novo na camada, medindo a página agora. */
function desenhar(camada: HTMLElement, pagina: HTMLElement, tema: TemaDaData) {
  camada.replaceChildren();
  const base = camada.getBoundingClientRect();
  const caixa = (el: Element | null | undefined): Caixa | null => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return null;
    return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height, r: r.right - base.left, b: r.bottom - base.top };
  };
  const q = <T extends Element = HTMLElement>(sel: string) => pagina.querySelector<T>(sel);
  const W = pagina.clientWidth;
  const H = pagina.offsetHeight;
  const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}` }, camada);
  const m: Medidas = { caixa, q, W, celular: ehCelular(), svg, camada, tema };
  if (tema.tema === 'natal') natal(m);
  else anoNovo(m);
}

interface Medidas {
  caixa: (el: Element | null | undefined) => Caixa | null;
  q: <T extends Element = HTMLElement>(sel: string) => T | null;
  W: number;
  celular: boolean;
  svg: SVGElement;
  camada: HTMLElement;
  tema: TemaDaData;
}

/* ---------- o vão da cabeça do Hoje ---------- */

/** A cabeça do Hoje (#310): o vão entre o título com a data e o resumo (ou a ponta da direita), na linha do título;
    sem lugar nela (no celular), o vão à direita do resumo, na linha de baixo, ou, sem o resumo, o vão embaixo do título. `linha` é o texto dessa linha (a data
    ou o resumo), para a contagem. */
function faixaDoHoje({ caixa, q }: Medidas): (Caixa & { linha: Caixa; teto: number }) | null {
  const cabeca = caixa(q('.hoje-cabeca'));
  const h1 = caixa(q('.hoje-cabeca h1'));
  if (!cabeca || !h1) return null;
  const data = caixa(q('.hoje-cabeca h1 small, .hoje-cabeca h1 .data-da-sua-semana')) ?? h1;
  const resumo = caixa(q('.hoje-cabeca .hoje-resumo'));
  const naLinha = !!resumo && resumo.y < h1.b;
  const esq = h1.r + 28;
  const dir = (naLinha ? resumo.x : cabeca.r) - 28;
  if (dir - esq >= 120) return { x: esq, r: dir, w: dir - esq, y: h1.y, h: h1.h, b: h1.b, linha: data, teto: h1.y - 12 };
  if (naLinha) return null;
  if (!resumo) {
    // sem o resumo (a linha de cabeças, #561, no celular): o vão que a cabeça abre embaixo do título nos enfeites (hoje.css)
    const x = cabeca.x + 4;
    const r = cabeca.r - 4;
    const vao = { x, r, w: r - x, y: h1.b, h: cabeca.b - h1.b, b: cabeca.b };
    return vao.h < 12 || vao.w < 120 ? null : { ...vao, y: h1.b + 8, h: 16, b: h1.b + 24, linha: vao, teto: h1.b + 1 };
  }
  // a linha do resumo, com a metade do vão até o bloco de baixo (22 px) para o fio pender
  let ocupado = resumo.x;
  for (const filho of q('.hoje-cabeca .hoje-resumo')?.children ?? []) ocupado = Math.max(ocupado, caixa(filho)?.r ?? 0);
  const x = ocupado + 28;
  const r = cabeca.r - 4;
  // o teto: o título logo acima, que nada cobre
  return r - x < 120 ? null : { x, r, w: r - x, y: resumo.y, h: resumo.h + 11, b: resumo.b + 11, linha: resumo, teto: h1.b + 1 };
}

/** As margens vazias dos lados da mesa do Hoje (#333), da barra do topo até o pé da página (com os blocos recolhidos, a
    mesa fica curta e a neve continua caindo): no computador comum, o recuo da página; no largo, também o que sobra do
    quadro. Nada de controle nem de texto mora nelas. */
function margens({ caixa, q, W, svg }: Medidas): Caixa[] {
  // a mesa de blocos ou a linha de cabeças (#561)
  const mesa = caixa(q('.hoje-mesa, .hoje-arranjo'));
  const barra = caixa(q('.barra-topo'));
  if (!mesa || !barra) return [];
  const y = barra.b + 8;
  const b = Math.max(mesa.b, Number(svg.getAttribute('height')) - 60) - 14;
  if (b - y < 160) return [];
  const areas: Caixa[] = [];
  if (mesa.x - 10 >= 18) areas.push({ x: 4, r: mesa.x - 6, w: mesa.x - 10, y, b, h: b - y });
  if (W - mesa.r - 10 >= 18) areas.push({ x: mesa.r + 6, r: W - 4, w: W - mesa.r - 10, y, b, h: b - y });
  return areas;
}

/* ---------- Natal: o varal da cabeça, as bolas e a neve ---------- */

/** O brilho de cada cor de lâmpada (#319): um degradê redondo da cor para o transparente, desenhado uma vez por camada. */
function brilhos(svg: Element) {
  const defs = s('defs', {}, svg);
  for (const cor of CORES) {
    const g = s('radialGradient', { id: `brilho${cor}` }, defs);
    for (const [pos, op] of [[0, 0.75], [0.45, 0.3], [1, 0]] as const) s('stop', { offset: pos, style: `stop-color:var(${cor});stop-opacity:${op}` }, g);
  }
}

/** Um varal de pisca-pisca à mão: laços de fio entre x0 e x1, pendendo de y0, com lâmpadas que acendem e apagam cada
    uma no seu tempo, com o brilho na cor dela (#319). Devolve os pontos em que o fio encosta na linha. */
function varal(pai: Element, x0: number, x1: number, y0: number, o: { vao: number; prof: number; lampadas?: number; semente?: number; maxProf?: number }) {
  const { vao, prof, lampadas = 2, semente = 1, maxProf = Infinity } = o;
  const r = sorteio(semente);
  const g = s('g', { class: 'varal' }, pai);
  const n = Math.max(1, Math.round((x1 - x0) / vao));
  const xs: number[] = [];
  for (let i = 0; i <= n; i++) xs.push(x0 + ((x1 - x0) * i) / n + (i > 0 && i < n ? (r() - 0.5) * vao * 0.15 : 0));
  let idx = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i];
    const b = xs[i + 1];
    const p = Math.max(3, Math.min(maxProf, prof * (0.85 + r() * 0.3)));
    const cx = (a + b) / 2 + (r() - 0.5) * 10;
    const cy = y0 + 2 * p;
    s('path', { class: 'fio', d: `M${f(a)} ${f(y0)} Q ${f(cx)} ${f(cy)} ${f(b)} ${f(y0)}` }, g);
    for (let j = 0; j < lampadas; j++) {
      const t = (j + 0.5) / lampadas + (r() - 0.5) * 0.08;
      const x = (1 - t) * (1 - t) * a + 2 * (1 - t) * t * cx + t * t * b;
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y0;
      const dx = 2 * (1 - t) * (cx - a) + 2 * t * (b - cx);
      const dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y0 - cy);
      const ang = (Math.atan2(dy, dx) * 180) / Math.PI + (r() - 0.5) * 24;
      const corVar = CORES[idx % CORES.length];
      const cor = `var(${corVar})`;
      // o pisca-pisca: cada lâmpada no seu ciclo (2,6 a 4,4 s) e começando num ponto dele
      const ciclo = 2.6 + r() * 1.8;
      const l = s('g', { class: 'lampada', transform: `translate(${f(x)} ${f(y)}) rotate(${f(ang)})`, style: `--ciclo:${ciclo.toFixed(2)}s;--atraso:${(-r() * ciclo).toFixed(2)}s` }, g);
      s('circle', { class: 'halo', cx: 0, cy: 6.6, r: 9, fill: `url(#brilho${corVar})` }, l);
      s('rect', { class: 'bocal', x: -1.7, y: -0.4, width: 3.4, height: 3, rx: 0.6 }, l);
      s('path', { class: 'vidro', d: 'M0 2.4 C -3.5 3.6, -3.4 9.6, 0 10.6 C 3.4 9.6, 3.5 3.6, 0 2.4 Z', fill: cor }, l);
      s('path', { class: 'reflexo', d: 'M-1.3 4.6 Q -1.9 6.4 -1.2 8' }, l);
      idx++;
    }
  }
  return xs.slice(1, -1);
}

/** Uma bola pendurada num cordão; com o mouse, balança de leve. */
function bola(pai: Element, ax: number, ay: number, comp: number, raio: number, corVar: string, semente: number) {
  const r = sorteio(semente);
  const cor = `var(${corVar})`;
  const g = s('g', { class: 'bola', style: `transform-origin:${f(ax)}px ${f(ay)}px` }, pai);
  const ey = ay + comp;
  s('path', { class: 'cordao', d: `M${f(ax)} ${f(ay)} C ${f(ax + 1.5)} ${f(ay + comp * 0.35)}, ${f(ax - 1.2)} ${f(ay + comp * 0.7)}, ${f(ax)} ${f(ey)}` }, g);
  s('rect', { class: 'tampa', x: f(ax - 2.2), y: f(ey - 0.5), width: 4.4, height: 3.2, rx: 0.8 }, g);
  const cy = ey + 2.4 + raio;
  s('circle', { class: 'globo', cx: f(ax), cy: f(cy), r: raio, fill: `color-mix(in srgb, ${cor} 20%, var(--papel))`, stroke: cor }, g);
  const v = (r() - 0.5) * 2;
  s('path', { class: 'faixa', stroke: cor, d: `M${f(ax - raio * 0.93)} ${f(cy + 0.5)} Q ${f(ax)} ${f(cy + raio * 0.5 + v)} ${f(ax + raio * 0.93)} ${f(cy + 0.5)}` }, g);
  s('path', { class: 'faixa', stroke: cor, d: `M${f(ax - raio * 0.72)} ${f(cy + raio * 0.55)} Q ${f(ax)} ${f(cy + raio * 0.95)} ${f(ax + raio * 0.72)} ${f(cy + raio * 0.55)}`, opacity: 0.6 }, g);
  s('path', { class: 'reflexo', d: `M${f(ax - raio * 0.6)} ${f(cy - raio * 0.15)} Q ${f(ax - raio * 0.5)} ${f(cy - raio * 0.62)} ${f(ax - raio * 0.08)} ${f(cy - raio * 0.68)}` }, g);
  const alvo = s('circle', { class: 'alvo', cx: f(ax), cy: f(cy), r: raio + 5 }, g);
  alvo.addEventListener('pointerenter', () => {
    g.classList.remove('balanca');
    void g.getBoundingClientRect();
    g.classList.add('balanca');
  });
  g.addEventListener('animationend', () => g.classList.remove('balanca'));
}

/** A neve à mão, rara (de antes do #319, de volta no #333): poucos flocos caindo devagar, só nas margens vazias. Na
    margem estreita (o recuo da página), os flocos descem pelo meio dela, sem passar para a mesa. */
function neve(pai: Element, areas: Caixa[]) {
  const r = sorteio(7);
  for (const a of areas) {
    const n = Math.max(2, Math.round(a.h / 320), Math.round((a.w * a.h) / 60000));
    const recuo = Math.min(12, a.w / 2);
    for (let i = 0; i < n; i++) {
      const x = a.x + recuo + r() * Math.max(0, a.w - 2 * recuo);
      const y0 = a.y + r() * a.h * 0.3;
      const tam = 3 + r() * 2.5;
      const queda = a.y + a.h - y0 - 10;
      const g = s('g', { transform: `translate(${f(x)} ${f(y0)})` }, pai);
      const fl = s('g', { class: 'floco', style: `--queda:${f(queda)}px;--dur:${f(30 + r() * 22)}s;--atraso:${f(-r() * 40)}s` }, g);
      for (const ang of [0, 60, 120]) {
        const ra = ((ang + 15) * Math.PI) / 180;
        s('path', { d: `M${f(-Math.cos(ra) * tam)} ${f(-Math.sin(ra) * tam)} L${f(Math.cos(ra) * tam)} ${f(Math.sin(ra) * tam)}` }, fl);
      }
    }
  }
}

/** As cores das bolas do varal, revezando. */
const CORES_DAS_BOLAS = ['--producao', '--sonoplastia', '--ultra', '--edicao'];

/** O Hoje no Natal (#310, #319, #333): um varal curto entre o título e o resumo, com uma bola em cada ponto preso do
    fio, entre um vão e outro (no celular também, quando sobra o vão); no computador, a neve nas margens. */
function natal(m: Medidas) {
  const { celular, svg } = m;
  const fh = faixaDoHoje(m);
  if (fh && fh.w > (celular ? 120 : 180)) {
    brilhos(svg);
    const ganchos = varal(svg, fh.x, fh.r, fh.y, { vao: Math.min(150, fh.w / 2), prof: 13, semente: 11, maxProf: Math.min(15, fh.h - 14) });
    const funda = Math.max(0, fh.h - 26);
    ganchos.forEach((x, i) => bola(svg, x, fh.y + 0.5, Math.min(i % 2 ? 21 : 11, funda), i % 2 ? 7 : 6, CORES_DAS_BOLAS[i % CORES_DAS_BOLAS.length], 7 + i * 4));
  }
  if (!celular) neve(svg, margens(m));
}

/* ---------- Ano Novo: as taças e a contagem ---------- */

/** Duas taças brindando, com bolhinhas; com o mouse, brindam de novo. */
function tacas(pai: Element, x: number, cy: number, escala: number) {
  const g = s('g', { class: 'tacas brinda', transform: `translate(${f(x)} ${f(cy)}) scale(${f(escala)})` }, pai);
  const copo = (cls: string, dx: number, ang: number) => {
    const c = s('g', { transform: `translate(${dx} 0) rotate(${ang})` }, g);
    const dentro = s('g', { class: cls }, c);
    s('path', { class: 'bebida', d: 'M-3.5 -7.5 L 3.5 -7.5 C 3.3 -3.6, 2.1 -1.1, 0 -0.2 C -2.1 -1.1, -3.3 -3.6, -3.5 -7.5 Z' }, dentro);
    s('path', { class: 'copo', d: 'M-4.1 -13 C -4.3 -5, -2.6 -0.8, 0 0 C 2.6 -0.8, 4.3 -5, 4.1 -13 M0 0 L0 8.6 M-3.6 9.2 Q 0 8.2 3.6 9.2' }, dentro);
    [-1.2, 1, 0].forEach((bx, i) => s('circle', { class: 'bolha', cx: bx, cy: -2.4 - i * 1.6, r: 0.6, style: `--atraso:${(i * 1.1).toFixed(1)}s` }, dentro));
  };
  copo('esq', -5.4, 13);
  copo('dir', 5.4, -13);
  for (const [a, b] of [[-3, -16.2], [0, -17.8], [3, -16.2]]) s('path', { class: 'tinim', d: `M${a * 0.55} ${b + 2.6} L${a} ${b}` }, g);
  const alvo = s('rect', { class: 'alvo', x: -13, y: -20, width: 26, height: 32 }, g);
  alvo.addEventListener('pointerenter', () => {
    g.classList.remove('brinda');
    void g.getBoundingClientRect();
    g.classList.add('brinda');
  });
  g.addEventListener('animationend', (e) => {
    if ((e as AnimationEvent).animationName.includes('brinda')) g.classList.remove('brinda');
  });
}

/** A linha da contagem, no Hoje (#310): a linha da data do título, à direita do vão entre o título e o resumo. */
function linhaDaContagem(m: Medidas): { linha: Caixa; ocupado: number; direita: number; teto: number } | null {
  const fh = faixaDoHoje(m);
  return fh && { linha: fh.linha, ocupado: fh.x - 28, direita: fh.r, teto: fh.teto };
}

/** A contagem à mão do dia 31 (no Hoje, no dia 1º, o ano novo: "2027!"), no vão que sobra na linha dela. Devolve onde
    ela começa (null quando não coube). */
function contagem(m: Medidas): number | null {
  const { camada, tema } = m;
  const onde = linhaDaContagem(m);
  if (!onde) return null;
  const { linha, ocupado, direita } = onde;
  for (const curto of [false, true]) {
    const el = document.createElement('div');
    el.className = `contagem-mao${curto ? ' curta' : ''}${tema.faltam ? '' : ' ano'}`;
    el.innerHTML = '<span class="contagem-mao-texto"></span><svg viewBox="0 0 100 14" preserveAspectRatio="none"><path d="M2 9 C 30 3, 70 4, 98 6 C 70 8, 40 10, 14 12"/></svg>';
    el.firstElementChild!.textContent = tema.faltam ? textoDaContagem(tema, curto) : `${tema.anoNovo}!`;
    camada.appendChild(el);
    const largura = el.offsetWidth;
    const esq = direita - largura;
    if (esq < ocupado + 20) {
      el.remove();
      continue;
    }
    el.style.left = `${f(esq)}px`;
    el.style.top = `${f(linha.y + linha.h / 2 - el.offsetHeight / 2 - 1)}px`;
    return esq;
  }
  return null;
}

/** A cabeça do Hoje no Ano Novo (#319): no dia 31 a contagem (no dia 1º, o "2027!"), à direita da linha da data, e as
    taças brindando logo antes dela (de 26 a 30, sozinhas na ponta da linha). */
function anoNovo(m: Medidas) {
  const { celular, svg, tema } = m;
  const comContagem = !!tema.faltam || !!tema.anoNovo;
  const inicioDaContagem = comContagem ? contagem(m) : null;
  const onde = linhaDaContagem(m);
  if (!onde) return;
  // as taças vão de 20 acima a 12 abaixo do ponto delas (na escala 1): o pé assenta um pouco abaixo da linha, e o alto
  // não passa do teto (no celular, o título logo acima): sem caber em 0,6, ficam de fora
  const pe = onde.linha.b + 3;
  const e = Math.min(celular ? 0.95 : 1.15, (pe - onde.teto) / 32);
  const x = (inicioDaContagem ?? onde.direita) - 14 * e - 8;
  if (e >= 0.6 && x - 14 * e > onde.ocupado + 20) tacas(svg, x, pe - 12 * e, e);
}

/* ---------- as bolas penduradas no logo (#319: em toda tela com a barra do topo) ---------- */

/** As bolas do Natal penduradas no logo da barra do topo, dentro da `MarcaDoTopo`: as mesmas em toda tela, curtas, sem
    descer até a cabeça da página. No Ano Novo não há um equivalente pendurado: nada. Com o mouse, balançam. */
export function BolasDoLogo() {
  const enfeite = useEnfeite();
  const natalAgora = enfeite?.tema === 'natal';
  const ref = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const svg = ref.current;
    const logo = svg?.parentElement?.querySelector('.logo-app');
    if (!svg || !logo) return;
    const desenhar = () => {
      svg.replaceChildren();
      const base = svg.getBoundingClientRect();
      const c = logo.getBoundingClientRect();
      if (!c.width) return;
      const x = c.left - base.left;
      const y = c.bottom - base.top - c.height * 0.12;
      if (ehCelular()) bola(svg, x + c.width * 0.72, y, 6, 5, '--ultra', 2);
      else {
        bola(svg, x + c.width * 0.36, y, 9, 6, '--ultra', 2);
        bola(svg, x + c.width * 0.74, y, 17, 7, '--edicao', 5);
      }
    };
    desenhar();
    const observador = new ResizeObserver(desenhar);
    observador.observe(logo);
    void document.fonts?.ready.then(() => ref.current && desenhar());
    return () => {
      observador.disconnect();
      svg.replaceChildren();
    };
  }, [natalAgora]);
  return natalAgora ? <svg ref={ref} className="enfeites bolas-do-logo" aria-hidden="true" /> : null;
}
