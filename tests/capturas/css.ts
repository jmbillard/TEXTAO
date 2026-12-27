/* O CSS do app lido para a checagem da captura velha: as regras que podem valer na captura (a janela do
   `scripts/captura.json`, o estilo Clássico, no claro e no escuro), na ordem da cascata, indexadas pelo que o
   elemento precisa ter para casar. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import JANELA from '../../scripts/captura.json';

const SRC = join(__dirname, '..', '..', 'src');

export interface Regra {
  /** o seletor que casa (sem pseudo-elemento, sem `:hover` e sem o tema da raiz) */
  seletor: string;
  /** o pseudo-elemento da regra (`::before`), ou vazio */
  pseudo: string;
  /** o `@media`, `@container` ou `@supports` em volta, e o tema */
  condicao: string;
  declaracoes: string[];
  peso: number;
  ordem: number;
  /** a regra só vale com o movimento reduzido */
  reduzido: boolean;
}

/** Os `.css` na ordem em que o app os carrega: os dois do `main.tsx`, a lista do `estilosNaOrdem.ts` e o resto. */
function arquivosNaOrdem(): string[] {
  const lista = (arquivo: string) => [...readFileSync(join(SRC, arquivo), 'utf8').matchAll(/^import '\.\/([^']+\.css)';/gm)].map((m) => join(SRC, m[1]));
  const naOrdem = [...lista('main.tsx'), ...lista('estilosNaOrdem.ts')];
  const todos = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? todos(join(dir, n)) : n.endsWith('.css') ? [join(dir, n)] : []));
  return [...naOrdem, ...todos(SRC).filter((f) => !naOrdem.includes(f)).sort()];
}

/** Corta no separador que está fora de parênteses, colchetes e aspas. */
function partes(texto: string, separador: string): string[] {
  const saida: string[] = [];
  let fundo = 0;
  let aspas = '';
  let ini = 0;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '\\') i++;
      else if (c === aspas) aspas = '';
    } else if (c === '"' || c === "'") aspas = c;
    else if (c === '(' || c === '[') fundo++;
    else if (c === ')' || c === ']') fundo--;
    else if (c === separador && !fundo) {
      saida.push(texto.slice(ini, i));
      ini = i + 1;
    }
  }
  saida.push(texto.slice(ini));
  return saida.map((p) => p.trim()).filter(Boolean);
}

interface Bloco {
  cabeca: string;
  corpo: string;
}

/** Os blocos `cabeça { corpo }` de um nível; o `@import` e afins, sem chaves, ficam de fora. */
function blocos(css: string): Bloco[] {
  const saida: Bloco[] = [];
  let fundo = 0;
  let aspas = '';
  let ini = 0;
  let abre = -1;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (aspas) {
      if (c === '\\') i++;
      else if (c === aspas) aspas = '';
    } else if (c === '"' || c === "'") aspas = c;
    else if (c === '{') {
      if (!fundo++) abre = i;
    } else if (c === '}') {
      if (!--fundo) {
        saida.push({ cabeca: css.slice(ini, abre).trim(), corpo: css.slice(abre + 1, i) });
        ini = i + 1;
      }
    } else if (c === ';' && !fundo) ini = i + 1;
  }
  return saida;
}

/** A consulta `@media` pode valer na janela da captura? O movimento reduzido fica marcado na regra. */
export function mediaVale(consulta: string): boolean {
  return partes(consulta, ',').some((alternativa) => {
    if (alternativa.startsWith('not ')) return true;
    if (/\bprint\b/.test(alternativa)) return false;
    return [...alternativa.matchAll(/\(([a-z-]+)(?::\s*([^)]+))?\)/g)].every(([, nome, valor = '']) => {
      const n = parseFloat(valor);
      if (nome === 'max-width') return JANELA.largura <= n;
      if (nome === 'min-width') return JANELA.largura >= n;
      if (nome === 'max-height') return JANELA.altura <= n;
      if (nome === 'min-height') return JANELA.altura >= n;
      if (nome === 'hover') return valor.trim() === 'hover';
      if (nome === 'pointer') return valor.trim() === 'fine';
      if (nome === 'orientation') return valor.trim() === 'portrait';
      if (nome === 'min-resolution') return n <= 1;
      if (nome === 'max-resolution') return n >= 1;
      return true;
    });
  });
}

