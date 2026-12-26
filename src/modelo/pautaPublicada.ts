/* A Pauta com o dia publicado no PROMeiro (#127), a regra pura que junta as duas fontes, e o formato em que o
   dia publicado vai ao Teable (#134).
   Antes da virada (a chave da Configuração desligada), o fluxo do n8n continua gravando a planilha no Teable, e a pauta
   do Teable continua valendo: as linhas dela ficam todas, sempre. Do dia publicado no PROMeiro entra só o que o Teable
   ainda não tem naquele dia:
   - a claquete é a mesma pela atração e pela data, sem olhar a grafia nem as versões ("Terra(Prologo)28/11 Ah" e
     "Terra (Prologo) 28/11 (A)" são uma só), seja qual for o editor: com editores diferentes, vale o do Teable;
   - a tarefa (e o aviso) é a mesma pelo texto e pelo editor: a COMUNICAÇÃO de um não é a de outro.
   Os avisos de cada posição (#125) entram como as linhas com a caixinha de anotação do Teable, com o editor e o turno
   da posição; o recado do dia, como um aviso sem editor e sem turno (o grupo "sem editor" da Pauta).
   Assim nada aparece em dobro e nada do Teable some.
   Depois da virada (a chave ligada), publicar grava o dia no Teable (servidor/pauta-no-teable.mjs), e no dia que o
   PROMeiro gravou (`vale`) a regra se inverte: vale o publicado, inteiro, e as linhas do Teable daquele dia saem da
   junção, porque são o espelho dele. O dia que o PROMeiro não gravou (o que ninguém publicou, os de antes da virada)
   continua como antes. */
import { horarioEntendido, lerHorario, type PosicaoDaEscala } from './escala.ts';
import { nomeComparavel } from './ligarPeloNome.ts';
import { dizTodas, type DemandaSeparada, type PorPraca } from './pautaPorPraca.ts';
import { diaVizinho, lerVersoesConhecidas, linhaDaPauta, type LinhaDaPauta } from './pauta.ts';

/** Um dia publicado no PROMeiro: as posições como foram publicadas. */
export interface DiaPublicado {
  dia: string;
  posicoes: readonly PosicaoDaEscala[];
  /** o recado do dia (#125); '' ou ausente (o dia publicado antes dele): nenhum */
  recado?: string;
  /** depois da virada (#134): o PROMeiro gravou este dia no Teable, e o publicado vale por cima dele */
  vale?: true;
}

/** Uma linha da pauta como o PROMeiro grava no Teable (a tabela EDICAO_producao), com o item publicado que ela é. */
export interface RegistroDaPauta {
  /** o id da demanda ou do aviso publicado; `recado:AAAA-MM-DD` para o recado do dia */
  item: string;
  claquete: string;
  /** o nome do editor ('' sem editor); o servidor liga ao cadastro */
  editor: string;
  /** 00:00 do dia em São Paulo (ISO) */
  data: string;
  expediente_inicio: string | null;
  expediente_fim: string | null;
  /** a caixinha de anotação: os avisos e o recado */
  anotacao: boolean;
}

