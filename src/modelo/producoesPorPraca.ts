/* A tela de produções (#109): as Produções abertas num bloco por praça (#119), com as colunas Entrada · Produzindo ·
   Entregue. Aqui fica o que é puro: o que o card mostra, o bloco de cada praça (na ordem das praças da Configuração) e
   a ordem dos cards (o prazo e, no mesmo prazo, a prioridade ALTA primeiro; #222: o prazo é só o definido). O servidor monta a lista a partir das
   Produções do PROMeiro, sem ler o Trello; o navegador só desenha. O mesmo módulo serve aos dois: só sintaxe que o
   Node apaga. */
import type { CampanhaDoCard } from './campanhas.ts';
import { pracaSemOpcaoDoCard, pracasRegistradas, type Praca } from './pracas.ts';
import type { VersoesDaChamada } from './versoesDoRoteiro.ts';
import type { Versao } from './pauta.ts';

/** As colunas do bloco, na ordem do fluxo. */
export const COLUNAS_DO_BLOCO = ['entrada', 'produzindo', 'entregue'] as const;
export type ColunaDoBloco = (typeof COLUNAS_DO_BLOCO)[number];
export const ROTULO_DA_COLUNA: Record<ColunaDoBloco, string> = { entrada: 'Entrada', produzindo: 'Produzindo', entregue: 'Entregue' };

/** Quantos dias o Entregue mostra (os entregues mais velhos saem da tela). */
export const DIAS_DO_ENTREGUE = 3;

/** Uma Produção como o card da tela mostra. */
export interface CardDaProducao {
  id: string;
  /** a Produção, quando o id do card é outro (#236: nas Produções da edição, o card é a posição da pauta) */
  producao?: string;
  claquete: string;
  /** a atração ('' quando o PROMeiro não sabe) */
  atracao: string;
  praca: string;
  etapa: ColunaDoBloco;
  /** o status dentro de Produzindo (aguardando material…), '' sem ele */
  marcador: string;
  designers: string[];
  /** as artes a produzir (sem repetir; null sem a lista) e as já marcadas no checklist */
  artes: { aProduzir: number | null; entregues: number };
  /** a prioridade ALTA da produção da arte (o marca-texto) */
  alta: boolean;
  /** o prazo (#222): o deadline que alguém definiu, o instante ISO com dia e hora; null sem prazo. Nem a exibição nem a
      claquete são prazo (a chamada passa antes dela), e o "atrasou" vem só dele (src/modelo/prazo.ts) */
  prazo: string | null;
  /** o dia em que vai ao ar (AAAA-MM-DD; a exibição ligada ou a data da claquete), à parte e menor; null sem ele */
  exibe?: string | null;
  /** o e-mail de quem criou a Produção (quem mandou o card pelo PROMeiro): também define o prazo dela (#222) */
  criadaPor?: string;
  /** o redator e o editor do Roteiro ligado (#210); ausentes sem ele (ou quando ele não diz) */
  redator?: string;
  editor?: string;
  /** sem card no Trello (a linha sem card, o filme sem card) */
  semCard: boolean;
  /** a Produção ligada a um filme (#217): o vínculo que dá o pôster; não decide o bloco (#282). Ausente nas outras */
  filme?: boolean;
  /** as etiquetas do card no Trello que o PROMeiro sabe (#282: a regra "tem a etiqueta"), pelo nome; ausente sem elas */
  etiquetasDoTrello?: string[];
  /** o card criado pela prévia (o card de filme, #282): conta como tendo a etiqueta dos filmes */
  daPrevia?: boolean;
  /** o mini-pôster do filme (#223), o caminho com login; ausente sem filme do cadastro */
  poster?: string;
  entregaEm: string | null;
  /** as versões da chamada (#121), prontas: as do roteiro dela, ou o código do apelido ou da claquete */
  versoesDaChamada?: VersoesDaChamada;
  /** as versões lidas do roteiro dela (#152), vazia sem roteiro: a conta das versões refeita na tela quando o apelido
      muda (#154) */
  versoesLidas?: Versao[];
  /** a letra e a versão do roteiro dela (#166), como o título mostra ("B", "V2", "B V2"); ausente na A V1 e sem roteiro */
  letraEVersao?: string;
  /** as campanhas da Produção (#178), a primeira ligada primeiro (a etiqueta mostra ela e "+N") */
  campanhas?: CampanhaDoCard[];
  /** o Pedido avulso (#211) que acabou de chegar (criado ou juntado), na Entrada: o "novo" */
  pedidoNovo?: boolean;
  /** o card que não está mais no Trello (#297, apagado ou arquivado lá): a marca "fora do Trello" */
  foraDoTrello?: boolean;
  /** as etiquetas da arte (#237): as do Trello, as postas no PROMeiro e as automáticas */
  etiquetas?: { nome: string; automatica: boolean }[];
}

