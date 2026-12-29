import type { Andamento, PresencaNosRoteiros, Resumo } from '../dados/armazenamento';
import type { Meta } from '../modelo/tipos';
import { claquetePadrao } from '../modelo/vocabularios';
import { pendenciasGuardadas } from '../modelo/exportar';
import { apelidoDoRoteiro } from '../dados/apelidos';
import { dataPorExtenso } from './util';
import { diaDeBrasilia, diaEHoraDoPrazo, mesDoPeriodo, mesFaladoDoPeriodo, horaCurta } from '../modelo/prazo';
import { filaDaRevisao } from '../modelo/botaoDaRevisao';
import { contaDasArtes, type ContaDasArtes } from '../modelo/alteracoes';
import { diaDoInstante, diaNaAgenda, type CriterioDaAgenda } from '../modelo/agendaDaProducao';

/**
 * A claquete que a tela mostra (agenda, ficha da fila, topo do editor): o apelido da claquete do roteiro (#120, #154), quando há; senão, o nome
 * de hoje na produção da arte (Teable), quando o andamento traz; senão, a guardada no PROMeiro no padrão da casa
 * (`claquetePadrao`). Só para mostrar: o nome guardado e o enviado não mudam. Vazia quando não há claquete (quem chama
 * põe o título ou "Sem claquete").
 */
export const claqueteParaMostrar = (meta: Pick<Meta, 'claquete'>, andamento?: Partial<Andamento> | null, roteiro?: string): string =>
  apelidoDoRoteiro(roteiro) || andamento?.claquete?.trim() || claquetePadrao(meta.claquete ?? '');

/** As artes que o card da agenda mostra: a contagem da produção da arte (Teable), quando o andamento traz; senão a do PROMeiro. */
export const artesParaMostrar = (r: Pick<Resumo, 'nArtes'>, andamento?: Andamento | null): number => andamento?.artes ?? r.nArtes;

/** A conta das artes na ficha da Fila e no card da agenda (#569): a de toda tela (`contaDasArtes`, "1 de 4 artes"). Com
    a Produção, a do card dela (as artes e as alterações, as marcadas e a etapa), o mesmo número do quadro e do card
    aberto; sem ela, nenhuma pronta das que o roteiro pede. */
export function contaNaFila(r: Pick<Resumo, 'nArtes'>, andamento?: Andamento | null): ContaDasArtes {
  const card = andamento?.card;
  if (card) return contaDasArtes(card.artes.entregues, card.artes.aProduzir ?? artesParaMostrar(r, andamento), card.etapa, { palavra: true });
  return contaDasArtes(0, artesParaMostrar(r, andamento), andamento?.entregue ? 'entregue' : null, { palavra: true });
}

/* A fila organizada pela data de exibição: o que vai ao ar primeiro vem primeiro, e o que já foi ao ar
   desce para um grupo recolhido. Dentro de cada dia, o que pede revisão vem antes. */

export interface GrupoDia {
  chave: string;
  titulo: string;
  subtitulo: string;
  itens: Resumo[];
}

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** O dia AAAA-MM-DD de uma data, no fuso do navegador. */
export const isoLocal = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** A data de exibição veio completa (AAAA-MM-DD)? */
const ehData = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const maiuscula = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Já tem card no Trello (mandado pelo PROMeiro ou pelo upload antigo). */
export const noTrello = (r: Resumo) => r.trello?.estado === 'enviado' || r.trello?.estado === 'duplicado';

/** Pede alguém olhar: tem pendência, falta responder se é uma v2 do que já está na produção, ou o envio parou no meio. */
export const pedeRevisao = (r: Resumo) => !!pendenciasGuardadas(r.meta.revisar).length || !!r.meta.naProducao || !!r.trello?.incompleto;

// dentro do dia: o que pede revisão, depois os prontos, e por último o que já está no Trello
const ordemNoDia = (a: Resumo, b: Resumo) =>
  +noTrello(a) - +noTrello(b) || +pedeRevisao(b) - +pedeRevisao(a) || b.atualizadoEm.localeCompare(a.atualizadoEm);

function nomear(iso: string, hoje: string, amanha: string): Pick<GrupoDia, 'titulo' | 'subtitulo'> {
  const [a, m, d] = iso.split('-').map(Number);
  const data = new Date(a, m - 1, d);
  const extenso = `${d} de ${MESES[m - 1]}`;
  if (iso === hoje) return { titulo: 'Hoje', subtitulo: `${DIAS[data.getDay()]}, ${extenso}` };
  if (iso === amanha) return { titulo: 'Amanhã', subtitulo: `${DIAS[data.getDay()]}, ${extenso}` };
  return { titulo: maiuscula(DIAS[data.getDay()]), subtitulo: extenso };
}

