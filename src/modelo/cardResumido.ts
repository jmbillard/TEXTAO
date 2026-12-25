/* O card resumido da Agenda da fila (#241): o card aberto universal (#233) reduzido ao resumo. As regras sem tela: o
   rótulo de cada seção das pessoas (o plural só com mais de uma), as datas do cabeçalho (quando entrou e quando foi
   entregue; o que não saiu mostra o prazo e quantos dias faltam) e quem revisou ("você", quando foi a própria pessoa). */

import { nomeComparavel } from './ligarPeloNome';
import { atrasou, diaComASemana, diaEHoraDoPrazo, ehPrazo, horaCurta } from './prazo';

export type PapelNoResumo = 'redator' | 'editor' | 'designer';
const NOMES: Record<PapelNoResumo, [string, string]> = { redator: ['Redator', 'Redatores'], editor: ['Editor', 'Editores'], designer: ['Designer', 'Designers'] };

/** O rótulo da seção das pessoas: "Redator", e "Redatores" só quando há mais de um. */
export const papelNoPlural = (papel: PapelNoResumo, n: number) => NOMES[papel][n > 1 ? 1 : 0];

/** Um instante ISO como o cabeçalho escreve, em São Paulo: "ter 24/11 · 9h40". Vazio quando não é uma data. */
export function instanteEscrito(iso: string | null | undefined): string {
  if (!iso || Number.isNaN(Date.parse(iso))) return '';
  const { dia, hora } = diaEHoraDoPrazo(iso);
  return `${diaComASemana(dia)} · ${horaCurta(hora)}`;
}

/** O dia (AAAA-MM-DD) de São Paulo de um instante. */
const diaDe = (t: number) => diaEHoraDoPrazo(new Date(t).toISOString()).dia;
const DIA_MS = 86_400_000;

/** Quanto falta para o prazo, pelos dias do calendário de São Paulo: "faltam 2 dias", "falta 1 dia", "hoje" (até a hora
    dele) e "atrasou" (passou a hora). */
export function faltaParaOPrazo(prazo: string, agora: number = Date.now()): { texto: string; atrasou: boolean } {
  if (atrasou({ prazo, etapa: '' }, agora)) return { texto: 'atrasou', atrasou: true };
  const dias = Math.round((Date.parse(`${diaDe(Date.parse(prazo))}T12:00:00Z`) - Date.parse(`${diaDe(agora)}T12:00:00Z`)) / DIA_MS);
  if (dias <= 0) return { texto: 'hoje', atrasou: false };
  return { texto: dias === 1 ? 'falta 1 dia' : `faltam ${dias} dias`, atrasou: false };
}

/** As datas do cabeçalho do card resumido: quando entrou e, se saiu, quando foi entregue; o que não saiu não diz
    "entregue" e, com prazo, mostra o prazo (sempre o dia com a semana, "ter 1/12 · 15h") e quanto falta. */
export function datasDoResumo(c: { entrada: string; entrega: string | null | undefined; prazo: string | null | undefined }, agora: number = Date.now()): { entrou: string; entregue: string; prazo: { quando: string; falta: string; atrasou: boolean } | null } {
  const entregue = instanteEscrito(c.entrega);
  const prazo =
    !entregue && c.prazo && ehPrazo(c.prazo)
      ? (() => {
          const f = faltaParaOPrazo(c.prazo, agora);
          // o dia escrito sempre com a semana: o "hoje" e o "amanhã" ficam para o quanto falta
          return { quando: instanteEscrito(c.prazo), falta: f.texto, atrasou: f.atrasou };
        })()
      : null;
  return { entrou: instanteEscrito(c.entrada), entregue, prazo };
}

/** Quem revisou, como a rubrica do título: o primeiro nome e a inicial do último ("Jean B."), ou "você". */
export function quemRevisou(p: { nome: string; email: string } | null | undefined, eu: string): string {
  if (!p?.nome.trim()) return '';
  if (eu && p.email && p.email.toLowerCase() === eu.toLowerCase()) return 'você';
  return rubricaDoNome(p.nome);
}

/** A rubrica à mão: o primeiro nome e a inicial do último ("Jean B."). */
export function rubricaDoNome(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  return partes.length > 1 ? `${partes[0]} ${partes[partes.length - 1][0].toUpperCase()}.` : (partes[0] ?? '');
}

/** O nome curto do app: o primeiro nome ou, para quem tem xará no dia, a rubrica ("Bia A."). */
export const nomeCurto = (nome: string, xara = false) => (xara ? rubricaDoNome(nome) : nome.trim().split(/\s+/)[0]);

/** Os primeiros nomes de mais de uma pessoa entre os `nomes` (a mesma pessoa repetida não é xará). */
export function xarasDe(nomes: readonly string[]): ReadonlySet<string> {
  const pessoas = [...new Set(nomes.map((n) => n.trim().replace(/\s+/g, ' ')).filter(Boolean))].map((n) => nomeCurto(n));
  return new Set(pessoas.filter((n, i) => pessoas.indexOf(n) !== i));
}
/** O nome curto de quem está no dia, dados os xarás dele. */
export const nomeNoDia = (nome: string, xaras: ReadonlySet<string>) => nomeCurto(nome, xaras.has(nomeCurto(nome)));

/** Uma pessoa do card: o nome, o e-mail (a cor da bolinha) e o papel (o balão). */
export interface PessoaPeloNome {
  nome: string;
  email: string;
  papel: string;
}
/** A pessoa pelo nome (sem caixa e acento), com o e-mail e o papel que o PROMeiro sabe: a do papel pedido primeiro;
    sem ninguém com o nome, só o nome e o papel pedido. O card universal (#233) e o resumido (#241). */
export function pessoaPeloNome(pessoas: readonly PessoaPeloNome[], nome: string, papel: string): PessoaPeloNome {
  const mesmo = (x: PessoaPeloNome) => nomeComparavel(x.nome) === nomeComparavel(nome);
  const p = pessoas.find((x) => mesmo(x) && (!x.papel || x.papel === papel)) ?? pessoas.find(mesmo);
  return { nome: p?.nome ?? nome, email: p?.email ?? '', papel: p?.papel ?? papel };
}