export interface BlocoDaPraca {
  /** a sigla da praça (também a da praça sem opção no Trello, #282: FILMES, VTS), que vale nos recolhidos e na ordem */
  praca: string;
  nome: string;
  /** o bloco de uma praça sem opção no Trello (#282: os Filmes, os VTs); ausente nas outras */
  semOpcao?: true;
  /** o título do bloco do Kanban por grupo (#239): o nome do designer, da categoria; ausente na praça */
  titulo?: string;
  colunas: Record<ColunaDoBloco, CardDaProducao[]>;
}

/** Quem está logado (#110): o designer ligado a ele, ou, sem a ligação, por que não pega e a quem pedir. */
export interface VoceNaTela {
  designer: string | null;
  porQue?: string;
}

export interface TelaDeProducoes {
  entregueDias: number;
  blocos: BlocoDaPraca[];
  voce: VoceNaTela;
}

/** Para onde os botões do card levam, na ordem: da Entrada, "Peguei" (#110); de Produzindo, "Entreguei" (#111) e a volta
    para a Entrada; de Entregue, a volta para a Entrada. */
export const BOTOES_DO_CARD: Record<ColunaDoBloco, readonly ColunaDoBloco[]> = { entrada: ['produzindo'], produzindo: ['entregue', 'entrada'], entregue: ['entrada'] };

/** Para onde o card pode ser arrastado, no mesmo bloco (#112): para onde os botões levam e, da Entrada, também direto
    para Entregue (o servidor aceita entregar da Entrada). */
export const ARRASTA_PARA: Record<ColunaDoBloco, readonly ColunaDoBloco[]> = { entrada: ['produzindo', 'entregue'], produzindo: ['entregue', 'entrada'], entregue: ['entrada'] };

/** O card mostra arte do checklist ainda não marcada? (Sem a lista de artes, não.) Entregar esse card pode trazer o
    aviso das que faltam (#111), que o servidor confere. */
export const faltaArte = (c: CardDaProducao) => c.artes.aProduzir !== null && c.artes.entregues < c.artes.aProduzir;

const SO_O_DIA = /^\d{4}-\d{2}-\d{2}$/;
/** O dia do prazo (AAAA-MM-DD), em São Paulo quando o prazo é um instante. */
export const diaDoPrazo = (prazo: string) =>
  SO_O_DIA.test(prazo) ? prazo : new Date(prazo).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

/** A ordem dos cards: o dia do prazo (sem prazo, depois dos com prazo); no mesmo dia, a ALTA primeiro; depois a hora e
    a claquete. Os sem prazo seguem o dia da exibição (sem ela, no fim), só para a ordem: a exibição não é prazo. */