/** O que a fila desenha: os roteiros menos o que está saindo (no prazo do desfazer) e o que já foi apagado.
 *  O apagado fica fora desde o começo do apagar, sem esperar o servidor confirmar (senão ele pisca de volta). */
export function filaVisivel(roteiros: Resumo[] | null, saindo: string | undefined, apagados: ReadonlySet<string>): Resumo[] {
  return (roteiros ?? []).filter((r) => r.id !== saindo && !apagados.has(r.id));
}

/** O que ainda pede trabalho: nem foi ao ar, nem já está no Trello, nem herdou a Produção que já foi entregue (#571: a
    revisão que falta fica no card, o "falta revisar"). É isso que a fila conta e a tecla R percorre. */
export function pendentes(lista: Resumo[], agora = diaDeBrasilia()): Resumo[] {
  const hoje = isoLocal(agora);
  return lista.filter((r) => !noTrello(r) && r.etapaDaProducao !== 'entregue' && !(ehData(r.meta.dataExibicao) && r.meta.dataExibicao < hoje));
}

/** O que a pessoa via na Fila ao abrir o roteiro (#645). */
export interface RecorteDaFila {
  /** na ordem da tela */
  ids: string[];
  /** com a busca ou o filtro: o próximo é só um destes. Sem eles, o que chegou depois entra no fim */
  soEles: boolean;
  /** o filtro era "prontos": o próximo também é um pronto, que não pede revisão */
  prontos: boolean;
}

/** A fila de revisão em ordem: os roteiros que pedem revisão (fora o que já está no Trello e o que já foi ao ar), mais o
    roteiro em que estou, na ordem da Fila (os dias, e no dia o que pede revisão). É o que o botão principal da revisão
    recebe (`filaDaRevisao`, no núcleo dele): o próximo para revisar, a contagem e as setas saem dela. O que está sendo
    mandado agora também sai. Com o `recorte`, a ordem em que a pessoa via, com o roteiro em que estou no lugar dele mesmo
    depois de enviado; o roteiro que ela não via na Fila não usa o recorte. */
export function ordemDaRevisao(fila: Resumo[], roteiro?: string, agora = diaDeBrasilia(), recorte: RecorteDaFila | null = null): Resumo[] {
  const vista = roteiro && recorte?.ids.includes(roteiro) ? recorte : null;
  const vale = (r: Resumo) => r.id === roteiro || (r.trello?.estado !== 'enviando' && (vista?.prontos || pedeRevisao(r)));
  const ordem = agruparPorDia(pendentes(fila, agora).filter(vale), agora).proximos.flatMap((g) => g.itens);
  if (!vista) return ordem;
  const atual = fila.find((r) => r.id === roteiro);
  const lugar = new Map(vista.ids.map((id, i) => [id, i]));
  const naVista = [...(atual ? [atual] : []), ...ordem.filter((r) => r.id !== roteiro && (!vista.soEles || lugar.has(r.id)))];
  return naVista.sort((a, b) => (lugar.get(a.id) ?? lugar.size) - (lugar.get(b.id) ?? lugar.size));
}

/** O próximo roteiro para revisar, na ordem da fila: o que ainda pede revisão, que ninguém revisou (nem eu) e que
    nenhuma outra pessoa está com aberto agora, fora o roteiro em que estou. Sem nenhum, undefined: quem pediu volta para
    a fila. É o que o Enviar do editor e a tecla R da fila abrem; a regra mora no núcleo do botão (`filaDaRevisao`).
    Abrir à mão um roteiro em que alguém já está continua livre (é a edição simultânea); só a sugestão do próximo pula. */
export function proximoParaRevisar(fila: Resumo[], eu: { email?: string; roteiro?: string }, presenca: PresencaNosRoteiros, agora = diaDeBrasilia(), recorte: RecorteDaFila | null = null): Resumo | undefined {
  return filaDaRevisao(ordemDaRevisao(fila, eu.roteiro, agora, recorte), eu, presenca).proximo;
}

/** De quanto em quanto tempo a etapa dos cards (a agenda) e o ciclo de "meus roteiros" (#102) são lidos de novo, com a
    aba à vista. */
export const LER_ANDAMENTO_MS = 60_000;

/** O subtítulo do "Sem data" (#615): só fala de arquivo quando todos vieram de arquivo; o roteiro escrito no PROMeiro não
    veio de arquivo nenhum. */
