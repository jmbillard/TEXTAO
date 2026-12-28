/* Os dados inventados do protótipo: a semana de uma equipe fictícia, com nomes longos, listas cheias e um dia vazio. */
import type { CardDaCampanha, LeituraDoHoje, PaginaDaCampanha, ProducaoAberta } from '../../src/dados/armazenamento';
import type { AusenciaMarcada, LinhaDoBlocoPendencias, PessoaDaEquipe, RoteiroNoHoje } from '../../src/modelo/hoje';
import type { DiaDaEscala, PosicaoDaEscala } from '../../src/modelo/escala';
import type { DiaNaEscala } from '../../src/modelo/minhaEscala';
import type { LinhaDaPauta, SemanaDaPauta } from '../../src/modelo/pauta';
import type { BlocoDaPraca, CardDaProducao, ColunaDoBloco, TelaDeProducoes } from '../../src/modelo/producoesPorPraca';

/** O dia do protótipo: uma quarta-feira comum, às 10h20. */
export const HOJE = '2027-03-10';
export const AGORA = Date.parse(`${HOJE}T10:20:00-03:00`);

const diaMais = (n: number) => new Date(Date.parse(`${HOJE}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const as = (n: number, hora: string) => `${diaMais(n)}T${hora}:00-03:00`;
const dm = (n: number) => `${diaMais(n).slice(8)}/${diaMais(n).slice(5, 7)}`;

/* ---------- as pessoas ---------- */

const EMAIL = (nome: string) => `${nome.normalize('NFD').replace(/[^A-Za-z ]/g, '').toLowerCase().replace(/ /g, '.')}@exemplo.com`;
const DESIGNERS = ['Vera Castro', 'Duda Lima', 'Nino Prates', 'Edu Pontes', 'Lia Monteiro', 'Caio Bastos', 'Maria Antônia Albuquerque'];
const EDITORES = ['Téo Barreto', 'Bruno Regis', 'Carla Duarte', 'Lia Moraes', 'Otávio Nóbrega', 'Rui Paiva', 'Maria Fernanda Vasconcelos'];
export const PESSOAS = [...DESIGNERS.map((nome) => ({ nome, email: EMAIL(nome), papel: 'designer' })), ...EDITORES.map((nome) => ({ nome, email: EMAIL(nome), papel: 'editor' }))];

/* ---------- a pauta da edição (a proposta 1) ---------- */

type Estado = 'entrada' | 'editando' | 'editada';
/** [atração, praça, dia, editor, estado, artes, prontas, designers, prioridade] */
type NaPauta = [string, string, number, string, Estado, number, number, string[], boolean?];
const PAUTA: NaPauta[] = [
  ['Show da Tarde', 'SP', 0, 'Téo Barreto', 'editando', 4, 3, ['Duda Lima']],
  ['Cozinha de Vó', 'SP', 0, 'Téo Barreto', 'entrada', 3, 1, ['Vera Castro'], true],
  ['Novela Sinfonia', 'SP', 0, 'Bruno Regis', 'editando', 2, 2, ['Nino Prates', 'Edu Pontes']],
  ['Viagem Sonora', 'SP', 0, '', 'entrada', 3, 0, []],
  ['Jornal do Meio-Dia', 'SP', 0, 'Carla Duarte', 'editada', 2, 2, ['Duda Lima']],
  ['Clube do Riso', 'SP', 1, 'Carla Duarte', 'entrada', 5, 2, ['Lia Monteiro']],
  ['O Grande Encontro das Bandas do Interior Paulista', 'SP', 1, 'Maria Fernanda Vasconcelos', 'entrada', 6, 1, ['Maria Antônia Albuquerque']],
  ['Auditório', 'SP', 1, 'Téo Barreto', 'entrada', 2, 0, ['Vera Castro']],
  ['Bola Rolando', 'SP', 2, 'Bruno Regis', 'entrada', 4, 0, ['Duda Lima'], true],
  ['Manhã Boa', 'SP', 2, 'Maria Fernanda Vasconcelos', 'entrada', 1, 0, []],
  ['Show da Tarde', 'SP', -1, 'Téo Barreto', 'editada', 4, 4, ['Duda Lima']],
  ['Cozinha de Vó', 'SP', -1, 'Bruno Regis', 'editada', 3, 3, ['Vera Castro']],
  ['Clube do Riso', 'SP', -1, 'Carla Duarte', 'editando', 5, 5, ['Lia Monteiro']],
  ['Festa da Vila', 'RJ', 0, 'Rui Paiva', 'editando', 3, 2, ['Caio Bastos']],
  ['Rio Verão', 'RJ', 0, 'Otávio Nóbrega', 'entrada', 4, 4, ['Edu Pontes']],
  ['Roda de Samba', 'RJ', 1, 'Rui Paiva', 'entrada', 2, 1, ['Caio Bastos']],
  ['Bola Rolando', 'RJ', 1, 'Otávio Nóbrega', 'entrada', 4, 0, ['Nino Prates'], true],
  ['Praia de Domingo', 'RJ', 2, '', 'entrada', 3, 0, []],
  ['Festa da Vila', 'RJ', -1, 'Rui Paiva', 'editada', 3, 3, ['Caio Bastos']],
  ['Copa dos Campeões', 'G5', 0, 'Lia Moraes', 'editando', 8, 5, ['Duda Lima', 'Nino Prates', 'Edu Pontes'], true],
  ['Noite de Prêmios', 'G5', 0, 'Lia Moraes', 'entrada', 6, 6, ['Maria Antônia Albuquerque']],
  ['Domingo de Estrelas', 'G5', 1, 'Lia Moraes', 'entrada', 5, 2, ['Vera Castro']],
  ['Cidade em Foco', 'G5', 1, 'Otávio Nóbrega', 'entrada', 2, 0, ['Lia Monteiro']],
  ['Copa dos Campeões', 'G5', 2, 'Lia Moraes', 'entrada', 8, 0, ['Nino Prates']],
  ['Noite de Prêmios', 'G5', -1, 'Lia Moraes', 'editada', 6, 6, ['Maria Antônia Albuquerque']],
  ['Cidade em Foco', 'G5', -1, 'Otávio Nóbrega', 'editada', 2, 2, ['Lia Monteiro']],
];
const claqueteDe = (atracao: string, praca: string, dia: number, resto = '') => (praca === 'RJ' ? `RIO ${atracao}${resto} ${dm(dia)}` : praca === 'SP' ? `${atracao}${resto} ${dm(dia)} SP` : `${atracao}${resto} ${dm(dia)}`);

const LINHAS: LinhaDaPauta[] = PAUTA.map(([atracao, praca, dia, editor, estado, artes, prontas, designers, alta], i) => {
  const texto = claqueteDe(atracao, praca, dia);
  return {
    id: `linha-${i}`,
    dia: diaMais(dia),
    editor,
    tipo: 'claquete',
    texto,
    semVersao: texto,
    turno: null,
    versoes: [],
    ...(estado === 'editada' ? { editada: true as const } : estado === 'editando' ? { editando: true as const } : {}),
    producoes: [{ id: `pauta-${i}`, claquete: texto, praca, etapa: prontas === artes ? 'entregue' : designers.length ? 'produzindo' : 'entrada', artes, prontas, designers, alta: !!alta, entradaEm: as(dia - 4, '11:00'), entregaEm: null, atracao }],
  } satisfies LinhaDaPauta;
});
export const semanaDaPauta = (inicio: string, editor: string | null, vazia: boolean): SemanaDaPauta & { voce: { editor: string | null; designer: null }; pessoas: typeof PESSOAS; filtro: null; origem: 'promeiro'; copiaEm: null } => {
  const dias = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(`${inicio}T12:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
  return { inicio, dias, editores: EDITORES, linhas: vazia ? [] : LINHAS.filter((l) => dias.includes(l.dia)), alteradoEm: null, voce: { editor, designer: null }, pessoas: PESSOAS, filtro: null, origem: 'promeiro', copiaEm: null };
};
/** O estado da edição mudado na tela (o arrasto, as setas): a releitura traz o mesmo. */
export function mudarNaPauta(producao: string, estado: Estado) {
  const l = LINHAS.find((x) => x.producoes?.[0].id === producao);
  if (!l) return;
  delete l.editada;
  delete l.editando;
  if (estado === 'editada') l.editada = true;
  if (estado === 'editando') l.editando = true;
}

/* ---------- os cards da arte ---------- */

const NOMES_DAS_ARTES = ['VINHETA DE ABERTURA', 'HOJE', 'AMANHÃ', 'CARTELA DO ELENCO', 'GC DO APRESENTADOR', 'PASSAGEM', 'SELO', 'ENCERRAMENTO'];
let vez = 0;
const CARDS = new Map<string, CardDaProducao>();
/** Como cada card mexido na tela estava: a troca de tela volta tudo ao começo. */
const ANTES = new Map<string, Pick<CardDaProducao, 'etapa' | 'artes' | 'entregaEm'>>();
const guardar = (c: CardDaProducao) => void (ANTES.has(c.id) || ANTES.set(c.id, { etapa: c.etapa, artes: structuredClone(c.artes), entregaEm: c.entregaEm }));
/** Um card da arte; o prazo e a exibição em dias a partir de hoje. */
function card(atracao: string, praca: string, exibe: number, etapa: ColunaDoBloco, { prazo, hora = '18:00', designers = [], artes = 3, feitas = 0, alta = false, resto = '', ...mais }: { prazo?: number; hora?: string; designers?: string[]; artes?: number; feitas?: number; alta?: boolean; resto?: string } & Partial<Omit<CardDaProducao, 'prazo' | 'designers' | 'artes' | 'alta'>> = {}): CardDaProducao {
  const c: CardDaProducao = {
    id: `card-${++vez}`,
    claquete: claqueteDe(atracao, praca, exibe, resto),
    atracao,
    praca,
    etapa,
    marcador: '',
    designers,
    artes: { aProduzir: artes, entregues: feitas, lista: NOMES_DAS_ARTES.slice(0, artes).map((nome, i) => ({ nome, feita: i < feitas })) },
    alta,
    prazo: prazo === undefined ? null : as(prazo, hora),
    exibe: diaMais(exibe),
    semCard: false,
    entregaEm: etapa === 'entregue' ? as(prazo ?? 0, '09:10') : null,
    entradaEm: as(Math.min(exibe - 5, 0), '09:30'),
    ...mais,
  };
  CARDS.set(c.id, c);
  return c;
}

/* ---------- o Hoje dos produtores (as propostas 2, 3 e 4) ---------- */

const VERA = 'Vera Castro';
const meusDaVera = [card('Cozinha de Vó', 'SP', 1, 'produzindo', { prazo: 0, designers: [VERA], artes: 3, feitas: 1, alta: true }), card('Domingo de Estrelas', 'G5', 4, 'produzindo', { prazo: 2, designers: [VERA, 'Duda Lima'], artes: 5, feitas: 2 })];
const semDesigner = [
  card('Viagem Sonora', 'SP', 2, 'entrada', { prazo: -1, artes: 3 }),
  card('Praia de Domingo', 'RJ', 4, 'entrada', { artes: 3 }),
  card('Manhã Boa', 'SP', 3, 'entrada', { artes: 1 }),
  card('O Grande Encontro das Bandas do Interior Paulista', 'SP', 5, 'entrada', { artes: 6, resto: ' Especial de Aniversário' }),
];
const atrasadasDaArte = [
  card('Festa da Vila', 'RJ', 0, 'produzindo', { prazo: -2, designers: ['Caio Bastos'], artes: 3, feitas: 2 }),
  card('Copa dos Campeões', 'G5', 0, 'produzindo', { prazo: -1, designers: ['Duda Lima', 'Nino Prates'], artes: 8, feitas: 5, alta: true }),
];

/** [nome, o dia, na Entrada, produzindo, atrasadas, artes feitas, artes, com quem] */
type NaEquipe = [string, PessoaDaEquipe['hoje'], number, number, number, number, number, string[]];
const manha: PessoaDaEquipe['hoje'] = { trabalha: true, turno: 'Manhã', inicio: '7h', fim: '16h' };
const tarde: PessoaDaEquipe['hoje'] = { trabalha: true, turno: 'Tarde', inicio: '13h', fim: '22h' };
const pessoa = ([nome, hoje, entrada, produzindo, atrasadas, feitas, total, com]: NaEquipe, voce: string | null): PessoaDaEquipe => ({
  nome,
  email: EMAIL(nome),
  voce: nome === voce,
  hoje,
  carga: { andamento: entrada + produzindo, atrasadas, produzindo: produzindo - atrasadas, entrada },
  trabalho: { entrada, produzindo, atrasadas, artes: { feitas, total }, divididos: com.length, com },
});
const EQUIPE: NaEquipe[] = [
  ['Vera Castro', manha, 0, 2, 0, 3, 8, ['Duda Lima']],
  ['Duda Lima', manha, 1, 4, 1, 9, 21, ['Vera Castro', 'Nino Prates']],
  ['Nino Prates', tarde, 0, 2, 1, 5, 10, ['Duda Lima']],
  ['Edu Pontes', tarde, 2, 1, 0, 0, 9, []],
  ['Lia Monteiro', { trabalha: false, motivo: 'ferias' }, 0, 0, 0, 0, 0, []],
  ['Caio Bastos', manha, 0, 1, 1, 2, 3, []],
  ['Maria Antônia Albuquerque', tarde, 0, 0, 0, 0, 0, []],
];
const EQUIPE_LIVRE: NaEquipe[] = EQUIPE.map(([nome, hoje]) => [nome, hoje, 0, 0, 0, 0, 0, []]);

const diasDaSemana = (inicio: string, fim: string, ilha: string): DiaNaEscala[] =>
  Array.from({ length: 19 }, (_, i) => {
    const dia = diaMais(i);
    const s = new Date(`${dia}T12:00:00Z`).getUTCDay();
    return s === 0 || s === 6 ? { dia, estado: 'folga', motivo: 'folga' } : { dia, estado: 'trabalha', turno: 'Manhã', inicio, fim, ilha, marca: '', plantao: false };
  });
const escalaDe = (equipe: 'arte' | 'edicao', ilha = ''): LeituraDoHoje['escala'] => ({ equipes: [equipe], minhas: [{ equipe, hoje: HOJE, dias: diasDaSemana('08:00', '17:00', ilha), plantoes: [] }] });

const RAIZES = { saida: '', projeto: '' };
const SEM_NADA: LeituraDoHoje = { voce: { designer: null }, meus: [], chegou: [], extras: {}, pessoas: PESSOAS, raizes: RAIZES };

export function hojeDoDesign(livre: boolean): LeituraDoHoje {
  const equipe = (livre ? EQUIPE_LIVRE : EQUIPE).map((p) => pessoa(p, VERA));
  return {
    ...SEM_NADA,
    voce: { designer: VERA },
    meus: livre ? [] : meusDaVera,
    chegou: livre ? [] : semDesigner,
    extras: Object.fromEntries(semDesigner.map((c, i) => [c.id, { entradaEm: as(-(i % 3), '09:30') }])),
    panorama: livre
      ? { numeros: { atrasadas: 0, semDesigner: 0, produzindo: 0, entreguesHoje: 6 }, atrasadas: [] }
      : { numeros: { atrasadas: 3, semDesigner: 4, produzindo: 8, entreguesHoje: 2 }, atrasadas: [...atrasadasDaArte.map((c) => ({ card: c, curta: null })), { card: semDesigner[0], curta: 'semdesigner' }] },
    equipe,
    totalDaEquipe: livre ? { entrada: 0, produzindo: 0, atrasadas: 0, artes: { feitas: 0, total: 0 }, divididos: 0 } : { entrada: 3, produzindo: 8, atrasadas: 2, artes: { feitas: 14, total: 43 }, divididos: 2 },
    designers: DESIGNERS,
    escala: escalaDe('arte'),
  };
}

const ausencia = (id: string, editor: string, tipo: AusenciaMarcada['tipo'], de: number, ate: number, observacao: string, por: string, em: string): AusenciaMarcada => ({ id, editor, tipo, de: diaMais(de), ate: diaMais(ate), observacao, por, em, apagadaEm: null });
const AUSENCIAS = [
  ausencia('a1', 'Lia Moraes', 'folga', 1, 1, 'troca com o Otávio no sábado', 'Bia Nunes', as(0, '09:05')),
  ausencia('a2', 'Bruno Regis', 'ferias', 5, 19, '', 'Bia Nunes', as(-1, '17:40')),
  ausencia('a3', 'Maria Fernanda Vasconcelos', 'dm', 0, 1, 'atestado entregue', 'Paulo Reis', as(0, '08:20')),
];
const atrasada = (c: CardDaProducao, editor: string, noAr: boolean, curta: 'pauta' | null = null) => ({ card: c, editor, noAr, curta });
const daRui = [card('Show da Tarde', 'SP', 0, 'produzindo', { prazo: -1, designers: ['Duda Lima'], artes: 4, feitas: 3 }), card('Jornal do Meio-Dia', 'SP', 0, 'entregue', { prazo: 0, designers: ['Duda Lima'], artes: 2, feitas: 2 })];
const cozinha = card('Cozinha de Vó', 'SP', 0, 'produzindo', { prazo: -1, hora: '20:00', designers: [VERA], artes: 3, feitas: 1 });
const viagem = card('Viagem Sonora', 'SP', 0, 'entrada', { prazo: 0, hora: '09:00', artes: 3 });
const praia = card('Praia de Domingo', 'RJ', 4, 'entrada', { artes: 3 });
const roda = card('Roda de Samba', 'RJ', 1, 'produzindo', { prazo: 1, designers: ['Caio Bastos'], artes: 2, feitas: 1 });
const noite = card('Noite de Prêmios', 'G5', 3, 'produzindo', { prazo: 2, designers: ['Maria Antônia Albuquerque'], artes: 6, feitas: 6 });
const auditorio = card('Auditório', 'SP', 1, 'entrada', { artes: 2 });

/* o Montar a pauta: a escala de hoje e o que sobrou, à espera de ir para um editor */
const SOBROU = [viagem, praia, auditorio];
const LEVADAS = new Map<string, string>();
const TURNOS = [
  { id: 'manha' as const, nome: 'Manhã', horario: '8h às 17h' },
  { id: 'tarde' as const, nome: 'Tarde', horario: '14h às 23h' },
];
const posicao = (id: string, turno: 'manha' | 'tarde', editor: string, ilha: string, textos: string[]): PosicaoDaEscala => ({ id, turno, editor, ilha, horario: turno === 'manha' ? '8h às 17h' : '14h às 23h', demandas: textos.map((texto, i) => ({ id: `${id}-${i}`, texto })), avisos: [] });
const EDITORES_DO_DIA: [string, 'manha' | 'tarde', string, number][] = [['Rui Paiva', 'manha', 'avid3', 0], ['Téo Barreto', 'manha', 'avid1', 0], ['Carla Duarte', 'manha', 'avid2', 0], ['Otávio Nóbrega', 'tarde', 'avid1', 0], ['Bruno Regis', 'tarde', 'avid2', 0]];
export function diaDoMontar(dia: string): DiaDaEscala {
  const eHoje = dia === HOJE;
  const doDia = (editor: string) => PAUTA.filter((x) => diaMais(x[2]) === dia && x[3] === editor).map(([atracao, praca, d]) => claqueteDe(atracao, praca, d));
  return {
    dia,
    estado: eHoje ? 'publicado' : 'rascunho',
    posicoes: EDITORES_DO_DIA.map(([editor, turno, ilha], i) => {
      const p = posicao(`pos-${i}`, turno, editor, ilha, doDia(editor));
      const levadas = eHoje ? SOBROU.filter((c) => LEVADAS.get(c.id) === p.id) : [];
      return { ...p, demandas: [...p.demandas, ...levadas.map((c) => ({ id: c.id, texto: c.claquete }))] };
    }),
    recado: '',
    semana: [-2, -1, 0, 1, 2, 3, 4].map((n) => ({ dia: diaMais(n), estado: n <= 0 ? 'publicado' : n === 1 ? 'rascunho' : 'vazio' })),
    turnos: TURNOS,
    editores: EDITORES,
    ilhas: ['1', '2', '3'].map((numero) => ({ id: `avid${numero}`, tipo: 'AVID', numero, nome: '' })),
    costume: {},
    ocupadas: [],
    gravadoEm: as(0, '09:40'),
    gravadoPor: 'Rui Paiva',
    publicacao: eHoje ? { em: as(-1, '18:10'), por: 'Rui Paiva', pendencias: 0 } : null,
    historico: eHoje ? [{ em: as(-1, '18:10'), por: 'Rui Paiva', pendencias: 0, desfeitaEm: null }] : [],
    dispensadas: [],
    paraDistribuir: eHoje ? SOBROU.filter((c) => !LEVADAS.has(c.id)).map((c) => ({ id: c.id, texto: c.claquete, deQuem: '' })) : [],
    versao: LEVADAS.size,
  };
}
export const levarNoMontar = (id: string, para: string) => void LEVADAS.set(id, para);
export const distribuirNoMontar = (dia: string): DiaDaEscala => {
  const faltam = SOBROU.filter((c) => !LEVADAS.has(c.id));
  const distribuidas = faltam.map((c, i) => {
    LEVADAS.set(c.id, `pos-${i}`);
    return { id: c.id, texto: c.claquete, deQuem: '', posicao: `pos-${i}`, editor: EDITORES_DO_DIA[i][0], motivo: 'menos demandas' };
  });
  return { ...diaDoMontar(dia), distribuidas };
};
export const ausenciasDoMontar = (dia: string) => ({ dia, ausencias: AUSENCIAS, fora: AUSENCIAS.filter((a) => a.de <= dia && dia <= a.ate), noPublicado: [], paraDistribuir: diaDoMontar(dia).paraDistribuir });
const editorDe = (c: CardDaProducao) => EDITORES_DO_DIA[Number(LEVADAS.get(c.id)?.slice(4))]?.[0] ?? '';

export const hojeDaEdicao = (emDia: boolean): LeituraDoHoje => ({
  ...SEM_NADA,
  voce: { designer: null, editor: 'Rui Paiva' },
  pauta: {
    editor: 'Rui Paiva',
    hoje: daRui.map((c) => ({ card: c })),
    proximos: [
      { card: roda, dia: diaMais(1), de: 'pauta' },
      { card: noite, dia: diaMais(3), de: 'exibe' },
    ],
    turno: { inicio: '08:00', fim: '17:00' },
    ilha: 'AVID 3',
    recado: [],
  },
  edicao: emDia ? { atrasadas: [], sobrou: [] } : { atrasadas: [atrasada(cozinha, 'Téo Barreto', true), atrasada(daRui[0], 'Rui Paiva', true, 'pauta'), atrasada(viagem, editorDe(viagem), true)], sobrou: SOBROU.filter((c) => !LEVADAS.has(c.id)).map((c) => ({ producao: c.id, claquete: c.claquete })) },
  amanha: { dia: diaMais(1), estado: 'rascunho', claquetes: 11, semEditor: 2, ausencias: 2, semProducao: [`Feira do Livro ${dm(1)} SP`, `Manhã Boa ${dm(1)} SP`] },
  ausencias: emDia ? [] : AUSENCIAS,
  escala: escalaDe('edicao', 'AVID 3'),
});

/* ---------- o botão no celular (a proposta 5) ---------- */

const pendencia = (id: LinhaDoBlocoPendencias['id'], titulo: string, n: number, unidade: LinhaDoBlocoPendencias['unidade'], nomes: string[], claquetes = false, estado: LinhaDoBlocoPendencias['estado'] = 'entrada'): LinhaDoBlocoPendencias => ({ id, titulo, estado, n, unidade, nomes, claquetes, desde: nomes.length ? null : as(-1, '16:12'), ir: { t: 'configuracao', pagina: 'pessoas' }, ver: `Ver ${titulo}` });
export const hojeDoAdministrador = (): LeituraDoHoje => ({
  ...SEM_NADA,
  pendencias: [
    pendencia('esperando', 'Esperando o OK', 2, { um: 'pessoa', varios: 'pessoas' }, ['Sônia Tavares', 'Joaquim Pereira de Albuquerque']),
    pendencia('duplicadas' as LinhaDoBlocoPendencias['id'], 'Duplicadas', 3, { um: 'caso', varios: 'casos' }, [`Show da Tarde ${dm(1)} SP`, `RIO Festa da Vila ${dm(2)}`, `Auditório ${dm(3)} SP`], true),
    pendencia('semfuncao', 'Sem função', 1, { um: 'pessoa', varios: 'pessoas' }, ['Marcos Vieira']),
    pendencia('novidades', 'Novidades nas Pessoas', 4, { um: 'novidade', varios: 'novidades' }, []),
    pendencia('trello', 'O Trello não respondeu', 1, null, [], false, 'falta'),
  ],
  amanha: hojeDaEdicao(false).amanha,
  edicao: { atrasadas: [], sobrou: [{ producao: viagem.id, claquete: viagem.claquete }, { producao: praia.id, claquete: praia.claquete }] },
  panorama: { numeros: { atrasadas: 0, semDesigner: 0, produzindo: 8, entreguesHoje: 2 }, atrasadas: [] },
  equipe: [],
  roteiros: { redator: null, escrevendo: [], voltou: [], ciclo: [] },
});
const roteiro = (id: string, atracao: string, praca: string, dia: number, estado: RoteiroNoHoje['estado'], quando: string, resto = ''): RoteiroNoHoje => ({ id, escrito: id, claquete: claqueteDe(atracao, praca, dia, resto), titulo: atracao, atracao, praca, estado, quando, producao: null });
export const hojeDoRedator = (): LeituraDoHoje => ({
  ...SEM_NADA,
  roteiros: {
    redator: 'Rita Sales',
    escrevendo: [
      roteiro('r1', 'Clube do Riso', 'SP', 2, 'escrevendo', as(0, '09:48')),
      roteiro('r2', 'O Grande Encontro das Bandas do Interior Paulista', 'SP', 5, 'escrevendo', as(-1, '18:20'), ' Especial de Aniversário'),
      roteiro('r3', 'Roda de Samba', 'RJ', 3, 'escrevendo', as(-2, '15:00')),
    ],
    voltou: [{ ...roteiro('r4', 'Auditório', 'SP', 2, 'produzindo', as(-1, '11:00')), alteracao: { quem: { nome: 'Duda Lima', email: EMAIL('Duda Lima') }, texto: 'falta o nome do convidado', quando: as(0, '09:15'), n: 1 } }],
    ciclo: [roteiro('r5', 'Show da Tarde', 'SP', 1, 'produzindo', as(-1, '10:00')), roteiro('r6', 'Manhã Boa', 'SP', 1, 'entregue', as(0, '08:40'))],
  },
});

/* ---------- a campanha (a proposta 6) ---------- */

const CAMPANHA = { id: 'verao', nome: 'Verão de Todos' };
const naCampanha = (c: CardDaProducao, entrou: number): CardDaCampanha => Object.assign(c, { entradaEm: as(entrou, '11:00'), campanhas: [CAMPANHA] });
const DA_CAMPANHA = [
  naCampanha(card('O Grande Encontro das Bandas do Interior Paulista', 'SP', 5, 'produzindo', { prazo: 3, designers: ['Maria Antônia Albuquerque'], artes: 6, feitas: 1, resto: ' Especial de Verão' }), -4),
  naCampanha(card('Show da Tarde', 'SP', 1, 'produzindo', { prazo: -1, designers: ['Duda Lima'], artes: 4, feitas: 3 }), -6),
  naCampanha(card('Clube do Riso', 'SP', 6, 'entrada', { artes: 5 }), -1),
  naCampanha(card('Auditório', 'SP', -1, 'entregue', { prazo: -2, designers: ['Vera Castro'], artes: 2, feitas: 2 }), -8),
  naCampanha(card('Rio Verão', 'RJ', 2, 'produzindo', { prazo: 1, designers: ['Caio Bastos'], artes: 4, feitas: 2, alta: true }), -3),
  naCampanha(card('Praia de Domingo', 'RJ', 4, 'entrada', { artes: 3 }), 0),
  naCampanha(card('Copa dos Campeões', 'G5', 7, 'produzindo', { prazo: 5, designers: ['Nino Prates', 'Edu Pontes'], artes: 8, feitas: 2, resto: ' Semifinal' }), -2),
  naCampanha(card('Domingo de Estrelas', 'G5', -3, 'entregue', { prazo: -4, designers: ['Lia Monteiro'], artes: 5, feitas: 5 }), -9),
];
export const paginaDaCampanha = (): PaginaDaCampanha => {
  const producoes = DA_CAMPANHA;
  const n = (e: ColunaDoBloco) => producoes.filter((c) => c.etapa === e).length;
  return {
    campanha: { ...CAMPANHA, criadaEm: as(-20, '10:00'), mexidaEm: as(0, '09:00'), poster: null },
    contagens: { entrada: n('entrada'), produzindo: n('produzindo'), entregue: n('entregue') },
    producoes,
    sugestoes: [],
    pauta: { linhas: [] },
    voce: { podeMudar: false, podeApagar: false, designer: 'Duda Lima' },
  };
};

/* ---------- as Produções da arte (a proposta 7) ---------- */

const NOMES_DAS_PRACAS: Record<string, [string, string]> = { G5: ['G5', 'G5'], RJ: ['Rio', 'RJ'], SP: ['São Paulo', 'SP'] };
const DUDA = 'Duda Lima';
const DA_ARTE = [
  card('Show da Tarde', 'SP', 0, 'produzindo', { prazo: -4, designers: [DUDA], artes: 4, feitas: 3 }),
  card('Festa da Vila', 'RJ', 1, 'produzindo', { prazo: -2, designers: ['Caio Bastos'], artes: 3, feitas: 2 }),
  card('Copa dos Campeões', 'G5', 1, 'produzindo', { prazo: -2, hora: '12:00', designers: [DUDA, 'Nino Prates'], artes: 8, feitas: 5, alta: true }),
  card('Cozinha de Vó', 'SP', 1, 'produzindo', { prazo: 0, designers: ['Vera Castro'], artes: 3, feitas: 1 }),
  card('Novela Sinfonia', 'SP', 1, 'produzindo', { prazo: 0, hora: '16:00', designers: [DUDA], artes: 2, feitas: 0 }),
  card('Rio Verão', 'RJ', 2, 'produzindo', { prazo: 1, designers: ['Edu Pontes'], artes: 4, feitas: 2 }),
  card('Domingo de Estrelas', 'G5', 4, 'produzindo', { prazo: 2, designers: ['Vera Castro', DUDA], artes: 5, feitas: 2 }),
  card('Noite de Prêmios', 'G5', 6, 'produzindo', { prazo: 5, designers: ['Maria Antônia Albuquerque'], artes: 6, feitas: 0 }),
  card('Viagem Sonora', 'SP', 3, 'entrada', { artes: 3 }),
  card('Praia de Domingo', 'RJ', 4, 'entrada', { artes: 3 }),
  card('O Grande Encontro das Bandas do Interior Paulista', 'SP', 5, 'entrada', { artes: 6, resto: ' Especial de Aniversário' }),
  card('Jornal do Meio-Dia', 'SP', 0, 'entregue', { prazo: 0, designers: [DUDA], artes: 2, feitas: 2 }),
  card('Manhã Boa', 'SP', 0, 'entregue', { prazo: -1, designers: ['Edu Pontes'], artes: 1, feitas: 1 }),
];
export const producoesDaArte = (semVencidos: boolean): TelaDeProducoes => {
  const cards = DA_ARTE.filter((c) => !semVencidos || c.etapa !== 'produzindo' || c.prazo! >= as(0, '00:00'));
  const blocos: BlocoDaPraca[] = Object.entries(NOMES_DAS_PRACAS).map(([praca, [nome, letras]]) => {
    const da = (etapa: ColunaDoBloco) => cards.filter((c) => c.praca === praca && c.etapa === etapa);
    return { praca, nome, letras, colunas: { entrada: da('entrada'), produzindo: da('produzindo'), entregue: da('entregue') } };
  });
  return { entregueDias: 7, blocos, voce: { designer: DUDA }, pessoas: PESSOAS };
};

/* ---------- o que a pessoa faz na tela ---------- */

/** O card de uma Produção, o da pauta também. */
const cardDaProducao = (id: string): CardDaProducao | null => {
  const c = CARDS.get(id);
  const l = LINHAS.find((x) => x.producoes?.[0].id === id);
  const p = l?.producoes?.[0];
  if (c || !l || !p) return c ?? null;
  const feitas = p.prontas ?? 0;
  return { id, claquete: l.texto, atracao: p.atracao ?? '', praca: p.praca, etapa: p.etapa as ColunaDoBloco, marcador: '', designers: p.designers, artes: { aProduzir: p.artes ?? 0, entregues: feitas, lista: NOMES_DAS_ARTES.slice(0, p.artes ?? 0).map((nome, i) => ({ nome, feita: i < feitas })) }, alta: p.alta, prazo: `${l.dia}T18:00:00-03:00`, exibe: l.dia, semCard: false, entregaEm: null, entradaEm: p.entradaEm ?? null };
};
export function producaoAberta(id: string, designer: string | null, editor: string | null): ProducaoAberta | undefined {
  const c = cardDaProducao(id);
  if (!c) return undefined;
  const lista = c.artes.lista ?? [];
  const l = LINHAS.find((x) => x.producoes?.[0].id === id);
  return {
    producao: { id, claquete: c.claquete, etapa: c.etapa, entradaEm: c.entradaEm ?? null, entregaEm: c.entregaEm, artes: lista.map((a) => a.nome), artesQuantidade: lista.length, arquivada: false },
    eventos: [],
    artes: lista.map((a) => ({ nome: a.nome, marcada: a.feita })),
    artesDoCard: lista.map((a) => ({ nome: a.nome, itens: [a.nome], feita: a.feita, fogo: 1 })),
    trello: null,
    roteiro: null,
    designersAtivos: DESIGNERS,
    atracoes: [],
    campanhas: c.campanhas ?? [],
    todasAsCampanhas: [CAMPANHA],
    card: { ...c, redator: 'Rita Sales' },
    pastas: null,
    raizes: { saida: '', projeto: '' },
    descricao: '',
    naPauta: l ? [{ dia: l.dia, editor: l.editor, claquete: l.texto, turno: null, ...(l.editada ? { edicao: 'editada' as const } : l.editando ? { edicao: 'editando' as const } : {}) }] : [],
    pessoas: PESSOAS,
    anexos: [],
    voce: designer,
    voceEditor: editor,
  };
}
export function mudarAEtapa(id: string, etapa: ColunaDoBloco) {
  const c = CARDS.get(id);
  if (!c) return undefined;
  guardar(c);
  const antes = c.etapa;
  c.etapa = etapa;
  c.entregaEm = etapa === 'entregue' ? as(0, '10:20') : null;
  return { feito: { antes, depois: etapa, semCard: false }, producao: structuredClone(c) };
}
export function mudarAArte(id: string, nome: string, feita: boolean) {
  const c = CARDS.get(id);
  const arte = c?.artes.lista?.find((a) => a.nome === nome);
  if (!c || !arte) return;
  guardar(c);
  arte.feita = feita;
  c.artes.entregues = c.artes.lista!.filter((a) => a.feita).length;
}
const PAUTA_DO_COMECO = LINHAS.map((l) => [l, l.editada, l.editando] as const);
/** Tudo como no começo do dia. */
export function recomecar() {
  for (const [id, antes] of ANTES) Object.assign(CARDS.get(id)!, structuredClone(antes));
  ANTES.clear();
  LEVADAS.clear();
  for (const [l, editada, editando] of PAUTA_DO_COMECO) {
    delete l.editada;
    delete l.editando;
    Object.assign(l, editada && { editada }, editando && { editando });
  }
}
