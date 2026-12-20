/* A linha livre da etapa da claquete (Jean, 19/12: "tudo começa preenchendo os dados da claquete preta… uma linha de
   texto livre para o redator sair digitando livremente e as infos eram “pescadas” sozinhas"). Regras puras: o que cada
   pedaço da linha é (a duração, a classificação, a praça, a atração ou a key, o redator, a data, a claquete inteira), o
   que sobra (o complemento do título), a claquete que a linha monta, o que a última palavra pode ser (o autocompletar) e
   a linha que uma claquete pronta escreveria (a etapa que volta preenchida). Os nomes vêm de fora (`VocabularioDaLinha`):
   no app, o cadastro (`vocabularioDoApp`). */

import { keysDaAtracao, programasConhecidos, redatoresConhecidos } from './vocabularios.ts';
import { pracasDoTrello, pracasRegistradas } from './pracas.ts';

export interface ClaqueteDaEtapa {
  titulo: string;
  programa: string;
  redator: string;
  praca: string;
  selo: string;
  duracaoAlvoSeg: number | null;
}

export type CampoDaLinha = 'claquete' | 'duracao' | 'selo' | 'data' | 'praca' | 'atracao' | 'redator';

export interface AchadoNaLinha {
  campo: CampoDaLinha;
  de: number;
  ate: number;
  valor: string;
  /** o mesmo campo escrito de novo mais adiante: vale o último, este fica riscado */
  trocado?: boolean;
}

export interface SugestaoDaLinha {
  campo: CampoDaLinha;
  valor: string;
  /** onde o pedaço que a sugestão troca começa na linha */
  de: number;
}

export interface VocabularioDaLinha {
  atracoes: readonly { nome: string; chaves: readonly string[] }[];
  redatores: readonly string[];
  /** a sigla e os jeitos de escrever (sem acento e minúsculos) */
  pracas: readonly { sigla: string; nomes: readonly string[] }[];
}

export const NOME_DO_CAMPO: Record<CampoDaLinha, string> = { claquete: 'Claquete', duracao: 'Duração', selo: 'Classificação', data: 'Data', praca: 'Praça', atracao: 'Atração', redator: 'Redator' };
export const SELO_VERIFIQUE = 'Verifique a classificação indicativa';

export const semAcentoNaLinha = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const sem = semAcentoNaLinha;

/** A duração como a claquete mostra: 45'' ou 1'30''. */
export const duracaoNaClaquete = (s: number) => (s < 60 ? `${s}''` : `${Math.floor(s / 60)}'${s % 60 ? `${String(s % 60).padStart(2, '0')}''` : ''}`);
/** A classificação como se escreve na linha. */
export const seloNaLinha = (selo: string) => (selo === SELO_VERIFIQUE ? 'verif' : selo === 'Sem selo' ? 'sem selo' : selo);

/** As durações de sempre, em segundos (a mesma lista da claquete): o número sozinho na linha que está nela é a duração
    (P15, teste de uso de 19/12/2026: "30" virava complemento). */
