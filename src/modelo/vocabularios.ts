import { texto } from './texto.ts';
import type { TipoPrograma } from './tipos';
import type { RedatorVocab } from './redator';
import { lembrarPeloTexto } from './lembrar.ts';
import { diaEmSaoPaulo } from './saoPaulo.ts';
import { MARCA_TODAS, alternativa, palavrasDoFim, pracasRegistradas, reconhecerPraca, semPracaNoComeco, semPracaNoFim, type Praca } from './pracas.ts';
import { atracaoPelaEstrutura, estruturaDaClaquete, type AtracaoComKeys, type AtracaoLida } from './estruturaDaClaquete.ts';

/* Vocabulários padrão. Servem de sugestão nos campos do cabeçalho e de
   dicionário para o importador reconhecer o programa pelo texto ou pelo nome do arquivo. */

export interface ProgramaVocab {
  nome: string;
  tipo: TipoPrograma;
  /** Trechos (sem acento, minúsculos) que identificam o programa. */
  pistas: string[];
}

export const PROGRAMAS: ProgramaVocab[] = [
  { nome: 'Quem Ama Cuida', tipo: 'novela', pistas: ['quem ama cuida', 'quem ama', 'quem_ama'] },
  { nome: 'Nobreza do Amor', tipo: 'novela', pistas: ['nobreza do amor', 'nobreza'] },
  { nome: 'Por Você', tipo: 'novela', pistas: ['por voce'] },
  { nome: 'Encontro', tipo: 'ao_vivo', pistas: ['encontro'] },
  { nome: 'Mais Você', tipo: 'ao_vivo', pistas: ['mais voce'] },
  { nome: 'Eliana', tipo: 'auditorio', pistas: ['eliana'] },
  { nome: 'Futebol Brasileirão', tipo: 'esporte', pistas: ['brasileirao', 'futbrasileira', 'futebol'] },
  { nome: 'Futebol Libertadores', tipo: 'esporte', pistas: ['libertadores', 'fut liberta', 'fut_liberta', 'futliberta'] },
  { nome: 'Estrelas da Casa', tipo: 'auditorio', pistas: ['estrelas da casa', 'estrelas'] },
  { nome: 'Viver Sertanejo', tipo: 'auditorio', pistas: ['viver sertanejo', 'sertanejo 2', 'sertanejo_2'] },
  { nome: 'Circuito Sertanejo', tipo: 'auditorio', pistas: ['circuito sertanejo', 'circuito'] },
  { nome: 'Caldeirão', tipo: 'auditorio', pistas: ['caldeirao com mion', 'caldeirao'] },
  { nome: 'Globo Repórter', tipo: 'outro', pistas: ['globo reporter', 'g.reporter', 'g reporter'] },
  { nome: 'Fantástico', tipo: 'outro', pistas: ['fantastico', 'fant'] },
  { nome: 'Altas Horas', tipo: 'auditorio', pistas: ['altas horas', 'altas'] },
  { nome: 'Esporte Espetacular', tipo: 'esporte', pistas: ['esporte espetacular', 'esporte'] },
  { nome: 'Jornal Hoje', tipo: 'outro', pistas: ['jornal hoje', 'jh'] },
  { nome: 'Dança dos Famosos', tipo: 'auditorio', pistas: ['danca dos famosos', 'danca'] },
  { nome: 'Sessão da Tarde', tipo: 'outro', pistas: ['sessao da tarde', 's.tarde', 's tarde'] },
  { nome: 'Temperatura Máxima', tipo: 'outro', pistas: ['temperatura maxima', 'temperatura'] },
  { nome: 'Globo Sessions', tipo: 'outro', pistas: ['globo sessions', 'sessions'] },
  { nome: 'Justiça', tipo: 'outro', pistas: ['justica'] },
];

export const LOCUTORES = ['DIRCEU', 'DIRCEU VIRTUAL', 'WALMIR', 'MCK', 'TATI', 'GIL'];
export const SELOS = ['Verifique a classificação indicativa', 'Sem selo', 'Livre', 'A10', 'A12', 'A14', 'A16', 'A18'];
/** A forma curta do selo, para a ficha (a coluna do selo é estreita). O que não tem forma curta fica como está. */
const SELOS_CURTOS: Record<string, string> = { 'Verifique a classificação indicativa': 'Verifique' };
export const seloCurto = (selo: string) => SELOS_CURTOS[selo] ?? selo;
/** A data achada numa claquete ou num nome de arquivo, e onde ela está no texto. */
export interface DataLida {
  /** O dia da exibição: num período ("8 a 20/9", "26/12 a 10/1"), o primeiro dia. */
  dia: number;
  mes: number;
  inicio: number;
  fim: number;
  /** O trecho reescrito com a barra, em caixa alta: "5/12-2", "8 A 20/9-2", "26/12 A 10/1". */
  comBarra: string;
  /** Onde está, no texto, o separador entre o dia e o mês (a barra, o traço…). */
  separador: number;
  /** #342: o fim do período de duas datas ("26/12 A 10/1"): o dia, o mês e onde está o separador dele. */
  ate?: { dia: number; mes: number; separador: number };
}

/* A claquete original é "D/M", com a versão opcional "-V" ("5/12-2"), ou um período "D a D/M" ("8 a 20/9-2") ou, #405,
   "D E D/M" ("5 E 6/12", o fim de semana; com mais dias, "5, 6 E 7/12"), com ou sem espaços em volta do "E".
   Nome de arquivo não aceita barra: ela vira traço, underline ou espaço, e o hífen da versão às vezes também.
   Cada candidato é um par "dia separador mês" que começa em qualquer número; os candidatos se sobrepõem. */
const RE_PAR =
  /(?<!\d)(?=(((\d{1,2})([ _.-]+A[ _.-]+|(?:[ _.-]*,[ _.-]*\d{1,2})*[ _.-]*E[ _.-]*))?(\d{1,2})([/ _.-])(\d{1,2})(?!\d)(-[\p{L}\d]+|[ _](\d{1,2})(?![\p{L}\d]))?))/giu;
/** #405: o começo do período "D E D/M" ou "D, D E D/M" reescrito: "5, 6 E " ("5e6" → "5 E "). */
const comecoComE = (ini: string, liga: string) => `${[ini, ...(liga.match(/\d{1,2}/g) ?? [])].join(', ')} E `;
/* #342: o período de duas datas, "26_12 a 10_1": as duas no mesmo separador, ligadas por "a", "até" ou "-". */
const RE_PERIODO = /(?<!\d)(?=((\d{1,2})([/ _.-])(\d{1,2})([ _]+(?:A|AT[EÉ])[ _]+|[ _]*-[ _]*)(\d{1,2})\3(\d{1,2})(?!\d)))/giu;

