/* O prazo sugerido (#293): a equipe não costuma preencher o prazo, e o PROMeiro propõe um, para aceitar com um toque.
   A regra: o dia de exibição menos a folga típica, a mediana do tempo (em dias de São Paulo) entre a entrega e a
   exibição nos cards já entregues parecidos. É só uma proposta: nunca vira prazo sozinha, não conta nas listas, no
   Hoje nem no Trello até alguém aceitar. O mesmo módulo serve ao servidor e ao navegador: só sintaxe que o Node apaga. */
import { HORAS_DO_PRAZO, HORA_PADRAO, diaEHoraDoPrazo, ehDia, ehPlantao, prazoDe } from './prazo.ts';
import { nomeComparavel } from './ligarPeloNome.ts';

/** Um card já entregue do histórico, como a regra precisa dele. */
export interface EntregaDoHistorico {
  praca: string;
  /** a complexidade pelo nome (BAIXA, MÉDIA, ALTA); null sem ela */
  complexidade: string | null;
  /** as artes a produzir; null sem a lista */
  artes: number | null;
  /** o instante da entrega (ISO) */
  entregaEm: string;
  /** o dia em que foi ao ar (AAAA-MM-DD) */
  exibe: string;
}

/** O card para o qual se sugere o prazo. */
export interface CardParaSugerir {
  praca: string;
  complexidade?: string | null;
  artes: number | null;
  exibe?: string | null;
  prazo?: string | null;
  etapa: string;
}

const DIA_MS = 86_400_000;
const dias = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / DIA_MS);
const somar = (dia: string, n: number) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * DIA_MS).toISOString().slice(0, 10);

/** A maior folga que conta: a entrega mais de um mês antes da exibição é a do dado torto (a exibição de outra vez). */
export const FOLGA_MAXIMA = 30;

/** A folga de uma entrega: quantos dias (de São Paulo) ela veio antes da exibição; null quando não dá para contar ou não
    faz sentido (entregue depois de ir ao ar, ou mais de `FOLGA_MAXIMA` dias antes). */
export function folgaEmDias(entregaEm: string, exibe: string): number | null {
  if (!ehDia(exibe) || Number.isNaN(Date.parse(entregaEm))) return null;
  const f = dias(diaEHoraDoPrazo(entregaEm).dia, exibe);
  return f >= 0 && f <= FOLGA_MAXIMA ? f : null;
}

/** A mediana; no número par, a maior das duas do meio (a folga maior: o prazo mais cedo, do lado seguro). */
function mediana(xs: number[]): number {
  const o = [...xs].sort((a, b) => a - b);
  return o[Math.floor(o.length / 2)];
}

/** Quantos parecidos bastam para um grupo valer; com menos, o grupo alarga (só a praça, depois todos). */
export const PARECIDOS_QUE_BASTAM = 3;

/** A faixa do número de artes ("parecido": 1, 2–3, 4–6, 7 ou mais); null sem a lista. */
export function faixaDeArtes(n: number | null): number | null {
  if (n === null || !Number.isFinite(n) || n < 1) return null;
  return n <= 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4;
}

const comparavel = (s: string | null | undefined) => nomeComparavel(s ?? '');

/** Uma entrega do histórico já com a folga contada e as chaves dos grupos, para os cards da mesma leitura. */
interface EntregaContada {
  f: number;
  praca: string;
  complexidade: string;
  faixa: number | null;
}
type FolgaTipica = { dias: number; grupo: 'parecidos' | 'praca' | 'todos'; n: number } | null;

/* A tela de produções sugere o prazo de todos os cards abertos com o mesmo histórico: a folga de cada entrega (o dia de
   São Paulo, caro de contar) é contada uma vez por histórico, e a folga típica uma vez por grupo (a praça, a
   complexidade e a faixa de artes). Antes, cada card refazia a conta das entregas todas, e a leitura da tela levava
   minutos com o histórico de 180 dias. Guardado pelo próprio histórico (o mesmo array): um histórico novo conta de novo. */
const contadas = new WeakMap<readonly EntregaDoHistorico[], { entregas: EntregaContada[]; tipicas: Map<string, FolgaTipica> }>();

