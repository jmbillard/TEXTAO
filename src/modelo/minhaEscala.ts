/* Minha escala no Hoje (#320): a semana da pessoa (os 7 dias a partir de hoje: o turno, a folga, a ausência) e os
   próximos plantões do mês, e a escala da equipe por cima do Hoje. Dois lugares de onde o dia vem, no mesmo formato
   (DiaNaEscala): a escala da arte (`turnoDaArteNoDia`, a mesma d'A equipe hoje, #274) e a escala da edição (a da Pauta,
   `escalaNaPauta`, com as ausências). A regra do plantão é uma só para as duas. O dia é o de São Paulo. As regras sem
   tela, as mesmas no servidor e no navegador (só sintaxe que o Node apaga). */
import { horarioEntendido, lerHorario } from './escala.ts';
import { ehPlantao as ehFimDeSemana } from './prazo.ts';
import { diaEmSaoPaulo } from './pauta.ts';
import { nomeDaExcecao, type NoDiaDaArte } from './escalaDaArte.ts';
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

/** Os dias que a minha escala olha: de hoje até o fim do mês, e pelo menos os 7 da semana. */
export function diasDaMinhaEscala(hoje: string): string[] {
  const dias = [hoje];
  for (let d = somarDias(hoje, 1); dias.length < 7 || d.slice(0, 7) === hoje.slice(0, 7); d = somarDias(d, 1)) dias.push(d);
  return dias;
}

/** O dia pela escala da arte (`turnoDaArteNoDia`): o turno com as horas, a troca e o plantão marcados; a folga e o dia
    fora do padrão são folga; as férias, ausência (com o fim); sem padrão, sem escala. */
export function diaDaArte(n: NoDiaDaArte, dia: string): DiaNaEscala {
  if (n.trabalhou) {
    const inicio = n.inicio ? n.inicio.slice(11, 16) : null;
    const fim = n.fim ? n.fim.slice(11, 16) : null;
    return { dia, estado: 'trabalha', turno: n.turno.nome, inicio, fim, ilha: '', marca: n.motivo === 'padrao' ? '' : nomeDaExcecao(n.motivo), plantao: ehDiaDePlantao({ dia, turno: n.turno.nome, inicio, fim, marcado: n.motivo === 'plantao' }) };
  }
  if (n.motivo === 'ferias') return { dia, estado: 'ausente', motivo: n.excecao && n.excecao.ate > dia ? `férias até ${diaMes(n.excecao.ate)}` : 'férias' };
  if (n.motivo === 'sem-padrao') return { dia, estado: 'sem', motivo: '' };
  return { dia, estado: 'folga', motivo: '' };
}

/**
 * O dia pela escala da edição: a ausência vale por cima (`fora`: o motivo escrito, "DM", "férias até 12/12", ou "fora",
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

/** A minha escala no Hoje: o hoje (de São Paulo), a semana e os próximos plantões. */
export interface MinhaEscala {
  hoje: string;
  semana: DiaNaEscala[];
  plantoes: DiaNaEscala[];
}

/**
 * A semana (os 7 dias a partir de hoje) e os próximos plantões (os dias trabalhados de plantão, de hoje até o fim do
 * mês), dos dias da pessoa. O hoje é o de São Paulo. Sem escala em nenhum dia, null: o bloco não aparece.
 */
export function minhaEscala(dias: readonly DiaNaEscala[], agora: number = Date.now()): MinhaEscala | null {
  const hoje = diaEmSaoPaulo(agora);
  const daqui = [...dias].filter((d) => d.dia >= hoje).sort((a, b) => a.dia.localeCompare(b.dia));
  if (!daqui.some((d) => d.estado !== 'sem')) return null;
  const ate = somarDias(hoje, 6);
  return {
    hoje,
    semana: daqui.filter((d) => d.dia <= ate),
    plantoes: daqui.filter((d) => d.estado === 'trabalha' && d.plantao && d.dia.slice(0, 7) === hoje.slice(0, 7)),
  };
}

/** As equipes da pessoa, pelas permissões (como os blocos do Hoje): a da arte para quem atribui arte, a da edição para
    quem edita; a arte primeiro. */
export function equipesDaEscala(permissoes: readonly Permissao[]): EquipeDaEscala[] {
  return [...(permissoes.includes('producoes') ? (['arte'] as const) : []), ...(permissoes.includes('editar') ? (['edicao'] as const) : [])];
}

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