/** #342: a janela da leitura pelo contexto, em dias a partir de hoje: alguns dias atrás até uns 3 meses à frente. */
export const JANELA_DA_DATA = { atras: 7, frente: 92 } as const;

/** Hoje (AAAA-MM-DD) no relógio de Brasília. */
export const hojeEmBrasilia = (agora = new Date()) => diaEmSaoPaulo(agora);

const DIA_MS = 864e5;
const msDoDia = (iso: string) => Date.parse(`${iso}T12:00:00Z`);
/** O dia e o mês no ano que os deixa mais perto de hoje, e a distância em dias (negativa: antes de hoje). */
function maisPertoDeHoje(dia: number, mes: number, hoje: string): { iso: string; dias: number } | null {
  const base = msDoDia(hoje);
  const ano = Number(hoje.slice(0, 4));
  let melhor: { iso: string; dias: number } | null = null;
  for (const a of [ano - 1, ano, ano + 1]) {
    const d = new Date(Date.UTC(a, mes - 1, dia, 12));
    if (d.getUTCDate() !== dia) continue; // 29/2 fora do ano bissexto não é data
    const dias = Math.round((d.getTime() - base) / DIA_MS);
    if (!melhor || Math.abs(dias) < Math.abs(melhor.dias)) melhor = { iso: d.toISOString().slice(0, 10), dias };
  }
  return melhor;
}
/** O fim do período, no primeiro ano em que ele não fica antes do começo ("26/12 a 10/1": o 10/1 do ano seguinte). */
function fimDoPeriodo(de: string, dia: number, mes: number): string {
  const ano = Number(de.slice(0, 4));
  const ate = diaIso(ano, mes, dia);
  return ate < de ? diaIso(ano + 1, mes, dia) : ate;
}
/** O fim do período de uma leitura, o de duas datas ("26/12 A 10/1" → 10/1) ou o do mesmo mês ("8 A 20/9" → 20/9, #346);
    null quando é um dia só. */
function fimDaLida(lida: Pick<DataLida, 'mes' | 'comBarra' | 'ate'>): { dia: number; mes: number } | null {
  if (lida.ate) return { dia: lida.ate.dia, mes: lida.ate.mes };
  // "8 A 20/9", e o "5 E 6/12" e o "5, 6 E 7/12" (#405): do primeiro ao último dia
  const m = /^(\d{1,2})(?:, \d{1,2})* [AE] (\d{1,2})\//.exec(lida.comBarra);
  return m ? { dia: +m[2], mes: lida.mes } : null;
}

/** Uma leitura de data posta no calendário pelo contexto: o começo e o fim (no período) no ano que a deixa mais perto de
    hoje, e a distância em dias (0 quando o período passa por hoje; negativa quando já passou). */
interface LeituraNoCalendario {
  lida: DataLida;
  de: string;
  ate: string;
  dias: number;
}

/** A leitura no ano mais perto de hoje. O período (#346) conta pela parte dele mais perto de hoje, e não só pelo
    começo: "20/11 a 20/12", com hoje em 1/12, está a 0 dias. */
function noCalendario(lida: DataLida, hoje: string): LeituraNoCalendario | null {
  const fim = fimDaLida(lida);
  if (!fim) {
    const perto = maisPertoDeHoje(lida.dia, lida.mes, hoje);
    return perto ? { lida, de: perto.iso, ate: '', dias: perto.dias } : null;
  }
  const base = msDoDia(hoje);
  const ano = Number(hoje.slice(0, 4));
  let melhor: LeituraNoCalendario | null = null;
  for (const a of [ano - 1, ano, ano + 1]) {
    const d = new Date(Date.UTC(a, lida.mes - 1, lida.dia, 12));
    if (d.getUTCDate() !== lida.dia) continue;
    const de = d.toISOString().slice(0, 10);
    const ate = fimDoPeriodo(de, fim.dia, fim.mes);
    const dias = de > hoje ? Math.round((msDoDia(de) - base) / DIA_MS) : ate < hoje ? Math.round((msDoDia(ate) - base) / DIA_MS) : 0;
    if (!melhor || Math.abs(dias) < Math.abs(melhor.dias)) melhor = { lida, de, ate, dias };
  }
  return melhor;
}
const naJanela = (dias: number) => dias >= -JANELA_DA_DATA.atras && dias <= JANELA_DA_DATA.frente;

/** A leitura da data de um nome: a data (ou o período) e, pelo contexto, os dias dela no calendário. */
export interface DataDoNome {
  lida: DataLida | null;
  /** O primeiro dia (AAAA-MM-DD), no ano mais perto de hoje; vazio sem leitura. */
  de: string;
  /** O último dia do período (o de duas datas e, #346, o do mesmo mês); vazio quando não é período. */
  ate: string;
  /** #342: o nome tem números que dão data, mas nenhuma leitura cai na janela: a data fica vazia, para quem revisa
      confirmar. */
  aConfirmar: boolean;
}

/** Uma leitura possível da data a confirmar: "26/12" e o dia no calendário. */
export interface SugestaoDeData {
  rotulo: string;
  iso: string;
}

