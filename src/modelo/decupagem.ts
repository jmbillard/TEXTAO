/* A Decupagem do Roteiro (#460): cada TC que o texto aponta, uma vez só, na ordem do material. A fala
   (a sonora, com quem fala, a imagem e a origem) e a imagem (o TC com a descrição, na edição). A mesma lista na folha de
   escrita, na vista da edição e na tela do roteiro. Uma regra pura: quem usa passa o texto de cada trecho, o tipo dele e
   onde está na folha. As sonoras se reconhecem como no `exportar` (a mesma `analisarSonoras`, com o contexto da linha de
   cima); o TC solto, pelas fichas do texto, só onde o TC vai. */
import { analisarSonoras, lerContexto, lerTimecodeSolto, NAO_E_NOME, RE_LINHA_LOC, type ContextoSonora } from './sonora';
import { fichasDoTexto, textoDoTrecho, timecodeInteiro, tipoDoTrecho, trechosDoDoc, type TipoDoTrecho } from './trecho';
import { tcDoPlayer } from './tcDoPlayer';
import type { NoJSON, TrechoDaDecupagem } from './tipos';

/** Um trecho da folha: o texto, o tipo (o guardado ou o palpite) e onde está (a posição no documento, para levar à linha). */
export interface TrechoDaFolha {
  texto: string;
  tipo: TipoDoTrecho;
  onde: number;
}

/** Um TC da Decupagem: o timecode (HH:MM:SS:FF), a origem no material (o capítulo e o bloco, a
    fonte, a avulsa; vazia quando o texto não diz), o que é (a fala ou a imagem), quem fala, a imagem da sonora, a saída
    (quando o texto dá), onde aparece primeiro, em quantos trechos, em que trecho (contando só os que têm texto) e, na
    fala, o número da sonora no texto. */
export interface TcDaDecupagem {
  chave: string;
  tc: string;
  /** O tempo como o redator escreveu, quando não é um TC de relógio ("1'20''" do "aos 1'20''"); vazio nos outros. */
  escrito: string;
  origem: string;
  oque: string;
  quem: string;
  imagem: string;
  saida: string;
  tipo: 'fala' | 'imagem';
  onde: number;
  vezes: number;
  trecho: number;
  sonora: number;
}

/** O texto do trecho que a Decupagem leva para a folha: a nota, o TC de entrada e de saída e o arquivo ("nota, TC a TC,
    em caminho"; o caminho com espaço vai entre aspas, para a folha ler inteiro). A `decupagemDoTexto` lê de volta. */
export const textoDoTrechoDaDecupagem = (t: TrechoDaDecupagem) =>
  `${t.nota.trim() ? `${t.nota.trim()}, ` : ''}${tcDoPlayer(t.ini)} a ${tcDoPlayer(t.fim)}, em ${/\s/.test(t.caminho) ? `"${t.caminho}"` : t.caminho}`;

/** O TC curto, como se escreve no texto ("06:28"), quando não tem hora nem quadro. */
export const tcCurto = (tc: string) => (/^00:\d\d:\d\d:00$/.test(tc) ? tc.slice(3, 8) : tc);

/** O TC no começo do trecho de edição ou de sonora que não vira ficha ("12;22", "01.10 Abertura"): seguido de espaço e
    letra, nunca de outro dígito ("10.000 PESSOAS" é número). */
const TC_NO_COMECO = /^\s*(\d{1,2}(?:[:.;]\d{2}){1,3})\s+(?=\p{L})/u;
/** Quem fala na sonora: o nome antes dos dois-pontos ("Clara Dias: Nosso banco…"). */
const QUEM_FALA = /^([^:]{2,70}):\s*(.*)$/;
/** O bloco de decupagem ("BL 01 - 00:08:23:18 - 00:08:29:20 no palco"): o bloco é a origem, com a entrada e a saída. */
const BLOCO = /\bBL\s*(\d{1,3})(?!\d)\s*[-–—:]?\s*(\d{2}:\d{2}:\d{2}:\d{2})(?![:\d])(?:(?:\s*[-–—]\s*|\s+(?:a|até)\s+)(\d{2}:\d{2}:\d{2}:\d{2})(?![:\d]))?/giu;
/** O intervalo no começo da linha da decupagem colada ("00:08:23:18 - 00:08:29:20 Plano aberto", "02:10 – 02:14
    Fulano: …", #592): a entrada e a saída, com a descrição ou a fala depois. */
