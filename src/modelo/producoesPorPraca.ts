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
  /** a sigla da praça (também a da praça sem opção no Trello, #282: FILMES, VTS), que vale nos recolhidos e na ordem */
  praca: string;
  nome: string;
  /** #560: as duas letras do selo da praça (no título, ao lado do nome); ausente no bloco de uma praça que a Configuração
      não tem mais */
  letras?: string;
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

/** O que o bloco mostra como sigla: o título do grupo; as letras da praça (#560; a sigla na praça que a Configuração não
    tem mais, "—" sem praça); o nome, na praça sem opção no Trello ("Filmes", "VTs"), que não tem nome à parte. */
export const siglaDoBloco = (b: Pick<BlocoDaPraca, 'praca' | 'nome' | 'semOpcao' | 'titulo' | 'letras'>) => b.titulo ?? (b.semOpcao ? b.nome : b.letras || b.praca || '—');

/**
 * Os blocos da tela: um por praça, na ordem das praças (também a praça sem nenhuma Produção, e as sem opção no Trello,
 * #282) e um para cada praça que a Produção diz e a Configuração não tem mais ("sem praça" para a vazia). Cada card vai
 * para o bloco dele (`blocoDoCard`) e para a coluna da etapa dele, na ordem do prazo. Quem chama já tirou as arquivadas
 * e os entregues antigos.
 */
