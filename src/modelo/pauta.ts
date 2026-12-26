/* A Pauta (#94): as regras puras da Semana, as mesmas no servidor e no navegador (só sintaxe que o Node
   apaga). Cada linha da tabela EDICAO_producao do Teable vira uma claquete, uma tarefa ou um aviso; o turno sai do
   início e do fim do expediente, no fuso de São Paulo; o dia da pauta é o campo data (um turno que passa da
   meia-noite conta no dia em que começou). Os editores vêm na ordem do turno de costume; sem editor, no fim. As versões
   da chamada (#95) saem do código no fim da claquete, já resolvidas em etiquetas legíveis. A claquete cruza com as
   Produções (#96) pela chave. Os filtros pessoais e o resumo do administrador (#99) também moram aqui. */
import type { CaminhosDaArte } from './caminhosDaArte';
import type { ForaNaPauta } from './ausencias.ts';
import type { DesignNaPauta, EscalaNaPauta } from './escalaNaPauta.ts';
import type { TurnoDaEscala } from './escala.ts';
import { campanhasDasProducoes, type CampanhaDoCard } from './campanhas.ts';
import { PARADAS, continua } from './frasePartida.ts';
import { nomeComparavel } from './ligarPeloNome.ts';
import { diaEmSaoPaulo, horaEmSaoPaulo } from './saoPaulo.ts';
import { contaDasArtes } from './alteracoes.ts';
import type { Etapa } from './producao.ts';
import { chaveDaClaquete, chaveDaClaqueteNoPadrao, chaveDoArquivo, lerDataDaClaquete, manutPorExtenso } from './vocabularios.ts';
import { lerOCodigoNoFim } from './estruturaDaClaquete.ts';
import { comAPraca, pracaNaLinha, pracaPadrao, pracasDoTrello, pracasRegistradas, semAPracaPadrao, terminaEmRJ, type Praca } from './pracas.ts';
import { codigosRegistrados, ehCodigoDeVersao, lerCodigoDeVersao, letraDoPadrao, ORDEM_DAS_VERSOES, significadoDe, type CodigoDeVersao } from './codigosDeVersao.ts';
import { semOATracejado, terminaNaLetraDaChamada } from './letraEVersao.ts';

export type TipoDaLinha = 'claquete' | 'tarefa' | 'aviso' | 'info';

/** O turno, em horas de São Paulo ("22:00" a "06:00": passa da meia-noite). */
export interface Turno {
  inicio: string;
  fim: string;
}

/** Uma linha da pauta, como a rota da Semana devolve. */
export interface LinhaDaPauta {
  id: string;
  /** o dia da pauta (AAAA-MM-DD) */
  dia: string;
  /** o editor; '' é o grupo "sem editor" */
  editor: string;
  tipo: TipoDaLinha;
  /** a claquete, a tarefa ou o texto do aviso, como está no Teable */
  texto: string;
  turno: Turno | null;
  /** as versões da chamada, já resolvidas (#95), na ordem do código; [] sem código */
  versoes: Versao[];
  /** o texto sem o código das versões (o texto inteiro, sem versões) */
  semVersao: string;
  /** só na claquete: o texto com a praça do card no nome ("Feira 28/12 SP (AH)"), quando a pauta o escreve de outro jeito */
  nome?: string;
  /** só na claquete (#96): a chave da ficha, com a praça, a mesma nas linhas da mesma atração com versões diferentes */
  chave?: string;
  /** só na claquete (#96): a Produção da linha, uma só; [] é "sem card" */
  producoes?: ProducaoNaPauta[];
  /** só na claquete sem card: a Produção que ela teria, se outra linha do mesmo dia não fosse a dona. Ela fica na Pauta,
      como está escrita */
  cardDeOutra?: string;
  /** só na claquete: ela saiu da separação de uma "PRACAS", e não está escrita à parte */
  dePracas?: true;
  /** só na claquete da posição (#172, colunasDoDia e gradeDaSemana): as infos que vieram logo depois dela */
  infos?: string[];
  /** só na info (#199): ela vinha depois de uma tarefa, que saiu da Pauta; fica na posição, como antes */
  naPosicao?: true;
  /** só na claquete (#233): marcada como editada por quem editou, no card aberto */
  editada?: true;
  /** só na claquete (#233): marcada como editando, no card aberto */
  editando?: true;
  /** só na claquete (#237): as etiquetas da edição postas (os ids da lista) */
  etiquetas?: string[];
  /** só na claquete (#424) e na info que vai com ela: o rascunho a põe aqui, e a publicação não (só quem monta a pauta
      vê); a tarefa do rascunho que não vira claquete sai no cruzamento (aClaqueteDoRoteiro) */
  noRascunho?: true;
  /** só com o `noRascunho`: ela já estava na pauta, noutro dia ou com outro editor (ou sem nenhum); a que entra agora
      não traz */
  jaTeveDia?: true;
}

/** O que a pauta mostra de uma Produção (#96). */
export interface ProducaoNaPauta {
  id: string;
  claquete: string;
  /** a sigla da praça ('' sem ela) */
  praca: string;
  etapa: Etapa;
  /** quantas artes a produzir, cada uma uma vez; null sem a lista */
  artes: number | null;
  /** quantas delas já estão prontas (marcadas no checklist, a conta da janela do After) */
  prontas?: number;
  designers: string[];
  /** quantas artes são de cada designer (#541); ausente sem ninguém posto numa arte */
  artesDe?: Record<string, number>;
  /** a prioridade ALTA da produção da arte (o marca-texto, como na agenda) */
  alta: boolean;
  entradaEm: string | null;
  entregaEm: string | null;
  /** as versões lidas do roteiro da Produção (#152), quando ele está no PROMeiro e as artes dizem */
  versoesLidas?: Versao[];
  /** a letra e a versão do roteiro da Produção (#166), como o título mostra ("B", "V2", "B V2"); ausente na A V1 */
  letraEVersao?: string;
  /** as campanhas da Produção (#181), a primeira ligada primeiro: a etiqueta da claquete sai daqui */
  campanhas?: CampanhaDoCard[];
  /** o Roteiro escrito no PROMeiro de onde saiu o roteiro da Produção (#197): a ficha da claquete abre o último envio */
  escrito?: string;
  /** a atração da Produção (a escolhida no card aberto, a do Roteiro, a do filme ou a da claquete) */
  atracao?: string;
  /** o Roteiro ligado à Produção (o que chegou à fila): a ficha o abre só para ler (o mock-up: o roteiro anexado) */
  roteiro?: string;
  /** os caminhos da arte (#202): o output e o projeto, do registro do projeto do Padeiro pelo card; ausente sem projeto */
  caminhos?: CaminhosDaArte;
  /** as artes de cada versão (#407): quantas dizem a versão e quantas estão prontas; ausente sem nenhuma */
  artesPorVersao?: Partial<Record<string, { artes: number; prontas: number }>>;
  /** as versões montadas da Produção (#407), as letras; ausente sem nenhuma */
  montadas?: string[];
}

/** A Semana da pauta: a rota GET /api/pauta/semana. */
export interface SemanaDaPauta {
  /** a segunda-feira (AAAA-MM-DD) */
  inicio: string;
  /** de segunda a domingo */
  dias: string[];
  /** na ordem do turno de costume; '' (sem editor) no fim, quando há */
  editores: string[];
  linhas: LinhaDaPauta[];
  /** a hora da última alteração da pauta na semana (ISO), ou null */
  alteradoEm: string | null;
}

/** O que a rota da pauta devolve além do período (#99): o filtro, quem a pessoa é, o resumo e de onde veio a pauta. */
export interface LeituraDaPauta {
  /** o filtro aplicado (null: todas as linhas) */
  filtro: FiltroDaPauta | null;
  /** o editor ligado ao e-mail da pessoa e o designer dela (null: sem ligação); dizem que filtros ela tem */
  voce: { editor: string | null; designer: string | null };
  /** só para administradores: da pauta inteira do período, sem o filtro */
  resumo?: ResumoDaPauta;
  /** 'copia': o Postgres do Teable não respondeu, e a pauta saiu da última cópia local, tirada em `copiaEm`; 'promeiro':
      sem o Teable conectado (#424), só a do PROMeiro */
  origem: 'banco' | 'copia' | 'promeiro';
  copiaEm: string | null;
  /** quem está fora em cada dia (#128): o motivo e a observação só para a coordenação e os administradores; também quem
      a planilha diz que está fora, sem o motivo */
  fora?: ForaNaPauta[];
  /** a ilha, o turno e quem divide a ilha de cada editor em cada dia (escalaNaPauta), da planilha ou da escala publicada */
  escala?: EscalaNaPauta[];
  /** a escala do design em cada dia: quem trabalha, em que turno, e quem está ausente */
  design?: DesignNaPauta[];
  /** os turnos da edição da Configuração (#392): sem escala, o editor vai para o turno que começa quando ele começa */
  turnos?: TurnoDaEscala[];
  /** #402: as pessoas com o e-mail do cadastro (a cor da bolinha, a mesma do card aberto) */
  pessoas?: { nome: string; email: string; papel: string }[];
}

const DIA_ISO = /^\d{4}-\d{2}-\d{2}$/;
/** São Paulo não tem horário de verão desde 2019: a semana começa às 00:00 de -03:00. */
const DESLOCAMENTO = '-03:00';

const somarDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export { diaEmSaoPaulo, horaEmSaoPaulo };
/** O dia (AAAA-MM-DD) e a hora ("18:40") de um instante (ISO), em São Paulo. */
export const diaEHoraEmSaoPaulo = (iso: string) => ({ dia: diaEmSaoPaulo(Date.parse(iso)), hora: horaEmSaoPaulo(new Date(iso)) });

/** O dia (AAAA-MM-DD) pedido; um dia que não é data vale hoje. */
export function diaOuHoje(dia: string, hoje = diaEmSaoPaulo()): string {
  const d = DIA_ISO.test(dia) ? new Date(`${dia}T12:00:00Z`) : null;
  // "2026-02-30" não é data (o Date passaria para março)
  return d && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dia ? dia : hoje;
}

/** A segunda-feira da semana de um dia (AAAA-MM-DD); um dia que não é data vale hoje. */
export function segundaDaSemana(dia: string, hoje = diaEmSaoPaulo()): string {
  const iso = DIA_ISO.test(dia) && !Number.isNaN(Date.parse(`${dia}T12:00:00Z`)) ? dia : hoje;
  const semana = new Date(`${iso}T12:00:00Z`).getUTCDay(); // 0 domingo
  return somarDias(iso, -((semana + 6) % 7));
}

/** Os sete dias da semana, de segunda a domingo. */
export const diasDaSemana = (segunda: string) => Array.from({ length: 7 }, (_, i) => somarDias(segunda, i));
export const semanaVizinha = (segunda: string, n: number) => somarDias(segunda, 7 * n);

/** Os sete dias das escalas a partir de `inicio` (hoje ao abrir, como a Sua semana do designer): cruzam duas semanas
    de segunda a domingo, salvo quando `inicio` é uma segunda. */
