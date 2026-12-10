/* A estrutura da claquete (GLOSSARY, "Estrutura da claquete"; #448). Regras puras, as mesmas no servidor e no navegador
   (só sintaxe que o Node apaga).

   A cabeça é o que fica fora do parêntese, no início ("Fant", "S.Tarde 4/12", "Domingao"): é nela que a key vale. O
   complemento vem entre parênteses ("Interpol", "dp Fut", "Quem Ama/F1"): é parte do nome, diferencia as peças e só
   sugere a atração. O parêntese só deixa de ser nome quando é o código das versões: o conhecido ("(AH)") ou o que
   parece código, as letras soltas das versões escritas fora do padrão ("(A/H)", "(AH DP)"). */
import { lerVersoes, type Versao } from './pauta.ts';
import { pracasRegistradas, semPracaNoComeco, type Praca } from './pracas.ts';

const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '');
/** Sem caixa, acento e pontuação, com espaço simples: como as keys se comparam. */
const comparavel = (t: string) =>
  semAcento(t)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Um ano plausível (19xx ou 20xx) entre parênteses: o ano da atração, não complemento. */
const ANO = /^(?:19|20)\d{2}$/;
/** Uma parte do código: letras das versões (A H N P D M) ou um código inteiro (DIA, MÊS, MNT e PRO, o prólogo). */
const PARTE_DO_CODIGO = /^(?:[AHNPDM]+|DIA|MES|MNT|PRO)$/;

/**
 * O que está entre parênteses parece o código das versões? Só quando é feito de letras soltas das versões (A H N P D M)
 * ou de DIA, MÊS, MNT e PRO, em qualquer caixa, com barra, espaço, mais, vírgula, traço ou barra vertical entre elas ("A/H",
 * "DIA / P", "AH DP", "aa"). Palavra e abreviação ("Making Maes", "Trailer", "INST") não parecem: são complemento.
 */
export function pareceCodigo(bruto: string): boolean {
  const partes = semAcento(bruto).toUpperCase().split(/[\s/+|,;-]+/).filter(Boolean);
  return partes.length > 0 && partes.every((p) => PARTE_DO_CODIGO.test(p));
}

/**
 * O código das versões no fim da claquete, na leitura da pauta (`lerVersoes`), só quando ele é código: o conhecido ou o
 * que parece código (`pareceCodigo`, que fica cru, conhecida: false). O parêntese que não parece código é complemento:
 * fica no nome, e não há versão ("Gala 6/12 (Making Maes)").
 */
export function lerOCodigoNoFim(claquete: string, diaDaLinha: string): { versoes: Versao[]; semVersao: string } {
  const lida = lerVersoes(claquete, diaDaLinha);
  if (lida.versoes.every((v) => v.conhecida) || pareceCodigo(lida.versoes.map((v) => v.codigo).join(''))) return lida;
  return { versoes: [], semVersao: claquete.trim() };
}

export interface EstruturaDaClaquete {
  /** o que vem antes do primeiro parêntese (com os dados que estiverem ali, como a data); '' quando ela abre por um */
  cabeca: string;
  /** o texto de cada parêntese de fora, na ordem (o de dentro dele, como está); sem o código das versões e sem o ano */
  complementos: string[];
}

/** A cabeça e os complementos da claquete. O parêntese aberto sem fechar vai até o fim. */
export function estruturaDaClaquete(claquete: string): EstruturaDaClaquete {
  const texto = String(claquete ?? '').trim();
  const inicio = texto.indexOf('(');
  if (inicio < 0) return { cabeca: texto, complementos: [] };
  const complementos: string[] = [];
  let nivel = 0;
  let desde = 0;
  for (let i = inicio; i < texto.length; i++) {
    if (texto[i] === '(' && nivel++ === 0) desde = i + 1;
    else if (texto[i] === ')' && nivel > 0 && --nivel === 0) complementos.push(texto.slice(desde, i).trim());
  }
  if (nivel > 0) complementos.push(texto.slice(desde).replace(/\)+$/, '').trim());
  return { cabeca: texto.slice(0, inicio).trim(), complementos: complementos.filter((c) => c && !ANO.test(c) && !pareceCodigo(c)) };
}

/** Uma atração do cadastro, com as keys (como vêm: o PROMeiro compara sem caixa, acento e pontuação). */
export interface AtracaoComKeys {
  nome: string;
  chaves: readonly string[];
}

