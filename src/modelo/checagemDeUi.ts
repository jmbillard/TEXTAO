/* A checagem das regras de UI (#447): lê o CSS e o TSX de `src/ui` e acusa o que o `CLAUDE.md` proíbe, sem tela:
   - cor solta (hex, rgb, hsl... literal) fora da definição dos tokens;
   - "unha" (borda colorida grossa na esquerda do item);
   - check verde (o ícone check com a cor de sucesso).
   A lista de exceções conhecidas mora em `tests/ui-excecoes.ts`: o que já existe e quebra a regra fica lá, com o
   motivo, e a checagem só falha com coisa nova. Aqui só a leitura, sem arquivo. */

export type TipoDeAchado = 'cor-solta' | 'unha' | 'check-verde';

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
