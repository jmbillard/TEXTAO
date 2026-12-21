import { chaveDeArte } from './diferencas';
import type { NoJSON } from './tipos';
import { artesDoTexto, fichasDoTexto, gruposDasColunas, segundosDaFala, textoDoTrecho, timecodeInteiro, tipoDoTrecho, trechosDoDoc } from './trecho';

/* O tempo da chamada num número só (#460, decisão D1a): a locução e as falas das sonoras, no ritmo médio de chamada, o
   mesmo número no rodapé, no cartão Tempo e na régua. É estimativa: a fala escrita não é o corte que vai ao ar. A régua
   (`ReguaDoTempo`) mostra as partes: cada fala é um pedaço da trilha, as artes e os TCs viram pinos. */

/** Uma fala na trilha: o trecho de onde vem (a ordem dos parágrafos do documento), onde começa e quanto dura. */
export interface FalaNoTempo {
  trecho: number;
  ini: number;
  seg: number;
  sonora: boolean;
  /** P30: o pedaço da imagem da edição que passa do áudio da mesma linha (o TC dela é mais longo que a fala) */
  edicao?: boolean;
  texto: string;
}

/** Um pino da régua: a arte (com o número da lista das artes) ou o TC da sonora, no segundo em que cai. */
export interface PinoNoTempo {
  trecho: number;
  t: number;
  tipo: 'arte' | 'tc';
  n?: number;
  titulo: string;
}

export interface TempoDaChamada {
  falas: FalaNoTempo[];
  pinos: PinoNoTempo[];
  /** o tempo sem arredondar, a escala da régua */
  total: number;
  /** o número da tela: o total, arredondado uma vez só */
  segundos: number;
  /** as partes, cada uma arredondada por si (P30: a parte que ninguém mexeu não muda de valor; a soma delas pode
      ficar a 1'' do total) */
  locucao: number;
  sonoras: number;
  /** P30: o tempo da imagem da edição que passa do áudio ao lado dela */
  edicao: number;
}

const TC_NO_TEXTO = String.raw`\d{1,2}[:.]\d{2}(?:[:.;]\d{2}){0,2}`;
const RE_FAIXA_DE_TC = new RegExp(String.raw`(?<![\d:;.])(${TC_NO_TEXTO})\s*(?:a|até|–|—|-)\s*(${TC_NO_TEXTO})(?![\d:;])`, 'giu');
const QUADROS_POR_SEGUNDO = 30;
const emSegundos = (tc: string) => {
  const [h, m, sg, f] = timecodeInteiro(tc).split(':').map(Number);
  return h * 3600 + m * 60 + sg + (f || 0) / QUADROS_POR_SEGUNDO;
};
/** P30 (teste de uso, 19/12/2026): quanto dura a imagem da edição pelos TCs dela ("00:00:01:00 a 00:00:06:00" é 5''). */
export function segundosDoTc(texto: string): number {
  let n = 0;
  for (const m of texto.matchAll(RE_FAIXA_DE_TC)) {
    const d = emSegundos(m[2]) - emSegundos(m[1]);
    if (d > 0) n += d;
  }
  return n;
}

/** As artes marcadas dentro do trecho (o texto de cada uma), para achar o número delas na lista. */
const artesMarcadas = (p: NoJSON) => (p.content ?? []).filter((n) => n.marks?.some((m) => m.type === 'arte')).map((n) => n.text ?? '');

/**
 * O tempo da chamada. P30 (teste de uso, 19/12/2026): cada linha das colunas (o vídeo e o áudio que andam juntos, a
 * mesma divisão da folha) conta o maior entre o áudio estimado (a locução e as sonoras) e a imagem da edição ao lado
 * (pelo TC dela); sem áudio, a edição conta pelo TC.
 */
