/* O dia aberto da Pauta: a Edição e o Design lado a lado, cada equipe nos seus turnos. Regras puras, sem tela. */
import { nomeCurto, rubricaDoNome } from './cardResumido';
import type { DesignNaPauta } from './escalaNaPauta';
import { nomeComparavel } from './ligarPeloNome';
import { agoraNaRegua, ehDaPessoa, fimNaRegua, naRegua, resumoDaProducao, type ColunaDoDia, type LinhaDaPauta, type Turno } from './pauta';
import { designersDoDia, peloHorario } from './pautaNaSanfona';

export interface DesignerNoTurno {
  nome: string;
  turno: Turno | null;
  itens: LinhaDaPauta[];
  /** só no "Sem turno", no lugar do horário: "ausente" (ou o motivo) de quem falta, '' de quem só não está na escala */
  semHorario?: string;
}
export interface TurnoDoDesign {
  nome: string;
  designers: DesignerNoTurno[];
}
export interface Ausente {
  nome: string;
  motivo?: string;
}

/** O último cartão do Design: quem tem claquete e não trabalha no dia. */
export const SEM_TURNO = 'Sem turno';
const SEM_HORARIO = 'Sem horário';

/**
 * O Design do dia: um turno por nome, na ordem do dia, com quem trabalha nele (você primeiro) e as claquetes de cada um.
 * Quem não tem claquete só aparece com `comVazios` (para quem monta a pauta) ou quando é quem olha. Quem tem claquete e
 * não trabalha no dia vai para o "Sem turno", no fim; o ausente sem claquete sai em `ausentes`.
 */
export function designDoDia(claquetes: readonly LinhaDaPauta[], escala: readonly DesignNaPauta[], { voce, comVazios }: { voce: string | null | undefined; comVazios: boolean }): { turnos: TurnoDoDesign[]; ausentes: Ausente[] } {
  const comClaquete = new Map(designersDoDia(claquetes).filter((d) => d.designer).map((d) => [nomeComparavel(d.designer), d]));
  const turnos = new Map<string, DesignerNoTurno[]>();
  const por = (turno: string, d: DesignerNoTurno) => turnos.set(turno, [...(turnos.get(turno) ?? []), d]);
  const ausentes: Ausente[] = [];
  const noLugarDoHorario = new Map<string, string>();
  for (const p of escala) {
    const chave = nomeComparavel(p.nome);
    const dela = comClaquete.get(chave);
    if (p.ausente) {
      if (dela) noLugarDoHorario.set(chave, p.motivo ?? 'ausente');
      else ausentes.push({ nome: p.nome, motivo: p.motivo });
      continue;
    }
    if (!dela && !comVazios && !ehDaPessoa(p.nome, voce)) continue;
    por(p.turno || SEM_HORARIO, { nome: p.nome, turno: p.horario, itens: dela?.itens ?? [] });
    comClaquete.delete(chave);
  }
  for (const [chave, d] of comClaquete) por(SEM_TURNO, { nome: d.designer, turno: null, itens: d.itens, semHorario: noLugarDoHorario.get(chave) ?? '' });
  const comeca = (nome: string, ds: readonly DesignerNoTurno[]) => (nome === SEM_TURNO ? Infinity : Math.min(...ds.map((d) => (d.turno ? naRegua(d.turno.inicio) : Number.MAX_SAFE_INTEGER))));
  const euPrimeiro = (a: DesignerNoTurno, b: DesignerNoTurno) => Number(ehDaPessoa(b.nome, voce)) - Number(ehDaPessoa(a.nome, voce)) || peloHorario(a, b);
  return {
    turnos: [...turnos]
      .map(([nome, designers]) => ({ nome, designers: designers.sort(euPrimeiro), comeca: comeca(nome, designers) }))
      .sort((a, b) => (a.comeca === b.comeca ? 0 : a.comeca - b.comeca))
      .map(({ nome, designers }) => ({ nome, designers })),
    ausentes,
  };
}

/** Quantas claquetes diferentes estas pessoas têm: a de dois designers conta uma vez. */
export const quantasDistintas = (ds: readonly Pick<DesignerNoTurno, 'itens'>[]) => new Set(ds.flatMap((d) => d.itens.map((l) => l.id))).size;

/** Quantas artes da claquete são desta pessoa, só quando a claquete é de mais de um designer; null quando ninguém disse. A
    Produção (a praça) de um designer só é toda dele. */
export function artesDoDesigner(l: Pick<LinhaDaPauta, 'producoes'>, designer: string): number | null {
  const producoes = l.producoes ?? [];
  if (new Set(producoes.flatMap((p) => p.designers.map(nomeComparavel))).size < 2) return null;
  const eu = nomeComparavel(designer);
  const n = producoes.reduce((soma, p) => {
    if (p.designers.length === 1) return soma + (nomeComparavel(p.designers[0]) === eu ? (p.artes ?? 0) : 0);
    return soma + Object.entries(p.artesDe ?? {}).reduce((s, [nome, q]) => s + (nomeComparavel(nome) === eu ? q : 0), 0);
  }, 0);
  return n || null;
}

/** Como cada pessoa do dia é chamada: o primeiro nome; com xará, a inicial do último ("Lara P."); com a mesma inicial, o
    último nome inteiro ("Lara Pires"); e, se nem assim, o nome todo. */
export function comoChamar(nomes: readonly string[]): ReadonlyMap<string, string> {
  const formas = [(n: string) => nomeCurto(n), rubricaDoNome, (n: string) => [...new Set([nomeCurto(n), n.trim().split(/\s+/).at(-1)!])].join(' ')];
  const todos = [...new Set(nomes)];
  const escritos = formas.map((forma) => {
    const contas = new Map<string, number>();
    for (const n of todos) contas.set(forma(n), (contas.get(forma(n)) ?? 0) + 1);
    return (n: string) => (contas.get(forma(n)) === 1 ? forma(n) : null);
  });
  return new Map(todos.map((n) => [n, escritos.reduce<string | null>((achado, tentar) => achado ?? tentar(n), null) ?? n]));
}

/** Quanto do turno já passou, de 0 a 1; null fora dele (a conta do `noArAgora`). */
export function andamentoDoTurno(dia: string, turno: Turno | null, agora: number): number | null {
  const m = agoraNaRegua(dia, agora);
  if (!turno || m === null) return null;
  const [de, ate] = [naRegua(turno.inicio), fimNaRegua(turno)];
  return m >= de && m < ate ? (m - de) / (ate - de) : null;
}

/** As claquetes de uma coluna, também as que ainda estão no rascunho: a conta bate com o que se vê. */
export const claquetesDaColuna = (c: Pick<ColunaDoDia, 'itens'>) => c.itens.filter((l) => l.tipo === 'claquete');

/** A praça de todas as claquetes, quando é uma só: vai uma vez na cabeça do turno, e não em cada claquete. */
export function pracaDeTodas(colunas: readonly Pick<ColunaDoDia, 'itens'>[]): string | null {
  const pracas = new Set(colunas.flatMap(claquetesDaColuna).flatMap((l) => resumoDaProducao(l.producoes)?.pracas ?? []));
  return pracas.size === 1 ? [...pracas][0] : null;
}

/** As claquetes sem editor de hoje em diante: as do dia aberto primeiro, depois as dos outros dias. */
export const semEditorPorDia = (linhas: readonly LinhaDaPauta[], hoje: string, aberto: string) =>
  linhas.filter((l) => l.tipo === 'claquete' && !l.editor && l.dia >= hoje).sort((a, b) => Number(b.dia === aberto) - Number(a.dia === aberto) || a.dia.localeCompare(b.dia));
