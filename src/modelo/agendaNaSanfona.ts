/* A Agenda da fila na sanfona da semana (#379; #413, a forma empilhada da mesma peça da Pauta, `SanfonaDaSemana`).
   As regras puras do dia: se ele está aberto (os dias que passaram começam fechados; hoje e os que vêm, abertos; o que
   a pessoa muda fica lembrado, por pessoa), a Conta de cada dia e o designer no minicard. Só sintaxe que o Node apaga. */

/** A chave das preferências da pessoa com os dias da Agenda que ela abriu ou fechou (#413): { "2026-12-01": true }
    (true, aberto); sem a chave, cada um como começa (`diaAbertoNaAgenda`). */
export const CHAVE_DOS_DIAS_DA_AGENDA = 'agenda.dias';
const DIAS_NO_MAXIMO = 300;
/** Quantos dias para trás o lembrado fica (mais que isso sai da lista, para ela não crescer). */
const DIAS_LEMBRADOS_PARA_TRAS = 31;
const ehDia = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(k);
const ehMapaDeDias = (valor: unknown): valor is Record<string, boolean> =>
  !!valor && typeof valor === 'object' && !Array.isArray(valor) && Object.keys(valor).length <= DIAS_NO_MAXIMO && Object.entries(valor).every(([k, v]) => ehDia(k) && typeof v === 'boolean');

/** A recusa dos dias lembrados: '' quando vale (o mapa do dia para aberto, também vazio). */
export const recusaDosDiasDaAgenda = (valor: unknown): string => (ehMapaDeDias(valor) ? '' : 'Dias inválidos: mande o mapa de cada dia (AAAA-MM-DD) para aberto (true) ou fechado (false).');

/** Os dias que a pessoa abriu ou fechou; o lembrado que já não vale conta como nenhum. */
export const diasDaAgendaDe = (preferencias: Record<string, unknown> | undefined): Record<string, boolean> => {
  const lembrados = preferencias?.[CHAVE_DOS_DIAS_DA_AGENDA];
  return ehMapaDeDias(lembrados) ? { ...lembrados } : {};
};

const somarDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** O dia começa aberto? Hoje e os que vêm; o que passou começa fechado. */
const abertoDeInicio = (dia: string, hoje: string) => dia >= hoje;

/** O dia está aberto: como a pessoa deixou, ou, sem escolha, como começa. */
export const diaAbertoNaAgenda = (dia: string, hoje: string, lembrados: Readonly<Record<string, boolean>>): boolean => lembrados[dia] ?? abertoDeInicio(dia, hoje);

/** Os dias lembrados com a escolha nova: a igual ao começo sai (não precisa lembrar), e os dias de mais de um mês para
    trás também, para a lista não crescer. */
export function lembrarODiaDaAgenda(lembrados: Readonly<Record<string, boolean>>, dia: string, aberto: boolean, hoje: string): Record<string, boolean> {
  const limite = somarDias(hoje, -DIAS_LEMBRADOS_PARA_TRAS);
  const novos: Record<string, boolean> = {};
  for (const [d, v] of Object.entries(lembrados)) if (d >= limite) novos[d] = v;
  if (aberto === abertoDeInicio(dia, hoje)) delete novos[dia];
  else novos[dia] = aberto;
  return novos;
}

/** O designer no minicard: o primeiro designer do card (o avatar com as iniciais e o primeiro nome) e todos, para o
    título. Sem designer, nada (o card não mostra nada no lugar do avatar). */
export function designerDoMinicard(designers: readonly string[] | undefined): { nome: string; primeiro: string; todos: string } | null {
  const nomes = (designers ?? []).map((d) => d.trim()).filter(Boolean);
  if (!nomes.length) return null;
  return { nome: nomes[0], primeiro: nomes[0].split(/\s+/)[0], todos: nomes.join(', ') };
}

/** A Conta do dia: quantos cards ele tem, e o que ela conta para o leitor de tela. */
export const contaDoDiaDaAgenda = (n: number): { n: number; rotulo: string } => ({ n, rotulo: `${n} ${n === 1 ? 'card' : 'cards'}` });