/** O que a claquete diz da atração. */
export interface AtracaoLida {
  /** as da key mais longa que abre a cabeça (mais de uma: a mesma key em duas, o conflito do #220); sem key, a do nome
      mais longo (8 letras ou mais) escrito na cabeça; [] quando a cabeça não diz */
  naCabeca: string[];
  /** só sem nada na cabeça: as achadas dentro do complemento, de fora para dentro e na ordem em que aparecem, sem
      repetir. A claquete fica sem atração, e estas vêm primeiro na escolha, até alguém confirmar */
  sugeridas: string[];
}

/** O nome da atração só vale no meio do texto quando é longo o bastante ("Festival de Inverno"). */
const NOME_LONGO = 8;

type Comparaveis = { nome: string; n: string; chaves: string[] }[];
/* as atrações em forma de comparar, lembradas por lista: o servidor lê a atração de cada Produção da tela */
const lembradas = new WeakMap<readonly AtracaoComKeys[], Comparaveis>();
function comparaveis(atracoes: readonly AtracaoComKeys[]): Comparaveis {
  let c = lembradas.get(atracoes);
  if (!c) lembradas.set(atracoes, (c = atracoes.map((a) => ({ nome: a.nome, n: comparavel(a.nome), chaves: (a.chaves ?? []).map(comparavel).filter(Boolean) }))));
  return c;
}

/** As atrações de um trecho: as da key mais longa que o abre; sem key, a do nome mais longo escrito nele. */
function atracoesDoTrecho(trecho: string, lista: Comparaveis, pracas: readonly Praca[]): string[] {
  const n = comparavel(trecho);
  if (!n) return [];
  // a praça escrita na frente ("Rio Fut(…)") não é a atração: a key vale também depois dela
  const comeco = [n, comparavel(semPracaNoComeco(`${n} `, pracas))];
  let tam = 0;
  let pelaKey: string[] = [];
  for (const a of lista)
    for (const c of a.chaves)
      if (comeco.some((x) => x === c || x.startsWith(`${c} `))) {
        if (c.length > tam) (tam = c.length), (pelaKey = [a.nome]);
        else if (c.length === tam && !pelaKey.includes(a.nome)) pelaKey.push(a.nome);
      }
  if (pelaKey.length) return pelaKey;
  let peloNome: { nome: string; tam: number } | null = null;
  for (const a of lista) if (a.n.length >= NOME_LONGO && ` ${n} `.includes(` ${a.n} `) && (!peloNome || a.n.length > peloNome.tam)) peloNome = { nome: a.nome, tam: a.n.length };
  return peloNome ? [peloNome.nome] : [];
}

/** Os trechos de dentro do complemento, de fora para dentro: a cabeça dele, cada atração separada pela barra
    ("Quem Ama/F1"), e depois os complementos dele. */
function trechosDeDentro(complemento: string): string[] {
  const { cabeca, complementos } = estruturaDaClaquete(complemento);
  return [...cabeca.split('/'), ...complementos.flatMap(trechosDeDentro)].filter((t) => t.trim());
}

/**
 * A atração pela estrutura da claquete, de fora para dentro (GLOSSARY, "Estrutura da claquete"): vale a key da cabeça;
 * sem key, o nome da atração escrito nela. Sem nada na cabeça, o que está dentro do complemento é só sugerido. A cabeça
 * que é só a praça ("Rio(Chef)Manut") traz a atração no primeiro parêntese, como na regra do n8n: ele vale como cabeça.
 */
export function atracaoPelaEstrutura(claquete: string, atracoes: readonly AtracaoComKeys[], pracas: readonly Praca[] = pracasRegistradas()): AtracaoLida {
  const lista = comparaveis(atracoes);
  const { cabeca, complementos } = estruturaDaClaquete(claquete);
  const soAPraca = !!cabeca && !comparavel(semPracaNoComeco(`${cabeca} `, pracas)) && complementos.length > 0;
  const [daCabeca, ...dentro] = soAPraca ? [`${cabeca} ${complementos[0]}`, ...complementos.slice(1)] : [cabeca, ...complementos];
  const naCabeca = atracoesDoTrecho(daCabeca, lista, pracas);
  if (naCabeca.length) return { naCabeca, sugeridas: [] };
  // a key que começa na cabeça e entra no parêntese ("Falas(Negras)", key FALAS NEGRAS) vem antes das de dentro
  const atravessa = atracoesDoTrecho(claquete, lista, pracas);
  const sugeridas = [...atravessa, ...dentro.flatMap(trechosDeDentro).flatMap((t) => atracoesDoTrecho(t, lista, pracas))];
  return { naCabeca: [], sugeridas: [...new Set(sugeridas)] };
}
