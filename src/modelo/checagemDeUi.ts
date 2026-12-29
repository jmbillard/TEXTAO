/* A checagem das regras de UI (#447): lê o CSS e o TSX de `src/ui` e acusa o que o `CLAUDE.md` proíbe, sem tela:
   - cor solta (hex, rgb, hsl... literal) fora da definição dos tokens;
   - "unha" (borda colorida grossa na esquerda do item);
   - check verde (o ícone check com a cor de sucesso);
   - imagem com width/height em % dentro de caixa com aspect-ratio (#537: no WebKit, trava a rolagem);
   - o `Rabisco` fora da barra do topo (as abas de dentro da página são sóbrias);
   - o `SeletorComIcones` com mais de 3 opções (com mais, a escolha vai na `EscolhaNoBalao`);
   - duração solta (o movimento anda nos tokens `--rapido`, `--medio`, `--dobra`, `--aceso`, `--tempo-do-realce`);
   - token definido duas vezes no mesmo bloco de tema (o de baixo apaga o de cima em silêncio).
   A lista de exceções conhecidas mora em `tests/ui-excecoes.ts`: o que já existe e quebra a regra fica lá, com o
   motivo, e a checagem só falha com coisa nova. Aqui só a leitura, sem arquivo. */

import { parseSync } from 'vite';

export type TipoDeAchado = 'cor-solta' | 'unha' | 'check-verde' | 'imagem-em-porcentagem' | 'rabisco-fora-do-topo' | 'seletor-com-mais-de-3' | 'duracao-solta' | 'token-repetido' | 'texto-fora-da-peca' | 'tamanho-da-bolinha' | 'escolha-a-mao';

export interface Achado {
  tipo: TipoDeAchado;
  arquivo: string;
  linha: number;
  /** o trecho que acusou (curto) */
  trecho: string;
}

/** O texto sem comentários (trocados por espaços, as quebras de linha ficam: a linha do achado continua certa). */
export function semComentarios(codigo: string, ehCss: boolean): string {
  let saida = '';
  let i = 0;
  const n = codigo.length;
  const branco = (s: string) => s.replace(/[^\n]/g, ' ');
  while (i < n) {
    const c = codigo[i];
    const d = codigo[i + 1];
    if (c === '/' && d === '*') {
      const fim = codigo.indexOf('*/', i + 2);
      const ate = fim < 0 ? n : fim + 2;
      saida += branco(codigo.slice(i, ate));
      i = ate;
    } else if (!ehCss && c === '/' && d === '/') {
      const fim = codigo.indexOf('\n', i);
      const ate = fim < 0 ? n : fim;
      saida += branco(codigo.slice(i, ate));
      i = ate;
    } else if (c === '"' || c === "'" || (!ehCss && c === '`')) {
      let j = i + 1;
      while (j < n && codigo[j] !== c) {
        if (codigo[j] === '\\') j++;
        if (ehCss && codigo[j] === '\n') break;
        j++;
      }
      saida += codigo.slice(i, j + 1);
      i = j + 1;
    } else {
      saida += c;
      i++;
    }
  }
  return saida;
}