const semDataPorque = (itens: Resumo[]) => (itens.every((r) => !r.escrito) ? 'a data de exibição não veio no arquivo' : 'ainda sem a data de exibição');

/** diasExtras: dias que aparecem mesmo sem roteiro (os dias que só têm filme). */
export function agruparPorDia(lista: Resumo[], agora = diaDeBrasilia(), diasExtras: string[] = []): { proximos: GrupoDia[]; exibidos: GrupoDia[] } {
  const hoje = isoLocal(agora);
  const amanha = isoLocal(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1));
  const porDia = new Map<string, Resumo[]>();
  for (const r of lista) {
    const k = ehData(r.meta.dataExibicao) ? r.meta.dataExibicao : '';
    if (!porDia.has(k)) porDia.set(k, []);
    porDia.get(k)!.push(r);
  }
  for (const k of diasExtras) if (ehData(k) && k >= hoje && !porDia.has(k)) porDia.set(k, []);
  const grupo = (k: string): GrupoDia => ({
    chave: k || 'sem-data',
    ...(k ? nomear(k, hoje, amanha) : { titulo: 'Sem data', subtitulo: semDataPorque(porDia.get(k)!) }),
    itens: porDia.get(k)!.sort(ordemNoDia),
  });
  const datas = [...porDia.keys()].filter(Boolean);
  const proximos = datas.filter((k) => k >= hoje).sort().map(grupo);
  if (porDia.has('')) proximos.push(grupo(''));
  const exibidos = datas.filter((k) => k < hoje).sort().reverse().map(grupo);
  return { proximos, exibidos };
}

/* ---------- No Trello: a semana de agenda ---------- */

/** O dia de uma semana de agenda: sete colunas fixas; na semana de agora, a primeira é ontem e a segunda é hoje. */
export interface DiaDaSemana {
  iso: string;
  /** "ter", "qua"… */
  diaDaSemana: string;
  numero: number;
  /** "ontem", "hoje" ou "amanhã", escritos à mão; nos outros dias, vazio. */
  marca: '' | 'ontem' | 'hoje' | 'amanhã';
  fimDeSemana: boolean;
  cards: CardDaSemana[];
}

/** Um roteiro já no Trello, com a etapa do card na produção da arte. */
export interface CardDaSemana {
  r: Resumo;
  etapa: EtapaDoCard;
  /** As etiquetas, os designers e a entrega do card, para o card aberto. */
  andamento?: Andamento;
  /** A claquete está na lista de prioridade (a que dá a prioridade ALTA no envio): o card ganha o risco à mão. */
  prioridade: boolean;
  /** Quando o card entrou na produção da arte (ISO), ou vazio se não se sabe (entradaDoCard). */
  entrada: string;
  /** Por entrega: o card ainda não saiu e fica, tracejado, no dia do prazo da Produção (#222) ou, sem ele, no da
      exibição. Nos outros critérios, não. */
  aEntregar: boolean;
}

export type { CriterioDaAgenda };
export const CRITERIOS: CriterioDaAgenda[] = ['exibicao', 'entrada', 'entrega'];
export const NOME_DO_CRITERIO: Record<CriterioDaAgenda, string> = { exibicao: 'exibição', entrada: 'entrada', entrega: 'entrega' };

/** Quando o card entrou na produção da arte: a data_entrada da ARTE_producao; sem ela, a hora do envio pelo PROMeiro.
    O card que já estava lá (duplicado) não entrou pelo envio: sem a data_entrada, não se sabe. */
export function entradaDoCard(r: Resumo, a: Andamento | undefined): string {
  if (diaDoInstante(a?.entrada)) return a!.entrada!;
  return r.trello?.estado === 'enviado' && diaDoInstante(r.trello.em) ? r.trello.em : '';
}

/** O card já saiu (tem a data_entrega). */
const saiu = (c: Pick<CardDaSemana, 'andamento'>) => !!diaDoInstante(c.andamento?.entrega);

/** Uma Produção como o servidor a manda para a Agenda (GET /api/producoes/agenda): sempre com o card. */
export interface ProducaoNaAgenda {
  roteiro: string | null;
  andamento: Andamento;
}

const SO_PRODUCAO = 'producao:';
/** O card da Agenda que é só Produção (não veio de um roteiro da Fila): não se tira da fila. */
export const ehSoProducao = (r: Pick<Resumo, 'id'>) => r.id.startsWith(SO_PRODUCAO);

/** Os enviados mais as Produções que nenhum deles já mostra, na forma que a agenda lê. Quem mostra qual é o id da
    Produção no andamento; sem ele (a leitura do andamento falhou), o roteiro ligado e a praça dele (sem praça, a
    primeira). */