export function ordemDosCards(a: CardDaProducao, b: CardDaProducao): number {
  if (!a.prazo || !b.prazo) {
    if (a.prazo || b.prazo) return a.prazo ? -1 : 1;
    const ea = a.exibe ?? '￿';
    const eb = b.exibe ?? '￿';
    if (ea !== eb) return ea.localeCompare(eb);
    if (a.alta !== b.alta) return a.alta ? -1 : 1;
    return a.claquete.localeCompare(b.claquete, 'pt-BR');
  }
  const dia = diaDoPrazo(a.prazo).localeCompare(diaDoPrazo(b.prazo));
  if (dia) return dia;
  if (a.alta !== b.alta) return a.alta ? -1 : 1;
  return a.prazo.localeCompare(b.prazo) || a.claquete.localeCompare(b.claquete, 'pt-BR');
}

const vazias = (): Record<ColunaDoBloco, CardDaProducao[]> => ({ entrada: [], produzindo: [], entregue: [] });

/* ---------- o bloco de cada card (#217, #282) ---------- */

/** O bloco do card (a sigla): o da praça sem opção no Trello cuja regra bate nele (os Filmes, os VTs, #282), com ou
    sem designer; senão, o da praça dele. Um card fica num bloco só, nunca repetido na praça. */
export function blocoDoCard(c: Pick<CardDaProducao, 'claquete' | 'praca' | 'etiquetasDoTrello' | 'daPrevia'>, pracas: readonly Praca[] = pracasRegistradas()): string {
  return pracaSemOpcaoDoCard(c, pracas)?.sigla ?? c.praca;
}

/** O que o bloco mostra como sigla: o título do grupo; a da praça ("—" sem praça); o nome, na praça sem opção no
    Trello ("Filmes", "VTs"), que não tem nome à parte. */
export const siglaDoBloco = (b: Pick<BlocoDaPraca, 'praca' | 'nome' | 'semOpcao' | 'titulo'>) => b.titulo ?? (b.semOpcao ? b.nome : b.praca || '—');

/**
 * Os blocos da tela: um por praça, na ordem das praças (também a praça sem nenhuma Produção, e as sem opção no Trello,
 * #282) e um para cada praça que a Produção diz e a Configuração não tem mais ("sem praça" para a vazia). Cada card vai
 * para o bloco dele (`blocoDoCard`) e para a coluna da etapa dele, na ordem do prazo. Quem chama já tirou as arquivadas
 * e os entregues antigos.
 */
export function blocosDasProducoes(cards: readonly CardDaProducao[], pracas: readonly Praca[]): BlocoDaPraca[] {
  const blocos = new Map<string, BlocoDaPraca>(pracas.map((p) => [p.sigla, { praca: p.sigla, nome: p.nome, ...(p.semOpcao ? { semOpcao: true as const } : {}), colunas: vazias() }]));
  for (const c of cards) {
    if (!COLUNAS_DO_BLOCO.includes(c.etapa)) continue;
    const chave = blocoDoCard(c, pracas);
    if (!blocos.has(chave)) blocos.set(chave, { praca: chave, nome: chave || 'sem praça', colunas: vazias() });
    blocos.get(chave)!.colunas[c.etapa].push(c);
  }
  const todos = [...blocos.values()];
  for (const b of todos) for (const k of COLUNAS_DO_BLOCO) b.colunas[k].sort(ordemDosCards);
  return todos;
}

/**
 * A tela com o card no lugar da etapa dele (#110): tirado de onde estava (em qualquer bloco) e posto na coluna da etapa,
 * no bloco dele (`blocoDoCard`), na ordem do prazo. Serve para
 * mostrar a mudança na hora e para voltar atrás. Sem o bloco, o card só sai de onde estava.
 */
export function comOCard(tela: TelaDeProducoes, card: CardDaProducao, pracas: readonly Praca[] = pracasRegistradas()): TelaDeProducoes {
  const chave = blocoDoCard(card, pracas);
  const blocos = tela.blocos.map((b) => {
    const colunas = Object.fromEntries(COLUNAS_DO_BLOCO.map((k) => [k, b.colunas[k].filter((c) => c.id !== card.id)])) as Record<ColunaDoBloco, CardDaProducao[]>;
    if (b.praca === chave && COLUNAS_DO_BLOCO.includes(card.etapa)) colunas[card.etapa] = [...colunas[card.etapa], card].sort(ordemDosCards);
    return { ...b, colunas };
  });
  return { ...tela, blocos };
}

