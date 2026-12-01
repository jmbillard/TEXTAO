/* As versões lidas do roteiro e o apelido da claquete (#120). Regras puras, as mesmas no servidor e no navegador (só
   sintaxe que o Node apaga).

   As versões da chamada saem das artes marcadas na revisão, que dizem quando o programa vai ao ar: "NESTA QUARTA" é N,
   "AMANHÃ, 22H30" é A, "HOJE" é H, "PRÓXIMA SEXTA" é P, "DIA 28" é D e "EM JANEIRO" é M, nas letras do padrão da pauta
   (GLOSSARY, "Versão da chamada"). O dia sozinho ("SÁBADO, 22H") é N ou P pela data da claquete, a conferir; o horário
   sozinho ("22H30") não é versão. As versões que valem: à mão, a planilha da edição e, sem elas, o roteiro (#334).

   O apelido é o nome que o PROMeiro mostra no lugar da claquete, só dentro dele, um por claquete (#154): o Trello e o
   Teable continuam com a claquete original, e o apelido nunca entra na chave dos cruzamentos (a pauta com as Produções,
   as Duplicadas). */
import { codigoDasVersoes, dataDaVersao, lerVersoes, MESES, ORDEM_DAS_VERSOES, SEMANA_CURTA, type Versao } from './pauta.ts';
import { claqueteNoPadrao } from './correcaoDeGrafia.ts';
import { MARCA_TODAS, pracasRegistradas, semPracaNoFim, type Praca } from './pracas.ts';
import { chaveDaClaqueteNoPadrao, lerDataDaClaquete } from './vocabularios.ts';

/** A ordem das letras do padrão, a de exibição (M D P N A H, #280): as versões lidas vêm sempre nela. */
const ORDEM = ORDEM_DAS_VERSOES;
type Letra = (typeof ORDEM)[number];

/** Sem acento e em maiúsculas; o "ª" e o "º" viram letra ("4ª" → "4A"). */
const comparavel = (t: string) => t.normalize('NFKD').replace(/\p{M}/gu, '').toUpperCase();

/** O dia da semana escrito na arte (domingo é 0): por extenso, abreviado ou pelo número ("4ª" é quarta). */
const DIA_DA_SEMANA = '(SEGUNDA|TERCA|QUARTA|QUINTA|SEXTA|SABADO|DOMINGO|SEG|TER|QUA|QUI|SEX|SAB|DOM|[2-6][AO]?)';
const NUMERO_DO_DIA: Record<string, number> = { DOM: 0, SEG: 1, TER: 2, QUA: 3, QUI: 4, SEX: 5, SAB: 6 };
const diaDaSemana = (escrito: string) => (/^\d/.test(escrito) ? Number(escrito[0]) - 1 : NUMERO_DO_DIA[escrito.slice(0, 3)]);
const MESES_SEM_ACENTO = MESES.map((m) => comparavel(m));

/** Como cada versão aparece numa arte; o grupo 1, quando há, é o dia da semana, o número do dia ou o mês. */
const NA_ARTE: Record<Letra, RegExp> = {
  A: /\bAMANHA\b/,
  H: /\bHOJE\b/,
  N: new RegExp(`\\bNEST[AE]\\s+${DIA_DA_SEMANA}\\b`, 'g'),
  P: new RegExp(`\\bPROXIM[AO]\\s+${DIA_DA_SEMANA}\\b`, 'g'),
  D: /\bDIA\s+(\d{1,2})\b/,
  M: new RegExp(`\\bEM\\s+(${MESES_SEM_ACENTO.join('|')})\\b`),
};

/** Só o dia da semana, por extenso, sem "nesta" nem "próxima" antes ("SÁBADO, 22H"). */
const SO_O_DIA = /(?<!\b(?:NEST[AE]|PROXIM[AO])\s+)\b(SEGUNDA|TERCA|QUARTA|QUINTA|SEXTA|SABADO|DOMINGO)\b/g;
/** Até quantos dias depois de hoje o dia sozinho é "nesta"; a partir daí, "próxima". */
const DIAS_DO_NESTA = 6;
const DIA_MS = 86_400_000;

/** A etiqueta do dia da semana: "nesta qua", "neste sáb", "próxima sex", "próximo dom". */
function rotuloDaSemana(letra: 'N' | 'P', dia: number): string {
  const masculino = dia % 6 === 0;
  const palavra = letra === 'N' ? (masculino ? 'neste' : 'nesta') : masculino ? 'próximo' : 'próxima';
  return `${palavra} ${SEMANA_CURTA[dia]}`;
}