/** O instante (ISO) de uma hora "HH:MM" de um dia, em São Paulo (sem horário de verão desde 2019). */
const instante = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`).toISOString();

/**
 * O dia publicado como o Teable guarda, no formato que o fluxo do n8n grava: uma linha por demanda e uma por aviso (a
 * caixinha de anotação marcada), com o editor, a data e o expediente da posição (sem ele, quando o PROMeiro não entendeu
 * o horário); no fim, o recado do dia, um aviso sem editor e sem expediente.
 */
export function registrosDoDia({ dia, posicoes, recado = '' }: DiaPublicado): RegistroDaPauta[] {
  const data = instante(dia, '00:00');
  const daPosicao = posicoes.flatMap((p) => {
    const h = lerHorario(p.horario);
    const turno = horarioEntendido(h) ? { expediente_inicio: instante(dia, h.inicio), expediente_fim: instante(h.viraODia ? diaVizinho(dia, 1) : dia, h.fim) } : { expediente_inicio: null, expediente_fim: null };
    const editor = p.editor.trim();
    return [
      ...p.demandas.map((d) => ({ item: d.id, claquete: d.texto, editor, data, ...turno, anotacao: false })),
      // a posição publicada antes do #125 não tem os avisos
      ...(p.avisos ?? []).map((a) => ({ item: a.id, claquete: a.texto, editor, data, ...turno, anotacao: true })),
    ];
  });
  return recado.trim() ? [...daPosicao, { item: `recado:${dia}`, claquete: recado.trim(), editor: '', data, expediente_inicio: null, expediente_fim: null, anotacao: true }] : daPosicao;
}

/** Os ids das demandas que saíram da separação de uma "PRACAS" (`separarPosicoes`). */
const dePracas = (posicoes: DiaPublicado['posicoes']) => new Set(posicoes.flatMap((p) => p.demandas.filter((d: DemandaSeparada) => d.deTodas).map((d) => d.id)));

/** As linhas da pauta de um dia publicado, como a Pauta lê do Teable (o id diz que vieram do PROMeiro). */
function linhasDoDia(publicado: DiaPublicado): LinhaDaPauta[] {
  const daPracas = dePracas(publicado.posicoes);
  return registrosDoDia(publicado).flatMap(({ item, ...r }) => {
    const l = linhaDaPauta({ id: `promeiro:${item}`, ...r });
    return l ? [daPracas.has(item) ? { ...l, dePracas: true as const } : l] : [];
  });
}

/** A chave da claquete no dia (`chaveNoDia`): a do card dela ou, com `escrita`, a do que está escrito, com a praça. */
type ChaveDaClaquete = (texto: string, dia: string, escrita?: boolean) => string;

/** O que faz duas linhas do mesmo dia serem a mesma coisa na pauta. */
const mesma = (chaveDe: ChaveDaClaquete, escrita: boolean) => (l: LinhaDaPauta) => (l.tipo === 'claquete' ? `${l.dia}|claquete|${chaveDe(l.texto, l.dia, escrita)}` : `${l.dia}|${l.tipo === 'aviso' ? 'aviso' : 'tarefa'}|${nomeComparavel(l.editor)}|${nomeComparavel(l.texto)}`);

/**
 * As linhas de `novas` que não estão em `ja`: nem escritas igual, nem com o nome que a gravação lhes deu (a "Feira 28/12"
 * que o PROMeiro publicou como "Feira 28/12 SP"). A linha de `ja` que já tem a dela, escrita igual, não vale por outra:
 * "Feira 28/12" e "Feira 28/12 SP" no mesmo dia são duas.
 */
function asQueFaltam(novas: readonly LinhaDaPauta[], ja: readonly LinhaDaPauta[], chaveDe: ChaveDaClaquete): LinhaDaPauta[] {
  const [escrita, doCard] = [mesma(chaveDe, true), mesma(chaveDe, false)];
  const escritas = new Set(ja.map(escrita));
  const comPar = new Set(novas.map(escrita).filter((c) => escritas.has(c)));
  const semPar = new Set(ja.filter((l) => !comPar.has(escrita(l)) && escrita(l) !== doCard(l)).map(doCard));
  return novas.filter((l) => !escritas.has(escrita(l)) && !semPar.has(escrita(l)));
}

/**
 * As linhas do Teable mais as dos dias publicados no PROMeiro, na ordem dos dias. No dia que vale (#134: o PROMeiro o
 * gravou no Teable), só as publicadas; nos outros, as do Teable, todas, e as publicadas que o Teable não tem naquele dia
 * (dentro do dia, as do Teable primeiro).
 * @param chaveDe a claquete é a mesma pela chave do dia (com a praça); sem ela, pelo nome sem as versões
 */
export function juntarAPublicada(doTeable: readonly LinhaDaPauta[], publicadas: readonly DiaPublicado[], chaveDe: ChaveDaClaquete = (texto) => nomeComparavel(lerVersoesConhecidas(texto, '').semVersao)): LinhaDaPauta[] {
  if (!publicadas.length) return [...doTeable];
  const valem = new Set(publicadas.filter((p) => p.vale).map((p) => p.dia));
  const teable = doTeable.filter((l) => !valem.has(l.dia));
  // só contra o Teable: o que o próprio dia publicado repete fica como foi publicado
  const novas = publicadas.flatMap((p) => (p.vale ? linhasDoDia(p) : asQueFaltam(linhasDoDia(p), teable.filter((l) => l.dia === p.dia), chaveDe)));
  // a ordenação é estável: dentro do dia, a ordem de antes
  return [...teable, ...novas].sort((a, b) => a.dia.localeCompare(b.dia));
}

/**
 * As linhas do dia que a publicação substitui: a mesma claquete, escrita igual ou com o nome que a gravação lhe deu, e a
 * "PRACAS" com todas as claquetes dela publicadas. A que a publicação não tem fica de fora, como a que deixa dúvida: a
 * "Feira 28/12", quando o dia já tinha também a "Feira 28/12 SP".
 * @param o.soIguais só as escritas igual: o dia já gravado uma vez não tem mais todas as linhas que davam a dúvida
 */
export function asSubstituidas(doDia: readonly LinhaDaPauta[], publicado: DiaPublicado, chaveDe: ChaveDaClaquete, porPraca: PorPraca, { soIguais = false }: { soIguais?: boolean } = {}): LinhaDaPauta[] {
  const [daEscrita, doCard] = [mesma(chaveDe, true), mesma(chaveDe, false)];
  // a "PRACAS" sem card nenhum não é a mesma que a linha sem ela
  const escrita = (l: LinhaDaPauta) => `${daEscrita(l)}${dizTodas(l.texto) ? '|todas' : ''}`;
  const claquetes = doDia.filter((l) => l.tipo === 'claquete');
  const publicadas = new Set(linhasDoDia(publicado).filter((l) => l.tipo === 'claquete').map(escrita));
  const jaNoDia = new Set(claquetes.map(escrita));
  return claquetes.filter((l) => {
    const partes = porPraca(l.texto, l.dia);
    if (partes.length) return partes.every(({ texto }) => publicadas.has(escrita({ ...l, texto })));
    return publicadas.has(escrita(l)) || (!soIguais && !dizTodas(l.texto) && publicadas.has(doCard(l)) && !jaNoDia.has(doCard(l)));
  });
}

/** O rascunho de um dia, para a Pauta de quem monta: as posições, o "Para distribuir" e a publicação que vale. */
export interface RascunhoDoDia {
  dia: string;
  posicoes: readonly PosicaoDaEscala[];
  paraDistribuir: readonly { id: string; texto: string }[];
  /** null: o dia não foi publicado */
  publicada: DiaPublicado | null;
}

/** O que o servidor sabe das claquetes que o rascunho tirou do lugar. */
export interface MudancasDoRascunho {
  /** onde o rascunho põe a demanda agora, em qualquer dia; null: em nenhum */
  ondeEsta: (demanda: string) => { dia: string; editor: string } | null;
  /** a demanda saiu de um dia da pauta (escala_levadas) */
  ehLevada: (demanda: string) => boolean;
  /** as que saíram destes dias, com a claquete como estava escrita ('' na info) */
  levadas: readonly { demanda: string; dia: string; editor: string; claquete: string }[];
  /** a chave da claquete no dia, a mesma das `levadas` */
  chaveDe: ChaveDaClaquete;
}

const DO_PROMEIRO = 'promeiro:';
const mesmoLugar = (a: { dia: string; editor: string }, b: { dia: string; editor: string }) => a.dia === b.dia && nomeComparavel(a.editor) === nomeComparavel(b.editor);

/**
 * A pauta como quem a monta a vê (#424): cada claquete no lugar em que o rascunho a põe, marcada `noRascunho` quando
 * ele difere da publicação, e `jaTeveDia` quando ela já estava na pauta. A que mudou de dia ou de editor não aparece
 * também no lugar de antes, e leva a info dela. Do dia sem publicação, só as que estão sem editor (a vaga e o "Para
 * distribuir"), que são trabalho do "para escalar", e as que saíram de um dia da pauta; o resto dele fica no Montar. A publicada que o rascunho tirou sem pôr
 * noutro lugar continua, até o dia ser publicado de novo. A "tarefa" do rascunho vai junto (#515): a que não vira
 * claquete sai no cruzamento (aClaqueteDoRoteiro).
 * @param linhas a pauta com os dias publicados (juntarAPublicada)
 */
export function comORascunho(linhas: readonly LinhaDaPauta[], dias: readonly RascunhoDoDia[], m: MudancasDoRascunho): LinhaDaPauta[] {
  // cada levada tira uma linha só: a de mesmo texto ou, se a pauta mudou a grafia dela, a de mesma chave. A chave é lida
  // agora dos dois lados: ela muda quando a Produção é arquivada
  const levadas = new Set<LinhaDaPauta>();
  for (const x of m.levadas) {
    if (!x.claquete || !m.ondeEsta(x.demanda)) continue;
    const dali = linhas.filter((l) => l.tipo === 'claquete' && !l.id.startsWith(DO_PROMEIRO) && !levadas.has(l) && mesmoLugar(x, l));
    const achada = dali.find((l) => nomeComparavel(l.texto) === nomeComparavel(x.claquete)) ?? dali.find((l) => m.chaveDe(l.texto, l.dia) === m.chaveDe(x.claquete, x.dia));
    if (achada) levadas.add(achada);
  }
  const saiu = (l: LinhaDaPauta) => {
    if (l.tipo === 'aviso') return false;
    if (l.id.startsWith(DO_PROMEIRO)) {
      const agora = m.ondeEsta(l.id.slice(DO_PROMEIRO.length));
      return !!agora && !mesmoLugar(agora, l);
    }
    return levadas.has(l);
  };
  const ficam = linhas.filter((l) => !saiu(l));
  const novas = dias.flatMap((d) => linhasDoRascunho(d, m));
  // a do Teable que já está no dia não aparece de novo como sem editor
  const semEditor = novas.filter((l) => !l.editor && l.tipo === 'claquete');
  const faltam = new Set(asQueFaltam(semEditor, ficam.filter((l) => l.tipo === 'claquete'), m.chaveDe));
  return [...ficam, ...novas.filter((l) => l.editor || l.tipo !== 'claquete' || faltam.has(l))].sort((a, b) => a.dia.localeCompare(b.dia));
}

/** O que o rascunho de um dia acrescenta à pauta: as linhas, com o editor e o horário da posição do rascunho. */
function linhasDoRascunho({ dia, posicoes, paraDistribuir, publicada }: RascunhoDoDia, { ehLevada }: Pick<MudancasDoRascunho, 'ehLevada'>): LinhaDaPauta[] {
  const era = new Map((publicada?.posicoes ?? []).flatMap((p) => p.demandas.map((d) => [d.id, p.editor] as const)));
  const jaTeveDia = (id: string) => era.has(id) || ehLevada(id);
  const mudou = (id: string, editor: string) => !era.has(id) || nomeComparavel(era.get(id)!) !== nomeComparavel(editor);
  const naLista: PosicaoDaEscala = { id: 'lista', turno: '', editor: '', ilha: '', horario: '', demandas: [...paraDistribuir], avisos: [] };
  const aparece = (d: { id: string }, p: PosicaoDaEscala) => mudou(d.id, p.editor) && (!!publicada || !p.editor.trim() || ehLevada(d.id));
  const vistas = [...posicoes, naLista].map((p) => ({ ...p, demandas: p.demandas.filter((d) => aparece(d, p)), avisos: [] })).filter((p) => p.demandas.length);
  const daPracas = dePracas(vistas);
  return registrosDoDia({ dia, posicoes: vistas }).flatMap(({ item, ...r }) => {
    const l = linhaDaPauta({ id: `rascunho:${item}`, ...r });
    const antiga = jaTeveDia(item);
    // a info que só está no rascunho fica no Montar; a da claquete que mudou de lugar vai com ela
    if (!l || l.tipo === 'aviso' || (l.tipo === 'info' && !antiga)) return [];
    return [{ ...l, noRascunho: true as const, ...(daPracas.has(item) ? { dePracas: true as const } : {}), ...(antiga ? { jaTeveDia: true as const } : {}) }];
  });
}