export const DURACOES_DE_SEMPRE = [10, 15, 20, 30, 45, 60, 90, 120];
/** O número sem unidade: vale como duração só se for uma das de sempre. */
const RE_NUMERO_SOLTO = /(?<![\p{L}\d/:.,'’])(\d{2,3})(?![\p{L}\d/:'’"”])/u;
const DURACOES: [RegExp, (m: RegExpMatchArray) => number][] = [
  [/(?<![\p{L}\d])(\d{1,2})\s*min(?:utos?)?\.?\s*e\s*meio(?![\p{L}])/iu, (m) => +m[1] * 60 + 30],
  [/(?<![\p{L}])meio\s*min(?:uto)?(?![\p{L}])/iu, () => 30],
  [/(?<![\p{L}\d])(\d{1,2})\s*(?:min(?:utos?)?\.?|m|'|’)\s*(?:e\s*)?(\d{1,2})\s*(?:s|seg(?:undos?)?|''|"|”)?(?![\p{L}\d'’"”])/iu, (m) => +m[1] * 60 + +m[2]],
  [/(?<![\p{L}\d])(\d{1,3})\s*(?:s|seg(?:s|undos?)?|sec|''|"|”|’’)(?![\p{L}\d])/iu, (m) => +m[1]],
  [/(?<![\p{L}\d])(\d{1,2})\s*min(?:utos?)?\.?(?![\p{L}])/iu, (m) => +m[1] * 60],
  [/(?<![\p{L}\d'’])(\d)\s*(?:'|’)(?!['’\d])/u, (m) => +m[1] * 60],
  [RE_NUMERO_SOLTO, (m) => (DURACOES_DE_SEMPRE.includes(+m[1]) ? +m[1] : 0)],
];
// P15: o "L" sozinho é o Livre (o selo da classificação escreve L)
const RE_SELO = /(?<![\p{L}\d])(?:a\s?(10|12|14|16|18)|(livre|l)|(sem\s+selo)|(verif\p{L}*))(?![\p{L}\d])/iu;
// P15: o dia da semana ("sábado", "este domingo") também é a data de exibição: o próximo, ou hoje
const RE_DATA = /(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])|(?<![\p{L}])(hoje|amanh[aã]|domingo|segunda(?:-feira)?|ter[cç]a(?:-feira)?|quarta(?:-feira)?|quinta(?:-feira)?|sexta(?:-feira)?|s[aá]bado)(?![\p{L}])/iu;
const DIAS_DA_SEMANA = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const proximoDia = (nome: string, hoje: Date) => {
  const alvo = DIAS_DA_SEMANA.indexOf(semAcentoNaLinha(nome).replace(/-feira$/, ''));
  return diaMais((alvo - hoje.getDay() + 7) % 7, hoje);
};
/** A claquete inteira, de uma palavra antes do parêntese: FANT(INTERPOL) 20/12. */
const RE_CLAQUETE = /(?<![\p{L}\d])[\p{L}\d]{2,}\([^()]*\)(?:\s?\d{1,2}\/\d{1,2})?/u;
/** A key de várias palavras (TELA QUENTE, FLOR DE SAL, AVENIDA 2): a claquete de n palavras antes do parêntese, de cinco
    até duas. Só vale inteira se as palavras forem uma key conhecida (ou, em duas, a key e o número da atração): a
    palavra de antes ("45s FANT(INTERPOL)") não vira parte da claquete (Jean, 19/12). */
const RE_CLAQUETE_DE = (n: number) => new RegExp(`(?<![\\p{L}\\d])((?:[\\p{L}\\d]+\\s){${n - 1}}[\\p{L}\\d]+)\\([^()]*\\)(?:\\s?\\d{1,2}\\/\\d{1,2})?`, 'u');

const diaMais = (dias: number, hoje: Date) => {
  const d = new Date(hoje.getTime() + dias * 86_400_000);
  return `${d.getDate()}/${d.getMonth() + 1}`;
};

/** P15: os nomes dos campos (quem escreve "praça RJ" ou "classificação L") e as palavras de ligação, que não são
    o complemento do título. */
const NOMES_DOS_CAMPOS = new Set(['praca', 'classificacao', 'duracao', 'redator', 'redatora', 'atracao', 'exibicao', 'dia', 'data', 'selo', 'key', 'claquete']);
const LIGACOES = new Set(['de', 'do', 'da', 'dos', 'das', 'pra', 'para', 'pro', 'no', 'na', 'em', 'e', 'com', 'este', 'esta', 'neste', 'nesta', 'proximo', 'proxima', 'a', 'o', 'as', 'os', 'por', 'pelo', 'pela']);

/** A palavra de antes da posição é um artigo ou uma preposição (`LIGACOES`). */
const depoisDeLigacao = (texto: string, de: number) => {
  const antes = /([\p{L}]+)[^\p{L}\d]*$/u.exec(texto.slice(0, de));
  return !!antes && LIGACOES.has(sem(antes[1]));
};

/** As palavras que sobram (com a posição), em ordem. O parêntese separa as palavras (Jean, 19/12: abrir o parêntese
    colado na key desfazia a atração já lida) e fica fora delas: o complemento não leva os parênteses que a claquete põe. */
function palavrasLivres(texto: string, usados: AchadoNaLinha[]) {
  const livre = (de: number, ate: number) => !usados.some((u) => de < u.ate && ate > u.de);
  // P15: cada palavra sem a pontuação das pontas ("RJ," é a praça RJ)
  return [...texto.matchAll(/[^\s()]+/g)]
    .map((m) => {
      const antes = /^[,;:.!?"“”'‘’]+/.exec(m[0])?.[0].length ?? 0;
      const t = m[0].slice(antes).replace(/[,;:.!?"“”]+$/, '');
      return { t, de: m.index! + antes, ate: m.index! + antes + t.length };
    })
    .filter((p) => p.t && livre(p.de, p.ate));
}

/** Os nomes (atração ou redator) que o pedaço digitado pode ser: o pela key, o igual, ou o começo do nome. */
export function candidatosDaLinha(pedaco: string, campo: 'atracao' | 'redator', v: VocabularioDaLinha): string[] {
  const t = sem(pedaco).trim();
  if (t.length < 3) return [];
  if (campo === 'atracao') {
    const pelaKey = v.atracoes.filter((a) => a.chaves.some((k) => sem(k) === t));
    if (pelaKey.length) return pelaKey.map((a) => a.nome);
    const igual = v.atracoes.filter((a) => sem(a.nome) === t);
    if (igual.length) return igual.map((a) => a.nome);
    return v.atracoes.filter((a) => sem(a.nome).startsWith(t) || sem(a.nome).split(/\s+/).some((w) => w.length > 3 && w.startsWith(t) && t.length >= 4)).map((a) => a.nome);
  }
  const igual = v.redatores.filter((r) => sem(r) === t);
  if (igual.length) return [...igual];
  return v.redatores.filter((r) => sem(r).startsWith(t) || (t.length >= 4 && sem(r).split(/\s+/).some((w) => w.startsWith(t))));
}

/** Lê a linha: o que cada pedaço reconhecido é, e o que sobra (o complemento). */
export function lerALinha(texto: string, v: VocabularioDaLinha, hoje = new Date()): { achados: AchadoNaLinha[]; complemento: string } {
  const achados: AchadoNaLinha[] = [];
  const livre = (de: number, ate: number) => !achados.some((u) => de < u.ate && ate > u.de);
  // o campo escrito mais de uma vez: vale o último (quem corrige escreve de novo), os outros ficam riscados
  const porRegex = (re: RegExp, campo: CampoDaLinha, valor: (m: RegExpMatchArray) => string | null) => {
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    const deste: AchadoNaLinha[] = [];
    for (const m of texto.matchAll(g)) {
      const de = m.index!,
        ate = de + m[0].length;
      const val = valor(m);
      if (val !== null && livre(de, ate) && !deste.some((d) => de < d.ate && ate > d.de)) deste.push({ campo, de, ate, valor: val });
    }
    deste.forEach((d, k) => achados.push(k < deste.length - 1 ? { ...d, trocado: true } : d));
  };
  const keyConhecida = (palavras: string) => v.atracoes.some((x) => x.chaves.some((k) => sem(k).replace(/\s+/g, ' ') === sem(palavras).replace(/\s+/g, ' ')));
  const comoClaquete = (m: RegExpMatchArray) => m[0].toUpperCase().replace(/(?<=^[\p{L}\d]+)\s+(?=\d+\()/u, '');
  for (let n = 5; n >= 2; n--)
    porRegex(RE_CLAQUETE_DE(n), 'claquete', (m) => {
      const palavras = m[1].split(/\s+/);
      return keyConhecida(m[1]) || (n === 2 && /^\d+$/.test(palavras[1]) && !/^\d/.test(palavras[0])) ? comoClaquete(m) : null;
    });
  porRegex(RE_CLAQUETE, 'claquete', comoClaquete);
  for (const [re, seg] of DURACOES) {
    porRegex(re, 'duracao', (m) => {
      // #610: o número sem unidade depois de artigo ou preposição é parte da frase ("fant os 10 mais")
      if (re === RE_NUMERO_SOLTO && depoisDeLigacao(texto, m.index!)) return null;
      const s = seg(m);
      return s > 0 && s <= 600 ? String(s) : null;
    });
  }
  porRegex(RE_SELO, 'selo', (m) => (m[1] ? `A${m[1]}` : m[2] ? 'Livre' : m[3] ? 'Sem selo' : SELO_VERIFIQUE));
  porRegex(RE_DATA, 'data', (m) => (m[1] ? `${+m[1]}/${+m[2]}` : /hoje/i.test(m[3]) ? diaMais(0, hoje) : /amanh/i.test(m[3]) ? diaMais(1, hoje) : proximoDia(m[3], hoje)));
  // a praça: a sigla ou o nome, palavra inteira; o nome depois de artigo ou preposição é parte da frase ("estreia no
  // rio", #610), a sigla não ("pra RJ")
  const pracas = palavrasLivres(texto, achados).flatMap((p) => {
    const pr = v.pracas.find((x) => x.nomes.includes(sem(p.t)));
    if (!pr || (sem(p.t) !== sem(pr.sigla) && depoisDeLigacao(texto, p.de))) return [];
    return [{ campo: 'praca' as const, de: p.de, ate: p.ate, valor: pr.sigla }];
  });
  pracas.forEach((d, k) => achados.push(k < pracas.length - 1 ? { ...d, trocado: true } : d));
  // a atração e o redator: de cinco palavras seguidas até uma, o nome que só um bate (o nome completado pelo Tab,
  // "Avenida Brasil 2" ou um redator com apelido, é lido de novo)
  for (const campo of ['atracao', 'redator'] as const) {
    if (campo === 'atracao' && achados.some((a) => a.campo === 'claquete')) continue;
    const ps = palavrasLivres(texto, achados);
    let feito = false;
    for (let n = 5; n >= 1 && !feito; n--)
      for (let i = 0; i + n <= ps.length && !feito; i++) {
        const grupo = ps.slice(i, i + n);
        // as palavras precisam estar juntas na linha
        if (grupo.some((g, k) => k && texto.slice(grupo[k - 1].ate, g.de).trim())) continue;
        const c = candidatosDaLinha(texto.slice(grupo[0].de, grupo[n - 1].ate), campo, v);
        if (c.length === 1) {
          achados.push({ campo, de: grupo[0].de, ate: grupo[n - 1].ate, valor: c[0] });
          feito = true;
        }
      }
  }
  achados.sort((a, b) => a.de - b.de);
  // das durações, vale a última escrita
  achados
    .filter((a) => a.campo === 'duracao' && !a.trocado)
    .slice(0, -1)
    .forEach((a) => (a.trocado = true));
  // P15: os nomes dos campos não vão para o complemento, e as palavras de ligação nas pontas dele também não
  const palavras = palavrasLivres(texto, achados)
    .map((p) => p.t)
    .filter((t) => !NOMES_DOS_CAMPOS.has(sem(t)));
  while (palavras.length && LIGACOES.has(sem(palavras[0]))) palavras.shift();
  while (palavras.length && LIGACOES.has(sem(palavras[palavras.length - 1]))) palavras.pop();
  const complemento = palavras.join(' ').replace(/^[\s,;·-]+|[\s,;·-]+$/g, '');
  return { achados, complemento };
}

const keyDe = (programa: string, v: VocabularioDaLinha) => v.atracoes.find((a) => a.nome === programa)?.chaves[0]?.toUpperCase() ?? '';

/** A atração que a linha diz: a lida, ou a da key no começo da claquete inteira. */
export function atracaoDaLinha(achados: AchadoNaLinha[], v: VocabularioDaLinha): string | undefined {
  const valor = (c: CampoDaLinha) => achados.find((a) => a.campo === c && !a.trocado)?.valor;
  const lida = valor('atracao');
  if (lida) return lida;
  const claquete = valor('claquete');
  if (!claquete) return undefined;
  const c = sem(claquete);
  return v.atracoes.find((a) => a.chaves.some((k) => c.startsWith(sem(k) + '(') || c.startsWith(sem(k) + ' ') || c.startsWith(sem(k).replace(/\s+/g, '') + '(')))?.nome;
}

/** A data da linha e o lugar dela: a escrita à parte ou, sem ela, a do fim da claquete inteira ("FANT(INTERPOL) 20/12"),
    que a leitura deixa dentro da claquete (#610). */
export function dataDaLinha(linha: string, achados: AchadoNaLinha[]): { valor: string; de: number; ate: number } | undefined {
  const data = achados.find((a) => a.campo === 'data' && !a.trocado);
  if (data) return { valor: data.valor, de: data.de, ate: data.ate };
  const claquete = achados.find((a) => a.campo === 'claquete' && !a.trocado);
  const m = claquete && /(\d{1,2})\/(\d{1,2})$/.exec(linha.slice(claquete.de, claquete.ate));
  return m ? { valor: `${+m[1]}/${+m[2]}`, de: claquete.de + m.index, ate: claquete.ate } : undefined;
}

/** A claquete que a linha monta: a inteira que se escreveu, ou KEY(COMPLEMENTO)D/M com a key da atração. O complemento
    escrito entre parênteses não ganha outro par (Jean, 19/12: saía AVENIDA2((PROLOGO))). */
export function claqueteDaLinha(achados: AchadoNaLinha[], complemento: string, programa: string, v: VocabularioDaLinha): string {
  const inteira = achados.find((a) => a.campo === 'claquete' && !a.trocado)?.valor;
  if (inteira) return inteira;
  const key = keyDe(programa, v);
  if (!key) return '';
  const data = achados.find((a) => a.campo === 'data' && !a.trocado)?.valor ?? '';
  const comp = complemento.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
  return comp ? `${key}(${comp})${data}` : data ? `${key} ${data}` : key;
}

/** O que o fim da linha pode ser enquanto se digita (a atração ou o redator, de três palavras até uma; a classificação
    pelo "a1"). A lista abre também com uma opção só: o Tab confirma a primeira (Jean, 19/12). O nome ou a key já
    inteiros não abrem a lista. */
export function sugestoesDaLinha(linha: string, achados: AchadoNaLinha[], v: VocabularioDaLinha): SugestaoDaLinha[] {
  if (!linha || /\s$/.test(linha)) return [];
  const palavras = [...linha.matchAll(/[^\s()]+/g)];
  const ultima = palavras[palavras.length - 1];
  if (!ultima || ultima.index! + ultima[0].length !== linha.length) return [];
  const fim = achados.find((a) => !a.trocado && a.ate === linha.length);
  if (fim && fim.campo !== 'atracao' && fim.campo !== 'redator') return [];
  if (fim) {
    const escrito = sem(linha.slice(fim.de, fim.ate));
    if (escrito === sem(fim.valor) || v.atracoes.find((x) => x.nome === fim.valor)?.chaves.some((k) => sem(k) === escrito)) return [];
  }
  for (let n = Math.min(3, palavras.length); n >= 1; n--) {
    const de = palavras[palavras.length - n].index!;
    const out: SugestaoDaLinha[] = [];
    // P15: com a atração já reconhecida (ou a claquete inteira) noutro pedaço, a linha não sugere outra
    const jaTem = achados.some((a) => !a.trocado && (a.campo === 'atracao' || a.campo === 'claquete') && a.ate < de);
    for (const c of jaTem ? (['redator'] as const) : (['atracao', 'redator'] as const)) for (const nome of candidatosDaLinha(linha.slice(de), c, v).slice(0, 4)) out.push({ campo: c, valor: nome, de });
    if (out.length) return out.slice(0, 6);
  }
  if (/^a1?$/i.test(ultima[0])) return ['A10', 'A12', 'A14', 'A16', 'A18'].map((valor) => ({ campo: 'selo' as const, valor, de: ultima.index! }));
  return [];
}

/** A linha com a sugestão aceita no lugar do pedaço, e um espaço para a próxima palavra. */
export const aceitarNaLinha = (linha: string, s: SugestaoDaLinha) => linha.slice(0, s.de) + s.valor + ' ';

/** A linha que a claquete pronta escreveria: a duração, a claquete inteira (ou a key), a classificação, a praça e o
    redator. Lida de volta, dá os mesmos valores (a etapa que volta do roteiro mostra o que já estava preenchido). */
export function linhaDaClaquete(c: Partial<ClaqueteDaEtapa>, v: VocabularioDaLinha): string {
  const key = keyDe(c.programa ?? '', v);
  const titulo = (c.titulo ?? '').trim();
  // só entra o que a linha lê de volta: o redator e a praça fora do cadastro ficam na claquete, sem virar complemento
  const praca = c.praca && v.pracas.some((p) => p.sigla === c.praca) ? c.praca : '';
  const redator = c.redator && v.redatores.includes(c.redator) ? c.redator : '';
  return [c.duracaoAlvoSeg ? `${c.duracaoAlvoSeg}s` : '', titulo && titulo.toUpperCase() !== key ? titulo : key, c.selo ? seloNaLinha(c.selo) : '', praca, redator]
    .filter(Boolean)
    .join(' ');
}

/** Os nomes do cadastro do app: as atrações com as keys, os redatores e as praças (a sigla e o nome). */
export function vocabularioDoApp(): VocabularioDaLinha {
  return {
    atracoes: programasConhecidos().map((p) => ({ nome: p.nome, chaves: keysDaAtracao(p.nome).map((k) => k.toLowerCase()) })),
    redatores: redatoresConhecidos(),
    // só as praças que a claquete diz: os Filmes e os VTs são blocos das Produções (#282), não a praça do roteiro
    pracas: pracasDoTrello(pracasRegistradas()).map((p) => ({ sigla: p.sigla, nomes: [...new Set([sem(p.sigla), sem(p.nome)])] })),
  };
}