function contadasDe(historico: readonly EntregaDoHistorico[]) {
  let c = contadas.get(historico);
  if (!c) {
    const entregas = historico.flatMap((e) => {
      const f = folgaEmDias(e.entregaEm, e.exibe);
      return f === null ? [] : [{ f, praca: comparavel(e.praca), complexidade: comparavel(e.complexidade), faixa: faixaDeArtes(e.artes) }];
    });
    c = { entregas, tipicas: new Map() };
    contadas.set(historico, c);
  }
  return c;
}

/** A folga típica do card: a mediana das folgas do grupo mais estreito que basta (os parecidos, só a praça, todos). */
export function folgaTipica(card: CardParaSugerir, historico: readonly EntregaDoHistorico[]): FolgaTipica {
  const { entregas, tipicas } = contadasDe(historico);
  const praca = comparavel(card.praca);
  const complexidade = comparavel(card.complexidade);
  const faixa = faixaDeArtes(card.artes);
  const chave = `${praca}|${complexidade}|${faixa}`;
  if (tipicas.has(chave)) return tipicas.get(chave) ?? null;
  const grupos = [
    { grupo: 'parecidos' as const, vale: !!complexidade && faixa !== null, filtro: (e: EntregaContada) => e.praca === praca && e.complexidade === complexidade && e.faixa === faixa },
    { grupo: 'praca' as const, vale: !!praca, filtro: (e: EntregaContada) => e.praca === praca },
  ];
  let tipica: FolgaTipica = null;
  for (const g of grupos) {
    if (!g.vale) continue;
    const fs = entregas.filter(g.filtro).map((x) => x.f);
    if (fs.length >= PARECIDOS_QUE_BASTAM) {
      tipica = { dias: mediana(fs), grupo: g.grupo, n: fs.length };
      break;
    }
  }
  if (!tipica && entregas.length) tipica = { dias: mediana(entregas.map((x) => x.f)), grupo: 'todos', n: entregas.length };
  tipicas.set(chave, tipica);
  return tipica;
}

/**
 * O prazo sugerido do card (o instante ISO, às 18h de São Paulo), ou null: sem a exibição (ou com ela já passada), com
 * prazo, entregue ou sem nenhuma entrega no histórico. O dia que cai no fim de semana (o plantão) volta para a sexta.
 * A sugestão nunca nasce vencida (#563): o que já passou de hoje vai para o próximo horário que ainda vale (as 20h de
 * hoje e, depois delas, as 18h do próximo dia útil), e nunca para o fim de semana.
 * @param hoje o dia de hoje em São Paulo (AAAA-MM-DD)
 * @param agora o instante de agora (ms), para o horário que já passou
 */
export function prazoSugerido(card: CardParaSugerir, historico: readonly EntregaDoHistorico[], hoje: string, agora: number = Date.now()): string | null {
  if (card.prazo || card.etapa === 'entregue' || !card.exibe || !ehDia(card.exibe) || card.exibe < hoje) return null;
  const folga = folgaTipica(card, historico);
  if (!folga) return null;
  let dia = somar(card.exibe, -folga.dias);
  while (ehPlantao(dia)) dia = somar(dia, -1);
  if (dia < hoje) dia = hoje;
  return primeiroQueVale(dia, agora);
}

/** O prazo do dia às 18h se ainda não venceu; senão a próxima das horas do seletor que vale hoje; senão as 18h do próximo
    dia útil. O dia que cai no fim de semana também segue para o próximo dia útil. */
function primeiroQueVale(dia: string, agora: number): string | null {
  const vale = (p: string | null): p is string => !!p && Date.parse(p) > agora;
  if (!ehPlantao(dia)) {
    const padrao = prazoDe(dia, HORA_PADRAO);
    if (vale(padrao)) return padrao;
    const depois = HORAS_DO_PRAZO.map((h) => prazoDe(dia, h)).find((p) => p !== padrao && vale(p));
    if (depois) return depois;
  }
  let proximo = somar(dia, 1);
  while (ehPlantao(proximo)) proximo = somar(proximo, 1);
  return primeiroQueVale(proximo, agora);
}