/* ---------- os blocos recolhidos (#113) ---------- */

/** A chave das preferências da pessoa (no SQLite, pela rota de quem está logado) com as siglas das praças dos blocos
    que ela recolheu; sem a chave, todos abertos. */
export const CHAVE_DOS_RECOLHIDOS = 'producoes.recolhidos';
/** Quantas siglas a lista aceita e o tamanho de cada uma (a do bloco "sem praça" é ''). */
const SIGLAS_NO_MAXIMO = 100;
const SIGLA_NO_MAXIMO = 40;
const ehListaDeSiglas = (valor: unknown): valor is string[] =>
  Array.isArray(valor) && valor.length <= SIGLAS_NO_MAXIMO && valor.every((s) => typeof s === 'string' && s.length <= SIGLA_NO_MAXIMO);

/** A recusa da lista de blocos recolhidos: '' quando vale (uma lista de siglas, também vazia). */
export const recusaDosRecolhidos = (valor: unknown): string => (ehListaDeSiglas(valor) ? '' : 'Blocos recolhidos inválidos: mande a lista das siglas das praças.');

/** As praças que a pessoa deixou recolhidas; a lembrada que já não vale conta como nenhuma. */
export const recolhidosDe = (preferencias: Record<string, unknown> | undefined): string[] => {
  const lembrados = preferencias?.[CHAVE_DOS_RECOLHIDOS];
  return ehListaDeSiglas(lembrados) ? lembrados : [];
};

/* ---------- no máximo 3 praças abertas (#159) ---------- */

/** Quantas praças ficam abertas ao mesmo tempo: abrir mais uma fecha a que foi aberta há mais tempo. */
export const PRACAS_ABERTAS_NO_MAXIMO = 3;

/** As praças abertas ao abrir a tela, da aberta há mais tempo para a mais nova, na ordem da tela: as que couberem (#210),
    até o máximo. Primeiro as que a pessoa não recolheu; com lugar sobrando, as recolhidas também abrem (o recolher diz
    quem fica de fora quando falta lugar, e a tela nunca abre toda fechada). Sem lugar nem para uma, uma abre assim mesmo.
    As praças sem opção no Trello (#282: os Filmes, os VTs) ficam por último em cada grupo (as não recolhidas e as
    recolhidas): só abrem com lugar sobrando depois das outras.
    @param cabem quantas abertas cabem na largura (`quantasCabem`); sem a medida, o máximo
    @param porUltimo as siglas das praças sem opção no Trello */
export function abertasNoComeco(pracas: readonly string[], recolhidos: readonly string[], cabem = PRACAS_ABERTAS_NO_MAXIMO, porUltimo: readonly string[] = []): string[] {
  const n = Math.max(1, Math.min(cabem, PRACAS_ABERTAS_NO_MAXIMO));
  // as praças sem opção por último em cada grupo: as não recolhidas, depois as recolhidas
  const emOrdem = (xs: readonly string[]) => [...xs.filter((p) => !porUltimo.includes(p)), ...xs.filter((p) => porUltimo.includes(p))];
  const escolhidas = new Set([...emOrdem(pracas.filter((p) => !recolhidos.includes(p))), ...emOrdem(pracas.filter((p) => recolhidos.includes(p)))].slice(0, n));
  return pracas.filter((p) => escolhidas.has(p));
}

/** "Meus cards" (#266): com o filtro ligado, abrem só as praças em que a pessoa tem card (os blocos já vêm filtrados), até
    as que cabem, na ordem da tela; sem card dela em nenhuma, as de sempre (`abertasNoComeco`). */