/** A etiqueta da versão numa arte, ou null quando a arte não diz esta versão (ou diz um dia da semana que não bate). */
function lerNaArte(letra: Letra, arte: string, diaDaClaquete: number | null): string | null {
  const re = NA_ARTE[letra];
  if (letra === 'N' || letra === 'P') {
    for (const m of arte.matchAll(re)) {
      const dia = diaDaSemana(m[1]);
      // o dia da semana conferido pela data da claquete: o que não bate fala de outro dia
      if (diaDaClaquete === null || dia === diaDaClaquete) return rotuloDaSemana(letra, dia);
    }
    return null;
  }
  const m = re.exec(arte);
  if (!m) return null;
  if (letra === 'A') return 'amanhã';
  if (letra === 'H') return 'hoje';
  if (letra === 'D') return +m[1] >= 1 && +m[1] <= 31 ? `dia ${+m[1]}` : null;
  return `em ${MESES[MESES_SEM_ACENTO.indexOf(m[1])]}`;
}

/**
 * As versões da chamada que as artes do roteiro dizem, na ordem de exibição (M D P N A H, #280), uma vez cada. Aceita
 * qualquer caixa, com ou sem acento, e as grafias da casa ("NESTA 4ª", "AMANHA", "DIA 28/11"). Com data na claquete, o
 * dia da semana de "NESTA" e "PRÓXIMA" é conferido por ela (no ano mais perto de `hoje`); sem data, vale o da arte.
 * @param artes os textos das artes da revisão (as do envio)
 * @param hoje AAAA-MM-DD: só escolhe o ano da data da claquete
 */
export function versoesDoRoteiro(artes: readonly string[], claquete: string, hoje: string): Versao[] {
  const data = lerDataDaClaquete(claquete) ? dataDaVersao(claquete, hoje) : null;
  const diaDaClaquete = data ? data.getUTCDay() : null;
  const textos = artes.map(comparavel);
  const escritas = ORDEM.flatMap((letra): Versao[] => {
    for (const t of textos) {
      const rotulo = lerNaArte(letra, t, diaDaClaquete);
      if (rotulo) return [{ codigo: letra, rotulo, conhecida: true }];
    }
    return [];
  });
  // o dia sozinho só vale quando o roteiro não escreveu "nesta" nem "próxima"
  const soODia = data && !escritas.some((v) => v.codigo === 'N' || v.codigo === 'P') ? soODiaDaSemana(textos, data, hoje) : null;
  return soODia ? ORDEM.flatMap((letra) => escritas.filter((v) => v.codigo === letra).concat(soODia.codigo === letra ? [soODia] : [])) : escritas;
}

/**
 * O dia da semana sozinho numa arte ("SÁBADO, 22H"), quando bate com a data da claquete: N se ela cai nos próximos 7
 * dias (contando hoje), P se cai depois. Vem a conferir: o roteiro não disse "nesta" nem "próxima".
 */
function soODiaDaSemana(textos: readonly string[], data: Date, hoje: string): Versao | null {
  const dia = data.getUTCDay();
  const achou = textos.some((t) => [...t.matchAll(SO_O_DIA)].some((m) => diaDaSemana(m[1]) === dia));
  if (!achou) return null;
  const faltam = Math.round((data.getTime() - Date.parse(`${hoje}T12:00:00Z`)) / DIA_MS);
  const letra = faltam > DIAS_DO_NESTA ? 'P' : 'N';
  return { codigo: letra, rotulo: rotuloDaSemana(letra, dia), conhecida: true, aConferir: true };
}

/** As letras de um código, na ordem de exibição ("ha" → "AH", "DIA" → "D", "MÊS" → "M"); null para MNT e o desconhecido. */
function letrasDoCodigo(versoes: readonly Versao[]): string | null {
  const lidas = versoes.map((v) => comparavel(v.codigo));
  if (versoes.some((v) => !v.conhecida) || lidas.includes('MNT')) return null;
  const letras = new Set(lidas.map((c) => (c === 'DIA' ? 'D' : c === 'MES' ? 'M' : c)));
  return ORDEM.filter((l) => letras.has(l)).join('');
}

/** As duas leituras, quando o roteiro e a claquete discordam, e o apelido com as versões do roteiro. */
export interface ConflitoDasVersoes {
  /** o código que vale (o da planilha ou o à mão, #334), no padrão ("(A)"); '' sem código */
  daClaquete: string;
  /** as versões lidas do roteiro, no padrão ("(AH)") */
  doRoteiro: string;
  /** a claquete com o código do roteiro: a proposta de apelido ("usar as do roteiro") */
  apelido: string;
}