export const diasDaEscalaDesde = (inicio: string) => diasDaSemana(inicio);
/** As segundas-feiras das semanas que os dias tocam, em ordem: o que ler para mostrá-los. */
export const segundasDosDias = (dias: readonly string[]) => [...new Set(dias.map((d) => segundaDaSemana(d, d)))];

/** O período de alguns dias para a consulta: [00:00 do primeiro, 00:00 do dia depois do último), em São Paulo, como ISO. */
export const periodoDosDias = (primeiro: string, n: number): [string, string] => [new Date(`${primeiro}T00:00:00${DESLOCAMENTO}`).toISOString(), new Date(`${somarDias(primeiro, n)}T00:00:00${DESLOCAMENTO}`).toISOString()];
/** O período da semana para a consulta: [00:00 de segunda, 00:00 da segunda seguinte), em São Paulo, como ISO. */
export const periodoDaSemana = (segunda: string) => periodoDosDias(segunda, 7);
export const diaVizinho = (dia: string, n: number) => somarDias(dia, n);

/**
 * Claquete é a linha com a forma de claquete: o nome da atração e, depois dele, a data ("Terra 24/11-2",
 * "Fut(Copabr)6/12"), pela mesma leitura da data das claquetes do roteiro. Com a caixinha de anotação marcada, é
 * um aviso para o editor. Do resto, a instrução para o editor é info (#172, ehInfo); o trabalho (COMUNICAÇÃO,
 * CALHAUS, uma peça sem data) é tarefa. É a leitura do texto só: a "tarefa" que é o nome de uma claquete que veio de
 * um roteiro (sem data no nome) só vira claquete no cruzamento com a Produção (#515, aClaqueteDoRoteiro).
 */
export function tipoDaLinha(texto: string, anotacao: unknown): TipoDaLinha {
  if (anotacao === true || anotacao === 'true' || anotacao === 1) return 'aviso';
  const data = lerDataDaClaquete(texto);
  if (data && /\p{L}/u.test(texto.slice(0, data.inicio))) return 'claquete';
  return ehInfo(texto) ? 'info' : 'tarefa';
}

/** Os verbos conjugados que abrem uma instrução ("ENTRA SÁBADO", "VIRA B", "REDUZ DA ..."); o infinitivo (-AR, -ER,
    -IR) vale por si. */
const VERBOS = new Set(['VAI', 'VAO', 'VEM', 'VEEM', 'ENTRA', 'ENTRAM', 'VIRA', 'VIRAM', 'DEVE', 'DEVEM', 'DEVEMOS', 'VAMOS', 'PRECISA', 'TRANSFORMA', 'REDUZ', 'TROCA', 'FICA', 'SAI', 'TIRA', 'USA', 'PEGA', 'CONTINUA', 'FAZ', 'MUDA', 'MANDA', 'ACOMPANHA', 'TEM']);
/** O que vem logo depois do sujeito numa instrução ("REDATOR VAI ACOMPANHAR", "PROMO VAI INDICAR"). */
const DEPOIS_DO_SUJEITO = new Set(['VAI', 'VAO', 'VEM', 'DEVE', 'DEVEM', 'PRECISA', 'VAMOS']);
/** O que abre um recado sem verbo ("INFORMAÇÕES COM ...", "OBS: ..."). */
const RECADOS = new Set(['INFO', 'INFORMACAO', 'INFORMACOES', 'OBS', 'OBSERVACAO', 'ATENCAO']);

/**
 * A linha (que não é claquete) é uma instrução para o editor, e não trabalho (#172): começa por um verbo (no infinitivo,
 * "TRANSFORMAR DA A B", ou conjugado, "ENTRA SÁBADO"), tem "vai", "vem" ou "deve" logo depois do sujeito ("REDATOR
 * VAI ACOMPANHAR"), ou começa por uma palavra que continua a frase de cima ("DA ANA PRADO") ou de recado. O resto
 * (COMUNICAÇÃO, PROJETO CALHAUS, LANÇAMENTO ..., uma peça sem data) é tarefa.
 */
export function ehInfo(texto: string): boolean {
  const [primeira = '', segunda = ''] = nomeComparavel(texto).split(' ');
  if (!/^\p{L}+$/u.test(primeira)) return false;
  return (primeira.length >= 3 && /(AR|ER|IR)$/.test(primeira)) || VERBOS.has(primeira) || DEPOIS_DO_SUJEITO.has(segunda) || PARADAS.has(primeira) || RECADOS.has(primeira);
}

/**
 * As claquetes e as tarefas de uma posição (um editor num dia), na ordem da pauta, com as infos (#172) separadas: a info
 * vai com a claquete de antes (o aviso marcado no meio não conta); sem claquete antes (no começo, ou depois de uma
 * tarefa), fica na posição. A frase partida em duas linhas volta a ser uma (continua, a regra do colar da planilha): a
 * linha que continua a info de cima entra nela, mesmo que sozinha parecesse tarefa ("... SEGUNDO A" e "PREMIAÇÃO").
 */
export function separarAsInfos(ls: readonly LinhaDaPauta[]): { itens: LinhaDaPauta[]; infos: string[] } {
  const itens: LinhaDaPauta[] = [];
  const infos: string[] = [];
  let ultima: string[] | null = null; // a lista em que a última info entrou
  let dono: LinhaDaPauta | null = null; // a claquete que leva as infos que vierem
  for (const l of ls) {
    if (l.tipo === 'aviso') continue;
    const anterior = ultima?.at(-1);
    if (ultima && anterior !== undefined && l.tipo !== 'claquete' && continua(anterior, l.texto, false)) {
      ultima[ultima.length - 1] = `${anterior} ${l.texto}`;
      continue;
    }
    if (l.tipo === 'info') {
      ultima = dono && !l.naPosicao ? (dono.infos ??= []) : infos;
      ultima.push(l.texto);
      continue;
    }
    ultima = null;
    const item: LinhaDaPauta = l.tipo === 'claquete' ? { ...l, infos: [] } : l;
    dono = l.tipo === 'claquete' ? item : null;
    itens.push(item);
  }
  return { itens, infos };
}

/** A info como o Montar a pauta grava (#199): a que o PROMeiro não leria como info (e iria como tarefa, que fica fora
    da Pauta) ganha "OBS:" na frente; os espaços repetidos saem. */
export function infoNoPadrao(texto: string): string {
  const t = texto.trim().replace(/\s+/g, ' ');
  return !t || ehInfo(t) ? t : `OBS: ${t}`;
}

