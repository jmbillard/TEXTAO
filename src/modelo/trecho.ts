/* O tipo do trecho do Roteiro (#187): o que cada parágrafo é (locução, sonora, arte, locação…), guardado no trecho ou
   adivinhado pelo texto. Regras puras, usadas pelo editor de escrita e pelas colunas. */
import { analisarSonoras, ehLocucao, NAO_E_NOME } from './sonora';
import { chaveDeArte } from './diferencas';
import { RITMO } from './exportar';
import type { NoJSON, TipoEtiqueta } from './tipos';

export const TIPOS_DO_TRECHO = ['texto', 'locucao', 'sonora', 'trilha', 'locutor', 'arte', 'edicao', 'producao', 'locacao', 'comentario'] as const;
export type TipoDoTrecho = (typeof TIPOS_DO_TRECHO)[number];

/** O tipo do trecho e se a pessoa o confirmou (false: é o palpite, que aparece com "?"). */
export interface TipoLido {
  tipo: TipoDoTrecho;
  confirmado: boolean;
}

/** É um dos tipos de trecho que existem? */
export const ehTipoDoTrecho = (t: unknown): t is TipoDoTrecho => (TIPOS_DO_TRECHO as readonly unknown[]).includes(t);
const ehTipo = ehTipoDoTrecho;

/** A etiqueta da revisão que, no trecho inteiro, é o tipo dele; o "pode cortar" não é tipo. */
const TIPO_DA_ETIQUETA: Partial<Record<TipoEtiqueta, TipoDoTrecho>> = {
  sonoplastia: 'trilha',
  edicao: 'edicao',
  locutor: 'locutor',
  producao: 'producao',
  comentario: 'comentario',
};

/** "Dona Cida, de Ribeirão Preto: fala": o nome (com minúsculas), a vírgula, de onde, os dois-pontos e a fala. */
const RE_NOME_DE_ONDE = /^\s*(\p{Lu}\p{Ll}[\p{L}'’.-]*)(?:\s+[\p{L}'’.-]+){0,3}\s*,\s*[^:,\n]{2,60}:\s+\S/u;

const ehSonora = (texto: string) => {
  const m = RE_NOME_DE_ONDE.exec(texto);
  if (m && !NAO_E_NOME.test(m[1])) return true;
  // os formatos que a revisão já reconhece (timecode, origem, "Nome: fala"), começando no início do trecho
  return analisarSonoras(texto).some((s) => s.ini === texto.length - texto.trimStart().length);
};

/** A trilha (a sonoplastia): "TRILHA", "BG", "SOBE SOM" ou "SFX" no começo, em caixa alta; ou "Trilha:" em qualquer caixa. */
const RE_TRILHA = /^\s*(?:TRILHA|BG|SOBE\s+SOM|SFX)\b/u;
const RE_TRILHA_DOIS_PONTOS = /^\s*(?:trilha|bg|sfx)\s*:/iu;
const ehTrilha = (texto: string) => RE_TRILHA.test(texto) || RE_TRILHA_DOIS_PONTOS.test(texto);

/** A locação marcada à mão: "LOCAÇÃO: cozinha", "Cenário: quintal". */
const RE_LOCACAO = /^\s*(?:loca[cç][aã]o|cen[aá]rio)\s*:/iu;

/** O cabeçalho das colunas sozinho no trecho ("ILUSTRA", "ÁUDIO", "TEXTO"): não é locução nem nada (#461). */
const RE_CABECALHO_DAS_COLUNAS = /^\s*(?:ILUSTRA(?:[CÇ][AÃ]O)?|[AÁ]UDIO|V[IÍ]DEO|TEXTO|INSTRU[CÇ][OÕ]ES)\s*$/iu;

/** O rótulo que abre uma linha de produção (#461): o contato ("PRODUÇÃO:"), o material ("MATERIAL DISPONÍVEL…",
    "CAMINHO:", "ARQUIVOS:") e a duração da chamada ("**tempo: 30”"). */
const RE_ROTULO_DE_PRODUCAO = /^[\s*]*(?:(?:produ[cç][aã]o|contato|caminho|arquivos?)\s*:|material\s+dispon[ií]vel\b|(?:tempo|dura[cç][aã]o)\s*:\s*\d|fechar\s+com\s+\d)/iu;

/**
 * A linha de produção (#461): o contato da produção, o material na rede (o caminho, os arquivos, as avulsas com o
 * ponto) e a duração. Vai para a produção, nunca é locução, mesmo em caixa alta. Também a linha que é só fichas (o
 * caminho, o nome do arquivo, "Av1 no Tc: 01.08"). A sonora ("(Cap.77/bl03) 13.35 Fulana: …") não é: ela tem a fala.
 */
export function ehLinhaDeProducao(texto: string): boolean {
  if (RE_ROTULO_DE_PRODUCAO.test(texto)) return true;
  const fichas = fichasDoTexto(texto);
  if (!fichas.length || fichas.some((f) => f.tipo === 'timecode' && !RE_TC_AVULSA_INTEIRO.test(f.texto))) return false;
  let resto = texto;
  for (const f of [...fichas].reverse()) resto = resto.slice(0, f.ini) + resto.slice(f.fim);
  return !/[\p{L}\p{N}]/u.test(resto);
}

/** "Lettering:" no começo: o texto que vai escrito na tela (#460). */
const RE_LETTERING = /^\s*lettering\s*:/iu;

/** O TC no começo do trecho ("03:00", "12;22", "00:01:36:16"), colado ou não ao que vem depois; com a saída depois do
    traço, quando é o intervalo da decupagem colada ("00:08:23:18 - 00:08:29:20 Plano aberto", #592). */
const RE_TC_NO_COMECO = /^\s*\d{1,2}(?:[:.;]\d{2}){1,3}(?!\d)\s*(?:[-–—]\s*\d{1,2}(?:[:.;]\d{2}){1,3}(?!\d)\s*)?/u;
/** Quem fala e a fala, depois do TC: "Valdecy: Nosso banco…". */
const RE_QUEM_FALA = /^[^:\n]{2,70}:\s*\S/u;