/**
 * O conflito entre as versões lidas do roteiro e o código da claquete (vale o roteiro), ou null quando concordam (as
 * mesmas letras, em qualquer ordem e grafia). Sem versão no roteiro, ou com o código da claquete desconhecido ou de
 * manutenção (MNT), não há o que comparar.
 */
export function conflitoDasVersoes(claquete: string, lidas: readonly Versao[]): ConflitoDasVersoes | null {
  if (!lidas.length) return null;
  const daClaquete = letrasDoCodigo(lerVersoes(claquete.trim(), '').versoes);
  const doRoteiro = letrasDoCodigo(lidas);
  if (daClaquete === null || !doRoteiro || daClaquete === doRoteiro) return null;
  return { daClaquete: daClaquete && `(${daClaquete})`, doRoteiro: `(${doRoteiro})`, apelido: claqueteComAsVersoes(claquete, doRoteiro) };
}

/** A claquete com outro código de versão, no padrão (entre parênteses, no fim): o resto dela fica como está. */
export function claqueteComAsVersoes(claquete: string, codigo: string): string {
  const texto = claqueteNoPadrao(claquete.trim());
  const { versoes, semVersao } = lerVersoes(texto, '');
  const espaco = versoes.length ? /^\s*/.exec(texto.slice(semVersao.length))![0] : ' ';
  return `${semVersao}${espaco}(${codigo})`;
}

/**
 * A chave do apelido (#154): a claquete no padrão, a mesma chave que a pauta e as Produções usam para cruzar
 * (`chaveDaClaqueteNoPadrao`, sem o código das versões e sem a praça no fim). O apelido é da claquete, com ou sem roteiro
 * no PROMeiro: junta as grafias, as praças e os códigos da mesma claquete, porque a claquete sabe as versões dela (o
 * código no nome é só uma leitura delas). Só acha o apelido: os cruzamentos continuam pelas chaves deles.
 * @param pracas as praças da configuração (a do fim sai da chave)
 */
export function chaveDoApelido(claquete: string, pracas: readonly Praca[] = pracasRegistradas()): string {
  const texto = claqueteNoPadrao(claquete.trim());
  if (!texto) return '';
  return semPracaNoFim(chaveDaClaqueteNoPadrao(lerVersoes(texto, '').semVersao), pracas, [MARCA_TODAS]);
}

/** Um apelido guardado: pela chave da claquete (#154), com a claquete como estava escrita quando ele foi dado. */
export interface ApelidoPelaClaquete {
  chave: string;
  original: string;
  apelido: string;
  versoes: string | null;
  porEmail: string;
  porNome: string;
  em: string;
}

/** Um apelido de antes, guardado por roteiro (#120, #152), com a claquete do roteiro ('' sem ela). */
export interface ApelidoPorRoteiro extends Omit<ApelidoPelaClaquete, 'chave' | 'original'> {
  roteiro: string;
  claquete: string;
}

/**
 * A migração dos apelidos guardados por roteiro para a chave da claquete do roteiro (#154). Dois apelidos na mesma
 * claquete: vale o mais recente (`em`), e o outro fica em `deixados`, com o motivo, para o log; o do roteiro sem
 * claquete também. `ficam` vem na ordem da chave.
 */
export function juntarApelidosPelaClaquete(antigos: readonly ApelidoPorRoteiro[], pracas: readonly Praca[] = pracasRegistradas()) {
  const porChave = new Map<string, ApelidoPelaClaquete & { roteiro: string }>();
  const deixados: { roteiro: string; apelido: string; versoes: string | null; motivo: string }[] = [];
  const deixar = (a: Pick<ApelidoPorRoteiro, 'roteiro' | 'apelido' | 'versoes'>, motivo: string) => deixados.push({ roteiro: a.roteiro, apelido: a.apelido, versoes: a.versoes, motivo });
  for (const a of [...antigos].sort((x, y) => x.em.localeCompare(y.em) || x.roteiro.localeCompare(y.roteiro))) {
    const chave = chaveDoApelido(a.claquete, pracas);
    if (!chave) {
      deixar(a, 'o roteiro não tem claquete');
      continue;
    }
    const antes = porChave.get(chave);
    porChave.set(chave, { chave, original: a.claquete, apelido: a.apelido, versoes: a.versoes, porEmail: a.porEmail, porNome: a.porNome, em: a.em, roteiro: a.roteiro });
    if (antes) deixar(antes, `a claquete ${chave} ficou com o apelido mais recente, do roteiro ${a.roteiro}`);
  }
  const ficam = [...porChave.values()].sort((x, y) => x.chave.localeCompare(y.chave)).map(({ roteiro: _, ...a }) => a);
  return { ficam, deixados };
}

