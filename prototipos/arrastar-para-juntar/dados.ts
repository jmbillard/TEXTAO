/* Os dados fictícios do protótipo do arrastar para juntar (#608): as Produções de SP e do RJ e o caso de exemplo, dois
   cards da mesma chamada (Domingo de Estrelas) com nomes, prazos, artes e designers diferentes. Nada real. */
import type { BlocoDaPraca, CardDaProducao } from '../../src/modelo/producoesPorPraca';
import type { CardNaComparacao } from '../../src/modelo/pendencias';
import { ANA, BETO, CLARA, card } from '../../src/ui/vitrine/dadosFicticios';

export const HOJE = '2026-12-17';

/** O card que já existia: no Produzindo, com o roteiro e a primeira arte feita. */
export const FICA_DE_INICIO = 'dom-x';
/** O card novo (o pedido avulso que virou Produção), na Entrada: é o que se arrasta. */
export const ARRASTADO = 'dom-y';

export const CARDS: CardDaProducao[] = [
  card({ id: 'show', etapa: 'entrada', designers: [], claquete: 'Show da Noite 21/12 SP', atracao: 'Show da Noite', prazo: '2026-12-19T18:00:00-03:00', exibe: '2026-12-21', artes: { aProduzir: 2, entregues: 0, lista: [{ nome: 'HOJE', feita: false }, { nome: 'AMANHÃ', feita: false }] } }),
  card({ id: ARRASTADO, etapa: 'entrada', designers: [CLARA.nome], claquete: 'Domingo de Estrelas Final 20/12 SP', atracao: 'Domingo de Estrelas', prazo: '2026-12-19T10:00:00-03:00', exibe: '2026-12-20', artes: { aProduzir: 2, entregues: 0, lista: [{ nome: 'VINHETA FINAL', feita: false }, { nome: 'DOMINGO', feita: false }] } }),
  card({ id: FICA_DE_INICIO, etapa: 'produzindo', designers: [ANA.nome], claquete: 'Domingo de Estrelas 20/12 SP', atracao: 'Domingo de Estrelas', prazo: '2026-12-18T15:00:00-03:00', exibe: '2026-12-20', artes: { aProduzir: 3, entregues: 1, lista: [{ nome: 'HOJE', feita: true }, { nome: 'AMANHÃ', feita: false }, { nome: 'DOMINGO', feita: false }] } }),
  card({ id: 'cozinha', etapa: 'produzindo', designers: [ANA.nome, CLARA.nome], claquete: 'Cozinha de Exemplo 19/12 SP', atracao: 'Cozinha de Exemplo', prazo: '2026-12-18T12:00:00-03:00', exibe: '2026-12-19', artes: { aProduzir: 2, entregues: 1, lista: [{ nome: 'HOJE', feita: true }, { nome: 'AMANHÃ', feita: false }] } }),
  card({ id: 'jogo', etapa: 'entregue', designers: [ANA.nome], claquete: 'Jogo Final 16/12 SP', atracao: 'Jogo Final', prazo: '2026-12-15T15:00:00-03:00', exibe: '2026-12-16', entregaEm: '2026-12-15T17:00:00-03:00', artes: { aProduzir: 2, entregues: 2, lista: [{ nome: 'HOJE', feita: true }, { nome: 'AMANHÃ', feita: true }] } }),
  card({ id: 'festa', etapa: 'entrada', praca: 'RJ', designers: [], claquete: 'Festa na Praça 22/12 RJ', atracao: 'Festa na Praça', prazo: '2026-12-20T15:00:00-03:00', exibe: '2026-12-22', artes: { aProduzir: 1, entregues: 0, lista: [{ nome: 'HOJE', feita: false }] } }),
  card({ id: 'rio', etapa: 'produzindo', praca: 'RJ', designers: [BETO.nome], claquete: 'Rio Fictício 20/12 RJ', atracao: 'Rio Fictício', prazo: '2026-12-18T17:00:00-03:00', exibe: '2026-12-20', artes: { aProduzir: 3, entregues: 2, lista: [{ nome: 'HOJE', feita: true }, { nome: 'AMANHÃ', feita: true }, { nome: 'DOMINGO', feita: false }] } }),
];

export const blocosDe = (cards: CardDaProducao[]): BlocoDaPraca[] =>
  ['SP', 'RJ'].map((praca) => ({
    praca,
    nome: praca,
    letras: praca,
    colunas: {
      entrada: cards.filter((c) => c.praca === praca && c.etapa === 'entrada'),
      produzindo: cards.filter((c) => c.praca === praca && c.etapa === 'produzindo'),
      entregue: cards.filter((c) => c.praca === praca && c.etapa === 'entregue'),
    },
  }));

/** O que o card aberto tem além do que o quadro mostra: o que a escolha do Juntar compara. */
export interface DetalheDoCard {
  codigo: string;
  prazo: string;
  descricao: string;
  roteiro: string;
  /** quando o roteiro foi para o card (ISO), para a comparação dos cards */
  roteiroEm: string | null;
  entrada: string;
  alteracoes: string[];
  anexos: string[];
}

export const DETALHES: Record<string, DetalheDoCard> = {
  [FICA_DE_INICIO]: {
    codigo: 'k7ra',
    prazo: 'qui, 18/12 às 15h',
    descricao: 'Chamada da final, 30 s. Usar a foto oficial do elenco.',
    roteiro: 'o de 16/12',
    roteiroEm: '2026-12-16T14:00:00.000Z',
    entrada: '2026-12-15T13:10:00.000Z',
    alteracoes: ['Trocar a cor do lettering'],
    anexos: [],
  },
  [ARRASTADO]: {
    codigo: 'p2mw',
    prazo: 'sex, 19/12 às 10h',
    descricao: '',
    roteiro: '',
    roteiroEm: null,
    entrada: '2026-12-17T11:40:00.000Z',
    alteracoes: [],
    anexos: ['foto-do-elenco.jpg', 'logo-da-final.png'],
  },
};
const SEM_DETALHE: DetalheDoCard = { codigo: '----', prazo: 'sem prazo', descricao: '', roteiro: '', roteiroEm: null, entrada: '2026-12-10T12:00:00.000Z', alteracoes: [], anexos: [] };
export const detalheDe = (id: string) => DETALHES[id] ?? SEM_DETALHE;

/** O card como a comparação das Duplicadas (`ComparacaoDosCards`) mostra. */
export function naComparacao(c: CardDaProducao): CardNaComparacao {
  const d = detalheDe(c.id);
  return {
    card: `ficticio-${c.id}`,
    producao: c.id,
    codigo: d.codigo,
    claquete: c.claquete,
    entrada: d.entrada,
    etapa: c.etapa,
    designers: c.designers,
    roteiro: d.roteiroEm,
    artes: (c.artes.lista ?? []).map((a) => ({ nome: a.nome, entregue: a.feita })),
    url: 'https://trello.com/c/ficticio',
  };
}