export function abertasComOsMeus(blocos: readonly Pick<BlocoDaPraca, 'praca' | 'colunas' | 'semOpcao'>[], recolhidos: readonly string[], cabem = PRACAS_ABERTAS_NO_MAXIMO): string[] {
  const comCard = blocos.filter((b) => COLUNAS_DO_BLOCO.some((k) => b.colunas[k].length > 0)).map((b) => b.praca);
  if (!comCard.length) return abertasNoComeco(blocos.map((b) => b.praca), recolhidos, cabem, blocos.filter((b) => b.semOpcao).map((b) => b.praca));
  return comCard.slice(0, Math.max(1, Math.min(cabem, PRACAS_ABERTAS_NO_MAXIMO)));
}

/** Quantas praças abertas cabem na largura (#210), com as outras fechadas ao lado e os vãos entre todas. */
export function quantasCabem(largura: number, total: number, { aberta, fechada, vao }: { aberta: number; fechada: number; vao: number }): number {
  for (let n = total; n > 0; n--) if (n * aberta + (total - n) * fechada + (total - 1) * vao <= largura) return n;
  return 0;
}

/** Abrir a praça: ela vira a mais nova; passando do máximo, fecha a aberta há mais tempo. */
export function abrirAPraca(abertas: readonly string[], praca: string, maximo = PRACAS_ABERTAS_NO_MAXIMO): string[] {
  const nova = [...abertas.filter((p) => p !== praca), praca];
  return nova.slice(Math.max(0, nova.length - maximo));
}

/* ---------- a ordem das praças, arrastando (#159) ---------- */

/** A chave das preferências da pessoa com a ordem em que ela arrumou as praças; sem a chave, a ordem da Configuração. */
export const CHAVE_DA_ORDEM = 'producoes.ordem';

/** A recusa da ordem das praças: '' quando vale (uma lista de siglas, também vazia). */
export const recusaDaOrdem = (valor: unknown): string => (ehListaDeSiglas(valor) ? '' : 'Ordem das praças inválida: mande a lista das siglas das praças.');

/** A ordem que a pessoa deixou; a lembrada que já não vale conta como nenhuma. */
export const ordemDe = (preferencias: Record<string, unknown> | undefined): string[] => {
  const lembrada = preferencias?.[CHAVE_DA_ORDEM];
  return ehListaDeSiglas(lembrada) ? lembrada : [];
};

/** Os blocos na ordem da pessoa: os da lista, na ordem dela; os que ela não arrumou (uma praça nova), no fim, na ordem
    da Configuração. A sigla da lista que não tem mais bloco não conta. */
export function naOrdem<T extends { praca: string }>(blocos: readonly T[], ordem: readonly string[]): T[] {
  const lugar = (b: T) => {
    const i = ordem.indexOf(b.praca);
    return i < 0 ? ordem.length : i;
  };
  return blocos.map((b, i) => ({ b, i })).sort((x, y) => lugar(x.b) - lugar(y.b) || x.i - y.i).map((x) => x.b);
}

/** A praça levada para o lugar `para` (0 é o primeiro), com as outras na mesma ordem. */
export function moverAPraca(ordem: readonly string[], praca: string, para: number): string[] {
  const resto = ordem.filter((p) => p !== praca);
  const i = Math.max(0, Math.min(resto.length, para));
  return [...resto.slice(0, i), praca, ...resto.slice(i)];
}

/* ---------- o filtro por campanha (#179) ---------- */

/** A chave das preferências da pessoa com a campanha que filtra a tela de produções ({ id, nome }); sem a chave (ou
    null), sem filtro. O nome vai junto para o topo dizer a campanha antes de a tela ler. */
