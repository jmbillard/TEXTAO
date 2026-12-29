/* A Dica (#502): o balão do PROMeiro no lugar do tooltip do navegador (o atributo `title`). Uma peça só, montada uma vez
   na raiz da página (main.tsx), que pega todos os `title` sem mexer em cada lugar:
   - a troca: um MutationObserver tira o `title` de todo elemento (o que já está na página e o que entra depois) e guarda
     o texto em `data-dica`; o navegador não tem mais o que mostrar. O leitor de tela segue com o texto, como era com o
     title: no `aria-label` quando o elemento não tem nome nem texto à vista (o botão de ícone, o texto que o CSS
     esconde no celular), no `aria-description` quando tem texto; o `aria-label` que o app já pôs fica;
   - a escuta: um ouvinte só, em captura, no documento (o mouse, o foco, o dedo, o Esc, a rolagem), nada por botão;
   - o desenho: o balão preso à tela (`position: fixed`, num portal no body), por cima do card aberto e abaixo do tour.
   Parente do `BalaoAoPassar`: a mesma entrada (sobe 3 px em 0,14 s, na curva --suave) e o mesmo respeito ao movimento
   reduzido; a Dica é só um rótulo, então é invertida (a tinta) e menor. A regra pura mora em `modelo/dica.ts`. */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { ESPERA_MS, QUENTE_MS, lugarDaDica, repeteOTexto, separarATecla, type ComoAbriu, type LadoDaDica, type LugarDaDica } from '../modelo/dica';
import { SEGURAR_MS, gestoNaLista } from './gestoNaLista';
import { focoDevolvido } from './porCima';
import './dica.css';

/** Depois de soltar o dedo, quanto a Dica do toque fica à vista. */
const DEPOIS_DO_DEDO_MS = 1500;
/** A marca de quem trata o segurar do dedo (o menu da prioridade, o lote da lista de artes): lá, segurar não mostra a Dica. */
export const SEGURAR_E_DA_PECA = 'data-segurar';

/* ------------------------------------------------------------------ a troca do title */

/** O texto da Dica de um elemento: o `data-dica` (depois da troca) ou o `title` (antes dela, ou fora do app). */
export const dicaDe = (el: Element | null | undefined): string | null => el?.getAttribute('data-dica') ?? el?.getAttribute('title') ?? null;

/** O `removeAttribute` de sempre (a troca embrulha o da página; ela mesma usa este). */
const ORIGINAL = Element.prototype.removeAttribute;
const tirar = (el: Element, nome: string) => ORIGINAL.call(el, nome);

/** Tira a Dica do elemento (o app tirou o `title`): o `data-dica` e o aria que a troca pôs. */
function tirarADica(el: Element) {
  tirar(el, 'data-dica');
  const aria = el.getAttribute('data-dica-aria');
  if (aria) tirar(el, aria);
  tirar(el, 'data-dica-aria');
}

/** O texto que o elemento mostra (o `innerText` respeita o que o CSS escondeu; fora do navegador, o `textContent`). */
const textoAVista = (el: Element) => {
  const texto = (el as HTMLElement).innerText;
  return (typeof texto === 'string' ? texto : (el.textContent ?? '')).trim();
};

/**
 * O texto da Dica para o leitor de tela, como o navegador fazia com o `title`: sem texto à vista, ele é o nome
 * (`aria-label`); com texto, é a descrição (`aria-description`); só repetindo o texto, nada. O `aria-label` que o app
 * já pôs fica. A escolha fica marcada em `data-dica-aria`, para acompanhar o title novo e a largura (o texto que o CSS
 * esconde no celular). `texto` é o texto à vista, lido antes.
 */
