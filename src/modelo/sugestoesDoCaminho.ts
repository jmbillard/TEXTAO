/* O autocompletar do campo de caminho (#244). Depois de \ ou /, as próximas pastas possíveis, tiradas dos caminhos que
   o PROMeiro já conhece (as referências: os das outras atrações, os da regra de cada área e os projetos que o Padeiro
   registrou); depois de {, os tokens (tokensDoCaminho.ts), com o valor de exemplo para a atração aberta. O PROMeiro não
   lê o servidor de arquivos: as sugestões vêm só do que ele já conhece. Regra pura; só sintaxe que o Node apaga. */

import { TOKENS, preencherTokens, temTokens, valoresDosTokens, type ContextoDosTokens } from './tokensDoCaminho.ts';

export interface SugestaoDoCaminho {
  /** o que entra no campo */
  valor: string;
  /** o que a lista mostra */
  rotulo: string;
  /** o valor de exemplo (o token, a pasta com token) ou o que o token é */
  nota?: string;
  tipo: 'pasta' | 'token';
}

export interface SugestoesDoCaminho {
  tipo: 'pastas' | 'tokens';
  /** o trecho do texto que a escolha troca: de `de` até o cursor */
  de: number;
  opcoes: SugestaoDoCaminho[];
}

/** O caminho como se compara: quantas barras no começo (2: a rede; 1: a raiz; 0: um pedaço) e as pastas, sem caixa. */
function emPastas(caminho: string) {
  const lead = /^[\\/]*/.exec(caminho)![0].length;
  return { lead: Math.min(lead, 2), pastas: caminho.slice(lead).split(/[\\/]+/).filter(Boolean) };
}
const igual = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'accent' }) === 0;
const comeca = (texto: string, inicio: string) => texto.toLocaleLowerCase('pt-BR').startsWith(inicio.toLocaleLowerCase('pt-BR'));

/** As próximas pastas depois do que se digitou até a última barra, as mais comuns primeiro (e pelo nome). */
function proximasPastas(digitado: string, fragmento: string, referencias: readonly string[], contexto: ContextoDosTokens): SugestaoDoCaminho[] {
  const d = emPastas(digitado);
  const conta = new Map<string, { rotulo: string; n: number }>();
  for (const r of new Set(referencias)) {
    const ref = emPastas(r);
    if (ref.lead !== d.lead || ref.pastas.length <= d.pastas.length) continue;
    if (!d.pastas.every((p, i) => igual(p, ref.pastas[i]))) continue;
    const prox = ref.pastas[d.pastas.length];
    // a pasta já digitada inteira não tem o que completar
    if (!comeca(prox, fragmento) || igual(prox, fragmento)) continue;
    const chave = prox.toLocaleLowerCase('pt-BR');
    const atual = conta.get(chave);
    if (atual) atual.n++;
    else conta.set(chave, { rotulo: prox, n: 1 });
  }
  return [...conta.values()]
    .sort((a, b) => b.n - a.n || a.rotulo.localeCompare(b.rotulo, 'pt-BR'))
    .map(({ rotulo }) => {
      const nota = temTokens(rotulo) ? preencherTokens(rotulo, contexto) : '';
      return { valor: rotulo, rotulo, ...(nota && nota !== rotulo ? { nota } : {}), tipo: 'pasta' as const };
    });
}

/** Os começos dos caminhos conhecidos (#294), para o campo ainda sem barra: as barras do começo e a primeira pasta (o
    servidor, o volume), com a barra no fim, para as pastas seguintes já se oferecerem; a barra normal e a invertida do
    mesmo começo contam como um só, os mais comuns primeiro. */
function comecosConhecidos(fragmento: string, referencias: readonly string[]): SugestaoDoCaminho[] {
  const conta = new Map<string, { rotulo: string; sep: string; n: number }>();
  for (const r of new Set(referencias)) {
    const ref = emPastas(r);
    const primeira = ref.pastas[0];
    if (!primeira || !comeca(primeira, fragmento) || igual(primeira, fragmento)) continue;
    const sep = /^[\\/]*/.exec(r)![0][0] ?? (r.includes('/') && !r.includes('\\') ? '/' : '\\');
    const chave = `${ref.lead}|${primeira.toLocaleLowerCase('pt-BR')}`;
    const atual = conta.get(chave);
    if (atual) atual.n++;
    else conta.set(chave, { rotulo: sep.repeat(ref.lead) + primeira, sep, n: 1 });
  }
  return [...conta.values()].sort((a, b) => b.n - a.n || a.rotulo.localeCompare(b.rotulo, 'pt-BR')).map(({ rotulo, sep }) => ({ valor: rotulo + sep, rotulo, tipo: 'pasta' as const }));
}