/** O nome que o PROMeiro mostra: o apelido da claquete, quando há; senão, a claquete como está. */
export function nomeComApelido(claquete: string, apelidos: ReadonlyMap<string, string>): string {
  return (claquete && apelidos.get(chaveDoApelido(claquete))) || claquete;
}

/** De onde vieram as versões da claquete (#121, #152, #334): à mão no apelido (as versões à mão ou o código digitado
    no nome do apelido), da planilha da edição (a claquete da linha da pauta) ou das artes do roteiro. O nome da
    claquete (o do arquivo que entrou na Fila) não dá versão: só a data, a letra da chamada e a versão do roteiro. */
export type FonteDasVersoes = 'mao' | 'apelido' | 'planilha' | 'roteiro';

/** As versões que a claquete sabe (#121, #152), como as telas mostram, prontas da API. */
export interface VersoesDaChamada {
  /** as versões, na ordem; vazia quando nem à mão, nem a planilha, nem o roteiro dizem a versão */
  lista: Versao[];
  /** null com a lista vazia */
  de: FonteDasVersoes | null;
  /** o roteiro diz outra coisa: o aviso discreto, que compara com o roteiro */
  conflito: ConflitoDasVersoes | null;
}

/**
 * As versões que a claquete sabe (#152, #334), nesta ordem: as feitas à mão no apelido (as versões à mão e, sem elas, o
 * código digitado no fim do nome do apelido); senão, as da planilha da edição (o código da claquete na linha da pauta,
 * pela leitura da pauta, `lerVersoes`); senão, as lidas das artes do roteiro. O código no nome da claquete não conta
 * (#334): do nome saem só a data, a letra da chamada e a versão do roteiro ("D", "B V2"), nunca as versões M D P N A H,
 * nem o ano, nem o que o PROMeiro não conhece ("CCXP"). O aviso compara o que vale com o roteiro: as versões à mão
 * iguais às dele desfazem o conflito.
 * @param lidas as versões lidas do roteiro (vazia sem roteiro)
 * @param claquete a claquete original, sem a praça no fim: só a data dela (as etiquetas de N, P, D e M)
 * @param planilha a claquete como a planilha da edição a escreve (a linha da pauta com a mesma chave); '' sem ela
 * @param mao o código feito à mão no apelido ("AH", "MNT"); '' ou ausente sem ele
 * @param dia AAAA-MM-DD: o dia das etiquetas quando a claquete não tem data (a exibição); '' sem ele
 */
export function versoesDaChamada({ lidas, claquete, apelido, planilha = '', mao = '', dia }: { lidas: readonly Versao[]; claquete: string; apelido: string; planilha?: string; mao?: string; dia: string }): VersoesDaChamada {
  const nome = lerVersoes(claquete, '').semVersao;
  const aMao = mao ? lerVersoes(`${nome} (${mao})`, dia).versoes : [];
  const doApelido = apelido.trim() ? lerVersoes(apelido, dia).versoes : [];
  const daPlanilha = planilha.trim() ? lerVersoes(planilha, dia).versoes : [];
  const [lista, de]: [Versao[], FonteDasVersoes | null] = aMao.length
    ? [aMao, 'mao']
    : doApelido.length
      ? [doApelido, 'apelido']
      : daPlanilha.length
        ? [daPlanilha, 'planilha']
        : lidas.length
          ? [[...lidas], 'roteiro']
          : [[], null];
  const conflito = de && de !== 'roteiro' ? conflitoDasVersoes(`${nome} ${codigoDasVersoes(lista)}`, lidas) : null;
  return { lista, de, conflito };
}

/**
 * O código das versões digitado à mão no apelido (#152), no padrão em que fica guardado: maiúsculas, sem parênteses, uma
 * letra por versão na ordem de exibição ("pnah" → "PNAH", "ha" → "AH", #280), DIA vira D, MÊS vira M, MNT fica
 * inteiro. O vazio ('' ou "()") tira as versões à mão (volta ao valor inicial). O código que o PROMeiro não conhece é recusado.
 */