function lerDatas(texto: string, semBarra: 'arquivo' | 'claquete' | 'nome', atracoes: string[], hoje: string | undefined): DataDoNome & { sugestoes?: SugestaoDeData[] } {
  const depoisDaAtracao = fimDosNumerosDaAtracao(texto, atracoes);
  const separadorVale = (sep: string) => sep === '/' || sep === '-' || semBarra === 'arquivo' || (semBarra === 'nome' && sep !== ' ');
  const depoisDeLetra = (i: number) => /\p{L}/u.test(texto[i - 1] ?? '');
  const periodos = [...texto.matchAll(RE_PERIODO)]
    .filter((m) => m.index! >= depoisDaAtracao)
    .map((m) => {
      const [, todo, d1, sep, m1, liga, d2, m2] = m;
      const i = m.index!;
      const lida: DataLida = {
        dia: +d1,
        mes: +m1,
        inicio: i,
        fim: i + todo.length,
        comBarra: `${d1}/${m1}${liga}${d2}/${m2}`,
        separador: i + d1.length,
        ate: { dia: +d2, mes: +m2, separador: i + d1.length + sep.length + m1.length + liga.length + d2.length },
      };
      return { lida, sep, pos: i };
    })
    .filter(({ lida, sep }) => dataValida(lida.dia, lida.mes) && dataValida(lida.ate!.dia, lida.ate!.mes) && separadorVale(sep) && (sep === '/' || !depoisDeLetra(lida.inicio)));
  const dentroDeUmPeriodo = (ini: number, fim: number) => periodos.some((p) => ini < p.lida.fim && fim > p.lida.inicio);
  const cands = [...texto.matchAll(RE_PAR)].filter((m) => m.index! >= depoisDaAtracao).map((m) => {
    const [, todo, periodo = '', ini, liga = '', d, sep, mes, versao = '', versaoSolta] = m;
    const posDia = m.index! + periodo.length;
    const comE = /E/i.test(liga);
    return { m, todo, periodo, ini, liga, comE, dTexto: d, mesTexto: mes, d: +d, sep, mes: +mes, versao, versaoSolta, posDia, posMes: posDia + d.length + sep.length };
  });
  const validos = cands.filter(
    (c) =>
      c.d >= 1 && c.d <= 31 && c.mes >= 1 && c.mes <= 12 &&
      (!c.ini || (+c.ini >= 1 && +c.ini <= 31)) &&
      // #405: "5e6/12" colado numa letra ("CAP2E3/12") não abre o período: lá, o "E" não liga dias
      (!c.comE || /[\s_]/.test(c.liga) || !depoisDeLetra(c.m.index!)) &&
      separadorVale(c.sep) &&
      // a versão solta (sem hífen) só existe no nome do arquivo, onde o hífen pode ter virado underline ou espaço
      (!c.versaoSolta || semBarra === 'arquivo') &&
      (c.sep === '/' || !depoisDeLetra(c.periodo ? c.m.index! : c.posDia)) &&
      !dentroDeUmPeriodo(c.m.index!, c.m.index! + c.todo.length),
  );
  const comoLida = (c: (typeof validos)[number]): DataLida => ({
    dia: c.ini ? +c.ini : c.d,
    mes: c.mes,
    inicio: c.m.index!,
    fim: c.m.index! + c.todo.length,
    comBarra: `${c.ini ? (c.comE ? comecoComE(c.ini, c.liga) : `${c.ini} A `) : ''}${c.dTexto}/${c.mesTexto}${c.versaoSolta ? `-${c.versaoSolta}` : c.versao}`,
    separador: c.posMes - 1,
  });
  // o mesmo par com e sem o período "D a D/M" na frente: fica o do período, o que começa primeiro ("5, 6 E 7/12", e não
  // o "6 E 7/12" de dentro dele, #405)
  const semRepetir = (lista: typeof validos) => lista.filter((x) => !lista.some((o) => o !== x && o.periodo && o.posDia === x.posDia && o.m.index! < x.m.index!));
  const comBarra = validos.filter((c) => c.sep === '/');
  const periodosComBarra = periodos.filter((p) => p.sep === '/');
  const temBarra = comBarra.length + periodosComBarra.length > 0;
  const nada: DataDoNome = { lida: null, de: '', ate: '', aConfirmar: false };
  if (!hoje) {
    // sem o contexto: com barra, a última "D/M"; sem barra, valem os primeiros números do grupo (o número que já é o mês
    // de um par válido não abre outro par); entre grupos, a última
    const pares = temBarra ? comBarra : validos.filter((c) => !validos.some((o) => o.posMes === c.posDia));
    const todas = [...semRepetir(pares).map(comoLida), ...(temBarra ? periodosComBarra : periodos).map((p) => p.lida)].sort((a, b) => a.inicio - b.inicio);
    const lida = todas.at(-1) ?? null;
    return lida ? { ...nada, lida } : nada;
  }
  // #342: pelo contexto, vale a leitura que cai mais perto de hoje, na janela; o número que sobra é a versão do roteiro.
  // O período vale se qualquer parte dele cruza a janela (#346); para ordenar e cruzar, vale o começo.
  const leituras = [...semRepetir(temBarra ? comBarra : validos).map(comoLida), ...(temBarra ? periodosComBarra : periodos).map((p) => p.lida)].sort((a, b) => a.inicio - b.inicio);
  if (!leituras.length) return nada;
  const postas = leituras.map((lida) => noCalendario(lida, hoje)).filter((x): x is LeituraNoCalendario => !!x);
  let melhor: LeituraNoCalendario | null = null;
  for (const x of postas) {
    if (!naJanela(x.dias)) continue;
    // no empate, a última (como sem o contexto)
    if (!melhor || Math.abs(x.dias) <= Math.abs(melhor.dias)) melhor = x;
  }
  if (!melhor) return { ...nada, aConfirmar: true, sugestoes: sugestoesDe(postas, hoje) };
  return { lida: melhor.lida, de: melhor.de, ate: melhor.ate, aConfirmar: false };
}

/** As leituras possíveis de uma data a confirmar (#346), uma por dia e mês, na ordem do nome: o dia no primeiro ano em
    que ele não ficou para trás da janela (de 7 dias atrás em diante). */
function sugestoesDe(postas: LeituraNoCalendario[], hoje: string): SugestaoDeData[] {
  const desde = new Date(msDoDia(hoje) - JANELA_DA_DATA.atras * DIA_MS).toISOString().slice(0, 10);
  const ano = Number(hoje.slice(0, 4));
  const vistas = new Set<string>();
  const lista: SugestaoDeData[] = [];
  for (const { lida } of postas) {
    const rotulo = `${lida.dia}/${lida.mes}`;
    if (vistas.has(rotulo)) continue;
    const iso = [ano, ano + 1, ano + 2].map((a) => diaIso(a, lida.mes, lida.dia)).find((d) => d >= desde && new Date(`${d}T12:00:00Z`).getUTCDate() === lida.dia);
    if (!iso) continue;
    vistas.add(rotulo);
    lista.push({ rotulo, iso });
  }
  return lista;
}