export function tempoDaChamada(doc: NoJSON): TempoDaChamada {
  const numeroDaArte = new Map(artesDoTexto(doc).map((a) => [chaveDeArte(a.texto), a.ordem]));
  const falas: FalaNoTempo[] = [];
  const pinos: PinoNoTempo[] = [];
  const ps = trechosDoDoc(doc);
  const tipos = ps.map((p) => tipoDoTrecho(p).tipo);
  const grupos = gruposDasColunas(
    tipos,
    ps.map((p) => p.attrs?.divisao === true),
  );
  let t = 0;
  for (const g of grupos) {
    const t0 = t;
    let imagem = 0;
    let doVideo = -1;
    for (const trecho of g.tipo === 'linha' ? [g.trecho] : [...g.video, ...g.audio].sort((a, b) => a - b)) {
      const p = ps[trecho];
      const texto = textoDoTrecho(p);
      const tipo = tipos[trecho];
      const seg = segundosDaFala(p);
      if (tipo === 'edicao') {
        const d = segundosDoTc(texto);
        if (d > 0) (imagem += d), doVideo < 0 && (doVideo = trecho);
      }
      // o trecho de arte cai onde a fala de cima acabou; a arte marcada dentro da fala, no meio dela
      if (tipo === 'arte') pinos.push({ trecho, t, tipo: 'arte', n: numeroDaArte.get(chaveDeArte(texto)), titulo: texto.trim() });
      else {
        const primeira = artesMarcadas(p)[0];
        if (primeira !== undefined) pinos.push({ trecho, t: t + seg / 2, tipo: 'arte', n: numeroDaArte.get(chaveDeArte(primeira)), titulo: primeira.trim() });
      }
      if (seg <= 0) continue;
      if (tipo === 'sonora')
        for (const f of fichasDoTexto(texto).filter((x) => x.tipo === 'timecode')) pinos.push({ trecho, t: t + (seg * f.ini) / Math.max(1, texto.length), tipo: 'tc', titulo: `TC ${f.completo ?? f.texto}` });
      falas.push({ trecho, ini: t, seg, sonora: tipo === 'sonora', texto: texto.trim() });
      t += seg;
    }
    // a imagem da edição mais longa que o áudio da linha: o que passa entra no tempo, depois do áudio
    if (imagem > t - t0) {
      falas.push({ trecho: doVideo, ini: t, seg: imagem - (t - t0), sonora: false, edicao: true, texto: textoDoTrecho(ps[doVideo]).trim() });
      t = t0 + imagem;
    }
  }
  const soma = (f: (x: FalaNoTempo) => boolean) => Math.round(falas.filter(f).reduce((n, x) => n + x.seg, 0));
  return { falas, pinos, total: t, segundos: Math.round(t), locucao: soma((f) => !f.sonora && !f.edicao), sonoras: soma((f) => f.sonora), edicao: soma((f) => !!f.edicao) };
}

/** O que sobra até a duração ou quanto passou dela. */
export function folgaDoTempo(segundos: number, duracao: number): { passou: boolean; texto: string } {
  const d = duracao - segundos;
  if (d === 0) return { passou: false, texto: 'na medida' };
  if (d < 0) return { passou: true, texto: `passou ${comoDuracao(-d)}` };
  return { passou: false, texto: `${d === 1 ? 'sobra' : 'sobram'} ${comoDuracao(d)}` };
}

/** A duração escrita como no roteiro: 37'', 1'15'', 1'. */
export const comoDuracao = (seg: number) => (seg < 60 ? `${seg}''` : `${Math.floor(seg / 60)}'${seg % 60 ? `${String(seg % 60).padStart(2, '0')}''` : ''}`);

/* ---------- a duração escrita como se fala: "1min e meio", "1 min 30", "90s", "1'30''", "45 seg", "meio minuto" ---------- */

const SEG = String.raw`(?:s(?![\p{L}])|seg(?:undos?)?\.?|''|"|”|″|′′|’’)`;
const MIN = String.raw`(?:min(?:utos?)?\.?|m(?![\p{L}])|'|’|′)`;
/** um, dois, três… por extenso (até 5: duração de chamada) */
const NUM = String.raw`(\d{1,2}|uma?|dois|duas|tr[eê]s|quatro|cinco)`;
const EXTENSO: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, três: 3, quatro: 4, cinco: 5 };
const numero = (s: string) => (/^\d+$/.test(s) ? +s : (EXTENSO[s.toLowerCase()] ?? NaN));

const RE_E_MEIO = new RegExp(String.raw`(?<![\p{L}\d])${NUM}\s*${MIN}\s*e\s*meio(?![\p{L}])`, 'iu');
const RE_MEIO_MINUTO = /(?<![\p{L}])meio\s*min(?:uto)?(?![\p{L}])/iu;
const RE_MIN_SEG = new RegExp(String.raw`(?<![\p{L}\d])${NUM}\s*${MIN}\s*(?:e\s*)?(\d{1,2})\s*${SEG}?(?![\p{L}\d])`, 'iu');
const RE_SO_SEG = new RegExp(String.raw`(?<![\p{L}\d])(\d{1,3})\s*${SEG}`, 'iu');
const RE_SO_MIN = new RegExp(String.raw`(?<![\p{L}\d])${NUM}\s*min(?:utos?)?\.?(?![\p{L}])`, 'iu');
const RE_SO_NUMERO = /^\s*(\d{1,3})\s*$/;