/** O nome do editor, do link do Teable ({ title }, a lista deles ou o texto, também em JSON). */
export function nomeDoEditor(v: unknown): string {
  if (typeof v === 'string') {
    const t = v.trim();
    if (/^[[{]/.test(t)) {
      try {
        return nomeDoEditor(JSON.parse(t));
      } catch {
        return t;
      }
    }
    return t;
  }
  if (Array.isArray(v)) return nomeDoEditor(v[0]);
  if (v && typeof v === 'object' && 'title' in v) return nomeDoEditor((v as { title: unknown }).title);
  return '';
}

const instante = (v: unknown): Date | null => {
  if (v === null || v === undefined || v === '') return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
};

/** O dia da pauta do campo data: o dia só ("2026-11-24") ou o instante, lido em São Paulo. */
function diaDoCampo(v: unknown): string {
  if (typeof v === 'string' && DIA_ISO.test(v.trim())) return v.trim();
  const d = instante(v);
  return d ? diaEmSaoPaulo(d) : '';
}

/** Uma linha como vem do Postgres do Teable. */
export interface LinhaBruta {
  id?: unknown;
  claquete?: unknown;
  editor?: unknown;
  data?: unknown;
  expediente_inicio?: unknown;
  expediente_fim?: unknown;
  anotacao?: unknown;
}

/** A linha bruta como a Semana mostra; null quando não tem dia (nem a data nem o início do expediente). */
export function linhaDaPauta(b: LinhaBruta): LinhaDaPauta | null {
  const inicio = instante(b.expediente_inicio);
  const fim = instante(b.expediente_fim);
  // o dia é o da data; sem ela, o do início do expediente (o turno conta no dia em que começou)
  const dia = diaDoCampo(b.data) || (inicio ? diaEmSaoPaulo(inicio) : '');
  if (!dia) return null;
  const texto = String(b.claquete ?? '').trim();
  const tipo = tipoDaLinha(texto, b.anotacao);
  // a claquete mostra qualquer código (o desconhecido, cru); a tarefa sem data ("ESPECIAL (MES)"), só o conhecido; o
  // aviso é um recado, não tem versão
  // #448: o parêntese que não parece código é complemento, parte do nome ("Gala 6/12 (Making Maes)")
  const lidas = tipo === 'aviso' || tipo === 'info' ? null : lerOCodigoNoFim(texto, dia);
  const { versoes, semVersao } = lidas && (tipo === 'claquete' || lidas.versoes.every((v) => v.conhecida)) ? lidas : { versoes: [], semVersao: texto };
  return {
    id: String(b.id ?? ''),
    dia,
    editor: nomeDoEditor(b.editor),
    tipo,
    texto,
    turno: inicio ? { inicio: horaEmSaoPaulo(inicio), fim: fim ? horaEmSaoPaulo(fim) : '' } : null,
    versoes,
    semVersao,
  };
}

/* ---------- as versões da chamada (#95) ---------- */

/** Uma versão da chamada: o código dela, como está escrito na claquete, e o que ele quer dizer (a tela mostra só o
    código no padrão, codigoDasVersoes; o rótulo vai na dica). */
export interface Versao {
  /** a letra ("A", "p") ou o código inteiro ("DIA", "MÊS", "MNT"), na grafia da claquete */
  codigo: string;
  /** "amanhã", "hoje", "nesta sex", "próxima sex", "dia 28", "em janeiro", "manutenção da grade"; o desconhecido, cru */
  rotulo: string;
  /** false: um código que o PROMeiro não conhece, que aparece cru */
  conhecida: boolean;
  /** só nas versões lidas do roteiro (#120): veio só do dia da semana, sem "nesta" nem "próxima"; a tela pede conferir */
  aConferir?: true;
}

/** Os dias da semana curtos (domingo é 0) e os meses por extenso, nas etiquetas das versões (também as do roteiro, #120). */
export const SEMANA_CURTA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
/** O dia em que a claquete vai ao ar (AAAA-MM-DD), pela data escrita nela, no ano mais perto do dia da linha (o mock-up:
    "vai ao ar sáb 5/12" na ficha); null quando a claquete não tem data. */
export function diaQueVaiAoAr(claquete: string, diaDaLinha: string): string | null {
  if (!lerDataDaClaquete(claquete)) return null;
  return dataDaVersao(claquete, diaDaLinha)?.toISOString().slice(0, 10) ?? null;
}

/** A ordem de exibição das versões (#280): M D P N A H, do mais longe ao mais perto. A única ordem do PROMeiro: a leitura,
    o padrão (o sufixo, a correção de grafia, o código à mão), a comparação e a dica saem nela, qualquer que seja a
    ordem escrita. A letra do padrão: DIA é D, MES e MÊS são M, MANUT é MNT (#442). */
export { ORDEM_DAS_VERSOES, letraDoPadrao };
/** As versões na ordem de exibição (estável); o MNT e o código desconhecido ficam como estão. */
export function versoesNaOrdem<V extends { codigo: string }>(versoes: readonly V[]): V[] {
  const posicao = (v: V) => (ORDEM_DAS_VERSOES as readonly string[]).indexOf(letraDoPadrao(v.codigo));
  if (versoes.some((v) => posicao(v) < 0)) return [...versoes];
  return [...versoes].sort((a, b) => posicao(a) - posicao(b));
}

/**
 * A data da versão: a escrita na claquete (dia e mês), no ano que a deixa mais perto do dia da linha (a claquete de
 * janeiro numa pauta de dezembro é do ano seguinte); sem ela, o dia da linha. null quando nenhum dos dois é data.
 */
export function dataDaVersao(claquete: string, diaDaLinha: string): Date | null {
  const linha = DIA_ISO.test(diaDaLinha) ? new Date(`${diaDaLinha}T12:00:00Z`) : null;
  const daLinha = linha && !Number.isNaN(linha.getTime()) ? linha : null;
  const lida = lerDataDaClaquete(claquete);
  if (!lida) return daLinha;
  const ano = daLinha?.getUTCFullYear() ?? new Date().getUTCFullYear();
  const perto = (d: Date) => Math.abs(d.getTime() - (daLinha ?? d).getTime());
  return (
    [ano - 1, ano, ano + 1]
      .map((a) => new Date(Date.UTC(a, lida.mes - 1, lida.dia, 12)))
      // 29/2 fora do ano bissexto não é data
      .filter((d) => d.getUTCDate() === lida.dia)
      .sort((a, b) => perto(a) - perto(b))[0] ?? daLinha
  );
}

/** A etiqueta de um código no padrão: o significado do universo (#442); nas letras N, P, D e M com o de fábrica, a
    etiqueta sai da data ("nesta sex", "dia 28", "em janeiro"). */
function rotuloDaVersao(codigo: string, data: Date | null, universo: readonly CodigoDeVersao[]): string {
  const { significado, doDia } = significadoDe(codigo, universo);
  if (!doDia) return significado || codigo;
  const semana = data ? SEMANA_CURTA[data.getUTCDay()] : '…';
  // sábado e domingo: "neste", "próximo"
  const masculino = data ? data.getUTCDay() % 6 === 0 : false;
  if (codigo === 'N') return `${masculino ? 'neste' : 'nesta'} ${semana}`;
  if (codigo === 'P') return `${masculino ? 'próximo' : 'próxima'} ${semana}`;
  if (codigo === 'M') return `em ${data ? MESES[data.getUTCMonth()] : '…'}`;
  return `dia ${data ? data.getUTCDate() : '…'}`;
}

/**
 * As versões da chamada no fim da claquete, na ordem de exibição (ORDEM_DAS_VERSOES, #280: "(HA)" lê A e H), e a
 * claquete sem o código.
 * - O código vem entre parênteses no fim ("(AH)", "( AH )"); depois da data, também sem parênteses ("4/12 NAH"), mas
 *   aí só um código conhecido (a praça e a versão da arte no fim, "SP", "B", não são código), e nunca a letra da
 *   chamada ("25/10 D" é a quarta, como "B" e "C"; o "dia 25" vem como "(D)" ou "DIA").
 * - Cada letra é uma versão: A amanhã, H hoje, N nesta <dia da semana>, P próxima <dia da semana>, D dia X, M em <mês>
 *   (#114). DIA (= D), MES/MÊS (= M) e MNT (manutenção da grade) são inteiros. Em qualquer caixa, com ou sem acento.
 * - O dia da semana, o número e o mês saem da data escrita na claquete; sem ela, do dia da linha da pauta.
 * - Um código entre parênteses que não é nada disso aparece cru (conhecida: false).
 * - O ano entre parênteses ("VEM AI (2027)": quatro dígitos, 19xx ou 20xx) não é código (#217): nenhuma versão.
 */
/** Um ano plausível (19xx ou 20xx): entre parênteses no fim, é o ano da atração, não o código das versões. */
const ANO = /^(?:19|20)\d{2}$/;

export function lerVersoes(claquete: string, diaDaLinha: string, universo: readonly CodigoDeVersao[] = codigosRegistrados()): { versoes: Versao[]; semVersao: string } {
  const texto = claquete.trim();
  const data = lerDataDaClaquete(texto);
  const depoisDaData = (i: number) => !data || i >= data.fim;
  const entreParenteses = /\(\s*([^()]*?)\s*\)$/u.exec(texto);
  const solto = /(?<=\s)(\p{L}+)$/u.exec(texto);
  let achado: RegExpExecArray | null = null;
  if (entreParenteses) {
    if (entreParenteses[1] && !ANO.test(entreParenteses[1]) && depoisDaData(entreParenteses.index)) achado = entreParenteses;
  } else if (solto && data && depoisDaData(solto.index) && !terminaNaLetraDaChamada(texto) && ehCodigoDeVersao(solto[1], universo)) achado = solto;
  if (!achado) return { versoes: [], semVersao: texto };
  const bruto = achado[1];
  const semVersao = texto.slice(0, achado.index).trimEnd();
  const lido = lerCodigoDeVersao(bruto, universo);
  if (!lido) return { versoes: [{ codigo: bruto, rotulo: bruto, conhecida: false }], semVersao };
  const quando = dataDaVersao(texto, diaDaLinha);
  // o código inteiro (MNT, PRO, DIA) fica na grafia da claquete; as letras, cada uma como está escrita
  if (lido.codigos.length === 1 && semAcento(bruto).length > 1) return { versoes: [{ codigo: bruto, rotulo: rotuloDaVersao(lido.codigos[0], quando, universo), conhecida: true }], semVersao };
  return { versoes: versoesNaOrdem([...bruto].map((letra) => ({ codigo: letra, rotulo: rotuloDaVersao(semAcento(letra), quando, universo), conhecida: true }))), semVersao };
}

/**
 * A leitura das versões que valem como versão (#439): só o código que está no universo dos códigos de versão (#442,
 * a Configuração; de fábrica, M D P N A H, MNT e PRO, com as grafias DIA, MÊS e MANUT). O que está entre parênteses e
 * não está nele ("Fant(Making Maes)", "(INST)") é nome: fica no nome, e não há versão. A leitura crua (`lerVersoes`)
 * fica para quem separa o complemento do código que parece código (`lerOCodigoNoFim`, #448).
 */
export function lerVersoesConhecidas(claquete: string, diaDaLinha: string, universo: readonly CodigoDeVersao[] = codigosRegistrados()): { versoes: Versao[]; semVersao: string } {
  const lida = lerVersoes(claquete, diaDaLinha, universo);
  return soConhecidas(lida.versoes).length ? lida : { versoes: [], semVersao: claquete.trim() };
}

/** As versões, só se todas são conhecidas (#439): um código que o PROMeiro não conhece não é versão, é do título. */
export const soConhecidas = (versoes: readonly Versao[]): Versao[] => (versoes.length && versoes.every((v) => v.conhecida) ? [...versoes] : []);

/**
 * O código das versões como o PROMeiro mostra: o do padrão, uma letra maiúscula por versão, na ordem de exibição
 * (ORDEM_DAS_VERSOES, #280), entre parênteses ("(HA)" sai "(AH)", "(NAHP)" sai "(PNAH)"); DIA vira D, MES e MÊS viram
 * M, MNT fica inteiro. O código desconhecido aparece cru, entre parênteses. '' sem versão.
 */
export function codigoDasVersoes(versoes: readonly Versao[]): string {
  if (!versoes.length) return '';
  if (versoes.some((v) => !v.conhecida)) return `(${versoes.map((v) => v.codigo).join('')})`;
  return `(${versoesNaOrdem(versoes).map((v) => letraDoPadrao(v.codigo)).join('')})`;
}

/** O nome que a tela mostra, sem o código de versão no fim (a mesma leitura da Pauta, lerVersoes): o código volta,
    uma vez só e no padrão, como o sufixo das versões (#152), se a pessoa liga. Só para mostrar: a claquete guardada, a chave e o que vai ao Trello e ao Teable não
    mudam. Sem código, o nome como está. */
export const nomeSemAsVersoes = (nome: string): string => lerVersoes(nome, '').semVersao;

/** O que o código quer dizer, para a dica ao passar o mouse, na ordem de exibição (#280): "amanhã e hoje", "nesta sex,
    amanhã e hoje". */
export function leituraDasVersoes(versoes: readonly Versao[]): string {
  const rotulos = versoesNaOrdem(versoes).map((v) => (v.conhecida ? `${v.rotulo}${v.aConferir ? '?' : ''}` : `${v.codigo}, que o PROMeiro não conhece`));
  return rotulos.length > 1 ? `${rotulos.slice(0, -1).join(', ')} e ${rotulos[rotulos.length - 1]}` : (rotulos[0] ?? '');
}

/** Os minutos do início do turno, num dia que começa às 6h (a madrugada vem depois da noite). */
const minutosNoDia = (hora: string) => {
  const [h, m] = hora.split(':').map(Number);
  return ((h + 18) % 24) * 60 + m;
};
const chaveDoTurno = (t: Turno) => `${t.inicio}-${t.fim}`;

/** O turno que mais se repete; no empate, o que começa mais cedo (num dia que começa às 6h). */
function turnoQueMaisSeRepete(turnos: Iterable<Turno>): Turno | null {
  const conta = new Map<string, { t: Turno; n: number }>();
  for (const t of turnos) conta.set(chaveDoTurno(t), { t, n: (conta.get(chaveDoTurno(t))?.n ?? 0) + 1 });
  return [...conta.values()].sort((a, b) => b.n - a.n || minutosNoDia(a.t.inicio) - minutosNoDia(b.t.inicio))[0]?.t ?? null;
}

/**
 * Os editores da semana na ordem do turno de costume (o turno que mais se repete nos dias dele; no empate, o que
 * começa mais cedo), de manhã à madrugada; depois, pelo nome. Quem não tem turno vem depois; sem editor (''), no fim.
 */
export function ordemDosEditores(linhas: readonly LinhaDaPauta[]): string[] {
  const turnos = new Map<string, Map<string, Turno>>(); // editor → dia → turno
  for (const l of linhas) {
    if (!turnos.has(l.editor)) turnos.set(l.editor, new Map());
    if (l.turno && !turnos.get(l.editor)!.has(l.dia)) turnos.get(l.editor)!.set(l.dia, l.turno);
  }
  const nomes = [...turnos.keys()].filter((e) => e !== '');
  const costume = new Map(nomes.map((e) => [e, turnoQueMaisSeRepete(turnos.get(e)!.values())]));
  nomes.sort((a, b) => {
    const ta = costume.get(a);
    const tb = costume.get(b);
    if (!ta || !tb) return ta ? -1 : tb ? 1 : a.localeCompare(b, 'pt-BR');
    return minutosNoDia(ta.inicio) - minutosNoDia(tb.inicio) || minutosNoDia(ta.fim || ta.inicio) - minutosNoDia(tb.fim || tb.inicio) || a.localeCompare(b, 'pt-BR');
  });
  return turnos.has('') ? [...nomes, ''] : nomes;
}

/** Uma célula da Semana editor × dia: o turno e as linhas daquele editor naquele dia. */
export interface CelulaDaSemana {
  dia: string;
  /** o turno que mais aparece nas linhas da célula */
  turno: Turno | null;
  /** o turno da célula não é o da semana (troca de turno, plantão, #227): só então a célula mostra o horário */
  diferente: boolean;
  /** as claquetes e as tarefas, na ordem da pauta (a claquete com as infos dela, #172) */
  itens: LinhaDaPauta[];
  /** as infos sem claquete antes (#172): ficam na posição */
  infos: string[];
  avisos: LinhaDaPauta[];
}

/** Uma fileira da Semana: o editor, o turno da semana dele (na coluna do editor, #227) e uma célula por dia. */
export interface FileiraDaSemana {
  editor: string;
  /** o turno que mais se repete nos dias da semana (um por dia; no empate, o que começa mais cedo); null sem turno ou
      sem editor (o que sobrou não tem turno) */
  turno: Turno | null;
  celulas: CelulaDaSemana[];
}

/** A grade editor × dia: uma fileira por editor (na ordem da semana), com o turno da semana, e uma célula por dia, que
    marca o turno diferente do da semana. */
export function gradeDaSemana(s: Pick<SemanaDaPauta, 'dias' | 'editores' | 'linhas'>): FileiraDaSemana[] {
  return s.editores.map((editor) => {
    const celulas = s.dias.map((dia) => {
      const doDia = s.linhas.filter((l) => l.editor === editor && l.dia === dia);
      const turno = turnoQueMaisSeRepete(doDia.flatMap((l) => (l.turno ? [l.turno] : [])));
      return { dia, turno, diferente: false, ...separarAsInfos(doDia), avisos: doDia.filter((l) => l.tipo === 'aviso') };
    });
    const turno = editor ? turnoQueMaisSeRepete(celulas.flatMap((c) => (c.turno ? [c.turno] : []))) : null;
    for (const c of celulas) c.diferente = !!turno && !!c.turno && chaveDoTurno(c.turno) !== chaveDoTurno(turno);
    return { editor, turno, celulas };
  });
}

/* ---------- o Dia (#97): cada editor numa coluna ---------- */

/** O Dia da pauta: a rota GET /api/pauta/dia. */
export interface DiaDaPauta {
  /** o dia (AAAA-MM-DD) */
  dia: string;
  /** na ordem de início do turno daquele dia; '' (sem editor) no fim, quando há */
  editores: string[];
  linhas: LinhaDaPauta[];
  /** a hora da última alteração da pauta no dia (ISO), ou null */
  alteradoEm: string | null;
}

/** Uma coluna do Dia: o editor, o turno dele naquele dia, as claquetes e tarefas e, à parte, os avisos. */
export interface ColunaDoDia {
  editor: string;
  turno: Turno | null;
  itens: LinhaDaPauta[];
  /** as infos sem claquete antes (#172): ficam na posição */
  infos: string[];
  avisos: LinhaDaPauta[];
}

/** Quantos minutos depois das 6h da régua do Dia (das 6h às 6h) fica uma hora ("05:00" vem no fim, às 23h da régua). */
export const naRegua = (hora: string) => minutosNoDia(hora);
/** O fim do turno na régua: o que passa das 6h do dia seguinte (ou não tem fim) para no fim da régua. */
export const fimNaRegua = (t: Turno) => {
  const fim = t.fim ? minutosNoDia(t.fim) : 24 * 60;
  return fim > minutosNoDia(t.inicio) ? fim : 24 * 60;
};

/**
 * As colunas do Dia: uma por editor, na ordem de início do turno daquele dia (o dia começa às 6h, a madrugada vem
 * depois da noite); no empate, quem sai antes, depois pelo nome. Quem não tem turno vem depois; sem editor (''), no fim.
 */
export function colunasDoDia(linhas: readonly LinhaDaPauta[]): ColunaDoDia[] {
  const doEditor = new Map<string, LinhaDaPauta[]>();
  for (const l of linhas) doEditor.set(l.editor, [...(doEditor.get(l.editor) ?? []), l]);
  const colunas = [...doEditor].map(([editor, ls]) => ({
    editor,
    turno: turnoQueMaisSeRepete(ls.flatMap((l) => (l.turno ? [l.turno] : []))),
    ...separarAsInfos(ls),
    avisos: ls.filter((l) => l.tipo === 'aviso'),
  }));
  return colunas.sort((a, b) => {
    if (!a.editor || !b.editor) return a.editor ? -1 : b.editor ? 1 : 0;
    if (!a.turno || !b.turno) return a.turno ? -1 : b.turno ? 1 : a.editor.localeCompare(b.editor, 'pt-BR');
    return naRegua(a.turno.inicio) - naRegua(b.turno.inicio) || fimNaRegua(a.turno) - fimNaRegua(b.turno) || a.editor.localeCompare(b.editor, 'pt-BR');
  });
}

/** Quantos minutos da régua do Dia (das 6h às 6h do dia seguinte, em São Paulo) já passaram; null fora dela. */
export function agoraNaRegua(dia: string, agora: Date | number = Date.now()): number | null {
  const seis = Date.parse(`${dia}T06:00:00${DESLOCAMENTO}`);
  const minutos = (new Date(agora).getTime() - seis) / 60_000;
  return Number.isNaN(minutos) || minutos < 0 || minutos >= 24 * 60 ? null : minutos;
}

/** O dia da pauta de agora: o da régua que está correndo (antes das 6h, a madrugada ainda é do dia anterior). */
export const diaDaPautaAgora = (agora: Date | number = Date.now()) => diaEmSaoPaulo(new Date(agora).getTime() - 6 * 3_600_000);

/** O turno está no ar agora (na régua do dia: das 6h às 6h). */
export function noArAgora(dia: string, turno: Turno | null, agora: Date | number = Date.now()): boolean {
  const m = agoraNaRegua(dia, agora);
  return !!turno && m !== null && m >= naRegua(turno.inicio) && m < fimNaRegua(turno);
}

/** A fileira da Semana está no ar agora (#287): o editor está no turno do dia da pauta de agora (o anel no retrato,
    como no Dia). O que sobrou não tem turno. */
export function fileiraNoAr(f: Pick<FileiraDaSemana, 'editor' | 'celulas'>, agora: Date | number = Date.now()): boolean {
  const dia = diaDaPautaAgora(agora);
  const celula = f.celulas.find((c) => c.dia === dia);
  return !!f.editor && !!celula && noArAgora(dia, celula.turno, agora);
}

/* ---------- o cruzamento com a produção da arte (#96) ---------- */

/** Até quantos dias antes do dia da pauta a Produção ainda é desta claquete (a mesma chave volta no ano seguinte), e
    quantos depois (a arte que entrou depois da edição marcada). */
const ANTES = 90;
const DEPOIS = 14;
const DIA_MS = 86_400_000;

/** A Produção entrou perto do dia (de ANTES dias antes a DEPOIS dias depois); sem a data de entrada, vale. */
export const pertoDoDia = (dia: string) => (p: Pick<ProducaoNaPauta, 'entradaEm'>) => {
  const entrada = p.entradaEm ? Date.parse(p.entradaEm) : NaN;
  if (Number.isNaN(entrada)) return true;
  const doDia = Date.parse(`${dia}T12:00:00Z`);
  return entrada >= doDia - ANTES * DIA_MS && entrada <= doDia + DEPOIS * DIA_MS;
};

/* ---------- cada card na própria linha: a praça da claquete ---------- */

/** A linha cruzada está com o card de outra praça ("Feira 28/12" com o card de SP)? Ela só fica com ele se nenhuma
    linha do dia for a dele. */
export function comOCardDeOutraPraca(l: LinhaDaPauta, pracas: readonly Praca[] = pracasRegistradas()): boolean {
  const p = l.producoes?.[0];
  return !!p && pracaDoCard(p, pracas) !== (pracaNaLinha(lerVersoesConhecidas(l.texto, l.dia).semVersao, pracas) ?? pracaPadrao(pracas).sigla);
}

/** Os dias em que a pauta pode ter uma linha com este card (`pertoDoDia`): [o primeiro, o último]; null sem a entrada. */
export function diasDoCard({ entradaEm }: Pick<ProducaoNaPauta, 'entradaEm'>): [string, string] | null {
  const entrada = entradaEm ? Date.parse(entradaEm) : NaN;
  if (Number.isNaN(entrada)) return null;
  const dia = new Date(entrada).toISOString().slice(0, 10);
  return [somarDias(dia, -DEPOIS - 1), somarDias(dia, ANTES + 1)];
}

/** A chave da claquete com a praça dela: a da praça padrão não leva nada. */
const comPracaNaChave = (chave: string, praca: string, pracas: readonly Praca[]) => (praca === pracaPadrao(pracas).sigla ? chave : `${chave} ${praca}`);

/** A praça do card: a que o nome dele escreve ou, sem ela, a dele; sem nenhuma, a padrão. */
export function pracaDoCard(p: Pick<ProducaoNaPauta, 'claquete' | 'praca'>, pracas: readonly Praca[] = pracasRegistradas()): string {
  const { semVersao } = lerVersoesConhecidas(p.claquete, '');
  return pracaNaLinha(semVersao, pracas) ?? (pracasDoTrello(pracas).some((x) => x.sigla === p.praca) ? p.praca : pracaPadrao(pracas).sigla);
}

/** O nome do card com a palavra que a regra da praça dele põe no começo ("RIO "); nas outras praças, como está. */
function nomeDoCard(p: Pick<ProducaoNaPauta, 'claquete' | 'praca'>, pracas: readonly Praca[]): string {
  const praca = pracas.find((x) => x.sigla === p.praca);
  return praca?.regra?.onde === 'comeco' ? claqueteComPraca(p.claquete, pracaDoCard(p, pracas), pracas) : p.claquete;
}

/** O nome sem o código solto que repete o do fim: "Feira 28/12 AH (AH)" diz o código duas vezes. */
function semOCodigoRepetido(semVersao: string, versoes: readonly Versao[]): string {
  const solto = versoes.length ? lerVersoesConhecidas(semVersao, '') : null;
  return solto && codigoDasVersoes(solto.versoes) === codigoDasVersoes(versoes) ? solto.semVersao : semVersao;
}

/** A claquete como a Pauta a escreve, com a praça antes do código das versões: "Feira 28/12 SP (AH)". A da praça padrão, e
    a que já diz a praça, ficam como estão. */
export function claqueteComPraca(claquete: string, praca: string, pracas: readonly Praca[] = pracasRegistradas()): string {
  const { versoes, semVersao } = lerVersoesConhecidas(claquete, '');
  const base = semOCodigoRepetido(semOATracejado(semVersao), versoes);
  const nome = comAPraca(base, praca, pracas);
  if (nome === base) return claquete;
  return versoes.length ? `${nome} ${codigoDasVersoes(versoes)}` : nome;
}

/** A chave sem a praça e sem o "RJ" que sobra antes dela: "FEIRA 28 12 RJ SP" e "FEIRA 28 12 RJ" são a mesma. */
function chaveDaBase(chave: string, semPraca: (chave: string) => string): string {
  const sem = semPraca(chave);
  return sem !== chave && / RJ(?: [A-Z])?(?: V\d{1,3})?$/.test(sem) ? semPraca(sem) : sem;
}

/** O nome e o código, no padrão: o que a gravação da pauta não muda ("28/12 AH" e "28/12 (AH)"), sem a praça. */
const chaveComOCodigo = ({ semVersao, versoes }: Pick<LinhaDaPauta, 'semVersao' | 'versoes'>, semPraca: (chave: string) => string) => `${chaveDaBase(chaveDaClaquete(semVersao), semPraca)} ${codigoDasVersoes(versoes)}`;

/** O código solto no fim do nome da Produção ("Feira 28/12 AH", "… N", "… Manut"), com o nome sem ele: a chave da linha
    em que a pauta a grava ("28/12 (AH)"). '' sem código solto. */
function chaveDeCodigoSolto(claquete: string, semPraca: (chave: string) => string): string {
  const lida = claquete.trimEnd().endsWith(')') ? null : lerVersoesConhecidas(claquete, '');
  return lida?.versoes.length ? chaveComOCodigo(lida, semPraca) : '';
}

/** Uma Produção do cruzamento, com o que se lê do nome dela só quando uma linha a acha, e uma vez só. */
interface CardDoCruzamento {
  p: ProducaoNaPauta;
  praca: () => string;
  /** o nome e o código, no padrão, como a linha os escreve */
  comOCodigo: () => string;
  /** a palavra da praça padrão está no nome dela ("… MG") */
  comAPadrao: () => boolean;
  /** o nome termina em "RJ" */
  comRJ: () => boolean;
}
const umaVez = <T>(ler: () => T) => {
  let lido: { valor: T } | null = null;
  return () => (lido ??= { valor: ler() }).valor;
};

/** As Produções de um cruzamento, pelas chaves em que cada tentativa procura. */
interface ProducoesPelaChave {
  semPraca: (chave: string) => string;
  pracas: readonly Praca[];
  /** só as de código solto no nome ("Feira 28/12 AH"): a chave inteira delas leva o código, e a da linha não */
  deCodigoSolto: Map<string, CardDoCruzamento[]>;
  exatas: Map<string, CardDoCruzamento[]>;
  semAPraca: Map<string, CardDoCruzamento[]>;
}
/* lembradas por lista: o Montar a pauta cruza uma claquete de cada vez com as mesmas Produções, e a chave de cada uma
   custa caro */
const lembradas = new WeakMap<readonly ProducaoNaPauta[], ProducoesPelaChave>();
function producoesPelaChave(producoes: readonly ProducaoNaPauta[], semPraca: (chave: string) => string, pracas: readonly Praca[]): ProducoesPelaChave {
  const ja = lembradas.get(producoes);
  if (ja?.semPraca === semPraca && ja.pracas === pracas) return ja;
  const deCodigoSolto = new Map<string, CardDoCruzamento[]>();
  const exatas = new Map<string, CardDoCruzamento[]>();
  const semAPraca = new Map<string, CardDoCruzamento[]>();
  const juntar = (mapa: Map<string, CardDoCruzamento[]>, chave: string, c: CardDoCruzamento) => chave && mapa.set(chave, [...(mapa.get(chave) ?? []), c]);
  for (const p of producoes) {
    const praca = p.praca;
    const claquete = semOATracejado(p.claquete);
    const c: CardDoCruzamento = {
      p,
      praca: umaVez(() => pracaDoCard({ claquete, praca }, pracas)),
      comOCodigo: umaVez(() => chaveComOCodigo(lerVersoes(claquete, ''), semPraca)),
      comAPadrao: umaVez(() => {
        const { semVersao } = lerVersoesConhecidas(claquete, '');
        return semAPracaPadrao(semVersao, pracas) !== semVersao;
      }),
      comRJ: umaVez(() => terminaEmRJ(lerVersoesConhecidas(claquete, '').semVersao, pracas)),
    };
    // a Produção gravada no padrão (#118) tem "(M)" onde a pauta escreve "(MES)"
    const chave = chaveDaClaqueteNoPadrao(manutPorExtenso(claquete));
    juntar(exatas, chave, c);
    juntar(semAPraca, chaveDaBase(chave, semPraca), c);
    juntar(deCodigoSolto, chaveDeCodigoSolto(claquete, semPraca), c);
    // a do Rio sem o "RIO" no nome: a linha dela o leva na frente
    const comPraca = nomeDoCard({ claquete, praca }, pracas);
    if (comPraca !== claquete) {
      juntar(semAPraca, chaveDaBase(chaveDaClaqueteNoPadrao(manutPorExtenso(comPraca)), semPraca), c);
      juntar(deCodigoSolto, chaveDeCodigoSolto(comPraca, semPraca), c);
    }
  }
  const novas = { semPraca, pracas, deCodigoSolto, exatas, semAPraca };
  lembradas.set(producoes, novas);
  return novas;
}

const viva = (p: ProducaoNaPauta) => p.etapa !== 'arquivada';

/**
 * As claquetes da pauta com a Produção de cada uma, uma só por linha: a claquete com card do G5 e card de SP são duas
 * linhas. A linha que escreve a praça ("… SP") é do card dela, e a linha sem praça (ou com "Rede"), do card da praça
 * padrão; sem o card dessa praça, vale o de outra, o da primeira na ordem das siglas, se nenhuma outra linha do mesmo dia
 * for a dele: no dia, o card nunca fica em duas claquetes, e a que sobra aparece como está escrita, sem card
 * (`cardDeOutra`). Só o próprio dia conta: ler o dia, ler a semana e publicar outro dia dão sempre o mesmo. A chave é a da claquete, com a
 * tolerância da busca do editor pela pauta, nesta ordem: a exata; a sem a versão no fim; a sem a praça. Só as Produções
 * que entraram perto do dia da linha; com duas da mesma praça, a que entrou por último. A pauta grava "28/12 AH" como
 * "28/12 (AH)": a Produção de código solto, com o nome e o código da linha, passa à frente da outra da praça dela, se
 * esta não for a única viva nem tiver o nome igual ao gravado. O nome da linha (`nome` e `semVersao`) segue a regra da praça do card, e o `texto` fica como a pauta o escreve.
 * Depois do cruzamento, a claquete do roteiro (aClaqueteDoRoteiro). O aviso e a info ficam como estão.
 * @param producoes a lista não muda depois do primeiro cruzamento: a mesma, com os mesmos `semPraca` e `pracas`, não é
 *   lida de novo
 * @param semPraca a chave sem a praça escrita no fim (as praças da configuração)
 */
export function cruzarComAProducao(linhas: readonly LinhaDaPauta[], producoes: readonly ProducaoNaPauta[], semPraca: (chave: string) => string, pracas: readonly Praca[] = pracasRegistradas()): LinhaDaPauta[] {
  const { deCodigoSolto, exatas, semAPraca } = producoesPelaChave(producoes, semPraca, pracas);
  const padrao = pracaPadrao(pracas).sigla;
  const aUltima = (lista: CardDoCruzamento[]) => lista.reduce<CardDoCruzamento | undefined>((a, c) => (!a || (c.p.entradaEm ?? '') > (a.p.entradaEm ?? '') ? c : a), undefined);
  /** A Produção da linha: a da praça `praca` ou, sem ela, a da primeira praça que tiver uma. */
  const daPraca = (lista: CardDoCruzamento[], praca: string | null) => {
    if (praca) return aUltima(lista.filter((c) => c.praca() === praca));
    const primeira = lista.map((c) => c.praca()).sort((a, b) => a.localeCompare(b))[0];
    return aUltima(lista.filter((c) => c.praca() === primeira));
  };
  // as linhas com o card de outra praça, e quem quer cada card no dia: a linha da praça dele ('') passa à frente, e entre
  // as de outra praça vale uma claquete só, a de menor chave
  const emprestadas = new Map<LinhaDaPauta, { sem: LinhaDaPauta; chave: string }>();
  const querem = new Map<string, string[]>();
  const cruzar = (l: LinhaDaPauta): LinhaDaPauta => {
    const perto = pertoDoDia(l.dia);
    const escritaNaLinha = semOCodigoRepetido(semOATracejado(l.semVersao), l.versoes);
    const curta = chaveDoArquivo(escritaNaLinha);
    const tentativas = [exatas.get(chaveDoArquivo(l.texto)), exatas.get(curta), semAPraca.get(chaveDaBase(curta, semPraca))].map((cs) => (cs ?? []).filter((c) => perto(c.p)));
    const doCodigo = chaveComOCodigo(l, semPraca);
    const soltas = (deCodigoSolto.get(doCodigo) ?? []).filter((c) => perto(c.p));
    const comRJ = terminaEmRJ(escritaNaLinha, pracas);
    // o card de nome igual ao da linha ganha; o que só é igual sem o "RJ" do fim vale quando não há outro
    const achar = (praca: string | null, soIguais: boolean) => {
      const vale = (cs: CardDoCruzamento[]) => (soIguais ? cs.filter((c) => c.comRJ() === comRJ) : cs);
      let achada: CardDoCruzamento | undefined;
      for (const cs of tentativas) if ((achada = daPraca(vale(cs), praca))) break;
      for (const c of [daPraca(vale(soltas), praca), daPraca(vale(soltas).filter((x) => viva(x.p)), praca)]) if (c && (!achada || (viva(achada.p) === viva(c.p) ? achada.comOCodigo() !== doCodigo : viva(c.p)))) achada = c;
      return achada;
    };
    const escrita = pracaNaLinha(escritaNaLinha, pracas);
    const c = achar(escrita ?? padrao, true) ?? achar(null, true) ?? achar(escrita ?? padrao, false) ?? achar(null, false);
    const praca = escrita ?? c?.praca() ?? padrao;
    const daLinha = escrita ?? padrao;
    const sem = { ...l, chave: comPracaNaChave(chaveDaBase(curta, semPraca), daLinha, pracas), producoes: [] };
    if (!c) return sem;
    // a praça padrão escrita na pauta ("Rede") sai do nome, menos quando o card a tem no nome dele ("… MG")
    const semPadrao = praca === padrao && !c.comAPadrao() ? semAPracaPadrao(escritaNaLinha, pracas) : escritaNaLinha;
    const semVersao = comAPraca(semPadrao, praca, pracas);
    const chave = comPracaNaChave(chaveDaBase(chaveDoArquivo(semVersao), semPraca), praca, pracas);
    const cruzada: LinhaDaPauta = { ...l, chave, producoes: [c.p], ...(semVersao === l.semVersao ? {} : { semVersao, nome: l.versoes.length ? `${semVersao} ${codigoDasVersoes(l.versoes)}` : semVersao }) };
    const emprestada = c.praca() !== daLinha;
    if (emprestada) emprestadas.set(cruzada, { sem, chave: sem.chave });
    const noDia = `${l.dia}|${c.p.id}`;
    querem.set(noDia, [...(querem.get(noDia) ?? []), emprestada ? sem.chave : '']);
    return cruzada;
  };
  return aClaqueteDoRoteiro(
    linhas.map((l) => (l.tipo === 'claquete' ? cruzar(l) : l)),
    cruzar,
  ).map((l) => {
    const emprestada = emprestadas.get(l);
    const card = l.producoes?.[0]?.id;
    return emprestada && card && querem.get(`${l.dia}|${card}`)!.some((chave) => chave < emprestada.chave) ? { ...emprestada.sem, cardDeOutra: card } : l;
  });
}

/**
 * A claquete do roteiro (#515), o passo depois do cruzamento: a "tarefa" que, lida como claquete (as versões da chamada
 * como as de toda claquete), casa com uma Produção ligada a um Roteiro é claquete, com ou sem data no nome. A tarefa do
 * rascunho (`noRascunho`) que não vira claquete sai aqui: do rascunho, a Pauta só mostra claquetes (#424), e a tarefa
 * dele não chega à Pauta (nem à frase partida de soAsQueCasam, nem ao resumoDaPauta). A tarefa publicada fica como está.
 */
function aClaqueteDoRoteiro(linhas: readonly LinhaDaPauta[], cruzar: (l: LinhaDaPauta) => LinhaDaPauta): LinhaDaPauta[] {
  return linhas.flatMap((l) => {
    if (l.tipo !== 'tarefa') return [l];
    const comoClaquete = cruzar({ ...l, tipo: 'claquete', ...lerVersoes(l.texto, l.dia) });
    if (comoClaquete.producoes?.some((p) => p.roteiro)) return [comoClaquete];
    return l.noRascunho ? [] : [l];
  });
}

/* ---------- só as claquetes que casam com uma Produção (#199, ADR 0008) ---------- */

/** A claquete casa com uma Produção: o cruzamento (cruzarComAProducao) achou ao menos uma. */
export const casaComAProducao = (l: Pick<LinhaDaPauta, 'tipo' | 'producoes'>): boolean => l.tipo === 'claquete' && !!l.producoes?.length;

/** A claquete tem lugar na Pauta: casa com uma Produção, ou casaria, se o card não fosse de outra linha do dia. */
export const temLugarNaPauta = (l: Pick<LinhaDaPauta, 'tipo' | 'producoes' | 'cardDeOutra'>): boolean => casaComAProducao(l) || !!l.cardDeOutra;

/** O que ficou de fora da Pauta (#199): a claquete sem Produção ou a tarefa, com as infos que iam com ela. */
export interface DeForaDaPauta {
  id: string;
  dia: string;
  editor: string;
  tipo: 'claquete' | 'tarefa';
  texto: string;
  /** as infos que vinham logo depois da claquete de fora (também ficam fora) */
  infos: string[];
}

/**
 * A Pauta só com as claquetes que casam com uma Produção (#199, ADR 0008), já cruzadas (cruzarComAProducao): ficam a
 * claquete que casa (e a que ficou sem card porque ele é de outra linha do dia), a info e o aviso (o recado do dia é um aviso sem editor); saem a tarefa e a claquete sem Produção,
 * que vão para `deFora`, na ordem. A info é da claquete de antes, na mesma posição (separarAsInfos): a que vinha depois
 * de uma claquete de fora sai com ela; a do começo da posição, ou depois de uma tarefa, fica na posição, como antes. A
 * frase partida (a linha que continua a info de cima, mesmo com cara de tarefa) segue a info de cima. Nada é apagado:
 * é só o que a tela mostra.
 */
export function soAsQueCasam(linhas: readonly LinhaDaPauta[]): { linhas: LinhaDaPauta[]; deFora: DeForaDaPauta[] } {
  const ficam: LinhaDaPauta[] = [];
  const deFora: DeForaDaPauta[] = [];
  // por posição (o editor no dia): a claquete de fora que leva as infos que vierem, e a última info (a frase partida)
  const estado = new Map<string, { dona: DeForaDaPauta | null; depoisDaTarefa: boolean; ultima: { texto: string; fica: boolean; dona: DeForaDaPauta | null } | null }>();
  for (const l of linhas) {
    const chave = `${l.dia}|${l.editor}`;
    const e = estado.get(chave) ?? { dona: null, depoisDaTarefa: false, ultima: null };
    estado.set(chave, e);
    if (l.tipo === 'aviso') {
      ficam.push(l);
      continue;
    }
    const u = e.ultima;
    if (u && l.tipo !== 'claquete' && continua(u.texto, l.texto, false)) {
      u.texto = `${u.texto} ${l.texto}`;
      if (u.fica) ficam.push(l);
      else if (u.dona) u.dona.infos[u.dona.infos.length - 1] = u.texto;
      continue;
    }
    if (l.tipo === 'info') {
      const fica = !e.dona;
      // a tarefa de antes saiu: a info continua na posição, e não vai para a claquete de antes dela
      if (fica) ficam.push(e.depoisDaTarefa ? { ...l, naPosicao: true } : l);
      else e.dona!.infos.push(l.texto);
      e.ultima = { texto: l.texto, fica, dona: e.dona };
      continue;
    }
    e.ultima = null;
    e.depoisDaTarefa = l.tipo === 'tarefa';
    if (temLugarNaPauta(l)) {
      ficam.push(l);
      e.dona = null;
      continue;
    }
    const fora: DeForaDaPauta = { id: l.id, dia: l.dia, editor: l.editor, tipo: l.tipo === 'claquete' ? 'claquete' : 'tarefa', texto: l.texto, infos: [] };
    deFora.push(fora);
    // a info depois da tarefa fica na posição (separarAsInfos); depois da claquete de fora, vai com ela
    e.dona = l.tipo === 'claquete' ? fora : null;
  }
  return { linhas: ficam, deFora };
}

/**
 * A chave de uma claquete escrita no dia, para a mesma não entrar duas vezes: a do card dela, com a praça ("Feira 28/12" e
 * "Feira 28/12 SP" são duas) e sem o código das versões ("28/12 (AH)" e "28/12 (H)" são a mesma). A linha de uma Produção
 * de código solto guarda o código: "28/12 N", que o dia grava "28/12 (N)", e "28/12 Dp" são outras claquetes, e cabem no
 * dia com a "28/12".
 * A linha sem praça que só acha o card de SP tem a chave dele; com `escrita`, a chave é a do que está escrito, com a praça
 * que o texto diz: é a que separa duas linhas do mesmo dia que querem o mesmo card.
 * @param producoes as Produções que o dia cruza
 */
export function chaveNoDia(producoes: readonly ProducaoNaPauta[], dia: string, semPraca: (chave: string) => string, pracas: readonly Praca[] = pracasRegistradas()): (texto: string, escrita?: boolean) => string {
  const guardadas = new Map<string, { doCard: string; escrita: string }>();
  const ler = (texto: string) => {
    const lida = lerVersoesConhecidas(texto, dia);
    const [l] = cruzarComAProducao([{ id: '', texto, dia, editor: '', turno: null, tipo: 'claquete', ...lida }], producoes, semPraca, pracas);
    const p = l.producoes?.[0];
    const padrao = pracaPadrao(pracas).sigla;
    const comCodigo = chaveComOCodigo(l, semPraca);
    const deCodigoSolto = p && viva(p) && chaveDeCodigoSolto(nomeDoCard(p, pracas), semPraca) === comCodigo;
    // "Feira 28/12" e "Feira 28/12 RJ" são duas quando cada uma tem o card dela
    const comRJ = terminaEmRJ(p ? lerVersoesConhecidas(p.claquete, '').semVersao : l.semVersao, pracas) ? ' RJ' : '';
    const chave = (deCodigoSolto ? comCodigo : chaveDaBase(chaveDaClaqueteNoPadrao(manutPorExtenso(l.semVersao)), semPraca)) + comRJ;
    return { doCard: comPracaNaChave(chave, pracaNaLinha(l.semVersao, pracas) ?? padrao, pracas), escrita: comPracaNaChave(chave, pracaNaLinha(lida.semVersao, pracas) ?? padrao, pracas) };
  };
  return (texto, escrita = false) => {
    let chaves = guardadas.get(texto);
    if (!chaves) guardadas.set(texto, (chaves = ler(texto)));
    return escrita ? chaves.escrita : chaves.doCard;
  };
}

/** As Produções que já têm dia: as das linhas cruzadas (`cruzarComAProducao`). */
export const producoesComDia = (cruzadas: readonly LinhaDaPauta[]): Set<string> => new Set(cruzadas.flatMap((l) => (l.producoes ?? []).map((p) => p.id)));

/** Uma claquete que a coordenação pode pôr no Montar a pauta (#199): a de uma Produção, perto do dia. */
export interface ClaqueteParaEscolher {
  /** a claquete da Produção (a que entrou por último), com a praça dela no nome: "Feira 28/12 SP" */
  claquete: string;
  /** a chave da ficha, sem a versão e com a praça: cada praça é uma claquete da lista */
  chave: string;
  pracas: string[];
  /** a etapa mais atrasada das Produções dela (resumoDaProducao) */
  etapa: Etapa;
  /** só no modelo, para a ordem: a tela não usa, e o servidor não manda */
  entradaEm?: string | null;
  /** as Produções da claquete */
  producoes: string[];
  /** as versões lidas do roteiro, como a linha da pauta: a primeira Produção que diz alguma; na tela, ausente sem elas */
  versoesLidas?: Versao[];
  /** a Produção cuja Claquete dá o apelido e as versões à mão, e que o clique abre (a que entrou por último); na tela,
      ausente quando é a única */
  comApelido?: string;
  /** a claquete como a planilha da edição a escreve (#334); o servidor põe, quando a pauta a conhece */
  planilha?: string;
}

/**
 * As claquetes que a coordenação escolhe no Montar a pauta (#199, ADR 0008): as das Produções que entraram perto do dia
 * (a mesma janela do cruzamento), sem as arquivadas, uma por chave (cada praça é uma), da data mais perto do dia para a
 * mais longe (sem data, no fim; no empate, a que entrou por último). Fica de fora a que já está no dia (`noDia`: as
 * Produções que as demandas e "Para distribuir" já casam), pela chave: a arquivada também conta, porque o cruzamento
 * casa a que entrou por último, e a viva de antes não pode voltar para a lista.
 */
export function claquetesParaEscolher(producoes: readonly ProducaoNaPauta[], dia: string, semPraca: (chave: string) => string, { noDia = new Set<string>(), pracas = pracasRegistradas() }: { noDia?: ReadonlySet<string>; pracas?: readonly Praca[] } = {}): ClaqueteParaEscolher[] {
  const perto = pertoDoDia(dia);
  const grupos = new Map<string, ProducaoNaPauta[]>();
  for (const p of producoes) {
    if (!perto(p)) continue;
    const base = chaveDaBase(chaveDaClaqueteNoPadrao(manutPorExtenso(p.claquete)), semPraca);
    if (!base) continue;
    // o "RJ" do fim do nome é texto: "Feira 28/12" e "Feira 28/12 RJ" são dois cards. Os parênteses o separam da praça
    const comRJ = terminaEmRJ(lerVersoesConhecidas(p.claquete, '').semVersao, pracas) ? ' (RJ)' : '';
    const chave = comPracaNaChave(base + comRJ, pracaDoCard(p, pracas), pracas);
    grupos.set(chave, [...(grupos.get(chave) ?? []), p]);
  }
  const lista: ClaqueteParaEscolher[] = [];
  for (const [chave, todas] of grupos) {
    const ps = todas.filter((p) => p.etapa !== 'arquivada');
    if (!ps.length || todas.some((p) => noDia.has(p.id))) continue;
    const ultima = [...ps].sort((a, b) => (b.entradaEm ?? '').localeCompare(a.entradaEm ?? ''))[0];
    const resumo = resumoDaProducao(ps)!;
    lista.push({ claquete: claqueteComPraca(ultima.claquete, pracaDoCard(ultima, pracas), pracas), chave, pracas: [...resumo.pracas].sort(), etapa: resumo.etapa, entradaEm: ultima.entradaEm, producoes: ps.map((p) => p.id), versoesLidas: ps.map((p) => p.versoesLidas ?? []).find((v) => v.length) ?? [], comApelido: ultima.id });
  }
  // a da data mais perto do dia primeiro (a claquete de amanhã antes da do mês que vem); sem data, depois; no empate, a
  // que entrou por último
  const doDiaMs = Date.parse(`${dia}T12:00:00Z`);
  const distancia = (c: ClaqueteParaEscolher) => {
    const d = lerDataDaClaquete(c.claquete) ? dataDaVersao(c.claquete, dia) : null;
    return d ? Math.abs(d.getTime() - doDiaMs) : Number.POSITIVE_INFINITY;
  };
  return lista.sort((a, b) => distancia(a) - distancia(b) || (b.entradaEm ?? '').localeCompare(a.entradaEm ?? '') || a.claquete.localeCompare(b.claquete, 'pt-BR'));
}

/** Quantos dias depois de entrar a Produção sem dia fica em "para escalar" (#424). */
export const PARA_ESCALAR_DIAS = 14;

/**
 * "Para escalar" (#424, ADR 0013): as Produções sem dia na pauta, de onde quem monta a pauta as leva para o dia e o
 * editor. As que entraram nos últimos PARA_ESCALAR_DIAS dias (sem a data de entrada, não entram), sem as arquivadas, uma
 * por claquete e praça (como no Montar a pauta), na ordem do `claquetesParaEscolher` (a data da claquete mais
 * perto de hoje primeiro). Sai a claquete em que alguma das Produções já tem dia (`comDia`: as que as linhas da pauta,
 * o rascunho e o "Para distribuir" casam).
 */
export function paraEscalar(producoes: readonly ProducaoNaPauta[], hoje: string, semPraca: (chave: string) => string, { comDia, pracas }: { comDia?: ReadonlySet<string>; pracas?: readonly Praca[] } = {}): ClaqueteParaEscolher[] {
  const desde = Date.parse(`${hoje}T12:00:00Z`) - PARA_ESCALAR_DIAS * DIA_MS;
  const recentes = producoes.filter((p) => p.entradaEm && Date.parse(p.entradaEm) >= desde);
  return claquetesParaEscolher(recentes, hoje, semPraca, { noDia: comDia, pracas });
}

const ORDEM_DA_ETAPA: Etapa[] = ['entrada', 'produzindo', 'entregue'];

/** O resumo das Produções de uma claquete, para a célula: a etapa mais atrasada (Arquivada só quando todas estão),
    as artes somadas, os designers, as praças e as campanhas (#181) sem repetir e a prioridade ALTA de alguma. null: sem
    card. */
export function resumoDaProducao(producoes: readonly ProducaoNaPauta[] | undefined) {
  if (!producoes?.length) return null;
  const abertas = producoes.filter((p) => p.etapa !== 'arquivada');
  const etapa: Etapa = abertas.length ? ORDEM_DA_ETAPA[Math.min(...abertas.map((p) => ORDEM_DA_ETAPA.indexOf(p.etapa)))] : 'arquivada';
  const comArtes = producoes.filter((p) => p.artes !== null);
  return {
    etapa,
    artes: comArtes.length ? comArtes.reduce((n, p) => n + (p.artes ?? 0), 0) : null,
    // as prontas (o mock-up: "2 artes prontas"), das Produções com a lista
    prontas: comArtes.reduce((n, p) => n + Math.min(p.prontas ?? 0, p.artes ?? 0), 0),
    designers: [...new Set(producoes.flatMap((p) => p.designers))],
    pracas: [...new Set(producoes.map((p) => p.praca).filter(Boolean))],
    alta: producoes.some((p) => p.alta),
    // a letra e a versão do roteiro (#166): as da Produção que entrou por último ('' na A V1)
    letraEVersao: [...producoes].sort((a, b) => (b.entradaEm ?? '').localeCompare(a.entradaEm ?? ''))[0].letraEVersao ?? '',
    // as campanhas das Produções da claquete (#181), sem repetir: a etiqueta da Pauta
    campanhas: campanhasDasProducoes(producoes),
  };
}

/** As artes com as prontas, como o card de Produções e a claquete da Pauta escrevem: a conta de toda tela (#569,
    `contaDasArtes`), com a palavra: "1 de 3 artes"; '' sem a lista. No card entregue, só as artes (#382). */
export function artesNaClaquete(artes: number | null, prontas: number, etapa?: string | null): string {
  return artes === null ? '' : contaDasArtes(prontas, artes, etapa, { palavra: true }).texto;
}

/** A etapa por extenso, fora da Pauta (a Agenda de filmes). */
export const ROTULO_DA_ETAPA: Record<Etapa, string> = { entrada: 'Entrada', produzindo: 'Produzindo', entregue: 'Entregue', arquivada: 'Arquivada' };
/** A etapa por extenso, como a Pauta mostra (do dia, da semana e do Montar): a arte entregue é "Arte OK" (#227), para o
    editor não achar que é a chamada que foi entregue. */
export const ROTULO_DA_ETAPA_NA_PAUTA: Record<Etapa, string> = { ...ROTULO_DA_ETAPA, entregue: 'Arte OK' };

/* ---------- a escolha da visão e do arranjo, lembrada por pessoa (#98) ---------- */

export type VisaoDaPauta = 'semana' | 'dia';
/** Os arranjos da Semana: editor × dia (uma linha por editor) ou um dia por coluna (os cards agrupados por turno). */
export type ArranjoDaSemana = 'editor-dia' | 'dia-por-coluna';
/** Os arranjos do Dia: empilhado (cards de altura livre) ou por hora (a régua das 6h às 6h). */
export type ArranjoDoDia = 'empilhado' | 'por-hora';

/** A escolha de cada pessoa: a visão em que a pauta abre e o arranjo de cada visão. */
export interface EscolhaDaPauta {
  visao: VisaoDaPauta;
  semana: ArranjoDaSemana;
  dia: ArranjoDoDia;
}

/** As chaves das preferências da pessoa (no SQLite, pela rota de quem está logado), cada uma com os valores que valem,
    o padrão de quem não escolheu (a Semana editor × dia e o Dia empilhado) e a recusa do valor desconhecido. */
const CHAVES_DA_PAUTA = {
  'pauta.visao': { campo: 'visao', valores: ['semana', 'dia'], recusa: 'Visão da pauta desconhecida: escolha Semana ou Dia.' },
  'pauta.arranjo.semana': { campo: 'semana', valores: ['editor-dia', 'dia-por-coluna'], recusa: 'Arranjo da Semana desconhecido: escolha editor × dia ou um dia por coluna.' },
  'pauta.arranjo.dia': { campo: 'dia', valores: ['empilhado', 'por-hora'], recusa: 'Arranjo do Dia desconhecido: escolha empilhado ou por hora.' },
} as const satisfies Record<string, { campo: keyof EscolhaDaPauta; valores: readonly string[]; recusa: string }>;
export type ChaveDaPauta = keyof typeof CHAVES_DA_PAUTA;
/** A chave de cada parte da escolha. */
export const CHAVE_DA_ESCOLHA = { visao: 'pauta.visao', semana: 'pauta.arranjo.semana', dia: 'pauta.arranjo.dia' } as const satisfies Record<keyof EscolhaDaPauta, ChaveDaPauta>;

export const ehChaveDaPauta = (chave: string): chave is ChaveDaPauta => Object.hasOwn(CHAVES_DA_PAUTA, chave);

/** A recusa de uma preferência da pauta: '' quando o valor vale para a chave. */
export const recusaDaPreferenciaDaPauta = (chave: ChaveDaPauta, valor: unknown): string => ((CHAVES_DA_PAUTA[chave].valores as readonly unknown[]).includes(valor) ? '' : CHAVES_DA_PAUTA[chave].recusa);

/** A escolha lembrada da pessoa; o que ela não escolheu (ou já não vale) fica no padrão. */
export function escolhaDaPauta(preferencias: Record<string, unknown> | undefined): EscolhaDaPauta {
  const parte = <K extends keyof EscolhaDaPauta>(campo: K): EscolhaDaPauta[K] => {
    const chave = CHAVE_DA_ESCOLHA[campo];
    const lembrada = preferencias?.[chave];
    return (recusaDaPreferenciaDaPauta(chave, lembrada) ? CHAVES_DA_PAUTA[chave].valores[0] : lembrada) as EscolhaDaPauta[K];
  };
  return { visao: parte('visao'), semana: parte('semana'), dia: parte('dia') };
}

/* ---------- a Semana com um dia por coluna (#98) ---------- */

/** O período do dia em que o turno começa: manhã (6h–12h), tarde (12h–18h), noite (18h–0h), madrugada (0h–6h); o
    editor sem horário fica à parte. */
export type PeriodoDoTurno = 'manha' | 'tarde' | 'noite' | 'madrugada' | 'sem-horario';
/** Os períodos na ordem do dia da pauta (que começa às 6h), com o nome que a Semana mostra. */
export const PERIODOS: readonly { id: PeriodoDoTurno; nome: string }[] = [
  { id: 'manha', nome: 'manhã' },
  { id: 'tarde', nome: 'tarde' },
  { id: 'noite', nome: 'noite' },
  { id: 'madrugada', nome: 'madrugada' },
  { id: 'sem-horario', nome: 'sem horário' },
];
/** O período do turno, pela hora de início. */
export function periodoDoTurno(turno: Turno | null): PeriodoDoTurno {
  if (!turno) return 'sem-horario';
  const h = Number(turno.inicio.split(':')[0]);
  return h < 6 ? 'madrugada' : h < 12 ? 'manha' : h < 18 ? 'tarde' : 'noite';
}

/** Um dia da Semana com um dia por coluna: os editores daquele dia agrupados pelo período do turno, e a conta do dia. */
export interface ColunaDaSemana {
  dia: string;
  /** quantos editores (sem contar "sem editor") e quantas claquetes no dia */
  editores: number;
  claquetes: number;
  /** só os períodos com alguém, na ordem do dia da pauta */
  turnos: { periodo: PeriodoDoTurno; editores: ColunaDoDia[] }[];
}

/**
 * A Semana com um dia por coluna: um dia por coluna, na ordem da semana; em cada dia, os editores (como as colunas do
 * Dia: o turno, as claquetes e tarefas e, à parte, os avisos) agrupados pelo período em que o turno começa. No período,
 * pela hora de entrada; "sem editor" no fim dele.
 */
export function colunasDaSemana(s: Pick<SemanaDaPauta, 'dias' | 'linhas'>): ColunaDaSemana[] {
  return s.dias.map((dia) => {
    const doDia = s.linhas.filter((l) => l.dia === dia);
    const editores = colunasDoDia(doDia);
    return {
      dia,
      editores: editores.filter((e) => e.editor).length,
      claquetes: doDia.filter((l) => l.tipo === 'claquete').length,
      turnos: PERIODOS.map(({ id }) => ({ periodo: id, editores: editores.filter((e) => periodoDoTurno(e.turno) === id) })).filter((t) => t.editores.length),
    };
  });
}

/* ---------- os filtros pessoais e o resumo do administrador (#99) ---------- */

/** "Só as minhas" (as linhas do editor ligado ao e-mail da pessoa) e "Com arte minha" (as claquetes em que o designer
    da pessoa está na produção da arte). */
export type FiltroDaPauta = 'minhas' | 'arte';
export const ehFiltroDaPauta = (v: unknown): v is FiltroDaPauta => v === 'minhas' || v === 'arte';

/**
 * As linhas do filtro, comparando os nomes sem caixa, acento e pontuação. "Só as minhas" fica com tudo do editor (as
 * claquetes, as tarefas e os avisos dele); "Com arte minha", só com as claquetes em que o designer está em alguma
 * Produção. Sem o editor (ou o designer) da pessoa, nada.
 */
export function filtrarAPauta(linhas: readonly LinhaDaPauta[], filtro: FiltroDaPauta, voce: LeituraDaPauta['voce']): LinhaDaPauta[] {
  const alvo = nomeComparavel((filtro === 'minhas' ? voce.editor : voce.designer) ?? '');
  if (!alvo) return [];
  if (filtro === 'minhas') return linhas.filter((l) => nomeComparavel(l.editor) === alvo);
  return linhas.filter((l) => l.tipo === 'claquete' && (l.producoes ?? []).some((p) => p.designers.some((d) => nomeComparavel(d) === alvo)));
}

/** O resumo discreto do administrador. */
export interface ResumoDaPauta {
  /** as claquetes e as tarefas sem editor (o aviso e a info não contam: são recados) */
  semEditor: number;
  /** as claquetes sem nenhuma Produção achada pela chave */
  semCard: number;
  /** a hora da última alteração da pauta (ISO), ou null */
  alteradoEm: string | null;
}
export function resumoDaPauta(linhas: readonly LinhaDaPauta[], alteradoEm: string | null): ResumoDaPauta {
  return {
    semEditor: linhas.filter((l) => (l.tipo === 'claquete' || l.tipo === 'tarefa') && !l.editor).length,
    semCard: linhas.filter((l) => l.tipo === 'claquete' && !l.producoes?.length).length,
    alteradoEm,
  };
}

/* ---------- a mesa do dia e a busca (#162) ---------- */

/** O editor da linha é a pessoa (o editor ligado ao e-mail dela), comparando os nomes sem caixa, acento e pontuação. */
export const ehDaPessoa = (editor: string, voceEditor: string | null | undefined): boolean => !!editor && !!voceEditor && nomeComparavel(editor) === nomeComparavel(voceEditor);

/** Quem vê o "Sobrou · sem editor" na mesa do dia (#172): a coordenação (quem monta a pauta) e os editores; para os
    outros perfis (designer, redator), o que sobrou não ajuda. */
export const veOQueSobrou = ({ coordenacao, editor }: { coordenacao: boolean; editor: string | null | undefined }): boolean => coordenacao || !!editor;

/** A contagem do dia de um editor ("N de M"): as claquetes com a arte entregue (ou já arquivada), uma bolinha por
    claquete na ordem da pauta. A tarefa e o aviso não contam. */
export function contaDoEditor(itens: readonly LinhaDaPauta[]): { feitas: number; total: number; bolinhas: boolean[] } {
  const bolinhas = itens.filter((l) => l.tipo === 'claquete').map((l) => {
    const etapa = resumoDaProducao(l.producoes)?.etapa;
    return etapa === 'entregue' || etapa === 'arquivada';
  });
  return { feitas: bolinhas.filter(Boolean).length, total: bolinhas.length, bolinhas };
}

/** O recado do dia (#125): o aviso sem editor daquele dia. */
export const recadoDoDia = (linhas: readonly LinhaDaPauta[], dia: string): LinhaDaPauta[] => linhas.filter((l) => l.tipo === 'aviso' && !l.editor && l.dia === dia);

/**
 * A busca da pauta: as claquetes e as tarefas cujo texto (a claquete, que traz a atração), o que a tela mostra dela ou o editor têm
 * todas as palavras do termo, sem caixa, acento e pontuação. O aviso não é resultado. Sem termo, nada.
 * @param naTela o que a tela sabe da claquete: o nome como ela o mostra (o apelido, a praça, o código), o card e os designers
 */
export function buscarNaPauta(linhas: readonly LinhaDaPauta[], termo: string, naTela: (l: LinhaDaPauta) => string = () => ''): LinhaDaPauta[] {
  const palavras = nomeComparavel(termo).split(' ').filter(Boolean);
  if (!palavras.length) return [];
  return linhas.filter((l) => {
    if (l.tipo === 'aviso' || l.tipo === 'info') return false;
    const onde = nomeComparavel([l.texto, naTela(l), l.editor].join(' '));
    return palavras.every((p) => onde.includes(p));
  });
}

/* ---------- a claquete provavelmente editada, nos dias que passaram (#207) ---------- */

/**
 * Até quantos dias depois a claquete que volta na pauta ainda é a mesma passada (#207): uma semana, o tempo de a
 * chamada repassada achar outro turno, com as folgas e o fim de semana no meio. Depois disso, a mesma chave na pauta
 * é outra passada (a reprise, a chamada que voltou ao ar), não a que ficou para trás.
 */
export const DIAS_PARA_VOLTAR = 7;

/** A estimativa da claquete de um dia que passou (#207): provavelmente editada, ou voltou na pauta de outro dia. */
/** A estimativa (#207) ou, com `aMao`, a claquete marcada como editada por quem editou (#233), que vale mais. */
export type ReaparicaoNaPauta = { tipo: 'editada'; aMao?: true } | { tipo: 'voltou'; dia: string; editor: string };

/** A letra da chamada da claquete (#166), pela Produção que o cruzamento achou: "B" em "B V2"; sem letra, a A. */
const letraDaClaquete = (l: LinhaDaPauta): string => {
  const primeira = (resumoDaProducao(l.producoes)?.letraEVersao ?? '').split(' ')[0];
  return /^[B-Z]$/.test(primeira) ? primeira : 'A';
};

/** As versões da chamada de duas linhas são da mesma chamada: sem código numa delas, ou com ao menos uma em comum. */
const mesmasVersoes = (a: LinhaDaPauta, b: LinhaDaPauta): boolean => {
  if (!a.versoes.length || !b.versoes.length) return true;
  const deA = new Set(codigoDasVersoes(a.versoes).slice(1, -1));
  return [...codigoDasVersoes(b.versoes).slice(1, -1)].some((c) => deA.has(c));
};

/**
 * A estimativa de cada claquete dos dias que passaram (#207), pela pauta lida: a que reaparece num dos
 * DIAS_PARA_VOLTAR dias seguintes foi repassada ("voltou", com o primeiro dia em que voltou e o editor); a que não
 * reaparece provavelmente foi editada. A mesma claquete é a mesma chave da Pauta (a de cruzarComAProducao: sem as
 * versões e sem a praça), com a mesma letra da chamada (a letra nova é outra chamada, não conta) e as versões da
 * chamada em comum; a versão nova do roteiro (V2) conta, é a mesma chamada repassada. Hoje e os dias futuros ficam sem
 * marca. Sem todos os dias seguintes lidos, a "editada" não é estimada (a pauta de algum deles ainda não chegou).
 * A claquete marcada como editada no card (#233, `editada`) fica editada, à mão, em qualquer dia: vale mais que a
 * estimativa. A contagem do dia continua contando a arte entregue.
 * @param diasLidos os dias das semanas que a tela já leu
 * @returns a estimativa pelo id da linha; a claquete sem estimativa não está no mapa
 */
export function reaparicoesNaPauta(linhas: readonly LinhaDaPauta[], { hoje, diasLidos }: { hoje: string; diasLidos: ReadonlySet<string> }): Map<string, ReaparicaoNaPauta> {
  const porChave = new Map<string, LinhaDaPauta[]>();
  for (const l of linhas) if (l.tipo === 'claquete' && l.chave) porChave.set(l.chave, [...(porChave.get(l.chave) ?? []), l]);
  for (const lista of porChave.values()) lista.sort((a, b) => a.dia.localeCompare(b.dia));
  const marcas = new Map<string, ReaparicaoNaPauta>();
  for (const l of linhas) {
    // a editada marcada à mão (#233) vale mais que a estimativa, em qualquer dia
    if (l.tipo === 'claquete' && l.editada) {
      marcas.set(l.id, { tipo: 'editada', aMao: true });
      continue;
    }
    if (l.tipo !== 'claquete' || !l.chave || l.dia >= hoje) continue;
    const ate = somarDias(l.dia, DIAS_PARA_VOLTAR);
    const letra = letraDaClaquete(l);
    const volta = porChave.get(l.chave)!.find((o) => o.dia > l.dia && o.dia <= ate && letraDaClaquete(o) === letra && mesmasVersoes(l, o));
    if (volta) marcas.set(l.id, { tipo: 'voltou', dia: volta.dia, editor: volta.editor });
    else if (Array.from({ length: DIAS_PARA_VOLTAR }, (_, i) => somarDias(l.dia, i + 1)).every((d) => diasLidos.has(d))) marcas.set(l.id, { tipo: 'editada' });
  }
  return marcas;
}