export const CHAVE_DO_FILTRO = 'producoes.campanha';
/** O tamanho máximo do id e do nome da campanha lembrada (o nome é o da campanha, servidor/campanhas.mjs). */
const ID_NO_MAXIMO = 64;
const NOME_NO_MAXIMO = 80;
const ehFiltro = (valor: unknown): valor is CampanhaDoCard => {
  const v = valor as Partial<CampanhaDoCard> | null;
  return !!v && typeof v === 'object' && typeof v.id === 'string' && !!v.id && v.id.length <= ID_NO_MAXIMO && typeof v.nome === 'string' && v.nome.length <= NOME_NO_MAXIMO;
};

/** A recusa do filtro: '' quando vale (a campanha ou null, para tirar). */
export const recusaDoFiltro = (valor: unknown): string => (valor === null || ehFiltro(valor) ? '' : 'Filtro da campanha inválido: mande a campanha ({ id, nome }) ou null.');

/** A campanha que a pessoa deixou filtrando; a lembrada que já não vale conta como nenhuma. */
export const filtroDe = (preferencias: Record<string, unknown> | undefined): CampanhaDoCard | null => {
  const lembrado = preferencias?.[CHAVE_DO_FILTRO];
  return ehFiltro(lembrado) ? { id: lembrado.id, nome: lembrado.nome } : null;
};

const daCampanha = (c: CardDaProducao, id: string) => !!c.campanhas?.some((x) => x.id === id);

/** A tela só com as Produções da campanha, nas praças de sempre (a praça sem nenhuma fica, vazia); sem filtro, a tela
    como veio. As contagens saem das colunas, então acompanham. */
export function soDaCampanha<T extends TelaDeProducoes>(tela: T, id: string | null): T {
  if (!id) return tela;
  return { ...tela, blocos: tela.blocos.map((b) => ({ ...b, colunas: Object.fromEntries(COLUNAS_DO_BLOCO.map((k) => [k, b.colunas[k].filter((c) => daCampanha(c, id))])) as BlocoDaPraca['colunas'] })) };
}

/** O nome da campanha do filtro: o das etiquetas da tela (vale a renomeada), ou, sem nenhuma, o lembrado. */
export function nomeDoFiltro(filtro: CampanhaDoCard, tela: TelaDeProducoes | null): string {
  for (const b of tela?.blocos ?? []) for (const k of COLUNAS_DO_BLOCO) for (const c of b.colunas[k]) {
    const achada = c.campanhas?.find((x) => x.id === filtro.id);
    if (achada) return achada.nome;
  }
  return filtro.nome;
}

/* ---------- as divisórias por dia no Entregue (#159) ---------- */

/** O Entregue agrupado pelo dia da entrega (em São Paulo), do mais novo para o mais velho; em cada dia, a ordem dos cards.
    O card sem o instante da entrega (o que acabou de ir, antes da resposta do servidor) fica em `hoje`. */
export function diasDoEntregue(cards: readonly CardDaProducao[], hoje: string): { dia: string; cards: CardDaProducao[] }[] {
  const dias = new Map<string, CardDaProducao[]>();
  for (const c of cards) {
    const dia = c.entregaEm ? diaDoPrazo(c.entregaEm) : hoje;
    dias.set(dia, [...(dias.get(dia) ?? []), c]);
  }
  return [...dias.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([dia, cs]) => ({ dia, cards: cs.sort(ordemDosCards) }));
}

/** A tela sem os cards apagados no card aberto (#297): saem dos blocos e das contagens na hora, antes da releitura. */
export function semOsApagados(tela: TelaDeProducoes, apagados: ReadonlySet<string>): TelaDeProducoes {
  if (!apagados.size) return tela;
  const fora = (c: CardDaProducao) => !apagados.has(c.producao ?? c.id);
  return { ...tela, blocos: tela.blocos.map((b) => ({ ...b, colunas: Object.fromEntries(COLUNAS_DO_BLOCO.map((k) => [k, b.colunas[k].filter(fora)])) as Record<ColunaDoBloco, CardDaProducao[]> })) };
}
