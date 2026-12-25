/* O dia aberto da Pauta da edição na sanfona da semana (#378): os turnos (um cartão por turno, um bloco por editor),
   as claquetes do dia (a Conta de cada dia), o painel "Designers do dia" e a linha da produção da claquete. Regras
   puras, sem tela; só sintaxe que o Node apaga. */
import { PERIODOS, artesNaClaquete, ehDaPessoa, fimNaRegua, naRegua, periodoDoTurno, resumoDaProducao, type ColunaDoDia, type LinhaDaPauta, type ProducaoNaPauta, type Turno } from './pauta.ts';
import { naEscala, type EscalaNaPauta } from './escalaNaPauta.ts';
import { horarioEntendido, lerHorario, type TurnoDaEscala } from './escala.ts';
import { turnoDoHorario } from './turnos.ts';
import type { Etapa } from './producao.ts';

/** Um turno do dia: o nome da escala ('' quando ela não diz), o horário (de quem começa antes a quem sai depois), os
    editores (você primeiro) e quantas claquetes eles têm. */
export interface TurnoNaSanfona {
  nome: string;
  horario: string;
  editores: ColunaDoDia[];
  n: number;
}

const escrito = (t: Turno) => `${t.inicio}${t.fim ? `–${t.fim}` : ''}`;
// a conta é a do que a tela mostra a quem olha, também o que só está no rascunho
const claquetes = (c: ColunaDoDia) => c.itens.filter((l) => l.tipo === 'claquete').length;

const comparavel = (nome: string) => nome.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/**
 * Os turnos do dia: os editores agrupados pelo nome do turno na escala do dia; quem não está na escala (ou está sem o
 * nome do turno) vai para o turno da edição da Configuração que contém a hora em que ele começa (turnoDoHorario, #399:
 * 4h na Madrugada das 22h às 6h; com dois, o que começou por último: 21h na Noite das 20h) ou, quando nenhum contém,
 * para o de início mais próximo (#397). Sem turno com horário na lista, o período em
 * que o turno começa (a regra da Semana com um dia por coluna, #98: manhã, tarde, noite, madrugada). O mesmo nome é o
 * mesmo cartão. Na ordem do dia
 * (das 6h às 6h, pela régua do Dia); sem horário, no fim, sem nome. O que sobrou sem editor fica de fora (é o cartão
 * "Sobrou · sem editor").
 */
export function turnosDoDia(colunas: readonly ColunaDoDia[], o: { dia: string; escala?: readonly EscalaNaPauta[]; turnos?: readonly TurnoDaEscala[]; voce: string | null | undefined }): TurnoNaSanfona[] {
  const grupos = new Map<string, { nome: string; editores: ColunaDoDia[] }>();
  for (const c of colunas) {
    if (!c.editor) continue;
    const daEscala = naEscala(o.escala, o.dia, c.editor)?.turno ?? '';
    const daLista = daEscala || !c.turno ? '' : (turnoDoHorario(c.turno.inicio, o.turnos ?? [])?.nome ?? '');
    const periodo = periodoDoTurno(c.turno);
    const doPeriodo = periodo === 'sem-horario' ? '' : (PERIODOS.find((p) => p.id === periodo)?.nome ?? '');
    const nome = daEscala || daLista || doPeriodo.charAt(0).toUpperCase() + doPeriodo.slice(1);
    const chave = nome ? `n:${comparavel(nome)}` : 'sem-horario';
    if (!grupos.has(chave)) grupos.set(chave, { nome, editores: [] });
    grupos.get(chave)!.editores.push(c);
  }
  const turnos = [...grupos.values()].map(({ nome, editores }) => {
    const comTurno = editores.flatMap((c) => (c.turno ? [c.turno] : []));
    const cedo = [...comTurno].sort((a, b) => naRegua(a.inicio) - naRegua(b.inicio))[0];
    const tarde = [...comTurno].sort((a, b) => fimNaRegua(b) - fimNaRegua(a))[0];
    const horario = cedo ? escrito({ inicio: cedo.inicio, fim: tarde.fim }) : 'sem horário';
    // você primeiro; os outros na ordem do dia
    const ordem = [...editores.filter((c) => ehDaPessoa(c.editor, o.voce)), ...editores.filter((c) => !ehDaPessoa(c.editor, o.voce))];
    return { nome, horario, editores: ordem, n: editores.reduce((s, c) => s + claquetes(c), 0), inicio: cedo ? naRegua(cedo.inicio) : Infinity };
  });
  return turnos.sort((a, b) => a.inicio - b.inicio).map(({ inicio: _, ...t }) => t);
}

/** A ordem das pessoas num turno, a das `colunasDoDia`: quem entra antes, quem sai antes e o nome. */
export function peloHorario(a: { nome: string; turno: Turno | null }, b: { nome: string; turno: Turno | null }): number {
  const porNome = a.nome.localeCompare(b.nome, 'pt-BR');
  if (!a.turno || !b.turno) return a.turno ? -1 : b.turno ? 1 : porNome;
  return naRegua(a.turno.inicio) - naRegua(b.turno.inicio) || fimNaRegua(a.turno) - fimNaRegua(b.turno) || porNome;
}