function porNoAria(el: Element, t: string, texto: string) {
  const antes = el.getAttribute('data-dica-aria');
  if (!antes && (el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby'))) return;
  const nome = texto ? (repeteOTexto(t, texto, false) ? 'nenhum' : 'aria-description') : 'aria-label';
  if (antes && antes !== nome) tirar(el, antes);
  if (nome !== 'nenhum') el.setAttribute(nome, t);
  if (antes !== nome) el.setAttribute('data-dica-aria', nome);
}

/* O `innerText` depende do CSS: lido no meio da montagem, força o estilo e o layout a cada elemento (#533). Na troca, a
   escolha sai do `textContent`, que não mede nada; o texto à vista acerta a escolha depois, num lote que roda quando o
   navegador fica ocioso (o quadro já desenhado, o layout pronto): lê todos e só depois escreve. Sem o
   `requestIdleCallback` (o Safari), depois do quadro seguinte. */
const aRever = new Set<Element>();
let loteMarcado = false;

function reverOLote() {
  loteMarcado = false;
  const lidos = [...aRever].filter((el) => el.isConnected && el.hasAttribute('data-dica-aria')).map((el) => [el, textoAVista(el)] as const);
  aRever.clear();
  lidos.forEach(([el, texto]) => porNoAria(el, el.getAttribute('data-dica') ?? '', texto));
}

function reverNoOcio(el: Element) {
  aRever.add(el);
  if (loteMarcado) return;
  loteMarcado = true;
  if (typeof requestIdleCallback === 'function') requestIdleCallback(reverOLote);
  else requestAnimationFrame(() => setTimeout(reverOLote, 0));
}

/** Tira o `title` e guarda em `data-dica`; o texto vai para o leitor de tela (`porNoAria`). */
function trocarTitle(el: Element) {
  const t = el.getAttribute('title');
  if (t === null) return;
  tirar(el, 'title');
  if (!t.trim()) return tirarADica(el);
  el.setAttribute('data-dica', t);
  porNoAria(el, t, (el.textContent ?? '').trim());
  if (el.hasAttribute('data-dica-aria')) reverNoOcio(el);
}

/** A largura mudou: o texto que o CSS esconde (ou mostra) muda o nome; refaz a escolha do aria de quem a Dica cuida. */
export function reverOsNomes() {
  document.querySelectorAll('[data-dica-aria]').forEach((el) => aRever.add(el));
  reverOLote();
}

/**
 * Liga a troca na página: os `title` de agora e os que chegarem. O React tira um `title` com `removeAttribute`, que não
 * avisa o observador quando o atributo já saiu (a troca o tirou antes): o `removeAttribute('title')` passa a tirar
 * também a Dica. `mudou` recebe cada elemento cuja Dica mudou ou saiu, e `saiu` avisa que nós deixaram a página.
 */
export function ligarATroca(mudou: (el: Element) => void, saiu: () => void): () => void {
  document.querySelectorAll('[title]').forEach(trocarTitle);
  Element.prototype.removeAttribute = function (this: Element, nome: string) {
    ORIGINAL.call(this, nome);
    if (nome === 'title' && this.hasAttribute('data-dica')) {
      tirarADica(this);
      mudou(this);
    }
  };
  const o = new MutationObserver((mudancas) => {
    let tirou = false;
    for (const m of mudancas) {
      if (m.type === 'attributes') {
        if ((m.target as Element).hasAttribute('title')) {
          trocarTitle(m.target as Element);
          mudou(m.target as Element);
        }
        continue;
      }
      if (m.removedNodes.length) tirou = true;
      m.addedNodes.forEach((n) => {
        if (!(n instanceof Element)) return;
        if (n.hasAttribute('title')) trocarTitle(n);
        if (n.firstElementChild) n.querySelectorAll('[title]').forEach(trocarTitle);
      });
    }
    if (tirou) saiu();
  });
  o.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
  return () => {
    o.disconnect();
    aRever.clear();
    Element.prototype.removeAttribute = ORIGINAL;
  };
}

/* ------------------------------------------------------------------ quando a Dica abre */

/** O texto passa da caixa (as reticências, o corte de linhas): mede o conteúdo com um `Range`, não o `scrollWidth`, que o `overflow: clip` engana. */
function cortado(el: HTMLElement): boolean {
  const caixas = [el, ...Array.from(el.querySelectorAll<HTMLElement>('*')).slice(0, 20)];
  const r = document.createRange();
  return caixas.some((c) => {
    if (!(c.textContent ?? '').trim()) return false;
    r.selectNodeContents(c);
    const t = r.getBoundingClientRect();
    const b = c.getBoundingClientRect();
    return t.width > b.width + 1 || t.height > b.height + 1;
  });
}

/** O texto da Dica do elemento; nada quando o title só repete o texto que já está inteiro à vista. */
function textoDe(el: HTMLElement): string | null {
  const t = el.getAttribute('data-dica');
  if (!t) return null;
  const aVista = el.textContent ?? '';
  // a medida só quando o texto é o mesmo (o caso raro): o hover comum não mede nada
  if (repeteOTexto(t, aVista, false) && !cortado(el)) return null;
  return t;
}

const alvoDe = (e: Event) => (e.target instanceof Element ? e.target.closest<HTMLElement>('[data-dica]') : null);

/* ------------------------------------------------------------------ o balão */

/**
 * O balão da Dica, só o desenho: o texto e, à parte, o chip do atalho ("Fechar a Produção [Esc]"). A Dica o põe preso à
 * tela; a Vitrine o mostra parado, ao lado do botão.
 * @param seca sem a animação de entrada (a do vizinho, que abre na hora)
 * @param lado de que lado do botão ele está (a setinha fica do outro lado)
 * @param seta onde a ponta da setinha fica, em px a partir da esquerda
 */
export function BalaoDaDica({ texto, seca = false, lado = 'baixo', seta = 18, estilo }: { texto: string; seca?: boolean; lado?: LadoDaDica; seta?: number; estilo?: CSSProperties }) {
  const [frase, tecla] = separarATecla(texto);
  return (
    <span className="dica-balao" data-lado={lado} data-seca={seca ? '' : undefined} aria-hidden="true" style={{ '--dica-seta': `${seta}px`, ...estilo } as CSSProperties}>
      <span className="dica-texto">{frase}</span>
      {tecla && <kbd className="dica-tecla">{tecla}</kbd>}
    </span>
  );
}

interface Aberta {
  alvo: HTMLElement;
  texto: string;
  como: ComoAbriu;
  seca: boolean;
}

function Lugar({ aberta }: { aberta: Aberta }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [onde, setOnde] = useState<LugarDaDica | null>(null);
  useLayoutEffect(() => {
    const b = caixa.current;
    if (!b) return;
    const r = aberta.alvo.getBoundingClientRect();
    setOnde(lugarDaDica(r, { largura: b.offsetWidth, altura: b.offsetHeight }, { largura: document.documentElement.clientWidth, altura: innerHeight }, aberta.como, (aberta.alvo.dataset.dicaLado as LadoDaDica | undefined) || undefined));
  }, [aberta]);
  return createPortal(
    <div className="dica-lugar" ref={caixa} style={{ top: onde?.top ?? 0, left: onde?.left ?? 0, visibility: onde ? 'visible' : 'hidden' }} data-lado={onde?.lado ?? 'baixo'} data-como={aberta.como} aria-hidden="true">
      <BalaoDaDica texto={aberta.texto} seca={aberta.seca} lado={onde?.lado} seta={onde?.seta} />
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ a escuta */

interface Dedo {
  x: number;
  y: number;
  t: number;
  afastou: number;
  alvo: HTMLElement | null;
  segurar?: ReturnType<typeof setTimeout>;
  mostrou: boolean;
}

const focoDoTeclado = (el: Element) => {
  try {
    return el.matches(':focus-visible');
  } catch {
    return false;
  }
};

/**
 * A Dica da página, montada uma vez: liga a troca dos `title` e a escuta global, e desenha o balão.
 * - o mouse parado `ESPERA_MS` abre; com uma Dica aberta, ou que fechou há menos de `QUENTE_MS`, a do vizinho abre na
 *   hora, seca;
 * - o foco do teclado (`:focus-visible`) abre na hora; no campo de texto, só o que chega pelo Tab;
 * - no toque, segurar o dedo (o `SEGURAR_MS` e o tremor do `gestoNaLista`) mostra a Dica em cima e engole o clique e o
 *   menu do sistema que viriam ao soltar; onde a peça trata o segurar (`data-segurar`), a peça vence;
 * - o Esc fecha a Dica e segue adiante (um Esc no × fecha a Dica e o card); a rolagem, o `resize` e o clique fecham;
 *   depois do clique, ela fica calada até o mouse sair do elemento;
 * - o texto que muda com a Dica aberta (o "Copiado"): a Dica relê o `data-dica` e troca o texto, sem animar.
 */
export function Dica() {
  const [aberta, setAberta] = useState<Aberta | null>(null);
  const s = useRef({
    aberta: null as Aberta | null,
    espera: undefined as ReturnType<typeof setTimeout> | undefined,
    soltar: undefined as ReturnType<typeof setTimeout> | undefined,
    quenteAte: 0,
    sobMouse: null as HTMLElement | null,
    calada: null as HTMLElement | null,
    dedo: null as Dedo | null,
    engolir: false,
    comOTab: false,
    /** onde o mouse estava no último clique */
    clicou: null as { x: number; y: number } | null,
  }).current;

  useEffect(() => {
    const mostrar = (alvo: HTMLElement, como: ComoAbriu) => {
      clearTimeout(s.espera);
      clearTimeout(s.soltar);
      const texto = alvo.isConnected ? textoDe(alvo) : null;
      if (!texto) return fechar();
      const seca = !!s.aberta || performance.now() < s.quenteAte;
      s.aberta = { alvo, texto, como, seca };
      setAberta(s.aberta);
    };
    const fechar = () => {
      clearTimeout(s.espera);
      clearTimeout(s.soltar);
      if (!s.aberta) return;
      s.quenteAte = performance.now() + QUENTE_MS;
      s.aberta = null;
      setAberta(null);
    };

    // ----- a troca: o texto da Dica aberta mudou (relê) ou o alvo saiu da página (fecha)
    const desliga = ligarATroca(
      (el) => {
        const a = s.aberta;
        if (!a || a.alvo !== el) return;
        const texto = textoDe(a.alvo);
        if (!texto) return fechar();
        if (texto === a.texto) return;
        s.aberta = { ...a, texto, seca: true };
        setAberta(s.aberta);
      },
      () => s.aberta && !s.aberta.alvo.isConnected && fechar(),
    );

    // ----- o mouse
    const sobre = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const alvo = alvoDe(e);
      if (alvo === s.sobMouse) return;
      s.sobMouse = alvo;
      // o que aparece ou cresce debaixo do mouse parado desde o clique não foi apontado: fica calado
      if (s.clicou?.x === e.clientX && s.clicou.y === e.clientY) s.calada = alvo;
      else if (s.calada && alvo !== s.calada) s.calada = null;
      clearTimeout(s.espera);
      if (!alvo || alvo === s.calada || !textoDe(alvo)) {
        if (s.aberta?.como !== 'foco') fechar();
        return;
      }
      if (s.aberta || performance.now() < s.quenteAte) return mostrar(alvo, 'mouse');
      s.espera = setTimeout(() => mostrar(alvo, 'mouse'), ESPERA_MS);
    };
    const saiu = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.relatedTarget) return;
      // saiu da janela
      s.sobMouse = null;
      s.calada = null;
      if (s.aberta?.como === 'mouse') fechar();
      else clearTimeout(s.espera);
    };

    // ----- o clique e o dedo
    const encostou = (e: PointerEvent) => {
      const alvo = alvoDe(e);
      s.engolir = false;
      if (e.pointerType === 'mouse') {
        // clicou: a Dica sai e não volta enquanto o mouse estiver no mesmo elemento
        s.calada = alvo;
        s.clicou = { x: e.clientX, y: e.clientY };
        return fechar();
      }
      fechar();
      clearTimeout(s.dedo?.segurar);
      const d: Dedo = { x: e.clientX, y: e.clientY, t: e.timeStamp, afastou: 0, alvo, mostrou: false };
      s.dedo = d;
      if (!alvo || alvo.closest(`[${SEGURAR_E_DA_PECA}]`) || !textoDe(alvo)) return void (d.alvo = null);
      d.segurar = setTimeout(() => {
        if (s.dedo !== d || gestoNaLista(SEGURAR_MS, d.afastou) !== 'segurar') return;
        d.mostrou = true;
        mostrar(alvo, 'toque');
      }, SEGURAR_MS);
    };
    const mexeu = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && (s.clicou?.x !== e.clientX || s.clicou.y !== e.clientY)) s.clicou = null;
      const d = s.dedo;
      if (!d || e.pointerType === 'mouse') return;
      d.afastou = Math.max(d.afastou, Math.hypot(e.clientX - d.x, e.clientY - d.y));
      if (gestoNaLista(e.timeStamp - d.t, d.afastou) === 'arrasto') clearTimeout(d.segurar);
    };
    const soltou = (e: PointerEvent) => {
      const d = s.dedo;
      if (!d || e.pointerType === 'mouse') return;
      clearTimeout(d.segurar);
      s.dedo = null;
      if (!d.mostrou) return;
      // segurou para ler: o clique que vem ao soltar não dispara a ação
      s.engolir = e.type === 'pointerup';
      s.soltar = setTimeout(fechar, DEPOIS_DO_DEDO_MS);
    };
    const clique = (e: MouseEvent) => {
      if (s.engolir) {
        s.engolir = false;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      // o clique do teclado (o Enter, o espaço) também fecha
      if (s.aberta && s.aberta.como !== 'toque') {
        s.calada = s.aberta.alvo;
        fechar();
      }
    };
    const menuDoSistema = (e: Event) => {
      // segurar o dedo, no Android, também manda o clique direito: no elemento com Dica, ele não abre o menu do sistema
      if (s.dedo?.alvo || (s.engolir && s.aberta?.como === 'toque')) e.preventDefault();
    };

    // ----- o teclado
    const focou = (e: FocusEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      // #608: o dedo que segurava abriu uma janela (o Juntar pelo arrasto): a Dica do que ficou embaixo sai
      if (s.aberta?.como === 'toque' && el?.closest('[aria-modal]')?.contains(s.aberta.alvo) === false) fechar();
      if (!el || el === focoDevolvido.a || !focoDoTeclado(el)) return;
      // o campo de texto tem o :focus-visible também no toque e no foco por código: ali, só o Tab abre a Dica
      if (el.matches('input, textarea, [contenteditable]') && !s.comOTab) return;
      const alvo = alvoDe(e);
      if (alvo && alvo !== s.calada) mostrar(alvo, 'foco');
      else if (s.aberta?.como === 'foco') fechar();
    };
    const desfocou = () => {
      if (s.aberta?.como === 'foco') fechar();
      s.calada = null;
    };
    const soltouATecla = () => {
      s.comOTab = false;
    };
    const tecla = (e: KeyboardEvent) => {
      s.comOTab = e.key === 'Tab';
      // o Esc fecha a Dica e segue adiante (o card aberto, a busca): ninguém precisa de dois Esc
      if (e.key !== 'Escape' || !s.aberta) return;
      s.calada = s.aberta.alvo;
      fechar();
    };
    const rolou = () => s.aberta?.como !== 'toque' && fechar();

    const op = { capture: true, passive: true } as const;
    const ativo = { capture: true } as const;
    document.addEventListener('pointerover', sobre, op);
    document.addEventListener('pointerout', saiu, op);
    document.addEventListener('pointerdown', encostou, op);
    document.addEventListener('pointermove', mexeu, op);
    document.addEventListener('pointerup', soltou, op);
    document.addEventListener('pointercancel', soltou, op);
    document.addEventListener('click', clique, ativo);
    document.addEventListener('contextmenu', menuDoSistema, ativo);
    document.addEventListener('focusin', focou, op);
    document.addEventListener('focusout', desfocou, op);
    window.addEventListener('keydown', tecla, op);
    window.addEventListener('keyup', soltouATecla, op);
    document.addEventListener('scroll', rolou, op);
    window.addEventListener('resize', fechar);
    // o texto que o CSS esconde no celular muda o nome do botão para o leitor de tela
    let rever: ReturnType<typeof setTimeout> | undefined;
    const reverDepois = () => (clearTimeout(rever), (rever = setTimeout(reverOsNomes, 250)));
    window.addEventListener('resize', reverDepois);
    return () => {
      clearTimeout(rever);
      window.removeEventListener('resize', reverDepois);
      desliga();
      clearTimeout(s.espera);
      clearTimeout(s.soltar);
      clearTimeout(s.dedo?.segurar);
      document.removeEventListener('pointerover', sobre, op);
      document.removeEventListener('pointerout', saiu, op);
      document.removeEventListener('pointerdown', encostou, op);
      document.removeEventListener('pointermove', mexeu, op);
      document.removeEventListener('pointerup', soltou, op);
      document.removeEventListener('pointercancel', soltou, op);
      document.removeEventListener('click', clique, ativo);
      document.removeEventListener('contextmenu', menuDoSistema, ativo);
      document.removeEventListener('focusin', focou, op);
      document.removeEventListener('focusout', desfocou, op);
      window.removeEventListener('keydown', tecla, op);
      window.removeEventListener('keyup', soltouATecla, op);
      document.removeEventListener('scroll', rolou, op);
      window.removeEventListener('resize', fechar);
    };
  }, [s]);

  return aberta ? <Lugar aberta={aberta} /> : null;
}
