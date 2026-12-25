/* A Agenda da fila na sanfona da semana (#379; #455, a forma em colunas da mesma peça da Pauta, `SanfonaDaSemana`).
   As regras puras do dia: a Conta de cada dia e o designer no minicard. Só sintaxe que o Node apaga. */
import { claqueteDaPraca, pracaDaSigla, pracasRegistradas, type Praca } from './pracas.ts';

/** A chave antiga dos dias da Agenda abertos ou fechados (#413: { "2026-12-01": true }). #455: nas colunas, todos os
    dias ficam abertos e a tela não lê nem grava mais a chave; o servidor só continua aceitando o que uma aba aberta
    antes da troca ainda manda. */
export const CHAVE_DOS_DIAS_DA_AGENDA = 'agenda.dias';
const DIAS_NO_MAXIMO = 300;
const ehDia = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(k);
const ehMapaDeDias = (valor: unknown): valor is Record<string, boolean> =>
  !!valor && typeof valor === 'object' && !Array.isArray(valor) && Object.keys(valor).length <= DIAS_NO_MAXIMO && Object.entries(valor).every(([k, v]) => ehDia(k) && typeof v === 'boolean');

/** A recusa dos dias lembrados: '' quando vale (o mapa do dia para aberto, também vazio). */
export const recusaDosDiasDaAgenda = (valor: unknown): string => (ehMapaDeDias(valor) ? '' : 'Dias inválidos: mande o mapa de cada dia (AAAA-MM-DD) para aberto (true) ou fechado (false).');

/** O designer no minicard: o primeiro designer do card (o avatar com as iniciais e o primeiro nome) e todos, para o
    título. Sem designer, nada (o card não mostra nada no lugar do avatar). */
export function designerDoMinicard(designers: readonly string[] | undefined): { nome: string; primeiro: string; todos: string } | null {
  const nomes = (designers ?? []).map((d) => d.trim()).filter(Boolean);
  if (!nomes.length) return null;
  return { nome: nomes[0], primeiro: nomes[0].split(/\s+/)[0], todos: nomes.join(', ') };
}

/** O nome no card da Agenda com a praça escrita pela regra dela na Configuração (" SP" no fim, "RIO " na frente; o G5,
    nada), uma vez só: a mesma claquete em duas praças são dois cards, e o nome diz qual é qual. */
export function nomeComAPraca(nome: string, sigla: string, pracas: readonly Praca[] = pracasRegistradas()): string {
  const praca = pracaDaSigla(pracas, sigla);
  return praca ? claqueteDaPraca(nome, praca) : nome;
}

/** O nome inteiro como o card da Agenda o escreve, para a busca: com a praça, o código das versões e o selo. */
export const nomeInteiroNaAgenda = (nome: string, praca: string, codigo: string, selo: string): string => [nomeComAPraca(nome, praca), codigo, selo].filter(Boolean).join(' ');

/** O nome no card da Agenda em duas partes: a cabeça, que pode ser encurtada, e o fim, que fica sempre à vista (da
    data em diante; sem data, o código ou a letra do fim). */
export function partesDoNome(nome: string): { cabeca: string; fim: string } {
  const data = /\d{1,2}[/-]\d{1,2}(?!.*\d{1,2}\/\d{1,2}).*$/.exec(nome);
  const codigo = data ? null : /(?<=[\s_])(\([^()]*\)|[A-Z]{1,3})$/.exec(nome);
  const i = (data ?? codigo)?.index ?? nome.length;
  return { cabeca: nome.slice(0, i), fim: nome.slice(i) };
}

/** A Conta do dia: quantos cards ele tem, e o que ela conta para o leitor de tela. */
export const contaDoDiaDaAgenda = (n: number): { n: number; rotulo: string } => ({ n, rotulo: `${n} ${n === 1 ? 'card' : 'cards'}` });
