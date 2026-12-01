/* Os cards de filme que viram Produção (#239). Os cards de filme não entram na produção da arte do Teable (ADR 0001):
   lá só as claquetes dos roteiros. Por isso o PROMeiro lê os cards de filme direto do Trello (a exceção do ADR 0006,
   "o andamento dos cards de filme") e grava a Produção de cada um no SQLite dele.

   Entra o card de filme ativo: com a etiqueta dos Filmes, em qualquer lista (#365), ligado à tabela de filmes (tem exibição), sem a etiqueta IGNORAR,
   sem ser o separador de sessão (#232) nem o "DIA N" (#214), não arquivado, na Entrada ou em Produzindo, e de um filme
   que ainda não passou (a exibição de ontem em diante). A Produção leva a etapa (pela regra de sempre, etapaDaProducao,
   com as etiquetas de status do card), os designers (os membros, pelo nome do cadastro), as artes (o checklist), as
   marcadas, a praça (o campo Praça do card ou, sem ele, a praça dos filmes da Configuração), o filme
   e a prioridade. O due do card não é prazo (decisão do usuário): o filme fica sem prazo até alguém definir no card
   aberto, e daí o prazo vai ao due, como nas outras Produções.

   Depois de criada, a Produção acompanha o card: a etapa, os designers e as artes marcadas que mudaram no
   Trello viram eventos (o prazo não: o due que muda no Trello não é prazo), como na releitura do Teable. Pura: serve ao servidor e ao navegador. */
import { filmeSo, variosFilmes } from './filmeDoCard.ts';
import { eSeparadorDeSessao, ignorarCard } from './ignorarCard.ts';
import { nomeComparavel } from './ligarPeloNome.ts';
import { etapaDaProducao, type Etapa } from './producao.ts';
import { pracaSemOpcaoDoCard, pracasRegistradas, reconhecerPraca, type Praca } from './pracas.ts';

/** O card de filme como o Trello devolve (`/lists/{id}/cards` ou `/cards/{id}`, com membros, checklists e campos). */
export interface CardDeFilmeLido {
  id: string;
  name?: string;
  idList?: string;
  closed?: boolean;
  due?: string | null;
  dueComplete?: boolean;
  labels?: { name?: string }[];
  members?: { id?: string; fullName?: string }[];
  checklists?: { name?: string; checkItems?: { name?: string; state?: string }[] }[];
  customFieldItems?: { idCustomField?: string; idValue?: string }[];
}

/** A exibição do card (a tabela de exibições, ligada à de filmes): o instante e o filme. */
export interface ExibicaoDoCard {
  data: string | null;
  filme: { id: string; titulo: string } | null;
  /** #283: as exibições do card são de vários filmes (a semana, com os títulos na lista): sem filme e sem pôster */
  variosFilmes?: boolean;
}

/** O que a regra precisa saber do quadro e da Configuração. */
export interface RegrasDosCardsDeFilme {
  /** a lista dos filmes (id): só onde o card de filme nasce; quem é card de filme é a etiqueta (#365) */
  lista?: string;
  /** as listas em que o card conta como entregue: as saídas das praças e a dos entregues */
  saidas: readonly string[];
  /** o campo Praça (id) */
  campoPraca?: string;
  /** a praça dos cards de filme da Configuração: a opção (id) ou a sigla */
  pracaDosFilmes?: string;
  /** o campo Prioridade (id) e a opção ALTA dele */
  campoPrioridade?: string;
  prioridadeAlta?: string;
  pracas?: readonly Praca[];
  /** o nome do designer do cadastro pelo id do membro no Trello (null: o membro sem cadastro, que fica com o nome dele) */
  designerDoMembro?: (membro: string) => string | null;
  /** hoje, AAAA-MM-DD em São Paulo */
  hoje: string;
}

/** A Produção que sai do card de filme. */
export interface ProducaoDoCardDeFilme {
  cardId: string;
  claquete: string;
  praca: string;
  etapa: Etapa;
  marcador: string;
  designers: string[];
  artes: string[];
  artesMarcadas: string[];
  /** quando o card foi criado (o id do Trello traz o instante) */
  entradaEm: string | null;
  exibicaoEm: string | null;
  filmeId: string | null;
  filmeTitulo: string | null;
  /** #283: o card de vários filmes: o filme guardado antes sai (sem filme, sem pôster) */
  variosFilmes?: boolean;
  arquivada: boolean;
  /** 'ALTA' com a prioridade alta no card; null sem ela */
  prioridade: string | null;
  /** as etiquetas do card, pelo nome (#282: a regra "tem a etiqueta" das praças sem opção no Trello) */
  etiquetas: string[];
}