/** A especificidade, numa conta só (ids, classes e atributos, elementos). */
function peso(seletor: string): number {
  const s = seletor.replace(/:where\([^()]*\)/g, '').replace(/:(is|not|has)\(/g, ' (');
  const ids = s.match(/#[\w-]+/g)?.length ?? 0;
  const classes = s.match(/\.[\w-]+|\[[^\]]*\]|(?<!:):(?!:)[\w-]+/g)?.length ?? 0;
  const elementos = s.replace(/\[[^\]]*\]/g, '').match(/(^|[\s>+~(])[a-z][\w-]*|::[\w-]+/gi)?.length ?? 0;
  return ids * 10000 + classes * 100 + elementos;
}

/** O que não aparece numa imagem parada. A animação fica: o último quadro dela pode valer na captura (`desenho.ts`). */
const NAO_APARECE = /^(transition|cursor|caret-color|will-change|user-select|-webkit-user-select|touch-action|scroll-behavior|overscroll-behavior|-webkit-tap-highlight-color)/;
/** Estados que a captura nunca tem: o ponteiro em cima, o clique e o foco do teclado. */
const SO_NO_GESTO = /:(hover|active|focus-visible)\b/;
const PSEUDO = /::?(before|after|placeholder|selection|marker|backdrop|first-letter|first-line|file-selector-button|-webkit-[\w-]+|-moz-[\w-]+)(\([^)]*\))?/g;

export interface Folha {
  regras: Regra[];
  /** as declarações do último quadro (`to`, `100%`) de cada `@keyframes`, pelo nome */
  quadros: Map<string, string[]>;
}

/** O mesmo valor escrito de outro jeito não muda a imagem: a cor em minúsculas e por extenso (`#FFF` e `#ffffff`), o zero
    antes do ponto (`.5` e `0.5`) e o espaço depois da vírgula. O texto entre aspas fica como está. */
