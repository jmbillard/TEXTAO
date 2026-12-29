/* A tela de produções (#109): as Produções abertas num bloco por praça (#119), com as colunas Entrada · Produzindo ·
   Entregue. Aqui fica o que é puro: o que o card mostra, o bloco de cada praça (na ordem das praças da Configuração) e
   a ordem dos cards (o prazo e, no mesmo prazo, a prioridade ALTA primeiro; #222: o prazo é só o definido). O servidor monta a lista a partir das
   Produções do PROMeiro, sem ler o Trello; o navegador só desenha. O mesmo módulo serve aos dois: só sintaxe que o
   Node apaga. */
import type { CampanhaDoCard } from './campanhas.ts';
import { pracaSemOpcaoDoCard, pracasRegistradas, type Praca } from './pracas.ts';
import type { VersoesDaChamada } from './versoesDoRoteiro.ts';
import type { Versao } from './pauta.ts';
import { nomeComparavel } from './ligarPeloNome.ts';

/** As colunas do bloco, na ordem do fluxo. */
export const COLUNAS_DO_BLOCO = ['entrada', 'produzindo', 'entregue'] as const;
export type ColunaDoBloco = (typeof COLUNAS_DO_BLOCO)[number];
export const ROTULO_DA_COLUNA: Record<ColunaDoBloco, string> = { entrada: 'Entrada', produzindo: 'Produzindo', entregue: 'Entregue' };

/** Quantos dias o Entregue mostra (os entregues mais velhos saem da tela; #284: uma semana). */
export const DIAS_DO_ENTREGUE = 7;
/** Do Entregue, quantos dias (os mais novos: hoje, ontem e anteontem) começam abertos; os mais antigos, recolhidos (#284). */
export const DIAS_ABERTOS_DO_ENTREGUE = 3;

/** Uma Produção como o card da tela mostra. */
export interface CardDaProducao {
  id: string;
  /** a Produção, quando o id do card é outro (#236: nas Produções da edição, o card é a posição da pauta) */
  producao?: string;
  claquete: string;
  /** a atração ('' quando o PROMeiro não sabe) */
  atracao: string;
  /** a `atracao` é só o título do filme (sem sessão): os caminhos a usam, a tela não a mostra (`atracaoAVista`) */
  atracaoDoFilme?: boolean;
  praca: string;
  etapa: ColunaDoBloco;
  /** o status dentro de Produzindo (aguardando material…), '' sem ele */
  marcador: string;
  designers: string[];
  /** as artes a produzir (sem repetir; null sem a lista) e as já marcadas no checklist */
  artes: { aProduzir: number | null; entregues: number; /** #402: a lista (o nome e se está feita, pela mesma regra da
      contagem), que o card mostra com limite; ausente sem artes ou fora da tela das Produções. #541: os designers da
      arte, só na que tem */ lista?: { nome: string; feita: boolean; designers?: string[] }[] };
  /** a prioridade ALTA da produção da arte (o marca-texto) */
  alta: boolean;
  /** o prazo (#222): o deadline que alguém definiu, o instante ISO com dia e hora; null sem prazo. Nem a exibição nem a
      claquete são prazo (a chamada passa antes dela), e o "atrasou" vem só dele (src/modelo/prazo.ts) */
  prazo: string | null;
  /** o prazo sugerido (#293, src/modelo/prazoSugerido.ts): a exibição menos a folga típica dos parecidos, o instante
      ISO; só uma proposta, para aceitar com um toque (não é prazo: não conta nas listas, no Hoje nem no Trello). Ausente
      com prazo, na entregue, sem exibição ou sem histórico */
  prazoSugerido?: string;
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
  /** o filme ligado pelo cadastro (#522): o id (a tela lê o ano do cadastro por ele) e o título; ausentes sem ele */
  filmeId?: string;
  filmeTitulo?: string;
  entregaEm: string | null;
  /** o instante em que entrou na Entrada (#284: a divisória da Entrada); ausente quando a tela não sabe */
  entradaEm?: string | null;
  /** as versões da chamada (#121), prontas: as à mão no apelido, as da planilha ou as do roteiro dela (#334) */
  versoesDaChamada?: VersoesDaChamada;
  /** a claquete como a planilha da edição a escreve (#334), achada pela chave; ausente sem a linha na planilha */
  planilha?: string;
  /** as versões lidas do roteiro dela (#152), vazia sem roteiro: a conta das versões refeita na tela quando o apelido
      muda (#154) */
  versoesLidas?: Versao[];
  /** a letra e a versão do roteiro dela (#166), como o título mostra ("B", "V2", "B V2"); ausente na A V1 e sem roteiro */
  letraEVersao?: string;
  /** as campanhas da Produção (#178), a primeira ligada primeiro (a etiqueta mostra ela e "+N") */
  campanhas?: CampanhaDoCard[];
  /** #458: os caminhos do card (as bases, o output, as subpastas e o projeto, no Windows e no Mac) como texto,
      só para a busca da lupa achar o card por um pedaço deles; o servidor manda, a tela não mostra */
  caminhos?: string[];
  /** o Pedido avulso (#211) que acabou de chegar (criado ou juntado), na Entrada: o "novo" */
  pedidoNovo?: boolean;
  /** o card que não está mais no Trello (#297, apagado ou arquivado lá): a marca "fora do Trello" */
  foraDoTrello?: boolean;
  /** as etiquetas da arte (#237): as do Trello, as postas no PROMeiro e as automáticas */
  etiquetas?: { nome: string; automatica: boolean }[];
  /** #520: o card ao qual este foi associado (ADR 0015), o id do primeiro; ausente no card sem associado. Lado a lado,
      o quadro mostra o associado embaixo do primeiro, ligados */
  associadoA?: string;
  /** #571: o Roteiro ligado ainda espera a revisão (o envio herdado, #426): o id dele, a revisão que o "falta revisar"
      do card abre; ausente no card revisado ou sem roteiro */
  faltaRevisar?: string;
}