/** O trecho que começa com TC (#460): com quem fala, sonora; com a descrição da imagem, edição. A hora na frente da
    locução ("21:30 NO DOMINGO ANIMADO") fica com a locução. */
function tipoPeloTc(texto: string): TipoDoTrecho | null {
  const tc = RE_TC_NO_COMECO.exec(texto);
  const resto = tc ? texto.slice(tc[0].length) : '';
  if (!resto.trim()) return null;
  if (RE_QUEM_FALA.test(resto)) return 'sonora';
  return ehLocucao(resto) ? null : 'edicao';
}

/** O tipo que o texto sugere: nunca é confirmado, quem confirma é a pessoa. */
export function palpiteDoTipo(texto: string): TipoDoTrecho {
  if (RE_CABECALHO_DAS_COLUNAS.test(texto)) return 'texto';
  if (ehLinhaDeProducao(texto)) return 'producao';
  if (ehTrilha(texto)) return 'trilha';
  if (RE_LOCACAO.test(texto)) return 'locacao';
  if (RE_LETTERING.test(texto)) return 'arte';
  const peloTc = tipoPeloTc(texto);
  if (peloTc) return peloTc;
  if (ehLocucao(texto)) return 'locucao';
  if (ehSonora(texto)) return 'sonora';
  return 'texto';
}

/** O texto do trecho, com a quebra de linha como "\n". */
/** O que um nó de dentro do trecho vale no texto dele: o texto, a quebra de linha como "\n" e o resto (a imagem) como nada. */
export const textoDoNoDoTrecho = (tipo: string, texto?: string | null) => (tipo === 'hardBreak' ? '\n' : (texto ?? ''));
export const textoDoTrecho = (p: NoJSON) => (p.content ?? []).map((n) => textoDoNoDoTrecho(n.type, n.text)).join('');

/** O tipo que as marcas da revisão dão ao trecho: a arte ou a mesma etiqueta em todo o texto dele. */
function tipoPelasMarcas(p: NoJSON): TipoDoTrecho | null {
  const pedacos = (p.content ?? []).filter((n) => n.type === 'text' && n.text?.trim());
  if (!pedacos.length) return null;
  if (pedacos.every((n) => n.marks?.some((m) => m.type === 'arte'))) return 'arte';
  const tipos = new Set(pedacos.map((n) => n.marks?.find((m) => m.type === 'etiqueta')?.attrs?.tipo));
  const [etq] = tipos;
  return tipos.size === 1 ? (TIPO_DA_ETIQUETA[etq as TipoEtiqueta] ?? null) : null;
}

/**
 * O tipo do trecho: o guardado nele (confirmado ou palpite); sem tipo guardado (os roteiros de antes e os que chegam de
 * fora), a arte ou a etiqueta que cobre o trecho inteiro, como a revisão marcou; e, sem nada, o palpite pelo texto.
 */
export function tipoDoTrecho(p: NoJSON): TipoLido {
  const guardado = p.attrs?.tipo;
  if (ehTipo(guardado)) return { tipo: guardado, confirmado: p.attrs?.confirmado === true };
  const pelasMarcas = tipoPelasMarcas(p);
  if (pelasMarcas) return { tipo: pelasMarcas, confirmado: true };
  return { tipo: palpiteDoTipo(textoDoTrecho(p)), confirmado: false };
}

/** O trecho que está em palpite (o "?" da margem): com texto e com o tipo sem confirmar. O texto sem tipo não é palpite
    de nada. A linha dos palpites e o Mandar contam estes. */
export const emPalpite = (t: TipoLido, texto: string) => !t.confirmado && t.tipo !== 'texto' && !!texto.trim();

/** Os índices dos trechos do documento que estão em palpite. */
export function trechosEmPalpite(doc: NoJSON): number[] {
  const out: number[] = [];
  (doc.content ?? []).forEach((p, i) => {
    if (p.type === 'paragraph' && emPalpite(tipoDoTrecho(p), textoDoTrecho(p))) out.push(i);
  });
  return out;
}

/**
 * O documento que chega de fora (o arquivo aberto, o texto colado) com o tipo guardado em cada trecho (#195), para
 * começar a ser escrito: o que a arte ou a etiqueta cobre inteiro, como a fila leu, fica confirmado; o resto fica com
 * o palpite pelo texto, com "?". O trecho que já tem tipo guardado fica como está.
 */
export function comOsTiposGuardados(no: NoJSON): NoJSON {
  if (no.type === 'paragraph') {
    if (ehTipo(no.attrs?.tipo)) return no;
    const { tipo, confirmado } = tipoDoTrecho(no);
    return { ...no, attrs: { ...no.attrs, tipo, confirmado } };
  }
  return no.content ? { ...no, content: no.content.map(comOsTiposGuardados) } : no;
}

/** Onde o trecho fica nas colunas: no vídeo, no áudio ou na linha inteira, por cima das duas. */
export type ColunaDoTrecho = 'video' | 'audio' | 'linha';

const COLUNA: Record<TipoDoTrecho, ColunaDoTrecho> = {
  arte: 'video',
  edicao: 'video',
  producao: 'video',
  comentario: 'video',
  locucao: 'audio',
  sonora: 'audio',
  trilha: 'audio',
  locutor: 'audio',
  texto: 'audio',
  locacao: 'linha',
};

/** A coluna de cada tipo: arte, edição e produção no vídeo; locução, sonora, trilha, para o locutor e o texto sem tipo
    no áudio; a locação na linha inteira (ela agrupa os trechos que vêm depois). O comentário fica com as notas, no vídeo. */
export const colunaDoTipo = (tipo: TipoDoTrecho): ColunaDoTrecho => COLUNA[tipo];

/** Um grupo das colunas (#193): a locação, sozinha na linha inteira, ou o vídeo e o áudio que andam lado a lado (os
    índices dos trechos, na ordem do texto). */
export type GrupoDasColunas = { tipo: 'linha'; trecho: number } | { tipo: 'par'; video: number[]; audio: number[] };