const COR_LITERAL = /(?<![\w&-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])|(?<![\w-])(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch)\(/g;

/** Cada cor literal, com a linha (1) e o trecho. Fora: o `url(#id)` do SVG e o `href="#id"`, que não são cor. */
function coresLiterais(texto: string, soDigitosEmTsx: boolean): { linha: number; trecho: string }[] {
  const linhas = texto.split('\n');
  const achados: { linha: number; trecho: string }[] = [];
  linhas.forEach((l, i) => {
    for (const m of l.matchAll(COR_LITERAL)) {
      const antes = l.slice(0, m.index);
      if (/url\(\s*['"]?$/.test(antes) || /(?:href|id|htmlFor|to)\s*=\s*\{?['"]?$/.test(antes)) continue;
      // no TSX, `#123` só de dígitos é número de issue num texto, não cor (o `#000` e o `#111` são cor no CSS)
      if (soDigitosEmTsx && /^#\d{3,4}$/.test(m[0]) && m[0] !== '#000' && m[0] !== '#111' && m[0] !== '#222' && m[0] !== '#333') continue;
      achados.push({ linha: i + 1, trecho: l.slice(m.index, (m.index ?? 0) + 24).trim() });
    }
  });
  return achados;
}

/** A linha define um token (`--nome: valor`)? É onde a cor mora: a definição dos tokens. */
const defineToken = (linha: string) => /^\s*(?:[^{};]*[{;]\s*)?--[\w-]+\s*:/.test(linha);

/** Os arquivos em que a definição dos tokens pode levar cor literal. */
export const ARQUIVOS_DOS_TOKENS = ['estilos.css', 'estilosVisuais.css'];

export function acharCoresSoltas(arquivo: string, conteudo: string): Achado[] {
  const ehCss = arquivo.endsWith('.css');
  const texto = semComentarios(conteudo, ehCss);
  const base = arquivo.split('/').pop() ?? arquivo;
  const linhas = texto.split('\n');
  const dosTokens = ARQUIVOS_DOS_TOKENS.includes(base) && arquivo.endsWith(`src/${base}`);
  return coresLiterais(texto, !ehCss)
    .filter((a) => !(dosTokens && defineToken(linhas[a.linha - 1])))
    .map((a) => ({ tipo: 'cor-solta' as const, arquivo, ...a }));
}

/** Uma duração escrita à mão (`0.2s`, `180ms`); o zero (`0s`, o `transition-delay` que só espera o fim) não conta. */
const DURACAO_LITERAL = /(?<![\w.-])(\d*\.?\d+)m?s\b/g;
const temDuracao = (valor: string) => [...valor.matchAll(DURACAO_LITERAL)].some((m) => Number(m[1]) > 0);

/**
 * Duração solta: o movimento anda nos tokens (CLAUDE.md, "toda mudança de estado anima… nas durações dos tokens").
 * - no CSS, `transition` e `animation` (e as `-duration` e `-delay`) com o tempo escrito à mão;
 * - no TS e no TSX, o `duration: 300` do `animate()` e o `transition`/`animation` do estilo em linha com o tempo.
 * A definição do token (`--rapido: 0.15s`) não conta: ela é o lugar do tempo.
 */
export function acharDuracoesSoltas(arquivo: string, conteudo: string): Achado[] {
  const ehCss = arquivo.endsWith('.css');
  const texto = semComentarios(conteudo, ehCss);
  const achados: Achado[] = [];
  texto.split('\n').forEach((l, i) => {
    const push = (trecho: string) => achados.push({ tipo: 'duracao-solta', arquivo, linha: i + 1, trecho: trecho.trim().slice(0, 60) });
    if (ehCss) {
      for (const m of l.matchAll(/(?<![\w-])(?:transition|animation)(?:-duration|-delay)?\s*:\s*([^;}]*)/g)) if (temDuracao(m[1])) push(m[0]);
      return;
    }
    for (const m of l.matchAll(/\bduration\s*:\s*(\d*\.?\d+)(?![\w.])/g)) if (Number(m[1]) > 0) push(m[0]);
    for (const m of l.matchAll(/\b(?:transition|animation)(?:Duration|Delay)?\s*:\s*(['"`])([^'"`]*)\1/g)) if (temDuracao(m[2])) push(m[0]);
  });
  return achados;
}

/** O token (`--nome`) definido duas vezes no mesmo bloco de tema (o `:root`, com ou sem `[data-…]`): a segunda definição
    apaga a primeira sem avisar. Dois blocos com o mesmo seletor, no mesmo arquivo e na mesma `@media`, valem por um. */
export function acharTokensRepetidos(arquivo: string, conteudo: string): Achado[] {
  if (!arquivo.endsWith('.css')) return [];
  const texto = semComentarios(conteudo, true);
  const achados: Achado[] = [];
  const definidos = new Set<string>();
  const abertos: string[] = [];
  // o que abre um bloco, o que fecha, e a definição de um token
  for (const m of texto.matchAll(/([^{};]*)\{|\}|(--[\w-]+)\s*:[^;{}]*/g)) {
    if (m[0] === '}') abertos.pop();
    else if (m[0].endsWith('{')) abertos.push(m[1].trim().replace(/\s+/g, ' '));
    else if (abertos.at(-1)?.startsWith(':root')) {
      const chave = `${abertos.join(' > ')} > ${m[2]}`;
      if (definidos.has(chave)) achados.push({ tipo: 'token-repetido', arquivo, linha: texto.slice(0, m.index).split('\n').length, trecho: m[0].trim().slice(0, 60) });
      definidos.add(chave);
    }
  }
  return achados;
}

/** "Unha": `border-left`/`border-inline-start` de 2px ou mais com cor, e `box-shadow: inset Npx 0 0` (N >= 2) em item.
    O filete de 1px (`--regua`) é régua, não unha. */
export function acharUnhas(arquivo: string, conteudo: string): Achado[] {
  const ehCss = arquivo.endsWith('.css');
  const texto = semComentarios(conteudo, ehCss);
  const achados: Achado[] = [];
  texto.split('\n').forEach((l, i) => {
    const push = (trecho: string) => achados.push({ tipo: 'unha', arquivo, linha: i + 1, trecho: trecho.trim().slice(0, 60) });
    // border-left: 3px solid x  |  border-inline-start: ...  |  borderLeft: '3px solid x' (no JSX)
    for (const m of l.matchAll(/(?:border-left|border-inline-start|borderLeft|borderInlineStart)(?!-)\s*[:=]\s*([^;}\n]*)/g)) {
      const v = m[1].replace(/['"`,]/g, ' ').trim();
      const px = /(\d*\.?\d+)\s*px/.exec(v);
      if (/^(?:0|none|transparent)\b/.test(v) || /^0\s/.test(v)) continue;
      if (px && Number(px[1]) < 2) continue;
      if (!px && /^(?:var\(|inherit|unset|initial)/.test(v) && !/(?:thick|medium)/.test(v)) continue;
      if (!px) continue;
      push(m[0]);
    }
    // border-left-width: 3px  |  border-inline-start-width
    for (const m of l.matchAll(/(?:border-left-width|border-inline-start-width|borderLeftWidth|borderInlineStartWidth)\s*[:=]\s*['"]?(\d*\.?\d+)\s*(?:px)?/g)) if (Number(m[1]) >= 2) push(m[0]);
    // box-shadow: inset 3px 0 0 cor
    for (const m of l.matchAll(/(?:box-shadow|boxShadow)\s*[:=]\s*['"`]?\s*inset\s+(-?\d*\.?\d+)px\s+0(?:px)?\s+0(?:px)?\b/g)) if (Number(m[1]) >= 2) push(m[0]);
  });
  return achados;
}

/** Os arquivos da barra do topo, o único lugar do `Rabisco` (o caminho aberto, nos `CaminhosDoTopo`). */
export const ARQUIVOS_DO_TOPO = ['src/ui/SeletorDeArea.tsx'];

/** O risco à mão fora da barra do topo (#635): o `<Rabisco />`; um `<svg>` com classe (em texto ou em template) de
    risco, rabisco ou traço (`risco`, `risco-titulo`, `sug-traco`), também entre chaves (`{"risco"}`) e depois de um
    atributo com seta (`ref={(e) => …}`, #638); e qualquer `<Riscado>` que não seja o do texto riscado
    (`Riscado.tsx`, que diz que a coisa está feita ou saiu). As abas de dentro da página (a `AbaDaLista`, as
    `AbasDeTexto`) e as telas são sóbrias. */
export function acharRabiscosForaDoTopo(arquivo: string, conteudo: string): Achado[] {
  if (!arquivo.endsWith('.tsx') || ARQUIVOS_DO_TOPO.includes(arquivo)) return [];
  const texto = semComentarios(conteudo, false);
  const oDoTextoRiscado = /import\s*\{[^}]*\bRiscado\b[^}]*\}\s*from\s*['"][^'"]*\/Riscado['"]/.test(texto);
  const padroes = [/<Rabisco\b[^>]*>/g, /<svg\b(?:=>|[^>])*?\sclassName=(?:"|'|\{["'`])(?:[^"'`]*\s)?(?:[\w-]*-)?(?:risco|rabisco|traco)(?![a-z])(?:=>|[^>])*>/g, ...(oDoTextoRiscado ? [] : [/<Riscado\b[^>]*>/g])];
  return padroes
    .flatMap((p) => [...texto.matchAll(p)])
    .map((m): Achado => ({ tipo: 'rabisco-fora-do-topo', arquivo, linha: texto.slice(0, m.index ?? 0).split('\n').length, trecho: m[0].slice(0, 60) }))
    .sort((a, b) => a.linha - b.linha);
}

/** Quantos itens tem a lista literal que abre em `texto[inicio]` (`[a, b, c]`): as vírgulas do primeiro nível, sem as
    de dentro de chaves, parênteses e textos; null se ali não abre uma lista. */
function itensDaLista(texto: string, inicio: number): number | null {
  if (texto[inicio] !== '[') return null;
  let fundo = 0;
  let virgulas = 0;
  let algo = false;
  for (let i = inicio; i < texto.length; i++) {
    const c = texto[i];
    if (c === "'" || c === '"' || c === '`') {
      const fim = texto.indexOf(c, i + 1);
      if (fim < 0) return null;
      i = fim;
      algo = true;
      continue;
    }
    if ('[({'.includes(c)) fundo++;
    else if (')]}'.includes(c)) {
      fundo--;
      if (fundo === 0) return algo ? virgulas + 1 : 0;
    } else if (fundo === 1 && c === ',') {
      // a vírgula do fim (`[a, b,]`) não abre item
      if (/^\s*\]/.test(texto.slice(i + 1))) continue;
      virgulas++;
    } else if (fundo === 1 && !/\s/.test(c)) algo = true;
    if (fundo > 1) algo = true;
  }
  return null;
}

/** As opções que a expressão dá, quando dá para saber sem rodar: a lista escrita ali, a constante do mesmo arquivo que
    guarda uma lista, ou o `.map(` de uma delas. Fora isso (o que vem de outro arquivo, o `.filter`), null. */
function opcoesDaExpressao(texto: string, expressao: string, fundo = 0): number | null {
  const e = expressao.trim();
  if (e.startsWith('[')) return itensDaLista(e, 0);
  const m = /^([A-Za-z_$][\w$]*)(\.map\()?/.exec(e);
  if (!m || fundo > 3 || (e.length > m[1].length && !m[2])) return null;
  const def = new RegExp(`(?:const|let)\\s+${m[1]}\\b[^=]*=\\s*`).exec(texto);
  if (!def) return null;
  const valor = texto.slice(def.index + def[0].length);
  return valor.startsWith('[') ? itensDaLista(valor, 0) : opcoesDaExpressao(texto, valor.split(/[;\n]/)[0], fundo + 1);
}

/** O `SeletorComIcones` serve para até 3 opções; com mais, a escolha vai na `EscolhaNoBalao`. Conta as opções que dá
    para contar sem rodar (veja `opcoesDaExpressao`). */
export function acharSeletoresComMaisDeTres(arquivo: string, conteudo: string): Achado[] {
  if (!arquivo.endsWith('.tsx')) return [];
  const texto = semComentarios(conteudo, false);
  const achados: Achado[] = [];
  for (const m of texto.matchAll(/<SeletorComIcones\b/g)) {
    const i = m.index ?? 0;
    const abre = texto.indexOf('opcoes={', i);
    const fimDaTag = texto.indexOf('/>', i);
    if (abre < 0 || (fimDaTag >= 0 && abre > fimDaTag)) continue;
    let fundo = 0;
    let fim = abre + 'opcoes='.length;
    for (; fim < texto.length; fim++) {
      if (texto[fim] === '{') fundo++;
      else if (texto[fim] === '}' && --fundo === 0) break;
    }
    const n = opcoesDaExpressao(texto, texto.slice(abre + 'opcoes={'.length, fim));
    if (n !== null && n > 3) achados.push({ tipo: 'seletor-com-mais-de-3', arquivo, linha: texto.slice(0, i).split('\n').length, trecho: `${n} opções: ${texto.slice(abre, fim + 1).slice(0, 50)}` });
  }
  return achados;
}

/** "Check verde": o ícone `certo` (ou o glifo ✓) na cor de sucesso. No CSS, a regra que fala do certo/✓ e põe `--ok`
    (ou verde); no TSX, o `<Icone nome="certo" />` com a cor `--ok` no mesmo elemento. */
export function acharChecksVerdes(arquivo: string, conteudo: string): Achado[] {
  const ehCss = arquivo.endsWith('.css');
  const texto = semComentarios(conteudo, ehCss);
  const achados: Achado[] = [];
  const corVerde = /(?:^|[;\s{(])(?:color|fill|stroke|background(?:-color)?)\s*[:=]\s*[^;}]*(?:var\(\s*--(?:ok|sucesso|verde|success|etapa-entregue)\b|\b(?:green|lime|limegreen)\b)/i;
  const linhaDe = (i: number) => texto.slice(0, i).split('\n').length;
  if (ehCss) {
    for (const m of texto.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const [, seletor, corpo] = m;
      const falaDoCerto = /(?:^|[\s.#>+~,_-])(?:certo|check|icone-certo|icone-check)(?![\w])/i.test(seletor) || /content\s*:\s*['"][✓✔]/.test(corpo);
      if (falaDoCerto && corVerde.test(corpo)) achados.push({ tipo: 'check-verde', arquivo, linha: linhaDe((m.index ?? 0) + seletor.length - seletor.trimStart().length + 1), trecho: seletor.trim().slice(0, 60) });
    }
  } else {
    for (const m of texto.matchAll(/<Icone\b[^>]*?nome=(?:\{)?['"]certo['"][^>]*>/g)) if (corVerde.test(m[0]) || /(?:color|stroke|fill)['"]?\s*[:=]\s*\{?['"`]?(?:green|lime)/i.test(m[0]) || /var\(\s*--ok\b/.test(m[0])) achados.push({ tipo: 'check-verde', arquivo, linha: linhaDe(m.index ?? 0), trecho: m[0].slice(0, 60) });
  }
  return achados;
}

/** As regras de um CSS sem comentários: cada seletor (separado por vírgula), o corpo e a linha onde a regra começa. */
function regrasDoCss(conteudo: string): { seletores: string[]; corpo: string; linha: number }[] {
  const texto = semComentarios(conteudo, true);
  return [...texto.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => {
    const inicio = (m.index ?? 0) + m[1].length - m[1].trimStart().length;
    return { seletores: m[1].split(',').map((x) => x.trim()), corpo: m[2], linha: texto.slice(0, inicio).split('\n').length };
  });
}

/** As classes da última parte do seletor: em `.grade[data-x] .capa:hover`, a `capa`. */
const classesDoFim = (seletor: string) => [...(seletor.split(/[\s>+~]+/).pop() ?? '').replace(/\[[^\]]*\]|::?[\w-]+(?:\([^)]*\))?/g, '').matchAll(/\.([\w-]+)/g)].map((m) => m[1]);

/** As classes das caixas com `aspect-ratio` (a altura sai da largura), de todas as regras do CSS. */
export function caixasComProporcao(conteudo: string): string[] {
  return regrasDoCss(conteudo)
    .filter((r) => /(?:^|[;\s])aspect-ratio\s*:\s*(?!auto\b)[\d.]/.test(r.corpo))
    .flatMap((r) => r.seletores.flatMap(classesDoFim));
}

/** #537: a imagem com `width: 100%; height: 100%` dentro de uma caixa com `aspect-ratio` faz o WebKit (o Safari do
    iPhone) travar a rolagem a cada imagem que carrega. Com `position: absolute; inset: 0`, os 100% passam a se medir pela
    caixa e a trava some. `caixas`: as de `caixasComProporcao`, de todos os arquivos. */
export function acharImagensEmPorcentagem(arquivo: string, conteudo: string, caixas: Set<string>): Achado[] {
  return regrasDoCss(conteudo)
    .filter((r) => /(?:^|[;\s])width\s*:\s*100%/.test(r.corpo) && /(?:^|[;\s])height\s*:\s*100%/.test(r.corpo) && !/position\s*:\s*absolute/.test(r.corpo))
    .flatMap((r) => {
      const seletor = r.seletores.find((x) => {
        const partes = x.split(/[\s>+~]+/);
        return /^img\b/.test(partes[partes.length - 1]) && partes.length > 1 && classesDoFim(partes.slice(0, -1).join(' ')).some((c) => caixas.has(c));
      });
      return seletor ? [{ tipo: 'imagem-em-porcentagem' as const, arquivo, linha: r.linha, trecho: seletor.slice(0, 60) }] : [];
    });
}

/** Os componentes exportados de um arquivo `.tsx` (as funções e constantes que começam com maiúscula e são JSX). */
export function componentesExportados(conteudo: string): string[] {
  const nomes = new Set<string>();
  for (const m of conteudo.matchAll(/^export\s+(?:default\s+)?(?:async\s+)?function\s+([A-Z]\w*)/gm)) nomes.add(m[1]);
  for (const m of conteudo.matchAll(/^export\s+const\s+([A-Z][A-Za-z0-9]*)\s*(?::[^=]+)?=\s*(?:\(|memo\(|forwardRef|function|<)/gm)) nomes.add(m[1]);
  return [...nomes];
}

/** O catálogo cita o nome (entre crases)? */
export function nomesDoCatalogo(md: string): Set<string> {
  return new Set([...md.matchAll(/`([^`]+)`/g)].map((m) => m[1].replace(/^\./, '')));
}

/** A peça do texto dentro da bolinha: só ela escreve iniciais na tela. */
export const ARQUIVO_DO_TEXTO_DA_BOLINHA = 'src/ui/TextoDaBolinha.tsx';

/** As bolinhas com texto dentro: a classe do elemento que tem o fundo e o raio. */
export const BOLINHAS_COM_TEXTO = [
  'cu-bolinha', 'prod-bolinha-resto', 'pa-bolinha-resto', 'pauta-avatar', 'comentario-avatar', 'perfil-avatar', 'prod-grupo-retrato', 'cfg-pessoa-av',
  'presente', 'cu-foto', 'cfg-ajuda', 'cfg-dia-do-padrao', 'cfg-teams-dia', 'prod-conta', 'coluna-n', 'decup-n', 'lt-n', 'comentario-numero', 'pino-na-folha', 'regua-pino',
  'campanha-mais', 'escrita-comentar-conta', 'botao-atalhos', 'b',
] as const;
const DA_BOLINHA = new RegExp(`\\.(?:${BOLINHAS_COM_TEXTO.join('|')})(?![\\w-])`);

const linhaDe = (texto: string, i: number) => texto.slice(0, i).split('\n').length;

/** Um pedaço da árvore do código (ESTree, do `parseSync` do Vite). */
interface No {
  type: string;
  start: number;
  end: number;
  [campo: string]: unknown;
}
const filhosDe = (n: No): No[] => Object.values(n).flat().filter((f): f is No => typeof (f as No | null)?.type === 'string');

/** As classes do elemento, em aspas ou crases, com as das expressões. */
function classesDe(abertura: No): string[] {
  const textos: string[] = [];
  const ler = (n: No) => {
    if (n.type === 'Literal') textos.push(String(n.value));
    if (n.type === 'TemplateElement') textos.push((n.value as { raw: string }).raw);
    filhosDe(n).forEach(ler);
  };
  for (const a of abertura.attributes as No[]) if ((a.name as No | undefined)?.name === 'className' && a.value) ler(a.value as No);
  return textos.join(' ').split(/\s+/);
}

/** A expressão põe texto na tela? O elemento, o vazio e o `children` repassado não; de `a ? b : c` e `a && b`, valem os ramos,
    e a constante vale pelo que guarda. */
function escreveTexto(e: No, conteudo: string, constantes: Map<string, No>): boolean {
  const ramo = (campo: string) => escreveTexto(e[campo] as No, conteudo, constantes);
  const guardado = e.type === 'Identifier' && constantes.get(e.name as string);
  if (guardado) return escreveTexto(guardado, conteudo, new Map());
  if (e.type === 'ParenthesizedExpression') return ramo('expression');
  if (e.type === 'ConditionalExpression') return ramo('consequent') || ramo('alternate');
  if (e.type === 'LogicalExpression') return ramo('right') || (e.operator !== '&&' && ramo('left'));
  return !['JSXElement', 'JSXFragment', 'JSXEmptyExpression'].includes(e.type) && !/^(?:null|undefined|true|false|(?:\w+\.)?children)$/.test(conteudo.slice(e.start, e.end));
}

/**
 * O texto de bolinha escrito fora do `TextoDaBolinha`, no TSX: o texto ou o `{…}` direto numa bolinha conhecida, as
 * iniciais (a chamada de `iniciais(…)` ou a conta à mão, `.map((x) => x[0])`) fora do `texto` da peça, e as classes
 * antigas `iniciais` e `algarismos`. A função que só devolve as iniciais (`const iniciaisDe = …`) passa.
 */
export function acharTextoForaDaBolinha(arquivo: string, conteudo: string): Achado[] {
  if (arquivo === ARQUIVO_DO_TEXTO_DA_BOLINHA) return [];
  const programa = parseSync(arquivo, conteudo).program as unknown as No;
  const constantes = new Map<string, No>();
  const guardar = (n: No) => {
    if (n.type === 'VariableDeclarator' && n.init) constantes.set(conteudo.slice((n.id as No).start, (n.id as No).end), n.init as No);
    filhosDe(n).forEach(guardar);
  };
  guardar(programa);
  const achados = new Map<number, Achado>();
  const acusar = (n: No) => {
    const linha = linhaDe(conteudo, n.start);
    if (!achados.has(linha)) achados.set(linha, { tipo: 'texto-fora-da-peca', arquivo, linha, trecho: conteudo.slice(n.start, n.start + 60).split('\n')[0].trim() });
  };
  const ver = (n: No, naPeca: boolean, naFuncao: boolean) => {
    const codigo = (m: unknown) => conteudo.slice((m as No).start, (m as No).end);
    if (n.type === 'JSXElement') {
      const abertura = n.openingElement as No;
      const classes = classesDe(abertura);
      if (classes.some((c) => c === 'iniciais' || c === 'algarismos')) acusar(n);
      if (classes.some((c) => (BOLINHAS_COM_TEXTO as readonly string[]).includes(c)))
        for (const f of n.children as No[]) if (f.type === 'JSXText' ? String(f.value).trim() : f.type === 'JSXExpressionContainer' && escreveTexto(f.expression as No, conteudo, constantes)) acusar(f.type === 'JSXText' ? n : f);
      naPeca = codigo(abertura.name) === 'TextoDaBolinha';
    }
    if (n.type === 'VariableDeclarator' && /^iniciais/.test(codigo(n.id))) naFuncao = true;
    if (n.type === 'CallExpression' && !naPeca && (/^iniciais/.test(codigo(n.callee)) || (!naFuncao && /\.map\(\(?(\w+)\)?\s*=>\s*\1(?:\[0\]|\.charAt\(0\))\)$/.test(codigo(n))))) acusar(n);
    for (const f of filhosDe(n)) ver(f, naPeca, naFuncao);
  };
  ver(programa, false, false);
  return [...achados.values()];
}

/** O `TextoDaBolinha` numa bolinha que o `BOLINHAS_COM_TEXTO` não conhece: o CSS dela escaparia da checagem do tamanho. */
export function acharBolinhasSemNome(arquivo: string, conteudo: string): Achado[] {
  const texto = semComentarios(conteudo, false);
  return [...texto.matchAll(/<TextoDaBolinha\b/g)]
    .filter((m) => {
      const classes = [...texto.slice(0, m.index).matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`|\{?'([^']*)')/g)].at(-1);
      return !(classes?.[1] ?? classes?.[2] ?? classes?.[3] ?? '').split(/[^\w-]+/).some((c) => (BOLINHAS_COM_TEXTO as readonly string[]).includes(c));
    })
    .map((m) => ({ tipo: 'texto-fora-da-peca' as const, arquivo, linha: linhaDe(texto, m.index), trecho: texto.slice(m.index, m.index + 60).split('\n')[0] }));
}

/** O tamanho da letra ou da caixa de uma bolinha com texto escrito direto, sem as opções da peça (`--bolinha`, `--letra`,
    `--folga` e `--entre-letras`) ou sem o `round(…, var(--pixel-da-tela))`, que dá à caixa pixels inteiros da tela. Vale o zero, o que só tira a pílula de volta (`padding: 0`). */
export function acharTamanhosDeBolinhaPorFora(arquivo: string, conteudo: string): Achado[] {
  const texto = semComentarios(conteudo, true);
  const achados: Achado[] = [];
  for (const m of texto.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const daBolinha = m[1].split(/,(?![^()]*\))/).some((s) => {
      const ultimo = s.trim().split(/[\s>+~]+(?![^()]*\))/).at(-1) ?? '';
      return !ultimo.includes('::') && (DA_BOLINHA.test(ultimo) || /\.(?:texto-da-bolinha)(?![\w-])/.test(ultimo));
    });
    if (!daBolinha || /^\s*\.texto-da-bolinha\s*$/.test(m[1])) continue;
    for (const d of m[2].matchAll(/(?<![\w-])(?:(?:min-|max-)?(?:width|height|block-size|inline-size)|scale|zoom|font|font-size|line-height|letter-spacing|text-indent|padding(?:-[a-z]+)*)\s*:\s*([^;]+)/g))
      if (!/round\(var\(--(?:bolinha|folga)\b|var\(--(?:letra|entre-letras)\b/.test(d[1]) && !/^0(?:\s+0)*\s*$/.test(d[1])) achados.push({ tipo: 'tamanho-da-bolinha', arquivo, linha: linhaDe(texto, m.index + m[1].length + 1 + d.index), trecho: d[0].trim().slice(0, 60) });
  }
  return achados;
}

/** A escolha de uma feita à mão com botões de texto (`.cats`, `.cfg-editor-onde` num `radiogroup`) foge do
    `SeletorComIcones` e da `EscolhaNoBalao`, e a conta das 3 opções nem a vê. */
export function acharEscolhasAMao(arquivo: string, conteudo: string): Achado[] {
  if (!arquivo.endsWith('.tsx')) return [];
  const linhas = semComentarios(conteudo, false).split('\n');
  // os atributos em qualquer ordem, na mesma linha, e a classe junto de outras
  const aMao = (l: string) => /role="radiogroup"/.test(l) && /className=(?:"|\{[`'"])(?:[^"`'}]*\s)?(?:cats|cfg-editor-onde)(?![\w-])/.test(l);
  return linhas.flatMap((l, i) => (aMao(l) ? [{ tipo: 'escolha-a-mao' as const, arquivo, linha: i + 1, trecho: l.trim().slice(0, 80) }] : []));
}