export function comAsProducoes(enviados: Resumo[], andamento: Record<string, Andamento>, producoes: readonly ProducaoNaAgenda[]): { lista: Resumo[]; andamento: Record<string, Andamento> } {
  const jaTem = new Set(enviados.map((r) => andamento[r.id]?.producao));
  const semId = new Map(enviados.filter((r) => !andamento[r.id]?.producao).map((r) => [r.id, r.meta.praca?.toUpperCase()]));
  const lista = [...enviados];
  const juntos = { ...andamento };
  for (const { roteiro, andamento: a } of producoes) {
    const card = a.card!;
    if (jaTem.has(card.id)) continue;
    // sem o id, o roteiro já mostra uma delas: as das outras praças são outros cards
    if (roteiro && semId.has(roteiro) && (!semId.get(roteiro) || semId.get(roteiro) === card.praca.toUpperCase())) {
      semId.delete(roteiro);
      continue;
    }
    const id = SO_PRODUCAO + card.id;
    jaTem.add(card.id);
    juntos[id] = a;
    lista.push({
      id,
      meta: { claquete: card.claquete, praca: card.praca, dataExibicao: card.exibe ?? '', revisar: [] } as unknown as Meta,
      nArtes: card.artes.aProduzir ?? 0,
      atualizadoEm: '',
      dono: null,
      publico: true,
      meu: false,
      trello: { estado: 'enviado', em: '' },
    });
  }
  return { lista, andamento: juntos };
}

/** O dia (ISO) em que o card fica na agenda pelo critério (`diaNaAgenda`), ou vazio ("sem data"). */
export function diaDe(c: Pick<CardDaSemana, 'r' | 'andamento' | 'entrada'>, criterio: CriterioDaAgenda): string {
  const exibicao = ehData(c.r.meta.dataExibicao) ? c.r.meta.dataExibicao : '';
  return diaNaAgenda({ exibicao, entrada: c.entrada, entrega: c.andamento?.entrega, prazo: c.andamento?.prazo }, criterio);
}

/** O que o card fechado mostra à direita. As outras etapas (aguardando material, pedido de alteração…) não aparecem. */
export type EtapaDoCard = 'produzindo' | 'aprovacao' | 'entregue' | 'caiu' | null;

/** A etapa a partir das etiquetas do card na produção da arte: o card que caiu vence tudo, e entregue vale como finalizado. */
export function etapaDoCard(a: Andamento | undefined): EtapaDoCard {
  const status = (a?.status ?? []).map((s) => s.toUpperCase());
  if (status.includes('CAIU')) return 'caiu';
  if (a?.entregue || status.includes('FINALIZADO')) return 'entregue';
  if (status.includes('EM APROVAÇÃO')) return 'aprovacao';
  if (status.includes('PRODUZINDO')) return 'produzindo';
  return null;
}

export interface Semana {
  dias: DiaDaSemana[];
  /** Os enviados sem data de exibição (VT de evento…): não cabem em coluna nenhuma. */
  semData: CardDaSemana[];
  /** Os cards nas sete colunas, e quantos deles já foram entregues (o resumo do título). */
  total: number;
  entregues: number;
  /** Por entrega: quantos dos cards nas sete colunas ainda não saíram ("N a entregar"). */
  aEntregar: number;
  /** Quantos dos cards nas sete colunas estão na lista de prioridade ("N prioridades", à mão). */
  comPrioridade: number;
  /** Os dias antes de ontem que têm card, do mais recente para o mais antigo (o link "dias anteriores"). */
  anteriores: { iso: string; titulo: string; cards: CardDaSemana[] }[];
  /** "23 – 29 nov", "30 nov – 6 dez". */
  periodo: string;
}

const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const somarDias = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dataDoIso = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
};

/** A ordem dentro do dia: o que caiu desce para o fim; por exibição, pela claquete; por entrada, na ordem em que
    entraram; por entrega, na ordem em que saíram, e o que ainda não saiu depois. */
function ordemDoDia(criterio: CriterioDaAgenda) {
  const claquete = (c: CardDaSemana) => c.r.meta.claquete || c.r.meta.titulo || '';
  const quando = (s: string | null | undefined) => (s ? Date.parse(s) || 0 : 0);
  return (a: CardDaSemana, b: CardDaSemana) => {
    const caiu = +(a.etapa === 'caiu') - +(b.etapa === 'caiu');
    if (caiu) return caiu;
    if (criterio === 'entrada' && a.entrada && b.entrada && quando(a.entrada) !== quando(b.entrada)) return quando(a.entrada) - quando(b.entrada);
    if (criterio === 'entrega') {
      const [sa, sb] = [saiu(a), saiu(b)];
      if (sa !== sb) return sa ? -1 : 1;
      if (sa && quando(a.andamento!.entrega) !== quando(b.andamento!.entrega)) return quando(a.andamento!.entrega) - quando(b.andamento!.entrega);
    }
    return claquete(a).localeCompare(claquete(b), 'pt-BR');
  };
}