/**
 * As colunas do dia com os editores escalados que ainda não têm nada (#424): para quem monta a pauta, o bloco vazio de
 * cada um recebe a claquete do "para escalar" (só sem o Teable). Os escalados vêm da escala do dia publicado (`escala`), com o horário
 * da posição (quando o PROMeiro o entende), e entram na ordem dele; o que sobrou sem editor fica no fim.
 */
export function comOsEscalados(colunas: readonly ColunaDoDia[], escala: readonly EscalaNaPauta[] | undefined, dia: string): ColunaDoDia[] {
  const ja = new Set(colunas.map((c) => comparavel(c.editor)));
  const vazios: ColunaDoDia[] = [];
  for (const e of escala ?? []) {
    if (e.dia !== dia || !e.editor.trim() || ja.has(comparavel(e.editor))) continue;
    ja.add(comparavel(e.editor));
    const h = lerHorario(e.horario);
    vazios.push({ editor: e.editor, turno: horarioEntendido(h) ? { inicio: h.inicio, fim: h.fim } : null, itens: [], infos: [], avisos: [] });
  }
  if (!vazios.length) return [...colunas];
  return [...colunas, ...vazios].sort((a, b) => Number(!a.editor) - Number(!b.editor) || peloHorario({ nome: a.editor, turno: a.turno }, { nome: b.editor, turno: b.turno }));
}

/** As claquetes do dia (a Conta da sanfona): de todos os editores e, com `comSobra`, do que sobrou sem editor. */
export const claquetesDoDia = (linhas: readonly LinhaDaPauta[], dia: string, comSobra: boolean) => linhas.filter((l) => l.dia === dia && l.tipo === 'claquete' && (comSobra || l.editor));

/** Um designer no painel "Designers do dia" ('' é "sem designer") e as claquetes dele. */
export interface DesignerDoDia {
  designer: string;
  itens: LinhaDaPauta[];
}

/**
 * O painel "Designers do dia": cada designer (pelo nome) com as claquetes das Produções dele, em qualquer etapa (a
 * claquete na Entrada que já tem designer vai para ele); a claquete com dois designers aparece com cada um; a sem
 * designer (ou sem Produção) em "sem designer", no fim.
 */
export function designersDoDia(itens: readonly LinhaDaPauta[]): DesignerDoDia[] {
  const de = new Map<string, LinhaDaPauta[]>();
  for (const l of itens) {
    if (l.tipo !== 'claquete') continue;
    const designers = [...new Set((l.producoes ?? []).filter((p) => p.etapa !== 'arquivada').flatMap((p) => p.designers.map((d) => d.trim()).filter(Boolean)))];
    for (const d of designers.length ? designers : ['']) de.set(d, [...(de.get(d) ?? []), l]);
  }
  return [...de]
    .sort(([a], [b]) => (!a || !b ? (a ? -1 : b ? 1 : 0) : a.localeCompare(b, 'pt-BR')))
    .map(([designer, ls]) => ({ designer, itens: ls }));
}

/**
 * A linha da produção da claquete, depois da etapa: na Entrada, só o designer (quando já tem); nas outras, as artes
 * (com as prontas), os designers e as praças. Sem Produção, null ("sem card").
 */
export function partesDaProducaoNaPauta(producoes: readonly ProducaoNaPauta[] | undefined): { etapa: Etapa; partes: string[] } | null {
  const r = resumoDaProducao(producoes);
  if (!r) return null;
  if (r.etapa === 'entrada') return { etapa: r.etapa, partes: r.designers.length ? [r.designers.join(', ')] : [] };
  return { etapa: r.etapa, partes: [artesNaClaquete(r.artes, r.prontas, r.etapa), r.designers.join(', '), r.pracas.join(' · ')].filter(Boolean) };
}

const esperaPublicar = (l: LinhaDaPauta) => !!l.noRascunho && l.tipo === 'claquete' && !!l.editor;
/** As claquetes que esperam publicar (#589): as que o rascunho pôs com um editor (a sem editor ainda está para escalar),
    por dia, de hoje em diante, na ordem dos dias, cada uma uma vez. */
export function noRascunhoPorDia(linhas: readonly LinhaDaPauta[], hoje: string): { dia: string; claquetes: string[] }[] {
  const porDia = new Map<string, Set<string>>();
  for (const l of linhas) if (esperaPublicar(l) && l.dia >= hoje) porDia.set(l.dia, (porDia.get(l.dia) ?? new Set()).add(l.texto));
  return [...porDia].sort(([a], [b]) => a.localeCompare(b)).map(([dia, cs]) => ({ dia, claquetes: [...cs] }));
}

/**
 * O dia em que o Montar a pauta abre pela Pauta (#589): o dia aberto, quando tem claquete no rascunho; senão o primeiro
 * dia, de hoje em diante, com claquete no rascunho; senão '' (o Montar abre em amanhã, como sempre). Sem isso, quem
 * escalava hoje pelo "para escalar" caía no rascunho de amanhã e publicava o dia errado.
 */
export function diaDoMontar(linhas: readonly LinhaDaPauta[], aberto: string, hoje: string): string {
  if (linhas.some((l) => esperaPublicar(l) && l.dia === aberto)) return aberto;
  return noRascunhoPorDia(linhas, hoje)[0]?.dia ?? '';
}
