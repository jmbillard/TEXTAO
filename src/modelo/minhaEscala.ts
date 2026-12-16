/* Minha escala no Hoje (#320; #323: 21 dias; #328: até o domingo): os dias da pessoa (os 21 a partir de hoje e o resto
   da última semana, até o domingo: o turno, a folga, a ausência),
   agrupados por semana, e os próximos plantões nesses dias, e a escala da equipe por cima do Hoje. Dois lugares de onde o dia vem, no mesmo formato
   (DiaNaEscala): a escala da arte (`turnoDaArteNoDia`, a mesma d'A equipe hoje, #274) e a escala da edição (a da Pauta,
   `escalaNaPauta`, com as ausências). A regra do plantão é uma só para as duas. O dia é o de São Paulo. As regras sem
   tela, as mesmas no servidor e no navegador (só sintaxe que o Node apaga). */
import { horarioEntendido, lerHorario } from './escala.ts';
import { ehPlantao as ehFimDeSemana } from './prazo.ts';
import { diaEmSaoPaulo, segundaDaSemana } from './pauta.ts';
import { nomeDoMotivo, type NoDiaDaArte } from './escalaDaArte.ts';
import type { EscalaNaPauta } from './escalaNaPauta.ts';
import type { Permissao } from './papeis.ts';

/** As duas equipes com escala: a da arte (os designers) e a da edição (os editores). */
export type EquipeDaEscala = 'arte' | 'edicao';
export const ehEquipeDaEscala = (x: unknown): x is EquipeDaEscala => x === 'arte' || x === 'edicao';

/** Um dia da pessoa na escala: trabalha (o turno, as horas "HH:MM" de São Paulo, a ilha da edição, a marca da troca ou
    do plantão e se é plantão), de folga (a folga marcada ou o dia fora do padrão), ausente (férias, DM, licença; o
    motivo escrito) ou sem escala (não se sabe). */
export type DiaNaEscala =
  | { dia: string; estado: 'trabalha'; turno: string; inicio: string | null; fim: string | null; ilha: string; marca: string; plantao: boolean }
  | { dia: string; estado: 'folga' | 'ausente' | 'sem'; motivo: string };

/** Os turnos especiais de plantão e lançamento (contados pela produção da edição): 10h às 19h e 18h às 3h. O 16h às 0h
    também é especial, mas é diário: não é plantão. */
export const TURNOS_DE_PLANTAO: readonly { inicio: string; fim: string }[] = [
  { inicio: '10:00', fim: '19:00' },
  { inicio: '18:00', fim: '03:00' },
];

const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** O turno é de plantão: um dos especiais (pelas horas) ou o que se chama plantão ou lançamento (o "Plantão" da
    Configuração). */
export function ehTurnoDePlantao({ turno, inicio, fim }: { turno: string; inicio: string | null; fim: string | null }): boolean {
  if (/plantao|lancamento/.test(semAcento(turno ?? ''))) return true;
  return !!inicio && !!fim && TURNOS_DE_PLANTAO.some((t) => t.inicio === inicio && t.fim === fim);
}

/**
 * O dia trabalhado é plantão: no sábado e no domingo (o mesmo plantão do prazo, #293), no plantão marcado na escala da
 * arte (`marcado`: trabalhar num dia fora do padrão) e no turno de plantão (`ehTurnoDePlantao`). O dia é aquele em que
 * o turno começa, em São Paulo: a madrugada que começa na sexta conta na sexta.
 */
export function ehDiaDePlantao({ dia, turno, inicio, fim, marcado = false }: { dia: string; turno: string; inicio: string | null; fim: string | null; marcado?: boolean }): boolean {
  return marcado || ehFimDeSemana(dia) || ehTurnoDePlantao({ turno, inicio, fim });
}