/**
 * Os grupos das colunas, na ordem do texto: os vídeos seguidos e depois os áudios seguidos andam juntos; um vídeo que
 * vem depois de um áudio abre um grupo novo, e a locação fecha o grupo e fica numa linha só dela. O trecho que abre uma
 * divisão (`divisoes[i]`, a "Nova divisão aqui" das colunas, #460) também começa um grupo. É a mesma regra da grade na
 * folha e da tabela do .docx.
 *
 * P35 (teste de uso, 20/12/2026): o vídeo logo depois de um áudio cujo grupo ainda não tem vídeo entra nele, ao lado
 * da locução (a arte que vem depois da locução não abre uma linha com o áudio vazio), como o áudio que vem depois do
 * vídeo já fazia.
 */
export function gruposDasColunas(tipos: readonly TipoDoTrecho[], divisoes: readonly boolean[] = []): GrupoDasColunas[] {
  const out: GrupoDasColunas[] = [];
  let par: { tipo: 'par'; video: number[]; audio: number[] } | null = null;
  tipos.forEach((tipo, i) => {
    const coluna = colunaDoTipo(tipo);
    if (coluna === 'linha') {
      par = null;
      out.push({ tipo: 'linha', trecho: i });
      return;
    }
    if (!par || divisoes[i] || (coluna === 'video' && par.audio.length && par.video.length)) out.push((par = { tipo: 'par', video: [], audio: [] }));
    par[coluna].push(i);
  });
  return out;
}

/** Onde o trecho fica na grade da folha: a linha (de 1), a coluna, quantas linhas ele ocupa e se abre ou fecha a
    coluna dele no grupo (o fio de cima e o de baixo da tabela da Folha). */
export interface LugarNaGrade {
  linha: number;
  coluna: ColunaDoTrecho;
  vao: number;
  abre: boolean;
  fecha: boolean;
}
/** A célula vazia de um grupo sem trecho numa das colunas; entra na folha depois do último trecho do grupo. */
export interface VazioNaGrade {
  linha: number;
  coluna: 'video' | 'audio';
  vao: number;
  depoisDo: number;
}

/** A altura (o degrau) de cada trecho de um lado da divisão: o de cima mais um, mais o degrau guardado nele (as alturas
    do outro lado que ele pula, #460). */
export function alturasDaPilha(degraus: readonly number[]): number[] {
  let d = -1;
  return degraus.map((r) => (d = d + 1 + Math.max(0, r || 0)));
}

/**
 * A grade das colunas na folha: cada trecho na linha e na coluna dele, um embaixo do outro dentro do grupo; cada um vai
 * até o começo do seguinte do mesmo lado, e o último até o fim do grupo. O degrau guardado no trecho (`degraus[i]`, #460)
 * o faz pular alturas e começar ao lado do trecho do outro lado que está ali. A coluna sem trecho (ou o alto dela, antes
 * do primeiro) vira uma célula vazia. Assim cada grupo é uma linha da tabela, como no .docx.
 */
export function gradeDasColunas(tipos: readonly TipoDoTrecho[], divisoes: readonly boolean[] = [], degraus: readonly number[] = []): { lugares: LugarNaGrade[]; vazios: VazioNaGrade[] } {
  const lugares: LugarNaGrade[] = [];
  const vazios: VazioNaGrade[] = [];
  let linha = 1;
  for (const g of gruposDasColunas(tipos, divisoes)) {
    if (g.tipo === 'linha') {
      lugares[g.trecho] = { linha: linha++, coluna: 'linha', vao: 1, abre: true, fecha: true };
      continue;
    }
    const alturas = { video: alturasDaPilha(g.video.map((t) => degraus[t] ?? 0)), audio: alturasDaPilha(g.audio.map((t) => degraus[t] ?? 0)) };
    const altura = Math.max(1, ...['video', 'audio'].flatMap((c) => alturas[c as 'video' | 'audio'].map((d) => d + 1)));
    const ultimo = Math.max(...g.video, ...g.audio);
    for (const coluna of ['video', 'audio'] as const) {
      const lista = g[coluna];
      const d = alturas[coluna];
      if (!lista.length || d[0] > 0) vazios.push({ linha, coluna, vao: lista.length ? d[0] : altura, depoisDo: ultimo });
      lista.forEach((t, k) => {
        const fecha = k === lista.length - 1;
        lugares[t] = { linha: linha + d[k], coluna, vao: (fecha ? altura : d[k + 1]) - d[k], abre: d[k] === 0, fecha };
      });
    }
    linha += altura;
  }
  return { lugares, vazios };
}

/** Um timecode, um arquivo da rede ou o corte da edição ("/edit/", #462) achado no texto, que vira ficha: [ini, fim)
    no texto. */
export interface FichaNoTexto {
  tipo: 'timecode' | 'arquivo' | 'corte';
  ini: number;
  fim: number;
  texto: string;
  /** O que o balão mostra e copia quando é mais do que o texto: o ponto depois do corte com a origem da sonora
      ("(Cap.77/bl03) 03.59"). */
  completo?: string;
}

/** 00:12:41:08 (com quadros), 00:12:41 e 00:12, sem ser pedaço de outro número. */
const RE_TIMECODE = /(?<![\d:;.])\d{2}:\d{2}(?:[:;]\d{2}){0,2}(?![\d:;]|\.\d)/g;

