/* O que desenha a captura de cada peça, num hash (#642). Cada peça da Vitrine é montada sozinha no jsdom, na mesma casca
   da tela, e o hash sai de três coisas: os elementos e textos montados (com os dos balões que saem por portal), as regras
   de CSS que casam com cada um e os tokens que essas regras usam. Assim a regra nova de `estilos.css` só acusa a peça em
   que ela casa; renomear classe, mexer em `aria-*` ou em código que não muda o que aparece não acusa nada.
   O jsdom não faz leiaute: o que só muda numa medida feita em código (a largura que cabe, a posição do balão) passa. */
import { createHash } from 'node:crypto';
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { vi } from 'vitest';
import captura from '../../scripts/captura.json';
import { indexar, lerFolha, mediaVale, type Regra } from './css';

/** Os atributos que não mudam pixel; o que muda por causa deles já vem pelas regras de CSS que casam. */
const NAO_APARECE = /^(class|id|title|for|role|tabindex|name|href|target|rel|alt|autocomplete|autocorrect|autocapitalize|spellcheck|draggable|translate|enterkeyhint|inputmode|contenteditable|inert|data-.*|aria-.*)$/;

export interface Desenho {
  hash: string;
  erros: string[];
}

/** O ambiente da captura no jsdom: o fuso, a janela, os relógios de mentira e o que o jsdom não tem. */
export function prepararAmbiente() {
  process.env.TZ = 'America/Sao_Paulo';
  const g = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  g.IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] });
  Object.assign(window, { innerWidth: captura.largura, innerHeight: captura.altura, scrollTo() {} });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } });
  vi.stubGlobal('fetch', () => new Promise(() => {}));
  Element.prototype.scrollIntoView = () => {};
  HTMLCanvasElement.prototype.getContext = () => null;
}

function matchMediaDe(reduzido: boolean) {
  return (q: string) => ({ matches: q.includes('prefers-reduced-motion') ? reduzido : mediaVale(q.replace(/^\s*screen and /, '')), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
}

/** O que muda com a ordem da montagem: os ids que o React e as peças geram e o atraso da cascata (a passada do grifo). */
const semVariaveisDaRodada = (t: string) => t.replace(/(«|:|_)r[0-9a-z]*(»|:|_)/g, '#').replace(/blob:[^\s"')]+/g, 'blob:').replace(/--atraso: \d+ms;?/g, '');

export function desenhista(regras: Regra[] = lerFolha()) {
  const indice = indexar(regras);
  const usados = (texto: string) => [...texto.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);
  const escrever = (r: Regra, d: string) => `${r.condicao}${r.pseudo}{${d}}`;

  function assinar(reduzido: boolean): string {
    const linhas: string[] = [];
    const tokens = new Map<string, string[]>();
    const pedidos = new Set<string>();
    const casam = indice(document, reduzido);
    const andar = (e: Element, fundo: number) => {
      const regras = casam(e);
      const estilo: string[] = [];
      for (const r of regras)
        for (const d of r.declaracoes) {
          const token = /^(--[\w-]+)\s*:/.exec(d)?.[1];
          if (token) tokens.set(token, [...(tokens.get(token) ?? []), escrever(r, d)]);
          else {
            estilo.push(escrever(r, d));
            usados(d).forEach((u) => pedidos.add(u));
          }
        }
      const atributos = [...e.attributes]
        .filter((a) => !NAO_APARECE.test(a.name))
        .map((a) => `${a.name}=${a.value}`)
        .sort();
      atributos.forEach((a) => usados(a).forEach((u) => pedidos.add(u)));
      const valor = e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement ? `valor=${e.value}` : '';
      linhas.push(`${fundo} ${e.localName} ${atributos.join(' ')} ${valor} ${estilo.join('')}`);
      let texto = '';
      const soltar = () => {
        if (texto) linhas.push(`${fundo + 1} "${texto}`);
        texto = '';
      };
      for (const filho of e.childNodes) {
        if (filho.nodeType === 3) texto += filho.nodeValue;
        else if (filho.nodeType === 1) {
          soltar();
          andar(filho as Element, fundo + 1);
        }
      }
      soltar();
    };
    andar(document.documentElement, 0);
    for (const t of pedidos) for (const d of tokens.get(t) ?? []) usados(d).forEach((u) => pedidos.add(u));
    const definidos = [...pedidos].sort().map((t) => `${t} ${[...new Set(tokens.get(t))].join('')}`);
    return semVariaveisDaRodada([...linhas, ...definidos].join('\n'));
  }

  /** Monta `conteudo` como a peça `id` da Vitrine e diz o que desenha. */
  async function desenhar(id: string, conteudo: ReactNode): Promise<Desenho> {
    const reduzido = captura.seEscrevem.includes(id);
    vi.stubGlobal('matchMedia', matchMediaDe(reduzido));
    vi.setSystemTime(new Date(captura.quando));
    let semente = 1;
    const acaso = vi.spyOn(Math, 'random').mockImplementation(() => (semente = (semente * 48271) % 2147483647) / 2147483647);
    localStorage.clear();
    sessionStorage.clear();
    document.head.innerHTML = '';
    document.body.innerHTML = '<div class="pagina vitrine"><div class="vitrine-mesa"><div class="vitrine-corpo"><main class="vitrine-grupos"><section class="vitrine-grupo"><article class="vitrine-peca"></article></section></main></div></div></div>';
    const caixa = document.querySelector<HTMLElement>('.vitrine-peca')!;
    const erros: string[] = [];
    const raiz = createRoot(caixa, { onUncaughtError: (e) => erros.push(String(e)) });
    try {
      await act(async () => raiz.render(conteudo));
      for (let i = 0; i < 10; i++) await act(async () => void (await vi.advanceTimersByTimeAsync(300)));
      return { hash: createHash('sha256').update(assinar(reduzido)).digest('hex').slice(0, 16), erros };
    } finally {
      await act(async () => raiz.unmount());
      vi.clearAllTimers();
      acaso.mockRestore();
    }
  }

  return { desenhar };
}