/** A duração escrita, em segundos, com o trecho que a disse; o número sozinho vale segundos ("37" é 37''). */
export function lerDuracao(texto: string): { seg: number; trecho: string } | null {
  let m = texto.match(RE_E_MEIO);
  if (m) return { seg: numero(m[1]) * 60 + 30, trecho: m[0] };
  m = texto.match(RE_MEIO_MINUTO);
  if (m) return { seg: 30, trecho: m[0] };
  m = texto.match(RE_MIN_SEG);
  if (m && !Number.isNaN(numero(m[1]))) return { seg: numero(m[1]) * 60 + +m[2], trecho: m[0] };
  m = texto.match(RE_SO_SEG);
  if (m) return { seg: +m[1], trecho: m[0] };
  m = texto.match(RE_SO_MIN);
  if (m && !Number.isNaN(numero(m[1]))) return { seg: numero(m[1]) * 60, trecho: m[0] };
  m = texto.match(RE_SO_NUMERO);
  if (m && +m[1] > 0) return { seg: +m[1], trecho: m[0] };
  return null;
}

/* ---------- o que o texto traz: o palpite da duração e o selo ---------- */

const RE_FECHAR_COM = /^\s*fechar\s+com\s+(.+)$/iu;

/** A duração que o texto pede ("FECHAR COM 30''"): o palpite, até a pessoa confirmar. */
export function duracaoNoTexto(doc: NoJSON): number | null {
  for (const p of trechosDoDoc(doc)) {
    const m = RE_FECHAR_COM.exec(textoDoTrecho(p));
    const d = m && (lerDuracao(m[1]) ?? lerDuracao(m[1].split(/\s/)[0]));
    if (d) return d.seg;
  }
  return null;
}

/** A duração da claquete: a escolhida (na claquete ou na importação) ou, sem ela, o palpite do texto. */
export function duracaoDaChamada(escolhida: number | null | undefined, doc: NoJSON): { seg: number; palpite: boolean } | null {
  if (escolhida) return { seg: escolhida, palpite: false };
  const lida = duracaoNoTexto(doc);
  return lida ? { seg: lida, palpite: true } : null;
}

/** As durações de sempre de uma chamada, em segundos: as opções da duração na claquete e o número sozinho que a linha
    livre lê como duração (qualquer outra se escreve). */
export const DURACOES_DE_SEMPRE: readonly number[] = [10, 15, 20, 30, 45, 60, 90, 120];

export const SELO_A_VERIFICAR = 'Verifique a classificação indicativa';
const RE_VERIFICAR = /\bverifi\w*\s+(?:a\s+)?classifica/iu;
const RE_CLASSIFICACAO = /(?:classifica[cç][aã]o(?:\s+indicativa)?|selo)\s*:?\s*(livre|l\b|a?\s?(?:10|12|14|16|18))/iu;
const RE_SELO_SOLTO = /^[\s(*]*(a\s?(?:10|12|14|16|18)|livre)[\s).]*$/iu;
const normalizarSelo = (v: string) => (/^l(ivre)?$/i.test(v.trim()) ? 'Livre' : `A${v.replace(/\D/g, '')}`);

/** O selo da classificação indicativa que o texto traz ("A12" sozinho na linha, "Classificação: livre", "Selo: 16");
    sem nenhum, vazio. */
export function seloNoTexto(doc: NoJSON): string {
  for (const p of trechosDoDoc(doc)) {
    const texto = textoDoTrecho(p);
    if (texto.length > 90) continue;
    if (RE_VERIFICAR.test(texto)) return SELO_A_VERIFICAR;
    const m = texto.match(RE_SELO_SOLTO) ?? texto.match(RE_CLASSIFICACAO);
    if (m) return normalizarSelo(m[1]);
  }
  return '';
}

const SELOS_DA_CLASSIFICACAO = new Set(['Livre', 'A10', 'A12', 'A14', 'A16', 'A18', SELO_A_VERIFICAR]);

/** O selo da claquete: o escolhido (um selo de verdade, não o "Com selo" da importação) ou o que o texto traz. */
export const seloDaChamada = (escolhido: string | undefined, doc: NoJSON) => (escolhido && SELOS_DA_CLASSIFICACAO.has(escolhido) ? escolhido : seloNoTexto(doc));
