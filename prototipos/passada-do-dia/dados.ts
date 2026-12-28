/* O mundo inventado do protótipo: uma lista só de Produções e uma pauta só, de uma equipe fictícia numa quarta-feira. O
   Hoje, a Minha pauta, o Montar, as Produções e a campanha saem daqui pelas funções do app, para uma tela não contradizer
   a outra; as variações (tudo em dia, sem cards, muitos vencidos) mudam esta lista, nunca uma tela. */
import type { AnexoDoCard, ArteDoCard, PaginaDaCampanha, ProducaoAberta } from '../../src/dados/armazenamento';
import { comOPrefixo } from '../../src/modelo/alteracoes';
import type { AusenciaMarcada } from '../../src/modelo/hoje';
import type { ComentarioDoCard } from '../../src/modelo/comentariosDoCard';
import type { EscalaDaArte } from '../../src/modelo/escalaDaArte';
import type { BlocoDaPraca, CardDaProducao, ColunaDoBloco, TelaDeProducoes } from '../../src/modelo/producoesPorPraca';
import { atrasou } from '../../src/modelo/prazo';
import { nomeComparavel } from '../../src/modelo/ligarPeloNome';

/** O dia do protótipo: uma quarta-feira comum, às 10h20. */
export const HOJE = '2027-03-10';
export const AGORA = Date.parse(`${HOJE}T10:20:00-03:00`);