/** "aos 1'20''": minutos e segundos depois de um "aos" (sem ele, 1'20'' é a duração da chamada). A ficha é só o tempo. */
const RE_AOS = /(?<![\p{L}\p{N}])aos\s+(\d{1,2}['’]\d{1,2}(?:''|’’|"|”))/giu;

/** O ponto no material com dois dígitos e ponto ou dois-pontos ("01.08", "13.35"): só vale com o contexto em volta. */
const TC_COM_PONTO = String.raw`\d{1,2}[.:]\d{2}(?:[.:]\d{2}){0,2}(?![\d:]|\.\d)`;
/** "Av1 no Tc: 01.08" (a avulsa e o ponto nela) ou só "TC: 01.08" (#461). A ficha é a avulsa com o ponto. */
const TC_AVULSA = String.raw`(?:\bAv\.?\s*\d+\s+(?:no\s+)?)?\bTC\s*:?\s*${TC_COM_PONTO}`;
const RE_TC_AVULSA = new RegExp(TC_AVULSA, 'giu');
const RE_TC_AVULSA_INTEIRO = new RegExp(`^${TC_AVULSA}$`, 'iu');
/** "(Cap.77/bl03) 13.35": a origem entre parênteses (o capítulo, o bloco, o PGM, o episódio) e o ponto (#461). */
/** O corte da edição no meio da sonora (#462): o que vem depois é outro trecho do material. */
const RE_CORTE = /\/edit\//giu;
/** O ponto logo depois do corte ("/edit/ 03.59 …"): a ficha é só o ponto, com a origem da sonora no balão. */
const RE_TC_DEPOIS_DO_CORTE = new RegExp(String.raw`\/edit\/\s*(${TC_COM_PONTO})(?=\s|$)`, 'giu');
const RE_TC_COM_ORIGEM = new RegExp(String.raw`\((?=[^()]*\b(?:cap|bl|bloco|pgm|ep)\.?\s*\d)[^()\n]{2,60}\)\s*${TC_COM_PONTO}`, 'giu');

/** O caminho: \\servidor\pasta, /Volumes/…, smb://, afp://, a letra do Windows (C:\…) e a pasta pessoal (/Users/…,
    /home/…, ~/…), até o espaço. */
const RE_CAMINHO = /\\\\[\p{L}\p{N}_.$-]+\\\S*|(?:smb|afp):\/\/\S+|\/Volumes\/\S+|(?<![\p{L}\p{N}])[A-Za-z]:[\\/]\S+|(?<![\p{L}\p{N}/])(?:\/Users\/|\/home\/|~\/)\S+/giu;
/** O caminho entre aspas (19/12/2026, Jean: "o que ele colocar tem que entrar"): o que começa na raiz (C:\, \\, /,
    ~/, smb://), o que tem barra e termina numa extensão, ou o nome de um arquivo de vídeo, som ou imagem, com espaço e
    tudo; as aspas ficam fora da ficha. A data entre aspas ("20/12") não é caminho, nem o letreiro que começa na data ou
    termina num endereço de site ("26/12 NO GLOBOPLAY.COM", a revisão termonuclear de 19/12). */
const RE_CAMINHO_ENTRE_ASPAS = new RegExp(
  String.raw`(?<=["“])(?:(?:[A-Za-z]:[\\/]|\\\\|\/|~\/|(?:smb|afp):\/\/)[^"“”\n]+|(?!\d{1,2}\/\d{1,2}(?!\d))[^"“”\n]*[\\/][^"“”\n]*\.(?!(?:com|br|net|org|gov|tv)(?![\p{L}\p{N}]))[\p{L}\p{N}]{2,5}|[^"“”\n\\/]+\.(?:mov|mxf|wav|mp4|m4v|webm|aif|aiff|mp3|png|jpe?g|psd|aep|ai))(?=["”])`,
  'giu',
);
/** O caminho da Mídia Central (o MC), com as pastas separadas por " / " e espaço nos nomes: "Projects / Main / … /
    CAP_077", até o fim da linha (#461). */
const RE_CAMINHO_DO_MC = /\bProjects(?:[ \t]*\/[ \t]*[^/\n]*[^/\s])+/gu;
const EXTENSOES = ['mov', 'mxf', 'wav', 'mp4', 'aif', 'aiff'];
/** O nome de um arquivo de vídeo ou de som, solto no texto. */
const RE_ARQUIVO = new RegExp(String.raw`(?<![\p{L}\p{N}_.\\/-])[\p{L}\p{N}_-][\p{L}\p{N}_.-]*\.(?:${EXTENSOES.join('|')})(?![\p{L}\p{N}])`, 'giu');
/** O nome com espaço antes do sublinhado, como o MC grava ("NOVELA FICTICIA_NF077161_v2.mxf", #461: o programa, o
    código e a versão, com dois sublinhados): em caixa alta antes do sublinhado e no começo da linha ou depois de
    dois-pontos. Fora disso, o espaço separa as palavras ("USE O ARQUIVO CENA_12.MOV" é só "CENA_12.MOV"). */
const RE_ARQUIVO_COM_ESPACO = new RegExp(
  String.raw`(?<=(?:^|[\n:])[ \t•*-]*)\p{Lu}[\p{Lu}\p{N}-]*(?: \p{Lu}[\p{Lu}\p{N}-]*)+_[\p{L}\p{N}.-]+_[\p{L}\p{N}_.-]*\.(?:${EXTENSOES.map((e) => [...e].map((c) => `[${c}${c.toUpperCase()}]`).join('')).join('|')})(?![\p{L}\p{N}])`,
  'gu',
);
/** A pontuação da frase colada no fim do caminho não é dele. */
const RE_PONTUACAO_NO_FIM = /[.,;:!?)\]}"'”’]+$/u;

const achar = (texto: string, re: RegExp, tipo: FichaNoTexto['tipo'], grupo = 0): FichaNoTexto[] =>
  [...texto.matchAll(re)].map((m) => {
    const achado = grupo ? m[grupo] : m[0].replace(RE_PONTUACAO_NO_FIM, '');
    const ini = m.index + (grupo ? m[0].length - achado.length : 0);
    return { tipo, ini, fim: ini + achado.length, texto: achado };
  });

/** O ponto depois de cada corte, com a origem (o capítulo e o bloco) do último timecode com origem antes dele. */
function pontosDepoisDoCorte(texto: string): FichaNoTexto[] {
  const origens = [...texto.matchAll(RE_TC_COM_ORIGEM)].map((m) => ({ ini: m.index, origem: /^\([^()]*\)/.exec(m[0])![0] }));
  return achar(texto, RE_TC_DEPOIS_DO_CORTE, 'timecode', 1).map((f) => {
    const origem = origens.filter((o) => o.ini < f.ini).pop()?.origem;
    return origem ? { ...f, completo: `${origem} ${f.texto}` } : f;
  });
}

/** As fichas já lidas, pelo texto do trecho: a cada tecla, a folha, a lateral e o rodapé perguntam por todos os trechos,
    e só um mudou. O mapa recomeça ao encher. */
const fichasLidas = new Map<string, readonly FichaNoTexto[]>();
const MAX_FICHAS_LIDAS = 2000;