/** A prioridade do card da agenda (o grifo e o filtro): com Produção (#455), a dela, a mesma do card compacto; sem
    ela, a da lista de prioridade da claquete. */
const prioridadeDoCard = (a: Andamento | undefined): boolean => (a?.card ? !!a.card.alta : !!a?.prioridade);

/** O roteiro enviado como o card da agenda, no critério. */
export function cardDaAgenda(r: Resumo, a: Andamento | undefined, criterio: CriterioDaAgenda): CardDaSemana {
  const etapa = etapaDoCard(a);
  const c = { r, etapa, andamento: a, prioridade: prioridadeDoCard(a), entrada: entradaDoCard(r, a), aEntregar: false };
  c.aEntregar = criterio === 'entrega' && !saiu(c) && etapa !== 'caiu' && etapa !== 'entregue';
  return c;
}

/** Os dias da agenda a partir do dia `primeiro` (contado de hoje: -1 é ontem), com os cards de cada um pelo critério,
    mais o "sem data" e os dias anteriores à semana de agora: o que a semana do computador e a faixa do celular têm em
    comum. */
function montarDias(lista: Resumo[], andamento: Record<string, Andamento>, agora: Date, primeiro: number, quantos: number, criterio: CriterioDaAgenda): Pick<Semana, 'dias' | 'semData' | 'anteriores'> {
  const ontem = isoLocal(somarDias(agora, -1));
  const hoje = isoLocal(agora);
  const amanha = isoLocal(somarDias(agora, 1));
  const enviados = lista.filter(noTrello).map((r) => cardDaAgenda(r, andamento[r.id], criterio));
  const ordem = ordemDoDia(criterio);
  const dia = new Map(enviados.map((c) => [c.r.id, diaDe(c, criterio)]));
  const doDia = (iso: string) => enviados.filter((c) => dia.get(c.r.id) === iso).sort(ordem);
  const dias = Array.from({ length: quantos }, (_, i): DiaDaSemana => {
    const d = somarDias(agora, primeiro + i);
    const iso = isoLocal(d);
    return { iso, diaDaSemana: DIAS_CURTOS[d.getDay()], numero: d.getDate(), marca: iso === ontem ? 'ontem' : iso === hoje ? 'hoje' : iso === amanha ? 'amanhã' : '', fimDeSemana: d.getDay() === 0 || d.getDay() === 6, cards: doDia(iso) };
  });
  const semData = doDia('');
  // os dias anteriores: antes do primeiro dia da semana de agora do critério
  const corte = isoLocal(somarDias(agora, inicioDaSemana(0, criterio)));
  const passados = [...new Set([...dia.values()].filter((d) => d && d < corte))].sort().reverse();
  const anteriores = passados.map((iso) => ({ iso, titulo: dataPorExtenso(iso), cards: doDia(iso) }));
  return { dias, semData, anteriores };
}

/** A outra data, discreta, no pé do card: o dia da coluna já diz uma; o pé diz a outra que importa no critério.
    Por exibição, quando entrou ("entrou ter 24"); por entrada, a hora e quando vai ao ar ("21h59 · ao ar dom 29");
    por entrega, o que saiu: a hora e quando vai ao ar, com "depois do ar" quando saiu depois da exibição; o que ainda
    não saiu: quando entrou. Sem a data que ele diria, nada (null). */
export interface PeDoCard {
  /** "21h59", ou vazio. */
  hora: string;
  rotulo: 'entrou' | 'ao ar' | 'sem exibição';
  /** "hoje", "ontem", "amanhã" ou "dom 29"; vazio em "sem exibição". */
  dia: string;
  depoisDoAr: boolean;
}

/** "hoje", "ontem", "amanhã" ou "dom 29". */
function diaCurto(iso: string, agora: Date): string {
  if (iso === isoLocal(agora)) return 'hoje';
  if (iso === isoLocal(somarDias(agora, -1))) return 'ontem';
  if (iso === isoLocal(somarDias(agora, 1))) return 'amanhã';
  const d = dataDoIso(iso);
  return `${DIAS_CURTOS[d.getDay()]} ${d.getDate()}`;
}
/** A hora de um instante ISO em Brasília (#448), como o pé do card escreve: "9h05", "22h30", "8h". */
const horaDoInstante = (s: string) => horaCurta(diaEHoraDoPrazo(s).hora);

