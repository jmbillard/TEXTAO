/* Os tokens dos caminhos (#244): o mesmo vocabulário e o mesmo significado dos tipos de projeto do Padeiro (a aba
   PROJETO da configuração dele; o fillPattern de extension/client/js/attractions.js e o fillWhat de project.js), para
   os dois darem sempre o mesmo caminho. Valem nas pastas da atração (o que o cadastro escreve), na regra das bases da
   edição e nas pastas dos filmes. O PROMeiro acrescenta os que só ele tem: {claquete}, {praca} e {edit}.

   A única diferença de propósito: o Padeiro sempre tem a atração na hora de preencher; o PROMeiro, não (o card sem
   atração). Aqui, o token sem valor no contexto fica como está ({atracao}), e quem mostra marca o que falta.
   Regra pura, sem rede e sem relógio (o `agora` vem de fora); só sintaxe que o Node apaga (o servidor usa). */

import { lembrarPeloTexto } from './lembrar.ts';
import { nomeSemOCodigo } from './versoesDoRoteiro.ts';

export type PastaDaEdicao = 'EDIT RJ' | 'EDIT SP';

/** A pasta da edição pela praça ({edit}): só a SP vai para EDIT SP; as outras (e a claquete sem praça), para EDIT RJ. */
export const pastaDaEdicao = (praca: string): PastaDaEdicao => (praca.trim().toUpperCase() === 'SP' ? 'EDIT SP' : 'EDIT RJ');

/** O nome de uma pasta da claquete ({claquete}, #220): em maiúsculas, com o acento, sem o que o Windows recusa no nome
    (a barra da data vira hífen; aspas, dois-pontos, asterisco, interrogação, sinais de maior e menor e a barra vertical
    saem), sem espaço repetido e sem ponto ou espaço no fim. */
export function nomeDaPastaDaBase(texto: string): string {
  return texto
    .toUpperCase()
    .replace(/[/\\]/g, '-')
    .replace(/[:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.\s]+$/, '');
}

export interface TokenDoCaminho {
  nome: string;
  descricao: string;
  soNoPromeiro?: true;
}

/** Os tokens, na ordem do Padeiro (o verbete "Tipo (de projeto)" e o PAD_PATH_TOKENS do host), e depois os do PROMeiro. */
export const TOKENS: readonly TokenDoCaminho[] = [
  { nome: 'atracao', descricao: 'a atração, sem acentos, em maiúsculas' },
  { nome: 'ano', descricao: 'o ano atual' },
  { nome: 'mes', descricao: 'o mês atual (01 a 12)' },
  { nome: 'mes_extenso', descricao: 'o mês atual por extenso' },
  { nome: 'proximo_mes', descricao: 'o próximo mês por extenso' },
  { nome: 'proximo_mes_num', descricao: 'o número do próximo mês' },
  { nome: 'ano_proximo_mes', descricao: 'o ano do próximo mês (em dezembro, o que vem)' },
  { nome: 'ano_producao', descricao: 'o ano de produção do filme; sem ele, sai com os parênteses' },
  { nome: 'letra', descricao: 'a primeira letra do nome, sem o artigo (números: #)' },
  { nome: 'o_que_e', descricao: 'o que vem depois da atração (CHAMADA); sem ele, o pedaço some' },
  { nome: 'tipo', descricao: 'o tipo de projeto (no PROMeiro, a categoria da atração)' },
  { nome: 'categoria', descricao: 'o mesmo que {tipo} (o nome antigo, ainda aceito)' },
  { nome: 'claquete', descricao: 'a claquete, sem o código das versões', soNoPromeiro: true },
  { nome: 'praca', descricao: 'a praça da claquete', soNoPromeiro: true },
  { nome: 'edit', descricao: 'a pasta da edição: EDIT SP para a SP, EDIT RJ para as outras', soNoPromeiro: true },
];

const CONHECIDOS = new Set(TOKENS.map((t) => t.nome));