const mesmoValor = (d: string) =>
  d
    .split(/("[^"]*"|'[^']*')/)
    .map((p, i) =>
      i % 2
        ? p
        : p
            .replace(/\s+/g, ' ')
            .replace(/\s*,\s*/g, ', ')
            .replace(/(^|[^\w.])\.(\d)/g, '$10.$2')
            .replace(/#[0-9a-f]{3,8}\b/gi, (cor) => (cor.length < 6 ? cor.replace(/[0-9a-f]/gi, '$&$&') : cor).toLowerCase()),
    )
    .join('')
    .replace(/^([\w-]+)\s*:\s*/, '$1: ');

/** As declarações que aparecem numa imagem parada. */
const declaracoesDe = (corpo: string) =>
  partes(corpo, ';')
    .map(mesmoValor)
    .filter((d) => !NAO_APARECE.test(d));

const ultimoQuadro = (corpo: string) => blocos(corpo).flatMap((q) => (partes(q.cabeca, ',').some((p) => p === 'to' || p === '100%') ? declaracoesDe(q.corpo) : []));

/** As regras de `css` (os arquivos do app, na ordem), sem as que a captura nunca vê. */
export function lerFolha(css: string[] = arquivosNaOrdem().map((f) => readFileSync(f, 'utf8'))): Folha {
  const regras: Regra[] = [];
  const quadros = new Map<string, string[]>();
  let ordem = 0;
  const ler = (css: string, condicao: string, reduzido: boolean) => {
    for (const { cabeca, corpo } of blocos(css)) {
      if (cabeca.startsWith('@media')) {
        const consulta = cabeca.slice(6).trim();
        if (mediaVale(consulta)) ler(corpo, `${condicao}${cabeca} `, reduzido || /prefers-reduced-motion:\s*reduce/.test(consulta));
      } else if (cabeca.startsWith('@keyframes')) quadros.set(cabeca.slice('@keyframes'.length).trim(), ultimoQuadro(corpo));
      else if (cabeca.startsWith('@container') || cabeca.startsWith('@supports') || cabeca.startsWith('@layer')) ler(corpo, `${condicao}${cabeca} `, reduzido);
      else if (!cabeca.startsWith('@')) {
        const declaracoes = declaracoesDe(corpo);
        if (!declaracoes.length) continue;
        ordem++;
        for (const completo of partes(cabeca.replace(/\s+/g, ' '), ',')) {
          // os outros quatro estilos nunca entram na captura
          if (/\[data-estilo=/.test(completo.replace(/:not\([^()]*\)/g, ''))) continue;
          const tema = /\[data-theme=['"]?(dark|light)['"]?\]/.exec(completo.replace(/:not\([^()]*\)/g, ''))?.[1] ?? '';
          const semTema = completo.replace(/:not\(\[data-(theme|estilo)[^\]]*\]\)/g, '').replace(/\[data-theme=[^\]]*\]/g, '');
          if (SO_NO_GESTO.test(semTema.replace(/:not\([^()]*\)/g, ''))) continue;
          const pseudo = (semTema.match(PSEUDO) ?? []).join('');
          const seletor = semTema.replace(PSEUDO, '').trim().replace(/\s*([>+~])\s*/g, '$1').replace(/(^|[\s>+~])(?=$|[\s>+~])/g, '$1*') || '*';
          regras.push({ seletor, pseudo, condicao: `${condicao}${tema}`.trim(), declaracoes, peso: peso(completo), ordem, reduzido });
        }
      }
    }
  };
  for (const folha of css) ler(folha.replace(/\/\*[\s\S]*?\*\//g, ''), '', false);
  return { regras, quadros };
}

/** O que o elemento precisa ter para a regra casar: o id, a classe ou a marca do último pedaço do seletor. */
function chaveDo(seletor: string): string {
  const semDentro = seletor.replace(/\([^()]*(\([^()]*\))?[^()]*\)/g, '').replace(/\[[^\]]*\]/g, '');
  const ultimo = semDentro.split(/[\s>+~]+/).filter(Boolean).pop() ?? '';
  return /#[\w-]+/.exec(ultimo)?.[0] ?? /\.[\w-]+/.exec(ultimo)?.[0] ?? /^[a-z][\w-]*/i.exec(ultimo)?.[0].toLowerCase() ?? '*';
}

/** As classes e os ids que o seletor exige em algum elemento: o que está dentro de `:not()`, `:is()` e afins não conta. */
function exigidos(seletor: string): string[] {
  let s = seletor.replace(/\[[^\]]*\]/g, '');
  while (/:[\w-]+\([^()]*\)/.test(s)) s = s.replace(/:[\w-]+\([^()]*\)/g, '');
  return s.match(/[.#][\w-]+/g) ?? [];
}

/**
 * As regras por chave, para não testar o CSS inteiro em cada elemento: de um documento, ficam só as que pedem classes e
 * ids que ele tem, cada uma na chave do seu último pedaço.
 */
export function indexar(regras: Regra[]) {
  const prontas = regras.map((r) => ({ r, chave: chaveDo(r.seletor), exige: exigidos(r.seletor) }));
  return (documento: Document, comReduzido: boolean) => {
    const presentes = new Set<string>();
    for (const e of documento.querySelectorAll('*')) {
      for (const c of e.classList) presentes.add(`.${c}`);
      if (e.id) presentes.add(`#${e.id}`);
    }
    const porChave = new Map<string, Regra[]>();
    for (const { r, chave, exige } of prontas) {
      if ((r.reduzido && !comReduzido) || !exige.every((n) => presentes.has(n))) continue;
      const lista = porChave.get(chave);
      if (lista) lista.push(r);
      else porChave.set(chave, [r]);
    }
    /** As regras que casam com o elemento, na ordem em que a cascata as aplica. */
    return (e: Element): Regra[] => {
      const chaves = ['*', e.localName.toLowerCase(), ...[...e.classList].map((c) => `.${c}`), ...(e.id ? [`#${e.id}`] : [])];
      const casam = chaves.flatMap((k) =>
        (porChave.get(k) ?? []).filter((r) => {
          try {
            return e.matches(r.seletor);
          } catch {
            return true; // o seletor que o jsdom não entende conta como se casasse
          }
        }),
      );
      return casam.sort((a, b) => a.peso - b.peso || a.ordem - b.ordem);
    };
  };
}