/**
 * A data da claquete ou do nome do arquivo.
 * - Com barra, vale o último "D/M" válido, como sempre foi ("Terra 20/11-2 (AH)" → 20/11).
 * - Sem barra, valem os primeiros números do grupo: em "5-12-2" ou "5_12_2" o par é 5/12 e o 2 é a versão;
 *   o número que já é o mês de um par válido não abre outro par. Entre grupos, vale o último.
 * - Um número grudado em letras não abre par ("SP2_3_4" → 3/4, "V2-26-10" → 26/10).
 * - Os números do nome da atração no começo do texto não entram na data: com "Fórmula 1" cadastrada,
 *   "FORMULA 1 5-12-2" é 5/12, versão 2 (sem o cadastro, vale a regra dos primeiros números: 1/5).
 * - O período de duas datas ("26/12 a 10/1", também com "-", "até" ou "_a_"): vale o começo, e o fim vai em `ate`.
 * - #342: no nome do arquivo ('arquivo'), a leitura é pelo contexto (`lerDataDoNome`): vale a que cai mais perto de
 *   hoje, na janela; sem leitura na janela, null.
 * @param semBarra se o traço, o underline, o espaço e o ponto também separam dia e mês (nome de arquivo); na
 *   claquete digitada, só o traço; no nome do card ('nome'), o traço, o underline e o ponto, mas não o espaço.
 * @param atracoes nomes de atração além dos cadastros que o navegador já tem (a que o servidor achou depois da leitura).
 * @param hoje AAAA-MM-DD, o dia do contexto no nome do arquivo (de fábrica, hoje no relógio de Brasília)
 */
export function lerDataDaClaquete(texto: string, semBarra: 'arquivo' | 'claquete' | 'nome' = 'claquete', atracoes: string[] = [], hoje?: string): DataLida | null {
  if (semBarra !== 'arquivo' && !atracoes.length) return datasDaClaquete()[semBarra](texto);
  return lerDatas(texto, semBarra, atracoes, semBarra === 'arquivo' ? (hoje ?? hojeEmBrasilia()) : undefined).lida;
}

/* A data de cada claquete, lembrada enquanto as atrações e as praças são as mesmas: a mesma claquete é lida dezenas de
   vezes por pedido (o card, as versões, a Pauta). Sem o dia do contexto, a leitura só depende do texto. */
let datasLembradas: { atracoes: Externo[]; pracas: readonly Praca[]; claquete: (t: string) => DataLida | null; nome: (t: string) => DataLida | null } | null = null;
function datasDaClaquete() {
  if (datasLembradas?.atracoes === externos && datasLembradas.pracas === pracasRegistradas()) return datasLembradas;
  const ler = (semBarra: 'claquete' | 'nome') => lembrarPeloTexto((t) => lerDatas(t, semBarra, [], undefined).lida);
  return (datasLembradas = { atracoes: externos, pracas: pracasRegistradas(), claquete: ler('claquete'), nome: ler('nome') });
}

/**
 * #342: a data do nome do arquivo que entra na Fila, pelo contexto. Quando os números permitem mais de uma leitura de
 * dia e mês, vale a que cai mais perto de `hoje`, na janela (`JANELA_DA_DATA`: alguns dias atrás até uns 3 meses à
 * frente), e o número que sobra é a versão do roteiro: "26_12_2" em dezembro é 26/12, versão 2; "CCXP_26_3_12" em
 * dezembro é 3/12 e, em março, 26/3, versão 12. Sem leitura na janela, a data fica vazia (`aConfirmar`). O período
 * ("26_12 a 10_1") fica inteiro, e o começo é o que vale na janela.
 * @param texto o nome já com os espaços no lugar dos underlines, em caixa alta (o de `claqueteDoArquivo`)
 */
export function lerDataDoNome(texto: string, atracoes: string[] = [], hoje: string = hojeEmBrasilia()): DataDoNome {
  const { sugestoes: _, ...lida } = lerDatas(texto, 'arquivo', atracoes, hoje);
  return lida;
}

/**
 * #346: as leituras possíveis da data a confirmar, para a pendência "Confirme a data" mostrar como botões ("26/12?",
 * "12/2?"), uma por dia e mês, na ordem do nome. Cada uma no primeiro ano em que não ficou para trás da janela (de 7 dias
 * atrás em diante). Vazio quando a data não fica a confirmar.
 * @param claquete a claquete que saiu do nome do arquivo, com os números sem barra ("SHOW 26 12 2")
 */
export function sugestoesDaData(claquete: string, atracoes: string[] = [], hoje: string = hojeEmBrasilia()): SugestaoDeData[] {
  return lerDatas(String(claquete ?? '').toUpperCase(), 'arquivo', atracoes, hoje).sugestoes ?? [];
}

const DIAS_DO_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const dataValida = (dia: number, mes: number) => mes >= 1 && mes <= 12 && dia >= 1 && dia <= DIAS_DO_MES[mes - 1];
// o último par "D M" do texto, depois de um nome (terminado em letra ou ")"), com a versão ("-2") e a praça (ou a
// marca de todas as praças) opcionais; montada das praças, uma vez por lista de praças
const reDataComEspaco = new WeakMap<readonly Praca[], RegExp>();
function dataComEspacoDas(pracas: readonly Praca[]): RegExp {
  let re = reDataComEspaco.get(pracas);
  if (!re) {
    re = new RegExp(String.raw`^(.*?[\p{L})])(\s*)(\d{1,2}) (\d{1,2})((?:-[\p{L}\d]+)?)((?:\s+(?:${alternativa([...palavrasDoFim(pracas), MARCA_TODAS])}))?\s*)$`, 'iu');
    reDataComEspaco.set(pracas, re);
  }
  return re;
}

/** A data "D M" separada por espaço no fim do nome, com barra; null quando não é seguro dizer que é data. */
function dataComEspacoComBarra(claquete: string, pracas: readonly Praca[]): string | null {
  const m = dataComEspacoDas(pracas).exec(claquete);
  if (!m) return null;
  const [, nome, espaco, dia, mes, versao, fim] = m;
  // "Nome7 6": o número colado na letra não abre a data
  if (!espaco && !nome.endsWith(')')) return null;
  if (!dataValida(+dia, +mes)) return null;
  const n = semAcento(nome);
  // "Viver Sertanejo 2 5": o primeiro número pode ser da atração
  const pistasComNumero = PROGRAMAS.flatMap((p) => p.pistas).filter((p) => /\d/.test(p));
  if (pistasComNumero.some((p) => n.endsWith(p.replace(/\d+$/, '').trim()))) return null;
  // "Cap 3 5", "Ep 2 4", "Temp 1 3": o número pode ser do episódio, do capítulo ou da temporada
  if (/\b(ep|cap|episodio|capitulo|temp|t)\s*$/i.test(n)) return null;
  return `${nome}${espaco}${dia}/${mes}${versao}${fim}`;
}