export interface BlocoDaPraca {
  /** a sigla da praça (também a da praça sem opção no Trello, #282: FILMES, VTS) */
  praca: string;
  nome: string;
  /** o bloco de uma praça sem opção no Trello (#282: os Filmes, os VTs); ausente nas outras */
  semOpcao?: true;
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
  /** #402: as pessoas do cadastro (os designers, os editores e os redatores) com o e-mail e o papel: a cor da bolinha, a
      mesma do card aberto; ausente na edição */
  pessoas?: { nome: string; email: string; papel?: string }[];
}

/** Para onde os botões do card levam, na ordem: da Entrada, "Produzir" (#110); de Produzindo, "Entregar" (#111) e a volta
    para a Entrada; de Entregue, a volta para a Entrada. */
export const BOTOES_DO_CARD: Record<ColunaDoBloco, readonly ColunaDoBloco[]> = { entrada: ['produzindo'], produzindo: ['entregue', 'entrada'], entregue: ['entrada'] };

/** Para onde o card pode ser arrastado, no mesmo bloco (#112): para onde os botões levam e, da Entrada, também direto
    para Entregue (o servidor aceita entregar da Entrada). */
export const ARRASTA_PARA: Record<ColunaDoBloco, readonly ColunaDoBloco[]> = { entrada: ['produzindo', 'entregue'], produzindo: ['entregue', 'entrada'], entregue: ['entrada'] };

const SO_O_DIA = /^\d{4}-\d{2}-\d{2}$/;
/* #507: um formatador só (o `toLocaleDateString` com o fuso monta um a cada chamada, e o dia de cada card é lido várias
   vezes por desenho da tela: a ordem, as divisórias por dia) */
const DIA_EM_SAO_PAULO = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });
/** O dia do prazo (AAAA-MM-DD), em São Paulo quando o prazo é um instante. */
export function diaDoPrazo(prazo: string) {
  if (SO_O_DIA.test(prazo)) return prazo;
  const d = new Date(prazo);
  return Number.isNaN(d.getTime()) ? 'Invalid Date' : DIA_EM_SAO_PAULO.format(d);
}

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
 * O card como fica depois de mudar de etapa, pelas mãos de `designer` (a mesma regra do servidor): para Produzindo,
 * quem muda entra; a volta de Produzindo para a Entrada tira quem volta; a entrega é de agora (`entregaEm`, a data
 * que ordena a Entregue). #520: `arrasto`, o card largado no quadro: da Entrada direto para a Entregue, as artes
 * pendentes ficam feitas e, sem designer, quem arrastou entra. É o card da mudança na hora e o da vaga de chegada do
 * quadro: a vaga abre onde o card fica depois de largado.
 */