/** Os timecodes e os arquivos da rede do texto, na ordem, sem se sobrepor: o timecode dentro de um caminho é do caminho. */
export function fichasDoTexto(texto: string): readonly FichaNoTexto[] {
  let fichas = fichasLidas.get(texto);
  if (!fichas) {
    if (fichasLidas.size >= MAX_FICHAS_LIDAS) fichasLidas.clear();
    fichasLidas.set(texto, (fichas = lerFichas(texto)));
  }
  return fichas;
}
function lerFichas(texto: string): FichaNoTexto[] {
  const candidatas = [
    ...achar(texto, RE_CAMINHO_ENTRE_ASPAS, 'arquivo'),
    ...achar(texto, RE_CAMINHO, 'arquivo'),
    ...achar(texto, RE_CAMINHO_DO_MC, 'arquivo'),
    ...achar(texto, RE_ARQUIVO_COM_ESPACO, 'arquivo'),
    ...achar(texto, RE_ARQUIVO, 'arquivo'),
    ...achar(texto, RE_TC_COM_ORIGEM, 'timecode'),
    ...achar(texto, RE_CORTE, 'corte'),
    ...pontosDepoisDoCorte(texto),
    ...achar(texto, RE_TC_AVULSA, 'timecode'),
    ...achar(texto, RE_TIMECODE, 'timecode'),
    ...achar(texto, RE_AOS, 'timecode', 1),
  ];
  const out: FichaNoTexto[] = [];
  for (const f of candidatas) if (!out.some((o) => f.ini < o.fim && o.ini < f.fim)) out.push(f);
  return out.sort((a, b) => a.ini - b.ini);
}

/** O timecode inteiro, como a edição escreve (HH:MM:SS:FF): com dois números é minutos e segundos ("03.59" →
    00:03:59:00), com três, horas, minutos e segundos; com quatro, já tem os quadros. */
export function timecodeInteiro(ponto: string): string {
  const p = ponto.split(/[.:;]/).map((n) => n.padStart(2, '0'));
  if (p.length === 2) return `00:${p[0]}:${p[1]}:00`;
  if (p.length === 3) return `${p[0]}:${p[1]}:${p[2]}:00`;
  return p.slice(0, 4).join(':');
}

/** Um timecode da sonora para o vídeo da mesma linha nas colunas (#460): o ponto inteiro e a origem ("Cap.77/bl03"). */
export interface TimecodeDaSonora {
  tc: string;
  origem: string;
  /** Onde a ficha está no texto do trecho, [ini, fim). */
  ini: number;
  fim: number;
}