export function peDoCard(c: Pick<CardDaSemana, 'r' | 'andamento' | 'entrada'>, criterio: CriterioDaAgenda, agora = diaDeBrasilia()): PeDoCard | null {
  const exibicao = ehData(c.r.meta.dataExibicao) ? c.r.meta.dataExibicao : '';
  const aoAr = (hora: string, depoisDoAr = false): PeDoCard => (exibicao ? { hora, rotulo: 'ao ar', dia: diaCurto(exibicao, agora), depoisDoAr } : { hora, rotulo: 'sem exibição', dia: '', depoisDoAr: false });
  if (criterio === 'entrada') return aoAr(c.entrada ? horaDoInstante(c.entrada) : '');
  if (criterio === 'entrega' && saiu(c)) {
    const entrega = c.andamento!.entrega!;
    return aoAr(horaDoInstante(entrega), !!exibicao && diaDoInstante(entrega) > exibicao);
  }
  const entrou = diaDoInstante(c.entrada);
  return entrou ? { hora: '', rotulo: 'entrou', dia: diaCurto(entrou, agora), depoisDoAr: false } : null;
}

/** A semana começa em ontem, para o dia que passou estar sempre à mão; hoje fica na segunda coluna. Por entrada, a
    semana termina hoje (ninguém entra amanhã). deslocamento: quantas semanas para a frente (ou para trás, negativo) a
    partir da de agora. */
export function montarSemana(lista: Resumo[], andamento: Record<string, Andamento>, agora = diaDeBrasilia(), deslocamento = 0, criterio: CriterioDaAgenda = 'exibicao'): Semana {
  const { dias, semData, anteriores } = montarDias(lista, andamento, agora, inicioDaSemana(deslocamento, criterio), 7, criterio);
  return { dias, semData, anteriores, periodo: periodoCurto(dias[0].iso, dias[6].iso), ...resumoDosDias(dias) };
}

/** O primeiro dia da semana de agenda `deslocamento` semanas para a frente (ou para trás), contado de hoje: a de agora
    começa ontem (-1); por entrada, seis dias atrás (-6), para terminar hoje. É a posição da semana no eixo que conta
    (eixoDaSemana). */
export const inicioDaSemana = (deslocamento: number, criterio: CriterioDaAgenda = 'exibicao') => deslocamento * 7 + (criterio === 'entrada' ? -6 : -1);

/** O resumo de alguns dias da agenda: os cards, quantos foram entregues e quantos estão na lista de prioridade. */
export function resumoDosDias(dias: DiaDaSemana[]): Pick<Semana, 'total' | 'entregues' | 'aEntregar' | 'comPrioridade'> {
  const cards = dias.flatMap((d) => d.cards);
  return { total: cards.length, entregues: cards.filter((c) => c.etapa === 'entregue').length, aEntregar: cards.filter((c) => c.aEntregar).length, comPrioridade: cards.filter((c) => c.prioridade).length };
}

/** O filtro das prioridades ("N prioridades" no topo, ligado): a mesma agenda, só com os cards que estão na lista de
    prioridade (os do grifo na claquete), nos dias, no "sem data" e nos dias anteriores. Os dias continuam todos, no
    mesmo lugar (o dia sem prioridade fica vazio); o dia anterior sem nenhuma sai da lista. O resto (o período, o
    resumo) não muda: o filtro só escolhe os cards à vista. */
export function soAsPrioridades<T extends Pick<Semana, 'dias' | 'semData' | 'anteriores'>>(agenda: T): T {
  const so = (cs: CardDaSemana[]) => cs.filter((c) => c.prioridade);
  return {
    ...agenda,
    dias: agenda.dias.map((d) => ({ ...d, cards: so(d.cards) })),
    semData: so(agenda.semData),
    anteriores: agenda.anteriores.map((d) => ({ ...d, cards: so(d.cards) })).filter((d) => d.cards.length),
  };
}

/** O "sem data" à vista: por exibição, nenhum (esses cards só se acumulavam ali; continuam à mão por entrada e por
    entrega), menos na busca da lupa, em que quem procura tem de achar, e o card `aberto`, que fica até fechar. */
export function semDataAVista<T extends Pick<Semana, 'semData'>>(agenda: T, criterio: CriterioDaAgenda, buscando: boolean, aberto?: string): T {
  return criterio === 'exibicao' && !buscando ? { ...agenda, semData: agenda.semData.filter((c) => c.r.id === aberto) } : agenda;
}