export function cardNaEtapa(c: CardDaProducao, etapa: ColunaDoBloco, { designer, arrasto = false, agora = new Date() }: { designer: string | null; arrasto?: boolean; agora?: Date }): CardDaProducao {
  const eu = designer && nomeComparavel(designer);
  const outros = c.designers.filter((d) => nomeComparavel(d) !== eu);
  const riscar = arrasto && c.etapa === 'entrada' && etapa === 'entregue' && c.artes.entregues < (c.artes.aProduzir ?? 0);
  const entra = !!designer && (etapa === 'produzindo' || (riscar && !c.designers.length));
  const designers = entra ? [...outros, designer] : etapa === 'entrada' && c.etapa === 'produzindo' ? outros : c.designers;
  const artes = riscar ? { ...c.artes, entregues: c.artes.aProduzir ?? 0, lista: c.artes.lista?.map((a) => ({ ...a, feita: true })) } : c.artes;
  const entregaEm = etapa === 'entregue' && c.etapa !== 'entregue' ? agora.toISOString() : c.entregaEm;
  return { ...c, etapa, designers, artes, entregaEm };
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

/** Quantas siglas a lista aceita e o tamanho de cada uma (a do bloco "sem praça" é ''). */
const SIGLAS_NO_MAXIMO = 100;
const SIGLA_NO_MAXIMO = 40;
const ehListaDeSiglas = (valor: unknown): valor is string[] =>
  Array.isArray(valor) && valor.length <= SIGLAS_NO_MAXIMO && valor.every((s) => typeof s === 'string' && s.length <= SIGLA_NO_MAXIMO);

/** A chave das preferências da pessoa com as siglas das praças que ela desligou no filtro de praças da Dock (#607);
    sem a chave, todas ligadas. */
export const CHAVE_DAS_PRACAS_DESLIGADAS = 'producoes.pracasDesligadas';

/** A recusa da lista de praças desligadas: '' quando vale (uma lista de siglas, também vazia). */
export const recusaDasPracasDesligadas = (valor: unknown): string => (ehListaDeSiglas(valor) ? '' : 'Praças desligadas inválidas: mande a lista das siglas das praças.');

/** As praças que a pessoa deixou desligadas no filtro; a lembrada que já não vale conta como nenhuma. */
export const pracasDesligadasDe = (preferencias: Record<string, unknown> | undefined): string[] => {
  const lembradas = preferencias?.[CHAVE_DAS_PRACAS_DESLIGADAS];
  return ehListaDeSiglas(lembradas) ? lembradas : [];
};

/** As escolhas dos blocos por praça (os recolhidos, os dias e os tamanhos dos cards), que saíram com eles: ninguém mais
    lê; a aba aberta antes da troca ainda as manda, e o servidor aceita sem guardar. */
export const CHAVES_DOS_BLOCOS_POR_PRACA: ReadonlySet<string> = new Set(['producoes.recolhidos', 'producoes.dias', 'producoes.tamanhos', 'producoes.tamanhosPorPraca', 'producoes.compactas']);

/** A chave das preferências da pessoa com a ordem em que ela arrumou as praças arrastando os blocos (#159), que vale no
    filtro da Dock; sem a chave, a ordem da Configuração. */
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

const somarDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** A divisória começa recolhida? Só os dias mais antigos do Entregue (fora os `DIAS_ABERTOS_DO_ENTREGUE` mais novos). */
export const diaRecolhidoDeInicio = (k: ColunaDoBloco, dia: string | null, hoje: string) => k === 'entregue' && !!dia && dia < somarDias(hoje, -(DIAS_ABERTOS_DO_ENTREGUE - 1));

/** O dia vencido há mais de uma semana (a janela que a Entregue mostra). */
export const passouDaSemana = (dia: string | null, hoje: string) => !!dia && dia < somarDias(hoje, -DIAS_DO_ENTREGUE);

/** A tela sem os cards apagados no card aberto (#297): saem dos blocos e das contagens na hora, antes da releitura. */
export function semOsApagados(tela: TelaDeProducoes, apagados: ReadonlySet<string>): TelaDeProducoes {
  if (!apagados.size) return tela;
  const fora = (c: CardDaProducao) => !apagados.has(c.producao ?? c.id);
  return { ...tela, blocos: tela.blocos.map((b) => ({ ...b, colunas: Object.fromEntries(COLUNAS_DO_BLOCO.map((k) => [k, b.colunas[k].filter(fora)])) as Record<ColunaDoBloco, CardDaProducao[]> })) };
}