/**
 * A claquete com a data de exibição escrita com barra: "DONA 27-11" → "DONA 27/11", "TERRA 26-11-2" → "TERRA 26/11-2".
 * Lê a data como `lerDataDaClaquete` (a última "D-M", "D_M" ou "D.M"; com uma "D/M" já escrita, vale ela) e troca só o
 * separador entre o dia e o mês: a versão ("-2", "-V2", " B"), o período ("21 A 26-9") e os outros números ficam como
 * estão. Com a data colada em outra barra ("A/D-M"), a "/" só separava o número da data quando "A/D" não é data e
 * "D-M" é: "JOGO 3/14-6" → "JOGO 3 14/6"; senão, fica como está.
 * Sem data assim, a última "D M" separada por espaço no fim do nome também ganha a barra ("ESPORTE 15 3 SP" →
 * "ESPORTE 15/3 SP"), só quando é seguro (veja `dataComEspacoComBarra`).
 * A chave da claquete e a praça não mudam: a pontuação não conta nelas.
 */
export function claqueteComBarra(claquete: string, pracas: readonly Praca[] = pracasRegistradas()): string {
  const lida = lerDataDaClaquete(claquete, 'nome');
  // o período de duas datas (#342): as duas ganham a barra ("26-12 a 10-1" → "26/12 a 10/1")
  if (lida?.ate) return [lida.separador, lida.ate.separador].reduce((t, i) => t.slice(0, i) + '/' + t.slice(i + 1), claquete);
  if (lida) {
    if (claquete[lida.separador] === '/') return claquete;
    const comBarra = (texto: string) => texto.slice(0, lida.separador) + '/' + texto.slice(lida.separador + 1);
    if (claquete[lida.inicio - 1] === '/') {
      // "JOGO 3/14-6": "3/14" não é data e "14-6" é, então a "/" separava o número da data → "JOGO 3 14/6"
      const antes = /(?<!\d)(\d{1,2})\/$/.exec(claquete.slice(0, lida.inicio));
      if (!antes || dataValida(+antes[1], lida.dia) || !/^\d+$/.test(claquete.slice(lida.inicio, lida.separador)) || !dataValida(lida.dia, lida.mes)) return claquete;
      return comBarra(claquete.slice(0, lida.inicio - 1) + ' ' + claquete.slice(lida.inicio));
    }
    if (/\d/.test(claquete[lida.inicio - 1] ?? '')) return claquete;
    return comBarra(claquete);
  }
  const comEspaco = dataComEspacoComBarra(claquete, pracas);
  if (!comEspaco || chaveDaClaquete(comEspaco) !== chaveDaClaquete(claquete) || reconhecerPraca(comEspaco, pracas) !== reconhecerPraca(claquete, pracas)) return claquete;
  return comEspaco;
}

/**
 * A claquete sem o espaço antes do "(" e depois do ")": "ELIANA (REPERC) 29/11" → "ELIANA(REPERC)29/11". O espaço de
 * dentro dos parênteses fica ("(PROLOGO DO CAP 1)"). Só tira o espaço que não muda a chave da claquete, a data nem a
 * praça: "FESTA (AH) SP" fica "FESTA(AH) SP" (sem o espaço, o "SP" deixaria de ser a praça), e "FESTA (AH) 3/12" fica
 * "FESTA(AH) 3/12" (a chave tira o "(AH)" e colaria o nome na data).
 */
export function claqueteSemEspacoNosParenteses(claquete: string, pracas: readonly Praca[] = pracasRegistradas()): string {
  const igual = (a: string, b: string) => {
    const da = lerDataDaClaquete(a);
    const db = lerDataDaClaquete(b);
    return chaveDaClaquete(a) === chaveDaClaquete(b) && reconhecerPraca(a, pracas) === reconhecerPraca(b, pracas) && da?.dia === db?.dia && da?.mes === db?.mes;
  };
  let texto = claquete;
  const re = /(\s*)(\([^()]*\))(\s*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    const [todo, antes, par, depois] = m;
    const ini = m.index;
    // tira os dois espaços; se não der, só o de antes ou só o de depois
    const resto = texto.slice(ini + todo.length);
    const trecho = [par, par + depois, antes + par].find((o) => o !== todo && igual(texto.slice(0, ini) + o + resto, claquete)) ?? todo;
    texto = texto.slice(0, ini) + trecho + resto;
    re.lastIndex = ini + trecho.length;
  }
  return texto;
}

/**
 * O nome da claquete no padrão da casa, como vai para o card do Trello e para a produção da arte: a data com barra
 * (`claqueteComBarra`) e sem espaço em volta dos parênteses (`claqueteSemEspacoNosParenteses`).
 * "ELIANA (REPERC) 29-11" → "ELIANA(REPERC)29/11".
 */
export const claquetePadrao = (claquete: string, pracas: readonly Praca[] = pracasRegistradas()): string =>
  claqueteSemEspacoNosParenteses(claqueteComBarra(claquete, pracas), pracas);

/** A data da claquete, no ano corrente (ou no seguinte, se já passou há mais de seis meses). */
export function dataDaClaquete(claquete: string, hoje = new Date(), atracoes: string[] = []): string {
  const m = lerDataDaClaquete(claquete, 'claquete', atracoes);
  if (!m) return '';
  let ano = hoje.getFullYear();
  if (new Date(ano, m.mes - 1, m.dia).getTime() < hoje.getTime() - 183 * 864e5) ano++;
  return diaIso(ano, m.mes, m.dia);
}

/**
 * A claquete já foi exibida: a data de exibição (no fim da claquete) é anterior a hoje, no horário de Brasília. Num
 * período ("Tempo 18 A 25/11") vale o último dia, e o ano é o mais perto de hoje (em dezembro, "2/1" é de janeiro
 * seguinte; em janeiro, "30/12" é do dezembro passado). Sem data reconhecível, não foi exibida. É a regra do fluxo
 * PRIORIDADE do n8n, que tira da lista de prioridade a claquete já exibida.
 */