export function codigoAMao(texto: unknown): { codigo: string } | { recusa: string } {
  const recusa = { recusa: 'Código das versões desconhecido: use A, H, N, P, D e M (uma vez cada), DIA, MÊS ou MNT.' };
  if (typeof texto !== 'string') return recusa;
  const limpo = texto.trim().replace(/^\(\s*/, '').replace(/\s*\)$/, '').trim();
  if (!limpo) return { codigo: '' };
  if (limpo.length > 6) return recusa;
  const { versoes } = lerVersoes(`(${limpo})`, '');
  if (!versoes.length || versoes.some((v) => !v.conhecida)) return recusa;
  return { codigo: codigoDasVersoes(versoes).slice(1, -1) };
}

/**
 * O nome como a tela mostra (#152): sem o código que ele já traz no fim e, com a opção ligada, o código das versões no
 * padrão colado no fim, uma vez só ("CHAMADA_CODIGO_27/11 (AH)"). A versão que veio só do dia da semana vai sem o "?"
 * (#240); o código desconhecido aparece cru. Desligada, ou sem versão, só o nome.
 */
export function nomeComOSufixo(nome: string, versoes: readonly Versao[], mostrar: boolean): string {
  const semCodigo = nomeNaTela(nome);
  const sufixo = mostrar ? sufixoDasVersoes(versoes) : '';
  return sufixo ? `${semCodigo} ${sufixo}` : semCodigo;
}

/** O nome sem o código das versões no fim, também quando a praça vem depois dele ("Show 27/11 (H) RJ" → "Show 27/11
    RJ"): o sufixo vai depois de tudo, e o código não aparece duas vezes. Sem código, o nome como está. */
export function nomeSemOCodigo(nome: string): string {
  const texto = nome.trim();
  const direto = lerVersoes(texto, '');
  if (direto.versoes.length) return direto.semVersao;
  const semPraca = semPracaNoFim(texto);
  if (semPraca === texto) return texto;
  const antes = lerVersoes(semPraca, '');
  return antes.versoes.length ? `${antes.semVersao}${texto.slice(semPraca.length)}` : texto;
}

/** Um código conhecido das versões entre parênteses no fim ("(AH)", "( dia )", "(MNT)"). */
const CODIGO_ENTRE_PARENTESES = /\s*\(\s*([^()]*?)\s*\)$/u;
const ehCodigoConhecido = (bruto: string) => {
  const v = lerVersoes(`(${bruto})`, '').versoes;
  return v.length > 0 && v.every((x) => x.conhecida);
};

/**
 * O nome da claquete (do roteiro, da Produção, do apelido) como a tela mostra (#334): como está, sem só o código das
 * versões entre parênteses no fim (também antes da praça: "Show 27/11 (H) RJ" → "Show 27/11 RJ"), porque o sufixo das
 * versões que valem toma o lugar dele. A letra da chamada e a versão do roteiro ("D", "B V2"), as letras soltas, o ano
 * e o código que o PROMeiro não conhece ("(CCXP)") ficam no nome: não são versão. A linha da planilha tem a leitura
 * dela (`lerVersoes`).
 */
export function nomeNaTela(nome: string): string {
  const texto = nome.trim();
  const tirar = (t: string) => {
    const m = CODIGO_ENTRE_PARENTESES.exec(t);
    return m && m[1] && ehCodigoConhecido(m[1]) ? t.slice(0, m.index) : null;
  };
  const direto = tirar(texto);
  if (direto !== null) return direto;
  const semPraca = semPracaNoFim(texto);
  if (semPraca === texto) return texto;
  const antes = tirar(semPraca);
  return antes !== null ? `${antes}${texto.slice(semPraca.length)}` : texto;
}

/** O sufixo das versões: o código no padrão; '' sem versão. A leitura só pelo dia vai sem o "?" no fim (#240): a
    dúvida fica na dica do código (`dicaDasVersoes`) e no aviso do conflito. */
export function sufixoDasVersoes(versoes: readonly Versao[]): string {
  return codigoDasVersoes(versoes);
}

/** A preferência de cada pessoa (#152): "Mostrar o código das versões", no PROMeiro todo. */
export const CHAVE_DO_CODIGO_DAS_VERSOES = 'versoes.codigo';
/** A opção começa ligada; só o false guardado desliga. */
export const mostraOCodigoDasVersoes = (preferencias: Record<string, unknown> | undefined) => preferencias?.[CHAVE_DO_CODIGO_DAS_VERSOES] !== false;
/** A recusa do valor da opção: '' quando é ligada ou desligada. */
export const recusaDoCodigoDasVersoes = (valor: unknown) => (typeof valor === 'boolean' ? '' : 'Mostrar o código das versões: escolha ligada ou desligada.');