export const diaMais = (n: number, de = HOJE) => new Date(Date.parse(`${de}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const as = (n: number, hora: string) => `${diaMais(n)}T${hora}:00-03:00`;
const dm = (n: number) => `${diaMais(n).slice(8)}/${diaMais(n).slice(5, 7)}`;
export const claqueteDe = (atracao: string, praca: string, dia: number) => (praca === 'RJ' ? `RIO ${atracao} ${dm(dia)}` : praca === 'SP' ? `${atracao} ${dm(dia)} SP` : `${atracao} ${dm(dia)}`);

/* ---------- as pessoas ---------- */

export const EMAIL = (nome: string) => `${nome.normalize('NFD').replace(/[^A-Za-z ]/g, '').toLowerCase().replace(/ /g, '.')}@exemplo.com`;
/** Quem é da arte e o turno de cada um; a Lia Monteiro está de férias. */
const DA_ARTE = { 'Vera Castro': 'manha', 'Duda Lima': 'manha', 'Nino Prates': 'tarde', 'Edu Pontes': 'tarde', 'Lia Monteiro': 'manha', 'Caio Bastos': 'manha', 'Maria Antônia Albuquerque': 'tarde' };
export const DESIGNERS = Object.keys(DA_ARTE);
/** Quem é da edição, com o turno e a ilha. */
export const DA_EDICAO: [nome: string, turno: string, ilha: string][] = [
  ['Rui Paiva', 'manha', 'avid3'],
  ['Téo Barreto', 'manha', 'avid1'],
  ['Carla Duarte', 'manha', 'avid2'],
  ['Maria Fernanda Vasconcelos', 'manha', 'avid4'],
  ['Otávio Nóbrega', 'tarde', 'avid1'],
  ['Bruno Regis', 'tarde', 'avid2'],
  ['Lia Moraes', 'tarde', 'avid3'],
];
export const EDITORES = DA_EDICAO.map(([nome]) => nome);
export const PESSOAS = [...DESIGNERS.map((nome) => ({ nome, email: EMAIL(nome), papel: 'designer' })), ...EDITORES.map((nome) => ({ nome, email: EMAIL(nome), papel: 'editor' }))];
export const TURNOS = [
  { id: 'manha', nome: 'Manhã', horario: '8h às 17h' },
  { id: 'tarde', nome: 'Tarde', horario: '14h às 23h' },
];
export const ESCALA_DA_ARTE: EscalaDaArte = {
  padroes: DESIGNERS.map((nome) => ({ email: EMAIL(nome), turno: DA_ARTE[nome as keyof typeof DA_ARTE], dias: [1, 2, 3, 4, 5] })),
  excecoes: [{ id: 'f1', email: EMAIL('Lia Monteiro'), tipo: 'ferias', de: diaMais(-6), ate: diaMais(8), turno: null, observacao: '' }],
};
const ausencia = (id: string, editor: string, tipo: AusenciaMarcada['tipo'], de: number, ate: number, observacao: string, em: string): AusenciaMarcada => ({ id, editor, tipo, de: diaMais(de), ate: diaMais(ate), observacao, por: 'Bia Nunes', em, apagadaEm: null });

/* ---------- as Produções ---------- */

const NOMES_DAS_ARTES = ['VINHETA DE ABERTURA', 'HOJE', 'AMANHÃ', 'CARTELA DO ELENCO', 'GC DO APRESENTADOR', 'PASSAGEM', 'SELO', 'ENCERRAMENTO'];
const CAMPANHA = { id: 'verao', nome: 'Verão de Todos' };

export interface Producao {
  card: CardDaProducao;
  artes: ArteDoCard[];
  descricao: string;
  anexos: AnexoDoCard[];
  notas: NonNullable<ProducaoAberta['notas']>;
  conversa: ComentarioDoCard[];
}
interface Linha {
  designers?: string[];
  /** o prazo em dias a partir de hoje */
  prazo?: number;
  hora?: string;
  /** as feitas e o total */
  artes: [feitas: number, total: number];
  editor?: string;
  alta?: boolean;
  campanha?: boolean;
  /** entregue: quando, em dias a partir de hoje */
  entregue?: number;
  /** com designer, e ainda na Entrada */
  naEntrada?: boolean;
  alteracao?: string;
}
const DUDA = 'Duda Lima';
const VERA = 'Vera Castro';
const NINO = 'Nino Prates';
const EDU = 'Edu Pontes';
const CAIO = 'Caio Bastos';
const MARIA = 'Maria Antônia Albuquerque';
/** [atração, praça, o dia em que vai ao ar, o resto] */
type NaLista = [string, string, number, Linha];
const COMUM: NaLista[] = [
  // hoje
  ['Show da Tarde', 'SP', 0, { designers: [DUDA], prazo: -1, artes: [3, 4], editor: 'Rui Paiva', campanha: true }],
  ['Cozinha de Vó', 'SP', 0, { designers: [VERA], prazo: -1, hora: '20:00', artes: [1, 3], editor: 'Téo Barreto' }],
  ['Viagem Sonora', 'SP', 0, { prazo: 0, hora: '09:00', artes: [0, 3] }],
  ['Copa dos Campeões', 'G5', 0, { designers: [DUDA, NINO], prazo: 0, artes: [5, 8], editor: 'Bruno Regis', alta: true, campanha: true }],
  ['Jornal do Meio-Dia', 'SP', 0, { designers: [DUDA], prazo: 0, hora: '10:00', artes: [2, 2], editor: 'Rui Paiva', entregue: 0 }],
  ['Rio Verão', 'RJ', 0, { designers: [CAIO], prazo: 0, hora: '11:00', artes: [4, 4], editor: 'Otávio Nóbrega', entregue: 0, campanha: true }],
  ['Novela Sinfonia', 'SP', 0, { designers: [EDU], prazo: -1, artes: [2, 2], editor: 'Carla Duarte', entregue: -1 }],
  ['Festa da Vila', 'RJ', 0, { designers: [CAIO], prazo: -1, artes: [3, 3], entregue: -1 }],
  ['Noite de Prêmios', 'G5', 0, { designers: [MARIA], prazo: -1, artes: [6, 6], entregue: -1 }],
  // amanhã
  ['Clube do Riso', 'SP', 1, { designers: [EDU], prazo: 0, hora: '19:00', artes: [2, 5], editor: 'Carla Duarte', campanha: true }],
  ['Auditório', 'SP', 1, { designers: [NINO], prazo: 1, hora: '12:00', artes: [1, 2], editor: 'Téo Barreto', alteracao: 'NOME DO CONVIDADO', campanha: true }],
  ['Roda de Samba', 'RJ', 1, { designers: [EDU], prazo: 1, artes: [1, 2], editor: 'Rui Paiva' }],
  ['Novela Sinfonia', 'SP', 1, { designers: [EDU], prazo: 1, hora: '15:00', artes: [0, 2], naEntrada: true }],
  // os dias seguintes
  ['Bola Rolando', 'SP', 2, { designers: [DUDA], prazo: 1, hora: '20:00', artes: [0, 4], editor: 'Rui Paiva' }],
  ['Cidade em Foco', 'G5', 2, { designers: [NINO], prazo: -5, artes: [1, 2] }],
  ['Jornal do Meio-Dia', 'SP', 2, { designers: [EDU], prazo: 2, hora: '10:00', artes: [0, 2], naEntrada: true }],
  ['Show da Tarde', 'SP', 2, { designers: [DUDA], prazo: 2, artes: [0, 4], naEntrada: true }],
  ['Manhã Boa', 'SP', 3, { artes: [0, 1] }],
  ['Domingo de Estrelas', 'G5', 4, { designers: [VERA, DUDA], prazo: 2, artes: [2, 5], campanha: true }],
  ['Praia de Domingo', 'RJ', 4, { artes: [0, 3], campanha: true }],
  ['O Grande Encontro das Bandas do Interior Paulista', 'SP', 5, { artes: [0, 6], campanha: true }],
  ['Semana da Moda', 'SP', 10, { designers: [MARIA], prazo: 5, artes: [0, 6], campanha: true }],
  // os que já foram ao ar
  ['Auditório', 'SP', -1, { designers: [NINO], prazo: -2, artes: [2, 2], editor: 'Téo Barreto', entregue: -2 }],
  ['Clube do Riso', 'SP', -1, { designers: [EDU], prazo: -2, artes: [5, 5], editor: 'Carla Duarte', entregue: -2 }],
  ['Jornal do Meio-Dia', 'SP', -2, { designers: [DUDA], prazo: -5, artes: [2, 2], editor: 'Rui Paiva', entregue: -5 }],
];
/** Os que venceram há semanas e ninguém entregou, para o caso da coluna com muitos vencidos. */
const ESQUECIDOS: NaLista[] = [
  ['Bola Rolando', 'SP', -26, { designers: [DUDA], prazo: -27, artes: [3, 4] }],
  ['Cidade em Foco', 'G5', -23, { designers: [NINO], prazo: -24, artes: [1, 2] }],
  ['Festa da Vila', 'RJ', -20, { designers: [CAIO], prazo: -21, artes: [2, 3] }],
  ['Manhã Boa', 'SP', -18, { designers: [EDU], prazo: -19, artes: [0, 1] }],
  ['Semana da Moda', 'SP', -14, { designers: [MARIA], prazo: -16, artes: [4, 6] }],
  ['Roda de Samba', 'RJ', -13, { designers: [CAIO], prazo: -14, artes: [1, 2] }],
  ['Domingo de Estrelas', 'G5', -10, { designers: [VERA], prazo: -12, artes: [4, 5] }],
  ['Praia de Domingo', 'RJ', -9, { designers: [CAIO], prazo: -11, artes: [2, 3] }],
  ['Viagem Sonora', 'SP', -8, { designers: [EDU], prazo: -9, artes: [2, 3] }],
];

let vez = 0;
const arteDoCard = (nome: string, feita = false): ArteDoCard => ({ nome, itens: [nome], feita, fogo: 1 });
function producaoDe([atracao, praca, exibe, l]: NaLista): Producao {
  const etapa: ColunaDoBloco = l.entregue !== undefined ? 'entregue' : !l.designers || l.naEntrada ? 'entrada' : 'produzindo';
  const artes = NOMES_DAS_ARTES.slice(0, l.artes[1]).map((nome, i) => arteDoCard(nome, i < l.artes[0]));
  if (l.alteracao) artes.push(arteDoCard(comOPrefixo(l.alteracao)));
  const p: Producao = {
    card: {
      id: `card-${++vez}`,
      claquete: claqueteDe(atracao, praca, exibe),
      atracao,
      praca,
      etapa,
      marcador: '',
      designers: [...(l.designers ?? [])],
      artes: { aProduzir: 0, entregues: 0 },
      alta: !!l.alta,
      prazo: l.prazo === undefined ? null : as(l.prazo, l.hora ?? '18:00'),
      exibe: diaMais(exibe),
      editor: l.editor ?? '',
      redator: 'Rita Sales',
      semCard: false,
      entregaEm: l.entregue === undefined ? null : as(l.entregue, l.entregue ? '16:40' : '09:10'),
      entradaEm: as(Math.min(exibe - 5, (l.prazo ?? 0) - 3, -(vez % 3)), '09:30'),
      ...(l.campanha && { campanhas: [CAMPANHA] }),
    },
    artes,
    descricao: '',
    anexos: [],
    notas: {},
    conversa: [],
  };
  return contar(p);
}
/** A conta das artes do card, pela lista delas. */
function contar(p: Producao): Producao {
  p.card.artes = { aProduzir: p.artes.length, entregues: p.artes.filter((a) => a.feita).length, lista: p.artes.map((a) => ({ nome: a.nome, feita: a.feita, ...(a.designers?.length ? { designers: a.designers } : {}) })) };
  return p;
}

/** As variações do dia: a comum, a com tudo entregue e com editor, a sem card por entregar e a com vencidos antigos. */
export type Dia = 'comum' | 'em-dia' | 'livre' | 'muitos-vencidos';

/* ---------- o estado: o que a pessoa muda na tela ---------- */

interface Mundo {
  producoes: Producao[];
  ausencias: AusenciaMarcada[];
  pedido: { rascunho: Record<string, unknown> | null; anexos: AnexoDoCard[] };
}
export const mundo: Mundo = { producoes: [], ausencias: [], pedido: { rascunho: null, anexos: [] } };
/** Como estava antes de cada mudança que tem desfazer, pelo id dela. */
const antes = new Map<string, Producao[]>();
export const guardar = (id: string) => void antes.set(id, structuredClone(mundo.producoes));
export const voltar = (id: string) => {
  const lista = antes.get(id);
  if (lista) mundo.producoes = lista;
  antes.delete(id);
};

/** O dia do começo, na variação pedida. */
export function comecarODia(dia: Dia) {
  vez = 0;
  antes.clear();
  mundo.producoes = [...COMUM, ...(dia === 'muitos-vencidos' ? ESQUECIDOS : [])].map(producaoDe);
  mundo.ausencias = [
    ausencia('a1', 'Lia Moraes', 'folga', 1, 1, 'troca com o Otávio no sábado', as(0, '09:05')),
    ausencia('a2', 'Bruno Regis', 'ferias', 5, 19, '', as(-1, '17:40')),
    ausencia('a3', 'Maria Fernanda Vasconcelos', 'licenca', 0, 1, 'atestado entregue', as(0, '08:20')),
  ];
  mundo.pedido = { rascunho: null, anexos: [] };
  if (dia === 'livre') mundo.producoes = mundo.producoes.filter((p) => p.card.etapa === 'entregue');
  if (dia === 'em-dia') {
    for (const p of mundo.producoes) {
      if (!atrasou(p.card, AGORA)) continue;
      if (!p.card.designers.length) p.card.designers = [CAIO];
      p.artes.forEach((a) => (a.feita = true));
      Object.assign(contar(p).card, { etapa: 'entregue', entregaEm: p.card.prazo });
    }
    const semEditor = mundo.producoes.filter((p) => p.card.exibe === HOJE && !p.card.editor);
    semEditor.forEach((p, i) => (p.card.editor = ['Carla Duarte', 'Otávio Nóbrega', 'Lia Moraes'][i]));
  }
}

export const cards = () => mundo.producoes.map((p) => p.card);
export const uma = (id: unknown) => mundo.producoes.find((p) => p.card.id === id);
export const pelaClaquete = (texto: string) => cards().find((c) => nomeComparavel(c.claquete) === nomeComparavel(texto));

/* ---------- as Produções e a campanha ---------- */

const PRACAS: Record<string, [nome: string, letras: string]> = { G5: ['G5', 'G5'], RJ: ['Rio', 'RJ'], SP: ['São Paulo', 'SP'] };
export const producoesPorPraca = (designer: string | null): TelaDeProducoes => {
  const blocos: BlocoDaPraca[] = Object.entries(PRACAS).map(([praca, [nome, letras]]) => {
    const da = (etapa: ColunaDoBloco) => cards().filter((c) => c.praca === praca && c.etapa === etapa);
    return { praca, nome, letras, colunas: { entrada: da('entrada'), produzindo: da('produzindo'), entregue: da('entregue') } };
  });
  return { entregueDias: 7, blocos, voce: { designer }, pessoas: PESSOAS };
};
export const ATRACOES = [...new Set(COMUM.map(([a]) => a))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
export const doPedido = () => ({ atracoes: ATRACOES.map((nome) => ({ nome, chaves: [nome] })), pracas: Object.keys(PRACAS), nomes: {}, praca: '', rascunho: mundo.pedido.rascunho && { ...mundo.pedido.rascunho, anexos: mundo.pedido.anexos } });

export function paginaDaCampanha(designer: string | null, linhas: PaginaDaCampanha['pauta']['linhas']): PaginaDaCampanha {
  const producoes = cards().filter((c) => c.campanhas?.length);
  const n = (e: ColunaDoBloco) => producoes.filter((c) => c.etapa === e).length;
  return {
    campanha: { ...CAMPANHA, criadaEm: as(-20, '10:00'), mexidaEm: as(0, '09:00'), poster: null },
    contagens: { entrada: n('entrada'), produzindo: n('produzindo'), entregue: n('entregue') },
    producoes,
    sugestoes: [],
    pauta: { linhas: linhas.filter((l) => producoes.some((c) => c.id === l.producao)) },
    voce: { podeMudar: false, podeApagar: false, designer },
  };
}

/* ---------- o card aberto e o que se faz nele ---------- */

export function producaoAberta(id: string, voce: string | null, voceEditor: string | null, naPauta: ProducaoAberta['naPauta']): ProducaoAberta | undefined {
  const p = uma(id);
  if (!p) return undefined;
  const { card: c, artes } = p;
  return {
    producao: { id, claquete: c.claquete, etapa: c.etapa, entradaEm: c.entradaEm ?? null, entregaEm: c.entregaEm, artes: artes.map((a) => a.nome), artesQuantidade: artes.length, arquivada: false },
    eventos: [],
    artes: artes.map((a) => ({ nome: a.nome, marcada: a.feita })),
    artesDoCard: artes,
    trello: null,
    roteiro: null,
    designersAtivos: DESIGNERS,
    atracoes: ATRACOES,
    campanhas: c.campanhas ?? [],
    todasAsCampanhas: [CAMPANHA],
    card: c,
    pastas: null,
    raizes: { saida: '', projeto: '' },
    descricao: p.descricao,
    naPauta,
    pessoas: PESSOAS,
    notas: p.notas,
    anexos: p.anexos,
    voce,
    voceEditor,
  };
}

const semEle = (lista: readonly string[], nome: string) => lista.filter((d) => nomeComparavel(d) !== nomeComparavel(nome));
/** A mudança de etapa: quem produz um card sem ninguém entra nele. */
export function mudarAEtapa(p: Producao, etapa: ColunaDoBloco, eu: string | null) {
  guardar(`etapa:${p.card.id}`);
  const de = p.card.etapa;
  if (etapa === 'produzindo' && !p.card.designers.length && eu) p.card.designers = [eu];
  p.card.etapa = etapa;
  p.card.entregaEm = etapa === 'entregue' ? as(0, '10:20') : null;
  return { antes: de, depois: etapa, semCard: false };
}
/** As ações do card aberto, pelo fim da rota. */
export const NO_CARD: Record<string, (p: Producao, corpo: Record<string, never>) => void> = {
  prazo: (p, { prazo }) => void (p.card.prazo = prazo),
  descricao: (p, { descricao }) => void (p.descricao = descricao),
  atracao: (p, { atracao }) => void (p.card.atracao = atracao),
  designer: (p, { designer, entra }) => void (p.card.designers = entra ? [...semEle(p.card.designers, designer), designer] : semEle(p.card.designers, designer)),
  campanha: (p, { campanha, liga }) => void (p.card.campanhas = [CAMPANHA].filter((c) => liga && c.id === campanha)),
  arte: (p, { arte, acao, alteracao }) => {
    const nome = alteracao ? comOPrefixo(arte) : arte;
    if (acao === 'apagar') p.artes = p.artes.filter((a) => a.nome !== nome);
    else if (acao === 'incluir' || acao === 'voltar') p.artes.push(arteDoCard(nome));
    else for (const a of p.artes) if (a.nome === nome) a.feita = acao === 'marcar';
  },
  'renomear-arte': (p, { arte, nome }) => p.artes.forEach((a) => a.nome === arte && Object.assign(a, { nome, itens: [nome] })),
  'designer-da-arte': (p, { arte, designer, entra }) => p.artes.forEach((a) => a.nome === arte && (a.designers = [...semEle(a.designers ?? [], designer), ...(entra ? [designer] : [])])),
  fogo: (p, { arte, nivel }) => p.artes.forEach((a) => a.nome === arte && (a.fogo = nivel)),
  ia: (p, { arte, nivel }) => p.artes.forEach((a) => a.nome === arte && (a.ia = nivel)),
};
export function fazerNoCard(acao: string, corpo: Record<string, unknown>): boolean {
  const p = uma(corpo.producao);
  if (!p || !NO_CARD[acao]) return false;
  NO_CARD[acao](p, corpo as Record<string, never>);
  contar(p);
  return true;
}

/** O pedido avulso: o card novo na Entrada, ou as artes num card que já existe. */
export function salvarOPedido(corpo: Record<string, unknown>) {
  const pedido = `pedido-${++vez}`;
  guardar(pedido);
  mundo.pedido = { rascunho: null, anexos: [] };
  const nomes = (corpo.artes as string[]).map((a) => (corpo.classificacao === 'alteracao' ? comOPrefixo(a) : a));
  let p = uma(corpo.producao);
  if (p) p.artes.push(...nomes.map((n) => arteDoCard(n)));
  else {
    p = producaoDe([String(corpo.atracao ?? ''), String(corpo.praca), 0, { artes: [0, 0] }]);
    Object.assign(p.card, { claquete: String(corpo.claquete), exibe: null, prazo: corpo.prazo ?? null, entradaEm: as(0, '10:20'), pedidoNovo: true, redator: '' });
    p.artes = nomes.map((n) => arteDoCard(n));
    mundo.producoes.push(p);
  }
  contar(p);
  return { pedido, producao: p.card, frase: corpo.acao === 'juntar' ? `Juntado a ${p.card.claquete}.` : `${p.card.claquete} está na Entrada.` };
}

/** Juntar dois cards: o que sai deixa as artes e os designers no que fica. */
export function juntar(sai: Producao, fica: Producao) {
  guardar(`juntar:${sai.card.id}`);
  // a mesma arte, uma vez: feita num dos cards, fica feita
  for (const a of sai.artes) {
    const igual = fica.artes.find((x) => x.nome === a.nome);
    if (igual) igual.feita ||= a.feita;
    else fica.artes.push(a);
  }
  fica.card.designers = [...new Set([...fica.card.designers, ...sai.card.designers])];
  contar(fica);
  mundo.producoes = mundo.producoes.filter((p) => p !== sai);
}