/** Os meses como os nomes de pasta: em maiúsculas, sem acento (MARCO). */
export const MESES = ['JANEIRO', 'FEVEREIRO', 'MARCO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];

/** O nome de pasta do Padeiro (o aepName): sem acentos e símbolos, em maiúsculas, com espaço simples. */
export const nomeDePasta = (texto: string) => semAcentoNemSimbolo(String(texto ?? ''));
const semAcentoNemSimbolo = lembrarPeloTexto((texto) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim(),
);

/* Os artigos da frente do nome: os mesmos do letterOf do Padeiro (extension/client/js/attractions.js), com o "AN". A
   letra da pasta dos filmes tem de ser a mesma que o Padeiro calcula, senão os dois apontam pastas diferentes para o
   mesmo filme (#518); a ordem do banco de filmes usa o mesmo nome sem o artigo. */
const ARTIGOS = ['O', 'A', 'OS', 'AS', 'UM', 'UMA', 'UNS', 'UMAS', 'THE', 'AN'];

/** O nome de pasta sem o artigo da frente (o que a letra do Padeiro olha): "O ÚLTIMO TREM" → "ULTIMO TREM". */
export function nomeSemArtigo(nome: string): string {
  const palavras = nomeDePasta(nome).split(' ');
  if (palavras.length > 1 && ARTIGOS.includes(palavras[0])) palavras.shift();
  return palavras.join(' ');
}

/** A letra do Padeiro (o letterOf): a primeira letra do nome de pasta sem o artigo, ou # para o que não é letra. O
    apóstrofo vira espaço antes de tirar o artigo, como lá ("O'NEIL" → "O NEIL" → N). */
export function letraDoNome(nome: string): string {
  const c = nomeSemArtigo(nome).charAt(0);
  return /[A-Z]/.test(c) ? c : '#';
}

export interface ContextoDosTokens {
  /** a atração (ou o título do filme) */
  atracao?: string;
  /** o tipo de projeto: no PROMeiro, a categoria da atração ({tipo} e {categoria}) */
  tipo?: string;
  /** a hora de agora (o padrão é a do relógio de quem chama) */
  agora?: Date;
  /** o ano escolhido na claquete (o yearOverride do Padeiro) */
  ano?: number;
  /** o mês do card ({ indice: 0 a 11, ano }), que vale mais que hoje */
  mes?: { indice: number; ano: number } | null;
  /** o ano de produção do filme (4 algarismos) */
  anoProducao?: string | number | null;
  /** o que vem depois da atração; sem ele (undefined), o {o_que_e} fica */
  oQueE?: string;
  claquete?: string;
  praca?: string;
}

const dois = (n: number) => String(n).padStart(2, '0');

/** O valor de cada token no contexto (null: não se sabe). */
export function valoresDosTokens(ctx: ContextoDosTokens): Record<string, string | null> {
  const d = ctx.agora ?? new Date();
  const m = d.getMonth();
  const escolhido = ctx.ano && ctx.ano !== d.getFullYear() ? ctx.ano : 0;
  const ano = String(ctx.anoProducao ?? '');
  const atracao = nomeDePasta(ctx.atracao ?? '');
  const tipo = nomeDePasta(ctx.tipo ?? '');
  const claquete = ctx.claquete ? nomeDaPastaDaBase(nomeSemOCodigo(ctx.claquete)) : '';
  const v: Record<string, string | null> = {
    atracao: atracao || null,
    ano: String(escolhido || d.getFullYear()),
    mes: dois(m + 1),
    mes_extenso: MESES[m],
    proximo_mes: MESES[(m + 1) % 12],
    proximo_mes_num: dois(((m + 1) % 12) + 1),
    ano_proximo_mes: String(escolhido || d.getFullYear() + (m === 11 ? 1 : 0)),
    ano_producao: /^\d{4}$/.test(ano) ? ano : null,
    letra: atracao ? letraDoNome(ctx.atracao ?? '') : null,
    o_que_e: ctx.oQueE === undefined ? null : nomeDePasta(ctx.oQueE),
    tipo: tipo || null,
    categoria: tipo || null,
    claquete: claquete || null,
    praca: ctx.praca === undefined ? null : ctx.praca.trim().toUpperCase() || null,
    edit: ctx.praca === undefined ? null : pastaDaEdicao(ctx.praca),
  };
  if (ctx.mes && ctx.mes.indice >= 0) {
    v.ano = v.ano_proximo_mes = String(ctx.mes.ano);
    v.mes = v.proximo_mes_num = dois(ctx.mes.indice + 1);
    v.mes_extenso = v.proximo_mes = MESES[ctx.mes.indice];
  }
  return v;
}

const O_QUE_E = '{o_que_e}';

/** O {o_que_e} do Padeiro (fillWhat): o o que é no lugar do token; sem ele, o pedaço some, sem espaço a mais. */
function preencherOQueE(caminho: string, oQueE: string): string {
  if (!caminho.includes(O_QUE_E)) return caminho;
  const lead = /^[\\/]+/.exec(caminho)?.[0] ?? '';
  const barra = !caminho.includes('/') && caminho.includes('\\') ? '\\' : '/';
  return (
    lead +
    caminho
      .slice(lead.length)
      .split(O_QUE_E)
      .join(oQueE)
      .split(/[\\/]/)
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join(barra)
  );
}

/** O caminho com os tokens trocados (o fillPattern e o fillWhat do Padeiro). O token sem valor fica como está. */
export function preencherTokens(padrao: string, ctx: ContextoDosTokens = {}): string {
  const v = valoresDosTokens(ctx);
  let p = String(padrao ?? '');
  if (!v.ano_producao) p = p.replace(/\s*[([]\s*\{ano_producao\}\s*[)\]]/g, '').replace(/\s*\{ano_producao\}/g, '');
  p = p.replace(/\{(\w+)\}/g, (todo, nome: string) => (nome !== 'o_que_e' && v[nome] != null ? (v[nome] as string) : todo));
  return v.o_que_e === null ? p : preencherOQueE(p, v.o_que_e);
}

export interface ParteDoPadrao {
  texto: string;
  /** o nome do token, quando a parte é um */
  token?: string;
  /** o token que não está na lista */
  desconhecido?: true;
}

/** O padrão em partes: o texto e os tokens (as pílulas do campo). */
export function partesDoPadrao(padrao: string): ParteDoPadrao[] {
  const partes: ParteDoPadrao[] = [];
  const re = /\{(\w+)\}/g;
  let ultimo = 0;
  for (const m of String(padrao ?? '').matchAll(re)) {
    if (m.index! > ultimo) partes.push({ texto: padrao.slice(ultimo, m.index) });
    partes.push(CONHECIDOS.has(m[1]) ? { texto: m[0], token: m[1] } : { texto: m[0], token: m[1], desconhecido: true });
    ultimo = m.index! + m[0].length;
  }
  if (ultimo < String(padrao ?? '').length) partes.push({ texto: padrao.slice(ultimo) });
  return partes;
}

/** Os tokens que ficaram no caminho (sem valor ou desconhecidos), na ordem. */
export const tokensQueFaltam = (caminho: string) => [...String(caminho ?? '').matchAll(/\{(\w+)\}/g)].map((m) => m[1]);

/** O caminho tem algum token? */
export const temTokens = (caminho: string) => /\{\w+\}/.test(String(caminho ?? ''));