/* ---------- No Trello: o topo que conta (no celular e no computador) ---------- */

/** A curva do contador: rápido no começo e devagar no fim, perto da --suave dos estilos. */
const suave = (p: number) => 1 - Math.pow(1 - p, 4);

/** O que o contador mostra no instante `p` (de 0 a 1) da contagem de `de` até `para`: sempre um inteiro, sem passar
    do alvo nem voltar antes da partida. Vale para os números do resumo e para os dias do seletor (a posição no eixo). */
export function valorNaContagem(de: number, para: number, p: number): number {
  return Math.round(de + (para - de) * suave(Math.max(0, Math.min(1, p))));
}

/** O período em partes, como o seletor o desenha: o dia e o mês de cada lado. O mês da esquerda (" nov") só aparece na
    virada do mês (ou do ano); fora dela, fica vazio. */
export interface PartesDoPeriodo {
  dia1: number;
  mes1: string;
  dia2: number;
  mes2: string;
}

export function partesDoPeriodo(de: string, ate: string): PartesDoPeriodo {
  const [a, b] = [dataDoIso(de), dataDoIso(ate)];
  return { dia1: a.getDate(), mes1: a.getMonth() === b.getMonth() ? '' : mesDoPeriodo(a), dia2: b.getDate(), mes2: mesDoPeriodo(b) };
}

/** O período como o seletor o escreve, o mesmo em todas as telas (#171) e larguras: "23 – 29 nov", "28 dez – 3 jan". */
export function periodoCurto(de: string, ate: string): string {
  const { dia1, mes1, dia2, mes2 } = partesDoPeriodo(de, ate);
  return `${dia1}${mes1} – ${dia2}${mes2}`;
}

/** O período como o leitor de tela o diz: "28 de dezembro a 3 de janeiro". */
export const periodoFalado = ({ dia1, mes1, dia2, mes2 }: PartesDoPeriodo) => `${dia1}${mesFaladoDoPeriodo(mes1)} a ${dia2}${mesFaladoDoPeriodo(mes2)}`;
export const periodoPorExtenso = (de: string, ate: string) => periodoFalado(partesDoPeriodo(de, ate));

/** Onde o período conta: o dia (ISO) de cada posição e quantos dias o período cobre. Na faixa, as posições são os dias
    dela e o período tem dois dias ("25 – 26 nov"); na semana, são os dias contados de hoje (inicioDaSemana) e o período
    tem sete ("24 – 30 nov"). Os dias contam pelas datas nos dois. */
export interface EixoDoPeriodo {
  dia: (k: number) => string;
  dias: number;
}

/** O eixo da faixa: as posições são os dias da faixa (`isos`). */
export const eixoDaFaixa = (isos: string[]): EixoDoPeriodo => ({ dia: (k) => isos[k], dias: 2 });
/** O eixo da semana: as posições são os dias contados a partir de `agora` (-1 é ontem). */
export const eixoDaSemana = (agora: Date): EixoDoPeriodo => ({ dia: (k) => isoLocal(somarDias(agora, k)), dias: 7 });

/** As funções do período aceitam o eixo ou, como antes, só os dias da faixa. */
const comoEixo = (e: EixoDoPeriodo | string[]): EixoDoPeriodo => (Array.isArray(e) ? eixoDaFaixa(e) : e);
const partesEm = (e: EixoDoPeriodo, k: number) => partesDoPeriodo(e.dia(k), e.dia(k + e.dias - 1));

/** Quanto os dias do seletor levam contando, em ms. */
export const PERIODO_MS = 340;
/** Na virada do mês, quanto os meses levam apagando antes de os dias começarem a contar, em ms (o fade dos meses em
    estilos.css é um pouco mais curto, para nunca sobrar um mês à vista com um dia novo). */
export const MESES_APAGAM_MS = 80;

const mesesMudam = (e: EixoDoPeriodo, de: number, para: number) => {
  const [a, b] = [partesEm(e, de), partesEm(e, para)];
  return a.mes1 !== b.mes1 || a.mes2 !== b.mes2;
};

/** Quanto dura a contagem do período da posição `de` até `para`: na virada do mês, os meses apagam antes de os dias
    contarem. */
export function duracaoDoPeriodo(eixo: EixoDoPeriodo | string[], de: number, para: number): number {
  return mesesMudam(comoEixo(eixo), de, para) ? MESES_APAGAM_MS + PERIODO_MS : PERIODO_MS;
}