/** As etiquetas que são status da arte (o resto, a etiqueta de todos e a da sessão, não é andamento). */
const STATUS = new Set(['ENTRADA', 'PRODUZINDO', 'FINALIZADO', 'AGUARDANDO MATERIAL', 'EM APROVACAO', 'PEDIDO DE ALTERACAO', 'CAIU']);
export const ehStatusDaArte = (nome: unknown) => STATUS.has(nomeComparavel(String(nome ?? '')));

/** O instante em que o card foi criado: os 8 primeiros dígitos do id do Trello são os segundos. */
export function criadoEm(id: string): string | null {
  if (!/^[0-9a-f]{24}$/i.test(id)) return null;
  const s = parseInt(id.slice(0, 8), 16);
  return Number.isFinite(s) && s > 0 ? new Date(s * 1000).toISOString() : null;
}

/** O dia (AAAA-MM-DD) do instante em São Paulo. */
const diaEmSaoPaulo = (iso: string) => new Date(Date.parse(iso) - 3 * 3_600_000).toISOString().slice(0, 10);
const ontem = (hoje: string) => new Date(Date.parse(`${hoje}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

const valorDoCampo = (card: CardDeFilmeLido, campo?: string) => (campo ? (card.customFieldItems ?? []).find((i) => i.idCustomField === campo)?.idValue ?? '' : '');

/** A praça do card: a opção do campo Praça; sem ela, a praça dos filmes da Configuração; sem as duas, pelo nome. */
function pracaDoCard(card: CardDeFilmeLido, r: RegrasDosCardsDeFilme): string {
  const pracas = r.pracas ?? pracasRegistradas();
  const pelaOpcao = (v: string) => (v ? pracas.find((p) => p.opcao === v || p.sigla === v.toUpperCase())?.sigla ?? '' : '');
  return pelaOpcao(valorDoCampo(card, r.campoPraca)) || pelaOpcao(String(r.pracaDosFilmes ?? '').trim()) || reconhecerPraca(String(card.name ?? ''), pracas);
}

/** A Produção do card de filme (a regra não olha se ele entra: veja `cardDeFilmeEntra`). */
export function producaoDoCardDeFilme(card: CardDeFilmeLido, exibicao: ExibicaoDoCard | null, r: RegrasDosCardsDeFilme): ProducaoDoCardDeFilme {
  const designers = [
    ...new Map(
      (card.members ?? [])
        .map((m) => (m.id && r.designerDoMembro?.(m.id)) || String(m.fullName ?? '').trim())
        .filter(Boolean)
        .map((n) => [nomeComparavel(n), n] as const),
    ).values(),
  ];
  const status = (card.labels ?? []).map((l) => String(l?.name ?? '').trim()).filter(ehStatusDaArte);
  const entregue = !!card.dueComplete || (!!card.idList && r.saidas.includes(card.idList));
  const { etapa, marcador } = etapaDaProducao({ arquivado: !!card.closed, entregue, status, designers });
  const itens = (card.checklists ?? []).flatMap((c) => c.checkItems ?? []).map((i) => ({ nome: String(i.name ?? '').trim(), feita: i.state === 'complete' })).filter((i) => i.nome);
  const alta = !!r.campoPrioridade && !!r.prioridadeAlta && valorDoCampo(card, r.campoPrioridade) === r.prioridadeAlta;
  return {
    cardId: card.id,
    claquete: String(card.name ?? '').trim(),
    praca: pracaDoCard(card, r),
    etapa,
    marcador,
    designers,
    artes: itens.map((i) => i.nome),
    artesMarcadas: itens.filter((i) => i.feita).map((i) => i.nome),
    entradaEm: criadoEm(card.id),
    exibicaoEm: exibicao?.data ?? null,
    filmeId: exibicao?.filme?.id || null,
    filmeTitulo: exibicao?.filme?.titulo || null,
    ...(exibicao?.variosFilmes ? { variosFilmes: true } : {}),
    arquivada: etapa === 'arquivada',
    prioridade: alta ? 'ALTA' : null,
    etiquetas: [...new Set((card.labels ?? []).map((l) => String(l?.name ?? '').trim()).filter(Boolean))],
  };
}

/**
 * O card é card de filme? #355, #365: só a etiqueta decide, pela regra das praças (a mesma que põe o card no bloco dos
 * Filmes, #282), em qualquer lista: a praça sem opção no Trello em que o card fica é a praça dos filmes (a marcada, e
 * não outra com regra de etiqueta). O card que ela não põe nos Filmes segue como Produção comum.
 */
export function cardDeFilmePelaPraca(card: { name?: string; labels?: { name?: string }[] }, pracas: readonly Praca[] = pracasRegistradas()): boolean {
  const etiquetasDoTrello = (card.labels ?? []).map((l) => String(l?.name ?? '').trim()).filter(Boolean);
  return pracaSemOpcaoDoCard({ claquete: String(card.name ?? ''), etiquetasDoTrello }, pracas)?.filmes === true;
}

/**
 * O card de filme vira Produção? Com a etiqueta dos Filmes, em qualquer lista (#365: só a etiqueta decide), com exibição
 * (ligado à tabela de filmes), sem IGNORAR, sem ser separador, não arquivado, na Entrada ou em Produzindo e de um filme
 * que ainda não passou (de ontem em diante).
 */
export function cardDeFilmeEntra(card: CardDeFilmeLido, exibicao: ExibicaoDoCard | null, r: RegrasDosCardsDeFilme): boolean {
  if (card.closed || !cardDeFilmePelaPraca(card, r.pracas ?? pracasRegistradas())) return false;
  if (!exibicao || ignorarCard(card) || eSeparadorDeSessao(card.name)) return false;
  const dia = exibicao.data ? diaEmSaoPaulo(exibicao.data) : diaDoNome(card.name, r.hoje);
  if (dia && dia < ontem(r.hoje)) return false;
  const { etapa } = producaoDoCardDeFilme(card, exibicao, r);
  return etapa === 'entrada' || etapa === 'produzindo';
}

/* ---------- a exibição do card: pela ligação ou, no card legado, pelo nome ---------- */

/** Uma linha da tabela de exibições, como o servidor lê. */
export interface ExibicaoLida extends ExibicaoDoCard {
  /** o card ligado ('' no card legado, criado pelo FilmeBOT antes da migração) */
  card: string;
  /** o nome da exibição (o nome do card: "SESSÃO DD/MM - TÍTULO") */
  exibicao: string;
  sessao: string;
}

/** Um filme da tabela de filmes. */
export interface FilmeLido {
  id: string;
  titulo: string;
}

/** O nome do card de filme lido: "SESSÃO DD/MM - TÍTULO (ANO) INÉDITO" → a sessão, o dia, o mês e o título. */
export function lerNomeDoCardDeFilme(nome: unknown): { sessao: string; dia: number; mes: number; titulo: string } | null {
  const m = /^(.*?)\s+(\d{1,2})\/(\d{1,2})\s*[-–—]\s*(.+)$/.exec(String(nome ?? '').trim());
  if (!m) return null;
  return { sessao: m[1].trim(), dia: Number(m[2]), mes: Number(m[3]), titulo: m[4].trim() };
}

/** O título sem o ano e sem o INÉDITO, comparável. */
const tituloComparavel = (t: string) => nomeComparavel(t.replace(/\(\s*\d{4}\s*\)/g, ' ').replace(/\bin[eé]dito\b/gi, ' '));

/** O dia e o mês (em São Paulo) do instante. */
const diaEMes = (iso: string | null) => {
  if (!iso) return null;
  const d = diaEmSaoPaulo(iso);
  return { dia: Number(d.slice(8, 10)), mes: Number(d.slice(5, 7)) };
};

/**
 * A exibição do card de filme. O card criado pelo PROMeiro tem a ligação (o card_ID da exibição). O card legado, criado
 * pelo FilmeBOT antes da migração, não tem: casa pelo nome da exibição (igual ao do card) ou pela sessão, o dia e o
 * título do nome do card ("SESSÃO DD/MM - TÍTULO"); sem exibição, pelo título na tabela de filmes (a exibição sem a
 * data). null: o card não está ligado à tabela de filmes.
 */
export function exibicaoDoCard(card: CardDeFilmeLido, exibicoes: readonly ExibicaoLida[], filmes: readonly FilmeLido[] = []): ExibicaoDoCard | null {
  const doCard = exibicoes.find((e) => e.card === card.id);
  if (doCard) {
    // #283: o pôster é de um filme só; o card das exibições de vários filmes fica sem filme
    const filmes = exibicoes.filter((e) => e.card === card.id).map((e) => e.filme);
    return variosFilmes(filmes) ? { data: doCard.data, filme: null, variosFilmes: true } : { data: doCard.data, filme: filmeSo(filmes) ?? doCard.filme };
  }
  const nome = nomeComparavel(String(card.name ?? ''));
  const semCard = exibicoes.filter((e) => !e.card || e.card === card.id);
  const peloNome = nome ? semCard.find((e) => nomeComparavel(e.exibicao) === nome) : null;
  if (peloNome) return { data: peloNome.data, filme: peloNome.filme };
  const lido = lerNomeDoCardDeFilme(card.name);
  if (!lido) return null;
  const titulo = tituloComparavel(lido.titulo);
  const mesmoTitulo = (t: string | undefined) => !!t && !!titulo && tituloComparavel(t) === titulo;
  const pelaSessao = semCard.find((e) => {
    const dm = diaEMes(e.data);
    return nomeComparavel(e.sessao) === nomeComparavel(lido.sessao) && dm?.dia === lido.dia && dm?.mes === lido.mes && mesmoTitulo(e.filme?.titulo);
  });
  if (pelaSessao) return { data: pelaSessao.data, filme: pelaSessao.filme };
  const filme = filmes.find((f) => mesmoTitulo(f.titulo));
  return filme ? { data: null, filme: { id: filme.id, titulo: filme.titulo } } : null;
}

/** O dia (AAAA-MM-DD) do "DD/MM" do nome do card, no ano mais perto de hoje; null sem ele. */
export function diaDoNome(nome: unknown, hoje: string): string | null {
  const lido = lerNomeDoCardDeFilme(nome);
  if (!lido || lido.mes < 1 || lido.mes > 12 || lido.dia < 1 || lido.dia > 31) return null;
  const ano = Number(hoje.slice(0, 4));
  const mesDeHoje = Number(hoje.slice(5, 7));
  const a = lido.mes - mesDeHoje > 6 ? ano - 1 : mesDeHoje - lido.mes > 6 ? ano + 1 : ano;
  return `${a}-${String(lido.mes).padStart(2, '0')}-${String(lido.dia).padStart(2, '0')}`;
}

/** O que a Produção guardada diz, para comparar com o card. */
export interface GuardadoDoCardDeFilme {
  etapa: Etapa;
  designers: readonly string[];
  artesMarcadas: readonly string[];
}

export interface EventoDoCardDeFilme {
  tipo: 'etapa' | 'arquivada' | 'desarquivada' | 'designer-entrou' | 'designer-saiu' | 'arte-marcada' | 'arte-desmarcada';
  antes: string | null;
  depois: string | null;
  quando: string;
  /** card + tipo + campo + valor + quando: o mesmo evento não entra duas vezes */
  chave: string;
}

/**
 * O que mudou no card desde a Produção guardada, em eventos (como a releitura do Teable): a etapa, os designers que
 * entraram e os que saíram e as artes marcadas e desmarcadas. O due não é prazo e não vira evento. `quando` é o instante da leitura do Trello.
 */
export function eventosDoCardDeFilme(antes: GuardadoDoCardDeFilme, p: ProducaoDoCardDeFilme, quando: string): EventoDoCardDeFilme[] {
  const evento = (tipo: EventoDoCardDeFilme['tipo'], a: string | null, d: string | null): EventoDoCardDeFilme => ({
    tipo,
    antes: a,
    depois: d,
    quando,
    chave: `trello-filme:${p.cardId}:${tipo}::${d ?? a ?? ''}:${quando}`,
  });
  const evs: EventoDoCardDeFilme[] = [];
  if (p.etapa !== antes.etapa) evs.push(evento(p.etapa === 'arquivada' ? 'arquivada' : antes.etapa === 'arquivada' ? 'desarquivada' : 'etapa', antes.etapa, p.etapa));
  const tem = (lista: readonly string[], nome: string) => lista.some((x) => nomeComparavel(x) === nomeComparavel(nome));
  for (const d of p.designers) if (!tem(antes.designers, d)) evs.push(evento('designer-entrou', null, d));
  for (const d of antes.designers) if (!tem(p.designers, d)) evs.push(evento('designer-saiu', d, null));
  for (const a of p.artesMarcadas) if (!tem(antes.artesMarcadas, a)) evs.push(evento('arte-marcada', null, a));
  // a desmarcada só se o item ainda está no checklist (o apagado no card aberto sai das artes, não é desmarcado)
  for (const a of antes.artesMarcadas) if (!tem(p.artesMarcadas, a) && tem(p.artes, a)) evs.push(evento('arte-desmarcada', a, null));
  return evs;
}
