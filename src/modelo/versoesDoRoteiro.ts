/* As versões lidas do roteiro e o apelido da claquete (#120). Regras puras, as mesmas no servidor e no navegador (só
   sintaxe que o Node apaga).

   As versões da chamada saem das artes marcadas na revisão, que dizem quando o programa vai ao ar: "NESTA QUARTA" é N,
   "AMANHÃ, 22H30" é A, "HOJE" é H, "PRÓXIMA SEXTA" é P, "DIA 28" é D e "EM JANEIRO" é M, nas letras do padrão da pauta
   (GLOSSARY, "Versão da chamada"). O dia sozinho ("SÁBADO, 22H") é N ou P pela data da claquete, a conferir; o horário
   sozinho ("22H30") não é versão. As versões que valem: à mão, a planilha da edição e, sem elas, o roteiro (#334).

   O apelido é o nome que o PROMeiro mostra no lugar da claquete, só dentro dele, um por Claquete (pelo id, ADR 0015): o
   Trello e o Teable continuam com a claquete original, e o apelido nunca entra na chave dos cruzamentos (a pauta com as
   Produções, as Duplicadas). */
import { codigoDasVersoes, dataDaVersao, lerVersoes, lerVersoesConhecidas, MESES, ORDEM_DAS_VERSOES, SEMANA_CURTA, soConhecidas, type Versao } from './pauta.ts';
import { claqueteNoPadrao } from './correcaoDeGrafia.ts';
import { MARCA_TODAS, pracasRegistradas, semPracaNoFim, type Praca } from './pracas.ts';
import { chaveDaClaqueteNoPadrao, lerDataDaClaquete } from './vocabularios.ts';
import { letraEVersaoNoFimDoNome, letraSozinhaNoNome } from './letraEVersao.ts';
import { lerOCodigoNoFim } from './estruturaDaClaquete.ts';
import { codigosRegistrados, lerCodigoDeVersao, letrasDoUniverso, significadoDe, type CodigoDeVersao } from './codigosDeVersao.ts';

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
export function versoesDoRoteiro(artes: readonly string[], claquete: string, hoje: string, universo: readonly CodigoDeVersao[] = codigosRegistrados()): Versao[] {
  const data = lerDataDaClaquete(claquete) ? dataDaVersao(claquete, hoje) : null;
  const diaDaClaquete = data ? data.getUTCDay() : null;
  const textos = artes.map(comparavel);
  // #442: o texto só escolhe as letras que estão no universo dos códigos
  const doUniverso = new Set(letrasDoUniverso(universo));
  // o significado mudado na Configuração vale no lugar da etiqueta do texto
  const comOSignificado = (v: Versao): Versao => {
    const s = significadoDe(v.codigo, universo);
    return s.doDia || !s.significado ? v : { ...v, rotulo: s.significado };
  };
  const escritas = ORDEM.filter((letra) => doUniverso.has(letra)).flatMap((letra): Versao[] => {
    for (const t of textos) {
      const rotulo = lerNaArte(letra, t, diaDaClaquete);
      if (rotulo) return [comOSignificado({ codigo: letra, rotulo, conhecida: true })];
    }
    return [];
  });
  // o dia sozinho só vale quando o roteiro não escreveu "nesta" nem "próxima"
  const lido = data && !escritas.some((v) => v.codigo === 'N' || v.codigo === 'P') ? soODiaDaSemana(textos, data, hoje) : null;
  const soODia = lido && doUniverso.has(lido.codigo) ? comOSignificado(lido) : null;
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

/** O que cabe entre a data e a letra A: o ano, a versão ("-2", "V2") e a manutenção. */
const ENTRE_A_DATA_E_O_A = /^(?:[/.]\d{2,4}|\s+20\d{2})?(?:\s*-\s*\d+|[\s_-]+V[1-9]\d{0,2}|\s+(?:MNT|MANUT))*$/i;

/** O nome sem a letra A logo depois da data, do "-2" ou da praça ("Feira 28/12 A", "Feira 28/12 A V2", "Feira 28/12 A
    (AH)"): é a primeira chamada, que fica sem letra. O A de outro lugar é do nome ("Copa 28/12 Serie A"). */
function semALetraA(nome: string): string {
  const data = lerDataDaClaquete(nome);
  if (!data) return nome;
  const semPraca = semPracaNoFim(nome);
  const m = /\s+A(?=(?:[\s_-]+V[1-9]\d{0,2})?\s*(?:\([^()]*\)\s*)?$)/i.exec(semPraca);
  if (!m) return nome;
  const antes = semPraca.slice(0, m.index).replace(/\s+-$/, '');
  if (m.index < data.fim || !ENTRE_A_DATA_E_O_A.test(semPracaNoFim(antes).slice(data.fim))) return nome;
  return antes + semPraca.slice(m.index + m[0].length) + nome.slice(semPraca.length);
}

/** O nome do card e da Produção que nasce do arquivo: como veio, sem a letra A. O código solto no fim não ganha
    parênteses (ele só vem da pauta); o que já está entre parênteses vai para o padrão ("(DIA)" → "(D)", #118). */
export function nomeDaProducao(nome: string): string {
  const texto = semALetraA(nome);
  return texto.endsWith(')') ? claqueteNoPadrao(texto) : texto;
}

/** O código no fim do nome do arquivo ou da Produção, para tirá-lo da chave e da pasta. A letra sozinha é a da chamada
    e fica ("Feira 28/12 N"); o código solto de mais letras sai ("Feira 28/12 AH"), como o entre parênteses. */
function lerOCodigoNoNome(nome: string): { versoes: Versao[]; semVersao: string } {
  const texto = semALetraA(nome.trim());
  return letraSozinhaNoNome(texto) ? { versoes: [], semVersao: texto } : lerOCodigoNoFim(texto, '');
}

/** O nome da claquete com o código de versão, no padrão (entre parênteses, no fim): o resto dele fica como está, com o
    complemento (#448: "Fant(Interpol)" vira "Fant(Interpol) (AH)"). */
export function claqueteComAsVersoes(claquete: string, codigo: string): string {
  const texto = nomeDaProducao(claquete.trim());
  const { versoes, semVersao } = lerOCodigoNoNome(texto);
  const espaco = versoes.length ? /^\s*/.exec(texto.slice(semVersao.length))![0] : ' ';
  return `${semVersao}${espaco}(${codigo})`;
}

/**
 * A claquete da pauta no padrão, sem o código das versões e sem a praça no fim (a mesma chave que a pauta e as Produções
 * usam para cruzar, `chaveDaClaqueteNoPadrao`): junta as grafias e os códigos do mesmo nome. O complemento entre
 * parênteses fica na chave (#448: "Gala 6/12 (Making Maes)" não é "Gala 6/12"); só o código sai (`lerOCodigoNoFim`).
 * Acha a linha da planilha da edição (#334). O nome do arquivo ou da Produção tem a dele, `chaveDoNome`. Não é a chave
 * do apelido: o apelido mora no id da Claquete (ADR 0015), nunca no nome.
 * @param pracas as praças da configuração (a do fim sai da chave)
 */
export function chaveSemAsVersoes(claquete: string, pracas: readonly Praca[] = pracasRegistradas()): string {
  const texto = claqueteNoPadrao(claquete.trim());
  if (!texto) return '';
  return semPracaNoFim(chaveDaClaqueteNoPadrao(lerOCodigoNoFim(texto, '').semVersao), pracas, [MARCA_TODAS]);
}

/** `chaveSemAsVersoes` do nome do arquivo ou da Produção, em que a letra sozinha é a da chamada ("Feira 28/12 N" fica
    com o N na chave; a A sai). Liga a letra nova à anterior (ADR 0015). */
export const chaveDoNome = (nome: string, pracas: readonly Praca[] = pracasRegistradas()): string =>
  semPracaNoFim(chaveDaClaqueteNoPadrao(lerOCodigoNoNome(nome).semVersao), pracas, [MARCA_TODAS]);

/** De onde vieram as versões da claquete (#121, #152, #334): à mão no apelido (as versões à mão ou o código digitado
    no nome do apelido), da planilha da edição (a claquete da linha da pauta), do nome da claquete (só o código entre
    parênteses no fim) ou das artes do roteiro. */
export type FonteDasVersoes = 'mao' | 'apelido' | 'planilha' | 'nome' | 'roteiro';

/** As versões que a claquete sabe (#121, #152), como as telas mostram, prontas da API. */
export interface VersoesDaChamada {
  /** as versões, na ordem; vazia quando nem à mão, nem a planilha, nem o roteiro dizem a versão */
  lista: Versao[];
  /** null com a lista vazia */
  de: FonteDasVersoes | null;
}

/**
 * As versões que a claquete sabe (#152, #334, #442), nesta ordem: as da planilha da edição (o código da claquete na
 * linha da pauta, pela leitura da pauta: a pauta manda); senão, as feitas à mão no apelido (as versões à mão e, sem
 * elas, o código digitado no fim do nome do apelido); senão, o código entre parênteses no nome da claquete (o que está
 * escrito nela aparece em toda lista; muda o #334); senão, as lidas das artes do roteiro. A letra ou o código solto no
 * nome não contam, nem o título (#439), o ano ou o que o PROMeiro não conhece ("CCXP"). Da planilha, do apelido, do
 * nome e do feito à mão, só o código do universo (#442): o "(Making Maes)" da pauta é do título, e sem ele nem a chamada no texto, fica sem versão (#439). O
 * roteiro que diz outra versão não gera aviso (#406): a arte
 * que chegou numa versão (a (D)) é aproveitada e transformada na outra (a (H)), e vale a da planilha, a mais nova.
 * @param lidas as versões lidas do roteiro (vazia sem roteiro)
 * @param claquete a claquete original: a data dela (as etiquetas de N, P, D e M) e o código entre parênteses
 * @param planilha a claquete como a planilha da edição a escreve (a linha da pauta com a mesma chave); '' sem ela
 * @param mao o código feito à mão no apelido ("AH", "MNT"); '' ou ausente sem ele
 * @param dia AAAA-MM-DD: o dia das etiquetas quando a claquete não tem data (a exibição); '' sem ele
 */
export function versoesDaChamada({ lidas, claquete, apelido, planilha = '', mao = '', dia }: { lidas: readonly Versao[]; claquete: string; apelido: string; planilha?: string; mao?: string; dia: string }): VersoesDaChamada {
  const nome = lerVersoes(claquete, '').semVersao;
  const aMao = mao ? soConhecidas(lerVersoes(`${nome} (${mao})`, dia).versoes) : [];
  // #439: o que está entre parênteses e o PROMeiro não conhece ("Fant(Making Maes)") é do título, não é versão
  const doApelido = apelido.trim() ? lerVersoesConhecidas(apelido, dia).versoes : [];
  const daPlanilha = planilha.trim() ? lerVersoesConhecidas(planilha, dia).versoes : [];
  const doNome = codigoEntreParentesesNoNome(claquete);
  const daClaquete = doNome ? lerVersoesConhecidas(`${nome} ${doNome}`, dia).versoes : [];
  // #442: a pauta manda; o que foi feito à mão no apelido só vale sem o código na pauta; o do nome, sem os dois
  const [lista, de]: [Versao[], FonteDasVersoes | null] = daPlanilha.length
    ? [daPlanilha, 'planilha']
    : aMao.length
      ? [aMao, 'mao']
      : doApelido.length
        ? [doApelido, 'apelido']
        : daClaquete.length
          ? [daClaquete, 'nome']
          : lidas.length
            ? [[...lidas], 'roteiro']
            : [[], null];
  return { lista, de };
}

/**
 * O código das versões digitado à mão no apelido (#152), no padrão em que fica guardado: maiúsculas, sem parênteses, uma
 * letra por versão na ordem de exibição ("pnah" → "PNAH", "ha" → "AH", #280), DIA vira D, MÊS vira M, MNT fica
 * inteiro. O vazio ('' ou "()") tira as versões à mão (volta ao valor inicial). O código fora do universo (#442) é recusado.
 */
export function codigoAMao(texto: unknown, universo: readonly CodigoDeVersao[] = codigosRegistrados()): { codigo: string } | { recusa: string } {
  const recusa = { recusa: `Código das versões desconhecido: use ${universo.map((c) => c.codigo).join(', ')} (as letras do dia uma vez cada).` };
  if (typeof texto !== 'string') return recusa;
  const limpo = texto.trim().replace(/^\(\s*/, '').replace(/\s*\)$/, '').trim();
  if (!limpo) return { codigo: '' };
  const lido = lerCodigoDeVersao(limpo, universo);
  return lido ? { codigo: lido.padrao } : recusa;
}

/**
 * O nome como a tela mostra (#152): sem o código que ele já traz no fim e, com a opção ligada, o código das versões no
 * padrão colado no fim, uma vez só ("CHAMADA_CODIGO_27/11 (AH)"). A versão que veio só do dia da semana vai sem o "?"
 * (#240); o código desconhecido fica no nome e não é sufixo (#439). Desligada, ou sem versão, só o nome.
 */
export function nomeComOSufixo(nome: string, versoes: readonly Versao[], mostrar: boolean): string {
  const semCodigo = nomeNaTela(nome);
  const sufixo = mostrar ? sufixoDasVersoes(versoes) : '';
  return sufixo ? `${semCodigo} ${sufixo}` : semCodigo;
}

/** O nome sem o código das versões no fim, também quando a praça vem depois dele ("Show 27/11 (H) RJ" → "Show 27/11
    RJ"): o sufixo vai depois de tudo, e o código não aparece duas vezes. Sem código, o nome como está; o complemento
    entre parênteses fica (#448: o caminho da pasta de "Gala 6/12 (Making Maes)" leva o parêntese). */
export function nomeSemOCodigo(nome: string): string {
  const texto = semALetraA(nome.trim());
  const direto = lerOCodigoNoNome(texto);
  if (direto.versoes.length) return direto.semVersao;
  const semPraca = semPracaNoFim(texto);
  if (semPraca === texto) return texto;
  const antes = lerOCodigoNoNome(semPraca);
  return antes.versoes.length ? `${antes.semVersao}${texto.slice(semPraca.length)}` : texto;
}

/**
 * O nome da claquete nas listas da pauta, onde o código solto depois da data ("Feira 28/12 AH", também antes da praça)
 * é a mesma informação do sufixo: sai do nome quando há sufixo, para o código não aparecer duas vezes. Sem versão, o
 * nome como está. A letra da chamada fica no nome, também quando é igual ao código ("Feira 28/12 D" com "(D)"); só M,
 * P, N e H sozinhos saem, e quando são o código do sufixo.
 * @param daProducao o nome é o da Produção, e não o texto da pauta: M, P, N e H sozinhos também são a letra e ficam
 */
export function nomeSemOCodigoSolto(nome: string, versoes: readonly Versao[], daProducao = false): string {
  const sufixo = sufixoDasVersoes(versoes);
  if (!sufixo) return nome;
  const texto = nomeNaTela(nome);
  const semPraca = lerVersoesConhecidas(texto, '').versoes.length ? texto : semPracaNoFim(texto);
  const { versoes: soltas, semVersao } = lerVersoesConhecidas(semPraca, '');
  const letra = letraEVersaoNoFimDoNome(semPraca)?.marca;
  if (!soltas.length || (daProducao && letraSozinhaNoNome(semPraca)) || (letra && sufixo !== `(${letra})`)) return texto;
  return `${semVersao}${texto.slice(semPraca.length)}`;
}

/** Um código conhecido das versões entre parênteses no fim ("(AH)", "( dia )", "(MNT)"). */
const CODIGO_ENTRE_PARENTESES = /\s*\(\s*([^()]*?)\s*\)$/u;
const ehCodigoConhecido = (bruto: string) => {
  const v = lerVersoes(`(${bruto})`, '').versoes;
  return v.length > 0 && v.every((x) => x.conhecida);
};

/** O código das versões que o nome traz entre parênteses no fim (também antes da praça), com os parênteses; '' sem ele.
    A letra ou o código solto não contam. */
export function codigoEntreParentesesNoNome(nome: string): string {
  const texto = nome.trim();
  const m = CODIGO_ENTRE_PARENTESES.exec(texto) ?? CODIGO_ENTRE_PARENTESES.exec(semPracaNoFim(texto));
  return m && m[1] && ehCodigoConhecido(m[1]) ? `(${m[1]})` : '';
}

/**
 * O nome da claquete (do roteiro, da Produção, do apelido) como a tela mostra (#334): como está, sem só o código das
 * versões entre parênteses no fim (também antes da praça: "Show 27/11 (H) RJ" → "Show 27/11 RJ"), porque o sufixo das
 * versões que valem toma o lugar dele, e sem a letra A depois da data. As outras letras da chamada, a versão do roteiro,
 * o ano e o código que o PROMeiro não conhece ("(CCXP)") ficam no nome: não são versão (#508: a tela tira a letra e a
 * versão do roteiro com `nomeESeloNaTela` e as leva ao selo da versão). A linha da planilha tem a leitura dela
 * (`lerVersoes`).
 */
export function nomeNaTela(nome: string): string {
  const texto = nome.trim();
  const tirar = (t: string) => {
    const m = CODIGO_ENTRE_PARENTESES.exec(t);
    return m && m[1] && ehCodigoConhecido(m[1]) ? t.slice(0, m.index) : null;
  };
  const direto = tirar(texto);
  if (direto !== null) return semALetraA(direto);
  const semPraca = semPracaNoFim(texto);
  const antes = semPraca !== texto ? tirar(semPraca) : null;
  return semALetraA(antes !== null ? `${antes}${texto.slice(semPraca.length)}` : texto);
}

/**
 * O nome da claquete e o selo da versão como a tela mostra (#508): o nome de `nomeNaTela` sem a letra e a versão do
 * roteiro escritas no fim dele ("VEM AI 2027 V2", "… B", "… B V2"; também antes da praça), que vão só no selo da versão.
 * O selo é a letra e a versão guardadas no roteiro (`marca`, a de `marcaDaLetraEVersao`); sem elas (a A V1, ou o roteiro
 * que entrou como novo), a que o nome dizia. É só a exibição: o nome guardado não muda.
 * @param marca a letra e a versão guardadas ('' na A V1 e sem roteiro)
 */
export function nomeESeloNaTela(nome: string, marca = ''): { nome: string; selo: string } {
  const texto = nomeNaTela(nome);
  // "Feira 26/12 - D": sem a letra, o traço que a separava também sai
  const semALetra = (t: string) => {
    const l = letraEVersaoNoFimDoNome(t);
    return l && { ...l, nome: l.nome.replace(/\s+[-–]$/, '') };
  };
  let lido = semALetra(texto);
  if (!lido) {
    const semPraca = semPracaNoFim(texto);
    const antes = semPraca !== texto ? semALetra(semPraca) : null;
    if (antes) lido = { nome: `${antes.nome}${texto.slice(semPraca.length)}`, marca: antes.marca };
  }
  return { nome: lido?.nome ?? texto, selo: marca || lido?.marca || '' };
}

/** O sufixo das versões: o código no padrão; '' sem versão. A leitura só pelo dia vai sem o "?" no fim (#240): a
    dúvida fica na dica do código (`dicaDasVersoes`) e no aviso do conflito. O código que o PROMeiro não conhece não é
    versão (#439): nenhum sufixo, e ele fica no nome. */
export function sufixoDasVersoes(versoes: readonly Versao[]): string {
  return codigoDasVersoes(soConhecidas(versoes));
}

/** A preferência de cada pessoa (#152): "Mostrar o código das versões", no PROMeiro todo. */
export const CHAVE_DO_CODIGO_DAS_VERSOES = 'versoes.codigo';
/** A opção começa ligada; só o false guardado desliga. */
export const mostraOCodigoDasVersoes = (preferencias: Record<string, unknown> | undefined) => preferencias?.[CHAVE_DO_CODIGO_DAS_VERSOES] !== false;
/** A recusa do valor da opção: '' quando é ligada ou desligada. */
export const recusaDoCodigoDasVersoes = (valor: unknown) => (typeof valor === 'boolean' ? '' : 'Mostrar o código das versões: escolha ligada ou desligada.');