const somarDias = (dia: string, n: number) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** "18/12", de AAAA-MM-DD. */
const diaMes = (iso: string) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`;

/** Quantos dias a minha escala olha (#323: três semanas, para planejar as folgas da 5x2). */
export const DIAS_DA_MINHA_ESCALA = 21;

/** Os dias que a minha escala olha: os 21 a partir de hoje e, para nenhuma semana ficar pela metade (#328), até o
    domingo da semana do 21º dia (a semana vai de segunda a domingo, como a da escala da equipe): de 21 a 27 dias. */
export function diasDaMinhaEscala(hoje: string): string[] {
  const vigesimoPrimeiro = somarDias(hoje, DIAS_DA_MINHA_ESCALA - 1);
  const ate = somarDias(segundaDaSemana(vigesimoPrimeiro, hoje), 6);
  const n = Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 86_400_000) + 1;
  return Array.from({ length: n }, (_, i) => somarDias(hoje, i));
}

/** O dia pela escala da arte (`turnoDaArteNoDia`): o turno com as horas, a troca e o plantão marcados; a folga e o dia
    fora do padrão são folga; as férias, ausência (com o fim); sem padrão, sem escala. */
export function diaDaArte(n: NoDiaDaArte, dia: string): DiaNaEscala {
  if (n.trabalhou) {
    const inicio = n.inicio ? n.inicio.slice(11, 16) : null;
    const fim = n.fim ? n.fim.slice(11, 16) : null;
    // #383: quem não bate ponto trabalha o dia sem turno nem horário (o turno vazio: a tela escreve "trabalha")
    const turno = n.turno?.nome ?? '';
    return { dia, estado: 'trabalha', turno, inicio, fim, ilha: '', marca: nomeDoMotivo(n.motivo), plantao: ehDiaDePlantao({ dia, turno, inicio, fim, marcado: n.motivo === 'plantao' }) };
  }
  if (n.motivo === 'ferias') return { dia, estado: 'ausente', motivo: n.excecao && n.excecao.ate > dia ? `férias até ${diaMes(n.excecao.ate)}` : 'férias' };
  if (n.motivo === 'sem-padrao') return { dia, estado: 'sem', motivo: '' };
  return { dia, estado: 'folga', motivo: '' };
}

/**
 * O dia pela escala da edição: a ausência vale por cima (`fora`: o motivo escrito, "DM", "férias até 12/12", ou "ausente",
 * da planilha; a folga é folga); senão, a posição do dia (o turno, as horas do horário e a ilha); o dia que tem escala
 * (`conhecido`) sem a pessoa é folga; o dia sem escala, sem escala.
 */
export function diaDaEdicao({ dia, naEscala, fora, conhecido }: { dia: string; naEscala: Pick<EscalaNaPauta, 'turno' | 'horario' | 'ilha'> | null; fora: string | null; conhecido: boolean }): DiaNaEscala {
  if (fora) return fora === 'folga' ? { dia, estado: 'folga', motivo: '' } : { dia, estado: 'ausente', motivo: fora };
  if (naEscala) {
    const h = lerHorario(naEscala.horario);
    const [inicio, fim] = horarioEntendido(h) ? [h.inicio, h.fim] : [null, null];
    return { dia, estado: 'trabalha', turno: naEscala.turno, inicio, fim, ilha: naEscala.ilha, marca: '', plantao: ehDiaDePlantao({ dia, turno: naEscala.turno, inicio, fim }) };
  }
  return conhecido ? { dia, estado: 'folga', motivo: '' } : { dia, estado: 'sem', motivo: '' };
}

/** A minha escala no Hoje: o hoje (de São Paulo), os 21 dias até o domingo e os próximos plantões. */
export interface MinhaEscala {
  hoje: string;
  dias: DiaNaEscala[];
  plantoes: DiaNaEscala[];
}

/**
 * Os 21 dias a partir de hoje, até o domingo da última semana (#328), e os próximos plantões (os dias trabalhados de
 * plantão nesses mesmos dias: a virada do mês não esconde plantão), dos dias da pessoa. O hoje é o de São Paulo. Sem escala em nenhum dia, null: o bloco não
 * aparece.
 */
export function minhaEscala(dias: readonly DiaNaEscala[], agora: number = Date.now()): MinhaEscala | null {
  const hoje = diaEmSaoPaulo(agora);
  const ate = diasDaMinhaEscala(hoje).at(-1)!;
  const daqui = [...dias].filter((d) => d.dia >= hoje && d.dia <= ate).sort((a, b) => a.dia.localeCompare(b.dia));
  if (!daqui.some((d) => d.estado !== 'sem')) return null;
  return { hoje, dias: daqui, plantoes: daqui.filter((d) => d.estado === 'trabalha' && d.plantao) };
}

/** Um dos próximos plantões (#384): o dia, como ele está na escala (null: só a supervisão) e se a pessoa supervisiona
    o plantão nele. */
export interface ProximoPlantao {
  dia: string;
  d: DiaNaEscala | null;
  supervisiona: boolean;
}

/** Os próximos plantões da minha escala: os dias trabalhados de plantão e, junto (#384), os dias em que a pessoa
    supervisiona o plantão (dos mesmos dias), na ordem. */
export function proximosPlantoes(m: Pick<MinhaEscala, 'dias' | 'plantoes'>, supervisiona: readonly string[] = []): ProximoPlantao[] {
  const nos = new Set(m.dias.map((d) => d.dia));
  const dias = [...new Set([...m.plantoes.map((d) => d.dia), ...supervisiona.filter((d) => nos.has(d))])].sort();
  return dias.map((dia) => ({ dia, d: m.plantoes.find((x) => x.dia === dia) ?? null, supervisiona: supervisiona.includes(dia) }));
}

/** Quantos dias a Sua semana mostra (hoje-colunas). */
export const DIAS_DA_SUA_SEMANA = 21;

/** Os dias da Sua semana: ontem e os 20 a partir de hoje (hoje é sempre a segunda coluna). A minha escala começa
    hoje: ontem vem da escala da equipe. */
export function diasDaSuaSemana(m: Pick<MinhaEscala, 'dias'>, hoje: string): string[] {
  return [somarDias(hoje, -1), ...m.dias.filter((d) => d.dia >= hoje).slice(0, DIAS_DA_SUA_SEMANA - 1).map((d) => d.dia)];
}

/** Um período de dias seguidos da minha escala (o primeiro e o último, AAAA-MM-DD). */
export interface PeriodoNaEscala {
  de: string;
  ate: string;
}

/** Junta os dias (em ordem) em períodos de dias seguidos. */
function emPeriodos(dias: readonly string[]): PeriodoNaEscala[] {
  const periodos: PeriodoNaEscala[] = [];
  for (const dia of dias) {
    const ultimo = periodos.at(-1);
    if (ultimo && somarDias(ultimo.ate, 1) === dia) ultimo.ate = dia;
    else periodos.push({ de: dia, ate: dia });
  }
  return periodos;
}

/** As férias pelo motivo escrito do dia ausente ("férias", "férias até 18/12"), nas duas escalas. */
const ehFerias = (d: DiaNaEscala) => d.estado === 'ausente' && /^f[ée]rias/i.test(d.motivo);

/**
 * As próximas folgas e as férias da minha escala (hoje-colunas), nos dias que ela olha (os 21 até o domingo): cada uma
 * em períodos de dias seguidos. Hoje conta. Além desses dias, o cliente não sabe de nada.
 */
export function folgasEFerias(m: Pick<MinhaEscala, 'dias' | 'hoje'>): { folgas: PeriodoNaEscala[]; ferias: PeriodoNaEscala[] } {
  const daqui = m.dias.filter((d) => d.dia >= m.hoje);
  return { folgas: emPeriodos(daqui.filter((d) => d.estado === 'folga').map((d) => d.dia)), ferias: emPeriodos(daqui.filter(ehFerias).map((d) => d.dia)) };
}

/** Uma semana da minha escala (de segunda a domingo; a primeira começa hoje, a última vai até o domingo, #328): a segunda, o período escrito ("1 a 6/12",
    "28/12 a 3/1"), os dias, quantos plantões, se é a de hoje e se começa recolhida. */
export interface SemanaDaMinhaEscala {
  segunda: string;
  periodo: string;
  dias: DiaNaEscala[];
  plantoes: number;
  atual: boolean;
  recolhida: boolean;
}

/** "1 a 6/12", "28/12 a 3/1" ou "21/12", do primeiro e do último dia. */
function periodo(de: string, ate: string): string {
  if (de === ate) return diaMes(de);
  return `${de.slice(0, 7) === ate.slice(0, 7) ? Number(de.slice(8, 10)) : diaMes(de)} a ${diaMes(ate)}`;
}

/**
 * Os dias da minha escala agrupados por semana, de segunda a domingo (a semana da escala da equipe). Começam abertas
 * as semanas com os 7 dias a partir de hoje (o que o bloco mostrava antes, #320); as seguintes, recolhidas.
 */
export function semanasDaMinhaEscala(dias: readonly DiaNaEscala[], hoje: string): SemanaDaMinhaEscala[] {
  const semanas: SemanaDaMinhaEscala[] = [];
  const ultimoAberto = somarDias(hoje, 6);
  for (const d of dias) {
    const segunda = segundaDaSemana(d.dia, hoje);
    let s = semanas.at(-1);
    if (!s || s.segunda !== segunda) {
      s = { segunda, periodo: '', dias: [], plantoes: 0, atual: d.dia <= hoje && hoje <= somarDias(segunda, 6), recolhida: d.dia > ultimoAberto };
      semanas.push(s);
    }
    s.dias.push(d);
    if (d.estado === 'trabalha' && d.plantao) s.plantoes++;
  }
  for (const s of semanas) s.periodo = periodo(s.dias[0].dia, s.dias.at(-1)!.dia);
  return semanas;
}

/** As equipes da pessoa, pelas permissões (como os blocos do Hoje): a da arte para quem atribui arte, a da edição para
    quem edita; a arte primeiro. */
export function equipesDaEscala(permissoes: readonly Permissao[]): EquipeDaEscala[] {
  return [...(permissoes.includes('producoes') ? (['arte'] as const) : []), ...(permissoes.includes('editar') ? (['edicao'] as const) : [])];
}

/** O endereço do Hoje com a Sua semana aberta (o link das mensagens do Teams). */
export const HASH_DA_SUA_SEMANA = '#/semana';
export const pedeASuaSemana = (hash: string): boolean => /^#\/semana\/?$/.test(hash);

/** A ordem da escala da equipe: você primeiro; os outros, na ordem de quem chama. */
export const ordemDaEquipe = <P>(pessoas: readonly P[], ehVoce: (p: P) => boolean): P[] => [...pessoas.filter(ehVoce), ...pessoas.filter((p) => !ehVoce(p))];

/** Uma linha da escala da equipe: a pessoa, se é você e os 7 dias da semana. */
export interface LinhaDaEscalaDaEquipe {
  nome: string;
  voce: boolean;
  dias: DiaNaEscala[];
}

/** A escala da equipe numa semana (de segunda a domingo), como a rota devolve. */
export interface EscalaDaEquipe {
  equipe: EquipeDaEscala;
  semana: string;
  dias: string[];
  linhas: LinhaDaEscalaDaEquipe[];
}