const INTERVALO = /^\s*(\d{2}:\d{2}(?:[:;]\d{2}){0,2})\s*(?:[-–—]|\s(?:a|até)\s)\s*(\d{2}:\d{2}(?:[:;]\d{2}){0,2})(?![:;\d])\s*/u;
/** Quem fala depois do intervalo: o nome com maiúscula antes dos dois-pontos. */
const NOME_E_FALA = /^(\p{Lu}[^:]{0,60}):\s*(.*)$/u;
/** A origem com o ponto sozinha na linha ("(Cap.77/bl03) 03.59"): vale para a fala da linha de baixo, como o TC solto. */
const ORIGEM_E_PONTO = /^\s*\(([^()]{2,90})\)\s*(\d{1,2}(?:[.:;]\d{2}){1,3})\s*$/u;
/** O take citado no meio do texto, entre colchetes, com o TC abrindo ("no take [12:19 Porta fechando.]"). */
const ABRE_O_COLCHETE = /\[\s*$/;
/** O "aos 1'20''": minutos e segundos com apóstrofo, escritos pelo redator. */
const MIN_SEG_ESCRITO = /^(\d{1,2})['’](\d{1,2})/;
const SOBRA = /^[\s\-–—:,;.]+|[\s\-–—:,;]+$/gu;

/** Onde o TC vai: o trecho de edição, de sonora e de produção (a avulsa), em qualquer lugar dele; no trecho sem tipo
    (o texto), só o que abre o trecho, o que diz de onde é e o que abre um take entre colchetes. Na locução, na arte, na trilha e nos outros, um número com cara
    de TC é hora, preço ou quantidade. */
const TIPOS_COM_TC: ReadonlySet<TipoDoTrecho> = new Set(['edicao', 'sonora', 'producao']);
const TIPOS_SEM_TC: ReadonlySet<TipoDoTrecho> = new Set(['locucao', 'arte', 'trilha', 'locutor', 'locacao', 'comentario']);
/** O reserva do TC no começo, só onde a pessoa escreve o ponto da imagem ou da fala. */
const TIPOS_COM_TC_NO_COMECO: ReadonlySet<TipoDoTrecho> = new Set(['edicao', 'sonora']);

const limpo = (s: string) => s.replace(/\s+/g, ' ').trim();
/** A origem para comparar: "(Cap.77/bl03)" e "cap.77 / BL03" são a mesma. */
const chaveDaOrigem = (origem: string) => origem.toLowerCase().replace(/[\s()]/g, '');
const semParenteses = (s: string) => s.replace(/^\(|\)$/g, '').trim();

/** A origem e o ponto de uma ficha de timecode: "(Cap.77/bl03) 13.35", "Av1 no Tc: 01.08", o ponto depois do corte e o
    "aos 1'20''" (que guarda o tempo como foi escrito). */
function daFicha(f: { texto: string; completo?: string }): { tc: string; origem: string; escrito: string } {
  const aos = MIN_SEG_ESCRITO.exec(f.texto);
  if (aos) return { tc: timecodeInteiro(`${aos[1]}:${aos[2]}`), origem: '', escrito: f.texto };
  const inteira = f.completo ?? f.texto;
  const ponto = /(\d{1,2}(?:[.:;]\d{2}){1,3})\s*$/.exec(inteira)?.[1] ?? f.texto;
  const entre = /^\(([^()]*)\)/.exec(inteira)?.[1];
  const avulsa = /^\s*(Av\.?\s*\d+)/i.exec(inteira)?.[1];
  return { tc: timecodeInteiro(ponto), origem: (entre ?? avulsa ?? '').trim(), escrito: '' };
}

type Lido = Omit<TcDaDecupagem, 'chave' | 'vezes' | 'trecho' | 'onde' | 'sonora' | 'escrito'> & { escrito?: string };

/** Os blocos de decupagem da linha ("BL 01 - …"): um item cada, com a observação no lugar da descrição. */
function blocosDo(texto: string): Lido[] {
  const blocos = [...texto.matchAll(BLOCO)];
  return blocos.map((m, i) => {
    const fim = m.index + m[0].length;
    const ate = blocos[i + 1]?.index ?? texto.length;
    return { tc: m[2], origem: `BL ${m[1].padStart(2, '0')}`, oque: texto.slice(fim, ate).replace(SOBRA, ''), quem: '', imagem: '', saida: m[3] ?? '', tipo: 'imagem' };
  });
}

/** O intervalo no começo do trecho: um item, a fala de quem fala ou a imagem. */
function intervaloDo(texto: string): Lido | null {
  const m = INTERVALO.exec(texto);
  if (!m) return null;
  const resto = oQueSobra(texto.slice(m[0].length));
  const fala = NOME_E_FALA.exec(resto);
  const temQuem = !!fala && !NAO_E_NOME.test(fala[1].trim().split(/\s+/)[0]);
  return { tc: timecodeInteiro(m[1]), origem: '', oque: temQuem ? fala[2] : resto, quem: temQuem ? fala[1].trim() : '', imagem: '', saida: timecodeInteiro(m[2]), tipo: temQuem ? 'fala' : 'imagem' };
}

/** As imagens do trecho: as fichas de timecode onde o TC vai. */
function imagensDo(texto: string, tipo: TipoDoTrecho): Lido[] {
  if (TIPOS_SEM_TC.has(tipo)) return [];
  const comeco = TIPOS_COM_TC_NO_COMECO.has(tipo) ? TC_NO_COMECO.exec(texto) : null;
  const fichas = fichasDoTexto(texto);
  // fora da edição, da sonora e da produção, só o ponto que diz de onde é (a origem, a avulsa), o que abre o trecho ou o
  // que abre um take entre colchetes (este, com o que o colchete diz)
  const inicio = texto.length - texto.trimStart().length;
  const noColchete = (f: (typeof fichas)[number]) => ABRE_O_COLCHETE.test(texto.slice(0, f.ini));
  const lidos: { tc: string; origem: string; escrito: string; saida: string; doColchete?: string; ficha: (typeof fichas)[number] }[] = fichas
    .filter((f) => f.tipo === 'timecode' && (TIPOS_COM_TC.has(tipo) || f.ini === inicio || !!daFicha(f).origem || noColchete(f)))
    .map((f) => {
      const lido = { ...daFicha(f), saida: '', ficha: f };
      if (TIPOS_COM_TC.has(tipo) || f.ini === inicio || lido.origem) return lido;
      const fim = texto.indexOf(']', f.fim);
      return { ...lido, doColchete: limpo(texto.slice(f.fim, fim < 0 ? undefined : fim)) };
    });
  // P39 (teste de uso, 20/12/2026): "00:00:01:00 a 00:00:03:12" é um pedaço só, a entrada e a saída (o trecho que a
  // decupagem leva para o texto), e não dois TCs
  const tcs: typeof lidos = [];
  for (const l of lidos) {
    const antes = tcs[tcs.length - 1];
    if (antes && !antes.saida && !l.origem && LIGA_A_SAIDA.test(texto.slice(antes.ficha.fim, l.ficha.ini))) antes.saida = l.tc;
    else tcs.push(l);
  }
  if (!tcs.length && comeco) tcs.push({ tc: timecodeInteiro(comeco[1]), origem: '', escrito: '', saida: '', ficha: { tipo: 'timecode', ini: 0, fim: 0, texto: comeco[1] } });
  if (!tcs.length) return [];
  const oque = oQueSobra(comeco ? texto.slice(comeco[0].length) : texto);
  const fala = tipo === 'sonora' ? QUEM_FALA.exec(oque) : null;
  return tcs.map(({ tc, origem, escrito, saida, doColchete }) => ({ tc, escrito, origem, oque: doColchete ?? (fala ? fala[2] : oque), quem: fala ? fala[1].trim() : '', imagem: '', saida, tipo: tipo === 'sonora' ? 'fala' : 'imagem' }));
}

/** O que liga a entrada à saída ("00:00:01:00 a 00:00:03:12", "até", o traço). */
const LIGA_A_SAIDA = /^\s*(?:a|até|[-–—])\s*$/iu;
/** O arquivo citado no fim do pedaço (", em \\srv\bruto\cena.mp4", com ou sem aspas): é o material, que a lista de
    Arquivos já mostra, e não o que tem no pedaço. */
const EM_ANTES_DO_ARQUIVO = /[,;]?\s*\bem\s*["“]?$/iu;

/**
 * O que o pedaço diz, sem os TCs: tira as fichas de timecode (com o "aos" do "aos 1'20''" e o "a" entre a entrada e a
 * saída) e o ", em arquivo" do material; o que fica de pontuação solta sai junto (P39: "…pela janela, a , em …").
 */
function oQueSobra(texto: string): string {
  let oque = texto;
  const fichas = fichasDoTexto(oque);
  for (let k = fichas.length - 1; k >= 0; k--) {
    const f = fichas[k];
    if (f.tipo === 'arquivo') {
      const em = EM_ANTES_DO_ARQUIVO.exec(oque.slice(0, f.ini));
      if (em) oque = oque.slice(0, em.index) + oque.slice(f.fim).replace(/^["”]/, '');
      continue;
    }
    const anterior = fichas[k - 1];
    let ate = f.ini;
    if (anterior?.tipo === 'timecode' && f.tipo === 'timecode' && LIGA_A_SAIDA.test(oque.slice(anterior.fim, f.ini))) ate = anterior.fim;
    const antes = MIN_SEG_ESCRITO.test(f.texto) ? oque.slice(0, ate).replace(/\baos\s*$/iu, '') : oque.slice(0, ate);
    oque = antes + oque.slice(f.fim);
  }
  // a pontuação que ficou sozinha entre o que sobrou (", ," vira ","), e a da ponta
  return limpo(oque)
    .replace(/\s*([,;])(?:\s*[,;])+/g, '$1')
    .replace(/\s+([,;])/g, '$1')
    .replace(SOBRA, '');
}

/** A origem da sonora sem o ponto ("MC/BL02/10.53" → "MC/BL02"). */
const origemDaSonora = (origem: string, tc: string) => limpo(semParenteses(tc ? origem.replace(/\s*\/\s*\d{1,2}[.:]\d{2}(?:[.:]\d{2})*\s*$/, '') : origem));

/**
 * A Decupagem do texto: um item por ponto do material (o timecode e a origem; o mesmo TC de dois capítulos são dois),
 * na ordem do material; o que se repete conta as vezes e fica no primeiro trecho. A fala sem TC não entra. A linha de
 * contexto ("FRAME IO ONLINE BLOCO 01") dá a origem das sonoras de baixo; o TC sozinho na linha vale para a fala da
 * linha seguinte.
 */
export function decupagemDoTexto(trechos: readonly TrechoDaFolha[]): TcDaDecupagem[] {
  const porChave = new Map<string, TcDaDecupagem>();
  let trecho = 0;
  let sonoras = 0;
  let ctx: ContextoSonora | null = null;
  let solto: { tc: string; origem: string; onde: number; trecho: number } | null = null;
  const por = (lido: Lido, onde: number, n: number, sonora = 0) => {
    if (!lido.tc) return;
    const item: TcDaDecupagem = { escrito: '', ...lido, chave: `${chaveDaOrigem(lido.origem)}|${lido.tc}`, onde, trecho: n, vezes: 1, sonora };
    const ja = porChave.get(item.chave);
    if (ja) ja.vezes++;
    else porChave.set(item.chave, item);
  };
  // o TC sozinho na linha que nenhuma fala usou fica como imagem, sem descrição
  const largarOSolto = () => {
    if (solto) por({ tc: solto.tc, origem: solto.origem || (ctx?.origemOriginal ?? ''), oque: '', quem: '', imagem: '', saida: '', tipo: 'imagem' }, solto.onde, solto.trecho);
    solto = null;
  };
  for (const { texto, tipo, onde } of trechos) {
    if (!texto.trim()) continue;
    trecho++;
    const contexto = lerContexto(texto);
    if (contexto) {
      largarOSolto();
      ctx = contexto;
      continue;
    }
    const comOrigem = ORIGEM_E_PONTO.exec(texto);
    const tcSolto = lerTimecodeSolto(texto) ?? comOrigem?.[2];
    if (tcSolto) {
      largarOSolto();
      solto = { tc: timecodeInteiro(tcSolto), origem: comOrigem?.[1].trim() ?? '', onde, trecho };
      ctx = { origem: ctx?.origem ?? 'outro', origemOriginal: ctx?.origemOriginal ?? '', bloco: ctx?.bloco ?? null, tcPendente: tcSolto };
      continue;
    }
    const intervalo = intervaloDo(texto);
    if (intervalo) {
      largarOSolto();
      if (intervalo.tipo === 'fala') sonoras++;
      por(intervalo, onde, trecho, intervalo.tipo === 'fala' ? sonoras : 0);
      continue;
    }
    const blocos = blocosDo(texto);
    if (blocos.length) {
      largarOSolto();
      for (const b of blocos) por(b, onde, trecho);
      continue;
    }
    const lidas = RE_LINHA_LOC.test(texto) ? [] : analisarSonoras(texto, ctx).filter((s) => s.timecodeOriginal || tipo === 'sonora');
    // a fala que a leitura das sonoras deixou sem TC, com a ficha de timecode no trecho ("Zélia: Aqui… 00:13:10:00"):
    // o TC é o da ficha
    const peloTcDaFicha = lidas.some((s) => !s.timecodeOriginal) && imagensDo(texto, tipo).length > 0;
    const achadas = peloTcDaFicha ? [] : lidas;
    const usouOSolto = !!ctx?.tcPendente && achadas.some((s) => s.timecodeOriginal === ctx?.tcPendente);
    const origemDoSolto = usouOSolto ? solto?.origem : '';
    if (usouOSolto) solto = null;
    else largarOSolto();
    const pendente = ctx?.tcPendente;
    if (ctx?.tcPendente) ctx = { ...ctx, tcPendente: undefined };
    if (achadas.length) {
      for (const s of achadas) {
        const tc = s.timecodeOriginal ? timecodeInteiro(s.timecodeOriginal) : '';
        const fala = s.fala || s.descricaoImagem;
        // sem quem fala, fora da sonora, é o ponto de uma imagem: não ganha número de sonora
        const imagem = !s.personagem && tipo !== 'sonora';
        if (!imagem) sonoras++;
        const doSolto = origemDoSolto && s.timecodeOriginal === pendente;
        por({ tc, origem: doSolto ? origemDoSolto : origemDaSonora(s.origemOriginal, tc), oque: limpo(fala), quem: s.personagem, imagem: s.fala && !imagem ? s.descricaoImagem : '', saida: s.timecodeSaida ? timecodeInteiro(s.timecodeSaida) : '', tipo: imagem ? 'imagem' : 'fala' }, onde, trecho, imagem ? 0 : sonoras);
      }
      continue;
    }
    for (const lido of imagensDo(texto, tipo)) {
      if (lido.tipo === 'fala') sonoras++;
      por(lido, onde, trecho, lido.tipo === 'fala' ? sonoras : 0);
    }
  }
  largarOSolto();
  return [...porChave.values()].sort((a, b) => a.tc.localeCompare(b.tc) || a.origem.localeCompare(b.origem));
}

/** O documento tem algum TC (a tela do roteiro decide por isto se a Decupagem fica ao lado). */
export const temTcNoDoc = (doc: NoJSON): boolean => decupagemDoTexto(trechosDoDoc(doc).map((p, i) => ({ texto: textoDoTrecho(p), tipo: tipoDoTrecho(p).tipo, onde: i }))).length > 0;

/** Quantos trechos com texto a folha tem (o "de M" do "trecho N de M"). */
export const trechosComTexto = (trechos: readonly TrechoDaFolha[]) => trechos.filter((t) => t.texto.trim()).length;

/**
 * O TC escrito como no roteiro, para o arrasto da Decupagem: lido de novo, é o mesmo TC. O bloco com a
 * entrada e a saída ("BL 01 - 00:08:23:18 - 00:08:29:20 no palco"); os outros com a origem entre parênteses, o TC
 * curto, quem fala e o que é ("03:00 Clara Dias: Nosso banco…", "06:28 Sede da polícia").
 */
export function textoDoTc(t: TcDaDecupagem): string {
  if (/^BL \d+$/.test(t.origem)) return [`${t.origem} - ${t.tc}${t.saida ? ` - ${t.saida}` : ''}`, t.oque].filter(Boolean).join(' ');
  const quem = t.quem ? `${t.quem}: ` : '';
  return `${t.origem ? `(${t.origem}) ` : ''}${tcCurto(t.tc)} ${quem}${t.oque}`.trim();
}