/** Os timecodes de um trecho (o "aos 1'20''" é tempo da chamada, não ponto do material, e fica fora). */
export function timecodesDoTrecho(texto: string): TimecodeDaSonora[] {
  return fichasDoTexto(texto)
    .filter((f) => f.tipo === 'timecode' && !/['’]/.test(f.texto))
    .map((f) => {
      const todo = f.completo ?? f.texto;
      const origem = /^\(([^()]*)\)/.exec(todo)?.[1] ?? '';
      const ponto = /(\d{1,2}(?:[.:;]\d{2}){1,3})\s*$/.exec(todo)?.[1] ?? todo;
      return { tc: timecodeInteiro(ponto), origem, ini: f.ini, fim: f.fim };
    });
}

/* ---------- o palpite de arte (#464) ---------- */

/** Um trecho que parece arte e não foi sublinhado: [ini, fim) no texto do trecho. */
export interface PalpiteDeArte {
  ini: number;
  fim: number;
  texto: string;
}

const SEM_LETRA_ANTES = String.raw`(?<![\p{L}\p{N}])`;
const SEM_LETRA_DEPOIS = String.raw`(?![\p{L}\p{N}])`;
/** Os termos da arte: LOGO, ASSINA, ASSINATURA, CARTELA, LETTERING, GC e "ARTE:" (só com os dois-pontos). Palavra
    inteira: "logotipo" e "logomarca" não contam. */
const TERMO_DE_ARTE = String.raw`(?:logos?|assina(?:tura)?|cartela|lettering|gc|arte(?=\s*:))${SEM_LETRA_DEPOIS}`;
/** O verbo da edição antes do termo ("BATE CARTELA", "Encerra com logo"): fica fora do sublinhado. */
const VERBO_DA_EDICAO = String.raw`(?:(?:bate|encerra|fecha|abre|entra)(?:\s+com)?\s+)?`;
const RE_TERMO_DENTRO = new RegExp(`${SEM_LETRA_ANTES}${VERBO_DA_EDICAO}(${TERMO_DE_ARTE})`, 'iu');
/** Fora do parêntese, na dúvida não sugere: ASSINA e ASSINATURA não valem ("ASSINATURA ANUAL COM DESCONTO" é locução) e o
    LOGO só vale com o verbo da edição ("BATE LOGO") ou com os dois-pontos ("LOGO: …"); "LOGO NA SEQUÊNCIA" é advérbio. */
const TERMO_FORA_COM_VERBO = String.raw`(?:logos?|cartela|lettering|gc)${SEM_LETRA_DEPOIS}`;
const TERMO_FORA_SOLTO = String.raw`(?:(?:logos?|arte)(?=\s*:)|cartela|lettering|gc)${SEM_LETRA_DEPOIS}`;
const VERBO_OBRIGATORIO = String.raw`(?:bate|encerra|fecha|abre|entra)(?:\s+com)?\s+`;
const RE_TERMO_NO_COMECO = new RegExp(
  String.raw`(?<=^|\n)[ \t•*-]*(?:${VERBO_OBRIGATORIO}(${TERMO_FORA_COM_VERBO})|(${TERMO_FORA_SOLTO}))`,
  'giu',
);
const RE_ENTRE_PARENTESES = /\(+([^()\n]*)\)+/gu;
/** Onde acaba a arte fora do parêntese: o parêntese, a quebra de linha ou o fim da frase. */
const RE_FIM_DA_FRASE = /[(\n]|[.!?…](?=\s|$)/u;

/** A arte que começa no termo em `t` e vai até `fim`: depois dos dois-pontos do rótulo, sem a pontuação das pontas. */
function palpiteDesde(texto: string, t: number, fim: number): PalpiteDeArte | null {
  let ini = t;
  const rotulo = /^[\p{L}]+\s*:\s*/u.exec(texto.slice(t, fim));
  if (rotulo) ini += rotulo[0].length;
  let ate = fim;
  while (ate > ini && /[\s.,;:!?…\-–—]/u.test(texto[ate - 1])) ate--;
  while (ini < ate && /\s/u.test(texto[ini])) ini++;
  const trecho = texto.slice(ini, ate);
  return /[\p{L}\p{N}]/u.test(trecho) ? { ini, fim: ate, texto: trecho } : null;
}

/**
 * O palpite de arte (#464): os trechos que parecem arte pelos termos da arte (LOGO, ASSINA, ASSINATURA, CARTELA,
 * LETTERING, GC, "ARTE:"), sem caixa e sem acento. Dentro de um parêntese (a instrução, que não é lida), o termo em
 * qualquer lugar: a arte vai dele ao fim do parêntese. Fora, só a linha que começa com o termo (ou com o verbo da
 * edição e ele), até o fim da frase; na dúvida não sugere: ASSINA/ASSINATURA só valem no parêntese e o LOGO fora dele
 * só com o verbo da edição ou os dois-pontos. O termo no meio da fala ("FAÇA SUA ASSINATURA") não é palpite. Só sugere: o sublinhado é que faz a arte.
 */
export function palpitesDeArte(texto: string): PalpiteDeArte[] {
  const out: PalpiteDeArte[] = [];
  for (const m of texto.matchAll(RE_ENTRE_PARENTESES)) {
    const dentro = m.index + m[0].indexOf(m[1]);
    const t = RE_TERMO_DENTRO.exec(m[1]);
    if (!t) continue;
    const p = palpiteDesde(texto, dentro + t.index + t[0].length - t[1].length, dentro + m[1].length);
    if (p) out.push(p);
  }
  for (const m of texto.matchAll(RE_TERMO_NO_COMECO)) {
    const termo = m[1] ?? m[2];
    const t = m.index + m[0].length - termo.length;
    const fim = RE_FIM_DA_FRASE.exec(texto.slice(t));
    const p = palpiteDesde(texto, t, fim ? t + fim.index : texto.length);
    if (p && !out.some((o) => p.ini < o.fim && o.ini < p.fim)) out.push(p);
  }
  return out.sort((a, b) => a.ini - b.ini);
}

/** Uma arte da lista ao lado do texto: numerada na ordem da primeira aparição, com quantas vezes aparece. */
export interface ArteDoTexto {
  ordem: number;
  texto: string;
  vezes: number;
}

/** Os textos das artes de um trecho: ele inteiro, se o tipo guardado é arte; senão, cada arte marcada nele (a de
    pedaços vizinhos com a mesma identidade é uma só). */
function artesDoTrecho(p: NoJSON): string[] {
  if (p.attrs?.tipo === 'arte') return [textoDoTrecho(p)];
  const out: { id: unknown; texto: string }[] = [];
  let anterior: unknown = null;
  for (const n of p.content ?? []) {
    const m = n.type === 'text' ? n.marks?.find((x) => x.type === 'arte') : undefined;
    if (m && out.length && anterior === m.attrs?.id) out[out.length - 1].texto += n.text ?? '';
    else if (m) out.push({ id: m.attrs?.id, texto: n.text ?? '' });
    anterior = m ? m.attrs?.id : null;
  }
  return out.map((a) => a.texto);
}

/** Os trechos do documento, também os de dentro das colunas, na ordem. */
export const trechosDoDoc = (no: NoJSON): NoJSON[] => (no.type === 'paragraph' ? [no] : (no.content ?? []).flatMap(trechosDoDoc));

/**
 * A lista de artes do texto, sem repetir: a arte marcada no meio da frase e o trecho inteiro do tipo arte. É a mesma
 * arte quando o texto bate sem caixa, acento e pontuação (a chave do acervo); fica o texto da primeira aparição.
 */
export function artesDoTexto(doc: NoJSON): ArteDoTexto[] {
  const porChave = new Map<string, ArteDoTexto>();
  for (const texto of trechosDoDoc(doc).flatMap(artesDoTrecho)) {
    const k = chaveDeArte(texto);
    if (!k) continue;
    const ja = porChave.get(k);
    if (ja) ja.vezes++;
    else porChave.set(k, { ordem: porChave.size + 1, texto: texto.trim(), vezes: 1 });
  }
  return [...porChave.values()];
}

/* ---------- escrever na folha (#190) ---------- */

/** Como cada tipo aparece: o nome, o rótulo curto da margem e a dica do menu do "/". */
export const SOBRE_O_TIPO: Record<TipoDoTrecho, { nome: string; rotulo: string; dica: string }> = {
  locucao: { nome: 'Locução', rotulo: 'LOC', dica: 'caixa alta, conta no tempo' },
  arte: { nome: 'Arte', rotulo: 'ARTE', dica: 'o trecho todo vai para a lista da arte' },
  sonora: { nome: 'Sonora', rotulo: 'SONORA', dica: '“Nome, de onde: a fala”' },
  edicao: { nome: 'Edição', rotulo: 'EDIÇÃO', dica: 'imagem, corte, material' },
  trilha: { nome: 'Trilha', rotulo: 'TRILHA', dica: 'música, efeito, silêncio' },
  locutor: { nome: 'Para o locutor', rotulo: 'LOCUTOR', dica: 'o jeito de ler, para quem grava' },
  producao: { nome: 'Produção', rotulo: 'PRODUÇÃO', dica: 'o que a produção precisa providenciar' },
  locacao: { nome: 'Locação', rotulo: 'LOCAÇÃO', dica: 'onde a cena se passa; agrupa o que vem depois' },
  // 19/12/2026 (Jean): o recado para o design é tratado como o da Edição: o nome, o rótulo e o jeito do texto
  comentario: { nome: 'Design', rotulo: 'DESIGN', dica: 'o recado para o design, que vai no Enviar' },
  texto: { nome: 'Texto sem tipo', rotulo: 'TEXTO', dica: 'o PROMeiro adivinha pelo texto' },
};

/**
 * P13 (teste de uso, 19/12/2026): o prefixo que o roteiro do Word traz no começo da linha ("LOC:", "SONORA:", "ARTE:",
 * "NOTA PROD:"…) e o tipo que ele quer dizer: os rótulos e os nomes dos tipos (a mesma lista dos comandos do "/") e uns
 * poucos jeitos de sempre de escrever. O texto que sobra vem sem o prefixo. Sem prefixo conhecido, null.
 */
const semAcentoNemCaixa = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const PREFIXOS_DO_TIPO: Record<string, TipoDoTrecho> = (() => {
  const m: Record<string, TipoDoTrecho> = {};
  for (const [tipo, s] of Object.entries(SOBRE_O_TIPO) as [TipoDoTrecho, (typeof SOBRE_O_TIPO)[TipoDoTrecho]][]) {
    if (tipo === 'texto') continue;
    m[semAcentoNemCaixa(s.rotulo)] = tipo;
    m[semAcentoNemCaixa(s.nome)] = tipo;
  }
  Object.assign(m, { off: 'locucao', 'nota prod': 'producao', 'nota de producao': 'producao', prod: 'producao', 'para a producao': 'producao', 'para a edicao': 'edicao', 'nota edicao': 'edicao', 'nota de edicao': 'edicao', ed: 'edicao', 'p/ edicao': 'edicao', 'p/ design': 'comentario', 'para o design': 'comentario', 'nota design': 'comentario', loc: 'locucao', son: 'sonora' } satisfies Record<string, TipoDoTrecho>);
  return m;
})();
export function prefixoDoTipo(texto: string): { tipo: TipoDoTrecho; tamanho: number } | null {
  const m = /^\s*([\p{L}/][\p{L}/ .]{0,24}?)\s*:\s*/u.exec(texto);
  if (!m) return null;
  const tipo = PREFIXOS_DO_TIPO[semAcentoNemCaixa(m[1]).replace(/\s+/g, ' ').replace(/\.$/, '')];
  return tipo ? { tipo, tamanho: m[0].length } : null;
}

/** A ordem em que o Tab troca o tipo (e em que o menu do tipo os mostra, com os números de 1 a 0). */
export const CICLO_DOS_TIPOS: readonly TipoDoTrecho[] = ['locucao', 'arte', 'sonora', 'edicao', 'trilha', 'locutor', 'producao', 'locacao', 'comentario', 'texto'];

/** O tipo seguinte (Tab) ou o anterior (Shift+Tab), dando a volta. */
export function tipoVizinho(tipo: TipoDoTrecho, sentido: 1 | -1): TipoDoTrecho {
  const i = CICLO_DOS_TIPOS.indexOf(tipo);
  const n = CICLO_DOS_TIPOS.length;
  return CICLO_DOS_TIPOS[(i + sentido + n) % n];
}

/** Um comando do "/": troca o tipo do trecho ou põe uma ficha (timecode, arquivo) no texto. */
export interface ComandoDaBarra {
  id: string;
  nome: string;
  dica: string;
  tipo?: TipoDoTrecho;
}

const comandoDoTipo = (tipo: TipoDoTrecho): ComandoDaBarra => ({ id: tipo, tipo, nome: SOBRE_O_TIPO[tipo].nome, dica: SOBRE_O_TIPO[tipo].dica });

/** O "/comentario" não troca o tipo: pergunta qual dos dois, o recado ou o comentário (`ESCOLHAS_DO_COMENTARIO`). */
export const COMANDO_DO_COMENTARIO: ComandoDaBarra = { id: 'comentario', nome: 'Recado ou comentário', dica: 'recado para a edição, a produção ou o design; ou comentar o texto' };

/** Os comandos do "/", na ordem do menu: os tipos, o recado ou comentário, as fichas e, no fim, o texto sem tipo. */
export const COMANDOS_DA_BARRA: readonly ComandoDaBarra[] = [
  ...(['locucao', 'arte', 'sonora', 'edicao', 'trilha', 'locutor', 'producao', 'locacao'] as const).map(comandoDoTipo),
  COMANDO_DO_COMENTARIO,
  { id: 'timecode', nome: 'Timecode', dica: '00:00:00:00, vira ficha' },
  { id: 'arquivo', nome: 'Arquivo na rede', dica: '\\\\servidor\\pasta\\…, vira ficha' },
  comandoDoTipo('texto'),
];

/**
 * A escolha do "/comentario": o recado (o aviso dentro do texto que vai no Enviar) para a edição, a produção ou o design (19/12/2026: era "a arte"),
 * ou o comentário sobre o texto (o fio do #192, que não vai). O recado para a edição e para a produção é o trecho de
 * edição e o de produção (as orientações que a edição e a produção já leem); o recado para o design é o tipo
 * "comentario", o mesmo da etiqueta dos roteiros que chegam de fora.
 */
export interface EscolhaDoComentario {
  id: 'recado-edicao' | 'recado-producao' | 'recado-arte' | 'comentario';
  nome: string;
  dica: string;
  /** o tipo que o trecho ganha; sem ele, abre o fio do comentário */
  tipo?: TipoDoTrecho;
}
export const ESCOLHAS_DO_COMENTARIO: readonly EscolhaDoComentario[] = [
  { id: 'recado-edicao', nome: 'edição', dica: 'imagem, corte, material', tipo: 'edicao' },
  { id: 'recado-producao', nome: 'produção', dica: 'o que providenciar', tipo: 'producao' },
  { id: 'recado-arte', nome: 'design', dica: 'vai com o roteiro para o design', tipo: 'comentario' },
  { id: 'comentario', nome: 'Comentário sobre o texto', dica: 'a conversa no trecho, com resposta; não vai no Enviar' },
];


/** Os comandos que batem com o que se digitou depois do "/": primeiro os que começam com ele (pelo id ou pelo nome),
    depois os que o têm no nome. Sem caixa e sem acento. */
export function comandosQueBatem(q: string): ComandoDaBarra[] {
  const k = semAcentoNemCaixa(q.trim());
  if (!k) return [...COMANDOS_DA_BARRA];
  const comeca = COMANDOS_DA_BARRA.filter((c) => c.id.startsWith(k) || semAcentoNemCaixa(c.nome).startsWith(k));
  const tem = COMANDOS_DA_BARRA.filter((c) => !comeca.includes(c) && semAcentoNemCaixa(c.nome).includes(k));
  return [...comeca, ...tem];
}

/** O "/" que abre o menu: no começo do trecho ou depois de um espaço, só com letras depois (até 14). Devolve o que se
    digitou depois dele, ou null (uma data, um caminho, um espaço no meio). */
export function barraNoTexto(antesDoCursor: string): string | null {
  const m = /(?:^|\s)\/(\p{L}{0,14})$/u.exec(antesDoCursor);
  return m ? m[1] : null;
}

/** O nome do arquivo, sem as pastas: é o que a ficha mostra (o caminho inteiro abre no clique). */
export const nomeDoArquivo = (caminho: string) => caminho.split(/\s*[\\/]\s*/).filter(Boolean).pop() ?? caminho;

const contarPalavras = (s: string) => (s.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []).length;
/** O texto sem as fichas: o timecode e o caminho não são palavras. */
const semFichas = (texto: string) => {
  let out = texto;
  for (const f of [...fichasDoTexto(texto)].reverse()) out = out.slice(0, f.ini) + ' ' + out.slice(f.fim);
  return out;
};

/**
 * Os números do rodapé: as palavras do texto, as da locução e o tempo de leitura (a locução e a fala das sonoras, no
 * ritmo médio). Vale o tipo do trecho, confirmado ou palpite. Os timecodes e os arquivos não contam como palavras.
 */
export function contagemDoTexto(doc: NoJSON): { palavras: number; locucao: number; segundos: number } {
  let palavras = 0;
  let locucao = 0;
  let seg = 0;
  for (const p of trechosDoDoc(doc)) {
    const n = contarPalavras(semFichas(textoDoTrecho(p)));
    palavras += n;
    if (tipoDoTrecho(p).tipo === 'locucao') locucao += n;
    seg += segundosDaFala(p);
  }
  return { palavras, locucao, segundos: Math.round(seg) };
}

/** Quanto o trecho dura no ar, no ritmo médio: a locução inteira; da sonora, só a fala (a indicação da imagem e o corte
    da edição não são ouvidos, #462; sem a leitura, o que vem depois dos dois-pontos); o resto, nada. */
export function segundosDaFala(p: NoJSON): number {
  const { tipo } = tipoDoTrecho(p);
  if (tipo === 'locucao') return contarPalavras(semFichas(textoDoTrecho(p))) / RITMO.locucao;
  if (tipo !== 'sonora') return 0;
  const lidas = analisarSonoras(textoDoTrecho(p));
  return (lidas.length ? lidas.reduce((n, s) => n + contarPalavras(s.fala), 0) : contarPalavras(semFichas(textoDoTrecho(p)).replace(/^[^:\n]{1,60}:\s*/u, ''))) / RITMO.sonora;
}

/** O tempo como o rodapé mostra: "12s", "1min", "1min15s". */
/**
 * O tempo do roteiro no card aberto (#233), como a ficha escreve ("30''"): o alvo ("até 30''" no modo no máximo) e, sem
 * ele, a leitura estimada ("≈ 28''", discreta). Sem nenhum dos dois, null.
 */
export function tempoDoRoteiro({ alvo, modo, estimada }: { alvo?: number | null; modo?: 'fechar' | 'max' | null; estimada?: number | null }): { texto: string; estimada: boolean } | null {
  if (alvo != null && alvo > 0) return { texto: `${modo === 'max' ? 'até ' : ''}${alvo}''`, estimada: false };
  if (estimada != null && estimada > 0) return { texto: `≈ ${Math.round(estimada)}''`, estimada: true };
  return null;
}

export const duracaoLegivel = (seg: number) => (seg < 60 ? `${seg}s` : `${Math.floor(seg / 60)}min${seg % 60 ? `${String(seg % 60).padStart(2, '0')}s` : ''}`);

/**
 * #459: o roteiro escrito numa coluna só, repartido em Vídeo e Áudio para ler (o card do editor), como os de duas colunas:
 * cada trecho vai para a coluna do tipo dele (`colunaDoTipo`: a imagem e as indicações no vídeo, a fala e a locução no
 * áudio), nos mesmos grupos da grade da folha e da tabela do .docx (`gruposDasColunas`); a locação fica na linha inteira.
 * O texto sem tipo que ninguém confirmou (o palpite "texto": a indicação em caixa baixa, o "TÉC:") não é fala nem
 * locução: vai para o vídeo, como a técnica no protótipo aprovado. O documento que já tem as colunas (as `linha`) volta
 * como está; o parágrafo vazio sai, como na troca de layout.
 */
export function emVideoEAudio(doc: NoJSON): NoJSON {
  const nos = doc.content ?? [];
  if (nos.some((n) => n.type === 'linha')) return doc;
  const celula = (ps: NoJSON[]): NoJSON => ({ type: 'celula', content: ps.length ? ps : [{ type: 'paragraph' }] });
  const saida: NoJSON[] = [];
  let corrida: NoJSON[] = [];
  const fechar = () => {
    const tipos = corrida.map((p): TipoDoTrecho => {
      const { tipo, confirmado } = tipoDoTrecho(p);
      // (a edição é só um tipo do vídeo, para a conta dos grupos: o parágrafo fica como está)
      return tipo === 'texto' && !confirmado ? 'edicao' : tipo;
    });
    for (const g of gruposDasColunas(tipos))
      saida.push(g.tipo === 'linha' ? corrida[g.trecho] : { type: 'linha', content: [celula(g.video.map((i) => corrida[i])), celula(g.audio.map((i) => corrida[i]))] });
    corrida = [];
  };
  for (const n of nos) {
    if (n.type !== 'paragraph') {
      fechar();
      saida.push(n);
    } else if ((n.content ?? []).length) corrida.push(n);
  }
  fechar();
  return saida.length ? { ...doc, content: saida } : doc;
}