export function blocosDasProducoes(cards: readonly CardDaProducao[], pracas: readonly Praca[]): BlocoDaPraca[] {
  const blocos = new Map<string, BlocoDaPraca>(pracas.map((p) => [p.sigla, { praca: p.sigla, nome: p.nome, letras: p.letras, ...(p.semOpcao ? { semOpcao: true as const } : {}), colunas: vazias() }]));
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

/* ---------- as praças abertas (#159; #412: todas no computador) ---------- */

/** No celular (#159), quantas praças ficam abertas ao mesmo tempo: abrir mais uma fecha a que foi aberta há mais tempo.
    #412: no computador, sem limite: as praças ficam lado a lado e a área rola para o lado, como no Trello. */
export const PRACAS_ABERTAS_NO_CELULAR = 3;

/** As praças abertas ao abrir a tela, na ordem da tela. #412: todas as que a pessoa não recolheu (no celular, até o
    máximo); com lugar sobrando (#210: as que couberem), as recolhidas também abrem (o recolher diz quem fica de fora, e a
    tela nunca abre toda fechada). Sem lugar nem para uma, uma abre assim mesmo. #419: as praças sem opção no Trello
    (#282: os Filmes, os VTs) abrem junto com as outras; só na hora de cortar (o máximo do celular, o lugar que sobra para
    as recolhidas) elas ficam por último em cada grupo (as não recolhidas e as recolhidas).
    @param cabem quantas abertas cabem na largura (`quantasCabem`)
    @param porUltimo as siglas das praças sem opção no Trello
    @param maximo no celular, `PRACAS_ABERTAS_NO_CELULAR`; no computador, sem limite */
export function abertasNoComeco(pracas: readonly string[], recolhidos: readonly string[], cabem = 0, porUltimo: readonly string[] = [], maximo = Infinity): string[] {
  // as praças sem opção por último em cada grupo: as não recolhidas, depois as recolhidas
  const emOrdem = (xs: readonly string[]) => [...xs.filter((p) => !porUltimo.includes(p)), ...xs.filter((p) => porUltimo.includes(p))];
  const naoRecolhidas = emOrdem(pracas.filter((p) => !recolhidos.includes(p)));
  // #419: as praças sem opção (#282) entram no "todas abertas", como as outras
  const n = Math.max(1, Math.min(maximo, Math.max(cabem, naoRecolhidas.length)));
  const escolhidas = new Set([...naoRecolhidas, ...emOrdem(pracas.filter((p) => recolhidos.includes(p)))].slice(0, n));
  return pracas.filter((p) => escolhidas.has(p));
}

/** "Meus cards" (#266): com o filtro ligado, abrem só as praças em que a pessoa tem card (os blocos já vêm filtrados), na
    ordem da tela (#412: todas; no celular, até o máximo); sem card dela em nenhuma, as de sempre (`abertasNoComeco`). */
export function abertasComOsMeus(blocos: readonly Pick<BlocoDaPraca, 'praca' | 'colunas' | 'semOpcao'>[], recolhidos: readonly string[], cabem = 0, maximo = Infinity): string[] {
  const comCard = blocos.filter((b) => COLUNAS_DO_BLOCO.some((k) => b.colunas[k].length > 0)).map((b) => b.praca);
  if (!comCard.length) return abertasNoComeco(blocos.map((b) => b.praca), recolhidos, cabem, blocos.filter((b) => b.semOpcao).map((b) => b.praca), maximo);
  return comCard.slice(0, Math.max(1, maximo));
}

/** Quantas praças abertas cabem na largura (#210), com os vãos entre elas; as fechadas ficam empilhadas numa coluna só
    à esquerda (#284), que só ocupa lugar quando há alguma fechada. */
export function quantasCabem(largura: number, total: number, { aberta, fechada, vao }: { aberta: number; fechada: number; vao: number }): number {
  for (let n = total; n > 0; n--) if (n * aberta + (n - 1) * vao + (n < total ? fechada + vao : 0) <= largura) return n;
  return 0;
}

/** As medidas da área dos blocos, em px (os tokens do CSS): a largura de cada tamanho de coluna, a da fina, as margens de
    dentro da praça, o vão entre as praças e a pilha das recolhidas (0 sem ela). */
export interface MedidasDaArea {
  coluna: Readonly<Record<TamanhoDoCard, number>>;
  fina: number;
  porDentro: number;
  vao: number;
  pilha: number;
}

/** #638: a coluna vazia aberta não fica mais larga que a mais estreita das colunas com cards da praça: ela só mostra o
    "nada aqui". As outras ficam no tamanho escolhido. */
export function tamanhosComAsVaziasAbertas(vazias: readonly ColunaDoBloco[], tamanhos: TamanhosDasColunas): TamanhosDasColunas {
  const ordem = (t: TamanhoDoCard) => TAMANHOS_DO_CARD.indexOf(t);
  const comCards = COLUNAS_DO_BLOCO.filter((k) => !vazias.includes(k)).map((k) => tamanhos[k]);
  if (!comCards.length) return tamanhos;
  const teto = comCards.reduce((a, t) => (ordem(t) < ordem(a) ? t : a));
  const e = (k: ColunaDoBloco) => (vazias.includes(k) && ordem(tamanhos[k]) > ordem(teto) ? teto : tamanhos[k]);
  return { entrada: e('entrada'), produzindo: e('produzindo'), entregue: e('entregue') };
}

/** A-S3 (#629): com largura sobrando, as colunas vazias das praças abertas abrem (com o "nada aqui"), em vez de ficar
    finas; #638: na largura da `tamanhosComAsVaziasAbertas`. Na ordem da tela, enquanto a praça inteira couber na área
    com as outras como estão; a tira fica só para o que não cabe. Devolve as praças que abrem as vazias. */
export function pracasComAsVaziasAbertas(largura: number, abertas: readonly { praca: string; vazias: readonly ColunaDoBloco[]; tamanhos: TamanhosDasColunas }[], m: MedidasDaArea): string[] {
  const larguraDe = (vazias: readonly ColunaDoBloco[], tamanhos: TamanhosDasColunas) => COLUNAS_DO_BLOCO.reduce((n, k) => n + (vazias.includes(k) ? m.fina : m.coluna[tamanhos[k]]), m.porDentro);
  let ocupada = (m.pilha ? m.pilha + m.vao : 0) + abertas.reduce((n, b, i) => n + larguraDe(b.vazias, b.tamanhos) + (i ? m.vao : 0), 0);
  const abrem: string[] = [];
  for (const b of abertas) {
    if (!b.vazias.length) continue;
    const aMais = larguraDe([], tamanhosComAsVaziasAbertas(b.vazias, b.tamanhos)) - larguraDe(b.vazias, b.tamanhos);
    if (ocupada + aMais > largura) continue;
    ocupada += aMais;
    abrem.push(b.praca);
  }
  return abrem;
}

/** O bloco sem nenhuma Produção (#284): não abre, fica na pilha das recolhidas com as contagens em zero. */
export const blocoVazio = (b: Pick<BlocoDaPraca, 'colunas'>) => COLUNAS_DO_BLOCO.every((k) => !b.colunas[k].length);

/** A pilha das recolhidas (#284): numa coluna só, na ordem das praças (a da Configuração), com as praças sem opção no
    Trello (os Filmes, os VTs) no fim. A ordem arrumada arrastando vale só para as abertas. */
export const naOrdemDaPilha = <T extends Pick<BlocoDaPraca, 'semOpcao'>>(blocos: readonly T[]): T[] => [...blocos.filter((b) => !b.semOpcao), ...blocos.filter((b) => b.semOpcao)];

/** A ordem das abertas com a que abriu na frente (#284): abrir uma recolhida a leva para a primeira posição das abertas,
    e as outras ficam na ordem delas, uma casa para a direita. */
export const naFrente = (ordem: readonly string[], praca: string): string[] => moverAPraca(ordem, praca, 0);

/** A ordem inteira a partir da das abertas (#284, o arrasto mexe só nelas): as abertas na ordem nova e, depois, as outras
    na ordem de antes. */
export const ordemComAsAbertas = (ordem: readonly string[], abertas: readonly string[]): string[] => [...abertas, ...ordem.filter((p) => !abertas.includes(p))];

/** Abrir a praça: ela vira a mais nova; passando do máximo (só no celular, #412), fecha a aberta há mais tempo. */
export function abrirAPraca(abertas: readonly string[], praca: string, maximo = Infinity): string[] {
  const nova = [...abertas.filter((p) => p !== praca), praca];
  return nova.slice(Math.max(0, nova.length - maximo));
}

/* ---------- os três tamanhos de card de cada coluna (#440; antes, grande e compacta, #412) ---------- */

/** Os tamanhos do card no Kanban, na ordem em que o botão da coluna gira: o compacto (o de uma linha: as bolinhas, o
    título cortado no fim e a atração embaixo), o médio (o card sem a lista das artes: a conta e o prazo) e o completo
    (com a lista das artes). */
export const TAMANHOS_DO_CARD = ['compacto', 'medio', 'completo'] as const;
export type TamanhoDoCard = (typeof TAMANHOS_DO_CARD)[number];
export type TamanhosDasColunas = Readonly<Record<ColunaDoBloco, TamanhoDoCard>>;
/** O nome do tamanho, para o botão dizer. */
export const NOME_DO_TAMANHO: Record<TamanhoDoCard, string> = { compacto: 'compacto', medio: 'médio', completo: 'completo' };

/** A chave das preferências da pessoa com o tamanho dos cards de cada coluna ({ entrada: 'medio', … }), de antes do
    #457, quando valia para todas as praças de uma vez. Hoje só se lê: é o tamanho inicial de toda praça sem escolha. */
export const CHAVE_DOS_TAMANHOS = 'producoes.tamanhos';
/** Sem escolha, cada coluna no tamanho que tinha antes do botão: a Entrada no médio, a Produzindo no completo e a
    Entregue no compacto. */
export const TAMANHOS_DE_INICIO: TamanhosDasColunas = { entrada: 'medio', produzindo: 'completo', entregue: 'compacto' };

/** #454: cada coluna tem uma largura fixa pelo tamanho dos cards dela (nada de fração: a praça não estica nem encolhe com a
    vizinha). Os valores são os que cada tamanho tinha na tela de 1440 (a Entregue no compacto, a Entrada no médio, a
    Produzindo no completo); ficam em tokens do CSS (producoes.css). A coluna sem cards é fina (--coluna-fina). */
export const LARGURA_DO_TAMANHO: Record<TamanhoDoCard, string> = { compacto: 'var(--coluna-compacta)', medio: 'var(--coluna-media)', completo: 'var(--coluna-completa)' };

/** A largura de cada coluna da praça, na ordem das colunas (a mesma lista em todas, para deslizar ao abrir, fechar e trocar
    o tamanho). */
const larguras = (finas: readonly ColunaDoBloco[], tamanhos: TamanhosDasColunas): string[] =>
  COLUNAS_DO_BLOCO.map((k) => (finas.includes(k) ? 'var(--coluna-fina)' : LARGURA_DO_TAMANHO[tamanhos[k]]));
export const larguraDasColunas = (finas: readonly ColunaDoBloco[], tamanhos: TamanhosDasColunas): string => larguras(finas, tamanhos).join(' ');

/** A largura da praça aberta: a soma das colunas dela e as margens (--bloco-por-dentro). Quem manda é ela: a praça não
    estica para encher a tela (a sobra fica à direita) e, passando da tela, a área rola para o lado. */
export const larguraDaPraca = (finas: readonly ColunaDoBloco[], tamanhos: TamanhosDasColunas = TAMANHOS_DE_INICIO): string =>
  `calc(${[...larguras(finas, tamanhos), 'var(--bloco-por-dentro)'].join(' + ')})`;

/** A chave antiga (#412): a lista das colunas compactas. Só se lê, para virar os tamanhos de quem já tinha escolhido. */
export const CHAVE_DAS_COMPACTAS = 'producoes.compactas';
const ehListaDeColunas = (valor: unknown): valor is ColunaDoBloco[] =>
  Array.isArray(valor) && valor.every((k) => COLUNAS_DO_BLOCO.includes(k)) && new Set(valor).size === valor.length;
/** A recusa das colunas compactas: '' quando vale (a lista das colunas, sem repetir, também vazia). A aba aberta antes
    da troca ainda pode mandar a chave antiga. */
export const recusaDasCompactas = (valor: unknown): string => (ehListaDeColunas(valor) ? '' : 'Colunas compactas inválidas: mande a lista das colunas (entrada, produzindo, entregue).');

const ehTamanho = (valor: unknown): valor is TamanhoDoCard => TAMANHOS_DO_CARD.includes(valor as TamanhoDoCard);
const ehTamanhos = (valor: unknown): valor is Partial<Record<ColunaDoBloco, TamanhoDoCard>> =>
  !!valor && typeof valor === 'object' && !Array.isArray(valor) && Object.entries(valor).every(([k, t]) => COLUNAS_DO_BLOCO.includes(k as ColunaDoBloco) && ehTamanho(t));

/** A recusa dos tamanhos: '' quando vale (o tamanho de cada coluna que diz; a que não diz fica no de início). */
export const recusaDosTamanhos = (valor: unknown): string => (ehTamanhos(valor) ? '' : 'Tamanhos dos cards inválidos: mande o tamanho (compacto, medio, completo) de cada coluna (entrada, produzindo, entregue).');

/** A escolha antiga (#412) nos tamanhos de agora: a compacta no compacto; a grande, o card que ela mostrava (a Entrada
    e a Entregue sem a lista, no médio; a Produzindo com a lista, no completo). */
const daEscolhaAntiga = (compactas: readonly ColunaDoBloco[]): TamanhosDasColunas => ({
  entrada: compactas.includes('entrada') ? 'compacto' : 'medio',
  produzindo: compactas.includes('produzindo') ? 'compacto' : 'completo',
  entregue: compactas.includes('entregue') ? 'compacto' : 'medio',
});

/** Os tamanhos da pessoa: a escolha lembrada (a coluna que ela não diz, no de início); sem ela, a escolha antiga das
    compactas (#412), convertida; sem nenhuma (ou com a lembrada que já não vale), os de início. */
export const tamanhosDe = (preferencias: Record<string, unknown> | undefined): TamanhosDasColunas => {
  const lembrados = preferencias?.[CHAVE_DOS_TAMANHOS];
  if (ehTamanhos(lembrados)) return { ...TAMANHOS_DE_INICIO, ...lembrados };
  const antigas = preferencias?.[CHAVE_DAS_COMPACTAS];
  return ehListaDeColunas(antigas) ? daEscolhaAntiga(antigas) : TAMANHOS_DE_INICIO;
};

/* ---------- o tamanho por praça (#457) ---------- */

/** A chave das preferências da pessoa com o tamanho dos cards de cada coluna, por praça ({ SP: { entrada: 'medio', … } }):
    só as praças em que ela girou algum botão; as outras ficam no tamanho inicial (o global de antes, `tamanhosDe`). Nos
    outros agrupamentos (por designer, por atração), a chave é a do bloco, como nas divisórias por dia. */
export const CHAVE_DOS_TAMANHOS_POR_PRACA = 'producoes.tamanhosPorPraca';

/** Os tamanhos da pessoa em todas as praças: o inicial (de quem não escolheu) e as escolhas de cada praça. */
export interface TamanhosDasPracas {
  readonly inicio: TamanhosDasColunas;
  readonly pracas: Readonly<Record<string, TamanhosDasColunas>>;
}

const ehTamanhosPorPraca = (valor: unknown): valor is Record<string, Partial<Record<ColunaDoBloco, TamanhoDoCard>>> =>
  !!valor &&
  typeof valor === 'object' &&
  !Array.isArray(valor) &&
  Object.keys(valor).length <= SIGLAS_NO_MAXIMO &&
  Object.entries(valor).every(([praca, t]) => praca.length <= SIGLA_NO_MAXIMO && ehTamanhos(t));

/** A recusa dos tamanhos por praça: '' quando vale (o mapa das praças, cada uma com o tamanho das colunas que diz). */
export const recusaDosTamanhosPorPraca = (valor: unknown): string =>
  ehTamanhosPorPraca(valor) ? '' : 'Tamanhos dos cards por praça inválidos: mande, para cada praça, o tamanho (compacto, medio, completo) de cada coluna (entrada, produzindo, entregue).';

/** Os tamanhos da pessoa por praça: o inicial é o guardado de antes (o global, ou as compactas do #412, ou os de início);
    cada praça escolhida vale por cima dele (a coluna que ela não diz fica no inicial). A lembrada que não vale conta como
    nenhuma escolha. */
export const tamanhosDasPracasDe = (preferencias: Record<string, unknown> | undefined): TamanhosDasPracas => {
  const inicio = tamanhosDe(preferencias);
  const lembrados = preferencias?.[CHAVE_DOS_TAMANHOS_POR_PRACA];
  const pracas = ehTamanhosPorPraca(lembrados) ? Object.fromEntries(Object.entries(lembrados).map(([praca, t]) => [praca, { ...inicio, ...t }])) : {};
  return { inicio, pracas };
};

/** O tamanho dos cards de cada coluna de uma praça. */
export const tamanhosDaPraca = (t: TamanhosDasPracas, praca: string): TamanhosDasColunas => t.pracas[praca] ?? t.inicio;

/** A coluna de uma praça girada para o próximo tamanho; as outras colunas e as outras praças ficam. */
export const girarNaPraca = (t: TamanhosDasPracas, praca: string, k: ColunaDoBloco): TamanhosDasPracas => ({
  ...t,
  pracas: { ...t.pracas, [praca]: girarOTamanho(tamanhosDaPraca(t, praca), k) },
});

/** O tamanho que vem depois, no giro do botão: compacto → médio → completo → compacto. */
export const proximoTamanho = (t: TamanhoDoCard): TamanhoDoCard => TAMANHOS_DO_CARD[(TAMANHOS_DO_CARD.indexOf(t) + 1) % TAMANHOS_DO_CARD.length];

/** A coluna girada para o próximo tamanho; as outras ficam. */
export const girarOTamanho = (tamanhos: TamanhosDasColunas, k: ColunaDoBloco): TamanhosDasColunas => ({ ...tamanhos, [k]: proximoTamanho(tamanhos[k]) });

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

/* ---------- as divisórias por dia (#159; #284: em todas as colunas, recolhíveis) ---------- */

/** O dia do card na coluna (AAAA-MM-DD, em São Paulo): na Entrada, o dia em que entrou (sem ele, o da exibição, como na
    edição, e sem nenhum, hoje); em Produzindo, o dia do prazo e, sem prazo, o dia em que vai ao ar (sem nenhum dos dois,
    null: "sem data", no fim); no Entregue, o dia da entrega (sem o instante, o que acabou de ir, hoje). */
export function diaNaColuna(c: CardDaProducao, k: ColunaDoBloco, hoje: string): string | null {
  if (k === 'entrada') return c.entradaEm ? diaDoPrazo(c.entradaEm) : (c.exibe ?? hoje);
  if (k === 'produzindo') return c.prazo ? diaDoPrazo(c.prazo) : (c.exibe ?? null);
  return c.entregaEm ? diaDoPrazo(c.entregaEm) : hoje;
}

export interface DiaDaColuna {
  /** o dia (AAAA-MM-DD); null é o "sem data" da Produzindo */
  dia: string | null;
  cards: CardDaProducao[];
}

/** A coluna agrupada pelo dia de cada card (`diaNaColuna`); em cada dia, a ordem dos cards. A Entrada e o Entregue, do
    mais novo para o mais velho (o que acabou de chegar em cima); a Produzindo, do prazo mais perto para o mais longe (o
    atrasado em cima), com o "sem data" no fim. */
export function diasDaColuna(cards: readonly CardDaProducao[], k: ColunaDoBloco, hoje: string): DiaDaColuna[] {
  const dias = new Map<string | null, CardDaProducao[]>();
  for (const c of cards) {
    const dia = diaNaColuna(c, k, hoje);
    dias.set(dia, [...(dias.get(dia) ?? []), c]);
  }
  const subindo = k === 'produzindo';
  return [...dias.entries()]
    .sort(([a], [b]) => (a === null ? 1 : b === null ? -1 : subindo ? a.localeCompare(b) : b.localeCompare(a)))
    .map(([dia, cs]) => ({ dia, cards: cs.sort(ordemDosCards) }));
}

/** O Entregue agrupado pelo dia da entrega, do mais novo para o mais velho (`diasDaColuna`). */
export const diasDoEntregue = (cards: readonly CardDaProducao[], hoje: string) => diasDaColuna(cards, 'entregue', hoje);

/** A chave das preferências da pessoa com as divisórias que ela recolheu ou abriu (#284): { "SP/entregue/2026-11-27":
    true } (true, recolhida); sem a chave, cada uma como começa (`diaRecolhido`). */
export const CHAVE_DOS_DIAS = 'producoes.dias';
/** #408: a seção "Em aprovação" da Produzindo recolhe como as divisórias do dia, lembrada na mesma lista, com esta chave
    no lugar do dia ("SP/produzindo/em-aprovacao"). */
export const SECAO_EM_APROVACAO = 'em-aprovacao';
/** A chave de uma divisória: o bloco (a praça ou o grupo), a coluna e o dia ("sem-data" no sem data). */
export const chaveDoDia = (bloco: string, k: ColunaDoBloco, dia: string | null) => `${bloco}/${k}/${dia ?? 'sem-data'}`;
const DIAS_NO_MAXIMO = 300;
const CHAVE_DO_DIA_NO_MAXIMO = 80;
const ehMapaDeDias = (valor: unknown): valor is Record<string, boolean> =>
  !!valor && typeof valor === 'object' && !Array.isArray(valor) && Object.keys(valor).length <= DIAS_NO_MAXIMO && Object.entries(valor).every(([k, v]) => k.length <= CHAVE_DO_DIA_NO_MAXIMO && typeof v === 'boolean');

/** A recusa das divisórias lembradas: '' quando vale (o mapa da chave para recolhida, também vazio). */
export const recusaDosDias = (valor: unknown): string => (ehMapaDeDias(valor) ? '' : 'Divisórias inválidas: mande o mapa de cada divisória para recolhida (true) ou aberta (false).');

/** As divisórias que a pessoa recolheu ou abriu; a lembrada que já não vale conta como nenhuma. */
export const diasDe = (preferencias: Record<string, unknown> | undefined): Record<string, boolean> => {
  const lembrados = preferencias?.[CHAVE_DOS_DIAS];
  return ehMapaDeDias(lembrados) ? { ...lembrados } : {};
};

const somarDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** A divisória começa recolhida? Só os dias mais antigos do Entregue (fora os `DIAS_ABERTOS_DO_ENTREGUE` mais novos). */
export const diaRecolhidoDeInicio = (k: ColunaDoBloco, dia: string | null, hoje: string) => k === 'entregue' && !!dia && dia < somarDias(hoje, -(DIAS_ABERTOS_DO_ENTREGUE - 1));

/** O dia vencido há mais de uma semana (a janela que a Entregue mostra). */
export const passouDaSemana = (dia: string | null, hoje: string) => !!dia && dia < somarDias(hoje, -DIAS_DO_ENTREGUE);

/** A divisória está recolhida: como a pessoa deixou, ou, sem escolha, como começa. */
export function diaRecolhido(bloco: string, k: ColunaDoBloco, dia: string | null, hoje: string, lembrados: Readonly<Record<string, boolean>>): boolean {
  return lembrados[chaveDoDia(bloco, k, dia)] ?? diaRecolhidoDeInicio(k, dia, hoje);
}

/** As divisórias lembradas com a escolha nova: a igual ao começo sai (não precisa lembrar), e as de dias que já saíram
    da tela (mais de duas semanas para trás) também, para a lista não crescer. */
export function lembrarODia(lembrados: Readonly<Record<string, boolean>>, bloco: string, k: ColunaDoBloco, dia: string | null, recolhido: boolean, hoje: string): Record<string, boolean> {
  const limite = somarDias(hoje, -2 * DIAS_DO_ENTREGUE);
  const novos: Record<string, boolean> = {};
  for (const [chave, v] of Object.entries(lembrados)) {
    const d = /\/(\d{4}-\d{2}-\d{2})$/.exec(chave)?.[1];
    if (!d || d >= limite) novos[chave] = v;
  }
  const chave = chaveDoDia(bloco, k, dia);
  if (recolhido === diaRecolhidoDeInicio(k, dia, hoje)) delete novos[chave];
  else novos[chave] = recolhido;
  return novos;
}

/** A tela sem os cards apagados no card aberto (#297): saem dos blocos e das contagens na hora, antes da releitura. */
export function semOsApagados(tela: TelaDeProducoes, apagados: ReadonlySet<string>): TelaDeProducoes {
  if (!apagados.size) return tela;
  const fora = (c: CardDaProducao) => !apagados.has(c.producao ?? c.id);
  return { ...tela, blocos: tela.blocos.map((b) => ({ ...b, colunas: Object.fromEntries(COLUNAS_DO_BLOCO.map((k) => [k, b.colunas[k].filter(fora)])) as Record<ColunaDoBloco, CardDaProducao[]> })) };
}