/** A posição no instante `p` (de 0 a 1, ao longo de duracaoDoPeriodo) da contagem de `de` até `para`: na virada do
    mês, parada na partida enquanto os meses apagam. É por ela que os dias contam: os do seletor e, no computador, os
    do cabeçalho de cada coluna. */
export function posicaoNaContagem(eixo: EixoDoPeriodo | string[], de: number, para: number, p: number): number {
  const e = comoEixo(eixo);
  if (!mesesMudam(e, de, para)) return valorNaContagem(de, para, p);
  if (p >= 1) return para;
  const ms = p * duracaoDoPeriodo(e, de, para);
  return valorNaContagem(de, para, Math.max(0, ms - MESES_APAGAM_MS) / PERIODO_MS);
}

/** O período no instante `p` (de 0 a 1, ao longo de duracaoDoPeriodo) da contagem da posição `de` até `para` no eixo
    (na faixa, `isos`: os dias dela). Os dias contam pelas datas (30 → 1 passa pela virada). Quando os meses vão
    mudar, eles ficam apagados até o fim, com os meses da partida guardando a vaga, e os dias só começam a contar depois
    que os meses terminam de apagar: assim nunca aparece um mês errado ("1 nov", "30 dez"), e o "nov" da esquerda só abre
    ou fecha a vaga no fim. */
export function periodoNaContagem(eixo: EixoDoPeriodo | string[], de: number, para: number, p: number): PartesDoPeriodo & { mesesApagados: boolean } {
  const e = comoEixo(eixo);
  const agora = partesEm(e, posicaoNaContagem(e, de, para, p));
  if (!mesesMudam(e, de, para) || p >= 1) return { ...agora, mesesApagados: false };
  const partida = partesEm(e, de);
  return { dia1: agora.dia1, mes1: partida.mes1, dia2: agora.dia2, mes2: partida.mes2, mesesApagados: true };
}

/** A coluna de um card na agenda: o dia (ISO) ou "sem data". */
export type ColunaDaSemana = string;
export interface MudancasDaSemana {
  /** Saíram da agenda (apagados, ou foram para fora da semana mostrada): fecham a vaga. */
  sairam: string[];
  /** Entraram na agenda (enviados agora, ou vieram de fora da semana): abrem a vaga. */
  entraram: string[];
  /** Continuam na agenda, mas em outra coluna: deslizam de uma para a outra, sem fechar nem abrir vaga. */
  moveram: { id: string; de: ColunaDaSemana; para: ColunaDaSemana }[];
}

/** Onde está cada card da semana: o dia da coluna, ou "sem-data". */
function colunas(s: Pick<Semana, 'dias' | 'semData'>): Map<string, ColunaDaSemana> {
  const onde = new Map<string, ColunaDaSemana>();
  for (const d of s.dias) for (const c of d.cards) onde.set(c.r.id, d.iso);
  for (const c of s.semData) onde.set(c.r.id, 'sem-data');
  return onde;
}

/** O que mudou na agenda de uma leitura para a outra (as sete colunas e o "sem data"); a etapa e a ordem dentro da
    coluna não contam. Compara a mesma semana (ou a mesma faixa, no celular): quem troca de semana pelas setas não anima. */
export function mudancasDaSemana(antes: Pick<Semana, 'dias' | 'semData'>, depois: Pick<Semana, 'dias' | 'semData'>): MudancasDaSemana {
  const de = colunas(antes);
  const para = colunas(depois);
  const sairam = [...de.keys()].filter((id) => !para.has(id));
  const entraram = [...para.keys()].filter((id) => !de.has(id));
  const moveram = [...para].filter(([id, col]) => de.has(id) && de.get(id) !== col).map(([id, col]) => ({ id, de: de.get(id)!, para: col }));
  return { sairam, entraram, moveram };
}

/* ---------- No Trello: o card aberto ---------- */

// as etiquetas do card na produção da arte (status do Teable, que o n8n traz do Trello), por extenso
const ETIQUETAS: Record<string, string> = {
  'AGUARDANDO MATERIAL': 'Aguardando material',
  PRODUZINDO: 'Produzindo',
  'EM APROVAÇÃO': 'Em aprovação',
  'PEDIDO DE ALTERAÇÃO': 'Pedido de alteração',
  FINALIZADO: 'Finalizado',
  FILME: 'Filme',
  CAIU: 'Caiu',
};
/** O nome de uma etiqueta do card ("EM APROVAÇÃO" → "Em aprovação"); a que não conhece vira só minúscula. */
export const nomeDaEtiqueta = (st: string) => ETIQUETAS[st.toUpperCase()] ?? st[0] + st.slice(1).toLowerCase();