export function jaFoiExibida(claquete: string, agora = new Date()): boolean {
  const lida = lerDataDaClaquete(String(claquete ?? ''));
  if (!lida) return false;
  // "18 A 25/11" → 25; no período de duas datas (#342), o fim dele ("26/12 A 10/1" → 10/1)
  const ultimoDia = lida.ate?.dia ?? Number(/(\d{1,2})\//.exec(lida.comBarra)![1]);
  const mes = lida.ate?.mes ?? lida.mes;
  const hoje = hojeEmBrasilia(agora); // AAAA-MM-DD
  const [anoHoje, mesHoje] = hoje.split('-').map(Number);
  const ano = mes - mesHoje > 6 ? anoHoje - 1 : mesHoje - mes > 6 ? anoHoje + 1 : anoHoje;
  return diaIso(ano, mes, ultimoDia) < hoje;
}

const diaIso = (ano: number, mes: number, dia: number) => `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

/**
 * O período da claquete, o de duas datas (#342) e o do mesmo mês ("8 A 20/9" → 20/9, #346), quando ele começa em `de`
 * (a data de exibição, AAAA-MM-DD): o fim, no ano certo ("26/12 A 10/1" com o começo em 2026-12-26 → 2027-01-10). null
 * sem período, ou quando a exibição já não é o começo dele (quem revisa trocou a data).
 */
export function periodoDaClaquete(claquete: string, de: string): { de: string; ate: string } | null {
  const lida = lerDataDaClaquete(String(claquete ?? ''));
  // o de duas datas e o do mesmo mês ("8 A 20/9", #346)
  const fim = lida && fimDaLida(lida);
  if (!lida || !fim || !/^\d{4}-\d{2}-\d{2}$/.test(de ?? '')) return null;
  const [, mes, dia] = de.split('-').map(Number);
  if (mes !== lida.mes || dia !== lida.dia) return null;
  return { de, ate: fimDoPeriodo(de, fim.dia, fim.mes) };
}

/** A claquete e a data tiradas do nome do arquivo que entra na Fila, pelo contexto (#342, `lerDataDoNome`). */
export interface ClaqueteDoArquivo extends Omit<DataDoNome, 'lida'> {
  claquete: string;
}

/** "Expedicao_Rio_11_07_Rede.docx" → "EXPEDICAO RIO 11/07 REDE": a barra da data não cabe em nome de arquivo. Sai no
    padrão da casa (`claquetePadrao`): "Eliana_(Reperc)_29_11.docx" → "ELIANA(REPERC)29/11". A data é lida pelo
    contexto (#342): sem leitura na janela, os números ficam como estão, sem barra. */
export function claqueteDoArquivo(arquivo: string, atracoes: string[] = [], hoje: string = hojeEmBrasilia()): string {
  return lerOArquivo(arquivo, atracoes, hoje).claquete;
}

/** A claquete do nome do arquivo (`claqueteDoArquivo`) com a data lida pelo contexto: o começo, o fim do período e se
    fica a confirmar (#342). */
export function lerOArquivo(arquivo: string, atracoes: string[] = [], hoje: string = hojeEmBrasilia()): ClaqueteDoArquivo {
  const texto = arquivo
    .replace(/\.[^.]+$/, '')
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2') // "AmaPrologo" → "Ama Prologo"
    .replace(/(\p{L}{3,})(\d{1,2})(?=[ _.-]\d{1,2}(?:\D|$))/u, '$1 $2') // dia colado no nome: "Prologo26_10"
    .replace(/[_\s]+/g, ' ')
    .trim()
    .toUpperCase();
  const { lida: data, ...datas } = lerDataDoNome(texto, atracoes, hoje);
  return { claquete: claqueteSemEspacoNosParenteses(data ? texto.slice(0, data.inicio) + data.comBarra + texto.slice(data.fim) : texto), ...datas };
}

/**
 * A atração que só chegou depois da importação (o servidor achou pelas keys do Teable) conserta a claquete e a data
 * tiradas do nome do arquivo: "Formula_1_5-12-2" foi lido como "FORMULA 1/5-12-2", 1/5; com "Fórmula 1", é 5/12.
 * Só mexe na claquete que ainda é a do nome do arquivo (não na da pauta) e na data que saiu dela (não na do texto).
 * Devolve null quando não há o que mudar.
 */
export function refazerPelaAtracao(
  meta: { claquete: string; dataExibicao: string },
  arquivo: string,
  atracao: string,
  hoje: string = hojeEmBrasilia(),
): { claquete: string; dataExibicao: string; dataAConfirmar?: boolean } | null {
  if (!/\d/.test(atracao) || meta.claquete !== claqueteDoArquivo(arquivo, [], hoje)) return null;
  // a nova leitura também é pelo contexto (#342): sem leitura na janela, a data que saiu do nome fica a confirmar
  const nova = lerOArquivo(arquivo, [atracao], hoje);
  if (nova.claquete === meta.claquete) return null;
  const antes = lerDataDaClaquete(meta.claquete);
  const [, mes, dia] = meta.dataExibicao.split('-').map(Number);
  const daClaquete = !!antes && mes === antes.mes && dia === antes.dia;
  if (!daClaquete) return { claquete: nova.claquete, dataExibicao: meta.dataExibicao };
  return { claquete: nova.claquete, dataExibicao: nova.de, ...(nova.aConfirmar ? { dataAConfirmar: true } : {}) };
}

export const NOMES_TIPO_PROGRAMA: Record<TipoPrograma, string> = {
  novela: 'Novela',
  ao_vivo: 'Ao vivo',
  esporte: 'Esporte',
  auditorio: 'Auditório',
  outro: 'Outro',
};

export const semAcento = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/* ---------- vocabulário da casa (vem do servidor, quando ele está ligado ao Teable) ---------- */

export interface VocabularioExterno {
  programas: { nome: string; chaves: string[]; categoria?: string }[];
  /** Os redatores do cadastro, com as keys e se estão ativos. O servidor antigo (e a cópia local de antes) mandava só
      os nomes: valem como ativos, sem keys. */
  redatores: (string | { nome: string; keys?: string[]; ativo?: boolean })[];
  editores?: string[];
  /** Pauta da edição: chave da claquete → quem está editando. */
  pauta?: { chave: string; editor: string; claquete?: string }[];
}

interface Externo {
  p: ProgramaVocab;
  /** Chaves de claquete, normalizadas. Só valem no começo do texto. */
  chaves: string[];
  /** Nome normalizado; vale em qualquer ponto do texto quando é longo o bastante. */
  nome: string;
  /** a categoria do cadastro (Novela, Esporte…), como veio; '' sem ela */
  categoria: string;
}

let externos: Externo[] = [];
let redatores: RedatorVocab[] = [];
let editores: string[] = [];
let pauta = new Map<string, { editor: string; claquete: string }>();

const normal = (s: string) =>
  semAcento(s)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export function registrarVocabulario(v: VocabularioExterno | null) {
  externos = (v?.programas ?? []).map(({ nome, chaves, categoria }) => {
    const n = normal(nome);
    // o tipo (novela, esporte…) não vem do Teable: aproveita o do programa embutido parecido
    const embutido = PROGRAMAS.find((p) => p.pistas.some((pista) => ` ${n} `.includes(` ${pista} `)));
    const ch = chaves.map(normal).filter(Boolean);
    const daCategoria = ({ novelas: 'novela', esportes: 'esporte' } as Record<string, TipoPrograma>)[normal(categoria ?? '')];
    return { p: { nome, tipo: daCategoria ?? embutido?.tipo ?? 'outro', pistas: [...new Set([n, ...ch])] }, chaves: ch, nome: n, categoria: (categoria ?? '').trim() };
  });
  redatores = (v?.redatores ?? [])
    .map((r) => (typeof r === 'string' ? { nome: r, keys: [], ativo: true } : { nome: String(r?.nome ?? ''), keys: (r?.keys ?? []).map(String), ativo: r?.ativo !== false }))
    .filter((r) => r.nome);
  editores = v?.editores ?? [];
  // #266: o editor que chega torto ({id, title}) vira texto
  pauta = new Map((v?.pauta ?? []).map((p) => [p.chave, { editor: texto(p.editor), claquete: texto(p.claquete) }]));
}

/** O vocabulário registrado agora: o mesmo objeto até outro ser registrado (para saber se uma leitura guardada vale). */
export const vocabularioRegistrado = (): object => externos;

/** Quantas atrações da casa o navegador tem agora (0 = a lista do Teable não chegou). */
export const quantasAtracoes = () => externos.length;

/** A atração está no cadastro do Teable (e não é só um nome da lista embutida)? */
export const atracaoCadastrada = (nome: string) => externos.some((e) => e.p.nome === nome);

/** Programas para sugerir no cabeçalho: os da casa, quando existem; senão, os embutidos. */
/** A key da atração do cadastro, em caixa alta, como abre a claquete (a primeira das keys); '' sem cadastro ou sem key.
    É o começo da claquete que o Enviar propõe (#194). */
/** A categoria da atração no cadastro (#220: a pasta da base da edição); '' sem cadastro ou sem categoria. */
export const categoriaDaAtracao = (nome: string): string => externos.find((e) => e.p.nome === nome)?.categoria ?? '';
export const keyDaAtracao = (nome: string): string => externos.find((e) => e.p.nome === nome)?.chaves[0]?.toUpperCase() ?? '';
/** As keys da atração no cadastro (#351: a busca do "ligar uma atração" acha por elas), em caixa alta; [] sem cadastro. */
export const keysDaAtracao = (nome: string): string[] => externos.find((e) => e.p.nome === nome)?.chaves.map((c) => c.toUpperCase()) ?? [];
export const programasConhecidos = (): ProgramaVocab[] => (externos.length ? externos.map((e) => e.p) : PROGRAMAS);
export const redatoresConhecidos = (): string[] => redatores.map((r) => r.nome);
/** Os redatores do cadastro, com as keys e o "ativo", para reconhecer o autor e sugerir o redator. */
export const redatoresDoCadastro = (): RedatorVocab[] => redatores;
export const editoresConhecidos = (): string[] => editores;

/** A claquete como chave de cruzamento: sem acento, sem versão ("(AH)", "V2", "(DIA)") e sem pontuação. Igual à fórmula do Teable. */
export function chaveDaClaquete(claquete: string): string {
  return chaveSemAsVersoes(claquete, /\([PNAH/+D\s]+\)/g);
}

/**
 * A chave da claquete para cruzar dentro do PROMeiro (a pauta da edição com as Produções, as Duplicadas): a de
 * `chaveDaClaquete`, sem também o (M) do padrão das versões. O PROMeiro grava "(M)" onde vinha "(MES)" ou "(MÊS)"
 * (#118), e a fórmula do Teable não conhece o (M): para cruzar com a key do Teable, vale `chaveDaClaquete`. Com M, só
 * sai o que está escrito como código: sem letra repetida e não colado antes da data ("Gala(Mm)7/2" é nome).
 */
export function chaveDaClaqueteNoPadrao(claquete: string): string {
  return chaveSemAsVersoes(claquete, /\([PNAH/+D\s]+\)|\((?![^()]*([PNAHDM])[^()]*\1)[PNAHDM/+\s]+\)(?!\s*\d)/g);
}

function chaveSemAsVersoes(claquete: string, versoes: RegExp): string {
  return claquete
    .toUpperCase()
    .replace(/&/g, 'E')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(versoes, '')
    .replace(/V[2-9]+|MNT|\sCLIPE$/g, '')
    .replace(/\((?:DIA|MES)\)/g, ' ')
    .replace(/[-+_/().,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** O nome do arquivo ou da Produção com o "MNT" solto depois da data escrito "MANUT" ("25/10 MNT"): as chaves apagam o
    MNT, e a manutenção ficaria com a chave da primeira chamada. O "(MNT)", o da pauta, fica como está. */
export const manutPorExtenso = (nome: string): string => nome.replace(/(\d\s+)MNT\b/i, '$1MANUT');

/** A chave do nome do arquivo ou da Produção: a de `chaveDaClaquete`, com a manutenção ("25/10 MNT") separada da primeira. */
export const chaveDoArquivo = (claquete: string): string => chaveDaClaquete(manutPorExtenso(claquete));

/** Na `chaveDoArquivo` da manutenção, a chave da linha "(MNT)" da pauta, que não leva o MNT ("X 25 10 MANUT" → "X 25 10");
    '' nas outras. A primeira tem essa mesma chave: só vale a linha em que `ehLinhaDeManutencao`. */
export const chaveDaLinhaDeManutencao = (chave: string): string => (/\d MANUT\b/.test(chave) ? chave.replace(/(\d) MANUT\b/, '$1') : '');
export const ehLinhaDeManutencao = (claquete: string): boolean => /\(MNT\)/i.test(claquete);

/** O que a pauta da edição sabe desta claquete: quem está editando e, se a chave bate inteira, como ela é escrita lá. */
export function naPauta(claquete: string): { editor: string; claquete: string } {
  const chave = chaveDoArquivo(claquete);
  const semPraca = (k: string) => semPracaNoFim(k, pracasRegistradas(), [MARCA_TODAS]);
  const exata = pauta.get(chave);
  if (exata) return exata;
  // sem a praça no fim, ainda serve para achar o editor, mas a grafia já não é desta claquete
  const editor = pauta.get(semPraca(chave))?.editor;
  const daLinha = chaveDaLinhaDeManutencao(chave);
  if (editor || !daLinha) return { editor: editor ?? '', claquete: '' };
  const deManutencao = (k: string) => {
    const linha = pauta.get(k);
    return linha && ehLinhaDeManutencao(linha.claquete) ? linha : undefined;
  };
  return deManutencao(daLinha) ?? { editor: deManutencao(semPraca(daLinha))?.editor ?? '', claquete: '' };
}
export const editorDaPauta = (claquete: string): string => naPauta(claquete).editor;
/** O editor do roteiro (#564): o que o roteiro guarda ou, sem ele, o da Pauta, o mesmo que a revisão e o card leem. */
export const editorDoRoteiro = (meta: { editor?: unknown; claquete?: string }): string => texto(meta.editor) || editorDaPauta(meta.claquete ?? '');

/**
 * Onde terminam, no texto, os números do nome da atração que abre a claquete ("FORMULA 1 5-12-2" → logo depois do 1);
 * 0 quando ela não abre por uma atração com número. Vale o mesmo começo que o acharPrograma aceita (a key, com a praça
 * do Rio na frente), e também o nome e as pistas dos cadastros e da lista embutida, mais os nomes de `extras`.
 */
function fimDosNumerosDaAtracao(texto: string, extras: string[] = []): number {
  const n = normal(texto);
  const comeco = [n, semPracaNoComeco(n)];
  // vale o trecho mais longo que abre o texto; só os com número importam
  const numeros = Math.max(0, ...trechosComNumero(extras).filter((t) => comeco.some((x) => x === t.t || x.startsWith(t.t + ' '))).map((t) => t.numeros));
  if (!numeros) return 0;
  // os números do texto normalizado são os mesmos do original, na mesma ordem: o n-ésimo grupo de dígitos fecha o trecho
  const grupo = [...texto.matchAll(/\d+/g)][numeros - 1];
  return grupo ? grupo.index! + grupo[0].length : 0;
}

/* #507: os nomes e as keys das atrações com número, já normalizados, lembrados enquanto o vocabulário e os `extras` são
   os mesmos. Normalizar a lista inteira a cada data lida era a maior parte da leitura das Produções no servidor (a
   data de cada claquete é lida dezenas de vezes por card: o caminho, as versões, a planilha). */
let trechosLembrados: { de: Externo[]; extras: string; trechos: { t: string; numeros: number }[] } | null = null;
function trechosComNumero(extras: readonly string[]) {
  const chave = extras.join('\u0000');
  if (trechosLembrados?.de === externos && trechosLembrados.extras === chave) return trechosLembrados.trechos;
  const trechos = [...externos.flatMap((e) => [e.nome, ...e.chaves]), ...PROGRAMAS.flatMap((p) => [p.nome, ...p.pistas]), ...extras]
    .map(normal)
    .filter((t) => /\d/.test(t))
    .map((t) => ({ t, numeros: t.match(/\d+/g)!.length }));
  trechosLembrados = { de: externos, extras: chave, trechos };
  return trechos;
}

/* as atrações da casa como a estrutura da claquete as lê (o nome e as keys), refeitas quando o vocabulário muda */
let comKeys: { de: Externo[]; lista: AtracaoComKeys[] } | null = null;
function atracoesComKeys(): AtracaoComKeys[] {
  if (comKeys?.de !== externos) comKeys = { de: externos, lista: externos.map((e) => ({ nome: e.p.nome, chaves: e.chaves })) };
  return comKeys.lista;
}

/** A atração pela estrutura da claquete (#448, GLOSSARY "Estrutura da claquete"): a key da cabeça, fora do parêntese;
    sem ela, o nome escrito na cabeça; sem nada na cabeça, as de dentro do complemento, só sugeridas. O "PGM:" na
    frente não conta. */
const atracaoLida = (texto: string): AtracaoLida => atracaoPelaEstrutura(texto.replace(/^\s*PGM\s*:/i, ''), atracoesComKeys());

/** A key única (#220): as atrações em conflito pela key que abre a cabeça (a mesma key em duas ou mais); [] quando a
    key decide sozinha (ou nenhuma abre). Até o conflito ser resolvido na Configuração, o PROMeiro pergunta qual é. */
export const atracoesDaKeyEmConflito = (texto: string): string[] => {
  const { naCabeca } = atracaoLida(texto);
  return naCabeca.length > 1 ? naCabeca : [];
};

/** As atrações achadas só dentro do complemento (#448): a claquete fica sem atração, e elas vêm primeiro na escolha,
    até alguém confirmar. [] quando a cabeça já diz a atração. */
export const atracoesSugeridasPorDentro = (texto: string): string[] => atracaoLida(texto).sugeridas;

/**
 * A atração que o texto (a claquete, o nome do arquivo, uma linha do roteiro) diz, pela estrutura da claquete: a key da
 * cabeça (a mais longa; "CHEF(QUEM AMA)17-11" é do Chef, numa chamada que fala de Quem Ama), também depois da praça do
 * Rio na frente; sem key, o nome da atração escrito na cabeça; sem nenhum dos dois, as pistas da lista embutida na cabeça.
 * A key em duas atrações (#220) não decide: null, e o PROMeiro pergunta qual é. O que só aparece dentro do parêntese
 * não decide (`atracoesSugeridasPorDentro`).
 */
export function acharPrograma(texto: string): ProgramaVocab | null {
  const { naCabeca } = atracaoLida(texto);
  if (naCabeca.length > 1) return null;
  if (naCabeca.length) return externos.find((e) => e.p.nome === naCabeca[0])?.p ?? null;
  const cabeca = semAcento(estruturaDaClaquete(texto).cabeca);
  let melhor: { p: ProgramaVocab; tam: number } | null = null;
  for (const p of PROGRAMAS)
    for (const pista of p.pistas)
      if (cabeca.includes(pista) && (!melhor || pista.length > melhor.tam)) melhor = { p, tam: pista.length };
  return melhor?.p ?? null;
}