/** Os tokens que combinam com o que se digitou depois da chave: os que começam assim, depois os que têm no meio. */
function tokensQueCombinam(fragmento: string, contexto: ContextoDosTokens): SugestaoDoCaminho[] {
  const f = fragmento.toLowerCase();
  const valores = valoresDosTokens(contexto);
  const lista = [...TOKENS.filter((t) => t.nome.startsWith(f)), ...TOKENS.filter((t) => !t.nome.startsWith(f) && t.nome.includes(f))];
  return lista.map((t) => ({ valor: `{${t.nome}}`, rotulo: `{${t.nome}}`, nota: valores[t.nome] || t.descricao, tipo: 'token' as const }));
}

/**
 * As sugestões no ponto do cursor: os tokens depois de uma chave aberta; as pastas depois de uma barra. null quando não
 * há o que sugerir.
 * @param referencias os caminhos conhecidos (inteiros ou pedaços), de onde saem as pastas
 * @param contexto a atração aberta, para o valor de exemplo dos tokens
 * @param primeiras caminhos cujas pastas vêm no alto da lista, antes das conhecidas, na ordem dada (a pasta com o
 *   nome da própria atração)
 */
export function sugestoesDoCaminho({ texto, cursor, referencias, contexto = {}, limite = 12, primeiras = [] }: { texto: string; cursor: number; referencias: readonly string[]; contexto?: ContextoDosTokens; limite?: number; primeiras?: readonly string[] }): SugestoesDoCaminho | null {
  const antes = texto.slice(0, cursor);
  const chave = antes.lastIndexOf('{');
  if (chave > antes.lastIndexOf('}') && /^\w*$/.test(antes.slice(chave + 1))) {
    const opcoes = tokensQueCombinam(antes.slice(chave + 1), contexto).slice(0, limite);
    return opcoes.length ? { tipo: 'tokens', de: chave, opcoes } : null;
  }
  const barra = Math.max(antes.lastIndexOf('\\'), antes.lastIndexOf('/'));
  if (barra < 0) {
    // #294: sem barra ainda, os começos conhecidos pelo que se digitou (o campo vazio não abre nada sozinho)
    if (!antes.trim()) return null;
    const opcoes = comecosConhecidos(antes, referencias).slice(0, limite);
    return opcoes.length ? { tipo: 'pastas', de: 0, opcoes } : null;
  }
  const [digitado, fragmento] = [antes.slice(0, barra + 1), antes.slice(barra + 1)];
  const noAlto = primeiras.flatMap((p) => proximasPastas(digitado, fragmento, [p], contexto));
  const opcoes = [...noAlto, ...proximasPastas(digitado, fragmento, referencias, contexto).filter((o) => !noAlto.some((a) => igual(a.valor, o.valor)))].slice(0, limite);
  return opcoes.length ? { tipo: 'pastas', de: barra + 1, opcoes } : null;
}

/** O texto com a escolha no lugar do que se digitou, e onde o cursor fica (no fim dela). O token não duplica a chave
    fechada que já estava logo depois do cursor. */
export function aplicarSugestao(texto: string, cursor: number, s: SugestoesDoCaminho, opcao: SugestaoDoCaminho): { texto: string; cursor: number } {
  let ate = cursor;
  if (s.tipo === 'tokens') {
    const resto = /^\w*\}?/.exec(texto.slice(cursor))![0];
    ate += resto.endsWith('}') ? resto.length : 0;
  }
  const novo = texto.slice(0, s.de) + opcao.valor + texto.slice(ate);
  return { texto: novo, cursor: s.de + opcao.valor.length };
}

/** O começo fixo de uma fórmula de caminho do Teable antes do campo (só os textos entre aspas, com a barra invertida
    que ela escreve em dobro); '' quando antes do campo vem outro campo. */
function comecoFixo(formula: string, campo: string): string | null {
  let fixo = '';
  for (const p of formula.split('&').map((x) => x.trim())) {
    const aspas = /^"(.*)"$/s.exec(p);
    if (aspas) fixo += aspas[1].replace(/\\\\/g, '\\');
    else return p === `{${campo}}` ? fixo : null;
  }
  return null;
}

/**
 * As referências de um campo das pastas da atração: os caminhos conhecidos inteiros (para quem digita o caminho
 * todo), o pedaço deles que vem depois do começo fixo da fórmula do campo (para quem digita só o pedaço) e o que as
 * outras atrações escrevem no mesmo campo.
 */
export function referenciasDoCampo({ formula, campo, caminhos, valores }: { formula: string; campo: string; caminhos: readonly string[]; valores: readonly string[] }): string[] {
  const fixo = formula ? comecoFixo(formula, campo) : null;
  const doFixo = fixo ? caminhos.filter((c) => comeca(c.replace(/\//g, '\\'), fixo.replace(/\//g, '\\')) && c.length > fixo.length).map((c) => c.slice(fixo.length).replace(/^[\\/]+/, '')) : [];
  return [...new Set([...caminhos, ...doFixo, ...valores].map((x) => x.trim()).filter(Boolean))];
}
